import {
  berechneNaehrwerte,
  berechnungsStandAus,
  referenzZeilenMitEntwuerfen,
  zerlegeZutatenFuerBerechnung,
} from './nutritionCalculation';

// Tech-Check A16: Nährwert-Dialog und Rezeptansicht rechnen mit derselben Funktion.

const TOMATE = {
  ingredientID: 'tomate',
  status: 'Freigegeben',
  source: 'manual',
  kalorien: 20,
  protein: 1,
  fett: 0,
  kohlenhydrate: 3,
  zucker: 2,
  ballaststoffe: 1,
  salz: 0.01,
};

function dienste({ amountG = null, generiert = null } = {}) {
  const parseAmount = jest.fn(() => Promise.resolve({ data: { amountG } }));
  const generate = jest.fn(() => Promise.resolve({ data: generiert || { source: 'openfoodfacts' } }));
  const httpsCallable = jest.fn((_, name) => {
    if (name === 'parseIngredientAmountG') return parseAmount;
    if (name === 'generateNutritionFromReference') return generate;
    return jest.fn();
  });
  // Ohne db schreibt die Berechnung keine Referenz zurück
  return { httpsCallable, functions: {}, parseAmount, generate };
}

describe('zerlegeZutatenFuerBerechnung', () => {
  test('lässt Überschriften und ignorierte Zutaten weg und trennt Rezeptlinks', () => {
    const link = '2 EL #recipe:r-2:Pesto';
    const { zutaten, rezeptLinks } = zerlegeZutatenFuerBerechnung([
      { type: 'heading', text: 'Teig' },
      '200 g Mehl',
      { type: 'ingredient', text: '1 Prise Salz', ignoreNutritionCalculation: true },
      { type: 'ingredient', text: link },
    ]);
    expect(zutaten).toEqual([{ text: '200 g Mehl' }]);
    expect(rezeptLinks).toHaveLength(1);
    expect(rezeptLinks[0].link.recipeId).toBe('r-2');
  });
});

describe('berechneNaehrwerte', () => {
  test('liefert Angaben je Zutat, Zähler und Werte je 100 g', async () => {
    const d = dienste();
    const vorDemStart = jest.fn();
    const berechnung = await berechneNaehrwerte({
      zutaten: [{ type: 'ingredient', text: '200 g Tomaten', ingredientID: 'tomate' }],
      vorherigeNaehrwerte: { calcYieldFactor: null, eigenesFeld: 'bleibt' },
      nutritionReferenceRows: [TOMATE],
      dienste: d,
      vorDemStart,
      jetzt: () => 1234,
    });

    expect(vorDemStart).toHaveBeenCalledWith({ total: 1, current: '200 g Tomaten' });
    expect(berechnung.status).toBe('fertig');
    expect(berechnung.summen.kalorien).toBeCloseTo(40);
    expect(berechnung.naehrwerte).toEqual(expect.objectContaining({
      eigenesFeld: 'bleibt',
      kalorien: 40,
      calcPending: false,
      calcCompletedAt: 1234,
      calcNotIncluded: null,
      calcFoundCount: 1,
      calcTotalCount: 1,
      calcFinalWeightGrams: 200,
      calcPer100g: expect.objectContaining({ kalorien: 20 }),
      calcIngredientDetails: [expect.objectContaining({ ingredient: '200 g Tomaten', amountG: 200, fromReference: true })],
    }));
    expect(berechnung.ergebnis).toEqual(expect.objectContaining({ foundCount: 1, totalCount: 1, notIncluded: [] }));
  });

  test('ohne passende Referenzzeile: „Keine ingredientID zugeordnet“ – deshalb frisch geladene Zeilen übergeben', async () => {
    const zutaten = [{ type: 'ingredient', text: '1 Tomate', ingredientID: 'tomate-2' }];
    const d = dienste({ amountG: 120, generiert: { source: 'openfoodfacts', values: { kalorien: 18, protein: 1, fett: 0.2, kohlenhydrate: 3 } } });

    const ohne = await berechneNaehrwerte({ zutaten, nutritionReferenceRows: [TOMATE], dienste: d });
    expect(ohne.naehrwerte.calcNotIncluded).toEqual([
      expect.objectContaining({ ingredient: '1 Tomate', error: 'Keine ingredientID zugeordnet' }),
    ]);
    expect(d.generate).not.toHaveBeenCalled();

    const zeilen = referenzZeilenMitEntwuerfen([TOMATE], [
      { ingredientID: 'tomate-2', displayName: 'Tomate', synonyms: ['Tomate'], possibleUnits: [] },
    ]);
    const mit = await berechneNaehrwerte({ zutaten, nutritionReferenceRows: zeilen, dienste: d });
    expect(d.generate).toHaveBeenCalledWith(expect.objectContaining({ ingredientID: 'tomate-2' }));
    expect(mit.naehrwerte).toEqual(expect.objectContaining({
      calcNotIncluded: null,
      calcFoundCount: 1,
      calcIngredientDetails: [expect.objectContaining({ ingredient: '1 Tomate', amountG: 120 })],
    }));
    expect(mit.naehrwerte.kalorien).toBeCloseTo(21.6);
  });

  test('rechnet Rezeptlinks in die Summe ein', async () => {
    const berechnung = await berechneNaehrwerte({
      zutaten: [
        { type: 'ingredient', text: '100 g Tomaten', ingredientID: 'tomate' },
        { type: 'ingredient', text: '50 g #recipe:pesto:Pesto' },
      ],
      nutritionReferenceRows: [TOMATE],
      allRecipes: [{ id: 'pesto', title: 'Pesto', naehrwerte: { calcPer100g: { kalorien: 400, fett: 40 } } }],
      dienste: dienste(),
    });
    expect(berechnung.naehrwerte.kalorien).toBeCloseTo(20 + 200);
    expect(berechnung.naehrwerte.calcFoundCount).toBe(2);
    expect(berechnung.naehrwerte.calcIngredientDetails).toHaveLength(2);
  });

  test('übernimmt als gefunden markierte Zutaten und gespeicherte manuelle Mengen', async () => {
    const vorher = {
      calcAcceptedIngredients: ['1 Prise Zauberpulver'],
      calcManualAmountsG: { '1 Tomate': '150' },
    };
    const berechnung = await berechneNaehrwerte({
      zutaten: [
        { type: 'ingredient', text: '1 Prise Zauberpulver' },
        { type: 'ingredient', text: '1 Tomate', ingredientID: 'tomate' },
      ],
      vorherigeNaehrwerte: vorher,
      nutritionReferenceRows: [TOMATE],
      dienste: dienste({ amountG: null }),
    });
    expect(berechnung.naehrwerte).toEqual(expect.objectContaining({
      calcAcceptedIngredients: ['1 Prise Zauberpulver'],
      calcManualAmountsG: { '1 Tomate': 150 },
      calcFoundCount: 2,
      calcTotalCount: 2,
      // Die von Hand ergänzten 150 g zählen mit (Tech-Check P59)
      kalorien: 30,
      calcFinalWeightGrams: 150,
      calcPer100g: expect.objectContaining({ kalorien: 20 }),
    }));
    expect(berechnung.summen.kalorien).toBeCloseTo(30);
    expect(berechnung.manuelleMengen).toEqual({ '1 Tomate': '150' });
  });

  test('ohne Zutaten: nichts zu rechnen, vorDemStart läuft nicht', async () => {
    const vorDemStart = jest.fn();
    const berechnung = await berechneNaehrwerte({ zutaten: [{ type: 'heading', text: 'Nur Überschrift' }], vorDemStart, dienste: dienste() });
    expect(berechnung).toEqual({ status: 'keine-zutaten' });
    expect(vorDemStart).not.toHaveBeenCalled();
  });

  test('bricht zwischen zwei Zutaten ab', async () => {
    const controller = new AbortController();
    controller.abort();
    const berechnung = await berechneNaehrwerte({
      zutaten: [{ type: 'ingredient', text: '200 g Tomaten', ingredientID: 'tomate' }],
      nutritionReferenceRows: [TOMATE],
      dienste: dienste(),
      signal: controller.signal,
    });
    expect(berechnung.status).toBe('abgebrochen');
    expect(berechnung.summen.kalorien).toBe(0);
  });
});

describe('berechnungsStandAus', () => {
  test('liest den Stand aus gespeicherten Nährwerten', () => {
    const stand = berechnungsStandAus({
      calcAcceptedIngredients: ['a'],
      calcIngredientDetails: [{ ingredient: 'b', aiEstimated: true }, { ingredient: 'c' }],
      calcReformulations: { d: { text: 'D', changeLog: [] } },
      calcNotIncluded: [{ ingredient: 'e', reformulation: 'E' }],
      calcManualAmountsG: { f: 10, g: 'x' },
      calcYieldGrams: 500,
    });
    expect(stand.akzeptierteZutaten).toEqual(['a']);
    expect(stand.kiGeschaetzteZutaten).toEqual(['b']);
    expect(stand.umformulierungen).toEqual({ d: { text: 'D', changeLog: [] }, e: { text: 'E', changeLog: [] } });
    expect(stand.gespeicherteUmformulierungen).toEqual({ d: { text: 'D', changeLog: [] } });
    expect(stand.manuelleMengen).toEqual({ f: 10 });
    expect(stand.endgewichtEingabe).toBe(500);
  });
});

describe('referenzZeilenMitEntwuerfen', () => {
  test('ergänzt neue Entwürfe mit Status „Neu“, vorhandene IDs nicht doppelt', () => {
    const zeilen = referenzZeilenMitEntwuerfen([TOMATE], [
      { ingredientID: 'tomate', synonyms: [] },
      { ingredientID: 'gurke', displayName: 'Gurke', synonyms: ['Gurke'], possibleUnits: ['Stück'] },
    ]);
    expect(zeilen.map((row) => row.ingredientID)).toEqual(['tomate', 'gurke']);
    expect(zeilen[1]).toEqual(expect.objectContaining({ status: 'Neu', nutritionRelevant: true, name: 'Gurke' }));
  });
});
