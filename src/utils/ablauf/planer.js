/**
 * Der Abendplaner (Paket 7, Tracker docs/vorhaben/abendplaner.md): rechnet aus Gängen mit Uhrzeit und den
 * Ablaufprofilen ihrer Gerichte rückwärts einen Plan für den ganzen Abend – oder sagt, woran es scheitert.
 * Reine Rechnung: keine Oberfläche, kein Netz, keine KI. Sichtbare Texte entstehen erst in der Anzeige; hier
 * stehen nur Kennungen und Minuten.
 */
import { HEISSE_GERAETE } from '../ablaufprofil/schema';
import { begruende, findeUnmoeglichenTeil, zaehleGriffe } from './begruendung';
import { entspanne } from './entspannen';
import { baueModell, ofenAbstand, ohneUnnoetigesAufwaermen, vertragenSich } from './modell';
import { pruefePlan } from './pruefer';
import { istVorarbeit, PLATZ_REGEL, regelnMit, tagVon } from './regeln';
import { schneideHinweise } from './schneiden';
import { sucheInAnlaeufen } from './suche';

const wartezeit = (s, modell, zeiten) => {
  const danach = modell.abschnitte.filter((x) => x.nach.includes(s.id)).map((x) => zeiten.get(x.id).von);
  return Math.max(...(danach.length > 0 ? danach : [s.serviert])) - zeiten.get(s.id).bis;
};

// Ohne Ausnahmen wird kürzer gesucht als mit: Erst wenn auch Ausnahmen nicht helfen, zählt jede Möglichkeit. Für das
// Weglassen von Ausnahmen und für den Puffer gibt es schon einen Plan, da darf die Suche früh aufgeben.
const ANLAEUFE_STRENG = 2;
const KNOTEN_WEGLASSEN = 400;
const KNOTEN_PUFFER = 1000;
// Schon das Aufstellen der Aufgabe kostet etwa so viel wie so viele Entscheidungen.
const KNOTEN_AUFBAU = 40;

/**
 * Sucht einen Plan mit so wenig Ausnahmen wie möglich: erst streng nach Profil, dann Ruhen in Folie statt im
 * Ofen, dann einzelne Ergebnisse, die etwas länger warten. Ausnahmen, ohne die es auch geht, fallen weg.
 * Mit `gruendlich` probiert er am Ende alle Möglichkeiten, sonst bleibt es bei kurzen Anläufen.
 */
function loese(modell, regeln, gruendlich = true) {
  const sucheMit = (wunsch, folie, locker, optionen) =>
    ({ ...sucheInAnlaeufen(modell, regeln, { folie: new Set(folie), locker: new Set(locker), ...wunsch, ...optionen }), folie, locker, wunsch });
  // Dass die Vorarbeit vor dem Essen fertig ist und niemand den Grill unnötig früh einrichtet, sind nur Wünsche: je ein kurzer
  // Anlauf damit, sonst ohne.
  const wuensche = [
    ...(modell.vorarbeitBis === null ? [] : [{ vorarbeit: true, geraetSpaet: true }]),
    ...(modell.abschnitte.some((s) => s.nurGeraet && !Number.isFinite(s.fest)) ? [{ geraetSpaet: true }] : []),
  ];
  const suche = (folie, locker, optionen) => {
    let knoten = 0;
    for (const wunsch of wuensche) {
      const mit = sucheMit(wunsch, folie, locker, { anlaeufe: 1 });
      if (mit.zeiten) return mit;
      knoten += mit.knoten;
    }
    const ohne = sucheMit({}, folie, locker, optionen);
    return { ...ohne, knoten: knoten + ohne.knoten };
  };
  const kannFolie = modell.abschnitte.filter((s) => s.folieMoeglich).map((s) => s.id);
  const kannWarten = modell.abschnitte.filter((s) => s.wartenLocker > s.warten).map((s) => s.id);

  const ausnahmen = kannFolie.length + kannWarten.length > 0;
  const streng = suche([], [], ausnahmen ? { anlaeufe: ANLAEUFE_STRENG } : { gruendlich });
  if (streng.zeiten || !ausnahmen) return streng;
  const alles = suche(kannFolie, kannWarten, { gruendlich });
  if (!alles.zeiten) return alles;

  let beste = alles;
  let knoten = KNOTEN_WEGLASSEN;
  const versuche = (folie, locker) => {
    if (knoten <= 0) return false;
    const ergebnis = suche(folie, locker, { anlaeufe: 1 });
    knoten -= ergebnis.knoten + KNOTEN_AUFBAU;
    if (ergebnis.zeiten) beste = ergebnis;
    return Boolean(ergebnis.zeiten);
  };
  if (kannWarten.length > 0 && kannFolie.length > 0 && !versuche(kannFolie, [])) versuche([], kannWarten);
  const gebraucht = beste.locker.filter((id) => {
    const s = modell.abschnitte.find((x) => x.id === id);
    return wartezeit(s, modell, beste.zeiten) - (s.reserve ?? 0) > s.warten;
  });
  beste = { ...beste, locker: gebraucht };
  for (const id of beste.locker) versuche(beste.folie, beste.locker.filter((x) => x !== id));
  for (const id of beste.folie) versuche(beste.folie.filter((x) => x !== id), beste.locker);
  return beste;
}

/** Ist bewiesen, dass es auch mit allen Ausnahmen keinen Plan gibt? */
function unmoeglich(modell, regeln) {
  const alle = new Set(modell.abschnitte.map((s) => s.id));
  const ergebnis = sucheInAnlaeufen(modell, regeln, { folie: new Set(modell.abschnitte.filter((s) => s.folieMoeglich).map((s) => s.id)), locker: alle, gruendlich: true });
  return !ergebnis.zeiten && ergebnis.bewiesen;
}

/**
 * Gibt den Handarbeiten Luft: Braucht eine länger als gedacht, verschiebt sich der Rest nicht gleich mit. Zuerst
 * bekommen alle zusammen den vollen Anteil. Geht das nicht, wird die Liste geteilt, bis klar ist, welche ihn
 * nicht verträgt; die bekommt den halben Anteil oder keinen. Den Plan ohne Puffer gibt es schon, deshalb darf
 * diese Suche früh aufgeben.
 */
function gibPuffer(modell, regeln, loesung) {
  if (!(regeln.pufferAnteil > 0)) return loesung;
  const optionen = { folie: new Set(loesung.folie), locker: new Set(loesung.locker), ...loesung.wunsch };
  let beste = { ...loesung, puffer: new Map() };
  let knoten = KNOTEN_PUFFER;
  const versuche = (liste, anteil) => {
    if (knoten <= 0) return false;
    const puffer = new Map(beste.puffer);
    for (const s of liste) puffer.set(s.id, Math.ceil(s.minuten * anteil));
    const ergebnis = sucheInAnlaeufen(modell, regeln, { ...optionen, puffer, anlaeufe: 1 });
    knoten -= ergebnis.knoten + KNOTEN_AUFBAU;
    if (ergebnis.zeiten) beste = { ...beste, ...ergebnis, puffer };
    return Boolean(ergebnis.zeiten);
  };
  // Von vorn nach hinten: Früh am Tag ist meist für alle Platz. Eng wird es kurz vor dem Servieren, dort braucht es
  // viele Versuche; in der Simulation war der Abend andersherum nicht pünktlicher, nur die Rechnung länger.
  const arbeiten = modell.abschnitte.filter((s) => s.unterbrechbar && !s.ereignis && !s.getan).sort((a, b) => loesung.zeiten.get(a.id).von - loesung.zeiten.get(b.id).von);
  const verteile = (liste) => {
    if (liste.length === 0 || (liste.length < arbeiten.length && versuche(liste, regeln.pufferAnteil))) return;
    if (liste.length === 1) {
      versuche(liste, regeln.pufferAnteil / 2);
      return;
    }
    const mitte = Math.ceil(liste.length / 2);
    verteile(liste.slice(0, mitte));
    verteile(liste.slice(mitte));
  };
  if (!versuche(arbeiten, regeln.pufferAnteil)) verteile(arbeiten);
  return beste;
}

/**
 * Streicht Aufwärmen, das niemand braucht. Hat ein Griff dafür eine Arbeit unterbrochen, wird die Minute zu Puffer.
 * Darf deren Ergebnis nicht so lange stehen (Teig mit rohem Ei), bleibt das Aufwärmen im Plan.
 */
function streicheAufwaermen(modell, regeln, loesung) {
  const reserve = new Map(modell.abschnitte.map((s) => [s.id, s.reserve ?? 0]));
  const zeitVon = (id) => ({ von: loesung.zeiten.get(id).von, bis: loesung.zeiten.get(id).bis + reserve.get(id) });
  const minutenFrei = ({ id, getan }, weg) => (getan ? 0 : loesung.griffe.filter((griff) => griff.unterbricht === id && weg.has(griff.abschnitt)).length * regeln.griffMinuten);
  const { weg: unnoetig } = ohneUnnoetigesAufwaermen(modell, regeln, zeitVon);
  const zuKnapp = new Set(modell.abschnitte
    .filter((s) => wartezeit(s, modell, loesung.zeiten) + (loesung.puffer?.get(s.id) ?? 0) + minutenFrei(s, unnoetig) > s.sicherBis).map((s) => s.id));
  const bleibt = new Set(loesung.griffe.filter((griff) => zuKnapp.has(griff.unterbricht)).map((griff) => griff.abschnitt));
  const { modell: neu, weg } = ohneUnnoetigesAufwaermen(modell, regeln, zeitVon, bleibt);
  if (weg.size === 0) return { modell, loesung };
  return {
    modell: neu,
    loesung: {
      ...loesung,
      puffer: new Map(modell.abschnitte.map((s) => [s.id, (loesung.puffer?.get(s.id) ?? 0) + minutenFrei(s, weg)]).filter(([, minuten]) => minuten > 0)),
      zeiten: new Map([...loesung.zeiten].filter(([id]) => !weg.has(id))),
      griffe: loesung.griffe.filter((griff) => !weg.has(griff.abschnitt)),
    },
  };
}

/**
 * Trennt Arbeit und Puffer: Die Suche kennt nur beides zusammen. Ein Griff, der erst in den Puffer fällt,
 * unterbricht nichts mehr.
 */
function trennePuffer(modell, regeln, loesung) {
  const zeiten = new Map(loesung.zeiten);
  const griffe = loesung.griffe.map((griff) => ({ ...griff }));
  for (const { id, reserve } of modell.abschnitte.filter((s) => s.getan)) {
    const { von, bis } = zeiten.get(id);
    zeiten.set(id, { von, bis, frei: bis + reserve });
  }
  for (const [id, puffer] of loesung.puffer ?? []) {
    const { von, bis: frei } = zeiten.get(id);
    const unterbrechungen = griffe.filter((griff) => griff.unterbricht === id).sort((a, b) => a.von - b.von);
    let bis = frei - puffer - unterbrechungen.length * regeln.griffMinuten;
    for (const griff of unterbrechungen) {
      if (griff.von < bis) bis += regeln.griffMinuten;
      else griff.unterbricht = null;
    }
    zeiten.set(id, { von, bis, frei });
  }
  for (const [id, zeit] of zeiten) zeiten.set(id, { ...zeit, frei: zeit.frei ?? zeit.bis });
  return { ...loesung, zeiten, griffe };
}

/**
 * Was allein läuft, rückt so früh nach vorn, wie es sein Profil erlaubt: Dann ist abends mehr Luft. Arbeit mit
 * den Händen bleibt, wo sie ist, ein Griff, der etwas unterbricht, auch, und alles, was von Hand feststeht. Nur dafür
 * wird nichts kalt gestellt, und vor `nichtVor` beginnt deshalb nichts. Auf einen früheren Tag rückt nur, was dort gleich
 * nach dem Schritt davor weitergeht, sonst müsste dafür noch einmal jemand in die Küche.
 */
function legeFrueher(modell, regeln, loesung, nichtVor = -Infinity) {
  const zeiten = new Map(loesung.zeiten);
  const griffe = loesung.griffe.map((griff) => ({ ...griff }));
  const { abschnitte } = modell;
  const g = regeln.griffMinuten;
  const belegt = (s) => Object.hasOwn(PLATZ_REGEL, s.geraet) && !loesung.folie.includes(s.id);
  const stoert = (a, b) => a.von < b.bis && b.von < a.bis;

  const passt = (s, von) => {
    const neu = { von, bis: von + s.minuten };
    const neueGriffe = s.griffe.map(({ art }) => (art === 'start' ? { von, bis: von + g } : { von: neu.bis - g, bis: neu.bis }));
    const handgriffe = [
      ...abschnitte.filter((x) => x.person).map((x) => ({ von: zeiten.get(x.id).von, bis: zeiten.get(x.id).frei })),
      ...griffe.filter((x) => x.abschnitt !== s.id && !x.unterbricht),
    ];
    const frei = neueGriffe.every((griff) => handgriffe.filter((x) => stoert(x, griff)).length < regeln.personen &&
      ![...modell.nacht, ...modell.tisch].some((zeit) => stoert(zeit, griff)));
    if (!frei) return false;
    if (!belegt(s)) return true;
    const platz = regeln[PLATZ_REGEL[s.geraet]];
    const andere = abschnitte.filter((x) => x !== s && x.geraet === s.geraet && belegt(x));
    const da = andere.map((x) => zeiten.get(x.id)).filter((x) => stoert(x, neu));
    if ([neu, ...da].some((x) => x.von >= von && da.filter((y) => y.von <= x.von && y.bis > x.von).length >= platz)) return false;
    if (s.vorheizen !== null) {
      const an = von - s.vorheizen;
      if (an < modell.fruehestens || modell.nacht.some((zeit) => an >= zeit.von && an < zeit.bis)) return false;
    }
    return andere.every((x) => {
      const { von: xVon, bis: xBis } = zeiten.get(x.id);
      return vertragenSich(s, x, regeln) || neu.bis + ofenAbstand(s, x, regeln) <= xVon || xBis + ofenAbstand(x, s, regeln) <= von;
    });
  };

  const beweglich = abschnitte.filter((s) => !s.person && !s.ereignis && !Number.isFinite(s.fest) && !griffe.some((griff) => griff.abschnitt === s.id && griff.unterbricht));
  for (let neu = true; neu;) {
    neu = false;
    for (const s of [...beweglich].sort((a, b) => zeiten.get(a.id).von - zeiten.get(b.id).von)) {
      const jetzt = zeiten.get(s.id).von;
      // Was warten darf, darf es höchstens so lange wie im Profil; ist es schon länger, bleibt es stehen.
      const spielraum = (s.gekuehlt ? Math.min(s.warten, s.kaltAb) : s.warten) - wartezeit(s, modell, zeiten);
      const fristen = s.fristen.map(({ bis, minute, abstand }) => (bis === null ? minute : zeiten.get(bis).von) - abstand);
      const davor = [...s.nach, ...modell.folgen.filter(({ danach }) => danach === s.id).map((folge) => folge.davor)];
      const ab = Math.max(
        modell.fruehestens, s.fruehestens ?? -Infinity, Math.min(nichtVor, jetzt), jetzt - spielraum, ...fristen,
        ...(davor.length > 0 ? davor.map((id) => zeiten.get(id).frei) : [tagVon(jetzt) * 1440]),
      );
      for (let von = ab; von < jetzt; von++) {
        if (!passt(s, von)) continue;
        zeiten.set(s.id, { von, bis: von + s.minuten, frei: von + s.minuten });
        for (const griff of griffe.filter((x) => x.abschnitt === s.id)) {
          griff.von = griff.art === 'start' ? von : von + s.minuten - g;
          griff.bis = griff.von + g;
        }
        neu = true;
        break;
      }
    }
  }
  return { ...loesung, zeiten, griffe };
}

const wer = ({ gang, gericht, abschnitt, ereignis }) => (ereignis ? { ereignis } : { gang, gericht, abschnitt });

/** Heizt das Gerät für diesen Abschnitt neu auf, oder ist es noch an? */
function mussVorheizen(s, heiss, zeiten, regeln) {
  const { von } = zeiten.get(s.id);
  return !heiss.some((x) => {
    const andere = zeiten.get(x.id);
    const frueher = andere.von < von || (andere.von === von && heiss.indexOf(x) < heiss.indexOf(s));
    return x !== s && x.geraet === s.geraet && frueher && von - andere.bis <= s.vorheizen && (vertragenSich(x, s, regeln) || s.davor.has(x.id));
  });
}

function baueZeilen(modell, regeln, { zeiten, griffe, folie }) {
  const nachId = new Map(modell.abschnitte.map((s) => [s.id, s]));
  const ersatz = (s) => (folie.includes(s.id) || s.getan?.some((zeile) => zeile.ersatz === 'folie') ? { ersatz: 'folie' } : {});
  const heiss = modell.abschnitte.filter((s) => s.vorheizen > 0);
  const vorheizen = heiss.filter((s) => !s.getan && mussVorheizen(s, heiss, zeiten, regeln));
  return [
    ...vorheizen.map((s) => {
      const { von } = zeiten.get(s.id);
      return { art: 'vorheizen', von: von - s.vorheizen, bis: von, ...wer(s), geraet: s.geraet, grad: s.grad, heizart: s.heizart };
    }),
    ...modell.abschnitte.flatMap((s) => s.getan ?? []),
    // Ein Ereignis für zwei steht einmal im Plan.
    ...modell.abschnitte.filter((s) => !s.mit && !s.getan).map((s) => {
      const { von, bis, frei } = zeiten.get(s.id);
      if (s.ereignis) return { art: 'ereignis', von, bis, ...wer(s), personen: s.personen };
      if (s.waermt) return { art: 'aufwaermen', von, bis, ...wer(s) };
      return { art: 'abschnitt', von, bis, ...wer(s), ...(s.unterbrechbar ? { puffer: frei - bis } : {}), ...ersatz(s) };
    }),
    ...griffe.map(({ abschnitt, art, griff, von, bis, unterbricht }) => ({
      art: 'griff', von, bis, ...wer(nachId.get(abschnitt)), wann: art, griff,
      ...(nachId.get(abschnitt).waermt ? { aufwaermen: true } : {}),
      ...(unterbricht ? { unterbricht: wer(nachId.get(unterbricht)) } : {}),
      ...ersatz(nachId.get(abschnitt)),
    })),
  ].sort((a, b) => a.von - b.von || b.bis - a.bis);
}

/** Was man dem Plan nicht ansieht, aber wissen muss. */
function baueHinweise(modell, regeln, { zeiten, folie }) {
  const hinweise = [];
  const abschnitte = modell.abschnitte.filter((s) => !s.ereignis);
  for (const s of abschnitte) {
    const { von, bis, frei } = zeiten.get(s.id);
    if (folie.includes(s.id)) {
      // Wer braucht den Ofen in dieser Zeit?
      const wegen = abschnitte.filter((x) => {
        if (x.geraet !== 'ofen' || x.grad === null || x === s) return false;
        const andere = zeiten.get(x.id);
        return andere.von < bis + ofenAbstand(s, x, regeln) && von < andere.bis + ofenAbstand(x, s, regeln);
      });
      hinweise.push({ art: 'folie', ...wer(s), wegen: wegen.map((x) => ({ ...wer(x), grad: x.grad })) });
    }
    const gewartet = wartezeit(s, modell, zeiten) - (frei - bis);
    const { wartenSonst = s.warten } = s;
    if (gewartet > wartenSonst) hinweise.push({ art: 'warten', ...wer(s), minuten: gewartet, profil: wartenSonst });
    else if (s.stufe) {
      // Was im Kühlschrank steht, bleibt dort, bis es jemand braucht.
      if (s.gekuehlt && s.geraet !== 'kuehlschrank' && gewartet > s.kaltAb) hinweise.push({ art: 'kalt_stellen', ...wer(s), minuten: gewartet });
      if (s.stufe === 'bereit' && gewartet > regeln.stufenMinuten.kurz) hinweise.push({ art: 'abdecken', ...wer(s), minuten: gewartet });
    } else if (gewartet > s.wartenProfil) {
      // Kommt es direkt vom Herd oder aus dem Ofen auf den Tisch, fehlt im Profil das Aufwärmen.
      const aufwaermen = s.serviert !== null && HEISSE_GERAETE.includes(s.geraet);
      hinweise.push({ art: 'kalt_stellen', ...wer(s), minuten: gewartet, ...(aufwaermen ? { aufwaermen } : {}) });
    }
    if (s.betreuung === 'ab_und_zu') {
      for (const tisch of modell.tisch) {
        if (von < tisch.bis && tisch.von < bis) {
          hinweise.push({ art: 'betreuung_am_tisch', ...wer(s), amTisch: tisch.gang, von: Math.max(von, tisch.von), bis: Math.min(bis, tisch.bis) });
        }
      }
    }
  }
  for (const { gang, daten } of modell.gerichte) {
    const menge = daten.portionen / daten.portionenBasis;
    if (menge >= regeln.grosseMengeAb) hinweise.push({ art: 'grosse_menge', gang, gericht: daten.id, faktor: menge });
  }
  // Ohne eigenen Ablauf steht ein verlinktes Rezept (Teig, Sauce) nicht im Plan und muss bis dahin fertig sein.
  const imPlan = new Set(modell.gerichte.filter(({ gang }) => gang === null).map(({ daten }) => daten.id));
  for (const s of abschnitte) {
    for (const rezept of s.rezepte) if (!imPlan.has(rezept)) hinweise.push({ art: 'verlinktes_rezept', ...wer(s), rezept, bis: zeiten.get(s.id).von });
  }
  // Ging der Wunsch auf? Nur wenn jeder Abschnitt eine Stufe hat, ist klar, was Vorarbeit ist.
  const { vorarbeitBis } = modell;
  const rechtzeitig = (s) => (s.person ? zeiten.get(s.id).frei : zeiten.get(s.id).von + regeln.griffMinuten) <= vorarbeitBis;
  if (vorarbeitBis !== null && abschnitte.every((s) => s.stufe && (!istVorarbeit(s) || rechtzeitig(s)))) hinweise.push({ art: 'vorarbeit_fertig', bis: vorarbeitBis });
  return [...hinweise, ...schneideHinweise(modell, regeln, zeiten)];
}

/**
 * Von der Lösung der Suche zum Plan: unnötiges Aufwärmen fällt weg, Arbeit und Puffer stehen getrennt da, und der Prüfer
 * liest alles noch einmal. Er hat das letzte Wort: Findet er etwas, gibt es diesen Plan nicht.
 * @param {{frueher?: boolean, nichtVor?: number}} [optionen] - `frueher`: Was allein läuft, rückt nach vorn (legeFrueher), aber
 *   nicht vor `nichtVor`
 * @returns {{zeilen: Array<object>, hinweise: Array<object>, verstoesse: Array<object>}}
 */
export function schreibePlan(eingabe, regeln, modell, loesung, { frueher = false, nichtVor } = {}) {
  const schlank = streicheAufwaermen(modell, regeln, loesung);
  const getrennt = trennePuffer(schlank.modell, regeln, schlank.loesung);
  const fertig = frueher ? legeFrueher(schlank.modell, regeln, getrennt, nichtVor) : getrennt;
  const zeilen = baueZeilen(schlank.modell, regeln, fertig);
  const hinweise = baueHinweise(schlank.modell, regeln, fertig);
  return { zeilen, hinweise, verstoesse: pruefePlan({ ...eingabe, regeln, zeilen, hinweise }) };
}

/** Womit jeder Tag beginnt, eigene Ereignisse ausgenommen */
function beginnJeTag(zeilen) {
  const beginn = new Map();
  for (const { art, von } of zeilen) if (art !== 'ereignis' && !(beginn.get(tagVon(von)) <= von)) beginn.set(tagVon(von), von);
  return beginn;
}

/**
 * Derselbe Abend, nur entspannter (entspannen.js). Genommen wird er nur, wenn der Prüfer nichts findet und kein Tag früher
 * beginnt als bisher; sonst bleibt es beim bisherigen Plan.
 */
function entspannterPlan(eingabe, regeln, modell, loesung, bisher) {
  const beginn = beginnJeTag(bisher.zeilen);
  const entspannt = entspanne(modell, regeln, loesung, { beginn, vorarbeitFertig: bisher.hinweise.some(({ art }) => art === 'vorarbeit_fertig') });
  for (const optionen of entspannt ? [{ frueher: true, nichtVor: entspannt.nichtVor }, {}] : []) {
    const { verstoesse, ...plan } = schreibePlan(eingabe, regeln, modell, entspannt, optionen);
    if (verstoesse.length === 0 && [...beginnJeTag(plan.zeilen)].every(([tag, von]) => von >= beginn.get(tag))) return plan;
  }
  return bisher;
}

/**
 * @param {object} eingabe
 * @param {Array<{id: string, art: string, beginn: number, tischMinuten?: number, gerichte: Array<{id: string,
 *   abschnitte: Array<object>, portionen?: number, portionenBasis?: number, vorher?: boolean|number, vortag?: boolean|Object<string, number>}>}>} eingabe.gaenge
 *   `beginn`: Servieren in Minuten seit Mitternacht am Tag des Essens; `abschnitte`: geltender Teil des
 *   Ablaufprofils (Schema 2), mit `stufe` rechnet er nach Wartestufen (regeln.js), ohne nach `wartetHoechstens` und
 *   `vorab`; `vorher`: was laut Profil bis zum nächsten Tag hält (istVorab), darf schon Tage vorher fertig sein, bei einer Zahl
 *   beginnt nichts vom Gericht vor dieser Minute; `vortag`: es muss am Vortag fertig sein („am Vortag kochen“), oder je Abschnitt so
 *   viele Tage vor dem Essen (`{ a1: 2 }`). Was allein läuft, muss dann nur begonnen haben
 * @param {Array<object>} [eingabe.verlinkt] - verlinkte Rezepte mit eigenem Ablauf, Aufbau wie ein Gericht. Jedes, das
 *   ein Abschnitt in `rezepte` nennt, steht einmal im Plan und ist vor allen fertig, die es brauchen. In Zeilen,
 *   Hinweisen und Konflikten ist ihr `gang` null und `gericht` ihre id. Fehlt eines, bleibt der Hinweis `verlinktes_rezept`.
 * @param {number} [eingabe.fruehestens] - vorher beginnt nichts, z. B. „jetzt“; ohne Angabe Tage vorher
 * @param {object} [eingabe.regeln] - Abweichungen von STANDARD_REGELN
 * @param {Array<{gang: ?string, gericht: string, abschnitt: string, von: number}>} [eingabe.fest] - Schritte, die jemand
 *   selbst auf eine Uhrzeit gelegt hat. Reihenfolge, Wartezeiten, Hände und Geräte gelten weiter; ob das in der Nacht oder
 *   während des Essens liegt, entscheidet der Mensch.
 * @param {Array<{gang: ?string, gericht: string, abschnitt: string, minuten: number}>} [eingabe.dauern] - Schritte, die diesmal so
 *   lange dauern statt wie im Profil; alle anderen Regeln gelten weiter
 * @param {Array<{gang: ?string, gericht: string, abschnitt: string, zeilen: Array<object>, laeuft?: boolean}>} [eingabe.getan] - Schritte,
 *   die schon erledigt sind (vortag.js), mit ihren Zeilen aus dem bisherigen Plan. Sie stehen genau so wieder im neuen, auch vor
 *   `fruehestens`, und brauchen weder Hände noch Gerät, außer mit `laeuft`. Ihr Ergebnis wartet weiter nur, so lange es darf.
 * @param {Array<{geraet: string, grad: ?number, heizart: ?string, von: number}>} [eingabe.heizt] - Geräte, die seit `von` für etwas
 *   vorheizen, das noch nicht begonnen hat, auch wenn das vor `fruehestens` liegt
 * @param {Array<{id: string, minuten: number, personen?: number, von?: ?number, bis?: ?number, unterbrechbar?: boolean, bezug?: object}>} [eingabe.ereignisse]
 *   Eigenes im Kalender (Tisch decken), bindet `personen` (1, bei 0 niemanden): beginnt um `von`; ohne `von` sucht der Planer
 *   eine Zeit, so spät es geht, bis `bis` (letzter Gang) ist es dann vorbei. `unterbrechbar`: Eine Person darf zwischendurch an den Ofen.
 *   `bezug`: liegt vor oder nach etwas anderem (bezug.js); wie nah daran, entscheidet verschieben.js.
 *   Im Plan eine Zeile `{ art: 'ereignis', ereignis: id, personen }`.
 * @returns {{ok: true, zeilen: Array<object>, hinweise: Array<object>}
 *   |{ok: false, fehler: string, gang?: string, gericht?: string}
 *   |{ok: false, bewiesen: boolean, konflikte: Array<object>}}
 *   `fehler`: an der Eingabe fehlt etwas; `bezug`: Eine Aufgabe hängt an etwas, das es nicht gibt, oder im Kreis. `bewiesen`: es
 *   gibt sicher keinen Plan, `konflikte` sagt warum; sonst ist die Suche an ihre Grenze gestoßen und weiß es nicht. Mit `fest`, `getan` oder `ereignisse` bleibt `konflikte`
 *   leer: Ob es daran liegt, zeigt nur eine Rechnung ohne sie.
 */
export function planeAblauf(eingabe) {
  const regeln = regelnMit(eingabe.regeln);
  const baue = (aufwaermen) => baueModell(eingabe, regeln, { aufwaermen });
  let modell = baue('immer');
  if (modell.fehler) return { ok: false, ...modell };

  // Ohne Aufwärmen gerechnet ist es leichter: Geht es auch so nicht, ist es bewiesen.
  const leichter = modell.kannKaltWerden ? baue('offen') : modell;
  // Geht schon ein Teil nicht, lohnt die lange Suche nicht: kurz nachsehen, ob die übrigen Gerichte doch helfen.
  const teil = findeUnmoeglichenTeil(leichter, regeln, zaehleGriffe(modell.abschnitte));
  let loesung = teil?.sicher ? { zeiten: null } : loese(modell, regeln, !teil);
  if (!loesung.zeiten) {
    const bewiesen = Boolean(teil) || (modell.kannKaltWerden ? unmoeglich(leichter, regeln) : loesung.bewiesen);
    // Sonst hilft vielleicht, dass alles so spät fertig wird, dass es warm bleibt. Was schon getan ist, ist noch warm oder
    // muss noch einmal auf den Herd.
    if (modell.kannKaltWerden && !bewiesen) {
      for (const getanes of eingabe.getan?.length > 0 ? ['warm', 'immer'] : ['warm']) {
        modell = baue((s) => (s.getan ? getanes : 'warm'));
        loesung = loese(modell, regeln);
        if (loesung.zeiten) break;
      }
    }
    if (!loesung.zeiten) {
      if ([eingabe.fest, eingabe.getan, eingabe.ereignisse].some((liste) => liste?.length > 0)) return { ok: false, bewiesen, konflikte: [] };
      const konflikte = begruende(leichter, regeln, bewiesen, teil?.gerichte);
      return { ok: false, bewiesen: bewiesen || konflikte.length > 0, konflikte };
    }
  }
  const mitPuffer = gibPuffer(modell, regeln, loesung);
  let verstoesse = [];
  for (const [kandidat, optionen] of [[mitPuffer, { frueher: true }], [mitPuffer], [loesung]]) {
    const { verstoesse: gefunden, ...plan } = schreibePlan(eingabe, regeln, modell, kandidat, optionen);
    if (gefunden.length === 0) return { ok: true, ...(regeln.entspannt ? entspannterPlan(eingabe, regeln, modell, kandidat, plan) : plan) };
    verstoesse = gefunden;
  }
  return { ok: false, bewiesen: false, konflikte: [], verstoesse };
}
