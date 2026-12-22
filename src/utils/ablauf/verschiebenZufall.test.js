/** Wie zufall.test.js, nur zieht hier jemand am fertigen Plan: Es darf nie ein ungültiger herauskommen, auch nicht als Ausweg. */
import { planeAblauf } from './planer';
import { pruefePlan } from './pruefer';
import { planeMitFestem, spielraum, verschiebe } from './verschieben';
import { mitStufen, mitVerlinkten, zufall, zufallsmenue } from './__fixtures__/zufallsmenue';

it('bleibt gültig, wenn jemand Schritte verschiebt und eigene Ereignisse einträgt', () => {
  const zahl = { schritte: 0, absagen: 0, auswege: 0, ereignisse: 0, behalten: 0, geloest: 0 };
  for (let nummer = 1; nummer <= 300; nummer++) {
    const r = zufall(nummer * 31337);
    const eins = (liste) => liste[Math.floor(r() * liste.length)];
    const menue = mitStufen(nummer % 4 === 0 ? mitVerlinkten(nummer) : zufallsmenue(nummer), nummer);
    let stand = planeAblauf(menue);
    if (!stand.ok) continue;
    stand = { ...stand, fest: [], ereignisse: [] };
    for (let zug = 0; zug < 3; zug++) {
      const schritte = stand.zeilen.filter(({ art }) => art === 'abschnitt');
      const jetzt = r() < 0.3 ? eins(schritte).von : null;
      const eingabe = { ...menue, fest: stand.fest, ereignisse: stand.ereignisse };
      let wen;
      let von = null;
      if (zug === 1) {
        wen = { ereignis: 'tisch' };
        eingabe.ereignisse = [{ id: 'tisch', minuten: eins([10, 20, 30]), personen: eins([1, menue.regeln.personen]), von, bis: menue.gaenge[0].beginn - 30, unterbrechbar: r() < 0.5 }];
      } else {
        const { gang, gericht, abschnitt, von: war } = eins(schritte.filter((zeile) => jetzt === null || zeile.von >= jetzt));
        wen = { gang, gericht, abschnitt };
        von = Math.max(war + eins([-120, -45, -20, 20, 45]), jetzt ?? -Infinity);
      }
      const ergebnis = verschiebe(eingabe, stand, wen, von, { jetzt });
      for (const plan of ergebnis.ok ? [ergebnis] : ergebnis.stattdessen) {
        const verstoesse = pruefePlan({ ...menue, ...plan });
        if (verstoesse.length > 0) throw new Error(`Menü ${nummer}, Zug ${zug}: ${JSON.stringify(verstoesse)}`);
        const bewegt = plan.zeilen.filter((zeile) => zeile.art === 'abschnitt')
          .map((zeile) => [schritte.find((x) => x.gang === zeile.gang && x.gericht === zeile.gericht && x.abschnitt === zeile.abschnitt).von, zeile.von]).filter(([a, b]) => a !== b);
        if (jetzt !== null && bewegt.some((beide) => Math.min(...beide) < jetzt)) throw new Error(`Menü ${nummer}, Zug ${zug}: Vergangenes bewegt`);
        const grenzen = spielraum(eingabe, stand, wen, { jetzt });
        const liegt = plan.von ?? von;
        if (grenzen && (liegt < grenzen.ab || liegt > grenzen.bis)) throw new Error(`Menü ${nummer}, Zug ${zug}: Spielraum zu eng`);
      }
      if (ergebnis.ok) {
        zahl[wen.ereignis ? 'ereignisse' : 'schritte']++;
        stand = ergebnis;
      } else {
        zahl.absagen++;
        zahl.auswege += ergebnis.stattdessen.length;
      }
    }
    // Danach essen alle eine halbe Stunde früher oder später.
    const { fest, ereignisse } = stand;
    const verlegt = { ...menue, gaenge: menue.gaenge.map((gang) => ({ ...gang, beginn: gang.beginn + (nummer % 2 ? 30 : -30) })) };
    const { ok, geloest, ...plan } = planeMitFestem({ ...verlegt, fest, ereignisse });
    if (!ok) continue;
    const verstoesse = pruefePlan({ ...verlegt, ...plan });
    if (verstoesse.length > 0) throw new Error(`Menü ${nummer}, neu berechnet: ${JSON.stringify(verstoesse)}`);
    expect(plan.fest.length + plan.ereignisse.length + geloest.length).toBe(fest.length + ereignisse.length);
    zahl.behalten += plan.fest.length + plan.ereignisse.length;
    zahl.geloest += geloest.length;
  }
  expect(zahl.schritte).toBeGreaterThan(100);
  expect(zahl.ereignisse).toBeGreaterThan(100);
  expect(zahl.absagen).toBeGreaterThan(50);
  expect(zahl.auswege).toBeGreaterThan(50);
  expect(zahl.behalten).toBeGreaterThan(100);
  expect(zahl.geloest).toBeGreaterThan(5);
}, 60000);
