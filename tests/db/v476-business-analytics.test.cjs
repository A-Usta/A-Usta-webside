'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict');
const {PGlite}=require('@electric-sql/pglite');
const fs=require('node:fs'),path=require('node:path');
const read=p=>fs.readFileSync(path.join(__dirname,'../..',p),'utf8');
const u=n=>'00000000-0000-4000-8000-'+String(n).padStart(12,'0');
test('V4.76 analytics: bounded Baku daily cohorts, exact totals, money separation and active-admin authorization',async()=>{
 const db=new PGlite();
 try{
 await db.exec(`CREATE ROLE anon; CREATE ROLE authenticated; CREATE ROLE service_role;
 CREATE SCHEMA auth; CREATE SCHEMA austa_private;
 CREATE FUNCTION auth.uid() RETURNS uuid LANGUAGE sql STABLE AS $$SELECT nullif(current_setting('request.jwt.claim.sub',true),'')::uuid$$;
 GRANT USAGE ON SCHEMA auth,public TO anon,authenticated;
 CREATE TABLE public.profiles(id uuid PRIMARY KEY,role text,is_active boolean,created_at timestamptz);
 CREATE TABLE public.seller_profiles(business_type text,status text,verification_status text,created_at timestamptz);
 CREATE TABLE public.service_orders(status text,created_at timestamptz);
 CREATE TABLE public.vehicle_listings(first_published_at timestamptz);
 CREATE TABLE public.marketplace_listings(first_published_at timestamptz);
 CREATE TABLE public.service_provider_listings(first_published_at timestamptz);
 CREATE TABLE public.auto_dealer_listings(first_published_at timestamptz);
 CREATE TABLE austa_private.promotion_payment_intents(status text,currency text,amount_minor integer,paid_at timestamptz);
 CREATE TABLE austa_private.kapital_test_checkouts(created_at timestamptz,amount_minor integer);
 INSERT INTO public.profiles VALUES ('${u(1)}','admin',true,now()),('${u(2)}','admin',false,now()),('${u(3)}','customer',true,now()),('${u(4)}','customer',true,now()-interval '100 days');
 INSERT INTO public.seller_profiles VALUES ('dealer','active','verified',now()),('store','pending','pending',now()),('usta','active','verified',now()-interval '100 days');
 INSERT INTO public.service_orders VALUES ('completed',now()),('cancelled',now()),('pending',now()),('completed',now()-interval '100 days');
 INSERT INTO public.vehicle_listings VALUES(now()),(NULL),(now()-interval '100 days');
 INSERT INTO public.marketplace_listings VALUES(now()); INSERT INTO public.service_provider_listings VALUES(now()); INSERT INTO public.auto_dealer_listings VALUES(now());
 INSERT INTO austa_private.promotion_payment_intents VALUES ('paid','AZN',1234,now()),('paid','AZN',567,now()),('refunded','AZN',99999,now()),('pending','AZN',99999,now()),('paid','USD',99999,now()),('paid','AZN',99999,now()-interval '100 days');
 INSERT INTO austa_private.kapital_test_checkouts VALUES(now(),123456789);`);
 const guard=read('supabase/migrations/20261229120000_v456_listing_review.sql').match(/CREATE FUNCTION austa_private\.require_listing_review_admin\(p_actor uuid\)[\s\S]*?REVOKE ALL ON FUNCTION austa_private\.require_listing_review_admin\(uuid\) FROM PUBLIC,anon,authenticated;/);assert(guard);await db.exec(guard[0]);
 await db.exec(read('supabase/migrations/20270102115541_v476_business_analytics.sql'));
 async function as(role,id,fn){await db.exec('SET ROLE '+role);try{await db.query("SELECT set_config('request.jwt.claim.sub',$1,false)",[id||'']);return await fn();}finally{await db.exec('RESET ROLE');await db.query("SELECT set_config('request.jwt.claim.sub','',false)");}}
 const query=n=>db.query('SELECT public.austa_admin_business_analytics($1) AS data',[n]);
 for(const [role,id] of [['anon',null],['authenticated',u(2)],['authenticated',u(3)],['service_role',u(1)]])await assert.rejects(as(role,id,()=>query(7)),{code:'42501'});
 for(const n of [7,30,90]){
  const d=(await as('authenticated',u(1),()=>query(n))).rows[0].data;
  assert.equal(d.period_days,n);assert.equal(d.timezone,'Asia/Baku');assert.equal(d.daily.length,n);
  assert.deepEqual(d.totals,{accounts:3,orders:3,completed_orders:1,cancelled_orders:1,listings:4,sellers:2,verified_sellers:1,paid_promotions:2,promotion_minor:1801,sandbox_checkouts:1});
  assert.deepEqual(d.business_types,{dealer:1,store:1});assert.deepEqual(d.listing_sources,{vehicle:1,marketplace:1,service_provider:1,auto_dealer:1});
  for(const key of Object.keys(d.totals))assert.equal(d.daily.reduce((acc,row)=>acc+row[key],0),d.totals[key]);
  assert.equal(d.daily[0].accounts,0);assert.equal(d.daily.at(-1).accounts,3);assert(!JSON.stringify(d).includes(u(1)));
 }
 for(const n of [0,8,365,null])await assert.rejects(as('authenticated',u(1),()=>query(n)),{code:'22023'});
 assert.equal(Number((await db.query('SELECT count(*) n FROM austa_private.promotion_payment_intents')).rows[0].n),6);
 }finally{await db.close();}
});
