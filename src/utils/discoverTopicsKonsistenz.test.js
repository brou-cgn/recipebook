/**
 * Rezepte-Regel der Themen von „Für dich entdeckt“: Der Client speichert die Regel in der Form
 * seiner normalizeRecipeRule (src/utils/discoverTopics.js), ausgewertet wird sie von der eigenen
 * Kopie in functions/fuerDichEntdecktRotation.js. Die Client-Normalisierung darf nichts verlieren,
 * was der Server auswertet: Ein neuer Filter, der nur auf einer Seite ankommt, würde im Editor
 * gesetzt, aber nie gespeichert (oder umgekehrt nie angezeigt).
 */
import { normalizeRecipeRule, hasRecipeRule, emptyRecipeRule, validateTopic } from './discoverTopics';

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
