"use client";

import { useState } from "react";

/**
 * D2 in-app feedback, shown once the wallet-less demo (components/DemoMode.tsx)
 * has run. Three quick questions — did the rate/fee read clearly, was status
 * tracking clear, and what would you change — posted to /api/feedback (Postgres
 * when configured, in-memory otherwise). No personal data is collected.
 *
 * `source` tags where the feedback came from ("demo") so the report can keep
 * demo feedback separate from any future post-real-flow feedback.
 */
const SCALE = [
  { value: "yes", label: "Yes" },
  { value: "partly", label: "Partly" },
  { value: "no", label: "No" },
] as const;

export default function DemoFeedback({ source = "demo" }: { source?: string }) {
  const [understoodRate, setUnderstoodRate] = useState<string | null>(null);
  const [statusClear, setStatusClear] = useState<string | null>(null);
  const [comment, setComment] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [done, setDone] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const empty = !understoodRate && !statusClear && !comment.trim();

  async function submit() {
    if (empty) return;
    setSubmitting(true);
    setError(null);
    try {
      const res = await fetch("/api/feedback", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ lang: "en", source, understoodRate, statusClear, comment: comment.trim() || null }),
      });
      if (!res.ok) setError("Couldn't send feedback. Please try again.");
      else setDone(true);
    } catch {
      setError("Couldn't send feedback. Please try again.");
    } finally {
      setSubmitting(false);
    }
  }

  if (done) {
    return (
      <div className="mt-5 rounded-xl border border-emerald-400/20 bg-emerald-400/[0.05] p-4 text-sm text-emerald-200">
        Thanks for the feedback — it goes straight into shaping Ferry.
      </div>
    );
  }

  const Row = ({
    label,
    value,
    onChange,
  }: {
    label: string;
    value: string | null;
    onChange: (v: string) => void;
  }) => (
    <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
      <span className="text-sm text-zinc-300">{label}</span>
      <div className="flex gap-1.5">
        {SCALE.map((s) => (
          <button
            key={s.value}
            type="button"
            onClick={() => onChange(s.value)}
            className={`rounded-full border px-3 py-1 text-xs font-medium transition-colors ${
              value === s.value
                ? "border-amber-400/40 bg-amber-400/10 text-amber-300"
                : "border-white/10 text-zinc-400 hover:text-white"
            }`}
          >
            {s.label}
          </button>
        ))}
      </div>
    </div>
  );

  return (
    <div className="mt-5 rounded-xl border border-white/[0.08] bg-black/20 p-4">
      <h3 className="text-sm font-medium text-white">Quick feedback (optional)</h3>
      <div className="mt-3 flex flex-col gap-3">
        <Row label="Did you understand the rate and fee?" value={understoodRate} onChange={setUnderstoodRate} />
        <Row label="Was the status tracking clear?" value={statusClear} onChange={setStatusClear} />
        <textarea
          placeholder="What would you change?"
          value={comment}
          onChange={(e) => setComment(e.target.value)}
          maxLength={500}
          rows={2}
          className="w-full resize-none rounded-lg border border-white/[0.08] bg-black/20 px-3 py-2 text-sm text-white placeholder:text-zinc-600 focus:border-amber-400/40 focus:outline-none"
        />
      </div>

      {error && <p className="mt-3 text-sm text-red-300">{error}</p>}

      <button
        type="button"
        onClick={submit}
        disabled={submitting || empty}
        className="mt-3 rounded-lg border border-white/15 px-4 py-2 text-sm font-medium text-white transition-colors hover:border-white/30 disabled:cursor-not-allowed disabled:opacity-40"
      >
        {submitting ? "Sending…" : "Send feedback"}
      </button>
    </div>
  );
}
