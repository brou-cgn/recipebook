/**
 * 1.000 zufällige Menüs (Paket 7, „Fertig, wenn“): Der Planer liefert nie einen ungültigen Plan, höchstens eine
 * Begründung. Ohne Urteil darf er bei höchstens 1 % bleiben.
 */
import { findeAuswege } from './auswege';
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

it('bietet bei zufälligen Absagen nur Auswege an, mit denen der Plan aufgeht', () => {
  const zahl = { absagen: 0, mitAusweg: 0 };
  for (let nummer = 1; zahl.absagen < 150; nummer++) {
    const menue = zufallsmenue(nummer);
    const absage = planeAblauf(menue);
    if (absage.ok) continue;
    zahl.absagen++;
    const auswege = findeAuswege(menue, absage);
    if (auswege.length > 0) zahl.mitAusweg++;
    for (const { schritte, eingabe } of auswege) {
      if (!eingabe.gaenge.some((gang) => gang.gerichte.length > 0)) continue;
      const plan = planeAblauf(eingabe);
      const verstoesse = plan.ok ? pruefePlan({ ...eingabe, zeilen: plan.zeilen, hinweise: plan.hinweise }) : ['kein Plan'];
      if (verstoesse.length > 0) throw new Error(`Menü ${nummer}, ${JSON.stringify(schritte)}: ${JSON.stringify(verstoesse)}`);
    }
  }
  expect(zahl.mitAusweg).toBeGreaterThan(120);
}, 60000);
