# Brunchy Restaurant Manager — Implementation Plan

Status: requirements baseline only. This repository currently has no application source code; this document does not claim that any feature is implemented.

## Product target
Build an Android-first restaurant operations app for Brunchy Restaurant. The Android APK is the required deliverable. A separate public HTTPS customer menu may be deployed later for QR access; it is not a replacement for the APK.

## Requirements carried forward from the approved blueprint
- Owner-controlled dashboard, POS/billing, tables and reservations, orders/KOT, menu manager, inventory, customers, reports, settings and backup/sync.
- Order types: dine-in, takeaway, pickup, phone order and delivery.
- Payment records: cash, UPI, card, bank transfer and configurable methods; partial/split payments and balance due.
- Historical sales must retain the exact item price, discount, tax configuration and recipe-cost snapshot used at sale time.
- Role-based access: Admin, Manager, Cashier, Waiter, Kitchen and custom roles; sensitive actions require permission and audit trail.
- Customer-facing menu shows only published items and approved current prices.
- Tax remains unconfigured until the owner/accountant enters and verifies the applicable settings.
- QR ordering is optional; submitted orders enter Awaiting Confirmation before KOT.
- Zomato/Swiggy direct integration is out of scope until approved partner/API access exists.

## Required engineering improvements and safeguards
1. **Printer management**
   - Separate profiles for receipt, hot-kitchen KOT, beverage KOT and optional office/A4 output.
   - Settings for 58mm/80mm paper, print density where supported, code page/character encoding, logo/header/footer, copies and cutter where supported.
   - Connection types to evaluate: Bluetooth Classic, BLE, USB host and LAN/Wi-Fi. Enable only the transports supported by the selected Android device and printer.
   - Use a printer adapter layer (for example ESC/POS where the model supports it); do not assume all printers implement the same command set.
   - Device discovery/pairing, permission handling, connection state, test print, reconnect guidance, per-station routing, manual reprint and print-job history.
   - Prevent accidental duplicate KOTs using unique print-job IDs and explicit reprint actions. Failed jobs remain visible and retryable.
   - Never mark a print successful until the device reports a successful write/acknowledgement where available. Show an honest status if the printer cannot confirm physical paper output.
   - Maintain a tested compatibility matrix by exact printer model, firmware, Android version and connection type.

2. **Billing and financial integrity**
   - Store monetary values in integer paise; avoid floating-point arithmetic.
   - Make bill calculation order explicit and configurable: line subtotal, item discount, bill discount/coupon, configured charges, configured tax, round-off, grand total.
   - Record payment attempts and reversals separately; do not silently overwrite a completed payment.
   - Require reason and permission for voids, refunds, manual price overrides and bill discounts.
   - Provide shift opening/closing, expected-vs-counted cash and discrepancy notes.

3. **Offline-first operation and sync**
   - Local persistent database for menu cache, open orders and sales queue.
   - Unique IDs, idempotent sync and conflict review to avoid duplicate bills/orders after reconnect.
   - Visible last-sync time and pending/failed sync count.
   - Never delete local unsynced sales during logout, app update or backup restore.

4. **Security and data protection**
   - Role-based authorization enforced in the data layer, not only by hiding buttons.
   - Secure session handling; protect sensitive local data and backups; do not store payment credentials or secrets in source code.
   - Audit log for price, tax, role, refund, void, inventory adjustment and business-setting changes.
   - Export/restore with owner confirmation and a backup verification step.

5. **Inventory and costing**
   - Recipe/ingredient units and conversion rules; stock movement ledger for purchases, consumption, wastage and adjustments.
   - Deduct stock from confirmed sales using recipe snapshots; support cancellation/reversal without corrupting stock history.
   - Flag missing recipe costs rather than inventing food-cost or profit figures.

6. **QR menu and customer ordering**
   - Public menu requires an owner-approved domain and HTTPS deployment.
   - Table QR encodes a stable table identifier; generic QR opens the menu without a table.
   - QR ordering stays disabled until the public menu, order confirmation flow and abuse controls are tested.
   - QR menu alone does not imply online payment is enabled.

7. **Operational reliability**
   - Database migrations, automated backups, restore drills, crash/error logging and app version display.
   - Confirmation for destructive actions; archive preferred over permanent delete for business records.
   - Accessibility: readable text, large touch targets and clear Hindi/English labels.
   - Test on the owner's actual Android phone and exact printer hardware before production release.

## Delivery phases and acceptance gates
### Phase 0 — Source and project recovery
- Obtain the actual Expo/React Native project source.
- Inspect package manifest, Expo config, EAS config, app identifiers, dependencies, Git history and secret-handling files.
- Confirm Expo project linkage and Android application ID. Do not guess SDK version or create a build from an empty repository.
- Gate: source tree and build configuration are present and reviewed.

### Phase 1 — Foundation
- App navigation, theme, authentication, roles/permissions, local database, migrations, backup and audit events.
- Gate: Admin and restricted Staff accounts demonstrate correct access boundaries.

### Phase 2 — Menu and POS
- Categories, items, variants, modifiers, availability, cart, order types, discounts, bill totals and payment ledger.
- Seed only verified Brunchy menu data; flag historical price conflicts for owner review.
- Gate: sample bills reconcile exactly and historical bills remain unchanged after menu edits.

### Phase 3 — KOT and printer subsystem
- Printer profiles, connection adapters, station routing, test print, retry queue and reprint audit.
- Gate: receipt and KOT tests pass on the exact supported printer models; duplicate KOT test passes.

### Phase 4 — Tables, reservations and kitchen workflow
- Floor plan, table status, reservation overlap warning, KOT queue, preparation states and table close.
- Gate: complete dine-in lifecycle passes end-to-end.

### Phase 5 — Inventory, reports and customers
- Ingredient ledger, recipe costing, wastage, customer history, daily sales, shift close and monthly P&L.
- Gate: reports reconcile to transaction records; unknown costs are flagged.

### Phase 6 — QR menu and optional QR ordering
- Deploy public HTTPS menu, generate table QR codes and validate on a second phone.
- Gate: table identifier is correct and QR orders require staff confirmation before KOT.

### Phase 7 — Hardening and APK release
- Offline/reconnect tests, backup restore test, permissions/security review, printer compatibility test, Android device QA and EAS production APK build.
- Gate: acceptance tests pass and build artifact is verified. No Play Store submission without a separate explicit request.

## Open dependencies (must be confirmed before relevant phases)
- Actual Expo source repository/ZIP and linked Expo project.
- Owner's Android phone model and Android version.
- Exact receipt/KOT printer make, model, connection type and paper width.
- Whether a public domain/hosting is already owned.
- Payment gateway/provider details only if online payment is requested.
- Applicable tax configuration supplied by owner/accountant.
- Final owner review of menu items, conflicting prices and combo contents.

## Blueprint acceptance tests
- Dine-in order → add items/modifiers → send KOT → mark Ready → generate bill → split payment → print receipt → close table.
- Reservation overlap warning.
- Test print for each supported printer profile.
- Published table QR opens the correct table menu on a second phone.
- Admin price edit updates current menu but does not rewrite old sales.
- Restricted Staff price edit is denied and logged.
- Offline sale syncs without duplicate orders.
- Shift cash reconciliation and daily/monthly report export.
