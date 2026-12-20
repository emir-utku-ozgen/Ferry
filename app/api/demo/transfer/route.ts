import { NextRequest, NextResponse } from "next/server";
import { checkRateLimit, rateLimitResponse } from "@/lib/rateLimit";
import { DEMO_ENABLED, runDemoTransfer } from "@/lib/demo/runDemoTransfer";

/**
 * Wallet-less guided demo (D3).
 *
 * GET  — reports whether the demo is configured (DEMO_ACCOUNT_SECRET set), so
 *        the UI only offers it when it can actually run.
 * POST — runs one real EUR(EURC) → TRY Testnet transfer end-to-end using the
 *        server-held demo account, and returns the step-by-step result.
 *
 * Strictly rate-limited (3 / 5 min / IP): the demo spends real Testnet EURC
 * and does network work, so it must not be drainable or abusable.
 */
export async function GET() {
  return NextResponse.json({ enabled: DEMO_ENABLED });
}

export async function POST(req: NextRequest) {
  const rateLimit = checkRateLimit(req, "demo-transfer", { limit: 3, windowMs: 5 * 60_000 });
  if (!rateLimit.allowed) return rateLimitResponse(rateLimit);

  if (!DEMO_ENABLED) {
    return NextResponse.json(
      {
        error: "demo_disabled",
        message: "The wallet-less demo isn't configured on this deployment (DEMO_ACCOUNT_SECRET is unset).",
      },
      { status: 503 }
    );
  }

  const result = await runDemoTransfer();
  // 200 when the transfer settled, 502 when a step failed — the body carries
  // the step-by-step breakdown either way.
  return NextResponse.json(result, { status: result.ok ? 200 : 502 });
}
