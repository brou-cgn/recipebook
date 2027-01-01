import schliesstFenster from './fenster';

/**
 * Einführung der Menüansicht, also eines geöffneten Menüs der Festtafel. Die Stellen hat der Eigentümer am 01.01.2027 ausgewählt und den
 * Ablauf freigegeben (docs/vorhaben/onboarding-videos.md, „Ablaufplan 4“). Aufbau eines Schritts: SeitenEinfuehrung.js.
 *
 * Sie erscheint an einem Menü, das jemand bearbeiten darf, in aller Regel am eigenen: Teilen und der Ablauf gehören nur dort dazu. An
 * einem fremden gibt es keinen Schritt, die Folge meldet „leer“ und versucht es am nächsten geöffneten Menü wieder
 * (app/useSeitenEinfuehrung.js). Ebenso an einem ohne Gang: Dort gibt es nichts zu planen, und der letzte Schritt fehlte.
 *
 * Das Fenster der Einkaufsliste öffnet sich echt, der Schritt danach zeigt es und schließt es über sein Kreuz (fenster.js). An Teilen,
 * „Uhrzeiten festlegen“ und am Ablauf zählt der Tipp nur (.claude/skills/onboarding-videos/regeln.md, R12).
 *
 * Die Stellen setzt die Seite mit `data-einfuehrung`: `menueansicht-einkaufsliste` und `menueansicht-teilen` (MenuDetail.js),
 * `menueansicht-uhrzeiten` (GangZeiten.js, nur solange kein Gang eine Uhrzeit hat), `menueansicht-ablauf-planen` oder, wenn es schon
 * einen Plan gibt, `menueansicht-ablauf-ansehen` (MenueAblauf.js).
 */

/** Steht das Element auf der Seite, oder ist es nur für eine andere Bildschirmbreite da? */
const zuSehen = (el) => el.getClientRects().length > 0;

const finde = (selektor) => [...document.querySelectorAll(selektor)].find(zuSehen) || null;

const stelle = (name) => () => finde(`.menu-detail-container button[data-einfuehrung="menueansicht-${name}"]:not(:disabled)`);

const einkaufsliste = stelle('einkaufsliste');
const teilen = stelle('teilen');
const uhrzeiten = stelle('uhrzeiten');
const planen = stelle('ablauf-planen');
const ansehen = stelle('ablauf-ansehen');

// Die Einkaufsliste eines Menüs fragt zuerst nach den Portionen je Rezept: Dieses Fenster steht dann da (MenuDetail.js)
const PORTIONEN = { karte: '.portion-selector-modal', kreuz: '.portion-selector-header .row-icon-button' };

/** Ein Menü, das er bearbeiten darf und das einen Ablauf haben kann */
const zumBearbeiten = () => Boolean(teilen() && (planen() || ansehen()));

// Die Knöpfe stehen dicht nebeneinander: Je enger der Rahmen, desto weniger vom Nachbarn steht scharf daneben
const KNOPF_RAND = 4;

/** Der Tipp zählt nur: Der echte gäbe das Menü heraus oder begänne mitten in der Einführung etwas anderes */
const zaehltNur = (text, ziel) => ({
  text,
  wenn: () => zumBearbeiten() && Boolean(ziel()),
  ziel,
  ereignis: 'click',
  ohneWirkung: true,
  rand: KNOPF_RAND,
});

const SCHRITTE = [
  {
    text: 'menueansichtEinkauf',
    wenn: zumBearbeiten,
    ziel: einkaufsliste,
    erledigt: () => Boolean(document.querySelector(PORTIONEN.karte)),
    rand: KNOPF_RAND,
  },
  schliesstFenster('menueansichtEinkaufZu', zumBearbeiten, PORTIONEN),
  zaehltNur('menueansichtTeilen', teilen),
  zaehltNur('menueansichtUhrzeiten', uhrzeiten),
  // Einer der beiden ist immer der letzte Schritt: Seine Sätze sagen das Ende an
  zaehltNur('menueansichtPlanen', planen),
  zaehltNur('menueansichtAnsehen', ansehen),
];

// `bereich`: Name der Seite in i18n/texte/bereiche.js
export default { bereich: 'menueansicht', bereit: () => Boolean(einkaufsliste()), schritte: SCHRITTE };
