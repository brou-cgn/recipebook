/**
 * Von mehreren Function-Gruppen genutzte Helfer (htmlExtraction; aus index.js, Tech-Check F2).
 */

const {UEBERSCHRIFT_PRAEFIX, istUeberschrift, istAbschnittsname, bereinigeUeberschrift, anzahlOhneUeberschriften} =
  require('./rezeptUeberschriften');

// Unter so vielen Zeichen gilt ein Text als kurz: als Quelle eines Rezepts mit wenigen Schritten (Teaser) und als
// Seitentext einer Seite, die ihren Inhalt erst im Browser aufbaut
const KURZER_TEXT = 1200;

// Eine echte Rezept- oder Shopseite kommt mit einigen Tausend Tags aus
const MAX_TAGS = 20000;

/**
 * Kürzt das HTML einer fremden Seite auf die ersten MAX_TAGS Tags. Cheerio und die Ausdrücke unten rechnen bei
 * präparierten Seiten quadratisch: 1 MB aus verschachtelten Elementen hielt eine Function länger als eine Minute
 * fest, und so lange antwortet die Instanz auch sonst niemandem (Tech-Check F36).
 *
 * @param {string} html
 * @returns {string}
 */
function kuerzeHtml(html) {
  let stelle = -1;
  for (let tags = 0; tags <= MAX_TAGS; tags++) {
    stelle = html.indexOf('<', stelle + 1);
    if (stelle < 0) return html;
  }
  console.warn(`kuerzeHtml: Seite mit mehr als ${MAX_TAGS} Tags gekürzt (${stelle} von ${html.length} Zeichen)`);
  return html.slice(0, stelle);
}

/**
 * @param {*} type - A JSON-LD `@type` value (string or array of strings).
 * @returns {boolean} True if the type is (or includes) "Recipe".
 */
function isRecipeType(type) {
  return type === 'Recipe' || (Array.isArray(type) && type.includes('Recipe'));
}

/**
 * @param {Object} node - Candidate JSON-LD node.
 * @returns {boolean} True if the node has enough content to be usable.
 */
function hasUsableRecipeContent(node) {
  if (!node) return false;
  const hasIngredients =
    Array.isArray(node.recipeIngredient) && node.recipeIngredient.length > 0;
  const hasInstructions =
    Array.isArray(node.recipeInstructions) && node.recipeInstructions.length > 0;
  return hasIngredients || hasInstructions;
}

/**
 * Extract the first Schema.org Recipe JSON-LD candidate from raw HTML.
 * Node-safe regex alternative to the browser-side findJsonLdRecipeCandidate.
 * Handles both a bare Recipe node and one wrapped in `@graph` and/or nested
 * under a WebPage's `mainEntity` (a common pattern on recipe blogs).
 *
 * @param {string} html
 * @returns {Object|null}
 */
function extractJsonLdRecipeCandidateFromHtml(html) {
  const scriptPattern =
    /<script[^>]*type=["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script>/gi;
  let match;
  while ((match = scriptPattern.exec(html)) !== null) {
    let json;
    try {
      json = JSON.parse(match[1]);
    } catch {
      continue;
    }
    const roots = Array.isArray(json) ? json : [json];
    const candidates = [];
    for (const node of roots) {
      if (node && Array.isArray(node['@graph'])) {
        candidates.push(...node['@graph']);
      } else if (node) {
        candidates.push(node);
      }
    }
    for (const candidate of candidates) {
      const nodesToCheck = [candidate];
      if (candidate && candidate.mainEntity) {
        const mainEntity = candidate.mainEntity;
        nodesToCheck.push(...(Array.isArray(mainEntity) ? mainEntity : [mainEntity]));
      }
      for (const node of nodesToCheck) {
        if (!node || !isRecipeType(node['@type'])) continue;
        if (!hasUsableRecipeContent(node)) continue;
        return node;
      }
    }
  }
  return null;
}

/**
 * Read a Schema.org microdata `itemprop` element's effective value: the
 * `content` attribute when present (used on `<meta>` and often duplicated
 * elsewhere for machine-readable values), the `datetime` attribute for
 * `<time>` elements (e.g. ISO-8601 durations), the `src` for `<img>`, and
 * otherwise the element's trimmed text content.
 *
 * @param {import('cheerio').Cheerio<any>} $el
 * @returns {string}
 */
function microdataPropValue($el) {
  const tagName = ($el.get(0)?.tagName || '').toLowerCase();
  if (tagName === 'meta') return ($el.attr('content') || '').trim();
  if (tagName === 'time') {
    return ($el.attr('datetime') || $el.attr('content') || $el.text()).trim();
  }
  if (tagName === 'img') return ($el.attr('src') || $el.attr('content') || '').trim();
  if ($el.attr('content') !== undefined) return ($el.attr('content') || '').trim();
  return $el.text().trim();
}

/**
 * Find elements with `[itemprop="name"]` inside `$root` that belong directly
 * to it (skipping any that fall inside a nested `[itemscope]`, e.g. an
 * author, rating or nutrition sub-object, so a Recipe's own `name` isn't
 * confused with the `name` of its author or of an ingredient sub-item).
 *
 * @param {import('cheerio').CheerioAPI} $
 * @param {import('cheerio').Cheerio<any>} $root
 * @param {string} propName
 * @returns {import('cheerio').Cheerio<any>[]}
 */
function directItemProps($, $root, propName) {
  const results = [];
  $root.find(`[itemprop="${propName}"]`).each((_, el) => {
    const $el = $(el);
    let belongsToRoot = true;
    $el.parentsUntil($root).each((__, ancestor) => {
      if ($(ancestor).attr('itemscope') !== undefined) belongsToRoot = false;
    });
    if (belongsToRoot) results.push($el);
  });
  return results;
}

/**
 * Extract `recipeInstructions` from a microdata Recipe root, supporting both
 * plain text list items (`<li itemprop="recipeInstructions">…</li>`, common
 * on WordPress recipe plugins) and nested HowToStep items
 * (`<div itemprop="recipeInstructions" itemscope itemtype=".../HowToStep">`).
 *
 * @param {import('cheerio').CheerioAPI} $
 * @param {import('cheerio').Cheerio<any>} $root
 * @returns {string[]}
 */
function extractMicrodataInstructions($, $root) {
  const steps = [];
  for (const $el of directItemProps($, $root, 'recipeInstructions')) {
    if ($el.attr('itemscope') !== undefined) {
      const textEls = directItemProps($, $el, 'text');
      const nameEls = directItemProps($, $el, 'name');
      const text =
        (textEls[0] && microdataPropValue(textEls[0])) ||
        (nameEls[0] && microdataPropValue(nameEls[0])) ||
        $el.text().trim();
      if (text) steps.push(text);
    } else {
      const text = microdataPropValue($el);
      if (text) steps.push(text);
    }
  }
  return steps;
}

/**
 * Extract a Schema.org Recipe candidate from HTML microdata
 * (`itemscope`/`itemtype`/`itemprop` attributes), for sites that mark up
 * recipes without JSON-LD. Returns the same node shape as
 * {@link extractJsonLdRecipeCandidateFromHtml} so it can be fed through the
 * same `jsonLdCandidateToText` conversion and Gemini normalization step.
 *
 * @param {string} html
 * @returns {Object|null}
 */
function extractMicrodataRecipeCandidateFromHtml(html) {
  let $;
  try {
    const cheerio = require('cheerio');
    $ = cheerio.load(html);
  } catch {
    return null;
  }
  const $root = $('[itemscope][itemtype]')
      .filter((_, el) => /schema\.org\/Recipe\/?$/i.test(($(el).attr('itemtype') || '').trim()))
      .first();
  if (!$root.length) return null;

  const propValue = (name) => {
    const els = directItemProps($, $root, name);
    return els[0] ? microdataPropValue(els[0]) : undefined;
  };
  const propValueList = (name) => {
    const list = directItemProps($, $root, name).map(microdataPropValue).filter(Boolean);
    // Return undefined (not []) when absent, matching the JSON-LD candidate
    // shape: jsonLdCandidateToText treats a present-but-empty array as truthy
    // and would otherwise emit a blank "Küche:"/"Kategorie:" line.
    return list.length ? list : undefined;
  };

  const candidate = {
    '@type': 'Recipe',
    name: propValue('name'),
    description: propValue('description'),
    recipeYield: propValue('recipeYield'),
    prepTime: propValue('prepTime'),
    cookTime: propValue('cookTime'),
    totalTime: propValue('totalTime'),
    recipeCuisine: propValueList('recipeCuisine'),
    recipeCategory: propValueList('recipeCategory'),
    recipeIngredient: propValueList('recipeIngredient'),
    recipeInstructions: extractMicrodataInstructions($, $root),
  };
  return hasUsableRecipeContent(candidate) ? candidate : null;
}

/**
 * Abschnitte der Zutatenliste („Für den Teig“, „Für die Füllung“) aus dem HTML einer Rezeptseite. schema.org kennt
 * keine Gruppen in `recipeIngredient`, die Liste im JSON-LD ist flach; die Abschnitte stehen nur im HTML, z. B. bei
 * WP Recipe Maker als `.wprm-recipe-group-name`, sonst meist als h3/h4 vor der jeweiligen Liste oder Tabelle.
 *
 * Vorgehen ohne Annahmen über ein bestimmtes Plugin: Die Zeilen der Seite (li, tr) werden der Reihe nach den
 * Zutaten aus dem JSON-LD zugeordnet; eine Überschrift zwischen zwei zugeordneten Zeilen beginnt einen Abschnitt.
 * Ergebnis nur, wenn die Zuordnung den größten Teil der Zutaten trifft und mindestens ein Abschnitt mitten in der
 * Liste beginnt – sonst null, und der Import bleibt wie bisher ohne Überschriften.
 *
 * @param {string} html
 * @param {Object} candidate - Rezept aus JSON-LD oder Microdata (recipeIngredient, name)
 * @returns {Array<string|null>|null} Je Zutat der Name des Abschnitts, der mit ihr beginnt, sonst null
 */
function extractIngredientGroupsFromHtml(html, candidate) {
  const zutaten = Array.isArray(candidate?.recipeIngredient) ? candidate.recipeIngredient : [];
  if (!html || zutaten.length < 2) return null;
  let $;
  try {
    const cheerio = require('cheerio');
    $ = cheerio.load(html);
  } catch {
    return null;
  }

  const vergleichstext = (text) => String(text || '').toLowerCase().replace(/[^\p{L}\p{N}]+/gu, ' ').trim();
  // Nur Buchstaben: „½ TL Salz“ und „1/2 TL Salz“ sind dieselbe Zutat
  const nurWoerter = (text) => text.replace(/[^\p{L} ]+/gu, ' ').replace(/\s+/g, ' ').trim();
  const ziele = zutaten.map((zutat) => {
    const voll = vergleichstext(zutat);
    return {voll, woerter: nurWoerter(voll)};
  });
  const passt = (zeile, ziel) => {
    if (!ziel.voll) return false;
    if (zeile.voll === ziel.voll) return true;
    // Zeile mit Anmerkung dahinter („200 g Mehl gesiebt“)
    if (ziel.voll.length >= 4 && zeile.voll.startsWith(`${ziel.voll} `)) return true;
    return ziel.woerter.length >= 3 && zeile.woerter === ziel.woerter;
  };
  const rezeptName = vergleichstext(candidate.name);
  const alsAbschnitt = (text) => {
    const name = bereinigeUeberschrift(String(text || '').replace(/\s+/g, ' '));
    if (!name || name.length > 60 || istAbschnittsname(name) || vergleichstext(name) === rezeptName) return null;
    return name;
  };

  // Text einer Zeile mit Leerzeichen an Zellgrenzen: cheerio.text() machte aus <td>300 g</td><td>Mehl</td> „300 gMehl“
  const BLOCK = new Set(['td', 'th', 'div', 'p', 'br', 'li', 'tr', 'ul', 'ol']);
  const zeilenText = (node) => {
    if (!node) return '';
    if (node.type === 'text') return node.data || '';
    if (node.type !== 'tag') return '';
    const innen = (node.children || []).map(zeilenText).join('');
    return BLOCK.has((node.name || '').toLowerCase()) ? ` ${innen} ` : innen;
  };

  const gruppen = new Array(zutaten.length).fill(null);
  let naechste = 0;
  let treffer = 0;
  let offen = null;
  const auswahl = 'h2,h3,h4,h5,h6,[class*="group-name"],[class*="group-title"],li,tr';
  $(auswahl).each((_, el) => {
    if (naechste >= zutaten.length) return false;
    const $el = $(el);
    const tag = (el.tagName || '').toLowerCase();
    if ((tag !== 'li' && tag !== 'tr') || /group-(name|title)/.test($el.attr('class') || '')) {
      // Überschrift; ein allgemeiner Name („Zutaten“) oder der Rezepttitel schließt einen offenen Abschnitt
      offen = alsAbschnitt($el.text());
      return undefined;
    }
    if ($el.find('li,tr').length > 0) {
      // Verschachtelte Liste: <li><strong>Teig</strong><ul><li>…</li></ul></li>
      const eigenerText = zeilenText($el.clone().children('ul,ol,table').remove().end().get(0));
      const name = alsAbschnitt(eigenerText);
      if (name) offen = name;
      return undefined;
    }
    const roh = zeilenText(el).replace(/\s+/g, ' ').trim();
    const voll = vergleichstext(roh);
    const zeile = {voll, woerter: nurWoerter(voll)};
    for (let k = naechste; k < Math.min(naechste + 3, zutaten.length); k++) {
      if (passt(zeile, ziele[k])) {
        if (offen) gruppen[k] = offen;
        offen = null;
        treffer++;
        naechste = k + 1;
        return undefined;
      }
    }
    // Zeile, die keine Zutat ist, aber eine Überschrift („Für den Teig:“)
    if (istUeberschrift(roh, 'ingredient')) {
      const name = alsAbschnitt(roh);
      if (name) offen = name;
    }
    return undefined;
  });

  const genugGetroffen = treffer >= Math.max(2, Math.ceil(zutaten.length * 0.6));
  const abschnittInDerListe = gruppen.some((name, index) => index > 0 && name);
  return genugGetroffen && abschnittInDerListe ? gruppen : null;
}

/**
 * Convert a Schema.org Recipe JSON-LD object to human-readable text.
 * Server-side equivalent of the browser-side jsonLdToText function.
 * Abschnitte stehen als „### Name“ im Text (rezeptUeberschriften.js): die der Zubereitung aus `HowToSection.name`,
 * die der Zutaten aus extractIngredientGroupsFromHtml.
 *
 * @param {Object} candidate
 * @param {Array<string|null>|null} [ingredientGroups] - Je Zutat der Abschnitt, der mit ihr beginnt
 * @returns {string}
 */
function jsonLdCandidateToText(candidate, ingredientGroups = null) {
  let text = `Rezept: ${candidate.name || ''}\n\n`;
  if (candidate.recipeYield) {
    const yieldVal = Array.isArray(candidate.recipeYield)
      ? candidate.recipeYield[0]
      : candidate.recipeYield;
    text += `Portionen: ${yieldVal}\n`;
  }
  if (candidate.prepTime) text += `Zubereitungszeit: ${candidate.prepTime}\n`;
  if (candidate.cookTime) text += `Kochzeit: ${candidate.cookTime}\n`;
  if (candidate.totalTime) text += `Gesamtzeit: ${candidate.totalTime}\n`;
  if (candidate.recipeCuisine) {
    const cuisine = Array.isArray(candidate.recipeCuisine)
      ? candidate.recipeCuisine.join(', ')
      : candidate.recipeCuisine;
    text += `Küche: ${cuisine}\n`;
  }
  if (candidate.recipeCategory) {
    const category = Array.isArray(candidate.recipeCategory)
      ? candidate.recipeCategory.join(', ')
      : candidate.recipeCategory;
    text += `Kategorie: ${category}\n`;
  }
  text += '\nZutaten:\n';
  (candidate.recipeIngredient || []).forEach((ingredient, index) => {
    const gruppe = Array.isArray(ingredientGroups) ? ingredientGroups[index] : null;
    if (gruppe) text += `${UEBERSCHRIFT_PRAEFIX}${gruppe}\n`;
    text += `- ${ingredient}\n`;
  });
  text += '\nZubereitung:\n';
  const instructions = Array.isArray(candidate.recipeInstructions)
    ? candidate.recipeInstructions
    : [];
  for (const step of instructions) {
    if (typeof step === 'string') {
      text += `- ${step}\n`;
    } else if (
      step['@type'] === 'HowToSection' &&
      Array.isArray(step.itemListElement)
    ) {
      const abschnitt = typeof step.name === 'string' ? bereinigeUeberschrift(step.name) : '';
      if (abschnitt && !istAbschnittsname(abschnitt)) text += `${UEBERSCHRIFT_PRAEFIX}${abschnitt}\n`;
      for (const s of step.itemListElement) {
        const sText =
          s['@type'] === 'HowToStep' ? s.text || s.name || '' : '';
        if (sText) text += `- ${sText}\n`;
      }
    } else {
      const stepText = step.text || step.name || '';
      if (stepText) text += `- ${stepText}\n`;
    }
  }
  if (candidate.description) {
    text += `\nBeschreibung: ${candidate.description}\n`;
  }
  return text;
}

/**
 * Strip HTML tags and decode common entities (Node-safe, no DOMParser).
 * The tag-removal passes run first so that the entity-decoding step only
 * operates on surviving text content and cannot be confused by entity-encoded
 * tag characters.
 *
 * @param {string} html
 * @returns {string} Plain text (max 80,000 chars)
 */
function extractPlainTextFromHtml(html) {
  return html
    // Remove block-level non-content elements including all whitespace before
    // the closing tag to handle variants like </script > or </script\n> (CodeQL js/bad-tag-filter)
    .replace(/<script\b[^>]*>[\s\S]*?<\/script[^>]*>/gi, ' ')
    .replace(/<style\b[^>]*>[\s\S]*?<\/style[^>]*>/gi, ' ')
    .replace(/<svg\b[^>]*>[\s\S]*?<\/svg[^>]*>/gi, ' ')
    // Strip remaining tags
    .replace(/<[^>]+>/g, ' ')
    // Decode a safe, bounded set of HTML entities.
    // Named entities are replaced with a space rather than decoded to the
    // corresponding character so that decoded output can never re-introduce
    // characters that look like HTML markup (avoids double-unescaping).
    .replace(/&nbsp;/g, ' ')
    .replace(/&#\d{1,6};/g, ' ')
    .replace(/&[a-zA-Z]{2,32};/g, ' ')
    .replace(/\s{2,}/g, ' ')
    .trim()
    .slice(0, 80000);
}

/**
 * Heuristic check for whether a phase-2/3 (JSON-LD or plain-text) result looks
 * like a genuinely complete recipe, or just a short SEO/social-preview teaser.
 *
 * Many JS-rendered sites (Next.js/React SPAs) only server-render a short
 * summary (title, og:description with a one/two-sentence teaser) in the raw
 * HTML returned by a plain `fetch()`; the full ingredient/step list is only
 * populated client-side after hydration. Gemini can still produce a
 * well-formed-looking recipe object from that teaser text (a title plus 2-3
 * steps), which would otherwise be returned immediately and short-circuit
 * the more thorough (and more expensive) screenshot/vision phase.
 *
 * @param {Object} result - Structured recipe data from callGeminiTextAPI
 * @param {string} sourceText - The text that was sent to Gemini for this phase
 * @param {{rezeptdatenVollstaendig: (boolean|undefined)}} [opts] - rezeptdatenVollstaendig: the page's own recipe
 *   data holds ingredients and steps (see rezeptdatenVollstaendig), so a short result is not a teaser
 * @returns {boolean} True when the result looks incomplete and the pipeline
 *   should fall through to the next phase instead of returning immediately.
 */
function looksLikeIncompleteRecipe(result, sourceText, {rezeptdatenVollstaendig = false} = {}) {
  // Zwischenüberschriften („### Teig“) sind keine Schritte und keine Zutaten
  const stepsCount = anzahlOhneUeberschriften(result?.steps, 'step');
  const ingredientsCount = anzahlOhneUeberschriften(result?.ingredients, 'ingredient');
  if (stepsCount === 0 && ingredientsCount === 0) return true;
  // Liefert die Seite Zutaten und Schritte selbst (rezeptdatenVollstaendig), ist ein Ergebnis mit beidem
  // vollständig, auch wenn das Rezept kurz ist: Dressing, Dip oder Drink mit drei Schritten (Tech-Check F33).
  if (rezeptdatenVollstaendig) return stepsCount === 0 || ingredientsCount === 0;
  // A handful of steps extracted from very little source text is a strong
  // sign the fetched HTML only contained a short teaser, not the full recipe.
  return stepsCount < 4 && (sourceText?.length || 0) < KURZER_TEXT;
}

/** Stehen in den Rezeptdaten einer Seite (JSON-LD oder Microdata) Zutaten und Schritte? */
function hatZutatenUndSchritte(candidate) {
  const zutaten = Array.isArray(candidate?.recipeIngredient) &&
    candidate.recipeIngredient.some((zutat) => typeof zutat === 'string' && zutat.trim());
  const anleitung = candidate?.recipeInstructions;
  const schritte = Array.isArray(anleitung) ? anleitung.length > 0 :
    typeof anleitung === 'string' && anleitung.trim().length > 0;
  return Boolean(zutaten && schritte);
}

/**
 * Liefert die Seite ein vollständiges Rezept in ihren Rezeptdaten (JSON-LD oder Microdata)? Zutaten und Schritte
 * müssen darin stehen, und die Seite muss mehr sein als eine leere Hülle: Seiten, die ihren Inhalt erst im Browser
 * aufbauen, haben im HTML kaum Text und in den Rezeptdaten oft nur einen Teaser (Anlass der Längenregel in
 * looksLikeIncompleteRecipe war KptnCook). Dann bleibt es bei der Längenregel (Tech-Check F33).
 *
 * @param {Object|null} candidate - Rezeptdaten aus extractJsonLdRecipeCandidateFromHtml bzw. ...Microdata...
 * @param {string} seitentext - Text der Seite (extractPlainTextFromHtml)
 * @returns {boolean}
 */
function rezeptdatenVollstaendig(candidate, seitentext) {
  return hatZutatenUndSchritte(candidate) && (seitentext?.length || 0) >= KURZER_TEXT;
}

module.exports = {MAX_TAGS, kuerzeHtml, isRecipeType, hasUsableRecipeContent, extractJsonLdRecipeCandidateFromHtml, microdataPropValue, directItemProps, extractMicrodataInstructions, extractMicrodataRecipeCandidateFromHtml, extractIngredientGroupsFromHtml, jsonLdCandidateToText, extractPlainTextFromHtml, looksLikeIncompleteRecipe, hatZutatenUndSchritte, rezeptdatenVollstaendig};
