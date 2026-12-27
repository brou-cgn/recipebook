/**
 * Mise en Place im Ablauf des Menüs (Abendplaner, Tracker docs/vorhaben/abendplaner.md): Jeder neue Plan bekommt nach allen Vorbereitungen
 * und vor den letzten Schritten Zeit, um Zutaten, Vorbereitetes und Geräte bereitzustellen; was genau, sagt miseListe.js. Sie ist eine
 * Aufgabe wie die eigenen (eigenes.js) und lässt sich genauso ziehen, ändern und löschen. Weil sie nur ein Wunsch ist (`kochbeginn` in
 * bezug.js), scheitert daran kein Plan: Ist kein Platz, fehlt sie, und die Ansicht sagt es.
 *
 * `automatisch` heißt: Dauer und Personen hat niemand geändert, jede neue Rechnung passt sie an.
 */
import { portionenBasis } from '../ablaufprofil/hash';
import { anzahlBereit, bereitstellen, istMise, MISE_NAME } from './miseListe';
import { schrittImRezept, vorbereitungVon } from './vorbereitung';

const MISE_ID = 'mise';
/** Ab diesem `regelStand` (regeln.js) gehört sie zu jedem Plan. Fehlt sie dort, hat sie jemand gelöscht, und dabei bleibt es */
const SEIT_REGEL_STAND = 3;
/** Faustregel, nicht gemessen: So lange dauert es, eine Zutat oder etwas Vorbereitetes herauszustellen und abzuwiegen */
const MINUTEN_JE_ZUTAT = 0.5;
const RASTER = 5;
const MINDESTENS = 5;
const HOECHSTENS = 30;

/** @param {number} anzahl - was bereitstehen muss @param {number} personen - zu zweit dauert es halb so lange */
export const miseMinuten = (anzahl, personen) => Math.min(HOECHSTENS, Math.max(MINDESTENS, Math.ceil((anzahl * MINUTEN_JE_ZUTAT) / personen / RASTER) * RASTER));

/** So viel steht bereit, wenn vorher alles getan ist, was Vorbereitung ist; wo sie im Plan liegt, zeigt erst die Rechnung. */
function anzahlFuer(gaenge, verlinkt, profile) {
  const imMenue = new Set(gaenge.flatMap(({ gerichte }) => gerichte).map(({ rezept }) => rezept?.id));
  const alle = [...gaenge.flatMap(({ gerichte }) => gerichte), ...verlinkt].filter(({ rezept }) => profile.has(rezept?.id));
  const gerichte = [...new Map(alle.map(({ rezept, portionen }) => [rezept.id, {
    id: rezept.id, rezept, faktor: portionen / portionenBasis(rezept), serviert: imMenue.has(rezept.id), abschnitte: profile.get(rezept.id).abschnitte,
  }])).values()];
  const vorbereitung = vorbereitungVon(gerichte);
  return anzahlBereit(bereitstellen(gerichte, (schritt) => (vorbereitung.has(schrittImRezept(schritt)) ? 'davor' : 'danach')));
}

/**
 * Die Aufgaben für eine neue Rechnung, samt der Mise en Place.
 * @param {Array<object>} ereignisse - nimmMit (eigenes.js)
 * @param {object} menue
 * @param {object|null} menue.vorher - bisheriger Plan am Menü
 * @param {Array<object>} menue.gaenge - gaengeDesMenues (menuePlan.js)
 * @param {Array<object>} [menue.verlinkt] - verlinkteRezepte (menuePlan.js)
 * @param {Map<string, {abschnitte: Array<object>}>} menue.profile - Rezepte ohne Ablauf fehlen im Plan und zählen nicht
 * @param {number} menue.personen
 * @returns {Array<object>}
 */
export function mitMise(ereignisse, { vorher, gaenge, verlinkt = [], profile, personen }) {
  const seins = { minuten: miseMinuten(anzahlFuer(gaenge, verlinkt, profile), personen), personen };
  const neu = (vorher?.regelStand ?? 0) < SEIT_REGEL_STAND && !ereignisse.some((x) => x.id === MISE_ID || istMise(x));
  return [
    ...(neu ? [{ id: MISE_ID, name: MISE_NAME, unterbrechbar: true, von: null, bis: null, bezug: { lage: 'vor', abstand: 0, kochbeginn: true }, automatisch: true }] : []),
    ...ereignisse,
  ].map((x) => (x.automatisch ? { ...x, ...seins } : x));
}
