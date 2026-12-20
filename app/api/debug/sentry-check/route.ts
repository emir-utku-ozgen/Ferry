import { NextRequest, NextResponse } from "next/server";
import * as Sentry from "@sentry/nextjs";
import { checkRateLimit, rateLimitResponse } from "@/lib/rateLimit";

/**
 * TEMPORARY Sentry activation check (D3). Lets us confirm Sentry is wired and
 * receiving events on production WITHOUT destabilising anything:
 *  - reports only whether a DSN is *configured* (boolean) — never the DSN value;
 *  - with `?confirm=ferry`, sends ONE controlled `captureMessage` (a benign
 *    "warning", not an uncaught error) and flushes it, returning the event id.
 * Strictly rate-limited. Intended to be removed once activation is verified.
 */
export async function GET(req: NextRequest) {
  const rateLimit = checkRateLimit(req, "sentry-check", { limit: 5, windowMs: 5 * 60_000 });
  if (!rateLimit.allowed) return rateLimitResponse(rateLimit);

  const dsnConfigured = Boolean(process.env.SENTRY_DSN?.trim());

  if (req.nextUrl.searchParams.get("confirm") !== "ferry") {
    return NextResponse.json({
      ok: true,
      dsnConfigured,
      hint: "append ?confirm=ferry to send one controlled test event",
    });
  }

  const nonce = Math.random().toString(36).slice(2, 8);
  // Unique fingerprint per call so each verification lands as a *new* Sentry
  // issue (otherwise Sentry groups them) — needed to exercise the
  // "a new issue is created" alert rule.
  let eventId = "";
  Sentry.withScope((scope) => {
    scope.setLevel("warning");
    scope.setFingerprint(["ferry-sentry-verify", nonce]);
    eventId = Sentry.captureMessage(`Ferry Sentry verification (D3) — ${nonce}`);
  });
  await Sentry.flush(2000);

  return NextResponse.json({ ok: true, dsnConfigured, eventId, nonce });
}
