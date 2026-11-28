/**
 * D2 customer-development survey (Month 2 SOW).
 *
 * The question set tests hypotheses H1–H8 with real EUR→TRY senders in the
 * diaspora, plus light demographics and an optional pilot sign-up. Everything
 * here is pure data so it can be rendered by the public survey page
 * (components/survey/SurveyForm.tsx), validated on the server
 * (app/api/survey/route.ts), and aggregated for the report without any of the
 * three places drifting out of sync.
 *
 * Design notes:
 * - Option `value`s are stable, language-independent keys. Only labels are
 *   translated, so aggregation counts by key across TR/DE/EN uniformly.
 * - Each question is tagged with the hypothesis it informs, so the report can
 *   group answers under H1–H8 and mark each "supported / refuted / unclear".
 */

export const LANGS = ["tr", "de", "en"] as const;
export type Lang = (typeof LANGS)[number];
export const DEFAULT_LANG: Lang = "tr";

export function isLang(value: unknown): value is Lang {
  return typeof value === "string" && (LANGS as readonly string[]).includes(value);
}

export const LANG_NAMES: Record<Lang, string> = {
  tr: "Türkçe",
  de: "Deutsch",
  en: "English",
};

type L = Record<Lang, string>;

export type QuestionType = "single" | "multi";

export interface QuestionOption {
  /** Stable, language-independent key used for storage + aggregation. */
  value: string;
  label: L;
}

export interface Question {
  id: string;
  /** Which hypothesis this question informs (for the report), or a section tag. */
  hypothesis: "H1" | "H2" | "H3" | "H4" | "H5" | "H7" | "H8" | "demographics";
  type: QuestionType;
  prompt: L;
  options: QuestionOption[];
  /** Optional free-text follow-up (e.g. "other", amounts). Never required. */
  optionalText?: { label: L };
  required: boolean;
}

export const QUESTIONS: Question[] = [
  {
    id: "h1_frequency",
    hypothesis: "H1",
    type: "single",
    required: true,
    prompt: {
      tr: "Türkiye'ye ne sıklıkla para gönderiyorsunuz?",
      de: "Wie oft senden Sie Geld in die Türkei?",
      en: "How often do you send money to Türkiye?",
    },
    options: [
      { value: "weekly", label: { tr: "Haftada bir veya daha sık", de: "Wöchentlich oder öfter", en: "Weekly or more often" } },
      { value: "monthly", label: { tr: "Ayda bir", de: "Monatlich", en: "Monthly" } },
      { value: "few_times_year", label: { tr: "Yılda birkaç kez", de: "Ein paar Mal im Jahr", en: "A few times a year" } },
      { value: "rarely", label: { tr: "Nadiren", de: "Selten", en: "Rarely" } },
      { value: "never", label: { tr: "Hiç göndermiyorum", de: "Nie", en: "Never" } },
    ],
  },
  {
    id: "h1_amount",
    hypothesis: "H1",
    type: "single",
    required: true,
    prompt: {
      tr: "Genelde tek seferde ne kadar gönderiyorsunuz?",
      de: "Wie viel senden Sie üblicherweise pro Überweisung?",
      en: "How much do you usually send per transfer?",
    },
    options: [
      { value: "lt_100", label: { tr: "100 €'dan az", de: "Weniger als 100 €", en: "Less than €100" } },
      { value: "100_500", label: { tr: "100–500 €", de: "100–500 €", en: "€100–500" } },
      { value: "500_1000", label: { tr: "500–1.000 €", de: "500–1.000 €", en: "€500–1,000" } },
      { value: "1000_plus", label: { tr: "1.000 €'dan fazla", de: "Mehr als 1.000 €", en: "More than €1,000" } },
    ],
  },
  {
    id: "h2_method",
    hypothesis: "H2",
    type: "single",
    required: true,
    prompt: {
      tr: "Şu an hangi yolu kullanıyorsunuz?",
      de: "Welchen Weg nutzen Sie derzeit?",
      en: "Which method do you currently use?",
    },
    options: [
      { value: "bank", label: { tr: "Banka havalesi", de: "Banküberweisung", en: "Bank transfer" } },
      { value: "western_union", label: { tr: "Western Union / MoneyGram", de: "Western Union / MoneyGram", en: "Western Union / MoneyGram" } },
      { value: "wise", label: { tr: "Wise / Revolut vb.", de: "Wise / Revolut usw.", en: "Wise / Revolut etc." } },
      { value: "crypto", label: { tr: "Kripto / stablecoin", de: "Krypto / Stablecoin", en: "Crypto / stablecoin" } },
      { value: "hand", label: { tr: "Elden / tanıdık aracılığıyla", de: "Bar / über Bekannte", en: "Cash / via someone I know" } },
      { value: "other", label: { tr: "Diğer", de: "Andere", en: "Other" } },
    ],
    optionalText: { label: { tr: "Diğer ise yazın", de: "Falls andere, bitte angeben", en: "If other, please specify" } },
  },
  {
    id: "h2_cost",
    hypothesis: "H2",
    type: "single",
    required: true,
    prompt: {
      tr: "Her gönderimde kabaca ne kadar ücret/kayıp ödüyorsunuz?",
      de: "Wie viel Gebühren/Verlust zahlen Sie ungefähr pro Überweisung?",
      en: "Roughly how much do you pay in fees/loss per transfer?",
    },
    options: [
      { value: "dont_know", label: { tr: "Bilmiyorum", de: "Weiß nicht", en: "I don't know" } },
      { value: "lt_1pct", label: { tr: "%1'den az", de: "Weniger als 1 %", en: "Less than 1%" } },
      { value: "1_3pct", label: { tr: "%1–3", de: "1–3 %", en: "1–3%" } },
      { value: "3_5pct", label: { tr: "%3–5", de: "3–5 %", en: "3–5%" } },
      { value: "gt_5pct", label: { tr: "%5'ten fazla", de: "Mehr als 5 %", en: "More than 5%" } },
    ],
  },
  {
    id: "h2_pain",
    hypothesis: "H2",
    type: "multi",
    required: false,
    prompt: {
      tr: "Mevcut yöntemde sizi en çok ne rahatsız ediyor? (birden fazla seçebilirsiniz)",
      de: "Was stört Sie am aktuellen Weg am meisten? (Mehrfachauswahl möglich)",
      en: "What bothers you most about your current method? (select all that apply)",
    },
    options: [
      { value: "high_fees", label: { tr: "Yüksek ücretler", de: "Hohe Gebühren", en: "High fees" } },
      { value: "bad_rate", label: { tr: "Kötü döviz kuru", de: "Schlechter Wechselkurs", en: "Poor exchange rate" } },
      { value: "slow", label: { tr: "Yavaş ulaşması", de: "Langsame Ankunft", en: "Slow to arrive" } },
      { value: "opaque", label: { tr: "Alıcının ne kadar alacağını önceden bilememek", de: "Unklar, wie viel ankommt", en: "Can't tell how much actually arrives" } },
      { value: "hard_kyc", label: { tr: "Zor/uzun kimlik ve kayıt süreci", de: "Mühsame Identitäts-/Registrierung", en: "Hard identity / sign-up process" } },
      { value: "none", label: { tr: "Beni rahatsız eden bir şey yok", de: "Nichts stört mich", en: "Nothing bothers me" } },
    ],
  },
  {
    id: "h2_switch",
    hypothesis: "H2",
    type: "single",
    required: true,
    prompt: {
      tr: "Daha ucuz ve gönderirken tutarı önceden kilitlenen bir yol olsa geçer miydiniz?",
      de: "Würden Sie zu einem günstigeren Weg wechseln, bei dem der Betrag vorab fixiert ist?",
      en: "Would you switch to a cheaper method where the amount is locked upfront?",
    },
    options: [
      { value: "yes", label: { tr: "Evet", de: "Ja", en: "Yes" } },
      { value: "maybe", label: { tr: "Belki, denerdim", de: "Vielleicht, würde es testen", en: "Maybe, I'd try it" } },
      { value: "no", label: { tr: "Hayır", de: "Nein", en: "No" } },
    ],
  },
  {
    id: "h3_priority",
    hypothesis: "H3",
    type: "single",
    required: true,
    prompt: {
      tr: "Hangisi sizin için daha önemli?",
      de: "Was ist Ihnen wichtiger?",
      en: "Which matters more to you?",
    },
    options: [
      { value: "amount_certainty", label: { tr: "Alıcıya gidecek kesin TL tutarını önceden görmek", de: "Den exakten TL-Betrag vorab zu kennen", en: "Knowing the exact TRY amount upfront" } },
      { value: "speed", label: { tr: "Paranın hızlı ulaşması", de: "Dass das Geld schnell ankommt", en: "The money arriving fast" } },
      { value: "both_equal", label: { tr: "İkisi de eşit derecede önemli", de: "Beides gleich wichtig", en: "Both equally important" } },
    ],
  },
  {
    id: "h4_blockchain_concern",
    hypothesis: "H4",
    type: "single",
    required: true,
    prompt: {
      tr: "Paranız lisanslı bir kurumda dururken, arka plandaki altyapının blokzincir olması sizi rahatsız eder mi?",
      de: "Wenn Ihr Geld bei einer lizenzierten Institution liegt — stört es Sie, dass die Infrastruktur dahinter Blockchain ist?",
      en: "If your money sits at a licensed institution, does the infrastructure behind it being a blockchain bother you?",
    },
    options: [
      { value: "not_at_all", label: { tr: "Hiç rahatsız etmez", de: "Überhaupt nicht", en: "Not at all" } },
      { value: "a_little", label: { tr: "Biraz", de: "Ein wenig", en: "A little" } },
      { value: "yes", label: { tr: "Evet, rahatsız eder", de: "Ja, es stört mich", en: "Yes, it bothers me" } },
    ],
  },
  {
    id: "h5_wallet_willing",
    hypothesis: "H5",
    type: "single",
    required: true,
    prompt: {
      tr: "Para göndermek için bir kripto cüzdanı kurmaya razı olur muydunuz?",
      de: "Würden Sie zum Senden eine Krypto-Wallet einrichten?",
      en: "Would you set up a crypto wallet in order to send money?",
    },
    options: [
      { value: "yes", label: { tr: "Evet", de: "Ja", en: "Yes" } },
      { value: "only_if_easy", label: { tr: "Sadece çok kolaysa", de: "Nur wenn es sehr einfach ist", en: "Only if it's very easy" } },
      { value: "no", label: { tr: "Hayır, cüzdan kurmak istemem", de: "Nein, lieber keine Wallet", en: "No, I'd rather not" } },
    ],
  },
  {
    id: "h7_payout_pref",
    hypothesis: "H7",
    type: "single",
    required: true,
    prompt: {
      tr: "Alıcı parayı nasıl almayı tercih eder?",
      de: "Wie möchte der Empfänger das Geld am liebsten erhalten?",
      en: "How would the recipient prefer to receive the money?",
    },
    options: [
      { value: "bank", label: { tr: "Banka hesabına (IBAN)", de: "Auf ein Bankkonto (IBAN)", en: "To a bank account (IBAN)" } },
      { value: "cash", label: { tr: "Elden / nakit", de: "Bar", en: "Cash / in person" } },
      { value: "either", label: { tr: "Fark etmez", de: "Egal", en: "Either is fine" } },
    ],
  },
  {
    id: "h8_business",
    hypothesis: "H8",
    type: "single",
    required: true,
    prompt: {
      tr: "Türkiye'deki tedarikçilere veya çalışanlara iş amaçlı ödeme yapıyor musunuz?",
      de: "Zahlen Sie geschäftlich an Lieferanten oder Mitarbeiter in der Türkei?",
      en: "Do you make business payments to suppliers or employees in Türkiye?",
    },
    options: [
      { value: "yes_regular", label: { tr: "Evet, düzenli olarak", de: "Ja, regelmäßig", en: "Yes, regularly" } },
      { value: "yes_sometimes", label: { tr: "Evet, ara sıra", de: "Ja, gelegentlich", en: "Yes, occasionally" } },
      { value: "no", label: { tr: "Hayır", de: "Nein", en: "No" } },
    ],
    optionalText: { label: { tr: "Evet ise: ne sıklıkla ve ne kadar?", de: "Falls ja: wie oft und wie viel?", en: "If yes: how often and how much?" } },
  },
  {
    id: "age_range",
    hypothesis: "demographics",
    type: "single",
    required: false,
    prompt: {
      tr: "Yaş aralığınız",
      de: "Ihre Altersgruppe",
      en: "Your age range",
    },
    options: [
      { value: "18_24", label: { tr: "18–24", de: "18–24", en: "18–24" } },
      { value: "25_34", label: { tr: "25–34", de: "25–34", en: "25–34" } },
      { value: "35_44", label: { tr: "35–44", de: "35–44", en: "35–44" } },
      { value: "45_54", label: { tr: "45–54", de: "45–54", en: "45–54" } },
      { value: "55_plus", label: { tr: "55+", de: "55+", en: "55+" } },
    ],
  },
  {
    id: "country",
    hypothesis: "demographics",
    type: "single",
    required: false,
    prompt: {
      tr: "Hangi ülkede yaşıyorsunuz?",
      de: "In welchem Land leben Sie?",
      en: "Which country do you live in?",
    },
    options: [
      { value: "DE", label: { tr: "Almanya", de: "Deutschland", en: "Germany" } },
      { value: "NL", label: { tr: "Hollanda", de: "Niederlande", en: "Netherlands" } },
      { value: "AT", label: { tr: "Avusturya", de: "Österreich", en: "Austria" } },
      { value: "BE", label: { tr: "Belçika", de: "Belgien", en: "Belgium" } },
      { value: "FR", label: { tr: "Fransa", de: "Frankreich", en: "France" } },
      { value: "other", label: { tr: "Diğer", de: "Andere", en: "Other" } },
    ],
    optionalText: { label: { tr: "Diğer ise yazın", de: "Falls andere, bitte angeben", en: "If other, please specify" } },
  },
];

/** Index for O(1) server-side validation of (questionId → allowed values). */
export const QUESTION_INDEX: Record<string, Question> = Object.fromEntries(
  QUESTIONS.map((q) => [q.id, q])
);

/** UI chrome strings, kept out of the questions so the form renders generically. */
export const UI: Record<
  string,
  L
> = {
  pageTitle: {
    tr: "Ferry — Para gönderme anketi",
    de: "Ferry — Umfrage zu Geldtransfers",
    en: "Ferry — Money-transfer survey",
  },
  intro: {
    tr: "Türkiye'ye para gönderen kişilerin gerçek deneyimini anlamak için kısa bir anket (2–3 dakika). Kişisel bilgi zorunlu değil; cevaplar yalnızca ürünü şekillendirmek için kullanılır.",
    de: "Eine kurze Umfrage (2–3 Minuten), um die echten Erfahrungen von Menschen zu verstehen, die Geld in die Türkei senden. Keine Pflichtangaben zur Person; die Antworten dienen nur der Produktgestaltung.",
    en: "A short survey (2–3 minutes) to understand the real experience of people who send money to Türkiye. No personal details required; answers are used only to shape the product.",
  },
  languageLabel: { tr: "Dil", de: "Sprache", en: "Language" },
  optional: { tr: "isteğe bağlı", de: "optional", en: "optional" },
  selectAll: { tr: "Birden fazla seçilebilir", de: "Mehrfachauswahl", en: "Select all that apply" },
  pilotHeading: {
    tr: "Erken denemeye katılmak ister misiniz?",
    de: "Möchten Sie an einem frühen Test teilnehmen?",
    en: "Want to join an early pilot?",
  },
  pilotBody: {
    tr: "İsteğe bağlı. E-postanızı bırakırsanız pilot açıldığında sizi davet ederiz.",
    de: "Optional. Wenn Sie Ihre E-Mail hinterlassen, laden wir Sie zum Pilot ein, sobald er startet.",
    en: "Optional. Leave your email and we'll invite you when the pilot opens.",
  },
  emailLabel: { tr: "E-posta (isteğe bağlı)", de: "E-Mail (optional)", en: "Email (optional)" },
  emailPlaceholder: { tr: "ornek@eposta.com", de: "beispiel@email.com", en: "you@email.com" },
  consentLabel: {
    tr: "E-postamın pilot daveti için saklanmasını onaylıyorum.",
    de: "Ich stimme zu, dass meine E-Mail für die Pilot-Einladung gespeichert wird.",
    en: "I agree that my email may be stored to invite me to the pilot.",
  },
  submit: { tr: "Anketi gönder", de: "Umfrage absenden", en: "Submit survey" },
  submitting: { tr: "Gönderiliyor…", de: "Wird gesendet…", en: "Submitting…" },
  thanksTitle: { tr: "Teşekkürler!", de: "Vielen Dank!", en: "Thank you!" },
  thanksBody: {
    tr: "Cevabınız kaydedildi. Ferry'yi sizin gibi gönderen kişiler için inşa ediyoruz.",
    de: "Ihre Antwort wurde gespeichert. Wir bauen Ferry für Menschen wie Sie.",
    en: "Your response was recorded. We're building Ferry for senders like you.",
  },
  errorRequired: {
    tr: "Lütfen zorunlu soruları yanıtlayın.",
    de: "Bitte beantworten Sie die Pflichtfragen.",
    en: "Please answer the required questions.",
  },
  errorEmail: {
    tr: "Geçerli bir e-posta girin veya alanı boş bırakın.",
    de: "Bitte eine gültige E-Mail eingeben oder das Feld leer lassen.",
    en: "Enter a valid email or leave the field empty.",
  },
  errorConsent: {
    tr: "E-posta bıraktıysanız lütfen onay kutusunu işaretleyin.",
    de: "Wenn Sie eine E-Mail angeben, bestätigen Sie bitte die Einwilligung.",
    en: "If you leave an email, please tick the consent box.",
  },
  errorGeneric: {
    tr: "Bir şeyler ters gitti. Lütfen tekrar deneyin.",
    de: "Etwas ist schiefgelaufen. Bitte erneut versuchen.",
    en: "Something went wrong. Please try again.",
  },
};

/** KVKK (TR) / GDPR (DE/EN) privacy notice shown by the pilot sign-up. */
export const PRIVACY_NOTICE: L = {
  tr: "KVKK kapsamında: E-postanız yalnızca pilot davetini göndermek için işlenir, üçüncü taraflarla paylaşılmaz ve en geç 12 ay içinde ya da pilot iptal edilirse silinir. Dilediğinizde silinmesini isteyebilirsiniz. Anket cevapları anonimdir ve kimliğinizle ilişkilendirilmez.",
  de: "Gemäß DSGVO: Ihre E-Mail wird ausschließlich verwendet, um Sie zum Pilot einzuladen, nicht an Dritte weitergegeben und spätestens nach 12 Monaten bzw. bei Absage des Pilots gelöscht. Sie können die Löschung jederzeit verlangen. Die Umfrageantworten sind anonym und werden nicht mit Ihrer Identität verknüpft.",
  en: "Under GDPR: your email is used only to invite you to the pilot, is never shared with third parties, and is deleted within 12 months at the latest or if the pilot is cancelled. You can request deletion at any time. Survey answers are anonymous and not linked to your identity.",
};
