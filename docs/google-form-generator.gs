/**
 * Ferry — D2 anketini Google Forms olarak üretir (TR/DE/EN = 3 ayrı form).
 *
 * Forms MCP connector olmadan tek tıkla tam form kurar.
 *
 * KULLANIM:
 *   1) https://script.google.com → "New project"
 *   2) Bu dosyanın tamamını editöre yapıştır
 *   3) Üstteki fonksiyon listesinden `makeForms` seç → "Run"
 *   4) İlk çalıştırmada Google yetki ister (kendi hesabın) → izin ver
 *   5) "Execution log" (Ctrl+Enter) 3 formun düzenleme + canlı linkini yazar
 *
 * Yanıtlar her formun kendi "Responses" sekmesinde toplanır; tek tıkla
 * Google Sheets'e bağlayabilirsin. Kişisel veri sadece isteğe bağlı pilot
 * e-postası; KVKK/GDPR aydınlatması form açıklamasında.
 */

var LANGS = ['tr', 'de', 'en'];

var TITLE = {
  tr: 'Ferry — Para Gönderme Anketi',
  de: 'Ferry — Umfrage zu Geldtransfers',
  en: 'Ferry — Money-transfer Survey'
};

var INTRO = {
  tr: 'Türkiye’ye para gönderen kişilerin gerçek deneyimini anlamak için kısa bir anket (2–3 dakika). Kişisel bilgi zorunlu değil; cevaplar yalnızca ürünü şekillendirmek için kullanılır.',
  de: 'Eine kurze Umfrage (2–3 Minuten), um die echten Erfahrungen von Menschen zu verstehen, die Geld in die Türkei senden. Keine Pflichtangaben zur Person; die Antworten dienen nur der Produktgestaltung.',
  en: 'A short survey (2–3 minutes) to understand the real experience of people who send money to Türkiye. No personal details required; answers are used only to shape the product.'
};

var PRIVACY = {
  tr: 'KVKK: E-postanız yalnızca pilot davetini göndermek için işlenir, üçüncü taraflarla paylaşılmaz ve en geç 12 ay içinde ya da pilot iptal edilirse silinir. Dilediğinizde silinmesini isteyebilirsiniz. Anket cevapları anonimdir.',
  de: 'DSGVO: Ihre E-Mail wird ausschließlich für die Pilot-Einladung verwendet, nicht an Dritte weitergegeben und spätestens nach 12 Monaten bzw. bei Absage des Pilots gelöscht. Sie können die Löschung jederzeit verlangen. Die Antworten sind anonym.',
  en: 'GDPR: your email is used only to invite you to the pilot, is never shared with third parties, and is deleted within 12 months at the latest or if the pilot is cancelled. You can request deletion at any time. Answers are anonymous.'
};

var OPTIONAL = { tr: '(isteğe bağlı)', de: '(optional)', en: '(optional)' };
var SELECT_ALL = { tr: 'Birden fazla seçebilirsiniz', de: 'Mehrfachauswahl möglich', en: 'Select all that apply' };

// type: 'mc' (çoktan seçmeli), 'cb' (çok seçimli), 'text', 'paragraph', 'consent'
// other: true => "Diğer" serbest metin seçeneği
var QUESTIONS = [
  { type: 'mc', required: true,
    q: { tr: 'Türkiye’ye ne sıklıkla para gönderiyorsunuz?', de: 'Wie oft senden Sie Geld in die Türkei?', en: 'How often do you send money to Türkiye?' },
    o: [
      { tr: 'Haftada bir veya daha sık', de: 'Wöchentlich oder öfter', en: 'Weekly or more often' },
      { tr: 'Ayda bir', de: 'Monatlich', en: 'Monthly' },
      { tr: 'Yılda birkaç kez', de: 'Ein paar Mal im Jahr', en: 'A few times a year' },
      { tr: 'Nadiren', de: 'Selten', en: 'Rarely' },
      { tr: 'Hiç göndermiyorum', de: 'Nie', en: 'Never' }
    ] },
  { type: 'mc', required: true,
    q: { tr: 'Genelde tek seferde ne kadar gönderiyorsunuz?', de: 'Wie viel senden Sie üblicherweise pro Überweisung?', en: 'How much do you usually send per transfer?' },
    o: [
      { tr: '100 €’dan az', de: 'Weniger als 100 €', en: 'Less than €100' },
      { tr: '100–500 €', de: '100–500 €', en: '€100–500' },
      { tr: '500–1.000 €', de: '500–1.000 €', en: '€500–1,000' },
      { tr: '1.000 €’dan fazla', de: 'Mehr als 1.000 €', en: 'More than €1,000' }
    ] },
  { type: 'mc', required: true, other: true,
    q: { tr: 'Şu an hangi yolu kullanıyorsunuz?', de: 'Welchen Weg nutzen Sie derzeit?', en: 'Which method do you currently use?' },
    o: [
      { tr: 'Banka havalesi', de: 'Banküberweisung', en: 'Bank transfer' },
      { tr: 'Western Union / MoneyGram', de: 'Western Union / MoneyGram', en: 'Western Union / MoneyGram' },
      { tr: 'Wise / Revolut vb.', de: 'Wise / Revolut usw.', en: 'Wise / Revolut etc.' },
      { tr: 'Kripto / stablecoin', de: 'Krypto / Stablecoin', en: 'Crypto / stablecoin' },
      { tr: 'Elden / tanıdık aracılığıyla', de: 'Bar / über Bekannte', en: 'Cash / via someone I know' }
    ] },
  { type: 'mc', required: true,
    q: { tr: 'Her gönderimde kabaca ne kadar ücret/kayıp ödüyorsunuz?', de: 'Wie viel Gebühren/Verlust zahlen Sie ungefähr pro Überweisung?', en: 'Roughly how much do you pay in fees/loss per transfer?' },
    o: [
      { tr: 'Bilmiyorum', de: 'Weiß nicht', en: 'I don’t know' },
      { tr: '%1’den az', de: 'Weniger als 1 %', en: 'Less than 1%' },
      { tr: '%1–3', de: '1–3 %', en: '1–3%' },
      { tr: '%3–5', de: '3–5 %', en: '3–5%' },
      { tr: '%5’ten fazla', de: 'Mehr als 5 %', en: 'More than 5%' }
    ] },
  { type: 'cb', required: false,
    q: { tr: 'Mevcut yöntemde sizi en çok ne rahatsız ediyor?', de: 'Was stört Sie am aktuellen Weg am meisten?', en: 'What bothers you most about your current method?' },
    o: [
      { tr: 'Yüksek ücretler', de: 'Hohe Gebühren', en: 'High fees' },
      { tr: 'Kötü döviz kuru', de: 'Schlechter Wechselkurs', en: 'Poor exchange rate' },
      { tr: 'Yavaş ulaşması', de: 'Langsame Ankunft', en: 'Slow to arrive' },
      { tr: 'Alıcının ne kadar alacağını önceden bilememek', de: 'Unklar, wie viel ankommt', en: 'Can’t tell how much actually arrives' },
      { tr: 'Zor/uzun kimlik ve kayıt süreci', de: 'Mühsame Identitäts-/Registrierung', en: 'Hard identity / sign-up process' },
      { tr: 'Beni rahatsız eden bir şey yok', de: 'Nichts stört mich', en: 'Nothing bothers me' }
    ] },
  { type: 'mc', required: true,
    q: { tr: 'Daha ucuz ve gönderirken tutarı önceden kilitlenen bir yol olsa geçer miydiniz?', de: 'Würden Sie zu einem günstigeren Weg wechseln, bei dem der Betrag vorab fixiert ist?', en: 'Would you switch to a cheaper method where the amount is locked upfront?' },
    o: [
      { tr: 'Evet', de: 'Ja', en: 'Yes' },
      { tr: 'Belki, denerdim', de: 'Vielleicht, würde es testen', en: 'Maybe, I’d try it' },
      { tr: 'Hayır', de: 'Nein', en: 'No' }
    ] },
  { type: 'mc', required: true,
    q: { tr: 'Hangisi sizin için daha önemli?', de: 'Was ist Ihnen wichtiger?', en: 'Which matters more to you?' },
    o: [
      { tr: 'Alıcıya gidecek kesin TL tutarını önceden görmek', de: 'Den exakten TL-Betrag vorab zu kennen', en: 'Knowing the exact TRY amount upfront' },
      { tr: 'Paranın hızlı ulaşması', de: 'Dass das Geld schnell ankommt', en: 'The money arriving fast' },
      { tr: 'İkisi de eşit derecede önemli', de: 'Beides gleich wichtig', en: 'Both equally important' }
    ] },
  { type: 'mc', required: true,
    q: { tr: 'Paranız lisanslı bir kurumda dururken, arka plandaki altyapının blokzincir olması sizi rahatsız eder mi?', de: 'Wenn Ihr Geld bei einer lizenzierten Institution liegt — stört es Sie, dass die Infrastruktur dahinter Blockchain ist?', en: 'If your money sits at a licensed institution, does the infrastructure behind it being a blockchain bother you?' },
    o: [
      { tr: 'Hiç rahatsız etmez', de: 'Überhaupt nicht', en: 'Not at all' },
      { tr: 'Biraz', de: 'Ein wenig', en: 'A little' },
      { tr: 'Evet, rahatsız eder', de: 'Ja, es stört mich', en: 'Yes, it bothers me' }
    ] },
  { type: 'mc', required: true,
    q: { tr: 'Para göndermek için bir kripto cüzdanı kurmaya razı olur muydunuz?', de: 'Würden Sie zum Senden eine Krypto-Wallet einrichten?', en: 'Would you set up a crypto wallet in order to send money?' },
    o: [
      { tr: 'Evet', de: 'Ja', en: 'Yes' },
      { tr: 'Sadece çok kolaysa', de: 'Nur wenn es sehr einfach ist', en: 'Only if it’s very easy' },
      { tr: 'Hayır, cüzdan kurmak istemem', de: 'Nein, lieber keine Wallet', en: 'No, I’d rather not' }
    ] },
  { type: 'mc', required: true,
    q: { tr: 'Alıcı parayı nasıl almayı tercih eder?', de: 'Wie möchte der Empfänger das Geld am liebsten erhalten?', en: 'How would the recipient prefer to receive the money?' },
    o: [
      { tr: 'Banka hesabına (IBAN)', de: 'Auf ein Bankkonto (IBAN)', en: 'To a bank account (IBAN)' },
      { tr: 'Elden / nakit', de: 'Bar', en: 'Cash / in person' },
      { tr: 'Fark etmez', de: 'Egal', en: 'Either is fine' }
    ] },
  { type: 'mc', required: true,
    q: { tr: 'Türkiye’deki tedarikçilere veya çalışanlara iş amaçlı ödeme yapıyor musunuz?', de: 'Zahlen Sie geschäftlich an Lieferanten oder Mitarbeiter in der Türkei?', en: 'Do you make business payments to suppliers or employees in Türkiye?' },
    o: [
      { tr: 'Evet, düzenli olarak', de: 'Ja, regelmäßig', en: 'Yes, regularly' },
      { tr: 'Evet, ara sıra', de: 'Ja, gelegentlich', en: 'Yes, occasionally' },
      { tr: 'Hayır', de: 'Nein', en: 'No' }
    ] },
  { type: 'paragraph', required: false,
    q: { tr: 'İş amaçlı ödeme yapıyorsanız: ne sıklıkla ve ne kadar?', de: 'Falls geschäftlich: wie oft und wie viel?', en: 'If you make business payments: how often and how much?' } },
  { type: 'mc', required: false,
    q: { tr: 'Yaş aralığınız', de: 'Ihre Altersgruppe', en: 'Your age range' },
    o: [
      { tr: '18–24', de: '18–24', en: '18–24' },
      { tr: '25–34', de: '25–34', en: '25–34' },
      { tr: '35–44', de: '35–44', en: '35–44' },
      { tr: '45–54', de: '45–54', en: '45–54' },
      { tr: '55+', de: '55+', en: '55+' }
    ] },
  { type: 'mc', required: false, other: true,
    q: { tr: 'Hangi ülkede yaşıyorsunuz?', de: 'In welchem Land leben Sie?', en: 'Which country do you live in?' },
    o: [
      { tr: 'Almanya', de: 'Deutschland', en: 'Germany' },
      { tr: 'Hollanda', de: 'Niederlande', en: 'Netherlands' },
      { tr: 'Avusturya', de: 'Österreich', en: 'Austria' },
      { tr: 'Belçika', de: 'Belgien', en: 'Belgium' },
      { tr: 'Fransa', de: 'Frankreich', en: 'France' }
    ] },
  { type: 'text', required: false,
    q: { tr: 'Erken denemeye katılmak isterseniz e-postanız', de: 'Für die Teilnahme am frühen Test: Ihre E-Mail', en: 'To join an early pilot, your email' } },
  { type: 'consent', required: false,
    q: { tr: 'E-postamın pilot daveti için saklanmasını onaylıyorum.', de: 'Ich stimme zu, dass meine E-Mail für die Pilot-Einladung gespeichert wird.', en: 'I agree that my email may be stored to invite me to the pilot.' } }
];

function makeForms() {
  var out = [];
  for (var i = 0; i < LANGS.length; i++) {
    out.push(buildForm(LANGS[i]));
  }
  Logger.log('\n=== Ferry D2 anket formları hazır ===\n' + out.join('\n\n'));
}

function buildForm(lang) {
  var form = FormApp.create(TITLE[lang] + ' (' + lang.toUpperCase() + ')');
  form.setDescription(INTRO[lang] + '\n\n' + PRIVACY[lang]);
  form.setCollectEmail(false); // pilot e-postası ayrı, isteğe bağlı soru olarak toplanıyor

  for (var i = 0; i < QUESTIONS.length; i++) {
    addItem(form, QUESTIONS[i], lang);
  }

  return lang.toUpperCase() + '  düzenle: ' + form.getEditUrl() + '\n     canlı: ' + form.getPublishedUrl();
}

function addItem(form, def, lang) {
  var title = def.q[lang];
  if (!def.required && def.type !== 'consent') title += '  ' + OPTIONAL[lang];

  if (def.type === 'mc') {
    var mc = form.addMultipleChoiceItem().setTitle(title).setRequired(def.required);
    mc.setChoiceValues(labels(def.o, lang));
    if (def.other) mc.showOtherOption(true);
  } else if (def.type === 'cb') {
    var cb = form.addCheckboxItem().setTitle(title + '  — ' + SELECT_ALL[lang]).setRequired(def.required);
    cb.setChoiceValues(labels(def.o, lang));
  } else if (def.type === 'text') {
    form.addTextItem().setTitle(title).setRequired(def.required);
  } else if (def.type === 'paragraph') {
    form.addParagraphTextItem().setTitle(title).setRequired(def.required);
  } else if (def.type === 'consent') {
    form.addCheckboxItem().setTitle(title).setChoiceValues([def.q[lang]]).setRequired(false);
  }
}

function labels(opts, lang) {
  var r = [];
  for (var i = 0; i < opts.length; i++) r.push(opts[i][lang]);
  return r;
}

/**
 * Zaten oluşturulmuş 3 formun açıklamasını (mail kaldırılmış) günceller.
 * Yeni form kurmaz; var olanları yamalar. `fixDescriptions` seç → Run.
 */
var EXISTING_FORM_IDS = {
  tr: '1hXsTok-02r8py_bj8mrZ2lfmpfrYDxc9i64Qp4NmtDk',
  de: '1QHFxdDCcfGiZkUAdYMPSmHOs4pW-K0LUjvHc-HnM3dg',
  en: '1WUFdaJSCULZMu_-Vs4hxB6hFwAtfliMQNHyG1g7uvCY'
};

function fixDescriptions() {
  for (var i = 0; i < LANGS.length; i++) {
    var lang = LANGS[i];
    var id = EXISTING_FORM_IDS[lang];
    if (!id) continue;
    FormApp.openById(id).setDescription(INTRO[lang] + '\n\n' + PRIVACY[lang]);
  }
  Logger.log('3 formun açıklaması güncellendi (mail kaldırıldı).');
}
