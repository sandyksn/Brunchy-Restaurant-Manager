# Brunchy Restaurant Manager

Android-first restaurant operations system for Brunchy Restaurant.

## Public landing website
The responsive, mobile-first landing page is in [index.html](./index.html). It is an original, dependency-free static site licensed under MIT. It is designed for free hosting on GitHub Pages.

Expected project site URL after Pages is enabled and the deployment workflow succeeds:
https://sandyksn.github.io/Brunchy-Restaurant-Manager/

## Publish the landing page
1. Open repository **Settings → Pages**.
2. Under **Build and deployment → Source**, select **GitHub Actions**.
3. Save the setting.
4. Open **Actions** and check the **Deploy Brunchy landing page to GitHub Pages** workflow.
5. After a successful deployment, open the site URL above and test it on a second phone.

The website is public when published. Do not add customer data, API keys, credentials or private operational records to this repository.

## App implementation
See [docs/IMPLEMENTATION_PLAN.md](./docs/IMPLEMENTATION_PLAN.md) for the approved product scope, printer, KOT, WhatsApp PDF sharing, website, offline sync, security and APK acceptance requirements.

**Important:** The landing page is not the POS backend, order database, staff portal or payment service. The Android APK remains the required app deliverable.


## Phase 1 custom ERP work

- `manager.html` is a staff-only web dashboard shell. It requires the GitHub Pages URL to be added to Supabase Auth Redirect URLs before magic-link login can return to the page.
- `sync-pos-order` is an authenticated Edge Function for idempotent POS order ingestion. It requires an active `staff_profiles` record and writes through the service-side `record_pos_order` RPC.
- Android completed sales are stored locally first in `cloud_sync_outbox`; cloud delivery is retried from the Home dashboard after a staff cloud session is active.
- `manager-dashboard` is an authenticated read-only sales dashboard API restricted to active owner/manager profiles.
- Online payment secrets and printer hardware configuration remain separate deployment dependencies; no secrets are stored in this repository.


## Supabase Auth redirect allow-list
Before using the web manager dashboard, add the deployed GitHub Pages URL ending in `/manager.html` to **Authentication → URL Configuration → Redirect URLs**. Keep the Android redirect `brunchy://auth/callback` as well. The public Supabase publishable key in client code is intended for public clients; service-role credentials are never placed in the app or website.


## Phase 2 — Menu & POS

- `pos.html` is an authenticated, online-only staff POS for desktop/tablet/mobile browsers. It uses the `pos-catalog` Edge Function for available menu items and `sync-pos-order` for idempotent sale creation.
- Android POS adds menu search, category filters, editable cart quantities, remove-line controls, order types (dine-in/takeaway/pickup/delivery), table/address and order notes. Completed sales retain these fields locally and send them in the cloud sync payload.
- Supabase catalog foundation adds menu categories, modifier groups/options and item-to-modifier-group links. Modifier configuration UI and modifier price capture are planned for the next Phase 2 increment; no modifier options are seeded automatically.
- Web POS requires an internet connection. Android remains the offline-first POS. Payment methods are recorded as cash/UPI/card split allocations; no online payment gateway is enabled by this work.
- Tax defaults to 0 and remains unconfigured until the owner/accountant confirms applicable settings.
- After GitHub Pages deployment, add `https://sandyksn.github.io/Brunchy-Restaurant-Manager/pos.html` to Supabase Auth Redirect URLs.


## Phase 3 — KOT & Printer Subsystem

- Android `Printer` quick action includes receipt/hot-kitchen/beverage station profiles, 58/80mm paper width, enable/disable, test print and print-job history.
- KOT cards provide Print KOT and explicit Reprint KOT actions. The local queue uses stable job keys to suppress accidental duplicate original prints; intentional reprints create unique IDs.
- Print status is recorded as `handed_off` only after Android's system print dialog returns. This does not prove physical paper output.
- Existing bill PDF generation and Android share-sheet handoff are retained for customer/WhatsApp sharing.
- Direct Bluetooth/USB/LAN printer adapters are not claimed as complete; exact printer model, firmware, transport and paper width must be verified first.
