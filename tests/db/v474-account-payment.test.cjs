'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict');
const {PGlite}=require('@electric-sql/pglite');
const fs=require('node:fs'),path=require('node:path');
const read=p=>fs.readFileSync(path.join(__dirname,'../..',p),'utf8');
const u=n=>'00000000-0000-4000-8000-'+String(n).padStart(12,'0');
test('V4.74 account/payment overview uses bounded admin-only read signals, isolates bank TEST, preserves records',async()=>{
 const db=new PGlite();
 try{
  await db.exec(`CREATE ROLE anon; CREATE ROLE authenticated; CREATE ROLE service_role;
   CREATE SCHEMA auth; CREATE SCHEMA austa_private;
   CREATE FUNCTION auth.uid() RETURNS uuid LANGUAGE sql STABLE AS $$SELECT nullif(current_setting('request.jwt.claim.sub',true),'')::uuid$$;
   GRANT USAGE ON SCHEMA auth,public TO anon,authenticated;
   CREATE TABLE public.profiles(id uuid PRIMARY KEY,role text,is_active boolean);
   CREATE TABLE auth.sessions(id uuid PRIMARY KEY,user_id uuid,created_at timestamptz);
   CREATE TABLE austa_private.v474_report_budget(reporter_id uuid,window_start timestamptz,accepted_count integer);
   CREATE TABLE austa_private.promotion_payment_intents(owner_id uuid,status text,created_at timestamptz,provider text,provider_payment_id text);
   CREATE TABLE austa_private.payment_topup_intents(owner_id uuid,status text,created_at timestamptz,provider text,provider_payment_id text);
   CREATE TABLE austa_private.kapital_test_checkouts(owner_id uuid,state text,created_at timestamptz);
   CREATE TABLE public.service_orders(customer_id uuid,payment_method text,payment_status text,updated_at timestamptz);
   CREATE FUNCTION public.austa_admin_fraud_queue(p_limit integer) RETURNS TABLE(listing_source text,listing_id uuid,report_count bigint,suspected_report_count bigint,last_report_at timestamptz)
   LANGUAGE sql AS $$SELECT 'vehicle'::text,'${u(90)}'::uuid,3::bigint,1::bigint,now()$$;
   INSERT INTO public.profiles VALUES ('${u(1)}','admin',true),('${u(2)}','admin',false),('${u(3)}','customer',true),('${u(4)}','customer',true),('${u(5)}','customer',false),('${u(6)}','customer',true),('${u(7)}','customer',true);
   INSERT INTO auth.sessions SELECT gen_random_uuid(),'${u(3)}',now() FROM generate_series(1,8);
   INSERT INTO auth.sessions SELECT gen_random_uuid(),'${u(4)}',now() FROM generate_series(1,7);
   INSERT INTO auth.sessions VALUES(gen_random_uuid(),'${u(5)}',now()),(gen_random_uuid(),'${u(4)}',now()-interval '25 hours');
   INSERT INTO austa_private.v474_report_budget VALUES ('${u(3)}',now(),15),('${u(4)}',now()-interval '2 hours',20);
   INSERT INTO austa_private.promotion_payment_intents VALUES ('${u(3)}','failed',now(),'fixture','private-reference'),('${u(4)}','failed',now(),'different-provider','private-reference'),('${u(7)}','failed',now(),'fixture','');
   INSERT INTO austa_private.payment_topup_intents VALUES ('${u(3)}','failed',now(),'fixture','private-reference'),('${u(3)}','failed',now(),'fixture',NULL),('${u(4)}','failed',now(),'fixture',NULL),('${u(4)}','failed',now()-interval '25 hours','fixture',NULL),('${u(7)}','failed',now(),'fixture','');
   INSERT INTO public.service_orders SELECT '${u(6)}','card','failed',now() FROM generate_series(1,3);
   INSERT INTO public.service_orders SELECT '${u(4)}','cash','failed',now() FROM generate_series(1,3);
   INSERT INTO austa_private.kapital_test_checkouts SELECT '${u(3)}','failed',now() FROM generate_series(1,3);
   INSERT INTO austa_private.kapital_test_checkouts SELECT '${u(4)}','failed',now() FROM generate_series(1,2);`);
  const old=read('supabase/migrations/20261229120000_v456_listing_review.sql'),admin=old.match(/CREATE FUNCTION austa_private\.require_listing_review_admin\(p_actor uuid\)[\s\S]*?REVOKE ALL ON FUNCTION austa_private\.require_listing_review_admin\(uuid\) FROM PUBLIC,anon,authenticated;/);assert(admin);await db.exec(admin[0]);
  await db.exec(read('supabase/migrations/20270101215716_v474_account_payment_review.sql'));
  async function as(role,id,fn){await db.exec('SET ROLE '+role);try{await db.query("SELECT set_config('request.jwt.claim.sub',$1,false)",[id||'']);return await fn();}finally{await db.exec('RESET ROLE');await db.query("SELECT set_config('request.jwt.claim.sub','',false)");}}
  const query=n=>db.query('SELECT public.austa_admin_fraud_overview($1) AS data',[n]);
  for(const [role,id] of [['anon',null],['authenticated',u(2)],['authenticated',u(3)],['service_role',u(1)]])await assert.rejects(as(role,id,()=>query(25)),{code:'42501'});
  const before=await db.query('SELECT count(*) AS n FROM austa_private.payment_topup_intents');
  const d=(await as('authenticated',u(1),()=>query(25))).rows[0].data;
  assert.deepEqual(d.accounts.map(r=>r.account_id).sort(),[u(3),u(5)].sort());
  assert.equal(d.accounts.find(r=>r.account_id===u(3)).sessions_24h,8);assert.equal(d.accounts.find(r=>r.account_id===u(5)).inactive_recent_session,true);
  assert.deepEqual(d.payments.map(r=>r.account_id).sort(),[u(3),u(6)].sort());
  assert.equal(d.payments.find(r=>r.account_id===u(3)).reference_collision,true);assert.equal(d.payments.find(r=>r.account_id===u(3)).failed_24h,3);
  assert.equal(d.payments.find(r=>r.account_id===u(6)).failed_24h,3);
  assert.deepEqual(d.test_payments.map(r=>r.account_id),[u(3)]);assert.equal(d.test_payments[0].failed_24h,3);
  assert.equal(d.listings[0].listing_id,u(90));
  assert.equal(JSON.stringify(d).includes('private-reference'),false);
  assert.equal(JSON.stringify(d).includes('provider_payment_id'),false);
  const small=(await as('authenticated',u(1),()=>query(1))).rows[0].data;assert(Object.values(small).every(rows=>rows.length<=1));
  await assert.rejects(as('authenticated',u(1),()=>query(51)),/Invalid limit/);
  await assert.rejects(as('authenticated',u(1),()=>query(null)),/Invalid limit/);
  assert.deepEqual(await db.query('SELECT count(*) AS n FROM austa_private.payment_topup_intents'),before);
 }finally{await db.close();}
});
