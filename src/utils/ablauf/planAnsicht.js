/**
 * Macht aus dem gespeicherten Plan (`menus/{id}.ablauf`, menuePlan.js) die Schritte und Blöcke der Ansicht „Ablauf“
 * (src/components/MenueAblauf.js, Entwurf B „Als Nächstes“). Reine Rechnung ohne Texte; die Wörter kommen in der
 * Komponente dazu. Zeiten sind Minuten seit Mitternacht am Tag des Essens, der Vortag ist negativ.
 */
import { schluessel } from './schluessel';

const TAG = 1440;
/** Ab so vielen Minuten ohne Handgriff beginnt ein neuer Block. */
export const PAUSE_AB_MINUTEN = 60;
/** Handgriffe am Tisch, die so dicht folgen, sind ein einziges Aufstehen (wie `tischPauseMinuten` im Planer). */
const AUFSTEHEN_PAUSE_MINUTEN = 5;

/** Kalendertag relativ zum Tag des Essens: 0 am Tag selbst, -1 am Vortag, 1 nach Mitternacht. */
export const tagVon = (minuten) => Math.floor(minuten / TAG);

// Hinweise zum Ergebnis eines Abschnitts gehören an seinen letzten Schritt, alle anderen an den ersten.
const AM_ENDE = ['warten', 'kalt_stellen', 'abdecken'];

/** Aufwärmen steht als eigener Schritt auf dem Herd, egal wo der Abschnitt selbst entstand. */
const AUF_DEM_HERD = { haende: false, betreuung: 'keine', geraet: 'herd', grad: null, heizart: null };

/** Der erste Handgriff in der Küche, frühestens um `ab`; eigene Ereignisse wie „Getränke kalt stellen“ zählen nicht. */
export const ersterHandgriff = ({ zeilen }, ab = -Infinity) => zeilen.find(({ art, von }) => art !== 'ereignis' && von >= ab);

/**
 * Kennung eines Schritts für seinen Haken (haken.js). Sie bleibt, wenn neu gerechnet wird, deshalb ohne Uhrzeit und ohne den
 * Gang, der nur die Stelle im Menü ist. Der Text gehört dazu: Nach einer neuen Schätzung ist `a3` vielleicht ein anderer Schritt.
 */
function kennungVon({ gericht, abschnitt }, art, aufwaermen, text) {
  // Ob das Hineinstellen ein eigener Handgriff ist, kann sich mit jeder Rechnung ändern
  const was = art === 'start' ? 'laeuft' : art;
  return [gericht, abschnitt, aufwaermen ? `${was}-warm` : was, text ?? ''].join('|');
}

/**
 * Schritte des Plans in der Reihenfolge des Abends. Was allein läuft, steht einmal: beim Hineinschieben oder Aufsetzen
 * (`start`, mit seiner Dauer), sonst als `laeuft`. Eigene Ereignisse (`ereignis`) haben kein Gericht und keinen Abschnitt.
 * @returns {Array<{id: string, kennung: string, art: ('arbeit'|'start'|'ende'|'laeuft'|'vorheizen'|'ereignis'), von: number, bis: number,
 *   gang: ?string, gericht: ?string, abschnitt: ?object, griff?: string, folie: boolean, aufwaermen: boolean, zwischendurch: boolean,
 *   hinweise: Array<object>, ereignis?: object}>} `id`: nur die Zeile in diesem Plan; `kennung`: bleibt nach jeder Rechnung gleich
 */
export function baueSchritte(plan) {
  const abschnittVon = ({ gericht, abschnitt }) => plan.rezepte[gericht]?.abschnitte?.[abschnitt];
  // Aufgewärmt werden kann dasselbe mehrmals, deshalb gehört dort die Uhrzeit dazu.
  const schluesselVon = (zeile) => (zeile.art === 'aufwaermen' || zeile.aufwaermen ? `${schluessel(zeile)}|warm` : schluessel(zeile));
  const laufVon = (zeile) => (zeile.aufwaermen ? `${schluesselVon(zeile)}|${zeile.von}` : schluesselVon(zeile));
  const laeufe = new Map(plan.zeilen.filter((zeile) => ['abschnitt', 'aufwaermen'].includes(zeile.art))
    .map((zeile) => [laufVon({ ...zeile, aufwaermen: zeile.art === 'aufwaermen' }), zeile]));
  const mitStart = new Set(plan.zeilen.filter((zeile) => zeile.art === 'griff' && zeile.wann === 'start').map(laufVon));
  const eigene = new Map((plan.ereignisse || []).map((ereignis) => [ereignis.id, ereignis]));
  const schritte = plan.zeilen.flatMap((zeile, i) => {
    if (zeile.art === 'ereignis') {
      const ereignis = eigene.get(zeile.ereignis);
      const { von, bis } = zeile;
      return ereignis ? [{
        id: `s${i}`, kennung: `e|${ereignis.id}`, art: 'ereignis', von, bis, gang: null, gericht: null, abschnitt: null, ereignis,
        folie: false, aufwaermen: false, zwischendurch: false, hinweise: [],
      }] : [];
    }
    const aufwaermen = zeile.art === 'aufwaermen' || zeile.aufwaermen === true;
    const eigener = abschnittVon(zeile);
    if (!eigener) return [];
    const abschnitt = aufwaermen ? { ...eigener, ...AUF_DEM_HERD } : eigener;
    const basis = {
      id: `s${i}`, von: zeile.von, bis: zeile.bis, gang: zeile.gang ?? null, gericht: zeile.gericht, abschnitt, schluessel: schluesselVon(zeile),
      folie: zeile.ersatz === 'folie', aufwaermen, zwischendurch: zeile.zwischendurch === true, hinweise: [],
    };
    const alsSchritt = (art, mehr = {}) => [{ ...basis, kennung: kennungVon(zeile, art, aufwaermen, eigener.kurz?.de), art, ...mehr }];
    if (zeile.art === 'vorheizen') return alsSchritt('vorheizen');
    if (zeile.art === 'griff') {
      return zeile.wann === 'start' ? alsSchritt('start', { griff: zeile.griff, bis: laeufe.get(laufVon(zeile)).bis }) : alsSchritt('ende', { griff: zeile.griff });
    }
    if (abschnitt.haende || abschnitt.betreuung === 'dauernd') return alsSchritt('arbeit');
    return mitStart.has(laufVon({ ...zeile, aufwaermen })) ? [] : alsSchritt('laeuft');
  });
  // Dasselbe mehrmals, etwa in zwei Gängen oder öfter aufgewärmt: der Reihe nach gezählt
  const malJeKennung = new Map();
  for (const schritt of schritte) {
    const mal = (malJeKennung.get(schritt.kennung) ?? 0) + 1;
    malJeKennung.set(schritt.kennung, mal);
    if (mal > 1) schritt.kennung += `|${mal}`;
  }
  for (const hinweis of plan.hinweise || []) {
    const eigene = schritte.filter((schritt) => schritt.schluessel === schluessel(hinweis) && schritt.art !== 'vorheizen');
    const ziel = AM_ENDE.includes(hinweis.art) ? eigene[eigene.length - 1] : eigene[0];
    if (ziel) ziel.hinweise.push(hinweis);
  }
  return schritte;
}

/** Hat jemand die ganze Zeit damit zu tun? */
const beschaeftigt = ({ art, ereignis }) => art === 'arbeit' || (art === 'ereignis' && ereignis.personen > 0);

/** Muss jemand etwas dafür tun? Was von selbst läuft, lässt sich auch abhaken, steht aber nie aus. */
const istZuTun = (schritt) => beschaeftigt(schritt) || !['laeuft', 'ereignis'].includes(schritt.art);

/** Bis wann der Schritt jemanden braucht; für alles, was allein läuft, nur der Handgriff am Anfang. */
const beschaeftigtBis = (schritt) => (beschaeftigt(schritt) ? schritt.bis : schritt.von + 1);

const arbeitszeit = (schritte) => schritte.filter((schritt) => schritt.art === 'arbeit').reduce((summe, { von, bis }) => summe + bis - von, 0);

/** Wie oft jemand während eines Gangs vom Tisch aufstehen muss. */
function aufstehen(schritte, gaenge) {
  return gaenge.reduce((anzahl, { beginn, tischBis }) => {
    let zuletzt = -Infinity;
    let mal = 0;
    for (const schritt of schritte) {
      if (['laeuft', 'ereignis'].includes(schritt.art) || schritt.von < beginn || schritt.von >= tischBis) continue;
      if (schritt.von - zuletzt >= AUFSTEHEN_PAUSE_MINUTEN) mal += 1;
      zuletzt = Math.max(zuletzt, beschaeftigtBis(schritt));
    }
    return anzahl + mal;
  }, 0);
}

/**
 * Teilt die Schritte in Blöcke: Ein neuer beginnt nach jedem Servieren, an jedem neuen Tag vor dem Essen, nach einer
 * Stunde ohne Handgriff und dort, wo die Vorarbeit getan ist.
 * @returns {Array<{id: string, schritte: Array<object>, tag: number, von: number, arbeit: number, aufstehen: number,
 *   pause: number|null, gaenge: Array<{name: string, beginn: number, gerichte: Array<string>, erster: boolean}>}>}
 *   `gaenge` werden direkt nach dem Block serviert; `pause`: Minuten bis zum nächsten Block am selben Tag, wenn keiner folgt
 */
export function baueBloecke(plan) {
  const schritte = baueSchritte(plan);
  const gaenge = [...plan.gaenge].sort((a, b) => a.beginn - b.beginn).map((gang, i) => ({ ...gang, erster: i === 0 }));
  const vorarbeitBis = plan.hinweise?.find(({ art }) => art === 'vorarbeit_fertig')?.bis;
  const bloecke = [];
  let frei = -Infinity;
  for (const schritt of schritte) {
    const block = bloecke[bloecke.length - 1];
    const vorher = block?.schritte[block.schritte.length - 1];
    const neu = !block
      || gaenge.some(({ beginn }) => vorher.von < beginn && beginn <= schritt.von)
      || (tagVon(vorher.von) < 0 && tagVon(vorher.von) !== tagVon(schritt.von))
      || schritt.von - frei >= PAUSE_AB_MINUTEN
      || (vorher.von < vorarbeitBis && vorarbeitBis <= schritt.von);
    if (neu) bloecke.push({ schritte: [schritt] });
    else block.schritte.push(schritt);
    frei = Math.max(frei, beschaeftigtBis(schritt));
  }
  const beginnt = bloecke.map((block) => block.schritte[0].von);
  // Ein Gang vor dem ersten Handgriff (nur Gekauftes) hängt am ersten Block, sonst fehlte er in der Ansicht.
  return bloecke.map((block, i) => {
    const danach = beginnt[i + 1] ?? Infinity;
    const serviert = gaenge.filter(({ beginn }) => (i === 0 || beginn > beginnt[i]) && beginn <= danach);
    const fertig = Math.max(...block.schritte.map(beschaeftigtBis));
    const pause = serviert.length === 0 && Number.isFinite(danach) && tagVon(danach) === tagVon(fertig) ? danach - fertig : null;
    return {
      id: `b${i}`,
      schritte: block.schritte,
      von: beginnt[i],
      tag: tagVon(beginnt[i]),
      arbeit: arbeitszeit(block.schritte),
      aufstehen: aufstehen(block.schritte, gaenge),
      pause: pause >= PAUSE_AB_MINUTEN ? pause : null,
      gaenge: serviert,
    };
  });
}

/**
 * Spalten auf dem Tablet: Vorarbeit, Kochen bis zum ersten Gang, alles danach.
 * @param {Array<object>} bloecke - baueBloecke
 */
export function verteileAufSpalten(bloecke) {
  const erster = bloecke.findIndex((block) => block.gaenge.length > 0);
  const bis = erster < 0 ? bloecke.length - 1 : erster;
  return [
    { art: 'vorher', bloecke: bloecke.slice(0, bis) },
    { art: 'bisErsterGang', bloecke: bloecke.slice(bis, bis + 1) },
    { art: 'danach', bloecke: bloecke.slice(bis + 1) },
  ].filter((spalte) => spalte.bloecke.length > 0);
}

/** So lange gilt ein Handgriff wie „Herausnehmen“ nach seiner Uhrzeit noch als jetzt dran, wenn ihn niemand abhakt. */
const GRIFF_DRAN_MINUTEN = 5;

function dranBis(schritt) {
  if (beschaeftigt(schritt)) return schritt.bis;
  return istZuTun(schritt) ? schritt.von + GRIFF_DRAN_MINUTEN : schritt.von;
}

/**
 * Was jetzt dran ist oder als Nächstes kommt. Es zählt die Uhr, nicht der erste Schritt ohne Haken: Sonst verdeckte ein
 * vergessener Haken, was gleich vom Grill muss.
 * @param {number|null} jetzt - minutenAmEssenstag; null ohne Datum am Menü: der erste Schritt
 * @param {Set<string>} [erledigt] - Kennungen der abgehakten Schritte (haken.js), sie werden übersprungen
 * @returns {{laeuft: boolean, schritt: object}|null} null, wenn der Abend vorbei oder alles erledigt ist
 */
export function naechsterSchritt(schritte, jetzt, erledigt = new Set()) {
  const offen = schritte.filter(({ kennung }) => !erledigt.has(kennung));
  if (jetzt === null) return offen.length > 0 ? { laeuft: false, schritt: offen[0] } : null;
  const dran = offen.filter((schritt) => schritt.von <= jetzt && jetzt < dranBis(schritt));
  // Der jüngste: Ein Handgriff während der Arbeit geht vor, danach steht sie wieder da
  if (dran.length > 0) return { laeuft: true, schritt: dran[dran.length - 1] };
  const schritt = offen.find(({ von }) => von > jetzt);
  return schritt ? { laeuft: false, schritt } : null;
}

/**
 * Was schon getan sein sollte, aber keinen Haken hat. Erst ab dem frühesten Schritt mit Haken: Wer nie abhakt, wird nicht
 * gemahnt, und wer mitten im Abend damit anfängt, nicht für alles davor. Der Vortag zählt nur am Vortag, und am Tag nach dem
 * letzten Schritt ist Schluss.
 * @param {number|null} jetzt
 * @param {Set<string>} erledigt
 * @returns {Array<object>} Schritte aus baueSchritte
 */
export function offeneSchritte(schritte, jetzt, erledigt) {
  const erster = schritte.find(({ kennung }) => erledigt.has(kennung));
  if (jetzt === null || !erster || tagVon(jetzt) > tagVon(schritte[schritte.length - 1].von)) return [];
  // Arbeit sollte nach ihrer Dauer fertig sein, ein Handgriff sofort
  return schritte.filter((schritt) => !erledigt.has(schritt.kennung) && istZuTun(schritt) && schritt.von >= erster.von
    && (schritt.von < 0) === (jetzt < 0) && (beschaeftigt(schritt) ? schritt.bis : schritt.von) <= jetzt);
}

/** Wie viele Schritte vom Vortag keinen Haken haben; null, wenn dort nie jemand abgehakt hat. */
export function ohneHakenAmVortag(schritte, erledigt) {
  const dort = schritte.filter((schritt) => schritt.von < 0 && istZuTun(schritt));
  const offen = dort.filter(({ kennung }) => !erledigt.has(kennung)).length;
  return offen < dort.length ? offen : null;
}
