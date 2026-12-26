/**
 * Was am Vortag geschieht (Abendplaner, Tracker docs/vorhaben/abendplaner.md). Nur hier steht, was vor dem Tag des Essens
 * liegen darf und was davon schon getan ist:
 *
 *   Von sich aus kocht der Planer nie am Vortag. Wählt jemand ein Rezept dafür aus (`vortag` am Plan), ist dort alles fertig,
 *   was sich so lange hält. Im Kalender darf jeder Schritt auf den Vortag, dessen Ergebnis bis zum Essen hält.
 *   Was am Vortag begonnen hat, gilt danach als getan: Eine neue Rechnung lässt es stehen, wo es war.
 *
 * Wie lange etwas warten darf, steht in regeln.js. Die Kennzeichen dafür (`vorher`, `vortag`, `getan`) erklärt planer.js.
 */
import { minutenFuerPortionen } from '../ablaufprofil/schema';
import { brauchtRezepte } from './modell';
import { kommtMitAufVortag, STANDARD_REGELN } from './regeln';
import { schluessel } from './schluessel';

const TAG = 1440;

/** Ab der Nachtruhe am Vorabend lässt sich für den Vortag nichts mehr planen. */
export const vortagVorbei = (jetzt) => jetzt !== null && jetzt >= STANDARD_REGELN.nachtVon - TAG;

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

/** Zeilen des Plans von allen Schritten, die vor dem Tag des Essens beginnen, samt Griffen, Vorheizen und Aufwärmen */
export function zeilenVomVortag(zeilen) {
  const dort = new Set(zeilen.filter(({ art, von }) => art === 'abschnitt' && von < 0).map(schluessel));
  return zeilen.filter((zeile) => zeile.art !== 'ereignis' && dort.has(schluessel(zeile)));
}

/**
 * Schritte, die am Vortag begonnen haben, wie planeAblauf sie als `getan` erwartet. Steht etwas noch bevor, worauf ein Schritt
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

const mitKennzeichen = (eingabe, kennzeichen) => ({
  ...eingabe,
  gaenge: eingabe.gaenge.map((gang) => ({ ...gang, gerichte: (gang.gerichte || []).map((gericht) => ({ ...gericht, ...kennzeichen(gericht) })) })),
  verlinkt: (eingabe.verlinkt || []).map((gericht) => ({ ...gericht, ...kennzeichen(gericht) })),
});

/**
 * Für eine ganze Rechnung (planeAbend).
 * @param {object} eingabe - wie bei planeAblauf, mit `fest`
 * @param {object} optionen
 * @param {string[]} optionen.vortag - Rezepte, die jemand für den Vortag ausgewählt hat
 * @param {Array<object>} optionen.zeilen - aus dem bisherigen Plan, soweit sie noch gelten; [] heißt: noch nichts getan
 * @param {number|null} optionen.jetzt
 */
export function fuerPlaner(eingabe, { vortag, zeilen, jetzt }) {
  const getan = getanAmVortag(eingabe, zeilen, jetzt);
  // Liegt ein Schritt von Hand oder längst getan so weit vorn, hält sein Rezept auch über Nacht, samt allem, was es braucht.
  const vonHand = [...(eingabe.fest || []), ...getan.map(({ zeilen: seine, ...x }) => ({ ...x, von: seine.find(({ art }) => art === 'abschnitt').von }))];
  const ueberNacht = new Set();
  for (const { gang, daten: { id }, beginn, braucht } of alleRezepte(eingabe)) {
    const frueh = vonHand.some((x) => (x.gang ?? null) === gang && x.gericht === id && x.von < beginn - STANDARD_REGELN.selberTagMinuten);
    if (frueh || vortag.includes(id)) [id, ...braucht].forEach((x) => ueberNacht.add(x));
  }
  const nochMoeglich = !vortagVorbei(jetzt);
  return {
    ...mitKennzeichen(eingabe, ({ id }) => ({ vorher: ueberNacht.has(id), vortag: nochMoeglich && vortag.includes(id) })),
    getan,
    heizt: heiztGerade(zeilen, jetzt),
  };
}

/**
 * Für eine Änderung im Kalender (verschieben.js): Was auf den Vortag kommt, entscheidet der Mensch, deshalb darf es jedes Rezept.
 * Alle anderen Schritte bleiben trotzdem auf ihrem Tag, so weit rückt dort nichts von selbst.
 */
export const fuerKalender = (eingabe, zeilen, jetzt) => ({ ...mitKennzeichen(eingabe, () => ({ vorher: true })), getan: getanAmVortag(eingabe, zeilen, jetzt) });

/** Dieselbe Rechnung ohne alles, was am Vortag liegen soll oder lag */
export const ohneVortag = (eingabe) => ({
  ...mitKennzeichen(eingabe, () => ({ vorher: false, vortag: false })), getan: [], heizt: [], fest: (eingabe.fest || []).filter(({ von }) => von >= 0),
});

/** Soll am Vortag etwas fertig werden, oder ist es das schon? */
export const hatVortag = ({ gaenge, verlinkt = [], getan = [] }) => getan.length > 0
  || [...gaenge.flatMap(({ gerichte }) => gerichte || []), ...verlinkt].some(({ vortag }) => vortag);

/**
 * Was sich je Rezept am Vortag vorbereiten lässt, in der Reihenfolge des Menüs, verlinkte nach dem Gericht, das sie braucht.
 * @param {object} eingabe - bauePlanEingabe
 * @returns {Array<{id: string, arbeit: Array<{kennung: string, minuten: number, abschnitt: object}>}>} `arbeit`: Schritte mit
 *   Händen, die dann am Vortag liegen; leer, wenn sich nichts so lange hält
 */
export function auswahlFuerVortag(eingabe) {
  const rezepte = alleRezepte(eingabe);
  const davor = davorJeSchritt(rezepte);
  const schritte = new Map(rezepte.flatMap(({ gang, daten }) => daten.abschnitte.map((abschnitt) => [schluessel({ gang, gericht: daten.id, abschnitt: abschnitt.id }), { abschnitt, daten }])));
  const eigeneDauer = new Map((eingabe.dauern || []).map((x) => [schluessel(x), x.minuten]));
  const reihe = [];
  const nimm = (rezept) => {
    if (reihe.some(({ daten }) => daten.id === rezept.daten.id)) return;
    reihe.push(rezept);
    rezepte.filter(({ gang, daten }) => gang === null && rezept.braucht.has(daten.id)).forEach(nimm);
  };
  rezepte.filter(({ gang }) => gang !== null).sort((a, b) => a.beginn - b.beginn).forEach(nimm);
  return reihe.map(({ gang, daten }) => {
    const dabei = new Set(daten.abschnitte.filter(kommtMitAufVortag).map(({ id }) => schluessel({ gang, gericht: daten.id, abschnitt: id })));
    for (const kennung of dabei) davor.get(kennung).forEach((id) => dabei.add(id));
    const arbeit = [...schritte].filter(([kennung, { abschnitt }]) => dabei.has(kennung) && (abschnitt.haende || abschnitt.betreuung === 'dauernd'))
      .map(([kennung, { abschnitt, daten: { portionen, portionenBasis } }]) => ({
        kennung, minuten: eigeneDauer.get(kennung) ?? minutenFuerPortionen(abschnitt, portionen, portionenBasis), abschnitt,
      }));
    return { id: daten.id, arbeit };
  });
}
