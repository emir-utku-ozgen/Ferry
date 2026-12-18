# SDF `stellar-anchor-tests` report — `tr-mock-anchor-remittance`

**Date:** 2026-12-18
**Target:** `https://ferry-mock-anchor.onrender.com` (public, MIT-licensed, standalone repo — [`tr-mock-anchor-remittance`](https://github.com/emir-utku-ozgen/tr-mock-anchor-remittance))
**Tool:** `@stellar/anchor-tests` CLI, `npx stellar-anchor-tests --seps 1 10 12 31 38 --asset-code EURC`
**Raw output:** [`raw-output-2026-12-18.txt`](raw-output-2026-12-18.txt)

## Result

**48 / 60 tests passing** (up from 19/60 on the first run against this anchor, before this session's fixes).

| SEP | Passing | Notes |
|---|---|---|
| SEP-1 | 5/5 | Full pass |
| SEP-10 | 10/14 | Core auth flow fully passes; 4 failures are one disclosed, intentional gap (see below) |
| SEP-12 | 9/9 | Full pass |
| SEP-31 | 9/12 | Full pass except the variant requiring a SEP-38 quote (blocked by the SEP-38 gap below) |
| SEP-38 | 15/20 | `/info`, `/prices` fully pass; `/price` and `/quote` partially blocked by one remaining semantic gap (see below) |

## Real bugs found and fixed this session

All fixes landed in [`tr-mock-anchor-remittance`](https://github.com/emir-utku-ozgen/tr-mock-anchor-remittance) commits `aa1b2bf` → `ef2b353`:

1. **`stellar.toml` CURRENCIES missing `status`** — required by SEP-1 schema.
2. **SEP-10 JWT `iss` was a bare domain, not a URI** — spec requires a URI.
3. **`POST /auth` only parsed JSON** — the test suite (and some real clients) post form-encoded; now both are accepted.
4. **SEP-38 was missing `GET /info`, `GET /prices`, `GET /quote/:id`** — all required by spec, none existed.
5. **`PUT /sep12/customer` returned 200, not 202** as SEP-12 requires.
6. **`DELETE /sep12/customer/{id}` didn't exist at all** — and Ferry's own client (`lib/stellar/sep12.ts`) already called this exact path-based shape, so this was a **pre-existing, previously-undetected bug in the real integration**, not just a test gap.
7. **`POST /sep31/transactions` returned 401, not 403**, for a missing/invalid token (SEP-31 uses 403, unlike SEP-12/38's 401).
8. **`GET /sep31/info` wrongly declared `quote_id` as a required SEP-9-style field** — it's a top-level protocol parameter, not a KYC-style field.
9. **SEP-38 modeled TRY only as an on-chain `stellar:TRY:<issuer>` asset** — added the idiomatic off-chain `iso4217:TRY` representation as an equivalent alias everywhere, without removing the on-chain one (still used by this repo's optional demo payout).
10. **`POST /sep38/quote` / `GET /sep38/quote/:id` returned 401, not 403.**
11. **`total_price` was missing** from `GET /price` and `POST/GET /quote` responses (required by schema).
12. **TRY's declared `decimals` (7, copied from EURC) was unrealistic for a fiat currency** — corrected to 2, which is also what the amount-reconciliation check verifies against.
13. **`POST /sep31/transactions` returned 200, not 201 Created.**
14. **SEP-10 had no `memo` support** — one Stellar account used across two sessions (e.g. two claim links) collided into the same SEP-12 customer record. Added `?memo=` on `GET /auth`, folded into the JWT `sub` as `account:memo`.

Every fix was verified against the local 33-test Vitest/node:test suite (still 33/33 passing throughout) and smoke-tested manually before being deployed.

## Known, intentional gaps (not fixed this session)

- **SEP-10 full on-chain signer-weight verification.** This mock trusts `WebAuth.readChallengeTx`'s structural validation (right domain, right server key, right timebounds) without re-deriving on-chain signer thresholds — explicitly disclosed in the code and README as a deliberate simplification for a Testnet-only harness, not a real anchor. Accounts for the 4 remaining SEP-10 failures (and their SEP-31/38 cascades where applicable).
- **SEP-38 `price` direction convention.** `stellar-anchor-tests` expects `price` to mean "units of `sell_asset` per 1 unit of `buy_asset`" (i.e. EURC per TRY, a small number). This anchor — and Ferry's own frontend, which reads this exact field — has always used the opposite, more intuitive convention ("units of `buy_asset` per 1 unit of `sell_asset`", i.e. TRY per EURC = 55.35, matching how the UI displays "1 EURC = 55.35 TRY"). Flipping this would be a cross-cutting change into Ferry's own orchestrator and UI, not just the anchor mock, with real risk of breaking the already-evidenced, working EURC→TRY flow (`TESTNET_HASHES.md` §8–§12) for the sake of one test tool's convention. Deliberately not changed this session — flagged here instead of silently worked around. This is the root cause of the remaining `GET /price`, `POST/GET /quote`, and their SEP-31 "quotes_required" cascade failures.

## Why this matters for Ferry

Item 6 above (`DELETE /sep12/customer/{id}`) was a genuine bug in the real, already-deployed integration between Ferry and this anchor — not something anchor-tests invented. Running this tool surfaced it before it could cause a real user-facing failure.
