import { describe, it, expect, beforeEach } from "vitest";
import { getEurTryReferenceRate, resetEurTryRateCache, MAX_RATE_AGE_MS } from "@/lib/anchorCore/fxRate";

/** Builds a fake `fetch` that dispatches by URL substring. */
function makeFetch(handlers: Record<string, () => unknown | Promise<unknown>>): typeof fetch {
  return (async (url: string) => {
    for (const [needle, handler] of Object.entries(handlers)) {
      if (url.includes(needle)) {
        const body = await handler();
        if (body instanceof Error) throw body;
        return { ok: true, status: 200, json: async () => body } as Response;
      }
    }
    throw new Error(`unexpected url ${url}`);
  }) as unknown as typeof fetch;
}

const today = () => new Date().toISOString().slice(0, 10);

describe("getEurTryReferenceRate", () => {
  beforeEach(() => resetEurTryRateCache());

  it("uses the Frankfurter v2 single-pair endpoint on success", async () => {
    const f = makeFetch({ "/v2/rate/EUR/TRY": () => ({ date: today(), base: "EUR", quote: "TRY", rate: 55.12 }) });
    const res = await getEurTryReferenceRate(f);
    expect(res.ok).toBe(true);
    if (res.ok) {
      expect(res.rate.rate).toBe(55.12);
      expect(res.rate.source).toBe("frankfurter-v2");
      expect(res.rate.asOf).toContain(today());
    }
  });

  it("falls back to the Frankfurter v1 latest endpoint when v2 fails", async () => {
    const f = makeFetch({
      "/v2/rate/EUR/TRY": () => new Error("v2 down"),
      "/v1/latest": () => ({ base: "EUR", date: today(), rates: { TRY: 54.9 } }),
    });
    const res = await getEurTryReferenceRate(f);
    expect(res.ok).toBe(true);
    if (res.ok) expect(res.rate.source).toBe("frankfurter-v1");
  });

  it("reports unavailable (NOT a fixed 55.35 fallback) when every source fails", async () => {
    const f = makeFetch({
      "/v2/rate/EUR/TRY": () => new Error("network"),
      "/v1/latest": () => new Error("network"),
    });
    const res = await getEurTryReferenceRate(f);
    expect(res.ok).toBe(false);
    if (!res.ok) expect(res.reason).toBe("unavailable");
  });

  it("treats a timeout/connection error as unavailable", async () => {
    const f = (async () => {
      throw new DOMException("The operation timed out", "TimeoutError");
    }) as unknown as typeof fetch;
    const res = await getEurTryReferenceRate(f);
    expect(res.ok).toBe(false);
  });

  it("rejects a response with the wrong currency pair", async () => {
    const f = makeFetch({
      "/v2/rate/EUR/TRY": () => ({ date: today(), base: "EUR", quote: "USD", rate: 1.1 }),
      "/v1/latest": () => ({ base: "USD", date: today(), rates: { TRY: 54.9 } }),
    });
    const res = await getEurTryReferenceRate(f);
    expect(res.ok).toBe(false);
  });

  it("rejects an implausible rate (garbage value)", async () => {
    const f = makeFetch({
      "/v2/rate/EUR/TRY": () => ({ date: today(), base: "EUR", quote: "TRY", rate: 0 }),
      "/v1/latest": () => ({ base: "EUR", date: today(), rates: { TRY: 999999 } }),
    });
    const res = await getEurTryReferenceRate(f);
    expect(res.ok).toBe(false);
  });

  it("rejects a response with a malformed body (missing fields)", async () => {
    const f = makeFetch({
      "/v2/rate/EUR/TRY": () => ({ nonsense: true }),
      "/v1/latest": () => ({ also: "nonsense" }),
    });
    const res = await getEurTryReferenceRate(f);
    expect(res.ok).toBe(false);
  });

  it("flags a stale publication date as stale (and blocks quoting)", async () => {
    const old = new Date(Date.now() - (MAX_RATE_AGE_MS + 86_400_000)).toISOString().slice(0, 10);
    const f = makeFetch({
      "/v2/rate/EUR/TRY": () => ({ date: old, base: "EUR", quote: "TRY", rate: 55.0 }),
      "/v1/latest": () => ({ base: "EUR", date: old, rates: { TRY: 55.0 } }),
    });
    const res = await getEurTryReferenceRate(f);
    expect(res.ok).toBe(false);
    if (!res.ok) expect(res.reason).toBe("stale");
  });

  it("serves a cached rate without refetching within the TTL", async () => {
    let calls = 0;
    const f = makeFetch({
      "/v2/rate/EUR/TRY": () => {
        calls += 1;
        return { date: today(), base: "EUR", quote: "TRY", rate: 55.5 };
      },
    });
    await getEurTryReferenceRate(f);
    await getEurTryReferenceRate(f);
    expect(calls).toBe(1);
  });

  it("does NOT re-serve an expired rate as fresh after a failed refetch", async () => {
    let mode: "ok" | "fail" = "ok";
    const f = makeFetch({
      "/v2/rate/EUR/TRY": () => (mode === "ok" ? { date: today(), base: "EUR", quote: "TRY", rate: 55.5 } : new Error("down")),
      "/v1/latest": () => (mode === "ok" ? { base: "EUR", date: today(), rates: { TRY: 55.5 } } : new Error("down")),
    });
    const first = await getEurTryReferenceRate(f);
    expect(first.ok).toBe(true);
    // Simulate TTL expiry + provider outage.
    resetEurTryRateCache();
    mode = "fail";
    const second = await getEurTryReferenceRate(f);
    expect(second.ok).toBe(false);
  });
});
