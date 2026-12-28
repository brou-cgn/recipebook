import { createNutritionReferenceCsv } from './nutritionReferenceImportExport';

describe('nutritionReferenceImportExport', () => {
  test('exports rows as semicolon CSV with synonym list', () => {
    const csv = createNutritionReferenceCsv([
      {
        ingredientID: 'dummy-tomate',
        nutritionFamily: 'Gemüse',
        seasonalFamily: 'Fruchtgemüse',
        category: 'Nachtschatten',
        status: 'Prüfung ausstehend',
        seasonRelevant: true,
        nutritionRelevant: false,
        synonyms: ['Tomate', 'Paradeiser'],
        possibleUnits: ['g', 'kg', 'ml'],
        defaultAmountG: 100,
      },
    ]);

    expect(csv.charCodeAt(0)).toBe(0xFEFF);
    expect(csv).toContain('ingredientID;Anzeigename;nutritionFamily;seasonalFamily;category;Status;seasonRelevant;nutritionRelevant;isFresh;isSpice;isProcessed;isDefaultVariant;synonyms;possibleUnits;defaultAmountG');
    expect(csv).toContain('dummy-tomate;;Gemüse;Fruchtgemüse;Nachtschatten;Prüfung ausstehend;true;false;;;;;Tomate|Paradeiser;"g;kg;ml";100');
  });

  test('exports rows with empty possibleUnits', () => {
    const csv = createNutritionReferenceCsv([
      {
        ingredientID: 'dummy-tomate',
        synonyms: ['Tomate'],
      },
    ]);

    expect(csv).toContain('dummy-tomate;;;;;;;;;;;;Tomate;;');
    expect(csv).not.toContain('g;kg;ml');
  });

});
