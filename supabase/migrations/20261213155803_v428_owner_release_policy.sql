-- Owner policy: valid email domains, mandatory real service-history mileage.
-- Forward only; no existing accounts, history, or other data is deleted.
BEGIN;
DO $preflight$
BEGIN
  IF EXISTS (SELECT 1 FROM public.vehicle_service_records WHERE mileage_km IS NULL) THEN
    RAISE EXCEPTION 'Existing service history has missing mileage; owner review required, no data changed';
  END IF;
  IF to_regprocedure('public.complete_vehicle_maintenance_reminder(uuid,integer,date,integer)') IS NULL
     OR to_regprocedure('austa_private.record_completed_mechanic_service()') IS NULL THEN
    RAISE EXCEPTION 'Required maintenance and history baseline missing';
  END IF;
END $preflight$;
ALTER TABLE public.vehicle_service_records ALTER COLUMN mileage_km SET NOT NULL;
-- Supabase Auth still validates and verifies credentials; remove only obsolete domain restriction.
DROP TRIGGER IF EXISTS austa_require_gmail_auth_email ON auth.users;

CREATE OR REPLACE FUNCTION public.complete_vehicle_maintenance_reminder(p_reminder_id uuid,p_cycle integer,p_service_date date,p_mileage integer)
RETURNS SETOF public.vehicle_maintenance_reminders
LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE actor uuid:=auth.uid(); r public.vehicle_maintenance_reminders; v public.vehicles; history public.vehicle_service_records; cat text; due_date date; due_km integer;
BEGIN
 IF actor IS NULL OR p_reminder_id IS NULL OR p_cycle IS NULL OR p_service_date IS NULL OR p_service_date>(current_timestamp AT TIME ZONE 'Asia/Baku')::date OR (p_mileage IS NULL OR p_mileage<0)
 THEN RAISE EXCEPTION 'Invalid service completion' USING ERRCODE='22023'; END IF;
 SELECT m.* INTO r FROM public.vehicle_maintenance_reminders m JOIN public.vehicles owned ON owned.id=m.vehicle_id
 WHERE m.id=p_reminder_id AND owned.user_id=actor FOR UPDATE OF m;
 IF NOT FOUND THEN RAISE EXCEPTION 'Reminder unavailable' USING ERRCODE='42501'; END IF;
 IF r.last_completed_cycle=p_cycle AND r.last_completed_record_id IS NOT NULL THEN RETURN NEXT r; RETURN; END IF;
 IF r.cycle<>p_cycle THEN RAISE EXCEPTION 'Reminder cycle changed; reload before completing' USING ERRCODE='PT409'; END IF;
 SELECT * INTO v FROM public.vehicles WHERE id=r.vehicle_id AND user_id=actor FOR UPDATE;
 IF p_mileage IS NOT NULL AND v.mileage IS NOT NULL AND p_mileage<v.mileage THEN RAISE EXCEPTION 'Odometer cannot move backwards' USING ERRCODE='23514'; END IF;
 cat:=CASE
  WHEN r.service_key LIKE '%tire%' OR r.service_key IN ('wheel_balance','wheel_alignment') THEN 'tires_wheels'
  WHEN r.service_key LIKE '%brake%' THEN 'brakes'
  WHEN r.service_key LIKE '%transmission%' OR r.service_key IN ('differential_oil','transfer_case_oil','clutch_system','reducer_oil') THEN 'transmission'
  WHEN r.service_key IN ('battery_12v','alternator','starter','lighting','electrical_diagnostics','hv_battery_diagnostics','battery_soh','battery_cooling','charging_port','inverter','hybrid_diagnostics') THEN 'battery_electrical'
  WHEN r.service_key IN ('coolant','radiator','water_pump','thermostat','ac_refrigerant','cabin_filter','ac_inspection') THEN 'cooling'
  WHEN r.service_key IN ('inspection','mandatory_insurance','casco_insurance','warranty','lpg_inspection','wipers') THEN 'inspection'
  WHEN r.service_key IN ('shock_absorbers','springs','ball_joints','bushings','stabilizers','steering_system','power_steering_fluid','wheel_bearings') THEN 'suspension'
  WHEN r.service_key='custom' THEN 'other'
  WHEN r.service_key IN ('engine_oil','oil_filter','air_filter','fuel_filter','spark_plugs','timing_belt','timing_chain','accessory_belt','engine_diagnostics','fuel_system') THEN 'engine'
  ELSE 'other' END;
 due_date:=CASE WHEN r.interval_days IS NOT NULL THEN p_service_date+r.interval_days ELSE NULL END;
 due_km:=CASE WHEN p_mileage IS NOT NULL AND r.interval_km IS NOT NULL THEN p_mileage+r.interval_km ELSE NULL END;
 INSERT INTO public.vehicle_service_records(vehicle_id,service_date,mileage_km,category,work_performed,parts_replaced,cost_amount,currency,notes,next_service_date,next_service_mileage_km)
 VALUES(r.vehicle_id,p_service_date,p_mileage,cat,coalesce(nullif(trim(r.custom_label),''),r.service_label),'',NULL,'AZN',r.notes,due_date,due_km) RETURNING * INTO history;
 UPDATE public.vehicle_maintenance_reminders SET last_service_date=p_service_date,last_service_mileage_km=p_mileage,next_service_date=due_date,next_service_mileage_km=due_km,cycle=r.cycle+1,last_completed_cycle=r.cycle,last_completed_record_id=history.id,completed_at=NULL WHERE id=r.id RETURNING * INTO r;
 IF p_mileage IS NOT NULL THEN UPDATE public.vehicles SET mileage=p_mileage WHERE id=v.id; END IF;
 RETURN NEXT r;
END $$;
ALTER FUNCTION public.complete_vehicle_maintenance_reminder(uuid,integer,date,integer) OWNER TO postgres;
REVOKE ALL ON FUNCTION public.complete_vehicle_maintenance_reminder(uuid,integer,date,integer) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.complete_vehicle_maintenance_reminder(uuid,integer,date,integer) TO authenticated;

CREATE OR REPLACE FUNCTION austa_private.record_completed_mechanic_service()
RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path=''
AS $function$
DECLARE
  vehicle_owner uuid;
  report jsonb;
  mileage integer;
BEGIN
  IF OLD.status IS NOT DISTINCT FROM NEW.status
     OR NEW.status <> 'completed'
     OR NEW.service_category <> 'mechanic_service'
     OR NEW.vehicle_id IS NULL THEN
    RETURN NEW;
  END IF;

  report := NEW.work_report;
  IF jsonb_typeof(report) IS DISTINCT FROM 'object'
     OR report->>'assignment_id' IS NULL
     OR jsonb_typeof(report->'parts_replaced') IS DISTINCT FROM 'array'
     OR length(btrim(coalesce(report->>'work_performed',''))) < 3 THEN
    RAISE EXCEPTION 'Completed mechanic order requires a saved work report' USING ERRCODE='23514';
  END IF;

  SELECT v.user_id, v.mileage INTO vehicle_owner, mileage
  FROM public.vehicles v
  WHERE v.id=NEW.vehicle_id
  FOR KEY SHARE;
  IF NOT FOUND OR vehicle_owner IS DISTINCT FROM NEW.customer_id THEN
    RAISE EXCEPTION 'Service history vehicle must belong to the order customer' USING ERRCODE='42501';
  END IF;

  IF mileage IS NULL OR mileage < 0 THEN
    RAISE EXCEPTION 'Enter the actual vehicle odometer reading before completing service' USING ERRCODE='23514';
  END IF;

  INSERT INTO public.vehicle_service_records(
    vehicle_id, service_date, mileage_km, category, work_performed,
    parts_replaced, cost_amount, currency, notes, source,
    source_service_order_id
  ) VALUES (
    NEW.vehicle_id,
    (coalesce(NEW.completed_at,statement_timestamp()) AT TIME ZONE 'Asia/Baku')::date,
    mileage,
    'other',
    left(btrim(report->>'work_performed'),4000),
    left(coalesce((SELECT string_agg(value #>> '{}', ', ' ORDER BY ordinality)
          FROM jsonb_array_elements(report->'parts_replaced') WITH ORDINALITY AS parts(value,ordinality)),''),4000),
    NEW.final_price,
    'AZN',
    left(concat_ws(E'\n',nullif(btrim(NEW.service_description),''),'A-USTA sifariş № '||NEW.id::text),4000),
    'service_order',
    NEW.id
  ) ON CONFLICT (source_service_order_id) WHERE source_service_order_id IS NOT NULL DO NOTHING;

  RETURN NEW;
END
$function$;

REVOKE ALL ON FUNCTION austa_private.record_completed_mechanic_service() FROM PUBLIC, anon, authenticated;

COMMIT;
