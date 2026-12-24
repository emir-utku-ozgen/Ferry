<div align="center">

# ⛴️ Ferry

### Non-custodial cross-border remittance orchestration on Stellar

*Ferry connects a sender, a EUR-side anchor and a TRY-side anchor through open Stellar protocols — it never holds funds, keys or identity documents.*

[![Network: Stellar Testnet](https://img.shields.io/badge/Stellar-Testnet-7D00FF?logo=stellar&logoColor=white)](https://stellar.expert/explorer/testnet)
[![Next.js 16](https://img.shields.io/badge/Next.js-16.3-000000?logo=nextdotjs&logoColor=white)](https://nextjs.org)
[![React 19](https://img.shields.io/badge/React-19-61DAFB?logo=react&logoColor=black)](https://react.dev)
[![TypeScript](https://img.shields.io/badge/TypeScript-5-3178C6?logo=typescript&logoColor=white)](https://www.typescriptlang.org)
[![Tailwind CSS 4](https://img.shields.io/badge/Tailwind_CSS-4-06B6D4?logo=tailwindcss&logoColor=white)](https://tailwindcss.com)
[![Tests: 127 passing](https://img.shields.io/badge/tests-127%20passing-2EA44F?logo=vitest&logoColor=white)](#-testing)
[![Stellar Instawards: Month 2](https://img.shields.io/badge/Stellar_Instawards-Month_2-FDDA24?logo=stellar&logoColor=black)](#-stellar-instawards--month-2)
[![Deployed on Vercel](https://img.shields.io/badge/Vercel-deployed-000000?logo=vercel&logoColor=white)](https://ferry-kappa-ten.vercel.app)

[**🌐 Live Demo**](https://ferry-kappa-ten.vercel.app) ·
[**📚 Docs**](https://ferry-docs.vercel.app) ·
[**🏗️ Architecture**](#-architecture--remittance-lifecycle) ·
[**📄 Verification Report**](docs/evidence/corridor-verification/corridor-verification-report.pdf) ·
[**🔗 Testnet Hashes**](TESTNET_HASHES.md) ·
[**📋 Gap Analysis**](GAP_ANALYSIS.md)

</div>

---

> [!TIP]
> **🏆 Ferry has advanced to the second stage of Stellar Instawards.** Next up: an independent, open-source TRY anchor, the first customer feedback and pilot-ready hardening. See [Stellar Instawards — Month 2](#-stellar-instawards--month-2).

> [!IMPORTANT]
> **Project status: Testnet only.** Ferry's full SEP-10 → SEP-12 → SEP-38 → SEP-31 flow settles real on-chain EURC transfers on the Stellar **test network**. The TRY side currently runs against Ferry's own **simulated anchor** — no licensed EUR or TRY anchor has confirmed the corridor in writing yet, and no Mainnet deployment or real funds exist. See [`GAP_ANALYSIS.md`](GAP_ANALYSIS.md) for the exact status of every SOW criterion.

## 📑 Table of Contents

- [Stellar Instawards — Month 2](#-stellar-instawards--month-2)
- [Customer Development](#-customer-development)
- [Overview](#-overview)
- [Key Features](#-key-features)
- [Supported Corridor & Economics](#-supported-corridor--economics)
- [Architecture & Remittance Lifecycle](#-architecture--remittance-lifecycle)
- [Month 1 Deliverables & Verification Evidence](#-month-1-deliverables--verification-evidence)
- [Roadmap](#-roadmap)
- [Local Development & Setup](#-local-development--setup)
- [Testing](#-testing)
- [Repository Layout](#-repository-layout)
- [License & Acknowledgments](#-license--acknowledgments)

---

## 🏆 Stellar Instawards — Month 2

Ferry is supported by **Stellar Instawards** through the **Stellar Türkiye** Ambassador Chapter and has moved on to its second month. Month 1 proved the orchestration works on Testnet. Month 2 takes Ferry from a working prototype towards a closed pilot.

### What stands between Ferry and a pilot

1. **No real TRY counterparty.** No production TRY anchor exists on Stellar, and the only open-source Turkish sandbox anchor (TR Mock Anchor) is offline and lacks SEP-31 and EURC. Ferry's TRY leg still runs against a mock Ferry wrote itself.
2. **No customer evidence yet.** Demand and willingness to switch have not been tested with real senders.
3. **Not ready for testers.** Records live in memory, nothing alerts on failure, and testers need a crypto wallet.

### What's being built

**🏦 An independent, open-source TRY anchor**

- [x] Fork the MIT-licensed TR Mock Anchor and add **EURC** as the on-chain asset and a **live EUR/TRY reference rate** (Reflector has no Testnet TRY feed, so the live ECB rate via Frankfurter is used instead — see [`docs/ANCHOR_ARCHITECTURE.md`](docs/ANCHOR_ARCHITECTURE.md))
- [x] Add **SEP-31** (info, create transaction, status), **SEP-12 sender/receiver customers** and payout to the receiver's IBAN
- [x] Pass SDF's **stellar-anchor-tests** for SEP-1/10/12/31/38 — 54/60 ([report](docs/evidence/anchor-tests/report.md); 6 deliberately deferred and documented)
- [x] Redeploy it as a **public Testnet instance** and publish the upgraded source — [`tr-mock-anchor-remittance`](https://github.com/emir-utku-ozgen/tr-mock-anchor-remittance)
- [x] Point Ferry at it and complete **at least 3 end-to-end EUR → TRY transfers**, each verifiable on Stellar Expert — `TESTNET_HASHES.md` §13.4

Ferry speaks only standard SEPs, so moving to a real licensed TRY anchor later means changing the home domain, not rewriting code.

**💬 Customer feedback**

- [x] A survey in Turkish, German and English for people sending money from Europe to Turkey, with an optional pilot sign-up → self-hosted at [**/survey**](https://ferry-kappa-ten.vercel.app/survey) (`?lang=tr|de|en`, `?src=<channel>`); distributed to diaspora channels via Google Forms ([TR](https://forms.gle/uJ8NMTXnnksiLcED9) · [DE](https://forms.gle/1XHymnuhWqqjspnA7) · [EN](https://forms.gle/irmf7WNB74tRx83R7)) — **32 responses collected** (TR 12 · DE 9 · EN 11)
- [x] An in-app feedback form shown after a demo transfer → appears once the wallet-free demo settles
- [x] A results report (no personal data) showing which hypotheses held up → [live charted results](https://ferry-kappa-ten.vercel.app/survey/results) grouped by hypothesis (anonymous aggregate), plus a full written report with real numbers — H2 and H7 strongly supported (97% would switch to a cheaper locked-rate flow; 81% prefer IBAN payout), H5 weaker than assumed (84% open to a wallet if easy), 5 pilot sign-ups ([report PDF](docs/evidence/survey/D2-survey-results-report.pdf))

**🛡️ Pilot readiness & wallet-free demo**

- [x] Move the audit trail and idempotency keys from memory to **Postgres** (with an in-memory fallback) — PR #11
- [x] **Sentry** error monitoring, alerts and a health check — PR #13 (`GET /api/health` now also checks the database)
- [x] A **guided demo mode** that runs the full flow without a wallet, using a demo-only Testnet account on the server that holds no real funds; the real flow stays non-custodial and is signed in the user's own wallet — PR #14
- [x] An end-to-end demo video → [watch on YouTube](https://youtu.be/4hvGJAcq3qk) (wallet-free guided demo, settled `completed` — `TESTNET_HASHES.md` §14)

**Not in scope yet:** Mainnet or real funds · a signed agreement with a licensed TRY anchor · real KYC or bank rails · Ferry holding custody of funds, keys or KYC data · corridors other than EUR → TRY · native mobile apps · a formal security audit.

### Recently shipped

| | Change | Where |
|---|---|---|
| 📈 | **Live EUR/TRY reference rate** on the simulated anchor (Coinbase → ECB via Frankfurter → open.er-api, 5-minute cache), with a labelled fixed fallback | `lib/mockAnchor/fxRate.ts` |
| 🗄️ | **Shared anchor state** across serverless instances via Upstash Redis, with an in-memory fallback | `lib/mockAnchor/store.ts` |
| 🔗 | **Stellar Expert links** for every payment, settlement and payout hash | `components/TransferPanel.tsx` |
| 🧾 | **Per-transfer recipient KYC**, scoped to each claim link | `app/claim/[id]/page.tsx` |
| 📚 | **Documentation site** built from the repo's Markdown | [`ferry-docs.vercel.app`](https://ferry-docs.vercel.app) · `docs-site/` |
| 🎨 | **UI redesign** with new brand assets, glass buttons and pixel hover cards | `components/ui/` |

## 👥 Customer Development

Ferry follows a Customer Development Plan, so the product is shaped by evidence from real senders rather than built in isolation.

**Who Ferry is for**

- **Primary:** people of Turkish origin in the euro area who send money to family in Turkey (about 2.9 million live in Germany alone), starting with those who use bank wires or Western Union. On €1,000 they pay an estimated €12–55 (Western Union) to €70–140 (bank wire) and usually see the exact lira amount only after sending.
- **Secondary:** EU small businesses and freelancers paying Turkish suppliers or contractors who need a locked rate and a clear record per transfer.
- **Partners:** licensed EUR-side anchors and future licensed Turkish ramps that want EUR → TRY volume without building the orchestration.

**Hypotheses under test**

| # | Hypothesis | Tested by |
|---|---|---|
| H1 | Turkish-origin senders in the euro area still send money home regularly | Survey |
| H2 | Bank-wire and Western Union users are unhappy with cost and hidden FX margin and would switch for a lower, pre-locked payout | Survey |
| H3 | Seeing the exact lira amount before paying matters more than speed | Survey, in-app feedback |
| H4 | Users will trust the app without caring that it runs on Stellar, as long as a licensed party holds the money | Survey |
| H5 | Neither sender nor recipient will install a crypto wallet | Survey, in-app feedback |
| H6 | A licensed SEP-31 TRY payout partner will become legally possible in Turkey below ~1.5% total cost | Not this period (depends on regulation and partners) |
| H7 | Recipients prefer IBAN payout over cash pickup | Survey |
| H8 | Small businesses have a recurring, higher-value need and would pay for a rate-locked flow | Survey |

**What we have learned so far**

- ✅ The non-custodial SEP-31 flow with a locked rate works end-to-end on Testnet; the Stellar leg settles in about 5–9 seconds, and all four failure cases are caught before money moves.
- ⚠️ *"Ferry will be cheaper than everything"* does not hold: Wise costs about 0.69% on €1,000, so the first target moved to bank-wire and Western Union users.
- ⚠️ Public test anchors are not enough to prove the corridor, and SEP-6 does not fit remittances (it pays the user's own account), so Ferry stays on SEP-31.
- ⚠️ A TRY anchor is a regulatory question, not only a technical one: SPK licensing and the central bank's crypto-payment rules apply.
- ⚠️ H1 is less certain than assumed: a DIW study found Turkish citizens in Germany remitted less often than other groups studied.

The survey is Ferry's first direct contact with senders; its results will be added here.

## 🌍 Overview

Sending money from the euro area to Turkey is still slow and opaque. Bank wires pass through correspondent banks that each take a cut, take days to settle, and rarely show the real exchange-rate margin up front. The global average cost of sending a remittance is 6.36% — more than double the UN SDG 10.c target of below 3% by 2030 (see [`README` sources in `CORRIDOR_VERIFICATION.md` §7](CORRIDOR_VERIFICATION.md)).

**Ferry** is an orchestration layer for this corridor. Licensed Stellar *anchors* do what only they are allowed to do — take euros in, verify identity, pay lira out — and Ferry coordinates them through Stellar's open standards (SEPs):

- The sender sees a **firm, itemised quote** (exact lira amount after fees) **before** committing any money.
- The value moves between anchors on Stellar, where a ledger closes in about **5 seconds**.
- Ferry **never takes custody** of funds, keys or identity documents — and adds **no fee or exchange-rate margin of its own**.

## ✨ Key Features

| | Feature | What it means |
|---|---|---|
| 🔐 | **Non-custodial by design** | Ferry holds no funds and no private keys. Every transaction is signed in the user's own wallet ([Freighter](https://www.freighter.app)); see [`docs/KEY_MANAGEMENT.md`](docs/KEY_MANAGEMENT.md). |
| 🪙 | **Zero-balance architecture** | Ferry has no balance to lose or freeze. Money moves directly between the user and licensed anchors; any refund comes from the anchor holding the funds ([`docs/REFUND_AND_INCIDENT_PROCEDURES.md`](docs/REFUND_AND_INCIDENT_PROCEDURES.md)). |
| 🧾 | **KYC stays with the anchor** | Identity data goes to the licensed anchor through SEP-12 or the anchor's hosted SEP-24 page — never stored by Ferry. |
| 📜 | **SEP-compliant** | SEP-1, SEP-10, SEP-12, SEP-24, SEP-31 and SEP-38, spoken through Ferry's own server routes in `app/api/`. |
| 🔒 | **Rate lock before payment** | SEP-38 firm quotes are locked with a `quote_id`; Ferry blocks sending once a quote has expired. |
| 📈 | **Live reference rate** | Quotes on the simulated corridor follow the intraday EUR/TRY market rate, with the source and timestamp recorded. |
| 🧯 | **Designed failure matrix** | Anchor rejection, failed KYC, invalid IBAN and expired quote each end on a dedicated error screen with a clean-refund status — caught before any money moves. |
| 🔁 | **Idempotent orchestration** | Idempotency keys, scoped retry-with-backoff, rate limiting and structured logging on every anchor-facing call. |
| 🧪 | **Embedded mock anchor** | A simulated TRY anchor runs inside the app itself (`app/api/mock-anchor/*`) or standalone (`mock-anchor/`), so the full corridor is testable end-to-end on Testnet before anchor contracts exist. |

## 💱 Supported Corridor & Economics

### EUR (EURC) → TRY

| Leg | Asset | Status |
|---|---|---|
| **Sending (EUR)** | Circle's **EURC** on Stellar (Testnet issuer `GB3Q6QDZYTHWT7E5PVS3W7FUT5GVAFC5KSZFFLPU25GO7VTC3NM2ZTVO`, verified against Circle's docs and on-chain data) | Real asset, Testnet |
| **Receiving (TRY)** | `TRY` test asset issued by Ferry's simulated anchor | **Simulated** — not a fiat-backed lira token, not a licensed anchor |
| **Exchange rate** | Live EUR/TRY mid-market reference (Coinbase, then ECB, then open.er-api; 5-minute cache) | **Live rate**, applied to a simulated payout |
| **Production anchors** | Licensed EUR-side and TRY-side anchors | Outreach in progress; no written confirmation yet |

### Sample Testnet transfers

Run through Ferry's own API routes against the simulated anchor, before the live rate was added, using a **fixed test rate of 1 EURC = 55.35 TRY** and the simulated anchor's 0.5% fee. The rate is a test setting, not a live market quote. Every hash is checkable on [Stellar Expert](https://stellar.expert/explorer/testnet).

| Transfer | EURC sent | Anchor fee (0.5%) | Converted | Rate | TRY to recipient | EURC payment tx |
|---|--:|--:|--:|--:|--:|---|
| **A** | 5.0000000 | 0.0250000 | 4.9750000 | 55.35 | **275.3662500** | [`99389e9d…e561`](https://stellar.expert/explorer/testnet/tx/99389e9daf565ee4beb1f78a76e2beb429b9c8abdbfd2e167acdf237184ee561) |
| **B** | 2.5000000 | 0.0125000 | 2.4875000 | 55.35 | **137.6831250** | [`58ce0f34…2e57`](https://stellar.expert/explorer/testnet/tx/58ce0f347152d8f7343b79d3a4826e89848e909e351b9a904286f47790322e57) |
| **C** | 1.0000000 | 0.0050000 | 0.9950000 | 55.35 | **55.0732500** | [`bd7c7f1a…0db8`](https://stellar.expert/explorer/testnet/tx/bd7c7f1aead32408fc0f64517f6e1f68c3515f29caf6a10c1acebcdffe580db8) |

**Formula:** `TRY to recipient = (EURC sent − fee) × rate`, with `fee = 0.5% × EURC sent`. Full log, payout hashes and ledger timestamps: [`TESTNET_HASHES.md` §11](TESTNET_HASHES.md).

### Cost landscape (reference figures, €1,000)

| Channel | Basis | Recipient receives | Indicative all-in cost |
|---|---|--:|--:|
| Wise | Live quote (mid-market 55.4001 TRY/EUR, fee €6.91) | 55,017.29 TRY | €6.91 (0.69%) |
| Western Union | Estimate from published fee/markup data | ≈ 52,350 – 54,735 TRY | ≈ €12 – €55 |
| Bank wire (SWIFT) | Estimate incl. intermediary fees | ≈ 47,644 – 51,522 TRY | ≈ €70 – €140 |
| **Ferry** | Anchor-set pricing, no Ferry margin | Pending anchor agreements | Pending anchor agreements |

Sources and caveats for each row: [`CORRIDOR_VERIFICATION.md` §7](CORRIDOR_VERIFICATION.md). A measured, same-day comparison using real transfers through each channel is part of Deliverable 1 and has not been completed yet.

## 🏗️ Architecture & Remittance Lifecycle

```mermaid
flowchart LR
    U([👤 Sender]) --> UI[Ferry UI<br/>Next.js]
    UI <-->|sign tx| W[🔑 Freighter<br/>wallet]
    UI --> API[Ferry API routes<br/>app/api/sep*]
    API -->|SEP-1| TOML[(anchor<br/>stellar.toml)]
    API -->|SEP-10| AUTH[Web Auth]
    API -->|SEP-12| KYC[Customer info]
    API -->|SEP-38| Q[Firm quote<br/>rate lock]
    API -->|SEP-31 / SEP-24| A[🏦 Anchor<br/>settlement]
    W -->|EURC payment + memo| S[(⭐ Stellar ledger)]
    S --> A
    A -->|lira payout| R([👥 Recipient bank])
```

**SEP-31 lifecycle, step by step:**

```mermaid
sequenceDiagram
    autonumber
    participant S as Sender (Freighter)
    participant F as Ferry API
    participant A as Anchor
    participant L as Stellar ledger
    F->>A: SEP-1 resolve stellar.toml
    F->>A: SEP-10 request challenge
    S-->>F: sign challenge (key never leaves wallet)
    F->>A: SEP-10 exchange → JWT
    F->>A: SEP-12 submit customer info → ACCEPTED
    F->>A: SEP-38 firm quote (fee + net TRY, expires_at)
    F->>A: SEP-31 create transaction (quote_id)
    A-->>F: receiving account + memo
    S->>L: EURC payment with memo
    A->>L: detect payment (memo + amount)
    F->>A: poll status → completed
    A-->>S: lira paid out to recipient
```

The SEP-24 hosted deposit/withdrawal path opens the anchor's own interactive page in a pop-up, so KYC and bank details are entered directly with the anchor ([`TESTNET_HASHES.md` §5](TESTNET_HASHES.md)).

**Separation of concerns:**

| Layer | Location | Responsibility |
|---|---|---|
| UI | `app/`, `components/` | Quote calculator, transfer panel, status tracker, error screens |
| Orchestrator | `app/api/sep10`, `sep12`, `sep24`, `sep31`, `sep38` | Server routes: allowlisting, idempotency, retry, rate limits, logging |
| Stellar logic | `lib/stellar/` | SEP clients, `stellar.toml` resolution, trustlines, payments |
| Test harness | `app/api/mock-anchor/`, `mock-anchor/` | Simulated TRY anchor (Testnet only) |

## 📦 Month 1 Deliverables & Verification Evidence

Status as recorded in [`GAP_ANALYSIS.md`](GAP_ANALYSIS.md), which lists every SOW criterion with its evidence file.

| # | Deliverable | Status | Evidence |
|---|---|---|---|
| **1** | **Corridor Verification, Pilot Terms & Cost Baseline** | ❌ **Not met** — written anchor confirmations and agreed pilot terms are still outstanding | [`docs/evidence/corridor-verification/corridor-verification-report.pdf`](docs/evidence/corridor-verification/corridor-verification-report.pdf) · [`CORRIDOR_VERIFICATION.md`](CORRIDOR_VERIFICATION.md) · [`COST_BASELINE.md`](COST_BASELINE.md) |
| **2** | **Production-Grade Orchestration Service** | 🟡 **Substantially met** — all SEP integrations live; SEP-31 settled on-chain | [`TESTNET_HASHES.md`](TESTNET_HASHES.md) · [`vitest.config.mts`](vitest.config.mts) · 114 passing tests (see [Testing](#-testing)) |
| **3** | **Sender/Recipient Web Experience + Mainnet Readiness Pack** | 🟡 **Substantially met** — live app, failure matrix, readiness docs | [Live demo](https://ferry-kappa-ten.vercel.app) · [`docs/RUNBOOK.md`](docs/RUNBOOK.md) · [`docs/GO_LIVE_CHECKLIST.md`](docs/GO_LIVE_CHECKLIST.md) · [`docs/KEY_MANAGEMENT.md`](docs/KEY_MANAGEMENT.md) · [`docs/REFUND_AND_INCIDENT_PROCEDURES.md`](docs/REFUND_AND_INCIDENT_PROCEDURES.md) · [`docs/DEMO_SCRIPT.md`](docs/DEMO_SCRIPT.md) |

**Verifiable on-chain evidence** (all Stellar Testnet):

| Evidence | What it proves | Key transaction |
|---|---|---|
| `TESTNET_HASHES.md` §11 | Three SEP-31 transfers at 55.35 TRY/EURC, settled and paid out | [`99389e9d…e561`](https://stellar.expert/explorer/testnet/tx/99389e9daf565ee4beb1f78a76e2beb429b9c8abdbfd2e167acdf237184ee561) |
| `TESTNET_HASHES.md` §10 | Full flow against the live Vercel deployment's embedded anchor | [`9ae604b1…06f6`](https://stellar.expert/explorer/testnet/tx/9ae604b13088fb33573820ff891b0ef197501fd74bb3905403b090a8f74206f6) |
| `TESTNET_HASHES.md` §9.4 | Anchor-side rejections (unsupported asset, limits, expired quote) — no funds sent | — |
| `TESTNET_HASHES.md` §8.4 | First settled EURC transfer, signed in Freighter | [`5b6f6a33…af91`](https://stellar.expert/explorer/testnet/tx/5b6f6a3378f5e0cf446b420e1adc52b1027e0493869d5087d9ce8cb78c15af91) |

Scenarios that could **not** be reproduced on Testnet (anchor-side KYC and IBAN rejection) are listed explicitly in [`TESTNET_HASHES.md`](TESTNET_HASHES.md) rather than simulated.

## 🗺️ Roadmap

| Phase | Focus |
|---|---|
| ✅ **Month 1** | SEP-10/12/38/31 orchestration, Testnet settlement, failure matrix, Mainnet Readiness Pack |
| 🔄 **Month 2** | Independent TRY anchor, customer survey, Postgres, Sentry, wallet-free demo; see [above](#-stellar-instawards--month-2) |
| ⏭️ **Next** | Fix the main issues from feedback · switch to a licensed SEP-31 TRY anchor once one exists and run a small closed pilot with survey sign-ups · explore the small-business segment · prepare a larger Stellar Community Fund application |

Also open: written anchor confirmations and pilot terms ([`CORRIDOR_VERIFICATION.md`](CORRIDOR_VERIFICATION.md) §1–§4), a measured same-day cost comparison, a CI pipeline and an open-source license for Ferry itself.

## 🛠️ Local Development & Setup

### Requirements

- **Node.js 20.9+** (Next.js 16 requirement) and npm
- **[Freighter](https://www.freighter.app)** browser extension, switched to **Testnet**
- A Testnet account funded via [Friendbot](https://laboratory.stellar.org/#account-creator?network=test)

### Install

```bash
git clone https://github.com/emir-utku-ozgen/Ferry.git
cd Ferry
npm install
cp .env.local.example .env.local
```

### Configure `.env.local`

```bash
# Stellar network — Testnet only
NEXT_PUBLIC_STELLAR_NETWORK=TESTNET
NEXT_PUBLIC_HORIZON_URL=https://horizon-testnet.stellar.org
NEXT_PUBLIC_NETWORK_PASSPHRASE="Test SDF Network ; September 2015"

# Domain Ferry is served from (sent as home_domain in SEP-10)
NEXT_PUBLIC_HOME_DOMAIN=localhost:3000
NEXT_PUBLIC_APP_URL=http://localhost:3000

# Option A — use the embedded simulated TRY anchor (EURC → TRY corridor).
# Leave NEXT_PUBLIC_ANCHOR_DOMAIN unset; it defaults to this app's own domain.
NEXT_PUBLIC_ENABLE_EMBEDDED_MOCK_ANCHOR=true

# Option B — point at an external anchor instead (e.g. the SDF reference anchor,
# or the standalone mock-anchor/ on localhost:4001), and allowlist it.
# NEXT_PUBLIC_ANCHOR_DOMAIN=testanchor.stellar.org
# ANCHOR_ALLOWLIST=testanchor.stellar.org

# Optional — share the embedded anchor's state across serverless instances
# (needed on Vercel). Without these, state is kept in memory.
# KV_REST_API_URL=
# KV_REST_API_TOKEN=
```

Never put secret keys in `NEXT_PUBLIC_*` variables or commit `.env.local`. The full variable reference, including the embedded anchor's server-only keys and the Testnet → Mainnet switch, is in [`docs/RUNBOOK.md`](docs/RUNBOOK.md) §2.

### Run

```bash
npm run dev          # http://localhost:3000
```

Optional standalone simulated anchor (instead of the embedded one):

```bash
cd mock-anchor
npm install
node server.js       # http://localhost:4001 — see mock-anchor/README.md
```

## 🧪 Testing

```bash
npm test                     # Vitest — 94 tests (app, lib, components)
cd mock-anchor && npm test   # node:test — 33 tests (standalone mock anchor)
```

There is no CI pipeline yet, so the test badge reflects a local run.

## 📁 Repository Layout

```text
Ferry/
├── app/                    # Next.js App Router pages
│   ├── api/sep10|12|24|31|38/   # Orchestrator routes (server-side SEP calls)
│   ├── api/mock-anchor/    # Embedded simulated TRY anchor
│   └── .well-known/        # stellar.toml for the embedded anchor
├── components/             # Quote calculator, transfer panel, status tracker
├── lib/
│   ├── stellar/            # SEP clients, config, trustlines, payments
│   └── mockAnchor/         # Embedded anchor config, live FX rate, shared state, settlement
├── mock-anchor/            # Standalone Express mock anchor (Testnet only)
├── docs-site/              # Static docs site generator (ferry-docs.vercel.app)
├── docs/                   # Runbook, key management, refunds, go-live, demo
│   └── evidence/corridor-verification/   # Deliverable 1 report (PDF + sources)
├── GAP_ANALYSIS.md         # SOW criterion-by-criterion status
├── CORRIDOR_VERIFICATION.md
├── COST_BASELINE.md
└── TESTNET_HASHES.md       # All on-chain evidence, dated and verifiable
```

## 📄 License & Acknowledgments

**License:** no license has been chosen yet — this repository currently contains no `LICENSE` file, so all rights are reserved by default. A license (for example MIT or Apache-2.0) will be added before the project is opened for external contribution.

**Acknowledgments**

- [Stellar Development Foundation](https://stellar.org), **Stellar Instawards**, the **Stellar Türkiye** Ambassador Chapter and the **Stellar Community Fund** for the SEP standards, Testnet infrastructure and the reference anchor at `testanchor.stellar.org`.
- [Circle](https://www.circle.com) for EURC on Stellar.
- [Freighter](https://www.freighter.app) for non-custodial wallet signing.
- The authors of the open-source **TR Mock Anchor**, which Month 2 builds on.

<div align="center">

Maintained by **Emir Utku Özgen** · [`emir-utku-ozgen/Ferry`](https://github.com/emir-utku-ozgen/Ferry)

*Testnet engineering project — no production funds, licensed anchor relationship or Mainnet deployment exists yet.*

</div>
