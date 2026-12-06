# Phase 2 Menu & POS Acceptance Tests

## Implemented in the Phase 2 branch
- Android POS search and category filtering.
- Android cart quantity increment/decrement and line removal.
- Dine-in, takeaway, pickup and delivery order types.
- Optional table/address and order notes saved locally, shown in order history/receipt, and sent during cloud sync.
- Paise-based bill arithmetic helper and split-payment exact reconciliation.
- Authenticated responsive web POS at `pos.html`.
- Authenticated menu catalog Edge Function `pos-catalog`.
- Supabase category and modifier catalog schema foundation.
- Server-side bill total and payment allocation validation in `record_pos_order`.

## Automated tests
Run from `android-app`:
```bash
npm install --no-package-lock
npm run test:pos
npm run typecheck
```

Tests cover:
- Decimal rupee amounts converted to integer paise.
- Flat and loyalty discounts.
- Tax rounding to paise.
- Invalid tax rates.
- Split-payment reconciliation.

GitHub Actions runs the same POS tests and TypeScript typecheck on Phase 2 branch pushes and pull requests to main.

## Manual acceptance required before production
1. On Android, add two different menu items, increment/decrement quantities and remove one line.
2. Create a dine-in bill with a table number and notes; confirm the receipt and KOT retain the details.
3. Create takeaway, pickup and delivery bills and confirm the selected type is saved locally and synced.
4. Create a split payment and verify the amounts exactly match the bill total.
5. Repeat a cloud sync and confirm duplicate client order IDs do not create duplicate bills.
6. Sign in to the web POS with an active staff account, load catalog and save a clearly marked test bill.
7. Confirm staff without an active profile cannot read catalog or save a bill.
8. Verify a historical bill remains unchanged after editing a menu item price.

## Not yet accepted / follow-on work
- Modifier and variant assignment/selection UI (database foundation is present; current half/full and regular/large menu entries remain separate rows).
- Full web menu administration UI and role/permission matrix beyond active staff gate.
- Physical printer tests and Bluetooth/USB/LAN printer drivers.
- Owner's actual device QA, QR camera test and offline/reconnect test.
- Owner confirmation of all public menu prices and applicable tax configuration. Tax stays at 0 by default.
- Real OTP email delivery requires SMTP/rate-limit configuration; do not repeatedly request OTP links after a provider rate-limit error.
