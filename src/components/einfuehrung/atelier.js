import { GEUEBT } from './uebung';

/**
 * Einführung des Kochateliers: die oberste Karte des Stapels dreimal wischen, je Richtung einmal, den Knopf „Zum Tagesmenü“ antippen,
 * „Meine Auswahl“ öffnen und wieder schließen, den Filter öffnen. Die drei Wische und den Knopf „Zum Tagesmenü“ hat der Eigentümer
 * am 01.01.2027 verlangt (.claude/skills/onboarding-videos/regeln.md, R12 und R14; docs/vorhaben/onboarding-videos.md, „Ablaufplan
 * 9“ und „Ablaufplan 11“), die übrigen Schritte sind ein Vorschlag. Aufbau eines Schritts: SeitenEinfuehrung.js.
 *
 * Die Wische sind eine Übung: Die Karte fliegt hinaus und liegt danach wieder oben, abgestimmt wird nicht (Stapel.js, uebung.js).
 * Nach der Einführung stimmt jeder Wisch wieder ab.
 *
 * „Zum Tagesmenü“ hat die Seite erst mit einem gemeinsamen Kandidaten, ein neues Mitglied also nie. Für den Schritt zeigt sie den
 * Knopf trotzdem, so wie er später dasteht (nachbau.js); sein Tipp zählt nur und öffnet nichts.
 *
 * Die Stellen setzt die Seite: `data-einfuehrung="stapel"` und `data-einfuehrung="stapel-karte"` (Stapel.js),
 * `data-einfuehrung="atelier-tagesmenue"`, `"atelier-auswahl"` und `"atelier-filter"` an den runden Knöpfen (AtelierKnopf.js),
 * `data-einfuehrung="atelier-auswahl-offen"` an der offenen Auswahl (Tagesmenu.js).
 */

/** Steht das Element auf der Seite, oder ist es nur für eine andere Bildschirmbreite da? */
const zuSehen = (el) => el.getClientRects().length > 0;

const finde = (selektor) => [...document.querySelectorAll(selektor)].find(zuSehen) || null;

const auswahlOffen = () => Boolean(finde('[data-einfuehrung="atelier-auswahl-offen"]'));

/** Die runden Knöpfe tragen nur ein Symbol: Ihr Name steht in der Beschriftung für Hilfsmittel */
const beschriftung = (ziel) => ziel.getAttribute('aria-label') || '';

/**
 * Der Platz der obersten Karte, soweit sie über der unteren Leiste zu sehen ist: Die Karte selbst bewegt sich beim Wischen, der
 * Rahmen soll stehen bleiben. Ohne Karte gibt es nichts zu wischen.
 */
function kartenplatz() {
  const platz = finde('[data-einfuehrung="stapel-karte"]');
  return platz?.parentElement.querySelector('.tagesmenu-card-top') ? platz : null;
}

// Die runden Knöpfe schweben über dem Rezept: Je enger der Rahmen, desto weniger von dessen Text steht scharf neben dem Knopf
const KNOPF_RAND = 4;

// „Meine Auswahl“ hat nur, wessen Rolle die Funktion „Testmodus Tagesmenü“ hat (Tagesmenu.js)
const mitAuswahl = ({ currentUser }) => currentUser.tagesmenuTestmode !== false;

/**
 * Ein Übungs-Wisch der obersten Karte in eine Richtung ('rechts', 'links' oder 'hoch'). Der Satz sagt, was diese Richtung bedeutet.
 * Es zählt nur sie: Nach einem Wisch in eine andere liegt die Karte wieder da, und der Schritt bleibt stehen.
 */
const uebt = (text, richtung, geduld) => ({
  text,
  geste: 'wischen',
  richtung,
  uebung: true,
  ziel: kartenplatz,
  // Die Berührung gehört dem Stapel, in dem die Karte liegt
  bedienbar: (ziel) => ziel.parentElement,
  ereignis: GEUEBT,
  trifft: (stelle, ereignis) => ereignis.detail === richtung,
  rand: 4,
  geduld,
});

// Nach einer Übung liegt die Karte sofort wieder da. Fehlt sie im ersten Schritt, kommt sie auch für die nächsten nicht mehr
const KARTE_LIEGT_DA = 600;

const SCHRITTE = [
  uebt('atelierParken', 'rechts'),
  uebt('atelierArchivieren', 'links', KARTE_LIEGT_DA),
  uebt('atelierKochen', 'hoch', KARTE_LIEGT_DA),
  {
    text: 'atelierTagesmenue',
    // Die Seite zeigt den Knopf für diesen Schritt, auch wenn es noch keinen Kandidaten gibt; nur über dem Stapel (Tagesmenu.js)
    nachbau: 'atelier-tagesmenue',
    ziel: () => finde('[data-einfuehrung="atelier-tagesmenue"]'),
    ereignis: 'click',
    // Der Tipp zählt nur: Auch der echte Knopf öffnet das Tagesmenü in der Einführung nicht (regeln.md R14)
    ohneWirkung: true,
    rund: true,
    rand: KNOPF_RAND,
    // Die Seite zeichnet ihn im nächsten Augenblick. Steht kein Stapel da, kommt er nicht
    geduld: 600,
  },
  {
    text: 'atelierAuswahl',
    wenn: mitAuswahl,
    ziel: () => (auswahlOffen() ? null : finde('[data-einfuehrung="atelier-auswahl"]')),
    erledigt: auswahlOffen,
    name: beschriftung,
    rund: true,
    rand: KNOPF_RAND,
    // Die Knöpfe stehen mit dem Stapel da. Fehlt einer, kommt er auch nicht mehr.
    geduld: 600,
  },
  {
    text: 'atelierZurueck',
    wenn: mitAuswahl,
    ziel: () => (auswahlOffen() ? finde('[data-einfuehrung="atelier-auswahl"]') : null),
    erledigt: () => !auswahlOffen(),
    name: beschriftung,
    rund: true,
    rand: KNOPF_RAND,
    geduld: 600,
  },
  {
    text: 'atelierFilter',
    // Ohne Rezepte im Atelier (leere Liste) erklärte die Einführung sonst nur den Filter und gälte danach als gesehen
    ziel: () => (finde('[data-einfuehrung="stapel"], [data-einfuehrung="atelier-auswahl"]') ? finde('[data-einfuehrung="atelier-filter"]') : null),
    ereignis: 'click',
    // Der Tipp öffnet den Filter: Die Einführung ist damit zu Ende und steht ihm nicht im Weg
    verlaesst: true,
    rund: true,
    rand: KNOPF_RAND,
    geduld: 600,
  },
];

// `bereich`: Name der Seite in i18n/texte/bereiche.js, die lange Form wie im Menü
export default { bereich: 'kochatelier', schritte: SCHRITTE };
