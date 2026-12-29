-- New publication is private until a server-authorized review decision.
-- Existing published listings and renewal contracts remain intact.
BEGIN;
CREATE TABLE austa_private.listing_reviews (
 source text NOT NULL CHECK(source IN ('vehicle_listings','marketplace_listings','service_provider_listings','auto_dealer_listings')),
 listing_id uuid NOT NULL, owner_id uuid NOT NULL, email text NOT NULL,
 status text NOT NULL CHECK(status IN ('pending','approved','rejected')),
 category text NOT NULL, listing_title text NOT NULL, public_number bigint,
 vision_status text NOT NULL DEFAULT 'pending' CHECK(vision_status IN ('pending','match','manual_required')),
 vision_findings jsonb NOT NULL DEFAULT '[]', vision_checked_at timestamptz, vision_lease_until timestamptz, reviewer_id uuid,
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
 reason text, listing_title text NOT NULL, public_number bigint, created_at timestamptz NOT NULL DEFAULT clock_timestamp(),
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

-- Exactly the 17 application categories, derived from the locked database row.
CREATE FUNCTION austa_private.review_category(src text, d jsonb) RETURNS text
 LANGUAGE sql IMMUTABLE SET search_path='' AS $$
 SELECT CASE src WHEN 'vehicle_listings' THEN CASE d->>'listing_type' WHEN 'rent' THEN 'rent' ELSE 'cars' END
 WHEN 'auto_dealer_listings' THEN 'dealer'
 WHEN 'marketplace_listings' THEN CASE WHEN d->>'category' IN ('parts','accessories','moto','special','bus','water','caravan','trailer','plate') THEN d->>'category' END
 WHEN 'service_provider_listings' THEN CASE WHEN d->>'provider_type'='usta' THEN 'usta' WHEN d->'details'->>'service_category' IN ('leasing','insurance','sober_driver') THEN d->'details'->>'service_category' ELSE 'service' END END;
$$;
REVOKE ALL ON FUNCTION austa_private.review_category(text,jsonb) FROM PUBLIC,anon,authenticated;

-- Objective database checks, not a claim of visual recognition.
CREATE FUNCTION austa_private.review_errors(src text,lid uuid,actor uuid,row_data jsonb) RETURNS text
 LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE media text; bucket text; count_images int; bad int; vin_value text; seller_id text;
BEGIN
 media:=CASE src WHEN 'vehicle_listings' THEN 'listing_media' WHEN 'marketplace_listings' THEN 'marketplace_listing_media' WHEN 'service_provider_listings' THEN 'service_provider_media' ELSE 'auto_dealer_media' END;
 bucket:=CASE src WHEN 'vehicle_listings' THEN 'listing-media' WHEN 'marketplace_listings' THEN 'marketplace-media' WHEN 'service_provider_listings' THEN 'provider-media' ELSE 'auto-dealer-media' END;
 IF length(regexp_replace(coalesce(row_data->>'phone',''),'[^0-9]','','g')) NOT BETWEEN 9 AND 15 THEN RETURN 'Telefon nömrəsi düzgün deyil.'; END IF;
 IF src='vehicle_listings' AND (nullif(btrim(row_data->>'brand'),'') IS NULL OR nullif(btrim(row_data->>'model'),'') IS NULL OR coalesce((row_data->>'year')::int,0) NOT BETWEEN 1900 AND 2100 OR coalesce((CASE WHEN row_data->>'listing_type'='rent' THEN row_data->>'daily_price' ELSE row_data->>'price' END)::numeric,0)<=0) THEN RETURN 'Marka, model, buraxılış ili və qiymət düzgün daxil edilməlidir.'; END IF;
 -- VIN is optional; validate its syntax only, never claim registry or ownership verification.
 IF austa_private.review_category(src,row_data) IN ('cars','rent','moto','special','bus','water','caravan','trailer') THEN
  vin_value:=nullif(coalesce(row_data->>'vin',row_data->'details'->>'vin'),'');
  IF vin_value IS NOT NULL AND vin_value !~ '^[A-HJ-NPR-Z0-9]{17}$' THEN RETURN 'VIN-kod düzgün deyil: 17 simvol daxil edin (I, O və Q hərfləri olmamalıdır).'; END IF;
 END IF;
 -- Existing verified business affiliation must still be valid at the decision.
 -- Never assign verification or official-dealer status based on listing photos.
 seller_id:=nullif(row_data->>'seller_profile_id','');
 IF seller_id IS NOT NULL AND NOT EXISTS(SELECT 1 FROM public.seller_profiles s WHERE s.id::text=seller_id AND s.owner_id=actor AND s.status='active' AND s.verification_status='verified') THEN
  RETURN 'Biznes profili təsdiqlənməyib, aktiv deyil və ya bu hesaba aid deyil.';
 END IF;
 IF src='marketplace_listings' AND (nullif(btrim(row_data->>'title'),'') IS NULL OR coalesce((row_data->>'price')::numeric,0)<=0) THEN RETURN 'Elanın başlığı və qiyməti düzgün daxil edilməlidir.'; END IF;
 IF src='auto_dealer_listings' AND nullif(btrim(row_data->>'dealer_name'),'') IS NULL THEN RETURN 'Salonun adı qeyd edilməlidir.'; END IF;
 IF src='service_provider_listings' AND coalesce(nullif(btrim(row_data->>'title'),''),nullif(btrim(row_data->>'name'),'')) IS NULL THEN RETURN 'Xidmətin adı qeyd edilməlidir.'; END IF;
 EXECUTE format('SELECT count(*) FILTER(WHERE m.media_type=''image''),count(*) FILTER(WHERE o.id IS NULL OR m.storage_path NOT LIKE $2::text||''/''||$1::text||''/%%'' OR m.owner_id<>$2 OR coalesce(o.metadata->>''size'','''') !~ ''^[1-9][0-9]*$'' OR (m.media_type=''image'' AND coalesce(o.metadata->>''mimetype'','''') NOT IN (''image/jpeg'',''image/png'',''image/webp'',''image/gif'',''image/heic'',''image/heif''))) FROM public.%I m LEFT JOIN storage.objects o ON o.bucket_id=$3 AND o.name=m.storage_path WHERE m.listing_id=$1',media)
 INTO count_images,bad USING lid,actor,bucket;
 IF bad>0 THEN RETURN 'Şəkil və ya video Supabase yaddaşında tam və düzgün formatda tapılmadı.'; END IF;
 IF count_images>21 THEN RETURN 'Maksimum 21 şəkil yerləşdirilə bilər.'; END IF;
 IF count_images<1 THEN RETURN 'Ən azı bir düzgün şəkil yerləşdirilməlidir.'; END IF;
 RETURN NULL;
END $$;
REVOKE ALL ON FUNCTION austa_private.review_errors(text,uuid,uuid,jsonb) FROM PUBLIC,anon,authenticated;

CREATE FUNCTION public.austa_submit_listing_review(p_source text,p_listing_id uuid,p_email text)
 RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE actor uuid:=auth.uid(); actual_email text; row_data jsonb; review austa_private.listing_reviews%ROWTYPE; reason text; target text; category_key text; title_text text; number_value bigint;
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
 category_key:=austa_private.review_category(p_source,row_data);
 IF category_key IS NULL THEN RAISE EXCEPTION 'Elan kateqoriyası düzgün deyil.'; END IF;
 title_text:=left(coalesce(nullif(btrim(CASE WHEN p_source='vehicle_listings' THEN concat_ws(' ',row_data->>'brand',row_data->>'model',row_data->>'year') ELSE coalesce(row_data->>'dealer_name',row_data->>'title',row_data->>'name') END),''),'Elan'),200);
 SELECT public_number INTO number_value FROM austa_private.listing_detail_metrics WHERE listing_source=CASE p_source WHEN 'vehicle_listings' THEN 'vehicle' WHEN 'marketplace_listings' THEN 'marketplace' WHEN 'service_provider_listings' THEN 'service_provider' ELSE 'auto_dealer' END AND listing_id=p_listing_id;
 reason:=austa_private.review_errors(p_source,p_listing_id,actor,row_data);
 target:=CASE WHEN reason IS NULL THEN 'pending' ELSE 'rejected' END;
 INSERT INTO austa_private.listing_reviews(source,listing_id,owner_id,email,status,reason,category,listing_title,public_number,decided_at)
 VALUES(p_source,p_listing_id,actor,actual_email,target,reason,category_key,title_text,number_value,CASE WHEN reason IS NOT NULL THEN clock_timestamp() END)
 ON CONFLICT(source,listing_id) DO UPDATE SET status=excluded.status,reason=excluded.reason,email=excluded.email,requested_at=clock_timestamp(),decided_at=excluded.decided_at,bytes_checked_at=NULL,revision=gen_random_uuid(),category=excluded.category,listing_title=excluded.listing_title,public_number=excluded.public_number,vision_status='pending',vision_findings='[]',vision_checked_at=NULL,vision_lease_until=NULL,reviewer_id=NULL
 RETURNING * INTO review;
 INSERT INTO austa_private.listing_review_grants VALUES(txid_current(),p_source,p_listing_id,target);
 EXECUTE format('UPDATE public.%I SET status=$1 WHERE id=$2 AND owner_id=$3',p_source) USING target,p_listing_id,actor;
 IF reason IS NOT NULL THEN INSERT INTO austa_private.listing_review_mail(revision,source,listing_id,recipient,status,reason,listing_title,public_number) VALUES(review.revision,p_source,p_listing_id,actual_email,'rejected',reason,review.listing_title,review.public_number); END IF;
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

-- A final approval requires an active admin or a one-use grant minted by
-- the atomic automatic review RPC. No client or direct service call can approve.
CREATE FUNCTION public.austa_decide_listing_review(p_source text,p_listing_id uuid,p_revision uuid,p_approve boolean,p_reason text)
 RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE r austa_private.listing_reviews%ROWTYPE; row_data jsonb; decision_reason text; target text; auto_granted boolean;
BEGIN
 IF p_source IS NULL OR p_source NOT IN ('vehicle_listings','marketplace_listings','service_provider_listings','auto_dealer_listings') OR p_approve IS NULL THEN RAISE EXCEPTION 'Invalid review request'; END IF;
 PERFORM austa_private.review_lock(p_source,p_listing_id);
 SELECT * INTO r FROM austa_private.listing_reviews WHERE source=p_source AND listing_id=p_listing_id FOR UPDATE;
 IF r.status IS DISTINCT FROM 'pending' OR r.revision IS DISTINCT FROM p_revision THEN RAISE EXCEPTION 'Review changed' USING ERRCODE='40001'; END IF;
 EXECUTE format('SELECT to_jsonb(t) FROM public.%I t WHERE id=$1 AND owner_id=$2 FOR UPDATE',p_source) INTO row_data USING p_listing_id,r.owner_id;
 IF p_approve AND NOT EXISTS(SELECT 1 FROM public.profiles WHERE id=auth.uid() AND role='admin' AND is_active=true) THEN
  DELETE FROM austa_private.listing_review_grants WHERE txid=txid_current() AND source=p_source AND listing_id=p_listing_id AND status='automatic_review' RETURNING true INTO auto_granted;
  IF NOT coalesce(auto_granted,false) OR r.vision_status<>'match' THEN RAISE EXCEPTION 'Verified automatic review required' USING ERRCODE='42501'; END IF;
 END IF;
 IF p_approve AND (r.bytes_checked_at IS NULL OR r.vision_status='pending') THEN RAISE EXCEPTION 'Server media verification required' USING ERRCODE='42501'; END IF;
 IF row_data->>'status' IS DISTINCT FROM 'pending' THEN RAISE EXCEPTION 'Listing changed' USING ERRCODE='40001'; END IF;
 decision_reason:=austa_private.review_errors(p_source,p_listing_id,r.owner_id,row_data);
 IF decision_reason IS NULL AND NOT p_approve THEN decision_reason:=nullif(btrim(p_reason),''); IF decision_reason IS NULL OR length(decision_reason)>1000 THEN RAISE EXCEPTION 'Rejection reason required'; END IF; END IF;
 target:=CASE WHEN decision_reason IS NULL AND p_approve THEN 'active' ELSE 'rejected' END;
 UPDATE austa_private.listing_reviews SET status=CASE target WHEN 'active' THEN 'approved' ELSE 'rejected' END,reason=decision_reason,decided_at=clock_timestamp() WHERE source=p_source AND listing_id=p_listing_id;
 INSERT INTO austa_private.listing_review_grants VALUES(txid_current(),p_source,p_listing_id,target);
 EXECUTE format('UPDATE public.%I SET status=$1 WHERE id=$2 AND owner_id=$3',p_source) USING target,p_listing_id,r.owner_id;
 INSERT INTO austa_private.listing_review_mail(revision,source,listing_id,recipient,status,reason,listing_title,public_number) VALUES(r.revision,p_source,p_listing_id,r.email,CASE target WHEN 'active' THEN 'approved' ELSE 'rejected' END,decision_reason,r.listing_title,r.public_number);
 RETURN jsonb_build_object('id',p_listing_id,'status',target);
END $$;
REVOKE ALL ON FUNCTION public.austa_decide_listing_review(text,uuid,uuid,boolean,text) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.austa_decide_listing_review(text,uuid,uuid,boolean,text) TO service_role;

CREATE FUNCTION public.austa_pending_listing_reviews() RETURNS TABLE(source text,listing_id uuid,revision uuid,requested_at timestamptz,category text)
 LANGUAGE sql STABLE SECURITY DEFINER SET search_path='' AS $$
 SELECT r.source,r.listing_id,r.revision,r.requested_at,r.category FROM austa_private.listing_reviews r WHERE r.status='pending' AND r.vision_status='pending' AND (r.vision_lease_until IS NULL OR r.vision_lease_until<clock_timestamp()) ORDER BY r.requested_at LIMIT 100;
$$;
REVOKE ALL ON FUNCTION public.austa_pending_listing_reviews() FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.austa_pending_listing_reviews() TO service_role;

CREATE FUNCTION public.austa_ready_listing_reviews() RETURNS TABLE(source text,listing_id uuid,revision uuid,requested_at timestamptz)
 LANGUAGE sql STABLE SECURITY DEFINER SET search_path='' AS $$
 SELECT r.source,r.listing_id,r.revision,r.requested_at FROM austa_private.listing_reviews r
 WHERE r.status='pending' AND r.bytes_checked_at IS NOT NULL AND r.vision_status<>'pending' ORDER BY r.requested_at LIMIT 100;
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

-- At most one live worker handles a revision; a crashed worker may retry
-- after the lease expires. No provider requests are made outside this lease.
CREATE FUNCTION public.austa_claim_listing_review_vision(p_source text,p_listing_id uuid,p_revision uuid) RETURNS boolean
 LANGUAGE sql SECURITY DEFINER SET search_path='' AS $$
 WITH changed AS(UPDATE austa_private.listing_reviews SET vision_lease_until=clock_timestamp()+interval '20 minutes'
 WHERE source=p_source AND listing_id=p_listing_id AND revision=p_revision AND status='pending' AND vision_status='pending'
 AND (vision_lease_until IS NULL OR vision_lease_until<clock_timestamp()) RETURNING 1)
 SELECT EXISTS(SELECT 1 FROM changed);
$$;
REVOKE ALL ON FUNCTION public.austa_claim_listing_review_vision(text,uuid,uuid) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.austa_claim_listing_review_vision(text,uuid,uuid) TO service_role;

-- Vision evidence is restricted to finite, non-sensitive finding codes.
-- The atomic automatic decision requires a complete reviewed manifest.
CREATE FUNCTION public.austa_mark_listing_review_vision(p_source text,p_listing_id uuid,p_revision uuid,p_status text,p_findings jsonb) RETURNS boolean
 LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
BEGIN
 IF p_status NOT IN ('match','manual_required') OR p_status IS NULL OR jsonb_typeof(p_findings) IS DISTINCT FROM 'array' OR jsonb_array_length(p_findings)>21 THEN RAISE EXCEPTION 'Invalid vision findings'; END IF;
 IF EXISTS(SELECT 1 FROM jsonb_array_elements(p_findings) j WHERE jsonb_typeof(j) IS DISTINCT FROM 'object' OR jsonb_typeof(j->'image') IS DISTINCT FROM 'number' OR (j->>'image') !~ '^([1-9]|1[0-9]|2[01])$' OR coalesce(j->>'subject','') NOT IN ('match','mismatch','uncertain') OR coalesce(j->>'issue','') NOT IN ('none','screenshot','advertising','unrelated','unsafe','poor_quality','uncertain','unavailable') OR (j-'image'-'subject'-'issue')<>'{}'::jsonb) THEN RAISE EXCEPTION 'Invalid vision finding'; END IF;
 IF p_status='match' AND (jsonb_array_length(p_findings)=0 OR EXISTS(SELECT 1 FROM jsonb_array_elements(p_findings) j WHERE j->>'subject'<>'match' OR j->>'issue'<>'none')) THEN RAISE EXCEPTION 'Invalid match'; END IF;
 UPDATE austa_private.listing_reviews SET vision_status=p_status,vision_findings=p_findings,vision_checked_at=clock_timestamp()
 WHERE source=p_source AND listing_id=p_listing_id AND revision=p_revision AND status='pending' AND bytes_checked_at IS NOT NULL AND vision_status='pending';
 RETURN FOUND;
END $$;
REVOKE ALL ON FUNCTION public.austa_mark_listing_review_vision(text,uuid,uuid,text,jsonb) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.austa_mark_listing_review_vision(text,uuid,uuid,text,jsonb) TO service_role;

-- Single transaction: validate the complete image manifest, persist evidence,
-- finalize the exact revision and enqueue the notification. No partial approval
-- is possible if a worker crashes. The trusted worker must be release-gated.
CREATE FUNCTION public.austa_finish_automatic_listing_review(p_source text,p_listing_id uuid,p_revision uuid,p_findings jsonb)
 RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE r austa_private.listing_reviews%ROWTYPE; media_table text; n int; failed jsonb; reason text; approved boolean;
BEGIN
 IF p_source IS NULL OR p_source NOT IN ('vehicle_listings','marketplace_listings','service_provider_listings','auto_dealer_listings') THEN RAISE EXCEPTION 'Invalid review source'; END IF;
 PERFORM austa_private.review_lock(p_source,p_listing_id);
 SELECT * INTO r FROM austa_private.listing_reviews WHERE source=p_source AND listing_id=p_listing_id FOR UPDATE;
 IF r.status IS DISTINCT FROM 'pending' OR r.revision IS DISTINCT FROM p_revision OR r.vision_status<>'pending' OR r.vision_lease_until IS NULL OR r.vision_lease_until<=clock_timestamp() THEN
  RAISE EXCEPTION 'Review changed or lease expired' USING ERRCODE='40001';
 END IF;
 media_table:=CASE p_source WHEN 'vehicle_listings' THEN 'listing_media' WHEN 'marketplace_listings' THEN 'marketplace_listing_media' WHEN 'service_provider_listings' THEN 'service_provider_media' ELSE 'auto_dealer_media' END;
 EXECUTE format('SELECT count(*) FROM public.%I WHERE listing_id=$1 AND owner_id=$2 AND media_type=''image''',media_table) INTO n USING p_listing_id,r.owner_id;
 IF n NOT BETWEEN 1 AND 21 OR jsonb_typeof(p_findings) IS DISTINCT FROM 'array' THEN RAISE EXCEPTION 'Invalid image manifest'; END IF;
 IF jsonb_array_length(p_findings)<>n THEN RAISE EXCEPTION 'Incomplete image manifest'; END IF;
 -- The existing attestation validates the finite shape and legal finding codes.
 -- This transaction rolls back even if subsequent checks reject the input.
 IF NOT public.austa_mark_listing_review_bytes(p_source,p_listing_id,p_revision) THEN RAISE EXCEPTION 'Review changed'; END IF;
 approved:=NOT EXISTS(SELECT 1 FROM jsonb_array_elements(p_findings) j WHERE j->>'subject' IS DISTINCT FROM 'match' OR j->>'issue' IS DISTINCT FROM 'none');
 IF NOT public.austa_mark_listing_review_vision(p_source,p_listing_id,p_revision,CASE WHEN approved THEN 'match' ELSE 'manual_required' END,p_findings) THEN RAISE EXCEPTION 'Review changed'; END IF;
 IF (SELECT count(DISTINCT (j->>'image')::int) FROM jsonb_array_elements(p_findings) j)<>n
 OR EXISTS(SELECT 1 FROM jsonb_array_elements(p_findings) j WHERE (j->>'image')::int NOT BETWEEN 1 AND n OR j->>'issue'='unavailable') THEN
  RAISE EXCEPTION 'Incomplete or unavailable image evidence';
 END IF;
 IF approved THEN
  INSERT INTO austa_private.listing_review_grants VALUES(txid_current(),p_source,p_listing_id,'automatic_review');
 ELSE
  SELECT j INTO failed FROM jsonb_array_elements(p_findings) j WHERE j->>'subject'<>'match' OR j->>'issue'<>'none' ORDER BY (j->>'image')::int LIMIT 1;
  reason:=format('%s-ci şəkil: %s',failed->>'image',CASE failed->>'issue'
    WHEN 'poor_quality' THEN 'şəklin keyfiyyəti və ya formatı təsdiqlənmədi. Daha aydın orijinal şəkil yükləyin.'
    WHEN 'screenshot' THEN 'ekran görüntüsü ehtimalı var. Orijinal şəkil yükləyin.'
    WHEN 'advertising' THEN 'uyğunsuz reklam görüntüsü ehtimalı var. Elana aid orijinal şəkil yükləyin.'
    WHEN 'unsafe' THEN 'şəkil məzmununun elan qaydalarına uyğunluğu təsdiqlənmədi. Şəkli dəyişdirin.'
    ELSE 'elan məlumatlarına uyğunluğunu avtomatik təsdiqləmək mümkün olmadı. Məhsulu və ya nəqliyyat vasitəsini aydın göstərən şəkil yükləyin.' END);
 END IF;
 RETURN public.austa_decide_listing_review(p_source,p_listing_id,p_revision,approved,reason);
END $$;
REVOKE ALL ON FUNCTION public.austa_finish_automatic_listing_review(text,uuid,uuid,jsonb) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.austa_finish_automatic_listing_review(text,uuid,uuid,jsonb) TO service_role;

CREATE FUNCTION austa_private.require_listing_review_admin(p_actor uuid) RETURNS void
 LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path='' AS $$
BEGIN
 IF p_actor IS NULL OR NOT EXISTS(SELECT 1 FROM public.profiles WHERE id=p_actor AND role='admin' AND is_active=true) THEN RAISE EXCEPTION 'Admin access required' USING ERRCODE='42501'; END IF;
END $$;
REVOKE ALL ON FUNCTION austa_private.require_listing_review_admin(uuid) FROM PUBLIC,anon,authenticated;

CREATE FUNCTION public.austa_admin_listing_review_queue(p_status text DEFAULT 'pending',p_category text DEFAULT NULL,p_offset int DEFAULT 0) RETURNS jsonb
 LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path='' AS $$
DECLARE result jsonb;
BEGIN
 PERFORM austa_private.require_listing_review_admin(auth.uid());
 IF p_status NOT IN ('pending','approved','rejected') OR p_status IS NULL OR p_offset IS NULL OR p_offset NOT BETWEEN 0 AND 100000 THEN RAISE EXCEPTION 'Invalid queue request'; END IF;
 SELECT coalesce(jsonb_agg(to_jsonb(q)), '[]') INTO result FROM (
 SELECT source,listing_id,revision,category,listing_title,public_number,status,reason,requested_at,decided_at,bytes_checked_at,vision_status,vision_findings
 FROM austa_private.listing_reviews WHERE status=p_status AND (p_category IS NULL OR category=p_category)
 ORDER BY requested_at DESC,listing_id LIMIT 30 OFFSET p_offset) q;
 RETURN result;
END $$;
REVOKE ALL ON FUNCTION public.austa_admin_listing_review_queue(text,text,int) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.austa_admin_listing_review_queue(text,text,int) TO authenticated;

-- Service-only: Render verifies the caller's token then requests the exact
-- pending revision. No direct storage policy expansion or arbitrary paths.
CREATE FUNCTION public.austa_admin_listing_review_detail(p_actor uuid,p_source text,p_listing_id uuid,p_revision uuid) RETURNS jsonb
 LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE r austa_private.listing_reviews%ROWTYPE; d jsonb; media_table text; bucket text; media jsonb;
BEGIN
 PERFORM austa_private.require_listing_review_admin(p_actor);
 SELECT * INTO r FROM austa_private.listing_reviews WHERE source=p_source AND listing_id=p_listing_id AND revision=p_revision AND status='pending';
 IF NOT FOUND THEN RAISE EXCEPTION 'Review changed' USING ERRCODE='40001'; END IF;
 EXECUTE format('SELECT to_jsonb(t) FROM public.%I t WHERE id=$1 AND owner_id=$2 AND status=''pending''',r.source) INTO d USING r.listing_id,r.owner_id;
 IF d IS NULL THEN RAISE EXCEPTION 'Review changed' USING ERRCODE='40001'; END IF;
 media_table:=CASE r.source WHEN 'vehicle_listings' THEN 'listing_media' WHEN 'marketplace_listings' THEN 'marketplace_listing_media' WHEN 'service_provider_listings' THEN 'service_provider_media' ELSE 'auto_dealer_media' END;
 bucket:=CASE r.source WHEN 'vehicle_listings' THEN 'listing-media' WHEN 'marketplace_listings' THEN 'marketplace-media' WHEN 'service_provider_listings' THEN 'provider-media' ELSE 'auto-dealer-media' END;
 EXECUTE format('SELECT coalesce(jsonb_agg(jsonb_build_object(''path'',storage_path,''type'',media_type) ORDER BY storage_path),''[]'') FROM public.%I WHERE listing_id=$1 AND owner_id=$2 AND storage_path LIKE $2::text||''/''||$1::text||''/%%''',media_table) INTO media USING r.listing_id,r.owner_id;
 RETURN jsonb_build_object('listing',d-'owner_id'-'email'-'phone'-'latitude'-'longitude'-'contact_name','bucket',bucket,'media',media,'vision_status',r.vision_status,'vision_findings',r.vision_findings);
END $$;
REVOKE ALL ON FUNCTION public.austa_admin_listing_review_detail(uuid,text,uuid,uuid) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.austa_admin_listing_review_detail(uuid,text,uuid,uuid) TO service_role;

CREATE FUNCTION public.austa_admin_listing_review_decision(p_source text,p_listing_id uuid,p_revision uuid,p_approve boolean,p_reason text,p_checked boolean) RETURNS jsonb
 LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE result jsonb; actor uuid:=auth.uid();
BEGIN
 PERFORM austa_private.require_listing_review_admin(actor);
 IF p_approve AND p_checked IS DISTINCT FROM true THEN RAISE EXCEPTION 'Manual confirmation required' USING ERRCODE='42501'; END IF;
 result:=public.austa_decide_listing_review(p_source,p_listing_id,p_revision,p_approve,p_reason);
 UPDATE austa_private.listing_reviews SET reviewer_id=actor WHERE source=p_source AND listing_id=p_listing_id AND revision=p_revision;
 RETURN result;
END $$;
REVOKE ALL ON FUNCTION public.austa_admin_listing_review_decision(text,uuid,uuid,boolean,text,boolean) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.austa_admin_listing_review_decision(text,uuid,uuid,boolean,text,boolean) TO authenticated;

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
