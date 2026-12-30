const LADEN_TIMEOUT_MS = 5000;
const FONT_TIMEOUT_MS = 2000;
const KNOPF = '.ppv-fensterleiste button';

export const withTimeout = (promise, ms) =>
  Promise.race([promise, new Promise((resolve) => setTimeout(resolve, ms))]);

/** Fertig, sobald Stylesheets und Bilder des Fensters geladen sind, spätestens nach der Frist */
function warteAufFenster(fenster) {
  if (fenster.document.readyState === 'complete') return Promise.resolve();
  return withTimeout(new Promise((resolve) => {
    fenster.addEventListener('load', resolve, { once: true });
  }), LADEN_TIMEOUT_MS);
}

/**
 * Druckt auf iOS aus einem eigenen Fenster (geöffnet in printRunner.js), denn in der installierten App tut
 * window.print() im eigenen Dokument Berichten zufolge nichts.
 *
 * Das Fenster schließt nie von selbst: print() wartet in Safari nicht auf den Druckdialog, und solange das Fenster lädt,
 * verschiebt es ihn sogar. Ein close() danach nimmt den Dialog mit, bevor er zu sehen ist; `afterprint` kommt dafür
 * nicht verlässlich genug. Bis jemand das Fenster schließt, steht das Blatt darin, mit einem Knopf, falls iOS den Druck
 * ohne Tipp nicht zulässt.
 *
 * @param {Window} fenster
 * @param {object} options
 * @param {string} options.inhalt - HTML von #print-root samt .ppv-fensterleiste
 * @param {string} options.bodyClass
 * @param {string} options.titel - Name des Druckauftrags und der PDF-Datei
 * @param {string} options.sprache - des Blatts
 */
export async function druckeImFenster(fenster, { inhalt, bodyClass, titel, sprache }) {
  const dok = fenster.document;
  const styles = Array.from(document.querySelectorAll('style, link[rel="stylesheet"]')).map((el) => el.outerHTML).join('\n');
  dok.write(
    `<!DOCTYPE html><html lang="${sprache}"><head><meta charset="utf-8"><base href="${window.location.origin}/">`
    + `<meta name="viewport" content="width=device-width, initial-scale=1">${styles}</head>`
    + `<body class="${bodyClass} ppv-druckfenster">${inhalt}</body></html>`,
  );
  dok.title = titel;
  dok.querySelector(KNOPF).addEventListener('click', () => fenster.print());
  const geladen = warteAufFenster(fenster);
  dok.close();
  fenster.focus();

  await geladen;
  if (dok.fonts?.ready) await withTimeout(dok.fonts.ready, FONT_TIMEOUT_MS);
  if (!fenster.closed) fenster.print();
}
