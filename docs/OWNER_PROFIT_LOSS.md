# Owner Dashboard — Profit & Loss

## Navigation
Add a dedicated **Profit & Loss** tab inside the Owner section. It must be visible only to an authenticated, active owner account. Managers and staff must not see or access this tab or its data.

## Reporting periods
- Today
- Yesterday
- This week
- This month
- Custom date range

## Owner summary
Show:
- Net sales from completed orders in the selected period.
- Cost of goods sold (COGS), entered as cost_of_goods expenses until recipe-level inventory consumption is implemented.
- Gross profit = net sales - COGS.
- Operating expenses.
- Net profit/loss = gross profit - operating expenses.
- Profit margin = net profit/loss / net sales × 100 (show — when sales are zero).

## Expense entry
Owner can add, edit and delete expense records with:
- Expense date
- Type: cost_of_goods or operating
- Category
- Description
- Amount (INR, positive only)
- Payment method: cash, UPI, card, bank, other
- Optional reference/note

Do not treat inventory purchases as automatically consumed COGS. Until recipe/BOM stock deduction exists, owner must classify ingredient/food costs explicitly as cost_of_goods. Avoid double-counting stock purchases and COGS.

## Data and security
- Store expense rows in public.business_expenses with RLS enabled and no public/anon policies.
- Read/write only through authenticated server routes that verify the user's active staff_profiles row and role = owner before using server-only service credentials.
- Never expose SUPABASE_SERVICE_ROLE_KEY in a browser or mobile bundle.
- Aggregate completed orders only; exclude cancelled orders. Clearly label the revenue basis and payment-status handling in the UI.
- Audit create/update/delete operations with actor and timestamps; consider soft-delete/audit log before production.
- Currency is INR (₹). Use Indian number formatting.
- Do not claim GST-compliant P&L or certified accounting output.

## Current implementation status
- Supabase table business_expenses created; RLS enabled, no public policies.
- Owner-only API routes, authentication, UI tab, charts, exports and tests are still pending.
- Existing V6 source is a Next.js POS web application, while the GitHub repository currently contains only a static landing/menu website. Do not treat either as an Android APK source.
- Android APK remains the required final deliverable. Locate the actual Expo app source/project before claiming the native Owner tab is implemented.
