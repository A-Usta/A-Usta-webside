-- V4.20: additive owner-scoped maintenance reminders. No existing vehicle or
-- service history is rewritten. Missing odometer readings stay NULL, never zero.
BEGIN;
DO $$ BEGIN
 IF to_regclass('public.vehicles') IS NULL OR to_regclass('public.vehicle_service_records') IS NULL
    OR to_regclass('austa_private.user_notifications') IS NULL OR to_regclass('austa_private.notification_outbox') IS NULL
    OR to_regprocedure('austa_private.enqueue_notification(uuid,text,text,text,text,text)') IS NULL THEN
  RAISE EXCEPTION 'Personal vehicle history and V4.7.4 notification baseline required';
 END IF;
 IF NOT (SELECT relrowsecurity FROM pg_class WHERE oid='public.vehicles'::regclass)
    OR NOT (SELECT relrowsecurity FROM pg_class WHERE oid='public.vehicle_service_records'::regclass) THEN
  RAISE EXCEPTION 'Vehicle and service history RLS must remain enabled';
 END IF;
END $$;

ALTER TABLE public.vehicle_service_records ALTER COLUMN mileage_km DROP NOT NULL;

CREATE TABLE public.vehicle_maintenance_reminders (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 vehicle_id uuid NOT NULL REFERENCES public.vehicles(id) ON DELETE RESTRICT,
 service_key text NOT NULL CHECK(service_key ~ '^[a-z][a-z0-9_]{1,63}$'),
 service_label text NOT NULL CHECK(char_length(trim(service_label)) BETWEEN 1 AND 120),
 custom_label text CHECK(custom_label IS NULL OR char_length(trim(custom_label)) BETWEEN 1 AND 120),
 last_service_date date,
 last_service_mileage_km integer CHECK(last_service_mileage_km IS NULL OR last_service_mileage_km>=0),
 next_service_date date,
 next_service_mileage_km integer CHECK(next_service_mileage_km IS NULL OR next_service_mileage_km>=0),
 interval_days integer CHECK(interval_days IS NULL OR interval_days BETWEEN 1 AND 36500),
 interval_km integer CHECK(interval_km IS NULL OR interval_km BETWEEN 1 AND 2000000),
 notify_days integer[] NOT NULL DEFAULT ARRAY[30,7,1,0],
 notify_km integer[] NOT NULL DEFAULT ARRAY[1000,500,100,0],
 completed_at timestamptz,
 cycle integer NOT NULL DEFAULT 1 CHECK(cycle>0),
 last_completed_cycle integer,
 last_completed_record_id uuid REFERENCES public.vehicle_service_records(id) ON DELETE SET NULL,
 notes text NOT NULL DEFAULT '' CHECK(char_length(notes)<=2000),
 created_at timestamptz NOT NULL DEFAULT now(),
 updated_at timestamptz NOT NULL DEFAULT now(),
 CHECK(next_service_date IS NOT NULL OR next_service_mileage_km IS NOT NULL OR completed_at IS NOT NULL OR last_completed_cycle IS NOT NULL),
 CHECK(service_key<>'custom' OR custom_label IS NOT NULL)
);
CREATE INDEX v420_maintenance_vehicle_schedule ON public.vehicle_maintenance_reminders(vehicle_id,completed_at,next_service_date,next_service_mileage_km,updated_at DESC);
ALTER TABLE public.vehicle_maintenance_reminders ENABLE ROW LEVEL SECURITY;
CREATE POLICY v420_maintenance_owner ON public.vehicle_maintenance_reminders FOR ALL TO authenticated
 USING(EXISTS(SELECT 1 FROM public.vehicles v WHERE v.id=vehicle_id AND v.user_id=(SELECT auth.uid())))
 WITH CHECK(EXISTS(SELECT 1 FROM public.vehicles v WHERE v.id=vehicle_id AND v.user_id=(SELECT auth.uid())));
REVOKE ALL ON public.vehicle_maintenance_reminders FROM PUBLIC,anon,authenticated;
GRANT SELECT,DELETE ON public.vehicle_maintenance_reminders TO authenticated;
GRANT INSERT(vehicle_id,service_key,service_label,custom_label,last_service_date,last_service_mileage_km,next_service_date,next_service_mileage_km,interval_days,interval_km,notify_days,notify_km,notes)
 ON public.vehicle_maintenance_reminders TO authenticated;
GRANT UPDATE(service_key,service_label,custom_label,last_service_date,last_service_mileage_km,next_service_date,next_service_mileage_km,interval_days,interval_km,notify_days,notify_km,notes)
 ON public.vehicle_maintenance_reminders TO authenticated;

CREATE FUNCTION austa_private.guard_vehicle_maintenance_reminder() RETURNS trigger
LANGUAGE plpgsql SECURITY INVOKER SET search_path='' AS $$
DECLARE owner_id uuid;
BEGIN
 SELECT v.user_id INTO owner_id FROM public.vehicles v WHERE v.id=NEW.vehicle_id;
 IF owner_id IS NULL OR owner_id IS DISTINCT FROM auth.uid() THEN RAISE EXCEPTION 'Reminder unavailable' USING ERRCODE='42501'; END IF;
 IF TG_OP='UPDATE' AND (NEW.id,NEW.vehicle_id,NEW.created_at) IS DISTINCT FROM (OLD.id,OLD.vehicle_id,OLD.created_at)
 THEN RAISE EXCEPTION 'Reminder identity is immutable' USING ERRCODE='42501'; END IF;
 IF TG_OP='UPDATE' AND NEW.cycle NOT IN (OLD.cycle,OLD.cycle+1)
 THEN RAISE EXCEPTION 'Reminder cycle transition is invalid' USING ERRCODE='23514'; END IF;
 IF NEW.notify_days IS DISTINCT FROM ARRAY(SELECT DISTINCT x FROM unnest(NEW.notify_days) x WHERE x BETWEEN 0 AND 365 ORDER BY x DESC)
    OR NEW.notify_km IS DISTINCT FROM ARRAY(SELECT DISTINCT x FROM unnest(NEW.notify_km) x WHERE x BETWEEN 0 AND 100000 ORDER BY x DESC)
 THEN RAISE EXCEPTION 'Invalid reminder thresholds' USING ERRCODE='23514'; END IF;
 NEW.updated_at:=now();
 RETURN NEW;
END $$;
REVOKE ALL ON FUNCTION austa_private.guard_vehicle_maintenance_reminder() FROM PUBLIC;
CREATE TRIGGER v420_maintenance_guard BEFORE INSERT OR UPDATE ON public.vehicle_maintenance_reminders
 FOR EACH ROW EXECUTE FUNCTION austa_private.guard_vehicle_maintenance_reminder();

-- Existing target paths are allowlisted. Add only a strict UUID-paired vehicle reminder route.
ALTER TABLE austa_private.user_notifications DROP CONSTRAINT IF EXISTS user_notifications_target_path_check;
ALTER TABLE austa_private.user_notifications ADD CONSTRAINT user_notifications_target_path_check
 CHECK(target_path ~ '^/(orders|messages|account)(/|$)' OR target_path ~ '^/maintenance\?vehicle_id=[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}&reminder_id=[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}$');

CREATE FUNCTION austa_private.notify_vehicle_maintenance_mileage() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE r record; remaining integer; threshold integer; title text; body text; event_key text; label text;
BEGIN
 IF NEW.mileage IS NULL OR NEW.mileage IS NOT DISTINCT FROM OLD.mileage OR (OLD.mileage IS NOT NULL AND NEW.mileage<OLD.mileage) THEN RETURN NEW; END IF;
 FOR r IN SELECT m.*,v.make,v.model FROM public.vehicle_maintenance_reminders m
   JOIN public.vehicles v ON v.id=m.vehicle_id
   WHERE m.vehicle_id=NEW.id AND m.completed_at IS NULL AND m.next_service_mileage_km IS NOT NULL
     AND m.next_service_mileage_km-NEW.mileage<=coalesce((SELECT max(x) FROM unnest(m.notify_km) x),0)
   ORDER BY m.id
 LOOP
  remaining:=r.next_service_mileage_km-NEW.mileage;
  label:=coalesce(nullif(trim(r.custom_label),''),r.service_label);
  IF remaining<=0 THEN
   title:='A-USTA — Servis vaxtı çatıb';
   body:=r.make||' '||r.model||' avtomobilinizin '||label||' vaxtıdır.';
   event_key:='maintenance:'||r.id::text||':'||r.cycle::text||':km:due';
  ELSE
   SELECT min(x) INTO threshold FROM unnest(r.notify_km) x WHERE x>0 AND x>=remaining;
   IF threshold IS NULL THEN CONTINUE; END IF;
   title:='A-USTA — Servis xatırlatması';
   body:=r.make||' '||r.model||' avtomobilinizin '||label||' servisinə '||remaining::text||' km qalıb.';
   event_key:='maintenance:'||r.id::text||':'||r.cycle::text||':km:'||threshold::text;
  END IF;
  PERFORM austa_private.enqueue_notification(NEW.user_id,event_key,'service_reminder',title,left(body,240),'/maintenance?vehicle_id='||NEW.id::text||'&reminder_id='||r.id::text);
 END LOOP;
 RETURN NEW;
END $$;
REVOKE ALL ON FUNCTION austa_private.notify_vehicle_maintenance_mileage() FROM PUBLIC;
DROP TRIGGER IF EXISTS v420_vehicle_maintenance_mileage_push ON public.vehicles;
CREATE TRIGGER v420_vehicle_maintenance_mileage_push AFTER UPDATE OF mileage ON public.vehicles
 FOR EACH ROW EXECUTE FUNCTION austa_private.notify_vehicle_maintenance_mileage();

-- Keep cycle progression and the canonical service-history entry atomic.
REVOKE UPDATE ON public.vehicle_maintenance_reminders FROM authenticated;
GRANT UPDATE(service_key,service_label,custom_label,last_service_date,last_service_mileage_km,next_service_date,next_service_mileage_km,interval_days,interval_km,notify_days,notify_km,notes)
 ON public.vehicle_maintenance_reminders TO authenticated;
CREATE FUNCTION public.complete_vehicle_maintenance_reminder(p_reminder_id uuid,p_cycle integer,p_service_date date,p_mileage integer)
RETURNS SETOF public.vehicle_maintenance_reminders
LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE actor uuid:=auth.uid(); r public.vehicle_maintenance_reminders; v public.vehicles; history public.vehicle_service_records; cat text; due_date date; due_km integer;
BEGIN
 IF actor IS NULL OR p_reminder_id IS NULL OR p_cycle IS NULL OR p_service_date IS NULL OR p_service_date>(current_timestamp AT TIME ZONE 'Asia/Baku')::date OR (p_mileage IS NOT NULL AND p_mileage<0)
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
 VALUES(r.vehicle_id,p_service_date,p_mileage,cat,coalesce(nullif(trim(r.custom_label),''),r.service_key),'',NULL,'AZN',r.notes,due_date,due_km) RETURNING * INTO history;
 IF p_mileage IS NOT NULL THEN UPDATE public.vehicles SET mileage=p_mileage WHERE id=v.id; END IF;
 UPDATE public.vehicle_maintenance_reminders SET last_service_date=p_service_date,last_service_mileage_km=p_mileage,next_service_date=due_date,next_service_mileage_km=due_km,cycle=r.cycle+1,last_completed_cycle=r.cycle,last_completed_record_id=history.id,completed_at=NULL WHERE id=r.id RETURNING * INTO r;
 RETURN NEXT r;
END $$;
ALTER FUNCTION public.complete_vehicle_maintenance_reminder(uuid,integer,date,integer) OWNER TO postgres;
REVOKE ALL ON FUNCTION public.complete_vehicle_maintenance_reminder(uuid,integer,date,integer) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.complete_vehicle_maintenance_reminder(uuid,integer,date,integer) TO authenticated;
COMMIT;
