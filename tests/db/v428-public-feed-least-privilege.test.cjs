const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const {PGlite}=require('@electric-sql/pglite');
const dir=path.join(__dirname,'../../supabase/migrations');
const sql=fs.readFileSync(path.join(dir,'20261214010000_v428_public_feed_least_privilege.sql'),'utf8');
const vehicleGuard=fs.readFileSync(path.join(dir,'20261214000000_v428_vehicle_details_privacy.sql'),'utf8');
const owner='00000000-0000-0000-0000-000000000001', other='00000000-0000-0000-0000-000000000002';
const ids={vehicle:'00000000-0000-0000-0000-000000000010',marketplace:'00000000-0000-0000-0000-000000000011',dealer:'00000000-0000-0000-0000-000000000012',provider:'00000000-0000-0000-0000-000000000013',expired:'00000000-0000-0000-0000-000000000014'};
function columnType(c){
 if(['id','owner_id','seller_profile_id'].includes(c))return 'uuid';
 if(/_at$|^expires_at$|^promotion_until$/.test(c))return 'timestamptz';
 if(c==='details')return "jsonb not null default '{}'";
 if(c==='vin_public')return 'boolean not null default false';
 if(['has_video','barter_available','credit_available','leasing_available','delivery_available'].includes(c))return 'boolean';
 if(['year','mileage','seats','horsepower','reviews_count','rating','price','daily_price','deposit','engine_volume','latitude','longitude'].includes(c))return 'numeric';
 return 'text';
}
async function fixture(){
 const db=new PGlite();
 await db.exec(`create role anon; create role authenticated; create role service_role;create role authenticator noinherit;create schema auth;create schema austa_private;
 create function auth.uid() returns uuid language sql stable as $$select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid$$;
 grant usage on schema auth to anon,authenticated;
 revoke create on schema public from public;
 `);
 for(const m of sql.matchAll(/GRANT SELECT \(([^)]+)\) ON public\.(\w+) TO austa_public_feed_reader;/g)){
  const name=m[2]==='public_service_provider_listings'?'service_provider_listings':m[2];
  let cols=new Set(m[1].split(',').concat(['address','latitude','longitude']));
  if(name==='vehicle_listings'){cols.add('vin');cols.delete('vin_public');cols.delete('details');}
  if(name==='service_provider_listings')cols.add('expires_at');
  await db.exec(`create table public.${name}(${[...cols].map(c=>c+' '+columnType(c)+(c==='id'?' primary key':'')).join(',')});
    alter table public.${name} enable row level security;
    create policy active on public.${name} for select using(status='active');
    create policy owner on public.${name} for select to authenticated using(owner_id=auth.uid());
    grant select on public.${name} to anon,authenticated;
    grant insert,update on public.${name} to authenticated;
    create policy owner_insert on public.${name} for insert to authenticated with check(owner_id=auth.uid());
    create policy owner_update on public.${name} for update to authenticated using(owner_id=auth.uid()) with check(owner_id=auth.uid());`);
 }
 await db.exec(`create function public.v355_provider_public_visible(uuid) returns boolean language sql stable as $$select true$$;
 create view public.public_service_provider_listings as select * from public.service_provider_listings where status='active';
 `);
 await db.exec(vehicleGuard);
 await db.query("insert into public.vehicle_listings(id,owner_id,status,listing_type,brand,vin,details,address,created_at,published_at,expires_at) values($1,$2,'active','sale','Fixture','1HGCM82633A004352','{\"equipment\":[\"ABS\"]}','hidden fixture',now(),now(),now()+interval '1 day')",[ids.vehicle,owner]);
 await db.query("insert into public.vehicle_listings(id,owner_id,status,listing_type,brand,vin,created_at,published_at,expires_at) values($1,$2,'active','sale','Expired','1HGCM82633A004352',now(),now()-interval '31 days',now()-interval '1 day')",[ids.expired,owner]);
 const malicious={part_name:'Fixture',equipment:['Orijinal ehtiyat hissəsi','private string',{email:'synthetic@example.invalid'}],email:'synthetic@example.invalid',tax_id:'synthetic',company_name:{secret:'hidden'},unknown:{key:'hidden'}};
 await db.query("insert into public.marketplace_listings(id,owner_id,status,category,title,details,address,created_at,published_at,expires_at) values($1,$2,'active','parts','Fixture',$3,'private address',now(),now(),now()+interval '1 day')",[ids.marketplace,owner,JSON.stringify(malicious)]);
 await db.query("insert into public.auto_dealer_listings(id,owner_id,status,dealer_name,details,address,created_at,published_at,expires_at) values($1,$2,'active','Fixture',$3,'private address',now(),now(),now()+interval '1 day')",[ids.dealer,owner,JSON.stringify({email:'synthetic@example.invalid',tax_id:'hidden',brands:'Public brand',equipment:['private string']})]);
 await db.query("insert into public.service_provider_listings(id,owner_id,status,provider_type,title,details,address,created_at,published_at,expires_at) values($1,$2,'active','service','Fixture',$3,'private address',now(),now(),now()+interval '1 day')",[ids.provider,owner,JSON.stringify({service_category:'leasing',company_name:'Public company',email:'synthetic@example.invalid',legal_name:'private',rate:{secret:'hidden'}})]);
 return db;
}
test('dedicated non-login reader applies RLS, public DTO strips raw JSON, private VIN and location',async()=>{
 const db=await fixture();try {
 await db.exec(sql);
 await db.query("update public.vehicle_listings set fuel_type='Petrol' where id=$1",[ids.vehicle]);
 await db.exec('set role anon');
 const rows=(await db.query('select source,id,payload from public.austa_public_listing_feed order by source')).rows;
 assert.equal(rows.length,4);
 assert(!rows.some(r=>r.id===ids.expired));
 const s=JSON.stringify(rows);for(const forbidden of ['synthetic@example.invalid','private address','hidden fixture','private string','1HGCM82633A004352','tax_id','legal_name','"secret"','"unknown"'])assert(!s.includes(forbidden),forbidden);
 assert.deepEqual(rows.find(r=>r.id===ids.vehicle).payload.details,{equipment:['ABS']});
 const filtered=(await db.query("select id from public.austa_public_listing_page(p_category=>'cars',p_filters=>'{\"fuel_type\":\"Petrol\"}')")).rows;
 assert.deepEqual(filtered,[{id:ids.vehicle}]);
 assert.deepEqual(rows.find(r=>r.id===ids.marketplace).payload.details,{part_name:'Fixture',equipment:['Orijinal ehtiyat hissəsi']});
 await db.exec('reset role');
 assert.equal((await db.query("select pg_has_role('anon','austa_public_feed_reader','MEMBER') member")).rows[0].member,false);
 assert.equal((await db.query("select pg_has_role('authenticated','austa_public_feed_reader','MEMBER') member")).rows[0].member,false);
 const roles=(await db.query("select rolcanlogin,rolbypassrls,rolsuper from pg_roles where rolname='austa_public_feed_reader'")).rows[0];
 assert.deepEqual(roles,{rolcanlogin:false,rolbypassrls:false,rolsuper:false});
 assert.equal((await db.query("select pg_get_userbyid(relowner) owner from pg_class where oid='public.austa_public_listing_feed'::regclass")).rows[0].owner,'austa_public_feed_reader');
 assert.equal((await db.query("select has_column_privilege('austa_public_feed_reader','public.vehicle_listings','vin','SELECT') as vin")).rows[0].vin,false);
 // Explicit consent permits only the active consented VIN.
 await db.query('update public.vehicle_listings set vin_public=true where id=$1',[ids.vehicle]);
 await db.exec('set role anon');
 assert.equal((await db.query('select payload->>\'vin\' vin from public.austa_public_listing_feed where id=$1',[ids.vehicle])).rows[0].vin,'1HGCM82633A004352');
 }finally{await db.close();}
});

test('owner-only raw listing read and exact media references preserve public cards and private owner workflow',async()=>{
 const db=await fixture();try{
 await db.exec(sql);
 const compat=fs.readFileSync(path.join(dir,'20261214011000_v428_public_listing_read_compat.sql'),'utf8');
 const lockdown=fs.readFileSync(path.join(dir,'20261214012000_v428_raw_listing_owner_read_lock.sql'),'utf8');
 await db.exec(compat);
 await db.exec(`create schema storage;grant usage on schema storage to anon,authenticated;
 create table storage.objects(id uuid primary key,bucket_id text,name text);
 alter table storage.objects enable row level security;
 grant select on storage.objects to anon,authenticated;
 create policy old_storage_public on storage.objects for select using(true);`);
 for(const [t,parent] of [['listing_media','vehicle_listings'],['marketplace_listing_media','marketplace_listings'],['auto_dealer_media','auto_dealer_listings']]){
  await db.exec(`create table public.${t}(id uuid primary key,owner_id uuid,listing_id uuid,storage_path text,poster_path text,media_type text);
  alter table public.${t} enable row level security;grant select on public.${t} to anon,authenticated;
  create policy legacy_parent_read on public.${t} for select using(exists(select 1 from public.${parent} p where p.id=listing_id and (p.status='active' or p.owner_id=auth.uid())));
  create policy legacy_owner on public.${t} for select to authenticated using(owner_id=auth.uid());`);
 }
 const activePath=owner+'/'+ids.marketplace+'/active.jpg',expiredPath=owner+'/'+ids.expired+'/expired.jpg',orphanPath=owner+'/'+ids.marketplace+'/not-referenced.jpg';
 await db.query("insert into public.marketplace_listing_media values('00000000-0000-0000-0000-000000000020',$1,$2,$3,null,'image')",[owner,ids.marketplace,activePath]);
 await db.query("insert into public.listing_media values('00000000-0000-0000-0000-000000000021',$1,$2,$3,null,'image')",[owner,ids.expired,expiredPath]);
 await db.query("insert into storage.objects values('00000000-0000-0000-0000-000000000030','marketplace-media',$1),('00000000-0000-0000-0000-000000000031','listing-media',$2),('00000000-0000-0000-0000-000000000032','marketplace-media',$3)",[activePath,expiredPath,orphanPath]);
 await db.exec(lockdown);
 const read=async(q,params=[]) => (await db.query(q,params)).rows;
 await db.exec('set role anon');
 for(const t of ['vehicle_listings','marketplace_listings','auto_dealer_listings','service_provider_listings'])assert.equal((await read('select count(*)::int n from public.'+t))[0].n,0);
 assert.equal((await read('select count(*)::int n from public.austa_public_listing_feed'))[0].n,4);
 assert.deepEqual((await read('select address,vin,details from public.austa_public_vehicle_listings'))[0],{address:null,vin:null,details:{equipment:['ABS']}});
 assert.equal((await read('select count(*)::int n from public.marketplace_listing_media'))[0].n,1);
 assert.equal((await read('select count(*)::int n from public.listing_media'))[0].n,0);
 assert.deepEqual((await read('select name from storage.objects')).map(x=>x.name),[activePath]);
 await db.exec('reset role;set role authenticated');
 await db.query("select set_config('request.jwt.claim.sub',$1,false)",[other]);
 assert.equal((await read('select count(*)::int n from public.marketplace_listings'))[0].n,0);
 assert.equal((await read('select count(*)::int n from public.austa_public_marketplace_listings'))[0].n,1);
 await db.query("select set_config('request.jwt.claim.sub',$1,false)",[owner]);
 assert.equal((await read('select details from public.marketplace_listings'))[0].details.email,'synthetic@example.invalid');
 assert.equal((await read("select count(*)::int n from public.vehicle_listings"))[0].n,2);
 assert.equal((await read("update public.vehicle_listings set brand='Owner edit' where id=$1 returning id",[ids.vehicle])).length,1);
 assert.equal((await read('select count(*)::int n from storage.objects'))[0].n,3);
 await db.exec('reset role');
 assert.equal((await read('select count(*)::int n from public.marketplace_listings'))[0].n,1);
 }finally{await db.close();}
});

test('V4.38 dealer category includes the same verified canonical sale ID once, but Home cars and legacy dealer streams stay unchanged',async()=>{
 const db=await fixture();try{
 await db.exec(sql);
 await db.exec("create table seller_profiles(id uuid primary key,display_name text,business_type text,status text,verification_status text);alter table seller_profiles enable row level security;create policy public_verified on seller_profiles for select to anon,authenticated using(status='active' and verification_status='verified');grant select(id,display_name,business_type,status,verification_status) on seller_profiles to anon,authenticated;");
 const seller='00000000-0000-0000-0000-000000000099';
 await db.query("insert into seller_profiles values($1,'Synthetic dealer','dealer','active','verified')",[seller]);
 await db.query("update vehicle_listings set seller_profile_id=$1,description=$2 where id=$3",[seller,'Fixture\n\nA-USTA xüsusiyyətləri (v1):\nSatış növü: Sifarişlə',ids.vehicle]);
 await db.exec(fs.readFileSync(path.join(dir,'20261219121000_v438_dealer_category_feed.sql'),'utf8'));
 await db.exec('set role anon');
 const listed=(await db.query("select id,source,category from austa_public_dealer_listing_page(p_category=>'dealer')")).rows;
 assert.equal(listed.length,2);assert.deepEqual(listed.find(r=>r.id===ids.vehicle),{id:ids.vehicle,source:'vehicle',category:'cars'});
 assert.deepEqual((await db.query("select id from austa_public_dealer_listing_page(p_category=>'dealer',p_filters=>'{\"order_type\":\"order\"}')")).rows,[{id:ids.vehicle}]);
 assert.deepEqual((await db.query("select id from austa_public_listing_page(p_category=>'cars')")).rows,[{id:ids.vehicle}]);
 assert.deepEqual((await db.query("select id from austa_public_listing_page(p_category=>'dealer')")).rows,[{id:ids.dealer}]);
 await db.exec('reset role');await db.query("update seller_profiles set verification_status='pending' where id=$1",[seller]);await db.exec('set role anon');
 assert.deepEqual((await db.query("select id from austa_public_dealer_listing_page(p_category=>'dealer')")).rows,[{id:ids.dealer}]);
 }finally{await db.close();}
});

test('V4.47 unified parts, exact moto type, verified salon directory and retained privacy',async()=>{
 const db=await fixture();
 try {
  await db.exec(sql);
  await db.exec(`create table seller_profiles(id uuid primary key,display_name text,business_type text,status text,verification_status text,official_status text,created_at timestamptz default now());
    alter table seller_profiles enable row level security;
    create policy public_verified on seller_profiles for select to anon,authenticated using(status='active' and verification_status='verified');
    grant select(id,business_type,status,verification_status) on seller_profiles to anon,authenticated;
    create table business_cabinet_settings(seller_profile_id uuid,sector text constraint business_cabinet_settings_sector_check check(sector in ('dealer','rent','moto','service','leasing','insurance','sober_driver')),public_consent boolean,description text,address text,working_hours text);
    alter table business_cabinet_settings enable row level security;
    create function austa_business_sector_type(p_sector text) returns text language sql as $$select p_sector$$;
    create function austa_get_public_business_cabinet(p_seller_profile_id uuid) returns table(id uuid,display_name text,business_type text,sector text,official_status text,created_at timestamptz,description text,address text,working_hours text) language sql stable security definer set search_path='' as $$select s.id,s.display_name,s.business_type,b.sector,s.official_status,s.created_at,case when b.public_consent then b.description end,case when b.public_consent then b.address end,case when b.public_consent then b.working_hours end from public.seller_profiles s join public.business_cabinet_settings b on b.seller_profile_id=s.id where s.id=p_seller_profile_id and s.status='active' and s.verification_status='verified'$$;`);
  await db.exec(fs.readFileSync(path.join(dir,'20261221130000_v447_marketplace_directory.sql'),'utf8'));
  const a='00000000-0000-0000-0000-000000000021',b='00000000-0000-0000-0000-000000000022',m1='00000000-0000-0000-0000-000000000023',m2='00000000-0000-0000-0000-000000000024';
  for(const [id,cat,details,promo] of [[a,'accessories',{accessory_type:'GPS naviqatorlar',email:'private'},'premium'],[b,'parts',{part_category:'Motor'},null],[m1,'moto',{moto_type:'Motosiklet'},null],[m2,'moto',{moto_type:'Qar motosikleti'},null]]){
   await db.query("insert into marketplace_listings(id,owner_id,status,category,title,details,created_at,published_at,expires_at,promotion_type,promotion_started_at,promotion_until) values($1,$2,'active',$3,'Synthetic',$4,now(),now(),now()+interval '1 day',$5,now()-interval '1 hour',now()+interval '1 day')",[id,owner,cat,JSON.stringify(details),promo]);
  }
  for(const [id,sector,status,verification,consent] of [[a,'dealer','active','verified',true],[b,'dealer','pending','pending',true],[m1,'rent','active','verified',true],[m2,'dealer','active','verified',false]]){
   await db.query("insert into seller_profiles(id,display_name,business_type,status,verification_status,official_status) values($1,'Synthetic','dealer',$2,$3,'none')",[id,status,verification]);
   await db.query("insert into business_cabinet_settings values($1,$2,$3,'Public description','Private unless consented','09:00')",[id,sector,consent]);
  }
  await db.exec(`create schema storage;
   create table storage.buckets(id text primary key,name text,public boolean,file_size_limit bigint,allowed_mime_types text[]);
   create table storage.objects(id uuid primary key default gen_random_uuid(),bucket_id text,name text,unique(bucket_id,name));
   alter table storage.objects enable row level security; grant usage on schema storage to anon,authenticated; grant select,insert,update,delete on storage.objects to anon,authenticated;
   create policy broad_fixture on storage.objects for all to anon,authenticated using (true) with check (true);
   create table cabinet_fixture_owner (id uuid,owner_id uuid);
   create function austa_get_my_business_cabinets() returns table(id uuid,sector text) language sql stable security definer set search_path='' as $$select c.id,b.sector from public.cabinet_fixture_owner c join public.business_cabinet_settings b on b.seller_profile_id=c.id where c.owner_id=auth.uid()$$;
   revoke all on function austa_get_my_business_cabinets() from public,anon;grant execute on function austa_get_my_business_cabinets() to authenticated;`);
  await db.query('insert into cabinet_fixture_owner values ($1,$2),($3,$4),($5,$2)',[a,owner,m2,other,b]);
  await db.query("update seller_profiles set display_name='Alpha Autos',official_status='approved' where id=$1",[a]);
  await db.query("update seller_profiles set display_name='Beta Motors' where id=$1",[m2]);
  await db.query("update vehicle_listings set seller_profile_id=$1,brand='BMW',phone='+994500000000' where id=$2",[a,ids.vehicle]);
  await db.query("update vehicle_listings set seller_profile_id=$1 where id=$2",[a,ids.expired]);
  await db.query("update marketplace_listings set seller_profile_id=$1 where id=$2",[a,b]);
  await db.exec(fs.readFileSync(path.join(dir,'20261221140000_v447_salon_vitrine.sql'),'utf8'));
  await db.exec('set role anon');
  const filtered=(await db.query("select * from austa_public_salon_directory_v2(p_name=>'ALPHA',p_brand=>'bmw',p_official_only=>true)")).rows;
  assert.deepEqual(filtered.map(row=>row.id),[a]);assert.equal(Number(filtered[0].listing_count),2);assert.equal(filtered[0].public_phone,'+994500000000');
  assert.deepEqual((await db.query("select id from austa_public_salon_directory_v2(p_name=>'Beta')")).rows,[{id:m2}]);
  assert.equal((await db.query("select id from austa_public_salon_directory_v2(p_brand=>'Not present')")).rows.length,0);
  assert.equal((await db.query("select id from austa_public_salon_directory_v2(p_name=>'%' )")).rows.length,0);
  assert.equal((await db.query("select id from austa_public_salon_directory_v2(p_after_id=>$1,p_official_only=>true)",[a])).rows.length,0);
  await assert.rejects(db.query('insert into seller_profile_public_banners values($1,$2,true)',[a,a+'/banner.jpg']),{code:'42501'});
  await db.exec('reset role;set role authenticated');await db.query("select set_config('request.jwt.claim.sub',$1,false)",[owner]);
  await db.query('insert into seller_profile_public_banners values($1,$2,false)',[a,a+'/banner.jpg']);
  await db.query("insert into storage.objects(bucket_id,name) values('seller-profile-banners',$1)",[a+'/banner.jpg']);
  await db.query('insert into seller_profile_public_banners values($1,$2,true)',[b,b+'/banner.jpg']);
  await db.query("insert into storage.objects(bucket_id,name) values('seller-profile-banners',$1)",[b+'/banner.jpg']);
  await assert.rejects(db.query('insert into seller_profile_public_banners values($1,$2,true)',[m2,m2+'/banner.jpg']),{code:'42501'});
  await db.exec('reset role;set role anon');assert.equal((await db.query('select * from seller_profile_public_banners')).rows.length,0);assert.equal((await db.query("select * from storage.objects where bucket_id='seller-profile-banners'")).rows.length,0);
  await db.exec('reset role;set role authenticated');await db.query("update seller_profile_public_banners set public_consent=true where seller_profile_id=$1",[a]);
  await db.query("select set_config('request.jwt.claim.sub',$1,false)",[other]);
  assert.equal((await db.query("update seller_profile_public_banners set public_consent=false where seller_profile_id=$1 returning *",[a])).rows.length,0);
  assert.equal((await db.query("update storage.objects set name=name where bucket_id='seller-profile-banners' and name=$1 returning *",[a+'/banner.jpg'])).rows.length,0);
  await db.exec('reset role;set role anon');assert.deepEqual((await db.query('select seller_profile_id from seller_profile_public_banners')).rows,[{seller_profile_id:a}]);assert.deepEqual((await db.query("select name from storage.objects where bucket_id='seller-profile-banners'")).rows,[{name:a+'/banner.jpg'}]);
  await db.exec('reset role;set role authenticated');await db.query("select set_config('request.jwt.claim.sub',$1,false)",[owner]);await db.query("update seller_profile_public_banners set public_consent=false where seller_profile_id=$1",[a]);
  await db.exec('reset role;set role anon');assert.equal((await db.query('select * from seller_profile_public_banners')).rows.length,0);
  const salons=(await db.query("select * from austa_public_salon_directory()")).rows;
  assert.deepEqual(salons.map(x=>x.id),[a,m2]);assert.equal(salons[0].address,'Private unless consented');assert.equal(salons[1].address,null);assert(!Object.hasOwn(salons[0],'owner_id'));
  const all=(await db.query("select category,id,sort_bucket,payload from austa_public_parts_listing_page(p_page_size=>1)")).rows;
  assert.equal(all[0].id,a);assert.equal(all[0].sort_bucket,0);assert.equal(all[0].payload.details.email,undefined);
  assert.equal((await db.query("select count(*)::int n from austa_public_parts_listing_page(p_filters=>'{\"catalog_scope\":\"accessories\",\"accessory_type\":\"GPS naviqatorlar\"}')")).rows[0].n,1);
  assert.equal((await db.query("select count(*)::int n from austa_public_parts_listing_page(p_filters=>'{\"catalog_scope\":\"parts\"}')")).rows[0].n,2);
  assert.deepEqual((await db.query("select id from austa_public_listing_page(p_category=>'moto',p_filters=>'{\"moto_type\":\"Motosiklet\"}')")).rows,[{id:m1}]);
  await assert.rejects(db.query('select * from business_cabinet_settings'),{code:'42501'});
  await db.exec('reset role');
  assert.equal((await db.query("select austa_business_sector_type('store') as t")).rows[0].t,'store');
  await db.exec(fs.readFileSync(path.join(dir,'20261221150000_v448_business_vitrines.sql'),'utf8'));
  await db.query('insert into cabinet_fixture_owner values ($1,$2)',[m1,owner]);
  const sectorFixtures=['service','leasing','insurance','store','moto','sober_driver'];
  for(let i=0;i<sectorFixtures.length;i++){
   const id='00000000-0000-0000-0000-00000000010'+i, sector=sectorFixtures[i];
   await db.query("insert into seller_profiles(id,display_name,business_type,status,verification_status,official_status) values($1,$2,$3,'active','verified','none')",[id,'Synthetic '+sector,sector]);
   await db.query("insert into business_cabinet_settings values($1,$2,true,'Public description','Public address','09:00')",[id,sector]);
   await db.query('insert into cabinet_fixture_owner values ($1,$2)',[id,owner]);
  }
  await db.exec('set role anon');
  for(let i=0;i<sectorFixtures.length;i++){
   const id='00000000-0000-0000-0000-00000000010'+i;
   const rows=(await db.query('select * from austa_public_business_directory_v448($1)',[sectorFixtures[i]])).rows;
   assert.deepEqual(rows.map(x=>x.id),[id]);assert.equal(Number(rows[0].listing_count),0);assert(!Object.hasOwn(rows[0],'owner_id'));
  }
  assert.deepEqual((await db.query("select id from austa_public_business_directory_v448('invalid')")).rows,[]);
  assert.deepEqual((await db.query("select id from austa_public_business_directory_v448('dealer')")).rows,[{id:a},{id:m2}]);
  await db.exec('reset role;set role authenticated');
  await db.query("select set_config('request.jwt.claim.sub',$1,false)",[owner]);
  await db.query('insert into seller_profile_public_banners values($1,$2,true)',[m1,m1+'/banner.jpg']);
  await db.query("insert into storage.objects(bucket_id,name) values('seller-profile-banners',$1)",[m1+'/banner.jpg']);
  await db.query("select set_config('request.jwt.claim.sub',$1,false)",[other]);
  assert.equal((await db.query("update seller_profile_public_banners set public_consent=false where seller_profile_id=$1 returning *",[m1])).rows.length,0);
  await assert.rejects(db.query("insert into storage.objects(bucket_id,name) values('seller-profile-banners',$1)",[m1+'/unauthorized.jpg']),{code:'42501'});
  await db.exec('reset role;set role anon');
  assert.deepEqual((await db.query('select seller_profile_id from seller_profile_public_banners')).rows,[{seller_profile_id:m1}]);
  assert.deepEqual((await db.query("select name from storage.objects where bucket_id='seller-profile-banners'")).rows,[{name:m1+'/banner.jpg'}]);
  await db.exec('reset role');

 }finally{await db.close();}
});
