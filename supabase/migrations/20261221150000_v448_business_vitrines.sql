-- Extend the existing owner-only banner and public directory contracts to approved sectors.
BEGIN;
CREATE FUNCTION public.austa_public_business_directory_v448(
 p_sector text,p_after_id uuid DEFAULT NULL,p_page_size integer DEFAULT 24,
 p_name text DEFAULT NULL,p_brand text DEFAULT NULL,p_official_only boolean DEFAULT false
)
RETURNS TABLE(id uuid,display_name text,official_status text,created_at timestamptz,description text,address text,working_hours text,listing_count bigint,public_phone text)
LANGUAGE sql STABLE SECURITY INVOKER SET search_path='' AS $$
 SELECT p.id,p.display_name,p.official_status,p.created_at,p.description,p.address,p.working_hours,ad.n,ad.phone
 FROM public.seller_profiles s
 CROSS JOIN LATERAL public.austa_get_public_business_cabinet(s.id) p
 CROSS JOIN LATERAL (
  SELECT count(*) AS n,
   min(f.payload->>'phone') FILTER (WHERE f.payload->>'phone' ~ '^\+?[0-9 ()-]{7,24}$' AND length(regexp_replace(f.payload->>'phone','[^0-9]','','g')) BETWEEN 7 AND 15) AS phone,
   bool_or(f.category='cars' AND lower(btrim(f.payload->>'brand'))=lower(btrim(p_brand))) AS has_brand
  FROM public.austa_public_listing_feed f
  WHERE f.status='active' AND f.payload->>'seller_profile_id'=s.id::text
 ) ad
 WHERE p_sector IN ('dealer','service','leasing','insurance','store','rent','moto','sober_driver') AND s.status='active' AND s.verification_status='verified' AND p.sector=p_sector
 AND (p_after_id IS NULL OR s.id>p_after_id)
 AND (NOT coalesce(p_official_only,false) OR p.official_status='approved')
 AND (coalesce(btrim(p_name),'')='' OR strpos(lower(p.display_name),lower(btrim(p_name)))>0)
 AND (coalesce(btrim(p_brand),'')='' OR coalesce(ad.has_brand,false))
 ORDER BY s.id LIMIT greatest(1,least(coalesce(p_page_size,24),50))+1
$$;
REVOKE ALL ON FUNCTION public.austa_public_business_directory_v448(text,uuid,integer,text,text,boolean) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.austa_public_business_directory_v448(text,uuid,integer,text,text,boolean) TO anon,authenticated;


DROP POLICY salon_banner_public_read ON public.seller_profile_public_banners;
CREATE POLICY salon_banner_public_read ON public.seller_profile_public_banners FOR SELECT TO anon,authenticated
 USING(public_consent AND EXISTS(SELECT 1 FROM public.austa_get_public_business_cabinet(seller_profile_id) p WHERE p.sector IN ('dealer','service','leasing','insurance','store','rent','moto','sober_driver')));
DROP POLICY salon_banner_owner_read ON public.seller_profile_public_banners;
CREATE POLICY salon_banner_owner_read ON public.seller_profile_public_banners FOR SELECT TO authenticated
 USING(EXISTS(SELECT 1 FROM public.austa_get_my_business_cabinets() p WHERE p.id=seller_profile_id AND p.sector IN ('dealer','service','leasing','insurance','store','rent','moto','sober_driver')));
DROP POLICY salon_banner_owner_insert ON public.seller_profile_public_banners;
CREATE POLICY salon_banner_owner_insert ON public.seller_profile_public_banners FOR INSERT TO authenticated
 WITH CHECK(EXISTS(SELECT 1 FROM public.austa_get_my_business_cabinets() p WHERE p.id=seller_profile_id AND p.sector IN ('dealer','service','leasing','insurance','store','rent','moto','sober_driver')));
DROP POLICY salon_banner_owner_update ON public.seller_profile_public_banners;
CREATE POLICY salon_banner_owner_update ON public.seller_profile_public_banners FOR UPDATE TO authenticated
 USING(EXISTS(SELECT 1 FROM public.austa_get_my_business_cabinets() p WHERE p.id=seller_profile_id AND p.sector IN ('dealer','service','leasing','insurance','store','rent','moto','sober_driver')))
 WITH CHECK(EXISTS(SELECT 1 FROM public.austa_get_my_business_cabinets() p WHERE p.id=seller_profile_id AND p.sector IN ('dealer','service','leasing','insurance','store','rent','moto','sober_driver')));
DROP POLICY salon_banner_storage_insert ON storage.objects;
CREATE POLICY salon_banner_storage_insert ON storage.objects FOR INSERT TO authenticated
 WITH CHECK(bucket_id='seller-profile-banners' AND EXISTS(SELECT 1 FROM public.seller_profile_public_banners b JOIN public.austa_get_my_business_cabinets() p ON p.id=b.seller_profile_id AND p.sector IN ('dealer','service','leasing','insurance','store','rent','moto','sober_driver') WHERE b.storage_path=name));
DROP POLICY salon_banner_storage_update ON storage.objects;
CREATE POLICY salon_banner_storage_update ON storage.objects FOR UPDATE TO authenticated
 USING(bucket_id='seller-profile-banners' AND EXISTS(SELECT 1 FROM public.seller_profile_public_banners b JOIN public.austa_get_my_business_cabinets() p ON p.id=b.seller_profile_id AND p.sector IN ('dealer','service','leasing','insurance','store','rent','moto','sober_driver') WHERE b.storage_path=name))
 WITH CHECK(bucket_id='seller-profile-banners' AND EXISTS(SELECT 1 FROM public.seller_profile_public_banners b JOIN public.austa_get_my_business_cabinets() p ON p.id=b.seller_profile_id AND p.sector IN ('dealer','service','leasing','insurance','store','rent','moto','sober_driver') WHERE b.storage_path=name));
DROP POLICY salon_banner_storage_insert_guard ON storage.objects;
CREATE POLICY salon_banner_storage_insert_guard ON storage.objects AS RESTRICTIVE FOR INSERT TO authenticated
 WITH CHECK(bucket_id<>'seller-profile-banners' OR EXISTS(SELECT 1 FROM public.seller_profile_public_banners b JOIN public.austa_get_my_business_cabinets() p ON p.id=b.seller_profile_id AND p.sector IN ('dealer','service','leasing','insurance','store','rent','moto','sober_driver') WHERE b.storage_path=name));
DROP POLICY salon_banner_storage_update_guard ON storage.objects;
CREATE POLICY salon_banner_storage_update_guard ON storage.objects AS RESTRICTIVE FOR UPDATE TO authenticated
 USING(bucket_id<>'seller-profile-banners' OR EXISTS(SELECT 1 FROM public.seller_profile_public_banners b JOIN public.austa_get_my_business_cabinets() p ON p.id=b.seller_profile_id AND p.sector IN ('dealer','service','leasing','insurance','store','rent','moto','sober_driver') WHERE b.storage_path=name))
 WITH CHECK(bucket_id<>'seller-profile-banners' OR EXISTS(SELECT 1 FROM public.seller_profile_public_banners b JOIN public.austa_get_my_business_cabinets() p ON p.id=b.seller_profile_id AND p.sector IN ('dealer','service','leasing','insurance','store','rent','moto','sober_driver') WHERE b.storage_path=name));
COMMIT;
