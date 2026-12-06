export type BillInputs = {
  subtotal: number;
  discount?: number;
  loyaltyDiscount?: number;
  taxRate?: number;
};

export type BillTotals = {
  subtotal: number;
  discount: number;
  taxable: number;
  tax: number;
  total: number;
  subtotalPaise: number;
  discountPaise: number;
  taxPaise: number;
  totalPaise: number;
};

export function toPaise(value: number): number {
  if (!Number.isFinite(value)) throw new Error('Amount must be a finite number.');
  return Math.round((value + Number.EPSILON) * 100);
}

/** All bill arithmetic is performed in integer paise; tax is rounded to the nearest paise. */
export function calculateBill(input: BillInputs): BillTotals {
  const subtotalPaise = toPaise(input.subtotal);
  const discountInput = toPaise(input.discount ?? 0) + toPaise(input.loyaltyDiscount ?? 0);
  const taxRate = input.taxRate ?? 0;
  if (subtotalPaise < 0 || discountInput < 0 || !Number.isFinite(taxRate) || taxRate < 0 || taxRate > 100) {
    throw new Error('Invalid subtotal, discount or tax rate.');
  }
  const discountPaise = Math.min(subtotalPaise, discountInput);
  const taxablePaise = subtotalPaise - discountPaise;
  const taxPaise = Math.round(taxablePaise * taxRate / 100);
  const totalPaise = taxablePaise + taxPaise;
  return {
    subtotal: subtotalPaise / 100,
    discount: discountPaise / 100,
    taxable: taxablePaise / 100,
    tax: taxPaise / 100,
    total: totalPaise / 100,
    subtotalPaise, discountPaise, taxPaise, totalPaise,
  };
}

export function arePaymentsBalanced(payments: { amount: number }[], total: number): boolean {
  if (!Array.isArray(payments) || payments.length === 0) return false;
  try {
    const sum = payments.reduce((acc, payment) => {
      const amount = toPaise(payment.amount);
      if (amount < 0) throw new Error('Negative payment amount.');
      return acc + amount;
    }, 0);
    return sum === toPaise(total);
  } catch {
    return false;
  }
}
