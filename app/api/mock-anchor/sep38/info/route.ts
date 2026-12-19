import { NextRequest, NextResponse } from "next/server";
import { checkRateLimit, rateLimitResponse } from "@/lib/rateLimit";
import { EURC_ISSUER, getTryIssuerKeypair } from "@/lib/mockAnchor/config";
import { eurcAsset, tryStellarAsset, TRY_OFFCHAIN_ASSET } from "@/lib/anchorCore/assets";

/**
 * GET /api/mock-anchor/sep38/info — the assets this anchor can quote.
 * Parity port of the standalone Render anchor's `/sep38/info`. The off-chain
 * `iso4217:TRY` entry carries a `buy_delivery_methods` entry (a simulated
 * bank wire) as SEP-38 requires for an off-chain asset.
 */
export async function GET(req: NextRequest) {
  const rateLimit = checkRateLimit(req, "mock-anchor-sep38-info");
  if (!rateLimit.allowed) return rateLimitResponse(rateLimit);

  const tryIssuer = getTryIssuerKeypair().publicKey();
  return NextResponse.json({
    assets: [
      { asset: eurcAsset(EURC_ISSUER) },
      { asset: TRY_OFFCHAIN_ASSET, buy_delivery_methods: [{ name: "WIRE", description: "Simulated Turkish bank wire (FAST/EFT)" }] },
      { asset: tryStellarAsset(tryIssuer) },
    ],
  });
}
