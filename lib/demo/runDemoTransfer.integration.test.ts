import { describe, expect, it } from "vitest";
import { runDemoTransfer } from "./runDemoTransfer";

/**
 * Real end-to-end demo run. Skipped unless DEMO_ACCOUNT_SECRET is set (and the
 * configured anchor is reachable + the account holds a little EURC). Run with:
 *   NEXT_PUBLIC_ANCHOR_DOMAIN=ferry-mock-anchor.onrender.com \
 *   DEMO_ACCOUNT_SECRET=S... npx vitest run lib/demo/runDemoTransfer.integration.test.ts
 */
describe.skipIf(!process.env.DEMO_ACCOUNT_SECRET)("wallet-less demo (live end-to-end)", () => {
  it("settles a real Testnet EUR→TRY transfer", async () => {
    const result = await runDemoTransfer();
    if (!result.ok) throw new Error(`demo did not settle: ${result.error}; steps=${JSON.stringify(result.steps)}`);
    expect(result.ok).toBe(true);
    expect(result.paymentHash).toMatch(/^[0-9a-f]{64}$/);
    expect(result.settlementStatus).toBe("completed");
    expect(Number(result.buyAmountTry)).toBeGreaterThan(0);
  }, 60_000);
});
