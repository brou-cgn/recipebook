import React from 'react';
import { flushSync } from 'react-dom';
import { createRoot } from 'react-dom/client';
import PrintPage from './PrintPage';
import { erstelleBlattPdf, withTimeout } from './druckPdf';
import { getPageSize } from '../../utils/print/printLayout';
import { getFormatMarginCm } from '../../utils/print/printTemplates';
import { erstelleT } from '../../i18n/texte';
import rezeptansichtTexte from '../../i18n/texte/rezeptansicht';
import { hatEigenesBild, ladeKategorieBilder } from '../../utils/rezeptBilder';
import { aktuellerHinweis, schliesseHinweis, zeigeHinweis } from '../../utils/hinweis';

// Ohne mitgegebene Texte gilt Deutsch (Mehrsprachigkeit PR 6p)
const T_DEUTSCH = erstelleT(rezeptansichtTexte, 'de');

const ROOT_ID = 'print-root';
const PAGE_STYLE_ID = 'print-page-format';
const BODY_CLASS = 'ppv-printing';
const CLEANUP_FALLBACK_MS = 30000;
const IMAGE_TIMEOUT_MS = 5000;
const FONT_TIMEOUT_MS = 2000;
/** Erst wenn das PDF länger braucht, sagt ein Hinweis, dass etwas passiert; sonst blitzte er nur auf */
const HINWEIS_NACH_MS = 600;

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

/** Fonts or images failing must not block printing. */
async function waitForSheet(container) {
  try {
    if (document.fonts?.ready) await withTimeout(document.fonts.ready, FONT_TIMEOUT_MS);
    await waitForImages(container);
  } catch {
    // siehe oben
  }
}

/**
 * Druckt dieses Gerät über ein PDF und das Teilen-Menü? In der App vom Home-Bildschirm tut window.print() auf iOS nichts,
 * auch nicht in einem eigenen Fenster und nach einem Tipp darin (iPhone des Eigentümers, 30.12.2026). Das iPhone nimmt
 * immer diesen Weg, das iPad (meldet sich als Mac) nur als installierte App; `standalone` gibt es nur auf iOS.
 */
function drucktAlsPdf() {
  if (!/iPad|iPhone|iPod/.test(navigator.userAgent) && navigator.standalone !== true) return false;
  return Boolean(navigator.canShare?.({ files: [new File([], 'rezept.pdf', { type: 'application/pdf' })] }));
}

/** Renders the page into a new #print-root in the document; `entferne` takes it out again. */
function zeichneBlatt({ recipe, format, servings, authorName, portionLabel, sprache }) {
  const container = document.createElement('div');
  container.id = ROOT_ID;
  document.body.appendChild(container);
  const root = createRoot(container);
  flushSync(() => {
    root.render(
      <PrintPage
        mode="print"
        recipe={recipe}
        format={format}
        servings={servings}
        authorName={authorName}
        portionLabel={portionLabel}
        sprache={sprache}
      />,
    );
  });
  return {
    container,
    entferne: () => {
      root.unmount();
      container.remove();
    },
  };
}

/** Öffnet das Teilen-Menü mit dem PDF; dort stehen „Drucken“ und „In Dateien sichern“. */
async function teilePdf(datei, t) {
  try {
    // Nur die Datei: Ein Text daneben zählt als zweiter Inhalt, und den kann iOS nicht drucken
    await navigator.share({ files: [datei] });
  } catch (error) {
    if (error.name === 'AbortError') return; // ohne Auswahl geschlossen
    if (error.name === 'NotAllowedError') {
      // Das PDF hat zu lange gebraucht, der Tipp zählt nicht mehr: Es braucht einen neuen
      zeigeHinweis(t('druckBereit'), { art: 'fertig', bleibt: true, aktion: { text: t('drucken'), tue: () => teilePdf(datei, t) } });
      return;
    }
    console.error('Error sharing the recipe PDF:', error);
    zeigeHinweis(t('fehlerDrucken'), { art: 'fehler' });
  }
}

let bereitetVor = false;

async function druckeAlsPdf({ blatt, format, titel, t }) {
  if (bereitetVor) return;
  bereitetVor = true;
  const uhr = setTimeout(() => zeigeHinweis(t('druckVorbereiten'), { art: 'laeuft', symbol: 'drucken', bleibt: true }), HINWEIS_NACH_MS);
  let entferne = () => {};
  let datei;
  try {
    const gezeichnet = zeichneBlatt(blatt);
    entferne = gezeichnet.entferne;
    // Neben dem Bildschirm statt display: none, damit es ein Layout hat, das sich messen lässt
    gezeichnet.container.style.cssText = 'display:block;position:absolute;top:0;left:-10000px';
    gezeichnet.container.setAttribute('aria-hidden', 'true');
    await waitForSheet(gezeichnet.container);
    const { widthCm, heightCm } = getPageSize(format);
    datei = await erstelleBlattPdf(gezeichnet.container.querySelector('.ppf-sheet'), {
      breiteCm: widthCm, hoeheCm: heightCm, randCm: getFormatMarginCm(format), titel,
    });
  } catch (error) {
    console.error('Error creating the recipe PDF:', error);
  } finally {
    clearTimeout(uhr);
    entferne();
    bereitetVor = false;
  }
  if (aktuellerHinweis()?.text === t('druckVorbereiten')) schliesseHinweis();
  if (datei) await teilePdf(datei, t);
  else zeigeHinweis(t('fehlerDrucken'), { art: 'fehler' });
}

/**
 * Prints a recipe on a print format.
 *
 * Renders <PrintPage mode="print"> into a detached #print-root container, sets a
 * single @page rule (size and margin in cm), waits for fonts and images and opens the print
 * dialog. Everything is removed again afterwards; the on-screen UI is never touched.
 * On the iPhone the same page becomes a PDF for the share sheet instead (drucktAlsPdf).
 *
 * @param {object} options
 * @param {object} options.recipe
 * @param {object} options.format   print format (already selected)
 * @param {number} [options.servings]
 * @param {string} [options.authorName]
 * @param {string} [options.portionLabel]
 * @param {string} [options.sprache] - Sprache der festen Texte auf dem Blatt; ohne Angabe Deutsch
 *   (Phase B des Vorhabens Mehrsprachigkeit gibt hier die Sprache der App mit)
 * @param {function(string): string} [options.t] - Texte der Rezeptansicht in der geltenden Sprache, für die Hinweise
 * @returns {Promise<void>} resolves once the print dialog was handed over to the browser
 */
export async function printRecipe({ recipe, format, servings, authorName, portionLabel, sprache, t = T_DEUTSCH }) {
  // Ohne eigenes Bild druckt das Blatt das Kategoriebild (rezeptBilder.js): vor dem Zeichnen
  // laden, falls die Ansicht es noch nicht getan hat (sonst sofort aus dem Zwischenspeicher)
  if (recipe && !hatEigenesBild(recipe)) await ladeKategorieBilder();

  const blatt = { recipe, format, servings, authorName, portionLabel, sprache };
  if (drucktAlsPdf()) {
    await druckeAlsPdf({ blatt, format, titel: recipe.title || '', t });
    return;
  }

  const { widthCm, heightCm } = getPageSize(format);
  const pageStyle = document.createElement('style');
  pageStyle.id = PAGE_STYLE_ID;
  pageStyle.textContent = `@page { size: ${widthCm}cm ${heightCm}cm; margin: ${getFormatMarginCm(format)}cm; }`;
  document.head.appendChild(pageStyle);
  document.body.classList.add(BODY_CLASS);
  const { container, entferne } = zeichneBlatt(blatt);

  let cleaned = false;
  let fallbackTimer = null;
  const cleanup = () => {
    if (cleaned) return;
    cleaned = true;
    clearTimeout(fallbackTimer);
    window.removeEventListener('afterprint', cleanup);
    entferne();
    pageStyle.remove();
    document.body.classList.remove(BODY_CLASS);
  };

  await waitForSheet(container);

  window.addEventListener('afterprint', cleanup, { once: true });
  fallbackTimer = setTimeout(cleanup, CLEANUP_FALLBACK_MS);
  window.print();
}
