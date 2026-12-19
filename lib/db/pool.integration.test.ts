import { describe, expect, it } from "vitest";
import { isDbEnabled, pingDb, query } from "./pool";
import { recordAuditEvent, getAuditTrail } from "@/lib/auditTrail";
import { getIdempotentResponse, storeIdempotentResponse } from "@/lib/idempotency";
import { createCollection, storeBackend } from "@/lib/mockAnchor/store";

/**
 * Real-Postgres integration tests. Skipped unless DATABASE_URL is set, so a
 * normal `npm test` (no DB) stays green on the in-memory fallback. Run with:
 *   DATABASE_URL=postgresql://ferry@localhost:5432/ferrytest npx vitest run lib/db/pool.integration.test.ts
 */
describe.skipIf(!process.env.DATABASE_URL)("Postgres-backed stores (integration)", () => {
  it("reports the DB as enabled and reachable", async () => {
    expect(isDbEnabled()).toBe(true);
    expect(await pingDb()).toBe(true);
  });

  it("persists and reads back an ordered audit trail", async () => {
    const id = `it-${Date.now()}-${Math.random().toString(36).slice(2)}`;
    await recordAuditEvent(id, "quote.locked", { detail: "1 EURC -> 55 TRY" });
    await recordAuditEvent(id, "sep31.created", { status: "201" });
    const events = await getAuditTrail(id);
    expect(events.map((e) => e.event)).toEqual(["quote.locked", "sep31.created"]);
    expect(events[0].detail).toBe("1 EURC -> 55 TRY");
    expect(events[1].status).toBe("201");
  });

  it("stores and replays an idempotent response, and overwrites on the same key", async () => {
    const key = `it-${Date.now()}-${Math.random().toString(36).slice(2)}`;
    await storeIdempotentResponse(key, 201, { id: "abc" });
    expect(await getIdempotentResponse(key)).toEqual({ status: 201, body: { id: "abc" } });
    await storeIdempotentResponse(key, 200, { id: "abc", replayed: true });
    expect(await getIdempotentResponse(key)).toEqual({ status: 200, body: { id: "abc", replayed: true } });
  });

  it("does not replay an entry older than the TTL", async () => {
    const key = `it-ttl-${Date.now()}-${Math.random().toString(36).slice(2)}`;
    // Insert directly with a stored_at well beyond the 5-minute TTL.
    await query(
      "INSERT INTO idempotency_cache (key, status, body, stored_at) VALUES ($1, $2, $3::jsonb, now() - interval '10 minutes')",
      [key, 200, JSON.stringify({ stale: true })]
    );
    expect(await getIdempotentResponse(key)).toBeNull();
  });

  it("backs the mock-anchor store with Postgres (set/get/delete + TTL)", async () => {
    expect(storeBackend()).toBe("postgres");
    const ns = `ittest-${Date.now()}`;
    const c = createCollection<{ status: string }>(ns, 3600);
    await c.set("a", { status: "ACCEPTED" });
    expect(await c.get("a")).toEqual({ status: "ACCEPTED" });
    // Fresh object each read (no shared mutation), like the other backends.
    const read = await c.get("a");
    read!.status = "mutated-without-save";
    expect(await c.get("a")).toEqual({ status: "ACCEPTED" });
    await c.delete("a");
    expect(await c.get("a")).toBeUndefined();

    // An expired entry is not returned.
    await query(
      "INSERT INTO mock_anchor_kv (collection, key, value, expires_at) VALUES ($1, $2, $3::jsonb, now() - interval '1 minute')",
      [ns, "stale", JSON.stringify({ status: "OLD" })]
    );
    expect(await c.get("stale")).toBeUndefined();
  });
});
