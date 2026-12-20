const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const {PGlite}=require('@electric-sql/pglite');

const root=path.join(__dirname,'../..');
const base=fs.readFileSync(path.join(root,'supabase/migrations/20261209120000_v424_provider_service_tariffs.sql'),'utf8');
const migration=fs.readFileSync(path.join(root,'supabase/migrations/20261209140000_v4242_provider_tariff_estimates.sql'),'utf8');

test('V4.24.2 retains tariff model units and rejects unapproved or mismatched order snapshots',async()=>{
 const db=new PGlite();
 try{
  await db.exec("CREATE ROLE anon NOLOGIN; CREATE ROLE authenticated NOLOGIN; CREATE ROLE service_role NOLOGIN BYPASSRLS; CREATE SCHEMA auth; CREATE SCHEMA austa_private; CREATE TABLE auth.users(id uuid PRIMARY KEY); CREATE TABLE public.service_provider_listings(id uuid PRIMARY KEY); CREATE TABLE public.service_orders(id uuid PRIMARY KEY,estimated_price_min numeric(12,2),estimated_price_max numeric(12,2),price_status text);");
  await db.exec(base);await db.exec(migration);
  const user='11111111-1111-4111-8111-111111111111',listing='22222222-2222-4222-8222-222222222222',fixed='33333333-3333-4333-8333-333333333333',hourly='44444444-4444-4444-8444-444444444444';
  await db.query('INSERT INTO auth.users(id) VALUES($1)',[user]);await db.query('INSERT INTO public.service_provider_listings(id) VALUES($1)',[listing]);
  await db.query("INSERT INTO public.provider_service_tariffs(id,provider_listing_id,provider_owner_id,service_code,pricing_model,minimum_minor,maximum_minor,status,created_by,updated_by) VALUES($1,$2,$3,'mechanic_service','fixed',5000,5000,'pending',$3,$3)",[fixed,listing,user]);
  await assert.rejects(db.query("INSERT INTO public.service_orders(id,estimated_price_min,estimated_price_max,price_status,pricing_tariff_id,pricing_service_code,pricing_model,pricing_currency,pricing_calculated_at) VALUES('55555555-5555-4555-8555-555555555555',50,50,'estimated',$1,'mechanic_service','fixed','AZN',now())",[fixed]),/active, approved/);
  await db.query("UPDATE public.provider_service_tariffs SET status='approved',approved_by=$2,approved_at=now(),effective_from=now() WHERE id=$1",[fixed,user]);
  await db.query("INSERT INTO public.service_orders(id,estimated_price_min,estimated_price_max,price_status,pricing_tariff_id,pricing_service_code,pricing_model,pricing_currency,pricing_calculated_at) VALUES('55555555-5555-4555-8555-555555555555',50,50,'estimated',$1,'mechanic_service','fixed','AZN',now())",[fixed]);
  await assert.rejects(db.query("INSERT INTO public.service_orders(id,estimated_price_min,estimated_price_max,price_status,pricing_tariff_id,pricing_service_code,pricing_model,pricing_currency,pricing_calculated_at) VALUES('66666666-6666-4666-8666-666666666666',49,50,'estimated',$1,'mechanic_service','fixed','AZN',now())",[fixed]),/does not match approved tariff/);
  await db.query("INSERT INTO public.service_orders(id,estimated_price_min,estimated_price_max,price_status) VALUES('88888888-8888-4888-8888-888888888888',12.34,23.45,'unknown')");
  await db.query("INSERT INTO public.provider_service_tariffs(id,provider_listing_id,provider_owner_id,service_code,pricing_model,minimum_minor,maximum_minor,unit_code,status,created_by,updated_by) VALUES($1,$2,$3,'tow_service','hourly',1000,2000,'hour','pending',$3,$3)",[hourly,listing,user]);
  await db.query("UPDATE public.provider_service_tariffs SET status='approved',approved_by=$2,approved_at=now(),effective_from=now() WHERE id=$1",[hourly,user]);
  await db.query("INSERT INTO public.service_orders(id,estimated_price_min,estimated_price_max,price_status,pricing_tariff_id,pricing_service_code,pricing_model,pricing_quantity,pricing_unit_code,pricing_currency,pricing_calculated_at) VALUES('77777777-7777-4777-8777-777777777777',25,50,'estimated',$1,'tow_service','hourly',2.5,'hour','AZN',now())",[hourly]);
  await assert.rejects(db.query("INSERT INTO public.provider_service_tariffs(provider_listing_id,provider_owner_id,service_code,pricing_model,minimum_minor,maximum_minor,unit_code,created_by,updated_by) VALUES($1,$2,'bad_hour','hourly',10,20,'km',$2,$2)",[listing,user]),/check constraint/);
  // A tariff is an immutable estimate source. Retiring it after order creation
  // must not block later proposal, customer decision, or final-price stages.
  await db.query("UPDATE public.provider_service_tariffs SET status='retired',updated_by=$2 WHERE id=$1",[fixed,user]);
  for(const status of ['offered','confirmed','rejected','final']){
    await db.query("UPDATE public.service_orders SET price_status=$1 WHERE id='55555555-5555-4555-8555-555555555555'",[status]);
    const saved=await db.query("SELECT price_status,pricing_tariff_id,estimated_price_min,estimated_price_max FROM public.service_orders WHERE id='55555555-5555-4555-8555-555555555555'");
    assert.deepEqual(saved.rows[0],{price_status:status,pricing_tariff_id:fixed,estimated_price_min:'50.00',estimated_price_max:'50.00'});
  }
  const legacy=await db.query("SELECT price_status,estimated_price_min,estimated_price_max,pricing_tariff_id FROM public.service_orders WHERE id='88888888-8888-4888-8888-888888888888'");
  assert.deepEqual(legacy.rows[0],{price_status:'unknown',estimated_price_min:'12.34',estimated_price_max:'23.45',pricing_tariff_id:null});
 }finally{await db.close();}
});
