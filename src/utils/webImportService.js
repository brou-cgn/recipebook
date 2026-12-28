/**
 * Web-Import: schickt Links an die Cloud Functions und macht aus der Antwort ein Rezept für das Formular.
 */

import { functions } from '../firebase';
import { httpsCallable } from 'firebase/functions';
import { processHtmlWithGemini } from './aiOcrService';
import { parseOcrText } from './ocrParser';
import { getCallableErrorDetails } from './callableErrors';
import { normalizeImportedUrl } from './importUrl';
import { isInstagramUrl as istInstagramBeitrag } from './linkQuelle';

export { getCallableErrorDetails };

// Seit Dezember 2026 in importUrl.js, damit die Wein-Analyse sie ohne diesen Service nutzen kann
export { normalizeImportedUrl };

/**
 * Check whether a URL points to an internal recipeImportPage.
 * These pages embed structured JSON-LD data and can be parsed directly
 * without a Puppeteer screenshot or AI OCR step.
 *
 * @param {string} url - URL to test
 * @returns {boolean} True when the URL matches /recipeImportPage?token=…
 */
export function isRecipeImportPageUrl(url) {
  try {
    const urlObj = new URL(normalizeImportedUrl(url));
    return urlObj.pathname === '/recipeImportPage' && urlObj.searchParams.has('token');
  } catch {
    return false;
  }
}

/**
 * Rezept-Link aus dem Schnappschuss der Importquelle (importSource): Mit ihm
 * füllt das Formular ein leeres sourceUrl, bevor das Bestätigen importSource
 * entfernt. Nur http(s); Textimport-Seiten (recipeImportPage?token=…) laufen
 * nach 10 Minuten ab und taugen nicht als Link (wie in runWebImport).
 *
 * @param {Object|null|undefined} importSource - z. B. {type: 'web', url}
 * @returns {string} Normalisierte URL oder ''
 */
export function quellenLinkAusImport(importSource) {
  const url = normalizeImportedUrl(importSource?.url);
  if (!url || isRecipeImportPageUrl(url)) {
    return '';
  }
  try {
    const { protocol } = new URL(url);
    return protocol === 'http:' || protocol === 'https:' ? url : '';
  } catch {
    return '';
  }
}

/**
 * Ist die Eingabe ein Instagram-Beitrag (Reel, Post, IGTV, Teilen-Link), in jeder Form, die Instagram ausgibt
 * (/reels/, Nutzername im Pfad, m.instagram.com, ?igsh= …)? Die Regel steht in linkQuelle.js (Tech-Check P42);
 * hier wird die Eingabe vorher wie jeder Import-Link vereinheitlicht (normalizeImportedUrl).
 *
 * @param {string} url - URL to test
 * @returns {boolean}
 */
export function isInstagramUrl(url) {
  return istInstagramBeitrag(normalizeImportedUrl(url));
}

/**
 * Import a recipe from an Instagram Reel.
 * Calls the scrapeInstagramReel Cloud Function which uses Puppeteer to extract
 * the caption and visible page text, then processes it with Gemini AI to
 * produce structured recipe data.
 *
 * @param {string} url - Instagram Reel URL
 * @param {Function} [onProgress] - Optional progress callback (0–100)
 * @param {{jobId?: string, authorId?: string}} [jobMeta] - Background-import
 *   job to finalize server-side so it survives the tab being closed mid-import.
 * @returns {Promise<Object>} Structured recipe data
 */
export async function importInstagramReel(url, onProgress = null, jobMeta = null) {
  const normalizedUrl = normalizeImportedUrl(url);

  if (!isInstagramUrl(normalizedUrl)) {
    throw new Error('Ungültige Instagram-URL.');
  }

  if (onProgress) onProgress(10);

  // Load configured cuisine types and meal categories
  let cuisineTypes;
  let mealCategories;
  try {
    const { getCustomLists } = await import('./customLists');
    const lists = await getCustomLists();
    cuisineTypes = lists.cuisineTypes;
    mealCategories = lists.mealCategories;
  } catch (e) {
    console.warn('Failed to load custom lists for Instagram Reel import:', e);
  }

  if (onProgress) onProgress(20);

  let progressInterval = null;
  try {
    const scrapeInstagramReel = httpsCallable(functions, 'scrapeInstagramReel');

    let simulatedProgress = 30;
    if (onProgress) {
      onProgress(30);
      progressInterval = setInterval(() => {
        simulatedProgress = Math.min(85, simulatedProgress + 1);
        onProgress(simulatedProgress);
      }, 600);
    }

    const result = await scrapeInstagramReel({
      url: normalizedUrl,
      language: 'de',
      cuisineTypes,
      mealCategories,
      jobId: jobMeta?.jobId,
      authorId: jobMeta?.authorId,
    });

    clearInterval(progressInterval);
    progressInterval = null;
    if (onProgress) onProgress(100);

    const recipeData = result.data;
    if (!recipeData) {
      throw new Error('Kein Ergebnis vom Instagram-Import-Service');
    }

    return {
      title: recipeData.title || '',
      ingredients: recipeData.ingredients || [],
      steps: recipeData.steps || [],
      servings: recipeData.servings || null,
      // Vorbereitung und Garen getrennt: buildRecipeFromAiResult addiert sie (kochdauer.js)
      prepTime: recipeData.prepTime || null,
      cookTime: recipeData.cookTime || null,
      difficulty: recipeData.difficulty || null,
      cuisine: recipeData.cuisine || null,
      category: recipeData.category || null,
      tags: recipeData.tags || [],
    };
  } catch (error) {
    clearInterval(progressInterval);
    if (onProgress) onProgress(0);

    const { code, message } = getCallableErrorDetails(error);
    if (code === 'unauthenticated') {
      throw new Error('Bitte melde dich an, um den Instagram-Import zu nutzen.', { cause: error });
    } else if (code === 'resource-exhausted') {
      throw new Error(message || 'Tageslimit erreicht. Versuche es morgen erneut.', { cause: error });
    } else if (code === 'not-found') {
      throw new Error(
        message ||
        'Kein Rezept auf der Instagram-Seite gefunden. Der Beitrag ist möglicherweise privat.', { cause: error },
      );
    } else if (code === 'invalid-argument') {
      throw new Error(message || 'Ungültige Instagram-URL.', { cause: error });
    } else if (code === 'deadline-exceeded') {
      throw new Error('Die Instagram-Seite hat zu lange gebraucht. Bitte versuche es erneut.', { cause: error });
    } else if (code === 'internal') {
      throw new Error('Instagram-Import fehlgeschlagen. Bitte versuche es erneut.', { cause: error });
    } else if (message) {
      throw new Error(message, { cause: error });
    }
    throw new Error('Instagram-Import fehlgeschlagen. Bitte versuche es erneut.', { cause: error });
  }
}

/**
 * Extract plain text from raw HTML, removing scripts, styles and boilerplate.
 * Keeps the content under 80,000 characters so it stays within the Cloud Function limit.
 * @param {string} html - Raw HTML string
 * @returns {string} Cleaned plain text (max 80,000 chars)
 */
export function extractTextFromHtml(html) {
  try {
    const parser = new DOMParser();
    const doc = parser.parseFromString(html, 'text/html');
    // Remove clearly non-content elements
    doc.querySelectorAll('script, style, svg, noscript, iframe, nav, header, footer, aside').forEach(el => el.remove());

    let text = (doc.body?.textContent || '').trim();

    // If still empty after removing non-content tags, use raw documentElement textContent
    if (!text) {
      text = (doc.documentElement?.textContent || '').trim();
    }

    // Collapse excessive whitespace and limit size
    return text.replace(/\s{2,}/g, ' ').replace(/\n{3,}/g, '\n\n').slice(0, 80000);
  } catch {
    // If DOMParser fails, do a simple regex strip and truncate
    return html.replace(/<[^>]+>/g, ' ').replace(/\s{2,}/g, ' ').trim().slice(0, 80000);
  }
}

/**
 * Fetch a recipeImportPage URL and parse the recipe data directly from its HTML.
 * Extracts the raw text from the embedded JSON-LD (or `<h1>`/`<pre>` as fallback),
 * then uses Gemini AI to produce fully structured recipe data.
 *
 * Returns an object that is compatible with the `aiResult` shape expected by
 * WebImportModal (title, ingredients, steps, servings, cookTime, difficulty,
 * cuisine, category).
 *
 * @param {string} url - A recipeImportPage URL (validated by isRecipeImportPageUrl)
 * @param {Function} [onProgress] - Optional progress callback (0–100)
 * @param {{jobId?: string, authorId?: string}} [jobMeta] - Background-import
 *   job to finalize server-side. Only honored on the raw-HTML branch below
 *   (processHtmlWithGemini); the JSON-LD/text branch can still fall back to
 *   local text parsing on AI failure, so it isn't wired up as the job's
 *   authoritative final step.
 * @returns {Promise<Object>} Structured recipe data
 */
export async function parseRecipeImportPage(url, onProgress = null, jobMeta = null) {
  if (onProgress) onProgress(10);

  let response;
  try {
    response = await fetch(url);
  } catch (err) {
    throw new Error('Die Import-Seite konnte nicht geladen werden. Bitte prüfe deine Verbindung.', { cause: err });
  }

  if (!response.ok) {
    if (response.status === 404) throw new Error('Import nicht gefunden. Möglicherweise wurde er bereits gelöscht.');
    if (response.status === 410) throw new Error('Der Import ist abgelaufen. Bitte erstelle einen neuen Import.');
    throw new Error(`Fehler beim Laden der Import-Seite (HTTP ${response.status}).`);
  }

  if (onProgress) onProgress(30);

  const html = await response.text();

  // Parse the HTML in the browser
  const parser = new DOMParser();
  const doc = parser.parseFromString(html, 'text/html');

  // Prefer JSON-LD as it is the most reliable source
  let title = '';
  let rawText = '';
  let sourceUrl = '';

  const jsonLdScript = doc.querySelector('script[type="application/ld+json"]');
  if (jsonLdScript) {
    try {
      const jsonLd = JSON.parse(jsonLdScript.textContent);
      title = jsonLd.name || '';
      rawText = jsonLd.description || '';
      // Optionale Quelle, die beim Textimport mitgegeben wurde – nur
      // http(s), weil sie später als Link (href) im Rezept steht.
      if (typeof jsonLd.url === 'string' && /^https?:\/\//i.test(jsonLd.url.trim())) {
        sourceUrl = jsonLd.url.trim();
      }
    } catch {
      // fall through to DOM fallback
    }
  }

  // DOM fallback
  if (!title) {
    title = doc.querySelector('h1')?.textContent?.trim() || '';
  }
  if (!rawText) {
    rawText = doc.querySelector('pre')?.textContent?.trim() || '';
  }

  // Detect raw HTML content (e.g. from Instagram or other non-recipe pages).
  // This happens when the share extension captures page HTML instead of recipe data.
  // Process it directly with Gemini AI using a dedicated HTML-cleaning prompt.
  if (/^\s*<!DOCTYPE\s+html/i.test(rawText) || /^\s*<html[\s>]/i.test(rawText)) {
    if (onProgress) onProgress(50);

    // Clean the HTML before sending to the Cloud Function to stay within its size limit
    const cleanedText = extractTextFromHtml(rawText);

    if (!cleanedText || !cleanedText.trim()) {
      // Ein Literal, damit importAnzeige.test.js den Text im Code findet (Mehrsprachigkeit PR 6m)
      throw new Error('Die importierte Seite enthält keinen lesbaren Text. Bitte stelle sicher, dass die Seite ein Rezept enthält.');
    }

    let aiResult;
    try {
      aiResult = await processHtmlWithGemini(cleanedText, 'de',
        onProgress ? (p) => onProgress(50 + Math.round(p * 0.5)) : null,
        jobMeta,
      );
    } catch (htmlAiError) {
      throw new Error(
        'Die importierte Seite konnte nicht als Rezept verarbeitet werden. ' +
        (htmlAiError.message || 'Bitte versuche es erneut.'), { cause: htmlAiError },
      );
    }

    if (onProgress) onProgress(100);

    return {
      title: aiResult.title || title || '',
      ingredients: aiResult.ingredients || [],
      steps: aiResult.steps || [],
      servings: aiResult.servings || null,
      prepTime: aiResult.prepTime || null,
      cookTime: aiResult.cookTime || null,
      difficulty: aiResult.difficulty || null,
      cuisine: aiResult.cuisine || null,
      category: aiResult.category || null,
      tags: aiResult.tags || [],
      ...(sourceUrl ? { sourceUrl } : {}),
    };
  }

  if (onProgress) onProgress(50);

  // Der Text geht als Text an die KI, nicht als Bild: Auf ein Bild gemalt liefen lange Texte unten aus dem
  // Bild, und die letzten Schritte fehlten ohne Hinweis (Tech-Check P44). Ohne jobMeta, weil bei einem
  // KI-Fehler unten noch die Textauswertung einspringt (siehe Kommentar über der Funktion).
  let aiResult;
  try {
    aiResult = await processHtmlWithGemini(rawText, 'de',
      onProgress ? (p) => onProgress(50 + Math.round(p * 0.5)) : null,
    );
  } catch (aiError) {
    // When AI processing fails, fall back to keyword-based text parsing so that
    // the import does not fail completely for well-structured recipe texts.
    if (rawText) {
      try {
        const parsed = parseOcrText(rawText, 'de');
        aiResult = {
          title: parsed.title || '',
          ingredients: parsed.ingredients || [],
          steps: parsed.steps || [],
          servings: parsed.portionen || null,
          cookTime: parsed.kochdauer ? `${parsed.kochdauer} min` : null,
          difficulty: parsed.schwierigkeit || null,
          cuisine: Array.isArray(parsed.kulinarik) && parsed.kulinarik.length ? parsed.kulinarik[0] : null,
          category: parsed.speisekategorie || null,
          tags: [],
        };
      } catch {
        // If text parsing also fails, re-throw the original AI error
        throw aiError;
      }
    } else {
      throw aiError;
    }
  }

  if (onProgress) onProgress(100);

  // Prefer the title extracted from JSON-LD/h1 if AI did not detect one
  const resultTitle = aiResult.title || title || '';

  return {
    title: resultTitle,
    ingredients: aiResult.ingredients || [],
    steps: aiResult.steps || [],
    servings: aiResult.servings || null,
    prepTime: aiResult.prepTime || null,
    cookTime: aiResult.cookTime || null,
    difficulty: aiResult.difficulty || null,
    cuisine: aiResult.cuisine || null,
    category: aiResult.category || null,
    tags: aiResult.tags || [],
    ...(sourceUrl ? { sourceUrl } : {}),
  };
}

/**
 * Import a recipe from any regular URL by delegating the full pipeline to the
 * `importRecipeCallable` Cloud Function (HTML fetch → JSON-LD → text → screenshot).
 * All processing happens server-side, eliminating browser CORS issues.
 *
 * @param {string} url - The recipe URL to import
 * @param {Function} [onProgress] - Optional progress callback (0–100)
 * @param {{jobId?: string, authorId?: string}} [jobMeta] - Background-import
 *   job to finalize server-side so it survives the tab being closed mid-import.
 * @returns {Promise<Object>} Structured recipe data
 */
export async function importRecipeFromUrl(url, onProgress = null, jobMeta = null) {
  const normalizedUrl = normalizeImportedUrl(url);

  if (onProgress) onProgress(10);

  // Load configured cuisine/category lists for the AI prompt
  let cuisineTypes;
  let mealCategories;
  try {
    const { getCustomLists } = await import('./customLists');
    const lists = await getCustomLists();
    cuisineTypes = lists.cuisineTypes;
    mealCategories = lists.mealCategories;
  } catch (e) {
    console.warn('Failed to load custom lists for web import:', e);
  }

  if (onProgress) onProgress(20);

  const importRecipe = httpsCallable(functions, 'importRecipeCallable');

  let simulatedProgress = 25;
  let progressInterval = null;
  if (onProgress) {
    onProgress(25);
    progressInterval = setInterval(() => {
      simulatedProgress = Math.min(85, simulatedProgress + 1);
      onProgress(simulatedProgress);
    }, 500);
  }

  try {
    const result = await importRecipe({
      url: normalizedUrl,
      cuisineTypes,
      mealCategories,
      jobId: jobMeta?.jobId,
      authorId: jobMeta?.authorId,
    });

    clearInterval(progressInterval);
    progressInterval = null;
    if (onProgress) onProgress(100);

    const data = result.data;
    return {
      title: data.title || '',
      ingredients: data.ingredients || [],
      steps: data.steps || [],
      servings: data.servings || null,
      prepTime: data.prepTime || null,
      cookTime: data.cookTime || null,
      difficulty: data.difficulty || null,
      cuisine: data.cuisine || null,
      category: data.category || null,
      tags: data.tags || [],
    };
  } catch (error) {
    clearInterval(progressInterval);
    if (onProgress) onProgress(0);

    const { code, message, lowerMessage } = getCallableErrorDetails(error);

    if (code === 'unauthenticated') {
      throw new Error('Du musst angemeldet sein, um den Webimport zu verwenden.', { cause: error });
    } else if (code === 'resource-exhausted') {
      throw new Error(message || 'Tageslimit erreicht. Versuche es morgen erneut.', { cause: error });
    } else if (code === 'invalid-argument') {
      throw new Error(message || 'Ungültige URL angegeben.', { cause: error });
    } else if (code === 'failed-precondition') {
      throw new Error('Webimport-Service nicht konfiguriert. Bitte kontaktiere den Administrator.', { cause: error });
    } else if (code === 'deadline-exceeded') {
      throw new Error('Zeitüberschreitung beim Laden der Website. Bitte versuche es erneut.', { cause: error });
    } else if (code === 'internal') {
      if (
        lowerMessage.includes('name_not_resolved') ||
        lowerMessage.includes('enotfound') ||
        lowerMessage.includes('dns')
      ) {
        throw new Error('Die Website konnte nicht erreicht werden. Bitte prüfe die URL und versuche es erneut.', { cause: error });
      }
      throw new Error('Fehler beim Importieren des Rezepts. Bitte versuche es erneut.', { cause: error });
    } else if (message) {
      throw new Error(message, { cause: error });
    }

    throw new Error('Fehler beim Importieren des Rezepts. Bitte versuche es erneut.', { cause: error });
  }
}
