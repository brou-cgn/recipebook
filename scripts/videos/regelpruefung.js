/**
 * Regeln des Eigentümers für die Videos, soweit sie sich am Text auf dem Bildschirm prüfen lassen
 * (.claude/skills/onboarding-videos/regeln.md, dort stehen Wortlaut und Grund). dreh.js prüft sie vor der ersten und
 * nach jeder Szene, schon in der Probe: Ein Video, das eine Regel verletzt, entsteht nicht. So gilt eine Regel auch
 * für ein Video, an das beim Aufschreiben niemand gedacht hat.
 *
 * Was sich so nicht prüfen lässt (Tempo, Stimme, Aussehen), steht nur in regeln.md und wird an den Kontaktbögen
 * geprüft.
 */
const VERBOTEN = [
  { regel: 'R1', muster: /\bIndex:/i, weil: 'Den Indexwert eines Rezepts zeigt die App nur mit dem Schalter recipeIndex' },
  { regel: 'R1', muster: /Ablauf prüfen/i, weil: 'Den Chip sehen Admins immer, Autoren nur ohne berechneten Ablauf' },
  { regel: 'R2', muster: /↑\s*Teilen/, weil: 'Der Textknopf steht nur an Rezepten und Menüs ohne Freigabe-Link' },
];

/**
 * @param {import('playwright').Page} page
 * @param {Object<string, string>} [ausnahmen] - aus dem Drehbuch: `{ R2: 'Grund' }` setzt eine Regel für dieses
 *   eine Video aus, weil der Eigentümer es dort so will
 * @returns {Promise<string[]>} je Verstoß ein Satz; leer: alles eingehalten
 */
async function verstoesse(page, ausnahmen = {}) {
  // innerText: nur was die Seite wirklich anzeigt, in der Schreibweise des Bildschirms (auch ausserhalb des Ausschnitts)
  const text = await page.evaluate(() => document.body.innerText);
  return VERBOTEN.filter((v) => !ausnahmen[v.regel] && v.muster.test(text))
    .map((v) => `Regel ${v.regel} verletzt: „${text.match(v.muster)[0]}“ steht im Bild. ${v.weil}.`);
}

module.exports = { verstoesse };
