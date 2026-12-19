/**
 * Centralised EUR -> TRY *reference* rate service, shared by both anchor
 * deployments (embedded Vercel routes and the standalone Render server via a
 * vendored copy — see docs/ANCHOR_ARCHITECTURE.md).
 *
 * Source of truth: Frankfurter (https://frankfurter.dev), which republishes
 * the European Central Bank's daily EUR reference rates. The v2 single-pair
 * endpoint is primary; v1 `latest` is a same-source redundancy (same ECB
 * data, also carrying a publication date). Both expose a `date`, so we can
 * enforce how old a reference rate is allowed to be.
 *
 * Deliberate design decisions (Instawards Month 2, D1):
 *   - There is NO fixed-number fallback. The previous `MOCK_EURC_TRY_RATE =
 *     55.35` last-resort value is gone: if no live, fresh reference rate can
 *     be obtained, this service reports `{ ok: false }` and the SEP-38
 *     price/quote routes refuse to issue a quote (HTTP 503) rather than
 *     silently pricing at a stale or invented rate.
 *   - A cached rate is only served while it is within `CACHE_TTL_MS`. Once it
 *     expires, a failed refetch does NOT resurrect the old value as if it
 *     were current — stale data is dropped, not re-served.
 *   - The provider response is fully validated before use: the base must be
 *     EUR, the quote TRY, the rate numerically plausible, and the publication
 *     date present, parseable, and no older than `MAX_RATE_AGE_MS`.
 *
 * This is a *reference* rate (what the market is, per the ECB). It is NOT a
 * bank or liquidity-provider transfer quote. The anchor derives the actual
 * transfer price from this reference rate plus its spread/fee in
 * lib/anchorCore/pricing.ts — the two must never be conflated. The anchor
 * itself is still simulated: TRY is a Testnet mock asset and nothing settles
 * in real lira. Only the reference *rate* is live.
 */

export type FxRateSource = "frankfurter-v2" | "frankfurter-v1";

export interface FxReferenceRate {
  /** EUR -> TRY reference rate (1 EUR = `rate` TRY). */
  rate: number;
  source: FxRateSource;
  /** Provider's publication date (ISO), validated as present and recent. */
  asOf: string;
  /** When this process fetched it (ISO). */
  fetchedAt: string;
}

export type FxRateResult =
  | { ok: true; rate: FxReferenceRate }
  | { ok: false; reason: "unavailable" | "stale"; detail: string };

/** How long a successfully fetched rate is served before a refetch. */
export const CACHE_TTL_MS = 5 * 60_000;
/**
 * Oldest a provider's own publication date may be. ECB only publishes on
 * TARGET business days, so over a weekend plus a holiday the newest available
 * reference date can legitimately be a few days old; 4 days absorbs that
 * without accepting a genuinely abandoned feed.
 */
export const MAX_RATE_AGE_MS = 4 * 24 * 60 * 60_000;
/** Tolerance for a provider dating a rate slightly in the future (ECB often
 * publishes the next TARGET day's reference rate late in the day, UTC). */
const MAX_FUTURE_SKEW_MS = 36 * 60 * 60_000;
const FETCH_TIMEOUT_MS = 4_000;

let cached: { value: FxReferenceRate; expiresAt: number } | null = null;
let inflight: Promise<FxRateResult> | null = null;

function isPlausibleRate(rate: unknown): rate is number {
  // EUR/TRY has been well inside this band for years; 0 or 10_000 is a bug.
  return typeof rate === "number" && Number.isFinite(rate) && rate > 1 && rate < 1_000;
}

/**
 * Validates a provider's publication date: must parse, and must sit inside
 * [now - MAX_RATE_AGE_MS, now + MAX_FUTURE_SKEW_MS]. Returns the normalised
 * ISO date string, or null if the date is missing / unparseable / too old /
 * implausibly far in the future.
 */
function validatePublicationDate(rawDate: unknown, now: number): string | null {
  if (typeof rawDate !== "string" || rawDate.length === 0) return null;
  const parsed = Date.parse(rawDate);
  if (Number.isNaN(parsed)) return null;
  if (parsed > now + MAX_FUTURE_SKEW_MS) return null;
  if (parsed < now - MAX_RATE_AGE_MS) return null;
  return new Date(parsed).toISOString();
}

async function getJson(url: string, fetchImpl: typeof fetch): Promise<unknown> {
  const res = await fetchImpl(url, {
    signal: AbortSignal.timeout(FETCH_TIMEOUT_MS),
    headers: { accept: "application/json" },
    cache: "no-store",
  });
  if (!res.ok) throw new Error(`${url} responded ${res.status}`);
  return res.json();
}

/**
 * Frankfurter v2 single-pair endpoint:
 *   GET /v2/rate/EUR/TRY -> { date, base:"EUR", quote:"TRY", rate }
 */
async function fromFrankfurterV2(fetchImpl: typeof fetch, now: number): Promise<FxReferenceRate> {
  const data = (await getJson("https://api.frankfurter.dev/v2/rate/EUR/TRY", fetchImpl)) as {
    date?: unknown;
    base?: unknown;
    quote?: unknown;
    rate?: unknown;
  };
  if (data.base !== "EUR" || data.quote !== "TRY") {
    throw new Error(`Frankfurter v2 returned the wrong pair (base=${String(data.base)}, quote=${String(data.quote)})`);
  }
  if (!isPlausibleRate(data.rate)) throw new Error("Frankfurter v2 returned no plausible TRY rate");
  const asOf = validatePublicationDate(data.date, now);
  if (!asOf) throw new Error(`Frankfurter v2 returned a missing/stale date (${String(data.date)})`);
  return { rate: data.rate, source: "frankfurter-v2", asOf, fetchedAt: new Date(now).toISOString() };
}

/**
 * Frankfurter v1 `latest` endpoint (same ECB data, used only if v2 fails):
 *   GET /v1/latest?base=EUR&symbols=TRY -> { base:"EUR", date, rates:{ TRY } }
 */
async function fromFrankfurterV1(fetchImpl: typeof fetch, now: number): Promise<FxReferenceRate> {
  const data = (await getJson("https://api.frankfurter.dev/v1/latest?base=EUR&symbols=TRY", fetchImpl)) as {
    base?: unknown;
    date?: unknown;
    rates?: { TRY?: unknown };
  };
  if (data.base !== "EUR") throw new Error(`Frankfurter v1 returned the wrong base (${String(data.base)})`);
  const rate = data.rates?.TRY;
  if (!isPlausibleRate(rate)) throw new Error("Frankfurter v1 returned no plausible TRY rate");
  const asOf = validatePublicationDate(data.date, now);
  if (!asOf) throw new Error(`Frankfurter v1 returned a missing/stale date (${String(data.date)})`);
  return { rate, source: "frankfurter-v1", asOf, fetchedAt: new Date(now).toISOString() };
}

async function fetchReferenceRate(fetchImpl: typeof fetch): Promise<FxRateResult> {
  const now = Date.now();
  const errors: string[] = [];
  for (const source of [fromFrankfurterV2, fromFrankfurterV1]) {
    try {
      return { ok: true, rate: await source(fetchImpl, now) };
    } catch (err) {
      const message = err instanceof Error ? err.message : String(err);
      errors.push(message);
      console.warn(`[anchor-core] EUR/TRY reference source failed: ${message}`);
    }
  }
  // A date-too-old failure from every source is reported as "stale"; any other
  // failure (network, timeout, bad shape) as "unavailable".
  const allStale = errors.length > 0 && errors.every((e) => e.includes("stale date"));
  const detail = errors.join("; ");
  console.error(`[anchor-core] No live EUR/TRY reference rate available — quoting is blocked. ${detail}`);
  return { ok: false, reason: allStale ? "stale" : "unavailable", detail };
}

/**
 * Current EUR -> TRY reference rate. Refreshed at most once per
 * `CACHE_TTL_MS` per warm instance. A cached value is served only while it is
 * still within its TTL; once expired, a failed refetch yields
 * `{ ok: false }` rather than re-serving the expired value.
 */
export async function getEurTryReferenceRate(fetchImpl: typeof fetch = fetch): Promise<FxRateResult> {
  if (cached && Date.now() < cached.expiresAt) return { ok: true, rate: cached.value };
  if (!inflight) {
    inflight = fetchReferenceRate(fetchImpl)
      .then((result) => {
        if (result.ok) {
          cached = { value: result.rate, expiresAt: Date.now() + CACHE_TTL_MS };
        } else {
          // Drop any expired cache: never serve a stale rate as if current.
          cached = null;
        }
        return result;
      })
      .finally(() => {
        inflight = null;
      });
  }
  return inflight;
}

/**
 * Reference-rate provenance as HTTP headers. The SEP-38 price/quote response
 * schemas forbid additional body properties, so the rate's source and
 * publication date are surfaced to clients here instead of in the body.
 */
export function referenceRateHeaders(rate: FxReferenceRate): Record<string, string> {
  return {
    "X-Reference-Rate": rate.rate.toFixed(7),
    "X-Reference-Rate-Source": rate.source,
    "X-Reference-Rate-As-Of": rate.asOf,
  };
}

/** Test-only: clears the in-memory cache. */
export function resetEurTryRateCache(): void {
  cached = null;
  inflight = null;
}
