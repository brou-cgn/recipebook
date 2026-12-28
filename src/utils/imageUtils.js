import { erstelleT } from '../i18n/texte';
import allgemeinTexte from '../i18n/texte/allgemein';
import { rezeptHauptbild, rezeptHauptbildUrl } from './rezeptBilder';

const tAllgemeinDeutsch = erstelleT(allgemeinTexte, 'de');

/** Größte erlaubte Bilddatei (5 MB) */
export const MAX_BILD_GROESSE = 5 * 1024 * 1024;

/** Erlaubte Bildformate */
export const BILD_TYPEN = Object.freeze(['image/jpeg', 'image/jpg', 'image/png', 'image/gif', 'image/webp']);

/** Bildformate, die einen transparenten (freigestellten) Hintergrund haben können. */
const TRANSPARENTE_BILD_TYPEN = ['image/png', 'image/gif', 'image/webp'];

/**
 * Fehler rund um ein Bild mit Schlüssel aus src/i18n/texte/allgemein.js (Mehrsprachigkeit PR 6o):
 * `message` ist der deutsche Text (Verwaltung, Logs), angezeigt wird er über
 * `ergebnisText(fehler, tAllgemein)` in der geltenden Sprache.
 * @param {string} schluessel - etwa 'bildZuGross'
 * @param {{cause?: *}} [optionen] - wie bei new Error
 * @returns {Error & {schluessel: string}}
 */
export function bildFehler(schluessel, optionen) {
  const fehler = new Error(tAllgemeinDeutsch(schluessel), optionen);
  fehler.schluessel = schluessel;
  return fehler;
}

/**
 * Prüft eine gewählte Bilddatei: vorhanden, höchstens 5 MB, eines der Formate aus BILD_TYPEN.
 * Gilt für fileToBase64 und das Hochladen in Firebase Storage (src/utils/storageUtils.js).
 * @param {File|Blob|null|undefined} file
 * @returns {Error|null} der Fehler (bildFehler) oder null, wenn die Datei passt
 */
export function bildDateiFehler(file) {
  if (!file) return bildFehler('bildFehlt');
  if (file.size > MAX_BILD_GROESSE) return bildFehler('bildZuGross');
  if (!BILD_TYPEN.includes(file.type)) return bildFehler('bildTypUngueltig');
  return null;
}

/**
 * Convert a file to base64 string
 * @param {File} file - The image file to convert
 * @returns {Promise<string>} - Base64 encoded string; rejects with bildDateiFehler for unsuitable files
 */
export function fileToBase64(file) {
  return new Promise((resolve, reject) => {
    const fehler = bildDateiFehler(file);
    if (fehler) {
      reject(fehler);
      return;
    }

    const reader = new FileReader();
    
    reader.onload = (e) => {
      resolve(e.target.result);
    };
    
    reader.onerror = (error) => {
      reject(error);
    };
    
    reader.readAsDataURL(file);
  });
}

/**
 * Check if a string is a base64 data URL
 * @param {string} imageStr - The image string to check
 * @returns {boolean} - True if it's a base64 data URL
 */
export function isBase64Image(imageStr) {
  return imageStr && imageStr.startsWith('data:image/');
}

/**
 * Validate if a string is a valid image URL or base64 data
 * @param {string} imageStr - The image URL or base64 string
 * @returns {boolean} - True if valid
 */
export function isValidImageSource(imageStr) {
  if (!imageStr) return false;
  
  // Check if it's a base64 data URL
  if (isBase64Image(imageStr)) {
    return true;
  }
  
  // Check if it's a valid URL
  try {
    new URL(imageStr);
    return true;
  } catch {
    return false;
  }
}

/**
 * Compress an image using canvas
 * @param {string} base64 - Base64 encoded image string
 * @param {number} maxWidth - Maximum width (default: 800)
 * @param {number} maxHeight - Maximum height (default: 600)
 * @param {number} quality - JPEG quality 0-1 (default: 0.7)
 * @param {boolean} preserveTransparency - If true, outputs PNG to preserve transparency (default: false)
 * @returns {Promise<string>} - Compressed base64 image
 */
export function compressImage(base64, maxWidth = 800, maxHeight = 600, quality = 0.7, preserveTransparency = false) {
  // Note: PNG inputs automatically preserve transparency regardless of preserveTransparency parameter
  // to avoid accidental quality loss. Set preserveTransparency=true to force PNG output for any input.
  const alsPng = preserveTransparency || Boolean(base64 && base64.startsWith('data:image/png'));
  return verkleinere(base64, maxWidth, maxHeight, quality, alsPng);
}

/**
 * Wie compressImage, aber immer als JPEG. Für Fotos, bei denen es nur auf den Inhalt ankommt (Rezept-Import):
 * Ein Bildschirmfoto als PNG ist verkleinert noch rund zehnmal so groß (gemessen 1,2 statt 0,1 MB, Tech-Check F34).
 * Durchsichtige Stellen werden weiß.
 *
 * @param {string} base64 - Bild als Data-URL
 * @param {number} maxWidth
 * @param {number} maxHeight
 * @param {number} quality - 0 bis 1
 * @returns {Promise<string>} JPEG als Data-URL
 */
export function compressAlsJpeg(base64, maxWidth, maxHeight, quality) {
  return verkleinere(base64, maxWidth, maxHeight, quality, false);
}

function verkleinere(base64, maxWidth, maxHeight, quality, alsPng) {
  return new Promise((resolve, reject) => {
    if (!base64 || !isBase64Image(base64)) {
      reject(new Error('Invalid base64 image'));
      return;
    }

    const img = new Image();
    
    img.onload = () => {
      try {
        // Calculate new dimensions while maintaining aspect ratio
        let width = img.width;
        let height = img.height;
        
        if (width > maxWidth || height > maxHeight) {
          const aspectRatio = width / height;
          
          // Determine which dimension is the constraint
          if (width / maxWidth > height / maxHeight) {
            // Width is the limiting factor
            width = maxWidth;
            height = Math.round(width / aspectRatio);
          } else {
            // Height is the limiting factor
            height = maxHeight;
            width = Math.round(height * aspectRatio);
          }
        }
        
        // Create canvas and draw resized image
        const canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = height;
        
        const ctx = canvas.getContext('2d');
        if (!alsPng && base64.startsWith('data:image/png')) {
          // JPEG kennt keine Durchsichtigkeit, ohne Grund würde sie schwarz
          ctx.fillStyle = 'white';
          ctx.fillRect(0, 0, width, height);
        }
        ctx.drawImage(img, 0, 0, width, height);

        // Use PNG to preserve transparency, otherwise JPEG with specified quality
        resolve(alsPng ? canvas.toDataURL('image/png') : canvas.toDataURL('image/jpeg', quality));
      } catch (error) {
        reject(error);
      }
    };
    
    img.onerror = () => {
      reject(new Error('Failed to load image'));
    };
    
    img.src = base64;
  });
}

/**
 * Analyze the brightness of the top-left and top-right corners of an image.
 * Returns a single `isBright` flag that is true when either corner exceeds the
 * brightness threshold (luminance > 180).  This result can be stored as
 * metadata alongside the image so that repeated analysis at display time is
 * unnecessary.
 *
 * @param {string} imageSrc - A base64 data-URL or any image URL accessible to
 *   the browser.  For non-base64 URLs the Image is loaded with
 *   `crossOrigin = "anonymous"`.
 * @returns {Promise<{ isBright: boolean }>}
 */
export function analyzeImageBrightness(imageSrc) {
  return new Promise((resolve) => {
    if (!imageSrc) {
      resolve({ isBright: false });
      return;
    }

    const img = new Image();
    if (!isBase64Image(imageSrc)) {
      img.crossOrigin = 'anonymous';
    }

    img.onload = () => {
      try {
        const CANVAS_SIZE = 100;
        const canvas = document.createElement('canvas');
        canvas.width = CANVAS_SIZE;
        canvas.height = CANVAS_SIZE;
        const ctx = canvas.getContext('2d');
        ctx.drawImage(img, 0, 0, CANVAS_SIZE, CANVAS_SIZE);

        const sampleSize = Math.max(1, Math.floor(CANVAS_SIZE * 0.2));
        const BRIGHTNESS_THRESHOLD = 180;

        // Top-left corner
        const leftData = ctx.getImageData(0, 0, sampleSize, sampleSize).data;
        let leftBrightness = 0;
        for (let i = 0; i < leftData.length; i += 4) {
          leftBrightness += leftData[i] * 0.299 + leftData[i + 1] * 0.587 + leftData[i + 2] * 0.114;
        }
        leftBrightness /= leftData.length / 4;

        // Top-right corner
        const rightData = ctx.getImageData(CANVAS_SIZE - sampleSize, 0, sampleSize, sampleSize).data;
        let rightBrightness = 0;
        for (let i = 0; i < rightData.length; i += 4) {
          rightBrightness += rightData[i] * 0.299 + rightData[i + 1] * 0.587 + rightData[i + 2] * 0.114;
        }
        rightBrightness /= rightData.length / 4;

        resolve({ isBright: leftBrightness > BRIGHTNESS_THRESHOLD || rightBrightness > BRIGHTNESS_THRESHOLD });
      } catch (_e) {
        // Canvas is tainted (CORS) or another error – fall back to not-bright
        resolve({ isBright: false });
      }
    };

    img.onerror = () => resolve({ isBright: false });
    img.src = imageSrc;
  });
}

/**
 * Generate a thumbnail Blob from an image File using the browser canvas API.
 * The thumbnail is resized to fit within maxWidth × maxHeight while preserving
 * the original aspect ratio.
 *
 * Ohne Angaben entsteht das Vorschaubild einer Rezeptkarte: 1.000 Pixel breit, weil eine Karte auf dem Handy rund
 * 1.100 Gerätepixel hat; mit 400 × 300 war sie sichtbar unscharf (Tech-Check P54). Breite und Qualität stehen
 * gleich in functions/shared/vorschaubilder.js.
 *
 * JPEG kennt keine Transparenz: Ein freigestelltes Bild (PNG, WebP, GIF) bekommt als JPEG-Vorschau einen weißen
 * Hintergrund. Mit preserveTransparency wird die Vorschau solcher Bilder ein PNG.
 *
 * @param {File} file - The source image file.
 * @param {number} [maxWidth=1000]  - Maximum thumbnail width in pixels.
 * @param {number} [maxHeight=Infinity] - Maximum thumbnail height in pixels.
 * @param {number} [quality=0.72]  - JPEG encoding quality (0–1).
 * @param {boolean} [preserveTransparency=false] - PNG statt JPEG, wenn das Bild transparent sein kann
 * @returns {Promise<Blob>} A JPEG Blob, or a PNG Blob for a transparent-capable source with preserveTransparency.
 */
export function generateThumbnailBlob(file, maxWidth = 1000, maxHeight = Infinity, quality = 0.72, preserveTransparency = false) {
  return new Promise((resolve, reject) => {
    if (!file) {
      reject(new Error('generateThumbnailBlob: no file provided'));
      return;
    }

    const objectUrl = URL.createObjectURL(file);
    const img = new Image();

    img.onload = () => {
      URL.revokeObjectURL(objectUrl);
      try {
        let width = img.width;
        let height = img.height;

        if (width > maxWidth || height > maxHeight) {
          const ratio = Math.min(maxWidth / width, maxHeight / height);
          width = Math.round(width * ratio);
          height = Math.round(height * ratio);
        }

        const canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        const transparent = TRANSPARENTE_BILD_TYPEN.includes(file.type);
        if (transparent && !preserveTransparency) {
          ctx.fillStyle = 'white';
          ctx.fillRect(0, 0, width, height);
        }
        ctx.drawImage(img, 0, 0, width, height);

        canvas.toBlob(
          (blob) => {
            if (blob) {
              resolve(blob);
            } else {
              reject(new Error('generateThumbnailBlob: canvas.toBlob returned null'));
            }
          },
          transparent && preserveTransparency ? 'image/png' : 'image/jpeg',
          quality
        );
      } catch (err) {
        reject(err);
      }
    };

    img.onerror = () => {
      URL.revokeObjectURL(objectUrl);
      reject(new Error('generateThumbnailBlob: failed to load image'));
    };

    img.src = objectUrl;
  });
}

/** Endungen von Bildformaten außerhalb von BILD_TYPEN, die ein Browser trotzdem lesen kann (Safari: HEIC/HEIF). */
const UMWANDELBARE_ENDUNGEN = /\.(heic|heif|avif|tiff?)$/i;

/**
 * Bringt ein Bild in ein Format aus BILD_TYPEN, wenn der Browser es lesen kann.
 *
 * Ein iPhone liefert über „Dateien“ das Original, oft HEIC/HEIF, das BILD_TYPEN nicht kennt. Safari kann es
 * aber anzeigen: Dann wird es hier auf höchstens `maxKante` Pixel verkleinert und neu gespeichert, als PNG,
 * wenn es transparente Pixel hat (freigestelltes Produktfoto), sonst als JPEG. Über die Fotomediathek wandelt
 * iOS ein solches Bild selbst in JPEG um, die Transparenz ist dann schon vor der App verloren.
 *
 * Bilder in einem erlaubten Format, Dateien ohne Bildtyp und Bilder, die der Browser nicht lesen kann, kommen
 * unverändert zurück; die Prüfung beim Hochladen (bildDateiFehler) weist sie dann wie bisher ab.
 *
 * @param {File|null|undefined} file
 * @param {{maxKante?: number, quality?: number}} [optionen]
 * @returns {Promise<File|null|undefined>}
 */
export async function bildInErlaubtesFormat(file, { maxKante = 1600, quality = 0.9 } = {}) {
  if (!file || BILD_TYPEN.includes(file.type)) return file;
  const istBild = (file.type || '').startsWith('image/') || UMWANDELBARE_ENDUNGEN.test(file.name || '');
  if (!istBild) return file;

  const objectUrl = URL.createObjectURL(file);
  try {
    const img = await new Promise((resolve, reject) => {
      const bild = new Image();
      bild.onload = () => resolve(bild);
      bild.onerror = () => reject(new Error('bildInErlaubtesFormat: Bild nicht lesbar'));
      bild.src = objectUrl;
    });

    const faktor = Math.min(1, maxKante / Math.max(img.width, img.height));
    const canvas = document.createElement('canvas');
    canvas.width = Math.max(1, Math.round(img.width * faktor));
    canvas.height = Math.max(1, Math.round(img.height * faktor));
    const ctx = canvas.getContext('2d');
    ctx.drawImage(img, 0, 0, canvas.width, canvas.height);

    const pixel = ctx.getImageData(0, 0, canvas.width, canvas.height).data;
    let transparent = false;
    for (let i = 3; i < pixel.length; i += 4) {
      if (pixel[i] < 255) {
        transparent = true;
        break;
      }
    }

    const typ = transparent ? 'image/png' : 'image/jpeg';
    const blob = await new Promise((resolve) => canvas.toBlob(resolve, typ, quality));
    if (!blob) return file;
    const basisName = (file.name || 'bild').replace(/\.[^.]+$/, '') || 'bild';
    return new File([blob], `${basisName}.${transparent ? 'png' : 'jpg'}`, { type: typ });
  } catch {
    return file;
  } finally {
    URL.revokeObjectURL(objectUrl);
  }
}

/**
 * Get the default display image URL for a recipe (rezeptHauptbildUrl): the image
 * flagged as default in the images array, then the legacy single `image` field,
 * then the category image derived from its meal categories.
 * @param {Object} recipe
 * @param {Array} [categoryImages] - category images ({image, categories, order})
 * @returns {string|null}
 */
function getRecipeDefaultImage(recipe, categoryImages) {
  return rezeptHauptbildUrl(recipe, categoryImages);
}

/**
 * Select up to maxImages recipe images for a menu grid following these rules:
 *  1. Prefer recipes whose image is NOT a default category image.
 *  2. Try to include at least one image from every section (Gang).
 *  3. Use at most one image per recipe.
 *  4. Include at most maxImages images overall.
 *  5. Include fewer images when fewer recipes are available.
 *
 * @param {Array<{name: string, recipeIds: string[]}>} sections - Menu sections in display order.
 * @param {Array<Object>} recipes - Full recipe objects.
 * @param {Array<{image: string}>} categoryImages - Category images loaded from Firestore.
 * @param {number} [maxImages=6] - Maximum number of images to return.
 * @returns {string[]} Array of image URL / base64 strings (length ≤ maxImages).
 */
export function selectMenuGridImages(sections, recipes, categoryImages = [], maxImages = 6) {

  if (!Array.isArray(sections)) {
    console.warn('[selectMenuGridImages] Invalid sections parameter:', sections);
    return [];
  }
  if (!Array.isArray(recipes)) {
    console.warn('[selectMenuGridImages] Invalid recipes parameter:', recipes);
    return [];
  }


  const categoryImageSet = new Set(categoryImages.map(ci => ci.image).filter(Boolean));

  const isCustomImage = (url) => Boolean(url) && !categoryImageSet.has(url);

  const selectedRecipeIds = new Set();
  const selectedImages = [];

  // First pass: one image per section, preferring custom images.
  for (const section of sections) {
    if (selectedImages.length >= maxImages) break;

    const sectionRecipes = section.recipeIds
      .map(id => recipes.find(r => r.id === id))
      .filter(Boolean);


    const withCustomImage = sectionRecipes.filter(r => {
      const img = getRecipeDefaultImage(r, categoryImages);
      return img && isCustomImage(img) && !selectedRecipeIds.has(r.id);
    });

    const withAnyImage = sectionRecipes.filter(r => {
      const img = getRecipeDefaultImage(r, categoryImages);
      return img && !selectedRecipeIds.has(r.id);
    });


    const candidates = withCustomImage.length > 0 ? withCustomImage : withAnyImage;

    for (const recipe of candidates) {
      const img = getRecipeDefaultImage(recipe, categoryImages);
      if (img) {
        selectedRecipeIds.add(recipe.id);
        selectedImages.push(img);
        break;
      }
    }
  }

  // Second pass: fill remaining slots from all menu recipes not yet selected,
  // custom images first.
  const allMenuRecipes = sections
    .flatMap(s => s.recipeIds)
    .map(id => recipes.find(r => r.id === id))
    .filter(Boolean);

  const remaining = [
    ...allMenuRecipes.filter(r => {
      const img = getRecipeDefaultImage(r, categoryImages);
      return img && isCustomImage(img) && !selectedRecipeIds.has(r.id);
    }),
    ...allMenuRecipes.filter(r => {
      const img = getRecipeDefaultImage(r, categoryImages);
      return img && !isCustomImage(img) && !selectedRecipeIds.has(r.id);
    }),
  ];


  for (const recipe of remaining) {
    if (selectedImages.length >= maxImages) break;
    const img = getRecipeDefaultImage(recipe, categoryImages);
    if (img && !selectedRecipeIds.has(recipe.id)) {
      selectedRecipeIds.add(recipe.id);
      selectedImages.push(img);
    }
  }

  return selectedImages;
}

/**
 * Determine the grid column/row layout for a given image count.
 * @param {number} count
 * @returns {{cols: number, rows: number}}
 */
function getGridLayout(count) {
  if (count <= 1) return { cols: 1, rows: 1 };
  if (count === 2) return { cols: 2, rows: 1 };
  if (count === 3) return { cols: 3, rows: 1 };
  if (count === 4) return { cols: 2, rows: 2 };
  return { cols: 3, rows: 2 }; // 5 or 6
}

/**
 * Convert a Firebase Storage URL to a Base64 data-URL to avoid CORS issues.
 * Returns the URL as-is when it is already a data-URL.
 *
 * @param {string} url - Firebase Storage URL or data-URL.
 * @returns {Promise<string|null>} Base64 data-URL, or null on failure.
 */
export async function convertFirebaseImageToBase64(url) {
  try {
    if (!url || typeof url !== 'string') return null;
    // Already a data-URL – nothing to convert.
    if (url.startsWith('data:')) return url;

    const response = await fetch(url);
    if (!response.ok) {
      console.warn('[convertFirebaseImageToBase64] Fetch failed for:', url, response.status);
      return null;
    }
    const blob = await response.blob();

    return await new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onloadend = () => resolve(reader.result);
      reader.onerror = reject;
      reader.readAsDataURL(blob);
    });
  } catch (error) {
    console.warn('[convertFirebaseImageToBase64] Failed to convert:', url, error);
    return null;
  }
}

/**
 * Convert a list of image URLs to Base64 data-URLs (in parallel), leaving
 * any already-Base64 entries untouched. Split out of buildMenuGridImage so
 * callers that need the same source images rendered more than once (e.g. a
 * light and a dark grid variant) can fetch each remote image over the
 * network only once and reuse the converted result for every render.
 *
 * @param {string[]} imageUrls - Image sources (URL or base64 data-URL).
 * @returns {Promise<string[]>} Base64 data-URLs (or the original URL where conversion failed).
 */
export async function convertImageUrlsToBase64(imageUrls) {
  const validUrls = (imageUrls || []).filter(url => typeof url === 'string' && url.length > 0);
  return Promise.all(
    validUrls.map(async (url, i) => {
      if (url.startsWith('data:')) return url;
      const b64 = await convertFirebaseImageToBase64(url);
      if (!b64) {
        console.warn('[convertImageUrlsToBase64] [%d] Could not convert to Base64, using original URL: %s', i, url);
      }
      return b64 || url;
    })
  );
}

/**
 * Build a grid/mosaic image from up to six image URLs or base64 strings.
 *
 * @param {string[]} imageUrls - Image sources (URL or base64 data-URL).
 * @param {Object}  [options]
 * @param {number}  [options.width=600]  - Canvas width in px.
 * @param {number}  [options.height=400] - Canvas height in px.
 * @param {number}  [options.gap=4]      - Gap between cells in px.
 * @param {number}  [options.quality=0.8] - JPEG quality (0–1).
 * @returns {Promise<string|null>} Base64 JPEG data-URL or null when no images provided.
 */
export async function buildMenuGridImage(imageUrls, options = {}) {

  const {
    width = 600,
    height = 400,
    gap = 4,
    quality = 0.8,
    backgroundColor = '#e8e8e8',
    placeholderColor = '#d0d0d0',
  } = options;

  if (!imageUrls || imageUrls.length === 0) {
    console.warn('[buildMenuGridImage] No image URLs provided, returning null');
    return null;
  }

  const validUrls = imageUrls.filter(url => typeof url === 'string' && url.length > 0);
  if (validUrls.length === 0) {
    console.warn('[buildMenuGridImage] No valid image URLs provided (all filtered out)');
    return null;
  }


  // Convert remote Firebase Storage URLs to Base64 to avoid CORS issues.
  const convertedUrls = await convertImageUrlsToBase64(validUrls);

  const count = Math.min(convertedUrls.length, 6);
  const urls = convertedUrls.slice(0, count);
  const { cols, rows } = getGridLayout(count);

  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');

  ctx.fillStyle = backgroundColor;
  ctx.fillRect(0, 0, width, height);

  const loadImage = (src, index) =>
    new Promise((resolve) => {
      if (!src || typeof src !== 'string') {
        console.warn('[buildMenuGridImage] [%d] Invalid image source:', index, src);
        resolve(null);
        return;
      }
      const tImg = performance.now();
      const isBase64 = src.startsWith('data:');
      const img = new Image();
      // Set crossOrigin BEFORE setting src to ensure proper CORS handling
      if (!isBase64) {
        img.crossOrigin = 'anonymous';
      }
      img.onload = () => {
        resolve(img);
      };
      img.onerror = (err) => {
        const elapsed = (performance.now() - tImg).toFixed(1);
        console.warn('[buildMenuGridImage] [%d] ✗ Failed to load after %sms: %s | error: %o',
          index, elapsed, src, err);
        resolve(null);
      };
      img.src = src;
    });

  const images = await Promise.all(urls.map((url, i) => loadImage(url, i)));

  const loadedCount = images.filter(Boolean).length;
  if (loadedCount === 0) {
    console.warn('[buildMenuGridImage] No images loaded, returning null');
    return null;
  }

  const cellW = (width - gap * (cols + 1)) / cols;
  const cellH = (height - gap * (rows + 1)) / rows;

  for (let i = 0; i < count; i++) {
    const img = images[i];

    let col = i % cols;
    const row = Math.floor(i / cols);

    // For 5 images the second row has only 2 cells — center them.
    let xOffset = 0;
    if (count === 5 && row === 1) {
      const lastRowCount = count - cols; // 2
      xOffset = ((cols - lastRowCount) * (cellW + gap)) / 2;
      col = i - cols; // 0 or 1
    }

    const x = gap + col * (cellW + gap) + xOffset;
    const y = gap + row * (cellH + gap);

    if (!img) {
      // Draw a slightly lighter placeholder for cells where the image failed to load.
      ctx.fillStyle = placeholderColor;
      ctx.fillRect(x, y, cellW, cellH);
      continue;
    }

    // Cover-fit: crop the image to fill the cell without distortion, centering it.
    const imgAspect = img.width / img.height;
    const cellAspect = cellW / cellH;
    let srcX, srcY, srcW, srcH;
    if (imgAspect > cellAspect) {
      srcH = img.height;
      srcW = img.height * cellAspect;
      srcX = (img.width - srcW) / 2;
      srcY = 0;
    } else {
      srcW = img.width;
      srcH = img.width / cellAspect;
      srcX = 0;
      srcY = (img.height - srcH) / 2;
    }

    ctx.drawImage(img, srcX, srcY, srcW, srcH, x, y, cellW, cellH);
  }

  const result = canvas.toDataURL('image/jpeg', quality);
  return result;
}

const isRemoteImageUrl = (url) => typeof url === 'string' && /^https?:\/\//.test(url);

/**
 * Bild-URL für kleine Rezeptkacheln: bevorzugt das Vorschaubild (1.000 px breit) des
 * Standardbilds statt des unverkleinerten Originals (bis 5 MB). Fällt auf
 * `recipe.imageThumbnail` (nur für ein entferntes Standardbild) und dann auf das Original zurück.
 * Ohne eigenes Bild das Kategoriebild (rezeptBilder.js).
 * @param {Object} recipe
 * @param {Array} [kategorieBilder] - aus useKategorieBilder
 * @returns {string|null}
 */
export function getRecipeCardImageUrl(recipe, kategorieBilder) {
  if (!recipe) return null;
  const image = rezeptHauptbild(recipe, kategorieBilder);
  const url = image?.url || null;
  if (!url) return null;
  if (!isRemoteImageUrl(url)) return url;
  if (isRemoteImageUrl(image?.thumbnailUrl)) return image.thumbnailUrl;
  // Das gespeicherte Vorschaubild gehört zu einem eigenen Bild, nie zum Kategoriebild
  if (!image.kategoriebild && isRemoteImageUrl(recipe.imageThumbnail)) return recipe.imageThumbnail;
  return url;
}
