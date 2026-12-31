-- V4.63: spatial candidate prefilter for the existing private dispatch RPC.
-- Preserve the original service eligibility, freshness, spherical distance,
-- radius caps, result shape and service-role-only ACL. No GPS data is copied.
BEGIN;
SET LOCAL lock_timeout = '3s';
SET LOCAL statement_timeout = '120s';

-- Refuse to replace an absent or unexpectedly exposed dispatch contract.
DO $guard$
DECLARE f pg_catalog.pg_proc%ROWTYPE;
BEGIN
  SELECT * INTO f FROM pg_catalog.pg_proc
  WHERE oid = pg_catalog.to_regprocedure('public.find_matching_providers(text,double precision,double precision,integer)');
  IF NOT FOUND OR NOT f.prosecdef OR f.provolatile <> 's'
     OR NOT coalesce(f.proconfig @> ARRAY['search_path=""'], false)
     OR NOT pg_catalog.has_function_privilege('service_role', f.oid, 'EXECUTE')
     OR pg_catalog.has_function_privilege('anon', f.oid, 'EXECUTE')
     OR pg_catalog.has_function_privilege('authenticated', f.oid, 'EXECUTE')
     OR EXISTS (
       SELECT 1 FROM pg_catalog.aclexplode(coalesce(f.proacl, pg_catalog.acldefault('f', f.proowner))) a
       WHERE a.privilege_type = 'EXECUTE'
         AND a.grantee NOT IN (f.proowner, 'service_role'::regrole::oid)
     )
  THEN
    RAISE EXCEPTION 'Unexpected existing dispatch RPC security contract; stop and review';
  END IF;
END $guard$;

CREATE EXTENSION IF NOT EXISTS postgis WITH SCHEMA extensions;
DO $guard$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_catalog.pg_extension e
    JOIN pg_catalog.pg_namespace n ON n.oid = e.extnamespace
    WHERE e.extname = 'postgis' AND n.nspname = 'extensions'
  ) THEN
    RAISE EXCEPTION 'PostGIS must reside in the private extensions schema';
  END IF;
END $guard$;

-- Expression, not a generated/public column: avoids table rewrite and exposure.
-- CASE protects against invalid legacy GPS values, even if predicates reorder.
CREATE INDEX v463_profiles_dispatch_geo_gist ON public.profiles USING gist
  ((CASE WHEN latitude BETWEEN -90 AND 90 AND longitude BETWEEN -180 AND 180
    THEN extensions.st_setsrid(extensions.st_makepoint(longitude, latitude), 4326)::extensions.geography
    ELSE NULL END))
  WHERE is_active = true AND role IN ('mechanic','shop','tow','cargo')
    AND latitude BETWEEN -90 AND 90 AND longitude BETWEEN -180 AND 180;

-- CREATE OR REPLACE preserves the existing owner/ACL; no new grant.
CREATE OR REPLACE FUNCTION public.find_matching_providers(
  p_service_type text,
  p_order_latitude double precision,
  p_order_longitude double precision,
  p_limit integer DEFAULT 10
)
RETURNS TABLE(provider_id uuid, provider_type text, service_type text,
  distance_km double precision, service_radius_km double precision,
  location_updated_at timestamptz)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path TO ''
AS $function$
  WITH candidates AS (
    SELECT p.id AS provider_id, p.role AS provider_type, ps.service_type,
      ps.service_radius_km, p.location_updated_at,
      CASE WHEN ps.service_type = 'mechanic_shop' THEN true
        WHEN ps.service_type IN ('mechanic_mobile','tow') THEN p.location_updated_at >= now() - interval '15 minutes'
        WHEN ps.service_type = 'cargo' THEN p.location_updated_at >= now() - interval '30 minutes'
        ELSE false END AS location_is_fresh,
      (6371.0 * acos(least(1.0,greatest(-1.0,
        cos(radians(p_order_latitude))*cos(radians(p.latitude))*
        cos(radians(p.longitude)-radians(p_order_longitude))+
        sin(radians(p_order_latitude))*sin(radians(p.latitude))
      )))) AS calculated_distance_km
    FROM public.profiles p
    JOIN public.provider_services ps ON ps.provider_id = p.id
    WHERE ps.service_type = p_service_type AND ps.is_active = true AND p.is_active = true
      AND p.role IN ('mechanic','shop','tow','cargo')
      AND p.latitude BETWEEN -90 AND 90 AND p.longitude BETWEEN -180 AND 180
      AND p_order_latitude BETWEEN -90 AND 90 AND p_order_longitude BETWEEN -180 AND 180
      AND ((ps.service_type = 'mechanic_mobile' AND p.role = 'mechanic')
        OR (ps.service_type = 'mechanic_shop' AND p.role = 'shop')
        OR (ps.service_type = 'tow' AND p.role = 'tow')
        OR (ps.service_type = 'cargo' AND p.role = 'cargo'))
      -- Constant per request: GiST can narrow candidates before exact distance.
      -- 1 km padding safely exceeds the tiny PostGIS sphere radius difference.
      -- It does NOT increase eligibility: the original exact cap below remains.
      AND extensions.st_dwithin(
        CASE WHEN p.latitude BETWEEN -90 AND 90 AND p.longitude BETWEEN -180 AND 180
          THEN extensions.st_setsrid(extensions.st_makepoint(p.longitude,p.latitude),4326)::extensions.geography
          ELSE NULL END,
        CASE WHEN p_order_latitude BETWEEN -90 AND 90 AND p_order_longitude BETWEEN -180 AND 180
          THEN extensions.st_setsrid(extensions.st_makepoint(p_order_longitude,p_order_latitude),4326)::extensions.geography
          ELSE NULL END,
        CASE p_service_type WHEN 'mechanic_mobile' THEN 51000.0 WHEN 'mechanic_shop' THEN 101000.0
          WHEN 'tow' THEN 151000.0 WHEN 'cargo' THEN 301000.0 ELSE 0.0 END,
        false)
  )
  SELECT c.provider_id,c.provider_type,c.service_type,
    round(c.calculated_distance_km::numeric,2)::double precision AS distance_km,
    c.service_radius_km,c.location_updated_at
  FROM candidates c
  WHERE c.location_is_fresh = true
    AND c.calculated_distance_km <= least(c.service_radius_km,
      CASE c.service_type WHEN 'mechanic_mobile' THEN 50.0 WHEN 'mechanic_shop' THEN 100.0
        WHEN 'tow' THEN 150.0 WHEN 'cargo' THEN 300.0 ELSE 0.0 END)
  ORDER BY c.calculated_distance_km ASC
  LIMIT least(greatest(coalesce(p_limit,10),1),20);
$function$;
COMMIT;
