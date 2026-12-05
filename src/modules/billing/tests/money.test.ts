import { describe, it, expect } from "vitest";
import {
  calculateProratedRentPaise,
  calculateRefundableBalancePaise,
  fromPaise,
  toPaise,
} from "../domain/money";

describe("Financial paise arithmetic & settlement math", () => {
  it("converts INR to paise and back without floating-point drift", () => {
    expect(toPaise("8500.50")).toBe(850050);
    expect(fromPaise(850050)).toBe("8500.50");
  });

  it("calculates mid-month prorated rent accurately", () => {
    // 15 days of a 30-day month at ₹9,000.00 = ₹4,500.00
    expect(calculateProratedRentPaise(900000, 15, 30)).toBe(450000);
  });

  it("calculates FR-10 sample deposit 10000 minus 2000 deductions = 8000 refundable", () => {
    const refundable = calculateRefundableBalancePaise({
      depositHeldPaise: toPaise("10000.00"),
      unpaidDuesPaise: toPaise("1500.00"),
      damageDeductedPaise: toPaise("500.00"),
    });
    expect(fromPaise(refundable)).toBe("8000.00");
  });
});
