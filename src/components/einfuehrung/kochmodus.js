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

export default { bereich: 'kochmodus', bereit: () => Boolean(lasche()) && vorn() >= 0, schritte: SCHRITTE };
