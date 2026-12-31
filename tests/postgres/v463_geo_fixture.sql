-- Disposable PG only. Model the audited live RPC and its existing privileges.
CREATE ROLE anon NOLOGIN;
CREATE ROLE authenticated NOLOGIN;
CREATE ROLE service_role NOLOGIN;
CREATE SCHEMA extensions;
CREATE TABLE public.profiles(
 id uuid PRIMARY KEY, role text NOT NULL, latitude float8, longitude float8,
 is_active boolean NOT NULL, location_updated_at timestamptz);
CREATE TABLE public.provider_services(
 provider_id uuid REFERENCES public.profiles(id), service_type text NOT NULL,
 service_radius_km float8 NOT NULL, is_active boolean NOT NULL);
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.provider_services ENABLE ROW LEVEL SECURITY;
CREATE FUNCTION public.find_matching_providers(p_service_type text,p_order_latitude float8,
 p_order_longitude float8,p_limit integer DEFAULT 10)
RETURNS TABLE(provider_id uuid,provider_type text,service_type text,distance_km float8,
 service_radius_km float8,location_updated_at timestamptz)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path TO ''
AS $function$
 WITH candidates AS (
 SELECT p.id AS provider_id,p.role AS provider_type,ps.service_type,ps.service_radius_km,p.location_updated_at,
 CASE WHEN ps.service_type='mechanic_shop' THEN true
 WHEN ps.service_type IN ('mechanic_mobile','tow') THEN p.location_updated_at>=now()-interval '15 minutes'
 WHEN ps.service_type='cargo' THEN p.location_updated_at>=now()-interval '30 minutes' ELSE false END AS location_is_fresh,
 (6371.0*acos(least(1.0,greatest(-1.0,cos(radians(p_order_latitude))*cos(radians(p.latitude))*
 cos(radians(p.longitude)-radians(p_order_longitude))+sin(radians(p_order_latitude))*sin(radians(p.latitude)))))) AS calculated_distance_km
 FROM public.provider_services ps JOIN public.profiles p ON p.id=ps.provider_id
 WHERE ps.service_type=p_service_type AND ps.is_active=true AND p.is_active=true AND p.latitude IS NOT NULL AND p.longitude IS NOT NULL
 AND ((ps.service_type='mechanic_mobile' AND p.role='mechanic') OR (ps.service_type='mechanic_shop' AND p.role='shop')
 OR (ps.service_type='tow' AND p.role='tow') OR (ps.service_type='cargo' AND p.role='cargo')))
 SELECT c.provider_id,c.provider_type,c.service_type,round(c.calculated_distance_km::numeric,2)::float8,
 c.service_radius_km,c.location_updated_at FROM candidates c WHERE c.location_is_fresh=true
 AND c.calculated_distance_km<=least(c.service_radius_km,CASE c.service_type WHEN 'mechanic_mobile' THEN 50.0
 WHEN 'mechanic_shop' THEN 100.0 WHEN 'tow' THEN 150.0 WHEN 'cargo' THEN 300.0 ELSE 0.0 END)
 ORDER BY c.calculated_distance_km ASC LIMIT least(greatest(coalesce(p_limit,10),1),20);
$function$;
REVOKE ALL ON FUNCTION public.find_matching_providers(text,float8,float8,integer) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.find_matching_providers(text,float8,float8,integer) TO service_role;
-- Scoped fixture: each service has nearest, radius-boundary, outside and stale rows.
INSERT INTO public.profiles
SELECT md5('fixture-'||s.role||'-'||i)::uuid,s.role,0.0,
  CASE WHEN i<=25 THEN i*0.001 WHEN i=26 THEN degrees((s.cap-0.001)/6371.0)
  WHEN i=27 THEN degrees((s.cap+0.001)/6371.0) ELSE i*0.002 END,
  i<>29, CASE WHEN i=28 THEN now()-interval '31 minutes' ELSE now() END
FROM (VALUES ('mechanic',50.0),('shop',100.0),('tow',150.0),('cargo',300.0)) s(role,cap)
CROSS JOIN generate_series(1,32) i;
INSERT INTO public.provider_services
SELECT id,CASE role WHEN 'mechanic' THEN 'mechanic_mobile' WHEN 'shop' THEN 'mechanic_shop' ELSE role END,
 CASE WHEN id=md5('fixture-'||role||'-30')::uuid THEN 0.01 ELSE 500.0 END,
 id<>md5('fixture-'||role||'-31')::uuid FROM public.profiles;
-- Wrong-service role, null GPS and antimeridian.
INSERT INTO public.provider_services SELECT id,'tow',500,true FROM public.profiles WHERE role='mechanic';
INSERT INTO public.profiles VALUES
 (md5('null')::uuid,'mechanic',NULL,0,true,now()),
 (md5('dateline')::uuid,'mechanic',0,-179.99,true,now()),
 (md5('invalid')::uuid,'mechanic',1000,0,true,now());
INSERT INTO public.provider_services VALUES
 (md5('null')::uuid,'mechanic_mobile',50,true),(md5('dateline')::uuid,'mechanic_mobile',50,true);
-- Before/after: store precise result sets, excluding invalid legacy input (fail closed).
CREATE TEMP TABLE cases AS
SELECT s,lat,lon,lim FROM (VALUES ('mechanic_mobile'),('mechanic_shop'),('tow'),('cargo'),('unsupported')) x(s)
CROSS JOIN (VALUES (0.0::float8,0.0::float8),(0.0,179.99),(0.0,0.45),(0.0,0.9),(0.0,1.35),(0.0,2.7),(80.0,40.0)) p(lat,lon)
CROSS JOIN (VALUES (NULL::int),(0),(1),(10),(100)) l(lim);
CREATE TEMP TABLE old_results AS SELECT c.*, r.* FROM cases c
CROSS JOIN LATERAL public.find_matching_providers(c.s,c.lat,c.lon,c.lim) r;
CREATE TEMP TABLE old_acl AS
SELECT proowner,proacl::text AS acl,proconfig FROM pg_proc WHERE oid='public.find_matching_providers(text,float8,float8,integer)'::regprocedure;
