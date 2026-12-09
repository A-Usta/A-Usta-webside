-- V4.24.1: persist only signed Meta delivery-state metadata, never phone or message text.
BEGIN;

CREATE TABLE IF NOT EXISTS austa_private.whatsapp_delivery_status_events (
  provider_message_id text NOT NULL CHECK (provider_message_id ~ '^wamid\.[A-Za-z0-9._:-]{8,250}$'),
  status text NOT NULL CHECK (status IN ('sent', 'delivered', 'read', 'failed')),
  status_at timestamptz NOT NULL CHECK (status_at >= '2000-01-01 00:00:00+00'::timestamptz),
  received_at timestamptz NOT NULL DEFAULT clock_timestamp(),
  PRIMARY KEY (provider_message_id, status, status_at)
);

ALTER TABLE austa_private.whatsapp_delivery_status_events ENABLE ROW LEVEL SECURITY;
ALTER TABLE austa_private.whatsapp_delivery_status_events FORCE ROW LEVEL SECURITY;
REVOKE ALL ON austa_private.whatsapp_delivery_status_events FROM PUBLIC, anon, authenticated;
GRANT USAGE ON SCHEMA austa_private TO service_role;

CREATE OR REPLACE FUNCTION public.austa_record_whatsapp_delivery_status(
  p_provider_message_id text,
  p_status text,
  p_status_at timestamptz
) RETURNS boolean
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $function$
BEGIN
  IF COALESCE(auth.role(), '') <> 'service_role' THEN
    RAISE EXCEPTION 'Service role required' USING ERRCODE = '42501';
  END IF;
  IF p_provider_message_id IS NULL OR p_provider_message_id !~ '^wamid\.[A-Za-z0-9._:-]{8,250}$'
     OR p_status NOT IN ('sent', 'delivered', 'read', 'failed')
     OR p_status_at IS NULL
     OR p_status_at < '2000-01-01 00:00:00+00'::timestamptz
     OR p_status_at > clock_timestamp() + interval '5 minutes' THEN
    RAISE EXCEPTION 'Invalid WhatsApp delivery status' USING ERRCODE = '22023';
  END IF;
  INSERT INTO austa_private.whatsapp_delivery_status_events(provider_message_id, status, status_at)
  VALUES (p_provider_message_id, p_status, p_status_at)
  ON CONFLICT DO NOTHING;
  RETURN true;
END;
$function$;

REVOKE ALL ON FUNCTION public.austa_record_whatsapp_delivery_status(text, text, timestamptz) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.austa_record_whatsapp_delivery_status(text, text, timestamptz) TO service_role;

COMMIT;
