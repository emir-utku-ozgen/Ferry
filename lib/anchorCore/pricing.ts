/**
 * Pure EUR(EURC) -> TRY pricing, shared by both anchor deployments. Turns a
 * live EUR/TRY *reference* rate (lib/anchorCore/fxRate.ts) plus the anchor's
 * spread/fee into a concrete SEP-38 price/quote, with explicit decimal
 * rounding so repeated multiply/subtract steps never leak binary
 * floating-point error into a money amount.
 *
 * The reference rate and the transfer price are kept distinct on purpose:
 *   - `referenceRate` is what the market is (ECB via Frankfurter).
 *   - `price` is the rate the sender is quoted at — here, equal to the
 *     reference rate (1 EURC = `price` TRY, the convention Ferry's UI reads).
 *   - the sender's fee is taken off the sell side, so the delivered
 *     `buyAmount` is strictly less than `sellAmount * referenceRate`.
 *   - `totalPrice` is the SEP-38 fee-inclusive ratio (sell per buy).
 * Callers surface `referenceRate`/source/as-of separately so a sender can
 * always see that the quote is derived from a dated reference rate, not a
 * bank's firm transfer offer.
 */

/** Stellar on-chain assets always carry 7 decimals. */
export const STELLAR_DECIMALS = 7;
/** Default anchor spread/fee, as a fraction of the sell (EURC) amount. */
export const DEFAULT_FEE_RATE = 0.005;

/**
 * Rounds `value` to `decimals` places via scaled-integer rounding, avoiding
 * the drift of chained floating-point products. Returns a number; use
 * `toFixedString` for the wire representation.
 */
export function roundTo(value: number, decimals: number): number {
  if (!Number.isFinite(value)) return NaN;
  const factor = 10 ** decimals;
  return Math.round((value + Number.EPSILON) * factor) / factor;
}

export function toFixedString(value: number, decimals: number): string {
  return roundTo(value, decimals).toFixed(decimals);
}

export interface PricingInput {
  /** EUR -> TRY reference rate (1 EUR = referenceRate TRY). */
  referenceRate: number;
  /** Exactly one of these is provided by the SEP-38 caller. */
  sellAmount?: number;
  buyAmount?: number;
  feeRate?: number;
}

export interface Pricing {
  /** Quoted rate: 1 EURC = `price` TRY (gross, before fee). */
  price: string;
  /** SEP-38 fee-inclusive ratio: units of sell (EURC) per unit of buy (TRY). */
  totalPrice: string;
  /** EURC amount the sender provides, 7 dp. */
  sellAmount: string;
  /** TRY amount the recipient receives, net of fee, 7 dp (on-chain asset). */
  buyAmount: string;
  /** Fee, denominated in the sell asset (EURC). */
  fee: number;
  feeString: string;
}

/**
 * Computes a EURC -> TRY quote. The fee is a fraction of the sell (EURC)
 * amount; the delivered TRY is `(sell - fee) * referenceRate`. Exactly one of
 * `sellAmount` / `buyAmount` should be supplied; `sellAmount` wins if both
 * are present (mirrors the prior handler behaviour).
 */
export function priceEurcToTry(input: PricingInput): Pricing {
  const { referenceRate, feeRate = DEFAULT_FEE_RATE } = input;
  const rate = referenceRate;

  // Resolve the sell (EURC) amount first — if only a target buy amount was
  // given, invert through the gross rate.
  const sellRaw =
    input.sellAmount !== undefined ? input.sellAmount : (input.buyAmount ?? 0) / rate;
  const sellAmount = roundTo(sellRaw, STELLAR_DECIMALS);

  const fee = roundTo(sellAmount * feeRate, STELLAR_DECIMALS);
  const netSell = roundTo(sellAmount - fee, STELLAR_DECIMALS);
  const buyAmount = roundTo(netSell * rate, STELLAR_DECIMALS);

  // SEP-38 total_price = sell per buy, fee-inclusive. 10 dp so the test
  // suite's amount-reconciliation tolerance is met exactly.
  const totalPrice = buyAmount > 0 ? roundTo(sellAmount / buyAmount, 10) : 0;

  return {
    price: toFixedString(rate, STELLAR_DECIMALS),
    totalPrice: totalPrice.toFixed(10),
    sellAmount: sellAmount.toFixed(STELLAR_DECIMALS),
    buyAmount: buyAmount.toFixed(STELLAR_DECIMALS),
    fee,
    feeString: fee.toFixed(STELLAR_DECIMALS),
  };
}
