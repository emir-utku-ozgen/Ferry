# Ferry — Recorded Demo Script

**Document type:** SOW Deliverable 3 evidence — "recorded E2E demo video" for the **wallet-free guided demo** (`components/DemoMode.tsx`, PR #14).
**Scope:** an exact, timed walkthrough script for recording that demo against the live production deployment. Part A below is the one the SOW actually asks for this period — no wallet, no Freighter, no pre-funding needed, since the demo account is already configured server-side (`DEMO_ACCOUNT_SECRET` set in Vercel; `GET /api/demo/transfer` → `{"enabled":true}` confirms it). Part B is the original Month-1 full-wallet script, kept as optional bonus footage if there's time.

---

## Part A — Wallet-free guided demo (record this one)

### Before you hit record

- [ ] Open `https://ferry-kappa-ten.vercel.app` in a clean browser tab (no extensions popping up, no DevTools open)
- [ ] Confirm the amber **"Try it without a wallet"** card is visible on the page — if it's missing, the demo isn't enabled in prod (check `DEMO_ACCOUNT_SECRET`), don't record yet
- [ ] Screen recording software running, resolution ≥1080p, browser zoomed so text is legible
- [ ] No need for Freighter, no need for Testnet EURC in any personal wallet — the demo account already holds it server-side

### Script (~2 minutes)

| Time | Action | What to say |
|---|---|---|
| 0:00–0:20 | Show the Ferry landing page. Point at the "Testnet" badge and the non-custodial notice. | "This is Ferry — a non-custodial EUR-to-Turkish-Lira remittance app on Stellar. This is a Testnet demo; no real money moves. The real product flow signs in the sender's own wallet, but to let anyone try it without installing one, there's a guided demo mode." |
| 0:20–0:35 | Scroll to the amber **"Try it without a wallet"** card. Read the label out loud. | "This card is clearly marked as a demo. It runs one real Testnet transfer end-to-end using a server-held demo account that holds no real funds — it's not a simulation, it actually settles on-chain." |
| 0:35–0:45 | Click **Run guided demo**. | "One click — authenticate, quote, KYC and settle, all server-side." |
| 0:45–1:15 | Point at the step checklist filling in live (auth → quote → KYC → settle) while it runs. | "Each of these is a real call through Ferry's own SEP-10, SEP-38, SEP-12 and SEP-31 orchestrator routes — the same code path the wallet-based flow uses, just signed by the demo account instead of the visitor's wallet." |
| 1:15–1:35 | Point at the result card: EURC amount → TRY amount, with the live rate shown. | "Here's the exact lira amount delivered, at the live reference rate — the same locked-quote guarantee the real flow gives a sender." |
| 1:35–1:55 | Click **View the payment on Stellar Expert**. Let the page load, show the real transaction. | "This hash is independently checkable by anyone, forever, on Stellar's public testnet ledger — not a log line Ferry could have faked." |
| 1:55–2:30 | Scroll down to the in-app feedback form that appears below the result. Answer the two quick questions (rate/fee clarity, status clarity) and submit. | "After the demo settles, Ferry asks the same two questions real testers see — did the rate and fee make sense, was the status clear — this is the in-app feedback channel feeding into the Month 2 survey report." |
| 2:30–2:40 | Close on the submitted feedback confirmation. | "That's the wallet-free path end-to-end — a real Testnet settlement anyone can trigger in one click, no crypto wallet required." |

---

## Part B — Optional bonus: full non-custodial wallet flow

Only record this if there's time left after Part A. It shows the *real* product path (signed in the user's own wallet), which is the thing Part A's demo account is explicitly standing in for.

### Before you hit record

- [ ] Freighter installed, unlocked, set to **Testnet**, and already holding a small XLM balance for fees/reserves
- [ ] The sender wallet already holds **real Testnet EURC** — get this *before* recording (Circle's faucet, or a transfer from an already-funded account); waiting on a faucet live on camera breaks the budget and isn't representative of the product
- [ ] A second browser profile/window ready for the recipient's claim-link step, so the "two different people" nature of the flow is visible rather than reusing one tab

### Script

| Time | Action | What to say |
|---|---|---|
| 0:00–0:20 | Show the Ferry landing page. Point at the "Testnet" badge and the non-custodial notice. | "This is Ferry — a EUR-to-Turkish-Lira remittance app built on Stellar. It never holds funds or identity documents; everything settles directly between the sender, the anchor, and the recipient." |
| 0:20–1:00 | Click **Connect Wallet**. Approve the Freighter connection prompt. Wallet address appears connected. | "The sender connects their own wallet — Freighter here — and signs a SEP-10 challenge to authenticate. Ferry never sees a private key, only the signed result." |
| 1:00–2:15 | Enter a sell amount (e.g. `10` EURC) in the quote calculator. Show the indicative price updating. Click **Lock Rate**. | "Before committing anything, the sender sees exactly what the recipient will receive — this is a firm, anchor-guaranteed quote, not an estimate." |
| 2:15–2:30 | Point at the fee breakdown and the countdown/expiry indicator. | "The fee is itemized, and the quote has a visible expiry — if it lapses, Ferry blocks sending automatically." |
| 2:30–3:30 | Open the KYC modal, fill the sender's required fields, submit. Status flips to **ACCEPTED**. | "The sender completes their own KYC here — relayed straight to the anchor's own verification service. Ferry never stores this data." |
| 3:30–4:15 | Click **Copy recipient link**. Switch to the second browser window, paste the link, open it. | "Now I generate a link for the recipient — someone with no Stellar wallet and no Ferry account at all." |
| 4:15–5:15 | On the claim page: enter recipient name + a valid IBAN, submit. Status flips to **ACCEPTED**. | "The recipient enters their name and IBAN — validated client-side against the real IBAN checksum — and it's relayed to the anchor's own KYC service." |
| 5:15–6:00 | Back on the sender's window: click **Send**. If prompted, establish the EURC trustline (Freighter signs a `ChangeTrust`). Show the returned deposit instructions (`stellar_account_id`, memo). | "This creates the actual transfer request with the anchor and gets back a Stellar address and a memo — critical for matching the incoming payment." |
| 6:00–7:00 | Approve the EURC payment in Freighter (amount + memo pre-filled by Ferry). Submit. | "The sender's wallet signs and submits the one on-chain payment in this whole flow — Ferry itself never touches the funds." |
| 7:00–8:30 | Watch the status tracker: **Settling (Stellar Testnet)** → polling live → **Completed / Delivered**. | "Ferry polls the anchor every few seconds until the transfer flips to completed — live, not simulated." |
| 8:30–9:15 | Click through to the Stellar Testnet Explorer link for the settlement transaction hash. | "This hash is checkable by anyone, forever, independent of whether Ferry or this anchor are even still running." |

## After recording

- [ ] Trim dead air (Freighter approval prompts in Part B are often slower than the rest of the flow)
- [ ] Caption or verbally state the settlement transaction hash on-screen for at least 3 seconds
- [ ] Upload (YouTube unlisted / Loom) and link it from `README.md`'s Month 2 checklist and `TESTNET_HASHES.md`
- [ ] Update `docs/GO_LIVE_CHECKLIST.md` §3 once linked
