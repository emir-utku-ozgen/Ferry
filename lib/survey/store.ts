/**
 * Storage + validation + aggregation for the D2 survey and in-app feedback.
 *
 * Durable (Postgres) when `DATABASE_URL` is configured, otherwise a bounded,
 * process-local in-memory fallback — same pattern as lib/auditTrail.ts, so
 * local dev and tests work with no database. See lib/db/pool.ts.
 *
 * Validation lives here (not in the route) so the shape written to the DB and
 * the shape counted by the aggregate are guaranteed to agree. Aggregates never
 * include the pilot email or any free text — that stays behind the token-gated
 * export used only to build the report.
 */

import { isDbEnabled, query } from "@/lib/db/pool";
import { DEFAULT_LANG, isLang, QUESTIONS, type Lang } from "@/lib/survey/questions";

const MAX_TEXT = 500;
const MAX_SOURCE = 64;
const MAX_EMAIL = 254;
const MEM_CAP = 5_000;

// ---------------------------------------------------------------------------
// Survey
// ---------------------------------------------------------------------------

export type SurveyAnswers = Record<string, string | string[]>;

export interface SurveyPayload {
  lang: Lang;
  source: string | null;
  answers: SurveyAnswers;
  pilotEmail: string | null;
  consent: boolean;
}

export type ValidationResult<T> =
  | { ok: true; value: T }
  | { ok: false; error: string };

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function cleanSource(raw: unknown): string | null {
  if (typeof raw !== "string") return null;
  const trimmed = raw.trim().slice(0, MAX_SOURCE).replace(/[^a-zA-Z0-9_-]/g, "");
  return trimmed || null;
}

function cleanText(raw: unknown): string | undefined {
  if (typeof raw !== "string") return undefined;
  const trimmed = raw.trim().slice(0, MAX_TEXT);
  return trimmed || undefined;
}

/** Validates a raw survey request body against the canonical question set. */
export function validateSurvey(body: unknown): ValidationResult<SurveyPayload> {
  if (!body || typeof body !== "object") return { ok: false, error: "invalid_body" };
  const b = body as Record<string, unknown>;

  const lang: Lang = isLang(b.lang) ? b.lang : DEFAULT_LANG;
  const source = cleanSource(b.source);

  const rawAnswers = (b.answers && typeof b.answers === "object" ? b.answers : {}) as Record<string, unknown>;
  const answers: SurveyAnswers = {};

  for (const q of QUESTIONS) {
    const raw = rawAnswers[q.id];
    const allowed = new Set(q.options.map((o) => o.value));

    if (q.type === "single") {
      if (typeof raw === "string" && allowed.has(raw)) {
        answers[q.id] = raw;
      } else if (q.required) {
        return { ok: false, error: `missing_or_invalid:${q.id}` };
      }
    } else {
      // multi
      const picked = Array.isArray(raw) ? raw.filter((v): v is string => typeof v === "string" && allowed.has(v)) : [];
      if (picked.length > 0) {
        answers[q.id] = Array.from(new Set(picked));
      } else if (q.required) {
        return { ok: false, error: `missing_or_invalid:${q.id}` };
      }
    }

    if (q.optionalText) {
      const text = cleanText(rawAnswers[`${q.id}_text`]);
      if (text) answers[`${q.id}_text`] = text;
    }
  }

  // Pilot email is optional, but if given it must look like an email AND carry
  // explicit consent (KVKK/GDPR). Email without consent is rejected rather
  // than silently dropped, so the UI can prompt for the checkbox.
  let pilotEmail: string | null = null;
  const consent = b.consent === true;
  const rawEmail = typeof b.pilotEmail === "string" ? b.pilotEmail.trim().slice(0, MAX_EMAIL) : "";
  if (rawEmail) {
    if (!EMAIL_RE.test(rawEmail)) return { ok: false, error: "invalid_email" };
    if (!consent) return { ok: false, error: "consent_required" };
    pilotEmail = rawEmail.toLowerCase();
  }

  return { ok: true, value: { lang, source, answers, pilotEmail, consent: consent && pilotEmail !== null } };
}

interface StoredSurvey extends SurveyPayload {
  createdAt: string;
}

const surveyMem: StoredSurvey[] = [];

export async function recordSurvey(payload: SurveyPayload): Promise<void> {
  if (isDbEnabled()) {
    try {
      await query(
        "INSERT INTO survey_responses (lang, source, answers, pilot_email, consent) VALUES ($1, $2, $3, $4, $5)",
        [payload.lang, payload.source, JSON.stringify(payload.answers), payload.pilotEmail, payload.consent]
      );
      return;
    } catch (err) {
      console.error(`[survey] DB insert failed, using in-memory fallback: ${err instanceof Error ? err.message : err}`);
    }
  }
  surveyMem.push({ ...payload, createdAt: new Date().toISOString() });
  if (surveyMem.length > MEM_CAP) surveyMem.shift();
}

export interface SurveyAggregate {
  total: number;
  pilotCount: number;
  byQuestion: Record<string, { total: number; counts: Record<string, number> }>;
}

function emptyAggregate(): SurveyAggregate {
  const byQuestion: SurveyAggregate["byQuestion"] = {};
  for (const q of QUESTIONS) {
    byQuestion[q.id] = { total: 0, counts: Object.fromEntries(q.options.map((o) => [o.value, 0])) };
  }
  return { total: 0, pilotCount: 0, byQuestion };
}

function tallyAnswers(agg: SurveyAggregate, answers: SurveyAnswers): void {
  for (const q of QUESTIONS) {
    const bucket = agg.byQuestion[q.id];
    const value = answers[q.id];
    if (value == null) continue;
    const values = Array.isArray(value) ? value : [value];
    if (values.length === 0) continue;
    bucket.total += 1;
    for (const v of values) {
      if (v in bucket.counts) bucket.counts[v] += 1;
    }
  }
}

export async function getSurveyAggregate(): Promise<SurveyAggregate> {
  const agg = emptyAggregate();

  if (isDbEnabled()) {
    try {
      const rows = await query<{ answers: SurveyAnswers; pilot_email: string | null }>(
        "SELECT answers, pilot_email FROM survey_responses"
      );
      agg.total = rows.length;
      for (const row of rows) {
        // JSONB comes back parsed by `pg`; guard in case a row was stored as text.
        const answers = typeof row.answers === "string" ? (JSON.parse(row.answers) as SurveyAnswers) : row.answers;
        tallyAnswers(agg, answers);
        if (row.pilot_email) agg.pilotCount += 1;
      }
      return agg;
    } catch (err) {
      console.error(`[survey] DB aggregate failed, using in-memory: ${err instanceof Error ? err.message : err}`);
    }
  }

  agg.total = surveyMem.length;
  for (const row of surveyMem) {
    tallyAnswers(agg, row.answers);
    if (row.pilotEmail) agg.pilotCount += 1;
  }
  return agg;
}

/** Token-gated export of pilot sign-ups (PII) — used only to build the report / invite people. */
export async function exportPilotEmails(): Promise<{ email: string; createdAt: string }[]> {
  if (isDbEnabled()) {
    try {
      const rows = await query<{ pilot_email: string; created_at: Date | string }>(
        "SELECT pilot_email, created_at FROM survey_responses WHERE pilot_email IS NOT NULL ORDER BY created_at ASC"
      );
      return rows.map((r) => ({
        email: r.pilot_email,
        createdAt: r.created_at instanceof Date ? r.created_at.toISOString() : String(r.created_at),
      }));
    } catch (err) {
      console.error(`[survey] pilot export failed: ${err instanceof Error ? err.message : err}`);
    }
  }
  return surveyMem
    .filter((r) => r.pilotEmail)
    .map((r) => ({ email: r.pilotEmail as string, createdAt: r.createdAt }));
}

// ---------------------------------------------------------------------------
// In-app feedback (post-demo)
// ---------------------------------------------------------------------------

export const FEEDBACK_SCALE = ["yes", "partly", "no"] as const;
export type FeedbackScale = (typeof FEEDBACK_SCALE)[number];

export interface FeedbackPayload {
  lang: Lang;
  source: string | null;
  understoodRate: FeedbackScale | null;
  statusClear: FeedbackScale | null;
  comment: string | null;
}

function cleanScale(raw: unknown): FeedbackScale | null {
  return typeof raw === "string" && (FEEDBACK_SCALE as readonly string[]).includes(raw)
    ? (raw as FeedbackScale)
    : null;
}

export function validateFeedback(body: unknown): ValidationResult<FeedbackPayload> {
  if (!body || typeof body !== "object") return { ok: false, error: "invalid_body" };
  const b = body as Record<string, unknown>;

  const understoodRate = cleanScale(b.understoodRate);
  const statusClear = cleanScale(b.statusClear);
  const comment = cleanText(b.comment) ?? null;

  // Require at least one signal so empty submissions don't pollute the data.
  if (!understoodRate && !statusClear && !comment) {
    return { ok: false, error: "empty_feedback" };
  }

  return {
    ok: true,
    value: {
      lang: isLang(b.lang) ? b.lang : DEFAULT_LANG,
      source: cleanSource(b.source),
      understoodRate,
      statusClear,
      comment,
    },
  };
}

interface StoredFeedback extends FeedbackPayload {
  createdAt: string;
}

const feedbackMem: StoredFeedback[] = [];

export async function recordFeedback(payload: FeedbackPayload): Promise<void> {
  if (isDbEnabled()) {
    try {
      await query(
        "INSERT INTO feedback_responses (lang, source, understood_rate, status_clear, comment) VALUES ($1, $2, $3, $4, $5)",
        [payload.lang, payload.source, payload.understoodRate, payload.statusClear, payload.comment]
      );
      return;
    } catch (err) {
      console.error(`[feedback] DB insert failed, using in-memory fallback: ${err instanceof Error ? err.message : err}`);
    }
  }
  feedbackMem.push({ ...payload, createdAt: new Date().toISOString() });
  if (feedbackMem.length > MEM_CAP) feedbackMem.shift();
}

export interface FeedbackAggregate {
  total: number;
  understoodRate: Record<FeedbackScale, number>;
  statusClear: Record<FeedbackScale, number>;
  commentCount: number;
  /** Free-text comments, included only in the token-gated export. */
  comments?: { text: string; createdAt: string }[];
}

export async function getFeedbackAggregate(includeComments = false): Promise<FeedbackAggregate> {
  const agg: FeedbackAggregate = {
    total: 0,
    understoodRate: { yes: 0, partly: 0, no: 0 },
    statusClear: { yes: 0, partly: 0, no: 0 },
    commentCount: 0,
    ...(includeComments ? { comments: [] } : {}),
  };

  const tally = (
    understood: FeedbackScale | null,
    status: FeedbackScale | null,
    comment: string | null,
    createdAt: string
  ) => {
    agg.total += 1;
    if (understood) agg.understoodRate[understood] += 1;
    if (status) agg.statusClear[status] += 1;
    if (comment) {
      agg.commentCount += 1;
      if (includeComments) agg.comments?.push({ text: comment, createdAt });
    }
  };

  if (isDbEnabled()) {
    try {
      const rows = await query<{
        understood_rate: FeedbackScale | null;
        status_clear: FeedbackScale | null;
        comment: string | null;
        created_at: Date | string;
      }>("SELECT understood_rate, status_clear, comment, created_at FROM feedback_responses ORDER BY created_at ASC");
      for (const r of rows) {
        const createdAt = r.created_at instanceof Date ? r.created_at.toISOString() : String(r.created_at);
        tally(r.understood_rate, r.status_clear, r.comment, createdAt);
      }
      return agg;
    } catch (err) {
      console.error(`[feedback] DB aggregate failed, using in-memory: ${err instanceof Error ? err.message : err}`);
    }
  }

  for (const r of feedbackMem) tally(r.understoodRate, r.statusClear, r.comment, r.createdAt);
  return agg;
}
