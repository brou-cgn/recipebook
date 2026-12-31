/**
 * Einführung der Küche (Startseite). Die Schritte sind ein Vorschlag von Claude, der Eigentümer hat nur die Seite genannt
 * (.claude/skills/onboarding-videos/regeln.md, R3 und R5): in einem Karussell weiterwischen, dann über die untere Leiste in einen
 * anderen Bereich. Aufbau eines Schritts: SeitenEinfuehrung.js.
 *
 * Die Stellen: `data-einfuehrung="karussell"` (StartseitenKarussell.js) und `data-einfuehrung="leiste"` mit `data-nav-key` je Reiter
 * (BottomNavigation.js).
 */

/** Steht das Element auf der Seite, oder ist es nur für eine andere Bildschirmbreite da? */
const zuSehen = (el) => el.getClientRects().length > 0;

// Wo ein Karussell stand, als die Einführung es zum ersten Mal sah: Gewischt ist, was sich von dort wegbewegt hat
const anfang = new WeakMap();

/** Das erste Karussell mit mehr Kacheln, als nebeneinander passen: Nur das lässt sich wischen */
function karussell() {
  const el = [...document.querySelectorAll('[data-einfuehrung="karussell"]')]
    .find((kandidat) => zuSehen(kandidat) && kandidat.scrollWidth - kandidat.clientWidth > 24) || null;
  if (el && !anfang.has(el)) anfang.set(el, el.scrollLeft);
  return el;
}

const SCHRITTE = [
  {
    text: 'kuecheKarussell',
    geste: 'wischen',
    richtung: 'links',
    ziel: karussell,
    erledigt: (ziel) => Math.abs(ziel.scrollLeft - anfang.get(ziel)) >= 24,
    rand: 4,
  },
  {
    text: 'kuecheLeiste',
    ziel: () => [...document.querySelectorAll('[data-einfuehrung="leiste"][data-visible="true"]')].find(zuSehen) || null,
    // Jeder Reiter zählt, auch der der Küche selbst: Wohin es geht, entscheidet der Anwender
    ereignis: 'click',
    trifft: (el) => Boolean(el.closest('[data-nav-key]')),
    verlaesst: true,
    rand: 0,
  },
];

// `bereich`: Name der Seite in i18n/texte/bereiche.js
export default { bereich: 'kueche', schritte: SCHRITTE };
