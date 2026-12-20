import { Keypair, TransactionBuilder, Networks } from "@stellar/stellar-sdk";
import { ANCHOR_DOMAIN, EURC_ISSUER } from "@/lib/stellar/config";
import { resolveAnchorToml } from "@/lib/stellar/toml";
import { requestChallenge, submitSignedChallenge } from "@/lib/stellar/sep10";
import { submitCustomerInfo } from "@/lib/stellar/sep12";
import { postFirmQuote } from "@/lib/stellar/sep38";
import { createSep31Transaction, getSep31Transaction } from "@/lib/stellar/sep31";
import { buildSep31PaymentXdr } from "@/lib/stellar/payment";
import { submitSignedTransaction } from "@/lib/stellar/trustline";
import { explorerTxUrl } from "@/lib/stellar/explorer";

/**
 * Wallet-less guided demo (D3). Runs the full EUR(EURC) → TRY corridor
 * end-to-end against Ferry's configured anchor using a server-held Testnet
 * account — so someone without a Freighter wallet can still watch a real
 * Testnet transfer settle. This is explicitly a *demo*: the real product flow
 * stays non-custodial and signs in the user's own wallet (the SOW promise).
 *
 * The demo account's secret lives ONLY in `DEMO_ACCOUNT_SECRET` (server-side,
 * never a NEXT_PUBLIC_ variable). The demo is disabled unless it's set.
 */
export const DEMO_ENABLED = Boolean(process.env.DEMO_ACCOUNT_SECRET?.trim());
const DEMO_AMOUNT = process.env.DEMO_TRANSFER_AMOUNT?.trim() || "0.05";

export interface DemoStep {
  step: string;
  ok: boolean;
  detail?: string;
}

export interface DemoResult {
  ok: boolean;
  demoAccount?: string;
  amountEurc: string;
  rate?: string;
  buyAmountTry?: string;
  quoteId?: string;
  transactionId?: string;
  paymentHash?: string;
  explorerUrl?: string;
  settlementStatus?: string;
  steps: DemoStep[];
  error?: string;
}

function loadDemoKeypair(): Keypair {
  const secret = process.env.DEMO_ACCOUNT_SECRET?.trim();
  if (!secret) throw new Error("DEMO_ACCOUNT_SECRET is not set — the wallet-less demo is disabled.");
  return Keypair.fromSecret(secret); // throws on a malformed secret, surfaced as a demo error
}

export async function runDemoTransfer(): Promise<DemoResult> {
  const steps: DemoStep[] = [];
  const push = (step: string, ok: boolean, detail?: string) => steps.push({ step, ok, detail });
  const result: DemoResult = { ok: false, amountEurc: DEMO_AMOUNT, steps };

  let demo: Keypair;
  try {
    demo = loadDemoKeypair();
    result.demoAccount = demo.publicKey();
  } catch (err) {
    result.error = err instanceof Error ? err.message : String(err);
    push("load demo account", false, result.error);
    return result;
  }

  try {
    // Discover the anchor's real asset issuers (SEP-1) rather than guessing.
    const toml = await resolveAnchorToml(ANCHOR_DOMAIN);
    const tryCurrency = toml.currencies?.find((c) => c.code === "TRY");
    if (!tryCurrency?.issuer) throw new Error(`Anchor "${ANCHOR_DOMAIN}" does not advertise a TRY asset`);
    const eurcCurrency = toml.currencies?.find((c) => c.code === "EURC");
    const eurcIssuer = eurcCurrency?.issuer ?? EURC_ISSUER;
    push("discover anchor assets", true, `TRY issuer ${tryCurrency.issuer.slice(0, 6)}…`);

    // SEP-10 — sign the challenge with the server-held demo account.
    const challenge = await requestChallenge(ANCHOR_DOMAIN, demo.publicKey());
    const challengeTx = TransactionBuilder.fromXDR(challenge.transaction, challenge.network_passphrase || Networks.TESTNET);
    challengeTx.sign(demo);
    const { token } = await submitSignedChallenge(ANCHOR_DOMAIN, challengeTx.toXDR());
    push("SEP-10 authenticate", true);

    // SEP-12 — auto-submit demo KYC.
    await submitCustomerInfo(ANCHOR_DOMAIN, token, {
      first_name: "Demo",
      last_name: "Sender",
      email_address: "demo@ferry.example",
    });
    push("SEP-12 KYC", true);

    // SEP-38 — firm quote at the live reference rate.
    const quote = await postFirmQuote(ANCHOR_DOMAIN, token, {
      sell_asset: `stellar:EURC:${eurcIssuer}`,
      buy_asset: `stellar:TRY:${tryCurrency.issuer}`,
      sell_amount: DEMO_AMOUNT,
      context: "sep31",
    });
    result.quoteId = quote.id;
    result.rate = quote.price;
    result.buyAmountTry = quote.buy_amount;
    push("SEP-38 quote", true, `${DEMO_AMOUNT} EURC → ${quote.buy_amount} TRY @ ${quote.price}`);

    // SEP-31 — create the transaction, get the settlement account + memo.
    const tx = await createSep31Transaction(ANCHOR_DOMAIN, token, {
      amount: DEMO_AMOUNT,
      asset_code: "EURC",
      quote_id: quote.id,
    });
    result.transactionId = tx.id;
    push("SEP-31 create", true, `settle to ${tx.stellar_account_id.slice(0, 6)}… memo ${tx.stellar_memo}`);

    // On-chain EURC payment, signed by the server-held demo account.
    const paymentXdr = await buildSep31PaymentXdr(
      demo.publicKey(),
      tx.stellar_account_id,
      "EURC",
      eurcIssuer,
      DEMO_AMOUNT,
      tx.stellar_memo,
      tx.stellar_memo_type
    );
    const signed = TransactionBuilder.fromXDR(paymentXdr, Networks.TESTNET);
    signed.sign(demo);
    const submitted = await submitSignedTransaction(signed.toXDR());
    result.paymentHash = submitted.hash;
    result.explorerUrl = explorerTxUrl(submitted.hash, Networks.TESTNET);
    push("on-chain EURC payment", true, submitted.hash);

    // Poll settlement a few times.
    let status = "pending";
    for (let i = 0; i < 8; i++) {
      await new Promise((r) => setTimeout(r, 2500));
      const polled = (await getSep31Transaction(ANCHOR_DOMAIN, token, tx.id)) as {
        status?: string;
        transaction?: { status?: string };
      };
      // SEP-31 GET returns `{ transaction: { status } }`; tolerate a flat shape too.
      status = polled.transaction?.status ?? polled.status ?? status;
      if (status === "completed") break;
    }
    result.settlementStatus = status;
    push("settlement", status === "completed", `status: ${status}`);

    result.ok = status === "completed";
    return result;
  } catch (err) {
    result.error = err instanceof Error ? err.message : String(err);
    push("demo transfer", false, result.error);
    return result;
  }
}
