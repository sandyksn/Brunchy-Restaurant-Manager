# Phase 3 — KOT & Printer Acceptance

## Automated checks
Run from `android-app`:
```bash
npm install --no-package-lock
npm run test:pos
npm run test:printer
npm run typecheck
```
GitHub Actions currently reports success for POS arithmetic tests, printer job key tests and TypeScript typecheck.

## Implemented
- Local profiles for receipt, hot-kitchen and beverage stations.
- 58mm/80mm paper-width configuration and profile enable/disable.
- KOT print and explicit reprint actions.
- Receipt print and explicit reprint action.
- Test print page and print-job history.
- Stable original job keys suppress accidental duplicate print submissions.
- Explicit reprints use a new unique job key.
- Print job status distinguishes queued, handed_off and failed.
- Bill PDF generation and Android share sheet remain available.

## Manual acceptance on the owner's phone
1. Open Home → Printer; verify the three default profiles appear.
2. Set the actual receipt printer paper width to 58mm or 80mm.
3. Tap Test Print and confirm the paper physically prints.
4. Create a clearly marked test sale; print its receipt once.
5. Tap Print again and verify the original job is not duplicated; use Reprint only for an intentional copy.
6. Send a test order to KOT; print it once and verify the item names, quantities and notes.
7. Tap Print KOT again and verify duplicate suppression; use Reprint KOT only when required.
8. Verify print-job history shows handoff or failure and that failed jobs remain visible.
9. Generate a bill PDF and share it to WhatsApp; verify the correct recipient and bill before tapping Send.

## Hardware limitation
The app currently hands print content to Android's system print dialog. It does not yet implement direct Bluetooth Classic/BLE, USB-host or LAN ESC/POS drivers. System dialog handoff is not a physical printer acknowledgement. Exact printer make/model, firmware, transport and paper width are required before selecting and validating a direct adapter.
