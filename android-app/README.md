# Brunchy Restaurant Manager — Android
Native Expo / React Native application. Android APK is the required deliverable.

## Current application foundation
- SQLite local database for menu, sales, expenses and audit events.
- First-run owner PIN stored using Android SecureStore; no demo PIN.
- Basic POS cart and completed-sale recording.
- Menu visibility toggle and custom menu item entry.
- Basic order history and operating expense entry.
- Owner-managed local staff accounts with Manager, Cashier, Waiter and Kitchen roles.
- Role-aware navigation and selected action guards.
- Linked Expo project ID configured in app.json.

## Level 3 operations module — connected UI foundation
`operations.ts` and the application screens now provide:
- POS checkout creates a Kitchen Order Ticket (KOT) for each saved sale.
- Kitchen screen lists tickets and supports Pending → Preparing → Ready → Served transitions.
- Kitchen role can access Home, Orders and KOT; Owner/Manager can access stock management.
- Ingredient master with opening quantity, unit, low-stock threshold and unit cost.
- Manual purchase and waste movements with non-negative stock validation and low-stock alerts.
- SQLite schema for menu-item recipes and ingredient-based recipe cost calculation.
- Audit events for stock movements and kitchen status changes.

Validation performed: `npx tsc --noEmit` passed and `npx expo export --platform android` completed successfully in the development sandbox. No real-device workflow test has been performed. Manual stock ledger is connected; recipe setup UI, recipe-cost screens and automatic ingredient deduction on checkout are still pending.

## Security and production readiness
Staff PIN values currently use salted SHA-256 in the local database. This is preliminary and not sufficient as a production credential scheme by itself. Add attempt throttling, a stronger password derivation approach, server-backed identity for multi-device use, and tested recovery before broad staff rollout.

## Level 4 — POS payment and bill adjustments
- Cash, UPI and Card tender selection.
- Split tender across Cash, UPI and Card with exact payable-total validation.
- Bill-level fixed-amount discount and configurable tax percentage (defaults to 0; owner must set applicable tax).
- Payment breakdown, discount and tax saved on each order and displayed in order history.
- Existing orders are upgraded with SQLite columns on app startup.

Validation performed after Level 4: `npx tsc --noEmit`, `npx expo export --platform android` and `npx expo-doctor` (20/20) passed in the development sandbox. No real-device payment or database migration test has been performed.

## Still pending
Fully enforced authorization, stronger PIN credential derivation and attempt throttling, automatic recipe-based stock deduction on checkout, KOT printing/printer adapters, CRM, sync/conflict resolution, verified backup/restore and full financial reporting remain pending. Seed menu is a starter subset and requires owner review before live use.

## Build
Run `eas build --platform android --profile preview` from this directory.