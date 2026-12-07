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

## Universal Android printer setup
The default route is Android's system print framework. It can work with printers exposed by an installed Android Print Service, including supported manufacturer services, Mopria/IPP, network printers and Android-supported USB printers.

1. Install the printer manufacturer's Android app or a compatible service such as Mopria Print Service.
2. Connect the printer using the method supported by that printer (same Wi-Fi network, Android Bluetooth pairing, or supported USB/OTG).
3. Enable the service in Android Settings → Printing (the exact menu label varies by Android version and manufacturer).
4. Open Brunchy → Printer → Test Print.
5. Select the detected printer in the Android print dialog and confirm that paper physically prints.

## Compatibility limitation
This is the broadest generic Android path, not a guarantee for every printer. ESC/POS-only Bluetooth Classic/BLE, USB-host and raw TCP/LAN thermal printers may not appear in Android Print Services. Those require dedicated model/protocol adapters and physical testing. Because no printer is currently available, no direct thermal transport can honestly be marked hardware-verified. A print-dialog handoff is not proof of physical output.
