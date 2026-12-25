/**
 * 1.000 zufällige Menüs (Paket 7, „Fertig, wenn“): Der Planer liefert nie einen ungültigen Plan, höchstens eine
 * Begründung. Ohne Urteil darf er bei höchstens 1 % bleiben.
 */
import { findeAuswege } from './auswege';
import { findeUnmoeglichenTeil, zaehleGriffe } from './begruendung';
import { baueModell } from './modell';
import { planeAblauf } from './planer';
import { pruefePlan } from './pruefer';
import { regelnMit } from './regeln';
import { sucheInAnlaeufen } from './suche';
import { eingebaut, mitStufen, mitVerlinkten, zufallsmenue } from './__fixtures__/zufallsmenue';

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

it('plant auch mit verlinkten Rezepten und „am Vortag kochen“ nie ungültig', () => {
  const zahl = { plan: 0, absage: 0, ohneUrteil: 0, amVortag: 0 };
  for (let nummer = 1; nummer <= 500; nummer++) {
    const menue = mitVerlinkten(nummer);
    const plan = planeAblauf(menue);
    if (!plan.ok) {
      if (plan.fehler || plan.verstoesse) throw new Error(`Menü ${nummer}: ${JSON.stringify(plan)}`);
      if (!plan.bewiesen) zahl.ohneUrteil++;
      else {
        zahl.absage++;
        if (plan.konflikte.length === 0) throw new Error(`Menü ${nummer}: Absage ohne Begründung`);
      }
      continue;
    }
    zahl.plan++;
    if (menue.gaenge.some(({ gerichte }) => gerichte.some(({ vortag }) => vortag))) zahl.amVortag++;
    const verstoesse = pruefePlan({ ...menue, zeilen: plan.zeilen, hinweise: plan.hinweise });
    if (verstoesse.length > 0) throw new Error(`Menü ${nummer}: ${JSON.stringify(verstoesse)}`);
  }
  expect(zahl.plan).toBeGreaterThan(50);
  expect(zahl.absage).toBeGreaterThan(50);
  expect(zahl.amVortag).toBeGreaterThan(20);
  expect(zahl.ohneUrteil).toBeLessThanOrEqual(10);
}, 60000);

it('kommt zum selben Urteil, ob ein Rezept verlinkt oder fest eingebaut ist', () => {
  const zahl = { plan: 0, absage: 0 };
  for (let nummer = 1; nummer <= 400; nummer++) {
    const menue = mitVerlinkten(nummer, { vortag: false });
    const zusammen = eingebaut(menue);
    if (!zusammen) continue;
    const [a, b] = [menue, zusammen].map((eingabe) => planeAblauf({ ...eingabe, regeln: { ...eingabe.regeln, pufferAnteil: 0 } }));
    if ([a, b].some((plan) => !plan.ok && !plan.bewiesen)) continue;
    if (a.ok !== b.ok) throw new Error(`Menü ${nummer}: verlinkt ${a.ok}, eingebaut ${b.ok}`);
    zahl[a.ok ? 'plan' : 'absage']++;
  }
  expect(zahl.plan).toBeGreaterThan(20);
  expect(zahl.absage).toBeGreaterThan(20);
}, 60000);

it(`liefert auch mit Wartestufen bei ${MENUES} zufälligen Menüs nie einen ungültigen Plan`, () => {
  const zahl = { plan: 0, absage: 0, ohneUrteil: 0, kalt: 0, abgedeckt: 0, aufgewaermt: 0, vorarbeitFertig: 0 };
  for (let nummer = 1; nummer <= MENUES; nummer++) {
    // Jedes vierte mit verlinkten Rezepten und „am Vortag kochen“
    const menue = mitStufen(nummer % 4 === 0 ? mitVerlinkten(nummer) : zufallsmenue(nummer), nummer);
    const plan = planeAblauf(menue);
    if (plan.ok) {
      zahl.plan++;
      if (plan.hinweise.some(({ art }) => art === 'kalt_stellen')) zahl.kalt++;
      if (plan.hinweise.some(({ art }) => art === 'abdecken')) zahl.abgedeckt++;
      if (plan.zeilen.some(({ art }) => art === 'aufwaermen')) zahl.aufgewaermt++;
      if (plan.hinweise.some(({ art }) => art === 'vorarbeit_fertig')) zahl.vorarbeitFertig++;
      const verstoesse = pruefePlan({ ...menue, zeilen: plan.zeilen, hinweise: plan.hinweise });
      if (verstoesse.length > 0) throw new Error(`Menü ${nummer}: ${JSON.stringify(verstoesse)}`);
      continue;
    }
    if (plan.fehler || plan.verstoesse) throw new Error(`Menü ${nummer}: ${JSON.stringify(plan)}`);
    if (!plan.bewiesen) zahl.ohneUrteil++;
    else {
      zahl.absage++;
      if (plan.konflikte.length === 0) throw new Error(`Menü ${nummer}: Absage ohne Begründung`);
    }
  }
  expect(zahl.plan).toBeGreaterThan(400);
  expect(zahl.absage).toBeGreaterThan(200);
  expect(zahl.kalt).toBeGreaterThan(200);
  expect(zahl.abgedeckt).toBeGreaterThan(50);
  expect(zahl.aufgewaermt).toBeGreaterThan(50);
  expect(zahl.vorarbeitFertig).toBeGreaterThan(zahl.plan * 0.8);
  expect(zahl.ohneUrteil).toBeLessThanOrEqual(MENUES / 100);
}, 60000);

it('sagt nur dann nach einem kurzen Blick ab, wenn auch die Suche keinen Plan findet', () => {
  let sicher = 0;
  for (let nummer = 1; nummer <= 400; nummer++) {
    const menue = nummer % 2 === 0 ? mitVerlinkten(nummer) : mitStufen(zufallsmenue(nummer), nummer);
    const regeln = regelnMit(menue.regeln);
    const [modell, leichter] = ['immer', 'offen'].map((aufwaermen) => baueModell(menue, regeln, { aufwaermen }));
    if (!findeUnmoeglichenTeil(leichter, regeln, zaehleGriffe(modell.abschnitte))?.sicher) continue;
    sicher++;
    const folie = new Set(modell.abschnitte.filter((s) => s.folieMoeglich).map((s) => s.id));
    const locker = new Set(modell.abschnitte.map((s) => s.id));
    if (sucheInAnlaeufen(modell, regeln, { folie, locker, anlaeufe: 2 }).zeiten) throw new Error(`Menü ${nummer} geht doch auf`);
  }
  expect(sicher).toBeGreaterThan(100);
}, 60000);
