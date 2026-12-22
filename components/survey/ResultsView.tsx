"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { QUESTIONS } from "@/lib/survey/questions";
import type { FeedbackAggregate, SurveyAggregate } from "@/lib/survey/store";

/**
 * Client view for /survey/results. Reads the same anonymous aggregate the API
 * serves (GET /api/survey, /api/feedback) — one source of truth, so the chart
 * always matches the API and it works whether responses are in Postgres or the
 * in-memory fallback. Grouped by hypothesis (H1–H8) so each verdict can be read
 * straight off the bars. Never requests or shows pilot emails or free text.
 */
const HYPOTHESIS_LABEL: Record<string, string> = {
  H1: "H1 — Do senders still remit regularly, and how much?",
  H2: "H2 — Unhappy with cost/FX, and would switch for a locked, cheaper payout?",
  H3: "H3 — Exact lira amount upfront vs. speed",
  H4: "H4 — Trust despite blockchain, if a licensed party holds the money",
  H5: "H5 — Willingness to set up a crypto wallet",
  H7: "H7 — Recipient payout preference (IBAN vs. cash)",
  H8: "H8 — A recurring small-business payment need",
  demographics: "Demographics",
};

function pct(count: number, total: number): number {
  return total > 0 ? Math.round((count / total) * 100) : 0;
}

function Bar({ label, count, total }: { label: string; count: number; total: number }) {
  const p = pct(count, total);
  return (
    <div className="flex items-center gap-3 text-sm">
      <span className="w-56 shrink-0 text-zinc-300">{label}</span>
      <div className="relative h-6 flex-1 overflow-hidden rounded bg-white/[0.04]">
        <div className="h-full rounded bg-amber-400/70" style={{ width: `${p}%` }} />
      </div>
      <span className="w-20 shrink-0 text-right tabular-nums text-zinc-400">
        {p}% <span className="text-zinc-600">({count})</span>
      </span>
    </div>
  );
}

export default function ResultsView() {
  const [survey, setSurvey] = useState<SurveyAggregate | null>(null);
  const [feedback, setFeedback] = useState<FeedbackAggregate | null>(null);
  const [error, setError] = useState(false);

  useEffect(() => {
    let cancelled = false;
    Promise.all([
      fetch("/api/survey").then((r) => r.json()),
      fetch("/api/feedback").then((r) => r.json()),
    ])
      .then(([s, f]) => {
        if (cancelled) return;
        setSurvey(s.aggregate as SurveyAggregate);
        setFeedback(f.aggregate as FeedbackAggregate);
      })
      .catch(() => !cancelled && setError(true));
    return () => {
      cancelled = true;
    };
  }, []);

  if (error) {
    return <p className="mt-10 text-sm text-red-300">Couldn&apos;t load results. Please refresh.</p>;
  }
  if (!survey || !feedback) {
    return <p className="mt-10 text-sm text-zinc-500">Loading results…</p>;
  }

  let lastHypothesis = "";

  return (
    <>
      <div className="mt-6 grid grid-cols-3 gap-3">
        {[
          { label: "Survey responses", value: survey.total },
          { label: "Pilot sign-ups", value: survey.pilotCount },
          { label: "In-app feedback", value: feedback.total },
        ].map((s) => (
          <div key={s.label} className="rounded-xl border border-white/[0.08] bg-black/20 p-4">
            <div className="text-2xl font-semibold tabular-nums text-white">{s.value}</div>
            <div className="mt-1 text-xs text-zinc-500">{s.label}</div>
          </div>
        ))}
      </div>

      {survey.total === 0 ? (
        <p className="mt-10 rounded-xl border border-white/[0.08] bg-black/20 p-6 text-center text-sm text-zinc-400">
          No survey responses yet. Share{" "}
          <Link href="/survey" className="text-amber-300 underline-offset-4 hover:underline">
            /survey
          </Link>{" "}
          and this page fills in automatically.
        </p>
      ) : (
        <div className="mt-8 flex flex-col gap-6">
          {QUESTIONS.map((q) => {
            const bucket = survey.byQuestion[q.id];
            if (!bucket) return null;
            const showHeading = q.hypothesis !== lastHypothesis;
            lastHypothesis = q.hypothesis;
            return (
              <div key={q.id}>
                {showHeading && (
                  <h2 className="mb-3 mt-4 text-sm font-semibold uppercase tracking-wide text-amber-300/90">
                    {HYPOTHESIS_LABEL[q.hypothesis] ?? q.hypothesis}
                  </h2>
                )}
                <div className="rounded-xl border border-white/[0.08] bg-black/20 p-4">
                  <p className="mb-3 text-sm font-medium text-white">
                    {q.prompt.en}
                    {q.type === "multi" && (
                      <span className="ml-2 text-xs font-normal text-zinc-500">· select all (may exceed 100%)</span>
                    )}
                    <span className="ml-2 text-xs font-normal text-zinc-500">· n={bucket.total}</span>
                  </p>
                  <div className="flex flex-col gap-1.5">
                    {q.options.map((opt) => (
                      <Bar key={opt.value} label={opt.label.en} count={bucket.counts[opt.value] ?? 0} total={bucket.total} />
                    ))}
                  </div>
                </div>
              </div>
            );
          })}

          <h2 className="mb-1 mt-4 text-sm font-semibold uppercase tracking-wide text-amber-300/90">
            In-app feedback (after the demo)
          </h2>
          <div className="rounded-xl border border-white/[0.08] bg-black/20 p-4">
            <p className="mb-3 text-sm font-medium text-white">
              Did you understand the rate and fee? <span className="text-xs font-normal text-zinc-500">· n={feedback.total}</span>
            </p>
            <div className="flex flex-col gap-1.5">
              <Bar label="Yes" count={feedback.understoodRate.yes} total={feedback.total} />
              <Bar label="Partly" count={feedback.understoodRate.partly} total={feedback.total} />
              <Bar label="No" count={feedback.understoodRate.no} total={feedback.total} />
            </div>
            <p className="mb-3 mt-5 text-sm font-medium text-white">Was the status tracking clear?</p>
            <div className="flex flex-col gap-1.5">
              <Bar label="Yes" count={feedback.statusClear.yes} total={feedback.total} />
              <Bar label="Partly" count={feedback.statusClear.partly} total={feedback.total} />
              <Bar label="No" count={feedback.statusClear.no} total={feedback.total} />
            </div>
            <p className="mt-4 text-xs text-zinc-500">
              {feedback.commentCount} free-text comment{feedback.commentCount === 1 ? "" : "s"} — read them with the admin
              export (<code className="text-zinc-400">x-admin-token</code>), kept out of this public view.
            </p>
          </div>
        </div>
      )}
    </>
  );
}
