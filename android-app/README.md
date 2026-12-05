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

## Level 3 operations module — integration pending
`operations.ts` adds a reusable SQLite operations layer for:
- Kitchen tickets and controlled status transitions: Pending → Preparing → Ready → Served, with cancellation rules.
- Ingredient master, stock movements, non-negative stock validation and low-stock queries.
- Menu-item recipes and ingredient-based recipe cost calculation.
- Audit events for stock movements and kitchen status changes.

Important: this module is committed source groundwork only. It is not yet wired into the POS checkout or application screens, and has not been device-tested. Do not treat KOT, inventory deduction or recipe costing as live app features until integration and tests are complete.

## Security and production readiness
Staff PIN values currently use salted SHA-256 in the local database. This is preliminary and not sufficient as a production credential scheme by itself. Add attempt throttling, a stronger password derivation approach, server-backed identity for multi-device use, and tested recovery before broad staff rollout.

## Still pending
Payment/split tender, tax configuration, fully enforced authorization, automatic recipe-based stock deduction on checkout, KOT screens/printer routing, printer adapters, CRM, sync/conflict resolution, verified backup/restore and full financial reporting remain pending. Seed menu is a starter subset and requires owner review before live use.

## Build
Run `eas build --platform android --profile preview` from this directory.