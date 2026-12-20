-- V4.24.9: private, idempotent Coexistence inbox synchronization.
-- This migration is additive to the support inbox and has no service/order hooks.
BEGIN;

ALTER TABLE austa_private.whatsapp_support_conversations
  ALTER COLUMN customer_phone DROP NOT NULL,
  ADD COLUMN IF NOT EXISTS customer_user_id text;
ALTER TABLE austa_private.whatsapp_support_conversations
  ADD CONSTRAINT whatsapp_support_conversations_contact_identity CHECK (
    (customer_phone IS NOT NULL AND customer_phone ~ '^[1-9][0-9]{7,14}$') OR
    (customer_phone IS NULL AND customer_user_id ~ '^[A-Za-z0-9._:-]{3,128}$')
  );
CREATE UNIQUE INDEX IF NOT EXISTS whatsapp_support_conversations_user_uidx
  ON austa_private.whatsapp_support_conversations(customer_user_id) WHERE customer_phone IS NULL;

CREATE TABLE IF NOT EXISTS austa_private.whatsapp_support_contacts (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  customer_phone text,
  customer_user_id text,
  display_name text,
  active boolean NOT NULL,
  changed_at timestamptz NOT NULL,
  updated_at timestamptz NOT NULL DEFAULT clock_timestamp(),
  CHECK ((customer_phone IS NOT NULL AND customer_phone ~ '^[1-9][0-9]{7,14}$') OR (customer_phone IS NULL AND customer_user_id ~ '^[A-Za-z0-9._:-]{3,128}$'))
);
CREATE UNIQUE INDEX IF NOT EXISTS whatsapp_support_contacts_phone_uidx ON austa_private.whatsapp_support_contacts(customer_phone) WHERE customer_phone IS NOT NULL;
CREATE UNIQUE INDEX IF NOT EXISTS whatsapp_support_contacts_user_uidx ON austa_private.whatsapp_support_contacts(customer_user_id) WHERE customer_phone IS NULL;
ALTER TABLE austa_private.whatsapp_support_contacts ENABLE ROW LEVEL SECURITY;
ALTER TABLE austa_private.whatsapp_support_contacts FORCE ROW LEVEL SECURITY;
REVOKE ALL ON austa_private.whatsapp_support_contacts FROM PUBLIC,anon,authenticated;
GRANT SELECT,INSERT,UPDATE ON austa_private.whatsapp_support_contacts TO service_role;
DROP POLICY IF EXISTS whatsapp_support_contacts_service_role ON austa_private.whatsapp_support_contacts;
CREATE POLICY whatsapp_support_contacts_service_role ON austa_private.whatsapp_support_contacts FOR ALL TO service_role
  USING ((SELECT auth.role())='service_role') WITH CHECK ((SELECT auth.role())='service_role');

CREATE TABLE IF NOT EXISTS austa_private.whatsapp_coexistence_events (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  waba_id text NOT NULL CHECK (waba_id ~ '^[0-9]{6,30}$'),
  event_type text NOT NULL CHECK (event_type ~ '^[A-Z][A-Z0-9_]{1,63}$'),
  event_key text NOT NULL CHECK (length(event_key) BETWEEN 1 AND 180),
  event_at timestamptz,
  safe_metadata jsonb NOT NULL DEFAULT '{}'::jsonb CHECK (pg_column_size(safe_metadata) <= 2048),
  received_at timestamptz NOT NULL DEFAULT clock_timestamp(),
  UNIQUE(waba_id,event_type,event_key)
);
ALTER TABLE austa_private.whatsapp_coexistence_events ENABLE ROW LEVEL SECURITY;
ALTER TABLE austa_private.whatsapp_coexistence_events FORCE ROW LEVEL SECURITY;
REVOKE ALL ON austa_private.whatsapp_coexistence_events FROM PUBLIC,anon,authenticated;
GRANT SELECT,INSERT ON austa_private.whatsapp_coexistence_events TO service_role;
GRANT USAGE,SELECT ON SEQUENCE austa_private.whatsapp_coexistence_events_id_seq TO service_role;
DROP POLICY IF EXISTS whatsapp_coexistence_events_service_role ON austa_private.whatsapp_coexistence_events;
CREATE POLICY whatsapp_coexistence_events_service_role ON austa_private.whatsapp_coexistence_events FOR ALL TO service_role
  USING ((SELECT auth.role())='service_role') WITH CHECK ((SELECT auth.role())='service_role');

CREATE OR REPLACE FUNCTION public.austa_capture_whatsapp_coexistence_message(
  p_provider_message_id text,p_customer_phone text,p_customer_user_id text,p_customer_name text,
  p_direction text,p_message_type text,p_body text,p_media_id text,p_media_mime_type text,p_media_filename text,p_message_at timestamptz
) RETURNS boolean LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $function$
DECLARE v_conversation_id uuid; v_rows integer:=0;
BEGIN
  IF COALESCE(auth.role(),'')<>'service_role' THEN RAISE EXCEPTION 'Service role required' USING ERRCODE='42501'; END IF;
  IF p_provider_message_id IS NULL OR p_direction IS NULL OR p_message_type IS NULL OR p_message_at IS NULL OR p_provider_message_id !~ '^wamid\.[A-Za-z0-9._:-]{8,250}$'
    OR (p_customer_phone IS NULL AND (p_customer_user_id IS NULL OR p_customer_user_id !~ '^[A-Za-z0-9._:-]{3,128}$'))
    OR (p_customer_phone IS NOT NULL AND p_customer_phone !~ '^[1-9][0-9]{7,14}$')
    OR p_direction NOT IN ('inbound','outbound') OR p_message_type NOT IN ('text','image','video','document')
    OR length(COALESCE(p_body,''))>4096 OR p_message_at IS NULL OR p_message_at>clock_timestamp()+interval '5 minutes'
    OR (p_message_type='text' AND (p_media_id IS NOT NULL OR p_media_mime_type IS NOT NULL))
    OR (p_message_type<>'text' AND (p_media_id IS NULL OR p_media_id !~ '^[0-9]{6,30}$' OR p_media_mime_type IS NULL OR length(p_media_mime_type)>120)) THEN
    RAISE EXCEPTION 'Invalid WhatsApp coexistence message' USING ERRCODE='22023';
  END IF;
  SELECT id INTO v_conversation_id FROM austa_private.whatsapp_support_conversations
    WHERE (p_customer_phone IS NOT NULL AND customer_phone=p_customer_phone) OR (p_customer_user_id IS NOT NULL AND customer_user_id=p_customer_user_id)
    ORDER BY (customer_phone=p_customer_phone) DESC NULLS LAST LIMIT 1 FOR UPDATE;
  IF v_conversation_id IS NULL THEN
    INSERT INTO austa_private.whatsapp_support_conversations(customer_phone,customer_user_id,customer_name,last_inbound_at,last_activity_at,updated_at)
    VALUES(p_customer_phone,CASE WHEN p_customer_phone IS NULL THEN p_customer_user_id ELSE NULL END,NULLIF(left(COALESCE(p_customer_name,''),120),''),CASE WHEN p_direction='inbound' THEN p_message_at END,p_message_at,clock_timestamp())
    ON CONFLICT DO NOTHING RETURNING id INTO v_conversation_id;
    IF v_conversation_id IS NULL THEN
      SELECT id INTO v_conversation_id FROM austa_private.whatsapp_support_conversations
        WHERE (p_customer_phone IS NOT NULL AND customer_phone=p_customer_phone) OR (p_customer_phone IS NULL AND customer_user_id=p_customer_user_id)
        ORDER BY (customer_phone=p_customer_phone) DESC NULLS LAST LIMIT 1 FOR UPDATE;
    END IF;
  END IF;
  IF v_conversation_id IS NULL THEN RAISE EXCEPTION 'WhatsApp contact identity unavailable' USING ERRCODE='23502'; END IF;
  UPDATE austa_private.whatsapp_support_conversations SET
    customer_phone=COALESCE(customer_phone,p_customer_phone),customer_user_id=CASE WHEN p_customer_phone IS NULL THEN COALESCE(customer_user_id,p_customer_user_id) ELSE customer_user_id END,
    customer_name=COALESCE(NULLIF(left(COALESCE(p_customer_name,''),120),''),customer_name),
    last_inbound_at=CASE WHEN p_direction='inbound' THEN GREATEST(COALESCE(last_inbound_at,p_message_at),p_message_at) ELSE last_inbound_at END,
    last_activity_at=GREATEST(last_activity_at,p_message_at),updated_at=clock_timestamp() WHERE id=v_conversation_id;
  INSERT INTO austa_private.whatsapp_support_messages(conversation_id,provider_message_id,direction,message_type,body,media_id,media_mime_type,media_filename,delivery_status,message_at)
  VALUES(v_conversation_id,p_provider_message_id,p_direction,p_message_type,COALESCE(p_body,''),p_media_id,p_media_mime_type,NULLIF(left(COALESCE(p_media_filename,''),160),''),CASE WHEN p_direction='inbound' THEN 'received' ELSE 'sent' END,p_message_at)
  ON CONFLICT(provider_message_id) DO NOTHING;
  GET DIAGNOSTICS v_rows=ROW_COUNT;
  IF v_rows>0 AND p_direction='inbound' THEN UPDATE austa_private.whatsapp_support_conversations SET unread_count=unread_count+1 WHERE id=v_conversation_id; END IF;
  RETURN true;
END;
$function$;

CREATE OR REPLACE FUNCTION public.austa_record_whatsapp_coexistence_contact(p_customer_phone text,p_customer_user_id text,p_display_name text,p_action text,p_changed_at timestamptz)
RETURNS boolean LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $function$
BEGIN
  IF COALESCE(auth.role(),'')<>'service_role' THEN RAISE EXCEPTION 'Service role required' USING ERRCODE='42501'; END IF;
  IF (p_customer_phone IS NULL AND (p_customer_user_id IS NULL OR p_customer_user_id !~ '^[A-Za-z0-9._:-]{3,128}$')) OR (p_customer_phone IS NOT NULL AND p_customer_phone !~ '^[1-9][0-9]{7,14}$')
    OR p_action NOT IN ('add','remove') OR p_changed_at IS NULL OR p_changed_at>clock_timestamp()+interval '5 minutes' OR length(COALESCE(p_display_name,''))>120 THEN RAISE EXCEPTION 'Invalid WhatsApp contact event' USING ERRCODE='22023'; END IF;
  IF p_customer_phone IS NOT NULL THEN
    INSERT INTO austa_private.whatsapp_support_contacts(customer_phone,display_name,active,changed_at) VALUES(p_customer_phone,NULLIF(p_display_name,''),p_action='add',p_changed_at)
    ON CONFLICT(customer_phone) WHERE customer_phone IS NOT NULL DO UPDATE SET display_name=CASE WHEN EXCLUDED.changed_at>=austa_private.whatsapp_support_contacts.changed_at THEN COALESCE(EXCLUDED.display_name,austa_private.whatsapp_support_contacts.display_name) ELSE austa_private.whatsapp_support_contacts.display_name END,active=CASE WHEN EXCLUDED.changed_at>=austa_private.whatsapp_support_contacts.changed_at THEN EXCLUDED.active ELSE austa_private.whatsapp_support_contacts.active END,changed_at=GREATEST(austa_private.whatsapp_support_contacts.changed_at,EXCLUDED.changed_at),updated_at=clock_timestamp();
  END IF;
  IF p_customer_user_id IS NOT NULL THEN
    INSERT INTO austa_private.whatsapp_support_contacts(customer_user_id,display_name,active,changed_at) VALUES(p_customer_user_id,NULLIF(p_display_name,''),p_action='add',p_changed_at)
    ON CONFLICT(customer_user_id) WHERE customer_phone IS NULL DO UPDATE SET display_name=CASE WHEN EXCLUDED.changed_at>=austa_private.whatsapp_support_contacts.changed_at THEN COALESCE(EXCLUDED.display_name,austa_private.whatsapp_support_contacts.display_name) ELSE austa_private.whatsapp_support_contacts.display_name END,active=CASE WHEN EXCLUDED.changed_at>=austa_private.whatsapp_support_contacts.changed_at THEN EXCLUDED.active ELSE austa_private.whatsapp_support_contacts.active END,changed_at=GREATEST(austa_private.whatsapp_support_contacts.changed_at,EXCLUDED.changed_at),updated_at=clock_timestamp();
  END IF;
  RETURN true;
END;
$function$;

CREATE OR REPLACE FUNCTION public.austa_record_whatsapp_coexistence_event(p_waba_id text,p_event_type text,p_event_key text,p_event_at timestamptz,p_safe_metadata jsonb)
RETURNS boolean LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $function$
BEGIN
  IF COALESCE(auth.role(),'')<>'service_role' THEN RAISE EXCEPTION 'Service role required' USING ERRCODE='42501'; END IF;
  IF p_waba_id !~ '^[0-9]{6,30}$' OR p_event_type !~ '^[A-Z][A-Z0-9_]{1,63}$' OR length(p_event_key) NOT BETWEEN 1 AND 180
    OR (p_event_at IS NOT NULL AND (p_event_at>'now'::timestamptz+interval '5 minutes' OR p_event_at<'2000-01-01'::timestamptz))
    OR p_safe_metadata IS NULL OR pg_column_size(p_safe_metadata)>2048 THEN RAISE EXCEPTION 'Invalid WhatsApp event' USING ERRCODE='22023'; END IF;
  INSERT INTO austa_private.whatsapp_coexistence_events(waba_id,event_type,event_key,event_at,safe_metadata)
  VALUES(p_waba_id,p_event_type,p_event_key,p_event_at,p_safe_metadata) ON CONFLICT DO NOTHING;
  RETURN true;
END;
$function$;

CREATE OR REPLACE FUNCTION public.austa_capture_whatsapp_coexistence_messages(p_messages jsonb)
RETURNS boolean LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $function$
DECLARE item jsonb;
BEGIN
  IF COALESCE(auth.role(),'')<>'service_role' THEN RAISE EXCEPTION 'Service role required' USING ERRCODE='42501'; END IF;
  IF p_messages IS NULL OR jsonb_typeof(p_messages)<>'array' OR jsonb_array_length(p_messages)>10000 THEN RAISE EXCEPTION 'Invalid WhatsApp message batch' USING ERRCODE='22023'; END IF;
  FOR item IN SELECT value FROM jsonb_array_elements(p_messages) LOOP
    PERFORM public.austa_capture_whatsapp_coexistence_message(item->>'messageId',NULLIF(item->>'phone',''),NULLIF(item->>'userId',''),NULLIF(item->>'name',''),item->>'direction',item->>'type',COALESCE(item->>'body',''),NULLIF(item->>'mediaId',''),NULLIF(item->>'mimeType',''),NULLIF(item->>'filename',''),(item->>'timestamp')::timestamptz);
  END LOOP;
  RETURN true;
END;
$function$;

CREATE OR REPLACE FUNCTION public.austa_record_whatsapp_coexistence_contacts(p_contacts jsonb)
RETURNS boolean LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $function$
DECLARE item jsonb;
BEGIN
  IF COALESCE(auth.role(),'')<>'service_role' THEN RAISE EXCEPTION 'Service role required' USING ERRCODE='42501'; END IF;
  IF p_contacts IS NULL OR jsonb_typeof(p_contacts)<>'array' OR jsonb_array_length(p_contacts)>5000 THEN RAISE EXCEPTION 'Invalid WhatsApp contact batch' USING ERRCODE='22023'; END IF;
  FOR item IN SELECT value FROM jsonb_array_elements(p_contacts) LOOP
    PERFORM public.austa_record_whatsapp_coexistence_contact(NULLIF(item->>'phone',''),NULLIF(item->>'userId',''),NULLIF(item->>'name',''),item->>'action',(item->>'timestamp')::timestamptz);
  END LOOP;
  RETURN true;
END;
$function$;

CREATE OR REPLACE FUNCTION public.austa_record_whatsapp_coexistence_events(p_events jsonb)
RETURNS boolean LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $function$
DECLARE item jsonb;
BEGIN
  IF COALESCE(auth.role(),'')<>'service_role' THEN RAISE EXCEPTION 'Service role required' USING ERRCODE='42501'; END IF;
  IF p_events IS NULL OR jsonb_typeof(p_events)<>'array' OR jsonb_array_length(p_events)>200 THEN RAISE EXCEPTION 'Invalid WhatsApp event batch' USING ERRCODE='22023'; END IF;
  FOR item IN SELECT value FROM jsonb_array_elements(p_events) LOOP
    PERFORM public.austa_record_whatsapp_coexistence_event(item->>'wabaId',item->>'eventType',item->>'eventKey',NULLIF(item->>'timestamp','')::timestamptz,COALESCE(item->'safeMetadata','{}'::jsonb));
  END LOOP;
  RETURN true;
END;
$function$;

REVOKE ALL ON FUNCTION public.austa_capture_whatsapp_coexistence_message(text,text,text,text,text,text,text,text,text,text,timestamptz),public.austa_record_whatsapp_coexistence_contact(text,text,text,text,timestamptz),public.austa_record_whatsapp_coexistence_event(text,text,text,timestamptz,jsonb),public.austa_capture_whatsapp_coexistence_messages(jsonb),public.austa_record_whatsapp_coexistence_contacts(jsonb),public.austa_record_whatsapp_coexistence_events(jsonb) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.austa_capture_whatsapp_coexistence_message(text,text,text,text,text,text,text,text,text,text,timestamptz),public.austa_record_whatsapp_coexistence_contact(text,text,text,text,timestamptz),public.austa_record_whatsapp_coexistence_event(text,text,text,timestamptz,jsonb),public.austa_capture_whatsapp_coexistence_messages(jsonb),public.austa_record_whatsapp_coexistence_contacts(jsonb),public.austa_record_whatsapp_coexistence_events(jsonb) TO service_role;

COMMENT ON TABLE austa_private.whatsapp_support_contacts IS 'Private contact state synchronized from the WhatsApp Business app; service-role only.';
COMMENT ON TABLE austa_private.whatsapp_coexistence_events IS 'Deduplicated lifecycle and history sync metadata; no raw webhook payloads or message bodies.';
COMMIT;
