-- V4.56: restore private profile avatars independently of notification migrations.
-- Brand counts derive only from the public visible, unexpired vehicle feed.
BEGIN;
DO $avatar_bucket_guard$
BEGIN
  IF EXISTS (SELECT 1 FROM storage.buckets WHERE id='account-avatars' AND (public IS DISTINCT FROM false OR file_size_limit IS DISTINCT FROM 2097152 OR allowed_mime_types IS DISTINCT FROM ARRAY['image/jpeg']::text[])) THEN
    RAISE EXCEPTION 'V4.7.4 account-avatars bucket conflicts with private JPEG limits';
  END IF;
END;
$avatar_bucket_guard$;
INSERT INTO storage.buckets(id,name,public,file_size_limit,allowed_mime_types)
VALUES('account-avatars','account-avatars',false,2097152,ARRAY['image/jpeg']::text[])
ON CONFLICT(id) DO NOTHING;

CREATE TABLE IF NOT EXISTS austa_private.profile_avatar_paths(
  owner_id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  storage_path text NOT NULL UNIQUE,
  updated_at timestamptz NOT NULL DEFAULT clock_timestamp(),
  CONSTRAINT profile_avatar_owner_path_guard CHECK(storage_path=owner_id::text||'/avatar.jpg')
);
ALTER TABLE austa_private.profile_avatar_paths ENABLE ROW LEVEL SECURITY;
ALTER TABLE austa_private.profile_avatar_paths FORCE ROW LEVEL SECURITY;
REVOKE ALL ON austa_private.profile_avatar_paths FROM PUBLIC,anon,authenticated;

CREATE OR REPLACE FUNCTION austa_private.can_access_my_profile_avatar(p_path text)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path=''
AS $fn$
SELECT auth.uid() IS NOT NULL AND EXISTS(SELECT 1 FROM austa_private.profile_avatar_paths p WHERE p.owner_id=auth.uid() AND p.storage_path=p_path)
$fn$;
REVOKE ALL ON FUNCTION austa_private.can_access_my_profile_avatar(text) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION austa_private.can_access_my_profile_avatar(text) TO authenticated;

CREATE OR REPLACE FUNCTION public.austa_get_my_profile_avatar_path()
RETURNS text LANGUAGE sql STABLE SECURITY DEFINER SET search_path=''
AS $fn$ SELECT storage_path FROM austa_private.profile_avatar_paths WHERE owner_id=auth.uid() $fn$;
CREATE OR REPLACE FUNCTION public.austa_set_my_profile_avatar_path(p_path text)
RETURNS boolean LANGUAGE plpgsql SECURITY DEFINER SET search_path=''
AS $fn$
DECLARE actor uuid:=auth.uid();
BEGIN
  IF actor IS NULL THEN RAISE EXCEPTION 'Authentication required' USING ERRCODE='28000'; END IF;
  IF p_path IS NULL THEN DELETE FROM austa_private.profile_avatar_paths WHERE owner_id=actor; RETURN true; END IF;
  IF p_path<>actor::text||'/avatar.jpg' THEN RAISE EXCEPTION 'Invalid profile avatar path' USING ERRCODE='22023'; END IF;
  INSERT INTO austa_private.profile_avatar_paths(owner_id,storage_path,updated_at) VALUES(actor,p_path,clock_timestamp())
    ON CONFLICT(owner_id) DO UPDATE SET storage_path=excluded.storage_path,updated_at=clock_timestamp();
  RETURN true;
END;
$fn$;
REVOKE ALL ON FUNCTION public.austa_get_my_profile_avatar_path() FROM PUBLIC,anon;
REVOKE ALL ON FUNCTION public.austa_set_my_profile_avatar_path(text) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.austa_get_my_profile_avatar_path(),public.austa_set_my_profile_avatar_path(text) TO authenticated;
DROP POLICY IF EXISTS austa_v474_private_profile_avatar_read ON storage.objects;
CREATE POLICY austa_v474_private_profile_avatar_read ON storage.objects FOR SELECT TO authenticated
  USING(bucket_id='account-avatars' AND austa_private.can_access_my_profile_avatar(name));
DROP POLICY IF EXISTS austa_v474_private_profile_avatar_insert ON storage.objects;
CREATE POLICY austa_v474_private_profile_avatar_insert ON storage.objects FOR INSERT TO authenticated
  WITH CHECK(bucket_id='account-avatars' AND name=auth.uid()::text||'/avatar.jpg' AND austa_private.can_access_my_profile_avatar(name));
DROP POLICY IF EXISTS austa_v474_private_profile_avatar_update ON storage.objects;
CREATE POLICY austa_v474_private_profile_avatar_update ON storage.objects FOR UPDATE TO authenticated
  USING(bucket_id='account-avatars' AND austa_private.can_access_my_profile_avatar(name))
  WITH CHECK(bucket_id='account-avatars' AND austa_private.can_access_my_profile_avatar(name));
DROP POLICY IF EXISTS austa_v474_private_profile_avatar_delete ON storage.objects;
CREATE POLICY austa_v474_private_profile_avatar_delete ON storage.objects FOR DELETE TO authenticated
  USING(bucket_id='account-avatars' AND austa_private.can_access_my_profile_avatar(name));
-- Restrictive guards make this bucket owner-private even if an older broad
-- permissive Storage policy happens to match the same object.
DROP POLICY IF EXISTS austa_v474_avatar_owner_select ON storage.objects;
CREATE POLICY austa_v474_avatar_owner_select ON storage.objects AS RESTRICTIVE FOR SELECT TO authenticated
  USING(bucket_id<>'account-avatars' OR austa_private.can_access_my_profile_avatar(name));
DROP POLICY IF EXISTS austa_v474_avatar_owner_insert ON storage.objects;
CREATE POLICY austa_v474_avatar_owner_insert ON storage.objects AS RESTRICTIVE FOR INSERT TO authenticated
  WITH CHECK(bucket_id<>'account-avatars' OR (name=auth.uid()::text||'/avatar.jpg' AND austa_private.can_access_my_profile_avatar(name)));
DROP POLICY IF EXISTS austa_v474_avatar_owner_update ON storage.objects;
CREATE POLICY austa_v474_avatar_owner_update ON storage.objects AS RESTRICTIVE FOR UPDATE TO authenticated
  USING(bucket_id<>'account-avatars' OR austa_private.can_access_my_profile_avatar(name))
  WITH CHECK(bucket_id<>'account-avatars' OR austa_private.can_access_my_profile_avatar(name));
DROP POLICY IF EXISTS austa_v474_avatar_owner_delete ON storage.objects;
CREATE POLICY austa_v474_avatar_owner_delete ON storage.objects AS RESTRICTIVE FOR DELETE TO authenticated
  USING(bucket_id<>'account-avatars' OR austa_private.can_access_my_profile_avatar(name));
DROP POLICY IF EXISTS austa_v474_avatar_anon_select ON storage.objects;
CREATE POLICY austa_v474_avatar_anon_select ON storage.objects AS RESTRICTIVE FOR SELECT TO anon
  USING(bucket_id<>'account-avatars');
DROP POLICY IF EXISTS austa_v474_avatar_anon_insert ON storage.objects;
CREATE POLICY austa_v474_avatar_anon_insert ON storage.objects AS RESTRICTIVE FOR INSERT TO anon
  WITH CHECK(bucket_id<>'account-avatars');
DROP POLICY IF EXISTS austa_v474_avatar_anon_update ON storage.objects;
CREATE POLICY austa_v474_avatar_anon_update ON storage.objects AS RESTRICTIVE FOR UPDATE TO anon
  USING(bucket_id<>'account-avatars') WITH CHECK(bucket_id<>'account-avatars');
DROP POLICY IF EXISTS austa_v474_avatar_anon_delete ON storage.objects;
CREATE POLICY austa_v474_avatar_anon_delete ON storage.objects AS RESTRICTIVE FOR DELETE TO anon
  USING(bucket_id<>'account-avatars');

CREATE OR REPLACE FUNCTION public.vehicle_sale_brand_counts()
RETURNS TABLE(brand text, count bigint)
LANGUAGE sql STABLE SECURITY INVOKER SET search_path=''
AS $function$
 SELECT f.payload->>'brand', pg_catalog.count(*)
 FROM public.austa_public_listing_feed f
 WHERE f.source='vehicle' AND f.category='cars' AND f.status='active'
   AND pg_catalog.btrim(f.payload->>'brand') <> ''
 GROUP BY f.payload->>'brand'
 ORDER BY f.payload->>'brand';
$function$;
REVOKE ALL ON FUNCTION public.vehicle_sale_brand_counts() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.vehicle_sale_brand_counts() TO anon,authenticated;
COMMIT;
