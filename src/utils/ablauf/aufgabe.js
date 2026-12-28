/**
 * Eine eigene Aufgabe einplanen, ohne eine Uhrzeit auszurechnen (Abendplaner, Tracker docs/vorhaben/abendplaner.md): Die App zeigt
 * freie Zeiten zum Antippen. Jede davon ist nachgerechnet: So viele andere Schritte rücken, und so weit.
 */
import { gehtMitWeite, liesPlan, rechneAenderung } from './aendern';
import { abstandFuer, ankerVon, geltendeBezuege, uhrzeitenUm } from './bezug';
import { zieheNach } from './mitziehen';
import { baueModell } from './modell';
import { regelnMit } from './regeln';
import { schluesselVon } from './schluessel';

const RASTER = 5;
/**
 * So viele Zeiten schlägt er vor, zuerst die, für die niemand rückt. Hat er weniger als zwei oder keine nah am Wunsch („nach der
 * Vorspeise“ erst nach dem Dessert), dürfen dafür andere ein wenig rücken.
 */
const HOECHSTENS = 3;
const GENUG = 2;
const NAH = 30;
const WEITEN = [0, 10, 30];
/** So weit weg vom Wunsch sucht er; so weit liegen zwei Vorschläge mindestens auseinander, damit sie sich lohnen */
const SUCHE_BIS = 240;
const RUNDUM_BIS = 180;
const AUSEINANDER = 20;
/** So viele Entscheidungen je Weite */
const KNOTEN = 3000;

const beginnJeSchritt = ({ zeilen }) => new Map(zeilen.filter(({ art }) => ['abschnitt', 'ereignis'].includes(art)).map((zeile) => [schluesselVon(zeile), zeile.von]));

/** Wie viele andere rücken, und wie weit höchstens? */
function gerueckt(vorher, nachher, ausser) {
  const war = beginnJeSchritt(vorher);
  const wege = [...beginnJeSchritt(nachher)].filter(([id, von]) => id !== ausser && war.has(id) && war.get(id) !== von).map(([id, von]) => Math.abs(von - war.get(id)));
  return { anzahl: wege.length, weit: Math.max(0, ...wege) };
}

/** Die Eingabe mit dieser Aufgabe, neu oder geändert */
const mitAufgabe = (eingabe, aufgabe) => ({ ...eingabe, ereignisse: [...(eingabe.ereignisse ?? []).filter(({ id }) => id !== aufgabe.id), aufgabe] });

/**
 * Der Plan mit der Aufgabe um `vorschlag.von`. Vor den Kochbeginn gehört sie nach allen Vorbereitungen (bezug.js); nur wenn die dafür nicht
 * weit genug nach vorn rücken können, liegt sie dazwischen.
 */
function planMit(eingabe, regeln, alt, { bezug }, optionen, geht = () => true) {
  const rechne = (nachVorbereitung) => rechneAenderung(eingabe, regeln, alt, { ...optionen, nachVorbereitung });
  if (!bezug?.kochbeginn) return geht(false) ? rechne(false) : null;
  if (geht(true)) return rechne(true) ?? rechne(false);
  return geht(false) && !rechne(true) ? rechne(false) : null;
}

/**
 * Freie Zeiten für eine Aufgabe, die nächste am Wunsch zuerst.
 * @param {object} auftrag
 * @param {object} auftrag.eingabe - wie bei aendereAblauf
 * @param {{zeilen: Array<object>, hinweise: Array<object>}} auftrag.bisher
 * @param {object} auftrag.aufgabe - wie in `ereignisse`, ohne Uhrzeit: mit `bezug` nah daran, mit `bis` so spät wie möglich davor
 * @param {?number} [auftrag.um] - ohne beides: rund um diese Uhrzeit
 * @param {?number} [auftrag.jetzt]
 * @returns {Array<{von: number, bis: number, laenger: number, abstand: ?number, anzahl: number, weit: number}>} `laenger`: Minuten,
 *   die sie wegen des Ofens mehr braucht; `abstand` zu dem, woran sie hängt (abstandFuer);
 *   `anzahl` anderer Schritte, die dafür rücken, höchstens um `weit` Minuten
 */
export function findeZeiten({ eingabe, bisher, aufgabe, um = null, jetzt = null }) {
  const regeln = regelnMit(eingabe.regeln);
  const alt = liesPlan(bisher);
  const { minuten, bezug, bis = null } = aufgabe;
  const anker = bezug ? ankerVon({ ...eingabe, zeilen: bisher.zeilen }, bezug) : null;
  if (bezug && !anker) return [];
  const frei = { ...aufgabe, von: null };
  // Ohne Bezug und ohne „bis“ liegt sie auf einer Uhrzeit. Nacht und Essen gelten für Vorschläge trotzdem
  const seine = (von) => {
    const alle = mitAufgabe(eingabe, bezug || bis !== null ? frei : { ...frei, bis: von + minuten });
    return { ...alle, ereignisse: geltendeBezuege(alle, bisher, jetzt, [schluesselVon({ ereignis: aufgabe.id })]) };
  };
  if (baueModell(seine(um ?? 0), regeln).fehler) return [];
  const ziele = () => {
    if (anker) return uhrzeitenUm({ minuten, bezug: { ...bezug, abstand: 0 } }, anker, SUCHE_BIS, RASTER);
    if (bis !== null) return Array.from({ length: SUCHE_BIS / RASTER + 1 }, (_, i) => bis - minuten - i * RASTER);
    return [um, ...Array.from({ length: RUNDUM_BIS / RASTER }, (_, i) => (i + 1) * RASTER).flatMap((weg) => [um - weg, um + weg])];
  };
  const [wunsch, ...weitere] = ziele();
  const uhrzeiten = [wunsch, ...weitere].filter((von) => jetzt === null || von >= jetzt);
  const weg = (von) => Math.abs(von - wunsch);
  let gefunden = [];
  const zuNah = (von) => gefunden.some((x) => Math.abs(x.von - von) < Math.max(minuten, AUSEINANDER));
  for (const weite of WEITEN) {
    const vorrat = { knoten: KNOTEN };
    const naechste = Math.min(...gefunden.map(({ von }) => weg(von)));
    for (const von of uhrzeiten) {
      const reicht = weite === 0 ? gefunden.length >= HOECHSTENS : gefunden.length >= GENUG && (weg(von) >= naechste || gefunden.some((x) => weg(x.von) < naechste));
      if (reicht) break;
      if (zuNah(von)) continue;
      const optionen = { jetzt, vorschlag: { wen: { ereignis: aufgabe.id }, von } };
      const plan = planMit(seine(von), regeln, alt, aufgabe, optionen, (nachVorbereitung) => gehtMitWeite(seine(von), regeln, alt, weite, { ...optionen, vorrat, nachVorbereitung }));
      if (!plan) continue;
      // Muss zwischendurch jemand an den Ofen, ist sie erst danach fertig
      const { bis: fertig } = plan.zeilen.find((x) => x.art === 'ereignis' && x.ereignis === aufgabe.id);
      // Macht dafür ein Schritt Platz, an dem sie hängt, ist sie danach anders weit weg
      const abstand = anker && abstandFuer(aufgabe, ankerVon({ ...eingabe, zeilen: plan.zeilen }, bezug), von);
      gefunden.push({ von, bis: fertig, laenger: fertig - von - minuten, abstand, ...gerueckt(bisher, plan, schluesselVon({ ereignis: aufgabe.id })) });
    }
    gefunden = gefunden.sort((a, b) => weg(a.von) - weg(b.von)).slice(0, HOECHSTENS);
    if (gefunden.length >= GENUG && weg(gefunden[0].von) <= NAH) break;
  }
  return gefunden;
}

/**
 * Trägt die Aufgabe um diese Zeit ein, ohne sie dort festzulegen: Sie hängt weiter an ihrem `bezug` oder an ihrem `bis`.
 * @param {{eingabe: object, bisher: object, aufgabe: object, von: number, jetzt?: ?number}} auftrag - siehe findeZeiten
 * @returns {{ok: true, zeilen: Array<object>, hinweise: Array<object>}|{ok: false}}
 */
export function legeAufgabe({ eingabe, bisher, aufgabe, von, jetzt = null }) {
  const regeln = regelnMit(eingabe.regeln);
  const alle = mitAufgabe(eingabe, { ...aufgabe, von: null });
  const seine = { ...alle, ereignisse: geltendeBezuege(alle, bisher, jetzt, [schluesselVon({ ereignis: aufgabe.id })]) };
  if (baueModell(seine, regeln).fehler) return { ok: false };
  const plan = planMit(seine, regeln, liesPlan(bisher), aufgabe, { jetzt, vorschlag: { wen: { ereignis: aufgabe.id }, von } });
  if (!plan) return { ok: false };
  // Was mitwandert, macht der neuen Aufgabe ihren Platz nicht streitig
  const liegt = { ...seine, ereignisse: seine.ereignisse.map((x) => (x.id === aufgabe.id ? { ...x, von } : x)) };
  return { ok: true, ...zieheNach(liegt, { gaenge: eingabe.gaenge, zeilen: bisher.zeilen }, plan, { jetzt }) };
}
