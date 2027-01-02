/**
 * Einführung der Einkaufsliste. Die Stellen hat der Eigentümer am 02.01.2027 ausgewählt und den Ablauf freigegeben
 * (docs/vorhaben/onboarding-videos.md, „Ablaufplan 14“). Aufbau eines Schritts: SeitenEinfuehrung.js.
 *
 * Drei Schritte: eine Zutat abhaken, der Abschnitt „Habe ich immer da“, der Knopf „Bring!“. Die Einkaufsliste ist ein Fenster der
 * App: In jedem Schritt steht es hell und scharf im Rahmen, der Satz darunter, und ein Ring zeigt, wohin der Tipp gehört
 * (.claude/skills/onboarding-videos/regeln.md, R12).
 *
 * - Der Haken ist eine Übung über alle drei Schritte (`uebungslauf`): Er ist zu sehen und zählt unten mit, am Konto merkt die Liste
 *   nichts, und nach der Einführung ist er wieder weg (hooks/useGemerkteListe.js).
 * - Der Tipp auf „Habe ich immer da“ ist echt: Der Abschnitt klappt auf, das ändert nur die Ansicht. Wer noch nichts ausgewählt
 *   hat, liest dort einen eigenen Satz (R15).
 * - Der Tipp auf „Bring!“ zählt nur (`ohneWirkung`): Der echte verließe die App und legte einen Freigabe-Link an.
 *
 * Sie beginnt nur an einer Liste, an der alle drei Stellen stehen, und nicht im Schritt einer anderen Einführung: Das meldet das
 * Fenster selbst (einkaufslisteOffen.js). An einer privaten Liste fehlt „Bring!“, am Event der Abschnitt; dort wartet sie.
 *
 * Die Stellen erkennt sie an der Seite selbst: `.shopping-list-modal`, `.shopping-list-item`, `.shopping-list-bring-btn`
 * (ShoppingListModal.js), `.vorrat-fach` mit `data-leer` und `.vorrat-fach-kopf--klappbar` (VorratFach.js).
 */

const FENSTER = '.shopping-list-modal';

/** Steht das Element auf der Seite? */
const zuSehen = (el) => el.getClientRects().length > 0;

const fenster = () => [...document.querySelectorAll(FENSTER)].find(zuSehen) || null;

/** Die erste Zeile, die noch keinen Haken hat */
const offeneZeile = (karte) => karte?.querySelector('.shopping-list-item:not(.checked)') || null;

const fach = (karte) => karte?.querySelector('.vorrat-fach-kopf--klappbar') || null;

const bring = (karte) => karte?.querySelector('.shopping-list-bring-btn:not(:disabled)') || null;

/** Hat das Mitglied noch nichts ausgewählt, was es immer da hat? */
const vorratLeer = () => Boolean(fenster()?.querySelector('.vorrat-fach[data-leer]'));

// Das Fenster reicht am Handy fast bis an die Kanten des Bildschirms
const RAND = 4;

// Jeder Schritt zeigt das ganze Fenster; die Übung läuft vom ersten Schritt bis zum Ende der Einführung
const IM_FENSTER = { uebungslauf: 'einkaufsliste', fenster: FENSTER, ziel: fenster, ring: true, rand: RAND };

const VORRAT = {
  ...IM_FENSTER,
  // Nur solange der Abschnitt zu ist: Hat ihn jemand schon aufgeklappt, gibt es nichts mehr zu zeigen
  ziel: () => (fach(fenster())?.getAttribute('aria-expanded') === 'false' ? fenster() : null),
  geduld: 300,
  bedienbar: fach,
  erledigt: (karte) => fach(karte)?.getAttribute('aria-expanded') === 'true',
};

const SCHRITTE = [
  {
    ...IM_FENSTER,
    text: 'einkaufslisteHaken',
    // Die ganze Zeile: Ein Finger trifft das kleine Kästchen selten genau, und so zieht der Browser den Tipp dorthin wie sonst
    // auch. Bearbeiten lässt sich die Zeile in der Übung nicht (ShoppingListModal.js)
    bedienbar: offeneZeile,
    ereignis: 'change',
  },
  { ...VORRAT, text: 'einkaufslisteVorrat', wenn: () => !vorratLeer() },
  { ...VORRAT, text: 'einkaufslisteVorratLeer', wenn: vorratLeer },
  {
    ...IM_FENSTER,
    text: 'einkaufslisteBring',
    bedienbar: bring,
    ereignis: 'click',
    ohneWirkung: true,
  },
];

export default {
  bereich: 'einkaufsliste',
  bereit: () => Boolean(offeneZeile(fenster()) && fach(fenster()) && bring(fenster())),
  schritte: SCHRITTE,
};
