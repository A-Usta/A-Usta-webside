-- V4.5.3: server-derived visitor identity and atomic view quotas.
-- Applied to TEST as migration 20261129170348_v453_metric_visitor_identity_quota.
-- Raw IP addresses are never stored; the stable visitor key is HMAC-pseudonymized.
BEGIN;

DO $preflight$
BEGIN
  IF pg_catalog.to_regprocedure('extensions.hmac(bytea,bytea,text)') IS NULL
     OR pg_catalog.to_regprocedure('extensions.gen_random_bytes(integer)') IS NULL
     OR pg_catalog.to_regclass('austa_private.listing_detail_metrics') IS NULL
     OR pg_catalog.to_regclass('austa_private.listing_view_visitors') IS NULL
     OR pg_catalog.to_regclass('austa_private.listing_video_views') IS NULL
     OR pg_catalog.to_regprocedure('austa_private.v43_has_public_video(text,uuid)') IS NULL THEN
    RAISE EXCEPTION 'V4.5.3 metric prerequisites are missing';
  END IF;
END;
$preflight$;

CREATE TABLE IF NOT EXISTS austa_private.metric_identity_key (
  singleton boolean PRIMARY KEY DEFAULT true CHECK (singleton),
  secret_key bytea NOT NULL CHECK (pg_catalog.octet_length(secret_key) = 32),
  created_at timestamptz NOT NULL DEFAULT pg_catalog.clock_timestamp()
);
ALTER TABLE austa_private.metric_identity_key ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON austa_private.metric_identity_key FROM PUBLIC, anon, authenticated, service_role;
INSERT INTO austa_private.metric_identity_key(singleton,secret_key)
VALUES (true,extensions.gen_random_bytes(32))
ON CONFLICT (singleton) DO NOTHING;

CREATE TABLE IF NOT EXISTS austa_private.metric_rate_events (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  metric_kind text NOT NULL CHECK (metric_kind IN ('listing','video')),
  identity_id uuid NOT NULL,
  created_at timestamptz NOT NULL DEFAULT pg_catalog.clock_timestamp()
);
CREATE INDEX IF NOT EXISTS metric_rate_events_identity_time_idx
  ON austa_private.metric_rate_events(metric_kind,identity_id,created_at DESC);
CREATE INDEX IF NOT EXISTS metric_rate_events_time_idx
  ON austa_private.metric_rate_events(created_at);
ALTER TABLE austa_private.metric_rate_events ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON austa_private.metric_rate_events FROM PUBLIC,anon,authenticated,service_role;

CREATE OR REPLACE FUNCTION austa_private.v453_anonymous_visitor_id()
RETURNS uuid LANGUAGE plpgsql VOLATILE SECURITY DEFINER SET search_path=''
AS $fn$
DECLARE headers jsonb; client_ip inet; key_bytes bytea; fingerprint text;
BEGIN
  headers:=NULLIF(pg_catalog.current_setting('request.headers',true),'')::jsonb;
  client_ip:=NULLIF(headers->>'cf-connecting-ip','')::inet;
  IF client_ip IS NULL THEN RETURN NULL; END IF;
  SELECT secret_key INTO key_bytes FROM austa_private.metric_identity_key WHERE singleton=true;
  IF key_bytes IS NULL THEN RETURN NULL; END IF;
  fingerprint:=pg_catalog.encode(extensions.hmac(pg_catalog.convert_to(pg_catalog.host(client_ip),'UTF8'),key_bytes,'sha256'),'hex');
  RETURN (pg_catalog.substr(fingerprint,1,8)||'-'||pg_catalog.substr(fingerprint,9,4)||'-'||
    pg_catalog.substr(fingerprint,13,4)||'-'||pg_catalog.substr(fingerprint,17,4)||'-'||
    pg_catalog.substr(fingerprint,21,12))::uuid;
END;
$fn$;
REVOKE ALL ON FUNCTION austa_private.v453_anonymous_visitor_id() FROM PUBLIC,anon,authenticated,service_role;

CREATE OR REPLACE FUNCTION austa_private.v453_consume_metric_quota(p_metric_kind text,p_identity_id uuid,p_limit integer)
RETURNS boolean LANGUAGE plpgsql VOLATILE SECURITY DEFINER SET search_path=''
AS $fn$
DECLARE used_count bigint;
BEGIN
  IF p_metric_kind NOT IN ('listing','video') OR p_identity_id IS NULL OR p_limit<1 THEN RETURN false; END IF;
  PERFORM pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended(p_metric_kind||':'||p_identity_id::text,0));
  DELETE FROM austa_private.metric_rate_events WHERE created_at<=pg_catalog.clock_timestamp()-interval '24 hours';
  SELECT pg_catalog.count(*) INTO used_count FROM austa_private.metric_rate_events
    WHERE metric_kind=p_metric_kind AND identity_id=p_identity_id
      AND created_at>pg_catalog.clock_timestamp()-interval '24 hours';
  IF used_count>=p_limit THEN RETURN false; END IF;
  INSERT INTO austa_private.metric_rate_events(metric_kind,identity_id) VALUES(p_metric_kind,p_identity_id);
  RETURN true;
END;
$fn$;
REVOKE ALL ON FUNCTION austa_private.v453_consume_metric_quota(text,uuid,integer) FROM PUBLIC,anon,authenticated,service_role;

CREATE OR REPLACE FUNCTION public.austa_record_listing_detail_view(p_source text,p_listing_id uuid,p_visitor_id uuid)
RETURNS bigint LANGUAGE plpgsql VOLATILE SECURITY DEFINER SET search_path=''
AS $fn$
DECLARE actor uuid:=auth.uid(); visitor uuid; l record; count_now bigint; prior timestamptz;
BEGIN
  IF p_source NOT IN ('vehicle','marketplace','service_provider','auto_dealer') THEN RETURN NULL; END IF;
  visitor:=COALESCE(actor,austa_private.v453_anonymous_visitor_id());
  IF visitor IS NULL THEN RETURN NULL; END IF;
  SELECT * INTO l FROM austa_private.v36_listing_exists(p_source,p_listing_id,true);
  IF NOT FOUND THEN RETURN NULL; END IF;
  SELECT view_count INTO count_now FROM austa_private.listing_detail_metrics
    WHERE listing_source=p_source AND listing_id=p_listing_id FOR UPDATE;
  IF NOT FOUND THEN RETURN NULL; END IF;
  IF actor IS NOT NULL AND l.owner_id=actor THEN RETURN count_now; END IF;
  PERFORM pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended('v36-view:'||visitor::text,0));
  SELECT viewed_at INTO prior FROM austa_private.listing_view_visitors
    WHERE listing_source=p_source AND listing_id=p_listing_id AND visitor_id=visitor FOR UPDATE;
  IF prior IS NOT NULL AND prior>pg_catalog.clock_timestamp()-interval '24 hours' THEN RETURN count_now; END IF;
  IF NOT austa_private.v453_consume_metric_quota('listing',visitor,CASE WHEN actor IS NULL THEN 240 ELSE 3000 END) THEN RETURN count_now; END IF;
  INSERT INTO austa_private.listing_view_visitors(listing_source,listing_id,visitor_id,viewed_at)
    VALUES(p_source,p_listing_id,visitor,pg_catalog.clock_timestamp())
    ON CONFLICT(listing_source,listing_id,visitor_id) DO UPDATE SET viewed_at=EXCLUDED.viewed_at
      WHERE austa_private.listing_view_visitors.viewed_at<=pg_catalog.clock_timestamp()-interval '24 hours';
  IF NOT FOUND THEN RETURN count_now; END IF;
  UPDATE austa_private.listing_detail_metrics SET view_count=view_count+1
    WHERE listing_source=p_source AND listing_id=p_listing_id RETURNING view_count INTO count_now;
  RETURN count_now;
END;
$fn$;
REVOKE EXECUTE ON FUNCTION public.austa_record_listing_detail_view(text,uuid,uuid) FROM anon;
GRANT EXECUTE ON FUNCTION public.austa_record_listing_detail_view(text,uuid,uuid) TO authenticated;

CREATE OR REPLACE FUNCTION public.austa_record_video_view(p_source text,p_listing_id uuid,p_visitor_id uuid DEFAULT NULL)
RETURNS bigint LANGUAGE plpgsql VOLATILE SECURITY DEFINER SET search_path=''
AS $fn$
DECLARE actor uuid:=auth.uid(); visitor uuid; prior timestamptz; count_now bigint;
BEGIN
  visitor:=COALESCE(actor,austa_private.v453_anonymous_visitor_id());
  IF visitor IS NULL THEN RAISE EXCEPTION 'Video baxışını qeyd etmək mümkün olmadı' USING ERRCODE='22023'; END IF;
  IF NOT austa_private.v43_has_public_video(p_source,p_listing_id) THEN
    RAISE EXCEPTION 'Video elan mövcud deyil' USING ERRCODE='22023';
  END IF;
  PERFORM pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended('v43-video-view:'||visitor::text,0));
  SELECT last_view_at INTO prior FROM austa_private.listing_video_views
    WHERE listing_source=p_source AND listing_id=p_listing_id AND visitor_id=visitor FOR UPDATE;
  IF prior IS NOT NULL AND prior>pg_catalog.clock_timestamp()-interval '24 hours' THEN
    RETURN (SELECT pg_catalog.count(*) FROM austa_private.listing_video_views WHERE listing_source=p_source AND listing_id=p_listing_id);
  END IF;
  IF NOT austa_private.v453_consume_metric_quota('video',visitor,CASE WHEN actor IS NULL THEN 240 ELSE 3000 END) THEN
    RETURN (SELECT pg_catalog.count(*) FROM austa_private.listing_video_views WHERE listing_source=p_source AND listing_id=p_listing_id);
  END IF;
  INSERT INTO austa_private.listing_video_views(listing_source,listing_id,visitor_id,user_id)
    VALUES(p_source,p_listing_id,visitor,actor)
    ON CONFLICT(listing_source,listing_id,visitor_id) DO UPDATE
      SET last_view_at=pg_catalog.clock_timestamp(),
          user_id=COALESCE(EXCLUDED.user_id,austa_private.listing_video_views.user_id)
      WHERE austa_private.listing_video_views.last_view_at<=pg_catalog.clock_timestamp()-interval '24 hours';
  RETURN (SELECT pg_catalog.count(*) FROM austa_private.listing_video_views WHERE listing_source=p_source AND listing_id=p_listing_id);
END;
$fn$;
REVOKE EXECUTE ON FUNCTION public.austa_record_video_view(text,uuid,uuid) FROM anon;
GRANT EXECUTE ON FUNCTION public.austa_record_video_view(text,uuid,uuid) TO authenticated;

COMMIT;
