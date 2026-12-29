# V4.56 listing moderation — local release candidate

WEB and native mobile submit the same 17 categories through the owner-scoped
Supabase review RPC. Pending listings stay private. The existing published
listings and payment functionality are outside this release.

## Deployment gates

1. Complete full GitHub CI, migration replay, hosted Supabase TEST (including
   RLS, anonymous feeds, owner isolation, admin rejection/approval, pending
   media immutability and stale revisions), and Render TEST.
2. Set TEST worker project ref, exact Supabase URL, TEST web origin, permitted
   TEST recipient, verified sender, and Resend key through server secrets.
3. Customer photos stay exclusively within Supabase Storage, the Render
   private network and authorized admin clients. External image APIs are
   prohibited. Deploy the self-hosted image classifier (see below) only
   after a private TEST service and a resource budget are approved. Until
   then, leave vision disabled and classify every review as requiring an
   administrator; no unchecked image may cause automatic approval.
4. Calibrate the visual classifier on representative images for each of the
   17 categories. Check wrong model, partial views, screenshots, logos,
   unrelated objects, corrupt files and provider unavailability. AI is
   advisory only; no probabilistic rejection or approval. A human admin must
   confirm all media and information. Invalid file checks can reject with an
   objective reason. An outage or unsupported image format requires manual
   review; it does not mark an image correct.
5. Verify receipt of both decision emails in Gmail using the TEST recipient;
   verify links open the private owner detail for rejected/pending listings.
6. Only after the owner authorizes the exact tested release, merge/deploy
   Production. Do not change PR #400 while it is on hold.

Admin moderation appears in the existing admin KYC screen; it is responsive
on mobile browsers. It does not grant a regular account any admin access.
Native mobile uses the same submission, status, review result and mail path;
native admin panel is available only for active administrators. The server signs only media belonging to
the exact pending review and returns short-lived URLs.

## Private Render classifier (not deployed)

The Docker build in `backend/listing-vision` uses an offline CLIP inference
model. Only public model weight files are downloaded at build time; no user
photos or account information are involved. Pin a reviewed immutable 40-hex
model revision and lock the runtime dependencies before deployment. The
build fails if weights or the revision are missing. Runtime loads local
safetensors, runs offline and refuses unauthenticated requests. Model
predictions are preliminary, not proof of make, identity, ownership, or
safety; exact model matching and inappropriate content detection must be
validated against a labeled dataset. The classifier includes an advisory inappropriate-content prompt, not a
dedicated safety detector, so all such checks remain part of human review.

Use a Render **private service**, same region/network as its corresponding
backend, named `austa-listing-vision-test` (TEST) or
`austa-listing-vision-prod` (production). No public ingress or third-party
image inference. Confirm the actual internal hostname and available memory
and CPU before activating. In both private service and API backend, set a
shared high-entropy `LISTING_REVIEW_LOCAL_VISION_TOKEN` of at least 32
characters. In the backend, configure:

- `LISTING_REVIEW_LOCAL_VISION_ENABLED=true`
- `LISTING_REVIEW_LOCAL_VISION_URL=http://austa-listing-vision-test:10000/classify`
  (production uses the fixed prod hostname)
- An exact matching `LISTING_REVIEW_PROJECT_REF` and `SUPABASE_URL`.

The backend rejects arbitrary endpoints and redirects. It sends only
category, bounded declared attributes and image bytes to that private
classifier. No images appear in mail notifications or logs. No image
retention or external API client exists in the service. If inference fails
or is uncertain, the queue requires an admin decision.

Local tests cover policy and authenticated HTTP with an injected classifier;
the actual model weights, full inference, image accuracy, deployment and
live Gmail delivery are **not verified** by those tests.
