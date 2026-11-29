-- V4.5.1: narrow TEST hardening for trigger-only security-definer routines.
-- Trigger execution is verified to continue after EXECUTE is revoked from API roles.
ALTER FUNCTION public.set_updated_at() SET search_path = pg_catalog, pg_temp;
ALTER FUNCTION public.austa_vehicle_listings_updated_at() SET search_path = pg_catalog, pg_temp;
ALTER FUNCTION public.austa_listing_comments_updated_at() SET search_path = pg_catalog, pg_temp;

REVOKE EXECUTE ON FUNCTION public.austa_force_standard_promotion_on_insert() FROM PUBLIC, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.austa_handle_new_auth_user() FROM PUBLIC, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.austa_protect_listing_promotion() FROM PUBLIC, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.austa_validate_auto_dealer_seller_profile() FROM PUBLIC, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.austa_validate_marketplace_seller_profile() FROM PUBLIC, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.austa_validate_service_seller_profile() FROM PUBLIC, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.austa_validate_vehicle_seller_profile() FROM PUBLIC, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.handle_new_user() FROM PUBLIC, anon, authenticated;
