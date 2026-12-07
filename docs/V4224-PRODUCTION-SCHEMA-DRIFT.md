# V4.22.5 Production schema drift and release plan

**Read-only comparison date:** 2026-12-07. TEST project `xnhxneziasqthkhhntkv`; Production project `yafpnqcoyvoclmxdlxxc`. No Production writes or migrations were performed.

## Snapshot result

Compared `information_schema.columns`, base-table inventory, RLS flags, and `pg_policies` in both projects.

| Difference | Count | Classification |
|---|---:|---|
| Tables present only in TEST | 48 | Missing release migrations or private implementation tables; migrate only after dependency and data review |
| Tables present only in Production | 3 | Legacy social tables; keep during compatibility period, do not drop |
| Shared tables with a different column signature | 12 | One is column-order only (`profiles`); 11 have substantive column differences |
| **Material table-level differences** | **62** | 48 + 3 + 11. Raw signature comparison reports 63 when the `profiles` column-order difference is included. |

All listed relations had RLS enabled. The policies still differ on `auto_dealer_listings` (9 TEST / 8 Production), `marketplace_listings` (9 / 8), `profiles` (8 / 7), `rental_bookings` (1 / 0), `service_provider_listings` (10 / 8), and `vehicle_listings` (7 / 6). Policy text/role/command diffs must be reviewed from the migration definitions before release; equal RLS flags do not imply equivalent protection.

### TEST-only tables (47)

Private listing/event data: `austa_private.listing_conversations`, `listing_detail_metrics`, `listing_expiry_outbox`, `listing_messages`, `listing_price_history`, `listing_renewal_requests`, `listing_reports`, `listing_transition_grants`, `listing_video_comments`, `listing_video_likes`, `listing_video_views`, `listing_view_visitors`.

Private infrastructure/payment data: `austa_private.metric_identity_key`, `metric_rate_events`, `notification_outbox`, `payment_provider_events`, `payment_topup_intents`, `profile_avatar_paths`, `promotion_payment_intents`, `provider_wallet_ledger`, `provider_wallets`, `push_devices`, `saved_payment_tokens`, `service_commission_tariffs`, `service_financial_records`, `user_notifications`.

Public application data/views: `public.austa_public_listing_feed` (view), `auto_dealer`/`marketplace`/`vehicle`/`service_provider` lifecycle and poster columns, all `charging_*` company/station/connector/reservation/subscription tables, `provider_map_publications`, `rental_damage_reports`, `rental_evidence`, `rental_inspections`, `rental_signoffs`, `seller_profile_public_avatars`, `v355_map_publication_receipts`, and `vehicle_maintenance_reminders`.

The TEST-only table set consists of 26 `austa_private` tables and 22 public tables (48 total). The public additions are `charging_audit_log`, `charging_companies`, `charging_connectors`, `charging_devices`, `charging_notifications`, `charging_platform_settings`, `charging_reservations`, `charging_station_hours`, `charging_station_media`, `charging_stations`, `charging_subscription_events`, `charging_subscription_plans`, `charging_subscription_requests`, `charging_subscriptions`, `provider_map_publications`, `rental_damage_reports`, `rental_evidence`, `rental_inspections`, `rental_signoffs`, `seller_profile_public_avatars`, `v355_map_publication_receipts`, and `vehicle_maintenance_reminders`.

The TEST-only private relations are `listing_conversations`, `listing_detail_metrics`, `listing_expiry_outbox`, `listing_messages`, `listing_price_history`, `listing_renewal_requests`, `listing_reports`, `listing_transition_grants`, `listing_video_comments`, `listing_video_likes`, `listing_video_views`, `listing_view_visitors`, `metric_identity_key`, `metric_rate_events`, `notification_outbox`, `payment_provider_events`, `payment_topup_intents`, `profile_avatar_paths`, `promotion_payment_intents`, `provider_wallet_ledger`, `provider_wallets`, `push_devices`, `saved_payment_tokens`, `service_commission_tariffs`, `service_financial_records`, and `user_notifications`.

### Production-only legacy tables (3)

`public.listing_comments`, `public.listing_likes`, `public.listing_saves`. They are not drop candidates in this rollout. The current TEST social design uses listing-scoped private relations; an explicit compatibility/export decision is required before any retirement.

### Shared-table column drift (12)

TEST-added columns (Production needs forward migrations):

- `auto_dealer_listings`: `first_published_at`, `expires_at`.
- `auto_dealer_media`, `listing_media`, `marketplace_listing_media`, `service_provider_media`: `poster_path`.
- `marketplace_listings`, `service_provider_listings`: `first_published_at`, `expires_at`.
- `vehicle_listings`: `details`, `currency`, `first_published_at`, `expires_at`, `vin_public`.
- `service_orders`: `payment_method`, `payment_status`, `provider_stage`.
- `profiles`: the column order differs; the names and types match. This is not a schema migration requirement.
- `vehicle_service_records`: `mileage_km` is nullable in TEST and `NOT NULL` in Production. Do not relax Production's constraint automatically; test existing null rows and application semantics first.
- `rental_bookings`: the same columns exist, but TEST requires `listing_id`, pickup/return addresses, price snapshots and notes; `deposit_amount` has a zero default and `deposit_status` defaults to `not_collected`. Production currently has nullable legacy fields and `deposit_status` defaults to `not_required`. Backfill/constraint rollout requires a separate data preflight.

The Production-only `public.listing_comments`, `listing_likes`, and `listing_saves` retain their own independent schemas and are intentionally not mapped to current TEST private relations.

## Migration lineage and dependency order

Production's migration ledger currently contains only two entries (`20261112214724`, `20261112214726`), while TEST has the later project migrations through the V4.22.3 rental compatibility migration. This is migration-history drift as well as schema drift. Do **not** run a blind `db push` and do not mark versions repaired until each existing Production object is matched to a migration checksum and verified.

For the marketplace/public feed/lifecycle restoration, dependencies are:

1. Existing listing tables, media relations, and RLS policies verified against a Production backup.
2. `20261128121026_v4319_listing_lifecycle.sql` — lifecycle columns, backfill, indexes, policies and expiry routines.
3. `20261128140000_v4322_public_feed_cursor.sql` — `austa_public_listing_feed` and cursor pagination.
4. `20261128143000_v4322_rent_filter_authority.sql` (TEST ledger version `20261128134127`) — rent filter authority on the feed.
5. `20261128160000_v43271_public_listing_dto.sql` and `20261128170000_v43271_expired_promotion_order.sql` — safe public DTO and promotion ordering.
6. VIN public-consent and owner-private access migrations only after column grants and RLS are separately reviewed.
7. Remaining TEST-only domains (charging, notifications, maintenance, rental, wallet) in their committed timestamp order, each gated by table/column/policy/storage preflight and DB contracts.
8. After the V4.22.4 work-report migration and the V4.20 maintenance-history prerequisites are present and reconciled, review `20261207160000_v4225_service_order_history.sql` separately. It adds a nullable unique source-order reference and records only completed mechanic work against a vehicle owned by that order's customer. Production's currently non-null odometer column makes the migration preflight stop; do not weaken that constraint without a separate data review and owner decision.

Use migration filenames and committed SQL as the source of truth; the ledger versions shown by Supabase can differ from filenames because migrations were previously applied through a different workflow. Reconcile this before applying any batch.

## Active listing impact

Production currently has **7 active listings** across the public listing tables: 1 vehicle, 4 marketplace, and 2 auto-dealer listings. None of these tables currently has the `expires_at` lifecycle column. A read-only calculation using `coalesce(published_at, created_at) + 30 days` found **5 of the 7 would already be expired** if the lifecycle migration backfills the original publication dates unchanged: 1 vehicle, 2 marketplace, and 2 auto-dealer. The other 2 marketplace listings are inside the 30-day period. No IDs or personal information are included here.

Do not silently shift dates, extend listings, or deactivate those five. Before lifecycle release, the owner must decide how to handle those specific existing listings while preserving the 30-day policy. Until then, the lifecycle migration is not production-ready for execution.

## Backup, preflight, rollout, rollback

1. Obtain a provider-managed point-in-time backup/restore point and verify restore access. Export schema-only and table row counts for affected relations; do not export KYC documents, VINs, tokens, or credentials into this repository.
2. Snapshot the exact Production migration ledger, RLS policy definitions, grants, functions/views, and Storage bucket/policy metadata. Record checksums. Confirm the protected `rental-evidence` bucket does not already contain a conflicting object policy.
3. Restore that backup into an isolated clone. Apply the dependency chain one migration at a time, run DB contracts, service-role leak checks, RLS owner/other-user tests, listing feed pagination, and the 30-day expiry simulation. Compare row counts and listing IDs before/after without deleting anything.
4. Resolve migration-ledger drift explicitly. Avoid `migration repair` until a reviewed object-to-file/checksum map exists. Re-run schema comparison after each migration on the clone.
5. Schedule a low-traffic deployment window only after the five-listing owner decision and successful restore rehearsal. Apply reviewed migrations in order with no unrelated data cleanup.
6. Verify health, feed cursors, category filters, listing counts, owner edit rights, public DTO redaction, private VIN access, and Storage participant policies. Keep application rollback available.
7. For transactional DDL, roll back the transaction on failure. For committed/backfilled changes, prefer restoring the verified point-in-time backup or a separately reviewed forward-fix; do not drop columns/tables or reverse destructive data changes ad hoc. Preserve all listing/media rows.

### V4.22.5 service-history migration

- Production gate remains closed. The new migration has only been exercised in an isolated in-memory PostgreSQL contract test; it has not been applied to TEST or Production.
- Before applying it to any persistent TEST/Production project, first apply and verify the ordered work-report and maintenance prerequisites, then resolve whether the existing service-history odometer constraint must be changed. No automatic null-to-zero backfill is allowed.
- Take a verified backup and snapshot `vehicle_service_records`, `service_orders`, and their grants/RLS. Compare record counts and verify the unique source-order key has no legacy collision before rollout.
- The migration is transactional and additive. If the transaction fails, PostgreSQL rolls it back. After a committed rollout, the safe application rollback is to stop further order completions and use a separately reviewed forward fix; retain `source_service_order_id` and all generated history rows. Do not drop the column or delete history during rollback.
- Validate with a TEST mechanic order tied to that customer's existing vehicle, then verify the customer can read the single history row and another user cannot. Only then prepare a Production change request for separate owner approval.

**Production gate:** no migration has been applied. A separate owner approval is required after the backup rehearsal and the five-listing decision.
