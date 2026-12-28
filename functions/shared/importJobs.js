/**
 * Von mehreren Function-Gruppen genutzte Helfer (importJobs; aus index.js, Tech-Check F2).
 */

const {HttpsError} = require('firebase-functions/v2/https');
const {getFirestore} = require('firebase-admin/firestore');
const {getStorage} = require('firebase-admin/storage');
const {getMessaging} = require('firebase-admin/messaging');
const {finalizeImportJob, failImportJob} = require('./importCore');
const {BATCH_IMAGE_CONCURRENCY, validateImageData, runImportFromInstagram, runImportFromUrl, mergePhotoAiResultsServer, MAX_REEL_VIDEO_SIZE, MAX_VIDEO_MB_TEXT} = require('./importSources');
const {fehlerMitUrsache, istLeeresRezept, mitImportProtokoll} = require('./importProtokoll');
const {mitFotos} = require('./importFotos');
const {isInstagramUrl, zerlegeEingabe} = require('./linkQuelle');
const {callGeminiAPI, callGeminiTextAPI, getRecipeExtractionPrompt, RECIPE_EXTRACTION_RESPONSE_SCHEMA, scanSpracheRegel, rezeptAusAntwort, transcribeVideoWithGemini} = require('./gemini');
const {resolveImportLists} = require('./importLists');
const {geminiApiKey} = require('./secrets');
const {antwortendesModell, denkEinstellung, geminiGenerateContentRequest} = require('./geminiConfig');
const {UEBERSCHRIFTEN_REGEL} = require('./rezeptUeberschriften');
const {ZEITEN_REGEL} = require('./kochdauer');

/**
 * Push a data-only FCM message to a user's own devices when a fully
 * background-run import job finishes — i.e. one with no client tab involved
 * (processShortcutImportJob, recoverStuckImportJobs), as opposed to the
 * callable-driven flow where an open tab already learns the result directly.
 * This is what lets the "Hintergrundaktualisierung" setting update the OS
 * app badge / show a notification while brouBook is closed.
 *
 * No-op unless the user opted in (users/{authorId}.backgroundUpdatesEnabled)
 * and has at least one saved FCM token. Best-effort: never throws, mirrors
 * the token-cleanup approach used by notifyPrivateListMembers.
 *
 * @param {string} authorId - Owner of the job (recipes/{jobId}.authorId)
 * @param {Object} info
 * @param {string} info.jobId - Firestore recipes/{jobId} doc id
 * @param {'ready'|'error'} info.status
 * @param {string} [info.title] - Recipe title, for the 'ready' case
 * @param {string} [info.errorMessage] - Failure reason, for the 'error' case
 * @returns {Promise<void>}
 */
async function sendImportStatusPush(authorId, {jobId, status, title, errorMessage}) {
  if (!authorId || authorId === 'unknown') return;
  const db = getFirestore();
  try {
    const userRef = db.collection('users').doc(authorId);
    const userSnap = await userRef.get();
    if (!userSnap.exists) return;
    const userData = userSnap.data();
    if (!userData.backgroundUpdatesEnabled) return;
    const tokens = Array.isArray(userData.fcmTokens) ? userData.fcmTokens.filter(Boolean) : [];
    if (tokens.length === 0) return;

    let pendingReviewCount = 0;
    try {
      const countSnap = await db.collection('recipes')
          .where('authorId', '==', authorId)
          .where('isTemp', '==', true)
          .count()
          .get();
      pendingReviewCount = countSnap.data().count;
    } catch (countErr) {
      console.warn('sendImportStatusPush: count query failed', countErr);
    }

    const notificationTitle = status === 'ready' ?
      'Rezept bereit zur Prüfung' :
      'Import fehlgeschlagen';
    const notificationBody = status === 'ready' ?
      `„${title || 'Ein Rezept'}" wartet auf deine Bestätigung.` :
      (errorMessage || 'Der Hintergrund-Import ist fehlgeschlagen.');

    const notificationPayload = {
      data: {
        type: status === 'ready' ? 'import_ready' : 'import_failed',
        title: notificationTitle,
        body: notificationBody,
        icon: '/logo192.png',
        badge: '/favicon.ico',
        recipeId: jobId || '',
        pendingReviewCount: String(pendingReviewCount),
        notificationId: `import-${jobId}-${Date.now()}`,
      },
      apns: {
        headers: {
          'apns-push-type': 'alert',
          'apns-priority': '10',
        },
        payload: {
          aps: {
            alert: {
              title: notificationTitle,
              body: notificationBody,
            },
            sound: 'default',
            'mutable-content': 1,
            badge: pendingReviewCount,
          },
        },
      },
      webpush: {
        fcm_options: {
          link: '/?reviewImport=1',
        },
      },
    };

    const response = await getMessaging().sendEachForMulticast({
      tokens,
      ...notificationPayload,
    });

    const staleTokens = [];
    response.responses.forEach((resp, idx) => {
      if (
        !resp.success &&
        (resp.error?.code === 'messaging/registration-token-not-registered' ||
          resp.error?.code === 'messaging/invalid-registration-token')
      ) {
        staleTokens.push(tokens[idx]);
      }
    });
    if (staleTokens.length > 0) {
      await userRef.update({
        fcmTokens: tokens.filter((t) => !staleTokens.includes(t)),
      });
    }
  } catch (err) {
    console.error(`sendImportStatusPush: failed for job ${jobId}:`, err);
  }
}

/**
 * finalizeImportJob wrapper for the fully-background paths (see
 * sendImportStatusPush) — writes the result and then, best-effort, notifies
 * the user's own devices.
 */
async function finalizeImportJobBackground(jobId, authorId, aiResult) {
  await finalizeImportJob(jobId, authorId, aiResult);
  await sendImportStatusPush(authorId, {jobId, status: 'ready', title: aiResult?.title});
}

/**
 * failImportJob wrapper for the fully-background paths (see
 * sendImportStatusPush) — writes the error state and then, best-effort,
 * notifies the user's own devices.
 */
async function failImportJobBackground(jobId, authorId, error) {
  await failImportJob(jobId, error);
  await sendImportStatusPush(authorId, {jobId, status: 'error', errorMessage: error?.message});
}

/**
 * Run a batch of images through Gemini Vision concurrently (no per-user rate
 * limiting — recoverStuckImportJobs runs without an auth context, restarting
 * work a user already authorized when the job was first queued). Node-side
 * counterpart of the per-image worker loop in scanRecipesWithAI, minus the
 * rate-limit check that only makes sense for a live onCall request.
 *
 * @param {string[]} images - Base64-encoded images
 * @param {{language?: string, apiKey: string, cuisineTypes?: string[],
 *   mealCategories?: string[], concurrency?: number}} opts
 * @returns {Promise<Array<Object>>} Per-image results, each possibly {error}
 */
async function scanImagesWithGemini(images, {
  language = 'de', apiKey, cuisineTypes, mealCategories, concurrency = BATCH_IMAGE_CONCURRENCY,
} = {}) {
  const results = new Array(images.length);
  let nextIndex = 0;
  const worker = async () => {
    while (nextIndex < images.length) {
      const i = nextIndex++;
      try {
        const {mimeType, base64Data} = validateImageData(images[i]);
        results[i] = await callGeminiAPI(
            base64Data, mimeType, language, apiKey, cuisineTypes, mealCategories,
        );
      } catch (error) {
        results[i] = {error: error.message};
      }
    }
  };
  const workerCount = Math.min(concurrency, images.length);
  await Promise.all(Array.from({length: workerCount}, worker));
  return results;
}

/**
 * Combine per-leg AI results (url screenshot, text, images) collected for a
 * 'universal' import into one recipe. Node-side port of
 * mergeUniversalAiResults in src/utils/importRunners.js.
 *
 * @param {Array<Object>} results - Per-leg results, each possibly {error}
 * @returns {Object} Merged recipe data
 */
function mergeUniversalAiResultsServer(results) {
  const validResults = results.filter((r) => r && !r.error);
  if (validResults.length === 0) {
    const error = new Error('Keine gültigen OCR-Ergebnisse gefunden');
    error.code = 'invalid-argument';
    throw error;
  }

  const merged = {...validResults[0]};

  const allIngredients = validResults.flatMap((r) => r.ingredients || []);
  const seenIngredients = new Set();
  merged.ingredients = allIngredients.filter((ing) => {
    const key = ing.toLowerCase().trim();
    if (seenIngredients.has(key)) return false;
    seenIngredients.add(key);
    return true;
  });

  merged.steps = validResults.flatMap((r) => r.steps || []);
  merged.tags = [...new Set(validResults.flatMap((r) => r.tags || []))];
  merged.notes = validResults.map((r) => r.notes).filter((n) => n && n.trim()).join('\n\n') || merged.notes;
  merged.servings = merged.servings || validResults.find((r) => r.servings)?.servings;
  merged.prepTime = merged.prepTime || validResults.find((r) => r.prepTime)?.prepTime;
  merged.cookTime = merged.cookTime || validResults.find((r) => r.cookTime)?.cookTime;
  merged.difficulty = merged.difficulty || validResults.find((r) => r.difficulty)?.difficulty;
  merged.cuisine = merged.cuisine || validResults.find((r) => r.cuisine)?.cuisine;
  if (!merged.cuisines?.length) {
    merged.cuisines = validResults.find((r) => r.cuisines?.length)?.cuisines;
  }
  if (!merged.cuisines?.length && !merged.cuisineSuggestions?.length) {
    merged.cuisineSuggestions =
      validResults.find((r) => r.cuisineSuggestions?.length)?.cuisineSuggestions;
  }
  merged.category = merged.category || validResults.find((r) => r.category)?.category;
  // Modell des ersten Teils, der die KI gefragt hat (Tech-Check F29)
  const mitModell = validResults.find((r) => r.modell);
  merged.modell = mitModell?.modell || null;
  merged.modellAntwort = mitModell?.modellAntwort || null;

  return merged;
}

/**
 * Rebuild the 'web' leg of runImportFromSource: Instagram URLs go through
 * the dedicated scraper (JSON-LD/screenshot parsing doesn't work on
 * Instagram's app-shell markup); every other URL goes through
 * runImportFromUrl's JSON-LD → text → screenshot+vision chain, same as
 * importRecipeCallable. This intentionally skips the client's
 * isRecipeImportPageUrl fast-path (a plain fetchable HTML page, so it still
 * resolves correctly through the generic chain — just via a different phase).
 *
 * @param {{url: string}} source
 * @param {{apiKey: string}} opts
 * @returns {Promise<Object>}
 */
async function runImportFromWebSource(source, {apiKey, steps} = {}) {
  const url = source && source.url;
  if (!url || typeof url !== 'string') {
    const error = new Error('Keine URL für den Web-Import vorhanden');
    error.code = 'invalid-argument';
    throw error;
  }
  if (isInstagramUrl(url)) {
    // liefert die Grundform als sourceUrl mit (runImportFromInstagram)
    return runImportFromInstagram(url, {language: 'de', apiKey, steps});
  }
  // Der Link kommt mit ins Rezept, wie beim Import in der App
  return {...await runImportFromUrl(url, {apiKey, source: 'sweeper'}), sourceUrl: url};
}

/**
 * Rebuilds the 'universal' leg combination (url/text/images) of
 * runImportFromSource, server-side equivalent of runUniversalImport in
 * src/utils/importRunners.js, with the same rule for link and text
 * (zerlegeEingabe, linkQuelle.js): a link with a short text goes through the
 * web import chain (Instagram included), a long text goes to the AI as text
 * and its link is only stored as the source.
 *
 * @param {{url?: string, text?: string, images?: string[]}} source
 * @param {{apiKey: string}} opts
 * @returns {Promise<Object>}
 */
async function runImportFromUniversalSource(source, {apiKey} = {}) {
  const {abrufen, quelle, text} = zerlegeEingabe({url: source && source.url, text: source && source.text});
  const images = Array.isArray(source && source.images) ? source.images : [];
  const results = [];
  let link = quelle;
  // Nur ein Teil (Link, Text oder Bilder): Sein Fehler geht unverändert weiter, mit Ursache und Meldung
  // (Paket 4, PR 3), wie bei runUniversalImport in der App.
  const teile = (abrufen ? 1 : 0) + (text ? 1 : 0) + (images.length > 0 ? 1 : 0);
  let stufe = teile === 1 && text ? 'eingabe' : teile === 1 && images.length > 0 ? 'foto' : 'sonstige';

  if (abrufen) {
    try {
      const result = await runImportFromWebSource({url: abrufen}, {apiKey});
      results.push(result);
      link = result.sourceUrl || abrufen;
      if (teile === 1) stufe = result.importStufe || stufe;
    } catch (error) {
      if (teile === 1) throw error;
      results.push({error: error.message});
    }
  }

  if (text) {
    try {
      results.push(await callGeminiTextAPI(text, 'de', apiKey));
    } catch (error) {
      if (teile === 1) throw error;
      results.push({error: error.message});
    }
  }

  if (images.length > 0) {
    const imageResults = await scanImagesWithGemini(images, {language: 'de', apiKey});
    const hasValidImageResult = imageResults.some((r) => r && !r.error);
    results.push(hasValidImageResult ? mergePhotoAiResultsServer(imageResults) : {error: 'Keine gültigen OCR-Ergebnisse gefunden'});
  }

  const merged = {...mergeUniversalAiResultsServer(results), importStufe: stufe};
  return link ? {...merged, sourceUrl: link} : merged;
}

/**
 * Like callGeminiAPI, but sends multiple photos as separate inline_data
 * parts within a SINGLE Gemini request instead of one request per photo
 * (see scanImagesWithGemini/mergePhotoAiResultsServer above for that
 * approach). runImportFromPhotoSource uses this one instead for the same
 * reason those two exist for scanRecipesWithAI: a multi-page recipe often
 * has a continuation page — more ingredients/steps, no title or context of
 * its own — that doesn't parse as a valid *standalone* recipe when Gemini
 * only ever sees that one photo in isolation. Scanned independently, that
 * photo's Gemini call throws (or returns something that fails JSON
 * parsing) and mergePhotoAiResultsServer silently drops the whole result,
 * losing that photo's content entirely. Giving the model every page in one
 * request lets it read them the way a person flipping through would, so a
 * continuation page's content lands in the combined result instead of
 * being discarded.
 * @param {Array<{mimeType: string, base64Data: string}>} imageInputs
 * @param {string} lang - Sprache des Rezepts laut Auswahl; nur ein Hinweis, das Rezept kommt immer deutsch
 *   (scanSpracheRegel, Tech-Check F23)
 * @param {string} apiKey
 * @param {string[]|undefined} cuisineTypes
 * @param {string[]|undefined} mealCategories
 * @returns {Promise<Object>} Structured recipe data (same shape as callGeminiAPI)
 */
async function callGeminiMultiImageAPI(imageInputs, lang, apiKey, cuisineTypes, mealCategories) {
  let prompt = await getRecipeExtractionPrompt();
  ({cuisineTypes, mealCategories} = await resolveImportLists(cuisineTypes, mealCategories));

  if (Array.isArray(cuisineTypes) && cuisineTypes.length > 0) {
    const cuisineList = cuisineTypes.map((c) => `- ${c}`).join('\n');
    prompt = prompt.replaceAll('{{CUISINE_TYPES}}', cuisineList);
  } else {
    prompt = prompt.replaceAll(
        '{{CUISINE_TYPES}}',
        '- Italian\n- Thai\n- Chinese\n- Japanese\n- Indian\n- Mexican\n- French\n- German\n- American\n- Mediterranean',
    );
  }
  if (Array.isArray(mealCategories) && mealCategories.length > 0) {
    const categoryList = mealCategories.map((c) => `- ${c}`).join('\n');
    prompt = prompt.replaceAll('{{MEAL_CATEGORIES}}', categoryList);
  } else {
    prompt = prompt.replaceAll(
        '{{MEAL_CATEGORIES}}',
        '- Appetizer\n- Main Course\n- Dessert\n- Soup\n- Salad\n- Snack\n- Beverage\n- Side Dish',
    );
  }

  // The base prompt (above, from Settings) is written for a single image —
  // it opens with "Analysiere dieses Rezeptbild" and, more importantly,
  // closes with "Extrahiere nun alle sichtbaren Informationen aus dem Bild"
  // (singular "the image"). A prefix alone got diluted by that closing
  // line and the model kept anchoring on one photo, silently dropping a
  // continuation page's content. Appending this note AFTER the base
  // prompt instead makes it the last instruction the model reads before
  // the images themselves, so it overrides the singular framing rather
  // than competing with it.
  // Immer deutsch wie der Prompt selbst; das Rezept kommt ohnehin auf Deutsch (scanSpracheRegel, Tech-Check F23).
  const multiPageNote =
    '\n\nWICHTIGER HINWEIS ZU DEN BILDERN: Die obigen Anweisungen sprechen von "dem Bild" (Singular) – ' +
      'tatsächlich erhältst du mehrere Fotos, die zusammen SEITEN DESSELBEN Rezepts zeigen, in der Reihenfolge, ' +
      'in der sie angehängt sind (z. B. Zutatenliste auf einem Foto, Zubereitungsschritte auf einem anderen). ' +
      'Betrachte JEDES einzelne angehängte Foto genau und kombiniere die Informationen aus ALLEN Fotos zu ' +
      'EINEM vollständigen Rezept-JSON. Ignoriere KEIN Foto, auch wenn es für sich allein unvollständig wirkt ' +
      '(z. B. nur Zubereitungsschritte ohne eigenen Titel) – solche Fotos ergänzen die Informationen der anderen.';

  // Regel zur Sprache vor dem Hinweis zu den Bildern: Der soll als letzte Anweisung vor den Fotos stehen.
  const parts = [{text: prompt + UEBERSCHRIFTEN_REGEL + ZEITEN_REGEL + scanSpracheRegel(lang) + multiPageNote}];
  for (const {mimeType, base64Data} of imageInputs) {
    parts.push({inline_data: {mime_type: mimeType, data: base64Data}});
  }

  const requestBody = {
    contents: [{parts}],
    generationConfig: {
      maxOutputTokens: 8192,
      responseMimeType: 'application/json',
      responseSchema: RECIPE_EXTRACTION_RESPONSE_SCHEMA,
      thinkingConfig: denkEinstellung('import'),
    },
  };

  const {url, headers: geminiHeaders, modell} = geminiGenerateContentRequest(apiKey, 'import');

  try {
    const response = await fetch(url, {
      method: 'POST',
      headers: geminiHeaders,
      body: JSON.stringify(requestBody),
    });

    if (!response.ok) {
      const errorData = await response.json();
      console.error('Gemini API error (multi-image):', errorData);
      const errorMessage = errorData.error?.message || response.statusText;
      if (response.status === 429) {
        throw new HttpsError(
            'resource-exhausted',
            'Die KI-API ist momentan ausgelastet. Bitte versuche es in einigen Minuten erneut oder nutze Standard-OCR.',
        );
      } else if (response.status === 503 || response.status === 502) {
        throw new HttpsError('unavailable', `Gemini API error: ${errorMessage}`);
      }
      throw new HttpsError('internal', `Gemini API error: ${errorMessage}`);
    }

    const data = await response.json();
    const textResponse = data.candidates?.[0]?.content?.parts?.[0]?.text;
    if (!textResponse) {
      throw new HttpsError('internal', 'No response from Gemini API');
    }

    let jsonText = textResponse.trim();
    const codeBlockMatch = jsonText.match(/```(?:json)?\r?\n([\s\S]*?)\r?\n```/);
    if (codeBlockMatch) {
      jsonText = codeBlockMatch[1].trim();
    } else if (!jsonText.startsWith('{')) {
      const jsonObjectMatch = jsonText.match(/\{[\s\S]*\}/);
      if (jsonObjectMatch) {
        jsonText = jsonObjectMatch[0];
      }
    }

    const recipeData = JSON.parse(jsonText);
    return rezeptAusAntwort(recipeData, textResponse, cuisineTypes, {modell, modellAntwort: antwortendesModell(data)});
  } catch (error) {
    if (error instanceof HttpsError) {
      throw error;
    }
    console.error('Gemini API call error (multi-image):', error);
    if (error.message.includes('quota')) {
      throw new HttpsError('resource-exhausted', 'API quota exceeded. Please try again later.');
    } else if (error.name === 'AbortError' || error.message.includes('timeout')) {
      throw new HttpsError('deadline-exceeded', 'Request timed out. Please try again.');
    } else if (error.code === 'ENOTFOUND' || error.code === 'ECONNREFUSED' ||
               error.message.includes('fetch') || error.message.includes('network')) {
      throw new HttpsError('unavailable', 'Network error. Please check your connection.');
    } else if (error.message.includes('JSON')) {
      throw new HttpsError(
          'invalid-argument',
          'Failed to parse recipe data. The images might not contain a valid recipe.',
      );
    }
    throw new HttpsError('internal', 'Failed to process images with AI: ' + error.message);
  }
}

/**
 * Rebuilds the 'photo' leg of runImportFromSource, server-side equivalent of
 * runPhotoScanImport in src/utils/importRunners.js. Unlike that client path
 * (which calls scanRecipesWithAI's per-image-then-merge approach), multiple
 * photos here go through callGeminiMultiImageAPI as one combined request —
 * see its doc comment for why.
 *
 * @param {{images?: string[], language?: string}} source
 * @param {{apiKey: string}} opts
 * @returns {Promise<Object>}
 */
async function runImportFromPhotoSource(source, {apiKey} = {}) {
  const images = Array.isArray(source && source.images) ? source.images : [];
  const language = ['de', 'en'].includes(source && source.language) ? source.language : 'de';
  if (images.length === 0) {
    const error = new Error('Kein Bild für den Foto-Import vorhanden');
    error.code = 'invalid-argument';
    throw error;
  }
  const imageInputs = images.map((img) => validateImageData(img));
  if (imageInputs.length === 1) {
    return callGeminiAPI(imageInputs[0].base64Data, imageInputs[0].mimeType, language, apiKey);
  }
  return callGeminiMultiImageAPI(imageInputs, language, apiKey);
}

/**
 * Import source leg for user-uploaded Reel videos (see getVideoUploadUrl /
 * processVideoImportUpload in the Hybrid Import Architecture section above).
 * Downloads the video from Storage, transcribes it with Gemini, and combines
 * that transcript with the optional caption text the Shortcut sent along
 * (Instagram's caption often carries exact quantities that aren't spoken
 * aloud in the video, or vice versa — using both together, the way
 * runImportFromInstagram already combines caption + transcription for the
 * scraped leg, catches recipe details either one alone would miss). No
 * Puppeteer/Instagram involved here — the video already sits in our own
 * Storage bucket by the time this runs, and the caption is whatever text the
 * user pasted into the Shortcut, not scraped.
 *
 * @param {{storagePath: string, language?: string, caption?: string, mimeType?: string}} source
 * @param {{apiKey: string}} opts
 * @returns {Promise<Object>} Structured recipe data (same shape as callGeminiAPI)
 */
async function runImportFromVideoSource(source, {apiKey, steps} = {}) {
  const recordStep = (step, ok, detail) => {
    if (Array.isArray(steps)) steps.push({step, ok: Boolean(ok), detail: detail || '', at: Date.now()});
  };

  const storagePath = source && source.storagePath;
  const language = ['de', 'en'].includes(source && source.language) ? source.language : 'de';
  const caption = typeof (source && source.caption) === 'string' ? source.caption.trim() : '';
  const mimeType = (source && source.mimeType) || 'video/mp4';
  if (!storagePath) {
    const error = new Error('Kein Video für den Video-Import vorhanden');
    error.code = 'invalid-argument';
    throw error;
  }

  const bucket = getStorage().bucket();
  const file = bucket.file(storagePath);

  const [metadata] = await file.getMetadata();
  const size = Number(metadata.size) || 0;
  if (size > MAX_REEL_VIDEO_SIZE) {
    // Verständliche Meldung mit Ursache videoZuGross (Paket 4, PR 3)
    const error = fehlerMitUrsache('videoZuGross', 'invalid-argument', {max: MAX_VIDEO_MB_TEXT});
    recordStep('video_downloaded', false, error.message);
    throw error;
  }
  recordStep('video_downloaded', true, `size=${size} bytes`);

  const [videoBuffer] = await file.download();
  const transcribedText = await transcribeVideoWithGemini(videoBuffer, language, apiKey, mimeType);
  recordStep(
      'video_transcription',
      Boolean(transcribedText && transcribedText.trim()),
      transcribedText && transcribedText.trim() ? `transcript length=${transcribedText.length}` : 'transcription returned empty',
  );
  recordStep('caption_provided', Boolean(caption), caption ? `caption length=${caption.length}` : 'no caption provided');

  // callGeminiTextAPI's prompt tells the model it's receiving raw HTML from a
  // social-media page ("bereinige alle HTML-Artefakte...") — true for the web
  // and Instagram legs, but this is a plain transcript with no HTML at all.
  // Label the parts the same way the Instagram leg labels its own segments
  // (the transcript brings its headings along, see transkriptText), so the
  // model doesn't go looking for markup to strip and skip past the actual
  // recipe content, e.g. only pull a title with empty ingredients/steps.
  const parts = [];
  if (caption) {
    parts.push(`Caption:\n${caption}`);
  }
  if (transcribedText) parts.push(transcribedText);

  if (parts.length === 0) {
    const error = fehlerMitUrsache('keinRezept', 'not-found', {}, 'keinRezeptVideo');
    recordStep('content_combined', false, error.message);
    throw error;
  }
  recordStep('content_combined', true, `combined length=${parts.join('\n\n').length}`);

  const result = await callGeminiTextAPI(parts.join('\n\n'), language, apiKey);
  if (istLeeresRezept(result)) {
    // Weder Zutaten noch Schritte: kein Rezept, statt eines leeren Rezepts (wie Tech-Check F31)
    const error = fehlerMitUrsache('keinRezept', 'not-found', {}, 'keinRezeptVideo');
    recordStep('ai_extraction', false, error.message);
    throw error;
  }
  recordStep('ai_extraction', true, 'Gemini-Extraktion erfolgreich');
  return result;
}

/**
 * Internal dispatcher used by recoverStuckImportJobs to redrive a stuck
 * background-import job purely from its persisted importSource — no auth
 * context, no rate limiting, no HttpsError throwing (that belongs to the
 * onCall wrappers above, not the scheduler). Mirrors buildRunFromSource in
 * src/contexts/RecipeImportQueueContext.js.
 *
 * @param {Object} source - Persisted importSource ({type, ...})
 * @param {string} authorId - Owner of the job (used only for logging here)
 * @param {string} jobId - Firestore recipes/{jobId} doc id (used only for logging here)
 * @returns {Promise<Object>} Structured recipe data (same shape as callGeminiAPI)
 */
async function runImportFromSource(source, authorId, jobId) {
  // Jeder Lauf zählt im Import-Protokoll ohne Personenbezug (shared/importProtokoll.js)
  return mitImportProtokoll(protokollArt(source), () => fuehreImportAus(source, authorId, jobId));
}

/**
 * Link und Stufe eines gespeicherten importSource fürs Import-Protokoll; die Stufe gilt, wenn das Ergebnis
 * keine importStufe nennt.
 * @param {Object} source
 * @returns {{link: string, stufe: string}}
 */
function protokollArt(source) {
  const typ = source && source.type;
  const url = source && typeof source.url === 'string' ? source.url : '';
  if (typ === 'universal') {
    const {abrufen, quelle} = zerlegeEingabe({url, text: source.text});
    return {link: abrufen || quelle, stufe: 'sonstige'};
  }
  if (typ === 'photo') return {link: '', stufe: 'foto'};
  if (typ === 'video') return {link: url, stufe: 'video'};
  return {link: url, stufe: 'sonstige'};
}

/** runImportFromSource ohne Protokoll. */
async function fuehreImportAus(gespeichert, authorId, jobId) {
  const apiKey = geminiApiKey.value();
  if (!apiKey) {
    const error = new Error('AI service not configured. Please contact administrator.');
    error.code = 'failed-precondition';
    throw error;
  }

  console.log(`recoverStuckImportJobs: running job=${jobId} author=${authorId} type=${gespeichert && gespeichert.type}`);
  const source = await mitFotos(gespeichert, {jobId, userId: authorId});

  switch (source && source.type) {
    case 'web':
      return runImportFromWebSource(source, {apiKey});
    case 'universal':
      return runImportFromUniversalSource(source, {apiKey});
    case 'photo':
      return runImportFromPhotoSource(source, {apiKey});
    case 'video':
      return runImportFromVideoSource(source, {apiKey});
    default: {
      const error = new Error(`Unbekannter importSource-Typ: ${source && source.type}`);
      error.code = 'invalid-argument';
      throw error;
    }
  }
}

module.exports = {sendImportStatusPush, finalizeImportJobBackground, failImportJobBackground, scanImagesWithGemini, mergeUniversalAiResultsServer, runImportFromWebSource, runImportFromUniversalSource, callGeminiMultiImageAPI, runImportFromPhotoSource, runImportFromVideoSource, runImportFromSource};
