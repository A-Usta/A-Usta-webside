-- V4.62: measured missing indexes from A-USTA-TEST schema audit.
-- No grants, policies, functions, data backfill, or visibility changes.
-- Apply during a low-write period; normal CREATE INDEX may block writers.
BEGIN;
SET LOCAL lock_timeout = '3s';
SET LOCAL statement_timeout = '120s';
CREATE INDEX IF NOT EXISTS v462_dealer_media_listing_order
  ON public.auto_dealer_media (listing_id, sort_order, created_at);
CREATE INDEX IF NOT EXISTS v462_provider_media_listing_order
  ON public.service_provider_media (listing_id, sort_order, created_at);
CREATE INDEX IF NOT EXISTS v462_vehicle_video_recent
  ON public.listing_media (created_at DESC, id DESC) WHERE media_type = 'video';
CREATE INDEX IF NOT EXISTS v462_dealer_video_recent
  ON public.auto_dealer_media (created_at DESC, id DESC) WHERE media_type = 'video';
COMMIT;
