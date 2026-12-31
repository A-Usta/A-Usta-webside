# V4.62 — A-USTA WEB + MOBILE performance (phase 1)

Scope: preserve the existing design, listing categories, account ownership, payments,
RLS, data and moderation. Do not merge before the required five CI jobs pass.
No Production deployment, paid service changes, external image transfer or TEST data deletion.

## Audit and changes

| Component | Observed / change | Verification |
|---|---|---|
| Public listing feeds | Existing keyset pagination; keep it | Existing contracts |
| WEB seller listings | Batch signed cover URLs; four-at-a-time fallback; bounded short-lived page cache; parallel nonessential banner | 40 signed covers: 40 calls to 1 in fixture |
| MOBILE seller/favorites | Batch canonical public DTOs, cover media and business badges; four-at-a-time fallback; virtualized favorite cards; session invalidation | 40 favorite listings: at least 120 main listing/media/sign calls to 3 (auth and favorite lookup excluded) |
| MOBILE public business badges | Bounded per-client cache and same-key in-flight sharing; explicit public fields only; clear on session change | Synthetic 100/500/1,000/10,000 same-process calls; one lookup per stage, not live concurrent users |
| Nearby services | Existing bounded distance-based RPC, role/service/radius/fresh location rules; parallel live eligibility in batches of four, fail closed before mutation | Backend authorization regression |
| TEST DB indexes | Existing B-tree/GIN/pagination indexes; missing dealer/provider media and recent-video indexes | Four additive indexes; local 100k-row fixture, exact result and RLS invariants |
| Hermes/native navigation/media | Existing Expo/native navigation and configured image caching; existing video player; favorites use FlatList virtualization | Actual mobile FPS, cold boot and playback performance still unmeasured |
| PostGIS | TEST does not have the extension; current distance RPC is retained | Separate audited geography-index rollout needed, preserving current service radius and location rules |
| Cloudflare/Render | No infrastructure plan, shared edge cache rule or connection pool configuration changed | Pending read-only infrastructure and real workload validation |

The local 100,000-media-row fixture was observed at 36.201 ms before indexing and
0.327 ms after indexing for the particular tested lookup. This is not a hosted
database latency or a site-wide speedup. No private data is written into a public
cache; balances, payments, FIN, VÖEN, GPS and private documents are excluded from
the new cache. Signed URLs are scoped to authorized public card covers and expire.

## Migration
`20261230233000_v462_media_read_indexes.sql` adds four indexes in a transaction.
Normal CREATE INDEX can briefly block writes; a 3s lock timeout and 120s statement
timeout limit risk, and a failed transaction rolls back. Apply only to an
explicitly confirmed TEST target in a low-write window. Production requires a
separate rollout decision. Verify index existence/validity, row counts, RLS
policy digest and queries before and after. If necessary an operator can
explicitly drop only the four named v462 indexes; do not remove data.

## Acceptance targets (not claims)

| Metric | Target |
|---|---|
| WEB main content | 1–1.5 s |
| Listing navigation | 200–500 ms |
| Cached API | 50–150 ms |
| DB search | 20–100 ms |
| Nearby provider initial search | 100–500 ms |
| Mobile initial launch | 1–2 s |
| Mobile animations | 60 FPS |
| Availability | 99.9% |
| Listing capacity | 100,000+ |
| Load | 100, 500, 1,000, 10,000 staged concurrent users |

Measure before/after on comparable devices, networks, datasets and load profiles;
record p50/p95/p99, errors, resource use, cache hit ratio and query plan.
Use TEST-only bounded read workloads, staged stop criteria, and explicit
capacity approval before heavier traffic. Real device and hosted load evidence
is outstanding. Do not infer availability or latency from the local fixture.
