/**
 * Vergleichsform für Suchen: klein geschrieben, ohne Akzente und Umlautpunkte.
 * „Creme“ findet so „Crème Brûlée“, „kase“ findet „Käse“, „Strasse“ findet „Straße“.
 *
 * Gilt für beide Seiten eines Vergleichs (Suchbegriff und durchsuchter Text);
 * mehrfach angewendet ändert sich nichts mehr.
 *
 * @param {string} text
 * @returns {string}
 */
export const suchText = (text) => String(text ?? '')
  .normalize('NFD')
  .replace(/[\u0300-\u036f]/g, '')
  .toLowerCase()
  .replace(/ß/g, 'ss')
  .replace(/æ/g, 'ae')
  .replace(/œ/g, 'oe')
  .replace(/ø/g, 'o');

/**
 * @param {string} text - durchsuchter Text
 * @param {string} suche - Suchbegriff (roh oder schon durch suchText gegangen)
 * @returns {boolean}
 */
export const enthaeltSuche = (text, suche) => suchText(text).includes(suchText(suche));
