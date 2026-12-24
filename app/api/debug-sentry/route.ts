/**
 * Temporary endpoint (D3 evidence) — throws on purpose so Sentry's dashboard
 * has a real event to screenshot for Month 2 evidence. `onRequestError` in
 * instrumentation.ts forwards it to Sentry automatically; no manual
 * Sentry.captureException needed. Delete this file once the screenshot is
 * taken (see chore(sentry) commits in git log for the same pattern used
 * during Month 1 activation).
 */
export async function GET() {
  throw new Error("Ferry Month 2 — Sentry activation check (safe to ignore, temporary)");
}
