import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import ResultsView from "@/components/survey/ResultsView";

/**
 * Live, anonymous results for the D2 survey + in-app feedback — the charted
 * view behind the SOW's "survey results report (no personal data, with
 * charts)". The data is fetched client-side from the same aggregate endpoints
 * the public API serves (GET /api/survey, /api/feedback), so it never touches
 * the pilot emails or free-text comments (those stay behind SURVEY_ADMIN_TOKEN).
 */
export const metadata: Metadata = {
  title: "Ferry — Survey results",
  description: "Anonymous, live results of the Ferry money-transfer survey, grouped by hypothesis.",
  robots: { index: false },
};

export default function SurveyResultsPage() {
  return (
    <div className="flex flex-1 flex-col">
      <header className="sticky top-0 z-40 flex items-center justify-between bg-black/20 px-4 py-5 backdrop-blur-md sm:px-8">
        <Link href="/" className="flex items-center gap-3">
          <Image src="/brand/ferry-logo.png" alt="" width={48} height={48} priority className="h-12 w-12" />
          <span className="font-brand text-2xl tracking-tight text-white">Ferry</span>
        </Link>
        <Link href="/survey" className="text-sm text-zinc-400 transition-colors hover:text-white">
          Open the survey →
        </Link>
      </header>

      <main className="mx-auto w-full max-w-3xl flex-1 px-4 py-12 sm:px-8">
        <h1 className="text-3xl font-medium text-white">Survey results</h1>
        <p className="mt-2 text-sm leading-6 text-zinc-400">
          Live, anonymous aggregate of the D2 customer survey — no personal data. Use this to fill the written report
          (which hypotheses held up) once enough responses are in.
        </p>
        <ResultsView />
      </main>

      <footer className="border-t border-white/[0.08] px-8 py-6 text-center text-xs text-zinc-600">
        Anonymous aggregate · no personal data · Stellar Testnet only
      </footer>
    </div>
  );
}
