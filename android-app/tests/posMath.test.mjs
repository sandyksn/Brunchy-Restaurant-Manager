import test from 'node:test';
import assert from 'node:assert/strict';
import { calculateBill, arePaymentsBalanced } from '../posMath.ts';

test('calculates flat discount and tax in paise', () => {
  const bill = calculateBill({ subtotal: 199.99, discount: 20, taxRate: 5 });
  assert.equal(bill.subtotalPaise, 19999);
  assert.equal(bill.discountPaise, 2000);
  assert.equal(bill.taxPaise, 900);
  assert.equal(bill.totalPaise, 18899);
});

test('loyalty discount cannot reduce subtotal below zero', () => {
  const bill = calculateBill({ subtotal: 50, discount: 20, loyaltyDiscount: 80, taxRate: 0 });
  assert.equal(bill.discountPaise, 5000);
  assert.equal(bill.totalPaise, 0);
});

test('rejects invalid tax rates', () => {
  assert.throws(() => calculateBill({ subtotal: 100, taxRate: 101 }));
});

test('split payments must exactly match grand total in paise', () => {
  assert.equal(arePaymentsBalanced([{amount: 100},{amount: 50.25}],150.25),true);
  assert.equal(arePaymentsBalanced([{amount: 100},{amount: 50}],150.25),false);
  assert.equal(arePaymentsBalanced([],0),false);
});
