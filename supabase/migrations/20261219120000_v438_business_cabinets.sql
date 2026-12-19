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
 checked_at timestamptz NOT NULL DEFAULT now(),
 decision_reason text,
 decision_actor uuid
);
ALTER TABLE private.austa_business_review_notes ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON private.austa_business_review_notes FROM PUBLIC,anon,authenticated;

CREATE FUNCTION private.austa_business_precheck(p_application_id uuid)
RETURNS text LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE a public.seller_verification_applications%ROWTYPE; missing text;
BEGIN
 SELECT * INTO a FROM public.seller_verification_applications WHERE id=p_application_id;
 IF NOT FOUND OR a.applicant_type NOT IN ('legal_entity','individual_entrepreneur') THEN
  RETURN 'Müraciətin hüquqi forması ayrıca yoxlanmalıdır.';
 END IF;
 IF a.tax_id IS NULL OR a.tax_id !~ '^[0-9]{10}$' OR nullif(btrim(a.legal_name),'') IS NULL
 OR nullif(btrim(a.representative_name),'') IS NULL OR nullif(btrim(a.phone),'') IS NULL
 OR nullif(btrim(a.address),'') IS NULL OR nullif(btrim(a.region),'') IS NULL THEN
  RETURN 'Məcburi VÖEN, hüquqi ad və ya əlaqə məlumatı uyğun deyil. Admin yoxlaması tələb olunur.';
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
 IF missing IS NOT NULL THEN RETURN 'Sənəd faylı çatışmır və ya texniki məlumatı uyğun deyil: '||missing||'. Admin yoxlaması tələb olunur.'; END IF;
 RETURN 'İlkin texniki yoxlama tamamlandı: tələb olunan məlumatlar və fayllar mövcuddur. Rəsmi reyestr və nümayəndə səlahiyyəti hələ təsdiqlənməyib; admin baxışı tələb olunur.';
END $$;
REVOKE ALL ON FUNCTION private.austa_business_precheck(uuid) FROM PUBLIC,anon,authenticated;

CREATE FUNCTION private.austa_record_business_precheck()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
BEGIN
 IF NEW.status='submitted' AND OLD.status IS DISTINCT FROM NEW.status
 AND NEW.applicant_type IN ('legal_entity','individual_entrepreneur')
 AND EXISTS(SELECT 1 FROM public.seller_profiles s WHERE s.id=NEW.seller_profile_id AND s.owner_id=NEW.owner_id AND s.business_type<>'usta') THEN
  INSERT INTO private.austa_business_review_notes(application_id,precheck_reason)
  VALUES(NEW.id,private.austa_business_precheck(NEW.id))
  ON CONFLICT(application_id) DO NOTHING;
 END IF;
 RETURN NEW;
END $$;
REVOKE ALL ON FUNCTION private.austa_record_business_precheck() FROM PUBLIC,anon,authenticated;
CREATE TRIGGER austa_record_business_precheck AFTER UPDATE OF status ON public.seller_verification_applications
 FOR EACH ROW EXECUTE FUNCTION private.austa_record_business_precheck();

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
DECLARE actor uuid:=auth.uid(); sid uuid; latest uuid; app_status text; reason text:=btrim(coalesce(p_reason,'')); result jsonb;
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
 INSERT INTO private.austa_business_review_notes(application_id,precheck_reason)
 VALUES(p_application_id,private.austa_business_precheck(p_application_id)) ON CONFLICT(application_id) DO NOTHING;
 IF p_decision='start' THEN
  IF app_status<>'submitted' THEN RAISE EXCEPTION 'Müraciət artıq baxışdadır.' USING ERRCODE='40001'; END IF;
  result:=public.admin_start_seller_verification_review(p_application_id);
 ELSIF p_decision='approve' THEN
  IF private.austa_business_precheck(p_application_id) NOT LIKE 'İlkin texniki yoxlama tamamlandı:%' THEN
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
COMMIT;
