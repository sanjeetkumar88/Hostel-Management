/** Exact decimal-string to integer paise conversion (zero floating-point drift). */
export function toPaise(amount: string | number): number {
  const raw = typeof amount === "number" ? amount.toString() : amount.trim();
  if (!/^-?\d+(\.\d+)?$/.test(raw)) {
    throw new Error(`Invalid monetary value: ${amount}`);
  }

  const negative = raw.startsWith("-");
  const unsigned = negative ? raw.slice(1) : raw;
  const [wholePart = "0", fracPart = ""] = unsigned.split(".");

  const whole = Number.parseInt(wholePart, 10);
  const paddedFrac = fracPart.padEnd(3, "0");
  const twoDigits = Number.parseInt(paddedFrac.slice(0, 2), 10);
  const thirdDigit = Number.parseInt(paddedFrac.charAt(2), 10);

  let paise = whole * 100 + twoDigits + (thirdDigit >= 5 ? 1 : 0);
  if (negative && paise !== 0) paise = -paise;

  if (!Number.isSafeInteger(paise)) {
    throw new Error(`Monetary value out of safe integer range: ${amount}`);
  }
  return paise;
}

export function fromPaise(paise: number): string {
  const negative = paise < 0;
  const abs = Math.abs(Math.round(paise));
  const whole = Math.floor(abs / 100);
  const frac = String(abs % 100).padStart(2, "0");
  return `${negative ? "-" : ""}${whole}.${frac}`;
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

/** Inclusive day count overlap between [cycleStart, cycleEnd] and [stayStart, stayEnd]. */
export function calculateOverlapDays(
  cycleStart: string,
  cycleEnd: string,
  stayStart: string,
  stayEnd?: string | null,
): number {
  const effStart = stayStart > cycleStart ? stayStart : cycleStart;
  const effEnd = stayEnd && stayEnd < cycleEnd ? stayEnd : cycleEnd;
  if (effEnd < effStart) return 0;
  const startMs = Date.parse(`${effStart}T00:00:00Z`);
  const endMs = Date.parse(`${effEnd}T00:00:00Z`);
  return Math.floor((endMs - startMs) / 86_400_000) + 1;
}

export function calculateRefundableBalancePaise(input: {
  depositHeldPaise: number;
  unpaidDuesPaise: number;
  damageDeductedPaise: number;
}): number {
  const net = input.depositHeldPaise - input.unpaidDuesPaise - input.damageDeductedPaise;
  return Math.max(0, net);
}
