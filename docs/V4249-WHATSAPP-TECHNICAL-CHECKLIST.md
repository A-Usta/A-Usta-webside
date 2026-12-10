# V4.24.9 WhatsApp Coexistence — TEST activation checklist

This is a TEST-only deployment plan. It does not activate the Meta app, transfer a number, send a message, or publish draft legal documents.

## TEST callback topology

- Render TEST callback after deploying the PR branch: `https://austa-v40-m7-test-api.onrender.com/webhooks/whatsapp`.
- The Render handler is a byte-preserving proxy, allowlisted to TEST Supabase project `xnhxneziasqthkhhntkv`; it does not keep a Meta token or parse message content.
- Signed request bodies are bounded at 8 MiB; Coexistence batches are bounded at 10,000 messages and 5,000 contact changes. An oversized sync is rejected before storage instead of acknowledging a silently truncated history.
- Supabase TEST Edge Function target: `https://xnhxneziasqthkhhntkv.supabase.co/functions/v1/whatsapp-webhook`.
- Render service currently tracks an older branch and auto-deploy is off. The callback is not live until the TEST service deploys this PR code. Do not point Meta at it before that deploy and the readiness checks below.

## Server-only configuration

Set values only in the TEST secret manager. Never commit or return their values.

1. TEST Supabase Edge Function `whatsapp-webhook`: `AUSTA_TEST_META_WEBHOOK_VERIFY_TOKEN` (random URL-safe value, at least 32 characters), `AUSTA_TEST_META_APP_SECRET`, `AUSTA_TEST_META_PHONE_NUMBER_ID`, and `AUSTA_TEST_META_WABA_ID`; retain the existing OTP-only `META_WA_*` settings without reusing them for webhook verification.
2. Render TEST backend: `AUSTA_ENV=test` and `SUPABASE_URL=https://xnhxneziasqthkhhntkv.supabase.co`. The proxy intentionally refuses all other Supabase project hosts. It does not need the Meta App Secret, Verify token, or Cloud API access token.
3. Apply migration `20261210130000_v4249_whatsapp_coexistence.sql` to TEST after the existing V4.24.6 WhatsApp inbox migration; run DB contracts before using the callback.
4. Deploy only the `whatsapp-webhook` Edge Function and the TEST Render service from this PR branch. Do not change production settings.

## Meta owner checklist — after TEST deployment is ready

- Verify the WhatsApp account ID/WABA and Phone Number ID independently in Meta; they are distinct IDs.
- Set Callback URL to the Render TEST callback above and enter the `AUSTA_TEST_META_WEBHOOK_VERIFY_TOKEN` value from TEST Supabase secrets. The webhook uses TEST-only `AUSTA_TEST_META_APP_SECRET`, `AUSTA_TEST_META_PHONE_NUMBER_ID`, and `AUSTA_TEST_META_WABA_ID`; OTP's existing Meta credentials are untouched. Do not configure or activate the live Meta callback during this TEST readiness task.
- Subscribe the app to `messages`, `account_update`, `history`, `smb_app_state_sync`, and `smb_message_echoes`.
- Complete Embedded Signup v4/v5 Coexistence for the existing number, then request contacts and history sync only after the owner accepts sharing. Meta documents that history sync is time-limited after onboarding and must not be started until this receiver is ready.
- Use a specifically approved TEST recipient for any future live message. No live send or receive is part of this code-only readiness work.

## Regression checks before Meta configuration

- `tests/whatsapp-webhook.test.cjs`: signature, secure challenge token shape, inbound and delivery parsing, Coexistence event normalization.
- `tests/db/v4246-whatsapp-support-inbox.test.cjs`: private RLS, message/contact/event deduplication, service-role-only RPCs, no order triggers.
- `backend/a-usta56/tests/whatsapp-webhook-proxy.test.ts`: exact raw body forwarding, invalid signature rejection, TEST-host allowlist, non-TEST rejection.
- Full Regression CI must be 5/5 and `git diff --check` must pass before deployment.

## Legal URL plan — keep unpublished until approval

Current `info/privacy.html` and `info/terms.html` are visibly marked as drafts. Do not enter them as live Meta URLs or publish them as effective terms before legal approval.

After legal approval and a stable HTTPS domain are available, configure the Meta App settings as follows:

- Privacy Policy URL: the approved public URL for `/info/privacy.html`.
- Terms of Service URL: the approved public URL for `/info/terms.html`.
- User Data Deletion URL: a separately reviewed HTTPS endpoint/page that explains the deletion request process and, if Meta requires a callback endpoint, securely validates Meta's signed request and returns the required confirmation response. The endpoint does not exist yet and must not be represented as operational.

Record each approved document version, effective date, reviewer, and public URL in the release record. Keep document display/review separate from acceptance of future binding versions.
