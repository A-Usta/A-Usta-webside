# TEST listing moderation release gate

The private service has no public URL and no Supabase credentials. The TEST API
downloads authorized listing media and transmits only the image, category, and
redacted expected make/model to the private service. Weights are retrieved
during build from the exact official revision; runtime is offline and accepts
safetensors only. No external image inference API is used.

The TEST Blueprint is a single 1 CPU / 2 GB instance in Frankfurt, without
autoscaling or disk. Compute price at planning time: USD 25/month; verify any
workspace/build/usage charges before approval. It does not change the existing
TEST API. No production service is defined.

Deployment alone does not establish classification accuracy. Evaluate consented
TEST images across all 17 categories (including similar makes and models,
interiors/detail angles, logos, screenshots, unrelated images, corrupted and
unsupported files). Record false approvals, false rejections, uncertainty,
resource usage and latency; fix findings before release. Do not use customer
production images for this evaluation without authorization. Synthetic score and
HTTP tests validate contracts, not actual visual accuracy.

Keep LISTING_REVIEW_AUTOMATIC_ENABLED unset/false until the actual model,
complete decisions, security isolation and email delivery are verified. In
automatic mode the server makes the final decision atomically for the exact
pending revision; unavailable inference retries without publishing or rejecting.
An uncertain image is rejected with a correction reason, not represented as
proof it is fraudulent. VIN syntax checks do not establish vehicle identity,
history, or ownership. Business verification still requires independently
authoritative registry evidence; listing moderation cannot confer it.
