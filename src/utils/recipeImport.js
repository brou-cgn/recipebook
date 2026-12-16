/**
 * Recipe Import Utility
 * Provides functionality to import recipes from external sources
 * Currently supports:
 * - Manual JSON import
 * - Notion Markdown export
 * - Notion CSV export
 * - Extensible architecture for future formats
 */

import { parseNotionMarkdown, parseNotionCSV } from './notionParser';
import { mitUeberschriften, anzahlOhneUeberschriften } from './rezeptUeberschriften';

/**
 * Parse and validate imported recipe data
 * @param {Object} data - Raw recipe data from external source
 * @returns {Object} - Validated recipe object
 */
export function parseRecipeData(data) {
  if (!data) {
    throw new Error('Keine Rezeptdaten bereitgestellt');
  }

  // Validate required fields
  if (!data.title && !data.name) {
    throw new Error('Rezepttitel fehlt');
  }

  // Kochdauer nur, wenn eine angegeben ist; kein Ersatzwert (parseNumber machte aus nichts sonst 1)
  const kochdauerWert = data.kochdauer || data.cookingTime || data.zeit;
  const kochdauer = kochdauerWert ? parseNumber(kochdauerWert) : null;

  // Map common field variations to our schema
  const recipe = {
    title: data.title || data.name || '',
    image: data.image || data.imageUrl || data.foto || '',
    portionen: parseNumber(data.portionen || data.servings || data.portions || 4),
    kulinarik: parseArray(data.kulinarik || data.cuisine || data.kulinarisch),
    schwierigkeit: parseNumber(data.schwierigkeit || data.difficulty || data.schwierigkeitsgrad || 3, 1, 5),
    ...(kochdauer > 0 ? { kochdauer } : {}),
    speisekategorie: data.speisekategorie || data.category || data.kategorie || '',
    // Zwischenüberschriften als "### Teig" oder {type: 'heading', text: 'Teig'} (rezeptUeberschriften.js)
    ingredients: parseListe(data.ingredients || data.zutaten || [], 'ingredient'),
    steps: parseListe(data.steps || data.schritte || data.zubereitung || [], 'step')
  };

  // Validate ingredients and steps (Überschriften allein reichen nicht)
  if (anzahlOhneUeberschriften(recipe.ingredients, 'ingredient') === 0) {
    throw new Error('Rezept muss mindestens eine Zutat enthalten');
  }

  if (anzahlOhneUeberschriften(recipe.steps, 'step') === 0) {
    throw new Error('Rezept muss mindestens einen Zubereitungsschritt enthalten');
  }

  return recipe;
}

/**
 * Import recipe from JSON string
 * @param {string} jsonString - JSON string containing recipe data
 * @returns {Object} - Parsed recipe object
 */
export function importFromJSON(jsonString) {
  try {
    const data = JSON.parse(jsonString);
    return parseRecipeData(data);
  } catch (error) {
    if (error.message.includes('JSON')) {
      throw new Error('Ungültiges JSON-Format. Bitte überprüfen Sie die Eingabe.', { cause: error });
    }
    throw error;
  }
}

/**
 * Import recipe from Notion Markdown export
 * @param {string} markdownContent - Notion Markdown export content
 * @returns {Object} - Parsed recipe object
 */
export function importFromNotionMarkdown(markdownContent) {
  const recipe = parseNotionMarkdown(markdownContent);
  return parseRecipeData(recipe);
}

/**
 * Import recipe from Notion CSV export
 * @param {string} csvContent - Notion CSV export content
 * @returns {Object} - Parsed recipe object
 */
export function importFromNotionCSV(csvContent) {
  const recipe = parseNotionCSV(csvContent);
  return parseRecipeData(recipe);
}

/**
 * Auto-detect import format and parse accordingly
 * @param {string} content - Import content (JSON, Markdown, or CSV)
 * @returns {Object} - Parsed recipe object
 */
export function importRecipe(content) {
  if (!content || typeof content !== 'string') {
    throw new Error('Kein Inhalt zum Importieren');
  }

  const trimmed = content.trim();

  // Try to detect format
  // JSON: starts with { or [
  if (trimmed.startsWith('{') || trimmed.startsWith('[')) {
    return importFromJSON(trimmed);
  }

  // CSV: contains comma-separated values with headers
  const lines = trimmed.split('\n').filter(l => l.trim());
  if (lines.length >= 2 && lines[0].includes(',') && !lines[0].startsWith('#')) {
    try {
      return importFromNotionCSV(trimmed);
    } catch (error) {
      // If CSV parsing fails, fall through to Markdown
    }
  }

  // Markdown: default fallback
  // Check if it looks like Markdown (has # headings or properties)
  if (trimmed.includes('#') || trimmed.includes(':') || trimmed.includes('|')) {
    return importFromNotionMarkdown(trimmed);
  }

  throw new Error(
    'Format konnte nicht erkannt werden.\n\n' +
    'Unterstützte Formate:\n' +
    '- JSON (beginnt mit { oder [)\n' +
    '- Notion Markdown (enthält # Überschriften)\n' +
    '- CSV (komma-separierte Werte)'
  );
}

/**
 * Import recipe from URL
 * This is a placeholder for future implementation with actual URL fetching
 * For now, it provides instructions for manual import
 * @param {string} url - URL to the recipe
 * @returns {Promise<Object>} - Promise resolving to parsed recipe
 */
export async function importFromURL(url) {
  // Validate URL
  if (!url || typeof url !== 'string') {
    throw new Error('Ungültige URL');
  }

  try {
    new URL(url);
  } catch {
    throw new Error('Ungültige URL-Format');
  }

  // Check if it's a Notion URL
  if (url.includes('notion.so')) {
    throw new Error(
      'Notion-Import ist derzeit nicht direkt verfügbar.\n\n' +
      'So importieren Sie ein Notion-Rezept:\n' +
      '1. Öffnen Sie das Rezept in Notion\n' +
      '2. Klicken Sie auf "..." → "Export"\n' +
      '3. Wählen Sie "Markdown & CSV"\n' +
      '4. Extrahieren Sie die Daten manuell\n\n' +
      'Alternativ können Sie die Rezeptdaten im JSON-Format kopieren und hier einfügen.'
    );
  }

  // For other URLs, we'd need to implement fetching and parsing
  throw new Error(
    'URL-Import ist noch nicht implementiert.\n\n' +
    'Bitte verwenden Sie stattdessen den JSON-Import.'
  );
}

/**
 * Helper function to parse numbers with validation
 * @param {any} value - Value to parse
 * @param {number} min - Minimum allowed value
 * @param {number} max - Maximum allowed value
 * @returns {number} - Parsed number
 */
function parseNumber(value, min = 1, max = 10000) {
  const num = typeof value === 'number' ? value : parseInt(value);
  if (isNaN(num)) return min;
  // Allow 0 as a valid value if it's explicitly set
  if (num === 0) return 0;
  return Math.min(Math.max(num, min), max);
}

/**
 * Zutaten oder Schritte: Liste wie parseArray, Objekte ({type, text}) bleiben aber erhalten statt zu
 * "[object Object]" zu werden, und Überschriften werden zu {type: 'heading', text}.
 * @param {any} value - Liste, JSON-Text oder Text mit Trennzeichen
 * @param {'ingredient'|'step'} art
 * @returns {Array} - Texte oder, mit Überschrift, Objekte
 */
function parseListe(value, art) {
  return mitUeberschriften(Array.isArray(value) ? value : parseArray(value), art);
}

/**
 * Helper function to parse arrays
 * Handles both array and string inputs
 * @param {any} value - Value to parse as array
 * @returns {Array} - Parsed array
 */
function parseArray(value) {
  if (!value) return [];
  if (Array.isArray(value)) {
    return value
      .map(item => String(item)) // Convert to string to ensure trim() works
      .filter(item => item && item.trim());
  }
  if (typeof value === 'string') {
    // Try to parse as JSON array first
    try {
      const parsed = JSON.parse(value);
      if (Array.isArray(parsed)) {
        return parsed
          .map(item => String(item))
          .filter(item => item && item.trim());
      }
    } catch {
      // If not JSON, split by common delimiters
      return value.split(/[,;\n]/).map(item => item.trim()).filter(item => item);
    }
  }
  return [String(value)];
}

/**
 * Example recipe data for Notion structure
 * This demonstrates the expected format for import
 */
export const EXAMPLE_NOTION_RECIPE = {
  title: "Pizza Bianco al Tartufo",
  portionen: 4,
  kulinarik: ["Italienisch"],
  schwierigkeit: 3,
  kochdauer: 45,
  speisekategorie: "Hauptgericht",
  ingredients: [
    "500g Pizzateig",
    "200g Mozzarella",
    "100g Ricotta",
    "50g Parmesan",
    "2 EL Trüffelöl",
    "Salz, Pfeffer"
  ],
  steps: [
    "Ofen auf 250°C vorheizen",
    "Pizzateig ausrollen",
    "Mozzarella, Ricotta und Parmesan verteilen",
    "Mit Salz und Pfeffer würzen",
    "10-12 Minuten backen",
    "Mit Trüffelöl beträufeln und servieren"
  ]
};
