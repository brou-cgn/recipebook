/**
 * Rechnet, was die Tagesansicht des Ablaufs auf dem Tablet zeigt (src/components/AblaufTag.js, Tracker docs/vorhaben/abendplaner.md):
 * welche Tage zur Wahl stehen, was über Nacht stehen bleibt, wo die Namen neben den Balken stehen und wie lange es noch dauert. Reine
 * Rechnung ohne Texte; Zeiten sind Minuten seit Mitternacht am Tag des Essens, Tage wie in tagVon.
 */
import { montagVon, verschiebeTag } from '../nutzungTage';
import { tageIn } from './kalender';
import { tagVon } from './planAnsicht';
import { schluessel } from './schluessel';

const TAG = 1440;
const STUNDE = 60;
const AB_UHR = 6 * STUNDE;
const KALT = ['kuehlschrank', 'gefrierschrank'];

/** Zu welchem Tag etwas gehört: Was nach Mitternacht noch kommt, zählt zum Tag des Essens. */
export const plantag = (minuten) => Math.min(0, tagVon(minuten));

/** @param {{von: number, bis: number}} bereich - zeitraum (kalender.js) */
export const plantage = (bereich) => tageIn(bereich).filter((tag) => tag <= 0);

/**
 * Von wann bis wann die Ansicht an diesem Tag reicht, in vollen Stunden. Beginnt am späten Abend noch etwas, geht er so weit.
 * @param {{von: number, bis: number}} bereich - zeitraum (kalender.js)
 * @param {Array<object>} eintraege - baueEintraege
 * @param {number} tag
 */
export function bereichAmTag(bereich, eintraege, tag) {
  const amTag = eintraege.filter(({ von }) => plantag(von) === tag);
  const erster = Math.min(...amTag.map(({ ab }) => ab));
  const letzter = Math.max(...amTag.filter(({ haende }) => haende).map(({ bis }) => bis));
  return {
    von: Math.max(bereich.von, tag * TAG, Math.min(tag * TAG + AB_UHR, Math.floor(erster / STUNDE - 1) * STUNDE)),
    bis: tag === 0 ? bereich.bis : Math.max((tag + 1) * TAG, Math.ceil(letzter / STUNDE) * STUNDE),
  };
}

/**
 * Welcher Tag sich von selbst zeigt: heute, wenn heute etwas zu tun ist, sonst der nächste, an dem etwas kommt.
 * @param {Array<object>} eintraege - baueEintraege
 * @param {number|null} jetzt
 */
export function tagVonSelbst(eintraege, jetzt) {
  if (jetzt === null) return plantag(eintraege[0].von);
  if (jetzt >= 0 || eintraege.some(({ von }) => plantag(von) === plantag(jetzt))) return plantag(jetzt);
  return plantag(eintraege.find(({ von }) => von > jetzt)?.von ?? 0);
}

/**
 * Die Woche des Essens von Montag bis Sonntag. Liegt ein Tag des Plans davor, etwa weil am Montag gegessen wird, beginnt sie mit ihm.
 * @param {string} menuDate - „2026-12-24“
 * @param {number[]} tage - plantage
 * @returns {Array<{datum: string, tag: number, imPlan: boolean}>}
 */
export function tagesleiste(menuDate, tage) {
  const essen = menuDate.slice(0, 10);
  const montag = montagVon(essen);
  const erster = verschiebeTag(essen, Math.min(0, ...tage));
  const anfang = erster < montag ? erster : montag;
  const leiste = [];
  for (let datum = anfang; leiste.length < 7 || leiste[leiste.length - 1] < essen; datum = verschiebeTag(datum, 1)) leiste.push(datum);
  return leiste.map((datum, i) => {
    const tag = i - leiste.indexOf(essen);
    return { datum, tag, imPlan: tage.includes(tag) };
  });
}

/**
 * Was in der Nacht nach `nacht` stehen bleibt, je Gericht einmal: im Kühlschrank, bis es jemand braucht, oder etwas, das über
 * Mitternacht hinweg allein läuft (ein Teig, der ruht).
 * @param {object} plan
 * @param {Array<object>} eintraege - baueEintraege
 * @param {number} nacht - Tag, an dessen Ende die Nacht beginnt
 * @returns {Array<{id: string, eintrag: object, kuehl: boolean, von: number, bis: number}>} `bis`: dann braucht es jemand
 */
export function ueberNacht(plan, eintraege, nacht) {
  const mitternacht = (nacht + 1) * TAG;
  const gekuehlt = new Map((plan.hinweise || []).filter(({ art }) => art === 'kalt_stellen').map((hinweis) => [schluessel(hinweis), hinweis.minuten]));
  const stehend = eintraege.filter(({ art }) => art === 'schritt').flatMap((eintrag) => {
    const { id, gericht, zeile, abschnitt, haende, von, bis } = eintrag;
    if (gekuehlt.has(id)) return [{ eintrag, kuehl: true, von: bis, bis: bis + (zeile.puffer ?? 0) + gekuehlt.get(id) }];
    if (haende) return [];
    const kuehl = KALT.includes(abschnitt.geraet);
    // Was im Kühlschrank steht, bleibt dort, bis es weitergeht
    const weiter = kuehl ? eintraege.find((x) => x.gericht === gericht && x.id !== id && x.von >= bis)?.von : undefined;
    return [{ eintrag, kuehl, von, bis: weiter ?? bis }];
  }).filter(({ von, bis }) => von < mitternacht && mitternacht < bis);
  const jeGericht = new Map();
  for (const x of stehend) {
    const id = `${x.eintrag.gericht}|${x.kuehl}`;
    const bisher = jeGericht.get(id);
    jeGericht.set(id, bisher ? { ...bisher, von: Math.min(bisher.von, x.von), bis: Math.min(bisher.bis, x.bis) } : { id, ...x });
  }
  return [...jeGericht.values()].sort((a, b) => a.bis - b.bis);
}

/** So weit unter der Oberkante des Namens zeigt die Linie auf ihn */
const SCHRIFT_MITTE_PX = 7;
/** So weit bleibt ein Name von der Linie der Uhrzeit weg */
const ABSTAND_PX = 4;
/** Was so weit davor begonnen hat, gehört über die Linie */
const DAVOR_PX = 20;

/**
 * Legt die Namen neben die Balken, jeden möglichst auf die Höhe seines Beginns. Sie weichen einander und der Linie der Uhrzeit aus;
 * mehr als eine Zeile gibt es nur, wo bis zum nächsten Platz ist.
 * @param {Array<{y: number, zeilen: number, vorbei: boolean}>} schilder - `y`: Beginn des Balkens in Pixel
 * @param {{zeile: number, linie: number|null}} optionen - Höhe einer Zeile, und wo die Uhrzeit steht
 * @returns {Array<object>} dieselben mit `oben` und den `zeilen`, die Platz haben, von oben nach unten
 */
export function legeSchilder(schilder, { zeile, linie = null }) {
  let frei = 0;
  const gelegt = [...schilder].sort((a, b) => a.y - b.y).map((schild) => {
    const hoch = schild.zeilen * zeile;
    let oben = Math.max(schild.y - SCHRIFT_MITTE_PX, frei);
    if (linie !== null && oben < linie + ABSTAND_PX && linie - ABSTAND_PX < oben + hoch) {
      const darueber = linie - hoch - ABSTAND_PX;
      oben = darueber >= frei && (schild.vorbei || schild.y < linie - DAVOR_PX) ? darueber : linie + ABSTAND_PX;
    }
    frei = oben + zeile;
    return { ...schild, oben };
  });
  return gelegt.map((schild, i) => (
    { ...schild, zeilen: Math.max(1, Math.min(schild.zeilen, Math.floor(((gelegt[i + 1]?.oben ?? Infinity) - schild.oben) / zeile))) }));
}

/**
 * Wie es weitergeht, für den Satz unter der Uhr.
 * @param {object} plan
 * @param {Array<object>} eintraege - baueEintraege
 * @param {number|null} jetzt
 * @returns {{art: 'gang', gang: object, minuten: number}|{art: 'getan', minuten: number}|{art: ('beginnt'|'weiter'), um: number}
 *   |{art: 'serviert'}|null} `getan`: so lange ist heute, vor dem Tag des Essens, noch zu tun; `weiter`: für heute ist alles getan; null ohne Uhr
 */
export function ausblick(plan, eintraege, jetzt) {
  if (jetzt === null) return null;
  const arbeit = eintraege.filter(({ haende }) => haende);
  const naechste = arbeit.find(({ von }) => von > jetzt);
  if (jetzt < 0) {
    const heute = arbeit.filter(({ von }) => tagVon(von) === tagVon(jetzt));
    const fertig = Math.max(...heute.map(({ bis }) => bis));
    if (heute.length > 0 && heute[0].von <= jetzt && jetzt < fertig) return { art: 'getan', minuten: fertig - jetzt };
    if (naechste) return { art: arbeit[0].von <= jetzt ? 'weiter' : 'beginnt', um: naechste.von };
  } else if (naechste && naechste === arbeit[0]) return { art: 'beginnt', um: naechste.von };
  const gang = [...plan.gaenge].sort((a, b) => a.beginn - b.beginn).find(({ beginn }) => beginn > jetzt);
  return gang ? { art: 'gang', gang, minuten: gang.beginn - jetzt } : { art: 'serviert' };
}

/**
 * Die nächsten Handgriffe für jemanden, alle an einem Tag.
 * @param {Array<object>} eintraege - baueEintraege
 * @param {number|null} jetzt
 * @param {{ohne: Set<string>, anzahl: number}} optionen - `ohne`: Kennungen, die schon anderswo stehen oder erledigt sind
 */
export function danach(eintraege, jetzt, { ohne, anzahl }) {
  const offen = eintraege.filter(({ id, haende, von }) => haende && !ohne.has(id) && (jetzt === null || von > jetzt));
  return offen.filter(({ von }) => plantag(von) === plantag(offen[0].von)).slice(0, anzahl);
}

/** Wann es an diesem Tag losgeht und wie viel Handarbeit er hat; null, wenn nichts zu tun ist. */
export function handarbeitAm(eintraege, tag) {
  const arbeit = eintraege.filter(({ haende, von }) => haende && plantag(von) === tag);
  return arbeit.length > 0 ? { ab: arbeit[0].von, minuten: arbeit.reduce((summe, { von, bis }) => summe + bis - von, 0) } : null;
}
