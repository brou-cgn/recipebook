/** Die Mise en Place in zufälligen Menüs: Sie liegt nach allen Vorbereitungen und vor dem Abend, außer es ist dafür zu wenig Zeit. */
import { ankerVon } from './bezug';
import { planeAbend } from './planeAbend';
import { pruefePlan } from './pruefer';
import { schrittImRezept, vorbereitungIm } from './vorbereitung';
import { mitStufen, mitVerlinkten, ohneWunschNachVortag, zufallsmenue } from './__fixtures__/zufallsmenue';

const KOCHBEGINN = { lage: 'vor', abstand: 0, kochbeginn: true };
const erster = (zeilen) => Math.min(...zeilen.map(({ von }) => von));

it('kommt in 100 Menüs fast immer nach der letzten Vorbereitung, und der Abend beginnt nie während ihr', () => {
  const zahl = { plaene: 0, nachAllem: 0, abendWaehrenddessen: 0, vielFrueher: 0 };
  for (let nummer = 1; nummer <= 100; nummer++) {
    const basis = nummer % 4 === 1 ? mitVerlinkten(nummer) : zufallsmenue(nummer);
    // Ältere Profile haben keine Wartestufen
    const menue = { ...(nummer % 5 === 0 ? basis : mitStufen(basis, nummer)), fest: [], dauern: [], ereignisse: [] };
    const ohne = planeAbend(menue);
    if (!ohne.ok) continue;
    const minuten = [10, 20, 30][nummer % 3];
    const eingabe = { ...menue, ereignisse: [{ id: 'mise', minuten, personen: menue.regeln?.personen ?? 1, von: null, bis: null, unterbrechbar: true, bezug: KOCHBEGINN }] };
    const plan = planeAbend(eingabe);
    expect([nummer, pruefePlan({ ...(plan.wenigerVorher ? ohneWunschNachVortag(eingabe) : eingabe), ...plan })]).toEqual([nummer, []]);
    const mise = plan.zeilen.find(({ ereignis }) => ereignis === 'mise');
    expect([nummer, Boolean(mise)]).toEqual([nummer, true]);

    const ersterGang = Math.min(...eingabe.gaenge.map(({ beginn }) => beginn));
    const vorbereitung = vorbereitungIm(eingabe);
    const abend = ankerVon({ ...eingabe, zeilen: plan.zeilen }, KOCHBEGINN).von;
    zahl.plaene++;
    if (!plan.zeilen.some((x) => x.art === 'abschnitt' && x.von >= mise.von && x.von < ersterGang && vorbereitung.has(schrittImRezept(x)))) zahl.nachAllem++;
    if (abend > mise.von && abend < mise.bis) zahl.abendWaehrenddessen++;
    if (erster(ohne.zeilen) - erster(plan.zeilen) > minuten) zahl.vielFrueher++;
  }
  expect(zahl.plaene).toBeGreaterThan(40);
  expect(zahl.plaene - zahl.nachAllem).toBeLessThanOrEqual(2);
  expect(zahl.abendWaehrenddessen).toBe(0);
  expect(zahl.vielFrueher).toBeLessThanOrEqual(2);
}, 60000);
