import { NextResponse } from "next/server";
import { currentAlerts } from "@/lib/monitoring";
import { isDbEnabled, pingDb } from "@/lib/db/pool";

/**
 * GET /api/health — SOW Deliverable 2's "basic monitoring/alerting" line
 * item, extended in D3 to also report database connectivity. Reports process
 * liveness, any route currently over the failure-rate threshold
 * (lib/monitoring.ts), and — when a database is configured (DATABASE_URL) —
 * whether it is reachable. A configured-but-unreachable database flips the
 * endpoint to 503 so an uptime check catches it. Still has no anchor-facing
 * dependency — it must stay answerable even when every configured anchor is
 * down.
 */
export async function GET() {
  const alerts = currentAlerts();
  const dbEnabled = isDbEnabled();
  // null = not configured (not an error); true/false = reachable or not.
  const dbReachable = dbEnabled ? await pingDb() : null;
  const db = !dbEnabled ? "disabled" : dbReachable ? "connected" : "unreachable";

  const healthy = alerts.length === 0 && db !== "unreachable";
  return NextResponse.json(
    {
      ok: healthy,
      timestamp: new Date().toISOString(),
      alerts,
      db,
    },
    { status: healthy ? 200 : 503 }
  );
}
