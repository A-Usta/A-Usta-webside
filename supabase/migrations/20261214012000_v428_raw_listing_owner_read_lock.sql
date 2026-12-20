-- V4.28: after public client reads use safe projections, restrict raw listing rows to their owners.
-- Keep the media routes functional by checking the safe public feed rather than the raw parent table.
BEGIN;
CREATE POLICY v428_public_media_from_feed ON public.listing_media
FOR SELECT TO anon,authenticated USING (
 EXISTS (SELECT 1 FROM public.austa_public_listing_feed f
  WHERE f.source='vehicle' AND f.id=listing_media.listing_id AND f.owner_id=listing_media.owner_id)
);
CREATE POLICY v428_safe_media_read_guard ON public.listing_media AS RESTRICTIVE
FOR SELECT TO anon,authenticated USING (
 owner_id=(SELECT auth.uid()) OR EXISTS(SELECT 1 FROM public.austa_public_listing_feed f
  WHERE f.source='vehicle' AND f.id=listing_media.listing_id AND f.owner_id=listing_media.owner_id)
);
CREATE POLICY v428_public_media_from_feed ON public.marketplace_listing_media
FOR SELECT TO anon,authenticated USING (
 EXISTS (SELECT 1 FROM public.austa_public_listing_feed f
  WHERE f.source='marketplace' AND f.id=marketplace_listing_media.listing_id AND f.owner_id=marketplace_listing_media.owner_id)
);
CREATE POLICY v428_safe_media_read_guard ON public.marketplace_listing_media AS RESTRICTIVE
FOR SELECT TO anon,authenticated USING (
 owner_id=(SELECT auth.uid()) OR EXISTS(SELECT 1 FROM public.austa_public_listing_feed f
  WHERE f.source='marketplace' AND f.id=marketplace_listing_media.listing_id AND f.owner_id=marketplace_listing_media.owner_id)
);
CREATE POLICY v428_public_media_from_feed ON public.auto_dealer_media
FOR SELECT TO anon,authenticated USING (
 EXISTS (SELECT 1 FROM public.austa_public_listing_feed f
  WHERE f.source='auto_dealer' AND f.id=auto_dealer_media.listing_id AND f.owner_id=auto_dealer_media.owner_id)
);
CREATE POLICY v428_safe_media_read_guard ON public.auto_dealer_media AS RESTRICTIVE
FOR SELECT TO anon,authenticated USING (
 owner_id=(SELECT auth.uid()) OR EXISTS(SELECT 1 FROM public.austa_public_listing_feed f
  WHERE f.source='auto_dealer' AND f.id=auto_dealer_media.listing_id AND f.owner_id=auto_dealer_media.owner_id)
);
CREATE POLICY v428_public_listing_storage_from_feed ON storage.objects
FOR SELECT TO anon,authenticated USING (
 (bucket_id='listing-media' AND EXISTS (SELECT 1 FROM public.listing_media m JOIN public.austa_public_listing_feed f ON f.id=m.listing_id AND f.source='vehicle' AND f.owner_id=m.owner_id WHERE (m.storage_path=objects.name OR (m.media_type='video' AND m.poster_path=objects.name)) AND split_part(objects.name,'/',1)=m.owner_id::text AND split_part(objects.name,'/',2)=m.listing_id::text))
 OR (bucket_id='marketplace-media' AND EXISTS (SELECT 1 FROM public.marketplace_listing_media m JOIN public.austa_public_listing_feed f ON f.id=m.listing_id AND f.source='marketplace' AND f.owner_id=m.owner_id WHERE (m.storage_path=objects.name OR (m.media_type='video' AND m.poster_path=objects.name)) AND split_part(objects.name,'/',1)=m.owner_id::text AND split_part(objects.name,'/',2)=m.listing_id::text))
 OR (bucket_id='auto-dealer-media' AND EXISTS (SELECT 1 FROM public.auto_dealer_media m JOIN public.austa_public_listing_feed f ON f.id=m.listing_id AND f.source='auto_dealer' AND f.owner_id=m.owner_id WHERE (m.storage_path=objects.name OR (m.media_type='video' AND m.poster_path=objects.name)) AND split_part(objects.name,'/',1)=m.owner_id::text AND split_part(objects.name,'/',2)=m.listing_id::text))
);
CREATE POLICY v428_listing_storage_reference_guard ON storage.objects AS RESTRICTIVE
FOR SELECT TO anon,authenticated USING (
 bucket_id NOT IN ('listing-media','marketplace-media','auto-dealer-media')
 OR split_part(name,'/',1)=(SELECT auth.uid())::text
 OR (bucket_id='listing-media' AND EXISTS (SELECT 1 FROM public.listing_media m JOIN public.austa_public_listing_feed f ON f.id=m.listing_id AND f.source='vehicle' AND f.owner_id=m.owner_id WHERE (m.storage_path=objects.name OR (m.media_type='video' AND m.poster_path=objects.name)) AND split_part(objects.name,'/',1)=m.owner_id::text AND split_part(objects.name,'/',2)=m.listing_id::text))
 OR (bucket_id='marketplace-media' AND EXISTS (SELECT 1 FROM public.marketplace_listing_media m JOIN public.austa_public_listing_feed f ON f.id=m.listing_id AND f.source='marketplace' AND f.owner_id=m.owner_id WHERE (m.storage_path=objects.name OR (m.media_type='video' AND m.poster_path=objects.name)) AND split_part(objects.name,'/',1)=m.owner_id::text AND split_part(objects.name,'/',2)=m.listing_id::text))
 OR (bucket_id='auto-dealer-media' AND EXISTS (SELECT 1 FROM public.auto_dealer_media m JOIN public.austa_public_listing_feed f ON f.id=m.listing_id AND f.source='auto_dealer' AND f.owner_id=m.owner_id WHERE (m.storage_path=objects.name OR (m.media_type='video' AND m.poster_path=objects.name)) AND split_part(objects.name,'/',1)=m.owner_id::text AND split_part(objects.name,'/',2)=m.listing_id::text))
);
CREATE POLICY v428_raw_listing_owner_only ON public.vehicle_listings AS RESTRICTIVE
FOR SELECT TO anon,authenticated USING (owner_id=(SELECT auth.uid()));
CREATE POLICY v428_raw_listing_owner_only ON public.marketplace_listings AS RESTRICTIVE
FOR SELECT TO anon,authenticated USING (owner_id=(SELECT auth.uid()));
CREATE POLICY v428_raw_listing_owner_only ON public.auto_dealer_listings AS RESTRICTIVE
FOR SELECT TO anon,authenticated USING (owner_id=(SELECT auth.uid()));
CREATE POLICY v428_raw_listing_owner_only ON public.service_provider_listings AS RESTRICTIVE
FOR SELECT TO anon,authenticated USING (owner_id=(SELECT auth.uid()));

-- No browser role may inherit the dedicated no-login view role.
DO $guard$ BEGIN
 IF pg_has_role('anon','austa_public_feed_reader','MEMBER') OR pg_has_role('authenticated','austa_public_feed_reader','MEMBER') THEN
  RAISE EXCEPTION 'Unsafe feed reader membership'; END IF;
END $guard$;
COMMIT;
