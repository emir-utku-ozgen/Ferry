"use client";

import { useState } from "react";
import FerryCard from "@/components/ui/FerryCard";
import SpecularButton from "@/components/ui/SpecularButton";
import Spinner from "@/components/Spinner";
import {
  DEFAULT_LANG,
  isLang,
  LANG_NAMES,
  LANGS,
  PRIVACY_NOTICE,
  QUESTIONS,
  UI,
  type Lang,
} from "@/lib/survey/questions";

type Answers = Record<string, string | string[]>;

export default function SurveyForm({ initialLang, source }: { initialLang?: string; source?: string }) {
  const [lang, setLang] = useState<Lang>(isLang(initialLang) ? initialLang : DEFAULT_LANG);
  const [answers, setAnswers] = useState<Answers>({});
  const [email, setEmail] = useState("");
  const [consent, setConsent] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [done, setDone] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const t = (key: keyof typeof UI) => UI[key][lang];

  function setSingle(id: string, value: string) {
    setAnswers((a) => ({ ...a, [id]: value }));
  }

  function toggleMulti(id: string, value: string) {
    setAnswers((a) => {
      const current = Array.isArray(a[id]) ? (a[id] as string[]) : [];
      const next = current.includes(value) ? current.filter((v) => v !== value) : [...current, value];
      return { ...a, [id]: next };
    });
  }

  function setText(id: string, value: string) {
    setAnswers((a) => ({ ...a, [`${id}_text`]: value }));
  }

  function validateClient(): string | null {
    for (const q of QUESTIONS) {
      if (!q.required) continue;
      const v = answers[q.id];
      const empty = v == null || (Array.isArray(v) ? v.length === 0 : v === "");
      if (empty) return t("errorRequired");
    }
    if (email.trim()) {
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) return t("errorEmail");
      if (!consent) return t("errorConsent");
    }
    return null;
  }

  async function handleSubmit() {
    const clientError = validateClient();
    if (clientError) {
      setError(clientError);
      return;
    }
    setSubmitting(true);
    setError(null);
    try {
      const res = await fetch("/api/survey", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          lang,
          source: source ?? null,
          answers,
          pilotEmail: email.trim() || null,
          consent,
        }),
      });
      if (!res.ok) {
        setError(t("errorGeneric"));
      } else {
        setDone(true);
      }
    } catch {
      setError(t("errorGeneric"));
    } finally {
      setSubmitting(false);
    }
  }

  if (done) {
    return (
      <FerryCard className="border border-emerald-400/20">
        <h2 className="text-xl font-medium text-white">{t("thanksTitle")}</h2>
        <p className="mt-2 text-sm leading-6 text-zinc-400">{t("thanksBody")}</p>
      </FerryCard>
    );
  }

  return (
    <div className="flex flex-col gap-6">
      {/* Language switcher */}
      <div className="flex items-center justify-end gap-2">
        <span className="mr-1 text-xs uppercase tracking-wide text-zinc-500">{t("languageLabel")}</span>
        {LANGS.map((l) => (
          <button
            key={l}
            type="button"
            onClick={() => setLang(l)}
            className={`rounded-full border px-3 py-1 text-xs font-medium transition-colors ${
              l === lang
                ? "border-amber-400/40 bg-amber-400/10 text-amber-300"
                : "border-white/10 text-zinc-400 hover:text-white"
            }`}
          >
            {LANG_NAMES[l]}
          </button>
        ))}
      </div>

      <FerryCard>
        <h1 className="text-2xl font-medium text-white">{UI.pageTitle[lang]}</h1>
        <p className="mt-2 text-sm leading-6 text-zinc-400">{t("intro")}</p>
      </FerryCard>

      {QUESTIONS.map((q) => {
        const selected = answers[q.id];
        return (
          <FerryCard key={q.id}>
            <fieldset>
              <legend className="text-sm font-medium leading-6 text-white">
                {q.prompt[lang]}
                {!q.required && <span className="ml-2 text-xs font-normal text-zinc-500">({t("optional")})</span>}
                {q.type === "multi" && (
                  <span className="ml-2 text-xs font-normal text-zinc-500">· {t("selectAll")}</span>
                )}
              </legend>

              <div className="mt-3 flex flex-col gap-2">
                {q.options.map((opt) => {
                  const isChecked =
                    q.type === "multi"
                      ? Array.isArray(selected) && selected.includes(opt.value)
                      : selected === opt.value;
                  return (
                    <label
                      key={opt.value}
                      className={`flex cursor-pointer items-center gap-3 rounded-lg border px-3 py-2.5 text-sm transition-colors ${
                        isChecked
                          ? "border-amber-400/40 bg-amber-400/[0.07] text-white"
                          : "border-white/[0.08] text-zinc-300 hover:border-white/20"
                      }`}
                    >
                      <input
                        type={q.type === "multi" ? "checkbox" : "radio"}
                        name={q.id}
                        value={opt.value}
                        checked={isChecked}
                        onChange={() =>
                          q.type === "multi" ? toggleMulti(q.id, opt.value) : setSingle(q.id, opt.value)
                        }
                        className="h-4 w-4 accent-amber-400"
                      />
                      <span>{opt.label[lang]}</span>
                    </label>
                  );
                })}
              </div>

              {q.optionalText && (
                <input
                  type="text"
                  placeholder={q.optionalText.label[lang]}
                  value={(answers[`${q.id}_text`] as string) ?? ""}
                  onChange={(e) => setText(q.id, e.target.value)}
                  maxLength={500}
                  className="mt-3 w-full rounded-lg border border-white/[0.08] bg-black/20 px-3 py-2 text-sm text-white placeholder:text-zinc-600 focus:border-amber-400/40 focus:outline-none"
                />
              )}
            </fieldset>
          </FerryCard>
        );
      })}

      {/* Optional pilot sign-up */}
      <FerryCard className="border border-amber-400/15">
        <h2 className="text-sm font-medium text-white">{t("pilotHeading")}</h2>
        <p className="mt-1 text-sm leading-6 text-zinc-400">{t("pilotBody")}</p>

        <label className="mt-3 block text-xs text-zinc-400">{t("emailLabel")}</label>
        <input
          type="email"
          inputMode="email"
          placeholder={t("emailPlaceholder")}
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          maxLength={254}
          className="mt-1 w-full rounded-lg border border-white/[0.08] bg-black/20 px-3 py-2 text-sm text-white placeholder:text-zinc-600 focus:border-amber-400/40 focus:outline-none"
        />

        <label className="mt-3 flex cursor-pointer items-start gap-2.5 text-sm text-zinc-300">
          <input
            type="checkbox"
            checked={consent}
            onChange={(e) => setConsent(e.target.checked)}
            className="mt-0.5 h-4 w-4 accent-amber-400"
          />
          <span>{t("consentLabel")}</span>
        </label>

        <p className="mt-3 text-xs leading-5 text-zinc-600">{PRIVACY_NOTICE[lang]}</p>
      </FerryCard>

      {error && (
        <p className="rounded-lg border border-red-500/20 bg-red-500/[0.06] p-3 text-sm text-red-300">{error}</p>
      )}

      <div className="flex items-center gap-3 pb-4">
        <SpecularButton onClick={handleSubmit} disabled={submitting} type="button">
          {submitting ? t("submitting") : t("submit")}
        </SpecularButton>
        {submitting && <Spinner className="h-4 w-4 text-zinc-400" />}
      </div>
    </div>
  );
}
