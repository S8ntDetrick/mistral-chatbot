# S8NT annual early-access offer

- Public offer URL: /offer
- Checkout: /offer/checkout
- Payment confirmation: /offer/confirmation
- Subscriber billing portal: /offer/manage (verify purchaser email)
- Approved billing: USD $90 charged now, renews annually from purchase until canceled; platform access begins at launch. The crossed-out $239.99 is the planned standard annual price, not an existing discount calculation.

## Stripe configuration

This reuses the existing STRIPE_SECRET_KEY and STRIPE_WEBHOOK_SECRET. For an inline embedded checkout on the site's branded checkout page, configure STRIPE_PUBLISHABLE_KEY or NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY with the corresponding account's public key; without one the checkout uses Stripe's hosted payment page. The production environment deliberately refuses test keys, and previews refuse inherited live keys.

The server checks the fixed recurring USD 9000-cent annual Stripe price. Optionally set STRIPE_ANNUAL_OFFER_PRICE_ID; otherwise it reuses or creates a catalog Price with lookup key s8nt_annual_90_usd_yearly. A dedicated billing portal configuration can be specified via STRIPE_ANNUAL_PORTAL_CONFIGURATION_ID; otherwise an offer-specific one is reused or created with end-of-period cancellation enabled.

Stripe's existing signed webhook endpoint /api/webhook should receive checkout.session.completed, customer.subscription.created, customer.subscription.updated, customer.subscription.deleted, and checkout.session.async_payment_succeeded. Annual subscriptions are isolated from the existing Basic/Pro flow. Email-based access to billing portal is protected by Supabase email verification. Verify the Stripe account's live receipts settings before launch.

## Database / launch activation

Applied Supabase migration: annual_offer_subscription_ledger_and_checkout_rate_limit. The new service-role-only tables annual_offer_subscriptions and annual_checkout_attempts are protected by RLS. Purchase status, normalized purchaser email, renewal period and cancellation are synchronized from Stripe. No card data is stored. Test records have livemode=false. The actual S8NT platform entitlement system must use the active live annual subscriptions associated with the verified purchaser email at launch; this offer does not activate an unreleased application.

Billing starts at purchase, even though access starts at launch. No specific launch date is promised.

## Validation

Run npm run test:annual, npm run test:waitlist, npx tsc --noEmit, and targeted ESLint. Perform an end-to-end Stripe **test-mode** purchase and check the webhook/portal before enabling paid traffic. Never use a real card for an automated test.
