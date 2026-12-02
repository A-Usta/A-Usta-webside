-- V4.7.4: private, idempotent notification event/outbox foundation.
-- Prepared for TEST review only. Do not apply until the project owner approves.
BEGIN;

DO $preflight$
BEGIN
  IF to_regclass('public.service_orders') IS NULL
     OR to_regclass('public.service_order_assignments') IS NULL
     OR to_regclass('austa_private.listing_conversations') IS NULL
     OR to_regclass('austa_private.listing_messages') IS NULL
     OR to_regclass('storage.buckets') IS NULL
     OR to_regclass('storage.objects') IS NULL THEN
    RAISE EXCEPTION 'V4.7.4 requires service orders, V3.8 private messaging, and Supabase Storage';
  END IF;
  IF to_regprocedure('realtime.broadcast_changes(text,text,text,text,text,record,record,text)') IS NULL
     AND to_regprocedure('realtime.broadcast_changes(text,text,text,text,text,anyelement,anyelement)') IS NULL THEN
    RAISE EXCEPTION 'V4.7.4 requires Supabase Realtime broadcast_changes';
  END IF;
END;
$preflight$;

-- Provider journey stages stay separate from the P2.C service_order status
-- machine, whose checked pending/accepted/in_progress/completed/cancelled
-- contract remains unchanged.
ALTER TABLE public.service_orders ADD COLUMN IF NOT EXISTS provider_stage text;
DO $stage_guard$
DECLARE existing_constraint text;
BEGIN
  SELECT pg_get_constraintdef(oid) INTO existing_constraint
    FROM pg_constraint WHERE conrelid='public.service_orders'::regclass AND conname='service_orders_provider_stage_check';
  IF existing_constraint IS NULL THEN
    ALTER TABLE public.service_orders ADD CONSTRAINT service_orders_provider_stage_check
      CHECK (provider_stage IS NULL OR provider_stage IN ('accepted','en_route','arrived','service_started','service_completed','cancelled'));
  ELSIF existing_constraint NOT LIKE '%provider_stage%' OR existing_constraint NOT LIKE '%en_route%' OR existing_constraint NOT LIKE '%arrived%' THEN
    RAISE EXCEPTION 'service_orders_provider_stage_check exists with an incompatible definition';
  END IF;
END;
$stage_guard$;

DO $avatar_bucket_guard$
BEGIN
  IF EXISTS (SELECT 1 FROM storage.buckets WHERE id='account-avatars' AND (public IS DISTINCT FROM false OR file_size_limit>2097152 OR NOT ('image/jpeg'=ANY(allowed_mime_types)))) THEN
    RAISE EXCEPTION 'V4.7.4 account-avatars bucket conflicts with private JPEG limits';
  END IF;
END;
$avatar_bucket_guard$;
INSERT INTO storage.buckets(id,name,public,file_size_limit,allowed_mime_types)
VALUES('account-avatars','account-avatars',false,2097152,ARRAY['image/jpeg']::text[])
ON CONFLICT(id) DO NOTHING;

CREATE TABLE IF NOT EXISTS austa_private.profile_avatar_paths(
  owner_id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  storage_path text NOT NULL UNIQUE,
  updated_at timestamptz NOT NULL DEFAULT clock_timestamp(),
  CONSTRAINT profile_avatar_owner_path_guard CHECK(storage_path=owner_id::text||'/avatar.jpg')
);
ALTER TABLE austa_private.profile_avatar_paths ENABLE ROW LEVEL SECURITY;
ALTER TABLE austa_private.profile_avatar_paths FORCE ROW LEVEL SECURITY;
REVOKE ALL ON austa_private.profile_avatar_paths FROM PUBLIC,anon,authenticated;

CREATE OR REPLACE FUNCTION austa_private.can_access_my_profile_avatar(p_path text)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path=''
AS $fn$
SELECT auth.uid() IS NOT NULL AND EXISTS(SELECT 1 FROM austa_private.profile_avatar_paths p WHERE p.owner_id=auth.uid() AND p.storage_path=p_path)
$fn$;
REVOKE ALL ON FUNCTION austa_private.can_access_my_profile_avatar(text) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION austa_private.can_access_my_profile_avatar(text) TO authenticated;

CREATE OR REPLACE FUNCTION public.austa_get_my_profile_avatar_path()
RETURNS text LANGUAGE sql STABLE SECURITY DEFINER SET search_path=''
AS $fn$ SELECT storage_path FROM austa_private.profile_avatar_paths WHERE owner_id=auth.uid() $fn$;
CREATE OR REPLACE FUNCTION public.austa_set_my_profile_avatar_path(p_path text)
RETURNS boolean LANGUAGE plpgsql SECURITY DEFINER SET search_path=''
AS $fn$
DECLARE actor uuid:=auth.uid();
BEGIN
  IF actor IS NULL THEN RAISE EXCEPTION 'Authentication required' USING ERRCODE='28000'; END IF;
  IF p_path IS NULL THEN DELETE FROM austa_private.profile_avatar_paths WHERE owner_id=actor; RETURN true; END IF;
  IF p_path<>actor::text||'/avatar.jpg' THEN RAISE EXCEPTION 'Invalid profile avatar path' USING ERRCODE='22023'; END IF;
  INSERT INTO austa_private.profile_avatar_paths(owner_id,storage_path,updated_at) VALUES(actor,p_path,clock_timestamp())
    ON CONFLICT(owner_id) DO UPDATE SET storage_path=excluded.storage_path,updated_at=clock_timestamp();
  RETURN true;
END;
$fn$;
REVOKE ALL ON FUNCTION public.austa_get_my_profile_avatar_path() FROM PUBLIC,anon;
REVOKE ALL ON FUNCTION public.austa_set_my_profile_avatar_path(text) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.austa_get_my_profile_avatar_path(),public.austa_set_my_profile_avatar_path(text) TO authenticated;
DROP POLICY IF EXISTS austa_v474_private_profile_avatar_read ON storage.objects;
CREATE POLICY austa_v474_private_profile_avatar_read ON storage.objects FOR SELECT TO authenticated
  USING(bucket_id='account-avatars' AND austa_private.can_access_my_profile_avatar(name));
DROP POLICY IF EXISTS austa_v474_private_profile_avatar_insert ON storage.objects;
CREATE POLICY austa_v474_private_profile_avatar_insert ON storage.objects FOR INSERT TO authenticated
  WITH CHECK(bucket_id='account-avatars' AND name=auth.uid()::text||'/avatar.jpg' AND austa_private.can_access_my_profile_avatar(name));
DROP POLICY IF EXISTS austa_v474_private_profile_avatar_update ON storage.objects;
CREATE POLICY austa_v474_private_profile_avatar_update ON storage.objects FOR UPDATE TO authenticated
  USING(bucket_id='account-avatars' AND austa_private.can_access_my_profile_avatar(name))
  WITH CHECK(bucket_id='account-avatars' AND austa_private.can_access_my_profile_avatar(name));
DROP POLICY IF EXISTS austa_v474_private_profile_avatar_delete ON storage.objects;
CREATE POLICY austa_v474_private_profile_avatar_delete ON storage.objects FOR DELETE TO authenticated
  USING(bucket_id='account-avatars' AND austa_private.can_access_my_profile_avatar(name));
-- Restrictive guards make this bucket owner-private even if an older broad
-- permissive Storage policy happens to match the same object.
DROP POLICY IF EXISTS austa_v474_avatar_owner_select ON storage.objects;
CREATE POLICY austa_v474_avatar_owner_select ON storage.objects AS RESTRICTIVE FOR SELECT TO authenticated
  USING(bucket_id<>'account-avatars' OR austa_private.can_access_my_profile_avatar(name));
DROP POLICY IF EXISTS austa_v474_avatar_owner_insert ON storage.objects;
CREATE POLICY austa_v474_avatar_owner_insert ON storage.objects AS RESTRICTIVE FOR INSERT TO authenticated
  WITH CHECK(bucket_id<>'account-avatars' OR (name=auth.uid()::text||'/avatar.jpg' AND austa_private.can_access_my_profile_avatar(name)));
DROP POLICY IF EXISTS austa_v474_avatar_owner_update ON storage.objects;
CREATE POLICY austa_v474_avatar_owner_update ON storage.objects AS RESTRICTIVE FOR UPDATE TO authenticated
  USING(bucket_id<>'account-avatars' OR austa_private.can_access_my_profile_avatar(name))
  WITH CHECK(bucket_id<>'account-avatars' OR austa_private.can_access_my_profile_avatar(name));
DROP POLICY IF EXISTS austa_v474_avatar_owner_delete ON storage.objects;
CREATE POLICY austa_v474_avatar_owner_delete ON storage.objects AS RESTRICTIVE FOR DELETE TO authenticated
  USING(bucket_id<>'account-avatars' OR austa_private.can_access_my_profile_avatar(name));
DROP POLICY IF EXISTS austa_v474_avatar_anon_select ON storage.objects;
CREATE POLICY austa_v474_avatar_anon_select ON storage.objects AS RESTRICTIVE FOR SELECT TO anon
  USING(bucket_id<>'account-avatars');
DROP POLICY IF EXISTS austa_v474_avatar_anon_insert ON storage.objects;
CREATE POLICY austa_v474_avatar_anon_insert ON storage.objects AS RESTRICTIVE FOR INSERT TO anon
  WITH CHECK(bucket_id<>'account-avatars');
DROP POLICY IF EXISTS austa_v474_avatar_anon_update ON storage.objects;
CREATE POLICY austa_v474_avatar_anon_update ON storage.objects AS RESTRICTIVE FOR UPDATE TO anon
  USING(bucket_id<>'account-avatars') WITH CHECK(bucket_id<>'account-avatars');
DROP POLICY IF EXISTS austa_v474_avatar_anon_delete ON storage.objects;
CREATE POLICY austa_v474_avatar_anon_delete ON storage.objects AS RESTRICTIVE FOR DELETE TO anon
  USING(bucket_id<>'account-avatars');

CREATE TABLE IF NOT EXISTS austa_private.user_notifications (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  owner_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  event_key text NOT NULL,
  event_type text NOT NULL CHECK (event_type IN (
    'service_order_created','service_order_offered','service_order_status',
    'listing_message','listing_review','listing_status','listing_expiry',
    'promotion_expiry','service_reminder','seller_verification'
  )),
  title text NOT NULL CHECK (char_length(title) BETWEEN 1 AND 100),
  body text NOT NULL CHECK (char_length(body) BETWEEN 1 AND 240),
  target_path text NOT NULL CHECK (target_path ~ '^/(orders|messages|account)(/|$)'),
  created_at timestamptz NOT NULL DEFAULT clock_timestamp(),
  read_at timestamptz,
  CONSTRAINT user_notifications_event_owner_key UNIQUE(owner_id,event_key)
);
CREATE INDEX IF NOT EXISTS user_notifications_owner_recent_idx
  ON austa_private.user_notifications(owner_id,created_at DESC,id);
CREATE INDEX IF NOT EXISTS user_notifications_owner_unread_idx
  ON austa_private.user_notifications(owner_id,created_at DESC) WHERE read_at IS NULL;

CREATE TABLE IF NOT EXISTS austa_private.push_devices (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  owner_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  expo_push_token text NOT NULL UNIQUE CHECK (expo_push_token ~ '^ExponentPushToken\[[A-Za-z0-9_-]+\]$'),
  platform text NOT NULL CHECK (platform IN ('ios','android')),
  device_id text NOT NULL CHECK (char_length(device_id) BETWEEN 8 AND 128),
  active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT clock_timestamp(),
  updated_at timestamptz NOT NULL DEFAULT clock_timestamp(),
  CONSTRAINT push_devices_owner_device_key UNIQUE(owner_id,device_id)
);
CREATE INDEX IF NOT EXISTS push_devices_owner_active_idx ON austa_private.push_devices(owner_id) WHERE active;

CREATE TABLE IF NOT EXISTS austa_private.notification_outbox (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  notification_id uuid NOT NULL REFERENCES austa_private.user_notifications(id) ON DELETE CASCADE,
  push_device_id uuid NOT NULL REFERENCES austa_private.push_devices(id) ON DELETE CASCADE,
  event_key text NOT NULL,
  status text NOT NULL DEFAULT 'pending' CHECK (status IN ('pending','sending','sent','retry','dead')),
  attempts integer NOT NULL DEFAULT 0 CHECK (attempts BETWEEN 0 AND 12),
  available_at timestamptz NOT NULL DEFAULT clock_timestamp(),
  lease_until timestamptz,
  receipt_id text,
  receipt_checked_at timestamptz,
  last_error_code text,
  created_at timestamptz NOT NULL DEFAULT clock_timestamp(),
  sent_at timestamptz,
  CONSTRAINT notification_outbox_event_device_key UNIQUE(event_key,push_device_id)
);
CREATE INDEX IF NOT EXISTS notification_outbox_pending_idx
  ON austa_private.notification_outbox(available_at,created_at) WHERE status IN ('pending','retry');

ALTER TABLE austa_private.user_notifications ENABLE ROW LEVEL SECURITY;
ALTER TABLE austa_private.push_devices ENABLE ROW LEVEL SECURITY;
ALTER TABLE austa_private.notification_outbox ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON austa_private.user_notifications,austa_private.push_devices,austa_private.notification_outbox FROM PUBLIC,anon,authenticated;

CREATE OR REPLACE FUNCTION public.austa_list_my_notifications(p_limit integer DEFAULT 50)
RETURNS TABLE(id uuid,event_type text,title text,body text,target_path text,created_at timestamptz,read_at timestamptz)
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path=''
AS $fn$
DECLARE actor uuid:=auth.uid();
BEGIN
  IF actor IS NULL THEN RAISE EXCEPTION 'Authentication required' USING ERRCODE='28000'; END IF;
  IF p_limit IS NULL OR p_limit NOT BETWEEN 1 AND 100 THEN RAISE EXCEPTION 'Invalid limit' USING ERRCODE='22023'; END IF;
  RETURN QUERY SELECT n.id,n.event_type,n.title,n.body,n.target_path,n.created_at,n.read_at
    FROM austa_private.user_notifications n WHERE n.owner_id=actor
    ORDER BY n.created_at DESC,n.id DESC LIMIT p_limit;
END;
$fn$;

CREATE OR REPLACE FUNCTION public.austa_mark_my_notification_read(p_notification_id uuid,p_read boolean DEFAULT true)
RETURNS boolean LANGUAGE plpgsql SECURITY DEFINER SET search_path=''
AS $fn$
DECLARE actor uuid:=auth.uid(); changed integer;
BEGIN
  IF actor IS NULL THEN RAISE EXCEPTION 'Authentication required' USING ERRCODE='28000'; END IF;
  UPDATE austa_private.user_notifications SET read_at=CASE WHEN p_read THEN clock_timestamp() ELSE NULL END
    WHERE id=p_notification_id AND owner_id=actor;
  GET DIAGNOSTICS changed=ROW_COUNT;
  RETURN changed=1;
END;
$fn$;

CREATE OR REPLACE FUNCTION public.austa_mark_all_my_notifications_read()
RETURNS integer LANGUAGE plpgsql SECURITY DEFINER SET search_path=''
AS $fn$
DECLARE actor uuid:=auth.uid(); changed integer;
BEGIN
  IF actor IS NULL THEN RAISE EXCEPTION 'Authentication required' USING ERRCODE='28000'; END IF;
  UPDATE austa_private.user_notifications SET read_at=clock_timestamp() WHERE owner_id=actor AND read_at IS NULL;
  GET DIAGNOSTICS changed=ROW_COUNT;
  RETURN changed;
END;
$fn$;

CREATE OR REPLACE FUNCTION public.austa_unread_my_notification_count()
RETURNS integer LANGUAGE sql STABLE SECURITY DEFINER SET search_path=''
AS $fn$ SELECT count(*)::integer FROM austa_private.user_notifications WHERE owner_id=auth.uid() AND read_at IS NULL $fn$;

CREATE OR REPLACE FUNCTION public.austa_register_push_device(p_token text,p_platform text,p_device_id text)
RETURNS uuid LANGUAGE plpgsql SECURITY DEFINER SET search_path=''
AS $fn$
DECLARE actor uuid:=auth.uid(); result_id uuid;
BEGIN
  IF actor IS NULL THEN RAISE EXCEPTION 'Authentication required' USING ERRCODE='28000'; END IF;
  IF p_token !~ '^ExponentPushToken\[[A-Za-z0-9_-]+\]$' OR p_platform NOT IN ('ios','android') OR p_device_id !~ '^[A-Za-z0-9._:-]{8,128}$' THEN
    RAISE EXCEPTION 'Invalid device registration' USING ERRCODE='22023';
  END IF;
  INSERT INTO austa_private.push_devices(owner_id,expo_push_token,platform,device_id,active,updated_at)
  VALUES(actor,p_token,p_platform,p_device_id,true,clock_timestamp())
  ON CONFLICT(owner_id,device_id) DO UPDATE SET expo_push_token=excluded.expo_push_token,platform=excluded.platform,active=true,updated_at=clock_timestamp()
  RETURNING id INTO result_id;
  RETURN result_id;
END;
$fn$;

CREATE OR REPLACE FUNCTION public.austa_unregister_push_device(p_device_id text)
RETURNS boolean LANGUAGE plpgsql SECURITY DEFINER SET search_path=''
AS $fn$
DECLARE actor uuid:=auth.uid(); changed integer;
BEGIN
  IF actor IS NULL THEN RAISE EXCEPTION 'Authentication required' USING ERRCODE='28000'; END IF;
  UPDATE austa_private.push_devices SET active=false,updated_at=clock_timestamp()
    WHERE owner_id=actor AND device_id=p_device_id AND active;
  GET DIAGNOSTICS changed=ROW_COUNT;
  IF changed=1 THEN
    UPDATE austa_private.notification_outbox o SET status='dead',lease_until=NULL,last_error_code='device_logged_out'
    FROM austa_private.push_devices d WHERE o.push_device_id=d.id AND d.owner_id=actor AND d.device_id=p_device_id AND o.status IN ('pending','retry');
  END IF;
  RETURN changed=1;
END;
$fn$;

CREATE OR REPLACE FUNCTION public.austa_claim_notification_push(p_limit integer DEFAULT 50)
RETURNS TABLE(outbox_id uuid,notification_id uuid,device_id uuid,expo_push_token text,event_key text,event_type text,title text,body text,target_path text,attempt integer)
LANGUAGE plpgsql SECURITY DEFINER SET search_path=''
AS $fn$
DECLARE
  claimed record;
BEGIN
  IF auth.role() IS DISTINCT FROM 'service_role' THEN
    RAISE EXCEPTION 'Service role required' USING ERRCODE='42501';
  END IF;
  IF p_limit IS NULL OR p_limit NOT BETWEEN 1 AND 100 THEN RAISE EXCEPTION 'Invalid batch size' USING ERRCODE='22023'; END IF;
  RETURN QUERY
  WITH candidates AS (
    SELECT o.id FROM austa_private.notification_outbox o
    JOIN austa_private.push_devices d ON d.id=o.push_device_id AND d.active
    WHERE o.status IN ('pending','retry','sending') AND o.attempts<12 AND o.available_at<=clock_timestamp()
      AND (o.lease_until IS NULL OR o.lease_until<clock_timestamp())
    ORDER BY o.available_at,o.created_at,o.id
    FOR UPDATE OF o SKIP LOCKED LIMIT p_limit
  ), claimed AS (
    UPDATE austa_private.notification_outbox o SET status='sending',attempts=o.attempts+1,lease_until=clock_timestamp()+interval '2 minutes'
    FROM candidates c WHERE o.id=c.id RETURNING o.*
  )
  SELECT c.id,n.id,d.id,d.expo_push_token,c.event_key,n.event_type,n.title,n.body,n.target_path,c.attempts
  FROM claimed c JOIN austa_private.user_notifications n ON n.id=c.notification_id
  JOIN austa_private.push_devices d ON d.id=c.push_device_id AND d.active;
END;
$fn$;

CREATE OR REPLACE FUNCTION public.austa_finish_notification_push(p_outbox_id uuid,p_receipt_id text,p_error_code text,p_retry_seconds integer DEFAULT 60)
RETURNS text LANGUAGE plpgsql SECURITY DEFINER SET search_path=''
AS $fn$
DECLARE
  o austa_private.notification_outbox%ROWTYPE;
  next_state text;
BEGIN
  IF auth.role() IS DISTINCT FROM 'service_role' THEN
    RAISE EXCEPTION 'Service role required' USING ERRCODE='42501';
  END IF;
  SELECT * INTO o FROM austa_private.notification_outbox WHERE id=p_outbox_id FOR UPDATE;
  IF NOT FOUND THEN RETURN 'missing'; END IF;
  IF o.status<>'sending' THEN RETURN o.status; END IF;
  IF p_error_code IS NULL THEN
    UPDATE austa_private.notification_outbox SET status='sent',receipt_id=nullif(p_receipt_id,''),sent_at=clock_timestamp(),lease_until=NULL,last_error_code=NULL WHERE id=o.id;
    RETURN 'sent';
  END IF;
  IF p_error_code='DeviceNotRegistered' THEN
    UPDATE austa_private.push_devices SET active=false,updated_at=clock_timestamp() WHERE id=o.push_device_id;
    next_state:='dead';
  ELSE
    next_state:=CASE WHEN o.attempts>=12 THEN 'dead' ELSE 'retry' END;
  END IF;
  UPDATE austa_private.notification_outbox SET status=next_state,available_at=clock_timestamp()+make_interval(secs=>greatest(5,least(coalesce(p_retry_seconds,60),3600))),lease_until=NULL,last_error_code=left(p_error_code,80) WHERE id=o.id;
  RETURN next_state;
END;
$fn$;

CREATE OR REPLACE FUNCTION public.austa_claim_notification_receipts(p_limit integer DEFAULT 100)
RETURNS TABLE(outbox_id uuid,receipt_id text,push_device_id uuid)
LANGUAGE plpgsql SECURITY DEFINER SET search_path=''
AS $fn$
BEGIN
  IF auth.role() IS DISTINCT FROM 'service_role' THEN RAISE EXCEPTION 'Service role required' USING ERRCODE='42501'; END IF;
  IF p_limit IS NULL OR p_limit NOT BETWEEN 1 AND 100 THEN RAISE EXCEPTION 'Invalid batch size' USING ERRCODE='22023'; END IF;
  RETURN QUERY
  WITH candidates AS (
    SELECT o.id FROM austa_private.notification_outbox o
    WHERE o.status='sent' AND o.receipt_id IS NOT NULL AND (o.receipt_checked_at IS NULL OR o.receipt_checked_at<clock_timestamp()-interval '5 minutes') AND o.sent_at<clock_timestamp()-interval '15 minutes'
    ORDER BY o.sent_at,o.id FOR UPDATE SKIP LOCKED LIMIT p_limit
  ), claimed AS (
    UPDATE austa_private.notification_outbox o SET receipt_checked_at=clock_timestamp()
    FROM candidates c WHERE o.id=c.id RETURNING o.id,o.receipt_id,o.push_device_id
  ) SELECT * FROM claimed;
END;
$fn$;

CREATE OR REPLACE FUNCTION public.austa_finish_notification_receipt(p_outbox_id uuid,p_error_code text)
RETURNS boolean LANGUAGE plpgsql SECURITY DEFINER SET search_path=''
AS $fn$
DECLARE device uuid;
BEGIN
  IF auth.role() IS DISTINCT FROM 'service_role' THEN RAISE EXCEPTION 'Service role required' USING ERRCODE='42501'; END IF;
  SELECT push_device_id INTO device FROM austa_private.notification_outbox WHERE id=p_outbox_id AND status='sent' FOR UPDATE;
  IF device IS NULL THEN RETURN false; END IF;
  UPDATE austa_private.notification_outbox SET last_error_code=left(p_error_code,80) WHERE id=p_outbox_id;
  IF p_error_code='DeviceNotRegistered' THEN UPDATE austa_private.push_devices SET active=false,updated_at=clock_timestamp() WHERE id=device; END IF;
  RETURN true;
END;
$fn$;

CREATE OR REPLACE FUNCTION austa_private.enqueue_notification(p_owner uuid,p_event_key text,p_type text,p_title text,p_body text,p_path text)
RETURNS uuid LANGUAGE plpgsql SECURITY DEFINER SET search_path=''
AS $fn$
DECLARE notification uuid;
BEGIN
  IF p_owner IS NULL OR p_event_key IS NULL OR p_type IS NULL OR p_title IS NULL OR p_body IS NULL OR p_path IS NULL THEN RETURN NULL; END IF;
  INSERT INTO austa_private.user_notifications(owner_id,event_key,event_type,title,body,target_path)
    VALUES(p_owner,p_event_key,p_type,p_title,p_body,p_path)
    ON CONFLICT(owner_id,event_key) DO NOTHING RETURNING id INTO notification;
  IF notification IS NULL THEN RETURN NULL; END IF;
  INSERT INTO austa_private.notification_outbox(notification_id,push_device_id,event_key)
    SELECT notification,d.id,p_event_key FROM austa_private.push_devices d WHERE d.owner_id=p_owner AND d.active
    ON CONFLICT(event_key,push_device_id) DO NOTHING;
  RETURN notification;
END;
$fn$;

CREATE OR REPLACE FUNCTION austa_private.broadcast_notification_change()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path=''
AS $fn$
BEGIN
  PERFORM realtime.broadcast_changes('user-'||NEW.owner_id::text,'notifications',TG_OP,TG_TABLE_NAME,TG_TABLE_SCHEMA,NEW,CASE WHEN TG_OP='UPDATE' THEN OLD ELSE NULL END);
  RETURN NEW;
END;
$fn$;
DROP TRIGGER IF EXISTS austa_v474_broadcast_notification_insert ON austa_private.user_notifications;
CREATE TRIGGER austa_v474_broadcast_notification_insert AFTER INSERT ON austa_private.user_notifications
FOR EACH ROW EXECUTE FUNCTION austa_private.broadcast_notification_change();
DROP TRIGGER IF EXISTS austa_v474_broadcast_notification_read ON austa_private.user_notifications;
CREATE TRIGGER austa_v474_broadcast_notification_read AFTER UPDATE OF read_at ON austa_private.user_notifications
FOR EACH ROW WHEN (NEW.read_at IS DISTINCT FROM OLD.read_at)
EXECUTE FUNCTION austa_private.broadcast_notification_change();

CREATE OR REPLACE FUNCTION austa_private.notify_listing_message()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path=''
AS $fn$
DECLARE c austa_private.listing_conversations%ROWTYPE; recipient uuid; key text;
BEGIN
  SELECT * INTO c FROM austa_private.listing_conversations WHERE id=NEW.conversation_id;
  IF NOT FOUND OR NEW.sender_id NOT IN(c.buyer_id,c.seller_id) THEN RETURN NEW; END IF;
  recipient:=CASE WHEN NEW.sender_id=c.buyer_id THEN c.seller_id ELSE c.buyer_id END;
  key:='listing-message:'||NEW.id::text||':'||recipient::text;
  PERFORM austa_private.enqueue_notification(recipient,key,'listing_message','Yeni mesaj','A-USTA-da sizə yeni mesaj göndərildi.','/messages/'||c.id::text);
  PERFORM realtime.broadcast_changes('conversation-'||c.id::text,'messages','INSERT',TG_TABLE_NAME,TG_TABLE_SCHEMA,NEW,NULL);
  RETURN NEW;
END;
$fn$;
DROP TRIGGER IF EXISTS austa_v474_notify_listing_message ON austa_private.listing_messages;
CREATE TRIGGER austa_v474_notify_listing_message AFTER INSERT ON austa_private.listing_messages
FOR EACH ROW EXECUTE FUNCTION austa_private.notify_listing_message();

CREATE OR REPLACE FUNCTION austa_private.broadcast_listing_message_read()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path=''
AS $fn$
BEGIN
  IF NEW.read_at IS NOT DISTINCT FROM OLD.read_at THEN RETURN NEW; END IF;
  PERFORM realtime.broadcast_changes('conversation-'||NEW.conversation_id::text,'messages','UPDATE',TG_TABLE_NAME,TG_TABLE_SCHEMA,NEW,OLD);
  RETURN NEW;
END;
$fn$;
DROP TRIGGER IF EXISTS austa_v474_broadcast_listing_message_read ON austa_private.listing_messages;
CREATE TRIGGER austa_v474_broadcast_listing_message_read AFTER UPDATE OF read_at ON austa_private.listing_messages
FOR EACH ROW EXECUTE FUNCTION austa_private.broadcast_listing_message_read();

CREATE OR REPLACE FUNCTION austa_private.notify_service_order_event()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path=''
AS $fn$
DECLARE customer uuid; order_id uuid; svc text; status_now text; event text; recipients uuid[]; recipient uuid; key text; title text; body text;
BEGIN
  IF TG_TABLE_NAME='service_orders' THEN
    order_id:=NEW.id; customer:=NEW.customer_id; svc:=NEW.service_category; status_now:=NEW.status;
    IF TG_OP='INSERT' THEN
      event:='created';
      IF customer IS NOT NULL THEN
        PERFORM austa_private.enqueue_notification(customer,'service-order:'||order_id::text||':created','service_order_created','Sifariş yaradıldı','Sifarişiniz xidmət təminatçılarına göndərildi.','/orders/'||order_id::text);
      END IF;
    ELSIF NEW.status IS DISTINCT FROM OLD.status THEN
      event:=NEW.status;
      SELECT coalesce(array_agg(DISTINCT sa.provider_id),'{}'::uuid[]) INTO recipients FROM public.service_order_assignments sa WHERE sa.order_id=NEW.id AND sa.provider_id IS NOT NULL;
      recipients:=array_append(recipients,customer);
      FOREACH recipient IN ARRAY recipients LOOP
        IF recipient IS NULL THEN CONTINUE; END IF;
        key:='service-order:'||order_id::text||':status:'||OLD.status||'->'||event;
        title:=CASE event WHEN 'accepted' THEN 'Sifariş qəbul edildi' WHEN 'in_progress' THEN 'Xidmət başladı' WHEN 'completed' THEN 'Xidmət tamamlandı' WHEN 'cancelled' THEN 'Sifariş ləğv edildi' WHEN 'expired' THEN 'Sifarişin vaxtı bitdi' ELSE 'Sifariş statusu yeniləndi' END;
        body:=CASE svc WHEN 'tow_service' THEN 'Evakuator sifarişiniz' WHEN 'cargo_service' THEN 'Yükdaşıma sifarişiniz' ELSE 'Usta çağır sifarişiniz' END||' yeniləndi.';
        PERFORM austa_private.enqueue_notification(recipient,key,'service_order_status',title,body,'/orders/'||order_id::text);
      END LOOP;
    END IF;
    PERFORM realtime.broadcast_changes('service-order-'||order_id::text,'orders',TG_OP,TG_TABLE_NAME,TG_TABLE_SCHEMA,NEW,CASE WHEN TG_OP='UPDATE' THEN OLD ELSE NULL END);
  ELSE
    order_id:=NEW.order_id;
    SELECT customer_id,service_category,status INTO customer,svc,status_now FROM public.service_orders WHERE id=order_id;
    IF TG_OP='INSERT' AND NEW.status='offered' THEN
      PERFORM austa_private.enqueue_notification(NEW.provider_id,'service-order:'||order_id::text||':offered:'||NEW.id::text,'service_order_offered','Yeni xidmət sifarişi',CASE svc WHEN 'tow_service' THEN 'Yeni evakuator sifarişi sizə göndərildi.' WHEN 'cargo_service' THEN 'Yeni yükdaşıma sifarişi sizə göndərildi.' ELSE 'Yeni usta sifarişi sizə göndərildi.' END,'/orders/'||order_id::text);
    END IF;
  END IF;
  RETURN NEW;
END;
$fn$;

CREATE OR REPLACE FUNCTION public.austa_set_my_service_order_stage(p_order_id uuid,p_stage text)
RETURNS text LANGUAGE plpgsql SECURITY DEFINER SET search_path=''
AS $fn$
DECLARE actor uuid:=auth.uid(); o public.service_orders%ROWTYPE; a public.service_order_assignments%ROWTYPE; expected text;
BEGIN
  IF actor IS NULL THEN RAISE EXCEPTION 'Authentication required' USING ERRCODE='28000'; END IF;
  IF p_order_id IS NULL OR p_stage NOT IN ('en_route','arrived') THEN RAISE EXCEPTION 'Invalid provider stage' USING ERRCODE='22023'; END IF;
  SELECT * INTO o FROM public.service_orders WHERE id=p_order_id FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Order unavailable' USING ERRCODE='42501'; END IF;
  SELECT * INTO a FROM public.service_order_assignments WHERE order_id=p_order_id AND provider_id=actor AND status='accepted' FOR UPDATE;
  IF NOT FOUND OR o.status<>'accepted' THEN RAISE EXCEPTION 'Provider assignment is not active' USING ERRCODE='42501'; END IF;
  expected:=CASE WHEN p_stage='en_route' THEN 'accepted' ELSE 'en_route' END;
  IF o.provider_stage IS DISTINCT FROM expected THEN RAISE EXCEPTION 'Invalid provider stage transition' USING ERRCODE='23514'; END IF;
  UPDATE public.service_orders SET provider_stage=p_stage WHERE id=p_order_id AND status='accepted' RETURNING * INTO o;
  RETURN o.provider_stage;
END;
$fn$;

CREATE OR REPLACE FUNCTION austa_private.sync_service_order_provider_stage()
RETURNS trigger LANGUAGE plpgsql SET search_path=''
AS $fn$
BEGIN
  IF NEW.status IS DISTINCT FROM OLD.status THEN
    IF NEW.status='accepted' AND OLD.status='pending' AND NEW.provider_stage IS NULL THEN NEW.provider_stage:='accepted';
    ELSIF NEW.status='in_progress' THEN NEW.provider_stage:='service_started';
    ELSIF NEW.status='completed' THEN NEW.provider_stage:='service_completed';
    ELSIF NEW.status='cancelled' THEN NEW.provider_stage:='cancelled';
    END IF;
  END IF;
  RETURN NEW;
END;
$fn$;
DROP TRIGGER IF EXISTS austa_v474_sync_provider_stage ON public.service_orders;
CREATE TRIGGER austa_v474_sync_provider_stage BEFORE UPDATE OF status ON public.service_orders
FOR EACH ROW EXECUTE FUNCTION austa_private.sync_service_order_provider_stage();

CREATE OR REPLACE FUNCTION austa_private.notify_provider_stage_change()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path=''
AS $fn$
DECLARE recipient uuid; title text; body text; key text;
BEGIN
  IF NEW.provider_stage IS NOT DISTINCT FROM OLD.provider_stage THEN RETURN NEW; END IF;
  -- accepted/start/completion/cancellation are emitted by the canonical status
  -- event trigger. Only provider journey milestones need this second event.
  IF NEW.provider_stage NOT IN ('en_route','arrived') THEN RETURN NEW; END IF;
  title:=CASE NEW.provider_stage WHEN 'en_route' THEN 'Təminatçı yola çıxdı' WHEN 'arrived' THEN 'Təminatçı ünvana çatdı' WHEN 'service_started' THEN 'Xidmət başladı' WHEN 'service_completed' THEN 'Xidmət tamamlandı' WHEN 'cancelled' THEN 'Sifariş ləğv edildi' ELSE 'Sifariş yeniləndi' END;
  body:=CASE NEW.service_category WHEN 'tow_service' THEN 'Evakuator sifarişiniz' WHEN 'cargo_service' THEN 'Yükdaşıma sifarişiniz' ELSE 'Usta çağır sifarişiniz' END||' yeniləndi.';
  key:='service-order:'||NEW.id::text||':provider-stage:'||NEW.provider_stage;
  FOR recipient IN SELECT DISTINCT candidates.id FROM unnest(ARRAY[NEW.customer_id]||coalesce((SELECT array_agg(sa.provider_id) FROM public.service_order_assignments sa WHERE sa.order_id=NEW.id AND sa.status='accepted'),'{}'::uuid[])) candidates(id) LOOP
    PERFORM austa_private.enqueue_notification(recipient,key,'service_order_status',title,body,'/orders/'||NEW.id::text);
  END LOOP;
  PERFORM realtime.broadcast_changes('service-order-'||NEW.id::text,'orders','UPDATE',TG_TABLE_NAME,TG_TABLE_SCHEMA,NEW,OLD);
  RETURN NEW;
END;
$fn$;
DROP TRIGGER IF EXISTS austa_v474_provider_stage_notifications ON public.service_orders;
CREATE TRIGGER austa_v474_provider_stage_notifications AFTER UPDATE OF provider_stage ON public.service_orders
FOR EACH ROW EXECUTE FUNCTION austa_private.notify_provider_stage_change();

DROP TRIGGER IF EXISTS austa_v474_notify_service_order ON public.service_orders;
CREATE TRIGGER austa_v474_notify_service_order AFTER INSERT OR UPDATE OF status ON public.service_orders
FOR EACH ROW EXECUTE FUNCTION austa_private.notify_service_order_event();
DROP TRIGGER IF EXISTS austa_v474_notify_service_assignment ON public.service_order_assignments;
CREATE TRIGGER austa_v474_notify_service_assignment AFTER INSERT ON public.service_order_assignments
FOR EACH ROW EXECUTE FUNCTION austa_private.notify_service_order_event();

CREATE OR REPLACE FUNCTION austa_private.authorize_realtime_topic()
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path=''
AS $fn$
SELECT CASE
 WHEN realtime.topic() ~ '^user-[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$' THEN substring(realtime.topic() from 6)=auth.uid()::text
 WHEN realtime.topic() ~ '^conversation-[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$' THEN EXISTS(SELECT 1 FROM austa_private.listing_conversations c WHERE c.id=substring(realtime.topic() from 14)::uuid AND auth.uid() IN(c.buyer_id,c.seller_id))
 WHEN realtime.topic() ~ '^service-order-[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$' THEN EXISTS(SELECT 1 FROM public.service_orders o LEFT JOIN public.service_order_assignments a ON a.order_id=o.id WHERE o.id=substring(realtime.topic() from 15)::uuid AND (o.customer_id=auth.uid() OR a.provider_id=auth.uid()))
 ELSE false END
$fn$;
REVOKE ALL ON FUNCTION austa_private.enqueue_notification(uuid,text,text,text,text,text) FROM PUBLIC,anon,authenticated;
REVOKE ALL ON FUNCTION austa_private.broadcast_notification_change() FROM PUBLIC,anon,authenticated;
REVOKE ALL ON FUNCTION austa_private.notify_listing_message() FROM PUBLIC,anon,authenticated;
REVOKE ALL ON FUNCTION austa_private.broadcast_listing_message_read() FROM PUBLIC,anon,authenticated;
REVOKE ALL ON FUNCTION austa_private.notify_service_order_event() FROM PUBLIC,anon,authenticated;
REVOKE ALL ON FUNCTION public.austa_set_my_service_order_stage(uuid,text) FROM PUBLIC,anon;
REVOKE ALL ON FUNCTION austa_private.sync_service_order_provider_stage() FROM PUBLIC,anon,authenticated;
REVOKE ALL ON FUNCTION austa_private.notify_provider_stage_change() FROM PUBLIC,anon,authenticated;
REVOKE ALL ON FUNCTION austa_private.authorize_realtime_topic() FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION austa_private.authorize_realtime_topic() TO authenticated;

DROP POLICY IF EXISTS austa_v474_realtime_authorized ON realtime.messages;
CREATE POLICY austa_v474_realtime_authorized ON realtime.messages FOR SELECT TO authenticated USING (austa_private.authorize_realtime_topic());
DROP POLICY IF EXISTS austa_v474_realtime_send_authorized ON realtime.messages;
-- Broadcasts are server-emitted; deny client writes even if another permissive
-- Realtime policy was installed before this migration.
DROP POLICY IF EXISTS austa_v474_realtime_no_client_insert ON realtime.messages;
CREATE POLICY austa_v474_realtime_no_client_insert ON realtime.messages AS RESTRICTIVE FOR INSERT TO anon,authenticated WITH CHECK(false);
DROP POLICY IF EXISTS austa_v474_realtime_no_client_update ON realtime.messages;
CREATE POLICY austa_v474_realtime_no_client_update ON realtime.messages AS RESTRICTIVE FOR UPDATE TO anon,authenticated USING(false) WITH CHECK(false);
DROP POLICY IF EXISTS austa_v474_realtime_no_client_delete ON realtime.messages;
CREATE POLICY austa_v474_realtime_no_client_delete ON realtime.messages AS RESTRICTIVE FOR DELETE TO anon,authenticated USING(false);

REVOKE ALL ON FUNCTION public.austa_list_my_notifications(integer) FROM PUBLIC,anon;
REVOKE ALL ON FUNCTION public.austa_mark_my_notification_read(uuid,boolean) FROM PUBLIC,anon;
REVOKE ALL ON FUNCTION public.austa_mark_all_my_notifications_read() FROM PUBLIC,anon;
REVOKE ALL ON FUNCTION public.austa_unread_my_notification_count() FROM PUBLIC,anon;
REVOKE ALL ON FUNCTION public.austa_register_push_device(text,text,text) FROM PUBLIC,anon;
REVOKE ALL ON FUNCTION public.austa_unregister_push_device(text) FROM PUBLIC,anon;
REVOKE ALL ON FUNCTION public.austa_claim_notification_push(integer) FROM PUBLIC,anon,authenticated;
REVOKE ALL ON FUNCTION public.austa_finish_notification_push(uuid,text,text,integer) FROM PUBLIC,anon,authenticated;
REVOKE ALL ON FUNCTION public.austa_claim_notification_receipts(integer) FROM PUBLIC,anon,authenticated;
REVOKE ALL ON FUNCTION public.austa_finish_notification_receipt(uuid,text) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.austa_list_my_notifications(integer),public.austa_mark_my_notification_read(uuid,boolean),public.austa_mark_all_my_notifications_read(),public.austa_unread_my_notification_count(),public.austa_register_push_device(text,text,text),public.austa_unregister_push_device(text) TO authenticated;
GRANT EXECUTE ON FUNCTION public.austa_claim_notification_push(integer),public.austa_finish_notification_push(uuid,text,text,integer) TO service_role;
GRANT EXECUTE ON FUNCTION public.austa_claim_notification_receipts(integer),public.austa_finish_notification_receipt(uuid,text) TO service_role;
GRANT EXECUTE ON FUNCTION public.austa_set_my_service_order_stage(uuid,text) TO authenticated;

COMMIT;