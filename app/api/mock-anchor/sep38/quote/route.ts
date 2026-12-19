import { NextRequest, NextResponse } from "next/server";
import { checkRateLimit, rateLimitResponse } from "@/lib/rateLimit";
import { verifyBearerToken } from "@/lib/mockAnchor/auth";
import { amountOutOfRange, EURC_ISSUER, getTryIssuerKeypair, MIN_EURC_AMOUNT, MAX_EURC_AMOUNT } from "@/lib/mockAnchor/config";
import { getEurTryReferenceRate } from "@/lib/anchorCore/fxRate";
import { eurcAsset, isTryAsset } from "@/lib/anchorCore/assets";
import { priceEurcToTry } from "@/lib/anchorCore/pricing";
import { quotes, type MockQuote } from "@/lib/mockAnchor/state";
import { sep38QuoteResponse } from "@/lib/mockAnchor/sep38Response";

/**
 * POST /api/mock-anchor/sep38/quote — firm, executable, time-limited quote
 * (requires a SEP-10 session). Shares pricing with the standalone Render
 * anchor via lib/anchorCore — 5-minute validity, 0.5% mock fee, priced at the
 * live EUR/TRY reference rate. The rate is locked into the quote so
 * settlement uses exactly what the sender was shown. Refuses (503) when no
 * fresh reference rate is available.
 */
export async function POST(req: NextRequest) {
  const rateLimit = checkRateLimit(req, "mock-anchor-sep38-quote");
  if (!rateLimit.allowed) return rateLimitResponse(rateLimit);

  const auth = verifyBearerToken(req);
  if (!auth) return NextResponse.json({ error: "Missing or invalid Bearer token" }, { status: 403 });

  let body: { sell_asset?: string; buy_asset?: string; sell_amount?: string; buy_amount?: string };
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });
  }
  const { sell_asset: sellAsset, buy_asset: buyAsset, sell_amount: sellAmountParam, buy_amount: buyAmountParam } = body;

  const tryIssuer = getTryIssuerKeypair().publicKey();
  if (sellAsset !== eurcAsset(EURC_ISSUER) || !buyAsset || !isTryAsset(buyAsset, tryIssuer)) {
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

  const id = `mockq_${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;
  const quote: MockQuote = {
    id,
    expires_at: new Date(Date.now() + 5 * 60_000).toISOString(),
    price: pricing.price,
    total_price: pricing.totalPrice,
    sell_asset: sellAsset,
    buy_asset: buyAsset,
    sell_amount: pricing.sellAmount,
    buy_amount: pricing.buyAmount,
    fee: { total: pricing.feeString, asset: sellAsset, details: [{ name: "Mock anchor fee", amount: pricing.feeString }] },
    reference_rate: rate.toFixed(7),
    reference_rate_source: fx.rate.source,
    reference_rate_as_of: fx.rate.asOf,
  };
  await quotes.set(id, quote);
  // SEP-38 POST /quote returns 201 Created.
  return sep38QuoteResponse(quote, 201);
}
