/**
 * Aufgaben gehen mit dem mit, woran sie hängen (bezug.js, Tracker docs/vorhaben/abendplaner.md). Die Suche hält nur die Reihenfolge ein
 * und lässt sonst alles stehen: Kommt die Vorspeise eine halbe Stunde später, bliebe „Tisch decken“ davor, nur eben eine halbe Stunde zu früh.
 */
import { gehtMitWeite, liesPlan, rechneAenderung } from './aendern';
import { abstandZu, ankerVon, ordneNachBezug, uhrzeitenUm } from './bezug';
import { zeileVonEreignis } from './eigenes';
import { regelnMit } from './regeln';

const RASTER = 5;
/** So weit neben ihrem Abstand sucht die Aufgabe Platz, und so weit dürfen andere Schritte dafür rücken */
const STUFEN = [{ weit: 15, weite: 0 }, { weit: 15, weite: 10 }, { weit: 60, weite: 0 }];
/** So viele Entscheidungen je Stufe */
const KNOTEN = 2000;

/** Der Plan, in dem die Aufgabe näher an ihrem Abstand liegt; null, wenn dort kein Platz ist */
function rueckeNaeher(eingabe, plan, aufgabe, anker, jetzt) {
  const regeln = regelnMit(eingabe.regeln);
  const alt = liesPlan(plan);
  const { von: war } = zeileVonEreignis(plan, aufgabe.id);
  const [ziel] = uhrzeitenUm(aufgabe, anker, 0, RASTER);
  for (const { weit, weite } of STUFEN) {
    const vorrat = { knoten: KNOTEN };
    for (const von of uhrzeitenUm(aufgabe, anker, weit, RASTER)) {
      if (Math.abs(von - ziel) >= Math.abs(war - ziel) || (jetzt !== null && von < jetzt)) continue;
      // Vor den Kochbeginn rückt sie nur, wenn dort alles vorbereitet ist (verschieben.js)
      const optionen = { jetzt, vorschlag: { wen: { ereignis: aufgabe.id }, von }, nachVorbereitung: aufgabe.bezug.kochbeginn === true };
      const neu = gehtMitWeite(eingabe, regeln, alt, weite, { vorrat, ...optionen }) && rechneAenderung(eingabe, regeln, alt, optionen);
      if (neu) return neu;
    }
  }
  return null;
}

/**
 * @param {object} eingabe - wie bei aendereAblauf, zu `plan`
 * @param {?{gaenge: Array<object>, zeilen: Array<object>}} vorher - der Plan davor: Wer noch so weit weg ist wie dort, bleibt liegen;
 *   null: alle in ihren Abstand
 * @param {{zeilen: Array<object>, hinweise: Array<object>}} plan
 * @param {{jetzt?: ?number}} [optionen] - siehe aendereAblauf
 * @returns {{zeilen: Array<object>, hinweise: Array<object>}} derselbe Plan, wenn alles liegt, wo es soll
 */
export function zieheNach(eingabe, vorher, plan, { jetzt = null } = {}) {
  let stand = plan;
  for (const aufgabe of ordneNachBezug(eingabe.ereignisse ?? []).reihe) {
    const { id, bezug, von = null } = aufgabe;
    const zeile = bezug && von === null && zeileVonEreignis(stand, id);
    if (!zeile || (jetzt !== null && zeile.von < jetzt)) continue;
    const anker = ankerVon({ ...eingabe, zeilen: stand.zeilen }, bezug);
    const war = vorher && zeileVonEreignis(vorher, id);
    const ankerWar = war && ankerVon({ ...eingabe, ...vorher }, bezug);
    if (ankerWar && abstandZu(bezug, ankerWar, war) === abstandZu(bezug, anker, zeile)) continue;
    stand = rueckeNaeher(eingabe, stand, aufgabe, anker, jetzt) ?? stand;
  }
  return stand;
}
