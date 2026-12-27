/** Wie zufall.test.js, nur zieht hier jemand am fertigen Plan: Es darf nie ein ungültiger herauskommen, auch nicht als Ausweg. */
import { planeAbend } from './planeAbend';
import { planeAblauf } from './planer';
import { pruefePlan } from './pruefer';
import { schluessel } from './schluessel';
import { planeMitFestem, spielraum, verschiebe } from './verschieben';
import { fuerKalender, fuerPlaner, nurAmVortag, tageUebrig, zeilenVomVortag } from './vortag';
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

it('bleibt gültig mit Tagen für die Vorbereitung, mit Schritten, die jemand dorthin zieht, und mit dem, was dann getan ist', () => {
  const zahl = { geplant: 0, amVortag: 0, davor: 0, gezogen: 0, absagen: 0, weiter: 0, stehen: 0, zuWenigZeit: 0, spaeter: 0 };
  for (let nummer = 1; nummer <= 300; nummer++) {
    const r = zufall(nummer * 27644437);
    const eins = (liste) => liste[Math.floor(r() * liste.length)];
    const menue = { verlinkt: [], ...mitStufen(nummer % 3 === 0 ? mitVerlinkten(nummer, { vortag: false }) : zufallsmenue(nummer), nummer), fruehestens: undefined };
    const rezepte = [...menue.gaenge.flatMap(({ gerichte }) => gerichte), ...menue.verlinkt].map(({ id }) => id);
    const pruefe = (eingabe, plan, wo) => {
      const verstoesse = pruefePlan({ ...eingabe, ...plan });
      if (verstoesse.length > 0) throw new Error(`Menü ${nummer}, ${wo}: ${JSON.stringify(verstoesse)}`);
    };
    const tage = eins([0, 1, 1, 2, 3]);
    const amTag = rezepte.filter(() => r() < 0.25);
    const leer = { ...menue, fest: [], ereignisse: [] };
    const eingabe = fuerPlaner(leer, { tage, amTag, zeilen: [], jetzt: null });
    let stand = planeAbend(eingabe);
    const ohne = tage > 0 ? planeAbend(fuerPlaner(leer, { tage: 0, amTag: [], zeilen: [], jetzt: null })) : stand;
    if (ohne.ok && !stand.ok) throw new Error(`Menü ${nummer}: Mit ${tage} Tagen geht es nicht mehr auf`);
    if (!stand.ok) continue;
    pruefe(stand.wenigerVorher ? nurAmVortag(eingabe, []) : eingabe, stand, `${tage} Tage`);
    // Am Tag selbst bleibt, was dort bleiben soll, außer es ging auch ohne Tage davor nicht anders
    const vorher = (plan) => zeilenVomVortag(plan.zeilen).filter(({ art }) => art === 'abschnitt');
    const schonVorher = new Set(ohne.ok ? vorher(ohne).map(schluessel) : []);
    if (ohne.ok && vorher(stand).some((zeile) => amTag.includes(zeile.gericht) && !schonVorher.has(schluessel(zeile)))) throw new Error(`Menü ${nummer}: am Vortag statt am Tag selbst`);
    zahl.geplant++;
    zahl.amVortag += vorher(stand).length;
    zahl.davor += zeilenVomVortag(stand.zeilen, -1440).length;

    // Im Kalender auf den Vorabend ziehen oder zurück
    for (let zug = 0; zug < 2; zug++) {
      const kalender = { ...fuerKalender(menue, stand.zeilen, null), fest: stand.fest, ereignisse: [] };
      const { gang, gericht, abschnitt, von } = eins(stand.zeilen.filter(({ art }) => art === 'abschnitt'));
      const ziel = von < 0 && r() < 0.5 ? eins([600, 780, 960]) : eins([-420, -300, -240, -180, -150]);
      const ergebnis = verschiebe(kalender, stand, { gang, gericht, abschnitt }, ziel);
      (ergebnis.ok ? [ergebnis] : ergebnis.stattdessen).forEach((plan) => pruefe(kalender, plan, `Zug ${zug}`));
      zahl[ergebnis.ok ? 'gezogen' : 'absagen']++;
      if (ergebnis.ok) stand = ergebnis;
    }

    // Später noch einmal gerechnet, manchmal, weil etwas nicht fertig geworden ist
    const jetzt = eins([-1700, -1000, -300, -200, -160, -60, 540, 660]);
    const weg = r() < 0.3 ? [eins(rezepte)] : [];
    const fest = stand.fest.filter((x) => x.von >= 0 || !weg.includes(x.gericht));
    const zeilen = stand.zeilen.filter((zeile) => !weg.includes(zeile.gericht));
    const spaeter = fuerPlaner({ ...menue, fest, ereignisse: [] }, { tage, amTag, zeilen, jetzt });
    const neu = planeAbend(spaeter, jetzt);
    if (!neu.ok) {
      if (neu.fehler === 'vortag') zahl.zuWenigZeit++;
      continue;
    }
    if (neu.zuSpaet) {
      zahl.spaeter++;
      continue;
    }
    zahl.weiter++;
    pruefe({ ...(neu.wenigerVorher ? nurAmVortag(spaeter, []) : spaeter), fruehestens: jetzt }, neu, `ab ${jetzt}`);
    const alt = new Set(spaeter.getan.map(schluessel));
    zahl.stehen += alt.size;
    const heiztSchon = (zeile) => zeile.art === 'vorheizen' && spaeter.heizt.some(({ geraet, von }) => geraet === zeile.geraet && von <= zeile.von);
    if (neu.zeilen.some((zeile) => zeile.von < jetzt && !alt.has(schluessel(zeile)) && !heiztSchon(zeile))) throw new Error(`Menü ${nummer}: Neues in der Vergangenheit`);
    const vorbei = -tageUebrig(Infinity, jetzt) * 1440;
    if (neu.zeilen.some((zeile) => zeile.von < vorbei && !alt.has(schluessel(zeile)))) throw new Error(`Menü ${nummer}: Neues an einem Tag, der vorbei ist`);
  }
  expect(zahl.geplant).toBeGreaterThan(100);
  expect(zahl.amVortag).toBeGreaterThan(100);
  expect(zahl.davor).toBeGreaterThan(30);
  expect(zahl.gezogen).toBeGreaterThan(50);
  expect(zahl.absagen).toBeGreaterThan(50);
  expect(zahl.weiter).toBeGreaterThan(80);
  expect(zahl.stehen).toBeGreaterThan(80);
}, 60000);
