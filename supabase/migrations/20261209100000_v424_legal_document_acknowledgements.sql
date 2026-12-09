-- V4.24.1: record the current draft-document review acknowledgement server-side.
-- This is explicitly not an acceptance of legally effective terms.
BEGIN;

CREATE TABLE IF NOT EXISTS austa_private.legal_document_acknowledgements (
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  document_key text NOT NULL CHECK (document_key IN ('privacy', 'terms')),
  document_version text NOT NULL CHECK (document_version ~ '^[a-z0-9][a-z0-9._-]{0,63}$'),
  acknowledgement_type text NOT NULL CHECK (acknowledgement_type = 'draft_review'),
  acknowledged_at timestamptz NOT NULL DEFAULT clock_timestamp(),
  PRIMARY KEY (user_id, document_key, document_version)
);

ALTER TABLE austa_private.legal_document_acknowledgements ENABLE ROW LEVEL SECURITY;
ALTER TABLE austa_private.legal_document_acknowledgements FORCE ROW LEVEL SECURITY;
REVOKE ALL ON austa_private.legal_document_acknowledgements FROM PUBLIC, anon, authenticated;
GRANT USAGE ON SCHEMA austa_private TO service_role;
GRANT SELECT ON austa_private.legal_document_acknowledgements TO service_role;

CREATE OR REPLACE FUNCTION austa_private.capture_legal_document_draft_review()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $function$
DECLARE
  v_version text;
BEGIN
  IF COALESCE(NEW.raw_user_meta_data ->> 'legal_documents_acknowledged', '') <> 'true' THEN
    RETURN NEW;
  END IF;

  v_version := NEW.raw_user_meta_data ->> 'legal_document_version';
  -- Only record the reviewed draft shipped in this release. Client timestamps and
  -- caller-supplied document keys are ignored; the database clock owns the date.
  IF v_version IS DISTINCT FROM 'draft-2026-12-09' THEN
    RETURN NEW;
  END IF;

  INSERT INTO austa_private.legal_document_acknowledgements
    (user_id, document_key, document_version, acknowledgement_type, acknowledged_at)
  VALUES
    (NEW.id, 'privacy', v_version, 'draft_review', clock_timestamp()),
    (NEW.id, 'terms', v_version, 'draft_review', clock_timestamp())
  ON CONFLICT (user_id, document_key, document_version) DO NOTHING;

  RETURN NEW;
END;
$function$;

REVOKE ALL ON FUNCTION austa_private.capture_legal_document_draft_review() FROM PUBLIC, anon, authenticated;

DROP TRIGGER IF EXISTS austa_capture_legal_document_draft_review ON auth.users;
CREATE TRIGGER austa_capture_legal_document_draft_review
AFTER INSERT ON auth.users
FOR EACH ROW
EXECUTE FUNCTION austa_private.capture_legal_document_draft_review();

COMMENT ON TABLE austa_private.legal_document_acknowledgements IS
  'Server-timestamped acknowledgement that a user reviewed the named draft. Not legally effective terms acceptance.';

COMMIT;
