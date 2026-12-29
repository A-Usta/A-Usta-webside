# V4.56 listing review — local checkpoint, NOT release-approved

Scope: all 17 existing listing categories, WEB + MOBILE; four storage/parent families. No payment changes.

## Design

- New submissions use privately staged parent/media records, then an owner-scoped submission RPC; only an authorized decision may activate a never-published listing.
- The review email must match the authenticated user's confirmed email and is never copied into public listing details. This intentionally does not support an unverified alternate recipient.
- Pending parent/media mutations are blocked; rejection reason and review status are exposed only to the owner. The public feed must continue to exclude all non-active records.
- The server verifies storage metadata, ownership, basic listing fields, and downloaded image file signatures. These checks are not proof of image decodability, provenance, subject/vehicle match, or all category-specific factual claims.
- A service-role-only ready-review queue and decision RPC exist; a properly authorized operator must visually examine the actual media and listing contents before approval. No operator panel or automated image-content classifier is included in this checkpoint.
- Existing active-listing editing retains its prior behavior; re-review of changes to published listings needs a separate reviewed design. Pre-submission upload/form failures stay in the form; rejected server submissions have a persisted reason and result mail.
- The mail queue uses private leases/retries. Provider acceptance does not establish inbox delivery. Actual TEST email delivery must be verified.

## Before deployment

1. Resolve historical baseline regression failures without loosening unrelated mutation checks; run full CI and real WEB/MOBILE browser/device tests, including all categories and pending/rejected routing.
2. Verify migration against the real TEST schema (not just PGlite) and policies, grants, public feed and storage read/write isolation; test concurrent storage mutation versus decision.
3. Add and test restricted admin workflow, complete image decoding/content moderation and category-specific server validation before enabling publication decision flow.
4. Configure Render TEST only with `LISTING_REVIEW_WORKER_ENABLED=true`, exact `LISTING_REVIEW_PROJECT_REF`, `LISTING_REVIEW_TEST_WEB_ORIGIN`, `LISTING_REVIEW_TEST_RECIPIENT`, existing secure `RESEND_API_KEY` and verified `LISTING_REVIEW_EMAIL_FROM`. Never commit secrets. Worker deliberately requires exact Supabase host/project ref; verify deployed configuration.
5. Test success, rejection, retries, recipient privacy and actual inbox receipt on TEST. Confirm both result types on owner detail and statistics, and verify guests cannot see pending or rejected listings.
6. No production activation before all gates pass and owner release authorization; explicit production worker enablement is also required.

PR #400 was left unchanged on the remote at this checkpoint.
