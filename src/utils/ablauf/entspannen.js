/**
 * Macht einen fertigen Plan entspannter (Abendplaner, Paket B, Tracker docs/vorhaben/abendplaner.md). Drei Wünsche, der Reihe
 * nach, der frühere gewinnt:
 *   1. Ruhe vor dem Gang: Was stehen darf, ist fertig, bevor der Gang davor serviert wird.
 *   2. Schneiden am Stück: alles, was geschnitten wird, dicht beieinander, Rohes zuletzt (schneiden.js).
 *   3. Spät anfangen.
 * Keiner ist eine Grenze: Geht einer nicht auf, fällt er weg. „Vorarbeit fertig“ geht allen dreien vor.
 */
import { istVorarbeit, tagVon } from './regeln';
import { blockMinuten, reihenfolge, schneideArbeiten } from './schneiden';
import { sucheInAnlaeufen } from './suche';

/** Was so lange warten darf, muss nicht kurz vor dem Gang noch jemanden beschäftigen. */
const DARF_STEHEN = ['bereit', 'kuehl', 'vortag', 'haltbar'];
const MUSS_FRISCH = ['sofort', 'kurz'];

/** So viele Entscheidungen dürfen alle Wünsche zusammen kosten; gezählt statt gestoppt, damit jedes Gerät denselben Plan findet. */
const KNOTEN_WUENSCHE = 6000;
// Schon das Aufstellen der Aufgabe kostet etwa so viel wie so viele Entscheidungen.
const KNOTEN_AUFBAU = 40;
/** Um so viele Minuten rückt der Beginn je Versuch nach hinten, erst grob, dann fein. */
const SPAETER = [30, 15, 5];
const ANLAEUFE_SPAET = 2;

const beweglich = (s) => !Number.isFinite(s.fest) && !s.getan && !s.ereignis;

/**
 * Wunsch 1 je Abschnitt: am besten vor dem Servieren des Gangs davor (`bis`), sonst bevor das Heiße desselben Gangs beginnt
 * (`vor`). Das gilt nur für den Tag des Essens.
 */
function ruheVorDemGang({ abschnitte, tisch }, amTag, streng) {
  const gaenge = [...tisch].sort((a, b) => a.von - b.von);
  const davor = new Map(gaenge.map(({ gang }, i) => [gang, gaenge[i - 1]?.von ?? null]));
  const heiss = abschnitte.filter((x) => amTag(x) && MUSS_FRISCH.includes(x.stufe) && !x.waermt && !x.nurGeraet);
  return abschnitte.filter((s) => s.person && s.gang !== null && amTag(s) && DARF_STEHEN.includes(s.stufe)).map((s) => ({
    id: s.id,
    bis: streng ? davor.get(s.gang) ?? null : null,
    vor: heiss.filter((x) => x.gang === s.gang && x !== s && !s.davor.has(x.id)).map((x) => x.id),
  }));
}

/** Später als so kann der Tag nicht beginnen, sonst wird die Vorarbeit nicht mehr rechtzeitig fertig. */
function spaetesterBeginn({ abschnitte, vorarbeitBis }, regeln, amTag, puffer) {
  const last = abschnitte.filter((s) => s.person && amTag(s) && istVorarbeit(s)).reduce((summe, s) => summe + s.minuten + (puffer.get(s.id) ?? 0), 0);
  return vorarbeitBis - Math.floor(last / regeln.personen);
}

/**
 * @param {object} modell - aus baueModell
 * @param {object} regeln
 * @param {object} loesung - die Lösung hinter dem bisherigen Plan, mit `folie`, `locker`, `puffer` und `wunsch`
 * @param {{beginn: Map<number, number>, vorarbeitFertig: boolean}} bisher - `beginn`: erste Zeile je Tag im bisherigen Plan, davor
 *   soll auch der neue nicht anfangen; `vorarbeitFertig`: steht dieses Versprechen im bisherigen Plan, bleibt es
 * @returns {?object} wie `loesung`, dazu `nichtVor`; null, wenn kein Wunsch etwas geändert hat
 */
export function entspanne(modell, regeln, loesung, { beginn, vorarbeitFertig }) {
  const { abschnitte } = modell;
  const puffer = loesung.puffer ?? new Map();
  const vorher = new Map([...loesung.zeiten].map(([id, { von }]) => [id, von]));
  const amTag = (s) => beweglich(s) && vorher.get(s.id) >= 0;
  const amTagAb = beginn.get(0) ?? 0;
  /** Der Tag des Essens beginnt um `ab`, jeder andere nicht früher als bisher. */
  const fruehestens = (ab) => new Map(abschnitte.filter(beweglich).map((s) => {
    const von = vorher.get(s.id);
    return [s.id, amTag(s) ? Math.max(ab, Math.min(von, amTagAb)) : Math.min(von, beginn.get(tagVon(von)) ?? von)];
  }));

  const fest = { ...loesung.wunsch, ...(vorarbeitFertig ? { vorarbeit: true } : {}), folie: new Set(loesung.folie), locker: new Set(loesung.locker), puffer };
  let wuensche = { nichtVor: fruehestens(amTagAb) };
  let beste = null;
  let vorrat = KNOTEN_WUENSCHE;
  const versuche = (wunsch, anlaeufe = 1) => {
    if (vorrat <= 0) return false;
    const { knoten, ...ergebnis } = sucheInAnlaeufen(modell, regeln, { ...fest, ...wuensche, ...wunsch, anlaeufe });
    vorrat -= knoten + KNOTEN_AUFBAU;
    if (!ergebnis.zeiten) return false;
    wuensche = { ...wuensche, ...wunsch };
    beste = { ...loesung, ...ergebnis, wunsch: { ...fest, ...wuensche } };
    return true;
  };

  const ruhe = ruheVorDemGang(modell, amTag, true);
  if (ruhe.length > 0 && !versuche({ fertig: ruhe })) versuche({ fertig: ruheVorDemGang(modell, amTag, false) });

  // Der Tag des Essens zuerst, dann der Vortag: Jeder hat seinen eigenen Block.
  const arbeiten = schneideArbeiten(modell).filter(({ s }) => beweglich(s));
  for (const tag of [...new Set(arbeiten.map(({ s }) => tagVon(vorher.get(s.id))))].sort((a, b) => b - a)) {
    const dabei = arbeiten.filter(({ s }) => tagVon(vorher.get(s.id)) === tag);
    if (dabei.length < 2) continue;
    const dauern = dabei.map(({ s }) => s.minuten + (puffer.get(s.id) ?? 0));
    let paare = null;
    regeln.schneideStufen.some(({ ordnung, faktoren }) => {
      // Eine lockerere Reihenfolge lohnt nur, wenn sie hier wirklich lockerer ist.
      const davor = reihenfolge(dabei, ordnung);
      if (davor.length === paare) return false;
      paare = davor.length;
      return faktoren.some((faktor) => versuche({
        bloecke: [...(wuensche.bloecke ?? []), { ids: dabei.map(({ s }) => s.id), minuten: blockMinuten(dauern, regeln.personen, faktor), davor }],
      }));
    });
  }

  const erster = ({ zeiten }) => Math.min(...abschnitte.filter(amTag).map((s) => zeiten.get(s.id).von));
  let ab = Math.max(amTagAb, erster(beste ?? loesung));
  const hoechstens = fest.vorarbeit ? spaetesterBeginn(modell, regeln, amTag, puffer) : Infinity;
  if (Number.isFinite(ab)) {
    for (const schritt of SPAETER) while (ab + schritt <= hoechstens && versuche({ nichtVor: fruehestens(ab + schritt) }, ANLAEUFE_SPAET)) ab += schritt;
  }
  // Ein Gerät richtet deshalb niemand früher ein, wenn es auch anders geht und der Tag nicht früher beginnt.
  const geraete = abschnitte.filter((s) => s.nurGeraet && beweglich(s) && beste?.zeiten.get(s.id).von < vorher.get(s.id));
  if (geraete.length > 0) {
    const bisher = beste;
    versuche({ nichtVor: new Map([...wuensche.nichtVor, ...geraete.map((s) => [s.id, vorher.get(s.id)])]) });
    if (erster(beste) < erster(bisher)) beste = bisher;
  }
  return beste && { ...beste, nichtVor: Math.min(...[...wuensche.nichtVor].filter(([id]) => vorher.get(id) >= 0).map(([, minute]) => minute), Infinity) };
}
