import { Pool, type QueryResultRow } from "pg";

/**
 * Provider-agnostic Postgres access for the durable audit trail and
 * idempotency cache (D3). A single lazily-created `pg.Pool` is driven by the
 * `DATABASE_URL` connection string, so any managed Postgres works unchanged —
 * Neon, Supabase, Vercel Postgres, or a local instance. Point `DATABASE_URL`
 * at the provider's *pooled* endpoint (pgBouncer / Neon pooler) on serverless.
 *
 * When `DATABASE_URL` is unset — local `next dev`, tests, or a deployment that
 * simply hasn't provisioned a database yet — `isDbEnabled()` returns false and
 * the callers (lib/auditTrail.ts, lib/idempotency.ts) transparently fall back
 * to their previous in-memory behaviour. Same fallback pattern as
 * lib/mockAnchor/store.ts.
 */

const DATABASE_URL = process.env.DATABASE_URL?.trim() || null;

let pool: Pool | null = null;
let schemaReady: Promise<void> | null = null;

export function isDbEnabled(): boolean {
  return DATABASE_URL !== null;
}

function isLocalConnection(url: string): boolean {
  return /@(localhost|127\.0\.0\.1|\[::1\])[:/]/.test(url);
}

function getPool(): Pool {
  if (!pool) {
    if (!DATABASE_URL) throw new Error("[db] getPool() called with no DATABASE_URL");
    pool = new Pool({
      connectionString: DATABASE_URL,
      max: Number(process.env.DATABASE_POOL_MAX ?? 3),
      idleTimeoutMillis: 10_000,
      connectionTimeoutMillis: 5_000,
      // Managed providers (Neon/Supabase) require TLS and often present a
      // chain Node won't verify by default; a local instance needs none.
      ssl: isLocalConnection(DATABASE_URL) ? false : { rejectUnauthorized: false },
    });
  }
  return pool;
}

const SCHEMA = `
CREATE TABLE IF NOT EXISTS audit_events (
  id BIGSERIAL PRIMARY KEY,
  transfer_id TEXT NOT NULL,
  ts TIMESTAMPTZ NOT NULL DEFAULT now(),
  event TEXT NOT NULL,
  status TEXT,
  code TEXT,
  detail TEXT
);
CREATE INDEX IF NOT EXISTS audit_events_transfer_idx ON audit_events (transfer_id, id);

CREATE TABLE IF NOT EXISTS idempotency_cache (
  key TEXT PRIMARY KEY,
  status INTEGER NOT NULL,
  body JSONB NOT NULL,
  stored_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idempotency_cache_stored_at_idx ON idempotency_cache (stored_at);

CREATE TABLE IF NOT EXISTS mock_anchor_kv (
  collection TEXT NOT NULL,
  key TEXT NOT NULL,
  value JSONB NOT NULL,
  expires_at TIMESTAMPTZ,
  PRIMARY KEY (collection, key)
);
CREATE INDEX IF NOT EXISTS mock_anchor_kv_expires_idx ON mock_anchor_kv (expires_at);
`;

/**
 * Ensures the schema exists, memoised per warm instance. CREATE ... IF NOT
 * EXISTS is idempotent and cheap; on failure the memo is cleared so the next
 * call retries rather than permanently poisoning every query.
 */
function ensureSchema(): Promise<void> {
  if (!schemaReady) {
    schemaReady = getPool()
      .query(SCHEMA)
      .then(() => undefined)
      .catch((err) => {
        schemaReady = null;
        throw err;
      });
  }
  return schemaReady;
}

/** Runs a query after ensuring the schema exists; returns the rows. */
export async function query<T extends QueryResultRow = QueryResultRow>(
  text: string,
  params: unknown[] = []
): Promise<T[]> {
  await ensureSchema();
  const res = await getPool().query<T>(text, params);
  return res.rows;
}

/** Lightweight connectivity probe for GET /api/health. Returns false (never throws) when DB is off or unreachable. */
export async function pingDb(): Promise<boolean> {
  if (!isDbEnabled()) return false;
  try {
    await getPool().query("SELECT 1");
    return true;
  } catch {
    return false;
  }
}
