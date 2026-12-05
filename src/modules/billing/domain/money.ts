/** Integer paise arithmetic to guarantee zero floating-point drift on INR amounts. */
export function toPaise(amount: string | number): number {
  const num = typeof amount === "string" ? Number(amount) : amount;
  if (!Number.isFinite(num)) {
    throw new Error(`Invalid monetary value: ${amount}`);
  }
  return Math.round(num * 100);
}

export function fromPaise(paise: number): string {
  return (paise / 100).toFixed(2);
}

export function calculateProratedRentPaise(
  monthlyRatePaise: number,
  daysOccupied: number,
  daysInMonth: number,
): number {
  if (daysOccupied <= 0 || daysInMonth <= 0) return 0;
  if (daysOccupied >= daysInMonth) return monthlyRatePaise;
  return Math.round((monthlyRatePaise * daysOccupied) / daysInMonth);
}

export function calculateRefundableBalancePaise(input: {
  depositHeldPaise: number;
  unpaidDuesPaise: number;
  damageDeductedPaise: number;
}): number {
  const net = input.depositHeldPaise - input.unpaidDuesPaise - input.damageDeductedPaise;
  return Math.max(0, net);
}
