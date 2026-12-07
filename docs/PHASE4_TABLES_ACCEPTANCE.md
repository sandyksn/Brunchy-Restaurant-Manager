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

## Manual acceptance on Android
1. Create Table 1 with 4 seats and Table 2 with 2 seats.
2. Create a 4-person reservation for Table 1.
3. Attempt another reservation on Table 1 that overlaps in time; the app must reject it.
4. Create a back-to-back booking beginning when the first reservation ends; it should be allowed.
5. Attempt a 5-person reservation on Table 1; it must be rejected for capacity.
6. Seat a booked guest and confirm the table becomes occupied.
7. Complete or cancel the reservation and confirm the table returns to available.
8. Verify reservations and table status remain after closing and reopening the app.

## Remaining work
- Link POS dine-in orders to table occupancy and bill-close lifecycle.
- Add visual floor-plan layout and reservation reminders.
- Run the manual acceptance steps on the owner's Android phone and test edge cases with concurrent staff actions.
