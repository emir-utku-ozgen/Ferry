import { NextRequest, NextResponse } from "next/server";
import { checkRateLimit, rateLimitResponse } from "@/lib/rateLimit";
import { EURC_ISSUER, getTryIssuerKeypair } from "@/lib/mockAnchor/config";
import { getEurTryReferenceRate } from "@/lib/anchorCore/fxRate";
import { eurcAsset, tryStellarAsset, TRY_OFFCHAIN_ASSET } from "@/lib/anchorCore/assets";

/**
 * GET /api/mock-anchor/sep38/prices — indicative prices for every buy asset
 * available against `sell_asset`. Parity port of the standalone anchor's
 * `/sep38/prices`, but priced at the live EUR/TRY reference rate rather than
 * a fixed value. TRY is fiat, so its off-chain row declares 2 decimals
 * (kuruş); the on-chain Stellar asset keeps 7. Refuses (503) when no fresh
 * reference rate is available.
 */
export async function GET(req: NextRequest) {
  const rateLimit = checkRateLimit(req, "mock-anchor-sep38-prices");
  if (!rateLimit.allowed) return rateLimitResponse(rateLimit);

  const params = req.nextUrl.searchParams;
  const sellAsset = params.get("sell_asset");
  const sellAmount = params.get("sell_amount");
  const buyAmount = params.get("buy_amount");

  if (!sellAsset || (!sellAmount && !buyAmount)) {
    return NextResponse.json({ error: "sell_asset and one of sell_amount/buy_amount are required" }, { status: 400 });
  }
  // This mock only ever quotes EURC -> TRY, so any other sell asset has no rows.
  if (sellAsset !== eurcAsset(EURC_ISSUER)) {
    return NextResponse.json({ buy_assets: [] });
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
  const price = fx.rate.rate.toFixed(7);
  const tryIssuer = getTryIssuerKeypair().publicKey();

  return NextResponse.json({
    buy_assets: [
      { asset: TRY_OFFCHAIN_ASSET, price, decimals: 2 },
      { asset: tryStellarAsset(tryIssuer), price, decimals: 7 },
    ],
  });
}
