/**
 * Begriffe für die Erkennung von Zutaten: Einheiten, Adjektive und Wörter, die beim Zuordnen nicht
 * zählen. Gepflegt werden sie im Küchenbetrieb.
 *
 * - settings/standardIngredientTerms: Standard-Einheiten und -Adjektive (nur gelesen)
 * - commonTerms/ignoredTerms, commonAdjectives, commonUnits: Begriffe, dazu ihre normalisierte Form
 *   (normalizeNutritionReferenceId), mit der ingredientIdMatching.js Zutaten vergleicht
 */
import { doc, getDoc, serverTimestamp, setDoc } from 'firebase/firestore';
import { db } from '../firebase';
import { normalizeNutritionReferenceId } from './nutritionReferenceUtils';

export const DEFAULT_STANDARD_INGREDIENT_UNITS = [
  'g', 'kg', 'ml', 'l', 'Esslöffel', 'Teelöffel', 'Prise', 'Prisen',
  'Tasse', 'Tassen', 'Becher', 'Stück', 'Bund', 'Dose', 'Dosen', 'cl',
  'Pfund', 'Liter', 'Päckchen', 'Packung', 'Packungen', 'Beutel',
  'Glas', 'Gläser', 'Flasche', 'Flaschen', 'Würfel', 'Zehe', 'Zehen',
  'Knolle', 'Knollen', 'Scheibe', 'Scheiben', 'Zweig', 'Zweige',
  'Blatt', 'Blätter', 'Stiel', 'Stiele', 'Messerspitze', 'Handvoll',
  'Schuss', 'Spritzer', 'EL', 'TL', 'Bd', 'Pck', 'Pk',
];

export const DEFAULT_STANDARD_INGREDIENT_ADJECTIVES = [
  'warm', 'warme', 'warmer', 'warmes', 'warmen',
  'kalt', 'kalte', 'kalter', 'kaltes', 'kalten',
  'heiß', 'heiße', 'heißer', 'heißes', 'heißen',
  'eiskalt', 'eiskalte', 'eiskalter', 'eiskaltes', 'eiskalten',
  'kühl', 'kühle', 'kühler', 'kühles', 'kühlen',
  'lauwarm', 'lauwarme', 'lauwarmer', 'lauwarmes', 'lauwarmen',
  'reif', 'reife', 'reifer', 'reifes', 'reifen',
  'unreif', 'unreife', 'unreifer', 'unreifes', 'unreifen',
  'frisch', 'frische', 'frischer', 'frisches', 'frischen',
  'trocken', 'trockene', 'trockener', 'trockenes', 'trockenen',
  'getrocknet', 'getrocknete', 'getrockneter', 'getrocknetes', 'getrockneten',
  'groß', 'große', 'großer', 'großes', 'großen',
  'klein', 'kleine', 'kleiner', 'kleines', 'kleinen',
  'mittel', 'mittlere', 'mittlerer', 'mittleres', 'mittleren',
  'ganz', 'ganze', 'ganzer', 'ganzes', 'ganzen',
  'halb', 'halbe', 'halber', 'halbes', 'halben',
  'fest', 'feste', 'fester', 'festes', 'festen',
  'weich', 'weiche', 'weicher', 'weiches', 'weichen',
  'hart', 'harte', 'harter', 'hartes', 'harten',
];

export const COMMON_ADJECTIVE_GROUPS = ['temperature', 'state', 'sizing', 'protected'];

export const DEFAULT_COMMON_ADJECTIVES = {
  temperature: [
    'warm', 'warme', 'warmer', 'warmes', 'warmen',
    'kalt', 'kalte', 'kalter', 'kaltes', 'kalten',
    'heiß', 'heiße', 'heißer', 'heißes', 'heißen',
    'eiskalt', 'eiskalte', 'eiskalter', 'eiskaltes', 'eiskalten',
    'kühl', 'kühle', 'kühler', 'kühles', 'kühlen',
    'lauwarm', 'lauwarme', 'lauwarmer', 'lauwarmes', 'lauwarmen',
  ],
  state: [
    'reif', 'reife', 'reifer', 'reifes', 'reifen',
    'unreif', 'unreife', 'unreifer', 'unreifes', 'unreifen',
    'frisch', 'frische', 'frischer', 'frisches', 'frischen',
    'trocken', 'trockene', 'trockener', 'trockenes', 'trockenen',
    'getrocknet', 'getrocknete', 'getrockneter', 'getrocknetes', 'getrockneten',
    'ganz', 'ganze', 'ganzer', 'ganzes', 'ganzen',
    'halb', 'halbe', 'halber', 'halbes', 'halben',
    'fest', 'feste', 'fester', 'festes', 'festen',
    'weich', 'weiche', 'weicher', 'weiches', 'weichen',
    'hart', 'harte', 'harter', 'hartes', 'harten',
  ],
  sizing: [
    'groß', 'große', 'großer', 'großes', 'großen',
    'klein', 'kleine', 'kleiner', 'kleines', 'kleinen',
    'mittel', 'mittlere', 'mittlerer', 'mittleres', 'mittleren',
  ],
  protected: [
    'weiß', 'weiße', 'weißer', 'weißes',
  ],
};

export const COMMON_UNIT_GROUPS = ['volume', 'kitchenSize', 'weight', 'dimension'];

export const DEFAULT_COMMON_UNITS = {
  volume: ['ml', 'l', 'dl', 'cl'],
  kitchenSize: [
    'Esslöffel', 'Teelöffel', 'Tasse', 'Tassen', 'Becher',
    'Prise', 'Prisen', 'Messerspitze', 'Schuss', 'Spritzer',
    'Handvoll', 'Glas', 'Gläser',
  ],
  weight: ['g', 'kg', 'mg', 'Pfund'],
  dimension: ['cm', 'mm'],
};

const DEFAULT_IGNORED_TERMS = ['optional', 'ggf', 'gegebenenfalls'];

/** Getrimmte Begriffe ohne leere und doppelte (Groß-/Kleinschreibung zählt nicht). */
function bereinigteBegriffe(begriffe) {
  if (!Array.isArray(begriffe)) return [];
  const gesehen = new Set();
  return begriffe.map((begriff) => String(begriff || '').trim()).filter((begriff) => {
    const klein = begriff.toLowerCase();
    if (!begriff || gesehen.has(klein)) return false;
    gesehen.add(klein);
    return true;
  });
}

const normalisierteBegriffe = (begriffe) => [...new Set(begriffe.map(normalizeNutritionReferenceId).filter(Boolean))];

/** Gespeicherte Begriffe, bereinigt; fehlen sie, eine Kopie der Vorgabe. */
const begriffeOder = (gespeichert, vorgabe) => (Array.isArray(gespeichert) ? bereinigteBegriffe(gespeichert) : [...vorgabe]);

/** Daten des Dokuments, {} wenn es fehlt oder sich nicht lesen lässt (dann gelten die Vorgaben). */
async function leseDokument(...pfad) {
  try {
    const snapshot = await getDoc(doc(db, ...pfad));
    return (snapshot.exists() && snapshot.data()) || {};
  } catch (error) {
    console.error(`Error loading ${pfad.join('/')}:`, error);
    return {};
  }
}

const schreibeBegriffe = (id, daten, userId) => setDoc(doc(db, 'commonTerms', id), {
  ...daten, updatedAt: serverTimestamp(), updatedBy: userId || null,
});

/** Name des Feldes mit der normalisierten Form: temperature → normalizedTemperature. */
const normalisiertesFeld = (gruppe) => `normalized${gruppe[0].toUpperCase()}${gruppe.slice(1)}`;

async function leseGruppen(id, gruppen, vorgaben) {
  const daten = await leseDokument('commonTerms', id);
  return Object.fromEntries(gruppen.map((gruppe) => [gruppe, begriffeOder(daten[gruppe], vorgaben[gruppe])]));
}

function schreibeGruppen(id, gruppen, werte, userId) {
  const daten = {};
  gruppen.forEach((gruppe) => {
    daten[gruppe] = bereinigteBegriffe(werte?.[gruppe]);
    daten[normalisiertesFeld(gruppe)] = normalisierteBegriffe(daten[gruppe]);
  });
  return schreibeBegriffe(id, daten, userId);
}

/** @returns {Promise<{standardUnits: string[], standardAdjectives: string[]}>} */
export async function getStandardIngredientTerms() {
  const daten = await leseDokument('settings', 'standardIngredientTerms');
  return {
    standardUnits: begriffeOder(daten.standardUnits, DEFAULT_STANDARD_INGREDIENT_UNITS),
    standardAdjectives: begriffeOder(daten.standardAdjectives, DEFAULT_STANDARD_INGREDIENT_ADJECTIVES),
  };
}

/** @returns {Promise<string[]>} Wörter, die beim Zuordnen einer Zutat nicht zählen („optional“) */
export const getIgnoredTerms = async () => begriffeOder((await leseDokument('commonTerms', 'ignoredTerms')).terms, DEFAULT_IGNORED_TERMS);

/**
 * @param {string[]} terms
 * @param {string} [userId] - wer sie ändert
 * @returns {Promise<void>}
 */
export function saveIgnoredTerms(terms, userId) {
  const begriffe = bereinigteBegriffe(terms);
  return schreibeBegriffe('ignoredTerms', { terms: begriffe, normalizedTerms: normalisierteBegriffe(begriffe) }, userId);
}

/** @returns {Promise<Object<string, string[]>>} Adjektive je Gruppe aus COMMON_ADJECTIVE_GROUPS */
export const getCommonAdjectives = () => leseGruppen('commonAdjectives', COMMON_ADJECTIVE_GROUPS, DEFAULT_COMMON_ADJECTIVES);

/**
 * @param {Object<string, string[]>} groups
 * @param {string} [userId] - wer sie ändert
 * @returns {Promise<void>}
 */
export const saveCommonAdjectives = (groups, userId) => schreibeGruppen('commonAdjectives', COMMON_ADJECTIVE_GROUPS, groups, userId);

/** @returns {Promise<Object<string, string[]>>} Einheiten je Gruppe aus COMMON_UNIT_GROUPS */
export const getCommonUnits = () => leseGruppen('commonUnits', COMMON_UNIT_GROUPS, DEFAULT_COMMON_UNITS);

/**
 * @param {Object<string, string[]>} groups
 * @param {string} [userId] - wer sie ändert
 * @returns {Promise<void>}
 */
export const saveCommonUnits = (groups, userId) => schreibeGruppen('commonUnits', COMMON_UNIT_GROUPS, groups, userId);
