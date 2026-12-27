/**
 * Eigene Aufgaben, die an etwas anderem hängen (Abendplaner, Tracker docs/vorhaben/abendplaner.md): „vor der Vorspeise“, „nach dem
 * Tischdecken“. `bezug` steht an der Aufgabe (eigenes.js): { lage: 'vor'|'nach', abstand } und dazu eins davon
 *
 *   gang                       ein Gang; davor heißt fertig bis zum Servieren, danach erst nach der Zeit am Tisch
 *   gang, gericht, abschnitt   ein Schritt, bei einem verlinkten Rezept ist `gang` null
 *   ereignis                   eine andere Aufgabe
 *   kochbeginn                 true, nur mit „vor“: dort, wo das Kochen losgeht (Mise en Place, mise.js)
 *   minute                     nur beim Rechnen: eine Uhrzeit statt einer Aufgabe, die schon begonnen hat (planeAbend.js)
 *
 * Fest ist nur die Reihenfolge. `abstand` ist ein Wunsch: So viele Minuten liegen dazwischen, wenn dort Platz ist. Beim Kochbeginn ist
 * auch die Reihenfolge nur ein Wunsch, denn wo er liegt, zeigt erst der fertige Plan: Fest ist dort allein, dass die Aufgabe vor dem
 * ersten Gang fertig ist.
 */
import { regelnMit, tagVon } from './regeln';
import { schluessel, schluesselVon } from './schluessel';

const zeileVon = (zeilen, id) => zeilen.find((zeile) => zeile.art === 'ereignis' && zeile.ereignis === id);

/**
 * Wann geht das Kochen los? Eine lange Pause teilt den Plan (`kochpauseMinuten`), und es zählt der Teil mit der meisten Handarbeit, der
 * Vortag nur, wenn am Tag des Essens kaum etwas zu tun ist (`kochtagAbMinuten`). Was allein läuft, zählt nur mit seinem Beginn, was
 * jemand in die Nacht gelegt hat, gar nicht: Davor ist kein Platz. Steht noch nichts im Plan, ist es der erste Gang.
 */
function kochbeginn(gaenge, { nachtBis, kochpauseMinuten, kochtagAbMinuten }, zeilen) {
  const ersterGang = Math.min(...gaenge.map(({ beginn }) => beginn));
  const amTage = ({ von }) => von - tagVon(von) * 1440 >= nachtBis;
  const teile = [];
  for (const { von, bis, puffer } of zeilen.filter((x) => x.art === 'abschnitt' && x.von < ersterGang && amTage(x)).sort((a, b) => a.von - b.von)) {
    const haende = puffer !== undefined; // nur Handarbeit hat einen, auch wenn er 0 ist (planer.js)
    const teil = teile[teile.length - 1];
    const neu = { von, frei: haende ? bis + puffer : von, arbeit: haende ? bis - von : 0 };
    if (!teil || von - teil.frei >= kochpauseMinuten) teile.push(neu);
    else Object.assign(teil, { frei: Math.max(teil.frei, neu.frei), arbeit: teil.arbeit + neu.arbeit });
  }
  const amTag = teile.filter(({ von, arbeit }) => von >= 0 && arbeit >= kochtagAbMinuten);
  const zurWahl = amTag.length > 0 ? amTag : teile;
  return zurWahl.reduce((bester, teil) => (teil.arbeit > bester.arbeit ? teil : bester), zurWahl[0] ?? { von: ersterGang }).von;
}

/**
 * Von wann bis wann geht, woran die Aufgabe hängt?
 * @param {{gaenge: Array<object>, regeln?: object, zeilen: Array<object>}} plan - `gaenge` und `regeln` wie bei planeAblauf
 * @param {object} bezug
 * @returns {?{von: number, bis: number}} null, wenn es im Plan nicht steht
 */
export function ankerVon({ gaenge, regeln, zeilen }, bezug) {
  if (bezug.minute !== undefined) return { von: bezug.minute, bis: bezug.minute };
  if (bezug.kochbeginn) {
    const von = kochbeginn(gaenge, regelnMit(regeln), zeilen);
    return { von, bis: von };
  }
  if (bezug.ereignis) {
    const zeile = zeileVon(zeilen, bezug.ereignis);
    return zeile ? { von: zeile.von, bis: zeile.bis } : null;
  }
  if (bezug.gericht) {
    const zeile = zeilen.find((x) => x.art === 'abschnitt' && schluessel(x) === schluessel(bezug));
    return zeile ? { von: zeile.von, bis: zeile.bis + (zeile.puffer ?? 0) } : null;
  }
  const gang = gaenge.find(({ id }) => id === bezug.gang);
  const { tischMinuten } = regelnMit(regeln);
  return gang ? { von: gang.beginn, bis: gang.beginn + (gang.tischMinuten ?? tischMinuten[gang.art] ?? tischMinuten.sonst) } : null;
}

/** Dieselbe Aufgabe, die an nichts mehr hängt */
export const ohneBezug = ({ bezug, ...aufgabe }) => aufgabe;

/** Beginn der Aufgabe, wenn sie in ihrem Abstand liegt */
const wunschbeginn = ({ minuten, bezug: { lage, abstand = 0 } }, anker) => (lage === 'vor' ? anker.von - abstand - minuten : anker.bis + abstand);

/**
 * Der Abstand, mit dem `wunschbeginn` wieder auf `von` käme. Muss während der Aufgabe kurz jemand an den Ofen, endet sie später als nach
 * ihren `minuten`; vor ihrem Bezug bleiben dann ein, zwei Minuten weniger als dieser Abstand.
 */
export const abstandFuer = ({ minuten, bezug: { lage } }, anker, von) => (lage === 'vor' ? anker.von - von - minuten : von - anker.bis);

/** Minuten zwischen der Aufgabe und dem, woran sie hängt; unter 0 liegt sie auf der falschen Seite. `zeile`: { von, bis } */
export const abstandZu = ({ lage }, anker, zeile) => (lage === 'vor' ? anker.von - zeile.bis : zeile.von - anker.bis);

/**
 * Uhrzeiten für eine Aufgabe mit Bezug: zuerst in ihrem Abstand, dann immer weiter davon weg, bei gleicher Entfernung lieber näher an dem,
 * woran sie hängt.
 * @param {object} aufgabe
 * @param {{von: number, bis: number}} anker
 * @param {number} weit - höchstens so viele Minuten neben dem Wunsch
 * @param {number} raster
 */
export function uhrzeitenUm(aufgabe, anker, weit, raster) {
  const ziel = wunschbeginn(aufgabe, anker);
  const hin = aufgabe.bezug.lage === 'vor' ? raster : -raster;
  const schritte = Array.from({ length: Math.floor(weit / raster) }, (_, i) => i + 1);
  return [ziel, ...schritte.flatMap((i) => [ziel + i * hin, ziel - i * hin])]
    .filter((von) => abstandZu(aufgabe.bezug, anker, { von, bis: von + aufgabe.minuten }) >= 0);
}

/**
 * Bringt Aufgaben in die Reihenfolge, in der sie sich einplanen lassen: Woran eine hängt, kommt vor ihr.
 * @returns {{reihe: Array<object>, ohne: Array<object>}} `ohne`: hängen im Kreis oder an einer Aufgabe, die fehlt
 */
export function ordneNachBezug(aufgaben) {
  const reihe = [];
  let ohne = aufgaben;
  for (let dran = null; dran?.length !== 0;) {
    const da = new Set(reihe.map(({ id }) => id));
    dran = ohne.filter(({ bezug }) => !bezug?.ereignis || da.has(bezug.ereignis));
    reihe.push(...dran);
    ohne = ohne.filter((aufgabe) => !dran.includes(aufgabe));
  }
  return { reihe, ohne };
}

/** Kennungen aller Aufgaben, die an dieser hängen, auch über andere, samt ihr selbst: An ihnen darf sie nicht hängen. */
export function haengenAn(aufgaben, id) {
  const dabei = new Set([id]);
  for (const eine of dabei) aufgaben.forEach((x) => { if (x.bezug?.ereignis === eine) dabei.add(x.id); });
  return dabei;
}

const kennungVon = (bezug) => (bezug.ereignis || bezug.gericht ? schluesselVon(bezug) : null);

/** Wartet `spaeter` auf `frueher`, weil eins von beiden eine Aufgabe ist, die am anderen oder an dessen Gang hängt? Beides Einträge aus kalender.js. */
export function wartetWegenBezug(spaeter, frueher) {
  const haengt = ({ ereignis }, lage, an) => ereignis?.bezug?.lage === lage && kennungVon(ereignis.bezug) === an.id;
  const nachDemGang = spaeter.ereignis?.bezug;
  return haengt(spaeter, 'nach', frueher) || haengt(frueher, 'vor', spaeter)
    || (nachDemGang?.lage === 'nach' && kennungVon(nachDemGang) === null && nachDemGang.gang === frueher.gang);
}

/**
 * Am Abend zählt ein Bezug nur, solange der Spätere von beiden noch nicht begonnen hat. Danach steht die Aufgabe, wo sie ist, auch wenn
 * das, worauf sie warten sollte, doch länger dauert. Ebenso, wenn im Plan fehlt, woran sie hängt.
 * @param {{gaenge: Array<object>, regeln?: object, ereignisse: Array<object>}} eingabe - wie bei planeAblauf
 * @param {{zeilen: Array<object>}} bisher
 * @param {?number} jetzt
 * @param {string[]} [wartetNoch] - siehe aendereAblauf
 * @returns {Array<object>} `ereignisse` für diese Rechnung
 */
export function geltendeBezuege({ gaenge, regeln, ereignisse }, { zeilen }, jetzt, wartetNoch = []) {
  return ereignisse.map((aufgabe) => {
    const zeile = aufgabe.bezug && zeileVon(zeilen, aufgabe.id);
    if (!zeile) return aufgabe;
    const anker = ankerVon({ gaenge, regeln, zeilen }, aufgabe.bezug);
    const eigene = schluesselVon({ ereignis: aufgabe.id });
    const [spaeter, wer] = aufgabe.bezug.lage === 'nach' ? [zeile, eigene] : [anker, kennungVon(aufgabe.bezug)];
    if (anker && (jetzt === null || spaeter.von >= jetzt || wartetNoch.includes(wer))) return aufgabe;
    return { ...ohneBezug(aufgabe), von: wartetNoch.includes(eigene) ? null : zeile.von };
  });
}
