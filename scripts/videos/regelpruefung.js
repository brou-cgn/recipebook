/**
 * Regeln des Eigentümers für die Videos, soweit sie sich am Bildschirm prüfen lassen: an einem Text oder, wo ein Knopf
 * nur ein Symbol trägt, an seinem Element (.claude/skills/onboarding-videos/regeln.md, dort stehen Wortlaut und Grund).
 * dreh.js prüft sie vor der ersten und nach jeder Szene, schon in der Probe: Ein Video, das eine Regel verletzt,
 * entsteht nicht. So gilt eine Regel auch für ein Video, an das beim Aufschreiben niemand gedacht hat.
 *
 * Was sich so nicht prüfen lässt (Tempo, Stimme, Aussehen), steht nur in regeln.md und wird an den Kontaktbögen
 * geprüft. Mehr als Text und Element kann die Prüfung mit Absicht nicht: Eine Messung, die sich irrt, hielte jede
 * spätere Aufnahme auf.
 */
// Je Eintrag, was nie im Bild stehen darf: ein Text (`muster`) oder ein Element ohne Text (`element`: CSS-Selektor,
// `name`: wie es in der Meldung heißt). `regel` ist die Nummer in regeln.md. Ändert der Eigentümer eine Regel, ändert
// sich ihr Eintrag hier mit.
const VERBOTEN = [
  { regel: 'R1', muster: /\bIndex:/i, weil: 'Den Indexwert eines Rezepts zeigt die App nur mit dem Schalter recipeIndex' },
  { regel: 'R1', muster: /Ablauf prüfen/i, weil: 'Den Chip sehen Admins immer, Autoren nur ohne berechneten Ablauf' },
  { regel: 'R2', muster: /↑\s*Teilen/, weil: 'Der Textknopf steht nur an Rezepten und Menüs ohne Freigabe-Link' },
];

/**
 * @param {import('playwright').Page} page
 * @param {Object<string, string>} [ausnahmen] - aus dem Drehbuch: `{ R2: 'Grund' }` setzt eine Regel für dieses
 *   eine Video aus, weil der Eigentümer es dort so will
 * @param {Array<object>} [regeln] - nur zum Ausprobieren eines neuen Eintrags; sonst gilt die Liste oben
 * @returns {Promise<string[]>} je Verstoß ein Satz; leer: alles eingehalten
 */
async function verstoesse(page, ausnahmen = {}, regeln = VERBOTEN) {
  const gilt = regeln.filter((v) => !ausnahmen[v.regel]);
  // Nur was die Seite wirklich anzeigt, auch ausserhalb des Ausschnitts: der Text in der Schreibweise des Bildschirms
  // (innerText), ein Element, sobald es Platz im Layout hat
  const { text, elemente } = await page.evaluate((selektoren) => ({
    text: document.body.innerText,
    elemente: selektoren.filter((s) => [...document.querySelectorAll(s)].some((e) => e.getClientRects().length > 0)),
  }), gilt.filter((v) => v.element).map((v) => v.element));
  return gilt.flatMap((v) => {
    const fund = v.muster ? text.match(v.muster)?.[0] : elemente.includes(v.element);
    return fund ? [`Regel ${v.regel} verletzt: ${v.muster ? `„${fund}“` : v.name} steht im Bild. ${v.weil}.`] : [];
  });
}

module.exports = { verstoesse };
