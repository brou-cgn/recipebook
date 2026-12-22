/**
 * Vorrat: Zutaten, die jemand immer da hat (Vorhaben docs/vorhaben/vorrat.md).
 *
 * Ein Vorrat ist eine Menge von `ingredientID`s, ohne Mengen und ohne Haltbarkeit. Er entscheidet nur, ob eine
 * Zeile der Einkaufsliste oben steht („kaufen“) oder unten im Abschnitt „Habe ich immer da“. Gelöscht wird nie
 * etwas: Jede Zeile steht an genau einem der beiden Orte.
 */
import { parseIngredientPartsSync } from './ingredientUtils';

/** Vorschlag beim ersten Öffnen; die Namen stehen in src/i18n/texte/vorrat.js unter `zutat_<ID>` */
export const GRUNDZUTATEN = [
  'salz', 'pfeffer', 'zucker', 'olivenoel', 'weizenmehl', 'honig', 'gemuesebruehe', 'pflanzenoel', 'backpulver',
  'vanillezucker', 'zucker_braun', 'puderzucker', 'muskat', 'lorbeerblatt', 'zimt',
];

/** Mehl und Zucker: Ab GROSSE_MENGE_G bleiben sie auf der Liste (Entscheidung des Eigentümers, 22.12.2026) */
export const NUR_KLEINE_MENGEN = new Set(['weizenmehl', 'zucker', 'zucker_braun', 'puderzucker']);
export const GROSSE_MENGE_G = 500;

const GRAMM_JE_EINHEIT = { g: 1, kg: 1000 };

/** Gewicht einer Zeile in Gramm, bei einem Bereich die obere Grenze; 0 ohne Gewichtsangabe */
function gramm(text) {
  const { amount, amountMax, unit } = parseIngredientPartsSync(text);
  const jeEinheit = GRAMM_JE_EINHEIT[(unit || '').toLowerCase()] || 0;
  return (amountMax ?? amount ?? 0) * jeEinheit;
}

/**
 * Sagt für jede Zeile der Einkaufsliste, wohin sie gehört.
 *
 * - 'da': Alle Zutaten, aus denen die Zeile entstanden ist, gehören zum Vorrat.
 * - 'gross': Gehört zum Vorrat, die Liste braucht davon aber zusammen mindestens 500 g (nur Mehl und Zucker).
 * - 'kaufen': alles andere, auch jede Zeile mit einer Zutat ohne ID. Ohne ID weiß niemand sicher, was es ist.
 *
 * @param {{ text: string, ingredientIDs: (string|null)[] }[]} zeilen
 * @param {string[]} vorrat - IDs der Zutaten
 * @returns {('da'|'gross'|'kaufen')[]} in der Reihenfolge der Zeilen
 */
export function ordneNachVorrat(zeilen, vorrat) {
  const imVorrat = new Set(vorrat);
  const grammJeZutat = new Map();
  zeilen.forEach(({ text, ingredientIDs }) => {
    ingredientIDs.filter((id) => NUR_KLEINE_MENGEN.has(id)).forEach((id) => {
      grammJeZutat.set(id, (grammJeZutat.get(id) || 0) + gramm(text));
    });
  });
  return zeilen.map(({ ingredientIDs }) => {
    if (ingredientIDs.length === 0 || !ingredientIDs.every((id) => id !== null && imVorrat.has(id))) return 'kaufen';
    return ingredientIDs.some((id) => (grammJeZutat.get(id) || 0) >= GROSSE_MENGE_G) ? 'gross' : 'da';
  });
}
