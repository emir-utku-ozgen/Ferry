import { NextRequest, NextResponse } from "next/server";
import { checkRateLimit, rateLimitResponse } from "@/lib/rateLimit";
import { verifyBearerToken } from "@/lib/mockAnchor/auth";
import { quotes } from "@/lib/mockAnchor/state";
import { sep38QuoteResponse } from "@/lib/mockAnchor/sep38Response";

/**
 * GET /api/mock-anchor/sep38/quote/:id — retrieve a previously created firm
 * quote (requires the SEP-10 session that created it). Parity port of the
 * standalone anchor's `/sep38/quote/:id`; uses 403 for a missing/invalid
 * token, as SEP-38 requires.
 */
export async function GET(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const rateLimit = checkRateLimit(req, "mock-anchor-sep38-quote-get");
  if (!rateLimit.allowed) return rateLimitResponse(rateLimit);

  const auth = verifyBearerToken(req);
  if (!auth) return NextResponse.json({ error: "Missing or invalid Bearer token" }, { status: 403 });

  const { id } = await params;
  const quote = await quotes.get(id);
  if (!quote) return NextResponse.json({ error: "quote not found" }, { status: 404 });
  return sep38QuoteResponse(quote);
}
