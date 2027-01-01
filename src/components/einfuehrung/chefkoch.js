/**
 * Einführung von „Chefkoch & mehr“ (docs/vorhaben/onboarding-videos.md): über „Mein Kochbuch“ die Zeitleiste öffnen und wieder
 * schließen, die Kacheln „Meine Küchenstars“ und „Meine Mise en Place“, dann das eigene Profil öffnen. Die Kacheln hat der
 * Eigentümer am 01.01.2027 genannt („Ablaufplan 8“), die übrigen Schritte sind ein Vorschlag. Aufbau eines Schritts:
 * SeitenEinfuehrung.js.
 *
 * „Mein Netzwerk“ hat eine eigene Folge (`chefkoch-netzwerk`, regeln.md R8): Die Kachel hat nur, wem die Funktion freigeschaltet
 * ist. Wer sie später bekommt und die Seite schon kennt, sieht dann nur diesen einen Schritt.
 *
 * Ist die Zeitleiste offen, reicht der Rahmen bis zu ihrem ersten Eintrag: Sonst läge sie unscharf unter der Karte mit dem Satz, und
 * man sähe nicht, was der eigene Tipp geöffnet hat.
 *
 * Die Stellen setzt die Seite (Kueche.js): `data-einfuehrung="chefkoch-kochbuch"` an der Kachel „Mein Kochbuch“, deren Knopf sagt, ob
 * die Zeitleiste offen ist (`aria-expanded`), `chefkoch-kuechenstars`, `chefkoch-netzwerk` und `chefkoch-mise-en-place` an ihren
 * Kacheln und `chefkoch-profil` an der Kachel mit dem eigenen Namen.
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

/**
 * Eine Kachel, die auf eine andere Seite führt. Der Tipp zählt nur: Der echte führte mitten in der Einführung von der Seite weg
 * (regeln.md R12)
 */
const zeigtKachel = (text, stelle) => ({
  text,
  ziel: () => finde(`[data-einfuehrung="chefkoch-${stelle}"]`),
  ereignis: 'click',
  ohneWirkung: true,
  name: beschriftung,
});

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
  zeigtKachel('chefkochKuechenstars', 'kuechenstars'),
  zeigtKachel('chefkochMiseEnPlace', 'mise-en-place'),
  {
    text: 'chefkochProfil',
    ziel: () => finde('[data-einfuehrung="chefkoch-profil"]'),
    // Der Tipp öffnet die persönlichen Daten: Danach stehen die Kacheln nicht mehr da, an denen die Einführung es ablesen könnte
    ereignis: 'click',
    verlaesst: true,
  },
];

// Für wen die Folge ansteht, entscheidet folgen.js (`BRAUCHT`): nur, wem „Mein Netzwerk“ freigeschaltet ist
const NETZWERK = [zeigtKachel('chefkochNetzwerk', 'netzwerk')];

export default { bereich: 'chefkochUndMehr', schritte: SCHRITTE, folgen: { 'chefkoch-netzwerk': NETZWERK } };
