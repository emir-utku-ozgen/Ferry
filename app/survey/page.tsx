import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import SurveyForm from "@/components/survey/SurveyForm";

export const metadata: Metadata = {
  title: "Ferry — Money-transfer survey",
  description:
    "A 2–3 minute survey for people who send money to Türkiye. Anonymous; shapes a cheaper, rate-locked transfer product on Stellar.",
};

/**
 * Public D2 customer-development survey. Shareable link for diaspora channels:
 * append `?src=<channel>` (e.g. ?src=fb-de) to tag where a respondent came
 * from, and `?lang=de` to open in a given language. No wallet, no login.
 */
export default async function SurveyPage({
  searchParams,
}: {
  searchParams: Promise<{ src?: string; lang?: string }>;
}) {
  const { src, lang } = await searchParams;

  return (
    <div className="flex flex-1 flex-col">
      <header className="sticky top-0 z-40 flex items-center justify-between bg-black/20 px-4 py-5 backdrop-blur-md sm:px-8">
        <Link href="/" className="flex items-center gap-3">
          <Image src="/brand/ferry-logo.png" alt="" width={48} height={48} priority className="h-12 w-12" />
          <span className="font-brand text-2xl tracking-tight text-white">Ferry</span>
        </Link>
      </header>

      <main className="mx-auto w-full max-w-2xl flex-1 px-4 py-12 sm:px-8">
        <SurveyForm initialLang={lang} source={src} />
      </main>

      <footer className="border-t border-white/[0.08] px-8 py-6 text-center text-xs text-zinc-600">
        Stellar Testnet only · Non-custodial by design
      </footer>
    </div>
  );
}
