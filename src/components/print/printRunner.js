import React from 'react';
import { flushSync } from 'react-dom';
import { createRoot } from 'react-dom/client';
import Button from '../Button';
import PrintPage from './PrintPage';
import { druckeImFenster, withTimeout } from './druckfenster';
import { getPageSize } from '../../utils/print/printLayout';
import { getFormatMarginCm } from '../../utils/print/printTemplates';
import { erstelleT } from '../../i18n/texte';
import rezeptansichtTexte from '../../i18n/texte/rezeptansicht';
import { hatEigenesBild, ladeKategorieBilder } from '../../utils/rezeptBilder';
import { zeigeHinweis } from '../../utils/hinweis';

// Ohne mitgegebene Texte gilt Deutsch (Mehrsprachigkeit PR 6p)
const T_DEUTSCH = erstelleT(rezeptansichtTexte, 'de');

const ROOT_ID = 'print-root';
const PAGE_STYLE_ID = 'print-page-format';
const BODY_CLASS = 'ppv-printing';
const CLEANUP_FALLBACK_MS = 30000;
const IMAGE_TIMEOUT_MS = 5000;
const FONT_TIMEOUT_MS = 2000;

/** Resolves when every <img> in the container has loaded (or failed), or after the timeout. */
function waitForImages(container, ms = IMAGE_TIMEOUT_MS) {
  const pending = Array.from(container.querySelectorAll('img'))
    .filter((img) => !img.complete)
    .map((img) => new Promise((resolve) => {
      img.addEventListener('load', resolve, { once: true });
      img.addEventListener('error', resolve, { once: true });
    }));
  return pending.length === 0 ? Promise.resolve() : withTimeout(Promise.all(pending), ms);
}

const isIOS = () =>
  typeof navigator !== 'undefined' && /iPad|iPhone|iPod/.test(navigator.userAgent) && !window.MSStream;

/**
 * Prints a recipe on a print format.
 *
 * Renders <PrintPage mode="print"> into a detached #print-root container, sets a
 * single @page rule (size and margin in cm), waits for fonts and images and opens the print
 * dialog. Everything is removed again afterwards; the on-screen UI is never touched.
 * iOS prints the same container from a window of its own (druckfenster.js).
 *
 * @param {object} options
 * @param {object} options.recipe
 * @param {object} options.format   print format (already selected)
 * @param {number} [options.servings]
 * @param {string} [options.authorName]
 * @param {string} [options.portionLabel]
 * @param {string} [options.sprache] - Sprache der festen Texte auf dem Blatt; ohne Angabe Deutsch
 *   (Phase B des Vorhabens Mehrsprachigkeit gibt hier die Sprache der App mit)
 * @param {function(string): string} [options.t] - Texte der Rezeptansicht in der geltenden Sprache: Knopf im Druckfenster
 *   und Hinweis, wenn iOS es blockiert
 * @returns {Promise<void>} resolves once the print dialog was handed over to the browser
 */
export async function printRecipe({ recipe, format, servings, authorName, portionLabel, sprache, t = T_DEUTSCH }) {
  // iOS needs the window to be opened synchronously inside the click handler.
  const fenster = isIOS() ? window.open('', '_blank') : null;
  if (isIOS() && !fenster) {
    zeigeHinweis(t('popupsErlauben'));
    return;
  }

  // Ohne eigenes Bild druckt das Blatt das Kategoriebild (rezeptBilder.js): vor dem Zeichnen
  // laden, falls die Ansicht es noch nicht getan hat (sonst sofort aus dem Zwischenspeicher)
  if (recipe && !hatEigenesBild(recipe)) await ladeKategorieBilder();

  const container = document.createElement('div');
  container.id = ROOT_ID;
  document.body.appendChild(container);
  const root = createRoot(container);

  const { widthCm, heightCm } = getPageSize(format);
  const pageStyle = document.createElement('style');
  pageStyle.id = PAGE_STYLE_ID;
  pageStyle.textContent = `@page { size: ${widthCm}cm ${heightCm}cm; margin: ${getFormatMarginCm(format)}cm; }`;
  document.head.appendChild(pageStyle);
  document.body.classList.add(BODY_CLASS);

  let cleaned = false;
  let fallbackTimer = null;
  const cleanup = () => {
    if (cleaned) return;
    cleaned = true;
    clearTimeout(fallbackTimer);
    window.removeEventListener('afterprint', cleanup);
    root.unmount();
    container.remove();
    pageStyle.remove();
    document.body.classList.remove(BODY_CLASS);
  };

  flushSync(() => {
    root.render(
      <>
        {fenster && <div className="ppv-fensterleiste"><Button variant="primary">{t('drucken')}</Button></div>}
        <PrintPage
          mode="print"
          recipe={recipe}
          format={format}
          servings={servings}
          authorName={authorName}
          portionLabel={portionLabel}
          sprache={sprache}
        />
      </>,
    );
  });

  if (fenster) {
    const inhalt = container.outerHTML;
    try {
      // Schon wieder geschlossen, während die Kategoriebilder luden: nichts mehr zu drucken
      if (!fenster.closed) {
        await druckeImFenster(fenster, {
          inhalt, bodyClass: BODY_CLASS, titel: recipe.title || '', sprache: sprache || 'de',
        });
      }
    } finally {
      cleanup();
    }
    return;
  }

  try {
    if (document.fonts?.ready) await withTimeout(document.fonts.ready, FONT_TIMEOUT_MS);
    await waitForImages(container);
  } catch {
    // Fonts or images failing must not block printing.
  }

  window.addEventListener('afterprint', cleanup, { once: true });
  fallbackTimer = setTimeout(cleanup, CLEANUP_FALLBACK_MS);
  window.print();
}
