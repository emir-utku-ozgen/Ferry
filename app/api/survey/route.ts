import { NextRequest, NextResponse } from "next/server";
import { checkRateLimit, rateLimitResponse } from "@/lib/rateLimit";
import {
  exportPilotEmails,
  getSurveyAggregate,
  recordSurvey,
  validateSurvey,
} from "@/lib/survey/store";

/**
 * D2 customer-development survey (Month 2 SOW).
 *
 * POST — submit one response. Validated against the canonical question set
 *        (lib/survey/questions.ts) and rate-limited (5 / 10 min / IP) so the
 *        public form can't be scripted into junk data.
 * GET  — anonymous aggregate (option counts + pilot count, no personal data),
 *        used to build the report. With a valid `x-admin-token`
 *        (SURVEY_ADMIN_TOKEN) it also returns the pilot email list.
 */
export const dynamic = "force-dynamic";

function isAdmin(req: NextRequest): boolean {
  const token = process.env.SURVEY_ADMIN_TOKEN?.trim();
  if (!token) return false;
  return req.headers.get("x-admin-token")?.trim() === token;
}

export async function GET(req: NextRequest) {
  const aggregate = await getSurveyAggregate();
  if (isAdmin(req)) {
    return NextResponse.json({ aggregate, pilots: await exportPilotEmails() });
  }
  return NextResponse.json({ aggregate });
}

export async function POST(req: NextRequest) {
  const rateLimit = checkRateLimit(req, "survey", { limit: 5, windowMs: 10 * 60_000 });
  if (!rateLimit.allowed) return rateLimitResponse(rateLimit);

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ ok: false, error: "invalid_json" }, { status: 400 });
  }

  const validated = validateSurvey(body);
  if (!validated.ok) {
    return NextResponse.json({ ok: false, error: validated.error }, { status: 400 });
  }

  await recordSurvey(validated.value);
  return NextResponse.json({ ok: true });
}
