import test from 'node:test';
import assert from 'node:assert/strict';
import { reservationOverlaps } from '../tables.ts';

test('reservation overlap detects intersecting intervals', () => {
  assert.equal(reservationOverlaps('2026-12-07T10:00:00.000Z',90,'2026-12-07T11:00:00.000Z',60),true);
});
test('back-to-back reservations do not overlap', () => {
  assert.equal(reservationOverlaps('2026-12-07T10:00:00.000Z',90,'2026-12-07T11:30:00.000Z',60),false);
});
test('non-overlapping reservations remain available', () => {
  assert.equal(reservationOverlaps('2026-12-07T10:00:00.000Z',60,'2026-12-07T12:00:00.000Z',60),false);
});
test('invalid duration is rejected', () => {
  assert.throws(()=>reservationOverlaps('2026-12-07T10:00:00.000Z',0,'2026-12-07T11:00:00.000Z',60));
});
