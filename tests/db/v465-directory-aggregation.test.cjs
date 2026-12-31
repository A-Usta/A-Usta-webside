'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const {PGlite}=require('@electric-sql/pglite');
const dir=path.join(__dirname,'../../supabase/migrations');
const read=name=>fs.readFileSync(path.join(dir,name),'utf8');
const older=['20261221140000_v447_salon_vitrine.sql','20261221150000_v448_business_vitrines.sql'];
const definitions=older.map(name=>read(name).match(/CREATE FUNCTION public\.austa_public_[\s\S]*?\$\$;/)[0]);
const grants=older.map(name=>read(name).match(/REVOKE ALL ON FUNCTION public\.austa_public_[^\n]+\nGRANT EXECUTE ON FUNCTION public\.austa_public_[^\n]+/)[0]);
const migration=read('20261231210000_v465_public_directory_aggregation.sql');
const uuid=n=>'00000000-0000-0000-0000-'+String(n).padStart(12,'0');
const sectors=['dealer','service','leasing','insurance','store','rent','moto','sober_driver'];
const functionName=sector=>sector==='dealer'?'austa_public_salon_directory_v2':'austa_public_business_directory_v448';
const call=(sector,after,size,name,brand,official)=>({
 sql:`SELECT * FROM public.${functionName(sector)}(${sector==='dealer'?'':'$6,'}$1,$2,$3,$4,$5)`,
 params:[after,size,name,brand,official,...(sector==='dealer'?[]:[sector])]
});
const catalog=`SELECT proname,proacl::text,prosecdef,proconfig,provolatile FROM pg_proc WHERE proname IN ('austa_public_salon_directory_v2','austa_public_business_directory_v448') ORDER BY proname`;
function nodes(plan){return [plan,...(plan.Plans||[]).flatMap(nodes)];}
test('directory batching preserves both RPCs, exact cursor/counts, consent and RLS; reduces repeated feed scans',async()=>{
 const db=new PGlite();try {
 await db.exec(`
 CREATE ROLE anon NOLOGIN; CREATE ROLE authenticated NOLOGIN; CREATE ROLE outsider NOLOGIN;
 CREATE SCHEMA auth;
 CREATE FUNCTION auth.uid() RETURNS uuid LANGUAGE sql STABLE AS $$ SELECT NULLIF(current_setting('fixture.actor',true),'')::uuid $$;
 GRANT USAGE ON SCHEMA auth TO authenticated;
 CREATE TABLE public.seller_profiles(id uuid PRIMARY KEY,owner_id uuid,display_name text,business_type text,official_status text,created_at timestamptz,status text,verification_status text,private_data text);
 CREATE TABLE public.business_cabinet_settings(seller_profile_id uuid PRIMARY KEY,owner_id uuid,sector text,description text,address text,working_hours text,public_consent boolean);
 ALTER TABLE public.seller_profiles ENABLE ROW LEVEL SECURITY;
 CREATE POLICY seller_profiles_public_select ON public.seller_profiles FOR SELECT TO anon,authenticated USING(status='active' AND verification_status='verified');
 CREATE POLICY seller_profiles_owner_select ON public.seller_profiles FOR SELECT TO authenticated USING(owner_id=auth.uid());
 GRANT SELECT(id,business_type,status,verification_status) ON public.seller_profiles TO anon,authenticated;
 ALTER TABLE public.business_cabinet_settings ENABLE ROW LEVEL SECURITY;
 CREATE TABLE public.fixture_feed(id integer PRIMARY KEY,seller_id uuid,status text,expires_at timestamptz,category text,brand text,phone text,private_data text);
 ALTER TABLE public.fixture_feed ENABLE ROW LEVEL SECURITY;
 CREATE ROLE fixture_public_reader NOLOGIN NOBYPASSRLS;
 GRANT SELECT ON public.fixture_feed TO fixture_public_reader;
 GRANT CREATE ON SCHEMA public TO fixture_public_reader;
 CREATE POLICY public_feed_only ON public.fixture_feed FOR SELECT TO fixture_public_reader USING(status='active' AND expires_at>statement_timestamp());
 CREATE VIEW public.austa_public_listing_feed WITH (security_barrier=true) AS
  SELECT status,category,jsonb_build_object('seller_profile_id',seller_id,'phone',phone,'brand',brand) payload
  FROM public.fixture_feed WHERE status='active' AND expires_at>statement_timestamp();
 ALTER VIEW public.austa_public_listing_feed OWNER TO fixture_public_reader;
 REVOKE CREATE ON SCHEMA public FROM fixture_public_reader;
 GRANT SELECT ON public.austa_public_listing_feed TO anon,authenticated;
 `);
 const helper=read('20261219120000_v438_business_cabinets.sql').match(/CREATE FUNCTION public\.austa_get_public_business_cabinet\([\s\S]*?\$\$;/)[0];
 await db.exec(helper+'\nREVOKE ALL ON FUNCTION public.austa_get_public_business_cabinet(uuid) FROM PUBLIC; GRANT EXECUTE ON FUNCTION public.austa_get_public_business_cabinet(uuid) TO anon,authenticated;');
 for(let i=0;i<definitions.length;i++)await db.exec(definitions[i]+grants[i]);
 await db.exec(`
 INSERT INTO public.seller_profiles
 SELECT ('00000000-0000-0000-0000-'||lpad(i::text,12,'0'))::uuid,
 '00000000-0000-0000-0000-999999999999'::uuid,
 CASE WHEN i=1 THEN 'Az 100%_\\Dealer' WHEN i=2 THEN 'Other dealer' ELSE 'Company '||i END,
 CASE WHEN i<=80 THEN 'dealer' ELSE 'service' END,
 CASE WHEN i%2=0 THEN 'approved' ELSE 'unapproved' END,now(),
 CASE WHEN i=3 THEN 'inactive' ELSE 'active' END,
 CASE WHEN i=4 THEN 'pending' ELSE 'verified' END,'private-fin'
 FROM generate_series(1,150) i;
 INSERT INTO public.business_cabinet_settings
 SELECT id,owner_id,CASE WHEN business_type='dealer' THEN 'dealer'
 ELSE (ARRAY['service','leasing','insurance','store','rent','moto','sober_driver'])[1+(row_number() OVER (ORDER BY id)%7)::integer] END,
 'description','consented-address','09:00-18:00',id<>'${uuid(1)}'::uuid
 FROM public.seller_profiles;
 INSERT INTO public.fixture_feed
 SELECT i, ('00000000-0000-0000-0000-'||lpad((5+i%146)::text,12,'0'))::uuid,
 'active', now()+interval '1 day', CASE WHEN i%3=0 THEN 'cars' ELSE 'rent' END,
 CASE WHEN i%5=0 THEN ' Mercedes ' ELSE 'BMW' END,
 CASE WHEN i%3=0 THEN '+994 50 123 45 67' ELSE 'invalid number' END,'private-feed-secret'
 FROM generate_series(1,1200) i;
 INSERT INTO public.fixture_feed VALUES
 (12001,'${uuid(1)}','active',now()+interval '1 day','cars','Mercedes','+994 51 123 45 67','hidden'),
 (12002,'${uuid(1)}','active',now()-interval '1 day','cars','Mercedes','+1 999 999 999','expired'),
 (12003,'${uuid(2)}','pending',now()+interval '1 day','cars','Mercedes','+1 999 999 999','pending'),
 (12004,'${uuid(1)}','active',now()+interval '1 day','rent','Ford','a bad phone','hidden'),
 (12005,'${uuid(3)}','active',now()+interval '1 day','cars','Mercedes','+994 99 123 45 67','hidden'),
 (12006,NULL,'active',now()+interval '1 day','cars','Mercedes','+994 99 123 45 67','hidden');
 ANALYZE public.seller_profiles; ANALYZE public.fixture_feed;
 `);
 const beforeAcl=(await db.query(catalog)).rows;
 const cases=[
 call('dealer',null,24,null,null,false),call('dealer',uuid(10),3,'  company  ','BMW',false),
 call('dealer',null,50,'100%_',null,false),call('dealer',null,0,'\\',null,false),
 call('dealer',null,50,'other',null,false),call('dealer',null,2,null,' Mercedes ',true),
 call('dealer',null,2,null,'nonexistent',false),call('dealer',null,null,'  ',null,null),
 ...sectors.slice(1).map(s=>call(s,null,4,null,null,false)),
 call('rent',null,5,null,'BMW',true),call('invalid',null,5,null,null,false)
 ];
 const snapshot=async role=>{
  await db.exec(`SET ROLE ${role}`);
  const all=[];
  for(const c of cases)all.push((await db.query(c.sql,c.params)).rows);
  await db.exec('RESET ROLE');
  return all;
 };
 await db.exec("SET ROLE authenticated; SELECT set_config('fixture.actor','00000000-0000-0000-0000-999999999999',false);");
 assert.equal((await db.query("SELECT id FROM public.seller_profiles WHERE id='00000000-0000-0000-0000-000000000003'")).rows.length,1,'owner RLS admits own inactive profile, directory must not');
 await db.exec('RESET ROLE');
 const oldAnon=await snapshot('anon'),oldAuth=await snapshot('authenticated');
 assert.deepEqual(oldAuth,oldAnon,'public directory must hide inactive/unverified even from owner');
 assert.equal(oldAnon[0].length,25);
 const first=oldAnon[0][0],empty=oldAnon[0][1];
 assert.equal(first.id,uuid(1));assert.equal(Number(first.listing_count),2);assert.equal(first.public_phone,'+994 51 123 45 67');assert.equal(first.address,null);
 assert.equal(empty.id,uuid(2));assert.equal(Number(empty.listing_count),0);assert.equal(empty.public_phone,null);
 assert(!JSON.stringify(oldAnon).includes('private-'));
 assert.equal(oldAnon[2].length,1);assert.equal(oldAnon[3].length,1);
 // Explain the same function body under the caller's RLS role, because a
 // function with SET search_path is not inlined by EXPLAIN.
 const explain=async source=>{
  let body=source.split('AS $$')[1].split('$$;')[0];
  const values={p_after_id:'NULL::uuid',p_page_size:'24',p_name:'NULL::text',p_brand:'NULL::text',p_official_only:'false'};
  body=body.replace(/\bp_(?:after_id|page_size|name|brand|official_only)\b/g,key=>values[key]);
  await db.exec('SET ROLE anon');
  const result=(await db.query('EXPLAIN (ANALYZE,FORMAT JSON) '+body)).rows[0]['QUERY PLAN'][0];
  await db.exec('RESET ROLE');return result;
 };
 await db.exec(migration);await db.exec(migration);
 assert.deepEqual((await db.query(catalog)).rows,beforeAcl,'function ACL, invoker status, search_path and volatility unchanged');
 assert.deepEqual(await snapshot('anon'),oldAnon);
 assert.deepEqual(await snapshot('authenticated'),oldAuth);
 // Scale the same table only for the plan comparison, not every parity case.
 await db.exec(`INSERT INTO public.fixture_feed SELECT i+20000,seller_id,status,expires_at,category,brand,phone,private_data
 FROM public.fixture_feed CROSS JOIN generate_series(1,9) g(n)
 CROSS JOIN LATERAL (SELECT id+g.n*1500 AS i) q WHERE id<=1200;
 ANALYZE public.fixture_feed;`);
 const before=await explain(definitions[0]);
 const after=await explain(migration.match(/CREATE OR REPLACE FUNCTION public\.austa_public_salon_directory_v2[\s\S]*?\$\$;/)[0]);
 const scans=report=>nodes(report.Plan).filter(n=>n['Relation Name']==='fixture_feed').reduce((a,n)=>a+n['Actual Loops'],0);
 assert(scans(before)>1,'baseline repeated feed scan');
 assert.equal(scans(after),1,'batch performs one public feed scan');
 console.log(`Synthetic 12,006 listings, public caller: feed scans ${scans(before)} -> ${scans(after)}; execution ${before['Execution Time']} -> ${after['Execution Time']} ms (not hosted)`);
 await db.exec('SET ROLE anon');
 await assert.rejects(db.query('SELECT private_data FROM public.seller_profiles'),/permission denied/);
 await assert.rejects(db.query('SELECT * FROM public.fixture_feed'),/permission denied/);
 await db.exec('RESET ROLE; SET ROLE outsider');
 await assert.rejects(db.query('SELECT * FROM public.austa_public_salon_directory_v2()'),/permission denied/);
 }finally{await db.close();}
});
