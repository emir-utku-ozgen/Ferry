"use client";

import { useEffect, useState } from "react";
import FerryCard from "@/components/ui/FerryCard";
import SpecularButton from "@/components/ui/SpecularButton";
import Spinner from "@/components/Spinner";
import DemoFeedback from "@/components/DemoFeedback";

interface DemoStep {
  step: string;
  ok: boolean;
  detail?: string;
}

interface DemoResult {
  ok: boolean;
  demoAccount?: string;
  amountEurc: string;
  rate?: string;
  buyAmountTry?: string;
  paymentHash?: string;
  explorerUrl?: string;
  settlementStatus?: string;
  steps: DemoStep[];
  error?: string;
}

/**
 * Wallet-less guided demo (D3). Only renders when the deployment has the demo
 * configured (DEMO_ACCOUNT_SECRET). Runs one real Testnet EUR→TRY transfer via
 * a server-held account so a visitor without a wallet can still watch the flow
 * settle — clearly labelled as a demo, since the real product flow is
 * non-custodial and signs in the user's own wallet.
 */
export default function DemoMode() {
  const [enabled, setEnabled] = useState<boolean | null>(null);
  const [running, setRunning] = useState(false);
  const [result, setResult] = useState<DemoResult | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    fetch("/api/demo/transfer")
      .then((r) => r.json())
      .then((d) => {
        if (!cancelled) setEnabled(Boolean(d.enabled));
      })
      .catch(() => {
        if (!cancelled) setEnabled(false);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  if (!enabled) return null;

  async function runDemo() {
    setRunning(true);
    setResult(null);
    setError(null);
    try {
      const res = await fetch("/api/demo/transfer", { method: "POST" });
      const data = (await res.json()) as DemoResult & { message?: string };
      if (!res.ok && !data.steps) {
        setError(data.message || data.error || "Demo failed to run.");
      } else {
        setResult(data);
      }
    } catch {
      setError("Couldn't reach the demo endpoint.");
    } finally {
      setRunning(false);
    }
  }

  return (
    <FerryCard className="border border-amber-400/20">
      <div className="flex items-center justify-between gap-3">
        <h2 className="text-lg font-medium text-white">Try it without a wallet</h2>
        <span className="rounded-full border border-amber-400/30 bg-amber-400/10 px-3 py-1 text-xs font-semibold text-amber-300">
          Guided demo
        </span>
      </div>

      <p className="mt-2 text-sm leading-6 text-zinc-400">
        Runs one real <span className="text-zinc-200">EUR → TRY</span> transfer on Stellar Testnet end-to-end,
        signed by a server-held demo account — no wallet needed. The live product flow is non-custodial: it signs
        in <span className="text-zinc-200">your own</span> wallet and Ferry never holds the money.
      </p>

      <div className="mt-4">
        <SpecularButton onClick={runDemo} disabled={running} type="button">
          {running ? "Running demo…" : "Run guided demo"}
        </SpecularButton>
      </div>

      {running && (
        <div className="mt-4 flex items-center gap-2 text-sm text-zinc-400">
          <Spinner className="h-4 w-4" />
          <span>Authenticating, quoting, and settling on Testnet… (a few seconds)</span>
        </div>
      )}

      {error && (
        <p className="mt-4 rounded-lg border border-red-500/20 bg-red-500/[0.06] p-3 text-sm text-red-300">{error}</p>
      )}

      {result && (
        <div className="mt-5 space-y-3">
          <ol className="space-y-1.5">
            {result.steps.map((s, i) => (
              <li key={i} className="flex items-start gap-2 text-sm">
                <span className={s.ok ? "text-emerald-400" : "text-red-400"}>{s.ok ? "✓" : "✗"}</span>
                <span className="text-zinc-300">
                  {s.step}
                  {s.detail ? <span className="text-zinc-500"> — {s.detail}</span> : null}
                </span>
              </li>
            ))}
          </ol>

          {result.rate && (
            <div className="rounded-xl border border-white/[0.08] bg-black/20 p-4 text-sm">
              <p className="text-zinc-300">
                Sent <span className="font-semibold text-white">{result.amountEurc} EURC</span> →{" "}
                <span className="font-semibold text-white">{result.buyAmountTry} TRY</span>{" "}
                <span className="text-zinc-500">(1 EURC = {result.rate} TRY, live reference rate)</span>
              </p>
              {result.explorerUrl && (
                <a
                  href={result.explorerUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="mt-2 inline-block text-amber-300 underline-offset-4 hover:underline"
                >
                  View the payment on Stellar Expert ↗
                </a>
              )}
            </div>
          )}

          <p className="text-xs text-zinc-600">
            This was a demo using a server-held Testnet account. The real transfer flow above is non-custodial and
            signs in your own wallet.
          </p>

          {/* D2 in-app feedback — shown once the demo has settled. */}
          <DemoFeedback source="demo" />
        </div>
      )}
    </FerryCard>
  );
}
