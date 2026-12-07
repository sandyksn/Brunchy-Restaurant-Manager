# Brunchy Restaurant — Fresh Supabase Backend

## Selected project

- Project name: Brunchy Restaurant
- Project ref: `hjkecozaqafvknjaihbu`
- Region: `ap-northeast-1`
- Project URL: `https://hjkecozaqafvknjaihbu.supabase.co`
- Status at 2026-12-07: ACTIVE_HEALTHY

The older project `qdvxjqebpheikvzxtbel` is not the target for the January release. Do not copy its customer, order, subscription, staff or payment data into the fresh project. Recreate only the required schema and server logic from reviewed migrations, then create fresh owner/staff identities.

## Current fresh-project state

- Application tables: none yet.
- Application Edge Functions: none yet.
- Applied migration: `20261207135739_revoke_public_execution_rls_auto_enable`.
- Security Advisors after the migration: the public-execution warning for `public.rls_auto_enable()` is cleared; leaked-password protection remains disabled and must be enabled in Dashboard → Authentication → Security and Protection.
- Performance Advisor: no findings at last check.

## Client configuration

Android reads only:
- `EXPO_PUBLIC_SUPABASE_URL`
- `EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY`

Copy `android-app/.env.example` to `android-app/.env` for local development, and configure the same variables in EAS for builds. The publishable key is intended for public clients. Never place `service_role`, secret keys, Razorpay secrets or Meta WhatsApp tokens in the Android app, website or Git.

## Required next backend work

1. Add and review the clean base schema for staff profiles, menu, orders, order items, payments, campaigns, subscriptions, inventory and audit records.
2. Enable RLS on every exposed application table and write role/ownership policies.
3. Add server-only RPCs with explicit grants and hardened search paths.
4. Deploy JWT-protected Edge Functions for staff bootstrap, POS sync, catalog, manager dashboard, campaign management and subscription redemption.
5. Add the customer-order intake and order-status event bridge only after abuse controls, consent, idempotency and manager acceptance are tested.
6. Configure Auth redirect URLs and leaked-password protection.
7. Create a fresh owner account and role profile, then test owner/manager/cashier/waiter/kitchen access separately.

Do not point the Android app at the fresh project for live operations until these steps and the acceptance tests are complete.

## WhatsApp Business Platform

Automatic WhatsApp delivery is a separate optional integration. It requires the owner's WhatsApp Business Account, phone registration, approved templates where required, customer opt-in, opt-out handling, server-side Meta secrets and delivery webhooks. Keep staff-reviewed WhatsApp sharing enabled until all dependencies have been completed and tested.
