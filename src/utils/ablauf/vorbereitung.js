/**
 * Was ist Vorbereitung, und was gehört zum Abend selbst (Abendplaner, Tracker docs/vorhaben/abendplaner.md)? Danach richtet sich, wo die
 * Mise en Place liegt (`kochbeginn` in bezug.js) und was sie aufzählt (miseListe.js).
 *
 * Vorbereitung ist jeder Schritt, dessen Ergebnis bis zum Abend stehen darf, und alles, was davor nötig ist: Die Suppe hält sich, also ist
 * auch das Andünsten dafür Vorbereitung, obwohl danach niemand weggehen darf. Das gilt über verlinkte Rezepte hinweg. Es hängt nur am
 * Rezept, nicht an der Uhrzeit.
 */
import { istVorab, istVorarbeit, STANDARD_REGELN, stufeVon } from './regeln';

/** Profile ohne Wartestufe: Was länger stehen darf als `bereit`, ist auch dort Vorbereitung. */
const darfStehen = (abschnitt) => (stufeVon(abschnitt) ? istVorarbeit(abschnitt) : istVorab(abschnitt) || abschnitt.wartetHoechstens > STANDARD_REGELN.stufenMinuten.bereit);

/** Kennung eines Schritts ohne den Gang: Dasselbe Rezept ist in jedem Gang gleich */
export const schrittImRezept = ({ gericht, abschnitt }) => `${gericht}|${abschnitt}`;

/**
 * @param {Array<{id: string, abschnitte: Array<object>}>} rezepte - geltende Ablaufprofile, auch die verlinkter Rezepte
 * @returns {Set<string>} `schrittImRezept` aller Schritte, die Vorbereitung sind
 */
export function vorbereitungVon(rezepte) {
  const abschnitteVon = new Map(rezepte.map(({ id, abschnitte }) => [id, abschnitte]));
  const dabei = new Set();
  const nimm = (gericht, abschnitt) => {
    const kennung = schrittImRezept({ gericht, abschnitt: abschnitt.id });
    if (dabei.has(kennung)) return;
    dabei.add(kennung);
    abschnitteVon.get(gericht).filter(({ id }) => abschnitt.nach.includes(id)).forEach((davor) => nimm(gericht, davor));
    for (const id of abschnitt.rezepte ?? []) (abschnitteVon.get(id) ?? []).forEach((davor) => nimm(id, davor));
  };
  for (const [gericht, abschnitte] of abschnitteVon) abschnitte.filter(darfStehen).forEach((abschnitt) => nimm(gericht, abschnitt));
  return dabei;
}

/**
 * Dasselbe für eine Eingabe des Planers oder für einen gespeicherten Plan, in dem es an jedem Schritt steht (`vorarbeit`, menuePlan.js).
 * In einem Plan bis Version 10 fehlt es, dort ist nichts als Vorbereitung erkennbar.
 * @param {{gaenge: Array<object>, verlinkt?: Array<object>, rezepte?: object}} plan
 */
export function vorbereitungIm({ gaenge, verlinkt = [], rezepte }) {
  if (!rezepte) return vorbereitungVon([...gaenge.flatMap(({ gerichte }) => gerichte ?? []), ...verlinkt]);
  return new Set(Object.entries(rezepte).flatMap(([gericht, { abschnitte }]) => Object.entries(abschnitte)
    .filter(([, { vorarbeit }]) => vorarbeit === true).map(([abschnitt]) => schrittImRezept({ gericht, abschnitt }))));
}
