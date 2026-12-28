/**
 * Zeitangaben aus Firestore lesen. Dasselbe Feld kommt je nach Entstehungsweg verschieden an: createdAt steht bei den
 * einen Rezepten als Timestamp, bei den anderen als ISO-Text (Tech-Check A18), in der App dazu als Date oder Zahl.
 */

/**
 * @param {{toDate: Function}|Date|string|number|null|undefined} wert
 * @returns {Date|null} null ohne gültiges Datum
 */
export function alsDatum(wert) {
  if (wert === null || wert === undefined || wert === '') return null;
  const datum = typeof wert.toDate === 'function' ? wert.toDate() : new Date(wert);
  return datum instanceof Date && !Number.isNaN(datum.getTime()) ? datum : null;
}

/** Wie alsDatum, als Millisekunden zum Vergleichen und Sortieren; null ohne gültiges Datum. */
export const alsMs = (wert) => alsDatum(wert)?.getTime() ?? null;
