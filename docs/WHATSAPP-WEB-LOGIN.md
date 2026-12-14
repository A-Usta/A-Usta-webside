# WhatsApp WEB login

## WEB login integration — 2026-12-14

The current external `assets/account/web-auth.js` dialog supports explicit WhatsApp login and signup. It reads only `{enabled}` from the active Supabase client's hook endpoint and fails closed on errors. Readiness is checked again before sending. Login sets `shouldCreateUser:false`; signup requires name and document acknowledgement. Supabase generates and verifies codes (`sms` hook delivery), and successful sessions pass the existing profile and document-review checks. Existing email/Google flows and the existing `phone_change` account-linking flow remain available. The client never receives Meta credentials, logs codes, or automatically retries delivery. Its 60-second cooldown is UX protection; enforce Auth rate limits/CAPTCHA on the server before enabling public traffic.

Meta's [Copy Code documentation](https://developers.facebook.com/documentation/business-messaging/whatsapp/templates/authentication-templates/copy-code-button-authentication-templates) specifies that created OTP buttons are returned as URL buttons and that the same OTP must appear in the body and button parameters. The adapter handles both representations, verifies APPROVED/AUTHENTICATION/name/language, rejects other destinations and redirects, and sanitizes provider failures.

Observed READ-ONLY state on 2026-12-14: TEST has active `whatsapp-send-sms` v7 but its readiness GET returns `{enabled:false}`. Production Edge Function inventory is empty. These observations do not identify which secret or Meta approval is missing. No live OTP was sent, no Auth configuration was changed, and no production function was deployed. A company certificate alone does not prove Meta verification, an approved authentication template, or working delivery.

Release prerequisites: confirm Meta sender/Business verification and approved Copy Code authentication template; securely configure TEST server secrets and Auth Send SMS Hook; validate real delivery and login with an owner-selected test recipient; then separately approve production deployment/configuration. Never paste the permanent token or hook signing secret into chat or frontend code. No database migration is required for the WEB controls.

Offline coverage: VM orchestration tests, signed-hook/provider fixtures, template validation, and synthetic Chromium desktop/mobile UI tests. Synthetic results are not evidence of a WhatsApp message delivery.
