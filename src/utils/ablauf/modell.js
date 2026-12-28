/**
 * Macht aus Gängen und Ablaufprofilen die Abschnitte, mit denen die Suche rechnet: Minuten für die gewünschten
 * Portionen, Wartegrenzen, Griffe und die Zeiten, in denen niemand in der Küche stehen soll.
 */
import { HEISSE_GERAETE, minutenFuerPortionen } from '../ablaufprofil/schema';
import { roheGruppen, rohIstDrin, sicherheitsGrenzen } from '../ablaufprofil/sicherheit';
import { ankerVon, ordneNachBezug } from './bezug';
import { abendVorher, EIN_GRIFF_BIS_MINUTEN, GRIFF_VORGABE, haeltTrocken, istSchneiden, istVorab, istVorarbeit, stufeVon, tageVorher, VORHEIZ_REGEL, wartetGekuehlt } from './regeln';
import { schluessel } from './schluessel';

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

/**
 * So lange wartet das Ergebnis eines Abschnitts mit Stufe; `sicher` ist die Grenze, die auch mit Puffer gilt. Was
 * ungekühlt wartet, hält die Lebensmittelsicherheit ein; über `kurz` hinaus wird nichts überzogen, ob kalt oder `bereit`.
 */
function wartenNachStufe(abschnitt, vorbereitet, grenze, regeln) {
  const stufe = stufeVon(abschnitt);
  const minuten = regeln.stufenMinuten[stufe];
  const ungekuehlt = Math.min(minuten, grenze ?? Infinity);
  if (stufe === 'sofort' || stufe === 'kurz') return { warten: ungekuehlt, sicher: grenze };
  if (stufe === 'bereit') return { warten: ungekuehlt, sicher: ungekuehlt };
  const warten = istVorab(abschnitt) && !vorbereitet ? Math.min(minuten, regeln.selberTagMinuten) : minuten;
  return { warten, sicher: warten };
}

/**
 * `gang` ist bei einem verlinkten Rezept {id: null, beginn: null}: Es wird nicht serviert, sondern verarbeitet. `eigene`: Dauer,
 * die jemand selbst für diesen Abend gesetzt hat, je `schluessel`
 */
function gerichtAbschnitte(gang, gericht, praefix, regeln, eigene) {
  const profil = gericht.abschnitte;
  const davor = vorgaenger(profil);
  const grenzen = sicherheitsGrenzen(profil);
  const roh = rohIstDrin(profil);
  const gebraucht = new Set(profil.flatMap((abschnitt) => abschnitt.nach));
  const nummer = (id) => `${praefix}.${id}`; // dasselbe Rezept darf in zwei Gängen stehen
  const vorbereitet = Boolean(gericht.vorher || gericht.vortag);
  const abschnitte = profil.map((abschnitt) => {
    // „dauernd“ ohne Hände (Karamell) heißt: niemand darf weggehen. Das bindet eine Person genauso.
    const person = abschnitt.haende || abschnitt.betreuung === 'dauernd';
    // Vorher zubereitet und kalt gestellt zählt die Grenze für Ungekühltes nicht.
    const gekuehlt = roh[abschnitt.id] ? regeln.vorherRohMinuten : regeln.vorherMinuten;
    const { warten, sicher: grenze } = stufeVon(abschnitt)
      ? wartenNachStufe(abschnitt, vorbereitet, grenzen[abschnitt.id], regeln)
      : { warten: vorbereitet && abschnitt.vorab ? Math.max(abschnitt.wartetHoechstens, gekuehlt) : abschnitt.wartetHoechstens, sicher: grenzen[abschnitt.id] };
    const locker = warten + regeln.warteToleranzMinuten;
    const minuten = eigene.get(schluessel({ gang: gang.id, gericht: gericht.id, abschnitt: abschnitt.id }))
      ?? minutenFuerPortionen(abschnitt, gericht.portionen, gericht.portionenBasis);
    const tage = tageVorher(gericht, abschnitt);
    return {
      id: nummer(abschnitt.id),
      gerichtNr: praefix,
      gang: gang.id,
      gericht: gericht.id,
      abschnitt: abschnitt.id,
      minuten,
      person,
      unterbrechbar: abschnitt.haende,
      betreuung: abschnitt.betreuung,
      geraet: abschnitt.geraet,
      grad: abschnitt.grad ?? null,
      heizart: abschnitt.heizart ?? null,
      vorheizen: vorheizenVon(abschnitt, regeln),
      nach: abschnitt.nach.map(nummer),
      davor: new Set([...davor.get(abschnitt.id)].map(nummer)),
      warten,
      wartenProfil: abschnitt.wartetHoechstens,
      stufe: stufeVon(abschnitt),
      nurGeraet: abschnitt.nurGeraet === true,
      schneiden: istSchneiden(abschnitt),
      gekuehlt: wartetGekuehlt(abschnitt),
      heissWeiter: abschnitt.heissWeiter === true && wartetGekuehlt(abschnitt),
      empfindlich: abschnitt.empfindlich || [],
      // Ab hier gilt für das Ergebnis die Frist für Vorgekochtes, nicht mehr die für denselben Tag.
      vorgekocht: vorbereitet && istVorab(abschnitt),
      fristen: [],
      wartenLocker: Math.max(warten, grenze === null ? locker : Math.min(locker, grenze)),
      // So lange darf das Ergebnis ungekühlt stehen, egal warum.
      sicherBis: grenze === null ? Infinity : Math.max(warten, grenze),
      // Der letzte Abschnitt eines Gerichts muss bis zum Servieren fertig sein.
      serviert: gebraucht.has(abschnitt.id) ? null : gang.beginn,
      ergebnis: !gebraucht.has(abschnitt.id),
      rezepte: abschnitt.rezepte || [],
      fruehestens: Number.isFinite(gericht.vorher) ? gericht.vorher : null,
      // Tage vorher dran: Handarbeit ist fertig, bevor dort die Nacht beginnt, was allein läuft, hat dann begonnen. Kühlen und
      // gehen darf es auch über Nacht.
      spaetestens: tage === null ? null : abendVorher(regeln, tage) + (person ? 0 : minuten),
      // Ruhen im ausgeschalteten Ofen geht zur Not auch in Folie, Garen bei wenig Grad nicht.
      folieMoeglich: istOfenAus(abschnitt),
      griffe: person ? [] : griffeVon({ ...abschnitt, minuten }, regeln),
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
 * Was jemand selbst in den Abend einträgt (Tisch decken, Bescherung): bindet Hände wie eine Arbeit, gehört aber zu
 * keinem Gericht. Für zwei Personen sind es zwei Abschnitte, die zusammen beginnen (`mit`); kommen nur die Gäste, bindet
 * es niemanden. Ohne Uhrzeit bleibt es an dem Tag, an dem es fertig sein soll: Auf den Vortag legt es nur ein Mensch.
 */
const ereignisAbschnitte = ({ id, minuten, personen = 1, von = null, bis = null, unterbrechbar = false }, letzterGang) => (
  Array.from({ length: Math.max(1, personen) }, (_, i) => ({
    id: i === 0 ? `e.${id}` : `e.${id}~${i}`,
    ereignis: id,
    personen,
    fest: von,
    mit: i === 0 ? null : `e.${id}`,
    gerichtNr: null,
    gang: null,
    gericht: null,
    abschnitt: null,
    minuten,
    person: personen > 0,
    unterbrechbar: unterbrechbar && personen === 1,
    betreuung: 'dauernd',
    geraet: 'keins',
    grad: null,
    heizart: null,
    vorheizen: null,
    nach: [],
    davor: new Set(),
    warten: Infinity,
    wartenProfil: Infinity,
    wartenLocker: Infinity,
    sicherBis: Infinity,
    stufe: null,
    nurGeraet: false,
    schneiden: false,
    gekuehlt: false,
    heissWeiter: false,
    empfindlich: [],
    vorgekocht: false,
    fristen: [],
    serviert: null,
    ergebnis: false,
    rezepte: [],
    fruehestens: von === null ? Math.min(0, Math.ceil((bis ?? letzterGang) / TAG) - 1) * TAG : null,
    spaetestens: von === null ? bis ?? letzterGang : bis,
    folieMoeglich: false,
    griffe: [],
  }))
);

/** Nach dem letzten Gang bleibt so viel Zeit für alles, was erst danach kommt (Geschenke auspacken) */
const NACH_DEM_ESSEN = 4 * 60;

/**
 * Aufgaben, die an einem Gang, einem Schritt oder einer anderen Aufgabe hängen (bezug.js), nachdem alle Abschnitte stehen. Ein Gang gibt
 * der Aufgabe ihre Zeit vor; für alles andere gilt nur die Reihenfolge.
 * @returns {{folgen: Array<{davor: string, danach: string, aufgabe: string}>}|{fehler: 'bezug', ereignis: string}} ids der Abschnitte;
 *   `aufgabe`: welcher von beiden am anderen hängt. Ein Fehler, wenn es das Ziel nicht gibt oder zwei aufeinander warten
 */
function setzeBezuege(abschnitte, gaenge, ereignisse, regeln) {
  const mitBezug = ereignisse.filter(({ bezug }) => bezug);
  if (mitBezug.length === 0) return { folgen: [] };
  const [imKreis] = ordneNachBezug(ereignisse).ohne;
  if (imKreis) return { fehler: 'bezug', ereignis: imKreis.id };
  const spaetestens = Math.max(...gaenge.map((gang) => ankerVon({ gaenge, regeln, zeilen: [] }, { gang: gang.id }).bis)) + NACH_DEM_ESSEN;
  const folgen = [];
  for (const { id, von = null, bezug } of mitBezug) {
    const eigene = abschnitte.filter((s) => s.ereignis === id);
    const davor = bezug.lage === 'vor';
    if (von === null) eigene.forEach((s) => Object.assign(s, { fruehestens: null, spaetestens: spaetestens + s.minuten }));
    if (bezug.ereignis || bezug.gericht) {
      const ziel = abschnitte.find((s) => !s.waermt && !s.mit && (bezug.ereignis ? s.ereignis === bezug.ereignis : !s.ereignis && schluessel(s) === schluessel(bezug)));
      if (!ziel) return { fehler: 'bezug', ereignis: id };
      const [aufgabe] = eigene;
      folgen.push(davor ? { davor: aufgabe.id, danach: ziel.id, aufgabe: aufgabe.id } : { davor: ziel.id, danach: aufgabe.id, aufgabe: aufgabe.id });
    } else {
      const anker = ankerVon({ gaenge, regeln, zeilen: [] }, bezug);
      if (!anker) return { fehler: 'bezug', ereignis: id };
      // Die Mise en Place darf jemand auf einen Tag davor ziehen, serviert wird nie dort
      const abHeute = von === null && !bezug.kochbeginn;
      eigene.forEach((s) => Object.assign(s, davor ? { fruehestens: abHeute ? 0 : null, spaetestens: anker.von } : { fruehestens: anker.bis }));
    }
  }
  return { folgen };
}

/** Wer das Ergebnis eines Abschnitts braucht, je id */
function werBraucht(abschnitte) {
  const danach = new Map(abschnitte.map((s) => [s.id, []]));
  for (const s of abschnitte) for (const id of s.nach) danach.get(id).push(s);
  return danach;
}

/**
 * Fristen über mehrere Abschnitte. Eine Frist heißt: Der Abschnitt beginnt höchstens `abstand` Minuten vor dem Beginn von `bis`
 * bzw. vor `minute` (Servieren von `letzter`). Die ersten beiden gibt es nur für Abschnitte mit Stufe.
 *   roh         Fleisch und Fisch, die roh gegessen werden, vom ersten Schnitt bis zum Servieren, rohes Hack bis es gart
 *   selber Tag  alles Vorbereitete wartet zusammen höchstens so lange, wie „am selben Tag“ heißt; was dazwischen
 *               gearbeitet, gegart und nach Rezept gekühlt wird, zählt nicht mit, Aufwärmen schon
 *   vorgekocht  was gekühlt wartet, tut das auch über mehrere Schritte zusammen nicht länger, bis es (noch einmal) gart: Rohes wie
 *               vorher Zubereitetes, alles andere höchstens so, als hätte jemand am Morgen des Vortags damit begonnen. Sonst käme mit
 *               jedem Schritt und jedem weiteren Tag eine Frist dazu
 */
function setzeFristen(abschnitte, regeln, letzterGang) {
  const danach = werBraucht(abschnitte);
  const roh = roheGruppen(abschnitte);
  /** Ziele hinter einem Abschnitt mit der kürzesten Dauer dazwischen; an `haelt` endet der Weg. */
  const wege = (haelt) => {
    const fertig = new Map();
    const ab = (s) => {
      if (fertig.has(s.id)) return fertig.get(s.id);
      const ziele = new Map();
      if (danach.get(s.id).length === 0 && s.serviert !== null) ziele.set(s.id, { letzter: s.id, bis: null, minute: s.serviert, dauer: 0 });
      for (const x of danach.get(s.id)) {
        const weiter = haelt(x)
          ? [{ letzter: x.id, bis: x.id, minute: null, dauer: 0 }]
          : ab(x).map((ziel) => ({ ...ziel, dauer: ziel.dauer + x.minuten }));
        for (const ziel of weiter) if (!(ziele.get(ziel.letzter)?.dauer <= ziel.dauer)) ziele.set(ziel.letzter, ziel);
      }
      fertig.set(s.id, [...ziele.values()]);
      return fertig.get(s.id);
    };
    return ab;
  };
  const bisGegart = wege((x) => HEISSE_GERAETE.includes(x.geraet));
  const bisVorgekocht = wege((x) => x.vorgekocht);
  const frist = (s, { letzter, bis, minute }, abstand) => s.fristen.push({ letzter, bis, minute, abstand });
  for (const s of abschnitte.filter((x) => x.stufe)) {
    const gruppen = roh[s.id].filter((gruppe) => gruppe !== 'ei');
    if (gruppen.length > 0) {
      for (const ziel of bisGegart(s)) if (ziel.bis === null || gruppen.includes('hackfleisch')) frist(s, ziel, regeln.rohMinuten);
    }
    if (!['sofort', 'kurz'].includes(s.stufe) && !s.vorgekocht) {
      for (const ziel of bisVorgekocht(s)) frist(s, ziel, s.minuten + ziel.dauer + regeln.selberTagMinuten);
    }
    // Rohes hält vorgekocht kürzer, und ungekühlt steht es nie länger als `kurz`, auch nicht aus einem verlinkten Rezept.
    if (roh[s.id].length > 0 && (s.vorgekocht || s.stufe === 'bereit')) {
      const warten = Math.min(s.warten, s.vorgekocht ? regeln.vorherRohMinuten : regeln.stufenMinuten.kurz);
      Object.assign(s, { warten, wartenLocker: warten, sicherBis: warten });
    }
    // Rohes steht sofort kalt, alles andere, sobald es länger wartet, als Warmes stehen darf.
    s.kaltAb = roh[s.id].length > 0 ? 0 : regeln.stufenMinuten.kurz;
  }
  const vomVortagMorgen = letzterGang - (regeln.nachtBis - TAG);
  /** So lange wartet alles zusammen, vom Ergebnis dieses Abschnitts an; null ohne Grenze */
  const zusammen = (s) => {
    if (roh[s.id].length > 0) return Math.max(s.warten, regeln.vorherRohMinuten);
    return s.vorgekocht && !haeltTrocken(s) ? Math.max(s.warten, regeln.vorherMinuten, vomVortagMorgen) : null;
  };
  for (const s of abschnitte.filter((x) => zusammen(x) !== null)) {
    for (const ziel of bisGegart(s)) frist(s, ziel, s.minuten + ziel.dauer + zusammen(s));
  }
}

/**
 * Was gekühlt wartet und heiß weiter muss, braucht vorher den Herd, außer der nächste Abschnitt steht selbst auf einem
 * Gerät. Ob es wirklich kalt wird, weiß erst der Plan; `art` sagt, womit gerechnet wird:
 *   immer  jedes Mal aufwärmen (eigener Abschnitt mit `waermt`); was doch nicht kalt wird, lässt der Planer weg
 *   warm   es wartet nur so kurz, dass es warm bleibt
 *   offen  weder noch: leichter als jeder echte Plan, taugt also nur für den Beweis, dass es keinen gibt
 * Als Funktion entscheidet `art` das je Abschnitt (aendern.js).
 * @returns {boolean} Gibt es etwas aufzuwärmen?
 */
function planeAufwaermen(abschnitte, regeln, art) {
  if (!(regeln.aufwaermMinuten > 0)) return false;
  const danach = werBraucht(abschnitte);
  const { kurz } = regeln.stufenMinuten;
  const faelle = abschnitte
    .filter((s) => s.heissWeiter)
    .map((s) => ({ s, verarbeiter: danach.get(s.id).filter((x) => x.geraet === 'keins' && !x.getan) }))
    .filter(({ s, verarbeiter }) => verarbeiter.length > 0 || s.serviert !== null);
  for (const { s, verarbeiter } of faelle) {
    const hier = typeof art === 'function' ? art(s) : art;
    if (hier === 'warm') Object.assign(s, { warten: kurz, wartenLocker: kurz, sicherBis: kurz });
    if (hier !== 'immer') continue;
    const waerme = (nr, serviert) => {
      const profil = { minuten: regeln.aufwaermMinuten, betreuung: 'keine', geraet: 'herd', grad: null, heizart: null };
      const neu = {
        ...s,
        ...profil,
        id: `${s.id}~${nr}`,
        waermt: s.id,
        fest: null,
        getan: null,
        reserve: 0,
        geraetFrei: false,
        person: false,
        unterbrechbar: false,
        vorheizen: null,
        nach: [s.id],
        davor: new Set([...s.davor, s.id]),
        warten: kurz,
        wartenLocker: kurz,
        sicherBis: Infinity,
        stufe: 'kurz',
        schneiden: false,
        gekuehlt: false,
        heissWeiter: false,
        fristen: [],
        serviert,
        rezepte: [],
        spaetestens: null,
        folieMoeglich: false,
        griffe: griffeVon(profil, regeln),
      };
      abschnitte.push(neu);
      return neu.id;
    };
    if (s.serviert !== null) {
      waerme(0, s.serviert);
      s.serviert = null;
    }
    verarbeiter.forEach((x, nr) => {
      const id = waerme(nr, null);
      x.nach = x.nach.map((davor) => (davor === s.id ? id : davor));
    });
  }
  return faelle.length > 0;
}

/**
 * Lässt das Aufwärmen weg, wo nichts kalt wird: Zwischen Fertigwerden und Weiterverarbeiten liegt nicht mehr als `kurz`.
 * @param {(id: string) => {von: number, bis: number}} zeitVon - aus einem fertigen Plan
 * @param {Set<string>} [bleibt] - ids, die trotzdem stehen bleiben
 * @returns {{modell: object, weg: Set<string>}} `weg`: ids der weggelassenen Abschnitte
 */
export function ohneUnnoetigesAufwaermen(modell, regeln, zeitVon, bleibt = new Set()) {
  const danach = werBraucht(modell.abschnitte);
  const ersatz = new Map();
  for (const w of modell.abschnitte.filter((s) => s.waermt && !bleibt.has(s.id))) {
    const weiter = [...danach.get(w.id).map((x) => zeitVon(x.id).von), ...(w.serviert === null ? [] : [w.serviert])];
    if (Math.max(...weiter) - zeitVon(w.waermt).bis <= regeln.stufenMinuten.kurz) ersatz.set(w.id, w);
  }
  if (ersatz.size === 0) return { modell, weg: new Set() };
  const servierte = new Map([...ersatz.values()].filter((w) => w.serviert !== null).map((w) => [w.waermt, w.serviert]));
  return {
    weg: new Set(ersatz.keys()),
    modell: {
      ...modell,
      abschnitte: modell.abschnitte.filter((s) => !ersatz.has(s.id)).map((s) => ({
        ...s,
        serviert: servierte.get(s.id) ?? s.serviert,
        nach: s.nach.map((id) => ersatz.get(id)?.waermt ?? id),
      })),
    },
  };
}

/**
 * Schon getan: Der Schritt steht, wo er war, und braucht weder Hände noch Gerät. Läuft er noch, bindet er beides weiter, und
 * der Griff am Ende kommt vielleicht erst. Für sein Ergebnis gilt weiter, wie lange es warten darf, gezählt nach der Reserve
 * (`reserve`); beginnen darf der nächste Schritt schon vorher.
 * @param {{zeilen: Array<object>, laeuft?: boolean}} was - siehe planeAblauf
 */
function setzeGetan(s, { zeilen, laeuft = false }) {
  const { von, bis, puffer = 0 } = zeilen.find(({ art }) => art === 'abschnitt');
  Object.assign(s, {
    getan: zeilen,
    fest: von,
    minuten: bis - von,
    reserve: puffer,
    person: s.person && laeuft,
    unterbrechbar: s.unterbrechbar && laeuft,
    griffe: laeuft && !zeilen.some(({ art, wann, aufwaermen }) => art === 'griff' && wann === 'ende' && !aufwaermen) ? s.griffe.filter(({ art }) => art === 'ende') : [],
    geraetFrei: !laeuft || zeilen.some(({ ersatz }) => ersatz === 'folie'),
    folieMoeglich: false,
  });
}

/**
 * Muss das Gerät erst heiß werden? `heiztSeit`: Es heizt schon so lange. `nochHeiss`: In dieser Zeit ist es das noch von etwas
 * Getanem. Beides steht am Schritt selbst, damit es auch gilt, wenn nur ein Teil des Menüs gerechnet wird (begruendung.js).
 */
function setzeWaerme(abschnitte, heizt, fruehestens, regeln) {
  for (const s of abschnitte.filter(({ vorheizen }) => vorheizen !== null)) {
    const passt = (x) => x.geraet === s.geraet && (s.davor.has(x.id) || vertragenSich(x, s, regeln));
    s.heiztSeit = Math.min(Infinity, ...heizt.filter(passt).map(({ von }) => von));
    s.nochHeiss = abschnitte.filter((x) => x.getan && x.vorheizen !== null && passt(x))
      .map((x) => ({ ab: x.fest + 1, bis: x.fest + x.minuten + s.vorheizen }))
      .filter(({ bis }) => bis >= fruehestens);
  }
}

/** Was von Hand auf einem späteren Tag liegt oder bis dahin läuft, gilt vor „Tage vorher“, auch für alles, was darauf aufbaut. */
function loeseVomVortag(abschnitte) {
  const danach = werBraucht(abschnitte);
  for (const { id, fest, minuten } of abschnitte.filter((s) => Number.isFinite(s.fest))) {
    const dabei = new Set([abschnitte.find((s) => s.id === id)]);
    for (const s of dabei) {
      if (s.spaetestens !== null && fest + minuten > s.spaetestens) s.spaetestens = null;
      danach.get(s.id).forEach((x) => dabei.add(x));
    }
  }
}

/**
 * @param {{gaenge: Array<object>, verlinkt?: Array<object>, fruehestens?: number, fest?: Array<object>, dauern?: Array<object>,
 *   getan?: Array<object>, heizt?: Array<object>, ereignisse?: Array<object>}} eingabe - siehe planeAblauf
 * @param {object} regeln - vollständige Regeln (regelnMit)
 * @param {{aufwaermen?: ('immer'|'warm'|'offen'|function(object): string)}} [optionen] - siehe planeAufwaermen
 * @returns {{abschnitte: Array<object>, folgen: Array<object>, gerichte: Array<{gang: ?string, daten: object}>, nacht: Array, tisch: Array,
 *   fruehestens: number, kannKaltWerden: boolean, vorarbeitBis: ?number}|{fehler: string}} `folgen`: siehe setzeBezuege; `gerichte` samt
 *   verlinkten Rezepten, dort ist `gang` null; `kannKaltWerden`: Es gibt etwas, das vielleicht aufgewärmt werden muss;
 *   `vorarbeitBis`: Bis dahin soll alles vorbereitet sein (`vorarbeitFertigMinuten`), null ohne diesen Wunsch
 */
export function baueModell({ gaenge, verlinkt = [], fruehestens, fest = [], dauern = [], getan = [], heizt = [], ereignisse = [] }, regeln, { aufwaermen = 'immer' } = {}) {
  const fehler = eingabeFehler(gaenge, verlinkt);
  if (fehler) return fehler;
  const gerichte = gaenge.flatMap((gang, g) => (gang.gerichte || []).map((daten, r) => (
    { gang, daten, nr: `${g}.${r}`, rezepte: brauchtRezepte(daten, verlinkt) })));
  // Ein verlinktes Rezept wird einmal gekocht, auch wenn mehrere Gerichte es brauchen.
  const eigene = verlinkt
    .map((daten, i) => ({ gang: { id: null, beginn: null }, daten, nr: `v.${i}` }))
    .filter(({ daten }) => gerichte.some(({ rezepte }) => rezepte.has(daten.id)));
  const eigeneDauer = new Map(dauern.map((x) => [schluessel(x), x.minuten]));
  const abschnitte = [...gerichte, ...eigene].flatMap(({ gang, daten, nr }) => gerichtAbschnitte(gang, daten, nr, regeln, eigeneDauer));
  const ergebnisse = new Map(eigene.map(({ daten, nr }) => [daten.id, abschnitte.filter((s) => s.gerichtNr === nr && s.ergebnis).map((s) => s.id)]));
  // Nur `nach`, nicht `davor`: Einen Wechsel der Ofentemperatur zwischen zwei Rezepten gibt keines von beiden vor.
  for (const s of abschnitte) s.nach = [...s.nach, ...s.rezepte.flatMap((id) => ergebnisse.get(id) || [])];
  // Gibt es den Abschnitt nicht mehr (Rezept geändert), fällt die Festlegung weg.
  const setze = (x, wie) => {
    const s = abschnitte.find((y) => y.gang === x.gang && y.gericht === x.gericht && y.abschnitt === x.abschnitt);
    if (s) wie(s);
  };
  for (const x of fest) setze(x, (s) => { s.fest = x.von; });
  for (const x of getan) setze(x, (s) => setzeGetan(s, x));
  const letzterGang = Math.max(...gaenge.map(({ beginn }) => beginn));
  loeseVomVortag(abschnitte);
  setzeFristen(abschnitte, regeln, letzterGang);
  const kannKaltWerden = planeAufwaermen(abschnitte, regeln, aufwaermen);
  abschnitte.push(...ereignisse.flatMap((ereignis) => ereignisAbschnitte(ereignis, letzterGang)));
  const { fehler: ohneZiel, ereignis: ohneZielWer, folgen } = setzeBezuege(abschnitte, gaenge, ereignisse, regeln);
  if (ohneZiel) return { fehler: ohneZiel, ereignis: ohneZielWer };

  const dauer = ({ abschnitte: profil }) => profil.reduce((summe, abschnitt) => summe + abschnitt.minuten, 0);
  const laengstes = Math.max(...gerichte.map(({ daten, rezepte }) =>
    verlinkt.filter(({ id }) => rezepte.has(id)).reduce((summe, rezept) => summe + dauer(rezept), dauer(daten))));
  const serviert = new Set(gaenge.map((gang) => gang.beginn));
  const erstes = Math.min(...serviert);
  const vorlauf = erstes - 2 * laengstes - VORLAUF_TAGE * TAG;
  const ab = Number.isFinite(fruehestens) ? Math.max(vorlauf, Math.ceil(fruehestens)) : vorlauf;
  setzeWaerme(abschnitte, heizt, ab, regeln);
  return {
    abschnitte,
    folgen,
    gerichte: [...gerichte, ...eigene].map(({ gang, daten }) => ({ gang: gang.id, daten })),
    nacht: nachtZeiten(regeln, ab),
    tisch: tischZeiten(gaenge, regeln),
    fruehestens: ab,
    kannKaltWerden,
    vorarbeitBis: regeln.vorarbeitFertigMinuten > 0 && serviert.size > 1 && abschnitte.some(istVorarbeit) ? erstes - regeln.vorarbeitFertigMinuten : null,
  };
}
