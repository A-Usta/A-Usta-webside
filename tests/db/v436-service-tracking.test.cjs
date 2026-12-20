'use strict';
const {test,before,after}=require('node:test'),assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path'),{PGlite}=require('@electric-sql/pglite');
const root=path.resolve(__dirname,'../..'),read=p=>fs.readFileSync(path.join(root,p),'utf8');
const A='11111111-1111-4111-8111-111111111111',B='22222222-2222-4222-8222-222222222222',C='33333333-3333-4333-8333-333333333333',D='44444444-4444-4444-8444-444444444444';
const orders=['aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa','bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb','cccccccc-cccc-4ccc-8ccc-cccccccccccc'];
let db;
const q=(sql,params=[])=>db.query(sql,params);
async function as(actor,fn,role='authenticated'){
  await db.exec('SET ROLE '+role);await q("select set_config('request.jwt.claim.sub',$1,false)",[actor||'']);
  try{return await fn();}finally{await db.exec('RESET ROLE');}
}
const track=(actor,id,action='read',lat=null,lon=null,accuracy=null,role='authenticated')=>as(actor,async()=> (await q('select public.austa_service_tracking($1,$2,$3,$4,$5) as state',[id,action,lat,lon,accuracy])).rows[0].state,role);
before(async()=>{
 db=new PGlite();
 await db.exec(read('tests/db/fixtures/pre-p2c-contract.sql'));
 await db.exec(`CREATE SCHEMA auth; CREATE SCHEMA austa_private;
 CREATE FUNCTION auth.uid() RETURNS uuid LANGUAGE sql STABLE AS $$SELECT nullif(current_setting('request.jwt.claim.sub',true),'')::uuid$$;
 GRANT USAGE ON SCHEMA auth,austa_private TO anon,authenticated,service_role;
 ALTER TABLE public.service_orders ADD COLUMN provider_stage text;
 INSERT INTO public.profiles(id) VALUES('${A}'),('${B}'),('${C}'),('${D}');`);
 for(const [i,category] of ['mechanic_service','tow_service','cargo_service'].entries()){
  await q("insert into public.service_orders(id,customer_id,service_category,status,provider_stage,latitude,longitude) values($1,$2,$3,'accepted','en_route',40.4,49.8)",[orders[i],A,category]);
  await q("insert into public.service_order_assignments(order_id,provider_id,provider_type,status) values($1,$2,$3,'accepted'),($1,$4,$3,'offered')",[orders[i],B,['mechanic','tow','cargo'][i],C]);
 }
 await db.exec(read('supabase/migrations/20261219100000_v436_private_service_tracking.sql'));
});
after(async()=>db?.close());
test('both active parties can see independently shared points in all three categories and stop immediately',async()=>{
 for(const id of orders){
  const empty=await track(A,id);
  assert.equal(empty.role,'customer');assert.equal(empty.provider,null);assert.deepEqual(empty.pickup,{latitude:40.4,longitude:49.8});
  await track(A,id,'share',40.41,49.81,7);
  const seen=await track(B,id,'share',40.42,49.82,8);
  assert.equal(seen.role,'provider');assert.equal(seen.customer.latitude,40.41);assert.equal(seen.provider.longitude,49.82);
  assert.equal((await track(A,id)).provider.latitude,40.42);
  assert.equal((await track(A,id,'stop')).customer,null);
  assert.equal((await track(B,id)).customer,null);
  await track(B,id,'stop');
 }
});
test('anonymous, unassigned and offered providers cannot read, overwrite, stop, or access private table',async()=>{
 for(const actor of [C,D])for(const action of ['read','share','stop'])
  await assert.rejects(track(actor,orders[0],action,...(action==='share'?[40,49,9]:[])),{code:'42501'});
 await assert.rejects(track(null,orders[0],'read',null,null,null,'anon'),{code:'42501'});
 for(const role of ['anon','authenticated','service_role'])
  await assert.rejects(as(A,()=>q('select * from austa_private.service_tracking_positions'),role),{code:'42501'});
 await assert.rejects(as(A,()=>q('delete from austa_private.service_tracking_positions')),{code:'42501'});
});
test('invalid coordinates, action and old points fail closed; zero coordinates are valid',async()=>{
 for(const [lat,lon,acc] of [[91,49,5],[40,181,5],[null,49,5],[40,49,-1],['NaN',49,5],[40,'Infinity',5]])
  await assert.rejects(track(A,orders[0],'share',lat,lon,acc),{code:'22023'});
 await assert.rejects(track(A,orders[0],'read',40,49,5),{code:'22023'});
 await assert.rejects(track(A,orders[0],'unknown'),{code:'22023'});
 assert.equal((await track(A,orders[0],'share',0,0,5)).customer.latitude,0);
 await q("update austa_private.service_tracking_positions set updated_at=now()-interval '91 seconds'");
 assert.equal((await track(B,orders[0])).customer,null);
 assert.equal((await q('select count(*)::int n from austa_private.service_tracking_positions')).rows[0].n,0);
});
test('pending, cancelled, completed and replaced assignments cannot continue tracking; cleanup removes points',async()=>{
 await track(A,orders[0],'share',40,49,5);await track(B,orders[0],'share',40.01,49.01,5);
 await q("update public.service_orders set status='cancelled' where id=$1",[orders[0]]);
 await assert.rejects(track(A,orders[0]),{code:'42501'});
 await assert.rejects(track(B,orders[0],'share',40,49,5),{code:'42501'});
 assert.equal((await q('select count(*)::int n from austa_private.service_tracking_positions')).rows[0].n,0);
 await track(A,orders[1],'share',40,49,5);
 await q("update public.service_order_assignments set status='cancelled' where order_id=$1 and provider_id=$2",[orders[1],B]);
 await assert.rejects(track(B,orders[1]),{code:'42501'});
 await assert.rejects(track(A,orders[1]),{code:'42501'});
 await q("update public.service_order_assignments set status='accepted' where order_id=$1 and provider_id=$2",[orders[1],C]);
 assert.equal((await track(C,orders[1])).customer,null);
 await q("update public.service_orders set status='in_progress' where id=$1",[orders[2]]);
 await q("update public.service_order_assignments set status='in_progress' where order_id=$1 and provider_id=$2",[orders[2],B]);
 await track(B,orders[2],'share',40,49,5);assert.equal((await track(A,orders[2])).provider.latitude,40);
 await q("update public.service_orders set status='completed' where id=$1",[orders[2]]);
 await assert.rejects(track(A,orders[2]),{code:'42501'});
 assert.equal((await q('select count(*)::int n from austa_private.service_tracking_positions')).rows[0].n,0);
 await q("update public.service_orders set status='pending' where id=$1",[orders[1]]);
 await assert.rejects(track(C,orders[1]),{code:'42501'});
});
