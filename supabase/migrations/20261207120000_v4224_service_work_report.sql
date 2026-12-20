BEGIN;

DO $preflight$
BEGIN
  IF to_regclass('public.service_orders') IS NULL THEN
    RAISE EXCEPTION 'V4.22.4 preflight: public.service_orders is required';
  END IF;
  IF EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conrelid = 'public.service_orders'::regclass
      AND conname = 'service_orders_work_report_shape_check'
  ) AND NOT EXISTS (
    SELECT 1 FROM pg_attribute
    WHERE attrelid = 'public.service_orders'::regclass
      AND attname = 'work_report' AND NOT attisdropped
  ) THEN
    RAISE EXCEPTION 'V4.22.4 preflight: work report constraint exists without its column';
  END IF;
END;
$preflight$;

ALTER TABLE public.service_orders
  ADD COLUMN IF NOT EXISTS work_report jsonb;

DO $constraint$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conrelid = 'public.service_orders'::regclass
      AND conname = 'service_orders_work_report_shape_check'
  ) THEN
    ALTER TABLE public.service_orders
      ADD CONSTRAINT service_orders_work_report_shape_check CHECK (
        work_report IS NULL OR CASE WHEN jsonb_typeof(work_report) = 'object' THEN
          work_report ?& ARRAY['assignment_id','parts_replaced','work_performed','updated_at']
          AND work_report->>'assignment_id' ~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
          AND CASE WHEN jsonb_typeof(work_report->'parts_replaced') = 'array'
            THEN jsonb_array_length(work_report->'parts_replaced') <= 50 ELSE false END
          AND CASE WHEN jsonb_typeof(work_report->'work_performed') = 'string'
            THEN length(btrim(work_report->>'work_performed')) BETWEEN 3 AND 4000 ELSE false END
          AND jsonb_typeof(work_report->'updated_at') = 'string'
        ELSE false END
      ) NOT VALID;
    ALTER TABLE public.service_orders VALIDATE CONSTRAINT service_orders_work_report_shape_check;
  END IF;
END;
$constraint$;

COMMENT ON COLUMN public.service_orders.work_report IS
  'Participant-visible repair completion report, written through authenticated service-order API; evidence file paths remain in evidence_files.';

COMMIT;
