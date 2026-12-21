import {
  isRecipeImportPageUrl,
  parseRecipeImportPage,
  isInstagramUrl,
  importInstagramReel,
  importRecipeFromUrl,
  normalizeImportedUrl,
} from './webImportService';
import { erkenneLink, zerlegeEingabe } from './linkQuelle';
import { buildRecipeFromAiResult } from './ocrParser';
import { recognizeRecipeWithAI, scanRecipesWithAI, processHtmlWithGemini } from './aiOcrService';

// Max number of images processed at the same time during a multi-image
// import/scan. Images are independent OCR calls, so processing several in
// parallel cuts total wait time roughly to (image count / concurrency)
// instead of the sum of every individual call, while staying under the
// per-user rate limit.
const BATCH_CONCURRENCY = 3;

// Runs recipe-import recognition for a single URL (web page or Instagram
// post/reel/IGTV) and returns the resulting recipe (no id yet). Passed as
// the `run` function to enqueueImportJob() from WebImportModal, and
// reconstructed identically by RecipeImportQueueContext when restarting a
// job whose importSource was persisted to Firestore.
//
// jobMeta ({jobId, authorId}), when supplied by RecipeImportQueueContext,
// lets the Cloud Function write its result directly to the queued temp
// recipe document — so the import still finishes even if this tab is
// closed before the call returns. See RecipeImportQueueContext for how
// jobMeta is threaded through.
export async function runWebImport(normalizedUrl, authorId, onProgress, jobMeta) {
  const { result, linkUrl } = await importiereLink(normalizedUrl, onProgress, jobMeta);
  return buildRecipeFromAiResult(result, authorId, linkUrl);
}

// Ein Link durch die Kette des Web-Imports, für runWebImport und den Link im
// Teilen-Dialog (runUniversalImport). Liefert das Ergebnis der KI und den Link,
// der ins Rezept kommt.
async function importiereLink(normalizedUrl, onProgress, jobMeta) {
  // Textimport-Seiten (recipeImportPage?token=…) laufen nach 10 Minuten ab –
  // als Rezept-Link taugen sie nicht. Dort zählt nur die beim Import
  // mitgegebene Quelle (result.sourceUrl), sonst bleibt der Link leer.
  if (isInstagramUrl(normalizedUrl)) {
    // Instagram path (post, reel, or IGTV) – extract caption and page text with Puppeteer + Gemini
    const result = await importInstagramReel(normalizedUrl, onProgress, jobMeta);
    // Als Rezept-Link die Grundform des Beitrags, ohne Nutzernamen und Anhänge wie ?igsh= (linkQuelle.js, Tech-Check P42)
    return { result, linkUrl: erkenneLink(normalizeImportedUrl(normalizedUrl))?.url || normalizedUrl };
  }
  if (isRecipeImportPageUrl(normalizedUrl)) {
    // Direct HTML parsing path – no screenshot needed
    const result = await parseRecipeImportPage(normalizedUrl, onProgress, jobMeta);
    return { result, linkUrl: result.sourceUrl || '' };
  }
  // Multi-step import: JSON-LD → Text+Gemini → Screenshot+Vision
  const result = await importRecipeFromUrl(normalizedUrl, onProgress, jobMeta);
  return { result, linkUrl: normalizedUrl };
}

function mergeUniversalAiResults(results) {
  const validResults = results.filter(r => !r.error);
  if (validResults.length === 0) {
    throw new Error('Keine gültigen OCR-Ergebnisse gefunden');
  }

  const merged = { ...validResults[0] };

  const allIngredients = validResults.flatMap(r => r.ingredients || []);
  const seenIngredients = new Set();
  merged.ingredients = allIngredients.filter(ing => {
    const key = ing.toLowerCase().trim();
    if (seenIngredients.has(key)) return false;
    seenIngredients.add(key);
    return true;
  });

  merged.steps = validResults.flatMap(r => r.steps || []);

  const allTags = validResults.flatMap(r => r.tags || []);
  merged.tags = [...new Set(allTags)];

  const allNotes = validResults
    .map(r => r.notes)
    .filter(n => n && n.trim())
    .join('\n\n');
  merged.notes = allNotes || merged.notes;

  merged.servings = merged.servings || validResults.find(r => r.servings)?.servings;
  merged.prepTime = merged.prepTime || validResults.find(r => r.prepTime)?.prepTime;
  merged.cookTime = merged.cookTime || validResults.find(r => r.cookTime)?.cookTime;
  merged.difficulty = merged.difficulty || validResults.find(r => r.difficulty)?.difficulty;
  merged.cuisine = merged.cuisine || validResults.find(r => r.cuisine)?.cuisine;
  if (!merged.cuisines?.length) {
    merged.cuisines = validResults.find(r => r.cuisines?.length)?.cuisines;
  }
  if (!merged.cuisines?.length && !merged.cuisineSuggestions?.length) {
    merged.cuisineSuggestions = validResults.find(r => r.cuisineSuggestions?.length)?.cuisineSuggestions;
  }
  merged.category = merged.category || validResults.find(r => r.category)?.category;
  // Modell des ersten Teils, der die KI gefragt hat (Tech-Check F29)
  const mitModell = validResults.find(r => r.modell);
  merged.modell = mitModell?.modell || null;
  merged.modellAntwort = mitModell?.modellAntwort || null;

  return merged;
}

// Runs recognition for a combination of images/text/url and returns the
// merged recipe. Passed as the `run` function to enqueueImportJob() from
// UniversalImportModal, and reconstructed identically on restart.
//
// Link und Text teilt zerlegeEingabe (linkQuelle.js, Paket 4) auf: Ein Link mit
// kurzem Begleittext läuft durch die Kette des Web-Imports wie in runWebImport
// (Instagram, JSON-LD, Seitentext, erst zuletzt ein Bildschirmfoto). Ein langer
// Text geht als Text an die KI, nicht als Bild (Tech-Check P41); ein Link darin
// wird nur als Quelle gespeichert.
//
// jobMeta ({jobId, authorId}) lets the underlying Cloud Function call write
// its result directly to the queued temp recipe document, so the import
// survives this tab being closed mid-run. That's only safe when exactly one
// content leg (link XOR text XOR images) was submitted — with several legs,
// the final recipe only exists after mergeUniversalAiResults() below runs
// client-side, so soleLegMeta stays null and none of them finalize the job.
export async function runUniversalImport({ images = [], text = '', url = '' }, onProgress, jobMeta) {
  const eingabe = zerlegeEingabe({ url: normalizeImportedUrl(url), text });
  const results = [];
  const legCount = (eingabe.abrufen ? 1 : 0) + (eingabe.text ? 1 : 0) + (images.length > 0 ? 1 : 0);
  const soleLegMeta = legCount === 1 ? jobMeta : null;
  let linkUrl = eingabe.quelle;

  if (eingabe.abrufen) {
    onProgress(0, 'Lade Website...');
    try {
      const link = await importiereLink(normalizeImportedUrl(eingabe.abrufen), onProgress, soleLegMeta);
      results.push(link.result);
      linkUrl = link.linkUrl;
    } catch (err) {
      results.push({ error: err.message, fehler: err });
    }
  }

  if (eingabe.text) {
    onProgress(0, 'Analysiere Text...');
    try {
      results.push(await processHtmlWithGemini(eingabe.text, 'de', onProgress, soleLegMeta, eingabe.quelle));
    } catch (err) {
      results.push({ error: err.message, fehler: err });
    }
  }

  if (images.length === 1) {
    onProgress(0, 'Analysiere Bild...');
    try {
      const result = await recognizeRecipeWithAI(images[0], {
        language: 'de',
        provider: 'gemini',
        onProgress: (prog) => onProgress(prog),
        jobMeta: soleLegMeta,
      });
      results.push(result);
    } catch (err) {
      results.push({ error: err.message });
    }
  } else if (images.length > 1 && soleLegMeta) {
    // Sole leg, several images: run the whole batch (concurrent OCR + merge)
    // server-side in one call so it can still finalize the job if this tab
    // closes before every image finishes — see scanRecipesWithAI.
    try {
      const merged = await scanRecipesWithAI(images, 'de', onProgress, soleLegMeta);
      results.push(merged);
    } catch (err) {
      results.push({ error: err.message });
    }
  } else if (images.length > 1) {
    const imageResults = new Array(images.length);
    const progressPerImage = new Array(images.length).fill(0);

    const updateOverallProgress = () => {
      const sum = progressPerImage.reduce((a, b) => a + b, 0);
      onProgress(Math.round(sum / images.length), `Analysiere ${images.length} Bilder...`);
    };

    let nextIndex = 0;
    const processNext = async () => {
      while (nextIndex < images.length) {
        const i = nextIndex++;
        try {
          const result = await recognizeRecipeWithAI(images[i], {
            language: 'de',
            provider: 'gemini',
            onProgress: (progress) => {
              progressPerImage[i] = progress;
              updateOverallProgress();
            }
          });
          imageResults[i] = result;
        } catch (err) {
          imageResults[i] = { error: err.message };
        }
        progressPerImage[i] = 100;
        updateOverallProgress();
      }
    };

    const workerCount = Math.min(BATCH_CONCURRENCY, images.length);
    await Promise.all(Array.from({ length: workerCount }, processNext));

    results.push(...imageResults);
  }

  // Nur ein Weg und der ist gescheitert: dessen Fehler weitergeben, nicht den allgemeinen
  if (legCount === 1 && results[0]?.fehler) throw results[0].fehler;

  const merged = mergeUniversalAiResults(results);
  return buildRecipeFromAiResult(merged, '', linkUrl);
}

// Runs AI OCR on a batch of images and returns the merged recipe. Passed as
// the `run` function to enqueueImportJob() from OcrScanModal, and
// reconstructed identically on restart.
//
// A single image is scanned directly so the one Cloud Function call can
// finalize the queued job (jobMeta) server-side on its own. Several images
// are handed to the scanRecipesWithAI batch function instead, which runs the
// concurrent per-image OCR and the merge server-side in one call — both
// paths survive this tab being closed before the scan finishes.
export async function runPhotoScanImport(images, language, onProgress, jobMeta) {
  if (images.length === 1) {
    const result = await recognizeRecipeWithAI(images[0], {
      language,
      provider: 'gemini',
      onProgress,
      jobMeta,
    });
    return buildRecipeFromAiResult(result);
  }

  const merged = await scanRecipesWithAI(images, language, onProgress, jobMeta);
  return buildRecipeFromAiResult(merged);
}
