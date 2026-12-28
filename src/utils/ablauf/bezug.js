/**
 * Eigene Aufgaben, die an etwas anderem hängen (Abendplaner, Tracker docs/vorhaben/abendplaner.md): „vor der Vorspeise“, „nach dem
 * Tischdecken“. `bezug` steht an der Aufgabe (eigenes.js): { lage: 'vor'|'nach', abstand } und dazu eins davon
 *
 *   gang                       ein Gang; davor heißt fertig bis zum Servieren, danach erst nach der Zeit am Tisch
 *   gang, gericht, abschnitt   ein Schritt, bei einem verlinkten Rezept ist `gang` null
 *   ereignis                   eine andere Aufgabe
 *   kochbeginn                 true, nur mit „vor“: dort, wo nach allen Vorbereitungen der Abend beginnt (Mise en Place, mise.js)
 *   minute                     nur beim Rechnen: eine Uhrzeit statt einer Aufgabe, die schon begonnen hat (planeAbend.js)
 *
 * Fest ist nur die Reihenfolge. `abstand` ist ein Wunsch: So viele Minuten liegen dazwischen, wenn dort Platz ist. Beim Kochbeginn ist
 * auch die Reihenfolge nur ein Wunsch, denn wo er liegt, zeigt erst der fertige Plan: Fest ist dort allein, dass die Aufgabe vor dem
 * ersten Gang fertig ist.
 */
import { regelnMit } from './regeln';
import { schluessel, schluesselVon } from './schluessel';
import { schrittImRezept, vorbereitungIm } from './vorbereitung';

const zeileVon = (zeilen, id) => zeilen.find((zeile) => zeile.art === 'ereignis' && zeile.ereignis === id);

/**
 * Wann ist alles vorbereitet und der Abend geht los? Zuerst zählt, wann die letzte Vorbereitung vor dem ersten Gang getan ist
 * (vorbereitung.js); was allein läuft, hat dann begonnen. Danach beginnt der Abend mit dem ersten Schritt, auf den keine lange Pause mehr
 * folgt (`kochpauseMinuten`): Kommt der Braten schon am Nachmittag in den Ofen, ist das noch nicht der Abend. Bleibt danach nichts zu
 * tun, ist es der erste Gang.
 */
function kochbeginn({ zeilen, ...plan }, { nachtBis, kochpauseMinuten, griffMinuten }) {
  const ersterGang = Math.min(...plan.gaenge.map(({ beginn }) => beginn));
  const vorbereitung = vorbereitungIm(plan);
  const vorDemEssen = zeilen.filter(({ art, von }) => ['abschnitt', 'aufwaermen'].includes(art) && von < ersterGang);
  /** Bis wann jemand damit zu tun hat; nur Handarbeit hat einen Puffer, auch wenn er 0 ist (planer.js) */
  const frei = ({ von, bis, puffer }) => (puffer === undefined ? von + griffMinuten : bis + puffer);
  const gehoertDazu = (zeile) => zeile.art === 'abschnitt' && vorbereitung.has(schrittImRezept(zeile));
  const vorbereitet = Math.max(nachtBis, ...vorDemEssen.filter(gehoertDazu).map(frei));
  const amAbend = vorDemEssen.filter((zeile) => !gehoertDazu(zeile) && zeile.von >= vorbereitet).sort((a, b) => a.von - b.von);
  let beginn = null;
  let zuletzt = -Infinity;
  for (const zeile of amAbend) {
    if (zeile.von - zuletzt >= kochpauseMinuten) beginn = zeile.von;
    zuletzt = Math.max(zuletzt, frei(zeile));
  }
  return beginn ?? ersterGang;
}

/**
 * Von wann bis wann geht, woran die Aufgabe hängt?
 * @param {{gaenge: Array<object>, verlinkt?: Array<object>, regeln?: object, zeilen: Array<object>}} plan - wie bei planeAblauf, oder der am
 *   Menü gespeicherte
 * @param {object} bezug
 * @returns {?{von: number, bis: number}} null, wenn es im Plan nicht steht
 */
export function ankerVon(plan, bezug) {
  const { gaenge, regeln, zeilen } = plan;
  if (bezug.minute !== undefined) return { von: bezug.minute, bis: bezug.minute };
  if (bezug.kochbeginn) {
    const von = kochbeginn(plan, regelnMit(regeln));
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
 * @param {object} eingabe - wie bei planeAblauf, mit `ereignisse`
 * @param {{zeilen: Array<object>}} bisher
 * @param {?number} jetzt
 * @param {string[]} [wartetNoch] - siehe aendereAblauf
 * @returns {Array<object>} `ereignisse` für diese Rechnung
 */
export function geltendeBezuege(eingabe, { zeilen }, jetzt, wartetNoch = []) {
  return eingabe.ereignisse.map((aufgabe) => {
    const zeile = aufgabe.bezug && zeileVon(zeilen, aufgabe.id);
    if (!zeile) return aufgabe;
    const anker = ankerVon({ ...eingabe, zeilen }, aufgabe.bezug);
    const eigene = schluesselVon({ ereignis: aufgabe.id });
    const [spaeter, wer] = aufgabe.bezug.lage === 'nach' ? [zeile, eigene] : [anker, kennungVon(aufgabe.bezug)];
    if (anker && (jetzt === null || spaeter.von >= jetzt || wartetNoch.includes(wer))) return aufgabe;
    return { ...ohneBezug(aufgabe), von: wartetNoch.includes(eigene) ? null : zeile.von };
  });
}
