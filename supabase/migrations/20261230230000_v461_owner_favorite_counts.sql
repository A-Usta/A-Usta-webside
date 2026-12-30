BEGIN;
-- Keep the private schema inaccessible to API roles. The existing private
-- helper scopes every count to auth.uid(), and accepts no caller-supplied ID.
ALTER FUNCTION public.austa_my_listing_favorite_counts() SECURITY DEFINER;
REVOKE ALL ON FUNCTION public.austa_my_listing_favorite_counts() FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.austa_my_listing_favorite_counts() TO authenticated;
COMMIT;
