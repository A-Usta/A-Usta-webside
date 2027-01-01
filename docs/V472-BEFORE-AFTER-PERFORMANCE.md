# V4.72 — Stage 9: repeatable before/after comparison (isolated)

Baseline: merged V4.61 (#407), `8fd17e2d52ce28efa8dd86abcb91fdde8d731a46`.
Candidate runtime: merged V4.71 (#419), `220f1e76ecca3d98a18b792349307419087f3d58`, no runtime changes in this PR.

The runner verifies the baseline Git blob hashes against the historical revision;
the report also includes candidate blob hashes. The local imported checkout
used the byte-identical historical blobs verified against GitHub. CI fetches
the actual historical commit. No hosted traffic or credential use.

## Reproduce

```sh
npm ci --prefix backend/a-usta56 --ignore-scripts
npm ci --prefix tests/db --ignore-scripts
node benchmarks/v472-before-after.cjs
```

GitHub Actions workflow V472 publishes the JSON report for each matching PR.
Each measured code path uses 3 discarded warm-ups, 30 samples per version,
alternating version order for the JS scenarios, and identical inputs, outputs
and mock transport (3 ms per upstream request). Setup and transpilation are
excluded from the timings. The database uses the same 100,000 synthetic rows
before and after the actual V4.62 migration, with warmed sequential samples
of PostgreSQL EXPLAIN execution time. PGlite is a local PostgreSQL-compatible
WASM fixture, not hosted Supabase. p99 with 30 observations is the maximum;
it is not a statistically robust production tail estimate.

## Local measurement (01 Jan 2027)

Linux x64, Node v24.24.0, Intel Xeon Platinum 8573C. Values are milliseconds
per complete fixture, not user-facing latency. CI uses the project's pinned
Node v24.22.2. Timing may differ across runs.

| Scenario | Before p50 / p95 / p99 | After p50 / p95 / p99 | Deterministic measured work |
|---|---:|---:|---|
| WEB 40 seller-card signed images | 3.825 / 6.336 / 6.949 | 3.444 / 5.315 / 5.670 | 40 -> 1 requests; denied/foreign paths stay absent |
| WEB 10 seller detail revisits + unrelated card | 67.963 / 70.898 / 74.454 | 36.026 / 38.139 / 38.865 | 21 -> 11 public identity reads |
| MOBILE 10,000 light-style operations | 3.163 / 10.828 / 13.927 | 0.204 / 1.295 / 3.175 | 20,000 -> 0 flatten calls; same style values |
| Backend 40 orders with two evidence records each | 3.385 / 22.261 / 23.319 | 32.662 / 36.887 / 53.176 | 40 -> 4 simultaneous reads; 40 calls in both |
| DATABASE 100,000 media rows | 10.957 / 14.199 / 14.472 | 0.035 / 0.078 / 0.131 | sequential scan -> approved index, identical rows and RLS |

Public mobile-app preview bytes: 65,794 original -> 21,058 (288w;
68.0% less) or 52,766 (576w; 19.8% less). The original image is retained.
These are actual file sizes, not measured browser network bytes or LCP.

The backend evidence batch is deliberately slower in this low-latency model:
the concurrency gate is an overload protection, not a claim that every
individual response gets faster. No failed correctness/authorization checks
in the completed benchmark. This does not imply all API requests succeed under
load. V4.71 separately records admission limits and 429 outcomes.

CI gates on exact request counts, concurrency, expected data equality, signed
path boundaries, actual index selection, RLS and asset size. Wall-clock
measurements remain observations; arbitrary timing thresholds would create
flaky tests. No pre-existing regression or security tests are disabled.

## Release gate — still unmeasured

- Real WEB navigation / LCP / INP / CLS on equivalent devices and networks.
- Real Android/iOS cold start, peak memory, frame rate and stream performance.
- Hosted Render API/cache hit metrics, Supabase query plans and p95/p99,
  PostGIS live GPS lookup, network and connection-pool utilization.
- End-to-end hosted 100/500/1,000/5,000/10,000 concurrent users, availability,
  and error rate. V4.71 isolated 10,000 total attempts do not establish
  10,000 concurrent users or 99.9% availability.
- Hosted TEST and Production rollout remain separate stages; production
  changes, load tests, secrets, and data deletion are not authorized by
  this benchmark PR. Use a bounded, separately approved TEST plan first.
