/**
 * Nennt ein Text Arbeit mit den Händen? Für die Prüfung arbeit_fehlt (arbeitFehlt in ./ablaufprofil.js, Tracker
 * docs/vorhaben/abendplaner.md, Paket A) und für das Kennzeichen `schneiden`.
 *
 * Wortlisten, kein Sprachverständnis. Gemessen am 25.12.2026 an 267 Abläufen: 57 Rezepte gemeldet, 47 zu Recht, mindestens 3
 * übersehen. Deshalb verwirft die Prüfung nie, sie meldet und lässt die KI ein zweites Mal hinsehen.
 * Umlaute gehören zum Wort, darum eigene Wortgrenzen statt \b.
 */

const ANFANG = '(?<![a-zäöüß])';
const ENDE = '(?![a-zäöüß])';

const SCHNEIDEN = [
  '(?:auf|ab|durch|klein|ein|zer)?schneid(?:e|en|et|est)?', '(?:auf|ab|klein|zurecht|ein)?geschnitten(?:e|en|er|es)?',
  '(?:zer|klein)?hack(?:e|en)', '(?:ab)?reib(?:e|en|t)', 'würfel(?:n|e)', 'würfle', 'viertel(?:n|e)', 'halbier(?:e|en)', 'schäl(?:e|en)',
  '(?:ab)?hobel(?:n|e)', 'raspel(?:n|e)', '(?:ab|zer)?zupf(?:e|en)', '(?:aus)?press(?:e|en)',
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

/**
 * Wörter eines Schritts, die Arbeit mit den Händen nennen, jedes einmal, in der Reihenfolge des Texts.
 * @param {string} text
 * @return {string[]} leer, wenn keins vorkommt
 */
function arbeitsWoerter(text) {
  const bereinigt = KEINE_ARBEIT.reduce((rest, ausnahme) => rest.replace(ausnahme, ' '), String(text));
  return [...new Set([...bereinigt.matchAll(HANDARBEIT)].map(([wort]) => wort))];
}

// „1 Zwiebel, gewürfelt“, „in feinen Scheiben“: Das schneidet jemand, auch wenn kein Schritt davon spricht.
const GESCHNITTEN = new RegExp(`${ANFANG}(?:gewürfelt|gehackt|gerieben|geschnitten|gescheibt|geviertelt|halbiert|geraspelt|gehobelt|gezupft` +
  `|abgezupft|zerkleinert|zerdrückt|gepresst|entkernt)(?:e|er|en|es)?${ENDE}|${ANFANG}in (?:[a-zäöüß0-9 ,-]{0,60})?` +
  `(?:scheiben|würfeln?|streifen|ringen?|stücken?|spalten|stiften?|röllchen|hälften)${ENDE}`, 'iu');
// So kauft man es: Tomaten aus der Dose, gehackte Nüsse, geriebener Käse, Speck in Scheiben.
const SO_GEKAUFT = new RegExp([
  '(?:gehackte?[nr]?|gestückelte?[nr]?|stückige?[nr]?) (?:tomaten|mandeln|(?:hasel|wal|pekan|macadamia|cashew|erd)?nüsse|pekannüsse|pistazien)',
  'gehobelte?[nr]? mandeln',
  'geriebene?[nrs]? (?:gereifte?[nr]? )?(?:schafs|berg|hart)?(?:käse|mozzarella|parmesan|bergkäse|gouda|emmentaler|cheddar|muskatnuss|zitronenschale)',
  '(?:mozzarella|cheddar|parmesan|käse|gouda|muskatnuss)[ ,(]*gerieben',
  'dose[^,]*tomaten[^,]*(?:gestückelt|püriert)', 'speck[a-z]* in [a-zäöüß]* ?scheiben', 'in stücke gerissen', 'gerissen', 'frisch gepresst',
].join('|'), 'iu');

/**
 * Verlangt eine Zeile der Zutatenliste Schneidearbeit, die man nicht fertig kauft?
 * @param {string} text
 * @return {boolean}
 */
const istZuSchneiden = (text) => GESCHNITTEN.test(text) && !SO_GEKAUFT.test(text);

const SCHNEIDEN_IM_KURZTEXT = muster([...SCHNEIDEN, 'zerkleinern', 'zerteilen', 'filetieren', 'fächern', 'vorbereiten', 'einschneiden'], 'iu');
/**
 * Kann in diesem Abschnitt geschnitten werden? „Vorbereiten“ zählt mit.
 * @param {string} kurz - deutscher Kurztext
 * @return {boolean}
 */
const kannSchneidenSein = (kurz) => SCHNEIDEN_IM_KURZTEXT.test(kurz);

// Einspruch gegen das Feld `schneiden` der KI: Der Kurztext nennt nur andere Arbeit („Anrichten und servieren“).
const NUR_SCHNEIDEN = muster([
  '(?:auf|ab|ein|zu|zer|klein|zurecht|durch|an)?(?:schneid|geschnitten)[a-zäöüß]*', '[a-zäöüß]*schnitten', '(?:zer)?hack(?:en|t)?', 'würfeln',
  '(?:ab|zer)?reiben', 'raspeln', 'hobeln', '(?:ab|zer)?zupfen', '(?:ab)?schälen', 'halbieren', 'vierteln', 'filetieren', 'entkernen',
  'entsteinen', 'zerkleinern', 'zerteilen', 'putzen', 'waschen', '(?:aus)?pressen', 'parieren', 'zerlegen', 'einritzen', 'fächern',
  'entgräten', 'häuten', 'rupfen',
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

/** Dauert immer länger als ein Handgriff, egal was die KI dazu sagt: Schneiden, Reiben, Kneten, Formen, Füllen */
const NIE_HANDGRIFF = /schneid|schnitt|hack|würfel|würfle|reib|rasp|hobel|schäl|knet|form|roll|wickel|zupf|press|schlag|vierte|halbier|füll/i;

module.exports = {arbeitsWoerter, istZuSchneiden, kannSchneidenSein, istAndereArbeit, NIE_HANDGRIFF};
