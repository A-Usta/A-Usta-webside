-- V4.28: legacy client read compatibility views over the sanitized canonical DTO.
-- Missing/private fields in the original composite type are NULL, never taken from base rows.
BEGIN;
CREATE OR REPLACE VIEW public.austa_public_vehicle_listings
WITH (security_invoker=true,security_barrier=true) AS
SELECT (jsonb_populate_record(NULL::public.vehicle_listings,f.payload)).*
FROM public.austa_public_listing_feed f WHERE f.source='vehicle';
REVOKE ALL ON public.austa_public_vehicle_listings FROM PUBLIC,anon,authenticated;
GRANT SELECT ON public.austa_public_vehicle_listings TO anon,authenticated;
CREATE OR REPLACE VIEW public.austa_public_marketplace_listings
WITH (security_invoker=true,security_barrier=true) AS
SELECT (jsonb_populate_record(NULL::public.marketplace_listings,f.payload)).*
FROM public.austa_public_listing_feed f WHERE f.source='marketplace';
REVOKE ALL ON public.austa_public_marketplace_listings FROM PUBLIC,anon,authenticated;
GRANT SELECT ON public.austa_public_marketplace_listings TO anon,authenticated;
CREATE OR REPLACE VIEW public.austa_public_auto_dealer_listings
WITH (security_invoker=true,security_barrier=true) AS
SELECT (jsonb_populate_record(NULL::public.auto_dealer_listings,f.payload)).*
FROM public.austa_public_listing_feed f WHERE f.source='auto_dealer';
REVOKE ALL ON public.austa_public_auto_dealer_listings FROM PUBLIC,anon,authenticated;
GRANT SELECT ON public.austa_public_auto_dealer_listings TO anon,authenticated;
CREATE OR REPLACE VIEW public.austa_public_service_provider_listings
WITH (security_invoker=true,security_barrier=true) AS
SELECT (jsonb_populate_record(NULL::public.service_provider_listings,f.payload)).*
FROM public.austa_public_listing_feed f WHERE f.source='service_provider';
REVOKE ALL ON public.austa_public_service_provider_listings FROM PUBLIC,anon,authenticated;
GRANT SELECT ON public.austa_public_service_provider_listings TO anon,authenticated;
COMMIT;
