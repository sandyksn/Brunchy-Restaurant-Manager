import test from 'node:test';
import assert from 'node:assert/strict';
import { makePrintJobKey } from '../printer.ts';

test('original KOT job key is stable and duplicate-safe', () => {
  assert.equal(makePrintJobKey('kitchen_kot', 21, 7, 2), makePrintJobKey('kitchen_kot', 21, 7, 2));
});
test('receipt and KOT jobs are distinct', () => {
  assert.notEqual(makePrintJobKey('receipt', 21, null, 1), makePrintJobKey('kitchen_kot', 21, 7, 2));
});
test('explicit reprint gets a new unique job key', () => {
  assert.notEqual(makePrintJobKey('kitchen_kot', 21, 7, 2), makePrintJobKey('kitchen_kot', 21, 7, 2, 'new-request-id'));
});
