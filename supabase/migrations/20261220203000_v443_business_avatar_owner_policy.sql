-- Keep seller_profiles.owner_id private. Reuse the authenticated, owner-only
-- cabinet RPC instead of reading a revoked column from an avatar RLS policy.
BEGIN;
ALTER POLICY seller_profile_avatar_owner_insert ON public.seller_profile_public_avatars
 WITH CHECK (
  owner_id=auth.uid() AND EXISTS (
   SELECT 1 FROM public.austa_get_my_business_cabinets() AS cabinet
   WHERE cabinet.id=seller_profile_public_avatars.seller_profile_id
  )
 );
ALTER POLICY seller_profile_avatar_owner_update ON public.seller_profile_public_avatars
 USING (owner_id=auth.uid())
 WITH CHECK (
  owner_id=auth.uid() AND EXISTS (
   SELECT 1 FROM public.austa_get_my_business_cabinets() AS cabinet
   WHERE cabinet.id=seller_profile_public_avatars.seller_profile_id
  )
 );
COMMIT;
