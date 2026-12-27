/**
 * Wie dauerZufall.js, nur hängen hier eigene Aufgaben an Gängen, Schritten, am Kochbeginn und aneinander, und dann ändert sich alles
 * Mögliche: Nie kommt ein ungültiger Plan heraus, und keine Aufgabe liegt auf der falschen Seite. Verteilt auf zwei Testdateien.
 */
import { aendereAblauf } from '../aendern';
import { findeZeiten, legeAufgabe } from '../aufgabe';
import { ankerVon, haengenAn } from '../bezug';
import { aendereDauer } from '../dauer';
import { loeseBezug, zeileVonEreignis } from '../eigenes';
import { planeAbend } from '../planeAbend';
import { planeAblauf } from '../planer';
import { pruefePlan } from '../pruefer';
import { schluessel } from '../schluessel';
import { verschiebe } from '../verschieben';
import { mitStufen, mitVerlinkten, ohneWunschNachVortag, zufall, zufallsmenue } from './zufallsmenue';

const RASTER = 5;

/**
 * @param {number} erstes - Nummer des ersten Menüs, danach kommt jedes zweite
 * @param {number} anzahl - so oft ändert jemand etwas
 * @returns {object} wie oft was herauskam
 */
export function aendereMitAufgaben(erstes, anzahl) {
  const zahl = { aenderungen: 0, zeiten: 0, ohneZeit: 0, gelegt: 0, amKochbeginn: 0, gewandert: 0, geblieben: 0, geloest: 0, weg: 0, dauer: 0, spaeter: 0, abgelehnt: 0, neuBerechnet: 0, wiederDa: 0 };
  for (let nummer = erstes; zahl.aenderungen < anzahl; nummer += 2) {
    const r = zufall(nummer * 104729);
    const eins = (liste) => liste[Math.floor(r() * liste.length)];
    const menue = mitStufen(nummer % 4 === 1 ? mitVerlinkten(nummer) : zufallsmenue(nummer), nummer);
    const plan = planeAblauf(menue);
    if (!plan.ok) continue;
    let stand = { ...plan, gaenge: menue.gaenge, fest: [], dauern: [], ereignisse: [], lockerVor: undefined };
    let jetzt = null;
    for (let zug = 0; zug < 7; zug++) {
      const melde = (text) => { throw new Error(`Menü ${nummer}, Zug ${zug}: ${text}`); };
      const { gaenge, fest, dauern, ereignisse, lockerVor } = stand;
      const eingabe = { ...menue, gaenge, fest, dauern, ereignisse, lockerVor: lockerVor ?? undefined };
      if (zug > 3 && r() < 0.3) jetzt = Math.max(jetzt ?? -Infinity, eins(stand.zeilen).von + 1);
      const kommt = ({ von }) => jetzt === null || von >= jetzt;
      const schritte = stand.zeilen.filter((zeile) => zeile.art === 'abschnitt' && kommt(zeile));
      const wenVon = ({ gang, gericht, abschnitt }) => ({ gang, gericht, abschnitt });

      /** Prüft einen neuen Stand und übernimmt ihn. `darfBewegen`: was laut Uhr schon dran war */
      const uebernimm = (neu) => {
        const naechster = { ...stand, ...neu };
        const verstoesse = pruefePlan({ ...menue, ...naechster, lockerVor: naechster.lockerVor ?? undefined });
        if (verstoesse.length > 0) melde(JSON.stringify(verstoesse));
        for (const { id, minuten, bezug } of naechster.ereignisse) {
          const zeile = zeileVonEreignis(naechster, id);
          if (zeile.bis - zeile.von < minuten) melde(`${id} ist zu kurz`);
          // Vor dem Kochbeginn zu liegen ist nur ein Wunsch, vor dem ersten Gang fertig zu sein nicht
          const anker = bezug?.kochbeginn ? { von: Math.min(...naechster.gaenge.map(({ beginn }) => beginn)) }
            : bezug && ankerVon({ ...menue, gaenge: naechster.gaenge, zeilen: naechster.zeilen }, bezug);
          if (bezug && !(bezug.lage === 'vor' ? zeile.bis <= anker.von : zeile.von >= anker.bis)) melde(`${id} liegt falsch`);
          const war = zeileVonEreignis(stand, id);
          if (jetzt !== null && war?.von < jetzt && war.von !== zeile.von) melde(`${id} war schon dran`);
        }
        return naechster;
      };

      const was = zug < 2 ? 'neu' : eins(['neu', 'schritt', 'schritt', 'aufgabe', 'dauer', 'dauer', 'weg']);
      zahl.aenderungen++;
      if (was === 'neu') {
        const id = `a${zug}`;
        const lage = eins(['vor', 'nach']);
        const ziele = [
          ...gaenge.filter(({ beginn }) => lage === 'nach' || kommt({ von: beginn })).map((gang) => ({ gang: gang.id })),
          ...ereignisse.filter((x) => lage === 'nach' || kommt(zeileVonEreignis(stand, x.id))).map((x) => ({ ereignis: x.id })),
          ...schritte.map(wenVon),
        ];
        const vorKochbeginn = lage === 'vor' && r() < 0.3 && kommt(ankerVon({ ...menue, gaenge, zeilen: stand.zeilen }, { kochbeginn: true }));
        const worauf = vorKochbeginn ? { kochbeginn: true } : r() < 0.15 || ziele.length === 0 ? null : eins(ziele);
        const um = eins([600, 900, 1080]);
        const aufgabe = {
          id, minuten: eins([5, 10, 15, 20, 30, 45, 60]), personen: eins([0, 1, 1, menue.regeln.personen]), von: null, bis: worauf || r() < 0.5 ? null : um + 120, unterbrechbar: r() < 0.5,
          ...(worauf ? { bezug: { lage, abstand: 0, ...worauf } } : {}),
        };
        const zeiten = findeZeiten({ eingabe, bisher: stand, aufgabe, um, jetzt });
        if (zeiten.length === 0) {
          zahl.ohneZeit++;
          continue;
        }
        zahl.zeiten += zeiten.length;
        const { von, abstand } = eins(zeiten);
        const seine = worauf ? { ...aufgabe, bezug: { ...aufgabe.bezug, abstand } } : aufgabe;
        const mitUhrzeit = !worauf && aufgabe.bis === null;
        const gelegt = mitUhrzeit ? verschiebe({ ...eingabe, ereignisse: [...ereignisse, seine] }, stand, { ereignis: id }, von, { jetzt })
          : legeAufgabe({ eingabe, bisher: stand, aufgabe: seine, von, jetzt });
        if (!gelegt.ok) melde(`vorgeschlagene Zeit geht nicht: ${JSON.stringify(seine)} um ${von}`);
        stand = uebernimm({ zeilen: gelegt.zeilen, hinweise: gelegt.hinweise, ereignisse: gelegt.ereignisse ?? [...ereignisse, seine] });
        if (zeileVonEreignis(stand, id).von !== von) melde(`liegt um ${zeileVonEreignis(stand, id).von} statt ${von}`);
        zahl.gelegt++;
        if (vorKochbeginn) zahl.amKochbeginn++;
      } else if (was === 'weg' && ereignisse.length > 0) {
        const { id } = eins(ereignisse);
        const uebrig = ereignisse.filter((x) => x.id !== id).map((x) => (x.bezug?.ereignis === id ? loeseBezug(x, stand) : x));
        const geaendert = aendereAblauf({ ...eingabe, ereignisse: uebrig }, stand, { jetzt });
        if (!geaendert.ok) melde('Löschen geht nicht');
        stand = uebernimm({ zeilen: geaendert.zeilen, hinweise: geaendert.hinweise, ereignisse: uebrig });
        zahl.weg++;
      } else if (was === 'dauer') {
        const kann = [...schritte.map(wenVon), ...ereignisse.filter(({ id }) => kommt(zeileVonEreignis(stand, id))).map(({ id }) => ({ ereignis: id }))];
        if (kann.length === 0) continue;
        const wen = eins(kann);
        const zeile = wen.ereignis ? zeileVonEreignis(stand, wen.ereignis) : schritte.find((x) => schluessel(x) === schluessel(wen));
        const antwort = aendereDauer({ eingabe, bisher: stand, wen, minuten: Math.max(1, zeile.bis - zeile.von + eins([-10, -5, 10, 20])), jetzt });
        const plaene = antwort.ok ? [antwort] : antwort.statt;
        const alle = plaene.map((neu) => uebernimm({ ...neu, gaenge: menue.gaenge.map((x) => ({ ...x, beginn: neu.gaenge.find(({ id }) => id === x.id).beginn })) }));
        zahl[antwort.ok ? 'dauer' : alle.length > 0 ? 'spaeter' : 'abgelehnt']++;
        stand = alle[0] ?? stand;
      } else {
        const wen = was === 'aufgabe' && ereignisse.length > 0 ? { ereignis: eins(ereignisse).id } : wenVon(eins(schritte.length > 0 ? schritte : stand.zeilen.filter(({ art }) => art === 'abschnitt')));
        const { von: war } = wen.ereignis ? zeileVonEreignis(stand, wen.ereignis) : stand.zeilen.find((x) => x.art === 'abschnitt' && schluessel(x) === schluessel(wen));
        if (!kommt({ von: war })) continue;
        const daran = haengenAn(ereignisse, wen.ereignis ?? null);
        const antwort = verschiebe(eingabe, stand, wen, Math.max(war + eins([-60, -30, -RASTER, RASTER, 30]), jetzt ?? -Infinity), { jetzt });
        const alle = (antwort.ok ? [antwort] : antwort.stattdessen).map(({ zeilen, hinweise, fest: seine, ereignisse: eigene }) => uebernimm({ zeilen, hinweise, fest: seine, ereignisse: eigene }));
        if (alle.length === 0) zahl.abgelehnt++;
        for (const { id, bezug } of ereignisse.filter((x) => alle[0] && x.bezug && (daran.has(x.id) || (!wen.ereignis && schluessel(x.bezug) === schluessel(wen))))) {
          const neu = alle[0].ereignisse.find((x) => x.id === id);
          if (!neu.bezug) zahl.geloest++;
          else zahl[zeileVonEreignis(alle[0], id).von === zeileVonEreignis(stand, id).von ? 'geblieben' : 'gewandert']++;
          if (id !== wen.ereignis && neu.bezug?.abstand !== bezug.abstand) melde(`${id} hat einen anderen Abstand`);
        }
        stand = alle[0] ?? stand;
      }
    }
    // Danach wird neu berechnet, manchmal essen alle zu einer anderen Zeit
    const um = eins([0, 0, 30, -30]);
    const gaenge = stand.gaenge.map((gang) => ({ ...gang, beginn: gang.beginn + um }));
    const eingabe = { ...menue, gaenge, fest: stand.fest, dauern: stand.dauern, ereignisse: stand.ereignisse };
    const neu = planeAbend(eingabe, jetzt);
    if (!neu.ok || neu.zuSpaet) continue;
    const abJetzt = neu.zeilen.some(({ von }) => jetzt !== null && von >= jetzt) && jetzt !== null;
    const vorbei = neu.zeilen.filter(({ ereignis }) => ereignis && !neu.ereignisse.some(({ id }) => id === ereignis));
    const verstoesse = pruefePlan({ ...(neu.wenigerVorher ? ohneWunschNachVortag(eingabe) : eingabe), ...neu, zeilen: neu.zeilen.filter((zeile) => !vorbei.includes(zeile)) });
    if (verstoesse.length > 0) throw new Error(`Menü ${nummer}, neu berechnet${abJetzt ? ` ab ${jetzt}` : ''}: ${JSON.stringify(verstoesse)}`);
    const weg = neu.geloest.filter(({ ereignis }) => ereignis);
    if (jetzt === null && neu.ereignisse.length + weg.length !== stand.ereignisse.length) throw new Error(`Menü ${nummer}, neu berechnet: Aufgabe verschwunden`);
    zahl.neuBerechnet++;
    zahl.wiederDa += neu.ereignisse.length;
  }
  return zahl;
}
