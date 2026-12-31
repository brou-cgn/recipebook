/**
 * Liegt ein Bild als Data-URL vor (statt als Adresse)?
 *
 * Eigene Datei, weil Kacheln und Leisten das schon beim Start der App fragen: imageUtils.js mit Verkleinern, Zuschneiden und
 * Menübildern lädt so erst, wer es braucht (Tech-Check P24, src/startBundlePolicy.test.js).
 *
 * @param {string} imageStr
 * @returns {boolean}
 */
export function isBase64Image(imageStr) {
  return imageStr && imageStr.startsWith('data:image/');
}
