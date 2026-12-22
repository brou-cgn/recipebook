/**
 * Der zweite, unabhängige Blick auf einen Plan. Er kennt nur die Gänge, die Profile, die Regeln und die fertigen
 * Zeilen und rechnet daraus alles neu; modell.js und suche.js benutzt er mit Absicht nicht. Der Planer gibt
 * keinen Plan heraus, an dem der Prüfer etwas findet.
 */
import { minutenFuerPortionen } from '../ablaufprofil/schema';
import { rohIstDrin, sicherheitsGrenzen } from '../ablaufprofil/sicherheit';
import { EIN_GRIFF_BIS_MINUTEN, GRIFF_VORGABE, regelnMit } from './regeln';

const ueberlappt = (a, b) => a.von < b.bis && b.von < a.bis;
const summe = (liste, wert) => liste.reduce((zahl, eintrag) => zahl + wert(eintrag), 0);

/** Alles, was in einem Moment gleichzeitig läuft; geprüft wird jeder Moment, in dem etwas beginnt. */
const momente = (eintraege) => eintraege.map((x) => eintraege.filter((y) => y.von <= x.von && x.von < y.bis));

/**
 * @param {{gaenge: Array, verlinkt?: Array, regeln?: object, fruehestens?: number, zeilen: Array, hinweise?: Array}} plan
 * @returns {Array<{regel: string, gang?: string, gericht?: string, abschnitt?: string}>} Verstöße, leer = gültig
 */
export function pruefePlan({ gaenge, verlinkt = [], regeln: abweichend, fruehestens, zeilen, hinweise = [] }) {
  const regeln = regelnMit(abweichend);
  const verstoesse = [];
  const melde = (regel, x = {}) => verstoesse.push({ regel, gang: x.gang, gericht: x.gericht, abschnitt: x.abschnitt });
  const gemeldet = (art, x) => hinweise.some((h) => h.art === art && h.gang === x.gang && h.gericht === x.gericht && h.abschnitt === x.abschnitt);

  // --- Jede Zeile gehört zu einem Abschnitt aus einem Profil ---
  const soll = [];
  const verlange = (gericht, gang, beginn) => {
    const grenzen = sicherheitsGrenzen(gericht.abschnitte);
    const roh = rohIstDrin(gericht.abschnitte);
    for (const profil of gericht.abschnitte) soll.push({ gang, gericht: gericht.id, abschnitt: profil.id, profil, gerichtDaten: gericht, beginn, grenze: grenzen[profil.id], roh: roh[profil.id] });
  };
  for (const gang of gaenge) for (const gericht of gang.gerichte || []) verlange(gericht, gang.id, gang.beginn);
  // Verlinkte Rezepte: jedes genau einmal, sobald ein Abschnitt es nennt. Die Liste wächst dabei weiter.
  const imPlan = new Set();
  for (const x of soll) {
    for (const id of x.profil.rezepte || []) {
      const rezept = verlinkt.find((y) => y.id === id);
      if (!rezept || imPlan.has(id)) continue;
      imPlan.add(id);
      verlange(rezept, null, null);
    }
  }
  const gleich = (a, b) => a.gang === b.gang && a.gericht === b.gericht && a.abschnitt === b.abschnitt;
  const eigene = (art, x) => zeilen.filter((zeile) => zeile.art === art && gleich(zeile, x));
  for (const zeile of zeilen) {
    if (!soll.some((x) => gleich(x, zeile))) melde('unbekannt', zeile);
    if (!Number.isInteger(zeile.von) || !Number.isInteger(zeile.bis) || zeile.bis <= zeile.von) melde('zeit', zeile);
  }
  for (const x of soll) {
    const treffer = eigene('abschnitt', x);
    if (treffer.length !== 1) melde('vollstaendig', x);
    x.zeile = treffer[0];
    // Der Puffer gehört zur Arbeit: Bis dahin ist nichts anderes dran.
    const puffer = treffer[0]?.puffer ?? 0;
    if (!Number.isInteger(puffer) || puffer < 0 || (puffer > 0 && !x.profil.haende)) melde('puffer', x);
    x.frei = treffer[0]?.bis + puffer;
  }
  if (verstoesse.length > 0) return verstoesse;

  const vorige = (x) => x.profil.nach.map((id) => soll.find((y) => gleich(y, { ...x, abschnitt: id })));
  const bindet = (x) => x.profil.haende || x.profil.betreuung === 'dauernd';
  const griffZeilen = zeilen.filter((zeile) => zeile.art === 'griff');
  // Vorher zubereitet darf länger warten, aber nur kalt gestellt und nur, was das Profil als `vorab` kennt.
  const kuehlbar = (x) => Boolean((x.gerichtDaten.vorher || x.gerichtDaten.vortag) && x.profil.vorab);
  const darfWarten = (x) => (kuehlbar(x) ? Math.max(x.profil.wartetHoechstens, x.roh ? regeln.vorherRohMinuten : regeln.vorherMinuten) : x.profil.wartetHoechstens);

  // --- Dauer, Reihenfolge, Warten, Servieren ---
  for (const x of soll) {
    const { von, bis } = x.zeile;
    const minuten = minutenFuerPortionen(x.profil, x.gerichtDaten.portionen, x.gerichtDaten.portionenBasis);
    const unterbrochen = griffZeilen.filter((griff) => griff.unterbricht && gleich(griff.unterbricht, x)).length;
    if (bis - von !== minuten + unterbrochen * regeln.griffMinuten) melde('dauer', x);
    if (Number.isFinite(fruehestens) && von < fruehestens) melde('vorlauf', x);

    let spaeter = soll.filter((y) => y.gang === x.gang && y.gericht === x.gericht && y.profil.nach.includes(x.abschnitt));
    // Das Ergebnis eines verlinkten Rezepts braucht jeder Abschnitt, der es nennt.
    if (spaeter.length === 0 && x.gang === null) spaeter = soll.filter((y) => y.profil.rezepte?.includes(x.gericht));
    if (spaeter.some((y) => y.zeile.von < x.frei)) melde('reihenfolge', x);
    if (x.gerichtDaten.vortag && x.profil.vorab && x.frei > regeln.nachtBis) melde('vortag', x);
    if (spaeter.length === 0 && x.frei > x.beginn) melde('servieren', x);
    const gewartet = Math.max(...(spaeter.length > 0 ? spaeter.map((y) => y.zeile.von) : [x.beginn])) - bis;
    // Den Puffer wartet nur, wer schneller fertig ist; die Lebensmittelsicherheit rechnet ihn trotzdem mit.
    const erlaubt = darfWarten(x);
    const ohnePuffer = gewartet - (x.frei - bis);
    if (gewartet > erlaubt) {
      const sicher = x.grenze === null || gewartet <= x.grenze;
      const zuLange = ohnePuffer > erlaubt + regeln.warteToleranzMinuten;
      if (zuLange || !sicher || (ohnePuffer > erlaubt && !gemeldet('warten', x))) melde('warten', x);
    } else if (ohnePuffer > x.profil.wartetHoechstens && !gemeldet('kalt_stellen', x)) melde('warten', x);

    const { ersatz } = x.zeile;
    if (ersatz && (ersatz !== 'folie' || x.profil.geraet !== 'ofen' || x.profil.grad !== null || !gemeldet('folie', x))) melde('ersatz', x);
  }

  // --- Griffe: genau die nötigen, genau am Anfang und am Ende ---
  const griffName = (x, wann) => (bindet(x) || !(regeln.griffMinuten > 0) ? null : x.profil[wann === 'start' ? 'griffStart' : 'griffEnde'] || GRIFF_VORGABE[x.profil.geraet][wann]);
  const hatEnde = (x) => Boolean(griffName(x, 'ende')) && (!griffName(x, 'start') || x.profil.minuten >= 2 * regeln.griffMinuten);
  const mitVorigemGriff = (x) => vorige(x).length > 0 && vorige(x).every((y) =>
    ['ofen', 'herd', 'grill', 'pizzaofen'].includes(y.profil.geraet) && darfWarten(y) <= EIN_GRIFF_BIS_MINUTEN && hatEnde(y));
  for (const x of soll) {
    const noetig = [];
    if (griffName(x, 'start') && !mitVorigemGriff(x)) noetig.push({ griff: griffName(x, 'start'), von: x.zeile.von });
    if (hatEnde(x)) noetig.push({ griff: griffName(x, 'ende'), von: x.zeile.bis - regeln.griffMinuten });
    const da = eigene('griff', x);
    const passt = da.length === noetig.length && noetig.every((n) =>
      da.some((g) => g.griff === n.griff && g.von === n.von && g.bis === n.von + regeln.griffMinuten));
    if (!passt) melde('griff', x);
  }

  // --- Hände ---
  const arbeiten = soll.filter(bindet).map((x) => ({ ...x.zeile, minuten: minutenFuerPortionen(x.profil, x.gerichtDaten.portionen, x.gerichtDaten.portionenBasis), unterbrechbar: x.profil.haende }));
  for (const griff of griffZeilen) {
    if (!griff.unterbricht) continue;
    const arbeit = arbeiten.find((x) => gleich(x, griff.unterbricht));
    if (!arbeit?.unterbrechbar || griff.von <= arbeit.von || griff.bis >= arbeit.bis) melde('griff', griff);
    if (griffZeilen.some((g) => g !== griff && g.unterbricht && gleich(g.unterbricht, griff.unterbricht) && ueberlappt(g, griff))) melde('haende', griff);
  }
  for (const da of momente([...arbeiten, ...griffZeilen.filter((griff) => !griff.unterbricht)])) {
    if (da.length > regeln.personen) melde('haende', da[0]);
  }
  // Im Puffer darf ein kurzer Griff liegen, aber keine andere Arbeit beginnen.
  const mitPuffer = soll.filter(bindet).map((x) => ({ ...x.zeile, bis: x.frei }));
  for (const da of momente(mitPuffer)) if (da.length > regeln.personen) melde('puffer', da[0]);

  // --- Nacht und Tisch ---
  const handgriffe = [...arbeiten, ...griffZeilen.map((griff) => ({ ...griff, minuten: regeln.griffMinuten }))];
  const vorheizen = zeilen.filter((zeile) => zeile.art === 'vorheizen');
  const nachts = (minute) => {
    if (minute >= regeln.nachtBis) return false; // ab dem Morgen des Tages gilt keine Nachtruhe mehr
    const uhr = ((minute % 1440) + 1440) % 1440;
    return regeln.nachtVon > regeln.nachtBis ? uhr >= regeln.nachtVon || uhr < regeln.nachtBis : uhr >= regeln.nachtVon && uhr < regeln.nachtBis;
  };
  for (const x of handgriffe) {
    let stoert = false;
    for (let minute = x.von; minute < x.bis + (x.puffer ?? 0) && !stoert; minute += 1) stoert = nachts(minute);
    if (stoert) melde('nacht', x);
  }
  for (const x of vorheizen) if (nachts(x.von)) melde('nacht', x);
  for (const gang of gaenge) {
    const fenster = { von: gang.beginn, bis: gang.beginn + (gang.tischMinuten ?? regeln.tischMinuten[gang.art] ?? regeln.tischMinuten.sonst) };
    const weg = handgriffe.filter((x) => ueberlappt(x, fenster)).sort((a, b) => a.von - b.von);
    let abwesenheit = [];
    for (const x of weg) {
      const zurueck = Math.max(...abwesenheit.map((y) => y.bis));
      if (abwesenheit.length > 0 && x.von - zurueck >= regeln.tischPauseMinuten) abwesenheit = [];
      abwesenheit.push(x);
      if (summe(abwesenheit, (y) => y.minuten) > regeln.tischHaendeMinuten) melde('tisch', x);
    }
  }

  // --- Herd, Grill und Pizzaofen: nur Platz und Vorheizen, eine Temperatur kennt das Profil dort nicht ---
  for (const [geraet, platz, heizen] of [
    ['herd', regeln.herdplatten, 0],
    ['grill', regeln.grillPlaetze, regeln.grillVorheizMinuten],
    ['pizzaofen', regeln.pizzaofenPlaetze, regeln.pizzaofenVorheizMinuten],
  ]) {
    const drauf = soll.filter((x) => x.profil.geraet === geraet).map((x) => x.zeile);
    for (const da of momente(drauf)) if (da.length > platz) melde(geraet, da[0]);
    for (const a of heizen > 0 ? drauf : []) {
      const nochHeiss = drauf.some((b) => b.von < a.von && a.von - b.bis <= heizen);
      const vorgeheizt = vorheizen.some((x) => x.geraet === geraet && x.bis === a.von && x.bis - x.von === heizen);
      if (!nochHeiss && !vorgeheizt) melde('vorheizen', a);
    }
  }

  // --- Ofen ---
  const imOfen = soll.filter((x) => x.profil.geraet === 'ofen' && !x.zeile.ersatz)
    .map((x) => ({ ...x.zeile, grad: x.profil.grad, heizart: x.profil.heizart, soll: x }));
  for (const da of momente(imOfen)) if (da.length > regeln.ofenEbenen) melde('ofen', da[0]);
  const vertragen = (a, b) => {
    if (a.grad === null || b.grad === null) return a.grad === b.grad;
    return a.heizart === b.heizart && a.heizart !== 'grill' && Math.abs(a.grad - b.grad) <= regeln.ofenToleranzGrad;
  };
  const selbesGericht = (a, b) => {
    const davor = (x) => vorige(x).some((y) => gleich(y, a) || davor(y));
    return davor(b.soll);
  };
  for (const a of imOfen) {
    for (const b of imOfen) {
      if (a === b || vertragen(a, b)) continue;
      if (ueberlappt(a, b)) melde('ofen', a);
      else if (a.bis <= b.von) {
        let luecke = b.grad === null ? regeln.ofenLuftMinuten : regeln.ofenLuftMinuten + regeln.vorheizMinuten;
        if (selbesGericht(a, b)) luecke = 0;
        if (a.grad === null) luecke = regeln.vorheizMinuten;
        if (b.von - a.bis < luecke) melde('ofen', b);
      }
    }
    if (a.grad === null) continue;
    // Beim Einschieben muss der Ofen heiß sein: vorgeheizt, noch an, oder das Rezept wechselt selbst die Temperatur.
    const nochAn = imOfen.some((b) => b.grad !== null && b.von < a.von && a.von - b.bis <= regeln.vorheizMinuten &&
      (vertragen(a, b) || selbesGericht(b, a)));
    const vorgeheizt = vorheizen.some((x) => x.geraet === 'ofen' && x.bis === a.von && x.bis - x.von === regeln.vorheizMinuten &&
      x.heizart === a.heizart && Math.abs(x.grad - a.grad) <= regeln.ofenToleranzGrad);
    if (regeln.vorheizMinuten > 0 && !nochAn && !vorgeheizt) melde('vorheizen', a);
  }
  for (const x of vorheizen) {
    if (Number.isFinite(fruehestens) && x.von < fruehestens) melde('vorlauf', x);
    if (soll.find((y) => gleich(y, x)).profil.geraet !== x.geraet) melde('vorheizen', x);
    if (x.geraet === 'ofen' && imOfen.some((b) => ueberlappt(b, x) && !vertragen(b, x))) melde('vorheizen', x);
  }
  return verstoesse;
}
