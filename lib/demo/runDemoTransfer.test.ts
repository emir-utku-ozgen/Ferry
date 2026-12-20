import { describe, expect, it } from "vitest";
import { DEMO_ENABLED, runDemoTransfer } from "./runDemoTransfer";

// No DEMO_ACCOUNT_SECRET in the test env, so the demo is disabled.
describe("wallet-less demo (disabled without DEMO_ACCOUNT_SECRET)", () => {
  it("reports the demo as disabled", () => {
    expect(DEMO_ENABLED).toBe(false);
  });

  it("fails cleanly (no network) when the demo account isn't configured", async () => {
    const result = await runDemoTransfer();
    expect(result.ok).toBe(false);
    expect(result.error).toMatch(/DEMO_ACCOUNT_SECRET/);
    expect(result.steps[0]).toMatchObject({ step: "load demo account", ok: false });
  });
});
