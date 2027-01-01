/**
 * Der Schritt, der ein Fenster der App zeigt und über sein Kreuz schließt (.claude/skills/onboarding-videos/regeln.md, R12). Jede
 * Einführung baut ihn hier, damit jedes Fenster gleich dasteht: hell und scharf im Rahmen, der Satz darunter. Bedienen lässt sich darin
 * nur das Kreuz in seinem Kopf, es trägt den Ring und schließt das Fenster; gespeichert wird dabei nichts. Den Platz für den Satz
 * macht das Fenster selbst, solange der Schritt es zeigt. Aufbau eines Schritts: SeitenEinfuehrung.js.
 */

// Ein Fenster reicht am Handy fast bis an die Kanten: Der Rahmen liegt eng an, sonst stünde er am Bildschirmrand an
const RAND = 4;

/** Steht das Element auf der Seite, und ist es zu sehen? */
const zuSehen = (el) => el.getClientRects().length > 0 && window.getComputedStyle(el).visibility !== 'hidden';

const finde = (selektor) => [...document.querySelectorAll(selektor)].find(zuSehen) || null;

/**
 * @param {string} text - Name des Satzes (i18n/texte/einfuehrung.js)
 * @param {function(): boolean} wenn - ob es den Schritt an dieser Seite gibt
 * @param {object} fenster - Selektoren des Fensters
 * @param {string} fenster.karte - die Karte des Fensters
 * @param {string} fenster.kreuz - das Kreuz in ihrem Kopf
 * @returns {object} der Schritt
 */
export default function schliesstFenster(text, wenn, { karte, kreuz }) {
  return {
    text,
    wenn,
    fenster: karte,
    ziel: () => finde(karte),
    bedienbar: () => finde(kreuz),
    ring: true,
    ereignis: 'click',
    ohneNachklang: true,
    rand: RAND,
  };
}
