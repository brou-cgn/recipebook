/**
 * Was vor dem Tag des Essens geschieht (Abendplaner, Tracker docs/vorhaben/abendplaner.md). Nur hier steht, was auf die Tage davor darf,
 * wie es sich dort verteilt und was davon schon getan ist:
 *
 *   Wie viele Tage die Vorbereitung vor dem Essen hat, stellt jemand am Plan ein (`tage`), und welche Rezepte trotzdem erst am Tag selbst
 *   dran sind (`amTag`). Ohne Tage kocht der Planer von sich aus nie am Vortag. Mit ihnen kommt so viel Handarbeit wie möglich auf die
 *   Tage davor, aber nur, was sich so lange hält, und nur als Wunsch: Daran scheitert kein Plan (planeAbend.js).
 *   Im Kalender darf jeder Schritt auf einen Tag davor, dessen Ergebnis bis zum Essen hält.
 *   Was vor dem Tag des Essens begonnen hat, gilt danach als getan: Eine neue Rechnung lässt es stehen, wo es war.
 *
 * Wie lange etwas warten darf, steht in regeln.js. Die Kennzeichen dafür (`vorher`, `vortag`, `getan`) erklärt planer.js.
 */
import { minutenFuerPortionen } from '../ablaufprofil/schema';
import { baueModell, brauchtRezepte } from './modell';
import { abendVorher, haeltTrocken, regelnMit, STANDARD_REGELN, tagVon } from './regeln';
import { schluessel } from './schluessel';
import { tasteAb } from './suche';

const TAG = 1440;
/** Um so viele Minuten muss der vollere von zwei Tagen leerer werden, sonst lohnt es nicht, sich an einem weiteren in die Küche zu stellen. */
const LOHNT_SICH = 5;

/** So viele Tage lassen sich höchstens einstellen: Schon am dritten vor dem Essen bleibt fast immer nichts mehr, was sich so lange hält. */
export const TAGE_HOECHSTENS = 3;

/**
 * So viele der `tage` vor dem Essen kommen noch; ab der Nachtruhe zählt der heutige nicht mehr.
 * @param {number} tage
 * @param {?number} jetzt - in den Minuten des Planers; null: Es stehen noch alle bevor
 */
export const tageUebrig = (tage, jetzt) => (jetzt === null ? tage : Math.min(tage, Math.max(0, Math.ceil((STANDARD_REGELN.nachtVon - jetzt) / TAG) - 1)));

/** Ab dieser Minute lässt sich noch planen, auch heute; was davor dran war, gilt als getan. Ohne Uhr gibt es keine Grenze. */
export const planbarAb = (jetzt) => -tageUebrig(Infinity, jetzt) * TAG;

/** Alle Rezepte der Eingabe, verlinkte mit `gang` null und dem Beginn des ersten Gangs, für den sie jemand braucht */
function alleRezepte({ gaenge, verlinkt = [] }) {
  const gerichte = gaenge.flatMap((gang) => (gang.gerichte || []).map((daten) => (
    { gang: gang.id, daten, beginn: gang.beginn, braucht: brauchtRezepte(daten, verlinkt) ?? new Set() })));
  const eigene = verlinkt.map((daten) => ({
    gang: null, daten, beginn: Math.min(...gerichte.filter(({ braucht }) => braucht.has(daten.id)).map(({ beginn }) => beginn)), braucht: brauchtRezepte(daten, verlinkt) ?? new Set(),
  }));
  return [...gerichte, ...eigene.filter(({ beginn }) => Number.isFinite(beginn))];
}

/** Was vor einem Schritt fertig sein muss, auch aus verlinkten Rezepten, je `schluessel` */
function davorJeSchritt(rezepte) {
  const ergebnisse = new Map(rezepte.filter(({ gang }) => gang === null).map(({ daten: { id, abschnitte } }) => {
    const gebraucht = new Set(abschnitte.flatMap(({ nach }) => nach));
    return [id, abschnitte.filter((abschnitt) => !gebraucht.has(abschnitt.id)).map((abschnitt) => schluessel({ gang: null, gericht: id, abschnitt: abschnitt.id }))];
  }));
  return new Map(rezepte.flatMap(({ gang, daten }) => daten.abschnitte.map((abschnitt) => [
    schluessel({ gang, gericht: daten.id, abschnitt: abschnitt.id }),
    [
      ...abschnitt.nach.map((id) => schluessel({ gang, gericht: daten.id, abschnitt: id })),
      ...(abschnitt.rezepte || []).flatMap((id) => ergebnisse.get(id) || []),
    ],
  ])));
}

/** Zeilen des Plans von allen Schritten, die vor dem Tag des Essens beginnen (oder vor einer früheren Minute), samt Griffen, Vorheizen und Aufwärmen */
export function zeilenVomVortag(zeilen, vor = 0) {
  const dort = new Set(zeilen.filter(({ art, von }) => art === 'abschnitt' && von < vor).map(schluessel));
  return zeilen.filter((zeile) => zeile.art !== 'ereignis' && dort.has(schluessel(zeile)));
}

/** Davon alles aus Tagen, die schon vorbei sind */
export const zeilenVergangenerTage = (zeilen, jetzt) => zeilenVomVortag(zeilen, planbarAb(jetzt));

/**
 * Schritte, die an einem Tag davor begonnen haben, wie planeAblauf sie als `getan` erwartet. Steht etwas noch bevor, worauf ein Schritt
 * aufbaut, etwa nach einer Änderung am Rezept, zählt er nicht dazu.
 * @param {object} eingabe - wie bei planeAblauf
 * @param {Array<object>} zeilen - aus dem bisherigen Plan
 * @param {number|null} jetzt - in den Minuten des Planers; null: Der Abend steht noch ganz bevor
 */
function getanAmVortag(eingabe, zeilen, jetzt) {
  if (jetzt === null) return [];
  const davor = davorJeSchritt(alleRezepte(eingabe));
  const jeSchritt = new Map();
  for (const zeile of zeilenVomVortag(zeilen)) jeSchritt.set(schluessel(zeile), [...(jeSchritt.get(schluessel(zeile)) ?? []), zeile]);
  const schritte = new Map([...jeSchritt].map(([kennung, seine]) => [kennung, seine.find(({ art }) => art === 'abschnitt')])
    .filter(([kennung, { von }]) => davor.has(kennung) && von < jetzt));
  for (let weg = true; weg;) {
    weg = false;
    for (const kennung of [...schritte.keys()]) if (!davor.get(kennung).every((id) => schritte.has(id))) weg = schritte.delete(kennung);
  }
  // Was davon noch kommt, plant die Rechnung neu: den letzten Griff und das Aufwärmen, auch für einen Schritt von heute.
  const gehoertDazu = ({ von, art, aufwaermen }) => von < (art === 'aufwaermen' || aufwaermen ? Math.min(0, jetzt) : jetzt);
  return [...schritte].map(([kennung, { gang, gericht, abschnitt, bis }]) => ({
    gang: gang ?? null,
    gericht,
    abschnitt,
    laeuft: bis > jetzt,
    zeilen: jeSchritt.get(kennung).filter(gehoertDazu),
  }));
}

/** Was gerade für einen Schritt vorheizt, der noch nicht begonnen hat, wie planeAblauf es als `heizt` erwartet */
const heiztGerade = (zeilen, jetzt) => (jetzt === null ? [] : zeilenVomVortag(zeilen).filter(({ art, von, bis }) => art === 'vorheizen' && von < jetzt && bis >= jetzt));

/** `kennzeichen(gericht, gang)`, bei einem verlinkten Rezept ist `gang` null */
const mitKennzeichen = (eingabe, kennzeichen) => ({
  ...eingabe,
  gaenge: eingabe.gaenge.map((gang) => ({ ...gang, gerichte: (gang.gerichte || []).map((gericht) => ({ ...gericht, ...kennzeichen(gericht, gang.id) })) })),
  verlinkt: (eingabe.verlinkt || []).map((gericht) => ({ ...gericht, ...kennzeichen(gericht, null) })),
});

/**
 * Verteilt Handarbeit auf die Tage vor dem Essen. Zuerst kommt auf den Vortag, was dem Tag des Essens am meisten abnimmt, solange der Vortag
 * es fasst. Danach rückt einzelnes noch weiter vor, bis sich die Arbeit nicht mehr gleichmäßiger auf die Tage verteilen lässt, trocken
 * Haltbares zuerst. Es zählt, was Reihenfolge, Haltbarkeit und Nachtruhe übrig lassen; ob Hände und Geräte reichen, weiß erst der Planer.
 * @param {object} eingabe - wie bei planeAblauf, mit `vorher`, `fest` und `getan`
 * @param {{tage: number, amTag: string[], jetzt: ?number}} optionen - `tage`: was davon noch übrig ist (tageUebrig)
 * @returns {{gelegt: Map<string, number>, tag: function(string): ?number}} `gelegt`: Tage vorher, je `schluessel`, nur für die Schritte, die
 *   den Rest mitziehen; `tag`: An welchem Tag beginnt ein Schritt dann spätestens? 0 ist der Tag des Essens
 */
function verteile(eingabe, { tage, amTag, jetzt }) {
  const regeln = regelnMit(eingabe.regeln);
  const kommtNoch = ({ von }) => jetzt === null || von >= jetzt;
  const erledigt = new Set(eingabe.getan.map(schluessel));
  const fest = (eingabe.fest || []).filter((x) => kommtNoch(x) && !erledigt.has(schluessel(x)));
  const baue = (mehr) => {
    const modell = baueModell({ ...eingabe, ereignisse: [], fruehestens: jetzt ?? undefined, ...mehr }, regeln, { aufwaermen: 'offen' });
    const taste = (locker) => tasteAb(modell, regeln, { mitGriffen: true, locker: new Set(locker) });
    const start = modell.fehler ? null : taste([]) ?? taste(modell.abschnitte.map(({ id }) => id));
    return start && { modell, start };
  };
  /** Ohne das, was jemand selbst festgelegt hat und was nicht mehr passt: Das löst die Rechnung (planeMitFestem), alles andere verteilt sich trotzdem */
  const baueOhneUnmoegliches = () => {
    const dauern = baue({ fest: [] }) ? eingabe.dauern : [];
    const passen = fest.reduce((bisher, x) => (baue({ fest: [...bisher, x], dauern }) ? [...bisher, x] : bisher), []);
    return baue({ fest: passen, dauern });
  };
  const ausgang = baue({ fest }) ?? baueOhneUnmoegliches();
  if (!ausgang) return { gelegt: new Map(), tag: () => null };
  const { modell } = ausgang;
  const { abschnitte } = modell;
  let stand = ausgang.start;

  const tagIn = (hier, { id }) => Math.min(0, tagVon(hier.spanne(id).bis));
  const arbeiten = abschnitte.filter((s) => !s.getan).map((s) => ({ s, minuten: s.person ? s.minuten : s.griffe.length * regeln.griffMinuten }));
  /** Handarbeit an einem Tag; ein Griff an etwas, das allein läuft, zählt mit */
  const lastIn = (hier) => {
    const jeTag = new Map();
    for (const { s, minuten } of arbeiten) jeTag.set(tagIn(hier, s), (jeTag.get(tagIn(hier, s)) ?? 0) + minuten);
    return (tag) => jeTag.get(tag) ?? 0;
  };
  const eigenes = (eingabe.ereignisse || []).filter((x) => Number.isFinite(x.von) && kommtNoch(x));
  /** So viel Handarbeit fasst ein Tag vor dem Essen, wenn jede ihren Puffer behält */
  const fasst = (tag) => {
    const abends = abendVorher(regeln, -tag);
    const wach = Math.max(0, abends - Math.max(regeln.nachtBis + tag * TAG, jetzt ?? -Infinity));
    const belegt = eigenes.filter(({ von }) => tagVon(von) === tag).reduce((summe, { minuten, personen = 1 }) => summe + minuten * personen, 0);
    return (wach * regeln.personen - belegt) / (1 + regeln.pufferAnteil);
  };

  const nachId = new Map(abschnitte.map((s) => [s.id, s]));
  /** Der Schritt mit allem, was vor ihm fertig sein muss, auch aus verlinkten Rezepten */
  const samtDavor = (s) => {
    const dabei = new Set([s.id]);
    for (const id of dabei) nachId.get(id).nach.forEach((x) => dabei.add(x));
    return dabei;
  };
  const bleibtAmTag = ({ gericht }) => amTag.includes(gericht);
  const tageDavor = Array.from({ length: Math.max(0, -tagVon(modell.fruehestens)) }, (_, i) => -1 - i);
  /**
   * Der Stand, wenn dieser Schritt so viele Tage vorher dran ist; null, wenn das nicht geht, ein Tag es nicht fasst oder deshalb etwas
   * früher dran wäre, das nicht zu ihm gehört oder am Tag selbst bleiben soll
   */
  const lege = (s, tageVorher) => {
    const neu = stand.mitFrist(s.id, abendVorher(regeln, tageVorher) + (s.person ? 0 : s.minuten));
    if (!neu) return null;
    const [alt, dann] = [lastIn(stand), lastIn(neu)];
    const dabei = samtDavor(s);
    const passt = tageDavor.every((tag) => dann(tag) <= alt(tag) || (tag >= -tage && dann(tag) <= fasst(tag)))
      && abschnitte.every((x) => (dabei.has(x.id) ? !bleibtAmTag(x) || tagIn(neu, x) === tagIn(stand, x) : neu.spanne(x.id).bis >= stand.spanne(x.id).bis));
    return passt ? { s, tageVorher, neu, alt, dann } : null;
  };
  const gelegt = new Map();
  const nimm = ({ s, tageVorher, neu }) => {
    gelegt.set(schluessel(s), tageVorher);
    stand = neu;
  };

  const zurWahl = abschnitte.filter((s) => s.vorgekocht && !s.nurGeraet && !Number.isFinite(s.fest) && !bleibtAmTag(s));
  /** Minuten, die am Tag des Essens wegfallen */
  const nimmtAb = (versuch) => (versuch ? versuch.alt(0) - versuch.dann(0) : 0);
  const aufVortag = (s) => Array.from({ length: tage }, (_, i) => lege(s, i + 1)).find((versuch) => nimmtAb(versuch) > 0);
  for (const { s } of zurWahl.map((x) => ({ s: x, minuten: nimmtAb(aufVortag(x)) })).sort((a, b) => b.minuten - a.minuten)) {
    const versuch = aufVortag(s);
    if (versuch) nimm(versuch);
  }

  /** Je voller ein Tag im Verhältnis zu dem ist, was er fasst, desto mehr zählt es; heute Abend fasst weniger als ein ganzer Tag */
  const ungleich = (last) => Array.from({ length: tage }, (_, i) => -1 - i).reduce((summe, tag) => summe + (last(tag) && last(tag) ** 2 / fasst(tag)), 0);
  /** So viel weniger ist am volleren der beiden Tage zu tun, wenn etwas auf den Tag davor rückt */
  const entlastet = ({ alt, dann }, tag) => Math.max(alt(tag), alt(tag - 1)) - Math.max(dann(tag), dann(tag - 1));
  /** Trocken Haltbares darf für sich vorrücken, sonst bleibt zusammen, was im selben Rezept aufeinander folgt */
  const laesstSichTrennen = (s) => haeltTrocken(s) || !abschnitte.some((x) => x.gerichtNr === s.gerichtNr && x.nach.includes(s.id) && tagIn(stand, x) < 0);
  for (let zug = true; zug;) {
    [zug] = zurWahl.map((s) => ({ s, tag: tagIn(stand, s) })).filter(({ s, tag }) => tag < 0 && tag > -tage && laesstSichTrennen(s))
      .flatMap(({ s, tag }) => {
        const versuch = lege(s, 1 - tag);
        return versuch && entlastet(versuch, tag) >= LOHNT_SICH && ungleich(versuch.dann) < ungleich(versuch.alt) ? [versuch] : [];
      })
      .sort((a, b) => haeltTrocken(b.s) - haeltTrocken(a.s) || ungleich(a.dann) - ungleich(b.dann));
    if (zug) nimm(zug);
  }
  const nachSchluessel = new Map(abschnitte.map((s) => [schluessel(s), s]));
  return { gelegt, tag: (kennung) => (nachSchluessel.has(kennung) ? tagIn(stand, nachSchluessel.get(kennung)) : null) };
}

/** Rezepte, deren Vorgekochtes länger halten muss als bis zum selben Abend. `dabei`: Kennungen aller, die auf die Tage davor dürfen */
function haltenUeberNacht(eingabe, getan, dabei) {
  // Liegt ein Schritt von Hand oder längst getan so weit vorn, hält sein Rezept auch über Nacht, samt allem, was es braucht.
  const vonHand = [...(eingabe.fest || []), ...getan.map(({ zeilen: seine, ...x }) => ({ ...x, von: seine.find(({ art }) => art === 'abschnitt').von }))];
  const fruehDran = alleRezepte(eingabe).filter(({ gang, daten: { id }, beginn }) => (
    vonHand.some((x) => (x.gang ?? null) === gang && x.gericht === id && x.von < beginn - STANDARD_REGELN.selberTagMinuten)));
  return new Set([...dabei, ...fruehDran.flatMap(({ daten: { id }, braucht }) => [id, ...braucht])]);
}

/** Die Eingabe für planeAblauf, noch ohne `vortag`, und dazu, wie sich die Arbeit verteilt */
function bereiteVor(eingabe, { tage, amTag, zeilen, jetzt }) {
  const getan = getanAmVortag(eingabe, zeilen, jetzt);
  const uebrig = tageUebrig(tage, jetzt);
  const dabei = uebrig > 0 ? alleRezepte(eingabe).map(({ daten: { id } }) => id).filter((id) => !amTag.includes(id)) : [];
  const laenger = haltenUeberNacht(eingabe, getan, dabei);
  const bereit = { ...mitKennzeichen(eingabe, ({ id }) => ({ vorher: laenger.has(id), vortag: false })), getan, heizt: heiztGerade(zeilen, jetzt) };
  const verteilt = verteile(bereit, { tage: uebrig, amTag, jetzt });
  /** Weiter vorn als eingestellt beginnt kein Rezept, außer es braucht so lange oder jemand hat etwas davon selbst dorthin gelegt */
  const ab = (kennungen) => Math.min(-uebrig, ...kennungen.map((kennung) => verteilt.tag(kennung) ?? 0)) * TAG;
  return {
    bereit: mitKennzeichen(bereit, ({ id, vorher, abschnitte = [] }, gang) => (
      { vorher: dabei.includes(id) ? ab(abschnitte.map((abschnitt) => schluessel({ gang, gericht: id, abschnitt: abschnitt.id }))) : vorher })),
    ...verteilt,
  };
}

/**
 * Für eine ganze Rechnung (planeAbend).
 * @param {object} eingabe - wie bei planeAblauf, mit `fest`
 * @param {object} optionen
 * @param {number} optionen.tage - so viele Tage vor dem Essen hat die Vorbereitung
 * @param {string[]} optionen.amTag - Rezepte, die trotzdem erst am Tag des Essens dran sind, auch verlinkte
 * @param {Array<object>} optionen.zeilen - aus dem bisherigen Plan, soweit sie noch gelten; [] heißt: noch nichts getan
 * @param {number|null} optionen.jetzt
 */
export function fuerPlaner(eingabe, optionen) {
  const { bereit, gelegt } = bereiteVor(eingabe, optionen);
  return mitKennzeichen(bereit, ({ id, abschnitte = [] }, gang) => {
    const seine = abschnitte.map((abschnitt) => [abschnitt.id, gelegt.get(schluessel({ gang, gericht: id, abschnitt: abschnitt.id }))]).filter(([, tage]) => tage);
    return { vortag: seine.length > 0 && Object.fromEntries(seine) };
  });
}

/**
 * Für eine Änderung im Kalender (verschieben.js): Was auf einen Tag davor kommt, entscheidet der Mensch, deshalb darf es jedes Rezept.
 * Alle anderen Schritte bleiben trotzdem auf ihrem Tag, so weit rückt dort nichts von selbst.
 */
export const fuerKalender = (eingabe, zeilen, jetzt) => ({ ...mitKennzeichen(eingabe, () => ({ vorher: true })), getan: getanAmVortag(eingabe, zeilen, jetzt) });

/** Dieselbe Rechnung ohne alles, was auf den Tagen davor liegen soll oder lag */
export const ohneVortag = (eingabe) => ({
  ...mitKennzeichen(eingabe, () => ({ vorher: false, vortag: false })), getan: [], heizt: [], fest: (eingabe.fest || []).filter(({ von }) => von >= 0),
});

/**
 * Gerichte und verlinkte Rezepte, von denen etwas auf die Tage davor soll.
 * @param {object} eingabe - aus fuerPlaner
 * @returns {Array<{gang: ?string, gericht: string, tage: number}>} `tage`: so viele vor dem Essen geht es damit los
 */
export const mitVortag = (eingabe) => alleRezepte(eingabe).filter(({ daten }) => daten.vortag)
  .map(({ gang, daten }) => ({ gang, gericht: daten.id, tage: daten.vortag === true ? 1 : Math.max(...Object.values(daten.vortag)) }));

/** Dieselbe Rechnung wie ohne einen einzigen Tag für die Vorbereitung */
export function ohneTage(eingabe) {
  const laenger = haltenUeberNacht(eingabe, eingabe.getan ?? [], []);
  return mitKennzeichen(eingabe, ({ id }) => ({ vorher: laenger.has(id), vortag: false }));
}

/** Dieselbe Rechnung, in der nur noch von diesen Gerichten (aus mitVortag) etwas auf die Tage davor soll, und das erst auf den letzten davon */
export const nurAmVortag = (eingabe, gerichte) => mitKennzeichen(eingabe, ({ id, vortag }, gang) => ({
  vortag: gerichte.some((x) => x.gang === gang && x.gericht === id) && (vortag === true || Object.fromEntries(Object.keys(vortag).map((abschnitt) => [abschnitt, 1]))),
}));

/**
 * Wie sich die Handarbeit verteilen würde, je Rezept in der Reihenfolge des Menüs, verlinkte nach dem Gericht, das sie braucht. Ob dafür auch
 * Hände und Geräte reichen, zeigt erst der Plan.
 * @param {object} eingabe - wie bei fuerPlaner
 * @param {object} optionen - wie bei fuerPlaner
 * @returns {Array<{id: string, zurWahl: boolean, arbeit: Array<{kennung: string, minuten: number, abschnitt: object, tag: number}>}>}
 *   `arbeit`: Schritte mit Händen, die noch kommen; `zurWahl`: Davon ginge etwas früher, wenn das Rezept nicht am Tag selbst bleiben soll
 */
export function vorschauAufTage(eingabe, optionen) {
  const so = bereiteVor(eingabe, optionen);
  const alle = bereiteVor(eingabe, { ...optionen, amTag: [] });
  const keins = bereiteVor(eingabe, { ...optionen, tage: 0 });
  const erledigt = new Set(so.bereit.getan.map(schluessel));
  const eigeneDauer = new Map((eingabe.dauern || []).map((x) => [schluessel(x), x.minuten]));
  const rezepte = alleRezepte(eingabe);
  const jeRezept = new Map();
  const nimm = ({ gang, daten: { id, abschnitte, portionen, portionenBasis }, braucht }) => {
    const schritte = abschnitte.map((abschnitt) => ({ abschnitt, kennung: schluessel({ gang, gericht: id, abschnitt: abschnitt.id }) }))
      .filter(({ kennung }) => !erledigt.has(kennung));
    const bisher = jeRezept.get(id) ?? { id, zurWahl: false, arbeit: [] };
    jeRezept.set(id, {
      id,
      zurWahl: bisher.zurWahl || schritte.some(({ kennung }) => alle.tag(kennung) < keins.tag(kennung)),
      arbeit: [
        ...bisher.arbeit,
        ...schritte.filter(({ abschnitt }) => abschnitt.haende || abschnitt.betreuung === 'dauernd')
          .map(({ abschnitt, kennung }) => ({ kennung, minuten: eigeneDauer.get(kennung) ?? minutenFuerPortionen(abschnitt, portionen, portionenBasis), abschnitt, tag: so.tag(kennung) ?? 0 })),
      ],
    });
    rezepte.filter((x) => x.gang === null && braucht.has(x.daten.id) && !jeRezept.has(x.daten.id)).forEach(nimm);
  };
  rezepte.filter(({ gang }) => gang !== null).sort((a, b) => a.beginn - b.beginn).forEach(nimm);
  return [...jeRezept.values()];
}
