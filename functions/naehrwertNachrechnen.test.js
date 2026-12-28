const test = require('node:test');
const assert = require('node:assert/strict');

const {rechneNaehrwerteNach, summenStimmen, findeBetroffene} = require('./shared/naehrwertNachrechnen');

const MEHL = {source: 'openfoodfacts', kalorien_openfoodfacts: 340, protein_openfoodfacts: 10, kalorien: 1};
const BUTTER = {source: 'ai-generiert', searchTerm: 'butter', kalorien_ai: 740, fett_ai: 82};
const EI = {source: 'manual', kalorien_manual: 150};
const SALZ = {source: 'manual', salz_manual: 100, defaultAmountG: 2};
const PETERSILIE = {source: 'manual', kalorien_manual: 40};
const REFERENZEN = {mehl: MEHL, butter: BUTTER, ei: EI, salz: SALZ, petersilie: PETERSILIE, wasser: {nutritionRelevant: false}};

const zutat = (text, ingredientID) => ({type: 'ingredient', text, ingredientID});

/** Rechnet nach und zählt, wie oft die KI nach einer Menge gefragt wurde. */
async function rechne(rezept, {referenzen = REFERENZEN, rezepte = {}, gramm = {}} = {}) {
  const gefragt = [];
  const naehrwerte = await rechneNaehrwerteNach(rezept, {
    referenzen: new Map(Object.entries(referenzen)),
    rezepte: new Map(Object.entries(rezepte)),
    schaetzeGramm: async (text) => {
      gefragt.push(text);
      return gramm[text] ?? null;
    },
  });
  return {naehrwerte, gefragt};
}

test('Summe für das ganze Rezept, mit den Mengen der letzten Berechnung und den Werten von heute', async () => {
  const {naehrwerte, gefragt} = await rechne({
    portionen: 4,
    ingredients: [
      {type: 'heading', text: 'Teig'}, zutat('200 g Mehl', 'mehl'), zutat('2 Eier', 'ei'),
      {...zutat('1 TL Backpulver'), ignoreNutritionCalculation: true}, zutat('100 ml Wasser', 'wasser'),
    ],
    naehrwerte: {
      eigenesFeld: 'bleibt',
      calcIngredientDetails: [
        {ingredient: '200 g Mehl', naehrwerte: {kalorien: 600}, amountG: 200},
        {ingredient: '2 Eier', naehrwerte: {kalorien: 1}, amountG: 110},
      ],
    },
  });

  assert.equal(naehrwerte.kalorien, 200 * 3.4 + 110 * 1.5);
  assert.equal(naehrwerte.protein, 20);
  assert.equal(naehrwerte.eigenesFeld, 'bleibt');
  assert.equal(naehrwerte.calcFinalWeightGrams, 310);
  assert.deepEqual([naehrwerte.calcFoundCount, naehrwerte.calcTotalCount], [2, 2]);
  assert.equal(naehrwerte.calcNotIncluded, null);
  assert.deepEqual(naehrwerte.calcIngredientDetails.map(({ingredient, amountG, source}) => [ingredient, amountG, source]),
      [['200 g Mehl', 200, 'openfoodfacts'], ['2 Eier', 110, 'manual']]);
  assert.deepEqual(gefragt, [], 'bekannte Mengen kosten keinen KI-Aufruf');
});

test('neue Zutaten: Gramm aus dem Text, sonst von der KI, ohne Zahl das Standardgewicht', async () => {
  const {naehrwerte, gefragt} = await rechne({
    ingredients: [zutat('0,5 kg Mehl', 'mehl'), zutat('½ Ei', 'ei'), zutat('Salz', 'salz'), zutat('2 EL Butter', 'butter')],
  }, {gramm: {'½ Ei': 25}});

  const mengen = naehrwerte.calcIngredientDetails.map(({ingredient, amountG, noAmountG}) => [ingredient, amountG, noAmountG]);
  assert.deepEqual(mengen, [
    ['0,5 kg Mehl', 500, undefined], ['½ Ei', 25, undefined], ['Salz', 2, undefined], ['2 EL Butter', null, true],
  ]);
  assert.deepEqual(gefragt, ['½ Ei', '2 EL Butter']);
  assert.equal(naehrwerte.kalorien, 500 * 3.4 + 25 * 1.5);
  assert.equal(naehrwerte.calcIngredientDetails[3].naehrwerte.kalorien, 740, 'ohne Menge stehen die Werte je 100 g');
  assert.equal(naehrwerte.calcIngredientDetails[3].aiEstimated, true);
  assert.deepEqual([naehrwerte.calcFoundCount, naehrwerte.calcTotalCount], [3, 4]);
});

test('von Hand ergänzte Mengen, Endgewicht und „als gefunden markiert“ bleiben', async () => {
  const {naehrwerte} = await rechne({
    ingredients: [zutat('100 g Mehl', 'mehl'), zutat('Petersilie', 'petersilie'), zutat('1 Prise Zauberpulver')],
    naehrwerte: {
      calcAcceptedIngredients: ['1 Prise Zauberpulver'],
      calcManualAmountsG: {Petersilie: 50, 'nicht mehr da': 10},
      calcYieldGrams: 120,
      calcIngredientDetails: [{ingredient: 'Petersilie', naehrwerte: {kalorien: 1}, amountG: null, noAmountG: true}],
    },
  });

  assert.equal(naehrwerte.kalorien, 340 + 20);
  assert.deepEqual(naehrwerte.calcManualAmountsG, {Petersilie: 50});
  assert.deepEqual(naehrwerte.calcAcceptedIngredients, ['1 Prise Zauberpulver']);
  assert.deepEqual([naehrwerte.calcYieldGrams, naehrwerte.calcFinalWeightGrams], [120, 120]);
  assert.equal(naehrwerte.calcPer100g.kalorien, 300);
  assert.deepEqual([naehrwerte.calcFoundCount, naehrwerte.calcTotalCount], [3, 3]);
});

test('ohne Werte in der Referenz oder ohne Menge an einer alten Angabe bleibt, was die App berechnet hat', async () => {
  const alt = {ingredient: '1 Dose Bohnen', naehrwerte: {kalorien: 80}, amountG: 240};
  const ohneMenge = {ingredient: '1 Glas Mehl', naehrwerte: {kalorien: 500}};
  const {naehrwerte} = await rechne({
    ingredients: [zutat(alt.ingredient, 'bohnen'), zutat(ohneMenge.ingredient, 'mehl'), zutat('1 Bund Unkraut'), zutat('3 Rüben', 'ruebe')],
    naehrwerte: {
      calcIngredientDetails: [alt, ohneMenge],
      calcNotIncluded: [{ingredient: '1 Bund Unkraut', error: 'Nicht gefunden'}],
    },
  }, {referenzen: {...REFERENZEN, bohnen: {source: ''}, ruebe: {source: ''}}});

  assert.deepEqual(naehrwerte.calcIngredientDetails, [alt, ohneMenge]);
  assert.equal(naehrwerte.kalorien, 580);
  assert.deepEqual(naehrwerte.calcNotIncluded, [
    {ingredient: '1 Bund Unkraut', error: 'Nicht gefunden'},
    {ingredient: '3 Rüben', error: 'Nährwerte konnten nicht ermittelt werden (Datenerfassung ausstehend)'},
  ]);
});

test('verlinktes Rezept: heutige Werte je 100 g mal gespeicherte Menge; gibt es das Rezept nicht mehr, bleibt die Angabe', async () => {
  const pesto = {ingredient: '50 g #recipe:pesto:Pesto', naehrwerte: {kalorien: 100}, amountG: 50, amountEstimated: true};
  const weg = {ingredient: '1 Portion #recipe:weg:Sauce', naehrwerte: {kalorien: 70}, amountG: 100};
  const {naehrwerte} = await rechne({
    ingredients: [zutat(pesto.ingredient), zutat(weg.ingredient)],
    naehrwerte: {calcIngredientDetails: [pesto, weg]},
  }, {rezepte: {pesto: {naehrwerte: {calcPer100g: {kalorien: 400}}}}});

  assert.equal(naehrwerte.kalorien, 200 + 70);
  assert.equal(naehrwerte.calcIngredientDetails[0].amountEstimated, true);
  assert.deepEqual(naehrwerte.calcIngredientDetails[1], weg);
});

test('nichts zu rechnen: null', async () => {
  assert.equal((await rechne({ingredients: [zutat('1 Prise Liebe')]})).naehrwerte, null);
  assert.equal((await rechne({})).naehrwerte, null);
});

const mitAngaben = (kalorien, weitere = {}) => ({
  portionen: 4,
  naehrwerte: {kalorien, calcIngredientDetails: [{ingredient: 'a', naehrwerte: {kalorien: 2000}, amountG: 100}], ...weitere},
});

test('summenStimmen erkennt Werte je Portion und fehlende Handmengen, nicht die Rundung', () => {
  assert.equal(summenStimmen(mitAngaben(2000)), true);
  assert.equal(summenStimmen(mitAngaben(2002)), true, 'auf ganze Kalorien je Portion gerundet');
  assert.equal(summenStimmen(mitAngaben(500)), false, 'Wert je Portion');

  const petersilie = {ingredient: 'Petersilie', naehrwerte: {kalorien: 400}, amountG: null, noAmountG: true};
  const rezept = mitAngaben(2000);
  rezept.naehrwerte.calcIngredientDetails.push(petersilie);
  assert.equal(summenStimmen(rezept), true, 'ohne Menge zählt eine Zutat nicht mit');
  rezept.naehrwerte.calcManualAmountsG = {Petersilie: 50};
  assert.equal(summenStimmen(rezept), false, '200 kcal aus der Handmenge fehlen');
});

test('summenStimmen ohne Angaben je Zutat: Vergleich mit den Werten je 100 g', () => {
  const rezept = (kalorien, weitere) => ({naehrwerte: {kalorien, calcPer100g: {kalorien: 100}, calcFinalWeightGrams: 1000, ...weitere}});
  assert.equal(summenStimmen(rezept(1040)), true);
  assert.equal(summenStimmen(rezept(250)), false);
  assert.equal(summenStimmen(rezept(250, {calcPer100g: null})), true, 'nichts zum Vergleichen');
  assert.equal(summenStimmen({naehrwerte: {calcPer100g: {kalorien: 100}, calcFinalWeightGrams: 1000}}), true, 'nie berechnet');
  assert.equal(summenStimmen({}), true);
});

test('findeBetroffene: verlinkte Rezepte zuerst, auch über mehrere Stufen', () => {
  const rezept = (calcCompletedAt, ...verlinkt) => ({
    ingredients: verlinkt.map((id) => zutat(`1 Portion #recipe:${id}:x`)),
    naehrwerte: {calcCompletedAt},
  });
  const rezepte = new Map(Object.entries({
    menue: rezept(10, 'nudeln'),
    nudeln: rezept(10, 'pesto'),
    pesto: rezept(10),
    salat: rezept(10, 'dressing'),
    dressing: rezept(20),
    unberuehrt: rezept(30, 'dressing'),
    nieBerechnet: {ingredients: [zutat('1 Portion #recipe:pesto:x')]},
  }));

  assert.deepEqual([...findeBetroffene(rezepte, (r) => r === rezepte.get('pesto'))],
      [['pesto', 'referenz'], ['nudeln', 'verlinkt'], ['menue', 'verlinkt'], ['salat', 'verlinkt']]);
});

test('findeBetroffene: zwei Rezepte, die sich gegenseitig verlinken, kommen nicht jede Nacht wieder', () => {
  const rezept = (calcCompletedAt, verlinkt) => ({
    ingredients: [zutat(`1 Portion #recipe:${verlinkt}:x`)], naehrwerte: {calcCompletedAt},
  });
  // Gerechnet wird b vor a; danach ist a das jüngere, und keines ist mehr betroffen.
  const erste = new Map([['a', rezept(10, 'b')], ['b', rezept(20, 'a')]]);
  assert.deepEqual([...findeBetroffene(erste, () => false).keys()], ['a']);
  const danach = new Map([['a', rezept(30, 'b')], ['b', rezept(20, 'a')]]);
  assert.deepEqual([...findeBetroffene(danach, () => false).keys()], []);
});
