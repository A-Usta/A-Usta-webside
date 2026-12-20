const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const {randomUUID}=require('node:crypto');
const {PGlite}=require(process.env.P12A_PGLITE_MODULE||'@electric-sql/pglite');

const root=path.resolve(__dirname,'../..');
const migration=fs.readFileSync(path.join(root,'supabase/migrations/20261207160000_v4225_service_order_history.sql'),'utf8');

async function fixture(){
 const db=new PGlite();
 await db.exec(`
  CREATE ROLE anon;
  CREATE ROLE authenticated;
  CREATE SCHEMA austa_private;
  CREATE TABLE public.vehicles(id uuid PRIMARY KEY,user_id uuid NOT NULL,mileage integer);
  CREATE TABLE public.service_orders(id uuid PRIMARY KEY,customer_id uuid NOT NULL,status text NOT NULL,service_category text NOT NULL,vehicle_id uuid REFERENCES public.vehicles(id),completed_at timestamptz,work_report jsonb,service_description text,final_price numeric);
  CREATE TABLE public.vehicle_service_records(id uuid PRIMARY KEY DEFAULT gen_random_uuid(),vehicle_id uuid NOT NULL REFERENCES public.vehicles(id),service_date date NOT NULL,mileage_km integer CHECK(mileage_km>=0),category text NOT NULL CHECK(category IN ('oil_filters','tires_wheels','brakes','engine','transmission','battery_electrical','suspension','cooling','inspection','other')),work_performed text NOT NULL,parts_replaced text NOT NULL DEFAULT '',cost_amount numeric(12,2),currency text NOT NULL DEFAULT 'AZN',notes text NOT NULL DEFAULT '',source text NOT NULL DEFAULT 'user_entered' CHECK(source='user_entered'));
  ALTER TABLE public.vehicle_service_records ENABLE ROW LEVEL SECURITY;
 `);
 await db.exec(migration);
 return db;
}

test('V4.22.5 creates exactly one participant-owned vehicle history row after mechanic completion',async()=>{
 const db=await fixture();
 try{
  const owner=randomUUID(),foreign=randomUUID(),vehicle=randomUUID(),order=randomUUID(),assignment=randomUUID();
  await db.query('INSERT INTO public.vehicles(id,user_id,mileage) VALUES($1,$2,$3)',[vehicle,owner,124500]);
  await db.query(`INSERT INTO public.service_orders(id,customer_id,status,service_category,vehicle_id,completed_at,work_report,service_description,final_price)
   VALUES($1,$2,'in_progress','mechanic_service',$3,'2026-12-07T12:00:00Z',$4::jsonb,'Mühərrik diaqnostikası',125.50)`,[order,owner,vehicle,JSON.stringify({assignment_id:assignment,parts_replaced:['Yağ filtri','Hava filtri'],work_performed:'Mühərrik yoxlanıldı və filtrlər dəyişdirildi.'})]);
  await db.query("UPDATE public.service_orders SET status='completed' WHERE id=$1",[order]);
  await db.query("UPDATE public.service_orders SET status='completed' WHERE id=$1",[order]);
  const rows=await db.query('SELECT * FROM public.vehicle_service_records WHERE source_service_order_id=$1',[order]);
  assert.equal(rows.rows.length,1);
  assert.equal(rows.rows[0].vehicle_id,vehicle);
  assert.equal(rows.rows[0].source,'service_order');
  assert.equal(rows.rows[0].mileage_km,124500);
  assert.equal(rows.rows[0].category,'other');
  assert.match(rows.rows[0].work_performed,/filtrlər dəyişdirildi/);
  assert.equal(rows.rows[0].parts_replaced,'Yağ filtri, Hava filtri');
  assert.equal(Number(rows.rows[0].cost_amount),125.50);
  await assert.rejects(db.query("UPDATE public.vehicle_service_records SET work_performed='Changed outside order' WHERE source_service_order_id=$1",[order]),e=>e.code==='42501');
  await assert.rejects(db.query('DELETE FROM public.vehicle_service_records WHERE source_service_order_id=$1',[order]),e=>e.code==='42501');

  const foreignVehicle=randomUUID(),foreignOrder=randomUUID();
  await db.query('INSERT INTO public.vehicles(id,user_id,mileage) VALUES($1,$2,12)',[foreignVehicle,foreign]);
  await db.query(`INSERT INTO public.service_orders(id,customer_id,status,service_category,vehicle_id,completed_at,work_report,service_description,final_price)
   VALUES($1,$2,'in_progress','mechanic_service',$3,now(),$4::jsonb,'Test',10)`,[foreignOrder,owner,foreignVehicle,JSON.stringify({assignment_id:assignment,parts_replaced:[],work_performed:'Test work report'})]);
  await assert.rejects(db.query("UPDATE public.service_orders SET status='completed' WHERE id=$1",[foreignOrder]),e=>e.code==='42501');
  assert.equal((await db.query('SELECT count(*)::int AS n FROM public.vehicle_service_records WHERE source_service_order_id=$1',[foreignOrder])).rows[0].n,0);
 }finally{await db.close();}
});

test('V4.22.5 migration is additive, RLS-preserving, and idempotent',async()=>{
 const db=await fixture();
 try{
  await db.exec(migration);
  assert.equal((await db.query("SELECT relrowsecurity FROM pg_class WHERE oid='public.vehicle_service_records'::regclass")).rows[0].relrowsecurity,true);
  assert.equal((await db.query("SELECT count(*)::int n FROM pg_trigger WHERE tgname='v4225_service_history_after_complete' AND NOT tgisinternal")).rows[0].n,1);
  assert.equal((await db.query("SELECT count(*)::int n FROM pg_trigger WHERE tgname='v4225_guard_service_order_history' AND NOT tgisinternal")).rows[0].n,1);
 }finally{await db.close();}
});
