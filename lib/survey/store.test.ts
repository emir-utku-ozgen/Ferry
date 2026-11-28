import { describe, expect, it } from "vitest";
import {
  getFeedbackAggregate,
  getSurveyAggregate,
  recordFeedback,
  recordSurvey,
  validateFeedback,
  validateSurvey,
} from "./store";

// No DATABASE_URL in the test env, so these exercise the in-memory fallback.

/** A fully-valid set of answers to every required question. */
function validAnswers() {
  return {
    h1_frequency: "monthly",
    h1_amount: "100_500",
    h2_method: "bank",
    h2_cost: "1_3pct",
    h2_pain: ["high_fees", "bad_rate"],
    h2_switch: "yes",
    h3_priority: "amount_certainty",
    h4_blockchain_concern: "not_at_all",
    h5_wallet_willing: "only_if_easy",
    h7_payout_pref: "bank",
    h8_business: "no",
  };
}

describe("validateSurvey", () => {
  it("accepts a complete, valid submission", () => {
    const res = validateSurvey({ lang: "de", answers: validAnswers() });
    expect(res.ok).toBe(true);
    if (res.ok) {
      expect(res.value.lang).toBe("de");
      expect(res.value.answers.h2_pain).toEqual(["high_fees", "bad_rate"]);
      expect(res.value.pilotEmail).toBeNull();
    }
  });

  it("rejects when a required single-choice question is missing", () => {
    const answers = validAnswers();
    delete (answers as Record<string, unknown>).h3_priority;
    const res = validateSurvey({ answers });
    expect(res.ok).toBe(false);
    if (!res.ok) expect(res.error).toContain("h3_priority");
  });

  it("drops option values that aren't in the question's allowed set", () => {
    const res = validateSurvey({ answers: { ...validAnswers(), h2_pain: ["high_fees", "not_a_real_option"] } });
    expect(res.ok).toBe(true);
    if (res.ok) expect(res.value.answers.h2_pain).toEqual(["high_fees"]);
  });

  it("defaults an unknown language to tr", () => {
    const res = validateSurvey({ lang: "xx", answers: validAnswers() });
    expect(res.ok).toBe(true);
    if (res.ok) expect(res.value.lang).toBe("tr");
  });

  it("rejects a malformed pilot email", () => {
    const res = validateSurvey({ answers: validAnswers(), pilotEmail: "not-an-email", consent: true });
    expect(res.ok).toBe(false);
    if (!res.ok) expect(res.error).toBe("invalid_email");
  });

  it("requires consent when a pilot email is given", () => {
    const res = validateSurvey({ answers: validAnswers(), pilotEmail: "a@b.com", consent: false });
    expect(res.ok).toBe(false);
    if (!res.ok) expect(res.error).toBe("consent_required");
  });

  it("stores a consented pilot email lower-cased", () => {
    const res = validateSurvey({ answers: validAnswers(), pilotEmail: "Person@Example.COM", consent: true });
    expect(res.ok).toBe(true);
    if (res.ok) {
      expect(res.value.pilotEmail).toBe("person@example.com");
      expect(res.value.consent).toBe(true);
    }
  });

  it("sanitizes the source channel tag", () => {
    const res = validateSurvey({ answers: validAnswers(), source: "fb-de/../evil" });
    expect(res.ok).toBe(true);
    if (res.ok) expect(res.value.source).toBe("fb-deevil");
  });
});

describe("survey aggregate (in-memory)", () => {
  it("counts option selections and pilot sign-ups without exposing PII", async () => {
    const before = await getSurveyAggregate();

    const a = validateSurvey({ answers: validAnswers() });
    const b = validateSurvey({ answers: { ...validAnswers(), h2_switch: "no" }, pilotEmail: "x@y.com", consent: true });
    expect(a.ok && b.ok).toBe(true);
    if (a.ok) await recordSurvey(a.value);
    if (b.ok) await recordSurvey(b.value);

    const after = await getSurveyAggregate();
    expect(after.total).toBe(before.total + 2);
    expect(after.pilotCount).toBe(before.pilotCount + 1);
    expect(after.byQuestion.h2_switch.counts.yes).toBe(before.byQuestion.h2_switch.counts.yes + 1);
    expect(after.byQuestion.h2_switch.counts.no).toBe(before.byQuestion.h2_switch.counts.no + 1);
    // multi-select tallies every chosen option
    expect(after.byQuestion.h2_pain.counts.high_fees).toBe(before.byQuestion.h2_pain.counts.high_fees + 2);
    // aggregate shape carries no email field anywhere
    expect(JSON.stringify(after)).not.toContain("x@y.com");
  });
});

describe("validateFeedback + aggregate", () => {
  it("rejects an entirely empty feedback submission", () => {
    const res = validateFeedback({ lang: "en" });
    expect(res.ok).toBe(false);
    if (!res.ok) expect(res.error).toBe("empty_feedback");
  });

  it("accepts a partial submission and tallies it", async () => {
    const before = await getFeedbackAggregate();
    const res = validateFeedback({ lang: "en", source: "demo", understoodRate: "yes", comment: "faster please" });
    expect(res.ok).toBe(true);
    if (res.ok) {
      expect(res.value.statusClear).toBeNull();
      await recordFeedback(res.value);
    }
    const after = await getFeedbackAggregate();
    expect(after.total).toBe(before.total + 1);
    expect(after.understoodRate.yes).toBe(before.understoodRate.yes + 1);
    expect(after.commentCount).toBe(before.commentCount + 1);
    expect(after.comments).toBeUndefined(); // comments hidden unless explicitly requested
  });

  it("includes comments only when explicitly requested (token-gated path)", async () => {
    const res = validateFeedback({ lang: "en", comment: "secret-ish note" });
    if (res.ok) await recordFeedback(res.value);
    const withComments = await getFeedbackAggregate(true);
    expect(withComments.comments?.some((c) => c.text === "secret-ish note")).toBe(true);
  });
});
