CREATE TEMP TABLE new_results AS SELECT c.*, r.* FROM cases c
CROSS JOIN LATERAL public.find_matching_providers(c.s,c.lat,c.lon,c.lim) r;
DO $check$
BEGIN
 IF EXISTS (TABLE old_results EXCEPT ALL TABLE new_results)
 OR EXISTS (TABLE new_results EXCEPT ALL TABLE old_results) THEN
   RAISE EXCEPTION 'Dispatch parity failed';
 END IF;
 IF EXISTS (SELECT * FROM old_acl EXCEPT SELECT proowner,proacl::text,proconfig FROM pg_proc
   WHERE oid='public.find_matching_providers(text,float8,float8,integer)'::regprocedure) THEN
   RAISE EXCEPTION 'RPC ownership, ACL or search path changed';
 END IF;
 IF has_function_privilege('anon','public.find_matching_providers(text,float8,float8,integer)','EXECUTE')
 OR has_function_privilege('authenticated','public.find_matching_providers(text,float8,float8,integer)','EXECUTE')
 OR NOT has_function_privilege('service_role','public.find_matching_providers(text,float8,float8,integer)','EXECUTE')
 OR has_column_privilege('anon','public.profiles','latitude','SELECT')
 OR has_column_privilege('authenticated','public.profiles','longitude','SELECT')
 OR NOT (SELECT relrowsecurity FROM pg_class WHERE oid='public.profiles'::regclass)
 OR NOT (SELECT relrowsecurity FROM pg_class WHERE oid='public.provider_services'::regclass) THEN
   RAISE EXCEPTION 'Private GPS or RLS contract changed';
 END IF;
 IF EXISTS (SELECT 1 FROM public.find_matching_providers('mechanic_mobile',NULL,0,10))
 OR EXISTS (SELECT 1 FROM public.find_matching_providers('mechanic_mobile',91,0,10))
 OR EXISTS (SELECT 1 FROM public.find_matching_providers('mechanic_mobile',0,'NaN'::float8,10)) THEN
   RAISE EXCEPTION 'Invalid input did not fail closed';
 END IF;
 IF NOT EXISTS (SELECT 1 FROM public.find_matching_providers('mechanic_mobile',0,179.99,10) WHERE provider_id=md5('dateline')::uuid) THEN
   RAISE EXCEPTION 'Dateline match missing';
 END IF;
END $check$;
SET ROLE service_role;
SELECT count(*) AS service_role_results FROM public.find_matching_providers('mechanic_mobile',0,0,10);
RESET ROLE;
-- Synthetic scale test: 100,000 far-away candidates; no real GPS data.
INSERT INTO public.profiles
SELECT md5('scale-'||i)::uuid,'mechanic',30.0+(i%1000)*0.03,
  30.0+(i%997)*0.05,true,now() FROM generate_series(1,100000) i;
INSERT INTO public.provider_services SELECT id,'mechanic_mobile',50,true FROM public.profiles
WHERE role='mechanic' AND latitude>=30 AND latitude<=60;
ANALYZE public.profiles;
ANALYZE public.provider_services;
DO $check$
DECLARE plan json;
BEGIN
 EXECUTE $plan$EXPLAIN (ANALYZE, FORMAT JSON)
 SELECT p.id FROM public.profiles p JOIN public.provider_services ps ON ps.provider_id=p.id
 WHERE ps.service_type='mechanic_mobile' AND ps.is_active=true AND p.is_active=true
 AND p.role IN ('mechanic','shop','tow','cargo') AND p.latitude BETWEEN -90 AND 90 AND p.longitude BETWEEN -180 AND 180
 AND extensions.st_dwithin(CASE WHEN p.latitude BETWEEN -90 AND 90 AND p.longitude BETWEEN -180 AND 180
 THEN extensions.st_setsrid(extensions.st_makepoint(p.longitude,p.latitude),4326)::extensions.geography ELSE NULL END,
 extensions.st_setsrid(extensions.st_makepoint(0,0),4326)::extensions.geography,51000.0,false)$plan$ INTO plan;
 IF plan::text NOT LIKE '%v463_profiles_dispatch_geo_gist%' THEN
   RAISE EXCEPTION 'Query planner did not use GiST: %', plan;
 END IF;
 RAISE NOTICE 'Synthetic spatial candidate plan: %', plan;
END $check$;
EXPLAIN (ANALYZE, BUFFERS) SELECT * FROM public.find_matching_providers('mechanic_mobile',0,0,10);
SELECT 'V463_POSTGIS_PARITY_PRIVACY_AND_GIST_PASS' AS result;
