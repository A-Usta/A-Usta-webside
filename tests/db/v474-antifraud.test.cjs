'use strict';
const {test,before,after}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const {PGlite}=require('@electric-sql/pglite');
const {randomUUID}=require('node:crypto');
const root=path.resolve(__dirname,'../..');
const read=p=>fs.readFileSync(path.join(root,p),'utf8');
const A='11111111-1111-4111-8111-111111111111',B='22222222-2222-4222-8222-222222222222';
const L='aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',LB='bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb',D='cccccccc-cccc-4ccc-8ccc-cccccccccccc';
const ADMIN=randomUUID(),INACTIVE=randomUUID(),REPORTER=randomUUID();
let db;
async function as(uid,fn,role='authenticated'){
 await db.exec('SET ROLE '+role);
 try { await db.query("SELECT set_config('request.jwt.claim.sub',$1,false)",[uid||'']);return await fn(); }
 finally {await db.exec('RESET ROLE');await db.query("SELECT set_config('request.jwt.claim.sub','',false)");}
}
const report=(uid,id,reason='other')=>as(uid,()=>db.query("SELECT public.austa_report_listing('vehicle',$1,$2,'')",[id,reason]));
const signals=(uid,id)=>as(uid,()=>db.query("SELECT * FROM public.austa_admin_fraud_signals('vehicle',$1)",[id]));
const queue=uid=>as(uid,()=>db.query('SELECT * FROM public.austa_admin_fraud_queue(25)'));
before(async()=>{
 db=new PGlite();await db.exec(read('tests/db/fixtures/pre-v36-listings.sql'));
 await db.exec('ALTER TABLE public.vehicle_listings ADD COLUMN vin text; CREATE TABLE public.profiles(id uuid PRIMARY KEY,role text,is_active boolean);');
 await db.exec(read('supabase/migrations/20261118100000_v36_listing_detail_metrics.sql'));
 // Reuse exact existing administrator check, not an invented authorization rule.
 const old=read('supabase/migrations/20261229120000_v456_listing_review.sql');
 const admin=old.match(/CREATE FUNCTION austa_private\.require_listing_review_admin\(p_actor uuid\)[\s\S]*?REVOKE ALL ON FUNCTION austa_private\.require_listing_review_admin\(uuid\) FROM PUBLIC,anon,authenticated;/);
 assert(admin);await db.exec(admin[0]);
 for(const uid of [ADMIN,INACTIVE,REPORTER])await db.query('INSERT INTO auth.users(id) VALUES($1)',[uid]);
 await db.query("INSERT INTO public.profiles VALUES($1,'admin',true),($2,'admin',false),($3,'user',true)",[ADMIN,INACTIVE,A]);
 await db.exec(read('supabase/migrations/20270101213309_v474_antifraud.sql'));
});
after(()=>db?.close());
test('unauthenticated, ordinary and inactive admin cannot read evidence or budget',async()=>{
 await assert.rejects(as(null,()=>db.query('SELECT * FROM public.austa_admin_fraud_queue(25)'),'anon'),{code:'42501'});
 for(const id of [A,INACTIVE]){await assert.rejects(queue(id),{code:'42501'});await assert.rejects(signals(id,L),{code:'42501'});}
 await assert.rejects(as(A,()=>db.query('SELECT * FROM austa_private.v474_report_budget')),{code:'42501'});
 await assert.rejects(as(A,()=>db.query('UPDATE austa_private.v474_report_budget SET accepted_count=1')),{code:'42501'});
});
test('ordinary report works on all existing ownership and visibility contracts; duplicate does not consume budget',async()=>{
 await report(B,L,'suspected_fraud');
 await assert.rejects(report(B,L,'other'),{code:'23505'});
 await assert.rejects(report(A,L),/own listing/i);
 await assert.rejects(report(B,D),/unavailable/i);
 const x=await db.query('SELECT accepted_count FROM austa_private.v474_report_budget WHERE reporter_id=$1',[B]);assert.equal(x.rows[0].accepted_count,1);
});
test('admin sees advisory report counts only and no hidden listings',async()=>{
 const r=(await queue(ADMIN)).rows;assert.equal(r.length,1);assert.equal(r[0].listing_id,L);assert.equal(Number(r[0].suspected_report_count),1);
 assert.deepEqual(Object.keys(r[0]).sort(),['listing_source','listing_id','report_count','suspected_report_count','last_report_at'].sort());
 assert.equal((await signals(ADMIN,D)).rows.length,0);
 assert.equal((await signals(ADMIN,L)).rows[0].price_drop_review,false);
 await assert.rejects(as(ADMIN,()=>db.query('SELECT * FROM public.austa_admin_fraud_queue(51)')),/Invalid limit/);
});
test('valid cross-owner VIN duplication and material same-currency price drop only signal review',async()=>{
 await db.query("UPDATE public.vehicle_listings SET vin='1HGCM82633A004352' WHERE id IN ($1,$2)",[L,LB]);
 await db.query("UPDATE public.vehicle_listings SET price=5000 WHERE id=$1",[L]);
 const s=(await signals(ADMIN,L)).rows[0];assert.equal(s.duplicate_vin_review,true);assert.equal(s.price_drop_review,true);
 assert.equal((await db.query('SELECT status FROM public.vehicle_listings WHERE id=$1',[L])).rows[0].status,'active');
 await db.query("UPDATE public.vehicle_listings SET vin='invalid' WHERE id=$1",[LB]);
 assert.equal((await signals(ADMIN,L)).rows[0].duplicate_vin_review,false);
});
test('20 successful distinct reports allowed, next rejected, another account unaffected, expired window resets',async()=>{
 const ids=Array.from({length:21},()=>randomUUID());
 for(const id of ids)await db.query("INSERT INTO public.vehicle_listings(id,owner_id,status,price) VALUES($1,$2,'active',100)",[id,A]);
 for(const id of ids.slice(0,20))await report(REPORTER,id);
 await assert.rejects(report(REPORTER,ids[20]),/Şikayət limiti/);
 await report(B,ids[20]);
 assert.equal((await db.query('SELECT accepted_count FROM austa_private.v474_report_budget WHERE reporter_id=$1',[REPORTER])).rows[0].accepted_count,20);
 await db.query("UPDATE austa_private.v474_report_budget SET window_start=now()-interval '61 minutes' WHERE reporter_id=$1",[REPORTER]);
 await report(REPORTER,ids[20]);
 assert.equal((await db.query('SELECT accepted_count FROM austa_private.v474_report_budget WHERE reporter_id=$1',[REPORTER])).rows[0].accepted_count,1);
});
test('an old report is not listed in the recent queue and no user records are removed',async()=>{
 await db.query("UPDATE austa_private.listing_reports SET created_at=now()-interval '31 days' WHERE listing_id=$1",[L]);
 assert.equal((await queue(ADMIN)).rows.length,0);
 assert.equal((await db.query('SELECT count(*)::int AS n FROM auth.users')).rows[0].n,5);
});
