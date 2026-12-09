-- V4.24.6: roll the non-binding draft-review record to the published draft version.
BEGIN;

CREATE OR REPLACE FUNCTION austa_private.capture_legal_document_draft_review()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $function$
DECLARE v_version text;
BEGIN
  IF COALESCE(NEW.raw_user_meta_data ->> 'legal_documents_acknowledged','') <> 'true' THEN RETURN NEW; END IF;
  v_version := NEW.raw_user_meta_data ->> 'legal_document_version';
  IF v_version IS DISTINCT FROM 'draft-2026-12-10' THEN RETURN NEW; END IF;
  INSERT INTO austa_private.legal_document_acknowledgements(user_id,document_key,document_version,acknowledgement_type,acknowledged_at)
  VALUES(NEW.id,'privacy',v_version,'draft_review',clock_timestamp()),(NEW.id,'terms',v_version,'draft_review',clock_timestamp())
  ON CONFLICT(user_id,document_key,document_version) DO NOTHING;
  RETURN NEW;
END;
$function$;
REVOKE ALL ON FUNCTION austa_private.capture_legal_document_draft_review() FROM PUBLIC,anon,authenticated;

CREATE OR REPLACE FUNCTION public.austa_has_current_legal_draft_review()
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = '' AS $function$
  SELECT auth.uid() IS NOT NULL AND EXISTS(SELECT 1 FROM austa_private.legal_document_acknowledgements a WHERE a.user_id=auth.uid() AND a.document_key='privacy' AND a.document_version='draft-2026-12-10' AND a.acknowledgement_type='draft_review') AND EXISTS(SELECT 1 FROM austa_private.legal_document_acknowledgements a WHERE a.user_id=auth.uid() AND a.document_key='terms' AND a.document_version='draft-2026-12-10' AND a.acknowledgement_type='draft_review');
$function$;

CREATE OR REPLACE FUNCTION public.austa_record_current_legal_draft_review(p_privacy_version text,p_terms_version text)
RETURNS boolean LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $function$
DECLARE v_user_id uuid;
BEGIN
  v_user_id:=auth.uid();
  IF v_user_id IS NULL OR COALESCE(auth.role(),'') <> 'authenticated' THEN RAISE EXCEPTION 'Authenticated user required' USING ERRCODE='42501'; END IF;
  IF p_privacy_version IS DISTINCT FROM 'draft-2026-12-10' OR p_terms_version IS DISTINCT FROM 'draft-2026-12-10' THEN RAISE EXCEPTION 'Current draft version required' USING ERRCODE='22023'; END IF;
  INSERT INTO austa_private.legal_document_acknowledgements(user_id,document_key,document_version,acknowledgement_type,acknowledged_at)
  VALUES(v_user_id,'privacy',p_privacy_version,'draft_review',clock_timestamp()),(v_user_id,'terms',p_terms_version,'draft_review',clock_timestamp())
  ON CONFLICT(user_id,document_key,document_version) DO NOTHING;
  RETURN true;
END;
$function$;

REVOKE ALL ON FUNCTION public.austa_has_current_legal_draft_review() FROM PUBLIC,anon;
REVOKE ALL ON FUNCTION public.austa_record_current_legal_draft_review(text,text) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.austa_has_current_legal_draft_review(),public.austa_record_current_legal_draft_review(text,text) TO authenticated;
COMMIT;
