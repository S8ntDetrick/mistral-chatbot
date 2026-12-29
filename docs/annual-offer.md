# S8NT Pro annual presales

The revised offer charges $90 USD once today, purchases one full year of Pro beginning at launch, and authorizes $90 annual automatic renewals starting on the first launch anniversary. No confirmed launch date exists. The normal Basic/Pro plans and existing legacy annual ledger are unchanged.

## Stripe and database

Checkout uses payment mode with future off-session payment-method setup and a dedicated customer. The server-only annual_presales ledger records paid Checkout Sessions with immutable purchaser email, verified amount and consent version; duplicate webhooks do not reset cancellation or ownership. The recurring Stripe Price remains a separate fixed USD 9000-cent yearly Price (lookup key s8nt_annual_90_usd_yearly). No subscription is created before launch scheduling. The annual_presale_renewals table records paid renewal invoices; payment holds prevent Pro access for refunded/disputed/fraud-flagged payments pending review. No card data is stored.

Configure the signed /api/webhook endpoint for checkout.session.completed, checkout.session.async_payment_succeeded, checkout.session.async_payment_failed, customer.subscription.created/updated/deleted, invoice.paid, invoice.payment_failed, charge.refunded, charge.dispute.created and radar.early_fraud_warning.created. End-to-end test-mode verification of Checkout, webhook, cancellation and launch activation is required before paid traffic. Verify the account's tax obligations and Stripe Tax registrations and settings before launch. Stripe keys must match the environment; production refuses test keys and previews refuse inherited live keys.

The Supabase migration is documented in annual-presales-schema.sql. RLS and grants restrict all four tables and the claim function to server-side service-role access. Verified Supabase users claim a presale when signing in with the original checkout email; ownership is then bound to their account. /api/subscription recognizes the verified Supabase bearer token and returns prepaid status until launch, then Pro while paid access is valid. Existing server-side chat/save/limit checks use the same resolver. The actual app routes remain unreleased.

## At launch (manual, explicit)

After launch date is confirmed, run a dry-run from an authorized environment with server-only credentials:

    node scripts/activate-annual-presales.mjs --launch-at=YYYY-MM-DD

Review the counts and test in a non-live environment first. During the live launch, the authorized operator can run the same command with --apply --confirm-live. This sets launch and first renewal anniversary, activates paid entitlement starting on the launch date and creates Stripe subscriptions with zero first recurring charge until the first launch anniversary. Canceled, flagged or missing-payment-method purchases are excluded from automatic scheduling; review failures and rerun the same command. The command must not be run until the launch date is confirmed. Customers can cancel future billing before launch at /offer/manage and retain prepaid access. After scheduling, Stripe manages payment methods and cancellations. The date is UTC, February 29 rolls to February 28 the following year. Confirm the public launch timezone/date with the owner before running.

## Validation

Run npm run test:annual, npm run test:waitlist, npx tsc --noEmit, and targeted ESLint. No real payment should be used in tests.
