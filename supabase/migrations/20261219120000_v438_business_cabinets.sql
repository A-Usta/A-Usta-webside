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

CREATE FUNCTION public.austa_get_my_business_cabinets()
RETURNS TABLE(id uuid,business_type text,display_name text,status text,verification_status text,official_status text,
 sector text,description text,address text,working_hours text,public_consent boolean,application_id uuid,application_status text)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path='' AS $$
 SELECT s.id,s.business_type,s.display_name,s.status,s.verification_status,s.official_status,
 b.sector,coalesce(b.description,''),coalesce(b.address,''),coalesce(b.working_hours,''),coalesce(b.public_consent,false),a.id,a.status
 FROM public.seller_profiles s
 LEFT JOIN public.business_cabinet_settings b ON b.seller_profile_id=s.id AND b.owner_id=s.owner_id
 LEFT JOIN LATERAL (SELECT v.id,v.status FROM public.seller_verification_applications v
  WHERE v.seller_profile_id=s.id AND v.owner_id=s.owner_id ORDER BY v.created_at DESC,v.id DESC LIMIT 1) a ON true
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
