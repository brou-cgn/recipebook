/**
 * Eingegebene Import-Adressen vereinheitlichen und prüfen (Rezept-Webimport, Weblink und Wein-Analyse der
 * Getränke). Eigene Datei ohne Abhängigkeiten, damit leichte Module nicht den ganzen Web-Import-Service mitladen
 * (wie callableErrors.js, Tech-Check P2); webImportService.js exportiert normalizeImportedUrl weiter.
 */

const SINGLE_SLASH_PROTOCOL_RE = /^([a-z][a-z0-9+.-]*):\/(?!\/)/i;
const HAS_PROTOCOL_RE = /^[a-z][a-z0-9+.-]*:\/\//i;
const BARE_HOST_RE = /^[\w.-]+\.[a-z]{2,}(?::\d+)?(?:[/?#][^\s]*)?$/i;

/**
 * Normalize user-provided recipe URLs so common mobile/share variants still
 * parse as regular HTTP(S) URLs.
 *
 * @param {string} url - Raw user input
 * @returns {string} Normalized URL candidate
 */
export function normalizeImportedUrl(url) {
  if (typeof url !== 'string') {
    return '';
  }

  // Some mobile share/clipboard flows insert zero-width spaces into pasted URLs.
  let normalizedUrl = url.trim().replace(/\u200B/g, '');
  if (!normalizedUrl) {
    return '';
  }

  // Repair inputs like "https:/example.com" where mobile share/paste lost one slash.
  if (SINGLE_SLASH_PROTOCOL_RE.test(normalizedUrl)) {
    normalizedUrl = normalizedUrl.replace(SINGLE_SLASH_PROTOCOL_RE, '$1://');
  } else if (normalizedUrl.startsWith('//')) {
    normalizedUrl = `https:${normalizedUrl}`;
  } else if (
    // Accept bare host/path inputs like "www.example.com/rezept" and default to HTTPS.
    !HAS_PROTOCOL_RE.test(normalizedUrl) &&
    BARE_HOST_RE.test(normalizedUrl)
  ) {
    normalizedUrl = `https://${normalizedUrl}`;
  }

  return normalizedUrl;
}

/**
 * Eingabe zu einer http(s)-Adresse machen (normalizeImportedUrl) und prüfen, dass sie sich lesen lässt.
 * Für Felder, deren Wert später als Link erscheinen kann (Weblink eines Getränks): andere Schemata wie
 * javascript: fallen weg.
 * @param {string} eingabe
 * @returns {string} vollständige Adresse oder leer
 */
export function httpUrlAusEingabe(eingabe) {
  const url = normalizeImportedUrl(eingabe);
  if (!url) return '';
  try {
    const geprueft = new URL(url);
    return geprueft.protocol === 'http:' || geprueft.protocol === 'https:' ? geprueft.href : '';
  } catch {
    return '';
  }
}

/**
 * Kurzname einer Adresse für Hinweise: der Host ohne „www.“.
 * @param {string} url
 * @returns {string} leer, wenn die Adresse ungültig ist
 */
export function seitenName(url) {
  try {
    return new URL(url).hostname.replace(/^www\./, '');
  } catch {
    return '';
  }
}
