# Brunchy Restaurant — January 2027 Release Readiness

Last reviewed: 2026-12-07

## Release branch

- Branch: `release/prep-2027-01`
- Base Android feature stack: Phase 1–4 POS/cloud foundation, menu UX, branding and Google review bill work.
- Android package: `in.befolksy.brunchyrestaurant`
- Expo project: `@s91gupta/brunchy-restaurant-manager`
- Current source version: `0.4.0`, Android version code `8`
- Automated GitHub Actions validation on this branch: **PASS** (POS arithmetic, printer queue, reservation overlap and TypeScript check).
- No Android APK build was started for this release-preparation branch; preserve the available build quota for the January release candidate.

## Customer order completion and feedback

### Correct completion signal

1. POS records the sale and KOT is created.
2. Kitchen moves the ticket through Preparing → Ready.
3. When the food has actually been served (or the takeaway/delivery handoff is completed), authorized staff marks the KOT **Served** in the Android app.
4. The app confirms that the order is marked served and asks staff whether to prepare the customer message.
5. If a customer mobile number exists, Android opens a WhatsApp composer addressed to that customer. Staff reviews it and taps Send.
6. The message presents two neutral, optional routes: an honest Google review and private feedback/issue reporting to Brunchy.
7. Orders with no saved customer number are still marked served; no message is prepared.

The customer does not self-certify completion. A customer can still contact Brunchy privately at any time.

### Current implementation boundary

- The KOT Ready → Served action now offers the WhatsApp review/feedback invitation.
- Order History exposes a resend action only after a linked KOT is marked Served.
- PDF bills no longer display the Google review CTA before service completion.
- The website no longer asks the customer to press “my order is complete”. After WhatsApp order handoff, it explains that Brunchy staff confirms service completion and provides an optional private-feedback link.
- This release branch prepares the WhatsApp message in the customer's chat composer. It does **not** claim the message was sent or delivered automatically.
- The website currently hands orders to WhatsApp; it does not yet create a trackable cloud order or receive live POS completion events. The app-to-website automatic event bridge remains a backend integration gate.

### Google policy safeguards

- Invite every genuine customer neutrally; do not show the Google review link only to customers who report a positive experience.
- Do not ask for a particular star rating or review wording.
- Do not offer discounts, free items, loyalty points or other incentives for reviews.
- Private feedback is an additional channel, not a filter that blocks negative reviews.

## Backend separation and security

- Fresh Supabase project selected for the new app: `hjkecozaqafvknjaihbu` (project name: Brunchy Restaurant).
- The previous backend `qdvxjqebpheikvzxtbel` is **not** configured as the target for this release.
- The fresh project currently has no application tables, no application migrations other than the RLS function permission hardening, and no Edge Functions. Do not switch on production login/sync until the clean schema and Edge Functions are deployed and tested.
- Applied security migration: revoke public/anon/authenticated execution of `public.rls_auto_enable()`. Verified that this warning disappeared from Supabase Security Advisors.
- Remaining Supabase warning: leaked-password protection is disabled. Enable it in Supabase Dashboard → Authentication → Security and Protection → Leaked password protection.
- Mobile app configuration now reads `EXPO_PUBLIC_SUPABASE_URL` and `EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY`; no service-role key belongs in the APK or Git.
- Example local configuration: `android-app/.env.example`. Add the same two public-client values to the EAS environment before building.
- Recreate the required database schema, RLS policies, Auth staff-profile bootstrap and Edge Functions in the fresh project. Do not copy customer/order records from the previous project.

## WhatsApp automation dependencies

### Available now
- Staff-initiated WhatsApp bill and review/feedback handoff from Android.
- Website WhatsApp order handoff and private-feedback shortcut.

### Requires owner-side Meta setup before automatic sending
- WhatsApp Business Account and a business phone number enabled on WhatsApp Business Platform.
- Meta business verification / phone-number registration as required by Meta.
- Approved message template for business-initiated messages outside the customer-service window.
- Customer opt-in and consent capture, opt-out handling and template/language configuration.
- Server-side Meta access token and phone-number ID stored only as Supabase Edge Function secrets.
- Delivery-status webhook and idempotency/retry handling.
- Verify Meta's current pricing and messaging rules before enabling paid/automated sends.

Until these are completed, keep the default staff-reviewed WhatsApp composer. Never put Meta tokens in Git, the website bundle or the APK.

## AI and automation roadmap

Safe, useful candidates once real operational data and consent are available:

1. **Feedback assistant:** summarize private feedback, classify themes (food quality, waiting time, staff service, order accuracy), and draft owner replies for human approval. Do not use sentiment to decide who gets a Google review link.
2. **Daily owner brief:** summarize sales, item mix, discounts, expenses, low stock and unresolved orders from verified POS data.
3. **Stock forecast:** estimate reorder quantities from actual sales velocity, supplier lead time and owner-approved safety stock. Treat forecasts as suggestions, not purchase orders.
4. **Campaign helper:** draft campaign copy and estimate contribution margin using actual recipe costs; owner approves campaign publication and pricing.
5. **Operations alerts:** notify managers about stuck KOTs, low stock, failed syncs, printer errors and overdue reservations.
6. **Review response drafts:** prepare polite, factual responses for owner review; never auto-post a reply without owner approval.
7. **Customer messaging:** send only approved templates to opted-in customers, with quiet hours, frequency caps, deduplication and opt-out enforcement.

Do not enable autonomous refunds, purchases, menu-price changes, review posting or customer messaging without explicit role permissions and human approval.

## January 2027 build/release gate

Expo Android build quota is expected to reset on **2027-01-01**. Do not spend the remaining quota before then.

Before the first January build:
- [ ] Complete fresh Supabase schema, RLS policies, Edge Functions and staff auth.
- [ ] Set the two EXPO_PUBLIC Supabase environment variables in EAS.
- [ ] Configure leaked-password protection and owner/staff accounts in the fresh project.
- [ ] Confirm the final menu, variants, combos and owner-approved prices.
- [ ] Run web and Android acceptance tests, including KOT Served → WhatsApp invitation.
- [ ] Test offline sales, reconnect sync, duplicate suppression, backup/restore and role restrictions.
- [ ] Test the app on the actual Android phone.
- [ ] Test the actual printer model and physical paper output; do not claim compatibility before that test.
- [ ] Verify WhatsApp customer consent and Meta template setup if automated sending is requested.
- [ ] Build one Android release candidate, inspect EAS logs/artifact, install it and smoke-test it.
- [ ] Keep the final release PR unmerged until its checks and owner acceptance pass.

## Known non-release blockers

- Physical printer model and connection type have not been supplied/tested.
- Applicable tax settings remain unconfigured; tax is not to be guessed.
- QR customer ordering is not yet connected to a live order backend.
- WhatsApp Business Cloud API is not activated.
- Real device end-to-end acceptance and a January release-candidate APK remain pending.
