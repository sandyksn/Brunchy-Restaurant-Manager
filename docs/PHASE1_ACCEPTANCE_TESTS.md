# Phase 1 Acceptance & Test Plan — Brunchy Restaurant Manager

## Delivered in this Phase 1 slice

- Android local SQLite outbox for completed POS sales.
- Explicit Home-screen menu sync plus automatic menu sync after dish, combo and availability changes when a cloud session is active.
- Stable client-generated order event ID and retry-safe cloud delivery.
- Additive Supabase order schema: client order ID, payment ledger and sync event audit.
- Service-role-only record_pos_order RPC with active staff-profile guard.
- JWT-protected sync-pos-order Edge Function.
- Owner/manager-only manager-dashboard Edge Function.
- Responsive manager.html web dashboard shell.
- Development branch: feat/phase1-custom-erp.
- Draft pull request: https://github.com/sandyksn/Brunchy-Restaurant-Manager/pull/1

## Automated / backend checks

| Check | Result |
|---|---|
| Additive DB migration applied | PASS |
| orders.client_order_id unique index exists | PASS |
| Payment and sync event tables exist | PASS |
| service_role can execute RPC | PASS |
| authenticated cannot execute RPC | PASS |
| Edge Functions deployed and ACTIVE | PASS |
| Android Metro bundle | PASS |
| TypeScript typecheck | PASS |
| Android Gradle release build | IN PROGRESS — build 0.2.3 / 5 |

The SQL authorization negative test is stored in supabase/tests/pos_order_cloud_sync_security.sql.

## Required end-to-end acceptance

1. Sign in on Android with the verified owner email link; confirm bootstrap-owner creates an active owner profile.
2. Complete a small test sale while online; verify one cloud order, its items and payment rows appear in Supabase.
3. Repeat the sync action; verify the same client_order_id does not create a second order.
4. Sign in and use Sync Menu to Cloud; change one test dish price and confirm the server menu snapshot updates.
5. Complete a test sale offline; confirm it remains in the local outbox, reconnect and sync it once.
6. Sign in to manager.html; verify owner can view recent orders and a cashier/staff account cannot access the manager dashboard.
7. Restore a local backup to a test device/database and verify menu/orders/stock remain readable.

Do not use real customer data for acceptance tests. Use a clearly identified test order and remove it only through an approved test-data cleanup process.

## Dependencies / known limitations

- Owner authentication must be completed on a real device; there are currently no staff_profiles rows in the backend.
- GitHub Pages deployment is triggered from main; the dashboard will become public only after the PR is merged and Pages deploy succeeds.
- Add https://sandyksn.github.io/Brunchy-Restaurant-Manager/manager.html to Supabase Auth Redirect URLs after publication.
- Razorpay secrets and webhook configuration remain intentionally skipped until merchant credentials are configured by the owner.
- Android build success is not equivalent to device QA; camera, printer and deep-link return must be tested on the owner's handset.
- Phase 1 sync currently covers completed POS sales only. Menu, inventory, expenses, suppliers, customers, KOT and staff records are not yet cloud-synced.
- Bluetooth thermal printer pairing/direct ESC/POS output is not implemented yet.
