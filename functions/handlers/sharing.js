/**
 * sharing: aus index.js ausgelagert (Tech-Check F2).
 */

const {onCall, onRequest, HttpsError} = require('firebase-functions/v2/https');
const {getFirestore} = require('firebase-admin/firestore');
const {getStorage} = require('firebase-admin/storage');
const {getMessaging} = require('firebase-admin/messaging');
const crypto = require('crypto');
const {isVisibleToUser} = require('../fuerDichEntdecktRotation');
const {authorizeListPush} = require('../listPushGuard');
const {ALLOWED_ORIGINS, escapeHtml} = require('../shared/common');
const {jsonImScript} = require('../shared/jsonImScript');
const {istClaudeLeseabruf, rezeptLesefassungHtml} = require('../rezeptLesefassung');
const {rezeptFuerAusgabe} = require('../shared/rezeptAusgabe');
const {speichereVorschaubild, verkleinere} = require('../shared/vorschaubilder');
const {
  eigenesHauptbild,
  kategorieBildDesRezepts,
  kategorieBilderFuerAusgabe,
} = require('../shared/kategorieBilder');

/**
 * Recursively resolves an ingredient string that may contain a #recipe:... link.
 * Returns an array of plain ingredient strings (no recipe links).
 * @param {object} db - Firestore instance
 * @param {string} ingText - Ingredient text, possibly a recipe link
 * @param {Set} visited - Set of already-visited recipe IDs (prevents infinite recursion)
 * @return {Promise<string[]>}
 */
const resolveIngredientText = async (db, ingText, visited) => {
  const match = ingText.match(/^[^#]*#recipe:([^:]+):/);
  if (!match) return [ingText];
  const recipeId = match[1];
  if (visited.has(recipeId)) return [];
  visited.add(recipeId);
  const doc = await db.collection('recipes').doc(recipeId).get();
  if (!doc.exists) return [];
  const linkedData = doc.data();
  const result = [];
  for (const ing of (linkedData.ingredients || [])) {
    const text = typeof ing === 'string' ? ing : ing.text;
    if (ing && typeof ing === 'object' && ing.type === 'heading') continue;
    const resolved = await resolveIngredientText(db, text, visited);
    result.push(...resolved);
  }
  return result;
};

/**
 * Resolves a raw ingredients array (strings and objects) into a flat array of
 * plain ingredient strings, expanding any #recipe:... links recursively.
 * @param {object} db - Firestore instance
 * @param {Array} rawIngredients
 * @return {Promise<string[]>}
 */
const resolveIngredients = async (db, rawIngredients) => {
  const result = [];
  for (const ing of rawIngredients) {
    if (typeof ing === 'object' && ing !== null && ing.type === 'heading') continue;
    const text = typeof ing === 'string' ? ing : ing.text;
    const resolved = await resolveIngredientText(db, text, new Set());
    result.push(...resolved);
  }
  return result;
};

// A single parenthetical group, e.g. "(Type 405)" in "200 g Mehl (Type 405)".
const PARENTHETICAL_REGEX = /\(([^()]*)\)/g;

/**
 * Moves everything in parentheses out of the ingredient name and appends it as
 * a comma-separated suffix: "200 g Mehl (Type 405)" -> "200 g Mehl, Type 405".
 * Bring! parses that suffix into its "Menge/Beschreibung" field, whereas a
 * parenthesis left in place becomes part of the item name.
 * The client already does this (and additionally strips the configured
 * adjectives/ignored terms) before POSTing an Einkaufsliste; this covers the
 * fallback paths that render a recipe's or menu's ingredients directly. Lines
 * without parentheses are returned unchanged, so running it twice is a no-op.
 * @param {string} ingredient
 * @return {string}
 */
const moveParentheticalsToSpec = (ingredient) => {
  const str = String(ingredient);
  // Cheap guard so lines without parentheses keep their exact spacing.
  if (!str.includes('(')) return str;

  const specs = [];
  const base = str
      .replace(PARENTHETICAL_REGEX, (_match, content) => {
        const trimmed = content.trim();
        if (trimmed) specs.push(trimmed);
        return ' ';
      })
      // Removing a group can leave double spaces or a space before punctuation
      // ("Zwiebel (klein), gewürfelt" -> "Zwiebel , gewürfelt").
      .replace(/\s+/g, ' ')
      .replace(/\s+([,.;:])/g, '$1')
      .trim();

  // A line that is nothing but a parenthetical has no name left to keep.
  if (!base) return str;
  return specs.length > 0 ? `${base}, ${specs.join(', ')}` : base;
};

/**
 * Helper to build and send the Bring!-compatible HTML response.
 * Ingredient lines are normalized with moveParentheticalsToSpec first.
 * @param {object} res - Express response object
 * @param {string} title
 * @param {string[]} rawIngredients
 */
const sendBringHtml = (res, title, rawIngredients) => {
  const recipeIngredients = rawIngredients.map(moveParentheticalsToSpec);
  const escape = (s) => String(s)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;');

  const jsonLd = jsonImScript({
    '@context': 'https://schema.org',
    '@type': 'Recipe',
    'name': title,
    'recipeIngredient': recipeIngredients,
  });

  const escapedTitle = escape(title);
  const liItems = recipeIngredients.map((i) => `<li>${escape(i)}</li>`).join('');

  const html = `<!DOCTYPE html>
<html lang="de">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${escapedTitle}</title>
<script type="application/ld+json">${jsonLd}</script>
</head>
<body>
<h1>${escapedTitle}</h1>
<ul>${liItems}</ul>
</body>
</html>`;

  res.set('Cache-Control', 'no-store');
  res.status(200).send(html);
};

/**
 * Grenzen einer Übergabe an Bring!, weit über dem, was vorkommt: Am 30.12.2026 hatte das längste von 297 Rezepten
 * 26 Zutaten und die längste Zutat 86 Zeichen, ein Menü aus zwölf solchen Rezepten käme auf gut 300 Zeilen. Zusammen
 * bleiben sie unter dem Limit eines Firestore-Dokuments (1 MiB, höchstens drei Byte je Zeichen).
 */
const MAX_BRING_ZEILEN = 500;
const MAX_BRING_ZEICHEN = 500;

/**
 * Prüft die Zeilen einer Übergabe. Leere entfallen, eine Liste ohne Zeilen ist erlaubt (alles schon abgehakt).
 * @param {Array} items - aus dem Aufruf, ungeprüft
 * @return {string[]|null} null, wenn etwas kein Text, zu lang oder zu viel ist
 */
function bringZeilen(items) {
  if (items.length > MAX_BRING_ZEILEN) return null;
  if (!items.every((zeile) => typeof zeile === 'string' && zeile.length <= MAX_BRING_ZEICHEN)) return null;
  return items.filter((zeile) => zeile.trim());
}

/**
 * Ob es das gibt, wozu eine Übergabe gehört: ein Rezept oder Menü mit diesem Freigabe-Link oder ein Event. Events haben
 * keinen Link; an seiner Stelle steht ihre ID, und mit `eventOwnerId` sagt die App, wem das Event gehört.
 * @param {object} db - Firestore-Instanz
 * @param {*} shareId - ungeprüft
 * @param {*} [eventOwnerId] - ungeprüft
 * @return {Promise<boolean>}
 */
async function gibtEsBringQuelle(db, shareId, eventOwnerId) {
  if (eventOwnerId !== undefined) {
    if (!isValidLinkedRecipeId(eventOwnerId) || !isValidLinkedRecipeId(shareId)) return false;
    const event = await db.collection('users').doc(eventOwnerId).collection('events').doc(shareId).get();
    return event.exists;
  }
  if (typeof shareId !== 'string' || !SHARE_ID_REGEX.test(shareId)) return false;
  // select() ohne Felder liest nur, ob es das Dokument gibt. Beides zugleich, denn auf dem Handy öffnet sich Bring! nur,
  // wenn die Antwort kurz nach dem Tippen da ist (siehe ShoppingListModal.js).
  const treffer = await Promise.all(['recipes', 'menus'].map((sammlung) => (
    db.collection(sammlung).where('shareId', '==', shareId).limit(1).select().get()
  )));
  return treffer.some((snapshot) => !snapshot.empty);
}

/**
 * HTTP function to serve Schema.org Recipe HTML for Bring! deeplink integration.
 * Accepts ?shareId=<id> and returns an HTML page with structured Recipe JSON-LD
 * so the Bring! shopping list app can parse the ingredients.
 *
 * POST with { shareId, items } (for an event also { eventOwnerId }): saves items to Firestore and
 *   returns { exportId }. 400 if the items are out of bounds (bringZeilen) or nothing with this
 *   shareId exists (gibtEsBringQuelle). No login: visitors of a share link use Bring! too.
 * GET with ?shareId=<id>&exportId=<id>: loads items from Firestore and renders HTML.
 * GET with ?shareId=<id> only: falls back to loading all ingredients from the recipe.
 */
const BRING_EXPORT_TTL_MS = 10 * 60 * 1000; // 10 minutes

exports.bringRecipeExport = onRequest(
    {maxInstances: 10, region: 'us-central1', invoker: 'public'},
    async (req, res) => {
      const origin = req.headers.origin;
      const hasOrigin = typeof origin === 'string' && origin.length > 0;
      const isAllowedOrigin = hasOrigin && ALLOWED_ORIGINS.includes(origin);

      // Handle CORS preflight
      if (req.method === 'OPTIONS') {
        res.set('Vary', 'Origin');
        res.set('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
        res.set('Access-Control-Allow-Headers', 'Content-Type');
        if (!hasOrigin) {
          res.status(204).send('');
          return;
        }
        if (hasOrigin && !isAllowedOrigin) {
          res.status(403).send('Forbidden origin');
          return;
        }
        res.set('Access-Control-Allow-Origin', origin);
        res.status(204).send('');
        return;
      }

      if (hasOrigin) {
        if (!isAllowedOrigin) {
          res.status(403).send('Forbidden origin');
          return;
        }
        res.set('Vary', 'Origin');
        res.set('Access-Control-Allow-Origin', origin);
      }

      // Handle POST: save pre-resolved items to Firestore, return exportId.
      if (req.method === 'POST') {
        // req.body may be empty when proxied through Firebase Hosting rewrite –
        // fall back to parsing req.rawBody (Buffer) if necessary.
        let parsedBody = req.body;
        if (!parsedBody || (typeof parsedBody === 'object' && Object.keys(parsedBody).length === 0)) {
          try {
            const raw = req.rawBody;
            if (raw) {
              parsedBody = JSON.parse(raw.toString('utf8'));
            }
          } catch (e) {
            console.error('Failed to parse rawBody:', e);
          }
        }
        const {shareId, eventOwnerId, items} = parsedBody || {};
        if (!shareId || !Array.isArray(items)) {
          res.status(400).send('Missing shareId or items');
          return;
        }
        const zeilen = bringZeilen(items);
        if (!zeilen) {
          res.status(400).send('Invalid items');
          return;
        }
        try {
          const db = getFirestore();
          if (!await gibtEsBringQuelle(db, shareId, eventOwnerId)) {
            res.status(400).send('Unknown shareId');
            return;
          }
          const exportRef = db.collection('bringExports').doc();
          await exportRef.set({
            shareId,
            items: zeilen,
            expiresAt: Date.now() + BRING_EXPORT_TTL_MS,
          });
          res.status(200).json({exportId: exportRef.id});
        } catch (error) {
          console.error('bringRecipeExport POST error:', error);
          res.status(500).send('Internal server error');
        }
        return;
      }

      const shareId = req.query.shareId;
      if (!shareId) {
        res.status(400).send('Missing shareId parameter');
        return;
      }

      // If exportId is provided, load pre-resolved items from Firestore.
      if (req.query.exportId) {
        try {
          const db = getFirestore();
          const exportDoc = await db.collection('bringExports')
              .doc(req.query.exportId).get();
          if (!exportDoc.exists) {
            res.status(404).send('Export not found or expired');
            return;
          }
          const exportData = exportDoc.data();
          if (exportData.expiresAt < Date.now()) {
            res.status(410).send('Export expired');
            return;
          }
          if (exportData.shareId !== shareId) {
            res.status(403).send('Forbidden');
            return;
          }
          let title = 'Rezept';
          const recipeSnap = await db.collection('recipes')
              .where('shareId', '==', shareId).limit(1).get();
          if (!recipeSnap.empty) {
            title = recipeSnap.docs[0].data().title || title;
          } else {
            const menuSnap = await db.collection('menus')
                .where('shareId', '==', shareId).limit(1).get();
            if (!menuSnap.empty) {
              title = menuSnap.docs[0].data().name || title;
            }
          }
          sendBringHtml(res, title, exportData.items.map(String));
        } catch (error) {
          console.error('bringRecipeExport error (exportId path):', error);
          res.status(500).send('Internal server error');
        }
        return;
      }

      try {
        const db = getFirestore();
        const recipesRef = db.collection('recipes');
        const snapshot = await recipesRef
            .where('shareId', '==', shareId)
            .limit(1)
            .get();

        if (snapshot.empty) {
          // No recipe found – try the menus collection
          const menusRef = db.collection('menus');
          const menuSnapshot = await menusRef
              .where('shareId', '==', shareId)
              .limit(1)
              .get();

          if (menuSnapshot.empty) {
            res.status(404).send('Recipe not found');
            return;
          }

          const menu = menuSnapshot.docs[0].data();
          const title = menu.name || 'Menü';

          // Collect all unique recipe IDs from sections (new) or recipeIds (legacy)
          let recipeIds = [];
          if (menu.sections && Array.isArray(menu.sections)) {
            const idSet = new Set();
            for (const section of menu.sections) {
              if (Array.isArray(section.recipeIds)) {
                for (const id of section.recipeIds) {
                  idSet.add(id);
                }
              }
            }
            recipeIds = Array.from(idSet);
          } else if (Array.isArray(menu.recipeIds)) {
            recipeIds = [...new Set(menu.recipeIds)];
          }

          // Load all referenced recipes, resolve recipe links, and combine ingredients
          const recipeIngredients = [];
          for (const recipeId of recipeIds) {
            const recipeDoc = await db.collection('recipes').doc(recipeId).get();
            if (!recipeDoc.exists) continue;
            const recipeData = recipeDoc.data();
            const resolved = await resolveIngredients(db, recipeData.ingredients || []);
            recipeIngredients.push(...resolved);
          }

          sendBringHtml(res, title, recipeIngredients);
          return;
        }

        const recipe = snapshot.docs[0].data();
        const title = recipe.title || 'Rezept';
        const recipeIngredients = await resolveIngredients(db, recipe.ingredients || []);

        sendBringHtml(res, title, recipeIngredients);
      } catch (error) {
        console.error('bringRecipeExport error:', error);
        res.status(500).send('Internal server error');
      }
    },
);

/**
 * Regular expression that matches known social media crawler User-Agent strings.
 * Used by shareRecipe to decide whether to serve OG meta-tag HTML or redirect.
 */
const CRAWLER_UA_REGEX =
  /bot|crawler|spider|crawling|facebookexternalhit|whatsapp|twitterbot|telegrambot|linkedinbot|slackbot|discordbot|pinterest/i;

/**
 * Allowed UUID v4 pattern for shareId values stored by crypto.randomUUID().
 * Rejects any shareId that doesn't look like a UUID, preventing path traversal
 * and other injection attempts before the value reaches Firestore or HTML output.
 */
const SHARE_ID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

const MAX_SHARED_RECIPE_IDS = 100;

/** Fallback OG image URL used when no recipe thumbnail and no custom app logo exist. */
const STATIC_FALLBACK_LOGO_URL = 'https://broubook.web.app/logo512.png';

/**
 * Decode a recipe reference from ingredient text.
 * Format: [quantity] #recipe:{recipeId}:{recipeName}
 * Returns null if text is not a recipe link.
 */
function decodeRecipeLink(ingredient) {
  if (!ingredient || typeof ingredient !== 'string') {
    return null;
  }
  const match = ingredient.match(/^([^#]*?)\s*#recipe:([^:]+):(.+)$/);
  if (match) {
    const quantityPrefix = match[1].trim();
    return {
      // Wie im Client (src/utils/recipeLinks.js): Dokument-IDs enthalten nie
      // Leerzeichen, ein versehentlich gespeichertes gehört nicht zur ID.
      recipeId: match[2].replace(/\s+/g, ''),
      recipeName: match[3],
      quantityPrefix: quantityPrefix || null,
    };
  }
  return null;
}

/**
 * Generates an HTML page with dynamic Open Graph meta-tags for a recipe.
 * Regular browsers are redirected immediately to the React app via meta-refresh
 * and a script tag. Social media crawlers read the meta-tags and stop.
 *
 * @param {Object} recipe - Firestore recipe data
 * @param {string} shareId - The share identifier (validated UUID)
 * @param {string} functionUrl - Canonical URL of this page (used for og:url)
 * @param {string} defaultLogoUrl - Fallback image URL when the recipe has no thumbnail
 * @return {string} Full HTML document
 */
function generateRecipeShareHtml(recipe, shareId, functionUrl, defaultLogoUrl = STATIC_FALLBACK_LOGO_URL) {
  const title = escapeHtml(recipe.title || 'Rezept');
  const description = escapeHtml(
      recipe.description ||
      (Array.isArray(recipe.ingredients) && recipe.ingredients.length > 0
        ? recipe.ingredients.slice(0, 5).map((i) => {
            const text = typeof i === 'object' && i !== null && i.text ? i.text : String(i);
            const recipeLink = decodeRecipeLink(text);
            if (recipeLink) {
              return recipeLink.quantityPrefix
                ? `${recipeLink.quantityPrefix} ${recipeLink.recipeName}`
                : recipeLink.recipeName;
            }
            return text;
          }).join(', ')
        : 'Ein leckeres Rezept aus brouBook'),
  );

  // ALWAYS use thumbnail for sharing - never send original image
  // Only use thumbnail if it's a valid HTTP(S) URL, not Base64
  const rawImage = recipe.imageThumbnail &&
                   (recipe.imageThumbnail.startsWith('http://') ||
                    recipe.imageThumbnail.startsWith('https://'))
                   ? recipe.imageThumbnail
                   : '';

  const imageUrl = escapeHtml(
      rawImage || defaultLogoUrl,
  );
  const canonicalUrl = escapeHtml(functionUrl);
  // Derive the app base URL from the canonical function URL so the redirect
  // always targets the same Firebase Hosting domain that served the share link.
  // e.g. https://project.web.app/share/<id> → https://project.web.app/
  const parsedUrl = new URL(functionUrl);
  const appBaseUrl = `${parsedUrl.protocol}//${parsedUrl.host}/`;
  // shareId is a validated UUID so it is safe to interpolate directly.
  const appUrl = `${appBaseUrl}#share/${shareId}`;

  return `<!DOCTYPE html>
<html lang="de">
<head>
  <meta charset="utf-8">
  <meta property="og:type" content="article">
  <meta property="og:url" content="${canonicalUrl}">
  <meta property="og:title" content="${title}">
  <meta property="og:description" content="${description}">
  <meta property="og:image" content="${imageUrl}">
  <meta property="og:image:width" content="1200">
  <meta property="og:image:height" content="630">
  <meta name="twitter:card" content="summary_large_image">
  <meta name="twitter:title" content="${title}">
  <meta name="twitter:description" content="${description}">
  <meta name="twitter:image" content="${imageUrl}">
  <meta http-equiv="refresh" content="0;url=${escapeHtml(appUrl)}">
  <title>${title} - brouBook</title>
</head>
<body>
  <p>Wird weitergeleitet&#8230;</p>
  <script>window.location.href = ${jsonImScript(appUrl)};</script>
</body>
</html>`;
}

/**
 * Vorschaubild (1200 x 630, JPEG) aus einem Bild: Base64-Daten-URL oder Storage-URL.
 * @param {string} bild - Daten- oder Storage-URL
 * @return {Promise<Buffer|null>} null bei einem anderen Format
 */
async function vorschaubildAusBild(bild) {
  let imageBuffer = null;
  if (bild.startsWith('data:image/')) {
    // Base64 image → convert to buffer
    const matches = bild.match(/^data:image\/\w+;base64,(.+)$/s);
    if (matches) imageBuffer = Buffer.from(matches[1], 'base64');
  } else if (
    bild.startsWith('https://firebasestorage.googleapis.com/') ||
    bild.startsWith('https://storage.googleapis.com/')
  ) {
    // Storage URL → download
    const response = await fetch(bild);
    if (!response.ok) {
      throw new Error(`shareRecipe: failed to fetch image (${response.status})`);
    }
    imageBuffer = Buffer.from(await response.arrayBuffer());
  }
  return imageBuffer && verkleinere(imageBuffer, {width: 1200, height: 630, quality: 80});
}

/**
 * Vorschaubild für ein Rezept ohne eigenes Bild: aus seinem Kategoriebild (Tech-Check
 * P34, PR 2a). Es wird nicht im Rezept gespeichert, sondern je Kategoriebild einmal in
 * Storage abgelegt; der Pfad enthält einen Hash des Bilds, ein geändertes Kategoriebild
 * bekommt ein neues Vorschaubild. Öffentlich wird nur dieses verkleinerte Bild, nicht
 * die Sammlung categoryImages.
 * @param {object} db - Firestore-Instanz
 * @param {object} recipe - Rezeptdaten
 * @return {Promise<string|null>} öffentliche URL oder null ohne Kategoriebild
 */
async function kategorieVorschaubildUrl(db, recipe) {
  const kategorieBild = await kategorieBildDesRezepts(db, recipe);
  if (!kategorieBild) return null;
  const hash = crypto.createHash('sha256').update(kategorieBild.image).digest('hex').slice(0, 16);
  const fileName = `thumbnails/kategorie_${kategorieBild.id}_${hash}.jpg`;
  const bucket = getStorage().bucket();
  const [vorhanden] = await bucket.file(fileName).exists();
  if (vorhanden) return `https://storage.googleapis.com/${bucket.name}/${fileName}`;
  const buffer = await vorschaubildAusBild(kategorieBild.image);
  return buffer ? speichereVorschaubild(fileName, buffer) : null;
}

/**
 * HTTPS function that serves dynamic Open Graph meta-tags for recipe share links.
 *
 * - Social media crawlers (Facebook, WhatsApp, Twitter, etc.) receive an HTML
 *   page with og:title, og:description, og:image and og:url populated from the
 *   shared recipe's Firestore document.
 * - Claude (User-Agent "Claude-User", a fetch a user asked for in a chat) gets
 *   the whole recipe as plain HTML (rezeptLesefassung.js): it runs no
 *   JavaScript and would only see the empty app shell behind the redirect.
 *   Same content the share link already shows a guest; not cached.
 * - Regular browsers are redirected immediately to the React app.
 *
 * Firebase Hosting rewrites /share/** to this function, giving share URLs of
 * the form: https://<project>.web.app/share/<shareId>
 */
exports.shareRecipe = onRequest(
    {cors: false, region: 'us-central1', invoker: 'public'},
    async (req, res) => {
      // Extract shareId from the URL path (/share/<shareId>) or query string.
      const pathParts = req.path.replace(/^\/+/, '').split('/');
      const shareId = (
        pathParts[pathParts.length - 1] ||
        req.query.id ||
        ''
      ).trim();

      // Validate that shareId matches the UUID v4 format used by crypto.randomUUID().
      if (!shareId || !SHARE_ID_REGEX.test(shareId)) {
        res.status(400).send('Invalid or missing share ID');
        return;
      }

      const userAgent = req.get('user-agent') || '';
      const claudeLeseabruf = istClaudeLeseabruf(userAgent);
      const isCrawler = !claudeLeseabruf && CRAWLER_UA_REGEX.test(userAgent);

      const canonicalUrl = `${req.protocol}://${req.hostname}/share/${shareId}`;

      if (!isCrawler && !claudeLeseabruf) {
        res.set('Cache-Control', 'no-store, no-cache, must-revalidate');
        res.redirect(302, `${req.protocol}://${req.hostname}/#share/${shareId}`);
        return;
      }

      try {
        const db = getFirestore();
        const snapshot = await db
            .collection('recipes')
            .where('shareId', '==', shareId)
            .limit(1)
            .get();

        if (snapshot.empty) {
          res.status(404).send('Rezept nicht gefunden');
          return;
        }

        const recipeDoc = snapshot.docs[0];
        const recipe = recipeDoc.data();

        if (claudeLeseabruf) {
          const geteilt = {id: recipeDoc.id, ...recipe};
          let verlinkteRezepte = [];
          try {
            verlinkteRezepte = await loadSharedLinkedRecipes(db, geteilt);
          } catch (linkErr) {
            // Ohne die verlinkten Rezepte ist das geteilte Rezept trotzdem lesbar.
            console.warn('shareRecipe: linked recipes for reader failed:', linkErr);
          }
          // Nie zwischenspeichern: sonst bekäme ein Browser unter derselben Adresse
          // diese Fassung statt der Weiterleitung, und eine zurückgenommene Freigabe
          // bliebe abrufbar.
          res.set('Cache-Control', 'private, no-store');
          res.set('X-Robots-Tag', 'noindex, nofollow');
          res.status(200).set('Content-Type', 'text/html; charset=utf-8')
              .send(rezeptLesefassungHtml(geteilt, {canonicalUrl, verlinkteRezepte}));
          return;
        }

        // Lazy thumbnail generation: if no thumbnail exists, or if it's Base64
        // (which doesn't work in Open Graph meta-tags for WhatsApp/Facebook),
        // generate a new thumbnail and upload it to Firebase Storage as a
        // public URL.
        const needsThumbnailGeneration =
          !recipe.imageThumbnail ||
          recipe.imageThumbnail.startsWith('data:image/');
        // Eigenes Hauptbild (Standardbild von images, sonst image; Tech-Check P34)
        const eigenesBild = eigenesHauptbild(recipe);
        // Vorschaubild für diese Antwort; ohne eigenes Bild das des Kategoriebilds,
        // das nicht im Rezept gespeichert wird (PR 2a)
        let vorschauRezept = recipe;

        if (needsThumbnailGeneration && eigenesBild) {
          try {
            const thumbnailBuffer = await vorschaubildAusBild(eigenesBild);

            // Upload thumbnail to Firebase Storage and get public URL
            if (thumbnailBuffer) {
              const fileName =
                `thumbnails/${recipeDoc.id}_${crypto.randomUUID()}.jpg`;
              const publicUrl = await speichereVorschaubild(fileName, thumbnailBuffer);

              // Save the public URL to Firestore
              await recipeDoc.ref.update({imageThumbnail: publicUrl});
              recipe.imageThumbnail = publicUrl;

              console.log(
                  `Generated thumbnail for recipe ${recipeDoc.id}: ${publicUrl}`);
            }
          } catch (thumbErr) {
            console.warn('shareRecipe: thumbnail generation failed:', thumbErr);
          }
        } else if (needsThumbnailGeneration) {
          try {
            const kategorieVorschau = await kategorieVorschaubildUrl(db, recipe);
            if (kategorieVorschau) vorschauRezept = {...recipe, imageThumbnail: kategorieVorschau};
          } catch (thumbErr) {
            console.warn('shareRecipe: category thumbnail failed:', thumbErr);
          }
        }

        // Load the custom app logo URL from settings (uploaded via the Settings UI).
        // Fall back to the static logo if no custom logo has been configured.
        let defaultLogoUrl = STATIC_FALLBACK_LOGO_URL;
        try {
          const settingsDoc = await db.doc('settings/app').get();
          const settingsData = settingsDoc.data();
          if (settingsData?.appLogoImageUrl) {
            defaultLogoUrl = settingsData.appLogoImageUrl;
          }
        } catch (settingsErr) {
          console.warn('shareRecipe: failed to load settings for logo fallback:', settingsErr);
        }

        const html = generateRecipeShareHtml(vorschauRezept, shareId, canonicalUrl, defaultLogoUrl);
        res.status(200).set('Content-Type', 'text/html; charset=utf-8').send(html);
      } catch (error) {
        console.error('shareRecipe: error loading recipe:', error);
        res.status(500).send('Fehler beim Laden des Rezepts');
      }
    },
);

/**
 * Antwort einer Freigabe-Function mit den Kategoriebildern der Rezepte ohne eigenes Bild
 * (Tech-Check P34, PR 2a): Besucher ohne Anmeldung dürfen categoryImages nicht lesen.
 * Jedes Bild einmal; ohne Bedarf bleibt die Antwort wie bisher.
 * @param {object} antwort - {recipe} oder {recipes}
 * @param {Array} kategorieBilder - aus kategorieBilderFuerAusgabe
 * @return {object}
 */
function mitKategorieBildern(antwort, kategorieBilder) {
  return kategorieBilder.length > 0 ? {...antwort, kategorieBilder} : antwort;
}

/**
 * Validate shareId format for public share endpoints.
 * @param {string} shareId - Share UUID to validate
 * @throws {HttpsError} Throws invalid-argument when shareId is missing/invalid
 */
function assertValidShareId(shareId) {
  if (!shareId || !SHARE_ID_REGEX.test(shareId)) {
    throw new HttpsError('invalid-argument', 'Ungültige shareId');
  }
}

/**
 * Collect all recipe IDs referenced by a menu (sections + legacy recipeIds).
 * @param {Object} menuData - Menu document data
 * @return {Set<string>} Unique recipe IDs referenced by the menu
 */
function collectRecipeIdsFromMenu(menuData) {
  const recipeIds = new Set();

  if (Array.isArray(menuData?.sections)) {
    menuData.sections.forEach((section) => {
      if (Array.isArray(section?.recipeIds)) {
        section.recipeIds.forEach((recipeId) => {
          if (typeof recipeId === 'string' && recipeId.trim()) {
            recipeIds.add(recipeId.trim());
          }
        });
      }
    });
  }

  if (Array.isArray(menuData?.recipeIds)) {
    menuData.recipeIds.forEach((recipeId) => {
      if (typeof recipeId === 'string' && recipeId.trim()) {
        recipeIds.add(recipeId.trim());
      }
    });
  }

  return recipeIds;
}

exports.getSharedRecipeByShareId = onCall(
    {region: 'us-central1', cors: ALLOWED_ORIGINS, invoker: 'public'},
    async (request) => {
      const shareId = typeof request.data?.shareId === 'string' ?
        request.data.shareId.trim() : '';
      assertValidShareId(shareId);

      const snapshot = await getFirestore()
          .collection('recipes')
          .where('shareId', '==', shareId)
          .limit(1)
          .get();

      if (snapshot.empty) {
        throw new HttpsError('not-found', 'Rezept nicht gefunden');
      }

      const recipeDoc = snapshot.docs[0];
      const recipe = {id: recipeDoc.id, ...recipeDoc.data()};
      return mitKategorieBildern(
          {recipe: rezeptFuerAusgabe(recipe)},
          await kategorieBilderFuerAusgabe(getFirestore(), [recipe]),
      );
    },
);

exports.getSharedMenuByShareId = onCall(
    {region: 'us-central1', cors: ALLOWED_ORIGINS, invoker: 'public'},
    async (request) => {
      const shareId = typeof request.data?.shareId === 'string' ?
        request.data.shareId.trim() : '';
      assertValidShareId(shareId);

      const snapshot = await getFirestore()
          .collection('menus')
          .where('shareId', '==', shareId)
          .limit(1)
          .get();

      if (snapshot.empty) {
        throw new HttpsError('not-found', 'Menü nicht gefunden');
      }

      const menuDoc = snapshot.docs[0];
      // Wer den Link öffnet, sieht die Uhrzeiten der Gänge, nicht den Ablauf in der Küche (Abendplaner Paket 10).
      const {ablauf: _ablauf, ablaufHaken: _ablaufHaken, ...menu} = menuDoc.data();
      return {menu: {id: menuDoc.id, ...menu}};
    },
);

exports.getSharedRecipesByIds = onCall(
    {region: 'us-central1', cors: ALLOWED_ORIGINS, invoker: 'public'},
    async (request) => {
      const shareId = typeof request.data?.shareId === 'string' ?
        request.data.shareId.trim() : '';
      assertValidShareId(shareId);

      const requestedRecipeIds = request.data?.recipeIds;
      if (!Array.isArray(requestedRecipeIds)) {
        throw new HttpsError('invalid-argument', 'recipeIds muss ein Array sein');
      }

      if (requestedRecipeIds.length > MAX_SHARED_RECIPE_IDS) {
        throw new HttpsError(
            'invalid-argument',
            `Maximal ${MAX_SHARED_RECIPE_IDS} recipeIds erlaubt`,
        );
      }

      const invalidRecipeId = requestedRecipeIds.find(
          (recipeId) => typeof recipeId !== 'string' || !recipeId.trim(),
      );
      if (invalidRecipeId !== undefined) {
        throw new HttpsError(
            'invalid-argument',
            'recipeIds muss ein Array aus nicht-leeren Strings sein',
        );
      }

      const uniqueRequestedRecipeIds = [...new Set(
          requestedRecipeIds.map((recipeId) => recipeId.trim()),
      )];
      if (uniqueRequestedRecipeIds.length === 0) {
        return {recipes: []};
      }

      const db = getFirestore();
      const menuSnapshot = await db
          .collection('menus')
          .where('shareId', '==', shareId)
          .limit(1)
          .get();
      if (menuSnapshot.empty) {
        throw new HttpsError('not-found', 'Menü nicht gefunden');
      }

      const allowedRecipeIds = collectRecipeIdsFromMenu(menuSnapshot.docs[0].data());
      const authorizedRecipeIds = uniqueRequestedRecipeIds.filter(
          (recipeId) => allowedRecipeIds.has(recipeId),
      );
      if (authorizedRecipeIds.length === 0) {
        return {recipes: []};
      }

      const recipeSnaps = await Promise.all(
          authorizedRecipeIds.map((recipeId) => db.collection('recipes').doc(recipeId).get()),
      );
      const recipes = recipeSnaps
          .filter((snap) => snap.exists)
          .map((snap) => ({id: snap.id, ...snap.data()}));

      return mitKategorieBildern(
          {recipes: recipes.map(rezeptFuerAusgabe)},
          await kategorieBilderFuerAusgabe(db, recipes),
      );
    },
);

/**
 * Höchstens so viele verlinkte Rezepte liest ein Freigabe-Link, alle Stufen
 * zusammen (öffentliche Share-Endpunkte begrenzen ihre Lesezugriffe, Tech-Check F8).
 */
const MAX_SHARED_LINKED_RECIPES = 50;

/** Obergrenze für die Abfrage der öffentlichen Listen (es gibt eine Systemliste). */
const MAX_PUBLIC_GROUPS = 20;

/**
 * Als wer ein Freigabe-Link bei der Sichtbarkeit verlinkter Rezepte zählt
 * (isVisibleToUser): ein Gast ohne eigene Rezepte und ohne Adminrechte.
 */
const SHARE_LINK_VIEWER = {id: 'freigabe-link', isAdmin: false};

/**
 * Ob ein Verlinkungsziel eine Dokument-ID sein kann. Eine kaputte Verlinkung
 * (z. B. mit „/") darf keinen Pfad außerhalb von /recipes lesen.
 * @param {string} id - Rezept-ID aus der Verlinkung
 * @return {boolean}
 */
function isValidLinkedRecipeId(id) {
  return typeof id === 'string' && id.length > 0 && id.length <= 128 &&
    !id.includes('/') && id !== '.' && id !== '..' && !/^__.*__$/.test(id);
}

/**
 * IDs der in den Zutaten verlinkten Rezepte (#recipe:{id}:{name}), in ihrer
 * Reihenfolge und ohne Doppelte. Zwischenüberschriften zählen nicht.
 * @param {Array} ingredients - Zutaten eines Rezepts (Texte oder {type, text})
 * @return {string[]}
 */
function collectLinkedRecipeIds(ingredients) {
  const ids = [];
  (Array.isArray(ingredients) ? ingredients : []).forEach((ing) => {
    if (ing && typeof ing === 'object' && ing.type === 'heading') return;
    const link = decodeRecipeLink(typeof ing === 'string' ? ing : ing?.text);
    if (link && isValidLinkedRecipeId(link.recipeId) && !ids.includes(link.recipeId)) {
      ids.push(link.recipeId);
    }
  });
  return ids;
}

/**
 * Listen, in denen ein Freigabe-Link verlinkte Rezepte sehen darf: alle
 * öffentlichen und, wenn das geteilte Rezept selbst an eine Liste gebunden ist
 * (für Gäste nicht sichtbar), diese Liste. Wer den Link hat, sieht ein Rezept
 * dieser Liste schon; ein verlinktes Rezept derselben Liste gehört dazu.
 * Rezepte anderer Listen bleiben zu, wie in der App für Mitglieder außerhalb
 * der Liste.
 * @param {object} db - Firestore-Instanz
 * @param {Object} sharedRecipe - Das geteilte Rezept (mit id)
 * @return {Promise<Map<string, {type: string, memberIds: string[]}>>}
 */
async function shareLinkGroups(db, sharedRecipe) {
  const publicGroups = await db.collection('groups')
      .where('type', '==', 'public')
      .limit(MAX_PUBLIC_GROUPS)
      .get();
  const groupsById = new Map(
      publicGroups.docs.map((d) => [d.id, {type: 'public', memberIds: []}]),
  );
  if (sharedRecipe.groupId && !isVisibleToUser(sharedRecipe, SHARE_LINK_VIEWER, groupsById)) {
    groupsById.set(sharedRecipe.groupId, {type: 'list', memberIds: [SHARE_LINK_VIEWER.id]});
  }
  return groupsById;
}

/**
 * Verlinkte Rezepte, die ein Freigabe-Link mit öffnet: die in den Zutaten des
 * geteilten Rezepts verlinkten und Stufe für Stufe die in deren Zutaten.
 * Geliefert wird nur, was kein Entwurf ist (Entwürfe sind nicht per Link
 * teilbar, Tech-Check S2), kein laufender Import und öffentlich oder in der
 * Liste des geteilten Rezepts (shareLinkGroups). Was nicht geliefert wird,
 * wird auch nicht weiterverfolgt. Gelesen werden höchstens
 * MAX_SHARED_LINKED_RECIPES Dokumente.
 * @param {object} db - Firestore-Instanz
 * @param {Object} sharedRecipe - Das geteilte Rezept (mit id)
 * @return {Promise<Object[]>} Verlinkte Rezepte mit id, in der gefundenen Reihenfolge
 */
async function loadSharedLinkedRecipes(db, sharedRecipe) {
  const seen = new Set([sharedRecipe.id]);
  let pending = collectLinkedRecipeIds(sharedRecipe.ingredients).filter((id) => !seen.has(id));
  if (pending.length === 0) return [];

  const groupsById = await shareLinkGroups(db, sharedRecipe);
  const linkedRecipes = [];
  let reads = 0;
  while (pending.length > 0 && reads < MAX_SHARED_LINKED_RECIPES) {
    const batch = pending.slice(0, MAX_SHARED_LINKED_RECIPES - reads);
    reads += batch.length;
    batch.forEach((id) => seen.add(id));
    const snaps = await Promise.all(
        batch.map((id) => db.collection('recipes').doc(id).get()),
    );
    const next = [];
    snaps.forEach((snap) => {
      if (!snap.exists) return;
      const recipe = {id: snap.id, ...snap.data()};
      if (recipe.isPrivate || !isVisibleToUser(recipe, SHARE_LINK_VIEWER, groupsById)) return;
      linkedRecipes.push(recipe);
      collectLinkedRecipeIds(recipe.ingredients).forEach((id) => {
        if (!seen.has(id) && !next.includes(id)) next.push(id);
      });
    });
    pending = next;
  }
  return linkedRecipes;
}

/**
 * Cloud Function: verlinkte Rezepte eines geteilten Rezepts (Freigabe-Link,
 * ohne Login).
 *
 * Die Rezeptansicht öffnet ein verlinktes Rezept (Zutat „#recipe:{id}:{name}")
 * nur, wenn sie es vorliegen hat; auf der Freigabe-Seite hat sie nur das
 * geteilte Rezept. Gäste und Abgemeldete lesen /recipes nicht direkt
 * (firestore.rules), deshalb kommen die verlinkten Rezepte von hier. Die
 * shareId ist die einzige Berechtigung; was sie freigibt, regelt
 * loadSharedLinkedRecipes.
 */
exports.getSharedLinkedRecipes = onCall(
    {region: 'us-central1', cors: ALLOWED_ORIGINS, invoker: 'public'},
    async (request) => {
      const shareId = typeof request.data?.shareId === 'string' ?
        request.data.shareId.trim() : '';
      assertValidShareId(shareId);

      const db = getFirestore();
      const snapshot = await db
          .collection('recipes')
          .where('shareId', '==', shareId)
          .limit(1)
          .get();
      if (snapshot.empty) {
        throw new HttpsError('not-found', 'Rezept nicht gefunden');
      }

      const recipeDoc = snapshot.docs[0];
      const recipes = await loadSharedLinkedRecipes(db, {id: recipeDoc.id, ...recipeDoc.data()});
      return mitKategorieBildern(
          {recipes: recipes.map(rezeptFuerAusgabe)},
          await kategorieBilderFuerAusgabe(db, recipes),
      );
    },
);

/**
 * Kategorien, die die Weinbegleitung als Wein liest: Wein mit und ohne Farbe
 * und Sekt (src/utils/drinkCategories.js, src/utils/weinbegleitung/getraenkStil.js).
 */
const WEIN_KATEGORIEN = new Set(['wein', 'wein_weisswein', 'wein_rose', 'wein_rotwein', 'sekt']);

/**
 * Höchstens so viele Getränke liest ein Freigabe-Link eines Menüs, Event und
 * Abschnitte zusammen (öffentliche Share-Endpunkte begrenzen ihre Lesezugriffe,
 * Tech-Check F8).
 */
const MAX_SHARED_MENU_DRINKS = 50;

/** Vordefinierte Getränke (Mineralwasser) stehen in der App, nicht in Firestore. */
const PREDEFINED_DRINK_PREFIX = 'predefined_';

/**
 * Getränke-IDs aus einer gespeicherten Liste: nur Werte, die eine Dokument-ID
 * sein können (dieselbe Prüfung wie bei verlinkten Rezepten, kein „/"), ohne
 * vordefinierte und ohne Doppelte.
 * @param {*} liste - drinkIds eines Abschnitts bzw. customDrinkIds eines Events
 * @return {string[]}
 */
function getraenkeIdsAus(liste) {
  const ids = [];
  (Array.isArray(liste) ? liste : []).forEach((id) => {
    if (isValidLinkedRecipeId(id) && !id.startsWith(PREDEFINED_DRINK_PREFIX) && !ids.includes(id)) {
      ids.push(id);
    }
  });
  return ids;
}

/**
 * Was ein Freigabe-Link von einem Wein zeigt, sonst nichts: keine Mengen,
 * Gebinde, Preise, Notizen oder Besitzer.
 * @param {string} id - Dokument-ID des Getränks
 * @param {Object} daten - Getränke-Dokument
 * @return {{id: string, name: string, photoUrl: ?string, kategorie: string,
 *   rebsorten: string[], geschmacksprofil: string[]}}
 */
function weinFuerFreigabe(id, daten) {
  const texte = (liste) => (Array.isArray(liste) ? liste.filter((text) => typeof text === 'string') : []);
  const foto = daten.image && typeof daten.image.url === 'string' ? daten.image.url : '';
  return {
    id,
    name: typeof daten.name === 'string' ? daten.name : '',
    photoUrl: foto || null,
    kategorie: daten.kategorie,
    rebsorten: texte(daten.rebsorten),
    geschmacksprofil: texte(daten.geschmacksprofil),
  };
}

/**
 * Weine und Sekt eines geteilten Menüs, gelesen aus der Getränke-Bibliothek
 * des Menü-Autors (users/{autor}/customDrinks): die des verknüpften Events
 * (customDrinkIds) und die der Abschnitte (drinkIds). Event-Weine nur, wenn
 * das Event dem Autor gehört: eventId und eventOwnerId schreibt der Client,
 * ein fremdes Event bliebe sonst über ein eigenes Menü auslesbar (Tech-Check S36).
 * Getränke anderer Bibliotheken, Beiträge zu fremden Getränken (extendsOwnerId)
 * und alles, was kein Wein ist, bleiben weg. Gelesen werden höchstens das
 * Event und MAX_SHARED_MENU_DRINKS Getränke.
 * @param {object} db - Firestore-Instanz
 * @param {Object} menu - Menü-Dokument
 * @return {Promise<{event: Object[], menue: Object[]}>}
 */
async function loadSharedMenuWeine(db, menu) {
  const autorId = menu.authorId;
  if (!isValidLinkedRecipeId(autorId)) return {event: [], menue: []};

  const abschnitte = Array.isArray(menu.sections) ? menu.sections : [];
  const menueIds = getraenkeIdsAus(abschnitte.flatMap(
      (abschnitt) => (Array.isArray(abschnitt?.drinkIds) ? abschnitt.drinkIds : []),
  ));
  let eventIds = [];
  if (menu.eventOwnerId === autorId && isValidLinkedRecipeId(menu.eventId)) {
    const eventSnap = await db.doc(`users/${autorId}/events/${menu.eventId}`).get();
    if (eventSnap.exists) eventIds = getraenkeIdsAus(eventSnap.data()?.customDrinkIds);
  }

  const zuLesen = [...new Set([...eventIds, ...menueIds])].slice(0, MAX_SHARED_MENU_DRINKS);
  const weine = new Map();
  if (zuLesen.length > 0) {
    const snaps = await db.getAll(...zuLesen.map((id) => db.doc(`users/${autorId}/customDrinks/${id}`)));
    snaps.forEach((snap, index) => {
      const daten = snap.exists ? snap.data() || {} : null;
      if (!daten || daten.extendsOwnerId || !WEIN_KATEGORIEN.has(daten.kategorie)) return;
      weine.set(zuLesen[index], weinFuerFreigabe(zuLesen[index], daten));
    });
  }
  const auswahl = (ids) => ids.map((id) => weine.get(id)).filter(Boolean);
  return {event: auswahl(eventIds), menue: auswahl(menueIds)};
}

/**
 * Cloud Function: Weine eines geteilten Menüs (Freigabe-Link).
 *
 * Die Weinbegleitung zeigt die eigenen Weine eines Menüs statt der Weinstile.
 * Auf der Freigabe-Seite fehlen sie: Gäste ohne Anmeldung lesen keine
 * Getränke-Bibliothek, und das verknüpfte Event darf nur sein Besitzer lesen
 * (firestore.rules), auch kein anderes Mitglied. Die shareId ist die einzige
 * Berechtigung; was sie freigibt, regelt loadSharedMenuWeine.
 */
exports.getSharedMenuWeine = onCall(
    {region: 'us-central1', cors: ALLOWED_ORIGINS, invoker: 'public'},
    async (request) => {
      const shareId = typeof request.data?.shareId === 'string' ?
        request.data.shareId.trim() : '';
      assertValidShareId(shareId);

      const db = getFirestore();
      const snapshot = await db
          .collection('menus')
          .where('shareId', '==', shareId)
          .limit(1)
          .get();
      if (snapshot.empty) {
        throw new HttpsError('not-found', 'Menü nicht gefunden');
      }

      return loadSharedMenuWeine(db, snapshot.docs[0].data() || {});
    },
);

/**
 * Cloud Function: recipes for anonymous guests.
 *
 * Anonymous guests may not read /recipes directly (see firestore.rules): the
 * rules cannot express "public, not a draft, not locked to a list", so a guest
 * client would otherwise have to download every recipe and filter in the
 * browser. The filter runs here instead (isVisibleToUser, the same rule the
 * client and the Für-dich-entdeckt rotation use) and only visible recipes
 * leave the server. Registered members keep reading Firestore directly.
 */
exports.getGuestRecipes = onCall(
    {region: 'us-central1', cors: ALLOWED_ORIGINS},
    async (request) => {
      if (!request.auth) {
        throw new HttpsError('unauthenticated', 'Anmeldung erforderlich');
      }
      if (request.auth.token?.firebase?.sign_in_provider !== 'anonymous') {
        throw new HttpsError('permission-denied', 'Nur für Gäste');
      }

      const db = getFirestore();
      const [recipeSnap, groupSnap] = await Promise.all([
        db.collection('recipes').get(),
        db.collection('groups').where('type', '==', 'public').get(),
      ]);
      const groupsById = new Map(
          groupSnap.docs.map((d) => [d.id, {type: 'public', memberIds: []}]),
      );
      const guest = {id: request.auth.uid, isAdmin: false};

      const recipes = recipeSnap.docs
          .map((d) => ({id: d.id, ...d.data()}))
          .filter((recipe) => isVisibleToUser(recipe, guest, groupsById))
          .map(rezeptFuerAusgabe);
      return {recipes};
    },
);

/**
 * Cloud Function: Notify private-list members about a new or added recipe.
 *
 * Called by the client after a recipe is created in (or added to) a private
 * list.  Looks up the list members, fetches their FCM tokens from Firestore,
 * and sends a push notification to every member except the actor.
 *
 * Input data:
 *   - groupId  {string}            Firestore ID of the private list
 *   - recipeId {string}            Firestore ID of the recipe
 *   - actorId  {string}            Firestore ID of the user who acted
 *   - action   {'created'|'added'} Whether the recipe was newly created or added
 *
 * Returns: { success: boolean, sent: number }
 */
exports.notifyPrivateListMembers = onCall(
    // Ohne allUsers weist Cloud Run Browser-Aufrufe mit 403 ab, bevor request.auth
    // geprüft wird; die Autorisierung bleibt im Handler (authorizeListPush).
    {maxInstances: 10, invoker: 'public'},
    async (request) => {
      const callerAuth = request.auth;
      if (!callerAuth) {
        throw new HttpsError(
            'unauthenticated',
            'Sie müssen angemeldet sein.',
        );
      }

      const {groupId, recipeId, actorId, action} = request.data;

      if (!groupId || !recipeId || !actorId) {
        throw new HttpsError(
            'invalid-argument',
            'groupId, recipeId und actorId sind erforderlich.',
        );
      }

      const db = getFirestore();

      // 1. Load the group to get member list
      const groupSnap = await db.collection('groups').doc(groupId).get();
      if (!groupSnap.exists) {
        throw new HttpsError('not-found', 'Gruppe nicht gefunden.');
      }
      const groupData = groupSnap.data();

      if (groupData.type !== 'private') {
        // Only send notifications for private lists
        return {success: true, sent: 0};
      }

      // Nur Mitglieder der Liste dürfen Pushes auslösen, und nur als sie selbst
      // (Tech-Check S18); Tageslimit je Aufrufer.
      await authorizeListPush(db, HttpsError, {
        auth: callerAuth, actorId, action, groupData,
      });

      // Collect all member IDs (owner + memberIds), excluding the actor
      const ownerIdEntry = groupData.ownerId ? [groupData.ownerId] : [];
      const memberIds = Array.isArray(groupData.memberIds)
        ? groupData.memberIds
        : [];
      const allMemberIds = [...new Set([...ownerIdEntry, ...memberIds])].filter(
          (id) => id !== actorId,
      );

      if (allMemberIds.length === 0) {
        return {success: true, sent: 0};
      }

      // 2. Load the recipe title for the notification body
      let recipeTitle = 'Ein Rezept';
      try {
        const recipeSnap = await db.collection('recipes').doc(recipeId).get();
        if (recipeSnap.exists) {
          recipeTitle = recipeSnap.data().title || recipeTitle;
        }
      } catch (recipeErr) {
        console.warn(
            'notifyPrivateListMembers: could not load recipe title',
            recipeErr,
        );
      }

      // 3. Collect FCM tokens for the relevant members
      const tokenFetches = allMemberIds.map((uid) =>
        db.collection('users').doc(uid).get(),
      );
      const userSnaps = await Promise.all(tokenFetches);

      const tokens = [];
      userSnaps.forEach((snap) => {
        if (!snap.exists) return;
        const userData = snap.data();
        if (Array.isArray(userData.fcmTokens)) {
          tokens.push(...userData.fcmTokens.filter(Boolean));
        }
      });

      if (tokens.length === 0) {
        return {success: true, sent: 0};
      }

      // 4. Build the notification payload
      const listName = groupData.name || 'einer privaten Liste';
      const actionLabel =
        action === 'created' ? 'erstellt' : 'hinzugefügt';
      const notificationTitle = `Neues Rezept in „${listName}"`;
      const notificationBody = `„${recipeTitle}" wurde ${actionLabel}.`;
      const notificationPayload = {
        data: {
          title: notificationTitle,
          body: notificationBody,
          icon: '/logo192.png',
          badge: '/favicon.ico',
          groupId,
          recipeId,
          action: action || 'added',
          notificationId: `${groupId}-${recipeId}-${Date.now()}`,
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
            },
          },
        },
        webpush: {
          fcm_options: {
            link: '/',
          },
        },
      };

      // 5. Send notifications in batches (FCM sendEachForMulticast limit: 500)
      const BATCH_SIZE = 500;
      let sentCount = 0;
      const staleTokens = [];

      for (let i = 0; i < tokens.length; i += BATCH_SIZE) {
        const batch = tokens.slice(i, i + BATCH_SIZE);
        try {
          const response = await getMessaging().sendEachForMulticast({
            tokens: batch,
            ...notificationPayload,
          });

          sentCount += response.successCount;

          // Collect tokens that are no longer valid
          response.responses.forEach((resp, idx) => {
            if (
              !resp.success &&
              (resp.error?.code ===
                'messaging/registration-token-not-registered' ||
                resp.error?.code === 'messaging/invalid-registration-token')
            ) {
              staleTokens.push(batch[idx]);
            }
          });
        } catch (sendErr) {
          console.error(
              'notifyPrivateListMembers: batch send error',
              sendErr,
          );
        }
      }

      // 6. Remove stale tokens from Firestore (best-effort, non-blocking)
      if (staleTokens.length > 0) {
        const removePromises = userSnaps.map(async (snap) => {
          if (!snap.exists) return;
          const userData = snap.data();
          if (!Array.isArray(userData.fcmTokens)) return;
          const updatedTokens = userData.fcmTokens.filter(
              (t) => !staleTokens.includes(t),
          );
          if (updatedTokens.length !== userData.fcmTokens.length) {
            await snap.ref.update({fcmTokens: updatedTokens});
          }
        });
        await Promise.allSettled(removePromises);
      }

      console.log(
          `notifyPrivateListMembers: sent ${sentCount} notification(s) ` +
          `for recipe ${recipeId} in group ${groupId}`,
      );
      return {success: true, sent: sentCount};
    },
);
