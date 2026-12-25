/** 1.000 zufällige Menüs, je einmal ohne und mit den Wünschen aus Paket B (entspannen.js) */
import { planeAblauf } from './planer';
import { pruefePlan } from './pruefer';
import { tagVon } from './regeln';
import { mitSchneiden, mitStufen, mitVerlinkten, zufallsmenue } from './__fixtures__/zufallsmenue';

const MENUES = 1000;

it('die Wünsche kosten nie einen Plan, machen keinen ungültig und lassen keinen Tag früher beginnen', () => {
  const beginnJeTag = ({ zeilen }) => zeilen.reduce((tage, { von }) => ({ ...tage, [tagVon(von)]: Math.min(von, tage[tagVon(von)] ?? Infinity) }), {});
  const hat = ({ hinweise }, gesucht) => hinweise.some(({ art }) => art === gesucht);
  const zahl = { plan: 0, spaeter: 0, amStueck: 0 };
  for (let nummer = 1; nummer <= MENUES; nummer++) {
    const menue = mitSchneiden(mitStufen(nummer % 4 === 0 ? mitVerlinkten(nummer) : zufallsmenue(nummer), nummer));
    const [ohne, mit] = [false, true].map((entspannt) => planeAblauf({ ...menue, regeln: { ...menue.regeln, entspannt } }));
    if (ohne.ok !== mit.ok) throw new Error(`Menü ${nummer}: ohne ${ohne.ok}, mit ${mit.ok}`);
    if (!mit.ok) continue;
    zahl.plan++;
    const verstoesse = pruefePlan({ ...menue, zeilen: mit.zeilen, hinweise: mit.hinweise });
    if (verstoesse.length > 0) throw new Error(`Menü ${nummer}: ${JSON.stringify(verstoesse)}`);
    const [vorher, nachher] = [ohne, mit].map(beginnJeTag);
    if (Object.entries(nachher).some(([tag, von]) => !(von >= vorher[tag]))) throw new Error(`Menü ${nummer} beginnt früher: ${JSON.stringify([vorher, nachher])}`);
    if (hat(ohne, 'vorarbeit_fertig') && !hat(mit, 'vorarbeit_fertig')) throw new Error(`Menü ${nummer}: Vorarbeit nicht mehr rechtzeitig fertig`);
    if (nachher[0] > vorher[0]) zahl.spaeter++;
    if (hat(mit, 'schneiden')) zahl.amStueck++;
  }
  expect(zahl.plan).toBeGreaterThan(400);
  expect(zahl.spaeter).toBeGreaterThan(100);
  expect(zahl.amStueck).toBeGreaterThan(150);
}, 60000);
