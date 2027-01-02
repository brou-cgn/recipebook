/**
 * Einführung des Kochmodus am Handy im Hochformat. Die Stellen hat der Eigentümer am 02.01.2027 ausgewählt und den Ablauf freigegeben
 * (docs/vorhaben/onboarding-videos.md, „Ablaufplan 13“). Aufbau eines Schritts: SeitenEinfuehrung.js.
 *
 * Drei Schritte: die Schrittkarte wischen, der Timer eines Schritts, die Lasche am Rand. Der Wisch ist echt, er ändert nur die Ansicht.
 * Die beiden Tipps zählen nur (`ohneWirkung`, .claude/skills/onboarding-videos/regeln.md, R12): Der echte am Timer fragte das Gerät
 * beim ersten Mal nach Mitteilungen (R15) und ließe einen Timer laufen, der später klingelt; der echte an der Lasche würfe das
 * Mitglied aus dem Kochmodus, den es eben geöffnet hat.
 *
 * Welche Schritte es gibt, liest `wenn` an der Seite ab: An der letzten Karte gibt es nichts weiterzuwischen (ein Rezept mit einem
 * Schritt), und ohne Zeitangabe hat keine Karte einen Timer. Die Lasche gibt es nur hochkant: Im Querformat wartet die Folge
 * (`bereit`), und wer zurückdreht, beendet den Kochmodus.
 *
 * Die Stellen erkennt sie an der Seite selbst: `.step-card` und `.step-timer-start-btn` (rezeptansicht/Schrittkarussell.js und
 * Schrittkarte.js) in `.cooking-mode-active` (rezeptansicht/useKochlayout.js), `.cooking-mode-indicator`
 * (rezeptansicht/Kochmoduslasche.js).
 *
 * Wer mehrere Rezepte zugleich kochen darf (Rollen-Flag `parallelKochen`, folgen.js), bekommt am nächsten Rezept eine zweite Folge,
 * `kochmodus-mehrere`: der Knopf „Rezept dazunehmen“, das Fenster „Was kochst du dazu?“ und die Leiste der Rezepte im Hintergrund.
 * Sie ist eine Übung über alle drei Schritte (`uebungslauf`, regeln.md R12): Das Mitglied nimmt wirklich ein zweites Rezept dazu und
 * wechselt zurück, die Kochsitzung speichert dabei nichts, und danach kocht wieder nur sein Rezept (rezeptansicht/useKochuebung.js).
 * Kochen schon mehrere, wartet die Folge auf ein Rezept, das allein kocht: In eine echte Kochsitzung greift sie nicht ein. Ihre
 * Stellen: `.cooking-mode-add-recipe` in `.cooking-mode-titlebar` (CookingModeTitleBar.js), `.add-recipe-sheet`
 * (CookingAddRecipeSheet.js), `.cooking-dock--inline` (CookingSessionDock.js).
 */

const ANSICHT = '.recipe-detail-container';

/** Steht das Element auf der Seite? */
const zuSehen = (el) => el.getClientRects().length > 0;

const karten = () => [...document.querySelectorAll(`${ANSICHT} .cooking-mode-active .step-card`)].filter(zuSehen);

/** Die wievielte Karte vorn steht, ab 0; -1 ohne Karten */
const vorn = () => karten().findIndex((karte) => karte.classList.contains('active'));

const vordereKarte = () => karten()[vorn()] || null;

/**
 * Der Knopf, der den Timer eines Schritts startet: an der Karte vorn oder der nächsten danach, die eine Zeit nennt, sonst an der
 * ersten davor. Läuft an einer Karte schon ein Timer, hat sie den Knopf nicht.
 */
function timerKnopf() {
  const knoepfe = karten().map((karte) => karte.querySelector('.step-timer-start-btn'));
  return knoepfe.slice(Math.max(0, vorn())).find(Boolean) || knoepfe.find(Boolean) || null;
}

const lasche = () => [...document.querySelectorAll(`${ANSICHT} .cooking-mode-indicator`)].find(zuSehen) || null;

// Die Karte reicht fast bis an die Kanten des Bildschirms, und der Timer steht dicht am Rand seiner Karte
const KARTE_RAND = 4;
const KNOPF_RAND = 4;

const SCHRITTE = [
  {
    text: 'kochmodusKarte',
    geste: 'wischen',
    richtung: 'links',
    wenn: () => vorn() >= 0 && vorn() < karten().length - 1,
    ziel: vordereKarte,
    // Die Karte rollt in ihrer Spur: Die muss den Wisch bekommen, sonst hält ihn die Scroll-Sperre der Dialoge an
    // (hooks/useModalScrollLock.js). Ein Tipp kommt in einem Schritt zum Wischen nicht an, auch nicht auf den Timer der Karte
    bedienbar: (karte) => karte.closest('.step-carousel'),
    // Erledigt, sobald eine andere Karte vorn steht. Der Rahmen liegt dann um sie: Die gewischte steht nicht mehr im Bild
    erledigt: (karte) => !karte.classList.contains('active'),
    danach: vordereKarte,
    rand: KARTE_RAND,
  },
  {
    text: 'kochmodusTimer',
    wenn: () => Boolean(timerKnopf()),
    // Steht die Karte mit dem Timer nicht vorn, holt die Einführung sie dorthin (regeln.md R13)
    ziel: timerKnopf,
    ereignis: 'click',
    ohneWirkung: true,
    rand: KNOPF_RAND,
  },
  {
    text: 'kochmodusLasche',
    ziel: lasche,
    ereignis: 'click',
    ohneWirkung: true,
    rand: KNOPF_RAND,
  },
];

const finde = (selektor) => [...document.querySelectorAll(selektor)].find(zuSehen) || null;

const dazuKnopf = () => finde(`${ANSICHT} .cooking-mode-titlebar .cooking-mode-add-recipe`);
const FENSTER = '.add-recipe-sheet';
const leiste = () => finde(`${ANSICHT} .cooking-dock--inline`);

/**
 * Kocht hier ein Rezept allein, am Handy? Mit einem zweiten stünde die Leiste schon da, und am Tablet steht statt ihrer das Karussell
 * (rezeptansicht/useKochlayout.js)
 */
const kochtAllein = () => Boolean(dazuKnopf()) && !leiste()
  && !document.querySelector(`${ANSICHT} .cooking-mode-split, ${ANSICHT} .cooking-mode-tablet-full`);

// Die Übung läuft von ihrem ersten Schritt bis zum Ende der Folge
const UEBUNG = { uebungslauf: 'kochmodus-mehrere', wenn: kochtAllein };

// Das Fenster reicht bis an die Kanten des Bildschirms, die Leiste auch
const FENSTER_RAND = 4;

const MEHRERE = [
  {
    ...UEBUNG,
    text: 'kochmodusDazu',
    ziel: dazuKnopf,
    // Der Tipp ist echt: Er öffnet das Fenster
    erledigt: () => Boolean(finde(FENSTER)),
    rund: true,
  },
  {
    ...UEBUNG,
    text: 'kochmodusWaehlen',
    fenster: FENSTER,
    // Das Fenster, sobald es Rezepte zum Antippen zeigt: die eigenen Vorschläge oder die drei zum Üben. Die kommen, sobald feststeht,
    // was das Mitglied zuletzt gekocht hat; bei schwachem Netz dauert das
    ziel: () => (finde(`${FENSTER} .add-recipe-sheet-row`) ? finde(FENSTER) : null),
    geduld: 6000,
    // Bedienen lässt sich die Liste der Rezepte, nicht „Abbrechen“ und nicht die Suche
    bedienbar: (fenster) => fenster.querySelector('.add-recipe-sheet-body'),
    // Erledigt, sobald das gewählte Rezept vorn steht: Das bisherige wartet dann in der Leiste. Das Fenster ist da schon zu
    erledigt: () => Boolean(leiste()),
    nimmtStelleWeg: true,
    rand: FENSTER_RAND,
  },
  {
    ...UEBUNG,
    text: 'kochmodusWechseln',
    ziel: leiste,
    bedienbar: (ziel) => ziel.querySelector('.cooking-dock-chip-main'),
    ereignis: 'click',
    rand: FENSTER_RAND,
  },
];

export default {
  bereich: 'kochmodus',
  bereit: () => Boolean(lasche()) && vorn() >= 0,
  schritte: SCHRITTE,
  folgen: { 'kochmodus-mehrere': MEHRERE },
};
