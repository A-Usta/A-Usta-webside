# A-USTA ultra performance & security — WEB + MOBILE
All stages are cumulative. Preserve design, all 17 categories, publication, user
isolation, service and payment behavior. Never delete TEST data or weaken RLS.
Production only after final approval and verified TEST/CI results.

| Stage | Scope | State |
|---|---|---|
| Baseline / PR #408 | audit, batch signing, four targeted read indexes, public badge cache, parallel checks | merged; hosted index/measurement verification still required |
| 1 / PR #409 | PostGIS GiST private provider candidate search | merged, isolated CI passed; hosted TEST extension/plan/ACL verification pending; progressive 5 km radius, rating and road ETA policy still separate (do not change existing service eligibility silently) |
| 2a / PR #412 | keyset pagination: WEB seller and dealer video discovery, MOBILE vehicle/dealer video discovery; test raw-page and tied timestamps | merged; CI passed, no DB grants/DDL. WEB vehicle inline video discovery still uses offset; follow-up required |
| 2b | GIN, B-tree and query-plan optimization | V4.65 batches public business-directory counts/brand/phone aggregation; existing JSON GIN indexes audited, new public trigram GIN deferred because RLS prevents its use; see below. Hosted TEST migration and real plans pending |
| 3 / PR #414 | bounded smart LRU / request coalescing / invalidation | merged; public-only allowlist, TTL, capacity; no shared cache of account, balance, payment, GPS, documents or signed URLs |
| 4 | parallel independent queries, connection pressure | V4.67 bounded read concurrency, queue backpressure/deadline, no driver or pooler configuration change; hosted load/connection wait verification pending |
| 5 / PR #416 | WEB | merged; deferred media, responsive public WebP, on-demand moderation module; CDN and hosted measurement pending |
| 6 / PR #417 | MOBILE | merged; V4.69 bounded render windows, optional reads, media and theme allocation; native release device metrics and adaptive streaming follow-up pending |
| 7 | layered security | V4.70 dynamic response no-store, malformed-credential rejection, per-class admission budgets and mobile private media/session isolation; existing RLS, payments and scoped subscriptions retained; hosted validation, backups and rollback pending |
| 8 | staged load | V4.71 isolated 100/500/1,000 concurrent injections and 10,000 total bounded waves; overload gates passed, high 429 observed; hosted TEST capacity and cost approval pending |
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


## V4.65 query-plan findings and release constraints
- TEST catalog read-only inspection found existing JSONB GIN indexes on
  marketplace, dealer and service-provider listing details. Do not duplicate
  these. The owner service-category containment predicate can be tested against
  those existing indexes; public DTO text search is a different expression.
- An isolated 20,000-row experiment used a partial lower(display_name) trigram
  GIN index. The owner plan used the bitmap index, while the actual public RLS
  role used a sequential scan. No new speculative index, extension install,
  security-definer role, leakproof marker, raw JSON grant or RLS relaxation is
  introduced. Public text-search indexing remains a follow-up after a safe
  indexable public projection is designed and measured.
- Existing salon and seven other business category directories use the same
  sanitized public listing feed, but now aggregate across eligible sellers.
  Without a brand filter, select only the requested page and lookahead before
  aggregation. With a brand filter, compute matching sellers before final page
  selection. Retain literal name matching, exact counts, phone validation,
  consented details, active/unexpired visibility and the existing UUID
  cursor. No client changes or new privileges.
- Isolated SQL regression compares both existing RPC definitions under anon
  and authenticated roles, including inactive, unverified, expired and pending
  data, empty companies, all sectors, filters and ACL. It records actual scan
  counts and timing on synthetic data; do not interpret these as production
  latency. Latest isolated run (12,006 synthetic listings, anon, 24+1 page)
  recorded 25 -> 1 feed scans and approximately 1,406 -> 78 ms. Timing is
  machine/fixture-specific; the scan-count and result parity are the gates.
  Real hosted query plans and pre/post p95 remain a release gate.

## V4.66: bounded public-only local cache
- WEB seller badges use actual LRU hit promotion, a single bounded 1,000-entry
  map for positive/absent/error outcomes, and per-seller detail revalidation.
  No private fields or nested values are retained.
- All 17 WEB catalogue routes use the existing public RPCs with a bounded
  LRU of 8 filter sessions, fixed 15-second lifetime and 12 cursor checkpoints
  each. Settled listing payloads and signed URLs are not cached. A new page
  read rechecks server visibility; only concurrent identical reads share work.
- MOBILE retains bounded public badge entries and coalesces simultaneous
  identical feed RPCs (32 distinct pending keys); settled DTOs are not cached.
  Each caller receives independent listing data. Session changes clear cache
  and reject superseded reads; no storage ACL or RLS rules are changed.
- These are in-process optimizations, not a distributed cache or real load
  test. The existing legacy inline WEB fallback is not the installed runtime
  catalogue reader; production deployment and hosted measurements are pending.

## V4.67: parallel independent reads and connection pressure
- Backend service order/assignment evidence signing remains after authorized
  reads. Limit per-request signing work to four; a shared process-wide read
  pool permits eight active and 64 waiting operations, with a three-second
  queue deadline. A failure stops new map work and drains active work. No
  signed URL cache, auth change, write retry or payment change.
- Mobile public feed keeps exact request coalescing, four active slots per
  client and up to 28 queued (32 distinct pending keys); stale queued session
  work is rejected, active slots are held until settlement. Queue expiration
  is not an in-flight transport timeout.
- WEB background video statistics use four active slots and up to 32 queued
  cards per tab. Hidden, disconnected, stale and currently mutating cards are
  not dispatched from the queue. Comment and summary reads start independently.
  Explicit engagement mutations remain separate from background work.
- The shared Supabase HTTP Data API client is retained; no direct database
  credential, new driver, transaction pool setting or artificial connection
  benchmark. TEST read-only snapshot: max_connections=60, reserved=3, client
  sessions=5 (1 active, 4 idle), no idle transaction or lock wait. This is a
  point-in-time observation, not capacity evidence; validate pool waits and
  latency at approved staged load. Consult https://supabase.com/docs/guides/database/connecting-to-postgres
  before changing direct database or Supavisor settings.
- No Production configuration, schema, data or infrastructure spend changed.

## V4.68: WEB delivery, deferred media and critical path
- Home vehicle and dealer videos set preload=none before assigning their signed
  URL, and defer posters until the visible row is within 200 px of the viewport.
  Clipped previews stay inert and do not initiate background statistics reads
  on binding. Near-viewport and resize/visibility changes promote eligible
  previews; the existing vertical viewer still has every eligible source.
  The viewer sets its preload hint before URL assignment. No play/pause
  override, change in source selection, or signed URL cache.
- Move the existing listing moderation module to a one-flight, on-demand loader
  triggered by mounting the admin page. Failure offers a retry without changing
  authentication, RLS or protected server-side moderation checks.
- Public footer device preview retains the canonical 720x1520 WebP and adds
  288w/576w responsive WebP variants, lazy loading, async decode and unchanged
  intrinsic aspect ratio. No user-uploaded media is transformed or copied to
  a public cache. Existing listing card images already use native lazy loading;
  detail media uses the existing batch-signing flow.
- Preserve critical render-blocking presentation scripts and first-paint
  layout. The changed static scripts are versioned; CDN configuration remains
  unchanged until the gated final phase. Only immutable versioned public
  assets may receive extended shared caching; HTML, signed media, personalized,
  authenticated, GPS, balance and payment endpoints must not be publicly cached.
- These are code and synthetic fixture checks, not evidence of hosted LCP,
  network transfer or percentile latency. Measure first paint, navigation,
  media requests and total bytes on the same device/network before and after
  release in the benchmark phase. Production deployment is not performed here.

## V4.69: MOBILE runtime and media
- Retain existing Hermes-capable Expo/React Native runtime, native stack/tabs
  and virtualized catalogue lists; no dependency or native project change.
  Searchable catalog picker virtualizes its list and only filters while open.
  Business directory retains cursor controls and virtualizes accumulated rows.
- Preserve native style identities (including press-state functions) for light
  and image styles; dark theme still transforms colors without mutating inputs.
- Home video previews render without waiting for statistics. Only eight
  preview rows are eligible; two optional reads in flight, eight-second abort
  deadline, no stale callbacks and no new work while backgrounded. Unknown
  counts remain unknown, not fabricated zeroes. On navigation blur/background,
  pending tasks are discarded and active transport slots held until settlement.
- Video grids and reels bound render windows; use existing signed poster URL
  with memory-only Expo Image cache and downscaling in the video feed. Existing
  signed URL access rules remain. Favorites load independently with generation
  guards. Poll engagement/comments only while focused and foregrounded, with
  initial engagement loaded once before periodic refresh. No new persistent
  cache, change to payments, RLS, media ACL or data.
- Existing progressive video playback and active-player controls are retained.
  Adaptive streaming (HLS/ABR) requires encoded variants and storage/processing
  infrastructure; no such service was provisioned. FlashList installation is
  not needed for the changed lists (native FlatList virtualization retained).
  No claim of measured device 60 FPS, memory, or cold launch: release Android
  and iOS measurements remain part of stage 9. No APK or Production deployment.

## V4.70: layered security
- Dynamic API responses carry no-store (including HEAD, 404, parser and
  authorization errors); an unmatched path/query is not reflected into the
  response. Existing safe response headers, response status and shape remain.
  CDN configuration and direct Supabase traffic are outside this API boundary.
- Reject duplicate, malformed or excessively long bearer credentials before
  calling Supabase Auth. Valid credentials still require server verification.
- Add separate process rate and concurrency limits for admin, provider tariff,
  bank TEST read/write/return and WhatsApp webhook routes. Authenticated
  requests also have per-verified-actor limits; public tariff and callback
  requests use process limits, never a spoofable actor. Preserve webhook
  signature validation, payment/order/card verification and existing durable
  quota/idempotency rules. Slots remain occupied until handlers settle.
  HTTP 429 retains Retry-After and no-store. These provisional local limits
  reset on restart and are not distributed DDoS protection; confirm limits,
  legitimate provider retries and callback delivery in staged TEST load.
- Mobile listing image/poster URLs use memory-only cache for public media and
  no cache for nonactive listings. Admin media and document previews opt out
  of Expo Image caching. The listing detail subtree remounts on account
  identity changes so owner-only projection, chat and gallery state do not
  survive into another session. This does not retroactively erase previously
  cached files on existing devices; native release verification is pending.
- RLS, Storage ACLs, GPS scope, owner and business verification, balances,
  payment and signed URL authorization are not relaxed or changed. No database
  migration or hosted configuration, data deletion, paid resource or production
  deployment is introduced. Verify the existing ACLs on hosted TEST before
  production, and separately confirm WAF/CDN exclusions, backup and restoration
  readiness and monitoring. Unit and CI results are not live attack or capacity
  evidence.

## V4.71: staged load and admission validation (stage 8)
- The dedicated CI workflow runs real Fastify route handlers, production
  diagnostics/admission and the bounded read-pool class with a disposable
  synthetic SDK fixture. It does not contact Supabase, Render, bank, storage,
  or any third-party API. No real account or private data is used; outbound
  fetch, RPC, storage and writes are unavailable in the fixture.
- Workloads: sequential smoke, 100 paced requests (four concurrent), then
  100, 500 and 1,000 concurrent in-process request injections. The explicit
  optional local extended run submits 10,000 requests in ten waves of at most
  1,000; it is not a 10,000-concurrent-user certification. Each independent
  experiment has a fresh process-local admission state, which is retained
  across waves within the experiment. No limit is reset in a deployed service.
- Mixed reads cover health, authenticated account identity, owner-scoped
  orders, an approved public tow tariff, unauthenticated credentials and
  forbidden admin access. They assert correct actor, response status and
  data shape; no-store, valid Retry-After and request IDs; no leaked slots;
  no simulated writes; bounded counter keys and auth concurrency. Every
  accepted customer response is checked for isolation.
- Benchmarks report status counts separately, per-route p50/p95/p99 for all
  requests and successful reads, customer success latency excluding health,
  event loop delay, sampled RSS, upstream call counts and peak concurrency.
  A 429 counts as refusal, not user success. Expected 401/403 are negative
  security probes. Any unexpected response, privacy violation, 30-second
  stage budget, 768 MiB sampled RSS budget or other test error stops further
  stages after the active wave drains. Latency is diagnostic, not a live SLO.
- The actual read-pool class completes at most eight active plus 64 queued
  operations from a burst; excess work must fail closed and capacity recover.
  This tests process-local pressure, not PostgreSQL connection capacity.
- Reproduce from repository root:
  `cd backend/a-usta56 && node --import tsx --test tests/v471-staged-load.test.ts`.
  Set `AUSTA_LOCAL_LOAD_LARGE=1` only for the extended isolated run. CI logs
  are available as the V471 load report artifact.

### Local execution checkpoint
Node 24.24.0, synthetic 5 ms upstream wait per call; one machine/run,
not a hosted or cross-device measurement. No external HTTP/DB was sent.
The 100-request paced run returned 80 HTTP 200 (30 health, 50 actual
customer reads), ten expected 401 and ten expected 403, with zero 429.
The burst runs produced the following measurement:

| Requests | Max concurrent injections | HTTP 200 | Expected 401/403 | 429 | Customer success p95 (ms) |
|---:|---:|---:|---:|---:|---:|
| 100 | 100 | 40 | 8 | 52 | 31.36 |
| 500 | 500 | 160 | 8 | 332 | 127.30 |
| 1,000 | 1,000 | 310 | 8 | 682 | 145.50 |
| 10,000 | 1,000 | 3,028 | 20 | 6,952 | 110.76 |

No unexpected status, transport failure or isolation breach was observed;
all slots released and both isolated tests passed. Many legitimate requests
were refused under the deliberately simultaneous overload, especially
authenticated service-order reads. Do not infer user capacity from health
successes or fast 429 responses. The existing admission thresholds remain
unchanged. Actual arrival-rate shaping, provider limits and capacity planning
are required before claiming commercial concurrent-user targets.

### Hosted TEST gates (not executed or approved here)
1. Verify exact TEST Render service and Supabase project identity, deployment
   revision, fixture ownership, project quotas, current utilization and a
   recovery plan. Use only synthetic principals and public/owned fixture
   records; do not export secrets, FIN, VÖEN, GPS, media URLs, or personal data.
2. Establish an unloaded baseline. Start low and ramp paced concurrent
   virtual users with think time, measured arrival rate and short hold/cooldown
   windows. Never increase past a stage with unexpected 4xx/5xx, 429 above the
   agreed tolerance, latency above the agreed route p95, DB pool waits, memory
   saturation, or rising CPU. Respect Retry-After; no burst retries or bypass.
   Agree limits and additional spend before sending hosted traffic; no
   Production target, no real payment/bank calls, and no deletion of TEST data.
3. Record WEB/mobile public catalogue RPCs for all 17 categories, search,
   brand counts, keyset pages, public video posters, owner-only account and
   listing detail reads, nearby provider dispatch *read* path, and cache
   cold/warm behavior. Synthetic writes, dispatch actions, payment sandbox,
   emails and media upload require their own isolated approved scenarios;
   the V4.71 read fixture does not certify them.
4. Monitor Render CPU/memory/request and Supabase database latency, connections,
   waits, query plans and rate limits throughout, separately from client-side
   metrics. Repeat on the same dataset and configuration before/after. Native
   launch, real-device FPS/memory, browser LCP, CDN and availability remain
   separate measurements. Only consider 500/1,000/10,000 hosted concurrent
   users after lower levels pass and the owner approves the load/cost.
