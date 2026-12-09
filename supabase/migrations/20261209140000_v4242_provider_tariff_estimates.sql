-- V4.24.2: broaden verified provider rate models and retain the exact approved
-- tariff snapshot used by a service-order estimate. No tariffs are seeded.
BEGIN;

ALTER TABLE public.provider_service_tariffs
  DROP CONSTRAINT IF EXISTS provider_service_tariffs_pricing_model_check;
ALTER TABLE public.provider_service_tariffs
  ADD CONSTRAINT provider_service_tariffs_pricing_model_check
  CHECK (pricing_model IN ('fixed','range','per_unit','hourly','per_km','daily','quote'));

DO $migration$
DECLARE c record;
BEGIN
  FOR c IN
    SELECT conname FROM pg_constraint
    WHERE conrelid='public.provider_service_tariffs'::regclass
      AND contype='c'
      AND pg_get_constraintdef(oid) LIKE '%pricing_model%minimum_minor%'
  LOOP
    EXECUTE format('ALTER TABLE public.provider_service_tariffs DROP CONSTRAINT %I',c.conname);
  END LOOP;
END;
$migration$;

ALTER TABLE public.provider_service_tariffs
  ADD CONSTRAINT provider_service_tariffs_rate_shape_check
  CHECK (
    (pricing_model='quote' AND minimum_minor IS NULL AND maximum_minor IS NULL AND unit_code IS NULL) OR
    (pricing_model='fixed' AND minimum_minor IS NOT NULL AND maximum_minor=minimum_minor AND unit_code IS NULL) OR
    (pricing_model='range' AND minimum_minor IS NOT NULL AND maximum_minor IS NOT NULL AND maximum_minor>=minimum_minor AND unit_code IS NULL) OR
    (pricing_model='per_unit' AND minimum_minor IS NOT NULL AND (maximum_minor IS NULL OR maximum_minor>=minimum_minor) AND unit_code='unit') OR
    (pricing_model='hourly' AND minimum_minor IS NOT NULL AND (maximum_minor IS NULL OR maximum_minor>=minimum_minor) AND unit_code='hour') OR
    (pricing_model='per_km' AND minimum_minor IS NOT NULL AND (maximum_minor IS NULL OR maximum_minor>=minimum_minor) AND unit_code='km') OR
    (pricing_model='daily' AND minimum_minor IS NOT NULL AND (maximum_minor IS NULL OR maximum_minor>=minimum_minor) AND unit_code='day')
  );

ALTER TABLE public.service_orders
  ADD COLUMN IF NOT EXISTS pricing_tariff_id uuid REFERENCES public.provider_service_tariffs(id) ON DELETE RESTRICT,
  ADD COLUMN IF NOT EXISTS pricing_service_code text,
  ADD COLUMN IF NOT EXISTS pricing_model text,
  ADD COLUMN IF NOT EXISTS pricing_quantity numeric(12,3),
  ADD COLUMN IF NOT EXISTS pricing_unit_code text,
  ADD COLUMN IF NOT EXISTS pricing_currency text,
  ADD COLUMN IF NOT EXISTS pricing_calculated_at timestamptz;

ALTER TABLE public.service_orders
  ADD CONSTRAINT service_orders_pricing_tariff_snapshot_check
  CHECK (
    (pricing_tariff_id IS NULL AND pricing_service_code IS NULL AND pricing_model IS NULL AND pricing_quantity IS NULL AND pricing_unit_code IS NULL AND pricing_currency IS NULL AND pricing_calculated_at IS NULL)
    OR
    -- Snapshot describes estimate origin; normal offer/accept/reject/final price
    -- transitions may change price_status independently and must not invalidate it.
    (pricing_tariff_id IS NOT NULL AND pricing_service_code IS NOT NULL AND pricing_model IS NOT NULL AND pricing_currency='AZN' AND pricing_calculated_at IS NOT NULL AND estimated_price_min IS NOT NULL AND estimated_price_max IS NOT NULL)
  );

CREATE OR REPLACE FUNCTION austa_private.validate_service_order_tariff_snapshot()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $function$
DECLARE t record; v_min numeric; v_max numeric; v_unit text;
BEGIN
  IF NEW.pricing_tariff_id IS NULL THEN RETURN NEW; END IF;
  SELECT id,service_code,pricing_model,minimum_minor,maximum_minor,unit_code,currency,status,effective_from,effective_until
  INTO t FROM public.provider_service_tariffs WHERE id=NEW.pricing_tariff_id;
  IF NOT FOUND OR t.status<>'approved' OR t.service_code IS DISTINCT FROM NEW.pricing_service_code
     OR t.pricing_model IS DISTINCT FROM NEW.pricing_model OR t.currency IS DISTINCT FROM NEW.pricing_currency
     OR t.unit_code IS DISTINCT FROM NEW.pricing_unit_code OR NEW.pricing_calculated_at IS NULL
     OR t.effective_from>NEW.pricing_calculated_at OR (t.effective_until IS NOT NULL AND t.effective_until<=NEW.pricing_calculated_at) THEN
    RAISE EXCEPTION 'Order tariff must be active, approved and match its recorded snapshot' USING ERRCODE='23514';
  END IF;
  IF t.pricing_model='fixed' THEN
    v_min:=t.minimum_minor/100.0; v_max:=t.minimum_minor/100.0;
    IF NEW.pricing_quantity IS NOT NULL THEN RAISE EXCEPTION 'Fixed tariff cannot have quantity' USING ERRCODE='23514'; END IF;
  ELSIF t.pricing_model='range' THEN
    v_min:=t.minimum_minor/100.0; v_max:=t.maximum_minor/100.0;
    IF NEW.pricing_quantity IS NOT NULL THEN RAISE EXCEPTION 'Range tariff cannot have quantity' USING ERRCODE='23514'; END IF;
  ELSIF t.pricing_model IN ('per_unit','hourly','per_km','daily') THEN
    IF NEW.pricing_quantity IS NULL OR NEW.pricing_quantity<=0 OR NEW.pricing_quantity>1000000 THEN RAISE EXCEPTION 'Unit tariff requires a bounded quantity' USING ERRCODE='23514'; END IF;
    v_unit:=CASE t.pricing_model WHEN 'per_unit' THEN 'unit' WHEN 'hourly' THEN 'hour' WHEN 'per_km' THEN 'km' ELSE 'day' END;
    IF v_unit IS DISTINCT FROM NEW.pricing_unit_code THEN RAISE EXCEPTION 'Tariff unit mismatch' USING ERRCODE='23514'; END IF;
    v_min:=ceil(t.minimum_minor*NEW.pricing_quantity)/100.0;
    v_max:=ceil(coalesce(t.maximum_minor,t.minimum_minor)*NEW.pricing_quantity)/100.0;
  ELSE RAISE EXCEPTION 'Quote-only tariff cannot set an automatic estimate' USING ERRCODE='23514';
  END IF;
  IF NEW.estimated_price_min IS DISTINCT FROM v_min OR NEW.estimated_price_max IS DISTINCT FROM v_max THEN
    RAISE EXCEPTION 'Order estimate does not match approved tariff snapshot' USING ERRCODE='23514';
  END IF;
  RETURN NEW;
END;
$function$;
REVOKE ALL ON FUNCTION austa_private.validate_service_order_tariff_snapshot() FROM PUBLIC,anon,authenticated;
DROP TRIGGER IF EXISTS service_order_tariff_snapshot_guard ON public.service_orders;
CREATE TRIGGER service_order_tariff_snapshot_guard BEFORE INSERT OR UPDATE OF pricing_tariff_id,pricing_service_code,pricing_model,pricing_quantity,pricing_unit_code,pricing_currency,pricing_calculated_at,estimated_price_min,estimated_price_max
ON public.service_orders FOR EACH ROW EXECUTE FUNCTION austa_private.validate_service_order_tariff_snapshot();

COMMIT;
