/**
 * Die Suche hinter dem Abendplaner. Sie probiert nicht zufällig, sondern entscheidet Streitfragen der Reihe nach
 * („erst schneiden oder erst rühren?“) und nimmt eine Entscheidung zurück, wenn sie in eine Sackgasse führt. Sind
 * alle Möglichkeiten durch, ist bewiesen, dass es keinen Plan gibt.
 *
 * Grundlage ist eine Tabelle der Abstände zwischen allen Zeitpunkten: `D[v * N + u]` ist die größte erlaubte
 * Differenz „Zeitpunkt u minus Zeitpunkt v“. Punkt 0 ist Mitternacht; seine Zeile enthält damit für jeden
 * Zeitpunkt die späteste erlaubte Uhrzeit. Diese spätesten Zeiten sind zusammen immer ein Plan, der alle bisher
 * getroffenen Entscheidungen einhält – die Suche schaut nur noch, welche Streitfrage er verletzt.
 *
 * Eine Bedingung („Kante“) ist `[u, v, c]` und heißt: u höchstens c Minuten nach v.
 */
import { ofenAbstand, vertragenSich } from './modell';
import { istVorarbeit, PLATZ_REGEL } from './regeln';

const UNBEGRENZT = 1e8;
const NULLPUNKT = [0, 0];
// Zustand einer Frage: Bitmaske der noch möglichen Antworten, 0 = beantwortet, INNEN = Griff unterbricht die Arbeit
const INNEN = -1;
// Antworten auf die Frage „Griff und Arbeit“, in dieser Reihenfolge; NEBENBEI nur, wenn mehrere Personen da sind
const ANTWORT_INNEN = 2;
const INNEN_BIT = 1 << ANTWORT_INNEN;

/** So viele Entscheidungen probiert die gründliche Suche höchstens. */
const KNOTEN_MAX = 2000;
// Kurze Anläufe davor: so viele, je mit so vielen Entscheidungen, und so stark wird ihre Reihenfolge gemischt
const STREUUNG_MINUTEN = 30;
const ANLAEUFE = 5;
const KNOTEN_JE_ANLAUF = 100;
// Auch ohne Umweg braucht ein großes Menü mehr: meist zwei bis fünf Entscheidungen je Abschnitt, bis zu acht.
const KNOTEN_JE_ABSCHNITT = 8;
// Die gründliche Suche hängt längere an. Ein volles Festmenü zu zweit mit verlinkten Rezepten fand sonst oft keinen Plan.
const LANGE_ANLAEUFE = 5;
const KNOTEN_JE_LANGEM_ANLAUF = 300;
// Was nicht so spät beginnen kann wie gewünscht, behält so viele Minuten Spielraum nach vorn.
const LUFT_NACH_VORN = 15;

export const REGEL_ARTEN = ['haende', 'ofen', 'herd', 'grill', 'pizzaofen', 'tisch', 'nacht', 'vortag', 'vorlauf'];

/** „Punkt q frühestens `abstand` Minuten nach Punkt p“; ein Punkt ist [Nummer, Versatz in Minuten]. */
const nach = (p, q, abstand) => [p[0], q[0], q[1] - p[1] - abstand];

/**
 * @param {object} modell - aus baueModell
 * @param {object} regeln - vollständige Regeln
 * @param {object} [optionen]
 * @param {Set<string>} [optionen.folie] - Abschnitte, die statt im ausgeschalteten Ofen in Folie ruhen
 * @param {Set<string>} [optionen.locker] - Abschnitte, deren Ergebnis etwas länger warten darf
 * @param {Map<string, number>} [optionen.puffer] - Minuten, um die eine Handarbeit länger dauern darf, je Abschnitt
 * @param {boolean} [optionen.vorarbeit] - Vorarbeit ist bis `modell.vorarbeitBis` getan
 * @param {{ids: string[], vor: string}} [optionen.zuerst] - alle `ids` sind getan, bevor `vor` beginnt; was allein läuft, hat dann begonnen
 * @param {boolean} [optionen.geraetSpaet] - wer nur ein Gerät einrichtet (`nurGeraet`), tut das nicht unnötig früh
 * @param {Array<{id: string, bis: ?number, vor: string[]}>} [optionen.fertig] - fertig bis `bis`, sonst bevor die Abschnitte in `vor`
 *   beginnen; was davon nicht geht, fällt einzeln weg
 * @param {Array<{ids: string[], minuten: number, davor: Array<string[]>}>} [optionen.bloecke] - alle `ids` liegen in einem Fenster von
 *   `minuten`; je Paar in `davor` beginnt der erste nicht nach dem zweiten
 * @param {Map<string, number>} [optionen.nichtVor] - so früh beginnt der Abschnitt höchstens; was so spät nicht geht, beginnt fast so
 *   spät, wie es kann
 * @param {Set<string>} [optionen.ohne] - Regeln, die nicht gelten (REGEL_ARTEN), für die Begründung
 * @param {Set<string>} [optionen.stumm] - Abschnitte, die weder Hände noch Gerät brauchen, für die Begründung
 * @param {Set<string>} [optionen.geduldig] - Abschnitte, deren Ergebnis beliebig lange wartet (ohne Fristen), für die Begründung
 * @param {number} [optionen.fremdeGriffe] - so viele Griffe, die hier fehlen, könnten eine Arbeit noch verlängern, für die Begründung
 * @param {number} [optionen.variante] - andere Reihenfolge der Entscheidungen; gleiche Zahl, gleiches Ergebnis
 * @param {number} [optionen.knotenMax] - so viele Entscheidungen höchstens
 * @returns {{zeiten: ?Map<string, {von: number, bis: number}>, griffe: Array, bewiesen: boolean, knoten: number}}
 *   `zeiten` samt Puffer: `bis` ist, wann der nächste Handgriff spätestens dran ist
 *   `bewiesen` nur ohne Plan: true, wenn alle Möglichkeiten durch sind; false, wenn `knotenMax` erreicht war
 */
export function sucheAblauf(modell, regeln, { variante, knotenMax, ...optionen } = {}) {
  return bereiteSuche(modell, regeln, optionen)(variante, knotenMax);
}

/** Von Hand festgelegt: Ob das in der Nacht oder während des Essens liegt, entscheidet dann der Mensch. */
const istFest = (s) => Number.isFinite(s.fest);

/** Zeitpunkte und alles, was ohne Entscheidung gilt; `geht` ist false, wenn sich schon das widerspricht. */
function stelleAuf(modell, regeln, {
  folie = new Set(),
  locker = new Set(),
  puffer = new Map(),
  vorarbeit = false,
  zuerst = null,
  geraetSpaet = false,
  fertig = [],
  bloecke = [],
  nichtVor = new Map(),
  ohne = new Set(),
  stumm = new Set(),
  geduldig = new Set(),
  fremdeGriffe = 0,
} = {}) {
  const { abschnitte } = modell;
  const griffMinuten = regeln.griffMinuten;
  const gilt = (regel) => !ohne.has(regel);
  const laut = abschnitte.filter((s) => !stumm.has(s.id));
  const arbeiten = laut.filter((s) => s.person);
  const belegung = Object.entries(PLATZ_REGEL)
    .map(([geraet, regel]) => ({ platz: regeln[regel], belegt: gilt(geraet) ? laut.filter((s) => s.geraet === geraet && !folie.has(s.id) && !s.geraetFrei) : [] }))
    .filter(({ belegt }) => belegt.length > 0);
  const dauer = (s) => s.minuten + (puffer.get(s.id) ?? 0);

  // --- Zeitpunkte: Beginn jedes Abschnitts; ein eigenes Ende nur, wo ein Griff die Arbeit verlängern kann ---
  let anzahl = 1;
  const beginn = new Map(abschnitte.map((s) => [s.id, [anzahl++, 0]]));
  const ende = new Map(abschnitte.map((s) => [s.id, arbeiten.includes(s) && s.unterbrechbar && !s.getan && gilt('haende') ? [anzahl++, 0] : [beginn.get(s.id)[0], dauer(s)]]));
  const N = anzahl;
  const griffe = laut.flatMap((s) => s.griffe.map(({ art, griff }) => ({
    abschnitt: s,
    art,
    griff,
    punkt: [beginn.get(s.id)[0], art === 'start' ? 0 : s.minuten - griffMinuten],
  })));

  const moeglich = (D, [u, v, c]) => (u === v ? c >= 0 : D[u * N + v] + c >= 0);
  const erzwungen = (D, [u, v, c]) => (u === v ? c >= 0 : D[v * N + u] <= c);
  /** Trägt eine Bedingung ein und rechnet alle Abstände nach; false, wenn sie dem bisherigen Stand widerspricht. */
  const setze = (D, kante) => {
    if (!moeglich(D, kante)) return false;
    if (erzwungen(D, kante)) return true;
    const [u, v, c] = kante;
    for (let i = 0; i < N; i++) {
      const bisV = D[i * N + v];
      if (bisV >= UNBEGRENZT) continue;
      const bisU = bisV + c;
      if (bisU >= D[i * N + u]) continue;
      for (let j = 0; j < N; j++) {
        const weiter = D[u * N + j];
        if (weiter < UNBEGRENZT && bisU + weiter < D[i * N + j]) D[i * N + j] = bisU + weiter;
      }
    }
    return true;
  };

  // --- Was immer gilt: Reihenfolge, Wartegrenzen, Servieren, Vorlauf und was von Hand feststeht ---
  const wurzel = new Int32Array(N * N).fill(UNBEGRENZT);
  for (let i = 0; i < N; i++) wurzel[i * N + i] = 0;
  const immer = [];
  const nachId = new Map(abschnitte.map((s) => [s.id, s]));
  const wartet = (s) => {
    if (geduldig.has(s.id)) return UNBEGRENZT / 2;
    // Wer schneller fertig ist, lässt den Puffer verstreichen. Die Lebensmittelsicherheit gilt auch dann.
    return Math.min((locker.has(s.id) ? s.wartenLocker : s.warten) + (s.reserve ?? 0), s.sicherBis - (puffer.get(s.id) ?? 0));
  };
  /** Handarbeit ist getan, was allein läuft, hat begonnen */
  const erledigt = (s) => (s.person ? ende.get(s.id) : [beginn.get(s.id)[0], beginn.get(s.id)[1] + griffMinuten]);
  for (const s of abschnitte) {
    const a = beginn.get(s.id);
    const e = ende.get(s.id);
    if (e[0] !== a[0]) immer.push(nach(a, e, dauer(s)), nach(e, a, -(dauer(s) + (griffe.length + fremdeGriffe) * griffMinuten)));
    if (s.serviert !== null) immer.push(nach(e, NULLPUNKT, -s.serviert), nach(NULLPUNKT, e, s.serviert - wartet(s)));
    // Was jemand selbst später legt, hält die übrige Vorarbeit nicht auf.
    if (vorarbeit && istVorarbeit(s) && !istFest(s)) immer.push(nach(erledigt(s), NULLPUNKT, -modell.vorarbeitBis));
    if (zuerst?.ids.includes(s.id)) immer.push(nach(erledigt(s), beginn.get(zuerst.vor), 0));
    if (s.spaetestens !== null && gilt('vortag')) immer.push(nach(e, NULLPUNKT, -s.spaetestens));
    if (Number.isFinite(s.fruehestens) && !s.getan && (s.ereignis || gilt('vortag'))) immer.push(nach(NULLPUNKT, a, s.fruehestens));
    for (const [ab, bis] of [istFest(s) && [s.fest, s.fest], s.fenster].filter(Boolean)) immer.push(nach(NULLPUNKT, a, ab), nach(a, NULLPUNKT, -bis));
    if (s.mit) immer.push(nach(beginn.get(s.mit), a, 0), nach(a, beginn.get(s.mit), 0));
    for (const id of s.nach) immer.push(nach(ende.get(id), a, 0), nach(a, ende.get(id), -wartet(nachId.get(id))));
    if (gilt('vorlauf') && !s.getan) immer.push(nach(NULLPUNKT, a, modell.fruehestens));
    // In einem Teil des Menüs (Begründung) kann das Ziel fehlen, dann gilt die Frist dort nicht.
    for (const { letzter, bis, minute, abstand } of geduldig.has(s.id) ? [] : s.fristen) {
      if (nachId.has(letzter)) immer.push(bis === null ? nach(NULLPUNKT, a, minute - abstand) : nach(beginn.get(bis), a, -abstand));
    }
  }
  // Eine eigene Aufgabe hängt an etwas anderem. In einem Teil des Menüs (Begründung) kann es fehlen
  for (const { davor, danach } of modell.folgen) if (nachId.has(davor) && nachId.has(danach)) immer.push(nach(ende.get(davor), beginn.get(danach), 0));
  const heiss = belegung.flatMap(({ belegt }) => belegt.filter((s) => s.vorheizen !== null && !s.getan));
  /** Eigenes Vorheizen beginnt frühestens jetzt, außer das Gerät heizt schon. */
  const vorgeheizt = (s) => nach(NULLPUNKT, beginn.get(s.id), Math.min(modell.fruehestens, s.heiztSeit) + s.vorheizen);
  /** Oder etwas anderes hat es schon heiß gemacht: je Möglichkeit eine Antwort. */
  const schonHeiss = (s) => [
    ...heiss.filter((x) => x !== s && x.geraet === s.geraet && (s.davor.has(x.id) || vertragenSich(x, s, regeln)))
      .map((x) => [nach(beginn.get(x.id), beginn.get(s.id), 1), nach(beginn.get(s.id), ende.get(x.id), -s.vorheizen)]),
    ...s.nochHeiss.map(({ ab, bis }) => [nach(NULLPUNKT, beginn.get(s.id), ab), nach(beginn.get(s.id), NULLPUNKT, -bis)]),
  ];
  // Vor allem anderen heizt etwas erst auf, deshalb gilt es für alle. Nur was am Vortag lief, kann das Gerät schon geheizt haben.
  const vielleichtHeiss = gilt('vorlauf') ? heiss.filter((s) => heiss.some((x) => x.geraet === s.geraet && x.nochHeiss.length > 0)) : [];
  if (gilt('vorlauf')) for (const s of heiss) if (!vielleichtHeiss.includes(s)) immer.push(vorgeheizt(s));
  let geht = immer.every((kante) => setze(wurzel, kante));
  // Ein Gerät einrichten: ans Ende der Vorarbeit, sonst wenigstens auf den Tag des Essens. Muss es früher heiß sein (acht
  // Stunden im Smoker), geht das vor.
  const lieberAb = [...(vorarbeit ? [modell.vorarbeitBis - regeln.geraetVorherMinuten] : []), regeln.nachtBis];
  for (const s of geht && geraetSpaet ? abschnitte.filter((x) => x.nurGeraet && !istFest(x)) : []) {
    lieberAb.some((minute) => setze(wurzel, nach(NULLPUNKT, beginn.get(s.id), minute)));
  }
  // Die Wünsche aus entspannen.js. Die ersten gelten, soweit sie gehen, an den übrigen darf der Anlauf scheitern.
  for (const { id, bis, vor } of geht ? fertig : []) {
    const e = ende.get(id);
    if (bis === null || !setze(wurzel, nach(e, NULLPUNKT, -bis))) for (const x of vor) setze(wurzel, nach(e, beginn.get(x), 0));
  }
  geht &&= bloecke.every(({ ids, minuten, davor }) => (
    ids.every((x) => ids.every((y) => x === y || setze(wurzel, nach(ende.get(y), beginn.get(x), -minuten))))
      && davor.every(([x, y]) => setze(wurzel, nach(beginn.get(x), beginn.get(y), 0)))));
  const spaetester = (id) => wurzel[beginn.get(id)[0]] + beginn.get(id)[1];
  const fruehestens = geht ? [...nichtVor].map(([id, minute]) => nach(NULLPUNKT, beginn.get(id), Math.min(minute, spaetester(id) - LUFT_NACH_VORN))) : [];
  geht &&= fruehestens.every((kante) => setze(wurzel, kante));
  const waerme = { heiss, vielleichtHeiss, vorgeheizt, schonHeiss };
  return { gilt, arbeiten, belegung, waerme, griffe, fremdeGriffe, dauer, beginn, ende, N, moeglich, erzwungen, setze, wurzel, geht };
}

/** Baut die Aufgabe einmal auf und gibt die Suche zurück; jeder Anlauf beginnt wieder beim selben Stand. */
function bereiteSuche(modell, regeln, optionen) {
  const { gilt, arbeiten, belegung, waerme, griffe, fremdeGriffe, dauer, beginn, ende, N, moeglich, erzwungen, setze, wurzel, geht } = stelleAuf(modell, regeln, optionen);
  const unmoeglich = () => ({ zeiten: null, griffe: [], bewiesen: true, knoten: 0 });
  if (!geht) return unmoeglich;
  const { abschnitte } = modell;
  const griffMinuten = regeln.griffMinuten;
  const eineHand = regeln.personen === 1;

  // --- Streitfragen: Jede Antwort ist eine Liste von Bedingungen ---
  const fragen = [];
  const reihenfolge = (x, y, xDannY, yDannX = xDannY) => [
    [nach(ende.get(x.id), beginn.get(y.id), xDannY)],
    [nach(ende.get(y.id), beginn.get(x.id), yDannX)],
  ];
  const ausserhalb = (a, e, zeit) => [[nach(e, NULLPUNKT, -zeit.von)], [nach(NULLPUNKT, a, zeit.bis)]];
  const bisGriff = (g) => [g.punkt[0], g.punkt[1] + griffMinuten];

  for (const { platz, belegt } of belegung) {
    for (const [i, x] of belegt.entries()) {
      for (const y of belegt.slice(0, i)) {
        if (!vertragenSich(x, y, regeln)) fragen.push(reihenfolge(x, y, ofenAbstand(x, y, regeln), ofenAbstand(y, x, regeln)));
        else if (platz === 1) fragen.push(reihenfolge(x, y, 0));
      }
    }
  }
  if (gilt('nacht')) {
    for (const zeit of modell.nacht) {
      for (const s of arbeiten) if (!istFest(s)) fragen.push(ausserhalb(beginn.get(s.id), ende.get(s.id), zeit));
      for (const g of griffe) if (!istFest(g.abschnitt)) fragen.push(ausserhalb(g.punkt, bisGriff(g), zeit));
      // Auch einschalten muss jemand – außer das Gerät ist schon heiß.
      for (const s of waerme.heiss) {
        if (istFest(s)) continue;
        const a = beginn.get(s.id);
        const an = [a[0], a[1] - s.vorheizen];
        fragen.push([[nach([an[0], an[1] + 1], NULLPUNKT, -zeit.von)], [nach(NULLPUNKT, an, zeit.bis)], ...waerme.schonHeiss(s)]);
      }
    }
  }
  for (const s of waerme.vielleichtHeiss) fragen.push([[waerme.vorgeheizt(s)], ...waerme.schonHeiss(s)]);
  if (gilt('tisch')) {
    for (const zeit of modell.tisch) {
      for (const s of arbeiten) if (!istFest(s) && s.minuten > regeln.tischHaendeMinuten) fragen.push(ausserhalb(beginn.get(s.id), ende.get(s.id), zeit));
    }
  }
  const griffFragen = new Map(arbeiten.map((s) => [s.id, []])); // je Arbeit: Nummern der Fragen, welcher Griff sie unterbricht
  const griffNummern = new Map(griffe.map((g) => [g, []]));
  if (gilt('haende')) {
    if (eineHand) {
      for (const [i, x] of arbeiten.entries()) for (const y of arbeiten.slice(0, i)) fragen.push(reihenfolge(x, y, 0));
      for (const [i, x] of griffe.entries()) {
        for (const y of griffe.slice(0, i)) {
          if (x.abschnitt !== y.abschnitt) fragen.push([[nach(x.punkt, y.punkt, griffMinuten)], [nach(y.punkt, x.punkt, griffMinuten)]]);
        }
      }
    }
    for (const g of griffe) {
      for (const s of arbeiten) {
        const a = beginn.get(s.id);
        const e = ende.get(s.id);
        const danachDavor = [[nach(e, g.punkt, 0)], [nach(bisGriff(g), a, 0)]];
        if (s.unterbrechbar) {
          const innen = [nach(a, g.punkt, 1), nach(bisGriff(g), e, 1)];
          griffFragen.get(s.id).push(fragen.length);
          griffNummern.get(g).push(fragen.length);
          fragen.push([...danachDavor, innen, ...(eineHand ? [] : [[]])]);
        } else if (eineHand) fragen.push(danachDavor);
      }
    }
  }

  // Dieselben Fragen flach abgelegt: Frage i hat die Antworten ab `ersteAntwort[i]`, Antwort a die Bedingungen ab
  // `ersteKante[a]`. Hier vergeht die meiste Rechenzeit, deshalb ohne kleine Objekte.
  const ersteAntwort = new Int32Array(fragen.length + 1);
  fragen.forEach((frage, i) => { ersteAntwort[i + 1] = ersteAntwort[i] + frage.length; });
  const alleAntworten = fragen.flat();
  const ersteKante = new Int32Array(alleAntworten.length + 1);
  alleAntworten.forEach((antworten, a) => { ersteKante[a + 1] = ersteKante[a] + antworten.length; });
  const kantenListe = alleAntworten.flat();
  const vonPunkt = Int32Array.from(kantenListe, ([u]) => u);
  const zuPunkt = Int32Array.from(kantenListe, ([, v]) => v);
  const spielraum = Int32Array.from(kantenListe, ([, , c]) => c);
  /** 0 = geht nicht mehr, 1 = noch offen, 2 = gilt schon */
  const lage = (D, a) => {
    let schon = 2;
    for (let e = ersteKante[a]; e < ersteKante[a + 1]; e++) {
      const u = vonPunkt[e];
      const v = zuPunkt[e];
      const c = spielraum[e];
      if (u === v ? c < 0 : D[u * N + v] + c < 0) return 0;
      if (u !== v && D[v * N + u] > c) schon = 1;
    }
    return schon;
  };

  // --- Zu zweit: Von je drei Arbeiten müssen zwei nacheinander laufen. Ab drei Personen lohnt die Vorausschau nicht ---
  // Das wären in einem Festmenü 6.000 Streitfragen. Eng wird es aber erst, wo sich zwei Arbeiten überlappen müssen,
  // deshalb merkt sich die Suche nur je Paar, ob x noch vor y passt: 0 = geht nicht mehr, 1 = noch offen, 2 = gilt schon.
  const zuZweit = regeln.personen === 2 && gilt('haende') ? arbeiten : [];
  const P = zuZweit.length;
  const vorher = new Int8Array(P * P);
  const paarVon = Int32Array.from(zuZweit, (s) => ende.get(s.id)[0]);
  const paarZu = Int32Array.from(zuZweit, (s) => beginn.get(s.id)[0]);
  const paarSpielraum = Int32Array.from(zuZweit, (s) => -ende.get(s.id)[1]);
  /** „x vor y“ als Bedingung */
  const xVorY = (x, y) => [paarVon[x], paarZu[y], paarSpielraum[x]];
  const schauePaareAn = (D) => {
    for (let x = 0; x < P; x++) {
      for (let y = 0; y < P; y++) {
        if (x === y) continue;
        const [u, v, c] = [paarVon[x], paarZu[y], paarSpielraum[x]];
        if (D[u * N + v] + c < 0) vorher[x * P + y] = 0;
        else vorher[x * P + y] = D[v * N + u] <= c ? 2 : 1;
      }
    }
  };
  /** Muss sich eine Arbeit mit zwei anderen überlappen, laufen diese beiden nacheinander. */
  const folgereDreier = (D) => {
    schauePaareAn(D);
    let neu = false;
    for (let x = 0; x < P; x++) {
      const zugleich = [];
      for (let y = 0; y < P; y++) if (y !== x && vorher[x * P + y] === 0 && vorher[y * P + x] === 0) zugleich.push(y);
      for (const [i, y] of zugleich.entries()) {
        for (const z of zugleich.slice(0, i)) {
          const yz = vorher[y * P + z];
          const zy = vorher[z * P + y];
          if (yz === 0 && zy === 0) return null;
          if (yz === 2 || zy === 2 || (yz === 1 && zy === 1)) continue;
          if (!setze(D, yz === 1 ? xVorY(y, z) : xVorY(z, y))) return null;
          neu = true;
        }
      }
    }
    return neu;
  };

  const griffFrage = new Uint8Array(fragen.length);
  for (const nummern of griffFragen.values()) for (const i of nummern) griffFrage[i] = 1;
  const unterbrechungen = (nummern, stand) => {
    let sicher = 0;
    let offen = 0;
    for (const i of nummern) {
      if (stand[i] === INNEN) sicher++;
      else if (stand[i] > 0 && stand[i] & INNEN_BIT) offen++;
    }
    return { sicher, offen };
  };

  // --- Folgerungen: Bleibt nur eine Antwort übrig, gilt sie ---
  let aktiv = fragen.map((_, i) => i); // ohne die Fragen, die schon vor der ersten Entscheidung beantwortet sind
  const folgere = (D, stand) => {
    for (let neu = true; neu;) {
      neu = false;
      for (const i of aktiv) {
        let maske = stand[i];
        if (maske <= 0) continue;
        const frage = fragen[i];
        let zahl = 0;
        let letzte = -1;
        let beantwortet = false;
        for (let k = 0; k < frage.length; k++) {
          if (!(maske & (1 << k))) continue;
          const stelle = lage(D, ersteAntwort[i] + k);
          if (stelle > 0) {
            zahl++;
            letzte = k;
            beantwortet ||= stelle === 2;
          } else maske &= ~(1 << k);
        }
        if (zahl === 0) return false;
        // Gilt eine Antwort schon, ist die Frage erledigt; nur beim Griff zählt noch, ob er eine Arbeit unterbricht.
        if (beantwortet && !griffFrage[i]) {
          stand[i] = 0;
          continue;
        }
        // Mit einer zweiten Person ist nur offen, ob der Griff die Arbeit unterbricht.
        stand[i] = griffFrage[i] && !eineHand && !(maske & INNEN_BIT) ? 0 : maske;
        if (zahl > 1) continue;
        if (!frage[letzte].every((kante) => setze(D, kante))) return false;
        stand[i] = griffFrage[i] && letzte === ANTWORT_INNEN ? INNEN : 0;
        neu = true;
      }
      const dreier = folgereDreier(D);
      if (dreier === null) return false;
      neu ||= dreier;
      // Jeder Griff, der eine Arbeit unterbricht, verlängert sie. Läuft sie schon, steht ihr Ende fest.
      for (const s of arbeiten) {
        const nummern = griffFragen.get(s.id);
        if (nummern.length === 0 || s.getan) continue;
        const { sicher, offen } = unterbrechungen(nummern, stand);
        const a = beginn.get(s.id);
        const e = ende.get(s.id);
        const kuerzest = nach(a, e, dauer(s) + sicher * griffMinuten);
        const laengst = nach(e, a, -(dauer(s) + (sicher + offen + fremdeGriffe) * griffMinuten));
        if (erzwungen(D, kuerzest) && erzwungen(D, laengst)) continue;
        if (!setze(D, kuerzest) || !setze(D, laengst)) return false;
        neu = true;
      }
    }
    return true;
  };

  // --- Was der späteste Plan verletzt; jede Stelle liefert die Entscheidungen, von denen eine gelten muss ---
  const erfuellt = (D, [u, v, c]) => D[v] - D[u] + c >= 0;
  /** Hält der späteste Plan die Antwort a schon ein? */
  const stimmt = (D, a) => {
    for (let e = ersteKante[a]; e < ersteKante[a + 1]; e++) if (D[zuPunkt[e]] - D[vonPunkt[e]] + spielraum[e] < 0) return false;
    return true;
  };
  const zeit = (D, s) => {
    const a = beginn.get(s.id);
    const e = ende.get(s.id);
    return { von: D[a[0]] + a[1], bis: D[e[0]] + e[1] };
  };
  const antwort = (i, k) => ({ kanten: fragen[i][k], frage: i, stand: griffFrage[i] && k === ANTWORT_INNEN ? INNEN : 0 });
  const ohneInnen = (nummern) => ({ kanten: [], nichtInnen: nummern });

  // Mischt, welche Frage zuerst drankommt: fest je Variante, damit dasselbe Menü immer denselben Plan ergibt.
  let variante = 0;
  const streuung = (i) => (variante === 0 ? 0 : (Math.imul((i + 1) * variante, 0x9e3779b1) >>> 0) / 4294967296 * STREUUNG_MINUTEN);

  const dreierNr = (x, y, z) => (x * (x - 1) * (x - 2)) / 6 + (y * (y - 1)) / 2 + z;
  const bewerte = (werte, nummer) => Math.min(...werte) + Math.max(...werte) / 100 + werte.length * 5 + streuung(nummer);

  /** Die engste Streitfrage, die der Plan noch falsch beantwortet. Zuerst die Antwort mit am meisten Luft. */
  const engsteFrage = (D, stand) => {
    let wahl = null;
    let engste = UNBEGRENZT;
    let unterbricht = -1;
    for (const i of aktiv) {
      const maske = stand[i];
      if (maske <= 0) continue;
      const frage = fragen[i];
      let passt = -1;
      for (let k = 0; k < frage.length; k++) {
        if (maske & (1 << k) && (passt < 0 || passt === ANTWORT_INNEN) && stimmt(D, ersteAntwort[i] + k)) passt = k;
      }
      if (passt >= 0) {
        if (griffFrage[i] && passt === ANTWORT_INNEN) unterbricht = i;
        continue;
      }
      const luft = [];
      for (let k = 0; k < frage.length; k++) {
        if (maske & (1 << k)) luft.push([Math.min(...frage[k].map(([u, v, c]) => (u === v ? 0 : D[u * N + v]) + c)), k]);
      }
      const enge = bewerte(luft.map(([wert]) => wert), i);
      if (enge < engste) {
        engste = enge;
        wahl = { i, luft };
      }
    }
    // Drei Arbeiten zugleich? Die Lage je Paar steht noch von `folgere`.
    const zugleich = (x, y) => D[paarZu[y]] - D[paarVon[x]] + paarSpielraum[x] < 0 && D[paarZu[x]] - D[paarVon[y]] + paarSpielraum[y] < 0;
    for (let x = 0; x < P; x++) {
      const davor = [];
      for (let y = 0; y < x; y++) {
        if (!zugleich(x, y)) continue;
        for (const z of davor) {
          if (!zugleich(y, z)) continue;
          const luft = [[x, y], [y, x], [x, z], [z, x], [y, z], [z, y]].filter(([a, b]) => vorher[a * P + b] > 0)
            .map(([a, b]) => [D[paarVon[a] * N + paarZu[b]] + paarSpielraum[a], xVorY(a, b)]);
          const enge = bewerte(luft.map(([wert]) => wert), fragen.length + dreierNr(x, y, z));
          if (enge < engste) {
            engste = enge;
            wahl = { luft };
          }
        }
        davor.push(y);
      }
    }
    if (wahl) return { zweige: wahl.luft.sort((a, b) => b[0] - a[0]).map(([, k]) => (wahl.i === undefined ? { kanten: [k] } : antwort(wahl.i, k))) };
    return { unterbricht };
  };

  /** Zu viele gleichzeitig: Von `platz + 1` überlappenden müssen zwei nacheinander laufen. */
  const spitze = (eintraege, platz) => {
    for (const x of eintraege) {
      const da = eintraege.filter((y) => y.von <= x.von && y.bis > x.von);
      if (da.length > platz) return [x, ...da.filter((y) => y !== x)].slice(0, platz + 1);
    }
    return null;
  };
  const nacheinander = (eintraege, abstand = 0) => eintraege.flatMap((x) => eintraege.filter((y) => y !== x)
    .map((y) => ({ kanten: [nach(x.p2, y.p1, abstand)] })));
  const eintrag = (D, s) => ({ ...zeit(D, s), p1: beginn.get(s.id), p2: ende.get(s.id), minuten: s.minuten });
  const griffEintrag = (D, g) => {
    const von = D[g.punkt[0]] + g.punkt[1];
    return { von, bis: von + griffMinuten, p1: g.punkt, p2: bisGriff(g), minuten: griffMinuten, griff: g };
  };

  const ueberlastet = (D, stand) => {
    for (const { platz, belegt } of belegung) {
      const zuviel = belegt.length > platz && spitze(belegt.map((s) => eintrag(D, s)), platz);
      if (zuviel) return nacheinander(zuviel);
    }
    if (eineHand || !gilt('haende')) return null;
    // Zwei Griffe, die dieselbe Arbeit unterbrechen, macht dieselbe Person nacheinander.
    for (const nummern of griffFragen.values()) {
      const inArbeit = griffe.filter((g) => griffNummern.get(g).some((i) => stand[i] === INNEN && nummern.includes(i)));
      const zugleich = spitze(inArbeit.map((g) => griffEintrag(D, g)), 1);
      if (zugleich) return nacheinander(zugleich);
    }
    const frei = griffe.filter((g) => !griffNummern.get(g).some((i) => stand[i] === INNEN));
    const personen = spitze([...arbeiten.map((s) => eintrag(D, s)), ...frei.map((g) => griffEintrag(D, g))], regeln.personen);
    if (!personen) return null;
    // Statt einer freien Person kann auch jemand seine Arbeit kurz unterbrechen.
    const unterbrechen = personen.filter((x) => x.griff).flatMap((x) => griffNummern.get(x.griff))
      .filter((i) => stand[i] > 0 && stand[i] & INNEN_BIT).map((i) => antwort(i, ANTWORT_INNEN));
    return [...nacheinander(personen), ...unterbrechen];
  };

  /** Am Tisch: zu viele Minuten Handarbeit ohne Pause dazwischen. */
  const zuLangeWeg = (D) => {
    if (!gilt('tisch')) return null;
    const alle = [...arbeiten.filter((s) => !istFest(s)).map((s) => eintrag(D, s)), ...griffe.filter((g) => !istFest(g.abschnitt)).map((g) => griffEintrag(D, g))];
    for (const tisch of modell.tisch) {
      const dabei = alle.filter((x) => x.von < tisch.bis && x.bis > tisch.von).sort((a, b) => a.von - b.von);
      let gruppe = [];
      let bis = 0;
      for (const x of dabei) {
        if (gruppe.length > 0 && x.von - bis >= regeln.tischPauseMinuten) gruppe = [];
        bis = gruppe.length > 0 ? Math.max(bis, x.bis) : x.bis;
        gruppe.push(x);
        if (gruppe.reduce((summe, y) => summe + y.minuten, 0) <= regeln.tischHaendeMinuten) continue;
        return [
          ...gruppe.map((y) => ({ kanten: ausserhalb(y.p1, y.p2, tisch)[0] })),
          ...gruppe.map((y) => ({ kanten: ausserhalb(y.p1, y.p2, tisch)[1] })),
          ...nacheinander(gruppe, regeln.tischPauseMinuten).filter(({ kanten }) => !kanten.every((kante) => erfuellt(D, kante))),
        ];
      }
    }
    return null;
  };

  /** Zuerst die Entscheidung, die am meisten Luft lässt. */
  const nachLuft = (D, zweige) => zweige && zweige
    .map((zweig, i) => ({ zweig, luft: Math.min(...zweig.kanten.map(([u, v, c]) => (u === v ? 0 : D[u * N + v]) + c)) + streuung(i) }))
    .sort((a, b) => b.luft - a.luft)
    .map(({ zweig }) => zweig);

  /** Eine Arbeit dauert genau so lange wie im Profil plus Puffer plus die Griffe, die sie unterbrechen. */
  const unklareLaenge = (D, stand) => {
    for (const s of arbeiten) {
      const nummern = griffFragen.get(s.id);
      const { sicher, offen } = unterbrechungen(nummern, stand);
      const { von, bis } = zeit(D, s);
      if (s.getan || offen === 0 || bis - von === dauer(s) + sicher * griffMinuten) continue;
      const unklar = nummern.filter((i) => stand[i] > 0 && stand[i] & INNEN_BIT);
      return [ohneInnen(unklar), ...unklar.map((i, x) => ({ ...antwort(i, ANTWORT_INNEN), nichtInnen: unklar.slice(0, x) }))];
    }
    return null;
  };

  // --- Die Suche selbst ---
  let knoten = 0;
  let knotenMax = 0;
  let abgebrochen = false;
  const suche = (D, stand) => {
    knoten++;
    if (knoten > knotenMax) {
      abgebrochen = true;
      return null;
    }
    if (!folgere(D, stand)) return null;
    const { zweige: frage, unterbricht } = engsteFrage(D, stand);
    const zweige = frage || nachLuft(D, ueberlastet(D, stand) || zuLangeWeg(D)) ||
      (unterbricht >= 0 ? [antwort(unterbricht, ANTWORT_INNEN), ohneInnen([unterbricht])] : null) || unklareLaenge(D, stand);
    if (!zweige) return { D, stand };
    for (const { kanten, frage: i, stand: neu, nichtInnen = [] } of zweige) {
      if (!kanten.every((kante) => moeglich(D, kante))) continue;
      const D2 = D.slice();
      if (!kanten.every((kante) => setze(D2, kante))) continue;
      const stand2 = stand.slice();
      for (const n of nichtInnen) stand2[n] &= ~INNEN_BIT;
      if (i !== undefined) {
        stand2[i] = neu;
        // Ein Griff unterbricht höchstens eine Arbeit.
        if (neu === INNEN) for (const n of griffNummern.get(griffe.find((g) => griffNummern.get(g).includes(i)))) if (stand2[n] > 0) stand2[n] &= ~INNEN_BIT;
      }
      const ergebnis = suche(D2, stand2);
      if (ergebnis || abgebrochen) return ergebnis;
      // Diese Entscheidung ist ausgeschlossen; für die übrigen gilt das Gegenteil, damit nichts doppelt probiert wird.
      if (neu === INNEN) stand[i] &= ~INNEN_BIT;
      else if (kanten.length === 1) {
        const [u, v, c] = kanten[0];
        if (!setze(D, [v, u, -c - 1])) return null;
      }
    }
    return null;
  };

  const anfang = Int32Array.from(fragen, (frage) => (1 << frage.length) - 1);
  if (!folgere(wurzel, anfang)) return unmoeglich;
  aktiv = aktiv.filter((i) => anfang[i] > 0);
  return (welche = 0, hoechstens = KNOTEN_MAX) => {
    variante = welche;
    knotenMax = hoechstens;
    knoten = 0;
    abgebrochen = false;
    const ergebnis = suche(wurzel.slice(), anfang.slice());
    if (!ergebnis) return { zeiten: null, griffe: [], bewiesen: !abgebrochen, knoten };
    const { D, stand } = ergebnis;
    return {
      zeiten: new Map(abschnitte.map((s) => [s.id, zeit(D, s)])),
      griffe: griffe.map((g) => {
        const { von, bis } = griffEintrag(D, g);
        const unterbrochen = arbeiten.find((s) => griffFragen.get(s.id).some((i) => stand[i] === INNEN && griffNummern.get(g).includes(i)));
        return { abschnitt: g.abschnitt.id, art: g.art, griff: g.griff, von, bis, unterbricht: unterbrochen?.id ?? null };
      }),
      bewiesen: false,
      knoten,
    };
  };
}

/**
 * Wie sucheAblauf, aber mit mehreren kurzen Anläufen in anderer Reihenfolge: Eine Suche, die sich früh falsch
 * entschieden hat, kommt da auch mit viel Zeit nicht heraus, ein neuer Anlauf oft sofort. Findet keiner einen
 * Plan, folgen mit `gruendlich` längere Anläufe und ein letzter, der lange durchgeht, denn nur so lässt sich
 * beweisen, dass es keinen gibt.
 */
export function sucheInAnlaeufen(modell, regeln, { anlaeufe = ANLAEUFE, gruendlich = false, ...optionen } = {}) {
  const versuche = bereiteSuche(modell, regeln, optionen);
  let knoten = 0;
  const kurz = Math.max(KNOTEN_JE_ANLAUF, KNOTEN_JE_ABSCHNITT * modell.abschnitte.length);
  const grenzen = Array(anlaeufe).fill(kurz);
  if (gruendlich) grenzen.push(...Array(LANGE_ANLAEUFE).fill(Math.max(KNOTEN_JE_LANGEM_ANLAUF, kurz)), KNOTEN_MAX);
  for (const [i, grenze] of grenzen.entries()) {
    const ergebnis = versuche(grenze === KNOTEN_MAX ? 0 : i, grenze);
    knoten += ergebnis.knoten;
    if (ergebnis.zeiten || ergebnis.bewiesen) return { ...ergebnis, knoten };
  }
  return { zeiten: null, griffe: [], bewiesen: false, knoten };
}

/**
 * Wie weit lässt sich jeder Abschnitt schieben, und was ändert eine Frist daran? Es zählt, was Reihenfolge, Warten, Servieren, Tisch und
 * Nacht übrig lassen. Hände und Geräte zählen nicht mit, der wahre Spielraum kann also kleiner sein.
 * @param {object} optionen - wie bei sucheAblauf, dazu `ausgenommen`: Abschnitte, für die Tisch und Nacht nicht gelten, und `mitGriffen`:
 *   Auch für die Griffe an etwas, das allein läuft, steht nachts niemand auf
 * @returns {?{spanne: function(string): {ab: number, bis: number}, mitFrist: function(string, number): ?object}} null, wenn sich schon
 *   das widerspricht. `spanne`: frühester und spätester Beginn. `mitFrist`: dasselbe, wenn der Abschnitt bis zu dieser Minute fertig ist;
 *   null, wenn das nicht geht
 */
export function tasteAb(modell, regeln, { ausgenommen = new Set(), mitGriffen = false, ...optionen } = {}) {
  const { gilt, arbeiten, griffe, dauer, beginn, ende, N, setze, wurzel, geht } = stelleAuf(modell, regeln, optionen);
  if (!geht) return null;
  const frei = (s) => !istFest(s) && !ausgenommen.has(s.id);
  const haende = arbeiten.filter(frei).map((s) => ({ a: beginn.get(s.id), e: ende.get(s.id), minuten: dauer(s), lang: s.minuten > regeln.tischHaendeMinuten }));
  const kurz = mitGriffen
    ? griffe.filter(({ abschnitt }) => frei(abschnitt)).map(({ punkt }) => ({ a: punkt, e: [punkt[0], punkt[1] + regeln.griffMinuten], minuten: regeln.griffMinuten }))
    : [];
  const zonen = [
    ...(gilt('tisch') ? modell.tisch.map((zeit) => ({ zeit, wer: haende.filter(({ lang }) => lang) })) : []),
    ...(gilt('nacht') ? modell.nacht.map((zeit) => ({ zeit, wer: [...haende, ...kurz] })) : []),
  ];
  const spanneVon = (D, [punkt, versatz]) => ({ ab: versatz - D[punkt * N], bis: D[punkt] + versatz });
  /** Liegt ein Ende der Spanne dort, wo niemand in der Küche steht, rückt es an den Rand dieser Zeit. */
  const raeume = (D) => {
    for (let neu = true; neu;) {
      neu = false;
      for (const { zeit, wer } of zonen) {
        for (const { a, e, minuten } of wer) {
          const stoert = (von) => von < zeit.bis && von + minuten > zeit.von;
          if (stoert(spanneVon(D, a).bis)) {
            if (!setze(D, nach(e, NULLPUNKT, -zeit.von))) return false;
            neu = true;
          }
          if (stoert(spanneVon(D, a).ab)) {
            if (!setze(D, nach(NULLPUNKT, a, zeit.bis))) return false;
            neu = true;
          }
        }
      }
    }
    return true;
  };
  const sicht = (D) => (raeume(D) ? {
    spanne: (id) => spanneVon(D, beginn.get(id)),
    mitFrist: (id, minute) => {
      const neu = D.slice();
      return setze(neu, nach(ende.get(id), NULLPUNKT, -minute)) ? sicht(neu) : null;
    },
  } : null);
  return sicht(wurzel);
}

/**
 * Frühester und spätester Beginn je Abschnitt, siehe tasteAb.
 * @returns {?Map<string, {ab: number, bis: number}>} null, wenn sich schon das widerspricht
 */
export function spannen(modell, regeln, optionen) {
  const stand = tasteAb(modell, regeln, optionen);
  return stand && new Map(modell.abschnitte.map(({ id }) => [id, stand.spanne(id)]));
}
