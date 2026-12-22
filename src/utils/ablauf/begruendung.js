/**
 * Warum geht es nicht auf? Sucht die kleinste Menge aus Gerichten, Regeln und Abschnitten, die zusammen schon
 * unmöglich ist: Alles, was man weglassen kann, ohne dass es aufgeht, ist nicht schuld. Jede Aussage ist
 * nachgerechnet, nicht geschätzt.
 */
import { PLATZ_REGEL } from './regeln';
import { REGEL_ARTEN, sucheAblauf } from './suche';

// In dieser Reihenfolge wird weggelassen; was später drankommt, bleibt eher als Grund stehen.
const REIHENFOLGE = ['herd', 'tisch', 'nacht', 'haende', 'grill', 'pizzaofen', 'ofen', 'vorlauf', 'vortag'];
const KONFLIKTE_MAX = 3;
// Weglassen macht die Aufgabe leichter; wird sie dabei zu schwer zu entscheiden, bleibt das Teil eben stehen.
const KNOTEN_JE_VERSUCH = 300;
const KNOTEN_JE_BLICK = 100;

/** Jedes Gericht allein und jedes mit einem zweiten */
const kleineTeile = (gerichte) => [
  ...gerichte.map((nr) => [nr]),
  ...gerichte.flatMap((x, i) => gerichte.slice(i + 1).map((y) => [x, y])),
];
/** Alle Auswahlen, in denen nach einem Teil gesucht wird, der schon allein unmöglich ist, kleine zuerst. */
const teile = (gerichte) => [...kleineTeile(gerichte), ...gerichte.map((nr) => gerichte.filter((x) => x !== nr))];

const gerichtNummern = (modell) => [...new Set(modell.abschnitte.filter((s) => s.gang !== null).map((s) => s.gerichtNr))];
const verlinkteRezepte = (modell) => modell.gerichte.filter(({ gang }) => gang === null).map(({ daten }) => daten.id);

/** Die Gerichte und von den verlinkten Rezepten die, die sie über ein noch vorhandenes brauchen */
function gehoertZu(modell, { gerichte, verlinkt }) {
  const dabei = modell.abschnitte.filter((s) => gerichte.includes(s.gerichtNr));
  for (const s of dabei) {
    for (const id of s.rezepte) {
      if (verlinkt.includes(id) && !dabei.some((x) => x.gang === null && x.gericht === id)) dabei.push(...modell.abschnitte.filter((x) => x.gang === null && x.gericht === id));
    }
  }
  const ids = new Set(dabei.map((s) => s.id));
  return dabei.map((s) => ({ ...s, nach: s.nach.filter((id) => ids.has(id)) }));
}

/** So viele Griffe brauchen diese Abschnitte zusammen. */
export const zaehleGriffe = (abschnitte) => abschnitte.reduce((summe, s) => summe + s.griffe.length, 0);

/** Ist bewiesen, dass dieser Teil auch mit allen Ausnahmen nicht aufgeht? `griffe`: so viele hat das ganze Menü, wenn sie zählen sollen */
function istUnmoeglich(modell, regeln, { ohne = [], tisch = modell.tisch, stumm = [], geduldig = [], ...wer }, { knotenMax = KNOTEN_JE_VERSUCH, griffe = 0 } = {}) {
  const abschnitte = gehoertZu(modell, wer);
  const ergebnis = sucheAblauf({ ...modell, abschnitte, tisch }, regeln, {
    folie: new Set(abschnitte.filter((s) => s.folieMoeglich).map((s) => s.id)),
    locker: new Set(abschnitte.map((s) => s.id)),
    ohne: new Set(ohne),
    stumm: new Set(stumm),
    geduldig: new Set(geduldig),
    fremdeGriffe: Math.max(0, griffe - zaehleGriffe(abschnitte)),
    knotenMax,
  });
  return !ergebnis.zeiten && ergebnis.bewiesen;
}

/**
 * Schneller Blick vor der Suche: Meist scheitert ein Menü schon an einem Gericht oder an zweien. Das zeigt sich in
 * Millisekunden, am ganzen Menü dauert es Sekunden.
 *
 * @param {object} modell - aus baueModell
 * @param {object} regeln
 * @param {number} griffe - so viele Griffe hat das ganze Menü höchstens
 * @returns {?{gerichte: number[], sicher: boolean}} Nummern der Gerichte, die zusammen nicht gehen. `sicher`: Auch die
 *   übrigen Gerichte können nicht helfen. Das tun sie selten: Ihre Griffe verlängern eine Arbeit, deren Ergebnis sonst
 *   zu lange wartet, ihr Ofen ist nachts schon heiß, oder sie halten einen heiß, in dem am Vortag etwas war.
 */
export function findeUnmoeglichenTeil(modell, regeln, griffe) {
  const verlinkt = verlinkteRezepte(modell);
  const ohne = modell.abschnitte.some(({ nochHeiss }) => nochHeiss?.length > 0) ? ['nacht', 'vorlauf'] : ['nacht'];
  let verdacht = null;
  for (const gerichte of kleineTeile(gerichtNummern(modell))) {
    if (!istUnmoeglich(modell, regeln, { gerichte, verlinkt }, { knotenMax: KNOTEN_JE_BLICK })) continue;
    if (istUnmoeglich(modell, regeln, { gerichte, verlinkt, ohne }, { knotenMax: KNOTEN_JE_BLICK, griffe })) return { gerichte, sicher: true };
    verdacht ??= { gerichte, sicher: false };
  }
  return verdacht;
}

/**
 * Auch wenn die Suche für das ganze Menü zu keinem Urteil kam: Ist schon ein Teil unmöglich, ist es das Menü auch.
 *
 * @param {object} modell - aus baueModell
 * @param {object} regeln
 * @param {boolean} bewiesen - die Suche hat schon gezeigt, dass das ganze Menü keinen Plan hat
 * @param {?number[]} [teil] - Gerichte aus findeUnmoeglichenTeil
 * @returns {Array<{regeln: string[], tisch: string[], gerichte: Array<{gang: string, gericht: string}>,
 *   verlinkt: string[], abschnitte: Array<{gang: ?string, gericht: string, abschnitt: string}>}>}
 *   Bis zu drei Gründe, die nichts miteinander zu tun haben. Ohne `regeln` widersprechen sich die Zeiten im Profil
 *   selbst (die Sauce dauert länger, als das Fleisch ruhen darf); `abschnitte` sind dann die, die nicht warten können.
 *   `gerichte` nennt nur Gerichte des Menüs, `verlinkt` die verlinkten Rezepte, ohne die es aufginge; ihre
 *   Abschnitte haben `gang` null.
 */
export function begruende(modell, regeln, bewiesen, teil = null) {
  const unmoeglich = (stand) => istUnmoeglich(modell, regeln, stand);

  // Ein Gerät, das niemand benutzt, kann nicht schuld sein, und der Vortag nur, wenn er verlangt ist.
  const ungenutzt = Object.keys(PLATZ_REGEL).filter((geraet) => !modell.abschnitte.some((s) => s.geraet === geraet));
  if (!modell.abschnitte.some((s) => s.spaetestens !== null)) ungenutzt.push('vortag');
  const konflikte = [];
  let uebrig = gerichtNummern(modell);
  let verlinkt = verlinkteRezepte(modell);
  while (uebrig.length > 0 && konflikte.length < KONFLIKTE_MAX) {
    const alles = { verlinkt, ohne: ungenutzt, tisch: modell.tisch, stumm: [], geduldig: [] };
    const schonKlar = konflikte.length === 0 && (teil ?? (bewiesen ? uebrig : null));
    const auswahl = schonKlar || [uebrig, ...teile(uebrig)].find((gerichte) => unmoeglich({ ...alles, gerichte }));
    if (!auswahl) break;
    let stand = { ...alles, gerichte: auswahl };
    const versuche = (kleiner) => {
      if (unmoeglich(kleiner)) stand = kleiner;
    };
    for (const nr of stand.gerichte) versuche({ ...stand, gerichte: stand.gerichte.filter((x) => x !== nr) });
    for (const id of stand.verlinkt) versuche({ ...stand, verlinkt: stand.verlinkt.filter((x) => x !== id) });
    for (const regel of REIHENFOLGE) if (!ungenutzt.includes(regel)) versuche({ ...stand, ohne: [...stand.ohne, regel] });
    if (!stand.ohne.includes('tisch')) for (const zeit of modell.tisch) versuche({ ...stand, tisch: stand.tisch.filter((x) => x !== zeit) });
    const beteiligt = gehoertZu(modell, stand);
    // Welche Abschnitte gehören dazu? Bei einem Widerspruch im Profil zählt, was nicht warten kann, sonst Hände und Geräte.
    const merkmal = stand.ohne.length === REIHENFOLGE.length ? 'geduldig' : 'stumm';
    for (const s of beteiligt) versuche({ ...stand, [merkmal]: [...stand[merkmal], s.id] });

    const { gerichte, ohne, tisch } = stand;
    const schuldig = [...new Set(beteiligt.filter((s) => s.gang === null).map((s) => s.gericht))];
    const uebrigeAbschnitte = beteiligt.filter((s) => !stand[merkmal].includes(s.id));
    konflikte.push({
      regeln: REGEL_ARTEN.filter((regel) => !ohne.includes(regel)),
      tisch: ohne.includes('tisch') ? [] : tisch.map((zeit) => zeit.gang),
      gerichte: gerichte.map((nr) => beteiligt.find((s) => s.gerichtNr === nr)).map(({ gang, gericht }) => ({ gang, gericht })),
      verlinkt: schuldig,
      abschnitte: uebrigeAbschnitte.map(({ gang, gericht, abschnitt }) => ({ gang, gericht, abschnitt })),
    });
    uebrig = uebrig.filter((nr) => !gerichte.includes(nr));
    // Der Teig, der für die eine Pizza zu spät kommt, ist für die anderen kein neuer Grund.
    verlinkt = verlinkt.filter((id) => !schuldig.includes(id));
  }
  return konflikte;
}
