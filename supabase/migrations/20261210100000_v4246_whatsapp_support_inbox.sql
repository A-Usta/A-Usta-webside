-- V4.24.6: private WhatsApp customer-support inbox. This does not emit order or service notifications.
BEGIN;

CREATE TABLE IF NOT EXISTS austa_private.whatsapp_support_conversations (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  customer_phone text NOT NULL UNIQUE CHECK (customer_phone ~ '^[1-9][0-9]{7,14}$'),
  customer_name text CHECK (customer_name IS NULL OR length(customer_name) <= 120),
  status text NOT NULL DEFAULT 'open' CHECK (status IN ('open','in_progress','resolved')),
  category text NOT NULL DEFAULT 'general' CHECK (category IN ('listing_help','technical_issue','suggestion','complaint','positive_feedback','negative_feedback','general')),
  unread_count integer NOT NULL DEFAULT 0 CHECK (unread_count >= 0),
  last_inbound_at timestamptz,
  last_activity_at timestamptz NOT NULL DEFAULT clock_timestamp(),
  last_admin_id uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT clock_timestamp(),
  updated_at timestamptz NOT NULL DEFAULT clock_timestamp()
);

CREATE TABLE IF NOT EXISTS austa_private.whatsapp_support_messages (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  conversation_id uuid NOT NULL REFERENCES austa_private.whatsapp_support_conversations(id) ON DELETE CASCADE,
  provider_message_id text NOT NULL UNIQUE CHECK (provider_message_id ~ '^wamid\.[A-Za-z0-9._:-]{8,250}$'),
  direction text NOT NULL CHECK (direction IN ('inbound','outbound')),
  author_admin_id uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  message_type text NOT NULL CHECK (message_type IN ('text','image','video','document')),
  body text NOT NULL DEFAULT '' CHECK (length(body) <= 4096),
  media_id text CHECK (media_id IS NULL OR media_id ~ '^[0-9]{6,30}$'),
  media_mime_type text,
  media_filename text CHECK (media_filename IS NULL OR length(media_filename) <= 160),
  delivery_status text NOT NULL CHECK (delivery_status IN ('received','sent','delivered','read','failed')),
  message_at timestamptz NOT NULL,
  read_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT clock_timestamp(),
  CHECK ((message_type = 'text' AND media_id IS NULL AND media_mime_type IS NULL) OR (message_type <> 'text' AND media_id IS NOT NULL AND media_mime_type IS NOT NULL))
);
CREATE INDEX IF NOT EXISTS whatsapp_support_conversations_activity_idx ON austa_private.whatsapp_support_conversations(last_activity_at DESC, id DESC);
CREATE INDEX IF NOT EXISTS whatsapp_support_messages_conversation_idx ON austa_private.whatsapp_support_messages(conversation_id, message_at DESC, id DESC);

ALTER TABLE austa_private.whatsapp_support_conversations ENABLE ROW LEVEL SECURITY;
ALTER TABLE austa_private.whatsapp_support_conversations FORCE ROW LEVEL SECURITY;
ALTER TABLE austa_private.whatsapp_support_messages ENABLE ROW LEVEL SECURITY;
ALTER TABLE austa_private.whatsapp_support_messages FORCE ROW LEVEL SECURITY;
REVOKE ALL ON austa_private.whatsapp_support_conversations, austa_private.whatsapp_support_messages FROM PUBLIC, anon, authenticated;
GRANT USAGE ON SCHEMA austa_private TO service_role;
GRANT SELECT, INSERT, UPDATE ON austa_private.whatsapp_support_conversations, austa_private.whatsapp_support_messages TO service_role;
DROP POLICY IF EXISTS whatsapp_support_conversations_service_role ON austa_private.whatsapp_support_conversations;
CREATE POLICY whatsapp_support_conversations_service_role ON austa_private.whatsapp_support_conversations FOR ALL TO service_role USING ((SELECT auth.role()) = 'service_role') WITH CHECK ((SELECT auth.role()) = 'service_role');
DROP POLICY IF EXISTS whatsapp_support_messages_service_role ON austa_private.whatsapp_support_messages;
CREATE POLICY whatsapp_support_messages_service_role ON austa_private.whatsapp_support_messages FOR ALL TO service_role USING ((SELECT auth.role()) = 'service_role') WITH CHECK ((SELECT auth.role()) = 'service_role');

CREATE OR REPLACE FUNCTION public.austa_capture_whatsapp_support_message(
  p_provider_message_id text, p_customer_phone text, p_customer_name text, p_message_type text,
  p_body text, p_media_id text, p_media_mime_type text, p_media_filename text, p_message_at timestamptz
) RETURNS boolean LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $function$
DECLARE v_conversation_id uuid;
BEGIN
  IF COALESCE(auth.role(), '') <> 'service_role' THEN RAISE EXCEPTION 'Service role required' USING ERRCODE='42501'; END IF;
  IF p_provider_message_id IS NULL OR p_provider_message_id !~ '^wamid\.[A-Za-z0-9._:-]{8,250}$'
    OR p_customer_phone IS NULL OR p_customer_phone !~ '^[1-9][0-9]{7,14}$'
    OR p_message_type NOT IN ('text','image','video','document') OR length(COALESCE(p_body,'')) > 4096
    OR p_message_at IS NULL OR p_message_at > clock_timestamp() + interval '5 minutes'
    OR (p_message_type = 'text' AND (p_media_id IS NOT NULL OR p_media_mime_type IS NOT NULL))
    OR (p_message_type <> 'text' AND (p_media_id IS NULL OR p_media_id !~ '^[0-9]{6,30}$' OR p_media_mime_type IS NULL OR length(p_media_mime_type)>120)) THEN
    RAISE EXCEPTION 'Invalid WhatsApp support message' USING ERRCODE='22023';
  END IF;
  INSERT INTO austa_private.whatsapp_support_conversations(customer_phone,customer_name,last_inbound_at,last_activity_at,updated_at)
  VALUES(p_customer_phone,NULLIF(left(COALESCE(p_customer_name,''),120),''),p_message_at,p_message_at,clock_timestamp())
  ON CONFLICT(customer_phone) DO UPDATE SET
    customer_name=COALESCE(NULLIF(left(COALESCE(EXCLUDED.customer_name,''),120),''),austa_private.whatsapp_support_conversations.customer_name),
    last_inbound_at=GREATEST(COALESCE(austa_private.whatsapp_support_conversations.last_inbound_at,EXCLUDED.last_inbound_at),EXCLUDED.last_inbound_at),
    last_activity_at=GREATEST(austa_private.whatsapp_support_conversations.last_activity_at,EXCLUDED.last_activity_at),updated_at=clock_timestamp()
  RETURNING id INTO v_conversation_id;
  INSERT INTO austa_private.whatsapp_support_messages(conversation_id,provider_message_id,direction,message_type,body,media_id,media_mime_type,media_filename,delivery_status,message_at)
  VALUES(v_conversation_id,p_provider_message_id,'inbound',p_message_type,COALESCE(p_body,''),p_media_id,p_media_mime_type,NULLIF(left(COALESCE(p_media_filename,''),160),''),'received',p_message_at)
  ON CONFLICT(provider_message_id) DO NOTHING;
  IF FOUND THEN UPDATE austa_private.whatsapp_support_conversations SET unread_count=unread_count+1,updated_at=clock_timestamp() WHERE id=v_conversation_id; END IF;
  RETURN true;
END;
$function$;

CREATE OR REPLACE FUNCTION public.austa_admin_list_whatsapp_support_conversations(p_query text DEFAULT NULL,p_status text DEFAULT NULL,p_category text DEFAULT NULL,p_limit integer DEFAULT 50)
RETURNS TABLE(id uuid,customer_phone text,customer_name text,status text,category text,unread_count integer,last_inbound_at timestamptz,last_activity_at timestamptz,last_message text,last_message_type text,last_message_status text)
LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $function$
BEGIN
  IF COALESCE(auth.role(),'') <> 'service_role' THEN RAISE EXCEPTION 'Service role required' USING ERRCODE='42501'; END IF;
  IF p_limit NOT BETWEEN 1 AND 100 OR (p_status IS NOT NULL AND p_status NOT IN ('open','in_progress','resolved')) OR (p_category IS NOT NULL AND p_category NOT IN ('listing_help','technical_issue','suggestion','complaint','positive_feedback','negative_feedback','general')) OR length(COALESCE(p_query,''))>120 THEN RAISE EXCEPTION 'Invalid support query' USING ERRCODE='22023'; END IF;
  RETURN QUERY SELECT c.id,c.customer_phone,c.customer_name,c.status,c.category,c.unread_count,c.last_inbound_at,c.last_activity_at,m.body,m.message_type,m.delivery_status
  FROM austa_private.whatsapp_support_conversations c
  LEFT JOIN LATERAL (SELECT x.body,x.message_type,x.delivery_status FROM austa_private.whatsapp_support_messages x WHERE x.conversation_id=c.id ORDER BY x.message_at DESC,x.id DESC LIMIT 1) m ON true
  WHERE (p_status IS NULL OR c.status=p_status) AND (p_category IS NULL OR c.category=p_category)
    AND (NULLIF(p_query,'') IS NULL OR c.customer_phone LIKE '%'||regexp_replace(p_query,'[^0-9]','','g')||'%' OR c.customer_name ILIKE '%'||replace(replace(p_query,'%','\\%'),'_','\\_')||'%')
  ORDER BY c.last_activity_at DESC,c.id DESC LIMIT p_limit;
END;
$function$;

CREATE OR REPLACE FUNCTION public.austa_admin_get_whatsapp_support_conversation(p_conversation_id uuid)
RETURNS TABLE(id uuid,customer_phone text,customer_name text,status text,category text,last_inbound_at timestamptz)
LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $function$
BEGIN
  IF COALESCE(auth.role(),'') <> 'service_role' THEN RAISE EXCEPTION 'Service role required' USING ERRCODE='42501'; END IF;
  RETURN QUERY SELECT c.id,c.customer_phone,c.customer_name,c.status,c.category,c.last_inbound_at FROM austa_private.whatsapp_support_conversations c WHERE c.id=p_conversation_id;
END;
$function$;

CREATE OR REPLACE FUNCTION public.austa_admin_list_whatsapp_support_messages(p_conversation_id uuid,p_limit integer DEFAULT 100)
RETURNS TABLE(id uuid,provider_message_id text,direction text,author_admin_id uuid,message_type text,body text,media_id text,media_mime_type text,media_filename text,delivery_status text,message_at timestamptz,read_at timestamptz)
LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $function$
BEGIN
  IF COALESCE(auth.role(),'') <> 'service_role' THEN RAISE EXCEPTION 'Service role required' USING ERRCODE='42501'; END IF;
  IF p_limit NOT BETWEEN 1 AND 200 THEN RAISE EXCEPTION 'Invalid message limit' USING ERRCODE='22023'; END IF;
  RETURN QUERY SELECT m.id,m.provider_message_id,m.direction,m.author_admin_id,m.message_type,m.body,m.media_id,m.media_mime_type,m.media_filename,m.delivery_status,m.message_at,m.read_at FROM austa_private.whatsapp_support_messages m WHERE m.conversation_id=p_conversation_id ORDER BY m.message_at DESC,m.id DESC LIMIT p_limit;
END;
$function$;

CREATE OR REPLACE FUNCTION public.austa_admin_mark_whatsapp_support_read(p_conversation_id uuid,p_admin_id uuid)
RETURNS boolean LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $function$
BEGIN
  IF COALESCE(auth.role(),'') <> 'service_role' THEN RAISE EXCEPTION 'Service role required' USING ERRCODE='42501'; END IF;
  UPDATE austa_private.whatsapp_support_conversations SET unread_count=0,last_admin_id=p_admin_id,updated_at=clock_timestamp() WHERE id=p_conversation_id;
  IF NOT FOUND THEN RETURN false; END IF;
  UPDATE austa_private.whatsapp_support_messages SET read_at=COALESCE(read_at,clock_timestamp()) WHERE conversation_id=p_conversation_id AND direction='inbound' AND read_at IS NULL;
  RETURN true;
END;
$function$;

CREATE OR REPLACE FUNCTION public.austa_admin_update_whatsapp_support_conversation(p_conversation_id uuid,p_admin_id uuid,p_status text,p_category text)
RETURNS boolean LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $function$
BEGIN
  IF COALESCE(auth.role(),'') <> 'service_role' THEN RAISE EXCEPTION 'Service role required' USING ERRCODE='42501'; END IF;
  IF (p_status IS NOT NULL AND p_status NOT IN ('open','in_progress','resolved')) OR (p_category IS NOT NULL AND p_category NOT IN ('listing_help','technical_issue','suggestion','complaint','positive_feedback','negative_feedback','general')) THEN RAISE EXCEPTION 'Invalid support status' USING ERRCODE='22023'; END IF;
  UPDATE austa_private.whatsapp_support_conversations SET status=COALESCE(p_status,status),category=COALESCE(p_category,category),last_admin_id=p_admin_id,updated_at=clock_timestamp() WHERE id=p_conversation_id;
  RETURN FOUND;
END;
$function$;

CREATE OR REPLACE FUNCTION public.austa_admin_whatsapp_media_allowed(p_media_id text)
RETURNS boolean LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $function$
BEGIN
  IF COALESCE(auth.role(),'') <> 'service_role' THEN RAISE EXCEPTION 'Service role required' USING ERRCODE='42501'; END IF;
  IF p_media_id IS NULL OR p_media_id !~ '^[0-9]{6,30}$' THEN RETURN false; END IF;
  RETURN EXISTS(SELECT 1 FROM austa_private.whatsapp_support_messages WHERE media_id=p_media_id);
END;
$function$;

CREATE OR REPLACE FUNCTION public.austa_admin_record_whatsapp_support_outbound(p_conversation_id uuid,p_provider_message_id text,p_admin_id uuid,p_message_type text,p_body text,p_media_id text,p_media_mime_type text,p_media_filename text,p_message_at timestamptz)
RETURNS boolean LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $function$
DECLARE v_phone text;
BEGIN
  IF COALESCE(auth.role(),'') <> 'service_role' THEN RAISE EXCEPTION 'Service role required' USING ERRCODE='42501'; END IF;
  IF p_provider_message_id IS NULL OR p_provider_message_id !~ '^wamid\.[A-Za-z0-9._:-]{8,250}$' OR p_message_type NOT IN ('text','image','video','document') OR length(COALESCE(p_body,''))>4096 OR p_message_at IS NULL THEN RAISE EXCEPTION 'Invalid WhatsApp reply' USING ERRCODE='22023'; END IF;
  SELECT customer_phone INTO v_phone FROM austa_private.whatsapp_support_conversations WHERE id=p_conversation_id FOR UPDATE;
  IF v_phone IS NULL THEN RETURN false; END IF;
  INSERT INTO austa_private.whatsapp_support_messages(conversation_id,provider_message_id,direction,author_admin_id,message_type,body,media_id,media_mime_type,media_filename,delivery_status,message_at)
  VALUES(p_conversation_id,p_provider_message_id,'outbound',p_admin_id,p_message_type,COALESCE(p_body,''),p_media_id,p_media_mime_type,p_media_filename,'sent',p_message_at)
  ON CONFLICT(provider_message_id) DO NOTHING;
  UPDATE austa_private.whatsapp_support_conversations SET last_activity_at=GREATEST(last_activity_at,p_message_at),last_admin_id=p_admin_id,updated_at=clock_timestamp() WHERE id=p_conversation_id;
  RETURN true;
END;
$function$;

-- Signed Meta delivery callbacks also update an outbound support message, when one exists.
CREATE OR REPLACE FUNCTION public.austa_record_whatsapp_delivery_status(p_provider_message_id text,p_status text,p_status_at timestamptz)
RETURNS boolean LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $function$
BEGIN
  IF COALESCE(auth.role(), '') <> 'service_role' THEN RAISE EXCEPTION 'Service role required' USING ERRCODE = '42501'; END IF;
  IF p_provider_message_id IS NULL OR p_provider_message_id !~ '^wamid\.[A-Za-z0-9._:-]{8,250}$' OR p_status NOT IN ('sent','delivered','read','failed') OR p_status_at IS NULL OR p_status_at < '2000-01-01 00:00:00+00'::timestamptz OR p_status_at > clock_timestamp()+interval '5 minutes' THEN RAISE EXCEPTION 'Invalid WhatsApp delivery status' USING ERRCODE='22023'; END IF;
  INSERT INTO austa_private.whatsapp_delivery_status_events(provider_message_id,status,status_at) VALUES(p_provider_message_id,p_status,p_status_at) ON CONFLICT DO NOTHING;
  UPDATE austa_private.whatsapp_support_messages SET delivery_status=p_status WHERE provider_message_id=p_provider_message_id AND direction='outbound';
  RETURN true;
END;
$function$;

REVOKE ALL ON FUNCTION public.austa_capture_whatsapp_support_message(text,text,text,text,text,text,text,text,timestamptz) FROM PUBLIC,anon,authenticated;
REVOKE ALL ON FUNCTION public.austa_admin_list_whatsapp_support_conversations(text,text,text,integer) FROM PUBLIC,anon,authenticated;
REVOKE ALL ON FUNCTION public.austa_admin_get_whatsapp_support_conversation(uuid) FROM PUBLIC,anon,authenticated;
REVOKE ALL ON FUNCTION public.austa_admin_list_whatsapp_support_messages(uuid,integer) FROM PUBLIC,anon,authenticated;
REVOKE ALL ON FUNCTION public.austa_admin_whatsapp_media_allowed(text) FROM PUBLIC,anon,authenticated;
REVOKE ALL ON FUNCTION public.austa_admin_mark_whatsapp_support_read(uuid,uuid) FROM PUBLIC,anon,authenticated;
REVOKE ALL ON FUNCTION public.austa_admin_update_whatsapp_support_conversation(uuid,uuid,text,text) FROM PUBLIC,anon,authenticated;
REVOKE ALL ON FUNCTION public.austa_admin_record_whatsapp_support_outbound(uuid,text,uuid,text,text,text,text,text,timestamptz) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.austa_capture_whatsapp_support_message(text,text,text,text,text,text,text,text,timestamptz),public.austa_record_whatsapp_delivery_status(text,text,timestamptz),public.austa_admin_list_whatsapp_support_conversations(text,text,text,integer),public.austa_admin_get_whatsapp_support_conversation(uuid),public.austa_admin_list_whatsapp_support_messages(uuid,integer),public.austa_admin_whatsapp_media_allowed(text),public.austa_admin_mark_whatsapp_support_read(uuid,uuid),public.austa_admin_update_whatsapp_support_conversation(uuid,uuid,text,text),public.austa_admin_record_whatsapp_support_outbound(uuid,text,uuid,text,text,text,text,text,timestamptz) TO service_role;

COMMENT ON TABLE austa_private.whatsapp_support_conversations IS 'Private A-USTA customer-support conversations received from the official WhatsApp Business number; not order notifications.';
COMMENT ON TABLE austa_private.whatsapp_support_messages IS 'Private WhatsApp support message metadata and content; service-role access only.';

COMMIT;
