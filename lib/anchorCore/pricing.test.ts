import { describe, it, expect } from "vitest";
import { priceEurcToTry, roundTo, DEFAULT_FEE_RATE } from "@/lib/anchorCore/pricing";

describe("roundTo", () => {
  it("avoids binary floating-point drift", () => {
    // 0.1 + 0.2 === 0.30000000000000004 in raw float.
    expect(roundTo(0.1 + 0.2, 7)).toBe(0.3);
    expect(roundTo(1.005, 2)).toBe(1.01);
  });
});

describe("priceEurcToTry", () => {
  it("computes buy_amount as (sell - fee) * rate", () => {
    const p = priceEurcToTry({ referenceRate: 55, sellAmount: 100 });
    // fee = 100 * 0.005 = 0.5 EURC; net sell = 99.5; buy = 99.5 * 55 = 5472.5
    expect(p.sellAmount).toBe("100.0000000");
    expect(p.feeString).toBe("0.5000000");
    expect(p.buyAmount).toBe("5472.5000000");
    expect(p.price).toBe("55.0000000");
  });

  it("keeps the fee at the default 0.5% of the sell amount", () => {
    const p = priceEurcToTry({ referenceRate: 55, sellAmount: 10 });
    expect(Number(p.feeString)).toBeCloseTo(10 * DEFAULT_FEE_RATE, 10);
  });

  it("inverts from a target buy_amount when no sell_amount is given", () => {
    const p = priceEurcToTry({ referenceRate: 50, buyAmount: 100 });
    // sell ≈ 100/50 = 2 EURC (gross); fee + net applied afterwards.
    expect(Number(p.sellAmount)).toBeCloseTo(2, 6);
  });

  it("produces a total_price whose round-trip matches within SEP-38 tolerance", () => {
    const rate = 55.0372;
    const sell = 0.3;
    const p = priceEurcToTry({ referenceRate: rate, sellAmount: sell });
    const sellAmount = Number(p.sellAmount);
    const buyAmount = Number(p.buyAmount);
    const totalPrice = Number(p.totalPrice);
    // SEP-38: sell_amount ≈ buy_amount * total_price (fee-inclusive).
    const mult = 1e7;
    expect(Math.round((sellAmount / totalPrice) * mult) / mult).toBeCloseTo(
      Math.round(buyAmount * mult) / mult,
      5
    );
  });

  it("keeps money amounts free of floating-point artefacts", () => {
    const p = priceEurcToTry({ referenceRate: 54.9999999, sellAmount: 0.1 });
    expect(p.buyAmount).toMatch(/^\d+\.\d{7}$/);
    expect(p.sellAmount).toMatch(/^\d+\.\d{7}$/);
    expect(Number.isFinite(Number(p.buyAmount))).toBe(true);
  });
});
