const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');

const root=path.resolve(__dirname,'../..');
const base=fs.readFileSync(path.join(root,'supabase/migrations/20261205150000_v420_vehicle_maintenance_reminders.sql'),'utf8');
const followup=fs.readFileSync(path.join(root,'supabase/migrations/20261205160000_v420_maintenance_completion_push_order.sql'),'utf8');

test('maintenance reminders use additive owner RLS, narrow grants and no fabricated mileage',()=>{
 assert.match(base,/ALTER TABLE public\.vehicle_service_records ALTER COLUMN mileage_km DROP NOT NULL/);
 assert.match(base,/CREATE TABLE public\.vehicle_maintenance_reminders/);
 assert.match(base,/ALTER TABLE public\.vehicle_maintenance_reminders ENABLE ROW LEVEL SECURITY/);
 assert.match(base,/USING\(EXISTS\(SELECT 1 FROM public\.vehicles v WHERE v\.id=vehicle_id AND v\.user_id=\(SELECT auth\.uid\(\)\)\)\)/);
 assert.match(base,/GRANT INSERT\(vehicle_id,service_key,service_label/);
 assert.doesNotMatch(base,/GRANT (?:INSERT|UPDATE) ON public\.vehicle_maintenance_reminders TO authenticated/);
 assert.match(base,/CHECK\(service_key<>'custom' OR custom_label IS NOT NULL\)/);
});

test('completion stores service history atomically and serializes cycle ownership',()=>{
 assert.match(base,/CREATE FUNCTION public\.complete_vehicle_maintenance_reminder\(p_reminder_id uuid,p_cycle integer,p_service_date date,p_mileage integer\)/);
 assert.match(base,/LANGUAGE plpgsql SECURITY DEFINER SET search_path=''/);
 assert.match(base,/owned\.user_id=actor FOR UPDATE OF m/);
 assert.match(base,/IF r\.cycle<>p_cycle THEN RAISE EXCEPTION/);
 assert.match(base,/INSERT INTO public\.vehicle_service_records/);
 assert.match(base,/last_completed_record_id=history\.id/);
 assert.match(followup,/UPDATE public\.vehicle_maintenance_reminders SET last_service_date=.*last_completed_record_id=history\.id/);
 assert.match(followup,/UPDATE public\.vehicles SET mileage=p_mileage/);
 assert.ok(followup.indexOf('UPDATE public.vehicle_maintenance_reminders')<followup.indexOf('UPDATE public.vehicles'), 'advance the cycle before the mileage notification trigger runs');
});

test('mileage push uses the existing idempotent outbox and a strict reminder target',()=>{
 assert.match(base,/austa_private\.enqueue_notification\(NEW\.user_id,event_key,'service_reminder'/);
 assert.match(base,/maintenance:'\|\|r\.id::text\|\|':'\|\|r\.cycle::text\|\|':km:'/);
 assert.match(base,/CREATE TRIGGER v420_vehicle_maintenance_mileage_push AFTER UPDATE OF mileage ON public\.vehicles/);
 assert.match(base,/target_path ~ '\^\/maintenance\\\?vehicle_id=\[0-9a-fA-F\]\{8\}.*reminder_id=/);
 assert.match(base,/NEW\.mileage IS NULL OR/);
});
