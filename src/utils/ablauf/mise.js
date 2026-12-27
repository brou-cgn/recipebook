/**
 * Mise en Place im Ablauf des Menüs (Abendplaner, Tracker docs/vorhaben/abendplaner.md): Jeder neue Plan bekommt vor dem Kochen Zeit, um
 * Zutaten und Geräte bereitzustellen. Sie ist eine Aufgabe wie die eigenen (eigenes.js) und lässt sich genauso ziehen, ändern und
 * löschen. Weil sie nur ein Wunsch ist (`kochbeginn` in bezug.js), scheitert daran kein Plan: Ist kein Platz, fehlt sie, und die
 * Ansicht sagt es.
 *
 * `automatisch` heißt: Dauer und Personen hat niemand geändert, jede neue Rechnung passt sie an.
 */

const MISE_NAME = 'Mise en Place';
const MISE_ID = 'mise';
/** Ab diesem `regelStand` (regeln.js) gehört sie zu jedem Plan. Fehlt sie dort, hat sie jemand gelöscht, und dabei bleibt es */
const SEIT_REGEL_STAND = 3;
/** Faustregel, nicht gemessen: So lange dauert es, eine Zutat herauszustellen und abzuwiegen */
const MINUTEN_JE_ZUTAT = 0.5;
const RASTER = 5;
const MINDESTENS = 5;
const HOECHSTENS = 30;

/** Ist die Aufgabe eine Mise en Place, von selbst angelegt oder von Hand? Sie heißt in allen drei Sprachen gleich. */
export const istMise = ({ name }) => String(name ?? '').trim().toLowerCase() === MISE_NAME.toLowerCase();

const istZutat = (zutat) => zutat?.type !== 'heading' && Boolean(String((typeof zutat === 'string' ? zutat : zutat?.text) ?? '').trim());
const anzahlZutaten = ({ ingredients }) => (Array.isArray(ingredients) ? ingredients.filter(istZutat).length : 0);

/** Minuten für alles, was an diesem Abend gekocht wird, zu zweit die Hälfte. @param {Array<object>} rezepte @param {number} personen */
export function miseMinuten(rezepte, personen) {
  const zutaten = rezepte.reduce((summe, rezept) => summe + anzahlZutaten(rezept), 0);
  return Math.min(HOECHSTENS, Math.max(MINDESTENS, Math.ceil((zutaten * MINUTEN_JE_ZUTAT) / personen / RASTER) * RASTER));
}

/**
 * Die Aufgaben für eine neue Rechnung, samt der Mise en Place.
 * @param {Array<object>} ereignisse - nimmMit (eigenes.js)
 * @param {object} menue
 * @param {object|null} menue.vorher - bisheriger Plan am Menü
 * @param {Array<object>} menue.gaenge - gaengeDesMenues (menuePlan.js)
 * @param {Array<object>} [menue.verlinkt] - verlinkteRezepte (menuePlan.js)
 * @param {number} menue.personen
 * @returns {Array<object>}
 */
export function mitMise(ereignisse, { vorher, gaenge, verlinkt = [], personen }) {
  const rezepte = [...gaenge.flatMap(({ gerichte }) => gerichte), ...verlinkt].filter(({ rezept }) => rezept).map(({ rezept }) => [rezept.id, rezept]);
  const seins = { minuten: miseMinuten([...new Map(rezepte).values()], personen), personen };
  const neu = (vorher?.regelStand ?? 0) < SEIT_REGEL_STAND && !ereignisse.some((x) => x.id === MISE_ID || istMise(x));
  return [
    ...(neu ? [{ id: MISE_ID, name: MISE_NAME, unterbrechbar: true, von: null, bis: null, bezug: { lage: 'vor', abstand: 0, kochbeginn: true }, automatisch: true }] : []),
    ...ereignisse,
  ].map((x) => (x.automatisch ? { ...x, ...seins } : x));
}
