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

Validation performed: `npx tsc --noEmit` passed and `npx expo export --platform android` completed successfully in the development sandbox. No real-device workflow test has been performed. Manual stock ledger is connected. Recipe setup, recipe costing and automatic configured-recipe stock deduction were added in Level 5.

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
Fully enforced authorization, stronger PIN credential derivation and attempt throttling, KOT printing/printer adapters, CRM, sync/conflict resolution, verified backup/restore and full financial reporting remain pending. Seed menu is a starter subset and requires owner review before live use.

## Build
Run `eas build --platform android --profile preview` from this directory.
## Level 5 — Recipe management, costing and sale-based stock deduction
- Owner/Manager Recipe screen links each menu item to ingredient quantities per serving.
- Saved recipe lines display ingredient usage, unit cost, and estimated ingredient cost per menu item.
- Checkout checks configured recipes against available stock before deducting ingredients.
- Stock validation aggregates ingredient demand across the entire cart, preventing overselling caused by the same ingredient appearing in multiple recipes.
- Insufficient configured ingredient stock blocks the sale; no order remains saved after a failed stock check.
- Successful recipe usage is recorded as `sale` stock movements with order reference and audit event.
- Menu items without a recipe are explicitly reported after checkout; no stock is deducted for those items. Configure recipes before relying on automated inventory.

Validation after Level 5: `npx tsc --noEmit`, `npx expo export --platform android`, and `npx expo-doctor` (20/20) passed. Real-device testing of recipe setup, insufficient-stock checkout, and SQLite migration/recovery is still required.
## Level 6 — Reports, P&L estimates and database backup
- Owner/Manager Reports screen provides Today, last 7 days, last 30 days and all-time views.
- Sales totals, order counts and item-wise quantity/revenue are calculated from saved completed orders (up to the latest 5,000 locally loaded orders).
- Estimated recipe COGS is calculated for items with configured recipe lines; items missing recipe costs are flagged.
- Indicative balance subtracts known recipe COGS and recorded operating expenses from sales. It is explicitly not statutory net profit and excludes unknown recipe costs, tax treatment, wastage variance and unrecorded expenses.
- PDF report export uses the native print/share flow.
- Owner-only full SQLite backup export creates a `.db` file through the system share sheet.
- Owner-only restore selects a SQLite backup, checks `PRAGMA integrity_check`, then copies it into the app database. Restore replaces current local data; make a backup first.
- Added Expo FileSystem and DocumentPicker native modules for backup/restore flows.

Validation after Level 6: `npx tsc --noEmit`, `npx expo export --platform android`, `npx expo-doctor` (20/20), and `git diff --check` passed. Backup/restore and PDF sharing have not yet been exercised on a physical Android device; test with a separate backup copy before using restore on live data.
## Level 7 — Customer CRM and loyalty tracking
- Added a local SQLite customer directory with unique 10-digit mobile number, customer name, lifetime spend, visit count and loyalty points.
- Customer profiles can be created/updated from the Customer CRM screen; name/mobile search is available.
- POS supports attaching an existing customer to a bill. Customer name and phone are snapshotted on the order for historical reference.
- Successful linked bills increment visit count and lifetime spend. Loyalty accrual is currently fixed at 1 point per completed ₹100 paid (whole ₹100 blocks); point redemption/reward catalogue is not enabled.
- Customer CRM shows repeat-customer status, total visits, lifetime spend, points and last 100 linked orders.
- Customer profile writes are included in the audit log. Customer data stays on the device's local SQLite database and is included in the full database backup.
- Customer mobile number is treated as personal data; restrict device access and protect backup files. No cloud sync or WhatsApp message sending is implemented.

Validation after Level 7: `npx tsc --noEmit`, `npx expo export --platform android`, `npx expo-doctor` (20/20) and `git diff --check` passed. Physical-device checkout/customer linkage and loyalty accrual tests are still required.
## Level 8 — Digital receipts, WhatsApp sharing and point redemption
- Order History now offers a printable/shareable PDF receipt per bill, including restaurant branding, bill number, timestamp, customer snapshot, line items, discount, tax and paid total.
- For bills linked to a customer mobile number, the WhatsApp action opens the official `wa.me` chat with a prefilled bill summary. A staff member must review and tap Send; no message is sent automatically. Ten-digit Indian numbers are prefixed with country code 91.
- The PDF is shared separately through Android's system share sheet; the user can choose WhatsApp or another installed app. App availability and PDF delivery must be checked on a physical device.
- POS supports redemption of whole loyalty points at ₹1 per point, limited to the customer's available points and bill subtotal. Redemption is recorded in the audit log and deducted from the customer's points after successful checkout; points are earned at 1 per full ₹100 of net paid amount.
- Reward catalogues, custom reward campaigns, automatic WhatsApp sending and cloud messaging are not included.

Validation after Level 8: `npx tsc --noEmit`, `npx expo export --platform android`, `npx expo-doctor` (20/20) and `git diff --check` passed. Physical-device PDF rendering, share-sheet target selection, WhatsApp handoff and loyalty redemption require testing.

### Level 9 — Receipt print layouts
- Added compact thermal-style receipt HTML layouts for 58mm and 80mm paper widths.
- Order History exposes separate Print 58mm and Print 80mm actions using the Android system print dialog (`expo-print`).
- Existing PDF save/share and WhatsApp handoff remain available.
- This is system print-dialog support only. Direct Bluetooth discovery/pairing, printer-specific ESC/POS commands, cutter/drawer control and physical printer validation are not implemented or verified; compatibility depends on an installed Android print service/printer plugin.
- No new native dependency added. APK build and physical printer test are pending.


### Level 10 — Supplier directory and purchase capture
- Added a local SQLite supplier directory with supplier name and optional mobile number.
- Inventory now accepts purchase quantity and unit cost; saving a purchase increases ingredient stock, updates its current unit cost, and writes a supplier-linked purchase entry when a supplier exists.
- Purchase entries include ingredient, quantity, unit cost, total amount, timestamp and staff role; data is included in the existing full-database backup because it resides in SQLite.
- Current UI associates purchases with the first saved supplier automatically; supplier selection per transaction, supplier balances/payables, invoice attachment and a dedicated purchase-history screen are not included yet.
- Owner/Manager only. APK build and on-device validation remain pending.


### Level 11 — Expanded menu catalogue
- Added an idempotent first-run menu import for the known Brunchy dishes across burgers, momos, noodles, Maggi, pizza, rice, pasta, rolls, soups, egg specials, beverages, mojitos and combos.
- Includes current confirmed prices such as Lemon Soda Mojito ₹80, Burger + Momos Combo ₹189, Veg Burger ₹30, and known half/full or regular/large price variants.
- Existing menu rows are preserved; matching names are not inserted again. New custom menu items now accept a category instead of always being stored as Custom.
- Important: this is the complete set of dish names and prices available in the recorded project context, not a claim that every item from any unprovided final menu image has been imported. Please verify final menu completeness and prices in the app before live billing.
- APK build and device testing remain pending.


### Level 12 — Menu editing and price management
- Owner/Manager can now edit an existing menu item's name, category and rupee price without creating a duplicate row.
- Updates preserve the menu item ID, so linked recipes and historical order references remain attached to the same record.
- Every edit is written to the audit log with the actor role and updated values.
- Half/Full and Regular/Large variants remain separately editable menu records.
- Combo items can be renamed/repriced like other menu entries; editing the actual list of dishes contained inside a combo is not yet implemented.
- Syntax check completed on the sandbox checkout; full TypeScript/Expo validation and APK/device testing remain pending.


### Level 13 — Combo Builder and component stock handling
- Owner/Manager can create a combo with a name, selling price, component menu items and whole-number quantities.
- Nested combos are blocked. Saving an existing combo name in the Combos category replaces its component list and updates its price; otherwise a new combo menu item is created.
- Combo definitions are stored in SQLite in `combo_components`, linked to stable menu item IDs and included in the full database backup.
- POS checkout expands sold combos into their component quantities for recipe-based stock deduction. Kitchen ticket still shows the combo as one ordered line.
- Audit log records combo creation/updates. Saved combo contents are displayed in Menu Manager.
- Limitation: combo components do not yet automatically generate separate KOT preparation lines, and no component-level choice/substitution rules are supported. Combo items need recipes configured on each constituent dish for ingredient stock deduction.
- Syntax transpilation and `git diff --check` passed. Full TypeScript/Expo build, APK build and device testing remain pending.


### Level 14 — Purchase history and supplier selection
- Purchase capture now lets Owner/Manager explicitly choose a saved supplier or record a purchase without a supplier.
- Recent purchase history displays ingredient, quantity/unit, supplier, unit cost, total cost and timestamp (latest 100 entries).
- Purchase history reloads after a purchase and on app initialization. Entries remain in SQLite and full database backup.
- Supplier payable balances, vendor payments, invoice attachments and purchase returns are not implemented.
- Syntax transpilation and `git diff --check` passed; full TypeScript/Expo validation, APK build and device testing remain pending.


### Level 15 — Supplier Payables and Vendor Payments
- Added a SQLite vendor-payments ledger with supplier, amount (paise), payment method, optional reference/note, timestamp and actor role. Existing databases create the table through an additive, idempotent startup migration; the new table is part of the full SQLite backup.
- Stock screen shows supplier-wise purchase totals, payments recorded and outstanding balance. Balances are calculated from purchases linked to that supplier minus vendor payments.
- Owner/Manager can record Cash, UPI or Bank payments against the selected supplier. The app rejects zero/invalid amounts and payments greater than the current outstanding balance.
- Recent vendor payment history shows supplier, amount, method, note and timestamp (latest 50). Payment actions are written to the audit log.
- Purchases recorded without a supplier do not appear in any supplier payable balance. This is a simple cash/payables ledger: invoice attachments, purchase returns, credit notes, supplier opening balances and formal accounting reconciliation are not included.
- Validation: esbuild TSX syntax transpilation and `git diff --check` passed in the sandbox. The Expo TypeScript project check could not be completed because the sandbox checkout lacks the Expo base TypeScript config/dependencies. APK build and physical-device testing remain pending.


### Level 16 — Combo Component Lines in Kitchen Tickets
- POS checkout now writes the sold combo as a parent KOT line and expands its configured component list into additional kitchen lines, with each component quantity multiplied by the sold combo quantity.
- Component lines carry a note identifying the parent combo (for example, “Included in Couple Combo”). KOT display includes line notes, so kitchen staff can distinguish combo components from separately sold dishes.
- Existing combo stock deduction remains based on the same component definitions. Combos without configured components continue to appear as a single KOT line.
- This level does not add component substitution, customer choice/customization, per-component preparation status, or a separate KOT screen workflow for combo groups.
- Validation: TSX syntax transpilation and `git diff --check` passed in the sandbox. Full Expo TypeScript validation, APK build and physical-device kitchen workflow testing remain pending.


### Level 17 — Login lockout and security audit
- Owner PIN setup and staff PIN creation now require at least six numeric digits.
- Login failures are counted per normalized username in Android SecureStore. Five failed attempts trigger a 60-second lockout that survives an app restart; a successful login clears that username's failure counter and lockout.
- Failed authentication attempts are recorded in the SQLite audit log without storing the submitted PIN. Staff enable/disable actions are also audited with the affected account and acting Owner role.
- Existing staff PIN hashes remain on the current salted SHA-256 scheme for compatibility. A memory-hard KDF migration, comprehensive action-by-action authorization review, device-integrity controls and server-side identity enforcement are not included; this remains an offline, local-device app.
- Validation: esbuild TSX syntax transpilation and `git diff --check` passed. Full Expo TypeScript validation, APK build and physical-device login/lockout testing remain pending.


### Level 18 — Loyalty reward catalogue
- Owner/Manager can create a local reward catalogue with a reward name and required points.
- Staff can select a customer, choose an available reward and redeem it when the customer's points balance is sufficient.
- Redemption runs in a SQLite transaction, deducts points, stores a redemption history row and writes an audit event.
- Reward catalogue and redemption history are stored in the local database and included in the full database backup.
- This is an in-store points reward flow; it does not automatically create a bill discount or send a WhatsApp message.
- TypeScript, Expo export and Android-device validation are pending in the non-APK validation workflow. The final APK build remains deliberately deferred until the feature audit and tests are complete.
