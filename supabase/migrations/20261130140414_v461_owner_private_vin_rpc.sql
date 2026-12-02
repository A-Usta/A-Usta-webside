-- V4.6.1: private VINs remain readable only by their authenticated owner.
BEGIN;
REVOKE SELECT (vin) ON public.vehicle_listings FROM authenticated;

CREATE OR REPLACE FUNCTION public.austa_get_owned_vehicle_listing_vin(p_listing_id uuid)
RETURNS text
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path=''
AS $$
  SELECT l.vin
  FROM public.vehicle_listings AS l
  WHERE l.id=p_listing_id
    AND l.owner_id=(SELECT auth.uid())
$$;
REVOKE ALL ON FUNCTION public.austa_get_owned_vehicle_listing_vin(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.austa_get_owned_vehicle_listing_vin(uuid) TO authenticated;
COMMIT;
