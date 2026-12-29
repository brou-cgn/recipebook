/**
 * Nennt ein Text Arbeit mit den Händen? Für die Prüfung arbeit_fehlt (arbeitFehlt in ./ablaufprofil.js, Tracker
 * docs/vorhaben/abendplaner.md, Pakete A und I) und für das Kennzeichen `schneiden`.
 *
 * Wortlisten, kein Sprachverständnis. Gemessen am 25.12.2026 an 267 Abläufen: 57 Rezepte gemeldet, 47 zu Recht, mindestens 3
 * übersehen. Seit dem 29.12.2026 zählt jede Zutat für sich, auch wenn ein Schritt das Vorbereiten nur als Eigenschaft nennt („zerrupfter
 * Mozzarella“): An 246 geschätzten Abläufen fehlt damit in 27 statt 7 Rezepten eine Zutat, in etwa 25 zu Recht (nicht bei Kernen in einer Panade).
 * Deshalb verwirft die Prüfung nie, sie meldet und lässt die KI ein zweites Mal hinsehen.
 * Umlaute gehören zum Wort, darum eigene Wortgrenzen statt \b.
 */

const ANFANG = '(?<![a-zäöüß])';
const ENDE = '(?![a-zäöüß])';

const SCHNEIDEN = [
  '(?:auf|ab|durch|klein|ein|zer)?schneid(?:e|en|et|est)?', '(?:auf|ab|klein|zurecht|ein)?geschnitten(?:e|en|er|es)?',
  '(?:zer|klein)?hack(?:e|en)', '(?:ab)?reib(?:e|en|t)', 'würfel(?:n|e)', 'würfle', 'viertel(?:n|e)', 'halbier(?:e|en)', 'schäl(?:e|en)',
  '(?:ab)?hobel(?:n|e)', 'raspel(?:n|e)', '(?:ab|zer)?zupf(?:e|en)', '(?:zer)?rupf(?:e|en)', 'zerpflück(?:e|en)', '(?:aus)?press(?:e|en)',
];
const MISCHEN = [
  '(?:ver|unter|zusammen)?misch(?:e|en)', '(?:ver|unter)meng(?:e|en)', '(?:ver|an|glatt|unter|ein)rühr(?:e|en|t)', '(?:ver)?knet(?:e|en)',
  'unterheb(?:e|en)', 'pürier(?:e|en)', 'rührteig', 'verarbeit(?:e|en)', '(?:auf|steif|schaumig )?schlag(?:e|en)', 'stampf(?:e|en)',
];
const FORMEN = [
  'form(?:e|en) (?:den|die|sie|ihn|es|daraus|einen|zu)', 'formen', '(?:aus|auf|ein)?roll(?:e|en) (?:den|die|sie|ihn|daraus|diese)',
  '(?:aus|auf)rollen', 'rundwirken', '(?:rund )?schleifen', 'dehnen?', 'falten?', 'spritzen', 'eintauchen', 'stecken', 'wickel(?:n|e)',
  'ausdrücken', 'drück(?:e|en)', 'teilen?',
];
const LEGEN = [
  'beleg(?:e|en)', 'verteil(?:e|en)', '(?:be|ein|glatt)?streich(?:e|en)', '(?:ein|be)pinsel(?:n|e)', '(?:ab|ein|be)?füll(?:e|en)',
  '(?:ein)?fett(?:e|en)', 'auslegen', 'anordnen', 'garnier(?:e|en)',
];
const muster = (woerter, flags) => new RegExp(`${ANFANG}(?:${woerter.join('|')})${ENDE}`, flags);
const HANDARBEIT = muster([...SCHNEIDEN, ...FORMEN, ...MISCHEN, ...LEGEN], 'giu');

// Klingt nach Arbeit, ist aber ein Zweck („zum Bestreichen“), ein Handgriff (Folie, Backpapier, Topf füllen, unterrühren) oder
// schon getan („die geschnittenen Zwiebeln“). Begrenzte Längen, damit kein Rezepttext die Suche ausbremst.
const KEINE_ARBEIT = [
  /(?:zum|fürs?) (?:formen|nocken|füllen|bestreichen|belegen)[^.;]*/giu, /reiben lässt/giu, /vor dem (?:an)?schneiden/giu,
  /[a-zäöüß]{0,40}(?:messer|brett)/giu,
  /(?:in|mit) [^.,;]{0,120}?(?:folie|frischhaltefolie|klarsichtfolie|alufolie)[^.;]{0,120}?(?:wickeln|einwickeln|ein|ab)(?![a-zäöüß])/giu,
  /wickle deinen[^.]{0,120}folie ein/giu,
  /blech[^.;]{0,120}mit backpapier (?:auslegen|belegen)/giu, /backblech oder[^.;]{0,120}auslegen/giu, /mit backpapier auslegen/giu,
  /mit backpapier (?:belegt|ausgelegt)[a-z]*/giu, /füll(?:e|en) (?:den|einen) topf/giu, /(?:ein|unter)(?:rühren|mengen)(?![a-zäöüß])/giu,
  /geschnittene[nrs]?(?![a-zäöüß])/giu,
];

const ohneAusnahmen = (text) => KEINE_ARBEIT.reduce((rest, ausnahme) => rest.replace(ausnahme, ' '), String(text));

/**
 * Wörter eines Schritts, die Arbeit mit den Händen nennen, jedes einmal, in der Reihenfolge des Texts.
 * @param {string} text
 * @return {string[]} leer, wenn keins vorkommt
 */
const arbeitsWoerter = (text) => [...new Set([...ohneAusnahmen(text).matchAll(HANDARBEIT)].map(([wort]) => wort))];

// „1 Zwiebel, gewürfelt“, „in feinen Scheiben“: Das schneidet jemand, auch wenn kein Schritt davon spricht.
const SCHON_GETAN = '(?:gewürfelt|(?:klein|fein|grob)?(?:gehackt|geschnitten)|gerieben|gescheibt|geviertelt|halbiert|geraspelt|gehobelt|(?:ab)?gezupft' +
  '|(?:zer|ge)rupft|zerpflückt|gerissen|zerkleinert|zerdrückt|gepresst|entkernt)';
const GESCHNITTEN = new RegExp(`${ANFANG}${SCHON_GETAN}(?:e|er|en|es)?${ENDE}|${ANFANG}in (?:[a-zäöüß0-9 ,-]{0,60})?` +
  `(?:scheiben|würfeln?|streifen|ringen?|stücken?|spalten|stiften?|röllchen|hälften)${ENDE}`, 'iu');
// So kauft man es: Tomaten aus der Dose, gehackte Nüsse, geriebener Käse, Speck in Scheiben. Burrata reißt man erst auf dem Teller auf.
const SO_GEKAUFT = new RegExp([
  '(?:gehackte?[nrm]?|gestückelte?[nrm]?|stückige?[nrm]?) (?:tomaten|mandeln|(?:hasel|wal|pekan|macadamia|cashew|erd)?nüsse|pekannüsse|pistazien)',
  'gehobelte?[nrm]? mandeln',
  'geriebene?[nrsm]? (?:gereifte?[nr]? )?(?:schafs|berg|hart)?(?:käse|mozz?arella|parmesan|parmigiano|pecorino|bergkäse|gouda|emmentaler|cheddar|muskatnuss|tonkabohne|zitronenschale)',
  '(?:mozzarella|cheddar|parmesan|käse|gouda|muskatnuss)[ ,(]*gerieben',
  'dose[^,]*tomaten[^,]*(?:gestückelt|püriert)', 'speck[a-z]* in [a-zäöüß]* ?scheiben', 'burrata[^.;]*gerissen', 'gerissene[nrsm]? burrata',
  'frisch gepresst', 'gepresste[nrsm]? [a-zäöüß]*(?:saft|säfte)',
].join('|'), 'iu');

/**
 * Verlangt eine Zeile der Zutatenliste Schneidearbeit, die man nicht fertig kauft?
 * @param {string} text
 * @return {boolean}
 */
const istZuSchneiden = (text) => GESCHNITTEN.test(text) && !SO_GEKAUFT.test(text);

// Maße, Formen und die Arbeit selbst sind nicht, was geschnitten wird; „die geriebene Masse“ und „die geschnittenen Zutaten“ hat ein Schritt davor gemacht.
const KEIN_LEBENSMITTEL = new Set(`bund dose esslöffel flüssigkeit fläche gemisch glas handvoll hälfte hälften kopf kugel kugeln liter löffel masse mischung
  packung prise ringe ringen röllchen scheibe scheiben schneiden schuss seite seiten spalten stange stangen stifte streifen stück stücke stücken teelöffel teig
  vorbereiten waschen würfel würfeln zehe zehen zutaten zweig zweige`.split(/\s+/));
const stamm = (wort) => wort.toLowerCase().replace(/ä/g, 'a').replace(/ö/g, 'o').replace(/ü/g, 'u').replace(/(?<=.{3})(?:en|er|e|n|s)$/, '');
/** Lebensmittel in einem Text: groß geschriebene Wörter, als Stamm */
const lebensmittel = (text) => (text.match(/\p{Lu}\p{L}{2,}/gu) ?? []).filter((wort) => !KEIN_LEBENSMITTEL.has(wort.toLowerCase())).map(stamm);
const gemeinsam = (a, b) => a.some((x) => b.some((y) => x.includes(y) || y.includes(x)));
/** Nennen beide Texte dasselbe Lebensmittel? „Zwiebeln“ passt zu „Zwiebel“, „Knoblauch“ zu „Knoblauchzehe“, „Brezeln“ zu „Salzbrezeln“. */
const nenntDasselbe = (a, b) => gemeinsam(lebensmittel(a), lebensmittel(b));

const GEBEUGT = new RegExp(`${ANFANG}${SCHON_GETAN}(?:e|er|en|es|em)${ENDE}`, 'giu');
const WAS_DANACH = /^ (?:(?:und|[a-zäöüß]{1,30}(?:e|er|en|es|em)),? ){0,2}\p{Lu}[\p{L}-]{2,40}(?: (?:di|de|del|al) \p{Lu}[\p{L}-]{2,40})?/u;
const SCHNEIDET = muster(SCHNEIDEN, 'iu');
// Kein Rezepttext soll die Suche ausbremsen; ein echtes Rezept kommt an keine der beiden Grenzen.
const HOECHSTENS_FUNDE = 20;
const HOECHSTENS_WOERTER = 500;
/**
 * Vorbereitung, die in den Schritten nur als Eigenschaft steht: „mit zerrupftem Fior di Latte belegen“. Nennt sie ein Satz auch als Arbeit („Die
 * Petersilie hacken“), zählt sie hier nicht; das prüft arbeitsWoerter.
 * @param {string[]} schritte - Texte
 * @return {string[]} z. B. ['zerrupftem Fior di Latte'], jedes Lebensmittel einmal
 */
function nurAlsEigenschaft(schritte) {
  const saetze = schritte.flatMap((text) => text.split(/[.;!?]\s/)).filter((satz) => SCHNEIDET.test(ohneAusnahmen(satz)));
  const alsArbeit = [...new Set(saetze.flatMap(lebensmittel))].slice(0, HOECHSTENS_WOERTER);
  const funde = [];
  for (const text of schritte) {
    for (const {0: wort, index} of text.matchAll(GEBEUGT)) {
      const fund = `${wort}${text.slice(index + wort.length, index + wort.length + 200).match(WAS_DANACH)?.[0] ?? ''}`;
      const was = lebensmittel(fund.slice(wort.length));
      if (was.length === 0 || SO_GEKAUFT.test(fund) || gemeinsam(was, alsArbeit) || funde.some((anderer) => nenntDasselbe(anderer, fund))) continue;
      funde.push(fund);
      if (funde.length === HOECHSTENS_FUNDE) return funde;
    }
  }
  return funde;
}

const SCHNEIDEN_IM_KURZTEXT = muster([...SCHNEIDEN, 'zerkleinern', 'zerteilen', 'filetieren', 'fächern', 'vorbereiten', 'einschneiden'], 'iu');
/**
 * Kann in diesem Abschnitt geschnitten werden? „Vorbereiten“ zählt mit.
 * @param {string} kurz - deutscher Kurztext
 * @return {boolean}
 */
const kannSchneidenSein = (kurz) => SCHNEIDEN_IM_KURZTEXT.test(kurz);

const ALLES = /zutaten|belag|beläge|topping|füllung|einlage|alles/i;
const KAESE = /käse|mozz?arella|fior di latte|burrata|parmesan|parmigiano|pecorino|feta/i;
const SAMMELWORT = /gemüse|kräuter|obst|früchte|beeren|salat|aromaten|gewürze|garnitur|deko/i;
/**
 * Nennt der Kurztext eines Abschnitts, in dem geschnitten wird, auch diese Zutat? Im Zweifel ja: „Gemüse vorbereiten“ meint alles außer Käse,
 * „Zutaten schneiden“ und ein bloßes „Vorbereiten“ alles.
 * @param {string} kurz - deutscher Kurztext
 * @param {string} zutat - Zeile der Zutatenliste oder Fund aus nurAlsEigenschaft
 * @return {boolean}
 */
const schneidetAuch = (kurz, zutat) => ALLES.test(kurz) || lebensmittel(kurz).length === 0 || nenntDasselbe(kurz, zutat) ||
  (KAESE.test(zutat) ? KAESE : SAMMELWORT).test(kurz);

// Einspruch gegen das Feld `schneiden` der KI: Der Kurztext nennt nur andere Arbeit („Anrichten und servieren“).
const NUR_SCHNEIDEN = muster([
  '(?:auf|ab|ein|zu|zer|klein|zurecht|durch|an)?(?:schneid|geschnitten)[a-zäöüß]*', '[a-zäöüß]*schnitten', '(?:zer)?hack(?:en|t)?', 'würfeln',
  '(?:ab|zer)?reiben', 'raspeln', 'hobeln', '(?:ab|zer)?zupfen', '(?:ab)?schälen', 'halbieren', 'vierteln', 'filetieren', 'entkernen',
  'entsteinen', 'zerkleinern', 'zerteilen', 'putzen', 'waschen', '(?:aus)?pressen', 'parieren', 'zerlegen', 'einritzen', 'fächern',
  'entgräten', 'häuten', '(?:zer)?rupfen', 'zerpflücken',
], 'iu');
const ANDERE_ARBEIT = muster([
  'ausdrücken', 'formen', 'kneten', 'rollen', 'füllen', 'mischen', '(?:an|ver)?rühren', 'zubereiten', 'anrichten', 'servieren', 'panieren',
  'glasieren', 'vollenden', 'belegen', 'schichten', 'garnieren', 'backen', 'braten', 'kochen',
], 'iu');
/**
 * @param {string} kurz - deutscher Kurztext
 * @return {boolean} true, wenn er Arbeit nennt, aber kein Schneiden
 */
const istAndereArbeit = (kurz) => ANDERE_ARBEIT.test(kurz) && !NUR_SCHNEIDEN.test(kurz);

/** Dauert immer länger als ein Handgriff, egal was die KI dazu sagt: Schneiden, Reiben, Zerrupfen, Kneten, Formen, Füllen */
const NIE_HANDGRIFF = /schneid|schnitt|hack|würfel|würfle|reib|rasp|hobel|schäl|knet|form|roll|wickel|zupf|rupf|pflück|press|schlag|vierte|halbier|füll/i;

module.exports = {arbeitsWoerter, istZuSchneiden, nurAlsEigenschaft, nenntDasselbe, kannSchneidenSein, schneidetAuch, istAndereArbeit, NIE_HANDGRIFF};
