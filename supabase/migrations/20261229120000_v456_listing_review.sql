-- New publication is private until a server-authorized review decision.
-- Existing published listings and renewal contracts remain intact.
BEGIN;
CREATE TABLE austa_private.listing_reviews (
 source text NOT NULL CHECK(source IN ('vehicle_listings','marketplace_listings','service_provider_listings','auto_dealer_listings')),
 listing_id uuid NOT NULL, owner_id uuid NOT NULL, email text NOT NULL,
 status text NOT NULL CHECK(status IN ('pending','approved','rejected')),
 reason text, requested_at timestamptz NOT NULL DEFAULT clock_timestamp(),
 decided_at timestamptz, bytes_checked_at timestamptz, revision uuid NOT NULL DEFAULT gen_random_uuid(),
 PRIMARY KEY(source,listing_id),
 CHECK((status='rejected')=(reason IS NOT NULL))
);
ALTER TABLE austa_private.listing_reviews ENABLE ROW LEVEL SECURITY;
ALTER TABLE austa_private.listing_reviews FORCE ROW LEVEL SECURITY;
REVOKE ALL ON austa_private.listing_reviews FROM PUBLIC,anon,authenticated;
CREATE TABLE austa_private.listing_review_grants(txid bigint,source text,listing_id uuid,status text,PRIMARY KEY(txid,source,listing_id,status));
ALTER TABLE austa_private.listing_review_grants ENABLE ROW LEVEL SECURITY;
ALTER TABLE austa_private.listing_review_grants FORCE ROW LEVEL SECURITY;
REVOKE ALL ON austa_private.listing_review_grants FROM PUBLIC,anon,authenticated;
CREATE TABLE austa_private.listing_review_mail(
 revision uuid PRIMARY KEY, source text NOT NULL, listing_id uuid NOT NULL,
 recipient text NOT NULL, status text NOT NULL CHECK(status IN ('approved','rejected')),
 reason text, created_at timestamptz NOT NULL DEFAULT clock_timestamp(),
 delivered_at timestamptz, lease_until timestamptz, lease_token uuid, first_attempt_at timestamptz, attempts integer NOT NULL DEFAULT 0
);
ALTER TABLE austa_private.listing_review_mail ENABLE ROW LEVEL SECURITY;
ALTER TABLE austa_private.listing_review_mail FORCE ROW LEVEL SECURITY;
REVOKE ALL ON austa_private.listing_review_mail FROM PUBLIC,anon,authenticated;

ALTER TABLE public.vehicle_listings DROP CONSTRAINT vehicle_listings_status_check;
ALTER TABLE public.vehicle_listings ADD CONSTRAINT vehicle_listings_status_check CHECK(status IN ('draft','active','sold','rented','expired','archived','pending','rejected'));
ALTER TABLE public.marketplace_listings DROP CONSTRAINT marketplace_listings_status_check;
ALTER TABLE public.marketplace_listings ADD CONSTRAINT marketplace_listings_status_check CHECK(status IN ('draft','active','sold','inactive','expired','archived','pending','rejected'));
ALTER TABLE public.service_provider_listings DROP CONSTRAINT service_provider_status_check;
ALTER TABLE public.service_provider_listings ADD CONSTRAINT service_provider_status_check CHECK(status IN ('draft','active','inactive','expired','archived','pending','rejected'));
ALTER TABLE public.auto_dealer_listings DROP CONSTRAINT auto_dealer_status_check;
ALTER TABLE public.auto_dealer_listings ADD CONSTRAINT auto_dealer_status_check CHECK(status IN ('draft','active','inactive','expired','archived','pending','rejected'));

CREATE FUNCTION austa_private.review_lock(p_source text,p_id uuid) RETURNS void
 LANGUAGE sql VOLATILE SET search_path='' AS $$
 SELECT pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended(p_source||':'||p_id::text,0));
$$;
REVOKE ALL ON FUNCTION austa_private.review_lock(text,uuid) FROM PUBLIC,anon,authenticated;

CREATE FUNCTION austa_private.guard_listing_review() RETURNS trigger
 LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE allowed boolean;
BEGIN
 IF TG_OP='INSERT' THEN
  IF NEW.status NOT IN ('draft','inactive') THEN RAISE EXCEPTION 'New listing must be privately staged' USING ERRCODE='42501'; END IF;
  RETURN NEW;
 END IF;
 -- Pending data cannot change while an operator examines it.
 -- The only status transition out of pending is a one-use decision grant.
 IF TG_OP='DELETE' THEN
  IF OLD.status='pending' THEN RAISE EXCEPTION 'Listing awaiting review' USING ERRCODE='42501'; END IF;
  RETURN OLD;
 END IF;
 IF OLD.status='pending' OR NEW.status IN ('pending','rejected') AND NEW.status IS DISTINCT FROM OLD.status
    OR NEW.status='active' AND OLD.first_published_at IS NULL THEN
  DELETE FROM austa_private.listing_review_grants
   WHERE txid=txid_current() AND source=TG_TABLE_NAME AND listing_id=OLD.id AND status=NEW.status RETURNING true INTO allowed;
  IF NOT coalesce(allowed,false) THEN RAISE EXCEPTION 'Listing review required' USING ERRCODE='42501'; END IF;
 END IF;
 -- Never let a never-published row be converted to a legacy renewal state.
 IF OLD.first_published_at IS NULL AND NEW.status NOT IN ('draft','inactive','pending','rejected','active') THEN
  RAISE EXCEPTION 'Listing review required' USING ERRCODE='42501';
 END IF;
 RETURN NEW;
END $$;
REVOKE ALL ON FUNCTION austa_private.guard_listing_review() FROM PUBLIC,anon,authenticated;

DO $$ DECLARE t text; BEGIN
 FOREACH t IN ARRAY ARRAY['vehicle_listings','marketplace_listings','service_provider_listings','auto_dealer_listings'] LOOP
  EXECUTE format('CREATE TRIGGER austa_review_guard BEFORE INSERT OR UPDATE OR DELETE ON public.%I FOR EACH ROW EXECUTE FUNCTION austa_private.guard_listing_review()',t);
 END LOOP;
END $$;

-- Storage and media-row mutations serialize with moderation. A client cannot
-- replace objects after a pending listing has been submitted.
CREATE FUNCTION public.austa_review_media_writable(p_bucket text,p_path text) RETURNS boolean
 LANGUAGE plpgsql VOLATILE SECURITY DEFINER SET search_path='' AS $$
DECLARE src text; lid uuid; actor uuid:=auth.uid(); s text;
BEGIN
 src:=CASE p_bucket WHEN 'listing-media' THEN 'vehicle_listings' WHEN 'marketplace-media' THEN 'marketplace_listings' WHEN 'provider-media' THEN 'service_provider_listings' WHEN 'auto-dealer-media' THEN 'auto_dealer_listings' END;
 IF src IS NULL THEN RETURN true; END IF;
 IF actor IS NULL OR split_part(p_path,'/',1) IS DISTINCT FROM actor::text OR split_part(p_path,'/',2) !~ '^[0-9a-fA-F-]{36}$' THEN RETURN false; END IF;
 BEGIN lid:=split_part(p_path,'/',2)::uuid; EXCEPTION WHEN invalid_text_representation THEN RETURN false; END;
 PERFORM austa_private.review_lock(src,lid);
 SELECT status INTO s FROM austa_private.listing_reviews WHERE source=src AND listing_id=lid;
 RETURN s IS DISTINCT FROM 'pending';
END $$;
REVOKE ALL ON FUNCTION public.austa_review_media_writable(text,text) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.austa_review_media_writable(text,text) TO authenticated;
CREATE POLICY austa_review_storage_insert ON storage.objects AS RESTRICTIVE FOR INSERT TO authenticated WITH CHECK(public.austa_review_media_writable(bucket_id,name));
CREATE POLICY austa_review_storage_update ON storage.objects AS RESTRICTIVE FOR UPDATE TO authenticated USING(public.austa_review_media_writable(bucket_id,name)) WITH CHECK(public.austa_review_media_writable(bucket_id,name));
CREATE POLICY austa_review_storage_delete ON storage.objects AS RESTRICTIVE FOR DELETE TO authenticated USING(public.austa_review_media_writable(bucket_id,name));

CREATE FUNCTION austa_private.guard_review_media() RETURNS trigger
 LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE src text; r record;
BEGIN
 src:=CASE TG_TABLE_NAME WHEN 'listing_media' THEN 'vehicle_listings' WHEN 'marketplace_listing_media' THEN 'marketplace_listings' WHEN 'service_provider_media' THEN 'service_provider_listings' ELSE 'auto_dealer_listings' END;
 IF TG_OP<>'INSERT' THEN
  PERFORM austa_private.review_lock(src,OLD.listing_id);
  IF EXISTS(SELECT 1 FROM austa_private.listing_reviews WHERE source=src AND listing_id=OLD.listing_id AND status='pending') THEN RAISE EXCEPTION 'Listing awaiting review' USING ERRCODE='42501'; END IF;
 END IF;
 IF TG_OP<>'DELETE' THEN
  PERFORM austa_private.review_lock(src,NEW.listing_id);
  IF EXISTS(SELECT 1 FROM austa_private.listing_reviews WHERE source=src AND listing_id=NEW.listing_id AND status='pending') THEN RAISE EXCEPTION 'Listing awaiting review' USING ERRCODE='42501'; END IF;
  RETURN NEW;
 END IF;
 RETURN OLD;
END $$;
REVOKE ALL ON FUNCTION austa_private.guard_review_media() FROM PUBLIC,anon,authenticated;
DO $$ DECLARE t text; BEGIN
 FOREACH t IN ARRAY ARRAY['listing_media','marketplace_listing_media','service_provider_media','auto_dealer_media'] LOOP
  EXECUTE format('CREATE TRIGGER austa_review_media_guard BEFORE INSERT OR UPDATE OR DELETE ON public.%I FOR EACH ROW EXECUTE FUNCTION austa_private.guard_review_media()',t);
 END LOOP;
END $$;

-- Objective database checks, not a claim of visual recognition.
CREATE FUNCTION austa_private.review_errors(src text,lid uuid,actor uuid,row_data jsonb) RETURNS text
 LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE media text; bucket text; count_images int; bad int;
BEGIN
 media:=CASE src WHEN 'vehicle_listings' THEN 'listing_media' WHEN 'marketplace_listings' THEN 'marketplace_listing_media' WHEN 'service_provider_listings' THEN 'service_provider_media' ELSE 'auto_dealer_media' END;
 bucket:=CASE src WHEN 'vehicle_listings' THEN 'listing-media' WHEN 'marketplace_listings' THEN 'marketplace-media' WHEN 'service_provider_listings' THEN 'provider-media' ELSE 'auto-dealer-media' END;
 IF length(regexp_replace(coalesce(row_data->>'phone',''),'[^0-9]','','g')) NOT BETWEEN 9 AND 15 THEN RETURN 'Telefon nömrəsi düzgün deyil.'; END IF;
 IF src='vehicle_listings' AND (nullif(btrim(row_data->>'brand'),'') IS NULL OR nullif(btrim(row_data->>'model'),'') IS NULL OR coalesce((row_data->>'year')::int,0) NOT BETWEEN 1900 AND 2100 OR coalesce((CASE WHEN row_data->>'listing_type'='rent' THEN row_data->>'daily_price' ELSE row_data->>'price' END)::numeric,0)<=0) THEN RETURN 'Marka, model, buraxılış ili və qiymət düzgün daxil edilməlidir.'; END IF;
 IF src='marketplace_listings' AND (nullif(btrim(row_data->>'title'),'') IS NULL OR coalesce((row_data->>'price')::numeric,0)<=0) THEN RETURN 'Elanın başlığı və qiyməti düzgün daxil edilməlidir.'; END IF;
 IF src='auto_dealer_listings' AND nullif(btrim(row_data->>'dealer_name'),'') IS NULL THEN RETURN 'Salonun adı qeyd edilməlidir.'; END IF;
 IF src='service_provider_listings' AND coalesce(nullif(btrim(row_data->>'title'),''),nullif(btrim(row_data->>'name'),'')) IS NULL THEN RETURN 'Xidmətin adı qeyd edilməlidir.'; END IF;
 EXECUTE format('SELECT count(*) FILTER(WHERE m.media_type=''image''),count(*) FILTER(WHERE o.id IS NULL OR m.storage_path NOT LIKE $2::text||''/''||$1::text||''/%%'' OR m.owner_id<>$2 OR coalesce(o.metadata->>''size'','''') !~ ''^[1-9][0-9]*$'' OR (m.media_type=''image'' AND coalesce(o.metadata->>''mimetype'','''') NOT IN (''image/jpeg'',''image/png'',''image/webp'',''image/gif'',''image/heic'',''image/heif''))) FROM public.%I m LEFT JOIN storage.objects o ON o.bucket_id=$3 AND o.name=m.storage_path WHERE m.listing_id=$1',media)
 INTO count_images,bad USING lid,actor,bucket;
 IF bad>0 THEN RETURN 'Şəkil və ya video Supabase yaddaşında tam və düzgün formatda tapılmadı.'; END IF;
 IF count_images<1 THEN RETURN 'Ən azı bir düzgün şəkil yerləşdirilməlidir.'; END IF;
 RETURN NULL;
END $$;
REVOKE ALL ON FUNCTION austa_private.review_errors(text,uuid,uuid,jsonb) FROM PUBLIC,anon,authenticated;

CREATE FUNCTION public.austa_submit_listing_review(p_source text,p_listing_id uuid,p_email text)
 RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE actor uuid:=auth.uid(); actual_email text; row_data jsonb; review austa_private.listing_reviews%ROWTYPE; reason text; target text; verdict text;
BEGIN
 IF actor IS NULL OR p_source IS NULL OR p_source NOT IN ('vehicle_listings','marketplace_listings','service_provider_listings','auto_dealer_listings') OR p_listing_id IS NULL THEN RAISE EXCEPTION 'Invalid request' USING ERRCODE='42501'; END IF;
 SELECT email INTO actual_email FROM auth.users WHERE id=actor AND email_confirmed_at IS NOT NULL;
 IF actual_email IS NULL OR lower(btrim(coalesce(p_email,'')))<>lower(actual_email) THEN RAISE EXCEPTION 'Təsdiqlənmiş hesab e-poçtunu daxil edin.' USING ERRCODE='22023'; END IF;
 PERFORM austa_private.review_lock(p_source,p_listing_id);
 EXECUTE format('SELECT to_jsonb(t) FROM public.%I t WHERE id=$1 AND owner_id=$2 FOR UPDATE',p_source) INTO row_data USING p_listing_id,actor;
 IF row_data IS NULL THEN RAISE EXCEPTION 'Listing not found' USING ERRCODE='42501'; END IF;
 SELECT * INTO review FROM austa_private.listing_reviews WHERE source=p_source AND listing_id=p_listing_id;
 IF row_data->>'status' IN ('pending','rejected','active') AND review.status IS NOT NULL THEN RETURN jsonb_build_object('id',p_listing_id,'status',row_data->>'status'); END IF;
 IF row_data->>'status' NOT IN ('draft','inactive') THEN RAISE EXCEPTION 'Invalid listing state' USING ERRCODE='42501'; END IF;
 reason:=austa_private.review_errors(p_source,p_listing_id,actor,row_data);
 target:=CASE WHEN reason IS NULL THEN 'pending' ELSE 'rejected' END;
 INSERT INTO austa_private.listing_reviews(source,listing_id,owner_id,email,status,reason,decided_at)
 VALUES(p_source,p_listing_id,actor,actual_email,target,reason,CASE WHEN reason IS NOT NULL THEN clock_timestamp() END)
 ON CONFLICT(source,listing_id) DO UPDATE SET status=excluded.status,reason=excluded.reason,email=excluded.email,requested_at=clock_timestamp(),decided_at=excluded.decided_at,bytes_checked_at=NULL,revision=gen_random_uuid()
 RETURNING * INTO review;
 INSERT INTO austa_private.listing_review_grants VALUES(txid_current(),p_source,p_listing_id,target);
 EXECUTE format('UPDATE public.%I SET status=$1 WHERE id=$2 AND owner_id=$3',p_source) USING target,p_listing_id,actor;
 IF reason IS NOT NULL THEN INSERT INTO austa_private.listing_review_mail(revision,source,listing_id,recipient,status,reason) VALUES(review.revision,p_source,p_listing_id,actual_email,'rejected',reason); END IF;
 RETURN jsonb_build_object('id',p_listing_id,'status',target);
END $$;
REVOKE ALL ON FUNCTION public.austa_submit_listing_review(text,uuid,text) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.austa_submit_listing_review(text,uuid,text) TO authenticated;

CREATE FUNCTION public.austa_my_listing_reviews() RETURNS TABLE(source text,listing_id uuid,status text,reason text,decided_at timestamptz)
 LANGUAGE sql STABLE SECURITY DEFINER SET search_path='' AS $$
 SELECT r.source,r.listing_id,r.status,r.reason,r.decided_at FROM austa_private.listing_reviews r WHERE r.owner_id=auth.uid();
$$;
REVOKE ALL ON FUNCTION public.austa_my_listing_reviews() FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.austa_my_listing_reviews() TO authenticated;

-- Privileged operator must check actual image contents/subject and listing
-- accuracy before deciding. No client or anonymous role can approve.
CREATE FUNCTION public.austa_decide_listing_review(p_source text,p_listing_id uuid,p_revision uuid,p_approve boolean,p_reason text)
 RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE r austa_private.listing_reviews%ROWTYPE; row_data jsonb; decision_reason text; target text;
BEGIN
 IF p_source IS NULL OR p_source NOT IN ('vehicle_listings','marketplace_listings','service_provider_listings','auto_dealer_listings') OR p_approve IS NULL THEN RAISE EXCEPTION 'Invalid review request'; END IF;
 PERFORM austa_private.review_lock(p_source,p_listing_id);
 SELECT * INTO r FROM austa_private.listing_reviews WHERE source=p_source AND listing_id=p_listing_id FOR UPDATE;
 IF r.status IS DISTINCT FROM 'pending' OR r.revision IS DISTINCT FROM p_revision THEN RAISE EXCEPTION 'Review changed' USING ERRCODE='40001'; END IF;
 EXECUTE format('SELECT to_jsonb(t) FROM public.%I t WHERE id=$1 AND owner_id=$2 FOR UPDATE',p_source) INTO row_data USING p_listing_id,r.owner_id;
 IF p_approve AND r.bytes_checked_at IS NULL THEN RAISE EXCEPTION 'Server media verification required' USING ERRCODE='42501'; END IF;
 IF row_data->>'status' IS DISTINCT FROM 'pending' THEN RAISE EXCEPTION 'Listing changed' USING ERRCODE='40001'; END IF;
 decision_reason:=austa_private.review_errors(p_source,p_listing_id,r.owner_id,row_data);
 IF decision_reason IS NULL AND NOT p_approve THEN decision_reason:=nullif(btrim(p_reason),''); IF decision_reason IS NULL OR length(decision_reason)>1000 THEN RAISE EXCEPTION 'Rejection reason required'; END IF; END IF;
 target:=CASE WHEN decision_reason IS NULL AND p_approve THEN 'active' ELSE 'rejected' END;
 UPDATE austa_private.listing_reviews SET status=CASE target WHEN 'active' THEN 'approved' ELSE 'rejected' END,reason=decision_reason,decided_at=clock_timestamp() WHERE source=p_source AND listing_id=p_listing_id;
 INSERT INTO austa_private.listing_review_grants VALUES(txid_current(),p_source,p_listing_id,target);
 EXECUTE format('UPDATE public.%I SET status=$1 WHERE id=$2 AND owner_id=$3',p_source) USING target,p_listing_id,r.owner_id;
 INSERT INTO austa_private.listing_review_mail(revision,source,listing_id,recipient,status,reason) VALUES(r.revision,p_source,p_listing_id,r.email,CASE target WHEN 'active' THEN 'approved' ELSE 'rejected' END,decision_reason);
 RETURN jsonb_build_object('id',p_listing_id,'status',target);
END $$;
REVOKE ALL ON FUNCTION public.austa_decide_listing_review(text,uuid,uuid,boolean,text) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.austa_decide_listing_review(text,uuid,uuid,boolean,text) TO service_role;

CREATE FUNCTION public.austa_pending_listing_reviews() RETURNS TABLE(source text,listing_id uuid,revision uuid,requested_at timestamptz)
 LANGUAGE sql STABLE SECURITY DEFINER SET search_path='' AS $$
 SELECT r.source,r.listing_id,r.revision,r.requested_at FROM austa_private.listing_reviews r WHERE r.status='pending' AND r.bytes_checked_at IS NULL ORDER BY r.requested_at LIMIT 100;
$$;
REVOKE ALL ON FUNCTION public.austa_pending_listing_reviews() FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.austa_pending_listing_reviews() TO service_role;

CREATE FUNCTION public.austa_ready_listing_reviews() RETURNS TABLE(source text,listing_id uuid,revision uuid,requested_at timestamptz)
 LANGUAGE sql STABLE SECURITY DEFINER SET search_path='' AS $$
 SELECT r.source,r.listing_id,r.revision,r.requested_at FROM austa_private.listing_reviews r
 WHERE r.status='pending' AND r.bytes_checked_at IS NOT NULL ORDER BY r.requested_at LIMIT 100;
$$;
REVOKE ALL ON FUNCTION public.austa_ready_listing_reviews() FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.austa_ready_listing_reviews() TO service_role;

-- Only the server can attest that storage bytes were retrieved and inspected.
CREATE FUNCTION public.austa_mark_listing_review_bytes(p_source text,p_listing_id uuid,p_revision uuid) RETURNS boolean
 LANGUAGE sql SECURITY DEFINER SET search_path='' AS $$
 WITH changed AS(UPDATE austa_private.listing_reviews SET bytes_checked_at=clock_timestamp()
 WHERE source=p_source AND listing_id=p_listing_id AND revision=p_revision AND status='pending' RETURNING 1)
 SELECT EXISTS(SELECT 1 FROM changed);
$$;
REVOKE ALL ON FUNCTION public.austa_mark_listing_review_bytes(text,uuid,uuid) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.austa_mark_listing_review_bytes(text,uuid,uuid) TO service_role;

CREATE FUNCTION public.austa_claim_listing_review_mail(p_test_recipient text DEFAULT NULL) RETURNS jsonb
 LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE q austa_private.listing_review_mail%ROWTYPE;
BEGIN
 SELECT * INTO q FROM austa_private.listing_review_mail m
 WHERE m.delivered_at IS NULL AND (m.lease_until IS NULL OR m.lease_until<clock_timestamp())
 AND m.attempts<10 AND (m.first_attempt_at IS NULL OR m.first_attempt_at>clock_timestamp()-interval '23 hours')
 AND (p_test_recipient IS NULL OR lower(m.recipient)=lower(p_test_recipient))
 ORDER BY m.created_at FOR UPDATE SKIP LOCKED LIMIT 1;
 IF NOT FOUND THEN RETURN NULL; END IF;
 UPDATE austa_private.listing_review_mail SET lease_token=gen_random_uuid(),lease_until=clock_timestamp()+interval '2 minutes',
 attempts=attempts+1,first_attempt_at=coalesce(first_attempt_at,clock_timestamp())
 WHERE revision=q.revision RETURNING * INTO q;
 RETURN to_jsonb(q);
END $$;
REVOKE ALL ON FUNCTION public.austa_claim_listing_review_mail(text) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.austa_claim_listing_review_mail(text) TO service_role;

CREATE FUNCTION public.austa_finish_listing_review_mail(p_revision uuid,p_lease_token uuid,p_sent boolean) RETURNS boolean
 LANGUAGE sql SECURITY DEFINER SET search_path='' AS $$
 WITH changed AS (UPDATE austa_private.listing_review_mail SET
 delivered_at=CASE WHEN p_sent THEN clock_timestamp() ELSE NULL END,
 lease_until=CASE WHEN p_sent THEN NULL ELSE clock_timestamp()+interval '2 minutes' END,lease_token=NULL
 WHERE revision=p_revision AND lease_token=p_lease_token AND delivered_at IS NULL AND p_sent IS NOT NULL RETURNING 1)
 SELECT EXISTS(SELECT 1 FROM changed);
$$;
REVOKE ALL ON FUNCTION public.austa_finish_listing_review_mail(uuid,uuid,boolean) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.austa_finish_listing_review_mail(uuid,uuid,boolean) TO service_role;

COMMIT;
