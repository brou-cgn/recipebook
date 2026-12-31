/**
 * Einführung von „Chefkoch & mehr“. Der Eigentümer hat für diese Seite keine Schritte genannt, sie sind ein Vorschlag
 * (docs/vorhaben/onboarding-videos.md): über „Mein Kochbuch“ die Zeitleiste öffnen und wieder schließen, dann das eigene Profil
 * öffnen. Aufbau eines Schritts: SeitenEinfuehrung.js.
 *
 * Ist die Zeitleiste offen, reicht der Rahmen bis zu ihrem ersten Eintrag: Sonst läge sie unscharf unter der Karte mit dem Satz, und
 * man sähe nicht, was der eigene Tipp geöffnet hat.
 *
 * Die Stellen setzt die Seite (Kueche.js): `data-einfuehrung="chefkoch-kochbuch"` an der Kachel „Mein Kochbuch“, deren Knopf sagt, ob
 * die Zeitleiste offen ist (`aria-expanded`), und `data-einfuehrung="chefkoch-profil"` an der Kachel mit dem eigenen Namen.
 */

/** Steht das Element auf der Seite, oder ist es nur für eine andere Bildschirmbreite da? */
const zuSehen = (el) => el.getClientRects().length > 0;

const finde = (selektor) => [...document.querySelectorAll(selektor)].find(zuSehen) || null;

const kochbuch = () => finde('[data-einfuehrung="chefkoch-kochbuch"]');

const zeitleisteOffen = (kachel) => kachel?.querySelector('button')?.getAttribute('aria-expanded') === 'true';

/** Der erste Eintrag der Zeitleiste; ist sie leer, sie selbst mit ihrem Hinweis */
const anfangDerZeitleiste = () => finde('.kueche-zeitleiste .timeline-card') || finde('.kueche-zeitleiste');

/** Der Knopf der Kachel trägt ihren Namen; sein Klickbereich deckt die ganze Kachel ab */
const beschriftung = (ziel) => ziel.querySelector('button')?.textContent.trim() || '';

const SCHRITTE = [
  {
    text: 'chefkochZeitleiste',
    ziel: () => (zeitleisteOffen(kochbuch()) ? null : kochbuch()),
    erledigt: zeitleisteOffen,
    name: beschriftung,
  },
  {
    text: 'chefkochZu',
    ziel: () => (zeitleisteOffen(kochbuch()) ? kochbuch() : null),
    bis: anfangDerZeitleiste,
    erledigt: (ziel) => !zeitleisteOffen(ziel),
    name: beschriftung,
  },
  {
    text: 'chefkochProfil',
    ziel: () => finde('[data-einfuehrung="chefkoch-profil"]'),
    // Der Tipp öffnet die persönlichen Daten: Danach stehen die Kacheln nicht mehr da, an denen die Einführung es ablesen könnte
    ereignis: 'click',
    verlaesst: true,
  },
];

export default { bereich: 'chefkochUndMehr', schritte: SCHRITTE };
