-- V4.38: private cabinets are independent of public seller eligibility.
BEGIN;
CREATE TABLE public.business_cabinet_settings (
 seller_profile_id uuid PRIMARY KEY,
 owner_id uuid NOT NULL,
 sector text NOT NULL CHECK(sector IN ('dealer','service','rent','moto','leasing','insurance','sober_driver')),
 description text NOT NULL DEFAULT '' CHECK(length(description)<=2000),
 address text NOT NULL DEFAULT '' CHECK(length(address)<=300),
 working_hours text NOT NULL DEFAULT '' CHECK(length(working_hours)<=160),
 public_consent boolean NOT NULL DEFAULT false,
 updated_at timestamptz NOT NULL DEFAULT now(),
 FOREIGN KEY(seller_profile_id,owner_id) REFERENCES public.seller_profiles(id,owner_id) ON DELETE CASCADE
);
ALTER TABLE public.business_cabinet_settings ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.business_cabinet_settings FROM PUBLIC,anon,authenticated;
-- All writes go through narrowly scoped owner RPCs; no public table access.
CREATE FUNCTION public.austa_business_sector_type(p_sector text) RETURNS text
LANGUAGE sql IMMUTABLE SET search_path='' AS $$
 SELECT CASE WHEN p_sector IN ('dealer','rent') THEN 'dealer'
 WHEN p_sector='moto' THEN 'store'
 WHEN p_sector IN ('service','leasing','insurance','sober_driver') THEN 'service' END
$$;
REVOKE ALL ON FUNCTION public.austa_business_sector_type(text) FROM PUBLIC,anon,authenticated;

CREATE FUNCTION public.austa_create_business_cabinet(p_sector text,p_display_name text,p_applicant_type text)
RETURNS TABLE(seller_profile_id uuid,application_id uuid)
LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE actor uuid:=auth.uid(); kind text:=public.austa_business_sector_type(p_sector); sid uuid; aid uuid;
BEGIN
 IF actor IS NULL THEN RAISE EXCEPTION 'Authentication required' USING ERRCODE='42501'; END IF;
 IF kind IS NULL OR p_display_name IS NULL OR length(btrim(p_display_name)) NOT BETWEEN 2 AND 120
 OR p_applicant_type IS NULL OR p_applicant_type NOT IN ('legal_entity','individual_entrepreneur') THEN
  RAISE EXCEPTION 'Invalid business profile' USING ERRCODE='22023';
 END IF;
 -- Serialize same-owner, same-sector creation. Different sectors may share a legacy type.
 PERFORM pg_advisory_xact_lock(hashtextextended(actor::text||':'||p_sector,0));
 IF EXISTS(SELECT 1 FROM public.business_cabinet_settings b JOIN public.seller_verification_applications a
 ON a.seller_profile_id=b.seller_profile_id AND a.owner_id=b.owner_id
 WHERE b.owner_id=actor AND b.sector=p_sector AND a.status IN ('draft','submitted','under_review')) THEN
  RAISE EXCEPTION 'An open application already exists for this sector' USING ERRCODE='23505';
 END IF;
 INSERT INTO public.seller_profiles(owner_id,business_type,display_name,country_code,status,verification_status,official_status)
 VALUES(actor,kind,btrim(p_display_name),'AZ','pending','unverified','none') RETURNING id INTO sid;
 INSERT INTO public.seller_verification_applications(seller_profile_id,owner_id,applicant_type,status)
 VALUES(sid,actor,p_applicant_type,'draft') RETURNING id INTO aid;
 INSERT INTO public.business_cabinet_settings(seller_profile_id,owner_id,sector) VALUES(sid,actor,p_sector);
 RETURN QUERY SELECT sid,aid;
END $$;

-- V4.38.2: automatic technical check; no assertion of registry authenticity.
-- The official registry/representative verification adapter is deliberately not
-- configured. Submitted profiles stay pending until a privileged decision.
CREATE TABLE private.austa_business_review_notes (
 application_id uuid PRIMARY KEY REFERENCES public.seller_verification_applications(id) ON DELETE CASCADE,
 precheck_reason text NOT NULL,
 check_code text NOT NULL CHECK(check_code IN ('needs_correction','ready_for_registry','manual_review')),
 checked_at timestamptz NOT NULL DEFAULT now(),
 decision_reason text,
 decision_actor uuid
);
ALTER TABLE private.austa_business_review_notes ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON private.austa_business_review_notes FROM PUBLIC,anon,authenticated;

CREATE FUNCTION private.austa_business_precheck(p_application_id uuid)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE a public.seller_verification_applications%ROWTYPE; missing text;
BEGIN
 SELECT * INTO a FROM public.seller_verification_applications WHERE id=p_application_id;
 IF NOT FOUND OR a.applicant_type NOT IN ('legal_entity','individual_entrepreneur') THEN
  RETURN jsonb_build_object('code','manual_review','reason','Müraciətin hüquqi forması ayrıca yoxlanmalıdır.');
 END IF;
 missing:=concat_ws(', ',
 CASE WHEN a.tax_id IS NULL OR a.tax_id !~ '^[0-9]{10}$' THEN 'VÖEN (10 rəqəm)' END,
 CASE WHEN nullif(btrim(a.legal_name),'') IS NULL THEN 'hüquqi ad' END,
 CASE WHEN nullif(btrim(a.representative_name),'') IS NULL THEN 'nümayəndə' END,
 CASE WHEN nullif(btrim(a.phone),'') IS NULL THEN 'telefon' END,
 CASE WHEN nullif(btrim(a.address),'') IS NULL THEN 'ünvan' END,
 CASE WHEN nullif(btrim(a.region),'') IS NULL THEN 'region' END);
 IF missing<>'' THEN
  RETURN jsonb_build_object('code','needs_correction','reason','Məcburi məlumat uyğun deyil: '||missing||'. Düzəldib yenidən göndərin.');
 END IF;
 SELECT string_agg(r.label,', ' ORDER BY r.label) INTO missing
 FROM (VALUES ('identity_document','şəxsiyyət sənədi'),('tax_registration','vergi qeydiyyatı'),('business_registration','biznes qeydiyyatı')) r(kind,label)
 WHERE NOT EXISTS (
  SELECT 1 FROM public.seller_verification_documents d JOIN storage.objects o
  ON o.bucket_id=d.storage_bucket AND o.name=d.storage_path
  WHERE d.application_id=a.id AND d.seller_profile_id=a.seller_profile_id AND d.owner_id=a.owner_id
  AND d.document_type=r.kind AND d.storage_bucket='seller-verification'
  AND d.storage_path LIKE a.owner_id::text||'/'||a.seller_profile_id::text||'/'||a.id::text||'/%'
  AND d.mime_type IN ('image/jpeg','image/png','image/webp','application/pdf')
  AND d.file_size BETWEEN 1 AND 10485760
 );
 IF missing IS NOT NULL THEN RETURN jsonb_build_object('code','needs_correction','reason','Sənəd faylı çatışmır və ya texniki məlumatı uyğun deyil: '||missing||'.'); END IF;
 RETURN jsonb_build_object('code','ready_for_registry','reason','İlkin texniki yoxlama tamamlandı: tələb olunan məlumatlar və fayllar mövcuddur. Rəsmi reyestr və nümayəndə səlahiyyəti hələ təsdiqlənməyib; admin baxışı tələb olunur.');
END $$;
REVOKE ALL ON FUNCTION private.austa_business_precheck(uuid) FROM PUBLIC,anon,authenticated;

-- A-USTA's existing private notification/outbox function persists in-app
-- notifications and enqueues push only for the owner's registered devices.
-- Keys are scoped per application and reason; client never supplies recipient.
CREATE FUNCTION private.austa_notify_business_correction(p_application_id uuid,p_owner uuid,p_reason text)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
BEGIN
 PERFORM austa_private.enqueue_notification(p_owner,'business-verification:'||p_application_id::text||':correction:'||md5(p_reason),
 'seller_verification','Biznes məlumatlarını düzəldin',left(p_reason,240),'/account');
END $$;
REVOKE ALL ON FUNCTION private.austa_notify_business_correction(uuid,uuid,text) FROM PUBLIC,anon,authenticated;

CREATE FUNCTION private.austa_record_business_precheck()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE check_result jsonb;
BEGIN
 IF OLD.status IS NOT DISTINCT FROM NEW.status OR NEW.applicant_type NOT IN ('legal_entity','individual_entrepreneur')
 OR NOT EXISTS(SELECT 1 FROM public.seller_profiles s WHERE s.id=NEW.seller_profile_id AND s.owner_id=NEW.owner_id AND s.business_type<>'usta') THEN RETURN NEW; END IF;
 IF NEW.status='submitted' THEN
  check_result:=private.austa_business_precheck(NEW.id);
  INSERT INTO private.austa_business_review_notes(application_id,precheck_reason,check_code)
  VALUES(NEW.id,check_result->>'reason',check_result->>'code')
  ON CONFLICT(application_id) DO UPDATE SET precheck_reason=excluded.precheck_reason,check_code=excluded.check_code,checked_at=now();
  IF check_result->>'code'='needs_correction' THEN
   PERFORM private.austa_notify_business_correction(NEW.id,NEW.owner_id,check_result->>'reason');
  END IF;
 ELSIF NEW.status='approved' THEN
  PERFORM austa_private.enqueue_notification(NEW.owner_id,'business-verification:'||NEW.id::text||':approved','seller_verification',
   'Biznesiniz təsdiqləndi','Biznes kabinetinizdən elanlarınızı yerləşdirə və idarə edə bilərsiniz.','/account');
 ELSIF NEW.status='rejected' THEN
  PERFORM austa_private.enqueue_notification(NEW.owner_id,'business-verification:'||NEW.id::text||':rejected','seller_verification',
   'Biznes müraciəti təsdiqlənmədi','Qərarın səbəbini biznes kabinetinizdə oxuyun və məlumatları düzəldərək yenidən göndərin.','/account');
 END IF;
 RETURN NEW;
END $$;
REVOKE ALL ON FUNCTION private.austa_record_business_precheck() FROM PUBLIC,anon,authenticated;
CREATE TRIGGER austa_record_business_precheck AFTER UPDATE OF status ON public.seller_verification_applications
 FOR EACH ROW EXECUTE FUNCTION private.austa_record_business_precheck();

-- Owner-safe submit: deterministic technical mismatches are returned as
-- actionable correction requests, with one private notification. Draft remains
-- editable. No official verification or seller eligibility change on failure.
CREATE FUNCTION public.austa_submit_business_for_check(p_application_id uuid)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE actor uuid:=auth.uid(); app public.seller_verification_applications%ROWTYPE; check_result jsonb;
BEGIN
 IF actor IS NULL THEN RAISE EXCEPTION 'Authentication required' USING ERRCODE='42501'; END IF;
 SELECT a.* INTO app FROM public.seller_verification_applications a JOIN public.seller_profiles s
 ON s.id=a.seller_profile_id AND s.owner_id=a.owner_id
 WHERE a.id=p_application_id AND a.owner_id=actor AND a.status='draft'
 AND a.applicant_type IN ('legal_entity','individual_entrepreneur') AND s.business_type<>'usta'
 AND s.status='pending' AND s.verification_status IN ('unverified','rejected') FOR UPDATE OF a;
 IF NOT FOUND THEN RAISE EXCEPTION 'Müraciət əlçatan deyil.' USING ERRCODE='42501'; END IF;
 check_result:=private.austa_business_precheck(app.id);
 IF check_result->>'code'<>'ready_for_registry' THEN
  INSERT INTO private.austa_business_review_notes(application_id,precheck_reason,check_code)
  VALUES(app.id,check_result->>'reason',check_result->>'code')
  ON CONFLICT(application_id) DO UPDATE SET precheck_reason=excluded.precheck_reason,check_code=excluded.check_code,checked_at=now();
  IF check_result->>'code'='needs_correction' THEN PERFORM private.austa_notify_business_correction(app.id,actor,check_result->>'reason'); END IF;
  RETURN jsonb_build_object('status','needs_correction','application_id',app.id,'reason',check_result->>'reason');
 END IF;
 PERFORM public.submit_seller_verification_application(app.id);
 RETURN jsonb_build_object('status','submitted','application_id',app.id,'reason',check_result->>'reason');
END $$;
REVOKE ALL ON FUNCTION public.austa_submit_business_for_check(uuid) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.austa_submit_business_for_check(uuid) TO authenticated;

-- Admin inspection: scoped to genuine active-admin sessions. No public KYC access.
CREATE FUNCTION public.austa_admin_business_review_queue(p_status text DEFAULT 'pending',p_offset integer DEFAULT 0)
RETURNS TABLE(application_id uuid,seller_profile_id uuid,display_name text,sector text,business_type text,legal_name text,
 tax_id text,representative_name text,phone text,address text,application_status text,seller_status text,
 submitted_at timestamptz,review_reason text,decision_reason text)
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path='' AS $$
BEGIN
 IF auth.uid() IS NULL OR NOT EXISTS(SELECT 1 FROM public.profiles p WHERE p.id=auth.uid() AND p.role='admin' AND p.is_active IS TRUE) THEN
  RAISE EXCEPTION 'Admin icazəsi yoxdur.' USING ERRCODE='42501';
 END IF;
 IF p_status IS NULL OR p_status NOT IN ('pending','approved','rejected') OR p_offset IS NULL OR p_offset<0 THEN
  RAISE EXCEPTION 'Invalid review filter' USING ERRCODE='22023';
 END IF;
 RETURN QUERY SELECT a.id,s.id,s.display_name,b.sector,s.business_type,a.legal_name,a.tax_id,a.representative_name,a.phone,a.address,
 a.status,s.status,a.submitted_at,coalesce(n.precheck_reason,'İlkin yoxlama qeydə alınmayıb; admin baxışı tələb olunur.'),
 coalesce(n.decision_reason,a.rejection_reason)
 FROM public.seller_verification_applications a JOIN public.seller_profiles s ON s.id=a.seller_profile_id AND s.owner_id=a.owner_id
 LEFT JOIN public.business_cabinet_settings b ON b.seller_profile_id=s.id AND b.owner_id=s.owner_id
 LEFT JOIN private.austa_business_review_notes n ON n.application_id=a.id
 WHERE s.business_type<>'usta' AND a.applicant_type IN ('legal_entity','individual_entrepreneur')
 AND ((p_status='pending' AND a.status IN ('submitted','under_review')) OR (p_status<>'pending' AND a.status=p_status))
 ORDER BY a.submitted_at DESC NULLS LAST,a.id DESC LIMIT 50 OFFSET p_offset;
END $$;

-- Expected application ID is locked before delegating the existing authoritative
-- audited RPC. A stale admin screen cannot decide a newer resubmission.
CREATE FUNCTION public.austa_admin_business_decision(p_application_id uuid,p_decision text,p_reason text DEFAULT '')
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE actor uuid:=auth.uid(); sid uuid; latest uuid; app_status text; reason text:=btrim(coalesce(p_reason,'')); result jsonb; check_result jsonb;
BEGIN
 IF actor IS NULL OR NOT EXISTS(SELECT 1 FROM public.profiles p WHERE p.id=actor AND p.role='admin' AND p.is_active IS TRUE) THEN
  RAISE EXCEPTION 'Admin icazəsi yoxdur.' USING ERRCODE='42501';
 END IF;
 IF p_decision IS NULL OR p_decision NOT IN ('start','approve','reject') OR (p_decision<>'start' AND length(reason) NOT BETWEEN 3 AND 1000) THEN
  RAISE EXCEPTION 'Qərarın səbəbini qeyd edin (3–1000 simvol).' USING ERRCODE='22023';
 END IF;
 SELECT s.id INTO sid FROM public.seller_verification_applications a JOIN public.seller_profiles s
 ON s.id=a.seller_profile_id AND s.owner_id=a.owner_id
 WHERE a.id=p_application_id AND s.business_type<>'usta' AND a.applicant_type IN ('legal_entity','individual_entrepreneur')
 FOR UPDATE OF s;
 IF NOT FOUND THEN RAISE EXCEPTION 'Müraciət tapılmadı.' USING ERRCODE='22023'; END IF;
 SELECT a.id,a.status INTO latest,app_status FROM public.seller_verification_applications a
 WHERE a.seller_profile_id=sid AND a.status IN ('submitted','under_review')
 ORDER BY a.submitted_at DESC NULLS LAST,a.created_at DESC,a.id DESC LIMIT 1 FOR UPDATE;
 IF latest IS DISTINCT FROM p_application_id THEN RAISE EXCEPTION 'Müraciət dəyişib. Siyahını yeniləyin.' USING ERRCODE='40001'; END IF;
 check_result:=private.austa_business_precheck(p_application_id);
 INSERT INTO private.austa_business_review_notes(application_id,precheck_reason,check_code)
 VALUES(p_application_id,check_result->>'reason',check_result->>'code') ON CONFLICT(application_id) DO UPDATE SET precheck_reason=excluded.precheck_reason,check_code=excluded.check_code,checked_at=now();
 IF p_decision='start' THEN
  IF app_status<>'submitted' THEN RAISE EXCEPTION 'Müraciət artıq baxışdadır.' USING ERRCODE='40001'; END IF;
  result:=public.admin_start_seller_verification_review(p_application_id);
 ELSIF p_decision='approve' THEN
  IF check_result->>'code'<>'ready_for_registry' THEN
   RAISE EXCEPTION 'Tələb olunan sənədlər və məlumatlar tamamlanmadan təsdiq verilə bilməz.' USING ERRCODE='22023';
  END IF;
  result:=public.admin_review_seller_profile(sid,'approve');
 ELSE
  result:=public.admin_reject_seller_verification(sid,reason);
 END IF;
 IF result->>'success' IS DISTINCT FROM 'true' OR result->>'application_id' IS DISTINCT FROM p_application_id::text THEN
  RAISE EXCEPTION 'Qərar təsdiqlənmədi.' USING ERRCODE='40001';
 END IF;
 IF p_decision<>'start' THEN
  UPDATE private.austa_business_review_notes SET decision_reason=reason,decision_actor=actor WHERE application_id=p_application_id;
 END IF;
 RETURN result;
END $$;
REVOKE ALL ON FUNCTION public.austa_admin_business_review_queue(text,integer),public.austa_admin_business_decision(uuid,text,text) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.austa_admin_business_review_queue(text,integer),public.austa_admin_business_decision(uuid,text,text) TO authenticated;

CREATE FUNCTION public.austa_get_my_business_cabinets()
RETURNS TABLE(id uuid,business_type text,display_name text,status text,verification_status text,official_status text,
 sector text,description text,address text,working_hours text,public_consent boolean,application_id uuid,application_status text,review_reason text)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path='' AS $$
 SELECT s.id,s.business_type,s.display_name,s.status,s.verification_status,s.official_status,
 b.sector,coalesce(b.description,''),coalesce(b.address,''),coalesce(b.working_hours,''),coalesce(b.public_consent,false),a.id,a.status,coalesce(n.decision_reason,a.rejection_reason,n.precheck_reason,CASE WHEN a.status IN ('submitted','under_review') THEN 'Admin baxışı tələb olunur.' END)
 FROM public.seller_profiles s
 LEFT JOIN public.business_cabinet_settings b ON b.seller_profile_id=s.id AND b.owner_id=s.owner_id
 LEFT JOIN LATERAL (SELECT v.id,v.status,v.rejection_reason FROM public.seller_verification_applications v
  WHERE v.seller_profile_id=s.id AND v.owner_id=s.owner_id ORDER BY v.created_at DESC,v.id DESC LIMIT 1) a ON true
 LEFT JOIN private.austa_business_review_notes n ON n.application_id=a.id
 WHERE s.owner_id=auth.uid() ORDER BY s.created_at DESC,s.id
$$;

CREATE FUNCTION public.austa_save_business_cabinet(p_seller_profile_id uuid,p_sector text,p_description text,p_address text,p_working_hours text,p_public_consent boolean)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE actor uuid:=auth.uid(); kind text:=public.austa_business_sector_type(p_sector);
BEGIN
 IF actor IS NULL OR NOT EXISTS(SELECT 1 FROM public.seller_profiles s WHERE s.id=p_seller_profile_id AND s.owner_id=actor AND s.business_type=kind) THEN
  RAISE EXCEPTION 'Business profile unavailable' USING ERRCODE='42501';
 END IF;
 IF p_public_consent IS NULL THEN RAISE EXCEPTION 'Consent required' USING ERRCODE='22023'; END IF;
 INSERT INTO public.business_cabinet_settings(seller_profile_id,owner_id,sector,description,address,working_hours,public_consent)
 VALUES(p_seller_profile_id,actor,p_sector,btrim(coalesce(p_description,'')),btrim(coalesce(p_address,'')),btrim(coalesce(p_working_hours,'')),p_public_consent)
 ON CONFLICT(seller_profile_id) DO UPDATE SET description=excluded.description,address=excluded.address,
 working_hours=excluded.working_hours,public_consent=excluded.public_consent,updated_at=now()
 WHERE business_cabinet_settings.owner_id=actor AND business_cabinet_settings.sector=excluded.sector;
 IF NOT FOUND THEN RAISE EXCEPTION 'Business sector cannot be changed' USING ERRCODE='22023'; END IF;
END $$;

CREATE FUNCTION public.austa_get_public_business_cabinet(p_seller_profile_id uuid)
RETURNS TABLE(id uuid,display_name text,business_type text,sector text,official_status text,created_at timestamptz,
 description text,address text,working_hours text)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path='' AS $$
 SELECT s.id,s.display_name,s.business_type,b.sector,s.official_status,s.created_at,
 CASE WHEN b.public_consent THEN b.description END,
 CASE WHEN b.public_consent THEN b.address END,
 CASE WHEN b.public_consent THEN b.working_hours END
 FROM public.seller_profiles s LEFT JOIN public.business_cabinet_settings b
 ON b.seller_profile_id=s.id AND b.owner_id=s.owner_id
 WHERE s.id=p_seller_profile_id AND s.status='active' AND s.verification_status='verified'
$$;
REVOKE ALL ON FUNCTION public.austa_create_business_cabinet(text,text,text),
 public.austa_get_my_business_cabinets(), public.austa_save_business_cabinet(uuid,text,text,text,text,boolean),
 public.austa_get_public_business_cabinet(uuid) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.austa_create_business_cabinet(text,text,text),
 public.austa_get_my_business_cabinets(),public.austa_save_business_cabinet(uuid,text,text,text,text,boolean) TO authenticated;
GRANT EXECUTE ON FUNCTION public.austa_get_public_business_cabinet(uuid) TO anon,authenticated;
-- V4.38 professional service providers: a single private KYC application per
-- identity; service roles are never granted by a client or format-only check.
DO $$ BEGIN
 IF NOT EXISTS(SELECT 1 FROM storage.buckets WHERE id='austa-kyc' AND public IS FALSE) THEN
  RAISE EXCEPTION 'Private provider KYC bucket required';
 END IF;
END $$;
UPDATE storage.buckets SET file_size_limit=least(coalesce(file_size_limit,10485760),10485760),
 allowed_mime_types=CASE WHEN allowed_mime_types IS NULL THEN ARRAY['image/jpeg','image/png','image/webp']::text[]
 ELSE ARRAY(SELECT mime FROM unnest(allowed_mime_types) mime WHERE mime IN ('image/jpeg','image/png','image/webp')) END
WHERE id='austa-kyc';
CREATE FUNCTION public.austa_submit_my_service_provider(
 p_role text,p_name text,p_phone text,p_fin text,p_experience text,
 p_sector text,p_region text,p_address text,p_document_path text
) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE actor uuid:=auth.uid(); old_row public.provider_profiles%ROWTYPE; result jsonb;
BEGIN
 IF actor IS NULL THEN RAISE EXCEPTION 'Authentication required' USING ERRCODE='42501'; END IF;
 IF p_role IS NULL OR p_role NOT IN ('mechanic','tow','cargo')
 OR p_phone IS NULL OR p_phone !~ '^\+994[0-9]{9}$'
 OR p_fin IS NULL OR upper(btrim(p_fin)) !~ '^[A-Z0-9]{7}$'
 OR EXISTS(SELECT 1 FROM unnest(ARRAY[p_name,p_experience,p_sector,p_region,p_address]) value WHERE value IS NULL OR length(btrim(value)) NOT BETWEEN 1 AND 200)
 OR p_document_path IS NULL OR p_document_path !~ ('^'||actor::text||'/[0-9a-f-]{36}\.(jpg|png|webp)$')
 OR NOT EXISTS(SELECT 1 FROM storage.objects WHERE bucket_id='austa-kyc' AND name=p_document_path
 AND metadata->>'mimetype' IN ('image/jpeg','image/png','image/webp')
 AND CASE WHEN metadata->>'size' ~ '^[0-9]{1,8}$' THEN (metadata->>'size')::integer END BETWEEN 1 AND 10485760) THEN
  RAISE EXCEPTION 'Invalid provider registration or missing private document' USING ERRCODE='22023';
 END IF;
 -- Serializes new submissions; the same row lock is used by admin review.
 PERFORM pg_advisory_xact_lock(hashtextextended(actor::text||':provider-kyc',0));
 SELECT * INTO old_row FROM public.provider_profiles WHERE user_id=actor FOR UPDATE;
 IF FOUND AND (old_row.kyc_status='approved' OR (old_row.kyc_status='pending' AND old_row.id_document_path IS NOT NULL AND old_row.auto_check_status<>'failed')) THEN
  RAISE EXCEPTION 'Application already submitted or approved' USING ERRCODE='40001';
 END IF;
 UPDATE public.profiles SET full_name=btrim(p_name),phone=p_phone,region=btrim(p_region),updated_at=now()
 WHERE id=actor AND is_active IS TRUE AND role IN ('customer',p_role)
 AND (phone_verified IS NOT TRUE OR phone=p_phone);
 IF NOT FOUND THEN RAISE EXCEPTION 'Active compatible account required' USING ERRCODE='42501'; END IF;
 INSERT INTO public.provider_profiles(user_id,requested_role,fin_code,experience,sector,region,address,id_document_path,kyc_status,auto_check_status,updated_at)
 VALUES(actor,p_role,upper(btrim(p_fin)),btrim(p_experience),btrim(p_sector),btrim(p_region),btrim(p_address),p_document_path,'pending','pending',now())
 ON CONFLICT(user_id) DO UPDATE SET requested_role=excluded.requested_role,fin_code=excluded.fin_code,
 experience=excluded.experience,sector=excluded.sector,region=excluded.region,address=excluded.address,
 id_document_path=excluded.id_document_path,kyc_status='pending',auto_check_status='pending',
 auto_check_reason=NULL,auto_checked_at=NULL,reviewed_by=NULL,reviewed_at=NULL,rejection_reason=NULL,updated_at=now();
 result:=public.run_provider_auto_check(actor);
 IF result->>'status'='failed' THEN
  PERFORM austa_private.enqueue_notification(actor,'provider-kyc:correction:'||p_document_path,'seller_verification','Peşəkar müraciəti düzəldin',left(coalesce(result->>'reason','Müraciət məlumatlarını yoxlayın.'),240),'/account');
 END IF;
 RETURN result;
END $$;
REVOKE ALL ON FUNCTION public.austa_submit_my_service_provider(text,text,text,text,text,text,text,text,text) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.austa_submit_my_service_provider(text,text,text,text,text,text,text,text,text) TO authenticated;
REVOKE EXECUTE ON FUNCTION public.run_provider_auto_check(uuid) FROM PUBLIC,anon,authenticated;
-- Old clients must not alter KYC evidence or decision fields during review.
REVOKE INSERT,UPDATE,DELETE ON public.provider_profiles FROM PUBLIC,anon,authenticated;
-- Also remove column-level grants if present, as table-level REVOKE is not sufficient.
REVOKE INSERT(user_id,requested_role,fin_code,id_document_path,kyc_status,created_at,updated_at,experience,sector,region,address,reviewed_by,reviewed_at,rejection_reason,auto_check_status,auto_check_reason,auto_checked_at),
 UPDATE(user_id,requested_role,fin_code,id_document_path,kyc_status,created_at,updated_at,experience,sector,region,address,reviewed_by,reviewed_at,rejection_reason,auto_check_status,auto_check_reason,auto_checked_at)
 ON public.provider_profiles FROM PUBLIC,anon,authenticated;
-- Dedicated non-login role, limited to changing a profile's role as part of an
-- authenticated admin review. No client can assume this role or call its helper.
CREATE ROLE austa_kyc_role_writer NOLOGIN NOINHERIT;
GRANT austa_kyc_role_writer TO CURRENT_USER;
GRANT USAGE ON SCHEMA public,private TO austa_kyc_role_writer;
GRANT SELECT(id,role,is_active),UPDATE(role,updated_at) ON public.profiles TO austa_kyc_role_writer;
CREATE POLICY austa_kyc_role_writer_select ON public.profiles FOR SELECT TO austa_kyc_role_writer USING(true);
CREATE POLICY austa_kyc_role_writer_update ON public.profiles FOR UPDATE TO austa_kyc_role_writer USING(true) WITH CHECK(true);
-- These existing triggers blocked even the authenticated admin's privileged RPC.
-- SECURITY INVOKER preserves the true executing role, not the trigger owner.
CREATE OR REPLACE FUNCTION public.austa_protect_profile_security_fields() RETURNS trigger
LANGUAGE plpgsql SECURITY INVOKER SET search_path='' AS $$
BEGIN
 IF current_user='austa_kyc_role_writer' THEN
  IF NEW.role NOT IN ('mechanic','tow','cargo','shop') OR NEW.is_active IS DISTINCT FROM OLD.is_active OR NEW.phone_verified IS DISTINCT FROM OLD.phone_verified THEN
   RAISE EXCEPTION 'Invalid privileged KYC role change';
  END IF;
  RETURN NEW;
 END IF;
 IF auth.uid() IS NOT NULL THEN
  IF NEW.role IS DISTINCT FROM OLD.role THEN RAISE EXCEPTION 'A-USTA SECURITY: role frontend tərəfindən dəyişdirilə bilməz.'; END IF;
  IF NEW.is_active IS DISTINCT FROM OLD.is_active THEN RAISE EXCEPTION 'A-USTA SECURITY: is_active frontend tərəfindən dəyişdirilə bilməz.'; END IF;
  IF NEW.phone_verified IS DISTINCT FROM OLD.phone_verified THEN RAISE EXCEPTION 'A-USTA SECURITY: phone_verified frontend tərəfindən dəyişdirilə bilməz.'; END IF;
 END IF;
 RETURN NEW;
END $$;
CREATE OR REPLACE FUNCTION private.prevent_profile_role_change() RETURNS trigger
LANGUAGE plpgsql SECURITY INVOKER SET search_path='' AS $$
BEGIN
 IF current_user='austa_kyc_role_writer' THEN
  IF TG_OP<>'UPDATE' OR NEW.role NOT IN ('mechanic','tow','cargo','shop') OR NEW.is_active IS DISTINCT FROM OLD.is_active THEN
   RAISE EXCEPTION 'Invalid privileged KYC role change';
  END IF;
  RETURN NEW;
 END IF;
 IF auth.uid() IS NOT NULL THEN
  IF TG_OP='INSERT' THEN
   IF NEW.role='admin' THEN RAISE EXCEPTION 'Admin role cannot be assigned by a client'; END IF;
  ELSIF TG_OP='UPDATE' THEN
   IF NEW.role IS DISTINCT FROM OLD.role OR NEW.is_active IS DISTINCT FROM OLD.is_active THEN
    RAISE EXCEPTION 'Role and active status cannot be changed by a client';
   END IF;
  END IF;
 END IF;
 IF TG_OP='DELETE' THEN RETURN OLD; END IF;
 RETURN NEW;
END $$;
REVOKE ALL ON FUNCTION public.austa_protect_profile_security_fields(),private.prevent_profile_role_change() FROM PUBLIC,anon,authenticated;
CREATE FUNCTION private.austa_apply_reviewed_provider_role(p_user_id uuid,p_role text) RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
BEGIN
 IF p_role IS NULL OR p_role NOT IN ('mechanic','tow','cargo','shop') THEN RAISE EXCEPTION 'Invalid service role' USING ERRCODE='22023'; END IF;
 UPDATE public.profiles SET role=p_role,updated_at=now()
 WHERE id=p_user_id AND is_active IS TRUE AND role IN ('customer',p_role);
 IF NOT FOUND THEN RAISE EXCEPTION 'Active compatible account required' USING ERRCODE='42501'; END IF;
END $$;
-- The new role must have CREATE only while taking ownership of the narrow helper.
GRANT CREATE ON SCHEMA private TO austa_kyc_role_writer;
ALTER FUNCTION private.austa_apply_reviewed_provider_role(uuid,text) OWNER TO austa_kyc_role_writer;
REVOKE CREATE ON SCHEMA private FROM austa_kyc_role_writer;
REVOKE ALL ON FUNCTION private.austa_apply_reviewed_provider_role(uuid,text) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION private.austa_apply_reviewed_provider_role(uuid,text) TO CURRENT_USER;

CREATE OR REPLACE FUNCTION public.admin_review_provider_kyc(p_user_id uuid,p_decision text,p_rejection_reason text DEFAULT NULL)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE actor uuid:=auth.uid(); r public.provider_profiles%ROWTYPE; reason text; verdict text;
BEGIN
 IF actor IS NULL OR NOT EXISTS(SELECT 1 FROM public.profiles WHERE id=actor AND role='admin' AND is_active IS TRUE) THEN
  RAISE EXCEPTION 'Admin permission required' USING ERRCODE='42501';
 END IF;
 SELECT * INTO r FROM public.provider_profiles WHERE user_id=p_user_id FOR UPDATE;
 IF NOT FOUND OR r.kyc_status<>'pending' THEN RAISE EXCEPTION 'Pending application required' USING ERRCODE='40001'; END IF;
 IF p_decision='approve' THEN
  IF r.requested_role NOT IN ('mechanic','tow','cargo','shop') OR r.auto_check_status NOT IN ('passed','manual_review')
  OR r.id_document_path IS NULL OR NOT starts_with(r.id_document_path,p_user_id::text||'/')
  OR NOT EXISTS(SELECT 1 FROM storage.objects WHERE bucket_id='austa-kyc' AND name=r.id_document_path) THEN
   RAISE EXCEPTION 'Technical check and private identity document required' USING ERRCODE='22023';
  END IF;
  PERFORM private.austa_apply_reviewed_provider_role(p_user_id,r.requested_role);
  verdict:='approved'; reason:='Peşəkar hesabınız təsdiqləndi. Gələn sifarişləri idarə edə bilərsiniz.';
 ELSIF p_decision='reject' THEN
  IF p_rejection_reason IS NULL OR length(btrim(p_rejection_reason)) NOT BETWEEN 1 AND 500 THEN RAISE EXCEPTION 'Rejection reason required' USING ERRCODE='22023'; END IF;
  verdict:='rejected'; reason:=btrim(p_rejection_reason);
 ELSE RAISE EXCEPTION 'Invalid decision' USING ERRCODE='22023'; END IF;
 UPDATE public.provider_profiles SET kyc_status=verdict,reviewed_by=actor,reviewed_at=now(),
 rejection_reason=CASE WHEN verdict='rejected' THEN reason END,updated_at=now() WHERE user_id=p_user_id;
 PERFORM austa_private.enqueue_notification(p_user_id,'provider-kyc:decision:'||extract(epoch from r.updated_at)::text||':'||verdict,'seller_verification',
 CASE WHEN verdict='approved' THEN 'Peşəkar hesab təsdiqləndi' ELSE 'Peşəkar hesab müraciətinə imtina' END,left(reason,240),'/account');
 RETURN jsonb_build_object('success',true,'decision',verdict,'user_id',p_user_id,'role',r.requested_role);
END $$;
REVOKE ALL ON FUNCTION public.admin_review_provider_kyc(uuid,text,text) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.admin_review_provider_kyc(uuid,text,text) TO authenticated;
COMMIT;
