/**
 * 1.000 zufällige Menüs (Paket 7, „Fertig, wenn“): Der Planer liefert nie einen ungültigen Plan, höchstens eine
 * Begründung. Ohne Urteil darf er bei höchstens 1 % bleiben.
 */
import { planeAblauf } from './planer';
import { pruefePlan } from './pruefer';
import { zufallsmenue } from './__fixtures__/zufallsmenue';

const MENUES = 1000;

it(`liefert bei ${MENUES} zufälligen Menüs nie einen ungültigen Plan`, () => {
  const zahl = { plan: 0, absage: 0, ohneUrteil: 0 };
  for (let nummer = 1; nummer <= MENUES; nummer++) {
    const menue = zufallsmenue(nummer);
    const plan = planeAblauf(menue);
    if (plan.ok) {
      zahl.plan++;
      const verstoesse = pruefePlan({ ...menue, zeilen: plan.zeilen, hinweise: plan.hinweise });
      if (verstoesse.length > 0) throw new Error(`Menü ${nummer}: ${JSON.stringify(verstoesse)}`);
      continue;
    }
    // Hier hätte der Planer selbst einen kaputten Plan gebaut und nur der Prüfer ihn aufgehalten.
    if (plan.fehler || plan.verstoesse) throw new Error(`Menü ${nummer}: ${JSON.stringify(plan)}`);
    if (!plan.bewiesen) zahl.ohneUrteil++;
    else {
      zahl.absage++;
      if (plan.konflikte.length === 0) throw new Error(`Menü ${nummer}: Absage ohne Begründung`);
    }
  }
  expect(zahl.plan).toBeGreaterThan(200);
  expect(zahl.absage).toBeGreaterThan(200);
  expect(zahl.ohneUrteil).toBeLessThanOrEqual(MENUES / 100);
}, 60000);
