-- V4.5.3 compatibility: preserve existing anonymous view events.
-- The V4.5.3 RPC bodies use gateway-derived HMAC identity and DB quotas;
-- client-supplied visitor IDs cannot choose or rotate that identity.
BEGIN;
GRANT EXECUTE ON FUNCTION public.austa_record_listing_detail_view(text,uuid,uuid) TO anon;
GRANT EXECUTE ON FUNCTION public.austa_record_video_view(text,uuid,uuid) TO anon;
COMMIT;
