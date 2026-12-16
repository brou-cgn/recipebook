/**
 * Kochdauer eines importierten Rezepts, gemeinsam für alle Importwege.
 *
 * Definition: kochdauer = Vorbereitung + Garen in Minuten, ohne Ruhe-, Kühl-, Geh- und Marinierzeit. Ist keine Zeit
 * bekannt, fehlt das Feld; einen Ersatzwert gibt es nicht. Die Summe aus Vorbereitung und Garen wird aufgerundet
 * (kochdauerAufrunden), einzelne Angaben (minutenAus) nicht.
 *
 * Gemini liefert die beiden Zeiten getrennt („zubereitungszeit“, „kochzeit“, unterwegs prepTime/cookTime); was
 * hineingehört, sagt ZEITEN_REGEL. Erst beim Übernehmen ins Rezept (buildRecipeFieldsFromResult, addRecipeViaAPI;
 * im Client buildRecipeFromAiResult) entsteht daraus die kochdauer.
 *
 * Spiegel im Client: src/utils/kochdauer.js. Beide geben dieselben Ergebnisse, das prüft src/utils/kochdauer.test.js.
 */

// Zahl mit Komma oder Punkt („1,5“, „1.5“)
const ZAHL = '(\\d+(?:[.,]\\d+)?)';

// ISO-8601-Dauer wie in schema.org (PT1H30M, P1DT2H)
const ISO_DAUER = new RegExp(`^P(?:${ZAHL}D)?(?:T(?:${ZAHL}H)?(?:${ZAHL}M)?(?:${ZAHL}S)?)?$`, 'i');

// Spanne „30-40“, „30 – 40“, „30 bis 40“, „30 to 40“: Es gilt der kleinere Wert.
const SPANNE = new RegExp(`${ZAHL}\\s*(?:-|–|—|bis\\b|to\\b)\\s*${ZAHL}`, 'gi');

// Stunden und Minuten mit Doppelpunkt („1:30 Std.“)
const UHRZEIT_FORM = /(\d+):([0-5]\d)(?!\d)/;

// Zahl mit optionaler Einheit; ohne Einheit zählt sie als Minuten („1 Std. 30“).
const TEIL = new RegExp(`${ZAHL}\\s*(tagen|tage|tag|days?|d(?![a-zäöü])|stunden|stunde|std\\.?|hours?|hrs?|h(?![a-zäöü])|` +
  'minuten|minutes|minute|mins?|m(?![a-zäöü])|sekunden|sekunde|sek|seconds?|secs?|s(?![a-zäöü]))?', 'gi');

const zahl = (text) => parseFloat(String(text).replace(',', '.'));

/**
 * Minuten pro Einheit.
 * @param {string|undefined} einheit - kleingeschrieben
 * @return {number}
 */
function faktor(einheit) {
  if (!einheit) return 1;
  if (/^(tag|day|d$)/.test(einheit)) return 24 * 60;
  if (/^(stund|std|hour|hr|h$)/.test(einheit)) return 60;
  if (/^(sek|sec|s$)/.test(einheit)) return 1 / 60;
  return 1;
}

/**
 * Minuten aus einer Zeitangabe, ohne Rundung auf 5er-Schritte (nur auf ganze Minuten). Versteht Zahlen,
 * „30 min“, „1 Std. 30 Min.“, „1,5 Std.“, „1:30 h“, „PT1H30M“ und Spannen („30-40 Minuten“: der kleinere Wert).
 * @param {*} wert
 * @return {number|null} Minuten > 0 oder null
 */
function minutenAus(wert) {
  if (wert === null || wert === undefined || typeof wert === 'boolean') return null;
  if (typeof wert === 'number') {
    return Number.isFinite(wert) && Math.round(wert) > 0 ? Math.round(wert) : null;
  }
  let text = String(wert).trim().toLowerCase();
  if (!text) return null;

  let minuten = 0;
  const iso = text.match(ISO_DAUER);
  if (iso && text !== 'p' && text !== 'pt') {
    const [, tage, stunden, min, sekunden] = iso;
    minuten = (tage ? zahl(tage) * 24 * 60 : 0) + (stunden ? zahl(stunden) * 60 : 0) +
      (min ? zahl(min) : 0) + (sekunden ? zahl(sekunden) / 60 : 0);
  } else {
    text = text
        .replace(/(\d)\s*½/g, '$1,5').replace(/(\d)\s*¼/g, '$1,25').replace(/(\d)\s*¾/g, '$1,75')
        .replace(/½/g, '0,5').replace(/¼/g, '0,25').replace(/¾/g, '0,75')
        .replace(SPANNE, (_, a, b) => String(Math.min(zahl(a), zahl(b))));
    const uhrzeit = text.match(UHRZEIT_FORM);
    if (uhrzeit) {
      minuten = parseInt(uhrzeit[1], 10) * 60 + parseInt(uhrzeit[2], 10);
    } else {
      for (const teil of text.matchAll(TEIL)) {
        minuten += zahl(teil[1]) * faktor(teil[2]);
      }
    }
  }
  const gerundet = Math.round(minuten);
  return Number.isFinite(gerundet) && gerundet > 0 ? gerundet : null;
}

/**
 * Rundet eine Kochdauer auf: bis 45 Minuten auf 5er-Schritte, bis 120 auf 15er, bis 300 auf 30er, darüber auf 60er.
 * @param {number} minuten
 * @return {number}
 */
function kochdauerAufrunden(minuten) {
  const schritt = minuten <= 45 ? 5 : minuten <= 120 ? 15 : minuten <= 300 ? 30 : 60;
  return Math.ceil(minuten / schritt) * schritt;
}

/**
 * Kochdauer aus Vorbereitung und Garen: beide da, addieren; nur eine da, diese; keine, null. Das Ergebnis wird
 * immer aufgerundet (kochdauerAufrunden).
 * @param {*} vorbereitung - z. B. prepTime / zubereitungszeit
 * @param {*} garen - z. B. cookTime / kochzeit
 * @return {number|null}
 */
function kochdauerAus(vorbereitung, garen) {
  const summe = (minutenAus(vorbereitung) || 0) + (minutenAus(garen) || 0);
  return summe > 0 ? kochdauerAufrunden(summe) : null;
}

/**
 * Regel für Gemini, angehängt hinter dem Prompt aus den Einstellungen (wie UEBERSCHRIFTEN_REGEL), damit eine
 * Änderung dort sie nicht verliert. Sie geht dem Beispiel im Prompt vor.
 */
const ZEITEN_REGEL = '\n\nZEITEN: Diese Regel geht dem Beispiel oben vor. "zubereitungszeit" ist die aktive ' +
  'Vorbereitung ohne Garen (z. B. Schneiden, Rühren, Formen), "kochzeit" die Zeit für Kochen, Braten, Backen und ' +
  'Garen, beide in Minuten. Ruhe-, Kühl-, Geh- und Marinierzeit zählt in keinem der beiden Felder. ' +
  'Nennt die Quelle die Kochzeit ausdrücklich, übernimm sie und benutze eine Gesamtzeit nicht. ' +
  'Nennt die Quelle eine Gesamtzeit, aber keine Kochzeit, ziehe von der Gesamtzeit zuerst alle Ruhe-, Kühl-, Geh- ' +
  'und Marinierzeiten ab, die in der Quelle oder in den Schritten stehen. Nennt die Quelle außerdem eine ' +
  'Zubereitungszeit, ist "kochzeit" dieser Rest minus die Zubereitungszeit, wenn das größer als 0 ist, sonst null. ' +
  'Nennt sie nur die Gesamtzeit, kommt der Rest ganz in "zubereitungszeit" und "kochzeit" ist null. ' +
  'Stehen Zeiten nur in den Schritten, ist "kochzeit" die Summe der Garzeiten, die nacheinander laufen; was ' +
  'gleichzeitig läuft, zählt nur einmal. "zubereitungszeit" schätzt du dann in 5er-Schritten. ' +
  'Steht nirgends eine Zeit, sind "zubereitungszeit" und "kochzeit" null. Übernimm genannte Zeiten genau, ohne ' +
  'zu runden; Angaben wie "PT1H30M" sind ISO-8601-Dauern (hier 90 Minuten).';

module.exports = {minutenAus, kochdauerAufrunden, kochdauerAus, ZEITEN_REGEL};
