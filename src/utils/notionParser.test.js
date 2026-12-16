import {
  parseNotionMarkdown,
  parseNotionCSV,
  EXAMPLE_NOTION_MARKDOWN
} from './notionParser';

describe('notionParser', () => {
  describe('parseNotionMarkdown', () => {
    test('parses example Notion markdown correctly', () => {
      const result = parseNotionMarkdown(EXAMPLE_NOTION_MARKDOWN);

      expect(result.title).toBe('Pizza Bianco al Tartufo');
      expect(result.portionen).toBe(4);
      expect(result.kulinarik).toEqual(['Italienisch']);
      expect(result.schwierigkeit).toBe(3);
      expect(result.kochdauer).toBe(45);
      expect(result.speisekategorie).toBe('Hauptgericht');
      expect(result.ingredients).toHaveLength(6);
      expect(result.steps).toHaveLength(6);
    });

    test('extracts title from first heading', () => {
      const markdown = `# Spaghetti Carbonara

## Ingredients

- Pasta
- Eggs
`;
      const result = parseNotionMarkdown(markdown);
      expect(result.title).toBe('Spaghetti Carbonara');
    });

    test('parses ingredients from bullet list', () => {
      const markdown = `# Test Recipe

## Zutaten

- 500g Mehl
- 2 Eier
- 100ml Milch
`;
      const result = parseNotionMarkdown(markdown);
      expect(result.ingredients).toEqual(['500g Mehl', '2 Eier', '100ml Milch']);
    });

    test('parses steps from numbered list', () => {
      const markdown = `# Test Recipe

## Ingredients
- Ingredient 1

## Zubereitung

1. Mehl in eine Schüssel geben
2. Eier hinzufügen
3. Alles vermengen
`;
      const result = parseNotionMarkdown(markdown);
      expect(result.steps).toEqual([
        'Mehl in eine Schüssel geben',
        'Eier hinzufügen',
        'Alles vermengen'
      ]);
    });

    test('parses properties from key-value format', () => {
      const markdown = `# Recipe

Portionen: 6
Kulinarik: Thai, Asiatisch
Schwierigkeit: 4
Kochdauer: 60
Speisekategorie: Hauptgericht

## Ingredients
- Ingredient 1
## Steps
- Step 1
`;
      const result = parseNotionMarkdown(markdown);
      expect(result.portionen).toBe(6);
      expect(result.kulinarik).toEqual(['Thai', 'Asiatisch']);
      expect(result.schwierigkeit).toBe(4);
      expect(result.kochdauer).toBe(60);
      expect(result.speisekategorie).toBe('Hauptgericht');
    });

    test('parses properties with bold markdown formatting', () => {
      const markdown = `# Recipe

**Portionen:** 4
**Kochdauer:** 30 Minuten
**Schwierigkeit:** 2

## Ingredients
- Ingredient 1
## Steps
- Step 1
`;
      const result = parseNotionMarkdown(markdown);
      expect(result.portionen).toBe(4);
      expect(result.kochdauer).toBe(30);
      expect(result.schwierigkeit).toBe(2);
    });

    test('handles English section headings', () => {
      const markdown = `# English Recipe

## Ingredients

- 500g Flour
- 2 Eggs

## Instructions

1. Mix flour
2. Add eggs
`;
      const result = parseNotionMarkdown(markdown);
      expect(result.ingredients).toEqual(['500g Flour', '2 Eggs']);
      expect(result.steps).toEqual(['Mix flour', 'Add eggs']);
    });

    test('parses table format (Notion database export)', () => {
      const markdown = `# Recipe

| Property | Value |
|----------|-------|
| Portionen | 4 |
| Schwierigkeit | 3 |
| Kochdauer | 45 |

## Ingredients
- Ingredient 1
## Steps
- Step 1
`;
      const result = parseNotionMarkdown(markdown);
      expect(result.portionen).toBe(4);
      expect(result.schwierigkeit).toBe(3);
      expect(result.kochdauer).toBe(45);
    });

    test('extracts cooking time from text with units', () => {
      const markdown = `# Recipe

Kochdauer: 45 Minuten

## Ingredients
- Ingredient 1
## Steps
- Step 1
`;
      const result = parseNotionMarkdown(markdown);
      expect(result.kochdauer).toBe(45);
    });

    test('clamps difficulty to valid range', () => {
      const markdown1 = `# Recipe
Schwierigkeit: 0
## Ingredients
- Ingredient 1
## Steps
- Step 1
`;
      const markdown2 = `# Recipe
Schwierigkeit: 10
## Ingredients
- Ingredient 1
## Steps
- Step 1
`;

      expect(parseNotionMarkdown(markdown1).schwierigkeit).toBe(1);
      expect(parseNotionMarkdown(markdown2).schwierigkeit).toBe(5);
    });

    test('handles asterisk bullet points', () => {
      const markdown = `# Recipe

## Ingredients

* Ingredient 1
* Ingredient 2

## Steps

* Step 1
* Step 2
`;
      const result = parseNotionMarkdown(markdown);
      expect(result.ingredients).toEqual(['Ingredient 1', 'Ingredient 2']);
      expect(result.steps).toEqual(['Step 1', 'Step 2']);
    });

    test('filters out empty lines and items', () => {
      const markdown = `# Recipe

## Zutaten

- Ingredient 1
-
- Ingredient 2
-    

## Steps
- Step 1

- Step 2
`;
      const result = parseNotionMarkdown(markdown);
      expect(result.ingredients).toEqual(['Ingredient 1', 'Ingredient 2']);
      expect(result.steps).toEqual(['Step 1', 'Step 2']);
    });

    test('extracts image URL from markdown syntax', () => {
      const markdown = `# Recipe

Bild: ![Image](https://example.com/image.jpg)

## Ingredients
- Ingredient 1
## Steps
- Step 1
`;
      const result = parseNotionMarkdown(markdown);
      expect(result.image).toBe('https://example.com/image.jpg');
    });

    test('extracts image URL from plain URL', () => {
      const markdown = `# Recipe

Image: https://example.com/photo.jpg

## Ingredients
- Ingredient 1
## Steps
- Step 1
`;
      const result = parseNotionMarkdown(markdown);
      expect(result.image).toBe('https://example.com/photo.jpg');
    });

    test('throws error for invalid input', () => {
      expect(() => parseNotionMarkdown(null)).toThrow('Ungültiger Markdown-Inhalt');
      expect(() => parseNotionMarkdown('')).toThrow('Ungültiger Markdown-Inhalt');
    });

    test('handles recipe with minimal properties', () => {
      const markdown = `# Simple Recipe

## Ingredients
- Flour
## Steps
- Mix
`;
      const result = parseNotionMarkdown(markdown);
      expect(result.title).toBe('Simple Recipe');
      expect(result.ingredients).toEqual(['Flour']);
      expect(result.steps).toEqual(['Mix']);
      // Should have defaults for other properties
      expect(result.portionen).toBe(4);
      expect(result.schwierigkeit).toBe(3);
    });

    test('handles multiple cuisine types', () => {
      const markdown = `# Recipe

Kulinarik: Italienisch, Mediterran

## Ingredients
- Ingredient 1
## Steps
- Step 1
`;
      const result = parseNotionMarkdown(markdown);
      expect(result.kulinarik).toEqual(['Italienisch', 'Mediterran']);
    });

    test('removes step numbers from bullet list steps', () => {
      const markdown = `# Recipe

## Ingredients
- Ingredient 1

## Zubereitung

- 1. First step
- 2. Second step
- 3. Third step
`;
      const result = parseNotionMarkdown(markdown);
      expect(result.steps).toEqual(['First step', 'Second step', 'Third step']);
    });

    test('handles Notion export with --- separators', () => {
      const markdown = `# Pizza Bianco al Tartufo

Erstellt von: Benjamin Rousselli
Favorit: Benjamin Rousselli
Gang: Hauptspeise
Menü: Geburtstagsmenü | 28. Feb. 26

---

- **1 Teil** Pizzateig Napoletana
- **75 g** Mozzarella
- **50 g** Stracciatella di Burrata
- **½ Teelöffel** Trüffelöl
- frischer Trüffel
- Pfeffer

---

1. Arbeite mit den Fingerspitzen von der Mitte nach außen und forme den Teig durch leichtes Ziehen und Drehen zu einer gleichmäßigen Pizza.
2. Verteile den zerrupften Mozzarella auf der Pizza.
3. Backe die Pizza im gut vorgeheizten Pizzaofen, bis der Rand das typische Leopardenmuster zeigt und knusprig aufgegangen ist. Drehe sie dabei regelmäßig.
4. Hole die Pizza nach ca. 2 Minuten aus dem Ofen und garniere sie direkt vor dem Servieren mit cremiger Burrata, Trüffelöl üund fein gehobeltem Trüffel.
5. **Küchenmagie vollbracht! Genieße dein Meisterwerk und lass dich kulinarisch umarmen.**

---
`;
      const result = parseNotionMarkdown(markdown);
      
      expect(result.title).toBe('Pizza Bianco al Tartufo');
      expect(result.ingredients).toHaveLength(6);
      expect(result.ingredients[0]).toBe('1 Teil Pizzateig Napoletana');
      expect(result.ingredients[1]).toBe('75 g Mozzarella');
      expect(result.steps).toHaveLength(5);
      expect(result.steps[4]).toBe('Küchenmagie vollbracht! Genieße dein Meisterwerk und lass dich kulinarisch umarmen.');
    });

    test('removes all ** bold markers from content', () => {
      const markdown = `# Test Recipe

**Portionen:** 4
**Kulinarik:** **Italienisch**

---

- **500g** Mehl
- **2** Eier

---

1. **Mix** everything
2. **Bake** for 30 minutes

---
`;
      const result = parseNotionMarkdown(markdown);
      
      expect(result.portionen).toBe(4);
      expect(result.kulinarik).toEqual(['Italienisch']);
      expect(result.ingredients[0]).toBe('500g Mehl');
      expect(result.ingredients[1]).toBe('2 Eier');
      expect(result.steps[0]).toBe('Mix everything');
      expect(result.steps[1]).toBe('Bake for 30 minutes');
    });

    test('handles multiple --- separators correctly', () => {
      const markdown = `# Test

---

- Ingredient 1

---

1. Step 1

---

Extra content after third separator should be ignored
`;
      const result = parseNotionMarkdown(markdown);
      
      expect(result.ingredients).toEqual(['Ingredient 1']);
      expect(result.steps).toEqual(['Step 1']);
    });
  });

  describe('parseNotionCSV', () => {
    test('parses simple CSV with recipe data', () => {
      const csv = `Name,Portionen,Schwierigkeit,Kochdauer,Speisekategorie
Pizza Margherita,4,2,30,Hauptgericht`;

      const result = parseNotionCSV(csv);
      expect(result.title).toBe('Pizza Margherita');
      expect(result.portionen).toBe(4);
      expect(result.schwierigkeit).toBe(2);
      expect(result.kochdauer).toBe(30);
      expect(result.speisekategorie).toBe('Hauptgericht');
    });

    test('handles CSV with quoted values', () => {
      const csv = `Title,Kulinarik,Category
"Test Recipe","Italian, Thai","Main Course"`;

      const result = parseNotionCSV(csv);
      expect(result.title).toBe('Test Recipe');
    });

    test('throws error for invalid CSV', () => {
      expect(() => parseNotionCSV(null)).toThrow('Ungültiger CSV-Inhalt');
      expect(() => parseNotionCSV('')).toThrow('Ungültiger CSV-Inhalt');
    });

    test('throws error for CSV with only headers', () => {
      const csv = 'Name,Portionen,Schwierigkeit';
      expect(() => parseNotionCSV(csv)).toThrow('mindestens Header und eine Datenzeile');
    });

    test('handles German column names', () => {
      const csv = `Rezept,Portionen,Kulinarik
Spaghetti,4,Italienisch`;

      const result = parseNotionCSV(csv);
      expect(result.title).toBe('Spaghetti');
      expect(result.kulinarik).toEqual(['Italienisch']);
    });

    test('ignores empty values', () => {
      const csv = `Name,Portionen,Schwierigkeit,Extra
Test Recipe,4,,`;

      const result = parseNotionCSV(csv);
      expect(result.title).toBe('Test Recipe');
      expect(result.portionen).toBe(4);
      expect(result.schwierigkeit).toBe(3); // Should use default
    });
  });

  // Kochdauer = Vorbereitung + Garen, ohne Ruhezeit; ohne Zeit fehlt das Feld (kochdauer.js)
  describe('kochdauer', () => {
    const markdown = (zeiten) => `# Gulasch

${zeiten}

## Zutaten
- 1 kg Rind

## Zubereitung
1. Schmoren
`;

    test('Zubereitungszeit und Kochzeit werden addiert (bisher gewann die letzte Zeile)', () => {
      const result = parseNotionMarkdown(markdown('**Zubereitungszeit:** 20 Minuten\n**Kochzeit:** 1 Std. 30 Min.'));
      expect(result.kochdauer).toBe(120);
    });

    test('Ruhezeit zählt nicht, auch nicht als letzte Zeile', () => {
      const result = parseNotionMarkdown(markdown('Zubereitungszeit: 20 Min.\nKoch-/Backzeit: 25 Min.\nRuhezeit: 12 Std.'));
      expect(result.kochdauer).toBe(45);
    });

    test('Gesamtzeit nur, wenn beide fehlen, dann ohne Ruhezeit', () => {
      expect(parseNotionMarkdown(markdown('Kochzeit: 30 Min.\nGesamtzeit: 2 Std.')).kochdauer).toBe(30);
      expect(parseNotionMarkdown(markdown('Gesamtzeit: 2 Std. 45 Min.\nRuhezeit: 2 Std.')).kochdauer).toBe(45);
    });

    test('ohne Zeitangabe fehlt die Kochdauer (kein Ersatzwert 30)', () => {
      expect(parseNotionMarkdown(markdown('**Portionen:** 4'))).not.toHaveProperty('kochdauer');
    });

    test('Tabelle und CSV: Zeiten aus den Spalten', () => {
      const tabelle = markdown('| Zubereitungszeit | Kochzeit | Ruhezeit |\n|---|---|---|\n| 15 Min. | 40 Min. | 30 Min. |');
      expect(parseNotionMarkdown(tabelle).kochdauer).toBe(60);
      const csv = `Name,Zubereitungszeit,Kochzeit,Ruhezeit
Gulasch,20 Min.,25 Min.,1 Std.`;
      expect(parseNotionCSV(csv).kochdauer).toBe(45);
      expect(parseNotionCSV(`Name,Portionen
Gulasch,4`)).not.toHaveProperty('kochdauer');
    });

    test('Notion-Import über parseRecipeData: kein Ersatzwert', () => {
      const { importFromNotionMarkdown } = require('./recipeImport');
      expect(importFromNotionMarkdown(markdown('**Portionen:** 4'))).not.toHaveProperty('kochdauer');
      expect(importFromNotionMarkdown(markdown('Zubereitungszeit: 10 Min.\nKochzeit: 20 Min.')).kochdauer).toBe(30);
    });
  });
});
