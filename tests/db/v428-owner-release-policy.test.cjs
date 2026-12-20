const {test}=require('node:test'), assert=require('node:assert/strict');
const fs=require('node:fs'), path=require('node:path'), {randomUUID}=require('node:crypto');
const {PGlite}=require('@electric-sql/pglite');
const dir=path.resolve(__dirname,'../../supabase/migrations');
const read=name=>fs.readFileSync(path.join(dir,name),'utf8');
const forward=read('20261213155803_v428_owner_release_policy.sql');
async function fixture(){
 const db=new PGlite();
 await db.exec(`
  CREATE ROLE anon; CREATE ROLE authenticated;
  CREATE SCHEMA auth; CREATE SCHEMA austa_private;
  CREATE TABLE auth.users(id uuid PRIMARY KEY,email text);
  CREATE FUNCTION auth.uid() RETURNS uuid LANGUAGE sql STABLE AS $$ SELECT nullif(current_setting('request.jwt.claim.sub',true),'')::uuid $$;
  CREATE TABLE public.vehicles(id uuid PRIMARY KEY,user_id uuid NOT NULL,mileage integer,make text,model text);
  CREATE TABLE public.service_orders(id uuid PRIMARY KEY,customer_id uuid NOT NULL,status text NOT NULL,service_category text NOT NULL,vehicle_id uuid REFERENCES public.vehicles(id),completed_at timestamptz,work_report jsonb,service_description text,final_price numeric);
  CREATE TABLE public.vehicle_service_records(id uuid PRIMARY KEY DEFAULT gen_random_uuid(),vehicle_id uuid NOT NULL REFERENCES public.vehicles(id),service_date date NOT NULL,mileage_km integer NOT NULL CHECK(mileage_km>=0),category text NOT NULL,work_performed text NOT NULL,parts_replaced text NOT NULL DEFAULT '',cost_amount numeric,currency text NOT NULL DEFAULT 'AZN',notes text NOT NULL DEFAULT '',source text NOT NULL DEFAULT 'user_entered' CHECK(source='user_entered'),next_service_date date,next_service_mileage_km integer);
  ALTER TABLE public.vehicles ENABLE ROW LEVEL SECURITY;
  ALTER TABLE public.vehicle_service_records ENABLE ROW LEVEL SECURITY;
  CREATE TABLE austa_private.user_notifications(target_path text);
  CREATE TABLE austa_private.notification_outbox(id uuid);
  CREATE FUNCTION austa_private.enqueue_notification(uuid,text,text,text,text,text) RETURNS void LANGUAGE plpgsql AS $$ BEGIN RETURN; END $$;
 `);
 for(const file of ['20261205150000_v420_vehicle_maintenance_reminders.sql','20261205160000_v420_maintenance_completion_push_order.sql','20261207160000_v4225_service_order_history.sql','20261208130000_gmail_auth_policy.sql'])await db.exec(read(file));
 return db;
}
test('forward policy allows non-Gmail domain while preserving existing accounts, NOT NULL, owner checks and idempotency',async()=>{
 const db=await fixture();try{
  const actor=randomUUID(), v=randomUUID(),order=randomUUID(),r=randomUUID(),other=randomUUID();
  await db.query('INSERT INTO auth.users VALUES ($1,$2)',[actor,'Owner@gmail.com']);
  await assert.rejects(db.query('INSERT INTO auth.users VALUES($1,$2)',[other,'user@example.com']),/requires a Gmail address/);
  await db.exec(forward);
  await db.exec(forward);
  await db.query('INSERT INTO auth.users VALUES($1,$2)',[other,'user@example.com']);
  assert.equal((await db.query('SELECT count(*)::int AS n FROM auth.users')).rows[0].n,2);
  await db.query("INSERT INTO public.vehicles VALUES($1,$2,NULL,'Test','Model')",[v,actor]);
  await db.query("SELECT set_config('request.jwt.claim.sub',$1,false)",[actor]);
  await db.query("INSERT INTO public.vehicle_maintenance_reminders(id,vehicle_id,service_key,service_label,next_service_date,interval_days) VALUES($1,$2,'engine_oil','Oil',current_date,30)",[r,v]);
  await assert.rejects(db.query('SELECT * FROM public.complete_vehicle_maintenance_reminder($1,1,current_date,NULL)',[r]),e=>e.code==='22023');
  await db.query("INSERT INTO public.service_orders(id,customer_id,status,service_category,vehicle_id,work_report) VALUES($1,$2,'in_progress','mechanic_service',$3,$4)",[order,actor,v,JSON.stringify({assignment_id:randomUUID(),parts_replaced:[],work_performed:'Test service'})]);
  await assert.rejects(db.query("UPDATE public.service_orders SET status='completed' WHERE id=$1",[order]),e=>e.code==='23514'&&/actual vehicle odometer/.test(e.message));
  assert.equal((await db.query('SELECT status FROM public.service_orders WHERE id=$1',[order])).rows[0].status,'in_progress');
  assert.equal((await db.query('SELECT count(*)::int n FROM public.vehicle_service_records')).rows[0].n,0);
  await db.query('UPDATE public.vehicles SET mileage=12345 WHERE id=$1',[v]);
  await db.query('SELECT * FROM public.complete_vehicle_maintenance_reminder($1,1,current_date,12345)',[r]);
  await db.query('SELECT * FROM public.complete_vehicle_maintenance_reminder($1,1,current_date,12345)',[r]);
  await db.query("UPDATE public.service_orders SET status='completed' WHERE id=$1",[order]);
  await db.query("UPDATE public.service_orders SET status='completed' WHERE id=$1",[order]);
  assert.deepEqual((await db.query('SELECT mileage_km FROM public.vehicle_service_records ORDER BY mileage_km')).rows,[{mileage_km:12345},{mileage_km:12345}]);
  await db.query("SELECT set_config('request.jwt.claim.sub',$1,false)",[other]);
  await assert.rejects(db.query('SELECT * FROM public.complete_vehicle_maintenance_reminder($1,2,current_date,12345)',[r]),e=>e.code==='42501');
  assert.equal((await db.query("SELECT attnotnull FROM pg_attribute WHERE attrelid='public.vehicle_service_records'::regclass AND attname='mileage_km'")).rows[0].attnotnull,true);
 }finally{await db.close();}
});
test('forward migration fails closed if prior history has unknown mileage; it neither fabricates nor deletes it',async()=>{
 const db=await fixture();try{
  const v=randomUUID(),actor=randomUUID();
  await db.query("INSERT INTO public.vehicles VALUES($1,$2,NULL,'Test','Model')",[v,actor]);
  await db.query("INSERT INTO public.vehicle_service_records(vehicle_id,service_date,mileage_km,category,work_performed) VALUES($1,current_date,NULL,'other','Prior history')",[v]);
  await assert.rejects(db.exec(forward),/Existing service history has missing mileage/);
  await db.exec('ROLLBACK');
  assert.deepEqual((await db.query('SELECT mileage_km,work_performed FROM public.vehicle_service_records')).rows,[{mileage_km:null,work_performed:'Prior history'}]);
 }finally{await db.close();}
});
