/**
 * Konkrete Weine im Menü (Tracker docs/vorhaben/weinbegleitung.md, „Konkrete Weine im Menü“):
 * Stehen im Menü Weine aus der Getränkeverwaltung (Abschnitt „Drinks“ oder verknüpftes Event),
 * zeigt die Weinbegleitung ihre Getränkekacheln statt der allgemeinen Weinstile.
 *
 * Jeder Wein hat über getraenkStil.js einen Stil der Wissensbasis und wird mit denselben Regeln
 * bewertet wie die Stile (bewerteGang). Die Logik bleibt die der Weinbegleitung:
 *  - „Pro Gang“: Empfehlung ist der Wein mit dem höchsten Score; hat der gespeicherte Gang einen
 *    Stil, den einer der Weine hat (Menüfolge oder Fixierung), gewinnt dieser. Daneben je Farbe
 *    (Rot, Weiß) der beste Wein der anderen Farbe, auch unter S_MIN („passt bedingt“).
 *  - „Ein Wein für alles“: je Farbe ein Wein für alle Nicht-Dessert-Gänge (waehleEinWeinStil),
 *    Empfehlung der gespeicherte gemeinsame Stil, sonst die Option mit dem höheren Minimum.
 *    Rosé nur, wenn kein Rot- oder Weißwein (Sekt zählt als Weiß) zu allen Gängen infrage kommt.
 *    Dessert-Gänge behalten ihren eigenen Wein; ein Wein, der schon im Kopf steht, erscheint dort
 *    nicht noch einmal (Eigentümer, 17.12.2026: „warum taucht der Weißwein doppelt auf?“). Bleibt
 *    keiner, steht beim Dessert der Weinstil.
 * Eigene Weine haben Vorrang (Eigentümer, 17.12.2026, offener Punkt (b)): Kommt ein Wein infrage
 * (nurZu), erscheint er auch, wenn keiner S_MIN erreicht (bzw. im Modus „Ein Wein“ das Minimum
 * S_MIN über alle Gänge). Dann ist keiner die Empfehlung, alle heißen „passt bedingt“, und die
 * Anzeige nennt den besser passenden Weinstil. Nur wenn kein Wein infrage kommt, bleibt es bei
 * den allgemeinen Weinstilen.
 *
 * Berechnet beim Anzeigen aus den aktuellen Gang-Profilen (gaengeAusMenue), nicht im Snapshot:
 * Weine kommen oft erst nach der Weinbegleitung dazu, und ein Event ändert seine Getränke live.
 * Kein KI-Aufruf, keine neue RULES_VERSION.
 */
import { S_MIN, OPTION_FARBEN } from './konstanten';
import { ermittleGruende, istKandidat } from './bewertung';
import { bewerteGang, labelFuerOption, waehleEinWeinStil } from './engine';
import { GANG_STATUS_OK } from './gang';
import { getStil } from './wissensbasis';

const farbeVon = (eintrag) => getStil(eintrag.stilId)?.farbe || null;

// Farbe der Rosé-Stile in stile.json (Sekt zählt dort als Weiß)
const FARBE_ROSE = 'rose';

const gruende = (stilId, bewertung, gang) => ermittleGruende(getStil(stilId), bewertung?.profil || gang.gang.profil);

const sektion = (gang) => ({ sektionIndex: gang.sektionIndex, sektionName: gang.sektionName });

/**
 * Weine eines Gangs im Modus „Pro Gang“ (und bei älteren Snapshots „Ein Wein“ je Gang).
 * @param {Object} gang - Eintrag aus gaengeAusMenue
 * @param {Array<Object>} weine - Weine mit `stilId` (weineMitStil)
 * @param {{bevorzugterStilId?: string|null, fixiert?: boolean}} [optionen] - Stil und Fixierung des
 *   gespeicherten Gangs
 * @returns {Array<Object>|null} Einträge (Empfehlung bzw. bester Wein zuerst) mit wein, stilId,
 *   farbe, label, regelIds, istEmpfehlung, fixiert; ohne Wein ab S_MIN ist keiner die Empfehlung.
 *   null, wenn kein Wein infrage kommt
 */
export function weineFuerGang(gang, weine, { bevorzugterStilId = null, fixiert = false } = {}) {
  if (!gang || gang.gang?.status !== GANG_STATUS_OK || !Array.isArray(weine) || weine.length === 0) return null;
  const nachStil = new Map(bewerteGang(gang).map((bewertung) => [bewertung.stilId, bewertung]));
  const kandidaten = weine
    .map((wein, index) => ({ wein, index, stilId: wein.stilId, bewertung: nachStil.get(wein.stilId) }))
    .filter((eintrag) => eintrag.bewertung?.infrage)
    .sort((a, b) => (b.bewertung.score - a.bewertung.score) || (a.index - b.index));

  const bevorzugt = bevorzugterStilId
    ? kandidaten.find((eintrag) => eintrag.stilId === bevorzugterStilId
      && (fixiert || eintrag.bewertung.score >= S_MIN))
    : null;
  const empfehlung = bevorzugt || (kandidaten[0] && istKandidat(kandidaten[0].bewertung) ? kandidaten[0] : null);
  // Ohne Empfehlung führt der beste Wein, welcher Farbe auch immer (auch Rosé)
  const erster = empfehlung || kandidaten[0];
  if (!erster) return null;

  const ersteFarbe = farbeVon(erster);
  const optionen = OPTION_FARBEN
    .filter((farbe) => farbe !== ersteFarbe)
    .map((farbe) => kandidaten.find((eintrag) => eintrag !== erster && farbeVon(eintrag) === farbe))
    .filter(Boolean)
    .sort((a, b) => (b.bewertung.score - a.bewertung.score) || (a.index - b.index));

  return [erster, ...optionen].map((eintrag) => ({
    wein: eintrag.wein,
    stilId: eintrag.stilId,
    farbe: farbeVon(eintrag),
    label: labelFuerOption(eintrag.bewertung.score),
    regelIds: gruende(eintrag.stilId, eintrag.bewertung, gang),
    istEmpfehlung: eintrag === empfehlung,
    fixiert: eintrag === empfehlung && Boolean(bevorzugt) && fixiert,
  }));
}

const nachMinimum = (a, b) => (b.minimum - a.minimum) || (b.summe - a.summe) || (a.index - b.index);

/**
 * Weine im Kopf im Modus „Ein Wein für alles“.
 * @param {Array<Object>} gaenge - Ergebnis von gaengeAusMenue
 * @param {Array<Object>} weine - Weine mit `stilId` (weineMitStil)
 * @param {{bevorzugterStilId?: string|null, fixiert?: boolean}} [optionen] - gespeicherter gemeinsamer
 *   Stil und ob ein Bearbeiter ihn festgelegt hat
 * @returns {{optionen: Array<Object>|null, desserts: Map<number, Array<Object>>}} optionen: je Farbe
 *   ein Wein (Empfehlung zuerst, sonst das höhere Minimum zuerst) mit wein, stilId, farbe, label
 *   (schwächster Gang), istEmpfehlung, fixiert, besteGaenge, gaenge (je Gang label und regelIds);
 *   erreicht keiner das Minimum S_MIN, ist keiner die Empfehlung; null, wenn keiner für alle Gänge
 *   infrage kommt. desserts: je sektionIndex eines Dessert-Gangs dessen Wein (wie weineFuerGang,
 *   nur der erste), ohne die Weine aus optionen; kommt sonst keiner infrage, fehlt der Gang
 */
export function weineFuerEinWein(gaenge, weine, { bevorzugterStilId = null, fixiert = false } = {}) {
  const leer = { optionen: null, desserts: new Map() };
  if (!Array.isArray(weine) || weine.length === 0 || !Array.isArray(gaenge)) return leer;

  const bewertet = gaenge
    .filter((gang) => gang.gang?.status === GANG_STATUS_OK)
    .map((gang) => ({ ...gang, bewertungen: bewerteGang(gang) }));
  const hauptgaenge = bewertet.filter((gang) => !gang.istDessert && gang.bewertungen.some(istKandidat));

  // Dessert-Gänge mit eigenem Wein, ohne die Weine, die schon im Kopf stehen
  const dessertsOhne = (imKopf = []) => {
    const ausgeschlossen = new Set(imKopf.map((eintrag) => eintrag.wein));
    const uebrige = weine.filter((wein) => !ausgeschlossen.has(wein));
    const desserts = new Map();
    bewertet.filter((gang) => gang.istDessert).forEach((gang) => {
      const eintraege = weineFuerGang(gang, uebrige);
      if (eintraege) desserts.set(gang.sektionIndex, eintraege.slice(0, 1));
    });
    return desserts;
  };

  if (hauptgaenge.length === 0) return { optionen: null, desserts: dessertsOhne() };

  const eintraege = weine.map((wein, index) => {
    const bewertungen = hauptgaenge.map((gang) => gang.bewertungen.find((bewertung) => bewertung.stilId === wein.stilId));
    if (bewertungen.some((bewertung) => !bewertung?.infrage)) return null;
    const scores = bewertungen.map((bewertung) => bewertung.score);
    return {
      wein,
      index,
      stilId: wein.stilId,
      bewertungen,
      scores,
      minimum: Math.min(...scores),
      summe: scores.reduce((summe, score) => summe + score, 0),
    };
  }).filter(Boolean);

  const jeFarbe = (farben) => farben
    .map((farbe) => waehleEinWeinStil(eintraege.filter((eintrag) => farbeVon(eintrag) === farbe)))
    .filter(Boolean)
    .sort(nachMinimum);
  // Rosé nur, wenn kein Rot- oder Weißwein für alle Gänge infrage kommt (sonst kein Rosé im Kopf)
  const rotWeiss = jeFarbe(OPTION_FARBEN);
  const optionen = rotWeiss.length > 0 ? rotWeiss : jeFarbe([FARBE_ROSE]);
  if (optionen.length === 0) return { optionen: null, desserts: dessertsOhne() };

  const bevorzugt = bevorzugterStilId
    ? optionen.find((eintrag) => eintrag.stilId === bevorzugterStilId && (fixiert || eintrag.minimum >= S_MIN))
    : null;
  const empfehlung = bevorzugt || (optionen[0].minimum >= S_MIN ? optionen[0] : null);

  const reihenfolge = empfehlung
    ? [empfehlung, ...optionen.filter((eintrag) => eintrag !== empfehlung)]
    : optionen;
  return {
    optionen: reihenfolge.map((eintrag) => {
      const bester = Math.max(...eintrag.scores);
      return {
        wein: eintrag.wein,
        stilId: eintrag.stilId,
        farbe: farbeVon(eintrag),
        label: labelFuerOption(eintrag.minimum),
        istEmpfehlung: eintrag === empfehlung,
        fixiert: eintrag === empfehlung && Boolean(bevorzugt) && fixiert,
        besteGaenge: hauptgaenge.filter((_, i) => eintrag.scores[i] >= bester).map(sektion),
        gaenge: hauptgaenge.map((gang, i) => ({
          ...sektion(gang),
          label: labelFuerOption(eintrag.scores[i]),
          regelIds: gruende(eintrag.stilId, eintrag.bewertungen[i], gang),
        })),
      };
    }),
    desserts: dessertsOhne(optionen),
  };
}
