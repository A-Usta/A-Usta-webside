# A-USTA ultra performance & security — WEB + MOBILE
All stages are cumulative. Preserve design, all 17 categories, publication, user
isolation, service and payment behavior. Never delete TEST data or weaken RLS.
Production only after final approval and verified TEST/CI results.

| Stage | Scope | State |
|---|---|---|
| Baseline / PR #408 | audit, batch signing, four targeted read indexes, public badge cache, parallel checks | merged; hosted index/measurement verification still required |
| 1 / PR #409 | PostGIS GiST private provider candidate search | merged, isolated CI passed; hosted TEST extension/plan/ACL verification pending; progressive 5 km radius, rating and road ETA policy still separate (do not change existing service eligibility silently) |
| 2a / V4.64 | keyset pagination: WEB seller and dealer video discovery, MOBILE vehicle/dealer video discovery; test raw-page and tied timestamps | this change, no DB grants/DDL. WEB vehicle inline video discovery still uses offset; follow-up required |
| 2b | GIN, B-tree and query-plan optimization | audit: raw details GIN exists for marketplace, dealer and service listings in TEST; JSON text ILIKE on public DTO is not accelerated by those indexes; use EXPLAIN and appropriate operator/index rather than duplicate indexes |
| 3 | bounded smart LRU / request coalescing / invalidation | public-only allowlist, TTL, capacity; no shared cache of account, balance, payment, GPS, documents or signed URLs |
| 4 | parallel independent queries, connection pooling | bounded concurrency, backpressure, timeouts; validate pooler compatibility and monitor pool wait before changing settings |
| 5 | WEB | split code, lazy load, responsive WebP/AVIF derivatives, preload only critical content, optimize CDN and cache headers for public assets, avoid duplicate requests |
| 6 | MOBILE | confirm Hermes/native navigation, virtualized lists, image memory/disk cache and limits, background prefetch, adaptive video streaming, release-build FPS/cold launch measurements |
| 7 | layered security | RLS/ACL, ownership, rate limit, auth, idempotent server-verified payments, private location/media, realtime scoped subscriptions, backups, rollback and monitoring |
| 8 | staged load | isolated and bounded TEST workloads, 100/500/1,000/10,000 concurrent users only when capacity and explicit cost/load approval permit; stop on errors/saturation |
| 9 | before/after | comparable dataset/network/device/build, p50/p95/p99, error rates, DB plan, API/cache timing, FPS/memory and observed availability |
| 10 | Production | backups and rollback plan, schema/config verification, controlled release, smoke tests and post-release monitoring after owner approval |

## Acceptance targets (not measured live results)
WEB main content 1–1.5 s; listing navigation 200–500 ms; cached API 50–150 ms;
DB search 20–100 ms; nearest provider 100–500 ms; mobile cold launch 1–2 s;
60 FPS; 99.9% availability; 100,000+ listings. Real metrics must be measured.

## V4.64 query behavior
Public seller query retains seller/category/status scopes. Exact count is
requested on the first page of each search, not on every continuation; count
represents that initial query snapshot and may change between refreshes.
Mixed-direction order is bucket ascending, time descending, source ascending,
UUID descending. Videos use time and UUID descending. Use the last raw consumed
row, preserve microseconds, reject malformed/nonadvancing cursors, stop on
short pages; sign only media whose parent resolves via the existing public DTO.
Publication or promotion updates during traversal can still move records; a
fresh search restarts the cursor. Existing mobile 16-page scan cap is preserved.
No change to the current storage ACL, RLS, membership or payment behavior.
