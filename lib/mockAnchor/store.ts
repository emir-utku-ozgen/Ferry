/**
 * Key-value store behind the embedded mock anchor's customers, quotes and
 * transactions.
 *
 * On Vercel each request can land on a different serverless instance, so
 * process-local `Map`s lose data mid-flow: a SEP-12 record saved on one
 * instance is invisible to the SEP-31 request that lands on another
 * ("Sender KYC not accepted — complete SEP-12 first"). A shared store fixes
 * that. Backend is chosen by priority:
 *   1. Postgres, when `DATABASE_URL` is set (lib/db/pool.ts) — the same
 *      database D3's audit trail / idempotency use, so one managed datastore
 *      covers everything and there's no second service to keep alive.
 *   2. Upstash Redis, when KV_REST_API_URL/TOKEN or UPSTASH_REDIS_REST_URL/
 *      TOKEN are set (legacy — kept so existing deployments keep working).
 *   3. In-memory Map (local `next dev`, a single long-lived process, tests).
 */

import { isDbEnabled, query } from "@/lib/db/pool";

export interface Collection<T> {
  get(key: string): Promise<T | undefined>;
  set(key: string, value: T): Promise<void>;
  delete(key: string): Promise<void>;
}

interface RedisConfig {
  url: string;
  token: string;
}

function redisConfig(): RedisConfig | null {
  const url = process.env.KV_REST_API_URL || process.env.UPSTASH_REDIS_REST_URL;
  const token = process.env.KV_REST_API_TOKEN || process.env.UPSTASH_REDIS_REST_TOKEN;
  return url && token ? { url: url.replace(/\/+$/, ""), token } : null;
}

export function storeBackend(): "postgres" | "redis" | "memory" {
  if (isDbEnabled()) return "postgres";
  return redisConfig() ? "redis" : "memory";
}

async function redis(config: RedisConfig, command: (string | number)[]): Promise<unknown> {
  const res = await fetch(config.url, {
    method: "POST",
    headers: { authorization: `Bearer ${config.token}`, "content-type": "application/json" },
    body: JSON.stringify(command),
    cache: "no-store",
    signal: AbortSignal.timeout(5_000),
  });
  const body = (await res.json().catch(() => ({}))) as { result?: unknown; error?: string };
  if (!res.ok || body.error) {
    throw new Error(`[mock-anchor] Redis ${command[0]} failed (${res.status}): ${body.error ?? "unknown error"}`);
  }
  return body.result;
}

function redisCollection<T>(namespace: string, ttlSeconds: number, config: RedisConfig): Collection<T> {
  const k = (key: string) => `ferry:mock-anchor:${namespace}:${key}`;
  return {
    async get(key) {
      const raw = await redis(config, ["GET", k(key)]);
      return typeof raw === "string" ? (JSON.parse(raw) as T) : undefined;
    },
    async set(key, value) {
      await redis(config, ["SET", k(key), JSON.stringify(value), "EX", ttlSeconds]);
    },
    async delete(key) {
      await redis(config, ["DEL", k(key)]);
    },
  };
}

function memoryCollection<T>(): Collection<T> {
  const map = new Map<string, T>();
  return {
    async get(key) {
      // Return a copy so callers mutate-then-save, same as with Redis.
      const value = map.get(key);
      return value === undefined ? undefined : structuredClone(value);
    },
    async set(key, value) {
      map.set(key, structuredClone(value));
    },
    async delete(key) {
      map.delete(key);
    },
  };
}

/**
 * Postgres-backed collection (lib/db/pool.ts), keyed by (collection, key)
 * with a per-entry `expires_at`. Expiry is enforced on read so a stale row is
 * never returned; expired rows are swept opportunistically on write. Each
 * read returns a fresh object (JSONB is re-parsed per query), so the same
 * mutate-then-save contract as the Redis/memory backends holds.
 */
function pgCollection<T>(namespace: string, ttlSeconds: number): Collection<T> {
  return {
    async get(key) {
      const rows = await query<{ value: T }>(
        "SELECT value FROM mock_anchor_kv WHERE collection = $1 AND key = $2 AND (expires_at IS NULL OR expires_at > now())",
        [namespace, key]
      );
      return rows.length ? rows[0].value : undefined;
    },
    async set(key, value) {
      await query(
        `INSERT INTO mock_anchor_kv (collection, key, value, expires_at)
         VALUES ($1, $2, $3::jsonb, now() + make_interval(secs => $4))
         ON CONFLICT (collection, key) DO UPDATE SET value = EXCLUDED.value, expires_at = EXCLUDED.expires_at`,
        [namespace, key, JSON.stringify(value), ttlSeconds]
      );
      if (Math.random() < 0.01) {
        await query("DELETE FROM mock_anchor_kv WHERE expires_at IS NOT NULL AND expires_at < now()", []);
      }
    },
    async delete(key) {
      await query("DELETE FROM mock_anchor_kv WHERE collection = $1 AND key = $2", [namespace, key]);
    },
  };
}

/**
 * A named collection. The backend is chosen on first use, so env vars
 * added after a module is imported (tests) are still respected. Priority:
 * Postgres (DATABASE_URL) → Upstash Redis → in-memory.
 */
export function createCollection<T>(namespace: string, ttlSeconds: number): Collection<T> {
  let impl: Collection<T> | null = null;
  const resolve = () => {
    if (!impl) {
      if (isDbEnabled()) {
        impl = pgCollection<T>(namespace, ttlSeconds);
      } else {
        const config = redisConfig();
        impl = config ? redisCollection<T>(namespace, ttlSeconds, config) : memoryCollection<T>();
      }
    }
    return impl;
  };
  return {
    get: (key) => resolve().get(key),
    set: (key, value) => resolve().set(key, value),
    delete: (key) => resolve().delete(key),
  };
}
