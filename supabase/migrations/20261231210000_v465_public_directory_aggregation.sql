-- V4.65: aggregate public listing facts once per directory request instead of
-- rescanning the sanitized public feed for every seller. Preserve all existing
-- visibility, grants, literal substring semantics, and cursor contracts.
BEGIN;
SET LOCAL lock_timeout='3s';
SET LOCAL statement_timeout='120s';

CREATE OR REPLACE FUNCTION public.austa_public_salon_directory_v2(
 p_after_id uuid DEFAULT NULL,p_page_size integer DEFAULT 24,
 p_name text DEFAULT NULL,p_brand text DEFAULT NULL,p_official_only boolean DEFAULT false
)
RETURNS TABLE(id uuid,display_name text,official_status text,created_at timestamptz,description text,address text,working_hours text,listing_count bigint,public_phone text)
LANGUAGE sql STABLE SECURITY INVOKER SET search_path='' AS $$
 WITH candidates AS MATERIALIZED (
  SELECT p.id,p.display_name,p.official_status,p.created_at,p.description,p.address,p.working_hours
  FROM public.seller_profiles s
  CROSS JOIN LATERAL public.austa_get_public_business_cabinet(s.id) p
 WHERE s.business_type='dealer' AND s.status='active' AND s.verification_status='verified' AND p.sector='dealer'
 AND (p_after_id IS NULL OR s.id>p_after_id)
 AND (NOT coalesce(p_official_only,false) OR p.official_status='approved')
 AND (coalesce(btrim(p_name),'')='' OR strpos(lower(p.display_name),lower(btrim(p_name)))>0)

  ORDER BY s.id
  -- Without a brand filter, a seller with no active listings still belongs
  -- to the page; select only the page plus lookahead before counting.
  LIMIT CASE WHEN coalesce(btrim(p_brand),'')='' THEN greatest(1,least(coalesce(p_page_size,24),50))+1 END
 ), ad AS (
  SELECT c.id,count(*) AS n,
   min(f.payload->>'phone') FILTER (WHERE f.payload->>'phone' ~ '^\+?[0-9 ()-]{7,24}$' AND length(regexp_replace(f.payload->>'phone','[^0-9]','','g')) BETWEEN 7 AND 15) AS phone,
   bool_or(f.category='cars' AND lower(btrim(f.payload->>'brand'))=lower(btrim(p_brand))) AS has_brand
  FROM public.austa_public_listing_feed f
  JOIN candidates c ON f.payload->>'seller_profile_id'=c.id::text
  WHERE f.status='active'
  GROUP BY c.id
 )
 SELECT c.id,c.display_name,c.official_status,c.created_at,c.description,c.address,c.working_hours,coalesce(ad.n,0),ad.phone
 FROM candidates c LEFT JOIN ad ON ad.id=c.id
 WHERE coalesce(btrim(p_brand),'')='' OR coalesce(ad.has_brand,false)
 ORDER BY c.id LIMIT greatest(1,least(coalesce(p_page_size,24),50))+1
$$;

CREATE OR REPLACE FUNCTION public.austa_public_business_directory_v448(
 p_sector text,p_after_id uuid DEFAULT NULL,p_page_size integer DEFAULT 24,
 p_name text DEFAULT NULL,p_brand text DEFAULT NULL,p_official_only boolean DEFAULT false
)
RETURNS TABLE(id uuid,display_name text,official_status text,created_at timestamptz,description text,address text,working_hours text,listing_count bigint,public_phone text)
LANGUAGE sql STABLE SECURITY INVOKER SET search_path='' AS $$
 WITH candidates AS MATERIALIZED (
  SELECT p.id,p.display_name,p.official_status,p.created_at,p.description,p.address,p.working_hours
  FROM public.seller_profiles s
  CROSS JOIN LATERAL public.austa_get_public_business_cabinet(s.id) p
 WHERE p_sector IN ('dealer','service','leasing','insurance','store','rent','moto','sober_driver') AND s.status='active' AND s.verification_status='verified' AND p.sector=p_sector
 AND (p_after_id IS NULL OR s.id>p_after_id)
 AND (NOT coalesce(p_official_only,false) OR p.official_status='approved')
 AND (coalesce(btrim(p_name),'')='' OR strpos(lower(p.display_name),lower(btrim(p_name)))>0)

  ORDER BY s.id
  -- Without a brand filter, a seller with no active listings still belongs
  -- to the page; select only the page plus lookahead before counting.
  LIMIT CASE WHEN coalesce(btrim(p_brand),'')='' THEN greatest(1,least(coalesce(p_page_size,24),50))+1 END
 ), ad AS (
  SELECT c.id,count(*) AS n,
   min(f.payload->>'phone') FILTER (WHERE f.payload->>'phone' ~ '^\+?[0-9 ()-]{7,24}$' AND length(regexp_replace(f.payload->>'phone','[^0-9]','','g')) BETWEEN 7 AND 15) AS phone,
   bool_or(f.category='cars' AND lower(btrim(f.payload->>'brand'))=lower(btrim(p_brand))) AS has_brand
  FROM public.austa_public_listing_feed f
  JOIN candidates c ON f.payload->>'seller_profile_id'=c.id::text
  WHERE f.status='active'
  GROUP BY c.id
 )
 SELECT c.id,c.display_name,c.official_status,c.created_at,c.description,c.address,c.working_hours,coalesce(ad.n,0),ad.phone
 FROM candidates c LEFT JOIN ad ON ad.id=c.id
 WHERE coalesce(btrim(p_brand),'')='' OR coalesce(ad.has_brand,false)
 ORDER BY c.id LIMIT greatest(1,least(coalesce(p_page_size,24),50))+1
$$;

COMMIT;
