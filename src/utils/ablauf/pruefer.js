/**
 * Der zweite, unabhängige Blick auf einen Plan. Er kennt nur die Gänge, die Profile, die Regeln und die fertigen
 * Zeilen und rechnet daraus alles neu; modell.js und suche.js benutzt er mit Absicht nicht. Der Planer gibt
 * keinen Plan heraus, an dem der Prüfer etwas findet.
 */
import { HEISSE_GERAETE, minutenFuerPortionen } from '../ablaufprofil/schema';
import { roheGruppen, rohIstDrin, SICHERHEIT, sicherheitsGrenzen } from '../ablaufprofil/sicherheit';
import { abendVorher, EIN_GRIFF_BIS_MINUTEN, GRIFF_VORGABE, haeltTrocken, istVorab, istSchneiden, istVorarbeit, regelnMit, stufeVon, tageVorher, tagVon, wartetGekuehlt } from './regeln';

const ueberlappt = (a, b) => a.von < b.bis && b.von < a.bis;
const summe = (liste, wert) => liste.reduce((zahl, eintrag) => zahl + wert(eintrag), 0);

/** Alles, was in einem Moment gleichzeitig läuft; geprüft wird jeder Moment, in dem etwas beginnt. */
const momente = (eintraege) => eintraege.map((x) => eintraege.filter((y) => y.von <= x.von && x.von < y.bis));

/**
 * @param {{gaenge: Array, verlinkt?: Array, regeln?: object, fruehestens?: number, fest?: Array, dauern?: Array, getan?: Array,
 *   heizt?: Array, ereignisse?: Array, lockerVor?: number, zeilen: Array, hinweise?: Array}} plan - `fest`, `dauern`, `getan`,
 *   `heizt` und `ereignisse` wie bei planeAblauf, `lockerVor` wie bei aendereAblauf
 * @returns {Array<{regel: string, gang?: string, gericht?: string, abschnitt?: string, ereignis?: string}>} Verstöße, leer = gültig
 */
export function pruefePlan({ gaenge, verlinkt = [], regeln: abweichend, fruehestens, fest = [], dauern = [], getan = [], heizt = [], ereignisse = [], lockerVor: ausnahmeVor, zeilen: alleZeilen, hinweise = [] }) {
  const regeln = regelnMit(abweichend);
  const lockerVor = ausnahmeVor ?? -Infinity;
  const verstoesse = [];
  const melde = (regel, x = {}) => verstoesse.push({ regel, gang: x.gang, gericht: x.gericht, abschnitt: x.abschnitt, ...(x.ereignis ? { ereignis: x.ereignis } : {}) });
  const ereignisZeilen = alleZeilen.filter((zeile) => zeile.art === 'ereignis');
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
  /** So lange dauert der Schritt: wie es jemand für diesen Abend gesetzt hat, sonst laut Profil */
  const minutenVon = (x) => dauern.find((d) => gleich(d, x))?.minuten ?? minutenFuerPortionen(x.profil, x.gerichtDaten.portionen, x.gerichtDaten.portionenBasis);
  // --- Schon Getanes steht Zeile für Zeile da wie vorher. Alle anderen Zeilen sind neu, für sie gelten alle Regeln ---
  const wortlaut = (zeile) => JSON.stringify(zeile);
  const alteZeilen = new Set();
  for (const x of soll) {
    x.getan = getan.find((g) => gleich(g, x));
    for (const zeile of x.getan?.zeilen ?? []) {
      alteZeilen.add(wortlaut(zeile));
      if (!gleich(zeile, x) || alleZeilen.filter((y) => wortlaut(y) === wortlaut(zeile)).length !== 1) melde('getan', x);
    }
  }
  const zeilen = alleZeilen.filter((zeile) => zeile.art !== 'ereignis' && !alteZeilen.has(wortlaut(zeile)));
  const eigene = (art, x) => zeilen.filter((zeile) => zeile.art === art && gleich(zeile, x));
  for (const zeile of zeilen) {
    if (!soll.some((x) => gleich(x, zeile))) melde('unbekannt', zeile);
    if (!Number.isInteger(zeile.von) || !Number.isInteger(zeile.bis) || zeile.bis <= zeile.von) melde('zeit', zeile);
  }
  for (const x of soll) {
    const treffer = [...eigene('abschnitt', x), ...(x.getan?.zeilen ?? []).filter((zeile) => zeile.art === 'abschnitt')];
    if (treffer.length !== 1) melde('vollstaendig', x);
    x.zeile = treffer[0];
    // Der Puffer gehört zur Arbeit: Bis dahin ist nichts anderes dran.
    const puffer = treffer[0]?.puffer ?? 0;
    if (!Number.isInteger(puffer) || puffer < 0 || (puffer > 0 && !x.profil.haende)) melde('puffer', x);
    x.wartetAb = treffer[0]?.bis + puffer;
    // Was getan ist, braucht keine Reserve mehr.
    x.frei = x.getan ? treffer[0]?.bis : x.wartetAb;
  }
  // --- Von Hand Festgelegtes und eigene Ereignisse: jedes einmal und genau dann, wann es stehen soll ---
  const vonHand = soll.filter((x) => fest.some((f) => gleich(f, x)));
  for (const x of vonHand) if (x.zeile && x.zeile.von !== fest.find((f) => gleich(f, x)).von) melde('fest', x);
  const unterbricht = (griff, id) => griff.unterbricht?.ereignis === id;
  for (const zeile of ereignisZeilen) if (!ereignisse.some(({ id }) => id === zeile.ereignis)) melde('unbekannt', zeile);
  // Ohne Uhrzeit liegt es am Tag des Essens, außer es hängt an etwas, das selbst am Vortag liegen kann
  const wieSeinBezug = (bezug) => Boolean(bezug?.ereignis || bezug?.gericht || bezug?.kochbeginn) || Number.isFinite(bezug?.minute);
  for (const { id, minuten, personen = 1, von = null, bis = null, unterbrechbar, bezug } of ereignisse) {
    const da = ereignisZeilen.filter((zeile) => zeile.ereignis === id);
    const griffe = zeilen.filter((zeile) => unterbricht(zeile, id));
    const passt = da.length === 1 && Number.isInteger(da[0].von) && da[0].personen === personen
      && da[0].bis - da[0].von === minuten + griffe.length * regeln.griffMinuten
      && (von === null ? da[0].bis <= (bis ?? Infinity) && (da[0].von >= 0 || (bis !== null && bis <= 0) || wieSeinBezug(bezug)) : da[0].von === von)
      && (griffe.length === 0 || (unterbrechbar && personen === 1));
    if (!passt) melde('ereignis', { ereignis: id });
  }
  // --- Hängt eine Aufgabe an etwas, ist sie davor fertig oder beginnt erst danach. Warten zwei aufeinander, stimmt der Plan nie ---
  const amTischBis = (gang) => gang.beginn + (gang.tischMinuten ?? regeln.tischMinuten[gang.art] ?? regeln.tischMinuten.sonst);
  const woran = ({ minute, kochbeginn, ereignis, gericht, abschnitt, gang: gangId }) => {
    if (minute !== undefined) return [minute, minute];
    // Nach den Vorbereitungen und vor den letzten Schritten zu liegen ist nur ein Wunsch; fertig sein muss sie, bevor zum ersten Mal serviert wird
    if (kochbeginn) return [Math.min(...gaenge.map(({ beginn }) => beginn)), Infinity];
    if (ereignis) return ereignisZeilen.filter((zeile) => zeile.ereignis === ereignis).flatMap(({ von, bis }) => [von, bis]);
    if (gericht) return soll.filter((x) => x.zeile && gleich(x, { gang: gangId, gericht, abschnitt })).flatMap((x) => [x.zeile.von, x.frei]);
    return gaenge.filter(({ id }) => id === gangId).flatMap((gang) => [gang.beginn, amTischBis(gang)]);
  };
  for (const x of ereignisse.filter(({ bezug }) => bezug)) {
    const { lage } = x.bezug;
    const [beginnt, endet] = woran(x.bezug);
    const zeile = ereignisZeilen.find(({ ereignis }) => ereignis === x.id);
    const richtig = zeile && ((lage === 'vor' && zeile.bis <= beginnt) || (lage === 'nach' && zeile.von >= endet));
    const weg = [x.id];
    for (let y = x; y?.bezug?.ereignis && weg.length <= ereignisse.length;) {
      const naechste = y.bezug.ereignis;
      y = ereignisse.find(({ id }) => id === naechste);
      weg.push(naechste);
    }
    if (!richtig || new Set(weg).size !== weg.length) melde('bezug', { ereignis: x.id });
  }
  if (verstoesse.length > 0) return verstoesse;

  const vorige = (x) => x.profil.nach.map((id) => soll.find((y) => gleich(y, { ...x, abschnitt: id })));
  const bindet = (x) => x.profil.haende || x.profil.betreuung === 'dauernd';
  /** Was getan ist, braucht weder Hände noch Gerät, außer es läuft noch. */
  const beschaeftigt = soll.filter((x) => !x.getan || x.getan.laeuft);
  const griffZeilen = zeilen.filter((zeile) => zeile.art === 'griff');
  // Vorher zubereitet darf länger warten, aber nur kalt gestellt und nur, was laut Profil bis zum nächsten Tag hält.
  const vorgekocht = (x) => Boolean((x.gerichtDaten.vorher || x.gerichtDaten.vortag) && istVorab(x.profil));
  const ungekuehlteStufe = (x) => ['sofort', 'kurz'].includes(stufeVon(x.profil));
  const darfWarten = (x) => {
    const stufe = stufeVon(x.profil);
    if (!stufe) return vorgekocht(x) ? Math.max(x.profil.wartetHoechstens, x.roh ? regeln.vorherRohMinuten : regeln.vorherMinuten) : x.profil.wartetHoechstens;
    const minuten = regeln.stufenMinuten[stufe];
    if (ungekuehlteStufe(x)) return x.grenze === null ? minuten : Math.min(minuten, x.grenze);
    // Abgedeckt bei Raumtemperatur: mit Rohem darin nicht länger als `kurz`
    if (stufe === 'bereit') return Math.min(x.rohes.length > 0 ? regeln.stufenMinuten.kurz : minuten, x.grenze ?? Infinity);
    if (stufe === 'kuehl') return minuten;
    return Math.min(minuten, vorgekocht(x) ? (x.rohes.length > 0 ? regeln.vorherRohMinuten : Infinity) : regeln.selberTagMinuten);
  };
  // Wer das Ergebnis braucht; das eines verlinkten Rezepts braucht jeder Abschnitt, der es nennt.
  for (const x of soll) {
    x.spaeter = soll.filter((y) => y.gang === x.gang && y.gericht === x.gericht && y.profil.nach.includes(x.abschnitt));
    if (x.spaeter.length === 0 && x.gang === null) x.spaeter = soll.filter((y) => y.profil.rezepte?.includes(x.gericht));
  }
  // Rohes auch über verlinkte Rezepte hinweg: Das Tatar steckt in der Suppe.
  const roh = roheGruppen(soll.map((x, i) => ({
    id: String(i), geraet: x.profil.geraet, empfindlich: x.profil.empfindlich, nach: soll.flatMap((y, j) => (y.spaeter.includes(x) ? [String(j)] : [])),
  })));
  soll.forEach((x, i) => { x.rohes = roh[i]; });

  // --- Aufwärmen: nur, was laut Profil heiß weiter muss und gekühlt wartet, und genau so lange wie in den Regeln ---
  const mussHeiss = (x) => x.profil.heissWeiter === true && wartetGekuehlt(x.profil);
  const waermt = zeilen.filter((zeile) => zeile.art === 'aufwaermen');
  for (const z of waermt) {
    const x = soll.find((y) => gleich(y, z));
    if (!mussHeiss(x) || z.von < x.frei || z.bis - z.von !== regeln.aufwaermMinuten) melde('aufwaermen', z);
    if (Number.isFinite(fruehestens) && z.von < fruehestens) melde('vorlauf', z);
  }
  /** Ab wann `y` das Ergebnis von `x` braucht; ohne `y` wird es serviert */
  const braucht = (x, y) => (y ? y.zeile.von : x.beginn);
  /** Steht der nächste Abschnitt selbst auf einem Gerät, wird es dort heiß. */
  const brauchtHeiss = (x, y) => mussHeiss(x) && (!y || y.profil.geraet === 'keins');
  const gewaermtFuer = (x, y) => (brauchtHeiss(x, y)
    ? waermt.find((z) => gleich(z, x) && z.bis <= braucht(x, y) && braucht(x, y) - z.bis <= regeln.stufenMinuten.kurz)
    : undefined);

  // --- Wartestufen: kalt stellen, abdecken, aufwärmen und die Fristen über mehrere Abschnitte ---
  /** Alles Warten von `x` bis zum Servieren oder bis etwas beginnt, das vorgekocht wird; der längste Weg zählt. */
  const wartenBisServieren = (x) => (x.spaeter.length === 0
    ? x.beginn - x.zeile.bis
    : Math.max(...x.spaeter.map((y) => y.zeile.von - x.zeile.bis + (vorgekocht(y) ? 0 : wartenBisServieren(y)))));
  /** Bis wann Rohes in `x` steht: bis zum Servieren; rohes Hack auch, bis es gart. */
  const rohBis = (x, hack = x.rohes.includes('hackfleisch')) => (x.spaeter.length === 0 ? x.beginn : Math.max(...x.spaeter.map((y) => {
    if (!HEISSE_GERAETE.includes(y.profil.geraet)) return rohBis(y, hack);
    return hack ? y.zeile.von : -Infinity;
  })));
  // --- Tage vorher dran: Handarbeit ist dort fertig, was allein läuft, hat begonnen. Was von Hand später liegt oder so lange läuft,
  // geht vor, auch für alles, was darauf aufbaut ---
  const steht = soll.filter((x) => x.getan || vonHand.includes(x));
  const bautAuf = (x, y) => x === y || y.spaeter.some((z) => bautAuf(x, z));
  const zuSpaetVorbereitet = (x) => {
    const tage = tageVorher(x.gerichtDaten, x.profil);
    if (tage === null) return false;
    const spaetestens = abendVorher(regeln, tage);
    // Von einem Schritt, der allein läuft, zählt der Beginn, verglichen mit dem Ende also um seine Dauer später
    const bis = bindet(x) ? spaetestens : spaetestens + minutenVon(x);
    return (bindet(x) ? x.frei : x.zeile.von) > spaetestens && !steht.some((y) => y.zeile.bis > bis && bautAuf(x, y));
  };
  // --- Was gekühlt wartet, tut das auch über mehrere Schritte zusammen nicht zu lange, bis es (noch einmal) gart: Rohes nicht länger als
  // vorher Zubereitetes mit Rohem, Vorgekochtes höchstens so, als hätte jemand am Morgen des Vortags damit begonnen ---
  const wartenBisGegart = (x) => (x.spaeter.length === 0
    ? x.beginn - x.zeile.bis
    : Math.max(...x.spaeter.map((y) => y.zeile.von - x.zeile.bis + (HEISSE_GERAETE.includes(y.profil.geraet) ? 0 : wartenBisGegart(y)))));
  const vomVortagMorgen = Math.max(...gaenge.map(({ beginn }) => beginn)) - (regeln.nachtBis - 1440);
  const wartetZuLange = (x) => {
    const istRoh = x.rohes.length > 0;
    if (!istRoh && (!vorgekocht(x) || haeltTrocken(x.profil))) return false;
    return wartenBisGegart(x) > Math.max(darfWarten(x), ...(istRoh ? [regeln.vorherRohMinuten] : [regeln.vorherMinuten, vomVortagMorgen]));
  };
  function pruefeStufe(x, gewartet, ohnePuffer) {
    if (!ungekuehlteStufe(x)) {
      if (gewartet > darfWarten(x)) melde('warten', x);
      if (!vorgekocht(x) && wartenBisServieren(x) > regeln.selberTagMinuten) melde('selber_tag', x);
    }
    if (x.rohes.some((gruppe) => gruppe !== 'ei') && rohBis(x) - x.zeile.von > regeln.rohMinuten) melde('roh', x);
    // Aus dem Kühlschrank holt es erst, wer es braucht.
    const kaltAb = x.rohes.length > 0 ? 0 : regeln.stufenMinuten.kurz;
    if (wartetGekuehlt(x.profil) && x.profil.geraet !== 'kuehlschrank' && ohnePuffer > kaltAb && !gemeldet('kalt_stellen', x)) melde('kalt_stellen', x);
    if (stufeVon(x.profil) === 'bereit' && ohnePuffer > regeln.stufenMinuten.kurz && !gemeldet('abdecken', x)) melde('abdecken', x);
    if (!(regeln.aufwaermMinuten > 0)) return;
    for (const y of x.spaeter.length > 0 ? x.spaeter : [null]) {
      if (!y?.getan && brauchtHeiss(x, y) && braucht(x, y) - x.wartetAb > regeln.stufenMinuten.kurz && !gewaermtFuer(x, y)) melde('aufwaermen', x);
    }
  }

  // --- Dauer, Reihenfolge, Warten, Servieren ---
  for (const x of soll) {
    const { von, bis } = x.zeile;
    const minuten = minutenVon(x);
    const unterbrochen = griffZeilen.filter((griff) => griff.unterbricht && gleich(griff.unterbricht, x)).length;
    if (!x.getan && bis - von !== minuten + unterbrochen * regeln.griffMinuten) melde('dauer', x);
    if (!x.getan && [fruehestens, x.gerichtDaten.vorher].some((ab) => Number.isFinite(ab) && von < ab)) melde('vorlauf', x);

    const { spaeter } = x;
    if (spaeter.some((y) => y.zeile.von < x.frei)) melde('reihenfolge', x);
    if (zuSpaetVorbereitet(x)) melde('vortag', x);
    if (wartetZuLange(x)) melde('vorgekocht', x);
    if (spaeter.length === 0 && x.frei > x.beginn) melde('servieren', x);
    // Wird es vorher aufgewärmt, wartet es nur bis dahin.
    const gewartet = Math.max(...(spaeter.length > 0 ? spaeter : [null]).map((y) => gewaermtFuer(x, y)?.von ?? braucht(x, y))) - bis;
    // Den Puffer wartet nur, wer schneller fertig ist; die Lebensmittelsicherheit rechnet ihn trotzdem mit.
    const erlaubt = darfWarten(x);
    const ohnePuffer = gewartet - (x.wartetAb - bis);
    if (gewartet > erlaubt) {
      const sicher = x.grenze === null || gewartet <= x.grenze;
      // Dauert davor etwas länger als geplant, wartet schon Begonnenes notfalls bis an die Grenze für Ungekühltes, mit Hinweis.
      const hoechstens = x.zeile.von < lockerVor ? Math.max(erlaubt, Math.min(x.grenze ?? SICHERHEIT.UNGEKUEHLT, SICHERHEIT.UNGEKUEHLT)) : erlaubt;
      const zuLange = ohnePuffer > hoechstens + regeln.warteToleranzMinuten;
      if (zuLange || !sicher || (ohnePuffer > erlaubt && !gemeldet('warten', x))) melde('warten', x);
    } else if (!stufeVon(x.profil) && ohnePuffer > x.profil.wartetHoechstens && !gemeldet('kalt_stellen', x)) melde('warten', x);
    if (stufeVon(x.profil)) pruefeStufe(x, gewartet, ohnePuffer);

    const { ersatz } = x.zeile;
    if (ersatz && (ersatz !== 'folie' || x.profil.geraet !== 'ofen' || x.profil.grad !== null || !(x.getan || gemeldet('folie', x)))) melde('ersatz', x);
  }

  // --- Vorarbeit: Ein Wunsch, keine Pflicht. Sagt der Plan aber, dass sie vor dem Essen getan ist, muss das stimmen ---
  const vorarbeitBis = Math.min(...gaenge.map((gang) => gang.beginn)) - regeln.vorarbeitFertigMinuten;
  for (const { bis } of hinweise.filter(({ art }) => art === 'vorarbeit_fertig')) {
    if (bis !== vorarbeitBis) melde('vorarbeit');
    for (const x of soll) {
      const erledigt = bindet(x) ? x.frei : x.zeile.von + regeln.griffMinuten;
      if (!stufeVon(x.profil) || (istVorarbeit(x.profil) && erledigt > vorarbeitBis)) melde('vorarbeit', x);
    }
  }

  // --- Schneiden am Stück: auch nur ein Wunsch. Sagt es der Plan, ist die Liste vollständig, die Reihenfolge stimmt, und es
  // liegt so dicht beieinander, wie es heißt ---
  const heiss = (x) => HEISSE_GERAETE.includes(x.profil.geraet);
  const davor = (x) => soll.filter((y) => y.spaeter.includes(x));
  const nurHandarbeitDavor = (x) => davor(x).every((y) => y.getan || (bindet(y) && !heiss(y) && !mussHeiss(y) && nurHandarbeitDavor(y)));
  const wirdHeiss = (x) => mussHeiss(x) || x.spaeter.some((y) => heiss(y) || wirdHeiss(y));
  const klasseVon = (x) => {
    if (x.rohes.some((gruppe) => gruppe !== 'ei')) return 'roh';
    return wirdHeiss(x) ? 'garen' : 'frisch';
  };
  const schneidbar = soll.filter((x) => istSchneiden(x.profil) && istVorarbeit(x.profil) && !x.getan && nurHandarbeitDavor(x));
  const RAENGE = { nach_art: ['frisch', 'garen', 'roh'], rohes_zuletzt: ['roh'] };
  const tageAmStueck = new Set();
  for (const { von, bis, ordnung, schritte = [] } of hinweise.filter(({ art }) => art === 'schneiden')) {
    const dabei = schritte.map((schritt) => schneidbar.find((x) => gleich(x, schritt)));
    if (dabei.length < 2 || new Set(dabei).size !== dabei.length || !dabei.every((x, i) => x && klasseVon(x) === schritte[i].klasse) || tageAmStueck.has(tagVon(von))) {
      melde('schneiden');
      continue;
    }
    tageAmStueck.add(tagVon(von));
    if (von !== Math.min(...dabei.map((x) => x.zeile.von)) || bis !== Math.max(...dabei.map((x) => x.zeile.bis))) melde('schneiden');
    for (const x of schneidbar) if (!dabei.includes(x) && !vonHand.includes(x) && tagVon(x.zeile.von) === tagVon(von)) melde('schneiden', x);
    const dauern = dabei.map((x) => x.frei - x.zeile.von);
    const hoechstens = Math.max(...regeln.schneideStufen.flatMap(({ faktoren }) => faktoren)) * summe(dauern, (x) => x) / regeln.personen;
    if (Math.max(...dabei.map((x) => x.frei)) - von > Math.ceil(Math.max(hoechstens, ...dauern))) melde('schneiden');
    const rang = (x) => RAENGE[ordnung]?.indexOf(klasseVon(x)) ?? 0;
    if (ordnung && (!RAENGE[ordnung] || dabei.some((x) => dabei.some((y) => rang(x) < rang(y) && x.zeile.von > y.zeile.von)))) melde('schneiden');
  }

  // --- Griffe: genau die nötigen, genau am Anfang und am Ende ---
  const griffName = (x, wann) => (bindet(x) || !(regeln.griffMinuten > 0) ? null : x.profil[wann === 'start' ? 'griffStart' : 'griffEnde'] || GRIFF_VORGABE[x.profil.geraet][wann]);
  const hatEnde = (x) => Boolean(griffName(x, 'ende')) && (!griffName(x, 'start') || minutenVon(x) >= 2 * regeln.griffMinuten);
  const mitVorigemGriff = (x) => vorige(x).length > 0 && vorige(x).every((y) =>
    ['ofen', 'herd', 'grill', 'pizzaofen'].includes(y.profil.geraet) && darfWarten(y) <= EIN_GRIFF_BIS_MINUTEN && hatEnde(y));
  for (const x of soll) {
    const noetig = [];
    // Von etwas Getanem fehlt höchstens noch der Griff am Ende, wenn es bis dahin weiterläuft.
    const endeKommt = !x.getan || (x.getan.laeuft && !x.getan.zeilen.some(({ art, wann, aufwaermen }) => art === 'griff' && wann === 'ende' && !aufwaermen));
    if (!x.getan && griffName(x, 'start') && !mitVorigemGriff(x)) noetig.push({ griff: griffName(x, 'start'), von: x.zeile.von });
    if (endeKommt && hatEnde(x)) noetig.push({ griff: griffName(x, 'ende'), von: x.zeile.bis - regeln.griffMinuten });
    const da = eigene('griff', x).filter((griff) => !griff.aufwaermen);
    const passt = da.length === noetig.length && noetig.every((n) =>
      da.some((g) => g.griff === n.griff && g.von === n.von && g.bis === n.von + regeln.griffMinuten));
    if (!passt) melde('griff', x);
  }
  // Beim Aufwärmen: Topf aufsetzen und wieder vom Herd nehmen
  const griffeDazu = griffZeilen.filter((griff) => griff.aufwaermen);
  const noetigDazu = regeln.griffMinuten > 0
    ? waermt.flatMap((z) => [{ z, griff: GRIFF_VORGABE.herd.start, von: z.von }, { z, griff: GRIFF_VORGABE.herd.ende, von: z.bis - regeln.griffMinuten }])
    : [];
  if (griffeDazu.length !== noetigDazu.length) melde('griff', griffeDazu[0] || waermt[0]);
  for (const { z, griff, von } of noetigDazu) {
    if (!griffeDazu.some((g) => gleich(g, z) && g.griff === griff && g.von === von && g.bis === von + regeln.griffMinuten)) melde('griff', z);
  }

  // --- Hände ---
  // Ein Ereignis für zwei bindet zwei Leute.
  const eigenes = ereignisse.flatMap(({ id, minuten, personen = 1, von = null, unterbrechbar }) => (
    Array(personen).fill({ ...ereignisZeilen.find((zeile) => zeile.ereignis === id), minuten, unterbrechbar, selbstGelegt: von !== null })));
  const arbeiten = [
    ...beschaeftigt.filter(bindet).map((x) => ({ ...x.zeile, minuten: minutenVon(x), unterbrechbar: x.profil.haende })),
    ...eigenes,
  ];
  const selbeArbeit = (a, b) => gleich(a, b) && a.ereignis === b.ereignis;
  for (const griff of griffZeilen) {
    if (!griff.unterbricht) continue;
    const arbeit = arbeiten.find((x) => selbeArbeit(x, griff.unterbricht));
    if (!arbeit?.unterbrechbar || griff.von <= arbeit.von || griff.bis >= arbeit.bis) melde('griff', griff);
    if (griffZeilen.some((g) => g !== griff && g.unterbricht && selbeArbeit(g.unterbricht, griff.unterbricht) && ueberlappt(g, griff))) melde('haende', griff);
  }
  for (const da of momente([...arbeiten, ...griffZeilen.filter((griff) => !griff.unterbricht)])) {
    if (da.length > regeln.personen) melde('haende', da[0]);
  }
  // Im Puffer darf ein kurzer Griff liegen, aber keine andere Arbeit beginnen.
  const mitPuffer = [...beschaeftigt.filter(bindet).map((x) => ({ ...x.zeile, bis: x.frei })), ...eigenes];
  for (const da of momente(mitPuffer)) if (da.length > regeln.personen) melde('puffer', da[0]);

  // --- Nacht und Tisch, außer jemand hat es selbst dorthin gelegt oder es ist schon getan ---
  const stehtFest = soll.filter((x) => x.getan || vonHand.includes(x));
  const selbstGelegt = (zeile) => (zeile.ereignis ? zeile.selbstGelegt : !zeile.aufwaermen && stehtFest.some((x) => gleich(x, zeile)));
  const handgriffe = [...arbeiten, ...griffZeilen.map((griff) => ({ ...griff, minuten: regeln.griffMinuten }))].filter((zeile) => !selbstGelegt(zeile));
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
  for (const x of vorheizen) if (nachts(x.von) && !selbstGelegt(x)) melde('nacht', x);
  for (const gang of gaenge) {
    const fenster = { von: gang.beginn, bis: amTischBis(gang) };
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
    const drauf = [...beschaeftigt.filter((x) => x.profil.geraet === geraet).map((x) => ({ ...x.zeile, getan: x.getan })), ...(geraet === 'herd' ? waermt : [])];
    const alleDrauf = soll.filter((x) => x.profil.geraet === geraet).map((x) => x.zeile);
    for (const da of momente(drauf)) if (da.length > platz) melde(geraet, da[0]);
    for (const a of heizen > 0 ? drauf.filter((x) => !x.getan) : []) {
      const nochHeiss = alleDrauf.some((b) => b.von < a.von && a.von - b.bis <= heizen);
      const vorgeheizt = vorheizen.some((x) => x.geraet === geraet && x.bis === a.von && x.bis - x.von === heizen);
      if (!nochHeiss && !vorgeheizt) melde('vorheizen', a);
    }
  }

  // --- Ofen ---
  const warImOfen = soll.filter((x) => x.profil.geraet === 'ofen' && !x.zeile.ersatz)
    .map((x) => ({ ...x.zeile, grad: x.profil.grad, heizart: x.profil.heizart, soll: x }));
  const imOfen = warImOfen.filter((x) => beschaeftigt.includes(x.soll));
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
    if (a.grad === null || a.soll.getan) continue;
    // Beim Einschieben muss der Ofen heiß sein: vorgeheizt, noch an, oder das Rezept wechselt selbst die Temperatur.
    const nochAn = warImOfen.some((b) => b.grad !== null && b.von < a.von && a.von - b.bis <= regeln.vorheizMinuten &&
      (vertragen(a, b) || selbesGericht(b, a)));
    const vorgeheizt = vorheizen.some((x) => x.geraet === 'ofen' && x.bis === a.von && x.bis - x.von === regeln.vorheizMinuten &&
      x.heizart === a.heizart && Math.abs(x.grad - a.grad) <= regeln.ofenToleranzGrad);
    if (regeln.vorheizMinuten > 0 && !nochAn && !vorgeheizt) melde('vorheizen', a);
  }
  for (const x of vorheizen) {
    const heiztSchon = heizt.some((y) => y.geraet === x.geraet && y.von <= x.von && (x.geraet !== 'ofen' || vertragen(x, y)));
    if (Number.isFinite(fruehestens) && x.von < fruehestens && !heiztSchon) melde('vorlauf', x);
    if (soll.find((y) => gleich(y, x)).profil.geraet !== x.geraet) melde('vorheizen', x);
    if (x.geraet === 'ofen' && imOfen.some((b) => ueberlappt(b, x) && !vertragen(b, x))) melde('vorheizen', x);
  }
  return verstoesse;
}
