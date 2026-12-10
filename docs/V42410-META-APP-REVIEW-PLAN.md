# V4.24.10 Meta app configuration plan (TEST only)

This is an implementation plan, not a claim that A-USTA's legal documents are approved or published. Do not submit these URLs to Meta until the Privacy Policy and Terms receive final legal review and are hosted at an approved public HTTPS domain.

| Meta field | Planned value | Readiness |
|---|---|---|
| Privacy Policy URL | `/info/privacy.html` on the approved A-USTA public HTTPS domain | BLOCKED: legal approval and canonical domain required |
| Terms of Service URL | `/info/terms.html` on the approved A-USTA public HTTPS domain | BLOCKED: legal approval and canonical domain required |
| User Data Deletion Instructions URL | `/info/data-deletion.html` on the approved A-USTA public HTTPS domain | Draft page prepared; legal approval and canonical domain required |
| Deletion callback URL for TEST | `https://xnhxneziasqthkhhntkv.supabase.co/functions/v1/meta-data-deletion` | TEST callback only; no production registration |
| Webhook callback URL for TEST | `https://austa-v40-m7-test-api.onrender.com/webhooks/whatsapp` | TEST service only; Meta live activation remains deferred |

The callback verifies Meta's signed request with the server-side `AUSTA_TEST_META_APP_SECRET` and `AUSTA_TEST_META_APP_ID`, stores only a keyed request digest and a hash of the opaque confirmation code, and returns a status URL. It does not map a Meta app-scoped ID to an A-USTA account and does not delete account data. A request remains pending until a separately approved account-matching and erasure process exists. Synthetic validation must use only TEST secrets and synthetic IDs.

Do not copy real Meta credentials to Render, source control, client builds, logs, screenshots, or chat. TEST callback and webhook secrets are distinct from live Meta credentials. Register or activate the real Meta app only after the owner completes legal review, canonical-domain configuration, number eligibility/payment setup, and any required Meta approval.
