jest.mock('../firebase', () => ({ db: {} }));
jest.mock('firebase/firestore', () => ({
  doc: jest.fn((...args) => ({ path: args.slice(1).join('/') })),
  getDoc: jest.fn(async () => ({
    exists: () => false,
    data: () => ({}),
  })),
}));

import {
  searchIngredientIds,
  getIngredientIdSuggestions,
  parseIngredientNameAndUnit,
  getAutoAssignedIngredients,
  resolveAutoAssignableSuggestion,
  buildIngredientMatchLearningPlan,
  hasMissingIngredientIDs,
  normalizeIngredientNameForIdMatching,
  classifyIngredientWords,
  setCustomIngredientMatchingTerms,
  initializeCommonAdjectivesFromFirebase,
  initializeCommonUnitsFromFirebase,
  initializeIgnoredMarkersFromFirebase,
  buildPendingNutritionReferenceDraft,
} from './ingredientIdMatching';
import {
  parseNutritionReferencePossibleUnits,
  parseNutritionReferenceSynonyms,
} from './nutritionReferenceUtils';
import { getDoc } from 'firebase/firestore';

const defaultCommonAdjectivesDoc = {
  exists: () => false,
  data: () => ({}),
};

beforeEach(async () => {
  setCustomIngredientMatchingTerms();
  getDoc.mockResolvedValue(defaultCommonAdjectivesDoc);
  await initializeCommonAdjectivesFromFirebase({ forceReload: true });
  await initializeCommonUnitsFromFirebase({ forceReload: true });
  await initializeIgnoredMarkersFromFirebase({ forceReload: true });
});

describe('ingredientIdMatching', () => {
  afterEach(() => {
    setCustomIngredientMatchingTerms();
  });

  test('parses ingredient name and unit for matching', () => {
    expect(parseIngredientNameAndUnit('200 g Tomaten')).toEqual({ quantity: 200, name: 'Tomaten', unit: 'g' });
    expect(parseIngredientNameAndUnit('2 Eier')).toEqual({ quantity: 2, name: 'Eier', unit: 'Eier' });
    expect(parseIngredientNameAndUnit('1 Liter Kokosmilch')).toEqual({ quantity: 1, name: 'Kokosmilch', unit: 'Liter' });
    expect(parseIngredientNameAndUnit('1 Esslöffel Fish Sauce')).toEqual({ quantity: 1, name: 'Fish Sauce', unit: 'Esslöffel' });
    expect(parseIngredientNameAndUnit('1 Teelöffel Salz')).toEqual({ quantity: 1, name: 'Salz', unit: 'Teelöffel' });
    expect(parseIngredientNameAndUnit('1 Glas Miracle Whip')).toEqual({ quantity: 1, name: 'Miracle Whip', unit: 'Glas' });
    expect(parseIngredientNameAndUnit('1 Dose Tomaten')).toEqual({ quantity: 1, name: 'Tomaten', unit: 'Dose' });
    // newly recognised units
    expect(parseIngredientNameAndUnit('5 cm Ingwer')).toEqual({ quantity: 5, name: 'Ingwer', unit: 'cm' });
    expect(parseIngredientNameAndUnit('4 Portionen Ramen Nudeln')).toEqual({ quantity: 4, name: 'Ramen Nudeln', unit: 'Portionen' });
    expect(parseIngredientNameAndUnit('1 Beutel Vanillezucker')).toEqual({ quantity: 1, name: 'Vanillezucker', unit: 'Beutel' });
    expect(parseIngredientNameAndUnit('1 Msp Salz')).toEqual({ quantity: 1, name: 'Salz', unit: 'Msp' });
    // ingredient without a recognised unit still has unit: null
    expect(parseIngredientNameAndUnit('Petersilie')).toEqual({ quantity: null, name: 'Petersilie', unit: null });
  });

  test('parses ingredient with adjective between quantity and unit', () => {
    // single adjective before unit (custom adjective)
    setCustomIngredientMatchingTerms({ adjectives: ['gestrichener', 'gehäufte'] });
    expect(parseIngredientNameAndUnit('1 gestrichener Esslöffel Zucker')).toEqual({
      quantity: 1, name: 'Zucker', unit: 'Esslöffel',
    });
    expect(parseIngredientNameAndUnit('2 gehäufte TL Salz')).toEqual({
      quantity: 2, name: 'Salz', unit: 'TL',
    });
    setCustomIngredientMatchingTerms();

    // single adjective before unit (default adjective)
    expect(parseIngredientNameAndUnit('½ großer Teelöffel Zimt')).toEqual({
      quantity: 0.5, name: 'Zimt', unit: 'Teelöffel',
    });

    // multiple adjectives, no unit → name excludes adjectives
    expect(parseIngredientNameAndUnit('3 kleine frische Tomaten')).toEqual({
      quantity: 3, name: 'Tomaten', unit: null,
    });
  });

  test('parses Unicode vulgar fractions as quantity', () => {
    expect(parseIngredientNameAndUnit('½ Teelöffel Koriandersamen')).toEqual({
      quantity: 0.5, name: 'Koriandersamen', unit: 'Teelöffel',
    });
    expect(parseIngredientNameAndUnit('¼ TL Salz')).toEqual({
      quantity: 0.25, name: 'Salz', unit: 'TL',
    });
    expect(parseIngredientNameAndUnit('¾ Tasse Mehl')).toEqual({
      quantity: 0.75, name: 'Mehl', unit: 'Tasse',
    });
    expect(parseIngredientNameAndUnit('⅓ Liter Milch')).toEqual({
      quantity: 1 / 3, name: 'Milch', unit: 'Liter',
    });
  });

  test('handles Unicode fraction directly attached to digit or unit', () => {
    expect(parseIngredientNameAndUnit('1½ TL Salz')).toEqual({
      quantity: 1.5, name: 'Salz', unit: 'TL',
    });
    expect(parseIngredientNameAndUnit('½TL Salz')).toEqual({
      quantity: 0.5, name: 'Salz', unit: 'TL',
    });
  });

  test('returns 100% confidence for exact synonym match', () => {
    const suggestions = getIngredientIdSuggestions('250 g Tomaten', [
      { ingredientID: 'tomate', synonyms: ['Tomaten'] },
      { ingredientID: 'kartoffel', synonyms: ['Kartoffeln'] },
    ]);

    expect(suggestions[0]).toMatchObject({ ingredientID: 'tomate', displayName: 'Tomaten', confidencePercent: 100 });
  });

  test('returns 100% confidence for ingredient with Unicode vulgar fraction', () => {
    const suggestions = getIngredientIdSuggestions('½ Teelöffel Koriandersamen', [
      {
        ingredientID: 'koriandersamen',
        synonyms: ['koriandersamen'],
        possibleUnits: ['tl', 'el', 'g', 'prise', 'Teelöffel'],
      },
    ]);

    expect(suggestions[0]).toMatchObject({
      ingredientID: 'koriandersamen', confidencePercent: 100,
    });
  });

  test('returns 100% confidence for ingredient with ASCII fraction (ensures existing behavior unchanged)', () => {
    const suggestions = getIngredientIdSuggestions('1/2 Teelöffel Koriandersamen', [
      {
        ingredientID: 'koriandersamen',
        synonyms: ['koriandersamen'],
        possibleUnits: ['tl', 'el', 'g', 'prise', 'Teelöffel'],
      },
    ]);

    expect(suggestions[0]).toMatchObject({
      ingredientID: 'koriandersamen', confidencePercent: 100,
    });
  });

  test('returns 100% confidence for exact synonym match with long-form unit', () => {
    const suggestions = getIngredientIdSuggestions('1 Liter Kokosmilch', [
      { ingredientID: 'kokosmilch', synonyms: ['Kokosmilch'] },
    ]);

    expect(suggestions[0]).toMatchObject({ ingredientID: 'kokosmilch', confidencePercent: 100 });
  });

  test('returns 100% confidence for exact synonym match with Glas unit', () => {
    const suggestions = getIngredientIdSuggestions('1 Glas Miracle Whip', [
      { ingredientID: 'miracle_whip', synonyms: ['miracle whip'] },
    ]);

    expect(suggestions[0]).toMatchObject({ ingredientID: 'miracle_whip', confidencePercent: 100 });
  });

  test('returns 100% confidence for exact synonym match parsed from semicolon-separated reference data', () => {
    const suggestions = getIngredientIdSuggestions('2 Karotten', [
      {
        ingredientID: 'karotte',
        synonyms: parseNutritionReferenceSynonyms({ synonyms: 'karotte;möhren;mohren;karotten' }),
        possibleUnits: parseNutritionReferencePossibleUnits({ possibleUnits: 'g;kg;stück;bund' }),
      },
    ]);

    expect(suggestions[0]).toMatchObject({ ingredientID: 'karotte', displayName: 'karotte', confidencePercent: 100 });
  });

  test('returns 100% confidence for umlaut ingredient and unit names when normalized synonyms use ae/oe/ue/ss', () => {
    const suggestions = getIngredientIdSuggestions('2 Esslöffel Öl', [
      {
        ingredientID: 'oel',
        synonyms: parseNutritionReferenceSynonyms({ synonyms: 'oel;Öl' }),
        possibleUnits: parseNutritionReferencePossibleUnits({ possibleUnits: 'essloeffel;Esslöffel' }),
      },
    ]);

    expect(suggestions[0]).toMatchObject({ ingredientID: 'oel', confidencePercent: 100 });
  });

  test('returns 100% confidence for exact synonym match from malformed semicolon array data', () => {
    const suggestions = getIngredientIdSuggestions('200 g Spaghetti', [
      {
        ingredientID: 'nudel_getrocknet',
        synonyms: parseNutritionReferenceSynonyms({
          synonyms: ['schupfnudeln;nudeln;pasta;tagliatelle;spaghetti;nudel_getrocknet'],
        }),
        possibleUnits: parseNutritionReferencePossibleUnits({ possibleUnits: 'g;kg;el;tl;stück' }),
      },
    ]);

    expect(suggestions[0]).toMatchObject({ ingredientID: 'nudel_getrocknet', displayName: 'schupfnudeln', confidencePercent: 100 });
  });

  test('ignores optional markers and parenthetical text for ingredient ID matching', () => {
    expect(getIngredientIdSuggestions('Zucker (optional)', [
      { ingredientID: 'zucker', synonyms: ['Zucker'] },
    ])[0]).toMatchObject({ ingredientID: 'zucker', confidencePercent: 100 });

    expect(getIngredientIdSuggestions('Salz (ggf.)', [
      { ingredientID: 'salz', synonyms: ['Salz'] },
    ])[0]).toMatchObject({ ingredientID: 'salz', confidencePercent: 100 });

    expect(getIngredientIdSuggestions('ggf. Zucker', [
      { ingredientID: 'zucker', synonyms: ['Zucker'] },
    ])[0]).toMatchObject({ ingredientID: 'zucker', confidencePercent: 100 });

    expect(getIngredientIdSuggestions('Pfeffer (schwarz – optional)', [
      { ingredientID: 'pfeffer', synonyms: ['Pfeffer'] },
    ])[0]).toMatchObject({ ingredientID: 'pfeffer', confidencePercent: 100 });

    expect(getIngredientIdSuggestions('gegebenenfalls Zucker', [
      { ingredientID: 'zucker', synonyms: ['Zucker'] },
    ])[0]).toMatchObject({ ingredientID: 'zucker', confidencePercent: 100 });
  });

  test('loads ignored markers from Firebase normalized field', async () => {
    getDoc.mockResolvedValue({
      exists: () => true,
      data: () => ({
        terms: ['custom', 'ignored'],
        normalizedTerms: ['custom', 'ignored'],
      }),
    });
    await initializeIgnoredMarkersFromFirebase({ forceReload: true });

    expect(normalizeIngredientNameForIdMatching('custom Zwiebel')).toBe('Zwiebel');
    expect(normalizeIngredientNameForIdMatching('ignored Tomaten')).toBe('Tomaten');
  });

  test('applies unit match as tie breaker for close candidates', () => {
    const suggestions = getIngredientIdSuggestions('1 Bund Petersilie', [
      { ingredientID: 'petersilie', synonyms: ['Petersilie'], possibleUnits: ['Bund'] },
      { ingredientID: 'petersilienwurzel', synonyms: ['Petersilienwurzel'], possibleUnits: ['g'] },
    ]);

    expect(suggestions[0]).toMatchObject({ ingredientID: 'petersilie', confidencePercent: 100 });
    expect(suggestions[1].confidencePercent).toBeLessThan(100);
  });

  test('keeps exact core matches at 100% confidence when no ignored words are present', () => {
    const suggestions = getIngredientIdSuggestions('200 g Zucker', [
      { ingredientID: 'zucker', synonyms: ['Zucker'] },
    ]);

    expect(suggestions[0]).toMatchObject({ ingredientID: 'zucker', confidencePercent: 100 });
  });

  test('applies ignored words directly as confidence factor for fuzzy matches', () => {
    const nutritionRows = [
      { ingredientID: 'tomate', synonyms: ['Tomate'] },
    ];
    const withoutIgnoredWords = getIngredientIdSuggestions('Tomata', nutritionRows)[0];
    const withIgnoredWords = getIngredientIdSuggestions('warme Tomata', nutritionRows)[0];

    expect(withoutIgnoredWords.ingredientID).toBe('tomate');
    expect(withIgnoredWords.ingredientID).toBe('tomate');
    expect(withIgnoredWords.confidencePercent).toBeLessThan(withoutIgnoredWords.confidencePercent);
  });

  test('keeps stable ordering in ambiguous suggestions while factoring ignored words', () => {
    const nutritionRows = [
      { ingredientID: 'petersilie', synonyms: ['Petersilie'], possibleUnits: ['Bund'] },
      { ingredientID: 'petersilienwurzel', synonyms: ['Petersilienwurzel'], possibleUnits: ['Bund'] },
    ];

    const baseline = getIngredientIdSuggestions('1 Bund Petersili', nutritionRows);
    const withIgnoredWords = getIngredientIdSuggestions('1 Bund frische Petersili', nutritionRows);

    expect(withIgnoredWords[0].ingredientID).toBe('petersilie');
    expect(withIgnoredWords[1].ingredientID).toBe('petersilienwurzel');
    expect(withIgnoredWords[0].confidencePercent).toBeLessThan(baseline[0].confidencePercent);
  });

  test('keeps exact core match high even when adjective is ignored', () => {
    const suggestions = getIngredientIdSuggestions('200 ml warme Milch', [
      { ingredientID: 'milch', synonyms: ['Milch'] },
    ]);

    expect(suggestions[0].ingredientID).toBe('milch');
    expect(suggestions[0].confidencePercent).toBeGreaterThanOrEqual(95);
  });

  test('recognizes custom unit from settings', () => {
    setCustomIngredientMatchingTerms({ units: ['Päckchen'] });
    expect(parseIngredientNameAndUnit('1 Päckchen Backpulver')).toEqual({
      quantity: 1,
      name: 'Backpulver',
      unit: 'Päckchen',
    });
  });

  test('returns empty list for unmatched ingredient', () => {
    const suggestions = getIngredientIdSuggestions('Etwas Fantasiezutat', [
      { ingredientID: 'tomate', synonyms: ['Tomate'] },
    ]);
    expect(suggestions).toEqual([]);
  });
});

describe('getAutoAssignedIngredients', () => {
  const referenceRows = [
    { ingredientID: 'tomate', synonyms: ['Tomaten', 'Tomate'] },
    { ingredientID: 'zwiebel', synonyms: ['Zwiebeln', 'Zwiebel'] },
    { ingredientID: 'salz', synonyms: ['Salz'] },
  ];

  test('assigns ingredientID for 100% unique matches', () => {
    const ingredients = [
      { type: 'ingredient', text: '200 g Tomaten' },
      { type: 'ingredient', text: '1 Zwiebel' },
    ];
    const { updatedIngredients, autoAssigned } = getAutoAssignedIngredients(ingredients, referenceRows);
    expect(autoAssigned).toBe(2);
    expect(updatedIngredients[0].ingredientID).toBe('tomate');
    expect(updatedIngredients[1].ingredientID).toBe('zwiebel');
  });

  test('leaves unmatched ingredients unchanged', () => {
    const ingredients = [{ type: 'ingredient', text: '100 g Fantasiezutat' }];
    const { updatedIngredients, autoAssigned } = getAutoAssignedIngredients(ingredients, referenceRows);
    expect(autoAssigned).toBe(0);
    expect(updatedIngredients[0].ingredientID).toBeUndefined();
  });

  test('skips headings', () => {
    const ingredients = [
      { type: 'heading', text: 'Für die Soße' },
      { type: 'ingredient', text: '200 g Tomaten' },
    ];
    const { updatedIngredients, autoAssigned } = getAutoAssignedIngredients(ingredients, referenceRows);
    expect(autoAssigned).toBe(1);
    expect(updatedIngredients[0].type).toBe('heading');
    expect(updatedIngredients[0].ingredientID).toBeUndefined();
  });

  test('skips ingredients with ignoreNutritionCalculation', () => {
    const ingredients = [
      { type: 'ingredient', text: '200 g Tomaten', ignoreNutritionCalculation: true },
    ];
    const { updatedIngredients, autoAssigned } = getAutoAssignedIngredients(ingredients, referenceRows);
    expect(autoAssigned).toBe(0);
    expect(updatedIngredients[0].ingredientID).toBeUndefined();
  });

  test('ignores linked recipe ingredients during auto-assignment', () => {
    const referenceRows = [
      { ingredientID: 'tomate', synonyms: ['Tomaten'] },
    ];
    const ingredients = [
      { type: 'ingredient', text: '#recipe:linked123:Tomatensoße' },
      { type: 'ingredient', text: '200 g Tomaten' },
    ];
    const { updatedIngredients, autoAssigned } = getAutoAssignedIngredients(ingredients, referenceRows);
    expect(autoAssigned).toBe(1);
    expect(updatedIngredients[0]).toEqual({ type: 'ingredient', text: '#recipe:linked123:Tomatensoße' });
    expect(updatedIngredients[1]).toEqual({ type: 'ingredient', text: '200 g Tomaten', ingredientID: 'tomate' });
  });

  test('skips ingredients that already have a valid ingredientID', () => {
    const ingredients = [
      { type: 'ingredient', text: '200 g Tomaten', ingredientID: 'tomate' },
    ];
    const { updatedIngredients, autoAssigned } = getAutoAssignedIngredients(ingredients, referenceRows);
    expect(autoAssigned).toBe(0);
    expect(updatedIngredients[0].ingredientID).toBe('tomate');
  });

  test('returns empty result for empty ingredient list', () => {
    const { updatedIngredients, autoAssigned } = getAutoAssignedIngredients([], referenceRows);
    expect(autoAssigned).toBe(0);
    expect(updatedIngredients).toEqual([]);
  });

  test('handles string ingredients', () => {
    const ingredients = ['200 g Tomaten', '1 Zwiebel'];
    const { updatedIngredients, autoAssigned } = getAutoAssignedIngredients(ingredients, referenceRows);
    expect(autoAssigned).toBe(2);
    expect(updatedIngredients[0]).toEqual({ type: 'ingredient', text: '200 g Tomaten', ingredientID: 'tomate' });
    expect(updatedIngredients[1]).toEqual({ type: 'ingredient', text: '1 Zwiebel', ingredientID: 'zwiebel' });
  });

  test('does not auto-assign a 100%-confidence tie without a default variant', () => {
    const tiedReferenceRows = [
      { ingredientID: 'paprika', synonyms: ['Paprika', 'Paprikapulver'] },
      { ingredientID: 'paprika-rosenscharf', synonyms: ['Paprika rosenscharf', 'Paprikapulver'] },
    ];
    const ingredients = [{ type: 'ingredient', text: '1 TL Paprikapulver' }];
    const { updatedIngredients, autoAssigned } = getAutoAssignedIngredients(ingredients, tiedReferenceRows);
    expect(autoAssigned).toBe(0);
    expect(updatedIngredients[0].ingredientID).toBeUndefined();
  });

  test('auto-assigns a 100%-confidence tie to the flagged default variant', () => {
    const tiedReferenceRows = [
      { ingredientID: 'paprika', synonyms: ['Paprika', 'Paprikapulver'], isDefaultVariant: true },
      { ingredientID: 'paprika-rosenscharf', synonyms: ['Paprika rosenscharf', 'Paprikapulver'] },
    ];
    const ingredients = [{ type: 'ingredient', text: '1 TL Paprikapulver' }];
    const { updatedIngredients, autoAssigned } = getAutoAssignedIngredients(ingredients, tiedReferenceRows);
    expect(autoAssigned).toBe(1);
    expect(updatedIngredients[0].ingredientID).toBe('paprika');
  });

  test('does not auto-assign when several tied candidates are flagged as default variant', () => {
    const tiedReferenceRows = [
      { ingredientID: 'paprika', synonyms: ['Paprika', 'Paprikapulver'], isDefaultVariant: true },
      { ingredientID: 'paprika-rosenscharf', synonyms: ['Paprika rosenscharf', 'Paprikapulver'], isDefaultVariant: true },
    ];
    const ingredients = [{ type: 'ingredient', text: '1 TL Paprikapulver' }];
    const { updatedIngredients, autoAssigned } = getAutoAssignedIngredients(ingredients, tiedReferenceRows);
    expect(autoAssigned).toBe(0);
    expect(updatedIngredients[0].ingredientID).toBeUndefined();
  });
});

describe('resolveAutoAssignableSuggestion', () => {
  test('returns null for an empty suggestion list', () => {
    expect(resolveAutoAssignableSuggestion([], [])).toBeNull();
  });

  test('returns null when the top suggestion is below 100%', () => {
    const suggestions = [{ ingredientID: 'a', confidencePercent: 90 }];
    expect(resolveAutoAssignableSuggestion(suggestions, [])).toBeNull();
  });

  test('returns the unique 100% suggestion', () => {
    const suggestions = [{ ingredientID: 'a', confidencePercent: 100 }, { ingredientID: 'b', confidencePercent: 80 }];
    expect(resolveAutoAssignableSuggestion(suggestions, [])).toBe(suggestions[0]);
  });
});

describe('buildIngredientMatchLearningPlan', () => {
  test('adds a new synonym for a fuzzy (<100%) manual match', () => {
    const resolvedEntries = [
      {
        index: 0,
        ingredient: '1 Bund Petersilie glatt',
        suggestions: [{ ingredientID: 'petersilie', confidencePercent: 80 }],
        selectedIngredientID: 'petersilie',
      },
    ];
    const { additions, removals } = buildIngredientMatchLearningPlan({ resolvedEntries, nutritionReferenceRows: [] });
    expect(removals.size).toBe(0);
    expect([...additions.get('petersilie').synonyms]).toEqual(['Petersilie glatt']);
  });

  test('skips learning when the checkbox is unchecked', () => {
    const resolvedEntries = [
      {
        index: 0,
        ingredient: '1 Bund Petersilie glatt',
        suggestions: [{ ingredientID: 'petersilie', confidencePercent: 80 }],
        selectedIngredientID: 'petersilie',
      },
    ];
    const { additions, removals } = buildIngredientMatchLearningPlan({
      resolvedEntries,
      learnSynonyms: { 0: false },
      nutritionReferenceRows: [],
    });
    expect(additions.size).toBe(0);
    expect(removals.size).toBe(0);
  });

  test('prunes the ambiguous synonym from the rejected candidates of a resolved 100% tie', () => {
    const nutritionReferenceRows = [
      { ingredientID: 'paprika', synonyms: ['Paprika', 'Paprikapulver'] },
      { ingredientID: 'paprika-rosenscharf', synonyms: ['Paprika rosenscharf', 'Paprikapulver'] },
    ];
    const resolvedEntries = [
      {
        index: 0,
        ingredient: '1 TL Paprikapulver',
        suggestions: [
          { ingredientID: 'paprika', confidencePercent: 100 },
          { ingredientID: 'paprika-rosenscharf', confidencePercent: 100 },
        ],
        selectedIngredientID: 'paprika',
      },
    ];
    const { additions, removals } = buildIngredientMatchLearningPlan({ resolvedEntries, nutritionReferenceRows });
    expect(additions.size).toBe(0);
    expect([...removals.get('paprika-rosenscharf')]).toEqual(['Paprikapulver']);
  });

  test('never prunes a candidate whose own ingredientID equals the ambiguous word', () => {
    const nutritionReferenceRows = [
      { ingredientID: 'paprikapulver', synonyms: ['Paprikapulver'] },
      { ingredientID: 'paprika-rosenscharf', synonyms: ['Paprika rosenscharf', 'Paprikapulver'] },
    ];
    const resolvedEntries = [
      {
        index: 0,
        ingredient: '1 TL Paprikapulver',
        suggestions: [
          { ingredientID: 'paprikapulver', confidencePercent: 100 },
          { ingredientID: 'paprika-rosenscharf', confidencePercent: 100 },
        ],
        selectedIngredientID: 'paprika-rosenscharf',
      },
    ];
    const { removals } = buildIngredientMatchLearningPlan({ resolvedEntries, nutritionReferenceRows });
    expect(removals.size).toBe(0);
  });
});

describe('hasMissingIngredientIDs', () => {
  test('returns true when any ingredient lacks an ingredientID', () => {
    const recipe = {
      ingredients: [
        { type: 'ingredient', text: '200 g Tomaten', ingredientID: 'tomate' },
        { type: 'ingredient', text: '1 Zwiebel' },
      ],
    };
    expect(hasMissingIngredientIDs(recipe)).toBe(true);
  });

  test('returns false when all ingredients have ingredientIDs', () => {
    const recipe = {
      ingredients: [
        { type: 'ingredient', text: '200 g Tomaten', ingredientID: 'tomate' },
        { type: 'ingredient', text: '1 Zwiebel', ingredientID: 'zwiebel' },
      ],
    };
    expect(hasMissingIngredientIDs(recipe)).toBe(false);
  });

  test('ignores headings', () => {
    const recipe = {
      ingredients: [
        { type: 'heading', text: 'Für die Soße' },
        { type: 'ingredient', text: '200 g Tomaten', ingredientID: 'tomate' },
      ],
    };
    expect(hasMissingIngredientIDs(recipe)).toBe(false);
  });

  test('ignores ingredients with ignoreNutritionCalculation', () => {
    const recipe = {
      ingredients: [
        { type: 'ingredient', text: '200 g Tomaten', ignoreNutritionCalculation: true },
        { type: 'ingredient', text: '1 Zwiebel', ingredientID: 'zwiebel' },
      ],
    };
    expect(hasMissingIngredientIDs(recipe)).toBe(false);
  });

  test('ignores linked recipe ingredients without ingredientID', () => {
    const recipe = {
      ingredients: [
        { type: 'ingredient', text: '#recipe:linked123:Tomatensoße' },
        { type: 'ingredient', text: '1 Zwiebel', ingredientID: 'zwiebel' },
      ],
    };
    expect(hasMissingIngredientIDs(recipe)).toBe(false);
  });

  test('handles string ingredients without IDs', () => {
    const recipe = { ingredients: ['200 g Tomaten', '1 Zwiebel'] };
    expect(hasMissingIngredientIDs(recipe)).toBe(true);
  });

  test('uses zutaten field when present', () => {
    const recipe = {
      zutaten: [{ type: 'ingredient', text: 'Salz' }],
      ingredients: [{ type: 'ingredient', text: '200 g Tomaten', ingredientID: 'tomate' }],
    };
    expect(hasMissingIngredientIDs(recipe)).toBe(true);
  });

  test('returns false for recipe with no ingredients', () => {
    expect(hasMissingIngredientIDs({ ingredients: [] })).toBe(false);
    expect(hasMissingIngredientIDs({})).toBe(false);
    expect(hasMissingIngredientIDs(null)).toBe(false);
  });

  test('returns true when an ingredient has an ingredientID not present in nutritionReferenceRows (invalid ID)', () => {
    const recipe = {
      ingredients: [
        { type: 'ingredient', text: '200 g Tomaten', ingredientID: 'geloeschte-zutat' },
      ],
    };
    const nutritionReferenceRows = [{ ingredientID: 'tomate' }, { ingredientID: 'zwiebel' }];
    expect(hasMissingIngredientIDs(recipe, nutritionReferenceRows)).toBe(true);
  });

  test('returns false when all ingredient IDs are present in nutritionReferenceRows (valid IDs)', () => {
    const recipe = {
      ingredients: [
        { type: 'ingredient', text: '200 g Tomaten', ingredientID: 'tomate' },
        { type: 'ingredient', text: '1 Zwiebel', ingredientID: 'zwiebel' },
      ],
    };
    const nutritionReferenceRows = [{ ingredientID: 'tomate' }, { ingredientID: 'zwiebel' }];
    expect(hasMissingIngredientIDs(recipe, nutritionReferenceRows)).toBe(false);
  });

  test('returns false when nutritionReferenceRows is empty, even if an ID is present (loading edge case)', () => {
    const recipe = {
      ingredients: [
        { type: 'ingredient', text: '200 g Tomaten', ingredientID: 'tomate' },
      ],
    };
    expect(hasMissingIngredientIDs(recipe, [])).toBe(false);
  });
});

describe('normalizeIngredientNameForIdMatching with adjectives', () => {
  afterEach(() => {
    setCustomIngredientMatchingTerms();
  });

  test('removes temperature adjectives', () => {
    expect(normalizeIngredientNameForIdMatching('warme Milch')).toBe('Milch');
    expect(normalizeIngredientNameForIdMatching('kaltes Wasser')).toBe('Wasser');
  });

  test('removes ripeness adjectives', () => {
    expect(normalizeIngredientNameForIdMatching('reife Bananen')).toBe('Bananen');
    expect(normalizeIngredientNameForIdMatching('frische Tomaten')).toBe('Tomaten');
  });

  test('removes size adjectives', () => {
    expect(normalizeIngredientNameForIdMatching('große Zwiebel')).toBe('Zwiebel');
    expect(normalizeIngredientNameForIdMatching('kleine Kartoffeln')).toBe('Kartoffeln');
  });

  test('adjective filtering improves confidence for ingredient ID matching', () => {
    expect(getIngredientIdSuggestions('2 reife Bananen', [
      { ingredientID: 'banane', synonyms: ['Banane', 'Bananen'] },
    ])[0]).toMatchObject({ ingredientID: 'banane', confidencePercent: 100 });

    expect(getIngredientIdSuggestions('200 ml warme Milch', [
      { ingredientID: 'milch', synonyms: ['Milch'] },
    ])[0]).toMatchObject({ ingredientID: 'milch', confidencePercent: 100 });
  });

  test('keeps white adjective variants for ingredient matching', () => {
    expect(normalizeIngredientNameForIdMatching('weißer Reis')).toBe('weißer Reis');
    expect(normalizeIngredientNameForIdMatching('weißes Brot')).toBe('weißes Brot');

    expect(getIngredientIdSuggestions('weißer Reis', [
      { ingredientID: 'weisser_reis', synonyms: ['weißer Reis'] },
    ])[0]).toMatchObject({ ingredientID: 'weisser_reis', confidencePercent: 100 });
  });

  test('does not remove white adjective variants even when configured as custom adjectives', () => {
    setCustomIngredientMatchingTerms({ adjectives: ['weiß', 'weiße', 'weißes', 'weißer'] });
    expect(normalizeIngredientNameForIdMatching('weißer Reis')).toBe('weißer Reis');
    expect(normalizeIngredientNameForIdMatching('weißes Brot')).toBe('weißes Brot');
  });

  test('removes configured custom adjectives', () => {
    setCustomIngredientMatchingTerms({ adjectives: ['gehackte'] });
    expect(normalizeIngredientNameForIdMatching('gehackte Zwiebel')).toBe('Zwiebel');
  });

  test('removes leading and trailing commas after normalization', () => {
    expect(normalizeIngredientNameForIdMatching(',Tomaten')).toBe('Tomaten');
    expect(normalizeIngredientNameForIdMatching('Tomaten,')).toBe('Tomaten');
    expect(normalizeIngredientNameForIdMatching(',Tomaten,')).toBe('Tomaten');
  });

  test('loads adjective base forms from Firebase normalized fields and expands declensions', async () => {
    getDoc.mockResolvedValue({
      exists: () => true,
      data: () => ({
        normalizedTemperature: ['kalt'],
        normalizedState: ['frisch'],
        normalizedSizing: ['mittel'],
        normalizedProtected: ['weiss'],
      }),
    });
    await initializeCommonAdjectivesFromFirebase({ forceReload: true });

    expect(normalizeIngredientNameForIdMatching('kaltem Wasser')).toBe('Wasser');
    expect(normalizeIngredientNameForIdMatching('frischen Kräutern')).toBe('Kräutern');
    expect(normalizeIngredientNameForIdMatching('mittleren Zwiebeln')).toBe('Zwiebeln');
    expect(normalizeIngredientNameForIdMatching('weißem Reis')).toBe('weißem Reis');
  });

  describe('gepflegte Einheiten und Adjektive ergänzen die Grundliste (Rückmeldung 17.12.2026)', () => {
    // Stand von commonTerms/commonUnits am 17.12.2026: nur „kg“, alle anderen Gruppen leer.
    const commonUnitsNurKg = {
      exists: () => true,
      data: () => ({
        volume: [],
        kitchenSize: [],
        weight: ['kg'],
        dimension: [],
        normalizedVolume: [],
        normalizedKitchenSize: [],
        normalizedWeight: ['kg'],
        normalizedDimension: [],
      }),
    };

    test('ml, g, Beutel und Gläser bleiben Einheiten, auch wenn die gepflegte Liste sie nicht enthält', async () => {
      getDoc.mockResolvedValue(commonUnitsNurKg);
      await initializeCommonUnitsFromFirebase({ forceReload: true });

      expect(parseIngredientNameAndUnit('1000 ml Wasser')).toEqual({ quantity: 1000, name: 'Wasser', unit: 'ml' });
      expect(parseIngredientNameAndUnit('500 g Mehl')).toEqual({ quantity: 500, name: 'Mehl', unit: 'g' });
      expect(parseIngredientNameAndUnit('5 Beutel Rooibostee Wildkirsche')).toEqual({
        quantity: 5,
        name: 'Rooibostee Wildkirsche',
        unit: 'Beutel',
      });
      expect(parseIngredientNameAndUnit('2 Gläser Gewürzgurken')).toEqual({ quantity: 2, name: 'Gewürzgurken', unit: 'Gläser' });
      expect(classifyIngredientWords('1000 ml naturtrüber Apfelsaft')).toMatchObject({
        amount: '1000',
        unit: 'ml',
        ingredientWords: ['naturtrüber', 'Apfelsaft'],
      });
    });

    test('„1000 ml Wasser“ wird ohne Rückfrage zugeordnet', async () => {
      getDoc.mockResolvedValue(commonUnitsNurKg);
      await initializeCommonUnitsFromFirebase({ forceReload: true });

      const rows = [{ ingredientID: 'wasser', synonyms: ['Wasser'] }];
      expect(resolveAutoAssignableSuggestion(getIngredientIdSuggestions('1000 ml Wasser', rows), rows))
        .toMatchObject({ ingredientID: 'wasser', confidencePercent: 100 });
    });

    test('eine gepflegte Einheit kommt zur Grundliste hinzu', async () => {
      getDoc.mockResolvedValue({
        exists: () => true,
        data: () => ({ normalizedKitchenSize: ['schaelchen'] }),
      });
      await initializeCommonUnitsFromFirebase({ forceReload: true });

      expect(parseIngredientNameAndUnit('2 Schälchen Erdbeeren')).toEqual({ quantity: 2, name: 'Erdbeeren', unit: 'Schälchen' });
      expect(parseIngredientNameAndUnit('200 ml Sahne')).toEqual({ quantity: 200, name: 'Sahne', unit: 'ml' });
    });

    test('gepflegte Adjektive ersetzen die eingebauten nicht', async () => {
      getDoc.mockResolvedValue({
        exists: () => true,
        data: () => ({
          normalizedTemperature: ['vorgegarte'],
          normalizedState: ['verquirlt'],
          normalizedSizing: ['mittelgrosse'],
          normalizedProtected: [],
        }),
      });
      await initializeCommonAdjectivesFromFirebase({ forceReload: true });

      expect(normalizeIngredientNameForIdMatching('große Zwiebeln')).toBe('Zwiebeln');
      expect(normalizeIngredientNameForIdMatching('frische Petersilie')).toBe('Petersilie');
      expect(normalizeIngredientNameForIdMatching('verquirlte Eier')).toBe('Eier');
      expect(normalizeIngredientNameForIdMatching('mittelgroße Kartoffeln')).toBe('Kartoffeln');
    });
  });

  test('removes former protected adjective when not in normalizedProtected', async () => {
    getDoc.mockResolvedValue({
      exists: () => true,
      data: () => ({
        normalizedTemperature: [],
        normalizedState: ['weiss'],
        normalizedSizing: [],
        normalizedProtected: [],
      }),
    });
    await initializeCommonAdjectivesFromFirebase({ forceReload: true });

    expect(normalizeIngredientNameForIdMatching('weißem Reis')).toBe('Reis');
  });

  describe('classifyIngredientWords', () => {
    test('classifies basic ingredient with amount, unit and name', () => {
      expect(classifyIngredientWords('200 g Mehl')).toEqual({
        amount: '200',
        unit: 'g',
        ingredientWords: ['Mehl'],
        ignoredWords: [],
      });
    });

    test('classifies ingredient without unit', () => {
      expect(classifyIngredientWords('3 Eier')).toEqual({
        amount: '3',
        unit: 'Eier',
        ingredientWords: ['Eier'],
        ignoredWords: [],
      });
    });

    test('classifies ingredient without amount or unit', () => {
      expect(classifyIngredientWords('Salz')).toEqual({
        amount: null,
        unit: null,
        ingredientWords: ['Salz'],
        ignoredWords: [],
      });
    });

    test('moves adjective words to ignoredWords', () => {
      const result = classifyIngredientWords('2 frische Tomaten');
      expect(result.amount).toBe('2');
      expect(result.unit).toBeNull();
      expect(result.ingredientWords).toContain('Tomaten');
      expect(result.ignoredWords).toContain('frische');
    });

    test('moves IGNORED_INGREDIENT_MARKERS to ignoredWords', () => {
      const result = classifyIngredientWords('3 Tomaten optional');
      expect(result.ingredientWords).toContain('Tomaten');
      expect(result.ignoredWords).toContain('optional');
    });

    test('strips commas from classified ingredient words', () => {
      setCustomIngredientMatchingTerms({ adjectives: ['gewürfelt'] });
      const result = classifyIngredientWords('0.5 rote Zwiebel, gewürfelt');
      expect(result.ingredientWords).toContain('Zwiebel');
      expect(result.ingredientWords).not.toContain('Zwiebel,');
      expect(result.ignoredWords).toContain('gewürfelt');
    });

    test('moves parenthesised segments to ignoredWords', () => {
      const result = classifyIngredientWords('3 Tomaten (gewürfelt)');
      expect(result.ingredientWords).toContain('Tomaten');
      expect(result.ignoredWords).toContain('(gewürfelt)');
      expect(result.ignoredWords).not.toContain('gewürfelt');
    });

    test('handles vulgar fraction amounts', () => {
      const result = classifyIngredientWords('½ TL Salz');
      expect(result.amount).toBe('½');
      expect(result.unit).toBe('TL');
      expect(result.ingredientWords).toContain('Salz');
    });

    test('returns null amount for ingredient without quantity', () => {
      const result = classifyIngredientWords('Petersilie');
      expect(result.amount).toBeNull();
    });

    test('classifies range amount without unit', () => {
      const result = classifyIngredientWords('3-4 Schalotten');
      expect(result.amount).toBe('3-4');
      expect(result.unit).toBeNull();
      expect(result.ingredientWords).toEqual(['Schalotten']);
      expect(result.ignoredWords).toEqual([]);
    });

    test('classifies range amount with unit', () => {
      const result = classifyIngredientWords('3-4 EL Öl');
      expect(result.amount).toBe('3-4');
      expect(result.unit).toBe('EL');
      expect(result.ingredientWords).toContain('Öl');
    });

    test('classifies range amount with spaces around dash', () => {
      const result = classifyIngredientWords('3 - 4 Schalotten');
      expect(result.amount).toBe('3');
      expect(result.ingredientWords).toContain('Schalotten');
      expect(result.ingredientWords).not.toContain('4');
    });

    test('classifies range with unit and ingredient', () => {
      const result = classifyIngredientWords('100-200 g Mehl');
      expect(result.amount).toBe('100-200');
      expect(result.unit).toBe('g');
      expect(result.ingredientWords).toContain('Mehl');
    });

    test('handles empty input', () => {
      expect(classifyIngredientWords('')).toEqual({
        amount: null,
        unit: null,
        ingredientWords: [],
        ignoredWords: [],
      });
      expect(classifyIngredientWords(null)).toEqual({
        amount: null,
        unit: null,
        ingredientWords: [],
        ignoredWords: [],
      });
    });

    test('classifies mixed number range without unit: "3 3/4-5 Schalotten"', () => {
      const result = classifyIngredientWords('3 3/4-5 Schalotten');
      expect(result.unit).toBeNull();
      expect(result.ingredientWords).toContain('Schalotten');
      expect(result.ingredientWords).not.toContain('3/4-5');
    });

    test('classifies mixed number range with unit: "1 1/2-2 TL Salz"', () => {
      const result = classifyIngredientWords('1 1/2-2 TL Salz');
      expect(result.unit).toBe('TL');
      expect(result.ingredientWords).toContain('Salz');
    });
  });

  describe('buildPendingNutritionReferenceDraft', () => {
    test('extracts ingredient name as synonym from plain ingredient string', () => {
      const draft = buildPendingNutritionReferenceDraft('Tomate');
      expect(draft).not.toBeNull();
      expect(draft.synonyms).toEqual(['Tomate']);
      expect(draft.possibleUnits).toEqual([]);
    });

    test('extracts unit from quantity+unit+ingredient string', () => {
      const draft = buildPendingNutritionReferenceDraft('200 g Mehl');
      expect(draft).not.toBeNull();
      expect(draft.synonyms).toEqual(['Mehl']);
      expect(draft.possibleUnits).toEqual(['g']);
    });

    test('extracts ingredient name after stripping amount, unit and adjectives', () => {
      setCustomIngredientMatchingTerms({ adjectives: ['gestrichener'] });
      const draft = buildPendingNutritionReferenceDraft('1 gestrichener Esslöffel Zucker');
      setCustomIngredientMatchingTerms();
      expect(draft).not.toBeNull();
      expect(draft.synonyms).toEqual(['Zucker']);
      expect(draft.possibleUnits).toEqual(['Esslöffel']);
    });

    test('returns unique ingredientID avoiding conflicts with existing rows', () => {
      const existing = [{ ingredientID: 'mehl' }, { ingredientID: 'mehl-2' }];
      const draft = buildPendingNutritionReferenceDraft('200 g Mehl', existing);
      expect(draft).not.toBeNull();
      expect(draft.ingredientID).toBe('mehl-3');
    });

    test('returns null for empty ingredient text', () => {
      expect(buildPendingNutritionReferenceDraft('')).toBeNull();
      expect(buildPendingNutritionReferenceDraft('   ')).toBeNull();
    });
  });
});

describe('searchIngredientIds (fuzzy typeahead)', () => {
  const rows = [
    { ingredientID: 'Spargel', displayName: 'Spargel, weiß', synonyms: ['Stangenspargel'] },
    { ingredientID: 'Spargel grün', displayName: 'Grüner Spargel' },
    { ingredientID: 'Süßkartoffel', displayName: 'Süßkartoffel' },
    { ingredientID: 'Tomate', displayName: 'Tomate' },
  ];

  test('prefix and exact matches rank first', () => {
    const ids = searchIngredientIds('sparg', rows).map((m) => m.ingredientID);
    expect(ids.slice(0, 2)).toEqual(['Spargel', 'Spargel grün']);
    expect(searchIngredientIds('Tomate', rows)[0].ingredientID).toBe('Tomate');
  });

  test('tolerates typos and umlaut spelling', () => {
    expect(searchIngredientIds('spargl', rows)[0].ingredientID).toBe('Spargel');
    expect(searchIngredientIds('suesskartoffel', rows)[0].ingredientID).toBe('Süßkartoffel');
  });

  test('finds by synonym and by inner word', () => {
    expect(searchIngredientIds('stangen', rows)[0].ingredientID).toBe('Spargel');
    expect(searchIngredientIds('grün', rows)[0].ingredientID).toBe('Spargel grün');
  });

  test('empty or unrelated queries return nothing', () => {
    expect(searchIngredientIds('', rows)).toEqual([]);
    expect(searchIngredientIds('xyzqw', rows)).toEqual([]);
  });
});
