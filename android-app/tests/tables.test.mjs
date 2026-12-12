import test from 'node:test';
import assert from 'node:assert/strict';
import { reservationOverlaps, deriveTableStatus } from '../tables.ts';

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

test('open orders keep a table occupied', () => {
  assert.equal(deriveTableStatus(1, []),'occupied');
});
test('seated reservations keep a table occupied', () => {
  assert.equal(deriveTableStatus(0, [{status:'seated'}]),'occupied');
});
test('booked future reservations keep a table reserved', () => {
  assert.equal(deriveTableStatus(0, [{status:'booked'}]),'reserved');
});
test('table becomes available only without open orders or active reservations', () => {
  assert.equal(deriveTableStatus(0, []),'available');
});
