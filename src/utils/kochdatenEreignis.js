/**
 * Meldet innerhalb der Sitzung, dass ein Kochdatum angelegt oder gelöscht wurde. Die eigenen Kochdaten lädt die
 * App einmal je Sitzung mit einer Abfrage (useEigeneKochdaten); auf diese Meldung lädt sie sie neu, damit
 * Startseite und Kochbuch nach einem neuen Kochdatum richtig sortieren (Tech-Check P32).
 */
export const KOCHDATEN_GEAENDERT = 'kochdatenGeaendert';

export function meldeKochdatenGeaendert() {
  if (typeof window === 'undefined' || typeof window.dispatchEvent !== 'function') return;
  window.dispatchEvent(new CustomEvent(KOCHDATEN_GEAENDERT));
}
