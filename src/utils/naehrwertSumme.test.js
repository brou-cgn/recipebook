import * as app from './naehrwertSumme';

const fs = require('fs');
const path = require('path');
const functionsSeite = require('../../functions/shared/naehrwertSumme');

const mitMenge = (ingredient, kalorien, amountG) => ({ ingredient, naehrwerte: { kalorien }, amountG });
const ohneMenge = (ingredient, kalorien) => ({ ingredient, naehrwerte: { kalorien }, amountG: null, noAmountG: true });

// Tech-Check F25, P59: App und Nachtlauf speichern dieselben Zahlen, weil beide mit demselben Code rechnen.
describe.each([['App', app], ['Functions', functionsSeite]])('Summe der Nährwerte (%s)', (_name, modul) => {
  const { baueNaehrwertDaten, buildPer100gNutrition, resolveFinalWeightGrams, sumNutritionFromIngredientDetails } = modul;

  test('von Hand ergänzte Mengen zählen mit, Zutaten ohne Menge nicht', () => {
    const angaben = [mitMenge('200 g Mehl', 680, 200), ohneMenge('Petersilie', 40), ohneMenge('Salz', 0)];

    const ohne = sumNutritionFromIngredientDetails(angaben, {});
    expect(ohne.totals.kalorien).toBe(680);
    expect(ohne.totalAmountG).toBe(200);

    const mit = sumNutritionFromIngredientDetails(angaben, { Petersilie: '50,0', 'nicht mehr da': 10 });
    expect(mit.totals.kalorien).toBe(700);
    expect(mit.totalAmountG).toBe(250);
    expect(mit.normalizedManualAmounts).toEqual({ Petersilie: 50 });
  });

  test('ohne Angaben gibt es keine Summe', () => {
    expect(sumNutritionFromIngredientDetails([ohneMenge('Petersilie', 40)], {}).totals).toBeNull();
    expect(sumNutritionFromIngredientDetails().totals).toBeNull();
  });

  test('Endgewicht: eingetragen vor errechnet, dann mit Ausbeute, zuletzt das gespeicherte', () => {
    expect(resolveFinalWeightGrams({ sumIngredientAmountsG: 1000, calcYieldGrams: 800, calcYieldFactor: 0.5 })).toBe(800);
    expect(resolveFinalWeightGrams({ sumIngredientAmountsG: 1000, calcYieldFactor: 0.95 })).toBe(950);
    expect(resolveFinalWeightGrams({ sumIngredientAmountsG: 1000 })).toBe(1000);
    expect(resolveFinalWeightGrams({ sumIngredientAmountsG: null, storedFinalWeightGrams: 700 })).toBe(700);
  });

  test('gespeichert werden Summen für das ganze Rezept, je 100 g gerundet', () => {
    const angaben = [mitMenge('200 g Mehl', 680, 200), mitMenge('100 g Butter', 741, 100)];
    const naehrwerte = baueNaehrwertDaten({
      vorherigeNaehrwerte: { eigenesFeld: 'bleibt', kalorien: 1 },
      summen: sumNutritionFromIngredientDetails(angaben).totals,
      details: angaben,
      gefunden: 2,
      gesamt: 2,
      calcCompletedAt: 5,
    });
    expect(naehrwerte).toEqual(expect.objectContaining({
      eigenesFeld: 'bleibt', kalorien: 1421, calcFinalWeightGrams: 300, calcCompletedAt: 5, calcError: null,
    }));
    expect(naehrwerte.calcPer100g.kalorien).toBe(474);
    expect(buildPer100gNutrition({ kalorien: 10, salz: 1.234, fett: 1.25 }, 100)).toEqual({ kalorien: 10, salz: 1.23, fett: 1.3 });
  });
});

test('src/utils/naehrwertSumme.js und functions/shared/naehrwertSumme.js haben denselben Code', () => {
  // Kopfkommentar, export-Schlüsselwörter und module.exports weg; der Rest muss gleich sein.
  const rumpf = (datei) => fs.readFileSync(path.join(__dirname, datei), 'utf8')
    .replace(/^\/\*\*[\s\S]*?\*\/\n/, '')
    .replace(/^export /gm, '')
    .replace(/\nmodule\.exports = \{[\s\S]*\};\n$/, '')
    .trimEnd();
  expect(rumpf('naehrwertSumme.js')).toBe(rumpf('../../functions/shared/naehrwertSumme.js'));
});
