# V4.22.4 legacy PR/function inventory

Read against the currently open PR records and changed-file lists on 2026-12-07. This is a function-level disposition; old PRs are not merged wholesale.

| PR | Historical scope / changed files | Current disposition |
|---|---|---|
| #22 | Backend package start path (`backend/a-usta56/package.json`) | Legacy Railway deployment detail. Current Render/runtime start path is controlled by current backend package/workflow; no old deploy command copied. |
| #42 | No changed files returned by GitHub file listing; body only describes env configuration | No code delta to recover. Production/TEST secrets remain environment-managed. |
| #43 | `backend/a-usta56/src/config/server.ts` | Current server config contains CORS/Helmet/health/readiness and registered auth/service routes; do not replace current config with this historical snapshot. |
| #44 | `backend/a-usta56/src/config/supabase.ts` | Current TEST/Production client config is retained. No historical credential value or client module copied. |
| #56 | Prior backend v1 SQL, storage policies/config and route file | Rental domain is already adapted in PR #340 commit `c9a0dce` and the two V4.22.3 migrations. Old schema/route system is not merged. Rental tables/RPCs and private evidence are covered by current participant-scoped RLS and the new WEB/MOBILE UI. |
| #106 | `index.html` marketplace/search/media/video rail | Category/feed/search/filter and multi-media features are in the current marketplace implementation. Historical monolithic HTML not copied. Current 85-listing real E2E remains blocked until approved fixtures are supplied. |
| #154 | `index.html` real HOME video preview | Current home video flow uses current listing IDs and protected media flow where configured; the old fallback/demo path is not used as evidence of real live data. |
| #159 | `index.html` hide legacy car panel | Current homepage keeps the approved category/video layout; no broad selector or renderer from the legacy PR is reintroduced. |
| #226 | `index.html` social UI actions | PR explicitly stored likes/saves locally and comments in UI only. Those are not valid server persistence; current database/secure flow is retained. No localStorage behavior copied as a substitute for synced social actions. |
| #320 | `mobile/package-lock.json`: `cross-spawn` 7.0.6 → 7.1.2 | Applied the exact lockfile-only security update in this PR. The declared `^7.0.6` range is unchanged. |
| #321 | `mobile/package-lock.json`: `node-forge` 1.4.3 → 1.4.4 | Applied the exact lockfile-only security update in this PR. The declared `^1.4.0` range is unchanged. |

GitHub currently reports PRs #22, #42, #43, #44, #56, #106, #154, #159, #226, #320 and #321 as open. #320/#321 contribute only the two reviewed lockfile updates above; all other PRs stay separate. Source commit/file identity for PR #56 was supplied in the V4.22.3 task; current rental migration hashes and history are in the PR branch.

## Service price estimate and tariff readiness

The current service-order request supports optional `estimated_price_min`/`estimated_price_max` and `price_status`; the customer form allows user input. No mechanic labour/parts rate table or verified tariff source was found. `austa_private.service_commission_tariffs` is a wallet/commission percentage table and is not a mechanic repair-price catalogue. Therefore the application currently cannot produce a trustworthy automatic mechanic estimate. Do not show a computed amount until an approved tariff source exists.

### Safe tariff catalogue design to implement after rates are supplied

- Private server-owned `austa_private.mechanic_service_rate_cards`: service key, vehicle make/model/year/fuel selectors, labour-minutes/range and optional part references, currency/minor-unit prices, source/provider, source URL/reference, verified-by/verified-at, valid-from/to, status, and immutable revision.
- No seeded rows, default price, or public client write. RLS enabled; all table privileges revoked from `anon`/`authenticated`; access through a server route using the existing authenticated service-order ownership checks.
- Admin mutations require the repository's established trusted admin mechanism. No admin endpoint or role claim is fabricated in this change. Every rate publication must have a cited owner-approved source, audit record, effective date and review.
- Estimate result stores rule/revision IDs, input vehicle/service keys, lower/upper amount and currency on the order; if no active exact/fallback rate is verified, return `price_status='unknown'` and explain that the provider must quote. No guessed tariff fallback.

**Gate:** exact tariff values/source and the approved admin actor are not available in this workspace; no price catalogue migration, rate or fake estimate has been added. This is a deliberate blocker, not a claimed implementation PASS.
