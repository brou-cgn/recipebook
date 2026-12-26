// Ohne Netz: In der Datenbank steht nichts, es gelten also die Standardwerte aus customLists.js (Tech-Check T10).
// Einfache Funktionen statt jest.fn, denn `resetMocks` nähme denen vor jedem Test ihre Antwort.
jest.mock('../firebase', () => ({ db: {} }));
jest.mock('firebase/firestore', () => ({
  doc: (db, ...segments) => ({ path: segments.join('/') }),
  getDoc: async () => ({ exists: () => false, data: () => undefined }),
  setDoc: async () => {},
}));

import { formatIngredientSpacing, formatIngredients, scaleIngredient, combineIngredients, isWaterIngredient, convertIngredientUnits, parseIngredientParts, parseIngredientPartsSync, formatIngredientForBringExport, loadBringWordRules, decimalToFraction, formatIngredientAsFraction, isSaltAndPepperCombination, expandSaltAndPepperIngredients, computeRecipeDrinkEinheitsgroesse } from './ingredientUtils';

async function hasRangeAmountMaxSupport() {
  const parsedRange = await parseIngredientParts('3-4 EL Öl');
  return parsedRange?.amountMax !== undefined;
}

describe('formatIngredientSpacing', () => {
  describe('basic unit formatting', () => {
    test('formats ml unit', () => {
      expect(formatIngredientSpacing('100ml')).toBe('100 ml');
      expect(formatIngredientSpacing('250ml')).toBe('250 ml');
    });

    test('formats g unit', () => {
      expect(formatIngredientSpacing('100g')).toBe('100 g');
      expect(formatIngredientSpacing('250g')).toBe('250 g');
    });

    test('formats kg unit', () => {
      expect(formatIngredientSpacing('1kg')).toBe('1 kg');
      expect(formatIngredientSpacing('2kg')).toBe('2 kg');
    });

    test('formats l unit', () => {
      expect(formatIngredientSpacing('1l')).toBe('1 l');
      expect(formatIngredientSpacing('2l')).toBe('2 l');
    });

    test('formats EL unit', () => {
      expect(formatIngredientSpacing('2EL')).toBe('2 EL');
      expect(formatIngredientSpacing('3EL')).toBe('3 EL');
    });

    test('formats TL unit', () => {
      expect(formatIngredientSpacing('1TL')).toBe('1 TL');
      expect(formatIngredientSpacing('2TL')).toBe('2 TL');
    });
  });

  describe('decimal numbers', () => {
    test('formats decimal with dot', () => {
      expect(formatIngredientSpacing('1.5kg')).toBe('1.5 kg');
      expect(formatIngredientSpacing('2.5l')).toBe('2.5 l');
    });

    test('formats decimal with comma', () => {
      expect(formatIngredientSpacing('1,5kg')).toBe('1,5 kg');
      expect(formatIngredientSpacing('2,5l')).toBe('2,5 l');
    });

    test('formats small decimal values', () => {
      expect(formatIngredientSpacing('0.5kg')).toBe('0.5 kg');
      expect(formatIngredientSpacing('0,25l')).toBe('0,25 l');
    });
  });

  describe('already formatted ingredients', () => {
    test('preserves existing space between number and unit', () => {
      expect(formatIngredientSpacing('100 ml')).toBe('100 ml');
      expect(formatIngredientSpacing('250 g')).toBe('250 g');
      expect(formatIngredientSpacing('2 EL')).toBe('2 EL');
    });

    test('preserves ingredients without units', () => {
      expect(formatIngredientSpacing('1 Zwiebel')).toBe('1 Zwiebel');
      expect(formatIngredientSpacing('2 Eier')).toBe('2 Eier');
    });

    test('preserves fractions with spaces', () => {
      expect(formatIngredientSpacing('1 1/2 Tassen')).toBe('1 1/2 Tassen');
      expect(formatIngredientSpacing('2 1/4 Tassen')).toBe('2 1/4 Tassen');
    });
  });

  describe('complex ingredient strings', () => {
    test('formats unit in the middle of ingredient description', () => {
      expect(formatIngredientSpacing('100ml Milch')).toBe('100 ml Milch');
      expect(formatIngredientSpacing('250g Mehl')).toBe('250 g Mehl');
      expect(formatIngredientSpacing('2EL Öl')).toBe('2 EL Öl');
    });

    test('formats multiple ingredients on same line', () => {
      expect(formatIngredientSpacing('100ml Wasser oder 50ml Milch'))
        .toBe('100 ml Wasser oder 50 ml Milch');
    });

    test('preserves text before and after unit', () => {
      expect(formatIngredientSpacing('ca. 100ml Wasser'))
        .toBe('ca. 100 ml Wasser');
      expect(formatIngredientSpacing('etwa 250g Mehl, gesiebt'))
        .toBe('etwa 250 g Mehl, gesiebt');
    });
  });

  describe('case insensitivity', () => {
    test('handles uppercase units', () => {
      expect(formatIngredientSpacing('100ML')).toBe('100 ML');
      expect(formatIngredientSpacing('250G')).toBe('250 G');
    });

    test('handles mixed case units', () => {
      expect(formatIngredientSpacing('100Ml')).toBe('100 Ml');
      expect(formatIngredientSpacing('2El')).toBe('2 El');
      expect(formatIngredientSpacing('1Tl')).toBe('1 Tl');
    });
  });

  describe('German-specific units', () => {
    test('formats Prise', () => {
      expect(formatIngredientSpacing('1Prise')).toBe('1 Prise');
    });

    test('formats Tasse/Tassen', () => {
      expect(formatIngredientSpacing('2Tassen')).toBe('2 Tassen');
      expect(formatIngredientSpacing('1Tasse')).toBe('1 Tasse');
    });

    test('formats Becher', () => {
      expect(formatIngredientSpacing('1Becher')).toBe('1 Becher');
    });

    test('formats Stück/Stk', () => {
      expect(formatIngredientSpacing('3Stück')).toBe('3 Stück');
      expect(formatIngredientSpacing('5Stk')).toBe('5 Stk');
    });

    test('formats Bund', () => {
      expect(formatIngredientSpacing('1Bund')).toBe('1 Bund');
    });
  });

  describe('edge cases', () => {
    test('handles empty string', () => {
      expect(formatIngredientSpacing('')).toBe('');
    });

    test('handles null', () => {
      expect(formatIngredientSpacing(null)).toBe(null);
    });

    test('handles undefined', () => {
      expect(formatIngredientSpacing(undefined)).toBe(undefined);
    });

    test('handles string without numbers', () => {
      expect(formatIngredientSpacing('Salz und Pfeffer')).toBe('Salz und Pfeffer');
    });

    test('handles numbers without units', () => {
      expect(formatIngredientSpacing('Rezept für 4 Personen')).toBe('Rezept für 4 Personen');
    });

    test('handles units that are part of other words', () => {
      // Should not add space if unit is part of a larger word
      expect(formatIngredientSpacing('100 Gramm')).toBe('100 Gramm');
      expect(formatIngredientSpacing('Milch')).toBe('Milch');
    });
  });

  describe('real-world examples', () => {
    test('formats typical ingredient entries', () => {
      expect(formatIngredientSpacing('200g Mehl')).toBe('200 g Mehl');
      expect(formatIngredientSpacing('100ml Milch')).toBe('100 ml Milch');
      expect(formatIngredientSpacing('2EL Olivenöl')).toBe('2 EL Olivenöl');
      expect(formatIngredientSpacing('1TL Salz')).toBe('1 TL Salz');
      expect(formatIngredientSpacing('500g Hackfleisch')).toBe('500 g Hackfleisch');
      expect(formatIngredientSpacing('1kg Kartoffeln')).toBe('1 kg Kartoffeln');
    });

    test('preserves correctly formatted ingredients', () => {
      expect(formatIngredientSpacing('200 g Mehl')).toBe('200 g Mehl');
      expect(formatIngredientSpacing('100 ml Milch')).toBe('100 ml Milch');
      expect(formatIngredientSpacing('2 EL Olivenöl')).toBe('2 EL Olivenöl');
    });
  });
});

describe('formatIngredients', () => {
  test('formats array of ingredients', () => {
    const input = ['100ml Milch', '250g Mehl', '2EL Öl'];
    const expected = ['100 ml Milch', '250 g Mehl', '2 EL Öl'];
    expect(formatIngredients(input)).toEqual(expected);
  });

  test('handles mixed formatted and unformatted ingredients', () => {
    const input = ['100ml Milch', '250 g Mehl', '2EL Öl', '1 Ei'];
    const expected = ['100 ml Milch', '250 g Mehl', '2 EL Öl', '1 Ei'];
    expect(formatIngredients(input)).toEqual(expected);
  });

  test('handles empty array', () => {
    expect(formatIngredients([])).toEqual([]);
  });

  test('handles null', () => {
    expect(formatIngredients(null)).toBe(null);
  });

  test('handles undefined', () => {
    expect(formatIngredients(undefined)).toBe(undefined);
  });
});

describe('scaleIngredient', () => {
  test('doubles amounts when multiplier is 2', () => {
    expect(scaleIngredient('200 g Mehl', 2)).toBe('400 g Mehl');
    expect(scaleIngredient('100 ml Milch', 2)).toBe('200 ml Milch');
    expect(scaleIngredient('3 Eier', 2)).toBe('6 Eier');
  });

  test('halves amounts when multiplier is 0.5', () => {
    expect(scaleIngredient('200 g Mehl', 0.5)).toBe('100 g Mehl');
    expect(scaleIngredient('4 Eier', 0.5)).toBe('2 Eier');
  });

  test('returns ingredient unchanged when multiplier is 1', () => {
    expect(scaleIngredient('200 g Mehl', 1)).toBe('200 g Mehl');
  });

  test('handles fractions', () => {
    expect(scaleIngredient('1/2 TL Salz', 2)).toBe('1 TL Salz');
  });

  test('formats non-integer results to one decimal', () => {
    expect(scaleIngredient('100 g Mehl', 1.5)).toBe('150 g Mehl');
    expect(scaleIngredient('100 g Mehl', 3)).toBe('300 g Mehl');
  });

  test('returns null/undefined unchanged', () => {
    expect(scaleIngredient(null, 2)).toBe(null);
    expect(scaleIngredient(undefined, 2)).toBe(undefined);
  });

  test('returns empty string unchanged', () => {
    expect(scaleIngredient('', 2)).toBe('');
  });

  test('handles ingredients without numbers', () => {
    expect(scaleIngredient('Salz nach Geschmack', 2)).toBe('Salz nach Geschmack');
  });

  test('scales both bounds of a range without unit', () => {
    expect(scaleIngredient('3-4 Eier', 2)).toBe('6-8 Eier');
  });

  test('scales both bounds of a range with unit', () => {
    expect(scaleIngredient('3-4 EL Öl', 2)).toBe('6-8 EL Öl');
  });

  test('scales range with spaces around dash', () => {
    expect(scaleIngredient('3 - 4 Eier', 2)).toBe('6-8 Eier');
  });

  test('halves both bounds of a range', () => {
    expect(scaleIngredient('4-6 Eier', 0.5)).toBe('2-3 Eier');
  });

  test('returns range unchanged when multiplier is 1', () => {
    expect(scaleIngredient('3-4 Eier', 1)).toBe('3-4 Eier');
  });

  test('formats fractional range bounds', () => {
    expect(scaleIngredient('3-4 Eier', 0.5)).toBe('1 1/2-2 Eier');
  });

  test('does not scale numbers that are part of the ingredient name (e.g. flour type)', () => {
    expect(scaleIngredient('3-4 Esslöffel Weizenmehl Typ 550', 2)).toBe('6-8 Esslöffel Weizenmehl Typ 550');
    expect(scaleIngredient('400 g Mehl Type 405', 2)).toBe('800 g Mehl Type 405');
    expect(scaleIngredient('2 Eier Größe M', 2)).toBe('4 Eier Größe M');
  });

  test('scales mixed numbers (whole + fraction) at the start correctly', () => {
    expect(scaleIngredient('1 1/2 EL Öl', 2)).toBe('3 EL Öl');
  });
});

describe('combineIngredients', () => {
  let supportsRangeAmountMax = false;

  beforeAll(async () => {
    supportsRangeAmountMax = await hasRangeAmountMaxSupport();
  });

  test('combines same ingredient with same unit', () => {
    expect(combineIngredients(['100 g Zucker', '50 g Zucker'])).toEqual(['150 g Zucker']);
  });

  describe('names that differ only by a trailing "n"', () => {
    test('merges singular and plural and uses the plural for a total above 1', () => {
      expect(combineIngredients(['1 Zwiebel', '2 Zwiebeln'])).toEqual(['3 Zwiebeln']);
      expect(combineIngredients(['2 Zwiebeln', '1 Zwiebel'])).toEqual(['3 Zwiebeln']);
      expect(combineIngredients(['1 Zwiebel', '1 Zwiebeln'])).toEqual(['2 Zwiebeln']);
    });

    test('uses the singular for a total of 1 or less', () => {
      expect(combineIngredients(['1/2 Zwiebel', '1/2 Zwiebeln'])).toEqual(['1 Zwiebel']);
    });

    test('merges with a unit when the unit matches', () => {
      expect(combineIngredients(['200 g Tomaten', '100 g Tomate'])).toEqual(['300 g Tomaten']);
    });

    test('keeps different units apart', () => {
      expect(combineIngredients(['200 g Tomaten', '1 Tomate'])).toEqual(['200 g Tomaten', '1 Tomate']);
    });

    test('ignores case and keeps the spelling that occurs in the list', () => {
      expect(combineIngredients(['1 Kartoffel', '2 kartoffeln'])).toEqual(['3 kartoffeln']);
    });

    test('does not invent a plural when only one form occurs', () => {
      expect(combineIngredients(['1 Zwiebel', '2 Zwiebel'])).toEqual(['3 Zwiebel']);
    });

    test('keeps the first spelling when there are no amounts', () => {
      expect(combineIngredients(['Zwiebeln', 'Zwiebel'])).toEqual(['Zwiebeln']);
    });

    test('does not merge names that differ by more than a trailing "n"', () => {
      expect(combineIngredients(['2 kleine Zwiebel', '3 Zwiebeln'])).toEqual(['2 kleine Zwiebel', '3 Zwiebeln']);
      expect(combineIngredients(['1 Ei', '2 Eier'])).toEqual(['1 Ei', '2 Eier']);
    });
  });

  test('combines same ingredient with integer result', () => {
    expect(combineIngredients(['200 g Mehl', '300 g Mehl'])).toEqual(['500 g Mehl']);
  });

  test('does not combine ingredients with different units', () => {
    expect(combineIngredients(['100 g Zucker', '50 ml Zucker'])).toEqual(['100 g Zucker', '50 ml Zucker']);
  });

  test('does not combine ingredients with different names', () => {
    expect(combineIngredients(['100 g Zucker', '100 g Salz'])).toEqual(['100 g Zucker', '100 g Salz']);
  });

  test('combines ingredients without units', () => {
    expect(combineIngredients(['2 Eier', '3 Eier'])).toEqual(['5 Eier']);
  });

  test('keeps ingredients without amounts as-is and deduplicates', () => {
    expect(combineIngredients(['Salz', 'Salz'])).toEqual(['Salz']);
  });

  test('combines case-insensitively', () => {
    expect(combineIngredients(['100 g Zucker', '50 g zucker'])).toEqual(['150 g Zucker']);
  });

  test('preserves first-appearance order', () => {
    const result = combineIngredients(['100 g Mehl', '200 g Zucker', '50 g Mehl']);
    expect(result).toEqual(['150 g Mehl', '200 g Zucker']);
  });

  test('handles empty array', () => {
    expect(combineIngredients([])).toEqual([]);
  });

  test('handles non-array input', () => {
    expect(combineIngredients(null)).toBe(null);
    expect(combineIngredients(undefined)).toBe(undefined);
  });

  test('handles ingredients with decimal result', () => {
    expect(combineIngredients(['100 g Mehl', '50.5 g Mehl'])).toEqual(['150 1/2 g Mehl']);
  });

  test('handles fractions', () => {
    expect(combineIngredients(['1/2 TL Salz', '1/2 TL Salz'])).toEqual(['1 TL Salz']);
  });

  test('uses upper bound of range amount when combining (no unit)', () => {
    if (!supportsRangeAmountMax) return;
    // "3-4 Eier" obere Grenze 4, + "2 Eier" = 6 Eier
    expect(combineIngredients(['3-4 Eier', '2 Eier'])).toEqual(['6 Eier']);
  });

  test('uses upper bound of range amount (with unit)', () => {
    if (!supportsRangeAmountMax) return;
    expect(combineIngredients(['3-4 EL Öl'])).toEqual(['4 EL Öl']);
  });

  test('uses upper bound when combining two range ingredients', () => {
    if (!supportsRangeAmountMax) return;
    // 4 + 4 = 8
    expect(combineIngredients(['3-4 Eier', '3-4 Eier'])).toEqual(['8 Eier']);
  });
});

describe('isWaterIngredient', () => {
  test('detects plain "Wasser"', () => {
    expect(isWaterIngredient('Wasser')).toBe(true);
  });

  test('detects "Wasser" with amount and unit', () => {
    expect(isWaterIngredient('500 ml Wasser')).toBe(true);
    expect(isWaterIngredient('1 l Wasser')).toBe(true);
    expect(isWaterIngredient('2 Wasser')).toBe(true);
  });

  test('is case-insensitive', () => {
    expect(isWaterIngredient('wasser')).toBe(true);
    expect(isWaterIngredient('WASSER')).toBe(true);
  });

  test('does not filter other ingredients', () => {
    expect(isWaterIngredient('Mehl')).toBe(false);
    expect(isWaterIngredient('200 g Mehl')).toBe(false);
    expect(isWaterIngredient('Mineralwasser')).toBe(false);
  });
});

describe('convertIngredientUnits', () => {
  let supportsRangeAmountMax = false;

  beforeAll(async () => {
    supportsRangeAmountMax = await hasRangeAmountMaxSupport();
  });

  const conversionTable = [
    { id: 'oel-el', ingredient: 'Öl', unit: 'EL', grams: '', milliliters: '15' },
    { id: 'mehl-el', ingredient: 'Mehl', unit: 'EL', grams: '10', milliliters: '' },
    { id: 'salz-tl', ingredient: 'Salz', unit: 'TL', grams: '6', milliliters: '' },
    { id: 'zucker-el-empty', ingredient: 'Zucker', unit: 'EL', grams: '', milliliters: '' },
  ];

  test('converts EL to ml when milliliters entry exists', () => {
    const { converted } = convertIngredientUnits(['2 EL Öl'], conversionTable);
    expect(converted).toEqual(['30 ml Öl']);
  });

  test('converts EL to g when grams entry exists', () => {
    const { converted } = convertIngredientUnits(['3 EL Mehl'], conversionTable);
    expect(converted).toEqual(['30 g Mehl']);
  });

  test('converts TL to g', () => {
    const { converted } = convertIngredientUnits(['1 TL Salz'], conversionTable);
    expect(converted).toEqual(['6 g Salz']);
  });

  test('returns name only when entry has no conversion values', () => {
    const { converted, missing } = convertIngredientUnits(['2 EL Zucker'], conversionTable);
    expect(converted).toEqual(['Zucker']);
    expect(missing).toEqual([]);
  });

  test('keeps g ingredients unchanged', () => {
    const { converted } = convertIngredientUnits(['200 g Mehl'], conversionTable);
    expect(converted).toEqual(['200 g Mehl']);
  });

  test('keeps ml ingredients unchanged', () => {
    const { converted } = convertIngredientUnits(['100 ml Milch'], conversionTable);
    expect(converted).toEqual(['100 ml Milch']);
  });

  test('converts kg to g (standard metric)', () => {
    const { converted } = convertIngredientUnits(['1 kg Kartoffeln'], []);
    expect(converted).toEqual(['1000 g Kartoffeln']);
  });

  test('converts l to ml (standard metric)', () => {
    const { converted } = convertIngredientUnits(['0.5 l Milch'], []);
    expect(converted).toEqual(['500 ml Milch']);
  });

  test('converts cl to ml (standard metric)', () => {
    const { converted } = convertIngredientUnits(['3 cl Zitronensaft'], []);
    expect(converted).toEqual(['30 ml Zitronensaft']);
  });

  test('converts 1 cl to 10 ml (standard metric)', () => {
    const { converted } = convertIngredientUnits(['1 cl Zitronensaft'], []);
    expect(converted).toEqual(['10 ml Zitronensaft']);
  });

  test('records missing entry for unknown unit+ingredient', () => {
    const { converted, missing } = convertIngredientUnits(['2 EL Öl', '1 Tasse Milch'], conversionTable);
    expect(converted[0]).toBe('30 ml Öl');
    expect(converted[1]).toBe('Milch');
    expect(missing).toEqual([{ unit: 'Tasse', ingredient: 'Milch' }]);
  });

  test('deduplicates missing entries', () => {
    const { missing } = convertIngredientUnits(
      ['1 Tasse Milch', '2 Tasse Milch'],
      []
    );
    expect(missing).toHaveLength(1);
    expect(missing[0]).toEqual({ unit: 'Tasse', ingredient: 'Milch' });
  });

  test('handles ingredients without amounts', () => {
    const { converted, missing } = convertIngredientUnits(['Salz'], conversionTable);
    expect(converted).toEqual(['Salz']);
    expect(missing).toEqual([]);
  });

  test('handles empty array', () => {
    const { converted, missing } = convertIngredientUnits([], conversionTable);
    expect(converted).toEqual([]);
    expect(missing).toEqual([]);
  });

  test('handles non-array input', () => {
    const result = convertIngredientUnits(null, conversionTable);
    expect(result).toEqual({ converted: null, missing: [] });
  });

  test('uses empty conversionTable when not provided', () => {
    const { missing } = convertIngredientUnits(['2 EL Öl']);
    expect(missing).toEqual([{ unit: 'EL', ingredient: 'Öl' }]);
  });

  test('formats decimal results to one decimal place', () => {
    const table = [{ id: 'x', ingredient: 'Butter', unit: 'EL', grams: '14.5', milliliters: '' }];
    const { converted } = convertIngredientUnits(['2 EL Butter'], table);
    expect(converted).toEqual(['29 g Butter']);
  });

  test('returns name only for unknown unit without conversion entry (e.g. Becher Quark)', () => {
    const { converted, missing } = convertIngredientUnits(['1 Becher Quark'], []);
    expect(converted).toEqual(['Quark']);
    expect(missing).toEqual([{ unit: 'Becher', ingredient: 'Quark' }]);
  });

  test('uses upper bound of range amount for unit conversion', () => {
    if (!supportsRangeAmountMax) return;
    const table = [{ id: 'oel-el', ingredient: 'Öl', unit: 'EL', grams: '', milliliters: '15' }];
    // "3-4 EL Öl" obere Grenze 4 × 15 ml = 60 ml
    const { converted } = convertIngredientUnits(['3-4 EL Öl'], table);
    expect(converted).toEqual(['60 ml Öl']);
  });

  test('uses upper bound of range amount for standard metric conversion', () => {
    if (!supportsRangeAmountMax) return;
    // "1-2 kg Mehl" obere Grenze 2 kg = 2000 g
    const { converted } = convertIngredientUnits(['1-2 kg Mehl'], []);
    expect(converted).toEqual(['2000 g Mehl']);
  });
});

describe('parseIngredientParts (async) with Teelöffel/Esslöffel', () => {
  test('parses Teelöffel correctly', async () => {
    const result = await parseIngredientParts('1 Teelöffel Salz');
    expect(result).toEqual({ amount: 1, unit: 'Teelöffel', name: 'Salz' });
  });

  test('parses Esslöffel correctly', async () => {
    const result = await parseIngredientParts('2 Esslöffel Öl');
    expect(result).toEqual({ amount: 2, unit: 'Esslöffel', name: 'Öl' });
  });

  test('parses TL correctly', async () => {
    const result = await parseIngredientParts('1 TL Salz');
    expect(result).toEqual({ amount: 1, unit: 'TL', name: 'Salz' });
  });
});

describe('parseIngredientParts range amounts', () => {
  test('parses "3-4 Eier" as range without unit', async () => {
    const result = await parseIngredientParts('3-4 Eier');
    expect(result).toEqual({ amount: 3, amountMax: 4, unit: null, name: 'Eier' });
  });

  test('parses "3 - 4 Eier" (spaced dash) as range without unit', async () => {
    const result = await parseIngredientParts('3 - 4 Eier');
    expect(result).toEqual({ amount: 3, amountMax: 4, unit: null, name: 'Eier' });
  });

  test('parses "3-4 EL Öl" as range with unit', async () => {
    const result = await parseIngredientParts('3-4 EL Öl');
    expect(result).toEqual({ amount: 3, amountMax: 4, unit: 'EL', name: 'Öl' });
  });

  test('parses "100-200 g Mehl" as range with unit', async () => {
    const result = await parseIngredientParts('100-200 g Mehl');
    expect(result).toEqual({ amount: 100, amountMax: 200, unit: 'g', name: 'Mehl' });
  });

  test('parses "0,5-1 TL Salz" (comma decimal) as range with unit', async () => {
    const result = await parseIngredientParts('0,5-1 TL Salz');
    expect(result).toEqual({ amount: 0.5, amountMax: 1, unit: 'TL', name: 'Salz' });
  });

  test('standalone "3-4" without ingredient name is not parsed as range', async () => {
    const result = await parseIngredientParts('3-4');
    expect(result.amount).toBeNull();
    expect(result.name).toBe('3-4');
  });

  test('normal ingredient without range has no amountMax', async () => {
    const result = await parseIngredientParts('200 g Mehl');
    expect(result).toEqual({ amount: 200, unit: 'g', name: 'Mehl' });
    expect(result.amountMax).toBeUndefined();
  });

  test('parses mixed number lower bound without unit: "3 3/4-5 Schalotten"', async () => {
    const result = await parseIngredientParts('3 3/4-5 Schalotten');
    expect(result.amount).toBeCloseTo(3.75);
    expect(result.amountMax).toBe(5);
    expect(result.unit).toBeNull();
    expect(result.name).toBe('Schalotten');
  });

  test('parses mixed number range with unit: "1 1/2-2 TL Salz"', async () => {
    const result = await parseIngredientParts('1 1/2-2 TL Salz');
    expect(result.amount).toBeCloseTo(1.5);
    expect(result.amountMax).toBe(2);
    expect(result.unit).toBe('TL');
    expect(result.name).toBe('Salz');
  });

  test('parses fraction lower bound: "3/4-1 TL Pfeffer"', async () => {
    const result = await parseIngredientParts('3/4-1 TL Pfeffer');
    expect(result.amount).toBeCloseTo(0.75);
    expect(result.amountMax).toBe(1);
    expect(result.unit).toBe('TL');
    expect(result.name).toBe('Pfeffer');
  });

  test('existing simple range still works: "3-4 Eier"', async () => {
    const result = await parseIngredientParts('3-4 Eier');
    expect(result.amount).toBe(3);
    expect(result.amountMax).toBe(4);
    expect(result.unit).toBeNull();
    expect(result.name).toBe('Eier');
  });
});

describe('parseIngredientParts mixed numbers without a range', () => {
  test('parses mixed number with unit: "3 1/2 kg Zucker"', async () => {
    const result = await parseIngredientParts('3 1/2 kg Zucker');
    expect(result.amount).toBeCloseTo(3.5);
    expect(result.amountMax).toBeUndefined();
    expect(result.unit).toBe('kg');
    expect(result.name).toBe('Zucker');
  });

  test('parses mixed number without unit: "1 1/2 Tassen Mehl"', async () => {
    const result = await parseIngredientParts('1 1/2 Tassen Mehl');
    expect(result.amount).toBeCloseTo(1.5);
    expect(result.unit).toBe('Tassen');
    expect(result.name).toBe('Mehl');
  });

  test('sync variant matches async behavior for mixed numbers', () => {
    const result = parseIngredientPartsSync('3 1/2 kg Zucker');
    expect(result.amount).toBeCloseTo(3.5);
    expect(result.unit).toBe('kg');
    expect(result.name).toBe('Zucker');
  });
});

describe('formatIngredientForBringExport', () => {
  // Explicit strippedWords keeps these tests independent of the Firestore
  // fallback (Settings-configured Temperatur/Zustand/Größe adjectives + ignorierte Begriffe).
  const strippedWords = new Set(['kleine', 'klein', 'kalte', 'kalt', 'frische', 'optional']);

  test('rewrites a mixed number as a decimal so Bring! parses it correctly', async () => {
    expect(await formatIngredientForBringExport('3 1/2 kg Zucker', { strippedWords })).toBe('3.5 kg Zucker');
  });

  test('rewrites a simple fraction as a decimal', async () => {
    expect(await formatIngredientForBringExport('1/2 TL Salz', { strippedWords })).toBe('0.5 TL Salz');
  });

  test('leaves plain integer amounts untouched, incl. spacing', async () => {
    expect(await formatIngredientForBringExport('200 g Mehl', { strippedWords })).toBe('200 g Mehl');
    expect(await formatIngredientForBringExport('100ml Milch', { strippedWords })).toBe('100ml Milch');
  });

  test('reformats a mixed-number range as a decimal range', async () => {
    expect(await formatIngredientForBringExport('1 1/2-2 TL Salz', { strippedWords })).toBe('1.5-2 TL Salz');
  });

  test('leaves ingredients without a leading quantity unchanged', async () => {
    expect(await formatIngredientForBringExport('Salz', { strippedWords })).toBe('Salz');
  });

  test('passes through non-string input unchanged', async () => {
    expect(await formatIngredientForBringExport('', { strippedWords })).toBe('');
    expect(await formatIngredientForBringExport(null, { strippedWords })).toBe(null);
  });

  test('strips a sizing adjective from the name', async () => {
    expect(await formatIngredientForBringExport('3 kleine Zwiebeln', { strippedWords })).toBe('3 Zwiebeln');
  });

  test('strips a temperature adjective without touching amount/unit spacing', async () => {
    expect(await formatIngredientForBringExport('200g kalte Butter', { strippedWords })).toBe('200g Butter');
  });

  test('strips a configured ignored term from an ingredient without a unit', async () => {
    expect(await formatIngredientForBringExport('1 Ei optional', { strippedWords })).toBe('1 Ei');
  });

  test('strips an adjective from an ingredient without a leading quantity', async () => {
    expect(await formatIngredientForBringExport('frische Petersilie', { strippedWords })).toBe('Petersilie');
  });

  test('combines fraction rewriting with adjective stripping', async () => {
    expect(await formatIngredientForBringExport('3 1/2 kg kalte Zucker', { strippedWords })).toBe('3.5 kg Zucker');
  });

  test('never strips a name down to nothing', async () => {
    expect(await formatIngredientForBringExport('2 kleine', { strippedWords: new Set(['kleine']) })).toBe('2 kleine');
  });

  test('falls back to loading configured words when none are provided', async () => {
    expect(await formatIngredientForBringExport('3 kleine Zwiebeln')).toBe('3 Zwiebeln, klein');
    expect(await formatIngredientForBringExport('200 g kalte Butter')).toBe('200 g Butter');
  });

  test('matches a declined form not literally listed in the defaults (dative "-em")', async () => {
    // DEFAULT_COMMON_ADJECTIVES only lists e/er/es/en forms, not the dative
    // "-em" form - this only passes because loadBringWordRules expands
    // every configured adjective into all declined forms.
    expect(await formatIngredientForBringExport('mit kleinem Messer')).toBe('mit Messer, klein');
    expect(await formatIngredientForBringExport('mit warmem Wasser übergießen')).toBe('mit Wasser übergießen');
  });

  describe('size words and frisch/getrocknet go into the description', () => {
    const describedWords = new Map([
      ['kleine', 'klein'], ['klein', 'klein'], ['kleinen', 'klein'],
      ['große', 'groß'], ['frischer', 'frisch'], ['getrocknete', 'getrocknet'],
    ]);
    const rules = { strippedWords: new Set(['kalte', 'optional']), describedWords };

    test('moves a size word behind the name, in its base form', async () => {
      expect(await formatIngredientForBringExport('2 kleine Zwiebel optional', rules)).toBe('2 Zwiebel, klein');
      expect(await formatIngredientForBringExport('2 kleinen Zwiebeln', { describedWords })).toBe('2 Zwiebeln, klein');
    });

    test('moves frisch/getrocknet behind the name', async () => {
      expect(await formatIngredientForBringExport('200 g frischer Ingwer', { describedWords })).toBe('200 g Ingwer, frisch');
      expect(await formatIngredientForBringExport('getrocknete Chili', { describedWords })).toBe('Chili, getrocknet');
    });

    test('puts the description before parenthetical specs', async () => {
      expect(await formatIngredientForBringExport('2 große Zwiebeln (rot)', { describedWords })).toBe('2 Zwiebeln, groß, rot');
    });

    test('keeps a size word in parentheses as description instead of dropping it', async () => {
      expect(await formatIngredientForBringExport('1 Zwiebel (klein)', { describedWords })).toBe('1 Zwiebel, klein');
    });

    test('does not repeat a description that is also in parentheses', async () => {
      expect(await formatIngredientForBringExport('1 kleine Zwiebel (klein)', { describedWords })).toBe('1 Zwiebel, klein');
    });

    test('drops the separator a moved trailing word leaves behind', async () => {
      expect(await formatIngredientForBringExport('1 Zwiebel, klein', { describedWords })).toBe('1 Zwiebel, klein');
    });

    test('combines a description with fraction rewriting', async () => {
      expect(await formatIngredientForBringExport('1 1/2 kleine Zwiebeln', { describedWords })).toBe('1.5 Zwiebeln, klein');
    });

    test('never moves the only word of a name away', async () => {
      expect(await formatIngredientForBringExport('2 kleine', { describedWords })).toBe('2 kleine');
    });
  });

  test('loadBringWordRules sorts the default adjectives into stripped and described words', async () => {
    const { strippedWords: stripped, describedWords: described } = await loadBringWordRules();
    expect(described.get('kleinen')).toBe('klein');
    expect(described.get('große')).toBe('groß');
    expect(described.get('mittlere')).toBe('mittel');
    expect(described.get('frischer')).toBe('frisch');
    expect(described.get('getrockneten')).toBe('getrocknet');
    expect(stripped.has('kalte')).toBe(true);
    expect(stripped.has('reife')).toBe(true);
    expect(stripped.has('optional')).toBe(true);
    expect(stripped.has('kleine')).toBe(false);
    expect(stripped.has('frische')).toBe(false);
    expect(stripped.has('weiß')).toBe(false);
    expect(described.has('weiß')).toBe(false);
  });

  test('ignores trailing punctuation when matching a stripped word', async () => {
    expect(await formatIngredientForBringExport('3 kleine, feine Zwiebeln', { strippedWords })).toBe('3 feine Zwiebeln');
  });

  test('moves a trailing parenthesis into the Menge/Beschreibung suffix', async () => {
    expect(await formatIngredientForBringExport('200 g Mehl (Type 405)', { strippedWords })).toBe('200 g Mehl, Type 405');
  });

  test('moves a parenthesis in the middle of the name to the end', async () => {
    expect(await formatIngredientForBringExport('1 Dose Tomaten (geschält) ganz', { strippedWords })).toBe('1 Dose Tomaten ganz, geschält');
  });

  test('moves a leading parenthesis out of the name', async () => {
    expect(await formatIngredientForBringExport('(ca. 500 g) Kürbis', { strippedWords })).toBe('Kürbis, ca. 500 g');
  });

  test('appends several parentheses as one comma-separated suffix', async () => {
    expect(await formatIngredientForBringExport('2 Dosen Tomaten (geschält) (400 g)', { strippedWords }))
      .toBe('2 Dosen Tomaten, geschält, 400 g');
  });

  test('drops a parenthesis that only contains stripped words', async () => {
    expect(await formatIngredientForBringExport('1 Ei (optional)', { strippedWords })).toBe('1 Ei');
    expect(await formatIngredientForBringExport('200 g Butter (kalt)', { strippedWords })).toBe('200 g Butter');
  });

  test('keeps the comma of the remaining line intact', async () => {
    expect(await formatIngredientForBringExport('1 Zwiebel (klein), gewürfelt', { strippedWords })).toBe('1 Zwiebel, gewürfelt');
  });

  test('combines parenthesis extraction with fraction rewriting', async () => {
    expect(await formatIngredientForBringExport('1 1/2 TL Salz (gehäuft)', { strippedWords })).toBe('1.5 TL Salz, gehäuft');
  });

  test('leaves a line that is nothing but a parenthesis untouched', async () => {
    expect(await formatIngredientForBringExport('(nach Belieben)', { strippedWords })).toBe('(nach Belieben)');
  });

  test('leaves an unbalanced parenthesis inside the name', async () => {
    expect(await formatIngredientForBringExport('200 g Mehl (Type 405', { strippedWords })).toBe('200 g Mehl (Type 405');
  });
});

describe('convertIngredientUnits with Teelöffel/Esslöffel normalization', () => {
  const conversionTable = [
    { id: 'trueffeloel-tl', ingredient: 'Trüffelöl', unit: 'TL', grams: '', milliliters: '5' },
    { id: 'oel-el', ingredient: 'Öl', unit: 'EL', grams: '', milliliters: '15' },
  ];

  test('converts Teelöffel to ml using TL entry', () => {
    const { converted } = convertIngredientUnits(['1 Teelöffel Trüffelöl'], conversionTable);
    expect(converted).toEqual(['5 ml Trüffelöl']);
  });

  test('converts Esslöffel to ml using EL entry', () => {
    const { converted } = convertIngredientUnits(['2 Esslöffel Öl'], conversionTable);
    expect(converted).toEqual(['30 ml Öl']);
  });

  test('converts tsp to ml using TL entry', () => {
    const { converted } = convertIngredientUnits(['1 tsp Trüffelöl'], conversionTable);
    expect(converted).toEqual(['5 ml Trüffelöl']);
  });

  test('converts tbsp to ml using EL entry', () => {
    const { converted } = convertIngredientUnits(['2 tbsp Öl'], conversionTable);
    expect(converted).toEqual(['30 ml Öl']);
  });

  test('converts "teelöffel" (lowercase) to ml', () => {
    const { converted } = convertIngredientUnits(['1 teelöffel Trüffelöl'], conversionTable);
    expect(converted).toEqual(['5 ml Trüffelöl']);
  });

  test('converts "TEELÖFFEL" (uppercase) to ml', () => {
    const { converted } = convertIngredientUnits(['1 TEELÖFFEL Trüffelöl'], conversionTable);
    expect(converted).toEqual(['5 ml Trüffelöl']);
  });

  test('converts "tl" (lowercase abbreviation) to ml using TL entry', () => {
    const { converted } = convertIngredientUnits(['1 tl Trüffelöl'], conversionTable);
    expect(converted).toEqual(['5 ml Trüffelöl']);
  });

  test('converts "el" (lowercase abbreviation) to ml using EL entry', () => {
    const { converted } = convertIngredientUnits(['2 el Öl'], conversionTable);
    expect(converted).toEqual(['30 ml Öl']);
  });
});

describe('decimalToFraction', () => {
  test('returns whole numbers as integer strings', () => {
    expect(decimalToFraction(1)).toBe('1');
    expect(decimalToFraction(2)).toBe('2');
    expect(decimalToFraction(100)).toBe('100');
    expect(decimalToFraction(0)).toBe('0');
  });

  test('converts common halves', () => {
    expect(decimalToFraction(0.5)).toBe('1/2');
    expect(decimalToFraction(1.5)).toBe('1 1/2');
    expect(decimalToFraction(2.5)).toBe('2 1/2');
  });

  test('converts common quarters', () => {
    expect(decimalToFraction(0.25)).toBe('1/4');
    expect(decimalToFraction(0.75)).toBe('3/4');
    expect(decimalToFraction(1.25)).toBe('1 1/4');
    expect(decimalToFraction(1.75)).toBe('1 3/4');
  });

  test('converts thirds', () => {
    expect(decimalToFraction(1 / 3)).toBe('1/3');
    expect(decimalToFraction(2 / 3)).toBe('2/3');
  });

  test('converts eighths', () => {
    expect(decimalToFraction(0.125)).toBe('1/8');
    expect(decimalToFraction(0.375)).toBe('3/8');
    expect(decimalToFraction(0.625)).toBe('5/8');
    expect(decimalToFraction(0.875)).toBe('7/8');
  });

  test('converts fifths', () => {
    expect(decimalToFraction(0.2)).toBe('1/5');
    expect(decimalToFraction(0.4)).toBe('2/5');
    expect(decimalToFraction(0.6)).toBe('3/5');
    expect(decimalToFraction(0.8)).toBe('4/5');
  });

  test('converts tenths', () => {
    expect(decimalToFraction(0.1)).toBe('1/10');
    expect(decimalToFraction(0.3)).toBe('3/10');
    expect(decimalToFraction(0.7)).toBe('7/10');
    expect(decimalToFraction(0.9)).toBe('9/10');
  });

  test('returns null for values with no clean fraction', () => {
    expect(decimalToFraction(0.15)).toBeNull();
    expect(decimalToFraction(0.37)).toBeNull();
  });

  test('returns null for invalid inputs', () => {
    expect(decimalToFraction(NaN)).toBeNull();
    expect(decimalToFraction(Infinity)).toBeNull();
    expect(decimalToFraction(-1)).toBeNull();
    expect(decimalToFraction('0.5')).toBeNull();
    expect(decimalToFraction(null)).toBeNull();
    expect(decimalToFraction(undefined)).toBeNull();
  });
});

describe('formatIngredientAsFraction', () => {
  test('converts decimal with dot to fraction', () => {
    expect(formatIngredientAsFraction('0.5 l Milch')).toBe('1/2 l Milch');
    expect(formatIngredientAsFraction('1.5 EL Öl')).toBe('1 1/2 EL Öl');
    expect(formatIngredientAsFraction('0.25 TL Salz')).toBe('1/4 TL Salz');
    expect(formatIngredientAsFraction('0.75 Tasse Mehl')).toBe('3/4 Tasse Mehl');
  });

  test('converts decimal with comma to fraction', () => {
    expect(formatIngredientAsFraction('0,5 l Milch')).toBe('1/2 l Milch');
    expect(formatIngredientAsFraction('1,5 EL Öl')).toBe('1 1/2 EL Öl');
    expect(formatIngredientAsFraction('0,25 TL Salz')).toBe('1/4 TL Salz');
  });

  test('leaves existing fractions unchanged', () => {
    expect(formatIngredientAsFraction('1/2 TL Salz')).toBe('1/2 TL Salz');
    expect(formatIngredientAsFraction('1 1/2 EL Öl')).toBe('1 1/2 EL Öl');
    expect(formatIngredientAsFraction('3/4 Tasse Mehl')).toBe('3/4 Tasse Mehl');
  });

  test('leaves whole numbers unchanged', () => {
    expect(formatIngredientAsFraction('200 g Mehl')).toBe('200 g Mehl');
    expect(formatIngredientAsFraction('3 Eier')).toBe('3 Eier');
    expect(formatIngredientAsFraction('1 TL Salz')).toBe('1 TL Salz');
  });

  test('leaves decimals without clean fraction unchanged', () => {
    expect(formatIngredientAsFraction('0.15 l Wasser')).toBe('0.15 l Wasser');
  });

  test('handles null and undefined gracefully', () => {
    expect(formatIngredientAsFraction(null)).toBe(null);
    expect(formatIngredientAsFraction(undefined)).toBe(undefined);
    expect(formatIngredientAsFraction('')).toBe('');
  });
});

describe('isSaltAndPepperCombination', () => {
  test('recognizes "Salz und Pfeffer" with different separators', () => {
    expect(isSaltAndPepperCombination('Salz und Pfeffer')).toBe(true);
    expect(isSaltAndPepperCombination('Salz Pfeffer')).toBe(true);
    expect(isSaltAndPepperCombination('Salz, Pfeffer')).toBe(true);
    expect(isSaltAndPepperCombination('Salz & Pfeffer')).toBe(true);
    expect(isSaltAndPepperCombination('Salz,Pfeffer')).toBe(true);
    expect(isSaltAndPepperCombination('Salz&Pfeffer')).toBe(true);
  });

  test('recognizes reversed order "Pfeffer und Salz"', () => {
    expect(isSaltAndPepperCombination('Pfeffer und Salz')).toBe(true);
    expect(isSaltAndPepperCombination('Pfeffer Salz')).toBe(true);
    expect(isSaltAndPepperCombination('Pfeffer, Salz')).toBe(true);
    expect(isSaltAndPepperCombination('Pfeffer & Salz')).toBe(true);
    expect(isSaltAndPepperCombination('Pfeffer,Salz')).toBe(true);
    expect(isSaltAndPepperCombination('Pfeffer&Salz')).toBe(true);
  });

  test('is case-insensitive', () => {
    expect(isSaltAndPepperCombination('salz und pfeffer')).toBe(true);
    expect(isSaltAndPepperCombination('SALZ UND PFEFFER')).toBe(true);
    expect(isSaltAndPepperCombination('Salz UND Pfeffer')).toBe(true);
  });

  test('does not match individual ingredients', () => {
    expect(isSaltAndPepperCombination('Salz')).toBe(false);
    expect(isSaltAndPepperCombination('Pfeffer')).toBe(false);
  });

  test('does not match other combinations', () => {
    expect(isSaltAndPepperCombination('Salz und Zucker')).toBe(false);
    expect(isSaltAndPepperCombination('300g Mehl')).toBe(false);
    expect(isSaltAndPepperCombination('Salz nach Geschmack')).toBe(false);
  });

  test('handles invalid inputs', () => {
    expect(isSaltAndPepperCombination(null)).toBe(false);
    expect(isSaltAndPepperCombination(undefined)).toBe(false);
    expect(isSaltAndPepperCombination('')).toBe(false);
  });
});

describe('expandSaltAndPepperIngredients', () => {
  test('splits "Salz und Pfeffer" into two entries', () => {
    const input = [{ type: 'ingredient', text: 'Salz und Pfeffer' }];
    const result = expandSaltAndPepperIngredients(input);
    expect(result).toEqual([
      { type: 'ingredient', text: 'Salz' },
      { type: 'ingredient', text: 'Pfeffer' },
    ]);
  });

  test('splits reversed order "Pfeffer und Salz" into Salz then Pfeffer', () => {
    const input = [{ type: 'ingredient', text: 'Pfeffer und Salz' }];
    const result = expandSaltAndPepperIngredients(input);
    expect(result).toEqual([
      { type: 'ingredient', text: 'Salz' },
      { type: 'ingredient', text: 'Pfeffer' },
    ]);
  });

  test('splits all supported separator formats', () => {
    const formats = ['Salz Pfeffer', 'Salz, Pfeffer', 'Salz & Pfeffer', 'Salz,Pfeffer', 'Salz&Pfeffer'];
    for (const text of formats) {
      const result = expandSaltAndPepperIngredients([{ type: 'ingredient', text }]);
      expect(result).toEqual([
        { type: 'ingredient', text: 'Salz' },
        { type: 'ingredient', text: 'Pfeffer' },
      ]);
    }
  });

  test('preserves surrounding ingredients unchanged', () => {
    const input = [
      { type: 'ingredient', text: '300 g Mehl' },
      { type: 'ingredient', text: 'Salz und Pfeffer' },
      { type: 'ingredient', text: '50 g Butter' },
    ];
    const result = expandSaltAndPepperIngredients(input);
    expect(result).toEqual([
      { type: 'ingredient', text: '300 g Mehl' },
      { type: 'ingredient', text: 'Salz' },
      { type: 'ingredient', text: 'Pfeffer' },
      { type: 'ingredient', text: '50 g Butter' },
    ]);
  });

  test('does not copy ingredientID to split entries', () => {
    const input = [{ type: 'ingredient', text: 'Salz und Pfeffer', ingredientID: 'old-id' }];
    const result = expandSaltAndPepperIngredients(input);
    expect(result[0].ingredientID).toBeUndefined();
    expect(result[1].ingredientID).toBeUndefined();
  });

  test('does not split heading items', () => {
    const input = [{ type: 'heading', text: 'Salz und Pfeffer' }];
    const result = expandSaltAndPepperIngredients(input);
    expect(result).toEqual(input);
  });

  test('leaves ingredients that are not salt/pepper unchanged', () => {
    const input = [
      { type: 'ingredient', text: 'Salz' },
      { type: 'ingredient', text: 'Pfeffer' },
      { type: 'ingredient', text: '200 g Mehl' },
    ];
    const result = expandSaltAndPepperIngredients(input);
    expect(result).toEqual(input);
  });

  test('handles non-array input gracefully', () => {
    expect(expandSaltAndPepperIngredients(null)).toBe(null);
    expect(expandSaltAndPepperIngredients(undefined)).toBe(undefined);
  });
});

describe('computeRecipeDrinkEinheitsgroesse', () => {
  test('divides the recipe total by its portions and rounds up to the nearest 10 ml', () => {
    const ingredients = [
      { type: 'ingredient', text: '90 ml Gin' },
      { type: 'ingredient', text: '30 ml Basilikumsirup' },
      { type: 'ingredient', text: '45 ml Zitronensaft' },
      { type: 'ingredient', text: '30 ml Holunderblütenlikör' },
      { type: 'ingredient', text: '180 ml Prosecco' },
    ];
    // Total 375 ml / 2 portions = 187.5 ml -> rounded up to 190 ml
    expect(computeRecipeDrinkEinheitsgroesse(ingredients, 2)).toBeCloseTo(0.19);
  });

  test('does not round up when the per-portion amount already lands on a 10 ml step', () => {
    const ingredients = [{ type: 'ingredient', text: '100 ml Rum' }];
    expect(computeRecipeDrinkEinheitsgroesse(ingredients, 2)).toBeCloseTo(0.05);
  });

  test('falls back to 4 portions when none is given', () => {
    const ingredients = [{ type: 'ingredient', text: '200 ml Saft' }];
    expect(computeRecipeDrinkEinheitsgroesse(ingredients, undefined)).toBeCloseTo(0.05);
  });

  test('falls back to 0.5 l when there is no summable volume', () => {
    expect(computeRecipeDrinkEinheitsgroesse([], 2)).toBe(0.5);
    expect(computeRecipeDrinkEinheitsgroesse([{ type: 'ingredient', text: '3 Eier' }], 2)).toBe(0.5);
  });
});
