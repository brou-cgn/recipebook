import {
  isValidMonthDay, toMonthDay, formatMonthDay, formatPeriod, validateTopic, sortTopics,
  normalizeRecipeRule, formatRecipeRule, toggleScope, getDiscoverTopicImage,
  hasRecipeRule, countRuleCriteria, emptyRecipeRule, mainIngredientText, preparationText,
} from './discoverTopics';
import { getDoc } from 'firebase/firestore';

jest.mock('../firebase', () => ({ db: {} }));
jest.mock('firebase/firestore', () => ({
  collection: jest.fn(), doc: jest.fn(), addDoc: jest.fn(), setDoc: jest.fn(),
  deleteDoc: jest.fn(), getDoc: jest.fn(), onSnapshot: jest.fn(), serverTimestamp: jest.fn(),
}));

describe('discoverTopics', () => {
  test('month-day validation accepts 29 Feb but not 30 Feb or month 13', () => {
    expect(isValidMonthDay('02-29')).toBe(true);
    expect(isValidMonthDay('02-30')).toBe(false);
    expect(isValidMonthDay('13-01')).toBe(false);
    expect(isValidMonthDay('')).toBe(false);
  });

  test('toMonthDay pads and formatMonthDay is German', () => {
    expect(toMonthDay(9, 5)).toBe('09-05');
    expect(formatMonthDay('10-15')).toBe('15. Oktober');
    expect(formatMonthDay('nope')).toBe('');
  });

  test('formatPeriod', () => {
    expect(formatPeriod({})).toBe('Ganzjährig');
    expect(formatPeriod({ periodStart: '09-15', periodEnd: '11-30' })).toBe('15. September – 30. November');
    expect(formatPeriod({ periodStart: '09-15' })).toBe('Unvollständig');
  });

  test('validateTopic', () => {
    const ok = { rubrik: 'Saison', beschreibung: 'Kürbis-Zeit', periodStart: '', periodEnd: '' };
    expect(validateTopic(ok)).toBe('');
    expect(validateTopic({ ...ok, rubrik: ' ' })).toMatch(/Rubrik/);
    expect(validateTopic({ ...ok, beschreibung: '' })).toMatch(/Beschreibung/);
    expect(validateTopic({ ...ok, periodStart: '09-15' })).toMatch(/Beginn und Ende/);
    expect(validateTopic({ ...ok, periodStart: '09-15', periodEnd: '02-30' })).toMatch(/ungültig/);
    expect(validateTopic({ ...ok, periodStart: '12-15', periodEnd: '01-06' })).toBe('');
  });

  test('sortTopics orders by period start, all-year last', () => {
    const sorted = sortTopics([
      { id: 'a', rubrik: 'Immer' },
      { id: 'b', rubrik: 'Herbst', periodStart: '09-15' },
      { id: 'c', rubrik: 'Frühling', periodStart: '03-01' },
    ]);
    expect(sorted.map((t) => t.id)).toEqual(['c', 'b', 'a']);
  });

  test('scopes default to all, migrate dateScope and show only with a date condition', () => {
    expect(normalizeRecipeRule({}).scopes).toEqual(['all']);
    expect(normalizeRecipeRule({ dateScope: 'own' }).scopes).toEqual(['own']);
    expect(normalizeRecipeRule({ dateScope: 'x' }).scopes).toEqual(['all']);
    expect(normalizeRecipeRule({ scopes: ['followed', 'own', 'x'] }).scopes).toEqual(['own', 'followed']);
    expect(normalizeRecipeRule({ scopes: ['all', 'own'] }).scopes).toEqual(['own']);
    expect(formatRecipeRule({ lastCooked: { minDays: 365, maxDays: 365 }, dateScope: 'own' }))
      .toBe('gekocht vor genau 365 Tagen (eigene)');
    expect(formatRecipeRule({ lastCooked: { minDays: 0, maxDays: 30 }, scopes: ['own', 'followed'] }))
      .toBe('gekocht vor 0–30 Tagen (eigene + Gefolgte)');
    expect(formatRecipeRule({ cuisines: { include: ['Thai'] }, scopes: ['followed'] })).toBe('Küche: Thai');
  });

  test('toggleScope: all is exclusive, own and followed combine, empty falls back to all', () => {
    expect(toggleScope(['all'], 'followed')).toEqual(['followed']);
    expect(toggleScope(['followed'], 'own')).toEqual(['own', 'followed']);
    expect(toggleScope(['own', 'followed'], 'own')).toEqual(['followed']);
    expect(toggleScope(['followed'], 'followed')).toEqual(['all']);
    expect(toggleScope(['own'], 'all')).toEqual(['all']);
  });

  describe('Filter Kochdauer, Anzahl Zutaten, Titel enthält, eigenes Foto', () => {
    const ok = { rubrik: 'Saison', beschreibung: 'Kürbis-Zeit' };

    test('normalize: defaults like emptyRecipeRule, numbers or null, trimmed title parts', () => {
      const r = normalizeRecipeRule({});
      expect(r).toEqual(emptyRecipeRule());
      const n = normalizeRecipeRule({
        cookingTime: { min: '10', max: '' }, ingredientCount: { max: 5.8 },
        titleContains: { include: [' zitron ', 'zitron', ''], exclude: ['Kuchen'] }, ownPhoto: 'ja',
      });
      expect(n.cookingTime).toEqual({ min: 10, max: null });
      expect(n.ingredientCount).toEqual({ min: null, max: 5 });
      expect(n.titleContains).toEqual({ include: ['zitron'], exclude: ['Kuchen'] });
      expect(n.ownPhoto).toBe(false);
      expect(normalizeRecipeRule({ ownPhoto: true }).ownPhoto).toBe(true);
    });

    test('hasRecipeRule knows every new filter', () => {
      expect(hasRecipeRule({ cookingTime: { max: 20 } })).toBe(true);
      expect(hasRecipeRule({ cookingTime: { min: 0 } })).toBe(true);
      expect(hasRecipeRule({ ingredientCount: { min: 1 } })).toBe(true);
      expect(hasRecipeRule({ titleContains: { exclude: ['kuchen'] } })).toBe(true);
      expect(hasRecipeRule({ ownPhoto: true })).toBe(true);
      expect(hasRecipeRule({ cookingTime: { min: '' }, titleContains: { include: [' '] }, ownPhoto: false })).toBe(false);
    });

    test('summary per filter', () => {
      expect(formatRecipeRule({ cookingTime: { max: 20 } })).toBe('höchstens 20 Min.');
      expect(formatRecipeRule({ cookingTime: { min: 30 } })).toBe('mind. 30 Min.');
      expect(formatRecipeRule({ cookingTime: { min: 10, max: 30 } })).toBe('10–30 Min.');
      expect(formatRecipeRule({ cookingTime: { min: 30, max: 30 } })).toBe('genau 30 Min.');
      expect(formatRecipeRule({ ingredientCount: { max: 5 } })).toBe('höchstens 5 Zutaten');
      expect(formatRecipeRule({ ingredientCount: { min: 1 } })).toBe('mind. 1 Zutat');
      expect(formatRecipeRule({ titleContains: { include: ['zitron', 'limon'] } })).toBe('Titel: zitron / limon');
      expect(formatRecipeRule({ titleContains: { exclude: ['kuchen'] } })).toBe('Titel nicht: kuchen');
      expect(formatRecipeRule({ ownPhoto: true })).toBe('eigenes Foto');
      expect(formatRecipeRule({
        mealCategories: { exclude: ['Drinks'] }, ownPhoto: true, created: { minDays: 1095 },
      })).toBe('Kategorie nicht: Drinks · eigenes Foto · erstellt vor mind. 1095 Tagen');
    });

    test('validateTopic: whole numbers from 0, min not above max', () => {
      expect(validateTopic({ ...ok, recipeRule: { cookingTime: { min: 0, max: 20 } } })).toBe('');
      expect(validateTopic({ ...ok, recipeRule: { cookingTime: { min: -1 } } }))
        .toBe('Kochdauer: Minuten müssen eine Zahl ab 0 sein.');
      expect(validateTopic({ ...ok, recipeRule: { cookingTime: { max: 'x' } } })).toMatch(/Kochdauer/);
      expect(validateTopic({ ...ok, recipeRule: { cookingTime: { min: 30, max: 20 } } })).toMatch(/Kochdauer: „Mindestens"/);
      expect(validateTopic({ ...ok, recipeRule: { ingredientCount: { min: -2 } } }))
        .toBe('Anzahl Zutaten: die Anzahl muss eine Zahl ab 0 sein.');
      expect(validateTopic({ ...ok, recipeRule: { ingredientCount: { min: 8, max: 5 } } })).toMatch(/Anzahl Zutaten/);
      expect(validateTopic({ ...ok, recipeRule: { ingredientCount: { min: 5, max: 5 } } })).toBe('');
      // the old messages stay as they were
      expect(validateTopic({ ...ok, recipeRule: { created: { minDays: -1 } } }))
        .toBe('Erstellt am: Tage müssen eine Zahl ab 0 sein.');
    });

    test('countRuleCriteria per editor group', () => {
      expect(countRuleCriteria({})).toEqual({ inhalt: 0, merkmale: 0, zeit: 0 });
      expect(countRuleCriteria({
        ingredientIds: { include: ['Spargel'] }, titleContains: { exclude: ['kuchen'] },
        cookingTime: { max: 20 }, ownPhoto: true, lastCooked: { minDays: 365 }, scopes: ['own'],
      })).toEqual({ inhalt: 2, merkmale: 2, zeit: 1 });
    });
  });

  describe('Filter „nie gekocht" (Zuletzt gekocht)', () => {
    const ok = { rubrik: 'Saison', beschreibung: 'Kürbis-Zeit' };

    test('normalize and hasRecipeRule', () => {
      expect(normalizeRecipeRule({}).lastCooked).toEqual({ minDays: null, maxDays: null, includeNever: false });
      expect(normalizeRecipeRule({ lastCooked: { includeNever: 'ja' } }).lastCooked.includeNever).toBe(false);
      expect(normalizeRecipeRule({ lastCooked: { minDays: '365', includeNever: true } }).lastCooked)
        .toEqual({ minDays: 365, maxDays: null, includeNever: true });
      expect(hasRecipeRule({ lastCooked: { includeNever: true } })).toBe(true);
      expect(hasRecipeRule({ lastCooked: { includeNever: false } })).toBe(false);
    });

    test('summary: "nie gekocht" alone, "oder nie" with days, scope and Erstellt', () => {
      expect(formatRecipeRule({ lastCooked: { includeNever: true } })).toBe('nie gekocht');
      expect(formatRecipeRule({ lastCooked: { minDays: 365, includeNever: true } }))
        .toBe('gekocht vor mind. 365 Tagen oder nie');
      expect(formatRecipeRule({ lastCooked: { includeNever: true }, scopes: ['own'] })).toBe('nie gekocht (eigene)');
      expect(formatRecipeRule({ created: { minDays: 1095 }, lastCooked: { includeNever: true }, dateMode: 'any' }))
        .toBe('erstellt vor mind. 1095 Tagen oder nie gekocht');
      // without the checkbox as before
      expect(formatRecipeRule({ lastCooked: { minDays: 365 } })).toBe('gekocht vor mind. 365 Tagen');
    });

    test('validateTopic: not with "Gefolgte"; with "aller Nutzer" or "eigene" fine', () => {
      expect(validateTopic({ ...ok, recipeRule: { lastCooked: { includeNever: true } } })).toBe('');
      expect(validateTopic({ ...ok, recipeRule: { lastCooked: { includeNever: true }, scopes: ['own'] } })).toBe('');
      const message = '„Nie gekochte einschließen" lässt sich nicht mit „Aktionen der Gefolgten" kombinieren.';
      expect(validateTopic({ ...ok, recipeRule: { lastCooked: { includeNever: true }, scopes: ['followed'] } }))
        .toBe(message);
      expect(validateTopic({ ...ok, recipeRule: { lastCooked: { minDays: 30, includeNever: true }, scopes: ['own', 'followed'] } }))
        .toBe(message);
      // Gefolgte without the checkbox stays allowed
      expect(validateTopic({ ...ok, recipeRule: { lastCooked: { minDays: 30 }, scopes: ['followed'] } })).toBe('');
    });

    test('countRuleCriteria counts "nie gekocht" as the Zuletzt-gekocht criterion', () => {
      expect(countRuleCriteria({ lastCooked: { includeNever: true } })).toEqual({ inhalt: 0, merkmale: 0, zeit: 1 });
      expect(countRuleCriteria({ lastCooked: { minDays: 30, includeNever: true }, created: { minDays: 1 } }))
        .toEqual({ inhalt: 0, merkmale: 0, zeit: 2 });
    });
  });

  describe('Filter „In Saison"', () => {
    test('normalize, hasRecipeRule, count and summary', () => {
      expect(normalizeRecipeRule({}).inSeason).toBe(false);
      expect(normalizeRecipeRule({ inSeason: 'ja' }).inSeason).toBe(false);
      expect(normalizeRecipeRule({ inSeason: true }).inSeason).toBe(true);
      expect(hasRecipeRule({ inSeason: true })).toBe(true);
      expect(hasRecipeRule({ inSeason: false })).toBe(false);
      expect(countRuleCriteria({ inSeason: true, ownPhoto: true })).toEqual({ inhalt: 0, merkmale: 2, zeit: 0 });
      expect(formatRecipeRule({ inSeason: true })).toBe('in Saison');
      expect(formatRecipeRule({ mealCategories: { exclude: ['Desserts'] }, ownPhoto: true, inSeason: true }))
        .toBe('Kategorie nicht: Desserts · eigenes Foto · in Saison');
    });
  });

  describe('Filter „Geschmacksprofil"', () => {
    test('normalize keeps the profile values and only spice levels 1 to 3', () => {
      expect(normalizeRecipeRule({}).tasteProfile).toEqual({
        mainIngredient: { include: [], exclude: [] }, preparation: { include: [], exclude: [] }, minSpice: null,
      });
      expect(normalizeRecipeRule({ tasteProfile: {
        mainIngredient: { include: [' gefluegel ', 'gefluegel', ''], exclude: 'fisch_fett' },
        preparation: { include: ['geschmort'] }, minSpice: '2',
      } }).tasteProfile).toEqual({
        mainIngredient: { include: ['gefluegel'], exclude: ['fisch_fett'] },
        preparation: { include: ['geschmort'], exclude: [] }, minSpice: 2,
      });
      for (const minSpice of [0, 4, 1.5, '', true, 'x', null, -1]) {
        expect(normalizeRecipeRule({ tasteProfile: { minSpice } }).tasteProfile.minSpice).toBeNull();
      }
      expect(normalizeRecipeRule({ tasteProfile: { minSpice: 3 } }).tasteProfile.minSpice).toBe(3);
    });

    test('hasRecipeRule and countRuleCriteria count each of the three criteria', () => {
      expect(hasRecipeRule({ tasteProfile: { minSpice: 2 } })).toBe(true);
      expect(hasRecipeRule({ tasteProfile: { mainIngredient: { exclude: ['dessert_schoko'] } } })).toBe(true);
      expect(hasRecipeRule({ tasteProfile: { preparation: { include: ['roh'] } } })).toBe(true);
      expect(hasRecipeRule({ tasteProfile: { minSpice: 0 } })).toBe(false);
      expect(hasRecipeRule({ tasteProfile: {} })).toBe(false);
      expect(countRuleCriteria({
        tasteProfile: { mainIngredient: { include: ['gefluegel'] }, preparation: { exclude: ['roh'] }, minSpice: 1 },
        inSeason: true,
      })).toEqual({ inhalt: 0, merkmale: 4, zeit: 0 });
    });

    test('the summary shows the German names', () => {
      expect(formatRecipeRule({ tasteProfile: { minSpice: 2 } })).toBe('Schärfe ab 2');
      expect(formatRecipeRule({ tasteProfile: {
        mainIngredient: { include: ['gefluegel', 'fisch_fett'], exclude: ['dessert_schoko'] },
        preparation: { include: ['geschmort'], exclude: ['frittiert'] }, minSpice: 1,
      } })).toBe('Hauptzutat: Geflügel / Fisch, fett · Hauptzutat nicht: Dessert mit Schokolade · '
        + 'Zubereitung: geschmort · Zubereitung nicht: frittiert · Schärfe ab 1');
      // an unknown value (e.g. from a newer schema) stays readable
      expect(formatRecipeRule({ tasteProfile: { mainIngredient: { include: ['tofu'] } } })).toBe('Hauptzutat: tofu');
      expect(mainIngredientText('rind_lamm')).toBe('Rind oder Lamm');
      expect(preparationText('gedaempft_pochiert')).toBe('gedämpft oder pochiert');
    });
  });

  describe('getDiscoverTopicImage', () => {
    test('liefert die getrimmte URL des Themas', async () => {
      getDoc.mockResolvedValueOnce({ exists: () => true, data: () => ({ imageUrl: ' https://x/a.jpg ' }) });
      await expect(getDiscoverTopicImage('t1')).resolves.toBe('https://x/a.jpg');
    });

    test('leer ohne ID, ohne Dokument oder bei Fehler', async () => {
      await expect(getDiscoverTopicImage('')).resolves.toBe('');
      getDoc.mockResolvedValueOnce({ exists: () => false });
      await expect(getDiscoverTopicImage('t1')).resolves.toBe('');
      getDoc.mockRejectedValueOnce({ code: 'permission-denied' });
      await expect(getDiscoverTopicImage('t1')).resolves.toBe('');
    });
  });
});
