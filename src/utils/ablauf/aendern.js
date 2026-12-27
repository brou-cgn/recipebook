/**
 * Ändert einen fertigen Plan so wenig wie möglich (Kalender im Abendplaner, Tracker docs/vorhaben/abendplaner.md): Was
 * jemand selbst auf eine Uhrzeit legt (`fest`, `ereignisse`), beginnt genau dann. Alles andere bleibt, wo es war, und
 * rückt nur, so weit es muss. Dieselbe Suche und derselbe Prüfer wie in planer.js.
 *
 * Der bisherige Plan darf auch der am Menü gespeicherte sein (menuePlan.js): Gelesen werden nur seine Abschnitte, das
 * Aufwärmen, die Ereignisse und die Hinweise. Er muss aus denselben Gerichten und Profilen stammen wie die Eingabe.
 */
import { SICHERHEIT } from '../ablaufprofil/sicherheit';
import { baueModell } from './modell';
import { schreibePlan } from './planer';
import { regelnMit } from './regeln';
import { schluessel, schluesselVon } from './schluessel';
import { sucheInAnlaeufen } from './suche';
import { schrittImRezept, vorbereitungIm } from './vorbereitung';

/** So viele Minuten dürfen andere Schritte mitrücken; die kleinste Weite, mit der es aufgeht, gilt. */
const WEITEN = [0, 10, 30, 90, 240];
const ANLAEUFE = 2;
// Das Budget zählt Entscheidungen statt Sekunden, damit jedes Gerät dasselbe findet; jeder Aufbau kostet so viel wie zehn.
const KNOTEN_AENDERN = 6000;
const KNOTEN_AUFBAU = 10;
const TAG = 24 * 60;

/** Ist dieser Abschnitt gemeint? `wen`: ein Schritt { gang, gericht, abschnitt } oder ein Ereignis { ereignis: id } */
export const istDas = (s, wen) => !s.waermt && !s.mit && (wen.ereignis ? s.ereignis === wen.ereignis : !s.ereignis && schluessel(s) === schluessel(wen));

/** Was der bisherige Plan über jeden Schritt sagt, je `schluessel`, und über jedes Ereignis, je id */
export function liesPlan({ zeilen, hinweise = [] }) {
  const mitHinweis = (art) => new Set(hinweise.filter((hinweis) => hinweis.art === art).map(schluessel));
  const griffe = zeilen.filter(({ art }) => art === 'griff');
  const griffeImPuffer = ({ bis, puffer = 0 }) => griffe.filter(({ von }) => von >= bis && von < bis + puffer).length;
  return {
    schritte: new Map(zeilen.filter((zeile) => zeile.art === 'abschnitt').map((zeile) => [schluessel(zeile), { ...zeile, griffeImPuffer: griffeImPuffer(zeile) }])),
    ereignisse: new Map(zeilen.filter((zeile) => zeile.art === 'ereignis').map((zeile) => [zeile.ereignis, zeile])),
    aufgewaermt: zeilen.filter((zeile) => zeile.art === 'aufwaermen'),
    folie: mitHinweis('folie'),
    laenger: mitHinweis('warten'),
    vorarbeitFertig: hinweise.some(({ art }) => art === 'vorarbeit_fertig'),
  };
}

/** Alles, was mit diesen Abschnitten zusammenhängt: davor und danach, auch über verlinkte Rezepte, und die Aufgaben, die daran hängen. */
function verwandte({ abschnitte, folgen }, ids) {
  const nachbarn = new Map(abschnitte.map((s) => [s.id, new Set(s.nach)]));
  for (const s of abschnitte) for (const id of s.nach) nachbarn.get(id).add(s.id);
  const dabei = new Set(ids);
  for (const id of dabei) for (const nachbar of nachbarn.get(id)) dabei.add(nachbar);
  // Eine eigene Aufgabe geht mit dem, woran sie hängt, aber nichts mit ihr
  for (const id of dabei) for (const { davor, danach, aufgabe } of folgen) if (id === davor || id === danach) dabei.add(aufgabe);
  return dabei;
}

/**
 * Aufgewärmt wird wie im bisherigen Plan; für die Schritte in `anders` genau umgekehrt. Was vor `lockerVor` begonnen hat, darf
 * länger warten als im Profil (`wartenSonst`), höchstens so lange, wie Ungekühltes stehen darf (dauer.js).
 */
export function modellZumPlan(eingabe, regeln, alt, anders = new Set()) {
  const bisher = new Set(alt.aufgewaermt.map(schluessel));
  const aufwaermen = (s) => (bisher.has(schluessel(s)) !== anders.has(schluessel(s)) ? 'immer' : 'warm');
  const modell = baueModell(eingabe, regeln, { aufwaermen });
  for (const s of modell.abschnitte.filter((x) => !x.ereignis && !x.waermt && alt.schritte.get(schluessel(x))?.von < (eingabe.lockerVor ?? -Infinity))) {
    const warten = Math.min(s.sicherBis, SICHERHEIT.UNGEKUEHLT);
    if (warten > s.warten) Object.assign(s, { wartenSonst: s.warten, warten, wartenLocker: Math.max(warten, s.wartenLocker) });
  }
  return modell;
}

/**
 * Wo ändert sich durch die neue Uhrzeit, ob etwas aufgewärmt werden muss? Wer die Suppe auf den Mittag zieht, stellt sie kalt;
 * wer sie erst kurz vor dem Essen kocht, braucht den Topf nicht noch einmal.
 */
function andersAufwaermen(eingabe, regeln, alt, vorschlag) {
  const { abschnitte } = baueModell(eingabe, regeln, { aufwaermen: 'offen' });
  const bisher = new Set(alt.aufgewaermt.map(schluessel));
  const war = (s) => alt.schritte.get(schluessel(s));
  const beginn = (s) => {
    if (vorschlag && istDas(s, vorschlag.wen)) return vorschlag.von;
    return Number.isFinite(s.fest) ? s.fest : war(s)?.von ?? NaN;
  };
  return new Set(abschnitte.filter((s) => {
    if (!s.heissWeiter || !war(s)) return false;
    const verarbeiter = abschnitte.filter((x) => x.nach.includes(s.id) && x.geraet === 'keins');
    if (![s, ...verarbeiter].some((x) => beginn(x) !== war(x)?.von)) return false;
    const { von, bis, puffer = 0 } = war(s);
    const steht = Math.max(...verarbeiter.map(beginn), s.serviert ?? -Infinity) - (beginn(s) + bis - von + puffer);
    return steht > regeln.stufenMinuten.kurz !== bisher.has(schluessel(s));
  }).map(schluessel));
}

/**
 * Die Aufgabe „bleib möglichst stehen“: Jeder Schritt weiß, wann er bisher dran war (`war`), und darf nur so weit davon weg,
 * wie die Suche es ihm erlaubt.
 * @param {object} optionen
 * @param {number|null} optionen.jetzt - was davor begonnen hat, bleibt stehen, und nichts anderes rückt in die Vergangenheit
 * @param {{knoten: number}} optionen.vorrat - so viele Entscheidungen bleiben noch, wird kleiner
 * @param {Set<string>} [optionen.anders] - siehe modellZumPlan
 * @param {?{wen: object, von: number}} [optionen.vorschlag] - diesen einen legt nicht der Mensch, sondern die Rechnung auf
 *   `von`: Für ihn gelten Nacht und Essenszeit weiter
 * @param {boolean} [optionen.nachVorbereitung] - `vorschlag` beginnt erst, wenn alle Vorbereitungen getan sind (vorbereitung.js), die bisher vor
 *   dem ersten Gang liegen und nicht von Hand feststehen
 */
function bereiteAenderung(eingabe, regeln, alt, { jetzt, vorrat, anders, vorschlag = null, nachVorbereitung = false }) {
  const modell = modellZumPlan(eingabe, regeln, alt, anders);
  const probe = vorschlag && modell.abschnitte.find((s) => istDas(s, vorschlag.wen));
  /** Beginn, wenn er nicht mehr zur Wahl steht */
  const gesetzt = (s) => (s === probe ? vorschlag.von : s.fest);
  const steht = (s) => Number.isFinite(gesetzt(s));
  const danach = (s) => modell.abschnitte.filter((x) => x.nach.includes(s.id));
  const war = new Map();
  for (const s of modell.abschnitte) {
    if (s.ereignis) war.set(s.id, s.mit ? undefined : alt.ereignisse.get(s.ereignis));
    else if (!s.waermt) war.set(s.id, alt.schritte.get(schluessel(s)));
  }
  for (const s of modell.abschnitte.filter((x) => x.waermt)) {
    // Dasselbe kann mehrmals aufgewärmt werden, jedes Mal kurz bevor es jemand braucht.
    const gebraucht = Math.min(s.serviert ?? Infinity, ...danach(s).map((x) => war.get(x.id)?.von ?? Infinity));
    const zeilen = alt.aufgewaermt.filter((zeile) => schluessel(zeile) === schluessel(s) && zeile.bis <= gebraucht);
    war.set(s.id, zeilen[zeilen.length - 1]);
  }

  const zuerst = () => {
    const vorbereitung = vorbereitungIm(eingabe);
    const ersterGang = Math.min(...eingabe.gaenge.map(({ beginn }) => beginn));
    return { vor: probe.id, ids: modell.abschnitte.filter((s) => !s.ereignis && !s.waermt && !steht(s) && vorbereitung.has(schrittImRezept(s)) && war.get(s.id)?.von < ersterGang).map(({ id }) => id) };
  };

  // Wer weit verschiebt, nimmt mit, was dazugehört: Dessert ab 10 Uhr heißt auch Sirup ab 9 Uhr.
  const neu = modell.abschnitte.filter((s) => !s.mit && steht(s) && war.get(s.id)?.von !== gesetzt(s));
  const zusatz = new Map();
  for (const s of neu.filter((x) => war.get(x.id))) {
    const minuten = Math.abs(war.get(s.id).von - gesetzt(s));
    for (const id of verwandte(modell, [s.id])) zusatz.set(id, Math.max(zusatz.get(id) ?? 0, minuten));
  }

  const fruehestens = jetzt ?? -Infinity;
  // Laut Uhr schon dran, aber noch nicht angefangen: darf nach hinten, frühestens auf jetzt
  const wartetNoch = (s) => war.get(s.id)?.von < fruehestens && eingabe.wartetNoch?.includes(schluesselVon(s));
  const beweglich = modell.abschnitte.filter((s) => war.get(s.id) && !steht(s) && (war.get(s.id).von >= fruehestens || wartetNoch(s)));
  const fenster = (s, weite) => {
    if (steht(s)) return [gesetzt(s), gesetzt(s)];
    const zeile = war.get(s.id);
    if (!zeile) return null;
    if (!beweglich.includes(s)) return [zeile.von, zeile.von];
    return [Math.max(zeile.von - weite(s), fruehestens), (wartetNoch(s) ? fruehestens : zeile.von) + weite(s)];
  };
  // Fällt ein Griff in den Puffer, steht seine Minute in der Zeile mit darin (trennePuffer in planer.js). Die Suche zählt sie
  // selbst dazu; ohne Abzug käme sie doppelt vor, und dahinter müsste jemand rücken. Zu zweit macht den Griff vielleicht der
  // andere und er kostet nichts, das sieht man der Zeile nicht an: Dann gilt eins von beiden.
  const griffe = (s) => (war.get(s.id)?.griffeImPuffer ?? 0) * regeln.griffMinuten;
  const abzuege = [...(regeln.personen > 1 ? [() => 0] : []), ...(regeln.personen === 1 || modell.abschnitte.some((s) => griffe(s) > 0) ? [griffe] : [])];
  const puffer = (s) => (s.getan ? 0 : war.get(s.id)?.puffer ?? 0);
  /** Ohne Puffer wartet ein Ergebnis auf dem Papier länger; so viel davon braucht es, damit das erlaubt bleibt. */
  const mindestPuffer = (s) => {
    if (!puffer(s)) return 0;
    const beginn = (x) => (steht(x) ? gesetzt(x) : war.get(x.id)?.von);
    const { von, bis } = war.get(s.id);
    const gebraucht = Math.max(...[...danach(s).map(beginn), s.serviert].filter(Number.isFinite));
    return Math.min(puffer(s), Math.max(0, gebraucht - (beginn(s) + bis - von) - s.warten));
  };
  const nummern = (wahl) => modell.abschnitte.filter(wahl).map((s) => s.id);
  const pufferNach = (minutenVon) => new Map(modell.abschnitte.map((s) => [s.id, minutenVon(s)]).filter(([, minuten]) => minuten > 0));
  const bisher = {
    vorarbeit: alt.vorarbeitFertig,
    folie: nummern((s) => alt.folie.has(schluessel(s))),
    locker: nummern((s) => alt.laenger.has(schluessel(s))),
  };
  /** Womit gerechnet wird. `ganzerPuffer`: so viel wie im bisherigen Plan */
  const arten = (abzug) => {
    const ganzerPuffer = pufferNach((s) => puffer(s) - abzug(s));
    const wenigPuffer = { ...bisher, ganzerPuffer, puffer: pufferNach((s) => mindestPuffer(s) - abzug(s)) };
    return {
      wieBisher: { ...wenigPuffer, puffer: ganzerPuffer },
      wenigPuffer,
      ohneVorarbeit: { ...wenigPuffer, vorarbeit: false },
      locker: { ...wenigPuffer, vorarbeit: false, folie: nummern((s) => s.folieMoeglich), locker: nummern((s) => s.wartenLocker > s.warten) },
    };
  };
  const jeAbzug = abzuege.map(arten);
  const reihenfolge = nachVorbereitung ? { zuerst: zuerst() } : {};

  /** @returns {?object} Lösung für schreibePlan; null, wenn er keine findet */
  const suche = (weite, art, { anlaeufe = 1, ohne = [] } = {}) => {
    if (vorrat.knoten <= 0) return null;
    const abschnitte = modell.abschnitte.map((s) => ({ ...s, fenster: fenster(s, weite) }));
    const ergebnis = sucheInAnlaeufen({ ...modell, abschnitte }, regeln, {
      folie: new Set(art.folie), locker: new Set(art.locker), vorarbeit: art.vorarbeit, puffer: art.puffer, ohne: new Set(ohne), anlaeufe, ...reihenfolge,
    });
    vorrat.knoten -= ergebnis.knoten + KNOTEN_AUFBAU;
    return ergebnis.zeiten && { ...ergebnis, ...art };
  };
  /** So weit darf ein Schritt weg, wenn alle anderen `weite` Minuten rücken dürfen */
  const grenze = (weite) => (s) => weite + (zusatz.get(s.id) ?? 0);
  return {
    modell,
    beweglich,
    suche,
    grenze,
    /** Ginge es mit allen Zugeständnissen? `ohne`: Regeln, die dafür nicht gelten (REGEL_ARTEN) */
    geht: (weite, ohne) => jeAbzug.some(({ locker }) => suche(grenze(weite), locker, { ohne }) !== null),
    /** Zuerst weit weg vom Verschobenen, zuletzt, was dazugehört */
    vonFernNachNah: (liste) => {
      const naehe = (s) => (zusatz.get(s.id) > 0 ? -TAG : 0) + Math.min(TAG, ...neu.map((x) => Math.abs(war.get(s.id).von - gesetzt(x))));
      return [...liste].sort((a, b) => naehe(b) - naehe(a));
    },
    /** Vom bisherigen Plan zu immer mehr Zugeständnissen */
    arten: ['wieBisher', 'wenigPuffer', ...(alt.vorarbeitFertig ? ['ohneVorarbeit'] : []), 'locker'].flatMap((name) => jeAbzug.map((art) => art[name])),
  };
}

/** Einmal so aufgewärmt, wie es zur neuen Uhrzeit passt, und einmal wie bisher; `optionen`: siehe bereiteAenderung */
export function bereiteAenderungen(eingabe, regeln, alt, optionen) {
  const anders = andersAufwaermen(eingabe, regeln, alt, optionen.vorschlag);
  return [...(anders.size > 0 ? [anders] : []), new Set()].map((wer) => bereiteAenderung(eingabe, regeln, alt, { ...optionen, anders: wer }));
}

/**
 * Geht es, wenn alle anderen höchstens `weite` Minuten rücken? Eine einzelne Uhrzeit zu prüfen geht schnell.
 * @param {object} optionen - siehe bereiteAenderung, dazu `ohne`: Regeln, die dafür nicht gelten
 */
export const gehtMitWeite = (eingabe, regeln, alt, weite, { ohne, ...optionen }) => (
  bereiteAenderungen(eingabe, regeln, alt, optionen).some(({ geht }) => geht(weite, ohne)));

/** Probiert die ganze Liste und teilt sie, solange es nicht geht, bis klar ist, woran es liegt. */
function teile(liste, geht) {
  if (liste.length === 0 || geht(liste) || liste.length === 1) return;
  const mitte = Math.ceil(liste.length / 2);
  teile(liste.slice(0, mitte), geht);
  teile(liste.slice(mitte), geht);
}

/** Macht eine Lösung kleiner: Was am alten Platz bleiben kann, bleibt dort, wer rücken muss, rückt wenig, und der Puffer kommt zurück. */
function zieheZurueck({ beweglich, suche, grenze, vonFernNachNah }, loesung, art, weite) {
  const weit = grenze(weite);
  const bleibt = new Set();
  let beste = loesung;
  let anteil = 1;
  let { puffer } = art;
  const versuche = ({ dazu = [], neuerAnteil = anteil, neuerPuffer = puffer }) => {
    const neu = suche((s) => (bleibt.has(s) || dazu.includes(s) ? 0 : Math.round(neuerAnteil * weit(s))), { ...art, puffer: neuerPuffer });
    if (!neu) return false;
    beste = neu;
    dazu.forEach((s) => bleibt.add(s));
    anteil = neuerAnteil;
    puffer = neuerPuffer;
    return true;
  };
  teile(vonFernNachNah(beweglich.filter((s) => weit(s) > 0)), (dazu) => versuche({ dazu }));
  for (let schritt = 0.5; schritt >= 0.125 && beweglich.some((s) => weit(s) > 0 && !bleibt.has(s)); schritt /= 2) versuche({ neuerAnteil: anteil - schritt });
  teile([...art.ganzerPuffer].filter(([id, minuten]) => minuten > (puffer.get(id) ?? 0)), (liste) => versuche({ neuerPuffer: new Map([...puffer, ...liste]) }));
  return beste;
}

/**
 * Vom bisherigen Plan zu immer mehr Zugeständnissen, bis die Änderung aufgeht und der Prüfer nichts findet.
 * @param {object} optionen - siehe bereiteAenderung, dazu `lieber`: wie `vorschlag`, aber nur ein Wunsch. Er gilt, solange dafür
 *   niemand weiter rücken muss als ohne ihn
 * @returns {?{zeilen: Array<object>, hinweise: Array<object>}}
 */
export function rechneAenderung(eingabe, regeln, alt, { vorrat = { knoten: KNOTEN_AENDERN }, lieber = null, ...optionen }) {
  const aufgaben = [
    ...(lieber ? bereiteAenderungen(eingabe, regeln, alt, { ...optionen, vorschlag: lieber, vorrat: { knoten: KNOTEN_AENDERN } }) : []),
    ...bereiteAenderungen(eingabe, regeln, alt, { ...optionen, vorrat }),
  ];
  for (const weite of WEITEN) {
    for (const aufgabe of aufgaben) {
      for (const art of aufgabe.arten) {
        const loesung = aufgabe.suche(aufgabe.grenze(weite), art, { anlaeufe: ANLAEUFE });
        if (!loesung) continue;
        const { verstoesse, ...plan } = schreibePlan(eingabe, regeln, aufgabe.modell, zieheZurueck(aufgabe, loesung, art, weite));
        if (verstoesse.length === 0) return plan;
      }
    }
  }
  return null;
}

/**
 * @param {object} eingabe - wie bei planeAblauf; in `fest`, `dauern` und `ereignisse` steht schon, was neu gelten soll. Dazu nur hier
 *   `lockerVor` (modellZumPlan) und `wartetNoch`: Kennungen (schluesselVon), die laut Uhr schon dran waren, aber noch nicht
 *   angefangen haben
 * @param {{zeilen: Array<object>, hinweise: Array<object>}} bisher - der Plan, der geändert wird
 * @param {{jetzt?: ?number, lieber?: ?object}} [optionen] - `jetzt` in den Minuten des Planers: Was davor begonnen hat, bleibt
 *   stehen; `lieber`: siehe rechneAenderung
 * @returns {{ok: true, zeilen: Array<object>, hinweise: Array<object>}|{ok: false, fehler?: string}}
 */
export function aendereAblauf(eingabe, bisher, { jetzt = null, lieber = null } = {}) {
  const regeln = regelnMit(eingabe.regeln);
  const { fehler } = baueModell(eingabe, regeln);
  if (fehler) return { ok: false, fehler };
  const plan = rechneAenderung(eingabe, regeln, liesPlan(bisher), { jetzt, lieber });
  return plan ? { ok: true, ...plan } : { ok: false };
}
