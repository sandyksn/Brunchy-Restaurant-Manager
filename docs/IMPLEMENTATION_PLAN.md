# Brunchy Restaurant Manager — Implementation Plan

Status: active implementation. Android Expo/React Native source, a public website, Supabase backend and EAS project are present. Features below distinguish existing code from acceptance-tested behavior.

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
- [x] Expo/React Native source and existing public website inspected.
- [x] Package manifest, Expo config, EAS config, app identifiers, dependencies, Git history and secret handling reviewed.
- [x] Expo project linkage and Android application ID confirmed.
- Gate: source tree and build configuration are present and reviewed — passed.

### Phase 1 — Foundation (in progress)
- [x] Preserve current Android feature set and develop on `feat/phase1-custom-erp`.
- [x] Add local offline-first cloud sync outbox for completed POS sales.
- [x] Add idempotent cloud order ID, payment ledger and sync event schema.
- [x] Add authenticated `sync-pos-order` Edge Function; service-role RPC checks active staff profile and only grants RPC execution to service role.
- [x] Add authenticated read-only `manager-dashboard` Edge Function and web dashboard page.
- [ ] Validate owner magic-link login and actual order sync with a real owner session.
- [ ] Complete Android build and device smoke test.
- [ ] Extend outbox to menu, inventory, expenses, customers and staff changes.
- Gate: Admin and restricted Staff accounts demonstrate correct access boundaries; sales sync is idempotent and survives offline/reconnect.

### Phase 2 — Menu and POS (implementation started)
- [x] Add searchable/category-filtered Android POS menu and editable cart quantity controls.
- [x] Add dine-in, takeaway, pickup and delivery selection, table/address and order notes to local sales and cloud sync.
- [x] Add web staff POS at `pos.html` with authenticated catalog, cart, discounts, tax input (0 by default), split payments and idempotent cloud checkout.
- [x] Add Supabase catalog foundation for categories and modifier groups/options.
- [x] Strengthen cloud bill validation: subtotal - discount + tax must equal total; payment allocations must equal total.
- [ ] Add Android/web modifier selection and variant grouping UI; existing portion/size entries remain separate menu items until owner approves consolidation.
- [ ] Verify Brunchy menu data and resolve conflicting prices before replacing any seeded values.
- [ ] Run Android and web sample-bill reconciliation, historical bill immutability and staff role acceptance tests.
- Gate: sample bills reconcile exactly and historical bills remain unchanged after menu edits.

### Phase 3 — KOT and printer subsystem (implementation started)
- [x] Add local receipt/hot-kitchen/beverage printer profiles with 58/80mm paper-width settings.
- [x] Add idempotent print-job queue and explicit reprint IDs to prevent accidental duplicate KOT/receipt jobs.
- [x] Add KOT print and reprint actions, printer test page, profile enable/disable and print-job history.
- [x] Preserve local bill PDF generation and Android share-sheet handoff for WhatsApp/customer sharing.
- [x] Report system print-dialog handoff honestly; do not claim physical print success without device acknowledgement.
- [x] Add universal Android Print Service onboarding guidance for manufacturer services, Mopria/IPP and Android-supported USB/Wi-Fi printers.
- [ ] Add exact model-specific Bluetooth Classic/BLE, USB-host or LAN ESC/POS adapters after a printer model is available for validation.
- [ ] Verify copies, cutter, density, encoding, station routing and real paper output on physical hardware.
- Gate: receipt and KOT tests pass on exact supported printer models; duplicate KOT test passes.

### Phase 4 — Tables, reservations and kitchen workflow (implementation started)
- [x] Add local table master with capacity and available/occupied/reserved/cleaning status.
- [x] Add reservation records with customer, party size, duration, optional table assignment and notes.
- [x] Reject overlapping reservations for the same table and reject party sizes above table capacity.
- [x] Add Android Tables screen for table status, reservation creation, seating, cancellation and completion.
- [ ] Connect POS dine-in orders to table lifecycle and auto-update occupancy on bill close.
- [ ] Add floor-plan layout, reservation reminders and stronger role/permission acceptance tests.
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


## Additional owner-approved requirements: WhatsApp and primary website

### WhatsApp bill delivery
- Generate a finalized bill PDF locally on the Android device; PDF creation must not depend on a working receipt printer or internet connection.
- Save the PDF in app-managed storage with a stable bill ID and provide Android share-sheet handoff to WhatsApp, including a prefilled message where supported.
- Provide explicit actions: Save PDF, Share PDF, Print, Retry Print, and Resend. The operator selects/confirms the customer and destination before sharing.
- Record delivery intent/status separately from payment status. A bill is not marked as delivered merely because WhatsApp was opened; mark shared only when the share flow returns a reliable result, otherwise show status as user action required/unknown.
- If the business later enables WhatsApp Business Platform Cloud API, add a server-side integration for sending PDF documents and tracking message IDs/status webhooks. Keep API tokens on the server, never in the APK or Git repository.
- Cloud API activation depends on the owner's WhatsApp Business Account, registered phone number, Meta configuration, customer opt-in/consent, applicable messaging rules and current Meta pricing. Do not promise fully automatic sending until these dependencies are completed.
- Default workflow is user-initiated share from the phone; automatic API sending is an optional later phase. Never send a customer's bill without an authorized staff action and correct recipient confirmation.

### Primary public website — Google Sites first
- If Brunchy has no existing approved website, use a free Google Sites site as the primary public brand/landing website, subject to the owner creating/publishing it under an account they control.
- Suggested pages: Home, Menu, Offers, About Brunchy, Contact & Location, and Order/QR Menu.
- Publish with public viewing enabled and verify the published URL on a second phone before printing QR codes or distributing links.
- A custom domain is optional and requires a domain the owner owns; do not purchase one or change DNS without explicit approval.
- Google Sites is a public information/landing layer only. It is not the POS backend, database, staff portal, inventory engine or real-time order server.
- If live QR menu/cart/order submission needs capabilities Google Sites cannot provide, host that specific app/API on a suitable service and link or embed it from the Google Sites primary website. Do not pretend a static landing page implements live ordering.
- Create/publish the Google Site only while signed into the owner's Google account or through an explicitly authorized connected workflow. Never claim it is published without verifying the live URL.

## Updated delivery sequence
- Phase 2/3: add local bill-PDF generation and Android share-sheet WhatsApp handoff alongside billing and printer failover.
- Phase 6: establish the Google Sites primary landing page, then connect the verified public menu/QR ordering service if required.
- Later optional integration: WhatsApp Business Cloud API after the owner completes Meta business setup and approves any applicable charges.


## Confirmed owner choices (2026-12-05)
- WhatsApp mode: **both**. Implement free, staff-initiated Android PDF share-sheet handoff first; plan WhatsApp Business Platform Cloud API as a later optional integration after Meta onboarding, consent, credentials and pricing are verified.
- Website mode: **Google Sites guide**. Owner will create/publish the free Google Sites primary landing site using their own Google account. Provide phone-first instructions; Google’s official editor instructions currently describe creation/editing on a computer, so Android browser Desktop site mode may be attempted but is not guaranteed to expose every editor control.
- Do not create or publish a site, register a domain, enable paid API messaging, or send real customer messages without the owner's account-side action and explicit approval.


## Superseding website decision (2026-12-05)
- Owner requested that the assistant create the landing page using a free open-source approach rather than requiring Google Sites.
- Implemented an original, dependency-free, responsive static landing page at repository root: `index.html`.
- Added MIT license and a GitHub Actions workflow at `.github/workflows/deploy-pages.yml` to publish through GitHub Pages.
- GitHub Pages is available for public repositories on GitHub Free. Repository Pages publishing source still needs to be enabled as **GitHub Actions** in Settings → Pages if it is not already enabled. Do not state the site is live until the workflow completes successfully and the public URL is verified.
- Expected URL after successful deployment: `https://sandyksn.github.io/Brunchy-Restaurant-Manager/`.
- Landing page currently uses only confirmed brand, tagline, city/region and menu-category context. Exact phone number, street address, hours, live offers, menu prices and order/payment links are intentionally omitted until verified.
- The landing page is a public brochure site only; it does not implement POS, live stock, online payment, order backend or WhatsApp API.
- Google Sites is no longer the selected primary landing-page host unless the owner later changes this decision.
