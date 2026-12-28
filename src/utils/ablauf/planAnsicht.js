/**
 * Macht aus dem gespeicherten Plan (`menus/{id}.ablauf`, menuePlan.js) die Schritte und Blöcke der Ansicht „Ablauf“
 * (src/components/MenueAblauf.js, Entwurf B „Als Nächstes“). Reine Rechnung ohne Texte; die Wörter kommen in der
 * Komponente dazu. Zeiten sind Minuten seit Mitternacht am Tag des Essens, die Tage davor sind negativ.
 */
import { tagVon } from './regeln';
import { HEISSE_GERAETE } from '../ablaufprofil/schema';
import { woran } from './eigenes';
import { schluessel } from './schluessel';

/** Ab so vielen Minuten ohne Handgriff beginnt ein neuer Block. */
export const PAUSE_AB_MINUTEN = 60;
/** Handgriffe am Tisch, die so dicht folgen, sind ein einziges Aufstehen (wie `tischPauseMinuten` im Planer). */
const AUFSTEHEN_PAUSE_MINUTEN = 5;

export { tagVon };

// Hinweise zum Ergebnis eines Abschnitts gehören an seinen letzten Schritt, alle anderen an den ersten.
const AM_ENDE = ['warten', 'kalt_stellen', 'abdecken'];

/** Aufwärmen steht als eigener Schritt auf dem Herd, egal wo der Abschnitt selbst entstand. */
const AUF_DEM_HERD = { haende: false, betreuung: 'keine', geraet: 'herd', grad: null, heizart: null };

/** Der erste Handgriff in der Küche, frühestens um `ab`, samt der Mise en Place; Aufgaben wie „Getränke kalt stellen“ zählen nicht. */
export function ersterHandgriff({ zeilen, ereignisse = [] }, ab = -Infinity) {
  const davor = new Set(ereignisse.filter(({ bezug }) => bezug?.kochbeginn).map(({ id }) => id));
  return zeilen.find(({ art, von, ereignis }) => (art !== 'ereignis' || davor.has(ereignis)) && von >= ab);
}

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
 * @returns {Array<{id: string, kennung: string, art: ('arbeit'|'start'|'ende'|'laeuft'|'vorheizen'|'ereignis'), von: number, bis: number, um: number,
 *   gang: ?string, gericht: ?string, abschnitt: ?object, griff?: string, folie: boolean, aufwaermen: boolean, zwischendurch: boolean,
 *   hinweise: Array<object>, ereignis?: object, klasse?: ('frisch'|'garen'|'roh')}>} `id`: nur die Zeile in diesem Plan; `kennung`:
 *   bleibt nach jeder Rechnung gleich; `klasse`: gehört zum Schneiden am Stück (Hinweis `schneiden`). `um`: die Uhrzeit, die dabeisteht,
 *   fast immer der Beginn. Fürs Herausnehmen hält der Plan die letzte Minute frei (`von`), heraus kommt es aber, wenn die Zeit um ist, und
 *   bis dahin geht auch sein Balken im Kalender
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
        id: `s${i}`, kennung: `e|${ereignis.id}`, art: 'ereignis', von, bis, um: von, gang: null, gericht: null, abschnitt: null, ereignis,
        folie: false, aufwaermen: false, zwischendurch: false, hinweise: [], ...(ereignis.bezug ? { woran: woran(plan, ereignis.bezug) } : {}),
      }] : [];
    }
    const aufwaermen = zeile.art === 'aufwaermen' || zeile.aufwaermen === true;
    const eigener = abschnittVon(zeile);
    if (!eigener) return [];
    const abschnitt = aufwaermen ? { ...eigener, ...AUF_DEM_HERD } : eigener;
    const basis = {
      id: `s${i}`, von: zeile.von, bis: zeile.bis, um: zeile.von, gang: zeile.gang ?? null, gericht: zeile.gericht, abschnitt, schluessel: schluesselVon(zeile),
      folie: zeile.ersatz === 'folie', aufwaermen, zwischendurch: zeile.zwischendurch === true, hinweise: [],
    };
    const alsSchritt = (art, mehr = {}) => [{ ...basis, kennung: kennungVon(zeile, art, aufwaermen, eigener.kurz?.de), art, ...mehr }];
    if (zeile.art === 'vorheizen') return alsSchritt('vorheizen');
    if (zeile.art === 'griff') {
      return zeile.wann === 'start' ? alsSchritt('start', { griff: zeile.griff, bis: laeufe.get(laufVon(zeile)).bis }) : alsSchritt('ende', { griff: zeile.griff, um: zeile.bis });
    }
    if (abschnitt.haende || abschnitt.betreuung === 'dauernd') return alsSchritt('arbeit');
    return mitStart.has(laufVon({ ...zeile, aufwaermen })) ? [] : alsSchritt('laeuft');
  }).sort((a, b) => a.um - b.um);
  // Dasselbe mehrmals, etwa in zwei Gängen oder öfter aufgewärmt: der Reihe nach gezählt
  const malJeKennung = new Map();
  for (const schritt of schritte) {
    const mal = (malJeKennung.get(schritt.kennung) ?? 0) + 1;
    malJeKennung.set(schritt.kennung, mal);
    if (mal > 1) schritt.kennung += `|${mal}`;
  }
  const klassen = new Map((plan.hinweise || []).filter(({ art }) => art === 'schneiden').flatMap((hinweis) => hinweis.schritte)
    .map((x) => [schluessel(x), x.klasse]));
  for (const schritt of schritte) if (schritt.art === 'arbeit' && klassen.has(schritt.schluessel)) schritt.klasse = klassen.get(schritt.schluessel);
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

const mussDanachKuehlen = ({ hinweise }) => hinweise.some(({ art, aufwaermen }) => art === 'kalt_stellen' && !aufwaermen);

/**
 * Das Schneiden am Stück in der Reihenfolge am Brett. Gruppen gibt es nur, soweit der Plan die Reihenfolge einhält; ohne sie steht
 * alles in einer Gruppe `alles` nach der Uhr.
 */
function baueSchneiden({ bis, ordnung }, schritte) {
  const aufgaben = schritte.filter(({ klasse }) => klasse);
  const gruppeVon = ({ klasse }) => (ordnung === 'nach_art' || (ordnung === 'rohes_zuletzt' && klasse === 'roh') ? klasse : 'alles');
  return {
    bis,
    aufgaben,
    gruppen: ['alles', 'frisch', 'garen', 'roh'].map((art) => ({ art, schritte: aufgaben.filter((schritt) => gruppeVon(schritt) === art) })).filter((gruppe) => gruppe.schritte.length > 0),
    neben: schritte.filter(({ klasse }) => !klasse),
    kuehlen: aufgaben.some(mussDanachKuehlen),
    rohes: aufgaben.some(({ klasse }) => klasse === 'roh'),
  };
}

/**
 * Teilt die Schritte in Blöcke: Ein neuer beginnt nach jedem Servieren, an jedem neuen Tag vor dem Essen, nach einer
 * Stunde ohne Handgriff und dort, wo die Vorarbeit getan ist. Das Schneiden am Stück ist ein eigener Block, samt allem, was in
 * dieser Zeit nebenbei zu tun ist; wird mittendrin serviert, gibt es ihn nicht.
 * @returns {Array<{id: string, schritte: Array<object>, tag: number, von: number, arbeit: number, aufstehen: number,
 *   pause: number|null, gaenge: Array<{name: string, beginn: number, gerichte: Array<string>, erster: boolean}>,
 *   schneiden: ?{bis: number, aufgaben: Array<object>, gruppen: Array<{art: string, schritte: Array<object>}>, neben: Array<object>,
 *   kuehlen: boolean, rohes: boolean}}>}
 *   `von`: Uhrzeit, die an seinem ersten Schritt steht; `gaenge` werden direkt nach dem Block serviert; `pause`: Minuten bis zum nächsten Block am
 *   selben Tag, wenn keiner folgt
 */
export function baueBloecke(plan) {
  const schritte = baueSchritte(plan);
  const gaenge = [...plan.gaenge].sort((a, b) => a.beginn - b.beginn).map((gang, i) => ({ ...gang, erster: i === 0 }));
  const vorarbeitBis = plan.hinweise?.find(({ art }) => art === 'vorarbeit_fertig')?.bis;
  const amStueck = (plan.hinweise || []).filter(({ art, von, bis }) => art === 'schneiden' && !gaenge.some(({ beginn }) => von < beginn && beginn < bis));
  const schneidenUm = (minute) => amStueck.find(({ von, bis }) => von <= minute && minute < bis);
  const bloecke = [];
  let frei = -Infinity;
  for (const schritt of schritte) {
    const block = bloecke[bloecke.length - 1];
    const vorher = block?.schritte[block.schritte.length - 1];
    const schneiden = schneidenUm(schritt.von);
    const neu = !block || schneiden !== block.schneiden || (!schneiden && (
      gaenge.some(({ beginn }) => vorher.von < beginn && beginn <= schritt.von)
      || (tagVon(vorher.von) < 0 && tagVon(vorher.von) !== tagVon(schritt.von))
      || schritt.von - frei >= PAUSE_AB_MINUTEN
      || (vorher.von < vorarbeitBis && vorarbeitBis <= schritt.von)));
    if (neu) bloecke.push({ schritte: [schritt], schneiden });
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
      von: block.schritte[0].um,
      tag: tagVon(beginnt[i]),
      arbeit: arbeitszeit(block.schritte),
      aufstehen: aufstehen(block.schritte, gaenge),
      pause: pause >= PAUSE_AB_MINUTEN ? pause : null,
      gaenge: serviert,
      schneiden: block.schneiden ? baueSchneiden(block.schneiden, block.schritte) : null,
    };
  });
}

/**
 * Spalten auf dem Tablet: Vorarbeit, Kochen bis zum ersten Gang, alles danach. Die Vorarbeit nach dem Schneiden steht schon in der
 * zweiten, sonst würde die erste viel länger als die anderen.
 * @param {Array<object>} bloecke - baueBloecke
 */
export function verteileAufSpalten(bloecke) {
  const erster = bloecke.findIndex((block) => block.gaenge.length > 0);
  const bis = erster < 0 ? bloecke.length - 1 : erster;
  const nachDemSchneiden = bloecke.slice(0, bis).map(({ schneiden }) => Boolean(schneiden)).lastIndexOf(true) + 1;
  const ab = nachDemSchneiden > 0 ? nachDemSchneiden : bis;
  return [
    { art: 'vorher', bloecke: bloecke.slice(0, ab) },
    { art: 'bisErsterGang', bloecke: bloecke.slice(ab, bis + 1) },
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

/** So lange vorher steht auf der Karte, dass gleich etwas anliegt. */
const GLEICH_MINUTEN = 30;

/** Je Person der Schritt, an dem sie gerade ist, sonst ihr nächster; was beide tun, einmal und ohne Person. Wer erst an einem späteren Tag wieder dran ist, fehlt. */
function plaetzeZuZweit(schritte, jetzt, erledigt, personen) {
  const beide = ({ ereignis }) => ereignis?.personen === 2;
  const macht = (schritt, person) => beschaeftigt(schritt) && (beide(schritt) || (personen.get(schritt.schluessel ?? schritt.kennung) ?? 0) === person);
  const plaetze = [0, 1].flatMap((person) => {
    const eigene = schritte.filter((schritt) => macht(schritt, person) && !erledigt.has(schritt.kennung));
    const dran = eigene.find(({ von, bis }) => jetzt !== null && von <= jetzt && jetzt < bis);
    const schritt = dran ?? eigene.find(({ von }) => jetzt === null || von > jetzt);
    return schritt ? [{ person: beide(schritt) ? null : person, laeuft: Boolean(dran), schritt }] : [];
  });
  const ersterTag = Math.min(...plaetze.map(({ schritt }) => tagVon(schritt.von)));
  return plaetze.filter(({ schritt }, i) => tagVon(schritt.von) === ersterTag && !plaetze.slice(0, i).some((platz) => platz.schritt === schritt));
}

/** Der Handgriff, mit dem endet, was allein läuft */
const endeVon = (schritt, schritte) => (['start', 'laeuft'].includes(schritt.art)
  ? schritte.find(({ art, von, schluessel: gleicher }) => art === 'ende' && gleicher === schritt.schluessel && von >= schritt.von) : undefined);

/**
 * Was auf der Karte steht: ein Schritt je Person, darunter, was nebenbei läuft. Allein ist ein fälliger Handgriff selbst der Schritt
 * (naechsterSchritt); zu zweit steht er darunter, weil ihn übernimmt, wer gerade Hände frei hat.
 * @param {Array<object>} schritte - baueSchritte
 * @param {number|null} jetzt
 * @param {Set<string>} erledigt
 * @param {{personen?: ?Map<string, number>, offene?: Array<object>}} [optionen] - `personen`: wer was macht (verteile in kalender.js),
 *   null, wenn eine Person kocht; `offene`: steht schon unter „Davor noch offen“
 * @returns {{plaetze: Array<{person: ?number, laeuft: boolean, schritt: object}>, nebenbei: Array<{art: ('jetzt'|'gleich'|'laeuft'),
 *   um: number, schritt: object, danach?: object}>}} `person` null: eine Person kocht allein, oder beide tun es zusammen; `um`: die Uhrzeit
 *   des Schritts, bei `laeuft` das Ende; `danach`: der Handgriff am Ende
 */
export function baueKarte(schritte, jetzt, erledigt, { personen = null, offene = [] } = {}) {
  const naechster = naechsterSchritt(schritte, jetzt, erledigt);
  if (!naechster) return { plaetze: [], nebenbei: [] };
  const zuZweit = personen ? plaetzeZuZweit(schritte, jetzt, erledigt, personen) : [];
  const plaetze = zuZweit.length > 0 ? zuZweit : [{ person: null, ...naechster }];
  const uhr = jetzt ?? -Infinity;
  const griffe = schritte.filter((schritt) => istZuTun(schritt) && !beschaeftigt(schritt) && !erledigt.has(schritt.kennung) && !plaetze.some((platz) => platz.schritt === schritt));

  const faellig = griffe.filter((schritt) => schritt.von <= uhr && uhr < dranBis(schritt));
  const laeuft = schritte.filter(({ art, von }) => ['start', 'laeuft', 'vorheizen'].includes(art) && von <= uhr).flatMap((schritt) => {
    const danach = endeVon(schritt, schritte);
    const vorbei = (danach?.von ?? schritt.bis) <= uhr || erledigt.has(danach?.kennung) || (schritt.art === 'laeuft' && erledigt.has(schritt.kennung));
    // Was lange im Kühlschrank steht oder ruht, geht niemanden an, bis es bald so weit ist
    const imBlick = HEISSE_GERAETE.includes(schritt.abschnitt.geraet) || schritt.abschnitt.betreuung === 'ab_und_zu' || schritt.bis - uhr <= GLEICH_MINUTEN;
    const schonDa = faellig.includes(schritt) || offene.includes(schritt) || plaetze.some((platz) => platz.schritt === schritt);
    return vorbei || !imBlick || schonDa ? [] : [{ art: 'laeuft', um: schritt.bis, schritt, ...(danach ? { danach } : {}) }];
  });
  // Das Ende von etwas, das hier erst noch anzufangen ist, wäre eine Zeile zu viel
  const schonGenannt = [...laeuft.map(({ danach }) => danach), ...[...faellig, ...offene].map((schritt) => endeVon(schritt, schritte))];
  const gleich = griffe.find((schritt) => schritt.von > uhr && !schonGenannt.includes(schritt));
  const gehoertDazu = gleich && (gleich.von - uhr <= GLEICH_MINUTEN || plaetze.some((platz) => !platz.laeuft && gleich.von <= platz.schritt.von));
  return {
    plaetze,
    nebenbei: [
      ...faellig.map((schritt) => ({ art: 'jetzt', um: schritt.um, schritt })),
      ...[...laeuft, ...(gehoertDazu ? [{ art: 'gleich', um: gleich.um, schritt: gleich }] : [])].sort((a, b) => a.um - b.um),
    ],
  };
}

/**
 * Was schon getan sein sollte, aber keinen Haken hat. Erst ab dem frühesten Schritt mit Haken: Wer nie abhakt, wird nicht
 * gemahnt, und wer mitten im Abend damit anfängt, nicht für alles davor. Was an einem Tag vor dem Essen dran war, zählt nur an
 * diesem Tag, und am Tag nach dem letzten Schritt ist Schluss.
 * @param {number|null} jetzt
 * @param {Set<string>} erledigt
 * @returns {Array<object>} Schritte aus baueSchritte
 */
export function offeneSchritte(schritte, jetzt, erledigt) {
  const erster = schritte.find(({ kennung }) => erledigt.has(kennung));
  const plantag = (minuten) => Math.min(0, tagVon(minuten));
  if (jetzt === null || !erster || tagVon(jetzt) > tagVon(schritte[schritte.length - 1].von)) return [];
  // Arbeit sollte nach ihrer Dauer fertig sein, ein Handgriff sofort
  return schritte.filter((schritt) => !erledigt.has(schritt.kennung) && istZuTun(schritt) && schritt.von >= erster.von
    && plantag(schritt.von) === plantag(jetzt) && (beschaeftigt(schritt) ? schritt.bis : schritt.von) <= jetzt);
}

/**
 * baueKarte samt dem, was davor liegen geblieben ist (offeneSchritte), ohne dass etwas doppelt dasteht.
 * @param {{personen: ?Map<string, number>, mitOffenen: boolean}} optionen - `mitOffenen`: Wer nicht abhaken darf, wird nicht gemahnt
 * @returns {{plaetze: Array<object>, nebenbei: Array<object>, offene: Array<object>}}
 */
export function karteMitOffenen(schritte, jetzt, erledigt, { personen, mitOffenen }) {
  const versaeumt = mitOffenen ? offeneSchritte(schritte, jetzt, erledigt) : [];
  const karte = baueKarte(schritte, jetzt, erledigt, { personen, offene: versaeumt });
  const steht = [...karte.plaetze, ...karte.nebenbei].map(({ schritt }) => schritt);
  return { ...karte, offene: versaeumt.filter((schritt) => !steht.includes(schritt)) };
}

/** Wie viele Schritte vor dieser Minute keinen Haken haben, ohne eigene Aufgaben: „Was ist fertig geworden?“ fragt nur nach Rezepten. Null, wenn dort nie jemand abgehakt hat. */
export function ohneHakenDavor(schritte, erledigt, vor) {
  const dort = schritte.filter((schritt) => schritt.von < vor && schritt.art !== 'ereignis' && istZuTun(schritt));
  const offen = dort.filter(({ kennung }) => !erledigt.has(kennung)).length;
  return offen < dort.length ? offen : null;
}
