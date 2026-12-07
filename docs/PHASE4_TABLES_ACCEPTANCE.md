# Phase 4 — Tables & Reservations Acceptance

## Automated checks
Run from `android-app`:
```bash
npm install --no-package-lock
npm run test:pos
npm run test:printer
npm run test:tables
npm run typecheck
```

The reservation unit tests verify overlapping intervals, back-to-back bookings, non-overlapping bookings and invalid duration rejection.

## Implemented in this phase branch
- Local dining table master with unique table labels and seating capacity.
- Table status: available, occupied, reserved and cleaning.
- Reservation records with customer name/mobile, party size, optional table assignment, date/time, duration and notes.
- Capacity validation: a reservation cannot exceed the selected table capacity.
- Same-table overlap prevention for active booked/seated reservations.
- Tables screen: add tables, update floor status, create bookings, seat guests, cancel bookings and complete reservations.
- POS Dine-In now requires selection of a configured table; a cleaning table cannot be selected.
- Saving the paid Dine-In bill and creating its KOT marks the selected table Occupied.
- Order History shows OPEN/CLOSED table service state and provides Close Table / Release.
- Closing a dine-in order releases the table only when no other open dine-in order remains for that table; the action is audit-logged.
- Existing dine-in history is migrated as already closed so old bills do not block table release.

## Manual acceptance on Android
1. Create Table 1 with 4 seats and Table 2 with 2 seats.
2. Create a 4-person reservation for Table 1.
3. Attempt another reservation on Table 1 that overlaps in time; the app must reject it.
4. Create a back-to-back booking beginning when the first reservation ends; it should be allowed.
5. Attempt a 5-person reservation on Table 1; it must be rejected for capacity.
6. Seat a booked guest and confirm the table becomes occupied.
7. Create a Dine-In POS bill for the selected table and confirm KOT is created and table stays Occupied.
8. Close the table from Order History; confirm the table becomes Available.
9. Confirm a table is not released if another open order still references it.
10. Complete or cancel a reservation and confirm the table returns to available.
11. Verify reservations, table status and bill closure state remain after closing and reopening the app.

## Remaining work
- Add multi-table split/merge handling, table transfer, and full floor-plan layout.
- Add visual floor-plan layout and reservation reminders.
- Run the manual acceptance steps on the owner's Android phone and test edge cases with concurrent staff actions.
