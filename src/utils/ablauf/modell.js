/**
 * Macht aus Gängen und Ablaufprofilen die Abschnitte, mit denen die Suche rechnet: Minuten für die gewünschten
 * Portionen, Wartegrenzen, Griffe und die Zeiten, in denen niemand in der Küche stehen soll.
 */
import { HEISSE_GERAETE, minutenFuerPortionen } from '../ablaufprofil/schema';
import { rohIstDrin, sicherheitsGrenzen } from '../ablaufprofil/sicherheit';
import { EIN_GRIFF_BIS_MINUTEN, GRIFF_VORGABE, VORHEIZ_REGEL } from './regeln';

const TAG = 1440;
// Ohne Angabe darf der Plan so weit zurückreichen: doppelt so lange wie das längste Gericht und drei Tage dazu.
const VORLAUF_TAGE = 3;

const istOfenAus = (abschnitt) => abschnitt.geraet === 'ofen' && abschnitt.grad === null;

/**
 * Vertragen sich zwei Abschnitte auf demselben Gerät, solange Platz ist? Im Ofen nur bei gleicher Heizart und
 * höchstens `ofenToleranzGrad` Unterschied, nie mit Grillfunktion; zwei Abschnitte im ausgeschalteten Ofen immer.
 * Grill und Pizzaofen haben keine Temperatur, um die sie streiten könnten.
 */
export function vertragenSich(a, b, regeln) {
  if (a.geraet !== 'ofen') return true;
  if (istOfenAus(a) || istOfenAus(b)) return istOfenAus(a) && istOfenAus(b);
  return a.heizart === b.heizart && a.heizart !== 'grill' && Math.abs(a.grad - b.grad) <= regeln.ofenToleranzGrad;
}

/** Minuten, die das Gerät vor diesem Abschnitt heiß werden muss; null, wenn es kein Vorheizen gibt (Herd, Ofen aus). */
const vorheizenVon = (abschnitt, regeln) => (istOfenAus(abschnitt) ? null : regeln[VORHEIZ_REGEL[abschnitt.geraet]] ?? null);

/**
 * Minuten zwischen dem Ende von `a` und dem Beginn von `b`, wenn sie sich im Ofen nicht vertragen. Folgt `b` im
 * selben Gericht auf `a`, steckt der Wechsel schon im Rezept („bei 220 Grad anbraten, dann 160 Grad“, „im
 * ausgeschalteten Ofen ruhen lassen“): Dann gilt nur die Reihenfolge. Ein ausgeschalteter Ofen muss aber immer
 * erst heiß werden.
 */
export function ofenAbstand(a, b, regeln) {
  if (istOfenAus(a) && !istOfenAus(b)) return regeln.vorheizMinuten;
  if (b.davor.has(a.id)) return 0;
  if (istOfenAus(b)) return regeln.ofenLuftMinuten;
  return regeln.ofenLuftMinuten + regeln.vorheizMinuten;
}

function griffeVon(profilAbschnitt, regeln) {
  const { minuten, geraet, griffStart, griffEnde } = profilAbschnitt;
  const vorgabe = GRIFF_VORGABE[geraet];
  const start = griffStart || vorgabe.start;
  const ende = griffEnde || vorgabe.ende;
  const griffe = [];
  if (!(regeln.griffMinuten > 0)) return griffe;
  if (start) griffe.push({ art: 'start', griff: start });
  // Zwei Griffe brauchen Platz; ein sehr kurzer Abschnitt hat nur den ersten.
  if (ende && (!start || minuten >= 2 * regeln.griffMinuten)) griffe.push({ art: 'ende', griff: ende });
  return griffe;
}

/** Zeiten ohne Handgriffe: die Nächte vor dem Essen. Die Nacht am Abend selbst zählt nicht. */
function nachtZeiten(regeln, fruehestens) {
  const zeiten = [];
  const vortag = regeln.nachtVon > regeln.nachtBis ? TAG : 0;
  for (let bis = regeln.nachtBis; bis > fruehestens; bis -= TAG) {
    const von = bis - regeln.nachtBis - vortag + regeln.nachtVon;
    if (bis > von) zeiten.push({ von, bis });
  }
  return zeiten;
}

function tischZeiten(gaenge, regeln) {
  return gaenge
    .map((gang) => {
      const minuten = gang.tischMinuten ?? regeln.tischMinuten[gang.art] ?? regeln.tischMinuten.sonst;
      return { gang: gang.id, von: gang.beginn, bis: gang.beginn + minuten };
    })
    .filter(({ von, bis }) => bis > von);
}

/** Alle Abschnitte, die vor einem Abschnitt fertig sein müssen, auch über Zwischenschritte; null bei einer Schleife. */
function vorgaenger(profil) {
  const nachId = new Map(profil.map((abschnitt) => [abschnitt.id, abschnitt]));
  const fertig = new Map();
  const offen = new Set();
  const sammle = (id) => {
    if (fertig.has(id)) return fertig.get(id);
    if (offen.has(id)) return null;
    offen.add(id);
    const alle = new Set();
    for (const vorher of nachId.get(id).nach) {
      const weiter = sammle(vorher);
      if (!weiter) return null;
      alle.add(vorher);
      weiter.forEach((x) => alle.add(x));
    }
    fertig.set(id, alle);
    return alle;
  };
  return profil.every((abschnitt) => sammle(abschnitt.id)) ? fertig : null;
}

function profilFehler(profil) {
  if (!Array.isArray(profil) || profil.length === 0) return 'profil_fehlt';
  const ids = new Set(profil.map((abschnitt) => abschnitt?.id));
  const gueltig = ids.size === profil.length && profil.every((abschnitt) =>
    Number.isInteger(abschnitt.minuten) && abschnitt.minuten > 0 &&
    Number.isInteger(abschnitt.wartetHoechstens) && abschnitt.wartetHoechstens >= 0 &&
    Object.hasOwn(GRIFF_VORGABE, abschnitt.geraet) &&
    Array.isArray(abschnitt.nach) && abschnitt.nach.every((id) => ids.has(id)));
  return gueltig && vorgaenger(profil) ? null : 'profil_ungueltig';
}

/**
 * Verlinkte Rezepte (Teig, Fond), die ein Gericht braucht, auch über andere verlinkte. Was nicht in `verlinkt` steht,
 * fehlt hier: Dann bleibt es beim Hinweis, bis wann es fertig sein muss.
 * @returns {Set<string>|null} ids; null, wenn die Rezepte im Kreis aufeinander verweisen
 */
export function brauchtRezepte(gericht, verlinkt) {
  const ids = new Set();
  const offen = new Set();
  const sammle = (abschnitte) => (Array.isArray(abschnitte) ? abschnitte : []).flatMap((abschnitt) => abschnitt?.rezepte || []).every((id) => {
    const rezept = verlinkt.find((x) => x.id === id);
    if (!rezept || ids.has(id)) return true;
    if (offen.has(id)) return false;
    offen.add(id);
    const geht = sammle(rezept.abschnitte);
    ids.add(id);
    return geht;
  });
  return sammle(gericht.abschnitte) ? ids : null;
}

/** Was an der Eingabe fehlt oder nicht stimmt; null, wenn gerechnet werden kann. */
function eingabeFehler(gaenge, verlinkt) {
  if (!Array.isArray(gaenge) || !gaenge.some((gang) => gang.gerichte?.length > 0)) return { fehler: 'kein_gericht' };
  if (new Set(gaenge.map((gang) => gang.id)).size !== gaenge.length) return { fehler: 'gang_doppelt' };
  if (new Set(verlinkt.map((rezept) => rezept.id)).size !== verlinkt.length) return { fehler: 'gericht_doppelt', gang: null };
  for (const gang of gaenge) {
    if (!Number.isInteger(gang.beginn)) return { fehler: 'uhrzeit_fehlt', gang: gang.id };
    const gerichte = gang.gerichte || [];
    if (new Set(gerichte.map((gericht) => gericht.id)).size !== gerichte.length) return { fehler: 'gericht_doppelt', gang: gang.id };
    for (const gericht of gerichte) {
      const fehler = profilFehler(gericht.abschnitte);
      if (fehler) return { fehler, gang: gang.id, gericht: gericht.id };
      const rezepte = brauchtRezepte(gericht, verlinkt);
      if (!rezepte) return { fehler: 'verlinkt_im_kreis', gang: gang.id, gericht: gericht.id };
      for (const id of rezepte) {
        const rezeptFehler = profilFehler(verlinkt.find((x) => x.id === id).abschnitte);
        if (rezeptFehler) return { fehler: rezeptFehler, gang: null, gericht: id };
      }
    }
  }
  return null;
}

/** `gang` ist bei einem verlinkten Rezept {id: null, beginn: null}: Es wird nicht serviert, sondern verarbeitet. */
function gerichtAbschnitte(gang, gericht, praefix, regeln) {
  const profil = gericht.abschnitte;
  const davor = vorgaenger(profil);
  const grenzen = sicherheitsGrenzen(profil);
  const roh = rohIstDrin(profil);
  const gebraucht = new Set(profil.flatMap((abschnitt) => abschnitt.nach));
  const schluessel = (id) => `${praefix}.${id}`; // dasselbe Rezept darf in zwei Gängen stehen
  const abschnitte = profil.map((abschnitt) => {
    // „dauernd“ ohne Hände (Karamell) heißt: niemand darf weggehen. Das bindet eine Person genauso.
    const person = abschnitt.haende || abschnitt.betreuung === 'dauernd';
    const grenze = grenzen[abschnitt.id];
    // Vorher zubereitet und kalt gestellt zählt die Grenze für Ungekühltes nicht.
    const gekuehlt = roh[abschnitt.id] ? regeln.vorherRohMinuten : regeln.vorherMinuten;
    const warten = (gericht.vorher || gericht.vortag) && abschnitt.vorab ? Math.max(abschnitt.wartetHoechstens, gekuehlt) : abschnitt.wartetHoechstens;
    const locker = warten + regeln.warteToleranzMinuten;
    return {
      id: schluessel(abschnitt.id),
      gerichtNr: praefix,
      gang: gang.id,
      gericht: gericht.id,
      abschnitt: abschnitt.id,
      minuten: minutenFuerPortionen(abschnitt, gericht.portionen, gericht.portionenBasis),
      person,
      unterbrechbar: abschnitt.haende,
      betreuung: abschnitt.betreuung,
      geraet: abschnitt.geraet,
      grad: abschnitt.grad ?? null,
      heizart: abschnitt.heizart ?? null,
      vorheizen: vorheizenVon(abschnitt, regeln),
      nach: abschnitt.nach.map(schluessel),
      davor: new Set([...davor.get(abschnitt.id)].map(schluessel)),
      warten,
      wartenProfil: abschnitt.wartetHoechstens,
      wartenLocker: Math.max(warten, grenze === null ? locker : Math.min(locker, grenze)),
      // So lange darf das Ergebnis ungekühlt stehen, egal warum.
      sicherBis: grenze === null ? Infinity : Math.max(warten, grenze),
      // Der letzte Abschnitt eines Gerichts muss bis zum Servieren fertig sein.
      serviert: gebraucht.has(abschnitt.id) ? null : gang.beginn,
      ergebnis: !gebraucht.has(abschnitt.id),
      rezepte: abschnitt.rezepte || [],
      // Am Vortag gekocht: Was dann schon fertig sein kann, ist es, bevor der Tag des Essens beginnt. Die Nachtruhe
      // legt die Handgriffe von selbst auf den Vortag; kühlen und gehen darf es auch über Nacht.
      spaetestens: gericht.vortag && abschnitt.vorab ? regeln.nachtBis : null,
      // Ruhen im ausgeschalteten Ofen geht zur Not auch in Folie, Garen bei wenig Grad nicht.
      folieMoeglich: istOfenAus(abschnitt),
      griffe: person ? [] : griffeVon(abschnitt, regeln),
    };
  });
  // Herausnehmen und Weglegen in einem Griff
  const nachId = new Map(abschnitte.map((abschnitt) => [abschnitt.id, abschnitt]));
  for (const abschnitt of abschnitte) {
    const vorige = abschnitt.nach.map((id) => nachId.get(id));
    const einGriff = !abschnitt.person && vorige.length > 0 && vorige.every((v) => !v.person &&
      HEISSE_GERAETE.includes(v.geraet) && v.warten <= EIN_GRIFF_BIS_MINUTEN && v.griffe.some((x) => x.art === 'ende'));
    if (!einGriff) continue;
    abschnitt.griffe = abschnitt.griffe.filter((x) => x.art !== 'start');
    for (const v of vorige) v.wartenLocker = v.warten; // mehr Warten wäre ein zweiter Griff
  }
  return abschnitte;
}

/**
 * @param {{gaenge: Array<object>, verlinkt?: Array<object>, fruehestens?: number}} eingabe - siehe planeAblauf
 * @param {object} regeln - vollständige Regeln (regelnMit)
 * @returns {{abschnitte: Array<object>, gerichte: Array<{gang: ?string, daten: object}>, nacht: Array, tisch: Array,
 *   fruehestens: number}|{fehler: string}} `gerichte` samt verlinkten Rezepten, dort ist `gang` null
 */
export function baueModell({ gaenge, verlinkt = [], fruehestens }, regeln) {
  const fehler = eingabeFehler(gaenge, verlinkt);
  if (fehler) return fehler;
  const gerichte = gaenge.flatMap((gang, g) => (gang.gerichte || []).map((daten, r) => (
    { gang, daten, nr: `${g}.${r}`, rezepte: brauchtRezepte(daten, verlinkt) })));
  // Ein verlinktes Rezept wird einmal gekocht, auch wenn mehrere Gerichte es brauchen.
  const eigene = verlinkt
    .map((daten, i) => ({ gang: { id: null, beginn: null }, daten, nr: `v.${i}` }))
    .filter(({ daten }) => gerichte.some(({ rezepte }) => rezepte.has(daten.id)));
  const abschnitte = [...gerichte, ...eigene].flatMap(({ gang, daten, nr }) => gerichtAbschnitte(gang, daten, nr, regeln));
  const ergebnisse = new Map(eigene.map(({ daten, nr }) => [daten.id, abschnitte.filter((s) => s.gerichtNr === nr && s.ergebnis).map((s) => s.id)]));
  // Nur `nach`, nicht `davor`: Einen Wechsel der Ofentemperatur zwischen zwei Rezepten gibt keines von beiden vor.
  for (const s of abschnitte) s.nach = [...s.nach, ...s.rezepte.flatMap((id) => ergebnisse.get(id) || [])];

  const dauer = ({ abschnitte: profil }) => profil.reduce((summe, abschnitt) => summe + abschnitt.minuten, 0);
  const laengstes = Math.max(...gerichte.map(({ daten, rezepte }) =>
    verlinkt.filter(({ id }) => rezepte.has(id)).reduce((summe, rezept) => summe + dauer(rezept), dauer(daten))));
  const vorlauf = Math.min(...gaenge.map((gang) => gang.beginn)) - 2 * laengstes - VORLAUF_TAGE * TAG;
  const ab = Number.isFinite(fruehestens) ? Math.max(vorlauf, Math.ceil(fruehestens)) : vorlauf;
  return {
    abschnitte,
    gerichte: [...gerichte, ...eigene].map(({ gang, daten }) => ({ gang: gang.id, daten })),
    nacht: nachtZeiten(regeln, ab),
    tisch: tischZeiten(gaenge, regeln),
    fruehestens: ab,
  };
}
