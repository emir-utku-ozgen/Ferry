/**
 * Idempotency cache for state-mutating orchestrator routes (SEP-24
 * deposit/withdraw init, SEP-31 transaction creation, SEP-12 submission).
 * Closes the "no idempotency mechanism" finding in GAP_ANALYSIS.md §3.
 *
 * Durable (Postgres) when `DATABASE_URL` is configured — so a retry that lands
 * on a different serverless instance, or arrives after a restart, still
 * replays the original response within `IDEMPOTENCY_TTL_MS`. Without a
 * database it falls back to the previous process-local in-memory map (local
 * dev / tests), which only dedupes within one running instance. See
 * lib/db/pool.ts.
 */

import { isDbEnabled, query } from "@/lib/db/pool";

interface CachedResponse {
  status: number;
  body: unknown;
  storedAt: number;
}

const IDEMPOTENCY_TTL_MS = 5 * 60_000;
const IDEMPOTENCY_TTL_SECONDS = IDEMPOTENCY_TTL_MS / 1000;
const PRUNE_THRESHOLD = 5_000;

// In-memory fallback, used only when no database is configured.
const cache = new Map<string, CachedResponse>();

interface IdempotencyRow {
  status: number;
  body: unknown;
}

/** Returns the cached response for `key` if one exists and hasn't expired, else null. */
export async function getIdempotentResponse(key: string): Promise<{ status: number; body: unknown } | null> {
  if (isDbEnabled()) {
    try {
      const rows = await query<IdempotencyRow>(
        "SELECT status, body FROM idempotency_cache WHERE key = $1 AND stored_at > now() - make_interval(secs => $2)",
        [key, IDEMPOTENCY_TTL_SECONDS]
      );
      return rows.length ? { status: rows[0].status, body: rows[0].body } : null;
    } catch (err) {
      console.error(`[idempotency] DB read failed, using in-memory fallback: ${err instanceof Error ? err.message : err}`);
    }
  }

  return getInMemory(key);
}

/** Records the outcome of a request under `key` so a retry with the same key replays it. */
export async function storeIdempotentResponse(key: string, status: number, body: unknown): Promise<void> {
  if (isDbEnabled()) {
    try {
      await query(
        `INSERT INTO idempotency_cache (key, status, body, stored_at)
         VALUES ($1, $2, $3::jsonb, now())
         ON CONFLICT (key) DO UPDATE SET status = EXCLUDED.status, body = EXCLUDED.body, stored_at = now()`,
        [key, status, JSON.stringify(body ?? null)]
      );
      // Opportunistic prune so the table doesn't grow unbounded; cheap thanks
      // to the stored_at index, and rare enough not to tax the hot path.
      if (Math.random() < 0.02) {
        await query("DELETE FROM idempotency_cache WHERE stored_at < now() - make_interval(secs => $1)", [IDEMPOTENCY_TTL_SECONDS]);
      }
      return;
    } catch (err) {
      console.error(`[idempotency] DB write failed, using in-memory fallback: ${err instanceof Error ? err.message : err}`);
    }
  }

  storeInMemory(key, status, body);
}

function getInMemory(key: string): { status: number; body: unknown } | null {
  const entry = cache.get(key);
  if (!entry) return null;
  if (Date.now() - entry.storedAt > IDEMPOTENCY_TTL_MS) {
    cache.delete(key);
    return null;
  }
  return { status: entry.status, body: entry.body };
}

function storeInMemory(key: string, status: number, body: unknown): void {
  const now = Date.now();
  if (cache.size > PRUNE_THRESHOLD) {
    for (const [k, entry] of cache) {
      if (now - entry.storedAt > IDEMPOTENCY_TTL_MS) cache.delete(k);
    }
  }
  cache.set(key, { status, body, storedAt: now });
}
