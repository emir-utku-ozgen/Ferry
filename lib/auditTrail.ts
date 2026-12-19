/**
 * Transfer audit trail. Durable (Postgres) when `DATABASE_URL` is configured,
 * otherwise an in-memory, process-local fallback — the previous behaviour, and
 * what local dev / tests use. See lib/db/pool.ts. This closes GAP_ANALYSIS.md
 * §3 ("no database... nothing is durably recorded anywhere") for any
 * deployment that provisions a database, without requiring one locally.
 *
 * `transferId` is the SEP-38 quote id — the first stable identifier that
 * exists in the flow (minted by the anchor when a rate is locked), so every
 * subsequent KYC/deposit/transfer event correlates to it without Ferry
 * needing to mint and track its own transfer identifiers.
 */

import { isDbEnabled, query } from "@/lib/db/pool";

export interface AuditEvent {
  timestamp: string;
  event: string;
  status?: string;
  code?: string;
  detail?: string;
}

const MAX_EVENTS_PER_TRANSFER = 200;
const MAX_TRACKED_TRANSFERS = 2_000;

// In-memory fallback, used only when no database is configured.
const trails = new Map<string, AuditEvent[]>();

interface AuditRow {
  ts: Date;
  event: string;
  status: string | null;
  code: string | null;
  detail: string | null;
}

export async function recordAuditEvent(
  transferId: string,
  event: string,
  extra: Omit<AuditEvent, "timestamp" | "event"> = {}
): Promise<void> {
  if (!transferId) return;

  if (isDbEnabled()) {
    try {
      await query(
        "INSERT INTO audit_events (transfer_id, event, status, code, detail) VALUES ($1, $2, $3, $4, $5)",
        [transferId, event, extra.status ?? null, extra.code ?? null, extra.detail ?? null]
      );
      return;
    } catch (err) {
      // Audit writes are best-effort — never fail the request over one. Fall
      // through to the in-memory trail so the event isn't lost this session.
      console.error(`[auditTrail] DB insert failed, using in-memory fallback: ${err instanceof Error ? err.message : err}`);
    }
  }

  recordInMemory(transferId, event, extra);
}

export async function getAuditTrail(transferId: string): Promise<AuditEvent[]> {
  if (isDbEnabled()) {
    try {
      const rows = await query<AuditRow>(
        "SELECT ts, event, status, code, detail FROM audit_events WHERE transfer_id = $1 ORDER BY id ASC LIMIT $2",
        [transferId, MAX_EVENTS_PER_TRANSFER]
      );
      return rows.map((r) => ({
        timestamp: r.ts instanceof Date ? r.ts.toISOString() : String(r.ts),
        event: r.event,
        ...(r.status != null ? { status: r.status } : {}),
        ...(r.code != null ? { code: r.code } : {}),
        ...(r.detail != null ? { detail: r.detail } : {}),
      }));
    } catch (err) {
      console.error(`[auditTrail] DB read failed, using in-memory fallback: ${err instanceof Error ? err.message : err}`);
    }
  }

  return trails.get(transferId) ?? [];
}

function recordInMemory(transferId: string, event: string, extra: Omit<AuditEvent, "timestamp" | "event">): void {
  if (!trails.has(transferId) && trails.size >= MAX_TRACKED_TRANSFERS) {
    // Evict the oldest tracked transfer to bound memory — this fallback is a
    // demonstration audit trail, not a durable one; see module docstring.
    const oldestKey = trails.keys().next().value;
    if (oldestKey) trails.delete(oldestKey);
  }

  const entries = trails.get(transferId) ?? [];
  entries.push({ timestamp: new Date().toISOString(), event, ...extra });
  if (entries.length > MAX_EVENTS_PER_TRANSFER) entries.shift();
  trails.set(transferId, entries);
}
