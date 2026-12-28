'use strict';
const {test,before,after}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const {PGlite}=require('@electric-sql/pglite');
const migration=fs.readFileSync(path.join(__dirname,'../../supabase/migrations/20261228180000_v456_account_avatar_brand_counts.sql'),'utf8');
const A='11111111-1111-4111-8111-111111111111',B='22222222-2222-4222-8222-222222222222';
let db;
async function as(uid,role,fn){await db.exec('SET ROLE '+role);await db.query("SELECT set_config('request.jwt.claim.sub',$1,false)",[uid||'']);try{return await fn();}finally{await db.exec('RESET ROLE');}}
before(async()=>{
 db=new PGlite();
 await db.exec(`CREATE ROLE anon NOLOGIN; CREATE ROLE authenticated NOLOGIN;
 CREATE SCHEMA auth; CREATE TABLE auth.users(id uuid PRIMARY KEY); INSERT INTO auth.users VALUES ('${A}'),('${B}');
 CREATE FUNCTION auth.uid() RETURNS uuid LANGUAGE sql STABLE AS $$SELECT nullif(current_setting('request.jwt.claim.sub',true),'')::uuid$$;
 CREATE SCHEMA austa_private; CREATE SCHEMA storage;
 GRANT USAGE ON SCHEMA auth,austa_private,storage TO anon,authenticated;
 CREATE TABLE storage.buckets(id text PRIMARY KEY,name text,public boolean,file_size_limit bigint,allowed_mime_types text[]);
 CREATE TABLE storage.objects(id bigint GENERATED ALWAYS AS IDENTITY,bucket_id text,name text);
 ALTER TABLE storage.objects ENABLE ROW LEVEL SECURITY; GRANT SELECT,INSERT,UPDATE,DELETE ON storage.objects TO anon,authenticated;
 CREATE POLICY broad_old_policy ON storage.objects FOR ALL TO anon,authenticated USING(true) WITH CHECK(true);
 CREATE TABLE public.fixture_listings(owner_id uuid,source text,category text,status text,expires_at timestamptz,payload jsonb);
 ALTER TABLE public.fixture_listings ENABLE ROW LEVEL SECURITY;
 GRANT SELECT ON public.fixture_listings TO authenticated;
 CREATE POLICY owner_only ON public.fixture_listings FOR SELECT TO authenticated USING(owner_id=auth.uid());
 CREATE VIEW public.austa_public_listing_feed WITH(security_barrier=true,security_invoker=false) AS SELECT * FROM fixture_listings WHERE status='active' AND expires_at>statement_timestamp();
 GRANT SELECT ON public.austa_public_listing_feed TO anon,authenticated;
 INSERT INTO fixture_listings VALUES
 ('${A}','vehicle','cars','active',now()+interval '1 day','{"brand":"BMW"}'),
 ('${B}','vehicle','cars','active',now()+interval '1 day','{"brand":"BMW"}'),
 ('${B}','vehicle','cars','draft',now()+interval '1 day','{"brand":"BMW"}'),
 ('${B}','vehicle','cars','active',now()-interval '1 day','{"brand":"BMW"}'),
 ('${B}','vehicle','rent','active',now()+interval '1 day','{"brand":"BMW"}'),
 ('${B}','marketplace','moto','active',now()+interval '1 day','{"brand":"BMW"}');
 `);
 await db.exec(migration);
 await db.exec(migration); // Safe on TEST where avatar objects already exist.
});
after(async()=>db?.close());
test('public active car brand counts match for anon and both different owners',async()=>{
 for(const [uid,role] of [[null,'anon'],[A,'authenticated'],[B,'authenticated']]){
  const {rows}=await as(uid,role,()=>db.query('SELECT brand,count::int AS count FROM public.vehicle_sale_brand_counts()'));
  assert.deepEqual(rows,[{brand:'BMW',count:2}]);
 }
 assert.equal((await as(A,'authenticated',()=>db.query('SELECT count(*)::int n FROM public.fixture_listings'))).rows[0].n,1);
});
test('private avatar cannot be read, overwritten or registered for another owner',async()=>{
 const name=A+'/avatar.jpg';
 await as(A,'authenticated',()=>db.query('select public.austa_set_my_profile_avatar_path($1)',[name]));
 await as(A,'authenticated',()=>db.query("insert into storage.objects(bucket_id,name) values('account-avatars',$1)",[name]));
 assert.equal((await as(A,'authenticated',()=>db.query("select count(*)::int n from storage.objects where bucket_id='account-avatars'"))).rows[0].n,1);
 assert.equal((await as(B,'authenticated',()=>db.query("select count(*)::int n from storage.objects where bucket_id='account-avatars'"))).rows[0].n,0);
 assert.equal((await as(null,'anon',()=>db.query("select count(*)::int n from storage.objects where bucket_id='account-avatars'"))).rows[0].n,0);
 await assert.rejects(as(B,'authenticated',()=>db.query('select public.austa_set_my_profile_avatar_path($1)',[name])),{code:'22023'});
 await assert.rejects(as(B,'authenticated',()=>db.query("insert into storage.objects(bucket_id,name) values('account-avatars',$1)",[name])),{code:'42501'});
 await assert.rejects(as(null,'anon',()=>db.query('select public.austa_get_my_profile_avatar_path()')),{code:'42501'});
 assert.equal((await as(B,'authenticated',()=>db.query("delete from storage.objects where bucket_id='account-avatars' returning id"))).rows.length,0);
});
