/**
 * Rezepte-Regel der Themen von „Für dich entdeckt“: Der Client speichert die Regel in der Form
 * seiner normalizeRecipeRule (src/utils/discoverTopics.js), ausgewertet wird sie von der eigenen
 * Kopie in functions/fuerDichEntdecktRotation.js. Die Client-Normalisierung darf nichts verlieren,
 * was der Server auswertet: Ein neuer Filter, der nur auf einer Seite ankommt, würde im Editor
 * gesetzt, aber nie gespeichert (oder umgekehrt nie angezeigt).
 */
import { normalizeRecipeRule, hasRecipeRule, emptyRecipeRule, validateTopic } from './discoverTopics';
import { hasHauptsaisonIngredient } from './recipeSortIndex';
import { HAUPTKOMPONENTEN, ZUBEREITUNGEN } from './weinbegleitung/profilSchema';
import { HAUPTKOMPONENTE_TEXT, ZUBEREITUNG_TEXT } from './weinbegleitung/profilTexte';

const server = require('../../functions/fuerDichEntdecktRotation');

const REGELN = [
  {},
  emptyRecipeRule(),
  { ingredientIds: { include: ['Spargel', ' spargel '], exclude: 'Tomate' } },
  { mealCategories: { include: ['Hauptspeisen', 'Salate'], exclude: ['Pizzen'] } },
  { cuisines: { include: ['Küche'] } },
  { cookingTime: { max: 20 } },
  { cookingTime: { min: '10', max: '30.9' } },
  { cookingTime: { min: -5 } },
  { cookingTime: { min: 'schnell' } },
  { ingredientCount: { min: 0, max: 5 } },
  { titleContains: { include: [' Zitron ', 'zitron', 'LIMON', ''], exclude: ['Kuchen'] } },
  { ownPhoto: true },
  { ownPhoto: 'ja' },
  { created: { minDays: 1095 } },
  { lastCooked: { minDays: 365, maxDays: 365 }, dateScope: 'own' },
  { created: { maxDays: 30 }, lastCooked: { minDays: 0 }, dateMode: 'any', scopes: ['followed', 'own'] },
  { lastCooked: { includeNever: true } },
  { lastCooked: { includeNever: 'ja' } },
  { lastCooked: { minDays: 365, includeNever: true }, scopes: ['own'] },
  { created: { minDays: 1095 }, lastCooked: { includeNever: true }, dateMode: 'any' },
  { lastCooked: { includeNever: true }, scopes: ['followed'] },
  { inSeason: true },
  { inSeason: 'ja' },
  { inSeason: true, mealCategories: { exclude: ['Desserts'] }, cookingTime: { max: 30 } },
  { tasteProfile: { minSpice: 2 } },
  { tasteProfile: { minSpice: '3' } },
  { tasteProfile: { minSpice: 0 } },
  { tasteProfile: { minSpice: 4 } },
  { tasteProfile: { minSpice: 1.5 } },
  { tasteProfile: { mainIngredient: { include: ['gefluegel', ' Gefluegel '], exclude: 'fisch_fett' } } },
  { tasteProfile: { preparation: { exclude: ['roh', ''] } }, mealCategories: { include: ['Hauptspeisen'] } },
  { tasteProfile: { mainIngredient: { include: ['rind_lamm'] }, preparation: { include: ['geschmort'] }, minSpice: 1 } },
  { tasteProfile: 'scharf' },
  {
    ingredientIds: { include: ['Zitrone'] }, mealCategories: { exclude: ['Drinks'] }, cuisines: { include: ['Italienisch'] },
    cookingTime: { min: 0, max: 20 }, ingredientCount: { max: 5 }, titleContains: { include: ['zitron'] },
    ownPhoto: true, created: { minDays: 1 }, lastCooked: { maxDays: 400 }, scopes: ['own'],
  },
];

const keysDeep = (value, prefix = '') => (value && typeof value === 'object' && !Array.isArray(value) ?
  Object.keys(value).flatMap((key) => [`${prefix}${key}`, ...keysDeep(value[key], `${prefix}${key}.`)]) : []);

describe('Rezepte-Regel: Client und Server', () => {
  test('the client keeps every field the server normalizes, and no other', () => {
    expect(keysDeep(normalizeRecipeRule({})).sort()).toEqual(keysDeep(server.normalizeRecipeRule({})).sort());
    expect(keysDeep(emptyRecipeRule()).sort()).toEqual(keysDeep(server.normalizeRecipeRule({})).sort());
  });

  test.each(REGELN.map((regel) => [JSON.stringify(regel), regel]))(
    'saved through the client the server reads the same rule: %s',
    (_name, regel) => {
      const gespeichert = normalizeRecipeRule(regel);
      expect(server.normalizeRecipeRule(gespeichert)).toEqual(server.normalizeRecipeRule(regel));
      expect(server.ruleKey(gespeichert)).toBe(server.ruleKey(regel));
      expect(server.hasRecipeRule(gespeichert)).toBe(server.hasRecipeRule(regel));
    }
  );

  test.each(REGELN.map((regel) => [JSON.stringify(regel), regel]))(
    'a rule the client lets through is a rule for the server, too: %s',
    (_name, regel) => {
      // Invalid numbers (negative, not a number) never reach Firestore: validateTopic stops them.
      if (validateTopic({ rubrik: 'R', beschreibung: 'B', recipeRule: regel })) return;
      expect(hasRecipeRule(regel)).toBe(server.hasRecipeRule(regel));
    }
  );

  test('invalid numbers are stopped by the client', () => {
    for (const regel of [{ cookingTime: { min: -5 } }, { cookingTime: { min: 'schnell' } }, { ingredientCount: { max: -1 } }]) {
      expect(validateTopic({ rubrik: 'R', beschreibung: 'B', recipeRule: regel })).not.toBe('');
    }
  });
});

describe('Geschmacksprofil: Auswahl im Editor', () => {
  const weinprofil = require('../../functions/shared/weinprofil');

  test('offers exactly the values the server accepts, each with a German name', () => {
    expect(HAUPTKOMPONENTEN).toEqual(weinprofil.HAUPTKOMPONENTEN);
    expect(ZUBEREITUNGEN).toEqual(weinprofil.ZUBEREITUNGEN);
    expect(Object.keys(HAUPTKOMPONENTE_TEXT).sort()).toEqual([...HAUPTKOMPONENTEN].sort());
    expect(Object.keys(ZUBEREITUNG_TEXT).sort()).toEqual([...ZUBEREITUNGEN].sort());
  });
});

describe('„In Saison": dieselbe Definition wie „Saisonale Rezepte" auf der Startseite', () => {
  const entries = [
    { id: 'e1', name: 'Spargel', mainSeasonMonths: [4, 5, 6], secondarySeasonMonths: [3, 7] },
    { id: 'e2', name: 'kürbis ', mainSeasonMonths: [9, 10, 11], isActive: true },
    { id: 'e3', name: 'Erdbeere', mainSeasonMonths: [5, 6], isActive: false },
    { id: 'e4', name: 'Grünkohl', mainSeasonMonths: [11, 12, 1, 2], seasonScore: 20 },
  ];
  const rows = [
    { ingredientID: 'Spargel weiß', seasonRelevant: true, seasonalFamily: 'Spargel' },
    { ingredientID: 'Hokkaido', seasonRelevant: true, seasonalFamily: 'Kürbis' },
    { ingredientID: 'Butternut', seasonRelevant: false, seasonalFamily: 'Kürbis' },
    { ingredientID: 'Erdbeere', seasonRelevant: true, seasonalFamily: 'Erdbeere' },
    { ingredientID: 'Grünkohl', seasonRelevant: true, seasonalFamily: 'grünkohl' },
    { ingredientID: 'Salz', seasonRelevant: true, seasonalFamily: '' },
    { ingredientID: ' Lauch ', seasonRelevant: true, seasonalFamily: 'Spargel' },
  ];
  const zutat = (ingredientID, text = 'x') => ({ type: 'ingredient', text, ingredientID });
  const rezepte = [
    { ingredients: [zutat('Spargel weiß'), zutat('Salz')] },
    { ingredients: [zutat('Hokkaido')] },
    { ingredients: [zutat('Butternut')] },
    { ingredients: [zutat('Erdbeere')] },
    { ingredients: [zutat('Grünkohl')] },
    { ingredients: [zutat('Lauch')] },
    { ingredients: [zutat('Hokkaido', '')] },
    { ingredients: [{ type: 'heading', text: 'Kürbis', ingredientID: 'Hokkaido' }] },
    { ingredients: [{ text: 'Hokkaido', ingredientID: 'Hokkaido' }] },
    { ingredients: ['Hokkaido'] },
    { zutaten: [zutat('Spargel weiß')] },
    { ingredients: [] },
    {},
  ];

  test.each([1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12])('Monat %i', (month) => {
    // what the nightly search reads: this month's entries and the season-relevant rows only
    const gelesen = server.seasonIngredientIdsOf(
      entries.filter((e) => e.mainSeasonMonths.includes(month)), month, rows.filter((r) => r.seasonRelevant === true));
    const alle = server.seasonIngredientIdsOf(entries, month, rows);
    rezepte.forEach((rezept) => {
      const startseite = hasHauptsaisonIngredient(rezept, entries, month, rows);
      expect([JSON.stringify(rezept), server.isInSeason(rezept, gelesen)]).toEqual([JSON.stringify(rezept), startseite]);
      expect(server.isInSeason(rezept, alle)).toBe(startseite);
    });
  });
});
