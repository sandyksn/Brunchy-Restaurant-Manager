# Brunchy Club Operations — Staff, Payments and QR Passes

## Current implementation

- The customer-facing Club catalogue reads the shared `brunchy-club.json` configuration.
- The Supabase backend contains the four membership plans and seven campaign definitions as database records. All eleven are seeded as **draft**; no customer sale is enabled by this seed.
- The staff portal is `/club-staff.html`. It uses email OTP authentication and the existing `staff_profiles` authorization table.
- Staff can issue a pending membership/pass after recording acceptance of Terms version `1.0` and the optional, separate marketing consent.
- Payment links are created server-side through Razorpay. The browser never receives Razorpay secret keys.
- Only the signed `payment_link.paid` webhook can activate a paid pass. The webhook checks its HMAC signature, payment-link ID, INR currency and exact amount, and the activation RPC is idempotent.
- The customer page `/club-pass.html` checks payment status server-side and displays the QR only after verified activation.
- Staff redemption uses authenticated Edge Functions and the atomic `redeem_subscription` database function.
- QR token reissue is manager-only. Reissue rotates the stored token hash and invalidates the previous QR.
- Membership discounts use `apply_membership_discount`; it checks the active membership, matching customer phone, eligible regular menu lines, combo exclusions, minimum bill, per-bill cap, activation-anchored cycle cap, idempotency and audit logging.
- Unsupported campaign engines remain draft. Lucky Bill activation is explicitly blocked pending legal/tax review.

## URLs

- Customer Club: `https://sandyksn.github.io/Brunchy-Restaurant-Manager/club.html`
- Staff portal: `https://sandyksn.github.io/Brunchy-Restaurant-Manager/club-staff.html`
- Customer pass: `https://sandyksn.github.io/Brunchy-Restaurant-Manager/club-pass.html`

## Required payment configuration before sale

Set these **Supabase Edge Function secrets** in the existing Brunchy Restaurant project:

- `RAZORPAY_KEY_ID`
- `RAZORPAY_KEY_SECRET`
- `RAZORPAY_WEBHOOK_SECRET`

Configure the Razorpay webhook endpoint as:

`https://qdvxjqebpheikvzxtbel.supabase.co/functions/v1/razorpay-webhook`

Subscribe to the `payment_link.paid` event. Use the same webhook secret in Supabase and Razorpay. Do not put any secret in HTML, GitHub, or a mobile app.

The staff portal's owner-only activation guard checks that all three secrets exist before enabling paid plans. A payment link must not be used for a live sale until the webhook has been tested end-to-end with a small test payment and the activation status has been confirmed.

## Staff access

The existing owner account already has an active `staff_profiles` row. Staff sign in using their registered email and a one-time email code. New staff must first have an Auth user and an active `staff_profiles` row with role `manager` or `staff`. Only the owner can activate campaigns; managers can issue paid subscriptions and reissue active passes; staff role is restricted to redemption and active campaign lookup.

## Customer verification and rollout limits

The first release is staff-assisted registration: staff enters the customer's name and 10-digit mobile number and records Terms acceptance. The current build does **not** perform a customer-side SMS OTP verification or self-service customer sign-up. Staff must confirm the customer's mobile number at the counter before issuing the pass. A separate customer OTP flow should be added before unattended online self-registration.

The following remain intentionally unavailable until their rules and engines are implemented and approved: referral coupons, Happy Hours, stamp wallet, birthday rewards, social rewards and Lucky Bill. The catalogue definitions exist, but the activation guard rejects unsupported engines. Lucky Bill also requires local legal/tax review.

## Security notes

- RLS is enabled on customer and membership ledger tables; browser access is through authenticated Edge Functions.
- QR tokens are random 256-bit values. Only SHA-256 hashes are stored in the database.
- A pass QR is a bearer credential; customers must not share it. Manager reissue invalidates the previous token.
- Payment activation is webhook-only; never manually set `payment_status='verified'`.
- Refund/void reversal workflows and a full customer self-service portal are follow-up work. Do not represent these as completed.
