# Brunchy Restaurant Manager — Android
Native Expo / React Native application. Android APK is the required deliverable.

## Current foundation
- SQLite local database for menu, sales, expenses and audit events.
- First-run owner PIN stored using Android SecureStore; no demo PIN.
- Basic POS cart and completed-sale recording.
- Menu visibility toggle and custom menu item entry.
- Basic order history and operating expense entry.
- Linked Expo project ID configured in app.json.

## Not production-complete
Payment/split tender, tax configuration, staff/role authorization, recipe-based inventory, KOT, printer adapters, reservations, CRM, PDF/WhatsApp handoff, sync/conflict resolution, verified backup/restore and full financial reporting remain pending. Seed menu is a starter subset and requires owner review before live use.
## Build
Run eas build --platform android --profile preview from this directory.