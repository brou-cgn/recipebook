/**
 * Wie verschiebenZufall.test.js, nur ändert hier jemand die Dauer, vor dem Abend und mittendrin: Nie kommt ein ungültiger Plan
 * heraus. Verteilt auf zwei Testdateien, weil Jest nur Dateien gleichzeitig ausführt.
 */
import { aendereDauer } from '../dauer';
import { planeAbend } from '../planeAbend';
import { planeAblauf } from '../planer';
import { pruefePlan } from '../pruefer';
import { schluessel, schluesselVon } from '../schluessel';
import { verschiebe } from '../verschieben';
import { mitStufen, mitVerlinkten, ohneWunschNachVortag, zufall, zufallsmenue } from './zufallsmenue';

const UNGEKUEHLT = 120;

/**
 * @param {number} erstes - Nummer des ersten Menüs, danach kommt jedes zweite
 * @param {number} anzahl - so viele Dauern werden geändert
 * @returns {object} wie oft was herauskam
 */
export function aendereZufaelligeDauern(erstes, anzahl) {
  const zahl = { aenderungen: 0, direkt: 0, spaeter: 0, laenger: 0, abgelehnt: 0, danach: 0, behalten: 0 };
  for (let nummer = erstes; zahl.aenderungen < anzahl; nummer += 2) {
    const r = zufall(nummer * 7919);
    const eins = (liste) => liste[Math.floor(r() * liste.length)];
    const menue = mitStufen(nummer % 4 === 0 ? mitVerlinkten(nummer) : zufallsmenue(nummer), nummer);
    const plan = planeAblauf(menue);
    if (!plan.ok) continue;
    let stand = { ...plan, fest: [], dauern: [], ereignisse: [], lockerVor: undefined, gaenge: menue.gaenge };
    let vorhin = null;
    for (let zug = 0; zug < 3; zug++) {
      const melde = (text) => { throw new Error(`Menü ${nummer}, Zug ${zug}: ${text}`); };
      const schritte = stand.zeilen.filter(({ art }) => art === 'abschnitt');
      const kommen = schritte.filter((zeile) => vorhin === null || zeile.bis > vorhin);
      if (kommen.length === 0) break;
      const { gang, gericht, abschnitt, von: war, bis } = eins(kommen);
      const wen = { gang, gericht, abschnitt };
      // Mal vor dem Abend, mal läuft der Schritt gerade, mal müsste er schon fertig sein
      const letzterGang = Math.max(...stand.gaenge.map(({ beginn }) => beginn));
      const uhr = r() < 0.4 && vorhin === null ? null : Math.max(vorhin ?? -Infinity, war + Math.floor(r() * (bis - war + 8)));
      const jetzt = uhr === null || uhr >= letzterGang ? null : uhr;
      vorhin = jetzt ?? vorhin;
      if (vorhin !== null && jetzt === null) break;
      const seine = schritte.find((zeile) => schluessel(zeile) === schluessel(wen));
      const minuten = Math.max(1, jetzt === null ? 1 : jetzt - war + 1, seine.bis - war + eins([-10, -5, 5, 10, 15, 25]));
      const wartetNoch = jetzt === null ? [] : schritte.filter((zeile) => zeile.von >= bis && zeile.von < jetzt).map(schluesselVon);
      const eingabe = { ...menue, gaenge: stand.gaenge, fest: stand.fest, dauern: stand.dauern, ereignisse: stand.ereignisse, lockerVor: stand.lockerVor };
      const antwort = aendereDauer({ eingabe, bisher: stand, wen, minuten, jetzt, wartetNoch });
      zahl.aenderungen++;
      const plaene = antwort.ok ? [antwort] : antwort.statt;
      const mitGaengen = (neu) => ({ ...neu, gaenge: menue.gaenge.map((x) => ({ ...x, beginn: neu.gaenge.find(({ id }) => id === x.id).beginn })) });
      for (const neu of plaene) {
        const verstoesse = pruefePlan({ ...menue, ...mitGaengen(neu) });
        if (verstoesse.length > 0) melde(JSON.stringify(verstoesse));
        for (const zeile of neu.zeilen.filter(({ art }) => art === 'abschnitt')) {
          const alt = schritte.find((x) => schluessel(x) === schluessel(zeile));
          if (jetzt !== null && zeile.von !== alt.von && Math.min(alt.von, zeile.von) < jetzt && !(wartetNoch.includes(schluessel(zeile)) && zeile.von >= jetzt)) melde('Vergangenes bewegt');
        }
        const da = neu.zeilen.find((zeile) => zeile.art === 'abschnitt' && schluessel(zeile) === schluessel(wen));
        if (da.bis - da.von < minuten) melde('Dauer nicht übernommen');
        if (neu.hinweise.some((x) => x.art === 'warten' && x.minuten > Math.max(UNGEKUEHLT, x.profil) + 5)) melde('steht zu lange');
      }
      if (antwort.ok) zahl.direkt++;
      else if (plaene.length === 0) zahl.abgelehnt++;
      else zahl[plaene[0].um > 0 ? 'spaeter' : 'laenger']++;
      if (plaene.length === 0) continue;
      stand = mitGaengen(plaene[0]);
      // Und gleich noch etwas verschieben, die Ausnahme von eben gilt dabei weiter
      const andere = stand.zeilen.filter((zeile) => zeile.art === 'abschnitt' && (jetzt === null || zeile.von >= jetzt));
      if (andere.length === 0) continue;
      const { von, ...zeile } = eins(andere);
      const jetztBasis = { ...menue, gaenge: stand.gaenge, dauern: stand.dauern, fest: stand.fest, ereignisse: stand.ereignisse, lockerVor: stand.lockerVor ?? undefined };
      const verschoben = verschiebe(jetztBasis, stand, { gang: zeile.gang, gericht: zeile.gericht, abschnitt: zeile.abschnitt }, Math.max(von + eins([-20, 10]), jetzt ?? -Infinity), { jetzt });
      for (const neu of verschoben.ok ? [verschoben] : verschoben.stattdessen) {
        const verstoesse = pruefePlan({ ...jetztBasis, ...neu });
        if (verstoesse.length > 0) melde(`danach verschoben: ${JSON.stringify(verstoesse)}`);
        zahl.danach++;
      }
    }
    // Neu berechnen behält jede Dauer, mit der es aufgeht
    const { gaenge, dauern } = stand;
    const neu = planeAbend({ ...menue, gaenge, dauern });
    if (!neu.ok) continue;
    const verstoesse = pruefePlan({ ...(neu.wenigerVorher ? ohneWunschNachVortag({ ...menue, gaenge }) : { ...menue, gaenge }), ...neu });
    if (verstoesse.length > 0) throw new Error(`Menü ${nummer}, neu berechnet: ${JSON.stringify(verstoesse)}`);
    if (neu.dauern.length + neu.geloesteDauern.length !== dauern.length) throw new Error(`Menü ${nummer}, neu berechnet: Dauer verschwunden`);
    zahl.behalten += neu.dauern.length;
  }
  return zahl;
}
