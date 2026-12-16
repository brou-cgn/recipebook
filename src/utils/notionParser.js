/**
 * Notion Recipe Parser
 * Parses Notion exported content (Markdown format) into importable recipe JSON
 * 
 * Supported Notion structures:
 * - Headings for sections (## Zutaten, ## Ingredients, etc.)
 * - Bullet lists for ingredients and steps
 * - Tables with recipe metadata
 * - Properties from Notion databases
 */

import { UEBERSCHRIFT_PRAEFIX, istUeberschrift, istAbschnittsname, bereinigeUeberschrift } from './rezeptUeberschriften';
import { kochdauerAusAngaben, sammleZeit, zeitArt, zeitAusAngabe, zeitAusZeile } from './kochdauer';

/**
 * Zwischenüberschrift in den Abschnitten Zutaten und Zubereitung: Markdown ab „###“ oder eine Zeile ohne
 * Aufzählungszeichen, die mit Doppelpunkt endet („Für den Teig:“). „## Zubereitung“ bleibt ein Abschnittswechsel.
 * @param {string} line - getrimmte Zeile
 * @returns {string|null} - Text der Überschrift
 */
function zwischenueberschrift(line) {
  if (/^#{3,6}\s+\S/.test(line) || (!/^([-*]|\d+\.)\s/.test(line) && istUeberschrift(line, 'ingredient'))) {
    const text = bereinigeUeberschrift(line);
    return text && !istAbschnittsname(text) ? text : null;
  }
  return null;
}

/**
 * Preprocess Notion Markdown to handle special formatting
 * - Removes all ** bold markers
 * - Replaces first --- with ## Zutaten
 * - Replaces second --- with ## Zubereitung
 * - Removes third ---
 * @param {string} content - Raw Notion markdown content
 * @returns {string} - Preprocessed markdown content
 */
function preprocessNotionMarkdown(content) {
  // Remove all ** bold markers
  let processed = content.replace(/\*\*/g, '');
  
  // Replace --- separators with appropriate section headers
  let separatorCount = 0;
  const lines = processed.split('\n');
  const processedLines = lines.map(line => {
    const trimmed = line.trim();
    if (trimmed === '---') {
      separatorCount++;
      if (separatorCount === 1) {
        return '## Zutaten';
      } else if (separatorCount === 2) {
        return '## Zubereitung';
      } else {
        // Remove third and subsequent separators
        return '';
      }
    }
    return line;
  });
  
  return processedLines.join('\n');
}

/**
 * Parse Notion Markdown content into recipe data
 * @param {string} markdownContent - Notion exported Markdown content
 * @returns {Object} - Parsed recipe object
 */
export function parseNotionMarkdown(markdownContent) {
  if (!markdownContent || typeof markdownContent !== 'string') {
    throw new Error('Ungültiger Markdown-Inhalt');
  }

  // Preprocess the markdown to handle Notion-specific formatting
  const preprocessed = preprocessNotionMarkdown(markdownContent);
  const lines = preprocessed.split('\n');
  const recipe = {
    title: '',
    image: '',
    portionen: 4,
    kulinarik: [],
    schwierigkeit: 3,
    speisekategorie: '',
    ingredients: [],
    steps: []
  };
  // Zeitangaben nach Art; daraus am Ende die kochdauer (kochdauer.js)
  const zeiten = {};

  let currentSection = null;
  let inTable = false;
  let tableHeaders = [];

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i].trim();
    
    if (!line) continue;

    // Extract title from first heading (# Title)
    if (line.startsWith('# ') && !recipe.title) {
      recipe.title = line.substring(2).trim();
      continue;
    }

    // Zwischenüberschrift im Abschnitt Zutaten oder Zubereitung („### Für den Teig“, „Für den Teig:“) bleibt als
    // „### …“ erhalten; parseRecipeData macht daraus {type: 'heading'} (rezeptUeberschriften.js).
    if (currentSection === 'ingredients' || currentSection === 'steps') {
      const ueberschrift = zwischenueberschrift(line);
      if (ueberschrift) {
        recipe[currentSection].push(`${UEBERSCHRIFT_PRAEFIX}${ueberschrift}`);
        continue;
      }
    }

    // Detect section headings
    if (line.startsWith('## ')) {
      const heading = line.substring(3).trim().toLowerCase();
      currentSection = detectSection(heading);
      inTable = false;
      continue;
    }

    // Handle table format (Notion database properties)
    if (line.includes('|')) {
      if (!inTable) {
        // First line of table - extract headers
        tableHeaders = line.split('|').map(h => h.trim()).filter(h => h);
        inTable = true;
        // Skip separator line (next line with dashes)
        if (i + 1 < lines.length && lines[i + 1].includes('---')) {
          i++;
        }
        continue;
      } else {
        // Table data row
        const values = line.split('|').map(v => v.trim()).filter(v => v);
        parseTableRow(recipe, tableHeaders, values, zeiten);
        continue;
      }
    } else {
      inTable = false;
    }

    // Handle bullet points (- or * for lists)
    if (line.match(/^[-*]\s+/)) {
      const content = line.replace(/^[-*]\s+/, '').trim();
      if (!content) continue;

      if (currentSection === 'ingredients') {
        recipe.ingredients.push(content);
      } else if (currentSection === 'steps') {
        // Remove step numbers if present
        const stepContent = content.replace(/^\d+\.\s*/, '');
        recipe.steps.push(stepContent);
      }
      continue;
    }

    // Handle numbered lists for steps
    if (line.match(/^\d+\.\s+/)) {
      const stepContent = line.replace(/^\d+\.\s*/, '').trim();
      if (stepContent) {
        recipe.steps.push(stepContent);
      }
      continue;
    }

    // Zeitangabe, auch mit Zeichen im Namen („Koch-/Backzeit: 30 Min.“)
    const zeit = zeitAusZeile(line);
    if (zeit) {
      sammleZeit(zeiten, zeit);
      continue;
    }

    // Extract property-value pairs (Notion database properties in text format)
    // Format: "Property: Value" or "**Property:** Value"
    const propertyMatch = line.match(/^(?:\*\*)?([A-Za-zäöüÄÖÜß\s]+)(?:\*\*)?:\s*(.+)$/);
    if (propertyMatch) {
      const [, key, value] = propertyMatch;
      parseProperty(recipe, key.trim().toLowerCase(), value.trim(), zeiten);
    }
  }

  setzeKochdauer(recipe, zeiten);
  return recipe;
}

/**
 * Kochdauer aus den gesammelten Zeitangaben: Zubereitungszeit + Kochzeit (aufgerundet), Ruhezeit nie, die
 * Gesamtzeit nur, wenn beide fehlen. Ohne Zeit fehlt das Feld (kein Ersatzwert).
 * @param {Object} recipe
 * @param {Object} zeiten
 */
function setzeKochdauer(recipe, zeiten) {
  const kochdauer = kochdauerAusAngaben(zeiten);
  if (kochdauer) recipe.kochdauer = kochdauer;
}

/**
 * Detect section type from heading text
 * @param {string} heading - Section heading text
 * @returns {string|null} - Section type or null
 */
function detectSection(heading) {
  const ingredientKeywords = ['zutaten', 'ingredients', 'ingredienti', 'ingrédients'];
  const stepKeywords = ['zubereitung', 'anleitung', 'schritte', 'steps', 'directions', 'instructions', 'preparation'];

  if (ingredientKeywords.some(keyword => heading.includes(keyword))) {
    return 'ingredients';
  }
  if (stepKeywords.some(keyword => heading.includes(keyword))) {
    return 'steps';
  }
  return null;
}

/**
 * Parse a table row and extract recipe properties
 * @param {Object} recipe - Recipe object to update
 * @param {Array} headers - Table headers
 * @param {Array} values - Table values
 * @param {Object} zeiten - Zeitangaben nach Art (sammleZeit), wird ergänzt
 */
function parseTableRow(recipe, headers, values, zeiten) {
  // Check if this is a property-value table (first column is property name)
  if (headers.length === 2 && 
      (headers[0].toLowerCase() === 'property' || headers[0].toLowerCase() === 'eigenschaft' ||
       headers[1].toLowerCase() === 'value' || headers[1].toLowerCase() === 'wert')) {
    // Property-value format: first column is property name, second is value
    if (values.length >= 2) {
      parseProperty(recipe, values[0], values[1], zeiten);
    }
  } else {
    // Standard table format: headers are property names, values are in columns
    for (let i = 0; i < Math.min(headers.length, values.length); i++) {
      const header = headers[i];
      const value = values[i];
      parseProperty(recipe, header, value, zeiten);
    }
  }
}

/**
 * Parse a property and update recipe object
 * @param {Object} recipe - Recipe object to update
 * @param {string} key - Property key
 * @param {string} value - Property value
 * @param {Object} zeiten - Zeitangaben nach Art (sammleZeit), wird ergänzt
 */
function parseProperty(recipe, key, value, zeiten = {}) {
  // Clean up value (remove markdown formatting)
  const cleanValue = value.replace(/\*\*/g, '').replace(/\*/g, '').trim();

  // Map various property names to recipe fields
  const keyLower = key.toLowerCase();

  // Portionen / Servings
  if (keyLower.includes('portion') || keyLower.includes('serving')) {
    const num = parseInt(cleanValue);
    if (!isNaN(num)) recipe.portionen = num;
  }
  
  // Kulinarik / Cuisine
  else if (keyLower.includes('kulinarik') || keyLower.includes('cuisine') || keyLower.includes('küche')) {
    // Handle comma-separated values
    const cuisines = cleanValue.split(',').map(c => c.trim()).filter(c => c);
    if (cuisines.length > 0) {
      recipe.kulinarik = cuisines;
    }
  }
  
  // Schwierigkeit / Difficulty
  else if (keyLower.includes('schwierigkeit') || keyLower.includes('difficulty')) {
    const num = extractNumber(cleanValue, 1, 5);
    if (num) recipe.schwierigkeit = num;
  }
  
  // Zeitangaben (Zubereitungszeit, Kochzeit, Ruhezeit, Gesamtzeit, Kochdauer) sammeln; setzeKochdauer rechnet
  else if (zeitArt(keyLower)) {
    sammleZeit(zeiten, zeitAusAngabe(keyLower, cleanValue));
  }
  
  // Speisekategorie / Category
  else if (keyLower.includes('kategorie') || keyLower.includes('category') || 
           keyLower.includes('type') || keyLower.includes('speise')) {
    recipe.speisekategorie = cleanValue;
  }
  
  // Image URL
  else if (keyLower.includes('bild') || keyLower.includes('foto') || 
           keyLower.includes('image') || keyLower.includes('photo')) {
    // Extract URL from markdown image syntax if present
    const urlMatch = cleanValue.match(/\(([^)]+)\)/);
    if (urlMatch) {
      recipe.image = urlMatch[1];
    } else if (cleanValue.startsWith('http')) {
      recipe.image = cleanValue;
    }
  }
}

/**
 * Extract number from text (handles various formats)
 * @param {string} text - Text containing number
 * @param {number} min - Minimum value
 * @param {number} max - Maximum value
 * @returns {number|null} - Extracted number or null
 */
function extractNumber(text, min = 0, max = 10000) {
  // Extract first number from text
  const match = text.match(/\d+/);
  if (!match) return null;
  
  const num = parseInt(match[0]);
  if (isNaN(num)) return null;
  
  // Clamp to range
  return Math.min(Math.max(num, min), max);
}

/**
 * Parse Notion database export (CSV format)
 * @param {string} csvContent - CSV content from Notion export
 * @returns {Object} - Parsed recipe object
 */
export function parseNotionCSV(csvContent) {
  if (!csvContent || typeof csvContent !== 'string') {
    throw new Error('Ungültiger CSV-Inhalt');
  }

  const lines = csvContent.split('\n').filter(line => line.trim());
  if (lines.length < 2) {
    throw new Error('CSV muss mindestens Header und eine Datenzeile enthalten');
  }

  // Parse CSV (simple parser, doesn't handle complex cases)
  const headers = parseCSVLine(lines[0]);
  const values = parseCSVLine(lines[1]); // Take first recipe only

  const recipe = {
    title: '',
    image: '',
    portionen: 4,
    kulinarik: [],
    schwierigkeit: 3,
    speisekategorie: '',
    ingredients: [],
    steps: []
  };
  const zeiten = {};

  // Map CSV columns to recipe properties
  for (let i = 0; i < Math.min(headers.length, values.length); i++) {
    const header = headers[i].toLowerCase();
    const value = values[i];

    if (!value) continue;

    // Title/Name
    if (header.includes('name') || header.includes('title') || header.includes('rezept')) {
      recipe.title = value;
    }
    // Parse other properties
    else {
      parseProperty(recipe, header, value, zeiten);
    }
  }

  setzeKochdauer(recipe, zeiten);
  return recipe;
}

/**
 * Simple CSV line parser
 * @param {string} line - CSV line
 * @returns {Array} - Parsed values
 */
function parseCSVLine(line) {
  const values = [];
  let currentValue = '';
  let inQuotes = false;

  for (let i = 0; i < line.length; i++) {
    const char = line[i];

    if (char === '"') {
      inQuotes = !inQuotes;
    } else if (char === ',' && !inQuotes) {
      values.push(currentValue.trim());
      currentValue = '';
    } else {
      currentValue += char;
    }
  }

  // Add last value
  if (currentValue || line.endsWith(',')) {
    values.push(currentValue.trim());
  }

  return values;
}

/**
 * Example Notion Markdown export for reference
 */
export const EXAMPLE_NOTION_MARKDOWN = `# Pizza Bianco al Tartufo

**Portionen:** 4
**Kulinarik:** Italienisch
**Schwierigkeit:** 3
**Kochdauer:** 45 Minuten
**Speisekategorie:** Hauptgericht

## Zutaten

- 500g Pizzateig
- 200g Mozzarella
- 100g Ricotta
- 50g Parmesan
- 2 EL Trüffelöl
- Salz, Pfeffer

## Zubereitung

1. Ofen auf 250°C vorheizen
2. Pizzateig ausrollen
3. Mozzarella, Ricotta und Parmesan verteilen
4. Mit Salz und Pfeffer würzen
5. 10-12 Minuten backen
6. Mit Trüffelöl beträufeln und servieren
`;
