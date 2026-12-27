# V4.52 — Kapital Bank E-commerce TEST
Source: Kapital Bank merchant onboarding email (22 December 2026), and linked
[API documentation](https://brawny-airport-7ca.notion.site/Kapital-bank-E-commerce-API-Documentation-6dd6a228c40644e3bef034bca7845e3c).
The bank requests sandbox integration tests and submission of results before issuing production credentials.

## Scope
This draft is a sandbox receipt integration, not a production payment release.
WEB and MOBILE offer hosted bank checkout in existing TEST runtime only, for:
* All twelve listing promotion tariffs: boost, VIP, Premium.
* Provider wallet top-up request.
* Charging operator plan change or renewal (approved company, current tariff).

A bank return never grants an entitlement. The server independently reads the bank order
and verifies the order ID, amount, currency, payment type and FullyPaid status.
Receipts are private, service-role-only, and isolated from ledger/subscription/listing state.
No PAN, CVV, bank card, recurring credential or bank merchant password is stored by the application.
The checkout URL includes an order-specific password and is private; never expose it in logs or reports.

## Deployment and testing
1. Review draft PR, confirm all required CI checks. Do not deploy it to production.
2. Apply the SQL migration only to A-USTA-TEST. Confirm owner isolation and RLS using test accounts.
3. In the existing TEST Render service, use secret environment settings: AUSTA_ENV=test,
   KAPITAL_TEST_ENABLED=true, KAPITAL_TEST_USER, KAPITAL_TEST_PASSWORD. Obtain test credentials
   directly from the bank's authorized onboarding package; never commit values.
4. Use TEST frontend and TEST mobile build only. Test approved/declined/cancelled/timeout and repeated
   requests, cross-user denial, changed price, invalid return and server verification. use test cards only.
5. Collect order references and redacted test results for the merchant onboarding process.
   Obtain production merchant config and written bank approval before proceeding.

## Not enabled
Actual VIP/Premium/boost activation, wallet credit, charging subscription activation or renewal,
 refunds, card tokenization and automatic recurring payments require additional audited implementation.
The bank has not yet supplied production credentials. Rent a Car connects the renter and
listing owner: rental charges and deposits are settled directly between the parties, never
through A-USTA checkout. Only the rental listing owner may purchase boost, VIP or Premium
for their own listing, using the same promotion flow as other listings.
Existing Usta çağır, Yükdaşıma, Evakuator and other paid-service flows remain unchanged.
Any future bank integration of other paid services requires merchant/acquiring approval
for their funds flow, verified server-side pricing, refunds, fulfillment and reconciliation;
they must not be activated merely by accepting a generic card payment.
No real money movements, balance mutations, or production deployments are part of this draft.
