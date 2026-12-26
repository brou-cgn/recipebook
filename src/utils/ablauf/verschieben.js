/**
 * Was der Kalender fragt, wenn jemand einen Schritt oder ein eigenes Ereignis auf eine andere Uhrzeit zieht (Tracker
 * docs/vorhaben/abendplaner.md): Geht das? Wenn nicht, woran liegt es, und wann ginge es stattdessen? Und beim neuen
 * Berechnen: Was davon lässt sich halten?
 *
 * `wen` ist ein Schritt { gang, gericht, abschnitt } oder ein Ereignis { ereignis: id }.
 */
import { aendereAblauf, bereiteAenderungen, istDas, liesPlan, modellZumPlan, rechneAenderung } from './aendern';
import { baueModell } from './modell';
import { planeAblauf } from './planer';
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
/** So viele Entscheidungen je Suche nach einer Zeit oder einem Grund */
const KNOTEN_PROBE = 4000;
/** Woran liegt es, wenn die Uhrzeit an sich ginge? Der erste Grund, ohne den es aufgeht, gilt. */
const GRUENDE = [['nacht', ['nacht']], ['haende', ['haende']], ['tisch', ['tisch']], ['geraet', Object.keys(PLATZ_REGEL)]];

/** `fest` und `ereignisse`, wenn `wen` um `von` beginnt; mit null ist es wieder frei. */
export function lege({ fest = [], ereignisse = [] }, wen, von) {
  if (wen.ereignis) return { fest, ereignisse: ereignisse.map((x) => (x.id === wen.ereignis ? { ...x, von } : x)) };
  const { gang, gericht, abschnitt } = wen;
  const andere = fest.filter((x) => schluessel(x) !== schluessel(wen));
  return { fest: von === null ? andere : [...andere, { gang, gericht, abschnitt, von }], ereignisse };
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
  const frei = { ...eingabe, ...lege(eingabe, wen, null) };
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
 *   es geht, bis `bis` ist es dann vorbei.
 * @param {{jetzt?: ?number}} [optionen] - siehe aendereAblauf
 * @returns {{ok: true, fest: Array, ereignisse: Array, zeilen: Array, hinweise: Array}|{ok: false, fehler: string}
 *   |{ok: false, grund: string, stattdessen: Array<{von: number, fest: Array, ereignisse: Array, zeilen: Array, hinweise: Array}>}}
 *   `grund`: siehe spielraum, dazu `haende`, `geraet` und `sonst`. `stattdessen`: die nächste Zeit davor und danach, zu der es
 *   geht, samt fertigem Plan, die nähere zuerst; nie von sich aus in der Nacht oder während des Essens.
 */
export function verschiebe(eingabe, bisher, wen, von, { jetzt = null } = {}) {
  const regeln = regelnMit(eingabe.regeln);
  const mit = (minute) => ({ ...eingabe, ...lege(eingabe, wen, minute) });
  const modell = baueModell(mit(von), regeln);
  if (modell.fehler) return { ok: false, fehler: modell.fehler };
  const alt = liesPlan(bisher);
  const fertig = (minute, vorschlag) => {
    const plan = rechneAenderung(mit(minute), regeln, alt, { jetzt, vorschlag });
    return plan && { ...lege(eingabe, wen, minute), ...plan };
  };
  /** Geht es, wenn alle anderen höchstens `weite` Minuten rücken? Eine einzelne Uhrzeit zu prüfen geht schnell. */
  const probiere = (seins, weite, { ohne, ...optionen }) => bereiteAenderungen(seins, regeln, alt, { jetzt, ...optionen }).some(({ geht }) => geht(weite, ohne));

  if (wen.ereignis && von === null) {
    const { minuten, fruehestens, spaetestens } = modell.abschnitte.find((s) => istDas(s, wen));
    const letzte = Math.floor((spaetestens - minuten) / RASTER) * RASTER;
    for (const { zurueck, weite } of LUECKEN) {
      const vorrat = { knoten: KNOTEN_PROBE };
      for (let minute = letzte; minute >= Math.max(letzte - zurueck, fruehestens, modell.fruehestens, jetzt ?? -Infinity); minute -= RASTER) {
        const vorschlag = { wen, von: minute };
        const plan = probiere(mit(null), weite, { vorrat, vorschlag }) && fertig(null, vorschlag);
        if (plan) return { ok: true, ...plan };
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
    return GRUENDE.find(([, ohne]) => probiere(mit(von), NAECHSTE_WEITE, { vorrat, ohne }))?.[0] ?? 'sonst';
  };
  const war = (wen.ereignis ? alt.ereignisse.get(wen.ereignis) : alt.schritte.get(schluessel(wen)))?.von ?? null;
  const naechste = (seite) => {
    const vorrat = { knoten: KNOTEN_PROBE };
    for (let minute = von + seite * RASTER; Math.abs(minute - von) <= NAECHSTE_BIS; minute += seite * RASTER) {
      // Auf der Seite, von der er kommt, bringt der alte Platz und alles dahinter nichts.
      if (war !== null && (war - von) * seite > 0 && (war - minute) * seite < RASTER) return null;
      if (minute < grenzen.ab || minute > grenzen.bis) continue;
      const gefunden = probiere(mit(null), NAECHSTE_WEITE, { vorrat, vorschlag: { wen, von: minute } }) && fertig(minute);
      if (gefunden) return { von: minute, ...gefunden };
    }
    return null;
  };
  const stattdessen = [naechste(-1), naechste(1)].filter(Boolean).sort((a, b) => Math.abs(a.von - von) - Math.abs(b.von - von));
  return { ok: false, grund: findeGrund(), stattdessen };
}

/**
 * Plant neu und behält, was jemand selbst festgelegt hat. Geht es damit nicht auf, plant er erst ohne und trägt dann eins nach
 * dem anderen wieder ein: zuerst eine andere Dauer, dann Ereignisse mit Uhrzeit, dann Schritte. Ereignisse, die nur Platz
 * brauchen, kommen immer zuletzt und so spät dran wie beim Eintragen im Kalender.
 * @param {object} eingabe - wie bei planeAblauf
 * @param {{dauernBleiben?: boolean}} [optionen] - `dauernBleiben`: lieber kein Plan als einer, der eine andere Dauer vergisst
 * @returns {object} wie bei planeAblauf; mit Plan dazu `fest`, `dauern` und `ereignisse`, die darin stehen, und `geloest`: für
 *   welche Schritte und Ereignisse (`wen`) kein Platz mehr ist, und `geloesteDauern`, mit denen es nicht aufgeht
 */
export function planeMitFestem(eingabe, { dauernBleiben = false } = {}) {
  const { fest = [], ereignisse = [], dauern = [] } = eingabe;
  const mitUhrzeit = ereignisse.filter(({ von }) => Number.isFinite(von));
  const plan = planeAblauf({ ...eingabe, ereignisse: mitUhrzeit });
  let stand = { ...plan, fest, ereignisse: mitUhrzeit, dauern, geloest: [], geloesteDauern: [] };
  const trageEin = (wen, neu, geaendert) => {
    stand = geaendert.ok ? { ...stand, ...neu, zeilen: geaendert.zeilen, hinweise: geaendert.hinweise } : { ...stand, geloest: [...stand.geloest, wen] };
  };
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
      trageEin({ ereignis: ereignis.id }, neu, aendereAblauf({ ...mitDauern, ...neu }, stand));
    }
    for (const { gang, gericht, abschnitt, von } of fest) {
      const wen = { gang, gericht, abschnitt };
      const neu = lege(stand, wen, von);
      trageEin(wen, neu, aendereAblauf({ ...mitDauern, ...neu }, stand));
    }
  }
  for (const ereignis of ereignisse.filter((x) => !mitUhrzeit.includes(x))) {
    const wen = { ereignis: ereignis.id };
    const neu = { fest: stand.fest, ereignisse: [...stand.ereignisse, ereignis] };
    trageEin(wen, neu, verschiebe({ ...eingabe, dauern: stand.dauern, ...neu }, stand, wen, null));
  }
  if (!plan.ok || stand.geloest.length === 0) return stand;
  // Eins nach dem anderen fand nicht jedes Platz, vielleicht geht es, wenn alles zusammen gerechnet wird.
  const zusammen = planeAblauf(eingabe);
  return zusammen.ok ? { ...stand, ...zusammen, fest, ereignisse, geloest: [] } : stand;
}
