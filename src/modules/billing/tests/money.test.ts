import { describe, expect, it } from "vitest";
import {
  calculateOverlapDays,
  calculateProratedRentPaise,
  calculateRefundableBalancePaise,
  fromPaise,
  toPaise,
} from "../domain/money";

describe("INR Money Domain Helpers (Exact Integer Paise)", () => {
  it("converts decimal strings to integer paise without floating-point drift", () => {
    expect(toPaise("1.005")).toBe(101);
    expect(toPaise("1.004")).toBe(100);
    expect(toPaise("0.1") + toPaise("0.2")).toBe(30);
    expect(fromPaise(toPaise("0.1") + toPaise("0.2"))).toBe("0.30");
    expect(toPaise("9999999.99")).toBe(999999999);
    expect(() => toPaise("12.34abc")).toThrow();
  });

  it("prorates monthly rent accurately for mid-month check-in and overlap", () => {
    const monthly = toPaise("9000.00");
    expect(calculateProratedRentPaise(monthly, 15, 30)).toBe(450000);
    expect(fromPaise(calculateProratedRentPaise(monthly, 15, 30))).toBe("4500.00");
    expect(calculateOverlapDays("2026-12-01", "2026-12-31", "2026-12-17", null)).toBe(15);
    expect(calculateOverlapDays("2026-12-01", "2026-12-31", "2026-11-01", "2026-12-10")).toBe(10);
  });

  it("caps refundable balance at zero when dues + deductions exceed deposit held", () => {
    expect(
      calculateRefundableBalancePaise({
        depositHeldPaise: toPaise("10000.00"),
        unpaidDuesPaise: toPaise("2000.00"),
        damageDeductedPaise: toPaise("1500.00"),
      }),
    ).toBe(650000);

    expect(
      calculateRefundableBalancePaise({
        depositHeldPaise: 0,
        unpaidDuesPaise: toPaise("1000.00"),
        damageDeductedPaise: 0,
      }),
    ).toBe(0);
  });
});
