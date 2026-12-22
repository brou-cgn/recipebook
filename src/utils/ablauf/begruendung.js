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

/** Alle Auswahlen, in denen nach einem Teil gesucht wird, der schon allein unmöglich ist, kleine zuerst. */
const teile = (gerichte) => [
  ...gerichte.map((nr) => [nr]),
  ...gerichte.flatMap((x, i) => gerichte.slice(i + 1).map((y) => [x, y])),
  ...gerichte.map((nr) => gerichte.filter((x) => x !== nr)),
];

/**
 * Auch wenn die Suche für das ganze Menü zu keinem Urteil kam: Ist schon ein Teil unmöglich, ist es das Menü auch.
 *
 * @param {object} modell - aus baueModell
 * @param {object} regeln
 * @param {boolean} bewiesen - die Suche hat schon gezeigt, dass das ganze Menü keinen Plan hat
 * @returns {Array<{regeln: string[], tisch: string[], gerichte: Array<{gang: string, gericht: string}>,
 *   verlinkt: string[], abschnitte: Array<{gang: ?string, gericht: string, abschnitt: string}>}>}
 *   Bis zu drei Gründe, die nichts miteinander zu tun haben. Ohne `regeln` widersprechen sich die Zeiten im Profil
 *   selbst (die Sauce dauert länger, als das Fleisch ruhen darf); `abschnitte` sind dann die, die nicht warten können.
 *   `gerichte` nennt nur Gerichte des Menüs, `verlinkt` die verlinkten Rezepte, ohne die es aufginge; ihre
 *   Abschnitte haben `gang` null.
 */
export function begruende(modell, regeln, bewiesen) {
  const folie = new Set(modell.abschnitte.filter((s) => s.folieMoeglich).map((s) => s.id));
  const locker = new Set(modell.abschnitte.map((s) => s.id));
  /** Die Gerichte und von den verlinkten Rezepten die, die sie über ein noch vorhandenes brauchen */
  const gehoertZu = ({ gerichte, verlinkt }) => {
    const dabei = modell.abschnitte.filter((s) => gerichte.includes(s.gerichtNr));
    for (const s of dabei) {
      for (const id of s.rezepte) {
        if (verlinkt.includes(id) && !dabei.some((x) => x.gang === null && x.gericht === id)) dabei.push(...modell.abschnitte.filter((x) => x.gang === null && x.gericht === id));
      }
    }
    const ids = new Set(dabei.map((s) => s.id));
    return dabei.map((s) => ({ ...s, nach: s.nach.filter((id) => ids.has(id)) }));
  };
  const unmoeglich = ({ ohne, tisch, stumm, geduldig, ...wer }) => {
    const teil = { ...modell, abschnitte: gehoertZu(wer), tisch };
    const ergebnis = sucheAblauf(teil, regeln, {
      folie, locker, ohne: new Set(ohne), stumm: new Set(stumm), geduldig: new Set(geduldig), knotenMax: KNOTEN_JE_VERSUCH,
    });
    return !ergebnis.zeiten && ergebnis.bewiesen;
  };

  // Ein Gerät, das niemand benutzt, kann nicht schuld sein, und der Vortag nur, wenn er verlangt ist.
  const ungenutzt = Object.keys(PLATZ_REGEL).filter((geraet) => !modell.abschnitte.some((s) => s.geraet === geraet));
  if (!modell.abschnitte.some((s) => s.spaetestens !== null)) ungenutzt.push('vortag');
  const konflikte = [];
  let uebrig = [...new Set(modell.abschnitte.filter((s) => s.gang !== null).map((s) => s.gerichtNr))];
  let verlinkt = modell.gerichte.filter(({ gang }) => gang === null).map(({ daten }) => daten.id);
  while (uebrig.length > 0 && konflikte.length < KONFLIKTE_MAX) {
    const alles = { verlinkt, ohne: ungenutzt, tisch: modell.tisch, stumm: [], geduldig: [] };
    const auswahl = (bewiesen && konflikte.length === 0) || unmoeglich({ ...alles, gerichte: uebrig })
      ? uebrig
      : teile(uebrig).find((gerichte) => unmoeglich({ ...alles, gerichte }));
    if (!auswahl) break;
    let stand = { ...alles, gerichte: auswahl };
    const versuche = (kleiner) => {
      if (unmoeglich(kleiner)) stand = kleiner;
    };
    for (const nr of stand.gerichte) versuche({ ...stand, gerichte: stand.gerichte.filter((x) => x !== nr) });
    for (const id of stand.verlinkt) versuche({ ...stand, verlinkt: stand.verlinkt.filter((x) => x !== id) });
    for (const regel of REIHENFOLGE) if (!ungenutzt.includes(regel)) versuche({ ...stand, ohne: [...stand.ohne, regel] });
    if (!stand.ohne.includes('tisch')) for (const zeit of modell.tisch) versuche({ ...stand, tisch: stand.tisch.filter((x) => x !== zeit) });
    const beteiligt = gehoertZu(stand);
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
