import { describe, expect, it } from "vitest";
import { recordAuditEvent, getAuditTrail } from "./auditTrail";

// No DATABASE_URL in the test env, so these exercise the in-memory fallback.
describe("auditTrail (in-memory fallback)", () => {
  it("returns an empty trail for an unknown transfer", async () => {
    expect(await getAuditTrail(`unknown-${Math.random()}`)).toEqual([]);
  });

  it("records events in order with timestamp + extras", async () => {
    const id = `t-${Math.random()}`;
    await recordAuditEvent(id, "quote.locked", { detail: "1 EURC -> 55 TRY" });
    await recordAuditEvent(id, "sep31.created", { status: "201", code: "ok" });

    const events = await getAuditTrail(id);
    expect(events).toHaveLength(2);
    expect(events[0].event).toBe("quote.locked");
    expect(events[0].detail).toBe("1 EURC -> 55 TRY");
    expect(events[1]).toMatchObject({ event: "sep31.created", status: "201", code: "ok" });
    expect(typeof events[0].timestamp).toBe("string");
    expect(Number.isNaN(Date.parse(events[0].timestamp))).toBe(false);
  });

  it("ignores an empty transferId", async () => {
    await recordAuditEvent("", "noop");
    expect(await getAuditTrail("")).toEqual([]);
  });
});
