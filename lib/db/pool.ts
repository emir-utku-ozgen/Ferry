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

-- D2 customer-development survey responses. Answers to the H1–H8 hypotheses
-- and demographics are kept in a JSONB blob keyed by stable option values, so
-- aggregation never depends on free text. The optional pilot email is the only
-- personal data; it is stored in its own column, guarded by explicit consent,
-- and never returned by the public aggregate endpoint.
CREATE TABLE IF NOT EXISTS survey_responses (
  id BIGSERIAL PRIMARY KEY,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  lang TEXT NOT NULL,
  source TEXT,
  answers JSONB NOT NULL,
  pilot_email TEXT,
  consent BOOLEAN NOT NULL DEFAULT false
);
CREATE INDEX IF NOT EXISTS survey_responses_created_idx ON survey_responses (created_at);

-- D2 in-app feedback, shown after the wallet-less demo (and reusable after the
-- real flow). No personal data — just whether the rate/fee and status tracking
-- were clear, plus one free-text "what would you change?".
CREATE TABLE IF NOT EXISTS feedback_responses (
  id BIGSERIAL PRIMARY KEY,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  lang TEXT NOT NULL,
  source TEXT,
  understood_rate TEXT,
  status_clear TEXT,
  comment TEXT
);
CREATE INDEX IF NOT EXISTS feedback_responses_created_idx ON feedback_responses (created_at);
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
