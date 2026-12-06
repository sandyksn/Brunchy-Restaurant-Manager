# Brunchy Restaurant Manager — Supabase campaign backend

Project ref: `qdvxjqebpheikvzxtbel` (ap-south-1)

## Deployed Edge Functions

- `bootstrap-owner` v1 — JWT-protected first-owner bootstrap. Only the verified email `s91gupta@gmail.com` can create/update the owner staff profile.
- `manage-campaigns` v2 — JWT + active staff role checks; syncs local menu items, creates versioned campaigns and eligible-item snapshots, issues QR subscriptions in pending-payment state, lists campaigns/subscriptions, and redeems passes through the server RPC.
- `redeem-subscription` v2 — JWT + active staff role checks; hashes QR tokens and calls the database redemption RPC.
- `create-subscription-payment` v1 — JWT + owner/manager checks; creates a Razorpay Payment Link for a pending subscription.
- `razorpay-webhook` v2 — signature-verified Razorpay `payment_link.paid` handler; activates the subscription only after the exact expected amount is confirmed.

All service-role operations remain inside Edge Functions. The Android app contains only the Supabase publishable key.

## Applied database migrations

- `20261205085738 brunchy_v6_pos_schema`
- `20261205085802 harden_token_function_search_path`
- `20261205085857 owner_profit_loss_expenses`
- `20261206061936 campaign_subscription_redemption_foundation`
- `20261206061947 fix_redemption_rpc_idempotency`
- `20261206101614 atomic_subscription_payment_activation`

The initial two campaign migrations were applied directly to the linked Supabase project; their original SQL source still needs to be checked into version control. The atomic payment activation RPC migration is checked in under `supabase/migrations/`.

## Payment activation

Subscriptions issued by `manage-campaigns` are deliberately created with `payment_status=pending` and `status=pending_payment`. The database redemption RPC refuses to redeem them until a verified/complimentary payment status and active status are set by a trusted server-side payment flow. Do not change this from the mobile client. Razorpay checkout/webhook activation still requires the merchant's server credentials and webhook configuration. Configure these Edge Function secrets in Supabase (never in the mobile app): `RAZORPAY_KEY_ID`, `RAZORPAY_KEY_SECRET`, and `RAZORPAY_WEBHOOK_SECRET`. Configure a Razorpay webhook for `payment_link.paid` to call `https://qdvxjqebpheikvzxtbel.supabase.co/functions/v1/razorpay-webhook`. The app exposes the Payment Link when those secrets are present.

## App behavior

- Cloud owner sign-in uses email OTP and persists the Supabase session using Android SecureStore.
- Campaign creation syncs the local menu to Supabase, then stores campaign terms and eligible item snapshots server-side.
- QR token is shown once to the operator; only its SHA-256 hash is stored in the database.
- Cloud QR redemption requires an authenticated staff session and an internet connection. Offline redemption is intentionally blocked to prevent double-spend.


## Phase 1 POS cloud sync and manager dashboard

- `sync-pos-order` v1 is deployed with JWT verification. It checks the authenticated user's active `staff_profiles` row before accepting a POS order.
- `manager-dashboard` v1 is deployed with JWT verification and owner/manager-only access. It returns recent orders and 30-day paid-sales metrics.
- Migration `20261206204737_pos_order_cloud_sync` adds the idempotent `orders.client_order_id`, `pos_order_payments`, `pos_sync_events`, and the service-role-only `record_pos_order` RPC.
- The RPC is not executable by `authenticated` or `anon`; only `service_role` can call it. The Edge Function checks the user before invoking it.
- The Android client stores completed-sale sync events in a local SQLite outbox and offers manual retry from the Home dashboard. End-to-end sync requires a real signed-in owner/staff account and remains pending that device test.
- The public web manager page is `manager.html`; add its final HTTPS URL to Supabase Auth Redirect URLs after GitHub Pages deploys it.
