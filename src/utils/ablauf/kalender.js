/**
 * Macht aus dem Plan am Menü die Einträge der Kalenderansicht (src/components/AblaufKalender.js, Tracker
 * docs/vorhaben/abendplaner.md): eine Spalte je Person und eine für alles, was allein läuft. Reine Rechnung ohne Texte;
 * Zeiten sind Minuten seit Mitternacht am Tag des Essens.
 */
import { tagVon } from './planAnsicht';
import { woran } from './eigenes';
import { schluessel, schluesselVon } from './schluessel';

const TAG = 1440;
const STUNDE = 60;
/** Vor und nach dem Plan bleibt Platz zum Verschieben: der Kalender geht mindestens von … bis … Uhr. */
const AB_UHR = 6 * STUNDE;
const BIS_UHR = 23 * STUNDE;
const NACHT_BIS = 4 * STUNDE;
/** Die Nacht vor einem weiteren Tag ist zusammengeklappt: von 22 bis 6 Uhr nur so hoch wie eine Stunde. */
const NACHT_VON_UHR = 22 * STUNDE;

/**
 * @param {object} plan - `menus/{id}.ablauf`
 * @returns {Array<{id: string, wen: object, art: ('schritt'|'aufwaermen'|'vorheizen'|'ereignis'), von: number, bis: number,
 *   ab: number, gang: ?string, haende: boolean, beide: boolean, fest: boolean, folie?: boolean, gericht?: string, abschnitt?: object,
 *   vorheizen?: object, zeile: object, ereignis?: object}>} nach Beginn sortiert. `ab`: Beginn samt Vorheizen, wo es zum
 *   selben Block gehört; `fest`: liegt auf einer Uhrzeit, die jemand selbst gewählt hat; `folie`: ruht in Folie, weil der
 *   Ofen belegt ist. Nur `schritt` und `ereignis` lassen sich verschieben, der Rest geht mit
 */
export function baueEintraege(plan) {
  const eigene = new Map((plan.ereignisse || []).map((ereignis) => [ereignis.id, ereignis]));
  const fest = new Set((plan.fest || []).map(schluessel));
  const heizt = new Map(plan.zeilen.filter(({ art }) => art === 'vorheizen').map((zeile) => [schluessel(zeile), zeile]));
  const malAufgewaermt = new Map();
  return plan.zeilen.flatMap((zeile) => {
    const { art, von, bis } = zeile;
    if (art === 'ereignis') {
      const ereignis = eigene.get(zeile.ereignis);
      const wen = { ereignis: zeile.ereignis };
      return ereignis ? [{
        id: schluesselVon(wen), wen, art, von, bis, ab: von, gang: null, haende: zeile.personen > 0, beide: zeile.personen === 2,
        fest: ereignis.von !== null, zeile, ereignis, ...(ereignis.bezug ? { woran: woran(plan, ereignis.bezug) } : {}),
      }] : [];
    }
    const abschnitt = plan.rezepte[zeile.gericht]?.abschnitte?.[zeile.abschnitt];
    if (!abschnitt || art === 'griff') return [];
    const wen = { gang: zeile.gang ?? null, gericht: zeile.gericht, abschnitt: zeile.abschnitt };
    const kennung = schluessel(wen);
    const braucht = abschnitt.haende || abschnitt.betreuung === 'dauernd';
    const eintrag = {
      id: kennung, wen, art, von, bis, ab: von, gang: wen.gang ?? plan.rezepte[zeile.gericht].gang ?? null, haende: false, beide: false,
      fest: false, folie: zeile.ersatz === 'folie', gericht: zeile.gericht, abschnitt, zeile,
    };
    if (art === 'abschnitt') {
      const vorheizen = braucht ? undefined : heizt.get(kennung);
      return [{ ...eintrag, art: 'schritt', haende: braucht, fest: fest.has(kennung), ...(vorheizen ? { vorheizen, ab: vorheizen.von } : {}) }];
    }
    if (art === 'aufwaermen') {
      malAufgewaermt.set(kennung, (malAufgewaermt.get(kennung) ?? 0) + 1);
      return [{ ...eintrag, id: `${kennung}|warm${malAufgewaermt.get(kennung)}` }];
    }
    // Wo jemand am heißen Gerät steht (Grillen), gehört der Block ihm; geheizt wird vorher von allein
    return art === 'vorheizen' && braucht ? [{ ...eintrag, id: `${kennung}|vorheizen` }] : [];
  }).sort((a, b) => a.von - b.von || b.bis - a.bis || (a.id < b.id ? -1 : 1));
}

/** Lässt sich der Eintrag selbst verschieben? */
export const istBeweglich = ({ art }) => art === 'schritt' || art === 'ereignis';

const andere = (person) => 1 - person;

/**
 * Wer macht was, wenn zwei kochen? Der Plan sorgt dafür, dass nie mehr als zwei Dinge zugleich zu tun sind. Was sich
 * überschneidet, hängt deshalb zusammen: Weiß man es von einem, ergibt es sich für alle anderen. Je Kette zählt zuerst der
 * jüngste Wunsch, dann bleibt möglichst jeder bei dem, was er schon hatte, sonst beim selben Gericht, sonst fängt an, wer
 * länger frei ist.
 * @param {Array<object>} eintraege - baueEintraege
 * @param {object} [wer] - `wer` aus dem Plan (eigenes.js)
 * @returns {Map<string, number>} Person 0 oder 1 je Eintrag mit Händen
 */
export function verteile(eintraege, wer = {}) {
  const ketten = [];
  let laeuft = [];
  for (const x of eintraege.filter(({ haende }) => haende)) {
    laeuft = laeuft.filter(({ x: { bis } }) => bis > x.von);
    if (laeuft.length === 0) ketten.push([]);
    const glied = { x, seite: laeuft.some(({ seite }) => seite === 0) ? 1 : 0 };
    laeuft.push(glied);
    ketten[ketten.length - 1].push(glied);
  }
  const person = new Map();
  const zuletzt = new Map(); // Gericht → Person
  const freiSeit = [-Infinity, -Infinity];
  /** Tauschen die beiden Seiten der Kette, damit dieses Glied bei `ziel` landet? */
  const tauschFuer = ({ seite }, ziel) => seite !== ziel;
  const tauscht = (kette) => {
    const wunsch = kette.filter(({ x }) => wer[x.id]?.wunsch).sort((a, b) => wer[b.x.id].wunsch - wer[a.x.id].wunsch)[0];
    if (wunsch) return tauschFuer(wunsch, wer[wunsch.x.id].person);
    const gewohnt = kette.filter(({ x }) => wer[x.id])
      .reduce((summe, glied) => summe + (tauschFuer(glied, wer[glied.x.id].person) ? -1 : 1) * (glied.x.bis - glied.x.von), 0);
    if (gewohnt !== 0) return gewohnt < 0;
    const bekannt = kette.find(({ x }) => zuletzt.has(x.gericht));
    if (bekannt) return tauschFuer(bekannt, zuletzt.get(bekannt.x.gericht));
    return tauschFuer(kette[0], freiSeit[0] <= freiSeit[1] ? 0 : 1);
  };
  for (const kette of ketten) {
    const tausch = tauscht(kette);
    for (const { x, seite } of kette) {
      const dran = tausch && !x.beide ? andere(seite) : seite;
      person.set(x.id, dran);
      if (x.gericht) zuletzt.set(x.gericht, dran);
      (x.beide ? [0, 1] : [dran]).forEach((p) => { freiSeit[p] = Math.max(freiSeit[p], x.bis); });
    }
  }
  return person;
}

/** `wer` für den Plan: die Verteilung von jetzt, Wünsche bleiben als solche erkennbar. */
export function merkeVerteilung(eintraege, wer = {}) {
  return Object.fromEntries([...verteile(eintraege, wer)].map(([id, person]) => [id, { person, ...(wer[id]?.wunsch ? { wunsch: wer[id].wunsch } : {}) }]));
}

/**
 * Was gleichzeitig allein läuft, steht nebeneinander. Wo rechts daneben nichts läuft, wird ein Block entsprechend breiter.
 * @param {Array<{id: string, ab: number, bis: number}>} eintraege
 * @returns {Map<string, {bahn: number, bahnen: number, breit: number}>} `breit`: über so viele der `bahnen` geht er
 */
export function legeNebeneinander(eintraege) {
  const bahnen = new Map();
  let gruppe = [];
  let ende = -Infinity;
  const schliesse = () => {
    const anzahl = Math.max(0, ...gruppe.map(({ id }) => bahnen.get(id).bahn + 1));
    for (const x of gruppe) {
      const lage = bahnen.get(x.id);
      const rechts = gruppe.filter((y) => y.ab < x.bis && x.ab < y.bis).map(({ id }) => bahnen.get(id).bahn).filter((bahn) => bahn > lage.bahn);
      Object.assign(lage, { bahnen: anzahl, breit: Math.min(anzahl, ...rechts) - lage.bahn });
    }
    gruppe = [];
  };
  for (const x of [...eintraege].sort((a, b) => a.ab - b.ab || b.bis - a.bis)) {
    if (x.ab >= ende) schliesse();
    const belegt = new Set(gruppe.filter(({ bis }) => bis > x.ab).map(({ id }) => bahnen.get(id).bahn));
    let bahn = 0;
    while (belegt.has(bahn)) bahn += 1;
    bahnen.set(x.id, { bahn });
    gruppe.push(x);
    ende = Math.max(ende, x.bis);
  }
  schliesse();
  return bahnen;
}

/**
 * Von wann bis wann der Kalender reicht, in vollen Stunden.
 * @param {object} plan
 * @param {number} [tageDavor] - so viele Tage vor dem Essen gehören dazu, auch wenn der Plan dort noch nichts hat (tageZumPlanen)
 */
export function zeitraum(plan, tageDavor = 0) {
  const erster = Math.min(...plan.zeilen.map(({ von }) => von), ...(tageDavor > 0 ? [(1 - tageDavor) * TAG - 1] : []));
  const letzter = Math.max(...plan.zeilen.map(({ bis }) => bis), ...plan.gaenge.map(({ tischBis }) => tischBis));
  const volleStunde = (minuten, runde) => runde(minuten / STUNDE) * STUNDE;
  return {
    von: Math.min(tagVon(erster) * TAG + AB_UHR, volleStunde(erster - STUNDE, Math.floor)),
    bis: Math.max(BIS_UHR, volleStunde(letzter + STUNDE, Math.ceil)),
  };
}

/**
 * Die Tage, die der Kalender zeigt, als Zahl wie in tagVon.
 * @param {{von: number, bis: number}} bereich - zeitraum
 */
export const tageIn = ({ von, bis }) => Array.from({ length: tagVon(bis - 1) - tagVon(von) + 1 }, (_, i) => tagVon(von) + i);

/** Tage zur Wahl neben einer Uhrzeit. Geht der Kalender über mehrere, kann auch nach Mitternacht noch etwas dazukommen. */
export function tageZurWahl(bereich) {
  const tage = tageIn(bereich);
  return tage.length > 1 && !tage.includes(1) ? [...tage, 1] : tage;
}

/**
 * Zu welchem Tag eine Uhrzeit ohne Datum gehört: 0:30 Uhr meint die Nacht nach dem Essen, nicht den Morgen davor. Früher als
 * 4 Uhr geht der Tag nur los, wenn auch der Kalender so früh beginnt. Die Tage davor zählen nicht mit, auch wenn sie im Kalender stehen.
 * @param {{von: number, bis: number}} bereich - zeitraum
 * @param {number} uhrzeit - Minuten seit Mitternacht
 * @returns {number|null} null, wenn der Kalender ab dem Tag des Essens über mehr als 24 Stunden geht: Dann kommt sie zweimal vor
 */
export function tagDerUhrzeit({ von, bis }, uhrzeit) {
  const ab = von < 0 ? NACHT_BIS : von;
  return bis - ab > TAG ? null : Math.ceil((Math.min(ab, NACHT_BIS) - uhrzeit) / TAG) || 0;
}

/**
 * Höhen im Kalender. Überall ist eine Stunde gleich hoch, nur die Nächte vor einem weiteren Tag sind zusammengeklappt, damit
 * es von einem Tag zum nächsten nicht weit ist. Wo nachts jemand zu tun hat, bleibt sie offen.
 * @param {{von: number, bis: number}} bereich - zeitraum
 * @param {Array<{von: number, bis: number, haende: boolean}>} eintraege - baueEintraege
 * @returns {{naechte: Array<{von: number, bis: number}>, hoehe: function(number): number, minute: function(number): number}}
 *   `hoehe`: so viele Minuten hoch steht eine Uhrzeit unter dem Beginn, `minute` rechnet das zurück
 */
export function baueSkala({ von, bis }, eintraege) {
  const tage = Array.from({ length: Math.max(0, tagVon(bis - 1) - tagVon(von)) }, (_, i) => tagVon(von) + i);
  const naechte = tage.map((tag) => ({ von: tag * TAG + NACHT_VON_UHR, bis: (tag + 1) * TAG + AB_UHR }))
    .filter((nacht) => nacht.von >= von && nacht.bis <= bis && !eintraege.some((x) => x.haende && x.von < nacht.bis && nacht.von < x.bis));
  const gespart = (nacht) => nacht.bis - nacht.von - STUNDE;
  const hoehe = (minuten) => minuten - von - naechte.reduce((summe, nacht) => (
    summe + (Math.min(Math.max(minuten, nacht.von), nacht.bis) - nacht.von) * (gespart(nacht) / (nacht.bis - nacht.von))), 0);
  const minute = (hoch) => {
    let minuten = von + hoch;
    for (const nacht of naechte) {
      if (minuten <= nacht.von) break;
      minuten = minuten < nacht.von + STUNDE ? nacht.von + (minuten - nacht.von) * ((nacht.bis - nacht.von) / STUNDE) : minuten + gespart(nacht);
    }
    return minuten;
  };
  return { naechte, hoehe, minute };
}

/** Um wie viel sich Schritte durch eine Änderung verschoben haben, ohne den verschobenen selbst. @returns {Map<string, number>} */
export function verschobene(vorher, nachher, ausser) {
  const war = new Map(baueEintraege(vorher).map(({ id, von }) => [id, von]));
  return new Map(baueEintraege(nachher)
    .filter(({ id, von, art }) => id !== ausser && art !== 'vorheizen' && war.has(id) && war.get(id) !== von)
    .map(({ id, von }) => [id, von - war.get(id)]));
}
