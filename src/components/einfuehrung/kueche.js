/**
 * Einführung der Küche (Startseite, docs/vorhaben/onboarding-videos.md): das Plus an „Meine Kochideen“, in einem Karussell
 * weiterwischen, dann über die untere Leiste in einen anderen Bereich. Das Plus hat der Eigentümer am 01.01.2027 genannt („Ablaufplan
 * 6“), die übrigen Schritte sind ein Vorschlag. Aufbau eines Schritts: SeitenEinfuehrung.js.
 *
 * Die Stellen: `data-einfuehrung="kochideen-neu"` (Startseite.js), `data-einfuehrung="karussell"` (StartseitenKarussell.js) und
 * `data-einfuehrung="leiste"` mit `data-nav-key` je Reiter (BottomNavigation.js).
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
    text: 'kuecheNeuesRezept',
    // Das Plus gibt es nur mit einer interaktiven Liste als Inspirationssammlung; `listen` ist leer, wer nichts anlegen darf
    wenn: ({ currentUser, listen }) => listen.some((l) => l.id === currentUser.defaultWebImportListId && l.listKind === 'interactive'),
    ziel: () => [...document.querySelectorAll('[data-einfuehrung="kochideen-neu"]')].find(zuSehen) || null,
    // Der Tipp zählt nur: Der echte öffnete mitten in der Einführung das Formular (regeln.md R12)
    ereignis: 'click',
    ohneWirkung: true,
    rand: 4,
  },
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
