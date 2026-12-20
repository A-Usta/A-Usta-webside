# A-USTA Production security checkpoint — 2026-12-15

Production Supabase project: yafpnqcoyvoclmxdlxxc. Scope: targeted, verified DDL only; no user-row changes, no TEST mutation, no billing, no application deployment. This document records the actual three migrations in Supabase's Production migration history. It is not a fresh-bootstrap migration and must not be executed a second time against Production. Reconcile the existing staged Production migration history with repository migrations before automatic replay in any environment.

## Results

| Advisor check | Before | After |
|---|---:|---:|
| Public SECURITY DEFINER views | 2 | 0 |
| Anonymous-executable SECURITY DEFINER functions | 14 | 10 |
| Authenticated-executable SECURITY DEFINER functions | 50 | 44 |

- All 31 public tables have RLS enabled; raw-listing owner-only restrictive policies retained.
- Phase 1 transactional rollback preflight: 11 existing profiles, provider service authorization before/after parity, owner VIN-return equality and synthetic nonowner denial; no non-null VIN currently exists in Production, so a non-null VIN positive fixture still needs controlled testing. Event-trigger RLS was verified by a temporary rollback-only table; automatic RLS enabled, direct EXECUTE denied to anon/auth. No test row persisted.
- Phase 2 transactional rollback preflight: 13 role/session comparisons, byte-equivalent JSON hashes and counts for both public views, 2 guest feed rows, 1 owner-visible provider row, 0 raw rows for anon. Public views invoker, non-exposed austa_projection contains limited no-login/non-BYPASSRLS projection roles. Client roles cannot access the schema directly. Existing active/unexpired filtering, masked fields, grants and view OIDs preserved. No public-eligible service provider currently exists, so positive public-provider test is still outstanding.
- Phase 3 transactional rollback preflight: 13 role/session comparisons on provider storage, avatar storage, provider media, feed and provider visibility; exact helper ACLs and OIDs kept, removed three public RPC endpoints used solely by policies/views in reviewed repo (no app use was located). Both Storage buckets had zero objects, so positive-media live test remains outstanding. Post-commit guest feed still returned two rows without raw provider access.
- Advisor re-run verified 0 critical view findings; remaining role-scoped public and authenticated functions mediate private data/controlled mutations. Do not blanket-revoke or change them simply to silence lint. Review each caller/guard and test on representative fixtures. 10 public flags overlap 44 authenticated flags; do not sum as unique vulnerabilities.
- Five admin-only seller/KYC RPCs tested under an existing non-admin authenticated session, using a nonexistent target in a rollback-only transaction: 5/5 rejected explicitly with 'Admin icazəsi yoxdur.' No data changes.
- Privacy PR #371 separate; retain 5/5 CI merge gate.

## Actual Production migration history (applied)

### 20261215142427 — austa_security_invoker_and_event_trigger_acl

```sql
SET LOCAL lock_timeout = '2s';
ALTER FUNCTION public.austa_get_owned_vehicle_listing_vin(uuid) SECURITY INVOKER;
ALTER FUNCTION public.can_manage_provider_service(uuid,text) SECURITY INVOKER;
REVOKE EXECUTE ON FUNCTION public.rls_auto_enable() FROM PUBLIC, anon, authenticated;
```

### 20261215142635 — austa_public_projection_security_invoker_boundary

```sql
SET LOCAL lock_timeout='2s';
SET LOCAL search_path=pg_catalog,public,pg_temp;
CREATE SCHEMA austa_projection AUTHORIZATION postgres;
REVOKE ALL ON SCHEMA austa_projection FROM PUBLIC,anon,authenticated;
CREATE ROLE austa_provider_projection_reader NOLOGIN NOINHERIT NOBYPASSRLS NOSUPERUSER NOCREATEDB NOCREATEROLE NOREPLICATION;
GRANT austa_provider_projection_reader TO postgres;
GRANT USAGE ON SCHEMA public,auth TO austa_provider_projection_reader;
GRANT EXECUTE ON FUNCTION auth.uid() TO austa_provider_projection_reader;
GRANT EXECUTE ON FUNCTION public.v355_provider_public_visible(uuid) TO austa_provider_projection_reader;
GRANT SELECT (id,owner_id,provider_type,status,title,name,phone,message_contact,specialty,services,about,experience,working_hours,region,district,address,latitude,longitude,rating,reviews_count,promotion_type,promotion_started_at,promotion_until,last_boosted_at,created_at,updated_at,published_at,details,seller_profile_id) ON public.service_provider_listings TO austa_provider_projection_reader;
GRANT SELECT (enabled,consent,consent_at,public_phone,public_area,location_kind,public_address,latitude,longitude,listing_id,consenting_owner,consent_version) ON public.provider_map_publications TO austa_provider_projection_reader;
CREATE POLICY austa_projection_provider_visible ON public.service_provider_listings FOR SELECT TO austa_provider_projection_reader USING (owner_id=(SELECT auth.uid()) OR public.v355_provider_public_visible(id));
CREATE POLICY austa_projection_map_visible ON public.provider_map_publications FOR SELECT TO austa_provider_projection_reader USING (consenting_owner=(SELECT auth.uid()) OR public.v355_provider_public_visible(listing_id));
GRANT USAGE,CREATE ON SCHEMA austa_projection TO austa_provider_projection_reader,austa_public_feed_reader;
CREATE VIEW austa_projection.provider_listings WITH (security_barrier=true, security_invoker=false) AS  SELECT l.id,
        CASE
            WHEN l.owner_id = auth.uid() THEN l.owner_id
            ELSE NULL::uuid
        END AS owner_id,
    l.provider_type,
    l.status,
    l.title,
    l.name,
        CASE
            WHEN l.owner_id = auth.uid() THEN l.phone
            WHEN m.enabled AND m.consent AND m.consent_at IS NOT NULL THEN m.public_phone
            ELSE NULL::text
        END AS phone,
        CASE
            WHEN l.owner_id = auth.uid() THEN l.message_contact
            ELSE NULL::text
        END AS message_contact,
    l.specialty,
    l.services,
    l.about,
    l.experience,
    l.working_hours,
        CASE
            WHEN l.owner_id = auth.uid() THEN l.region
            WHEN m.enabled AND m.consent AND m.consent_at IS NOT NULL THEN m.public_area
            ELSE NULL::text
        END AS region,
        CASE
            WHEN l.owner_id = auth.uid() THEN l.district
            ELSE NULL::text
        END AS district,
        CASE
            WHEN l.owner_id = auth.uid() THEN l.address
            WHEN m.enabled AND m.consent AND m.consent_at IS NOT NULL AND m.location_kind = 'business'::text THEN m.public_address
            ELSE NULL::text
        END AS address,
        CASE
            WHEN l.owner_id = auth.uid() THEN l.latitude
            WHEN m.enabled AND m.consent AND m.consent_at IS NOT NULL AND m.location_kind = 'business'::text THEN m.latitude
            ELSE NULL::double precision
        END AS latitude,
        CASE
            WHEN l.owner_id = auth.uid() THEN l.longitude
            WHEN m.enabled AND m.consent AND m.consent_at IS NOT NULL AND m.location_kind = 'business'::text THEN m.longitude
            ELSE NULL::double precision
        END AS longitude,
    l.rating,
    l.reviews_count,
    l.promotion_type,
    l.promotion_started_at,
    l.promotion_until,
    l.last_boosted_at,
    l.created_at,
    l.updated_at,
    l.published_at,
        CASE
            WHEN l.owner_id = auth.uid() THEN l.details
            ELSE jsonb_strip_nulls(jsonb_build_object('brands',
            CASE
                WHEN jsonb_typeof(l.details -> 'brands'::text) = ANY (ARRAY['string'::text, 'number'::text, 'boolean'::text]) THEN l.details -> 'brands'::text
                ELSE NULL::jsonb
            END, 'price_policy',
            CASE
                WHEN jsonb_typeof(l.details -> 'price_policy'::text) = ANY (ARRAY['string'::text, 'number'::text, 'boolean'::text]) THEN l.details -> 'price_policy'::text
                ELSE NULL::jsonb
            END))
        END AS details,
    l.seller_profile_id
   FROM service_provider_listings l
     LEFT JOIN provider_map_publications m ON m.listing_id = l.id AND m.consenting_owner = l.owner_id AND m.consent_version = 'v355-1'::text
  WHERE l.owner_id = auth.uid() OR v355_provider_public_visible(l.id);
ALTER VIEW austa_projection.provider_listings OWNER TO austa_provider_projection_reader;
REVOKE ALL ON austa_projection.provider_listings FROM PUBLIC,anon,authenticated,austa_public_feed_reader;
GRANT SELECT ON austa_projection.provider_listings TO anon,authenticated;
GRANT SELECT (id,owner_id,provider_type,status,title,name,phone,specialty,services,about,experience,working_hours,region,district,rating,reviews_count,promotion_type,promotion_started_at,promotion_until,last_boosted_at,created_at,updated_at,published_at,details,seller_profile_id) ON austa_projection.provider_listings TO austa_public_feed_reader;
CREATE OR REPLACE VIEW public.public_service_provider_listings WITH (security_barrier=true, security_invoker=true) AS SELECT * FROM austa_projection.provider_listings;
CREATE VIEW austa_projection.listing_feed WITH (security_barrier=true, security_invoker=false) AS  SELECT 'vehicle'::text AS source,
        CASE
            WHEN l.listing_type = 'rent'::text THEN 'rent'::text
            ELSE 'cars'::text
        END AS category,
    l.id,
    l.owner_id,
    l.status,
    l.created_at,
    l.published_at,
    l.updated_at,
    l.expires_at,
    l.promotion_type,
    l.promotion_started_at,
    l.promotion_until,
    l.last_boosted_at,
        CASE
            WHEN l.promotion_type = 'premium'::text AND l.promotion_started_at <= statement_timestamp() AND l.promotion_until > statement_timestamp() THEN 0
            WHEN l.promotion_type = 'vip'::text AND l.promotion_started_at <= statement_timestamp() AND l.promotion_until > statement_timestamp() THEN 1
            WHEN (l.promotion_type = ANY (ARRAY['top'::text, 'standard'::text])) AND l.promotion_started_at <= statement_timestamp() AND l.promotion_until > statement_timestamp() AND l.last_boosted_at IS NOT NULL THEN 2
            ELSE 3
        END AS sort_bucket,
    austa_listing_effective_sort_at(l.promotion_type, l.promotion_started_at, l.promotion_until, l.last_boosted_at, l.published_at, l.created_at) AS sort_at,
    jsonb_strip_nulls(jsonb_build_object('id', l.id, 'owner_id', l.owner_id, 'listing_type', l.listing_type, 'status', l.status, 'brand', l.brand, 'model', l.model, 'year', l.year, 'mileage', l.mileage, 'body_type', l.body_type, 'fuel_type', l.fuel_type, 'transmission', l.transmission, 'engine', l.engine, 'color', l.color, 'price', l.price, 'daily_price', l.daily_price, 'deposit', l.deposit, 'currency', l.currency, 'region', l.region, 'district', l.district, 'description', l.description, 'phone', l.phone, 'contact_name', l.contact_name, 'vin_available', l.vin_public AND l.listing_type = 'sale'::text AND austa_public_consented_vehicle_vin(l.id) IS NOT NULL, 'vin', austa_public_consented_vehicle_vin(l.id), 'has_video', l.has_video, 'promotion_type', l.promotion_type, 'promotion_started_at', l.promotion_started_at, 'promotion_until', l.promotion_until, 'last_boosted_at', l.last_boosted_at, 'created_at', l.created_at, 'updated_at', l.updated_at, 'published_at', l.published_at, 'expires_at', l.expires_at, 'engine_volume', l.engine_volume, 'horsepower', l.horsepower, 'drivetrain', l.drivetrain, 'vehicle_condition', l.vehicle_condition, 'seats', l.seats, 'damage_condition', l.damage_condition, 'market', l.market, 'barter_available', l.barter_available, 'credit_available', l.credit_available, 'seller_profile_id', l.seller_profile_id, 'rental_type', l.rental_type, 'details', austa_vehicle_public_details(l.details, l.listing_type))) AS payload
   FROM vehicle_listings l
  WHERE l.status = 'active'::text AND l.expires_at > statement_timestamp()
UNION ALL
 SELECT 'marketplace'::text AS source,
    l.category,
    l.id,
    l.owner_id,
    l.status,
    l.created_at,
    l.published_at,
    l.updated_at,
    l.expires_at,
    l.promotion_type,
    l.promotion_started_at,
    l.promotion_until,
    l.last_boosted_at,
        CASE
            WHEN l.promotion_type = 'premium'::text AND l.promotion_started_at <= statement_timestamp() AND l.promotion_until > statement_timestamp() THEN 0
            WHEN l.promotion_type = 'vip'::text AND l.promotion_started_at <= statement_timestamp() AND l.promotion_until > statement_timestamp() THEN 1
            WHEN (l.promotion_type = ANY (ARRAY['top'::text, 'standard'::text])) AND l.promotion_started_at <= statement_timestamp() AND l.promotion_until > statement_timestamp() AND l.last_boosted_at IS NOT NULL THEN 2
            ELSE 3
        END AS sort_bucket,
    austa_listing_effective_sort_at(l.promotion_type, l.promotion_started_at, l.promotion_until, l.last_boosted_at, l.published_at, l.created_at) AS sort_at,
    jsonb_strip_nulls(jsonb_build_object('id', l.id, 'owner_id', l.owner_id, 'category', l.category, 'status', l.status, 'title', l.title, 'description', l.description, 'price', l.price, 'currency', l.currency, 'brand', l.brand, 'model', l.model, 'year', l.year, 'condition', l.condition, 'region', l.region, 'district', l.district, 'phone', l.phone, 'has_video', l.has_video, 'promotion_type', l.promotion_type, 'promotion_started_at', l.promotion_started_at, 'promotion_until', l.promotion_until, 'last_boosted_at', l.last_boosted_at, 'created_at', l.created_at, 'updated_at', l.updated_at, 'published_at', l.published_at, 'expires_at', l.expires_at, 'seller_profile_id', l.seller_profile_id, 'details', austa_v428_safe_listing_details(l.details, l.category))) AS payload
   FROM marketplace_listings l
  WHERE l.status = 'active'::text AND l.expires_at > statement_timestamp()
UNION ALL
 SELECT 'auto_dealer'::text AS source,
    'dealer'::text AS category,
    l.id,
    l.owner_id,
    l.status,
    l.created_at,
    l.published_at,
    l.updated_at,
    l.expires_at,
    l.promotion_type,
    l.promotion_started_at,
    l.promotion_until,
    l.last_boosted_at,
        CASE
            WHEN l.promotion_type = 'premium'::text AND l.promotion_started_at <= statement_timestamp() AND l.promotion_until > statement_timestamp() THEN 0
            WHEN l.promotion_type = 'vip'::text AND l.promotion_started_at <= statement_timestamp() AND l.promotion_until > statement_timestamp() THEN 1
            WHEN (l.promotion_type = ANY (ARRAY['top'::text, 'standard'::text])) AND l.promotion_started_at <= statement_timestamp() AND l.promotion_until > statement_timestamp() AND l.last_boosted_at IS NOT NULL THEN 2
            ELSE 3
        END AS sort_bucket,
    austa_listing_effective_sort_at(l.promotion_type, l.promotion_started_at, l.promotion_until, l.last_boosted_at, l.published_at, l.created_at) AS sort_at,
    jsonb_strip_nulls(jsonb_build_object('id', l.id, 'owner_id', l.owner_id, 'status', l.status, 'dealer_name', l.dealer_name, 'contact_name', l.contact_name, 'phone', l.phone, 'message_contact', l.message_contact, 'region', l.region, 'district', l.district, 'working_hours', l.working_hours, 'brands', l.brands, 'vehicle_condition', l.vehicle_condition, 'credit_available', l.credit_available, 'leasing_available', l.leasing_available, 'barter_available', l.barter_available, 'delivery_available', l.delivery_available, 'about', l.about, 'details', austa_v428_safe_listing_details(l.details, 'dealer'::text), 'promotion_type', l.promotion_type, 'promotion_started_at', l.promotion_started_at, 'promotion_until', l.promotion_until, 'last_boosted_at', l.last_boosted_at, 'created_at', l.created_at, 'updated_at', l.updated_at, 'published_at', l.published_at, 'expires_at', l.expires_at, 'seller_profile_id', l.seller_profile_id)) AS payload
   FROM auto_dealer_listings l
  WHERE l.status = 'active'::text AND l.expires_at > statement_timestamp()
UNION ALL
 SELECT 'service_provider'::text AS source,
        CASE
            WHEN p.provider_type = 'usta'::text THEN 'usta'::text
            ELSE COALESCE(p.details ->> 'service_category'::text, 'service'::text)
        END AS category,
    p.id,
    p.owner_id,
    p.status,
    p.created_at,
    p.published_at,
    p.updated_at,
    COALESCE(p.published_at, p.created_at) + '30 days'::interval AS expires_at,
    p.promotion_type,
    p.promotion_started_at,
    p.promotion_until,
    p.last_boosted_at,
        CASE
            WHEN p.promotion_type = 'premium'::text AND p.promotion_started_at <= statement_timestamp() AND p.promotion_until > statement_timestamp() THEN 0
            WHEN p.promotion_type = 'vip'::text AND p.promotion_started_at <= statement_timestamp() AND p.promotion_until > statement_timestamp() THEN 1
            WHEN (p.promotion_type = ANY (ARRAY['top'::text, 'standard'::text])) AND p.promotion_started_at <= statement_timestamp() AND p.promotion_until > statement_timestamp() AND p.last_boosted_at IS NOT NULL THEN 2
            ELSE 3
        END AS sort_bucket,
    austa_listing_effective_sort_at(p.promotion_type, p.promotion_started_at, p.promotion_until, p.last_boosted_at, p.published_at, p.created_at) AS sort_at,
    jsonb_strip_nulls(jsonb_build_object('id', p.id, 'owner_id', p.owner_id, 'provider_type', p.provider_type, 'status', p.status, 'title', p.title, 'name', p.name, 'phone', p.phone, 'specialty', p.specialty, 'services', p.services, 'about', p.about, 'experience', p.experience, 'working_hours', p.working_hours, 'region', p.region, 'district', p.district, 'rating', p.rating, 'reviews_count', p.reviews_count, 'promotion_type', p.promotion_type, 'promotion_started_at', p.promotion_started_at, 'promotion_until', p.promotion_until, 'last_boosted_at', p.last_boosted_at, 'created_at', p.created_at, 'updated_at', p.updated_at, 'published_at', p.published_at, 'details', austa_v428_safe_listing_details(p.details,
        CASE
            WHEN p.provider_type = 'usta'::text THEN 'usta'::text
            ELSE COALESCE(p.details ->> 'service_category'::text, 'service'::text)
        END), 'seller_profile_id', p.seller_profile_id)) AS payload
   FROM public_service_provider_listings p
  WHERE p.status = 'active'::text AND (COALESCE(p.published_at, p.created_at) + '30 days'::interval) > statement_timestamp() AND v355_provider_public_visible(p.id);
ALTER VIEW austa_projection.listing_feed OWNER TO austa_public_feed_reader;
REVOKE ALL ON austa_projection.listing_feed FROM PUBLIC,anon,authenticated;
GRANT SELECT ON austa_projection.listing_feed TO anon,authenticated;
CREATE OR REPLACE VIEW public.austa_public_listing_feed WITH (security_barrier=true, security_invoker=true) AS SELECT * FROM austa_projection.listing_feed;
REVOKE CREATE ON SCHEMA austa_projection FROM austa_provider_projection_reader,austa_public_feed_reader;
```

### 20261215142925 — austa_internalize_visibility_policy_helpers

```sql
SET LOCAL lock_timeout='2s';
ALTER FUNCTION public.austa_public_seller_avatar_visible(text) SET SCHEMA austa_projection;
ALTER FUNCTION public.v355_provider_public_visible(uuid) SET SCHEMA austa_projection;
ALTER FUNCTION public.v355_provider_media_visible(text) SET SCHEMA austa_projection;
CREATE OR REPLACE FUNCTION austa_projection.v355_provider_media_visible(p_name text)
 RETURNS boolean
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
 SELECT p_name !~ '[[:cntrl:]]'
 AND p_name ~ '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/[A-Za-z0-9_-][A-Za-z0-9._-]*$'
 AND EXISTS(
   SELECT 1 FROM public.service_provider_listings l
   WHERE l.id::text=split_part(p_name,'/',2)
     AND l.owner_id::text=split_part(p_name,'/',1)
     AND (
       l.owner_id=auth.uid()
       OR (
         austa_projection.v355_provider_public_visible(l.id)
         AND EXISTS(
           SELECT 1 FROM public.service_provider_media m
           WHERE m.listing_id=l.id AND m.owner_id=l.owner_id
             AND (m.storage_path=p_name OR (m.media_type='video' AND m.poster_path=p_name))
         )
       )
     )
 );
$function$;
NOTIFY pgrst, 'reload schema';
```

## Rollback policy

Do not drop the projection schema/roles or blindly restore old grants; first inspect all dependencies and current version. If rollback is required, preserve original public view names, OIDs, ACLs, active/expired filters and security barriers while restoring the exact reviewed definitions from pre-change catalog. Move helpers back only in an explicit rollback migration and repair the media helper's schema-qualified reference. The automated RLS event trigger must remain enabled. Re-run role parity and Advisor afterward. No production data restoration/deletion is needed for these DDL changes.
