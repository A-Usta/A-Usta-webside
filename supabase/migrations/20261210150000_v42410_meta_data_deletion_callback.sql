-- V4.24.10: private, TEST-only-ready metadata for Meta deletion request receipts.
-- It stores a keyed request digest and confirmation-code hash, never a Meta user ID.
BEGIN;

CREATE TABLE IF NOT EXISTS austa_private.meta_data_deletion_requests (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  request_digest text NOT NULL UNIQUE CHECK (request_digest ~ '^[0-9a-f]{64}$'),
  confirmation_code_hash text NOT NULL UNIQUE CHECK (confirmation_code_hash ~ '^[0-9a-f]{64}$'),
  request_status text NOT NULL DEFAULT 'pending' CHECK (request_status IN ('pending','processing','completed','rejected')),
  received_at timestamptz NOT NULL DEFAULT clock_timestamp(),
  completed_at timestamptz,
  CHECK ((request_status='completed')=(completed_at IS NOT NULL))
);

ALTER TABLE austa_private.meta_data_deletion_requests ENABLE ROW LEVEL SECURITY;
ALTER TABLE austa_private.meta_data_deletion_requests FORCE ROW LEVEL SECURITY;
REVOKE ALL ON austa_private.meta_data_deletion_requests FROM PUBLIC,anon,authenticated;
GRANT SELECT,INSERT,UPDATE ON austa_private.meta_data_deletion_requests TO service_role;
DROP POLICY IF EXISTS meta_data_deletion_requests_service_role ON austa_private.meta_data_deletion_requests;
CREATE POLICY meta_data_deletion_requests_service_role ON austa_private.meta_data_deletion_requests FOR ALL TO service_role
  USING ((SELECT auth.role())='service_role') WITH CHECK ((SELECT auth.role())='service_role');

CREATE OR REPLACE FUNCTION public.austa_record_meta_data_deletion_request(p_request_digest text,p_confirmation_code_hash text)
RETURNS TABLE(request_status text,received_at timestamptz)
LANGUAGE plpgsql SET search_path = '' AS $function$
BEGIN
  IF COALESCE(auth.role(),'')<>'service_role' THEN RAISE EXCEPTION 'Service role required' USING ERRCODE='42501'; END IF;
  IF p_request_digest IS NULL OR p_request_digest !~ '^[0-9a-f]{64}$' OR p_confirmation_code_hash IS NULL OR p_confirmation_code_hash !~ '^[0-9a-f]{64}$' THEN
    RAISE EXCEPTION 'Invalid Meta deletion request receipt' USING ERRCODE='22023';
  END IF;
  INSERT INTO austa_private.meta_data_deletion_requests(request_digest,confirmation_code_hash)
    VALUES(p_request_digest,p_confirmation_code_hash) ON CONFLICT(request_digest) DO NOTHING;
  RETURN QUERY SELECT r.request_status,r.received_at FROM austa_private.meta_data_deletion_requests r WHERE r.request_digest=p_request_digest;
END;
$function$;

CREATE OR REPLACE FUNCTION public.austa_get_meta_data_deletion_status(p_confirmation_code_hash text)
RETURNS TABLE(request_status text,received_at timestamptz,completed_at timestamptz)
LANGUAGE plpgsql SET search_path = '' AS $function$
BEGIN
  IF COALESCE(auth.role(),'')<>'service_role' THEN RAISE EXCEPTION 'Service role required' USING ERRCODE='42501'; END IF;
  IF p_confirmation_code_hash IS NULL OR p_confirmation_code_hash !~ '^[0-9a-f]{64}$' THEN RAISE EXCEPTION 'Invalid confirmation code' USING ERRCODE='22023'; END IF;
  RETURN QUERY SELECT r.request_status,r.received_at,r.completed_at FROM austa_private.meta_data_deletion_requests r WHERE r.confirmation_code_hash=p_confirmation_code_hash;
END;
$function$;

REVOKE ALL ON FUNCTION public.austa_record_meta_data_deletion_request(text,text),public.austa_get_meta_data_deletion_status(text) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.austa_record_meta_data_deletion_request(text,text),public.austa_get_meta_data_deletion_status(text) TO service_role;

COMMENT ON TABLE austa_private.meta_data_deletion_requests IS 'Minimal, private Meta deletion request receipts; does not store app-scoped user IDs or prove that account data was erased.';
COMMIT;
