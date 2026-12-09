-- V4.24: verified provider tariff catalog. Intentionally contains no seed rates.
BEGIN;

CREATE TABLE IF NOT EXISTS austa_private.provider_service_tariffs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  provider_listing_id uuid NOT NULL REFERENCES public.service_provider_listings(id) ON DELETE RESTRICT,
  provider_owner_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE RESTRICT,
  service_code text NOT NULL CHECK (service_code ~ '^[a-z][a-z0-9_]{1,63}$'),
  pricing_model text NOT NULL CHECK (pricing_model IN ('fixed','range','per_unit','quote')),
  minimum_minor bigint,
  maximum_minor bigint,
  unit_code text,
  currency text NOT NULL DEFAULT 'AZN' CHECK (currency='AZN'),
  status text NOT NULL DEFAULT 'draft' CHECK (status IN ('draft','pending','approved','rejected','retired')),
  effective_from timestamptz,
  effective_until timestamptz,
  created_by uuid NOT NULL REFERENCES auth.users(id) ON DELETE RESTRICT,
  updated_by uuid NOT NULL REFERENCES auth.users(id) ON DELETE RESTRICT,
  approved_by uuid REFERENCES auth.users(id) ON DELETE RESTRICT,
  approved_at timestamptz,
  rejection_reason text,
  created_at timestamptz NOT NULL DEFAULT clock_timestamp(),
  updated_at timestamptz NOT NULL DEFAULT clock_timestamp(),
  CHECK ((minimum_minor IS NULL OR minimum_minor >= 0) AND (maximum_minor IS NULL OR maximum_minor >= 0)),
  CHECK (maximum_minor IS NULL OR minimum_minor IS NULL OR maximum_minor >= minimum_minor),
  CHECK ((pricing_model='quote' AND minimum_minor IS NULL AND maximum_minor IS NULL) OR
         (pricing_model='fixed' AND minimum_minor IS NOT NULL AND maximum_minor=minimum_minor) OR
         (pricing_model='range' AND minimum_minor IS NOT NULL AND maximum_minor IS NOT NULL) OR
         (pricing_model='per_unit' AND minimum_minor IS NOT NULL AND unit_code IS NOT NULL AND length(unit_code) BETWEEN 1 AND 32)),
  CHECK ((status='approved' AND approved_by IS NOT NULL AND approved_at IS NOT NULL AND effective_from IS NOT NULL) OR status<>'approved'),
  CHECK (effective_until IS NULL OR effective_from IS NULL OR effective_until > effective_from),
  CHECK (rejection_reason IS NULL OR length(rejection_reason) <= 1000)
);

CREATE INDEX IF NOT EXISTS provider_service_tariff_public_lookup_idx
  ON austa_private.provider_service_tariffs(provider_listing_id,service_code,effective_from DESC,id DESC)
  WHERE status='approved';
CREATE INDEX IF NOT EXISTS provider_service_tariff_admin_queue_idx
  ON austa_private.provider_service_tariffs(status,created_at,id)
  WHERE status IN ('pending','rejected');
CREATE UNIQUE INDEX IF NOT EXISTS provider_service_tariff_one_open_submission_idx
  ON austa_private.provider_service_tariffs(provider_listing_id,service_code)
  WHERE status IN ('draft','pending');

CREATE TABLE IF NOT EXISTS austa_private.provider_service_tariff_history (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  tariff_id uuid NOT NULL REFERENCES austa_private.provider_service_tariffs(id) ON DELETE RESTRICT,
  actor_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE RESTRICT,
  action text NOT NULL CHECK (action IN ('created','updated','submitted','approved','rejected','retired')),
  before_data jsonb,
  after_data jsonb NOT NULL CHECK (jsonb_typeof(after_data)='object'),
  created_at timestamptz NOT NULL DEFAULT clock_timestamp()
);
CREATE INDEX IF NOT EXISTS provider_service_tariff_history_timeline_idx
  ON austa_private.provider_service_tariff_history(tariff_id,created_at,id);

ALTER TABLE austa_private.provider_service_tariffs ENABLE ROW LEVEL SECURITY;
ALTER TABLE austa_private.provider_service_tariffs FORCE ROW LEVEL SECURITY;
ALTER TABLE austa_private.provider_service_tariff_history ENABLE ROW LEVEL SECURITY;
ALTER TABLE austa_private.provider_service_tariff_history FORCE ROW LEVEL SECURITY;
REVOKE ALL ON austa_private.provider_service_tariffs,austa_private.provider_service_tariff_history FROM PUBLIC,anon,authenticated;
GRANT USAGE ON SCHEMA austa_private TO service_role;
GRANT SELECT,INSERT,UPDATE ON austa_private.provider_service_tariffs TO service_role;
GRANT SELECT,INSERT ON austa_private.provider_service_tariff_history TO service_role;
GRANT USAGE,SELECT ON SEQUENCE austa_private.provider_service_tariff_history_id_seq TO service_role;

CREATE OR REPLACE FUNCTION austa_private.provider_service_tariff_history_write()
RETURNS trigger LANGUAGE plpgsql SET search_path='' AS $$
DECLARE v_action text; v_before jsonb;
BEGIN
  IF TG_OP='INSERT' THEN
    v_action:=CASE WHEN NEW.status='pending' THEN 'submitted' ELSE 'created' END;
  ELSE
    v_before:=jsonb_build_object('pricing_model',OLD.pricing_model,'minimum_minor',OLD.minimum_minor,'maximum_minor',OLD.maximum_minor,'unit_code',OLD.unit_code,'currency',OLD.currency,'status',OLD.status,'effective_from',OLD.effective_from,'effective_until',OLD.effective_until,'rejection_reason',OLD.rejection_reason);
    v_action:=CASE WHEN NEW.status='approved' AND OLD.status<>'approved' THEN 'approved'
                   WHEN NEW.status='rejected' AND OLD.status<>'rejected' THEN 'rejected'
                   WHEN NEW.status='retired' AND OLD.status<>'retired' THEN 'retired'
                   WHEN NEW.status='pending' AND OLD.status<>'pending' THEN 'submitted' ELSE 'updated' END;
  END IF;
  INSERT INTO austa_private.provider_service_tariff_history(tariff_id,actor_id,action,before_data,after_data)
  VALUES(NEW.id,NEW.updated_by,v_action,v_before,jsonb_build_object('pricing_model',NEW.pricing_model,'minimum_minor',NEW.minimum_minor,'maximum_minor',NEW.maximum_minor,'unit_code',NEW.unit_code,'currency',NEW.currency,'status',NEW.status,'effective_from',NEW.effective_from,'effective_until',NEW.effective_until,'approved_by',NEW.approved_by,'approved_at',NEW.approved_at,'rejection_reason',NEW.rejection_reason));
  RETURN NEW;
END;
$$;
DROP TRIGGER IF EXISTS provider_service_tariff_history_write ON austa_private.provider_service_tariffs;
CREATE TRIGGER provider_service_tariff_history_write AFTER INSERT OR UPDATE ON austa_private.provider_service_tariffs
FOR EACH ROW EXECUTE FUNCTION austa_private.provider_service_tariff_history_write();

CREATE OR REPLACE FUNCTION austa_private.provider_service_tariff_history_immutable()
RETURNS trigger LANGUAGE plpgsql SET search_path='' AS $$
BEGIN RAISE EXCEPTION 'Provider tariff history is append-only' USING ERRCODE='55000'; END;
$$;
DROP TRIGGER IF EXISTS provider_service_tariff_history_immutable ON austa_private.provider_service_tariff_history;
CREATE TRIGGER provider_service_tariff_history_immutable BEFORE UPDATE OR DELETE ON austa_private.provider_service_tariff_history
FOR EACH ROW EXECUTE FUNCTION austa_private.provider_service_tariff_history_immutable();

COMMIT;
