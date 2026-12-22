/**
 * Einkaufsliste: von den Zutaten der Rezepte zu den Zeilen der Liste (Vorhaben Vorrat,
 * docs/vorhaben/vorrat.md).
 *
 * Alle vier Wege (Rezept, Menü, Liste, Event) sammeln ihre Zutaten hier. Jede Zutat bringt ihre
 * `ingredientID` mit, und jede Zeile der Liste kennt die IDs aller Zutaten, aus denen sie entstanden
 * ist. Umrechnen und Zusammenfassen arbeiten weiter allein mit dem Text (ingredientUtils.js): Die ID
 * fährt nur mit und ändert weder Mengen noch Wortlaut noch Reihenfolge.
 *
 * Zeile: `{ text, ingredientIDs }`. `null` in `ingredientIDs` steht für eine Quelle ohne ID. Wer
 * anhand der IDs etwas aussortiert, muss alle Einträge prüfen; eine Zeile mit `null` darf nie
 * verschwinden. `rezeptFehlt: true` trägt die Zeile eines Verweises auf ein Rezept, das nicht zu finden ist (gelöscht
 * oder für diese Person nicht sichtbar).
 */
import { decodeRecipeLink } from './recipeLinks';
import {
  scaleIngredient,
  isWaterIngredient,
  convertIngredientUnits,
  combineIngredientsWithSources,
} from './ingredientUtils';

/** Zeile ohne bekannte Zutat, z. B. ein Getränk aus „Einkauf & Verbrauch“ */
export function zeileOhneID(text) {
  return { text, ingredientIDs: [null] };
}

/**
 * Sammelt die Zutaten eines Rezepts für die Einkaufsliste, ohne Überschriften und Wasser.
 *
 * @param {Object} recipe
 * @param {Object} [optionen]
 * @param {number} [optionen.faktor] - Portionen im Verhältnis zum Rezept
 * @param {(text: string) => string} [optionen.skaliere] - eigene Skalierung statt `faktor`
 * @param {(link: Object) => Object[]|null} [optionen.beiVerweis] - was ein Verweis auf ein anderes Rezept
 *   beiträgt; ohne Angabe nichts. `null` heißt, das Rezept ist nicht zu finden: Dann steht sein Titel mit
 *   `rezeptFehlt` in der Liste, damit nichts still verschwindet
 * @param {boolean} [optionen.nurEingerechnete] - lässt Zutaten mit `includedInCalculation: false` weg
 * @returns {{ text: string, ingredientID: string|null, rezeptFehlt?: boolean }[]}
 */
export function sammleZutaten(recipe, {
  faktor = 1,
  skaliere = (text) => (faktor !== 1 ? scaleIngredient(text, faktor) : text),
  beiVerweis = () => [],
  nurEingerechnete = false,
} = {}) {
  const zutaten = [];
  for (const eintrag of (recipe.ingredients || [])) {
    const zutat = typeof eintrag === 'string' ? { type: 'ingredient', text: eintrag } : eintrag;
    if (zutat.type === 'heading') continue;
    if (nurEingerechnete && zutat.includedInCalculation === false) continue;
    const { text } = zutat;
    const link = decodeRecipeLink(text);
    if (link) {
      const titel = [link.quantityPrefix, link.recipeName].filter(Boolean).join(' ');
      zutaten.push(...(beiVerweis(link) || [{ text: skaliere(titel), ingredientID: null, rezeptFehlt: true }]));
    } else if (!isWaterIngredient(text)) {
      zutaten.push({ text: skaliere(text), ingredientID: zutat.ingredientID || null });
    }
  }
  return zutaten;
}

/** Zutaten unverändert als Zeilen, ohne Umrechnen und Zusammenfassen (Weg „Liste“) */
export function zeilenJeZutat(zutaten) {
  return zutaten.map(({ text, ingredientID, rezeptFehlt }) => (
    { text, ingredientIDs: [ingredientID], ...(rezeptFehlt && { rezeptFehlt }) }
  ));
}

/**
 * Rechnet Einheiten um und fasst gleiche Zutaten zusammen. Nicht gefundene Rezepte stehen unverändert am Ende: Sie sind
 * keine Zutat und sollen auch nicht als fehlende Umrechnung in der Tabelle landen.
 *
 * @param {{ text: string, ingredientID: string|null, rezeptFehlt?: boolean }[]} alleZutaten
 * @param {Object[]} conversionTable
 * @returns {{ zeilen: { text: string, ingredientIDs: (string|null)[], rezeptFehlt?: boolean }[],
 *   missing: { unit: string, ingredient: string }[] }}
 */
export function rechneZeilen(alleZutaten, conversionTable) {
  const zutaten = alleZutaten.filter(({ rezeptFehlt }) => !rezeptFehlt);
  // convertIngredientUnits liefert je Zutat genau einen Text in derselben Reihenfolge; der Index
  // führt deshalb von der fertigen Zeile zurück zur Zutat.
  const { converted, missing } = convertIngredientUnits(zutaten.map((z) => z.text), conversionTable);
  const zeilen = combineIngredientsWithSources(converted).map(({ text, sources }) => ({
    text,
    ingredientIDs: [...new Set(sources.map((index) => zutaten[index].ingredientID))],
  }));
  return { zeilen: [...zeilen, ...zeilenJeZutat(alleZutaten.filter(({ rezeptFehlt }) => rezeptFehlt))], missing };
}

/**
 * Schlüssel je Zeile, um Haken wiederzufinden: der Text, bei gleichen Zeilen (Weg „Liste“) mit Nummer davor.
 * Er hängt nicht an der Reihenfolge, damit umsortierte Rezepte die Haken nicht verschieben.
 *
 * @param {{ text: string }[]} zeilen
 * @returns {string[]} in der Reihenfolge der Zeilen, alle verschieden
 */
export function schluesselJeZeile(zeilen) {
  const anzahl = new Map();
  return zeilen.map(({ text }) => {
    const nummer = (anzahl.get(text) || 0) + 1;
    anzahl.set(text, nummer);
    return `${nummer}|${text}`;
  });
}

/**
 * Fingerabdruck einer Liste aus ihren Schlüsseln: gleich, solange dieselben Zeilen mit denselben Mengen darauf
 * stehen, egal in welcher Reihenfolge (cyrb53, 53 Bit; kein Schutz gegen Absicht, nur gegen Verwechslung).
 *
 * @param {string[]} schluessel
 * @returns {string}
 */
export function fingerabdruckVon(schluessel) {
  const text = [...schluessel].sort().join('\n');
  let h1 = 0xdeadbeef;
  let h2 = 0x41c6ce57;
  for (let i = 0; i < text.length; i += 1) {
    const zeichen = text.charCodeAt(i);
    h1 = Math.imul(h1 ^ zeichen, 2654435761);
    h2 = Math.imul(h2 ^ zeichen, 1597334677);
  }
  h1 = Math.imul(h1 ^ (h1 >>> 16), 2246822507) ^ Math.imul(h2 ^ (h2 >>> 13), 3266489909);
  h2 = Math.imul(h2 ^ (h2 >>> 16), 2246822507) ^ Math.imul(h1 ^ (h1 >>> 13), 3266489909);
  return `${schluessel.length}-${(4294967296 * (2097151 & h2) + (h1 >>> 0)).toString(36)}`;
}
