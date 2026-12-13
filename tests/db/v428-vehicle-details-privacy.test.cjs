const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const {PGlite}=require('@electric-sql/pglite');
const sql=fs.readFileSync(path.join(__dirname,'../../supabase/migrations/20261214000000_v428_vehicle_details_privacy.sql'),'utf8');
const catalog=require('../../mobile/src/data/listing-equipment.json');
const owner='00000000-0000-0000-0000-000000000001', other='00000000-0000-0000-0000-000000000002';
const id='00000000-0000-0000-0000-000000000003';
const fixture=`create role anon;create role authenticated;create role service_role;
 create schema auth;create schema austa_private;
 create function auth.uid() returns uuid language sql stable as $$select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid$$;
 grant usage on schema auth to anon,authenticated;
 create table public.vehicle_listings(id uuid primary key,owner_id uuid,listing_type text,status text);
 alter table public.vehicle_listings enable row level security;
 create policy public_active on public.vehicle_listings for select using(status='active');
 create policy owner_read on public.vehicle_listings for select to authenticated using(owner_id=auth.uid());
 create policy owner_insert on public.vehicle_listings for insert to authenticated with check(owner_id=auth.uid());
 create policy owner_update on public.vehicle_listings for update to authenticated using(owner_id=auth.uid()) with check(owner_id=auth.uid());
 grant select on public.vehicle_listings to anon;
 grant select,insert,update on public.vehicle_listings to authenticated;
 insert into public.vehicle_listings values('${id}','${owner}','sale','active');`;
test('production-style table-wide grants expose only catalog equipment; raw JSON writes rejected',async()=>{
 const db=new PGlite();
 try {
 await db.exec(fixture);
 await db.exec(sql);
 const read=async(q,params=[]) => (await db.query(q,params)).rows;
 assert.deepEqual((await read('select details from public.vehicle_listings'))[0].details,{});
 await db.exec('set role anon');
 assert.deepEqual((await read('select details from public.vehicle_listings'))[0].details,{});
 await assert.rejects(db.query("update public.vehicle_listings set details='{}'"));
 await db.exec('reset role;set role authenticated;');
 await db.query("select set_config('request.jwt.claim.sub',$1,false)",[other]);
 assert.equal((await db.query("update public.vehicle_listings set details='{}' returning id")).rows.length,0);
 await db.query("select set_config('request.jwt.claim.sub',$1,false)",[owner]);
 await db.query('update public.vehicle_listings set details=$1 where id=$2',[JSON.stringify({equipment:JSON.stringify(['ESP','ABS'])}),id]);
 assert.deepEqual((await read('select details from public.vehicle_listings'))[0].details,{equipment:['ABS','ESP']});
 for(const invalid of [{tax_id:'private-fixture'}, {equipment:['ABS',{private:'secret'}]}, {equipment:['private@example.invalid']}, {equipment:'not-json'}, {equipment:['ABS','ABS']}, {equipment:['Uşaq oturacağı']}, {equipment:['ABS'],email:'private-fixture'}]){
  await assert.rejects(db.query('update public.vehicle_listings set details=$1 where id=$2',[JSON.stringify(invalid),id]),/catalog equipment|Invalid equipment/);
 }
 assert.deepEqual((await read('select details from public.vehicle_listings'))[0].details,{equipment:['ABS','ESP']});
 await db.exec('reset role;set role anon');
 assert.deepEqual((await read('select details from public.vehicle_listings'))[0].details,{equipment:['ABS','ESP']});
 await db.exec('reset role');
 for(const [type,key] of [['sale','cars'],['rent','rent']]){
  const values=catalog[key];
  const result=await read('select public.austa_vehicle_public_details($1::jsonb,$2) as details',[JSON.stringify({equipment:JSON.stringify(values),private:'secret'}),type]);
  assert.deepEqual(result[0].details.equipment,values);
 }
 assert.equal((await read('select count(*)::int n from public.vehicle_listings'))[0].n,1);
 } finally{await db.close();}
});
test('legacy arbitrary JSON aborts transaction without rewriting or publishing any original data',async()=>{
 const db=new PGlite();
 try {
 await db.exec(fixture);
 await db.exec(`alter table public.vehicle_listings add column details jsonb not null default '{}';update public.vehicle_listings set details='{"equipment":["ABS",{"email":"private-fixture@example.invalid"}],"tax_id":"private-fixture"}';revoke select on public.vehicle_listings from anon,authenticated;`);
 await assert.rejects(db.exec(sql),/Legacy vehicle details need private preservation/);
 await db.exec('rollback');
 const {rows}=await db.query('select details from public.vehicle_listings');
 assert.equal(rows[0].details.tax_id,'private-fixture');
 assert.equal((await db.query("select to_regprocedure('public.austa_vehicle_public_details(jsonb,text)') is null as absent")).rows[0].absent,true);
 } finally{await db.close();}
});
