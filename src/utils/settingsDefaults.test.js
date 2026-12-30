import fs from 'fs';
import path from 'path';
import {
  APP_VORGABEN, DEFAULT_CUISINE_TYPES, DEFAULT_MEAL_CATEGORIES, expandCuisineSelection, LISTEN_FELDER, mitVorgaben, normalizePackageUnits,
} from './settingsDefaults';

test('jede Liste steht im Schema, und keine Vorgabe ist undefined', () => {
  LISTEN_FELDER.forEach((feld) => expect(Array.isArray(APP_VORGABEN[feld])).toBe(true));
  expect(Object.values(APP_VORGABEN)).not.toContain(undefined);
});

test('die Rückfall-Listen der Cloud Functions sind dieselben', () => {
  const quelle = fs.readFileSync(path.join(__dirname, '../../functions/shared/importLists.js'), 'utf8');
  const liste = (name) => [...quelle.match(new RegExp(`const ${name} = \\[([^\\]]*)\\]`))[1].matchAll(/'([^']*)'/g)].map((treffer) => treffer[1]);
  expect(liste('FALLBACK_CUISINE_TYPES')).toEqual(DEFAULT_CUISINE_TYPES);
  expect(liste('FALLBACK_MEAL_CATEGORIES')).toEqual(DEFAULT_MEAL_CATEGORIES);
});

test('die Listen eines neuen Kontos heißen ohne eigene Einstellung wie beim Knopf „Inspirationssammlung anlegen“', () => {
  const { VORGABEN } = require('../../functions/shared/standardlisten');
  expect(Object.keys(VORGABEN)).toHaveLength(4);
  expect(APP_VORGABEN).toMatchObject(VORGABEN);
});

test('mitVorgaben verändert die übergebenen Daten nicht', () => {
  const gespeichert = { trendingDays: 7 };
  expect(mitVorgaben(gespeichert).ratingMinVotes).toBe(5);
  expect(gespeichert).toEqual({ trendingDays: 7 });
});

test('normalizePackageUnits macht aus alten Texten Einheiten mit id, Einzahl und Mehrzahl', () => {
  const kasten = { id: 'kasten', singular: 'Kasten', plural: 'Kästen' };
  expect(normalizePackageUnits(['Flasche', kasten])).toEqual([{ id: 'flasche', singular: 'Flasche', plural: 'Flasche' }, kasten]);
});

describe('expandCuisineSelection', () => {
  const cuisineGroups = [
    { name: 'Asiatische Küche', children: ['Japanisch', 'Thailändisch', 'Chinesisch'] },
    { name: 'Europäische Küche', children: ['Italienisch', 'Deutsch'] },
  ];

  test('returns empty array when selectedCuisines is empty', () => {
    expect(expandCuisineSelection([], cuisineGroups)).toEqual([]);
  });

  test('returns empty array when selectedCuisines is null', () => {
    expect(expandCuisineSelection(null, cuisineGroups)).toEqual([]);
  });

  test('passes through leaf types unchanged', () => {
    const result = expandCuisineSelection(['Italienisch'], cuisineGroups);
    expect(result).toEqual(['Italienisch']);
  });

  test('expands parent group to the group name itself and all its children', () => {
    const result = expandCuisineSelection(['Asiatische Küche'], cuisineGroups);
    expect(result).toEqual(expect.arrayContaining(['Asiatische Küche', 'Japanisch', 'Thailändisch', 'Chinesisch']));
    expect(result).toHaveLength(4);
  });

  test('combines expanded parent children with selected leaf types', () => {
    const result = expandCuisineSelection(['Asiatische Küche', 'Deutsch'], cuisineGroups);
    expect(result).toEqual(expect.arrayContaining(['Asiatische Küche', 'Japanisch', 'Thailändisch', 'Chinesisch', 'Deutsch']));
  });

  test('recursively expands nested groups', () => {
    const nestedGroups = [
      { name: 'Alle asiatischen', children: ['Ostasiatisch', 'Südostasiatisch'] },
      { name: 'Ostasiatisch', children: ['Japanisch', 'Chinesisch'] },
      { name: 'Südostasiatisch', children: ['Thailändisch', 'Vietnamesisch'] },
    ];
    const result = expandCuisineSelection(['Alle asiatischen'], nestedGroups);
    expect(result).toEqual(expect.arrayContaining([
      'Alle asiatischen', 'Ostasiatisch', 'Südostasiatisch', 'Japanisch', 'Chinesisch', 'Thailändisch', 'Vietnamesisch',
    ]));
    expect(result).toHaveLength(7);
  });

  test('handles circular references without infinite loop', () => {
    const circularGroups = [
      { name: 'Gruppe A', children: ['Gruppe B'] },
      { name: 'Gruppe B', children: ['Gruppe A'] },
    ];
    const result = expandCuisineSelection(['Gruppe A'], circularGroups);
    expect(result).toEqual(expect.arrayContaining(['Gruppe A', 'Gruppe B']));
    expect(result).toHaveLength(2);
  });

  test('deduplicates when a child is selected both directly and via parent', () => {
    const result = expandCuisineSelection(['Asiatische Küche', 'Japanisch'], cuisineGroups);
    const japanischCount = result.filter(c => c === 'Japanisch').length;
    expect(japanischCount).toBe(1);
  });

  test('returns leaf types unchanged when cuisineGroups is empty', () => {
    const result = expandCuisineSelection(['Italienisch', 'Deutsch'], []);
    expect(result).toEqual(['Italienisch', 'Deutsch']);
  });

  test('returns leaf types unchanged when cuisineGroups is null', () => {
    const result = expandCuisineSelection(['Italienisch'], null);
    expect(result).toEqual(['Italienisch']);
  });

  test('expands type that shares a name with a group to include the type and all group children', () => {
    // "Vegetarisch" exists as both a cuisine type and a cuisine group.
    // Selecting "Vegetarisch" should include recipes of type "Vegetarisch"
    // AND all sub-types of the group "Vegetarisch" (e.g. "Vegan").
    const groups = [{ name: 'Vegetarisch', children: ['Vegetarisch', 'Vegan'] }];
    const result = expandCuisineSelection(['Vegetarisch'], groups);
    expect(result).toEqual(expect.arrayContaining(['Vegetarisch', 'Vegan']));
    expect(result).toHaveLength(2);
  });

  test('includes the selected type itself even when the group children do not list it explicitly', () => {
    // Group "Vegetarisch" has only "Vegan" as a child (not "Vegetarisch" itself).
    // The selected type "Vegetarisch" must still appear in the expanded set.
    const groups = [{ name: 'Vegetarisch', children: ['Vegan'] }];
    const result = expandCuisineSelection(['Vegetarisch'], groups);
    expect(result).toEqual(expect.arrayContaining(['Vegetarisch', 'Vegan']));
    expect(result).toHaveLength(2);
  });
});
