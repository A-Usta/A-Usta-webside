'use strict';
const {test,before,after}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const {PGlite}=require('@electric-sql/pglite');

const root=path.resolve(__dirname,'../..');
const read=file=>fs.readFileSync(path.join(root,file),'utf8');
const migration=read('supabase/migrations/20261129170348_v453_metric_visitor_identity_quota.sql');
const migrationCompat=read('supabase/migrations/20261129170930_v453_preserve_anonymous_metric_flow.sql');
const A='11111111-1111-4111-8111-111111111111';
const B='22222222-2222-4222-8222-222222222222';
const L='aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';
const V='dddddddd-dddd-4ddd-8ddd-dddddddddddd';
let db;

const pgcryptoTestStubs=`
DO $roles$ BEGIN CREATE ROLE service_role NOLOGIN; EXCEPTION WHEN duplicate_object THEN NULL; END $roles$;
CREATE SCHEMA IF NOT EXISTS extensions;
CREATE OR REPLACE FUNCTION extensions.gen_random_bytes(integer) RETURNS bytea
LANGUAGE sql VOLATILE AS $$
 SELECT pg_catalog.decode(pg_catalog.md5(pg_catalog.random()::text)||pg_catalog.md5(pg_catalog.random()::text),'hex')
$$;
CREATE OR REPLACE FUNCTION extensions.hmac(bytea,bytea,text) RETURNS bytea
LANGUAGE sql IMMUTABLE AS $$
 SELECT pg_catalog.decode(pg_catalog.md5($2::text||$1::text)||pg_catalog.md5($1::text||$2::text),'hex')
$$;
`;
async function as(uid,fn,role='authenticated'){
 await db.exec('SET ROLE '+role);
 await db.query("SELECT set_config('request.jwt.claim.sub',$1,false)",[uid||'']);
 try{return await fn();}finally{await db.exec('RESET ROLE');}
}
async function setIp(ip){await db.query("SELECT set_config('request.headers',$1,false)",[JSON.stringify({'cf-connecting-ip':ip})]);}
before(async()=>{
 db=new PGlite();
 await db.exec(pgcryptoTestStubs);
 await db.exec(read('tests/db/fixtures/pre-v36-listings.sql'));
 await db.exec(read('supabase/migrations/20261118100000_v36_listing_detail_metrics.sql'));
 await db.exec(`
 CREATE TABLE austa_private.listing_video_views(
  listing_source text NOT NULL, listing_id uuid NOT NULL, visitor_id uuid NOT NULL,
  user_id uuid, first_view_at timestamptz NOT NULL DEFAULT clock_timestamp(),
  last_view_at timestamptz NOT NULL DEFAULT clock_timestamp(),
  PRIMARY KEY(listing_source,listing_id,visitor_id));
 CREATE FUNCTION austa_private.v43_has_public_video(text,uuid) RETURNS boolean
 LANGUAGE sql STABLE AS $$ SELECT $1='vehicle' AND $2='aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa'::uuid $$;
 `);
 await db.exec(migration);
 await db.exec(migrationCompat);
});
after(()=>db?.close());

test('anonymous metric RPCs remain callable but enforce DB identity; helpers remain private',async()=>{
 const rows=(await db.query(`
 SELECT has_function_privilege('anon','public.austa_record_listing_detail_view(text,uuid,uuid)','EXECUTE') anon_listing,
        has_function_privilege('authenticated','public.austa_record_listing_detail_view(text,uuid,uuid)','EXECUTE') auth_listing,
        has_function_privilege('anon','public.austa_record_video_view(text,uuid,uuid)','EXECUTE') anon_video,
        has_function_privilege('authenticated','public.austa_record_video_view(text,uuid,uuid)','EXECUTE') auth_video,
        has_function_privilege('anon','austa_private.v453_consume_metric_quota(text,uuid,integer)','EXECUTE') anon_helper
 `)).rows[0];
 assert.equal(rows.anon_listing,true);assert.equal(rows.auth_listing,true);
 assert.equal(rows.anon_video,true);assert.equal(rows.auth_video,true);assert.equal(rows.anon_helper,false);
});

test('authenticated listing identity is auth.uid(), regardless of rotating client visitor IDs',async()=>{
 await as(B,async()=>{
  const first=(await db.query('SELECT public.austa_record_listing_detail_view($1,$2,$3) n',['vehicle',L,A])).rows[0].n;
  const second=(await db.query('SELECT public.austa_record_listing_detail_view($1,$2,$3) n',['vehicle',L,V])).rows[0].n;
  assert.equal(Number(first),1);assert.equal(Number(second),1);
 });
 const rows=(await db.query("SELECT visitor_id FROM austa_private.listing_view_visitors WHERE listing_source='vehicle' AND listing_id=$1",[L])).rows;
 assert.deepEqual(rows.map(x=>x.visitor_id),[B]);
});

test('anonymous listing identity comes from gateway IP, not caller visitor ID',async()=>{
 await setIp('198.51.100.12');
 const first=(await as(null,()=>db.query('SELECT public.austa_record_listing_detail_view($1,$2,$3) n',['vehicle',L,A]),'anon')).rows[0].n;
 const second=(await as(null,()=>db.query('SELECT public.austa_record_listing_detail_view($1,$2,$3) n',['vehicle',L,V]),'anon')).rows[0].n;
 assert.equal(Number(first),2);assert.equal(Number(second),2);
 const identity=(await db.query("SELECT visitor_id FROM austa_private.listing_view_visitors WHERE listing_source='vehicle' AND listing_id=$1",[L])).rows.find(x=>x.visitor_id!==B);
 assert(identity);assert.notEqual(identity.visitor_id,A);assert.notEqual(identity.visitor_id,V);
});

test('anonymous video identity ignores rotated IDs and separates gateway IPs',async()=>{
 await setIp('198.51.100.21');
 const first=(await as(null,()=>db.query('SELECT public.austa_record_video_view($1,$2,$3) n',['vehicle',L,A]),'anon')).rows[0].n;
 const second=(await as(null,()=>db.query('SELECT public.austa_record_video_view($1,$2,$3) n',['vehicle',L,V]),'anon')).rows[0].n;
 assert.equal(Number(first),1);assert.equal(Number(second),1);
 await setIp('198.51.100.22');
 const third=(await as(null,()=>db.query('SELECT public.austa_record_video_view($1,$2,$3) n',['vehicle',L,A]),'anon')).rows[0].n;
 assert.equal(Number(third),2);
});

test('rolling quota is atomic per server identity and expires beyond 24 hours',async()=>{
 const visitor='eeeeeeee-eeee-4eee-8eee-eeeeeeeeeeee';
 for(let i=0;i<240;i++){
  assert.equal((await db.query("SELECT austa_private.v453_consume_metric_quota('listing',$1,240) ok",[visitor])).rows[0].ok,true);
 }
 assert.equal((await db.query("SELECT austa_private.v453_consume_metric_quota('listing',$1,240) ok",[visitor])).rows[0].ok,false);
 await db.query("UPDATE austa_private.metric_rate_events SET created_at=clock_timestamp()-interval '25 hours' WHERE identity_id=$1",[visitor]);
 assert.equal((await db.query("SELECT austa_private.v453_consume_metric_quota('listing',$1,240) ok",[visitor])).rows[0].ok,true);
});

test('owner self-views do not consume quota or change historic counts',async()=>{
 const before=(await db.query("SELECT view_count FROM austa_private.listing_detail_metrics WHERE listing_source='vehicle' AND listing_id=$1",[L])).rows[0].view_count;
 await as(A,()=>db.query('SELECT public.austa_record_listing_detail_view($1,$2,$3)',['vehicle',L,V]));
 const after=(await db.query("SELECT view_count FROM austa_private.listing_detail_metrics WHERE listing_source='vehicle' AND listing_id=$1",[L])).rows[0].view_count;
 assert.equal(after,before);
});

test('migration preserves existing view statistics and does not store raw gateway IP',async()=>{
 const viewCount=(await db.query("SELECT view_count FROM austa_private.listing_detail_metrics WHERE listing_source='vehicle' AND listing_id=$1",[L])).rows[0].view_count;
 assert.equal(Number(viewCount),2);
 const rateRows=(await db.query('SELECT count(*)::int n FROM austa_private.metric_rate_events')).rows[0].n;
 assert(rateRows>0);
 const raw=(await db.query("SELECT count(*)::int n FROM austa_private.metric_rate_events WHERE identity_id::text LIKE '%198.51.100%' ")).rows[0].n;
 assert.equal(raw,0);
});
