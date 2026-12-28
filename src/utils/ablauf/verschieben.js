/**
 * Was der Kalender fragt, wenn jemand einen Schritt oder ein eigenes Ereignis auf eine andere Uhrzeit zieht (Tracker
 * docs/vorhaben/abendplaner.md): Geht das? Wenn nicht, woran liegt es, und wann ginge es stattdessen? Und beim neuen
 * Berechnen: Was davon lässt sich halten?
 *
 * `wen` ist ein Schritt { gang, gericht, abschnitt } oder ein Ereignis { ereignis: id }.
 */
import { aendereAblauf, gehtMitWeite, istDas, liesPlan, modellZumPlan, rechneAenderung } from './aendern';
import { abstandFuer, abstandZu, ankerVon, geltendeBezuege, haengenAn, ohneBezug, ordneNachBezug, uhrzeitenUm } from './bezug';
import { zeileVonEreignis } from './eigenes';
import { zieheNach } from './mitziehen';
import { baueModell } from './modell';
import { planeAblauf } from './planer';
import { pruefePlan } from './pruefer';
import { PLATZ_REGEL, regelnMit } from './regeln';
import { schluessel } from './schluessel';
import { spannen } from './suche';

/** Uhrzeiten schlägt er in diesem Raster vor. */
const RASTER = 5;
/** So weit vom Wunsch entfernt sucht er eine andere Zeit; so weit dürfen andere Schritte dafür rücken. */
const NAECHSTE_BIS = 240;
const NAECHSTE_WEITE = 30;
/** Wohin ein Ereignis ohne Uhrzeit kommt: so spät wie möglich, aber lieber etwas früher, als dass dafür viel anderes rückt. */
const LUECKEN = [{ zurueck: 90, weite: 10 }, { zurueck: 180, weite: 30 }, { zurueck: 240, weite: 90 }, { zurueck: 720, weite: 10 }];
/**
 * Vor den Kochbeginn (bezug.js): Zuerst rückt die Vorbereitung so weit nach vorn, dass die Aufgabe erst nach ihr kommt und getan ist, wenn der
 * Abend losgeht (`ganz`). Sonst darf der Abend während ihr beginnen. Geht auch das nicht, liegt sie so spät davor, wie noch Platz ist, oder
 * der Abend beginnt etwas später. Stunden vorher nützt die Mise en Place niemandem.
 */
const LUECKEN_KOCHBEGINN = [
  ...[0, 10, 30, 60].map((weite) => ({ zurueck: 30, weite, nachVorbereitung: true, ganz: true })),
  ...[0, 10, 30, 60].map((weite) => ({ zurueck: 30, weite, nachVorbereitung: true })),
  { zurueck: 90, weite: 0 }, { zurueck: 90, weite: 30 },
];
/** So viele Entscheidungen je Suche nach einer Zeit oder einem Grund */
const KNOTEN_PROBE = 4000;
/** Woran liegt es, wenn die Uhrzeit an sich ginge? Der erste Grund, ohne den es aufgeht, gilt. */
const GRUENDE = [['nacht', ['nacht']], ['haende', ['haende']], ['tisch', ['tisch']], ['geraet', Object.keys(PLATZ_REGEL)]];

/** `fest` und `ereignisse`, wenn `wen` um `von` beginnt; mit null ist es wieder frei. Wer auf einer Uhrzeit liegt, hängt an nichts. */
export function lege({ fest = [], ereignisse = [] }, wen, von) {
  if (wen.ereignis) return { fest, ereignisse: ereignisse.map((x) => (x.id === wen.ereignis ? { ...(von === null ? x : ohneBezug(x)), von } : x)) };
  const { gang, gericht, abschnitt } = wen;
  const andere = fest.filter((x) => schluessel(x) !== schluessel(wen));
  return { fest: von === null ? andere : [...andere, { gang, gericht, abschnitt, von }], ereignisse };
}

/**
 * Jemand hat eine Aufgabe auf eine andere Uhrzeit gelegt: Hängt sie dort noch an dem, woran sie hing? Dann nur in einem anderen Abstand.
 * @param {object} eingabe - noch mit dem Bezug, sonst wie für `plan`
 * @param {{zeilen: Array<object>, hinweise: Array<object>}} plan
 * @param {string} id
 * @param {function(object): object} [gelten] - macht aus der Eingabe die, mit der gerechnet wird
 * @returns {?object} die Aufgabe; null, wenn sie auf der anderen Seite liegt oder dort nur mit fester Uhrzeit bleiben darf (Nacht, Essen)
 */
export function haengtWeiter(eingabe, plan, id, gelten = (seins) => seins) {
  const aufgabe = eingabe.ereignisse.find((x) => x.id === id);
  const anker = aufgabe?.bezug && ankerVon({ ...eingabe, zeilen: plan.zeilen }, aufgabe.bezug);
  const zeile = zeileVonEreignis(plan, id);
  if (!anker || abstandZu(aufgabe.bezug, anker, zeile) < 0) return null;
  const neu = { ...aufgabe, von: null, bis: null, bezug: { ...aufgabe.bezug, abstand: abstandFuer(aufgabe, anker, zeile.von) } };
  const ereignisse = eingabe.ereignisse.map((x) => (x === aufgabe ? neu : x));
  return pruefePlan({ ...gelten({ ...eingabe, ereignisse }), ...plan }).length === 0 ? neu : null;
}

/**
 * Wie weit lässt sich ein Schritt ziehen? Zählt, was vorher und nachher kommt, wie lange etwas warten darf, Essenszeiten und
 * Nacht. Hände und Geräte zählen nicht mit, dort kann also immer noch etwas im Weg sein.
 * @param {{jetzt?: ?number}} [optionen]
 * @returns {?{ab: number, bis: number, abGrund: string, bisGrund: string}} frühester und spätester Beginn; null: überall,
 *   auch für jedes Ereignis. Gründe: `wartet` (stünde danach zu lange), `servieren` (würde nicht rechtzeitig fertig), `fest`
 *   (etwas anderes steht von Hand fest), `tisch`, `nacht` und `jetzt`
 */
export function spielraum(eingabe, bisher, wen, { jetzt = null } = {}) {
  if (wen.ereignis) return null;
  const regeln = regelnMit(eingabe.regeln);
  const alt = liesPlan(bisher);
  const gelegt = { ...eingabe, ...lege(eingabe, wen, null) };
  const frei = { ...gelegt, ereignisse: geltendeBezuege(gelegt, bisher, jetzt) };
  // Zieht jemand die Suppe weit nach vorn, wird sie eben aufgewärmt: Es zählt beides, warm stehen und kalt stellen.
  const { abschnitte } = baueModell(frei, regeln, { aufwaermen: 'offen' });
  const das = abschnitte.find((s) => istDas(s, wen));
  if (!das) return null;
  const kannKalt = abschnitte.filter((s) => s.heissWeiter && (s === das || das.nach.includes(s.id))).map(schluessel);
  const bisherKalt = new Set(alt.aufgewaermt.map(schluessel));
  const arten = [new Set(kannKalt.filter((x) => bisherKalt.has(x))), new Set(kannKalt.filter((x) => !bisherKalt.has(x)))];
  const rechne = (seins, ohne) => {
    const grenzen = arten.map((anders) => {
      const modell = modellZumPlan(seins, regeln, alt, anders);
      return spannen(modell, regeln, { ausgenommen: new Set([das.id]), locker: new Set(modell.abschnitte.map((s) => s.id)), ohne: new Set(ohne) })?.get(das.id);
    }).filter(Boolean);
    return grenzen.length > 0 ? { ab: Math.min(...grenzen.map(({ ab }) => ab)), bis: Math.max(...grenzen.map(({ bis }) => bis)) } : null;
  };
  const alles = rechne(frei, []);
  if (!alles) return null;
  const stufen = [['nacht', rechne(frei, ['nacht'])], ['tisch', rechne(frei, ['nacht', 'tisch'])], ['fest', rechne({ ...frei, fest: [] }, ['nacht', 'tisch'])]];
  const grund = (seite, sonst) => stufen.find(([, grenze]) => grenze && grenze[seite] !== alles[seite])?.[0] ?? sonst;
  return {
    ...alles,
    abGrund: grund('ab', 'wartet'),
    bisGrund: grund('bis', 'servieren'),
    ...(jetzt !== null && jetzt > alles.ab ? { ab: jetzt, abGrund: 'jetzt' } : {}),
  };
}

/**
 * Legt einen Schritt oder ein Ereignis auf eine Uhrzeit; alles andere bleibt stehen, so gut es geht.
 * @param {object} eingabe - wie bei planeAblauf, `fest` und `ereignisse` noch ohne den Wunsch
 * @param {{zeilen: Array<object>, hinweise: Array<object>}} bisher - der Plan, der geändert wird
 * @param {object} wen
 * @param {?number} von - null: Ein Schritt ist wieder frei und bleibt, wo er ist. Für ein Ereignis sucht er eine Zeit, so spät
 *   es geht, bis `bis` ist es dann vorbei. Hängt es an etwas (`bezug`), so nah an seinem Abstand, wie es geht. Zieht jemand es selbst auf
 *   eine andere Uhrzeit, ändert sich nur der Abstand, solange es auf derselben Seite bleibt; sonst hängt es an nichts mehr.
 * @param {{jetzt?: ?number}} [optionen] - siehe aendereAblauf
 * @returns {{ok: true, fest: Array, ereignisse: Array, zeilen: Array, hinweise: Array}|{ok: false, fehler: string}
 *   |{ok: false, grund: string, stattdessen: Array<{von: number, fest: Array, ereignisse: Array, zeilen: Array, hinweise: Array}>}}
 *   Aufgaben, die daran hängen, gehen mit (mitziehen.js). `grund`: siehe spielraum, dazu `haende`, `geraet`, `bezug`
 *   (für eine Aufgabe, die daran hängt, ist dann kein Platz) und `sonst`. `stattdessen`: die nächste Zeit davor und danach, zu der es
 *   geht, samt fertigem Plan, die nähere zuerst; nie von sich aus in der Nacht oder während des Essens.
 */
export function verschiebe(eingabe, bisher, wen, von, { jetzt = null } = {}) {
  const regeln = regelnMit(eingabe.regeln);
  const gelten = (seins) => ({ ...seins, ereignisse: geltendeBezuege(seins, bisher, jetzt) });
  const mit = (minute) => gelten({ ...eingabe, ...lege(eingabe, wen, minute) });
  const modell = baueModell(mit(von), regeln);
  if (modell.fehler) return { ok: false, fehler: modell.fehler };
  const alt = liesPlan(bisher);
  const aufgabe = wen.ereignis && eingabe.ereignisse.find(({ id }) => id === wen.ereignis);
  const fertig = (minute, optionen = {}) => {
    const seins = mit(minute);
    const gerechnet = rechneAenderung(seins, regeln, alt, { jetzt, ...optionen });
    if (!gerechnet) return null;
    // Wofür er gerade einen Platz gesucht hat, das bleibt dort, wenn andere Aufgaben nachrücken
    const { vorschlag } = optionen;
    const liegt = vorschlag ? { ...seins, ereignisse: seins.ereignisse.map((x) => (x.id === wen.ereignis ? { ...x, von: vorschlag.von } : x)) } : seins;
    const plan = zieheNach(liegt, { gaenge: eingabe.gaenge, zeilen: bisher.zeilen }, gerechnet, { jetzt });
    const gelegt = lege(eingabe, wen, minute);
    const haengt = minute !== null && wen.ereignis && haengtWeiter(eingabe, plan, wen.ereignis, gelten);
    return { ...gelegt, ...(haengt ? { ereignisse: gelegt.ereignisse.map((x) => (x.id === haengt.id ? haengt : x)) } : {}), ...plan };
  };
  const probiere = (seins, weite, optionen) => gehtMitWeite(seins, regeln, alt, weite, { jetzt, ...optionen });

  if (wen.ereignis && von === null) {
    const { minuten, fruehestens, spaetestens } = modell.abschnitte.find((s) => istDas(s, wen));
    const anker = aufgabe.bezug && ankerVon({ ...eingabe, zeilen: bisher.zeilen }, aufgabe.bezug);
    if (aufgabe.bezug && !anker) return { ok: false, fehler: 'bezug' };
    const letzte = Math.floor((spaetestens - minuten) / RASTER) * RASTER;
    const vorKochbeginn = aufgabe.bezug?.kochbeginn === true;
    // Beginnt das Kochen um acht oder jetzt gleich, ist davor nichts mehr frei: Dann fängt die Aufgabe dort an, und das Kochen danach
    const nachhinten = vorKochbeginn ? Array.from({ length: Math.ceil(minuten / RASTER) }, (_, i) => Math.min(anker.von, anker.von - minuten + (i + 1) * RASTER)) : [];
    const uhrzeiten = (zurueck) => (anker ? [...uhrzeitenUm(aufgabe, anker, zurueck, RASTER), ...nachhinten] : Array.from({ length: zurueck / RASTER + 1 }, (_, i) => letzte - i * RASTER))
      .filter((minute) => minute >= Math.max(fruehestens ?? -Infinity, modell.fruehestens, jetzt ?? -Infinity) && minute + minuten <= spaetestens);
    const vorDemAbend = ({ zeilen }, ganz) => ankerVon({ ...eingabe, zeilen }, aufgabe.bezug).von >= zeileVonEreignis({ zeilen }, aufgabe.id)[ganz ? 'bis' : 'von'];
    for (const { zurueck, weite, nachVorbereitung = false, ganz = false } of vorKochbeginn ? LUECKEN_KOCHBEGINN : LUECKEN) {
      const vorrat = { knoten: KNOTEN_PROBE };
      for (const minute of uhrzeiten(zurueck)) {
        const optionen = { vorschlag: { wen, von: minute }, nachVorbereitung };
        const plan = probiere(mit(null), weite, { vorrat, ...optionen }) && fertig(null, optionen);
        if (plan && (!nachVorbereitung || vorDemAbend(plan, ganz))) return { ok: true, ...plan };
      }
    }
    return { ok: false, grund: 'haende', stattdessen: [] };
  }
  const plan = fertig(von);
  if (plan) return { ok: true, ...plan };

  const grenzen = spielraum(eingabe, bisher, wen, { jetzt }) ?? { ab: jetzt ?? -Infinity, bis: Infinity, abGrund: 'jetzt' };
  const findeGrund = () => {
    if (von < grenzen.ab) return grenzen.abGrund;
    if (von > grenzen.bis) return grenzen.bisGrund;
    const vorrat = { knoten: KNOTEN_PROBE };
    const seins = mit(von);
    const regel = GRUENDE.find(([, ohne]) => probiere(seins, NAECHSTE_WEITE, { vorrat, ohne }))?.[0];
    if (regel) return regel;
    const haengt = seins.ereignisse.some(({ bezug }) => bezug);
    return haengt && probiere({ ...seins, ereignisse: seins.ereignisse.map(ohneBezug) }, NAECHSTE_WEITE, { vorrat }) ? 'bezug' : 'sonst';
  };
  const war = (wen.ereignis ? alt.ereignisse.get(wen.ereignis) : alt.schritte.get(schluessel(wen)))?.von ?? null;
  const frei = gelten({ ...eingabe, ...lege({ ...eingabe, ereignisse: eingabe.ereignisse?.map((x) => (x === aufgabe ? ohneBezug(x) : x)) }, wen, null) });
  const naechste = (seite) => {
    const vorrat = { knoten: KNOTEN_PROBE };
    for (let minute = von + seite * RASTER; Math.abs(minute - von) <= NAECHSTE_BIS; minute += seite * RASTER) {
      // Auf der Seite, von der er kommt, bringt der alte Platz und alles dahinter nichts.
      if (war !== null && (war - von) * seite > 0 && (war - minute) * seite < RASTER) return null;
      if (minute < grenzen.ab || minute > grenzen.bis) continue;
      const gefunden = probiere(frei, NAECHSTE_WEITE, { vorrat, vorschlag: { wen, von: minute } }) && fertig(minute);
      if (gefunden) return { von: minute, ...gefunden };
    }
    return null;
  };
  const stattdessen = [naechste(-1), naechste(1)].filter(Boolean).sort((a, b) => Math.abs(a.von - von) - Math.abs(b.von - von));
  return { ok: false, grund: findeGrund(), stattdessen };
}

/** Der Stand mit dieser Änderung; ging sie nicht, steht unter `geloest`, für wen kein Platz war */
const uebernimm = (stand, wen, neu, geaendert) => (geaendert.ok
  ? { ...stand, ...neu, zeilen: geaendert.zeilen, hinweise: geaendert.hinweise }
  : { ...stand, geloest: [...stand.geloest, wen] });

/** Der Stand mit dieser Aufgabe, für die nur ein Platz gesucht wird */
function mitLuecke(eingabe, stand, ereignis, jetzt = null) {
  const wen = { ereignis: ereignis.id };
  const neu = { fest: stand.fest, ereignisse: [...stand.ereignisse, ereignis] };
  return uebernimm(stand, wen, neu, verschiebe({ ...eingabe, dauern: stand.dauern, ...neu }, stand, wen, null, { jetzt }));
}

/** planeMitFestem ohne alles, was am Kochbeginn hängt */
function planeOhneKochbeginn(eingabe, { dauernBleiben }) {
  const { fest = [], ereignisse, dauern = [] } = eingabe;
  const mitUhrzeit = ereignisse.filter(({ von }) => Number.isFinite(von));
  const { reihe, ohne: ohneZiel } = ordneNachBezug([...ereignisse].sort((a, b) => Boolean(b.bezug) - Boolean(a.bezug)));
  const plan = planeAblauf({ ...eingabe, ereignisse: mitUhrzeit });
  let stand = { ...plan, fest, ereignisse: mitUhrzeit, dauern, geloest: [], geloesteDauern: [] };
  if (!plan.ok) {
    const frei = { ...eingabe, fest: [], ereignisse: [] };
    let ohne = fest.length + mitUhrzeit.length > 0 ? planeAblauf(frei) : plan;
    const vergiss = !ohne.ok && dauern.length > 0 && !dauernBleiben;
    if (vergiss) ohne = planeAblauf({ ...frei, dauern: [] });
    if (!ohne.ok) return ohne;
    stand = { ...ohne, fest: [], ereignisse: [], dauern: vergiss ? [] : dauern, geloest: [], geloesteDauern: [] };
    for (const x of vergiss ? dauern : []) {
      const neu = [...stand.dauern, x];
      const geaendert = aendereAblauf({ ...frei, dauern: neu }, stand);
      stand = geaendert.ok ? { ...stand, dauern: neu, zeilen: geaendert.zeilen, hinweise: geaendert.hinweise } : { ...stand, geloesteDauern: [...stand.geloesteDauern, x] };
    }
    const mitDauern = { ...eingabe, dauern: stand.dauern };
    for (const ereignis of mitUhrzeit) {
      const neu = { fest: stand.fest, ereignisse: [...stand.ereignisse, ereignis] };
      stand = uebernimm(stand, { ereignis: ereignis.id }, neu, aendereAblauf({ ...mitDauern, ...neu }, stand));
    }
    for (const { gang, gericht, abschnitt, von } of fest) {
      const wen = { gang, gericht, abschnitt };
      const neu = lege(stand, wen, von);
      stand = uebernimm(stand, wen, neu, aendereAblauf({ ...mitDauern, ...neu }, stand));
    }
  }
  // Woran eine hängt, kommt vor ihr. Findet das keinen Platz, bleibt auch sie draußen
  for (const ereignis of [...reihe, ...ohneZiel].filter((x) => !mitUhrzeit.includes(x))) stand = mitLuecke(eingabe, stand, ereignis);
  if (!plan.ok || stand.geloest.length <= ohneZiel.length) return stand;
  // Eins nach dem anderen fand nicht jedes Platz, vielleicht geht es, wenn alles zusammen gerechnet wird.
  const alle = { ...eingabe, ereignisse: reihe };
  const zusammen = planeAblauf(alle);
  return zusammen.ok ? { ...stand, ...zieheNach(alle, null, zusammen), fest, ereignisse: reihe, geloest: ohneZiel.map(({ id }) => ({ ereignis: id })) } : stand;
}

/**
 * Plant neu und behält, was jemand selbst festgelegt hat. Geht es damit nicht auf, plant er erst ohne und trägt dann eins nach
 * dem anderen wieder ein: zuerst eine andere Dauer, dann Ereignisse mit Uhrzeit, dann Schritte. Ereignisse, die nur Platz
 * brauchen, kommen immer zuletzt: erst die, die an etwas hängen, in ihrem Abstand, dann die übrigen, so spät es geht. Ganz am Ende
 * kommt, was vor dem Kochbeginn liegen soll, denn erst der fertige Plan sagt, wo der ist. Findet das keinen Platz, bleibt der Plan, wie er ist.
 * @param {object} eingabe - wie bei planeAblauf
 * @param {{dauernBleiben?: boolean, jetzt?: ?number}} [optionen] - `dauernBleiben`: lieber kein Plan als einer, der eine andere Dauer
 *   vergisst; `jetzt`: gilt nur für das vor dem Kochbeginn, es liegt nicht in der Vergangenheit. Alles andere sieht planeAbend selbst
 * @returns {object} wie bei planeAblauf; mit Plan dazu `fest`, `dauern` und `ereignisse`, die darin stehen, und `geloest`: für
 *   welche Schritte und Ereignisse (`wen`) kein Platz mehr ist, und `geloesteDauern`, mit denen es nicht aufgeht
 */
export function planeMitFestem(eingabe, { dauernBleiben = false, jetzt = null } = {}) {
  const { ereignisse = [] } = eingabe;
  const amKochbeginn = new Set(ereignisse.filter(({ bezug }) => bezug?.kochbeginn).flatMap(({ id }) => [...haengenAn(ereignisse, id)]));
  const stand = planeOhneKochbeginn({ ...eingabe, ereignisse: ereignisse.filter(({ id }) => !amKochbeginn.has(id)) }, { dauernBleiben });
  if (!stand.ok) return stand;
  const { reihe } = ordneNachBezug(ereignisse.filter(({ id }) => amKochbeginn.has(id)));
  return reihe.reduce((bisher, ereignis) => mitLuecke(eingabe, bisher, ereignis, jetzt), stand);
}
