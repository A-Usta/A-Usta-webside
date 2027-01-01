-- V4.74 release candidate: anti-abuse and advisory listing signals.
-- Apply only after isolated CI and hosted TEST approval; never auto-apply.
BEGIN;
SET LOCAL lock_timeout = '5s';
SET LOCAL statement_timeout = '30s';

CREATE TABLE austa_private.v474_report_budget (
 reporter_id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
 window_start timestamptz NOT NULL,
 accepted_count integer NOT NULL CHECK (accepted_count BETWEEN 1 AND 20)
);
ALTER TABLE austa_private.v474_report_budget ENABLE ROW LEVEL SECURITY;
ALTER TABLE austa_private.v474_report_budget FORCE ROW LEVEL SECURITY;
REVOKE ALL ON austa_private.v474_report_budget FROM PUBLIC,anon,authenticated;
CREATE INDEX v474_reports_recent_idx ON austa_private.listing_reports(created_at DESC,listing_source,listing_id);
CREATE INDEX v474_reports_listing_recent_idx ON austa_private.listing_reports(listing_source,listing_id,created_at DESC);
CREATE INDEX v474_active_vin_idx ON public.vehicle_listings(upper(btrim(vin)),owner_id)
 WHERE status='active' AND vin IS NOT NULL;

-- One row per authenticated reporter, no IP/device fingerprint or personal data
-- duplication. ON CONFLICT serializes attempts across workers/instances.
-- A rejected or duplicate insert rolls back its budget update with the report.
CREATE FUNCTION austa_private.v474_guard_report_budget() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE actor uuid:=auth.uid(); tick timestamptz:=clock_timestamp(); accepted integer;
BEGIN
 IF actor IS NULL OR actor IS DISTINCT FROM NEW.reporter_id THEN
  RAISE EXCEPTION 'Authentication required' USING ERRCODE='42501';
 END IF;
 INSERT INTO austa_private.v474_report_budget AS budget(reporter_id,window_start,accepted_count)
 VALUES(actor,tick,1)
 ON CONFLICT(reporter_id) DO UPDATE SET
   window_start=CASE WHEN budget.window_start<=tick-interval '1 hour' THEN tick ELSE budget.window_start END,
   accepted_count=CASE WHEN budget.window_start<=tick-interval '1 hour' THEN 1 ELSE budget.accepted_count+1 END
 WHERE budget.window_start<=tick-interval '1 hour' OR budget.accepted_count<20
 RETURNING accepted_count INTO accepted;
 IF accepted IS NULL THEN
  RAISE EXCEPTION 'Şikayət limiti dolub. Bir qədər sonra yenidən cəhd edin.' USING ERRCODE='P0001';
 END IF;
 RETURN NEW;
END $$;
REVOKE ALL ON FUNCTION austa_private.v474_guard_report_budget() FROM PUBLIC,anon,authenticated;
CREATE TRIGGER v474_report_budget BEFORE INSERT ON austa_private.listing_reports
 FOR EACH ROW EXECUTE FUNCTION austa_private.v474_guard_report_budget();

-- Existing active-admin authorization, not user-editable JWT metadata.
-- Signals are review hints, never a fraud determination or automatic ban.
CREATE FUNCTION public.austa_admin_fraud_signals(p_source text,p_listing_id uuid)
RETURNS TABLE(report_count bigint,suspected_report_count bigint,price_drop_review boolean,duplicate_vin_review boolean)
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path='' AS $$
DECLARE newest record; previous record; vin_key text; owner_key uuid;
BEGIN
 PERFORM austa_private.require_listing_review_admin(auth.uid());
 IF p_listing_id IS NULL OR p_source IS NULL OR p_source NOT IN ('vehicle','marketplace','service_provider','auto_dealer') THEN
  RAISE EXCEPTION 'Invalid listing';
 END IF;
 IF NOT EXISTS(SELECT 1 FROM austa_private.v36_listing_exists(p_source,p_listing_id,true)) THEN RETURN; END IF;
 SELECT count(*),count(*) FILTER(WHERE reason='suspected_fraud')
 INTO report_count,suspected_report_count FROM austa_private.listing_reports
 WHERE listing_source=p_source AND listing_id=p_listing_id AND created_at>=now()-interval '30 days';
 price_drop_review:=false;
 IF p_source IN ('vehicle','marketplace') THEN
  SELECT h.price,h.currency,h.changed_at INTO newest FROM austa_private.listing_price_history h
   WHERE h.listing_source=p_source AND h.listing_id=p_listing_id ORDER BY h.changed_at DESC,h.id DESC LIMIT 1;
  SELECT h.price,h.currency INTO previous FROM austa_private.listing_price_history h
   WHERE h.listing_source=p_source AND h.listing_id=p_listing_id ORDER BY h.changed_at DESC,h.id DESC OFFSET 1 LIMIT 1;
  price_drop_review:=coalesce(newest.changed_at>=now()-interval '30 days' AND previous.price>0
   AND newest.currency=previous.currency AND newest.price<=previous.price*0.60,false);
 END IF;
 duplicate_vin_review:=false;
 IF p_source='vehicle' THEN
  SELECT upper(btrim(v.vin)),v.owner_id INTO vin_key,owner_key FROM public.vehicle_listings v WHERE v.id=p_listing_id AND v.status='active';
  IF vin_key ~ '^[A-HJ-NPR-Z0-9]{17}$' THEN
   duplicate_vin_review:=EXISTS(SELECT 1 FROM public.vehicle_listings v
    WHERE v.status='active' AND v.vin IS NOT NULL AND upper(btrim(v.vin))=vin_key
      AND v.owner_id<>owner_key AND v.id<>p_listing_id);
  END IF;
 END IF;
 RETURN NEXT;
END $$;
REVOKE ALL ON FUNCTION public.austa_admin_fraud_signals(text,uuid) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.austa_admin_fraud_signals(text,uuid) TO authenticated;

-- Bounded review queue from recent, independent reporters. The unique
-- reporter/source/listing constraint already prevents duplicate votes.
-- No reporter identities, message text, raw VIN, email or telephone exposed.
CREATE FUNCTION public.austa_admin_fraud_queue(p_limit integer DEFAULT 25)
RETURNS TABLE(listing_source text,listing_id uuid,report_count bigint,suspected_report_count bigint,last_report_at timestamptz)
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path='' AS $$
BEGIN
 PERFORM austa_private.require_listing_review_admin(auth.uid());
 IF p_limit IS NULL OR p_limit NOT BETWEEN 1 AND 50 THEN RAISE EXCEPTION 'Invalid limit'; END IF;
 RETURN QUERY
 SELECT r.listing_source,r.listing_id,count(*),count(*) FILTER(WHERE r.reason='suspected_fraud'),max(r.created_at)
 FROM austa_private.listing_reports r
 WHERE r.created_at>=now()-interval '30 days'
 GROUP BY r.listing_source,r.listing_id
 HAVING (count(*)>=3 OR count(*) FILTER(WHERE r.reason='suspected_fraud')>=1)
    AND EXISTS(SELECT 1 FROM austa_private.v36_listing_exists(r.listing_source,r.listing_id,true))
 ORDER BY count(*) FILTER(WHERE r.reason='suspected_fraud') DESC,count(*) DESC,max(r.created_at) DESC,r.listing_source,r.listing_id
 LIMIT p_limit;
END $$;
REVOKE ALL ON FUNCTION public.austa_admin_fraud_queue(integer) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.austa_admin_fraud_queue(integer) TO authenticated;
COMMIT;
