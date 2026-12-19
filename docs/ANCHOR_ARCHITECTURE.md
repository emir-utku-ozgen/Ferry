# Anchor architecture — one core, two deployments

Ferry's TRY-side mock anchor runs in two places. They deliberately share one
body of business logic so they cannot drift apart.

| | Where | Runtime | Role |
|---|---|---|---|
| **Embedded anchor** | `app/api/mock-anchor/*` in this repo | Next.js route handlers on Vercel | **Production** — what `ferry-kappa-ten.vercel.app`'s `stellar.toml` advertises. Works on Vercel's serverless model (no long-lived Express process). |
| **Standalone anchor** | [`tr-mock-anchor-remittance`](https://github.com/emir-utku-ozgen/tr-mock-anchor-remittance) | Express on Render | **Staging / test / independent verification** — a public Testnet instance at `ferry-mock-anchor.onrender.com`, used for SDF `stellar-anchor-tests` and bilateral checks. |

Production transfers stay on Vercel; Render is kept as staging and is subject
to free-tier cold starts, so it is not on the production transfer path.

## Single source of truth: `lib/anchorCore/`

The framework-agnostic business logic lives in **`lib/anchorCore/`** (this repo):

- **`fxRate.ts`** — the EUR/TRY *reference* rate service. Frankfurter (ECB)
  v2 single-pair endpoint primary, v1 `latest` as a same-source redundancy.
  Validates the response (base EUR, quote TRY, plausible rate, present and
  recent publication date), caches for 5 minutes, and — crucially — has **no
  fixed-number fallback**: when no fresh rate is available it returns
  `{ ok: false }` and callers refuse to quote (HTTP 503) rather than pricing
  at a stale or invented rate.
- **`pricing.ts`** — pure EURC→TRY pricing with float-safe decimal rounding:
  `buy = (sell − fee) · rate`, plus the SEP-38 fee-inclusive `total_price`.
  Keeps the *reference rate* distinct from the quoted *transfer price*.
- **`assets.ts`** — SEP-38 asset identifiers (on-chain `stellar:EURC:…` /
  `stellar:TRY:…`, off-chain `iso4217:TRY`), issuer injected per deployment.

The embedded Vercel routes import these modules directly.

## Why the standalone repo vendors a copy (the cross-repo blocker)

True zero-duplication across the two anchors would require publishing
`lib/anchorCore` as a shared npm package and consuming it from both repos.
For a Testnet-only mock that is disproportionate infrastructure (registry,
versioning, release flow) for the benefit.

The reachable least-duplication, highest-consistency solution instead:

- `lib/anchorCore/` is the **canonical** source (TypeScript).
- The standalone repo carries a **vendored CommonJS copy** at `anchorCore.js`,
  a faithful translation of `fxRate.ts` + `pricing.ts`.
- Both repos run a **conformance test** over that logic
  (`lib/anchorCore/*.test.ts` here, `anchorCore.test.js` there) asserting the
  same pricing math and FX-validation behaviour, so a change on one side that
  isn't mirrored on the other fails tests rather than silently diverging.

If the two anchors ever need to share more than pricing/FX (e.g. the SEP-10 /
SEP-12 / SEP-31 handlers too), the right next step is to promote
`lib/anchorCore` to a published package; until then, keep `anchorCore.js` in
lockstep with its TypeScript source and rely on the conformance tests.

## Behaviour parity (SEP-10/12/31/38)

Both deployments now expose the same SEP-38 surface
(`/info`, `/prices`, `/price`, `/quote`, `/quote/:id`), the same status-code
rules (403 for missing/invalid SEP-31/38 tokens, 202 for SEP-12 PUT, 201 for
SEP-31 POST), the same `total_price` and fee model, and the same live
reference-rate pricing with a 503 when no fresh rate is available.
