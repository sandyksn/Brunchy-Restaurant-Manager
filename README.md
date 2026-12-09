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
5. The repository includes `.github/workflows/deploy-brunchy-pages.yml`; it validates the shared JSON and all 11 visual assets, then deploys the static site when changes reach `work/finalize-brunchy-2026-12-08`. After a successful deployment, open the site URL above and test it on a second phone.

The website is public when published. Do not add customer data, API keys, credentials or private operational records to this repository.

## App implementation
See [docs/IMPLEMENTATION_PLAN.md](./docs/IMPLEMENTATION_PLAN.md) for the approved product scope, printer, KOT, WhatsApp PDF sharing, website, offline sync, security and APK acceptance requirements.

**Important:** The landing page is not the POS backend, order database, staff portal or payment service. The Android APK remains the required app deliverable.

## Brunchy Club — memberships and campaigns

- Public customer information page: [club.html](./club.html).
- Dedicated visual reference artwork for all four membership plans and all seven campaigns: [assets/brunchy-club](./assets/brunchy-club/).
- Canonical shared configuration for website and future Android integration: [brunchy-club.json](./brunchy-club.json).
- Full business rules, exclusions, database requirements and acceptance tests: [docs/BRUNCHY_CLUB_MASTER_SPEC.md](./docs/BRUNCHY_CLUB_MASTER_SPEC.md).

The public page reads plan and campaign values from the JSON configuration. It is an information page only: online membership checkout is intentionally not enabled until a real payment provider, server-side payment verification and membership activation flow are implemented. The current repository branch contains the static website and implementation documentation; the Android application source is not present in this branch, so the mobile module still needs to be integrated into the actual Expo/React Native source project. Lucky Bill remains disabled pending legal review.
