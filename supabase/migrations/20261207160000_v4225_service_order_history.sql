-- V4.22.5: persist completed mechanic work in the customer's existing vehicle history.
-- Additive only: no existing history rows or service-order evidence are removed.
BEGIN;

DO $preflight$
BEGIN
  IF to_regclass('public.service_orders') IS NULL
     OR to_regclass('public.vehicle_service_records') IS NULL
     OR to_regclass('public.vehicles') IS NULL THEN
    RAISE EXCEPTION 'V4.22.5 requires the existing order, vehicle, and service-history tables';
  END IF;
  IF NOT EXISTS (
    SELECT 1 FROM pg_attribute
    WHERE attrelid='public.service_orders'::regclass
      AND attname='work_report' AND NOT attisdropped
  ) THEN
    RAISE EXCEPTION 'V4.22.5 requires the validated mechanic work-report column';
  END IF;
  IF NOT (SELECT relrowsecurity FROM pg_class WHERE oid='public.vehicle_service_records'::regclass) THEN
    RAISE EXCEPTION 'Vehicle service-history RLS must remain enabled';
  END IF;
  IF NOT EXISTS (
    SELECT 1 FROM pg_attribute
    WHERE attrelid='public.vehicle_service_records'::regclass
      AND attname='mileage_km' AND NOT attisdropped AND attnotnull=false
  ) THEN
    RAISE EXCEPTION 'V4.20 nullable odometer migration is required before service-order history';
  END IF;
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conrelid='public.vehicle_service_records'::regclass
      AND conname IN ('vehicle_service_records_source_check','v4225_vehicle_service_records_source_check')
      AND contype='c'
  ) THEN
    RAISE EXCEPTION 'Known vehicle service-record provenance constraint is required';
  END IF;
END
$preflight$;

ALTER TABLE public.vehicle_service_records
  ADD COLUMN IF NOT EXISTS source_service_order_id uuid
    REFERENCES public.service_orders(id) ON DELETE RESTRICT;

-- Keep generated work history distinguishable from owner-entered history. The
-- existing account UI already makes only user_entered rows editable/deletable;
-- enforce the same provenance boundary at the database layer as well.
ALTER TABLE public.vehicle_service_records
  DROP CONSTRAINT IF EXISTS vehicle_service_records_source_check;
DO $source_constraint$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conrelid='public.vehicle_service_records'::regclass
      AND conname='v4225_vehicle_service_records_source_check'
  ) THEN
    ALTER TABLE public.vehicle_service_records
      ADD CONSTRAINT v4225_vehicle_service_records_source_check
      CHECK (source IN ('user_entered','service_order'));
  END IF;
END
$source_constraint$;

CREATE UNIQUE INDEX IF NOT EXISTS vehicle_service_records_source_order_uidx
  ON public.vehicle_service_records(source_service_order_id)
  WHERE source_service_order_id IS NOT NULL;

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
    left((SELECT string_agg(value #>> '{}', ', ' ORDER BY ordinality)
          FROM jsonb_array_elements(report->'parts_replaced') WITH ORDINALITY AS parts(value,ordinality)),4000),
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
DROP TRIGGER IF EXISTS v4225_service_history_after_complete ON public.service_orders;
CREATE TRIGGER v4225_service_history_after_complete
  AFTER UPDATE OF status ON public.service_orders
  FOR EACH ROW EXECUTE FUNCTION austa_private.record_completed_mechanic_service();

CREATE OR REPLACE FUNCTION austa_private.guard_service_order_history()
RETURNS trigger
LANGUAGE plpgsql SET search_path=''
AS $function$
BEGIN
  IF OLD.source='service_order' OR OLD.source_service_order_id IS NOT NULL THEN
    RAISE EXCEPTION 'Order-linked service history is immutable' USING ERRCODE='42501';
  END IF;
  IF TG_OP='DELETE' THEN RETURN OLD; END IF;
  RETURN NEW;
END
$function$;
REVOKE ALL ON FUNCTION austa_private.guard_service_order_history() FROM PUBLIC, anon, authenticated;
DROP TRIGGER IF EXISTS v4225_guard_service_order_history ON public.vehicle_service_records;
CREATE TRIGGER v4225_guard_service_order_history
  BEFORE UPDATE OR DELETE ON public.vehicle_service_records
  FOR EACH ROW EXECUTE FUNCTION austa_private.guard_service_order_history();

COMMIT;
