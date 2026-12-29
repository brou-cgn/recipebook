const test = require('node:test');
const assert = require('node:assert/strict');

const {_internal} = require('./calculateEventDrinks');
const {DRINK_WEIGHTS} = require('./drinkRates');

test('resolveTopLevelCategory gibt fuer Oberkategorie die ID selbst zurueck', () => {
  assert.equal(_internal.resolveTopLevelCategory('softdrinks'), 'softdrinks');
  assert.equal(_internal.resolveTopLevelCategory('bier'), 'bier');
  assert.equal(_internal.resolveTopLevelCategory('wein'), 'wein');
  assert.equal(_internal.resolveTopLevelCategory('unbekannt'), 'unbekannt');
});

test('resolveTopLevelCategory loest Biervarianten auf "bier" auf', () => {
  assert.equal(_internal.resolveTopLevelCategory('bier_alkoholfrei'), 'bier');
  assert.equal(_internal.resolveTopLevelCategory('bier_koelsch'), 'bier');
  assert.equal(_internal.resolveTopLevelCategory('bier_pils'), 'bier');
  assert.equal(_internal.resolveTopLevelCategory('bier_weizen'), 'bier');
  assert.equal(_internal.resolveTopLevelCategory('bier_alkoholfrei'), 'bier');
});

test('resolveTopLevelCategory loest Weinvarianten auf "wein" auf', () => {
  assert.equal(_internal.resolveTopLevelCategory('wein_weisswein'), 'wein');
  assert.equal(_internal.resolveTopLevelCategory('wein_rose'), 'wein');
  assert.equal(_internal.resolveTopLevelCategory('wein_rotwein'), 'wein');
});

test('resolveTopLevelCategory loest longdrinks auf "spirituosen" auf', () => {
  assert.equal(_internal.resolveTopLevelCategory('longdrinks'), 'spirituosen');
});

// --- longdrinks/spirituosen Subkategorie-Redistribution (analog zu bier/bier_alkoholfrei) ---

test('calculate vererbt longdrinks-Gewicht auf spirituosen, wenn longdrinks nicht angeboten wird', () => {
  const result = _internal.calculate(
      {
        eventName: 'Test',
        durationHours: 4,
        guests: {adults: 10, children: 0},
        season: 'uebergang',
        eventType: 'familienfeier',
        categories: ['spirituosen', 'wasser'],
        customDrinkIds: [],
        pufferProzent: 0,
      },
      DRINK_WEIGHTS,
      {},
  );

  const spirituosen = result.ergebnis.find((item) => item.kategorie === 'spirituosen');
  const wasser = result.ergebnis.find((item) => item.kategorie === 'wasser');
  const totalBeverage = 10 * 0.5 * 4;
  const sumWeights = DRINK_WEIGHTS.spirituosen.basis + DRINK_WEIGHTS.longdrinks.basis + DRINK_WEIGHTS.wasser.basis;

  assert.ok(spirituosen);
  assert.ok(wasser);
  assert.equal(
      spirituosen.literOhnePuffer,
      Math.round((totalBeverage * (DRINK_WEIGHTS.spirituosen.basis + DRINK_WEIGHTS.longdrinks.basis) / sumWeights) * 100) / 100,
      'spirituosen erhaelt das komplette longdrinks-Gewicht (Geschwister-Fallback)',
  );
  assert.equal(
      wasser.literOhnePuffer,
      Math.round((totalBeverage * DRINK_WEIGHTS.wasser.basis / sumWeights) * 100) / 100,
  );
});

test('calculate behandelt longdrinks als eigene Kategorie mit eigenem Budget, wenn angeboten', () => {
  const result = _internal.calculate(
      {
        eventName: 'Test',
        durationHours: 4,
        guests: {adults: 10, children: 0},
        season: 'uebergang',
        eventType: 'familienfeier',
        categories: ['spirituosen', 'longdrinks', 'wasser'],
        customDrinkIds: [],
        pufferProzent: 0,
      },
      DRINK_WEIGHTS,
      {},
  );

  const spirituosen = result.ergebnis.find((item) => item.kategorie === 'spirituosen');
  const longdrinks = result.ergebnis.find((item) => item.kategorie === 'longdrinks');
  const totalBeverage = 10 * 0.5 * 4;
  const sumWeights = DRINK_WEIGHTS.spirituosen.basis + DRINK_WEIGHTS.longdrinks.basis + DRINK_WEIGHTS.wasser.basis;

  assert.ok(spirituosen);
  assert.ok(longdrinks);
  assert.equal(
      spirituosen.literOhnePuffer,
      Math.round((totalBeverage * DRINK_WEIGHTS.spirituosen.basis / sumWeights) * 100) / 100,
      'spirituosen bekommt NICHT das longdrinks-Gewicht, da longdrinks explizit angeboten wird',
  );
  assert.equal(
      longdrinks.literOhnePuffer,
      Math.round((totalBeverage * DRINK_WEIGHTS.longdrinks.basis / sumWeights) * 100) / 100,
  );
});

test('calculate leitet Kategorie "longdrinks" (eigenes Budget) aus custom drinks ab, wenn event.categories leer ist', () => {
  const result = _internal.calculate(
      {
        eventName: 'Test',
        durationHours: 4,
        guests: {adults: 10, children: 0},
        season: 'uebergang',
        eventType: 'familienfeier',
        categories: [],
        customDrinkIds: ['ginTonic'],
        pufferProzent: 0,
      },
      DRINK_WEIGHTS,
      {
        ginTonic: {
          name: 'Gin Tonic',
          kategorie: 'longdrinks',
          einheiten: [{einheitsgroesse: 0.2, gebindeinheit: 'Glas'}],
        },
      },
  );

  const standardCategories = result.ergebnis.filter((item) => !item.isCustomDrink);
  const longdrinks = result.ergebnis.find((item) => item.kategorie === 'longdrinks');
  const ginTonic = result.ergebnis.find((item) => item.kategorie === 'ginTonic');

  assert.equal(standardCategories.length, 1, 'nur eine Standardkategorie ("longdrinks") wird berechnet');
  assert.ok(longdrinks, 'longdrinks ist als Kategorie mit eigenem Budget vorhanden, nicht kollabiert zu spirituosen');
  assert.ok(ginTonic);
  assert.equal(ginTonic.literOhnePuffer, longdrinks.literOhnePuffer);
});

test('calculate verteilt Softdrink-Kategoriebedarf gleichmaessig auf zwei Getraenke', () => {
  const result = _internal.calculate(
      {
        eventName: 'Test',
        durationHours: 4,
        guests: {adults: 10, children: 0},
        season: 'sommer',
        eventType: 'familienfeier',
        categories: ['softdrinks'],
        customDrinkIds: ['cola', 'fanta'],
        pufferProzent: 0,
      },
      DRINK_WEIGHTS,
      {
        cola: {
          name: 'Cola',
          kategorie: 'softdrinks',
          einheiten: [{einheitsgroesse: 0.5, gebindeinheit: 'Flasche', einheitenProGebinde: 1}],
        },
        fanta: {
          name: 'Fanta',
          kategorie: 'softdrinks',
          einheiten: [{einheitsgroesse: 0.5, gebindeinheit: 'Flasche', einheitenProGebinde: 1}],
        },
      },
  );

  const softdrinks = result.ergebnis.find((item) => item.kategorie === 'softdrinks');
  const cola = result.ergebnis.find((item) => item.kategorie === 'cola');
  const fanta = result.ergebnis.find((item) => item.kategorie === 'fanta');

  assert.ok(softdrinks, 'softdrinks Kategorie vorhanden');
  assert.ok(cola, 'Cola vorhanden');
  assert.ok(fanta, 'Fanta vorhanden');

  // Jedes Getraenk erhaelt die Haelfte des Kategoriebedarfs.
  const erwarteteHaelfte = Math.round((softdrinks.literMitPuffer / 2) * 100) / 100;
  assert.equal(cola.literMitPuffer, erwarteteHaelfte);
  assert.equal(fanta.literMitPuffer, erwarteteHaelfte);
  assert.equal(cola.literOhnePuffer, Math.round((softdrinks.literOhnePuffer / 2) * 100) / 100);
  assert.equal(fanta.literOhnePuffer, Math.round((softdrinks.literOhnePuffer / 2) * 100) / 100);
});

test('calculate setzt ratenQuelle auf "kategorie-verteilung" wenn Kategorie bekannt', () => {
  const result = _internal.calculate(
      {
        eventName: 'Test',
        durationHours: 2,
        guests: {adults: 10, children: 0},
        season: 'sommer',
        eventType: 'familienfeier',
        categories: ['bier'],
        customDrinkIds: ['koelsch'],
        pufferProzent: 0,
      },
      DRINK_WEIGHTS,
      {
        koelsch: {
          name: 'Kölsch',
          kategorie: 'bier',
          einheiten: [{einheitsgroesse: 0.5, gebindeinheit: 'Flasche'}],
        },
      },
  );

  const koelsch = result.ergebnis.find((item) => item.kategorie === 'koelsch');
  assert.ok(koelsch);
  assert.equal(koelsch.ratenQuelle, 'kategorie-verteilung');
  assert.equal(koelsch.drinkKategorie, 'bier');
});

test('calculate verteilt Bier-Kategoriebedarf auch auf Biervarianten (Unterkategorien)', () => {
  const result = _internal.calculate(
      {
        eventName: 'Test',
        durationHours: 4,
        guests: {adults: 20, children: 0},
        season: 'uebergang',
        eventType: 'familienfeier',
        categories: ['bier'],
        customDrinkIds: ['koelsch', 'weizen'],
        pufferProzent: 0,
      },
      DRINK_WEIGHTS,
      {
        koelsch: {
          name: 'Kölsch',
          kategorie: 'bier_koelsch',
          einheiten: [{einheitsgroesse: 0.5, gebindeinheit: 'Flasche'}],
        },
        weizen: {
          name: 'Weizen',
          kategorie: 'bier_weizen',
          einheiten: [{einheitsgroesse: 0.5, gebindeinheit: 'Flasche'}],
        },
      },
  );

  const bier = result.ergebnis.find((item) => item.kategorie === 'bier');
  const koelsch = result.ergebnis.find((item) => item.kategorie === 'koelsch');
  const weizen = result.ergebnis.find((item) => item.kategorie === 'weizen');

  assert.ok(bier, 'bier Kategorie vorhanden');
  assert.ok(koelsch);
  assert.ok(weizen);

  // Jede Biervariante erhaelt die Haelfte des Bier-Kategoriebedarfs.
  const erwarteteHaelfte = Math.round((bier.literMitPuffer / 2) * 100) / 100;
  assert.equal(koelsch.literMitPuffer, erwarteteHaelfte);
  assert.equal(weizen.literMitPuffer, erwarteteHaelfte);
  assert.equal(koelsch.drinkKategorie, 'bier_koelsch');
  assert.equal(weizen.drinkKategorie, 'bier_weizen');
});

test('calculate berechnet anzahlGebinde fuer Getraenke mit verteiltem Kategoriebedarf', () => {
  const result = _internal.calculate(
      {
        eventName: 'Test',
        durationHours: 4,
        guests: {adults: 10, children: 0},
        season: 'sommer',
        eventType: 'familienfeier',
        categories: ['wasser'],
        customDrinkIds: ['mineralwasser'],
        pufferProzent: 0,
      },
      DRINK_WEIGHTS,
      {
        mineralwasser: {
          name: 'Mineralwasser',
          kategorie: 'wasser',
          einheiten: [{einheitsgroesse: 1.5, gebindeinheit: 'PET-Flasche'}],
        },
      },
  );

  const mineralwasser = result.ergebnis.find((item) => item.kategorie === 'mineralwasser');
  assert.ok(mineralwasser);
  assert.ok(mineralwasser.literMitPuffer > 0);
  assert.equal(mineralwasser.anzahlGebinde, Math.ceil(mineralwasser.literMitPuffer / 1.5));
});

test('calculate behaelt null-Liter fuer Getraenke ohne Kategorie-Zuordnung', () => {
  const result = _internal.calculate(
      {
        eventName: 'Test',
        durationHours: 4,
        guests: {adults: 10, children: 0},
        season: 'sommer',
        eventType: 'familienfeier',
        categories: ['softdrinks'],
        customDrinkIds: ['unbekannt'],
        pufferProzent: 0,
      },
      DRINK_WEIGHTS,
      {
        unbekannt: {
          name: 'Unbekanntes Getraenk',
          // keine kategorie
          einheiten: [{einheitsgroesse: 0.33, gebindeinheit: 'Dose'}],
        },
      },
  );

  const unbekannt = result.ergebnis.find((item) => item.kategorie === 'unbekannt');
  assert.ok(unbekannt);
  assert.equal(unbekannt.literOhnePuffer, null);
  assert.equal(unbekannt.literMitPuffer, null);
  assert.equal(unbekannt.anzahlGebinde, null);
  assert.equal(unbekannt.ratenQuelle, 'benutzerdefiniert');
  assert.equal(unbekannt.drinkKategorie, null);
});

test('calculate teilt Kategoriebedarf auf drei Getraenke einer Kategorie auf', () => {
  const result = _internal.calculate(
      {
        eventName: 'Test',
        durationHours: 3,
        guests: {adults: 9, children: 0},
        season: 'sommer',
        eventType: 'familienfeier',
        categories: ['softdrinks'],
        customDrinkIds: ['cola', 'fanta', 'sprite'],
        pufferProzent: 0,
      },
      DRINK_WEIGHTS,
      {
        cola: {
          name: 'Cola',
          kategorie: 'softdrinks',
          einheiten: [{einheitsgroesse: 0.5, gebindeinheit: 'Flasche'}],
        },
        fanta: {
          name: 'Fanta',
          kategorie: 'softdrinks',
          einheiten: [{einheitsgroesse: 0.5, gebindeinheit: 'Flasche'}],
        },
        sprite: {
          name: 'Sprite',
          kategorie: 'softdrinks',
          einheiten: [{einheitsgroesse: 0.5, gebindeinheit: 'Flasche'}],
        },
      },
  );

  const softdrinks = result.ergebnis.find((item) => item.kategorie === 'softdrinks');
  const cola = result.ergebnis.find((item) => item.kategorie === 'cola');
  const fanta = result.ergebnis.find((item) => item.kategorie === 'fanta');
  const sprite = result.ergebnis.find((item) => item.kategorie === 'sprite');

  assert.ok(softdrinks);
  assert.ok(cola);
  assert.ok(fanta);
  assert.ok(sprite);

  const erwartetesDrittel = Math.round((softdrinks.literMitPuffer / 3) * 100) / 100;
  assert.equal(cola.literMitPuffer, erwartetesDrittel);
  assert.equal(fanta.literMitPuffer, erwartetesDrittel);
  assert.equal(sprite.literMitPuffer, erwartetesDrittel);
});

test('calculate verteilt Kategoriebedarf gewichtet anhand event-spezifischer Faktoren', () => {
  const result = _internal.calculate(
      {
        eventName: 'Test',
        durationHours: 3,
        guests: {adults: 9, children: 0},
        season: 'sommer',
        eventType: 'familienfeier',
        categories: ['softdrinks'],
        customDrinkIds: ['cola', 'fanta', 'sprite'],
        drinkDistributionFactors: {cola: 1.0, fanta: 1.0, sprite: 1.5},
        pufferProzent: 0,
      },
      DRINK_WEIGHTS,
      {
        cola: {
          name: 'Cola',
          kategorie: 'softdrinks',
          einheiten: [{einheitsgroesse: 0.5, gebindeinheit: 'Flasche'}],
        },
        fanta: {
          name: 'Fanta',
          kategorie: 'softdrinks',
          einheiten: [{einheitsgroesse: 0.5, gebindeinheit: 'Flasche'}],
        },
        sprite: {
          name: 'Sprite',
          kategorie: 'softdrinks',
          einheiten: [{einheitsgroesse: 0.5, gebindeinheit: 'Flasche'}],
        },
      },
  );

  const softdrinks = result.ergebnis.find((item) => item.kategorie === 'softdrinks');
  const cola = result.ergebnis.find((item) => item.kategorie === 'cola');
  const fanta = result.ergebnis.find((item) => item.kategorie === 'fanta');
  const sprite = result.ergebnis.find((item) => item.kategorie === 'sprite');

  assert.ok(softdrinks);
  assert.ok(cola);
  assert.ok(fanta);
  assert.ok(sprite);

  const sumFactors = 3.5;
  const round2 = (value) => Math.round(value * 100) / 100;
  assert.equal(cola.literOhnePuffer, round2(softdrinks.literOhnePuffer * (1 / sumFactors)));
  assert.equal(fanta.literOhnePuffer, round2(softdrinks.literOhnePuffer * (1 / sumFactors)));
  assert.equal(sprite.literOhnePuffer, round2(softdrinks.literOhnePuffer * (1.5 / sumFactors)));
});

test('calculate nutzt default distributionFactor 1.0 bei ungueltigen Event-Werten', () => {
  const result = _internal.calculate(
      {
        eventName: 'Test',
        durationHours: 4,
        guests: {adults: 10, children: 0},
        season: 'sommer',
        eventType: 'familienfeier',
        categories: ['softdrinks'],
        customDrinkIds: ['cola', 'fanta'],
        drinkDistributionFactors: {cola: 5.0}, // ungueltig -> default 1.0
        pufferProzent: 0,
      },
      DRINK_WEIGHTS,
      {
        cola: {
          name: 'Cola',
          kategorie: 'softdrinks',
          einheiten: [{einheitsgroesse: 0.5, gebindeinheit: 'Flasche'}],
        },
        fanta: {
          name: 'Fanta',
          kategorie: 'softdrinks',
          einheiten: [{einheitsgroesse: 0.5, gebindeinheit: 'Flasche'}],
        },
      },
  );

  const cola = result.ergebnis.find((item) => item.kategorie === 'cola');
  const fanta = result.ergebnis.find((item) => item.kategorie === 'fanta');
  assert.ok(cola);
  assert.ok(fanta);
  assert.equal(cola.literOhnePuffer, fanta.literOhnePuffer);
});

test('calculate verteilt bier und bier_alkoholfrei in getrennten Budgets', () => {
  const result = _internal.calculate(
      {
        eventName: 'Test',
        durationHours: 4,
        guests: {adults: 20, children: 0},
        season: 'uebergang',
        eventType: 'familienfeier',
        categories: ['bier', 'bier_alkoholfrei'],
        customDrinkIds: ['pils', 'weizen', 'alkfrei'],
        drinkDistributionFactors: {pils: 2.0, weizen: 1.0, alkfrei: 0.5},
        pufferProzent: 0,
      },
      DRINK_WEIGHTS,
      {
        pils: {
          name: 'Pils',
          kategorie: 'bier',
          einheiten: [{einheitsgroesse: 0.5, gebindeinheit: 'Flasche'}],
        },
        weizen: {
          name: 'Weizen',
          kategorie: 'bier',
          einheiten: [{einheitsgroesse: 0.5, gebindeinheit: 'Flasche'}],
        },
        alkfrei: {
          name: 'Alkoholfrei',
          kategorie: 'bier_alkoholfrei',
          einheiten: [{einheitsgroesse: 0.5, gebindeinheit: 'Flasche'}],
        },
      },
  );

  const bier = result.ergebnis.find((item) => item.kategorie === 'bier');
  const bierAlkoholfrei = result.ergebnis.find((item) => item.kategorie === 'bier_alkoholfrei');
  const pils = result.ergebnis.find((item) => item.kategorie === 'pils');
  const weizen = result.ergebnis.find((item) => item.kategorie === 'weizen');
  const alkfrei = result.ergebnis.find((item) => item.kategorie === 'alkfrei');

  assert.ok(bier);
  assert.ok(bierAlkoholfrei);
  assert.ok(pils);
  assert.ok(weizen);
  assert.ok(alkfrei);

  const round2 = (value) => Math.round(value * 100) / 100;
  assert.equal(pils.literOhnePuffer, round2(bier.literOhnePuffer * (2 / 3)));
  assert.equal(weizen.literOhnePuffer, round2(bier.literOhnePuffer * (1 / 3)));
  assert.equal(alkfrei.literOhnePuffer, bierAlkoholfrei.literOhnePuffer);
});

test('calculate verteilt Softdrink-Kategoriebedarf auf einzelnes Getraenk ohne Bier-Umverteilung', () => {
  // Neue Semantik: Jede Kategorie behaelt ihr eigenes Budget.
  // bier hat keine Getraenke und behaelt sein Budget; cola bekommt nur den softdrinks-Anteil.
  const result = _internal.calculate(
      {
        eventName: 'Test',
        durationHours: 4,
        guests: {adults: 10, children: 0},
        season: 'sommer',
        eventType: 'familienfeier',
        categories: ['softdrinks', 'bier'],
        customDrinkIds: ['cola'],
        pufferProzent: 0,
      },
      DRINK_WEIGHTS,
      {
        cola: {
          name: 'Cola',
          kategorie: 'softdrinks',
          einheiten: [{einheitsgroesse: 0.5, gebindeinheit: 'Flasche', einheitenProGebinde: 1}],
        },
      },
  );

  const softdrinks = result.ergebnis.find((item) => item.kategorie === 'softdrinks');
  const bier = result.ergebnis.find((item) => item.kategorie === 'bier');
  const cola = result.ergebnis.find((item) => item.kategorie === 'cola');

  assert.ok(softdrinks, 'softdrinks Kategorie vorhanden');
  assert.ok(bier, 'bier Kategorie vorhanden');
  assert.ok(cola, 'cola Getraenk vorhanden');

  // cola erhaelt nur den softdrinks-Bedarf (NICHT den bier-Bedarf).
  assert.equal(cola.literMitPuffer, softdrinks.literMitPuffer);
  assert.equal(cola.ratenQuelle, 'kategorie-verteilung');
});

test('calculate gibt jedem Getraenk nur den Bedarf seiner eigenen Kategorie', () => {
  // Neue Semantik: Kategorien ohne Getraenke behalten ihr Budget und werden nicht umverteilt.
  // bier und wein haben keine Getraenke; softdrinks hat cola, wasser hat mineralwasser.
  const result = _internal.calculate(
      {
        eventName: 'Test',
        durationHours: 4,
        guests: {adults: 10, children: 0},
        season: 'sommer',
        eventType: 'familienfeier',
        categories: ['softdrinks', 'wasser', 'bier', 'wein'],
        customDrinkIds: ['cola', 'mineralwasser'],
        pufferProzent: 0,
      },
      DRINK_WEIGHTS,
      {
        cola: {
          name: 'Cola',
          kategorie: 'softdrinks',
          einheiten: [{einheitsgroesse: 0.5, gebindeinheit: 'Flasche', einheitenProGebinde: 1}],
        },
        mineralwasser: {
          name: 'Mineralwasser',
          kategorie: 'wasser',
          einheiten: [{einheitsgroesse: 1.5, gebindeinheit: 'PET-Flasche', einheitenProGebinde: 1}],
        },
      },
  );

  const softdrinks = result.ergebnis.find((item) => item.kategorie === 'softdrinks');
  const wasser = result.ergebnis.find((item) => item.kategorie === 'wasser');
  const cola = result.ergebnis.find((item) => item.kategorie === 'cola');
  const mw = result.ergebnis.find((item) => item.kategorie === 'mineralwasser');

  assert.ok(cola, 'cola vorhanden');
  assert.ok(mw, 'mineralwasser vorhanden');

  // cola bekommt nur softdrinks-Budget, mineralwasser nur wasser-Budget (keine Umverteilung von bier/wein).
  assert.equal(cola.literMitPuffer, softdrinks.literMitPuffer);
  assert.equal(mw.literMitPuffer, wasser.literMitPuffer);
});

test('calculate 1 Person 4 Stunden bier+softdrinks mit 2 Softdrinks: jeder Drink bekommt 0,50 L', () => {
  // Fehlerszenario: categories: ['bier', 'softdrinks'], 1 Person, 4h, 2 Softdrinks.
  // bier erhaelt 0,260 Gewicht (0,221 + 0,039 bier_alkoholfrei-Fallback), softdrinks 0,260.
  // totalRawWeight = 0,520 -> bier = 1,00 L, softdrinks = 1,00 L.
  // Jeder der 2 Softdrinks bekommt 1,00 / 2 = 0,50 L (kein Umverteilen des Bier-Budgets).
  const result = _internal.calculate(
      {
        eventName: 'Test',
        durationHours: 4,
        guests: {adults: 1, children: 0},
        season: 'uebergang',
        eventType: 'familienfeier',
        categories: ['bier', 'softdrinks'],
        customDrinkIds: ['cola', 'fanta'],
        pufferProzent: 0,
      },
      DRINK_WEIGHTS,
      {
        cola: {
          name: 'Cola',
          kategorie: 'softdrinks',
          einheiten: [{einheitsgroesse: 0.5, gebindeinheit: 'Flasche'}],
        },
        fanta: {
          name: 'Fanta',
          kategorie: 'softdrinks',
          einheiten: [{einheitsgroesse: 0.5, gebindeinheit: 'Flasche'}],
        },
      },
  );

  const bier = result.ergebnis.find((item) => item.kategorie === 'bier');
  const softdrinks = result.ergebnis.find((item) => item.kategorie === 'softdrinks');
  const cola = result.ergebnis.find((item) => item.kategorie === 'cola');
  const fanta = result.ergebnis.find((item) => item.kategorie === 'fanta');

  assert.ok(bier, 'bier Kategorie vorhanden');
  assert.ok(softdrinks, 'softdrinks Kategorie vorhanden');
  assert.ok(cola, 'cola vorhanden');
  assert.ok(fanta, 'fanta vorhanden');

  assert.equal(bier.literOhnePuffer, 1.0, 'bier = 1,00 L');
  assert.equal(softdrinks.literOhnePuffer, 1.0, 'softdrinks = 1,00 L');
  assert.equal(cola.literOhnePuffer, 0.5, 'cola = 0,50 L');
  assert.equal(fanta.literOhnePuffer, 0.5, 'fanta = 0,50 L');
});

test('calculate addiert bier_alkoholfrei Gewicht NICHT zu bier, wenn bier_alkoholfrei angeboten wird', () => {
  // Wenn bier_alkoholfrei explizit angeboten wird, deckt es die alkoholfreie Bier-Gruppe ab.
  // bier_alkoholfrei-Fallback darf dann NICHT ausgeloest werden.
  // bier-Gewicht: 0,221, bier_alkoholfrei: 0,039, softdrinks: 0,260
  // totalRawWeight = 0,221 + 0,039 + 0,260 = 0,520
  const result = _internal.calculate(
      {
        eventName: 'Test',
        durationHours: 4,
        guests: {adults: 1, children: 0},
        season: 'uebergang',
        eventType: 'familienfeier',
        categories: ['bier', 'bier_alkoholfrei', 'softdrinks'],
        pufferProzent: 0,
      },
      DRINK_WEIGHTS,
      {},
  );

  const bier = result.ergebnis.find((item) => item.kategorie === 'bier');
  const bierAlkoholfrei = result.ergebnis.find((item) => item.kategorie === 'bier_alkoholfrei');
  const softdrinks = result.ergebnis.find((item) => item.kategorie === 'softdrinks');

  assert.ok(bier, 'bier Kategorie vorhanden');
  assert.ok(bierAlkoholfrei, 'bier_alkoholfrei Kategorie vorhanden');
  assert.ok(softdrinks, 'softdrinks Kategorie vorhanden');

  // bier_alkoholfrei ist direktes Kind von bier -> kein Fallback, eigene Gewichtung 0,039
  // totalRawWeight = 0,221 + 0,039 + 0,260 = 0,520
  // bier: 2,0 * (0,221 / 0,520) = 0,85
  // bier_alkoholfrei: 2,0 * (0,039 / 0,520) = 0,15
  // softdrinks: 2,0 * (0,260 / 0,520) = 1,00
  assert.equal(bier.literOhnePuffer, 0.85, 'bier = 0,85 L (kein bier_alkoholfrei-Fallback)');
  assert.equal(bierAlkoholfrei.literOhnePuffer, 0.15, 'bier_alkoholfrei = 0,15 L (eigene Gewichtung)');
  assert.equal(softdrinks.literOhnePuffer, 1.00, 'softdrinks = 1,00 L');
});

test('calculate weist custom drink mit bier_alkoholfrei-Kategorie das bier_alkoholfrei-Budget zu, wenn es explizit angeboten wird', () => {
  // Bug-Szenario: categories: ['bier', 'bier_alkoholfrei']
  // Custom Drink 'Bitburger 0,0%' mit kategorie: 'bier_alkoholfrei'
  // Da 'bier_alkoholfrei' explizit in categories, soll der Drink das bier_alkoholfrei-Budget erhalten,
  // NICHT das bier-Budget (das war der Bug: resolveTopLevelCategory('bier_alkoholfrei') = 'bier').
  // bier-Gewicht: 0,221, bier_alkoholfrei: 0,039
  // totalRawWeight = 0,221 + 0,039 = 0,260
  // totalBeverage = 1 * 0.5 L/h * 4 h * 1.0 (uebergang) = 2.0 L
  // bier: 2.0 * (0,221 / 0,260) = 1.70 L
  // bier_alkoholfrei: 2.0 * (0,039 / 0,260) = 0.30 L
  const result = _internal.calculate(
      {
        eventName: 'Test',
        durationHours: 4,
        guests: {adults: 1, children: 0},
        season: 'uebergang',
        eventType: 'familienfeier',
        categories: ['bier', 'bier_alkoholfrei'],
        customDrinkIds: ['bitburger-0-0'],
        pufferProzent: 0,
      },
      DRINK_WEIGHTS,
      {
        'bitburger-0-0': {
          name: 'Bitburger 0,0%',
          kategorie: 'bier_alkoholfrei',
          einheiten: [{einheitsgroesse: 0.5, gebindeinheit: 'Flasche'}],
        },
      },
  );

  const bier = result.ergebnis.find((item) => item.kategorie === 'bier');
  const bierAlkoholfrei = result.ergebnis.find((item) => item.kategorie === 'bier_alkoholfrei');
  const bitburger = result.ergebnis.find((item) => item.kategorie === 'bitburger-0-0');

  assert.ok(bier, 'bier Kategorie vorhanden');
  assert.ok(bierAlkoholfrei, 'bier_alkoholfrei Kategorie vorhanden');
  assert.ok(bitburger, 'custom drink vorhanden');
  assert.equal(bitburger.drinkKategorie, 'bier_alkoholfrei');

  // Bitburger soll das bier_alkoholfrei-Budget erhalten, nicht das bier-Budget.
  assert.equal(bitburger.literOhnePuffer, bierAlkoholfrei.literOhnePuffer,
      'Bitburger soll bier_alkoholfrei-Budget erhalten');
  assert.notEqual(bitburger.literOhnePuffer, bier.literOhnePuffer,
      'Bitburger soll NICHT das bier-Budget erhalten');
  assert.equal(bitburger.ratenQuelle, 'kategorie-verteilung');
});

test('calculate leitet Kategorien mit eigenem Budget aus custom drinks ab, wenn event.categories leer ist', () => {
  const result = _internal.calculate(
      {
        eventName: 'Test',
        durationHours: 4,
        guests: {adults: 10, children: 0},
        season: 'uebergang',
        eventType: 'familienfeier',
        categories: [],
        customDrinkIds: ['bitburger-0-0'],
        pufferProzent: 0,
      },
      DRINK_WEIGHTS,
      {
        'bitburger-0-0': {
          name: 'Bitburger 0,0%',
          kategorie: 'bier_alkoholfrei',
          einheiten: [{einheitsgroesse: 0.5, gebindeinheit: 'Flasche'}],
        },
      },
  );

  const standardCategories = result.ergebnis.filter((item) => !item.isCustomDrink);
  const bierAlkoholfrei = result.ergebnis.find((item) => item.kategorie === 'bier_alkoholfrei');
  const bitburger = result.ergebnis.find((item) => item.kategorie === 'bitburger-0-0');

  assert.equal(standardCategories.length, 1, 'nur eine Standardkategorie wird berechnet');
  assert.ok(bierAlkoholfrei, 'bier_alkoholfrei ist als Kategorie mit eigenem Budget vorhanden');
  assert.ok(bitburger, 'custom drink vorhanden');
  assert.equal(bitburger.drinkKategorie, 'bier_alkoholfrei');
  assert.equal(bitburger.literOhnePuffer, bierAlkoholfrei.literOhnePuffer);
  assert.equal(bitburger.literMitPuffer, bierAlkoholfrei.literMitPuffer);
});

/** Getraenke aller Mitglieder, je Eintrag 'besitzer/getraenk': daten */
const bibliothek = (getraenke) => {
  const docs = Object.entries(getraenke).map(([pfad, daten]) => {
    const [besitzer, id] = pfad.split('/');
    return {id, ref: {parent: {parent: {id: besitzer}}}, data: () => daten};
  });
  return {collectionGroup: (name) => ({limit: () => ({get: async () => ({docs: name === 'customDrinks' ? docs : []})})})};
};
const FLASCHE = {einheitsgroesse: 0.75, gebindeinheit: 'Flasche', einheitenProGebinde: 1};
const KARTON = {einheitsgroesse: 4.5, gebindeinheit: 'Karton', einheitenProGebinde: 6};

test('loadCustomDrinks uebernimmt fuer predefined_mineralwasser die eigenen einheiten, nicht die anderer', async () => {
  const eigene = [{einheitsgroesse: 1.5, gebindeinheit: 'Kasten', einheitenProGebinde: 6}];
  const db = bibliothek({
    'anna/predefined_mineralwasser': {einheiten: [FLASCHE]},
    'user-1/predefined_mineralwasser': {name: 'Mineralwasser (falsch)', kategorie: 'softdrinks', einheiten: eigene},
  });

  const {predefined_mineralwasser: wasser} = await _internal.loadCustomDrinks(db, 'user-1', ['predefined_mineralwasser']);

  assert.deepEqual(wasser, {name: 'Mineralwasser', kategorie: 'wasser', einheiten: eigene, predefined: true});
});

test('loadCustomDrinks verwendet fallback fuer predefined_mineralwasser ohne eigenes Dokument', async () => {
  const db = bibliothek({'anna/predefined_mineralwasser': {einheiten: [FLASCHE]}});

  const {predefined_mineralwasser: wasser} = await _internal.loadCustomDrinks(db, 'user-1', ['predefined_mineralwasser']);

  assert.deepEqual(wasser, {
    name: 'Mineralwasser',
    kategorie: 'wasser',
    einheiten: [{einheitsgroesse: 1.0, gebindeinheit: 'Flasche', einheitenProGebinde: 1}],
    predefined: true,
  });
});

/** Rechnet ein Event von user-1 mit einer Flasche Wein, Getraenk 'riesling' */
const rechneMitRiesling = async (getraenke, event = {}) => _internal.calculate(
    {
      durationHours: 4,
      guests: {adults: 10, children: 0},
      categories: ['wein'],
      customDrinkIds: ['riesling'],
      pufferProzent: 0,
      ...event,
    },
    DRINK_WEIGHTS,
    await _internal.loadCustomDrinks(bibliothek(getraenke), 'user-1', ['riesling']),
);

test('ein Getraenk eines anderen Mitglieds steht auf der Einkaufsliste (Tech-Check F35)', async () => {
  const {ergebnis, warnungen} = await rechneMitRiesling({
    'anna/riesling': {name: 'Riesling', kategorie: 'wein_weisswein', einheiten: [FLASCHE]},
  });

  const [wein, riesling] = ergebnis;
  assert.equal(wein.hasCustomDrinkCoverage, true);
  assert.equal(riesling.drinkLabel, 'Riesling');
  assert.equal(riesling.literMitPuffer, wein.literMitPuffer);
  assert.equal(riesling.anzahlGebinde, Math.ceil(wein.literMitPuffer / 0.75));
  assert.deepEqual(warnungen, []);
});

test('ergaenzte Einheiten zaehlen mit, auch zu fremden Getraenken und in der Reihenfolge der App', async () => {
  const {ergebnis} = await rechneMitRiesling({
    'anna/riesling': {name: 'Riesling', kategorie: 'wein', einheiten: [FLASCHE]},
    'ben/riesling': {extendsOwnerId: 'anna', einheiten: [{...FLASCHE, einheitsgroesse: 1.5}]},
    'user-1/riesling': {extendsOwnerId: 'anna', einheiten: [KARTON]},
  }, {drinkSelectedEinheiten: {riesling: [2]}});

  const riesling = ergebnis.find(({isCustomDrink}) => isCustomDrink);
  assert.equal(riesling.drinkLabel, 'Riesling');
  assert.equal(riesling.gebinde, 'Karton');
  assert.equal(riesling.gebindeGroesseLiter, 4.5);
});

test('ein geloeschtes Getraenk fehlt und wird genannt, auch wenn noch Einheiten dazu da sind', async () => {
  const {ergebnis, warnungen} = await rechneMitRiesling({'user-1/riesling': {extendsOwnerId: 'anna', einheiten: [KARTON]}});

  assert.equal(ergebnis.some(({isCustomDrink}) => isCustomDrink), false);
  assert.equal(warnungen.length, 1);
});

test('calculate erzeugt fuer "predefined_mineralwasser" keine Warnung und eine isPredefinedDrink-Zeile', () => {
  const result = _internal.calculate(
      {
        eventName: 'Test',
        durationHours: 6,
        guests: {adults: 10, children: 0},
        season: 'sommer',
        eventType: 'familienfeier',
        categories: ['wasser'],
        customDrinkIds: ['predefined_mineralwasser'],
        pufferProzent: 0,
      },
      DRINK_WEIGHTS,
      {
        predefined_mineralwasser: {
          name: 'Mineralwasser',
          kategorie: 'wasser',
          einheiten: [],
          predefined: true,
        },
      },
  );

  const wasser = result.ergebnis.find((item) => item.kategorie === 'wasser');
  const predefinedRow = result.ergebnis.find((item) => item.kategorie === 'predefined_mineralwasser');

  assert.equal(result.warnungen.length, 0, 'keine Warnung fuer bekanntes vordefiniertes Getraenk');
  assert.ok(wasser, 'wasser-Kategorie wird normal berechnet');
  assert.ok(wasser.literOhnePuffer > 0);
  assert.ok(predefinedRow, 'eigene Zeile fuer das vordefinierte Getraenk wird erzeugt');
  assert.equal(predefinedRow.isPredefinedDrink, true, 'Zeile ist als isPredefinedDrink markiert');
  assert.equal(predefinedRow.drinkLabel, 'Mineralwasser', 'drinkLabel ist gesetzt');
  assert.equal(predefinedRow.drinkKategorie, 'wasser', 'drinkKategorie ist gesetzt');
  assert.equal(predefinedRow.gebindeGroesseLiter, null, 'Kategorie-Zeile liefert keine Gebinde-Daten mehr (kommen aus einheiten)');
  assert.equal(predefinedRow.literOhnePuffer, wasser.literOhnePuffer, 'Literbedarf aus Kategorie-Zeile uebernommen');
});
