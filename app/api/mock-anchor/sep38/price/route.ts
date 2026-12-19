import { NextRequest, NextResponse } from "next/server";
import { checkRateLimit, rateLimitResponse } from "@/lib/rateLimit";
import { amountOutOfRange, EURC_ISSUER, getTryIssuerKeypair, MIN_EURC_AMOUNT, MAX_EURC_AMOUNT } from "@/lib/mockAnchor/config";
import { getEurTryReferenceRate, referenceRateHeaders } from "@/lib/anchorCore/fxRate";
import { eurcAsset, isTryAsset } from "@/lib/anchorCore/assets";
import { priceEurcToTry } from "@/lib/anchorCore/pricing";

/**
 * GET /api/mock-anchor/sep38/price — unauthenticated indicative price.
 * Shares its logic with the standalone Render anchor via lib/anchorCore: this
 * mock anchor only ever quotes EURC -> TRY, at the live EUR/TRY *reference*
 * rate (lib/anchorCore/fxRate.ts, ECB via Frankfurter). TRY itself is still a
 * simulated asset — see CORRIDOR_VERIFICATION.md §5. If no fresh reference
 * rate is available the request is refused (503) rather than priced at a
 * stale or invented rate.
 */
export async function GET(req: NextRequest) {
  const rateLimit = checkRateLimit(req, "mock-anchor-sep38-price");
  if (!rateLimit.allowed) return rateLimitResponse(rateLimit);

  const params = req.nextUrl.searchParams;
  const sellAsset = params.get("sell_asset");
  const buyAsset = params.get("buy_asset");
  const sellAmountParam = params.get("sell_amount");
  const buyAmountParam = params.get("buy_amount");

  if (!sellAsset || !buyAsset || (!sellAmountParam && !buyAmountParam)) {
    return NextResponse.json(
      { error: "sell_asset, buy_asset and one of sell_amount/buy_amount are required" },
      { status: 400 }
    );
  }

  const tryIssuer = getTryIssuerKeypair().publicKey();
  if (sellAsset !== eurcAsset(EURC_ISSUER) || !isTryAsset(buyAsset, tryIssuer)) {
    return NextResponse.json(
      { error: "sell_asset or buy_asset not found — this mock anchor only quotes EURC -> TRY" },
      { status: 404 }
    );
  }

  const fx = await getEurTryReferenceRate();
  if (!fx.ok) {
    return NextResponse.json(
      {
        error: "rate_unavailable",
        message:
          fx.reason === "stale"
            ? "No sufficiently fresh EUR/TRY reference rate is available; refusing to quote."
            : "The EUR/TRY reference rate source is unreachable; refusing to quote.",
      },
      { status: 503 }
    );
  }
  const rate = fx.rate.rate;

  const probeSell = sellAmountParam ? Number(sellAmountParam) : Number(buyAmountParam) / rate;
  if (amountOutOfRange(probeSell)) {
    return NextResponse.json(
      {
        error: probeSell < MIN_EURC_AMOUNT ? "too_small" : "too_large",
        message: `sell_amount must be between ${MIN_EURC_AMOUNT} and ${MAX_EURC_AMOUNT} EURC`,
      },
      { status: 400 }
    );
  }

  const pricing = priceEurcToTry({
    referenceRate: rate,
    sellAmount: sellAmountParam ? Number(sellAmountParam) : undefined,
    buyAmount: buyAmountParam ? Number(buyAmountParam) : undefined,
  });

  // Reference-rate provenance is surfaced via headers, NOT the body: the
  // SEP-38 GET /price schema forbids additional properties, so source/as-of
  // live in X-Reference-Rate-* headers instead (the body stays spec-clean;
  // `price` already carries the quoted rate).
  return NextResponse.json(
    {
      price: pricing.price,
      total_price: pricing.totalPrice,
      sell_amount: pricing.sellAmount,
      buy_amount: pricing.buyAmount,
      fee: { total: pricing.feeString, asset: eurcAsset(EURC_ISSUER), details: [{ name: "Mock anchor fee", amount: pricing.feeString }] },
    },
    { headers: referenceRateHeaders(fx.rate) }
  );
}
