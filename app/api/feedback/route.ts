import { NextRequest, NextResponse } from "next/server";
import { checkRateLimit, rateLimitResponse } from "@/lib/rateLimit";
import { getFeedbackAggregate, recordFeedback, validateFeedback } from "@/lib/survey/store";

/**
 * D2 in-app feedback, shown after the wallet-less demo (and reusable after the
 * real flow). No personal data — just whether the rate/fee and status tracking
 * were clear, plus a free-text "what would you change?".
 *
 * POST — submit; rate-limited (5 / 10 min / IP).
 * GET  — anonymous aggregate (scale counts + comment count). With a valid
 *        `x-admin-token` (SURVEY_ADMIN_TOKEN) it also returns the comments.
 */
export const dynamic = "force-dynamic";

function isAdmin(req: NextRequest): boolean {
  const token = process.env.SURVEY_ADMIN_TOKEN?.trim();
  if (!token) return false;
  return req.headers.get("x-admin-token")?.trim() === token;
}

export async function GET(req: NextRequest) {
  const aggregate = await getFeedbackAggregate(isAdmin(req));
  return NextResponse.json({ aggregate });
}

export async function POST(req: NextRequest) {
  const rateLimit = checkRateLimit(req, "feedback", { limit: 5, windowMs: 10 * 60_000 });
  if (!rateLimit.allowed) return rateLimitResponse(rateLimit);

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ ok: false, error: "invalid_json" }, { status: 400 });
  }

  const validated = validateFeedback(body);
  if (!validated.ok) {
    return NextResponse.json({ ok: false, error: validated.error }, { status: 400 });
  }

  await recordFeedback(validated.value);
  return NextResponse.json({ ok: true });
}
