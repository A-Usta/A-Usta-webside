# Production service recovery – 2026-12-15

Scope: only nearby services map, charging directory startup, and missing mobile parity for V4.29 public listing answers. Existing WEB question/answer implementation was left unchanged.

## Map
Observed production /assets/map/runtime-config.json 404. With owner's consent the existing austa-map-test Geoapify Worker was deployed (active version 8944600e) with exact https://a-usta.az origin, a narrow secret-free runtime-config route and unchanged global/per-peer quotas (240/120 per day). The exact Cloudflare route a-usta.az/assets/map/runtime-config.json was added; live origin still returned 404 after that change. Frontend fallback is restricted to this exact production origin and HTTP 404; existing GitHub Pages fallback and fail-closed handling are retained. Shared TEST and WEB gateway quota; no new provider account or key included. Worker route smoke tests and map config tests passed locally. Production map is not certified until application release and live test.

## Charging
Production project yafpnqcoyvoclmxdlxxc lacked the charging foundation. The combined migration named austa_production_charging_foundation_and_private_projection was applied after a transactional rollback verification. Source SQL: the nine 20261129 through 20261203 charging migrations, with the two private-schema usage grants removed and a restricted NOLOGIN/NOINHERIT/NOBYPASSRLS projection role and invoker/barrier public view. Exact applied SQL is recorded alongside this note as an audit artifact, NOT a replayable migration; reconcile remote migration history before applying any of the original charging migrations separately.
Verified: 14 charging tables with RLS, two private storage buckets, three active original plans, no real station rows, no anonymous access to private schema or raw company records; rollback-only fixtures demonstrated approved public results and rejected pending/over-quota records. Web charging page opens and displays the three plans; no simulated station persisted, no payment or subscription activation. Reservation push migration 20261208120000 was not applied because it also changes unrelated notification contracts. Its deployment and real charging station/payment workflows remain unverified.
Removed misleading TEST-only empty-state wording in frontend candidate.

## Listings
WEB includes 17 categories / 87 public questions. Mobile candidate uses matching catalog, encoding, validation, hydration and display; existing publication routes and base questions retained. Local 18 adapter/legacy checks passed; new regression tests cover cross-platform round trips and source integration. No APK built, no real listing modified. Full CI and device smoke are required before confirming release.
