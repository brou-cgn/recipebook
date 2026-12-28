# Import und OCR

## AI OCR Integration Guide

_Quelle: `AI_OCR_INTEGRATION.md` (zusammengeführt)._

### 🔒 Wichtig: Cloud Functions Setup erforderlich!

**Die AI OCR Funktionalität läuft jetzt sicher über Firebase Cloud Functions!**

Dieser Leitfaden zeigt, wie die sichere AI-Enhanced OCR mit Firebase Cloud Functions in die RecipeBook-Anwendung integriert wird.

### Warum Cloud Functions?

✅ **Sicherheit**: API-Keys bleiben serverseitig  
✅ **Kostenkontrolle**: Rate Limiting verhindert Missbrauch  
✅ **Authentifizierung**: Nur berechtigte Nutzer  
✅ **Validierung**: Serverseitige Prüfung der Eingaben  

### Voraussetzungen

1. **Firebase Projekt** mit Cloud Functions aktiviert
2. **Google Gemini API Key**
   - Kostenlos unter https://aistudio.google.com/ erstellen
   - Großzügiges kostenloses Tier: ~10.000+ Anfragen/Monat
   - Keine Kreditkarte erforderlich
3. **Firebase CLI** installiert
   ```bash
   npm install -g firebase-tools
   firebase login
   ```

### Setup (Schnellstart)

#### 1. Firebase Cloud Functions deployen

```bash
## Im Projektverzeichnis
cd functions
npm install

## Gemini API-Key als Secret setzen
firebase functions:secrets:set GEMINI_API_KEY
## Gib deinen Gemini API-Key ein wenn gefragt

## Functions deployen
firebase deploy --only functions
```

#### 2. Firestore Security Rules aktualisieren

Füge die Regel für Rate Limiting hinzu:

```javascript
rules_version = '2';
service cloud.firestore {
  match /databases/{database}/documents {
    // Bestehende Regeln...
    
    // Rate Limiting für AI Scans
    match /aiScanLimits/{document=**} {
      allow read, write: if request.auth != null;
    }
  }
}
```

Deploy die Rules:
```bash
firebase deploy --only firestore:rules
```

#### 3. App starten

```bash
npm start
```

Die App verbindet sich automatisch mit den deployed Cloud Functions!

### Lokale Entwicklung

Für lokale Tests ohne Deployment:

```bash
## Terminal 1: Functions Emulator
cd functions
firebase emulators:start --only functions

## Terminal 2: React App
npm start
```

Die App erkennt automatisch den lokalen Emulator.

### Aufbau

Fotos und Text wertet nur noch die KI aus, über Cloud Functions. Die Texterkennung im Browser (Tesseract) gibt es seit
28.12.2026 nicht mehr; sie war schon lange an keiner Seite mehr angeschlossen (Tech-Check P4).

- `src/components/OcrScanModal.js`: Oberfläche für Fotos, ein oder mehrere Bilder.
- `src/utils/importRunners.js`: führt die Importe aus, auch im Hintergrund.
- `src/utils/aiOcrService.js`: ruft die Cloud Functions auf (`recognizeRecipeWithAI`, `scanRecipesWithAI`,
  `processHtmlWithGemini`).
- `src/utils/ocrParser.js`: macht aus der Antwort ein Rezept (`buildRecipeFromAiResult`). `parseOcrText` wertet Text
  ohne KI aus und springt nur ein, wenn die KI bei einer Import-Seite ausfällt.

```javascript
import { recognizeRecipeWithAI } from './utils/aiOcrService';

const result = await recognizeRecipeWithAI(imageBase64, {
  language: 'de', // oder 'en': nur ein Hinweis für die Erkennung, das Rezept kommt immer deutsch (Tech-Check F23)
  onProgress: (prozent) => setScanProgress(prozent),
});
```

### Troubleshooting

#### Problem: "API key not configured"
**Lösung:** Stelle sicher, dass der Gemini API-Key als Firebase Functions Secret konfiguriert ist:

```bash
firebase functions:secrets:set GEMINI_API_KEY
firebase deploy --only functions
```

#### Problem: "Quota exceeded"
**Lösung:** Warte bis zum nächsten Monat oder upgrade deinen Plan.

#### Problem: "Failed to parse recipe data"
**Lösung:** Das Bild enthält wahrscheinlich kein gültiges Rezept oder ist schwer lesbar.

#### Problem: CORS-Fehler
**Lösung:** Gemini API sollte keine CORS-Probleme verursachen. Prüfe deine Netzwerk-Konfiguration.

### Support & Weitere Informationen

- [Gemini API Dokumentation](https://ai.google.dev/gemini-api/docs)
- [AI OCR Analyse-Dokument](../archive/AI_OCR_PLATTFORMEN_ANALYSE.md) (Stand vor der Entscheidung für Gemini)

---


## AI OCR Integration in OcrScanModal

_Quelle: `AI_OCR_USAGE.md` (zusammengeführt)._

### Überblick

Die `OcrScanModal` Komponente erkennt Rezepte auf Fotos mit Google Gemini über Firebase Cloud Functions.

### 🔒 Sicherheitsverbesserung: Cloud Functions

**WICHTIG**: Der Gemini API-Key wird jetzt sicher serverseitig in Firebase Cloud Functions gespeichert, nicht mehr im Frontend!

#### Vorteile der Cloud Function-Implementierung

✅ **Sicherheit**: API-Key ist nicht im Browser sichtbar  
✅ **Kostenkontrolle**: Rate Limiting verhindert Missbrauch  
✅ **Authentifizierung**: Nur eingeloggte Nutzer können AI OCR nutzen  
✅ **Validierung**: Bildgröße und -typ werden serverseitig geprüft  

#### Rate Limits

- **Authentifizierte Nutzer**: 20 Scans pro Tag
- **Gast-Nutzer (Anonymous Auth)**: 5 Scans pro Tag

### Setup und Konfiguration

#### 1. Firebase Cloud Functions einrichten

```bash
## API-Key als Secret setzen
firebase functions:secrets:set GEMINI_API_KEY

## Oder über Firebase Console:
## Firebase Console → Functions → Secrets → Add secret
## Name: GEMINI_API_KEY
## Wert: [Dein Gemini API-Key]
```

#### 2. Cloud Functions deployen

```bash
## Alle Functions deployen
firebase deploy --only functions

## Oder nur die scanRecipeWithAI Function
firebase deploy --only functions:scanRecipeWithAI
```

#### 3. Gemini API-Key erhalten

1. Gehe zu [Google AI Studio](https://aistudio.google.com/)
2. Erstelle einen API-Key
3. Setze den Key als Firebase Secret (siehe Schritt 1)

#### 4. Firestore-Regeln aktualisieren (falls nötig)

Die Cloud Function benötigt Schreibzugriff auf die `aiScanLimits` Collection für Rate Limiting:

```javascript
rules_version = '2';
service cloud.firestore {
  match /databases/{database}/documents {
    // Andere Regeln...
    
    match /aiScanLimits/{document=**} {
      allow read, write: if request.auth != null;
    }
  }
}
```

### Technische Details

#### Datenstruktur

Das AI-Ergebnis hat folgende Struktur:

```javascript
{
  title: string,
  servings: number,
  prepTime: string,
  cookTime: string,
  difficulty: number (1-5),
  cuisine: string,
  category: string,
  tags: string[],
  ingredients: string[],
  steps: string[],
  notes: string
}
```

Dies wird beim Import in das Recipe-Format konvertiert:

```javascript
{
  title: aiResult.title,
  ingredients: aiResult.ingredients,
  steps: aiResult.steps,
  portionen: aiResult.servings,
  kochdauer: kochdauerAus(aiResult.prepTime, aiResult.cookTime), // fehlt ohne Zeit
  kulinarik: [aiResult.cuisine],
  schwierigkeit: aiResult.difficulty,
  speisekategorie: aiResult.category
}
```

#### Kochdauer

`kochdauer` ist **Vorbereitung + Garen in Minuten, ohne Ruhe-, Kühl-, Geh- und Marinierzeit**. Ist keine Zeit
bekannt, fehlt das Feld; einen Ersatzwert (früher 30) gibt es nicht. Der Helfer steht zweimal mit gleichen
Ergebnissen: `functions/shared/kochdauer.js` (Server) und `src/utils/kochdauer.js` (Client), geprüft durch
`src/utils/kochdauer.test.js`.

- `minutenAus(wert)` liest Zahlen, „30 min“, „1 Std. 30 Min.“, „1,5 Std.“, „PT1H30M“; bei Spannen wie
  „30-40 Minuten“ gilt der kleinere Wert. Hier wird nicht gerundet.
- `kochdauerAus(vorbereitung, garen)` addiert beide Zeiten, nimmt sonst die eine, sonst `null`, und **rundet die
  Summe immer auf**: bis 45 Minuten auf 5er-Schritte, bis 120 auf 15er, bis 300 auf 30er, darüber auf 60er
  (41 → 45, 46 → 60, 121 → 150, 301 → 360).
- Nicht gerundet werden von Hand eingetragene Werte, eine ausdrücklich übergebene `kochdauer` bei
  `addRecipeViaAPI` und die Werte aus dem CSV-Import.

Gemini liefert `zubereitungszeit` und `kochzeit` getrennt. Was hineingehört, regelt `ZEITEN_REGEL`
(`functions/shared/kochdauer.js`). Sie wird im Code hinter den Prompt aus den Einstellungen gehängt, an denselben
Stellen wie die Regel zu Zwischenüberschriften, und geht dem Beispiel im Prompt vor:
- `zubereitungszeit` = aktive Vorbereitung ohne Garen, `kochzeit` = Kochen, Braten, Backen; Ruhezeiten in keinem Feld.
- Nennt die Quelle die Kochzeit ausdrücklich, wird eine Gesamtzeit nicht benutzt.
- Gibt es eine Gesamtzeit, aber keine Kochzeit: erst die Ruhezeiten aus Quelle und Schritten abziehen; mit
  Zubereitungszeit ist `kochzeit` = Rest minus Zubereitungszeit (wenn größer 0, sonst `null`), ohne kommt der Rest
  ganz in `zubereitungszeit`.
- Stehen Zeiten nur in den Schritten: `kochzeit` = Summe der nacheinander laufenden Garzeiten (parallele einmal),
  `zubereitungszeit` in 5er-Schritten geschätzt. Steht nirgends eine Zeit: beide `null`.

JSON-LD wertet der Server nicht selbst aus, sondern gibt Zubereitungs-, Koch- und Gesamtzeit als Text an Gemini
(`functions/shared/htmlExtraction.js`). Der Client-Parser `parseJsonLdRecipe` rechnet ohne `cookTime` mit
`totalTime` minus `prepTime`. Der Text-Parser ohne KI (`parseOcrText`) addiert Zubereitungs- und Kochzeit,
ignoriert Ruhezeiten und nimmt die Gesamtzeit (ohne Ruhezeiten) nur, wenn beide fehlen; eine Zeile „Kochdauer:“
gilt unverändert.

### Migration & Entwicklung

#### Lokale Entwicklung mit Emulator

Für lokale Tests mit Firebase Functions Emulator:

```bash
## Functions Emulator starten
cd functions
npm install
firebase emulators:start --only functions

## In einem anderen Terminal die App starten
npm start
```

Der Emulator läuft standardmäßig auf `http://localhost:5001`. Die Frontend-App wird automatisch die lokalen Functions verwenden.

#### Kosten & Limits

- **Firebase Cloud Functions**: Großzügiger Free Tier (2M Invocations/Monat)
- **Gemini API**: Großzügiges kostenloses Kontingent ([Google AI Pricing](https://ai.google.dev/pricing))
- **Rate Limiting**: Schutz vor übermäßiger Nutzung (20/Tag für User, 5/Tag für Gäste)
- **Privacy**: Bilder werden sicher über Firebase an Google gesendet
- **Geschwindigkeit**: 2-5 Sekunden pro Bild

**Hinweis**: API-Limits können sich ändern. Bitte prüfen Sie die aktuelle Dokumentation.

### Fehlerbehandlung

Die Cloud Function gibt strukturierte Fehler zurück:

- `unauthenticated`: Benutzer muss eingeloggt sein
- `resource-exhausted`: Rate Limit überschritten
- `invalid-argument`: Ungültige Bilddaten (zu groß, falscher Typ)
- `failed-precondition`: API-Key nicht konfiguriert
- `unavailable`, `deadline-exceeded`, `internal`: Die KI hat nicht oder nicht rechtzeitig geantwortet; den Grund nennt
  `details.grund` (für alle KI-Functions in `functions/shared/geminiAufruf.js`)

## CSV Import Feature

_Quelle: `CSV_IMPORT_GUIDE.md` (zusammengeführt)._

### Overview

The CSV import feature allows users to import multiple recipes at once from a CSV file. This is useful for bulk importing recipes from spreadsheets or other sources.

### How to Use

1. Navigate to "Neues Rezept" (New Recipe) form
2. Click the "Import" button
3. In the import dialog, click on "📄 CSV-Datei hochladen (Bulk-Import)"
4. Select your CSV file
5. Review the preview showing how many recipes were found
6. Click "Importieren" to complete the import
7. All recipes will be imported and marked as draft

### CSV Format

#### Required Columns

- **Name**: Recipe title (required)
- **Zutat1** to **Zutat31**: Ingredients (at least one required)
- **Zubereitungsschritt1** to **Zubereitungsschritt27**: Preparation steps (at least one required)

#### Optional Columns

- **Erstellt am**: Creation date (format: YYYY-MM-DD)
- **Erstellt von**: Author name
- **Kulinarik**: Cuisine types (comma-separated, e.g., "Italienisch,Klassisch")
- **Speisenkategorie**: Meal categories (comma-separated, e.g., "Hauptgericht,Vegetarisch")
- **Portionen**: Portion size with unit (e.g., "4 Portionen", "6 Personen")
- **Zubereitung**: Kochdauer in Minuten. Die Spalte muss **Vorbereitung + Garen** enthalten (ohne Ruhe-, Kühl-,
  Geh- und Marinierzeit). Der Wert wird unverändert übernommen, nicht gerundet; ist die Zelle leer oder keine Zahl,
  fehlt die Kochdauer (kein Ersatzwert 30).
- **Schwierigkeit**: Difficulty level (1-5 stars)

#### Special Formatting

##### Headers for Ingredients and Steps

Items starting with `###` are treated as section headers:

```csv
Zutat1,Zutat2,Zutat3
###Teig,500g Mehl,200ml Wasser
```

This creates:
- A heading "Teig"
- Regular ingredients "500g Mehl" and "200ml Wasser"

Same applies to preparation steps.

### Example CSV

**Comma-delimited example:**

```csv
Name,Erstellt am,Erstellt von,Kulinarik,Speisenkategorie,Portionen,Zubereitung,Schwierigkeit,Zutat1,Zutat2,Zutat3,Zubereitungsschritt1,Zubereitungsschritt2
Spaghetti Carbonara,2024-01-15,Max Mustermann,"Italienisch,Klassisch",Hauptgericht,4 Portionen,30,3,400g Spaghetti,200g Speck,4 Eier,Nudeln kochen,Sauce zubereiten
Pizza Margherita,2024-01-16,Anna Müller,Italienisch,"Hauptgericht,Vegetarisch",2 Portionen,25,2,###Teig,300g Mehl,Hefe,Teig zubereiten,Backen
```

**Semicolon-delimited example:**

```csv
Name;Erstellt am;Erstellt von;Kulinarik;Speisenkategorie;Portionen;Zubereitung;Schwierigkeit;Zutat1;Zutat2;Zutat3;Zubereitungsschritt1;Zubereitungsschritt2
Spaghetti Carbonara;2024-01-15;Max Mustermann;Italienisch, Klassisch;Hauptgericht;4 Portionen;30;3;400g Spaghetti;200g Speck;4 Eier;Nudeln kochen;Sauce zubereiten
Pizza Margherita;2024-01-16;Anna Müller;Italienisch;Hauptgericht, Vegetarisch;2 Portionen;25;2;###Teig;300g Mehl;Hefe;Teig zubereiten;Backen
```

**Example with German umlauts:**

```csv
Name;Portionen;Schwierigkeit;Zutat1;Zutat2;Zutat3;Zubereitungsschritt1;Zubereitungsschritt2
Käsespätzle;4;3;500g Mehl;250g Käse;Butter;Teig kneten und Spätzle formen;Mit Käse überbacken
Apfelstrudel;6;4;6 Äpfel;200g Mürbeteig;Zucker;Äpfel schälen und würfeln;Im Ofen backen
Öl-Brot;2;1;300g Mehl;50ml Öl;Salz;Mehl mit Öl verkneten;Backen
```

German special characters (ä, ö, ü, ß, Ä, Ö, Ü) are fully supported and will be correctly imported regardless of the file encoding (UTF-8, Windows-1252, or ISO-8859-1).

### Field Mapping

| CSV Column | Recipe Field | Type | Notes |
|------------|--------------|------|-------|
| Name | title | String | Required |
| Erstellt am | createdAtStr | String | Stored as string for reference |
| Erstellt von | authorName | String | Stored for reference; actual authorId is current user |
| Kulinarik | kulinarik | Array | Split by comma |
| Speisenkategorie | speisekategorie | Array | Split by comma |
| Portionen | portionen, portionUnitId | Number, String | Parsed to extract number and unit |
| Zubereitung | kochdauer | Number | Vorbereitung + Garen in Minuten, unverändert; leer: Feld fehlt |
| Schwierigkeit | schwierigkeit | Number | 1-5 range |
| Zutat1-31 | ingredients | Array | Objects with {type, text} |
| Zubereitungsschritt1-27 | steps | Array | Objects with {type, text} |

### Privacy

All recipes imported via CSV are automatically marked as **draft** (`isPrivate: true`). This ensures that bulk imports don't accidentally expose personal recipes.

### Error Handling

- If some recipes in the CSV file fail to import, the import will continue with the valid recipes
- A summary will show how many recipes succeeded and which ones failed
- Failed recipes will display the recipe title and error message
- Common errors:
  - Missing recipe name
  - No ingredients
  - No preparation steps
  - Invalid CSV format

### Technical Details

- **File Format**: CSV (`.csv` extension)
- **Character Encoding**: 
  - Automatic encoding detection for maximum compatibility
  - Supports UTF-8, Windows-1252 (Excel default in German locale), and ISO-8859-1
  - UTF-8 BOM is automatically detected and removed
  - **German umlauts (ä, ö, ü, ß) are fully supported** regardless of file encoding
- **Delimiter Support**: Both comma (`,`) and semicolon (`;`) delimiters are supported with automatic detection
- **Quote Handling**: Supports quoted values for fields containing delimiters
- **Escape Sequences**: Supports `""` for literal quotes within quoted fields
- **Maximum Fields**: 31 ingredients, 27 preparation steps
- **Validation**: Validates file extension and MIME type before processing
- **Step Numbering**: Automatic numbering (e.g., "1. ", "2) ", "3 - ") is automatically stripped from preparation steps during import
- **Category Images**: If category images are configured in settings, they will be automatically applied to recipes based on their meal category

#### Delimiter Detection

The CSV parser automatically detects whether your file uses commas or semicolons as delimiters by analyzing the header row. This means you can use either format:

**Comma-delimited CSV:**
```csv
Name,Portionen,Zutat1,Zubereitungsschritt1
Spaghetti Carbonara,4,400g Spaghetti,Nudeln kochen
```

**Semicolon-delimited CSV:**
```csv
Name;Portionen;Zutat1;Zubereitungsschritt1
Spaghetti Carbonara;4;400g Spaghetti;Nudeln kochen
```

**Note**: When using comma-separated values within fields (e.g., for Kulinarik or Speisenkategorie), commas are always used to separate multiple values, regardless of the main CSV delimiter:

```csv
Name;Kulinarik;Zutat1;Zubereitungsschritt1
Pizza Margherita;"Italienisch, Vegetarisch";300g Mehl;Teig zubereiten
```

### Implementation Files

- **Parser**: `src/utils/csvBulkImport.js`
- **Tests**: `src/utils/csvBulkImport.test.js`
- **UI Component**: `src/components/RecipeImportModal.js`
- **Handler**: `src/App.js` - `handleBulkImportRecipes()`

## Multi-Image Import für Instagram-Rezepte

_Quelle: `MULTI_IMAGE_IMPORT.md` (zusammengeführt)._

### Feature-Beschreibung

Ermöglicht das gleichzeitige Hochladen mehrerer Screenshots von Instagram-Posts, um alle Rezeptinformationen (Bild, Caption, Kommentare) automatisch zu kombinieren.

### Verwendung

#### Schritt 1: Screenshots erstellen
1. **Instagram Post öffnen**
2. **Screenshot 1**: Rezeptbild + Caption
3. **Screenshot 2**: Kommentarbereich scrollen + Screenshot
4. **Screenshot 3** (optional): Weitere Kommentare

#### Schritt 2: In RecipeBook importieren
1. **"+ Rezept hinzufügen"** klicken
2. **"📁 Bild(er) hochladen"** wählen
3. **Alle Screenshots auswählen** (Strg/Cmd + Klick)
4. **Warten** während OCR alle Bilder verarbeitet
5. **Ergebnis prüfen** - alle Infos sind kombiniert!

### Technische Details

#### Duplikat-Erkennung
- Verwendet Levenshtein-Distanz
- Ähnlichkeit > 80% = Duplikat
- Behält die erste Variante

#### Merge-Strategie
- **Titel**: Vom ersten Bild
- **Zutaten**: Alle Bilder kombiniert, Duplikate entfernt
- **Schritte**: Alle Bilder kombiniert, Duplikate entfernt
- **Meta-Daten**: Erstes vollständiges Ergebnis gewinnt

#### Batch-Processing
- Sequentielle Verarbeitung (ein Bild nach dem anderen)
- Fortschrittsanzeige für jedes Bild
- Fehlerbehandlung pro Bild (fehlerhafte werden übersprungen)

### Beispiel-Workflow

```
Instagram Post mit 150 Zeilen Text:
├── Screenshot 1: Titel + erste 50 Zeilen
├── Screenshot 2: Zeilen 51-100 (Kommentare)
└── Screenshot 3: Zeilen 101-150 (mehr Kommentare)

↓ OCR + AI Processing ↓

Vollständiges Rezept:
✓ Titel erkannt
✓ 12 Zutaten (aus allen 3 Bildern)
✓ 8 Schritte (aus allen 3 Bildern)
✓ 0 Duplikate
```

### Tipps

#### Beste Ergebnisse
✅ Screenshots in chronologischer Reihenfolge benennen
✅ Gute Beleuchtung beim Screenshot
✅ Hochformat bevorzugt
✅ Maximal 5 Bilder gleichzeitig

#### Häufige Probleme
❌ Zu viele Bilder (>10) → Langsam
❌ Unscharfe Screenshots → Schlechte OCR-Qualität
❌ Unterschiedliche Sprachen → Inkonsistente Ergebnisse

### Kompatibilität

- ✅ Desktop: Chrome, Firefox, Safari, Edge
- ✅ Mobile: iOS Safari, Chrome Mobile
- ✅ AI OCR (Gemini Vision)

### Hinweise

#### Wichtig
- **Rate Limits**: AI OCR hat Tageslimits (20/Tag User, 5/Tag Gast)
- **Performance**: Jedes Bild dauert 2-5 Sekunden
- **Duplikate**: Merge ist nicht perfekt, manuelle Prüfung empfohlen

#### Zukünftige Erweiterungen
1. **Smart Ordering**: AI erkennt automatisch richtige Reihenfolge
2. **Audio Support**: Kombination mit Reel-Transkripten
3. **URL Import**: Direkt von Instagram URL alle Quellen laden

## Text-Parser ohne KI (`parseOcrText`)

Springt nur ein, wenn die KI bei einer Import-Seite ausfällt (`parseRecipeImportPage` in `src/utils/webImportService.js`).

#### Smart Bullet Point Handling

The OCR parser now intelligently filters out standalone bullet points that don't contain text. This prevents false step/ingredient entries from OCR artifacts.

**Example:**
```
Input OCR text:
-
200g Mehl
•
2 Eier
*

Output:
ingredients: ["200g Mehl", "2 Eier"]
```

#### Intelligent Step Merging

Recipe preparation steps are now merged intelligently based on:
1. **Numbering** (1., 2., 3., etc.) - Always starts a new step
2. **Sentence Endings** (. ! ?) - Starts a new step for non-numbered lines
3. **Line Continuation** - Lines without sentence endings are merged with the current step

This reduces false step subdivisions caused by line breaks in OCR text.

**Example 1: Numbered Steps with Multiple Lines**
```
Input OCR text:
1. Den Backofen auf 180°C
Ober-/Unterhitze vorheizen.
Ein Backblech mit
Backpapier auslegen.
2. In einer Schüssel Mehl
und Zucker vermischen

Output:
steps: [
  "Den Backofen auf 180°C Ober-/Unterhitze vorheizen. Ein Backblech mit Backpapier auslegen.",
  "In einer Schüssel Mehl und Zucker vermischen"
]
```

**Example 2: Non-Numbered Steps with Sentence Endings**
```
Input OCR text:
Preheat the oven to 180°C.
Mix flour and sugar together.
Bake for 20 minutes.

Output:
steps: [
  "Preheat the oven to 180°C.",
  "Mix flour and sugar together.",
  "Bake for 20 minutes."
]
```

**Example 3: Multi-Line Steps Without Numbering or Punctuation**
```
Input OCR text:
Preheat the oven and
prepare the baking sheet
Mix all ingredients

Output:
steps: [
  "Preheat the oven and prepare the baking sheet Mix all ingredients"
]

Note: Without sentence endings or numbering, ALL lines are merged into a single step.
This is a limitation of pure text-based parsing without semantic understanding.

BEST PRACTICE: Always use proper punctuation to separate steps:

Input with periods (recommended):
Preheat the oven and prepare the baking sheet.
Mix all ingredients.

Output:
steps: [
  "Preheat the oven and prepare the baking sheet.",
  "Mix all ingredients."
]

Or use numbering:

Input with numbering (recommended):
1. Preheat the oven and prepare the baking sheet
2. Mix all ingredients

Output:
steps: [
  "Preheat the oven and prepare the baking sheet",
  "Mix all ingredients"
]
```

#### Supported Text Patterns

**Section Headers:**
- German: `Zutaten`, `Zubereitung`, `Anleitung`, `Schritte`
- English: `Ingredients`, `Instructions`, `Directions`, `Steps`, `Preparation`, `Method`

**List Markers:**
- Bullet points: `-`, `*`, `•`
- Numbering: `1.`, `2)`, `3.`, etc.

**Properties:**
- Servings: `Portionen: 4`, `Servings: 4`, `für 8 Personen`
- Time: `Zubereitungszeit: 15 Min.` + `Kochzeit: 30 Min.` (addiert), `Kochdauer: 45` (unverändert),
  `Gesamtzeit: 1 Std.` (nur ohne die beiden); `Ruhezeit: …` zählt nicht
- Difficulty: `Schwierigkeit: 3`, `Difficulty: 2`
- Cuisine: `Kulinarik: Italienisch`, `Cuisine: Italian`
- Category: `Kategorie: Hauptgericht`, `Category: Main Course`

## Webimport Feature Dokumentation

_Quelle: `WEBIMPORT_FEATURE.md` (zusammengeführt)._

### Übersicht

Das Webimport-Feature ermöglicht es Benutzern, Rezepte direkt von Websites zu importieren. Die Funktion:

1. Nimmt eine URL als Eingabe
2. Erfasst einen Screenshot der Website
3. Verarbeitet den Screenshot mit Gemini AI OCR
4. Extrahiert Rezeptdaten (Titel, Zutaten, Schritte, etc.)
5. Füllt das Rezeptformular automatisch vor

### Implementierte Komponenten

#### Frontend

- **WebImportModal.js**: Modal-Komponente für URL-Eingabe und Ergebnisanzeige
- **WebImportModal.css**: Styling für die Modal-Komponente
- **webImportService.js**: Service für Screenshot-Erfassung und URL-Validierung
- **RecipeForm.js**: Integriert den Webimport-Button (nur sichtbar wenn Berechtigung vorhanden)
- **Settings.js**: Konfiguration für Webimport-Button-Icon
- **UserManagement.js**: Toggle für Webimport-Berechtigung pro Benutzer

#### Backend (Cloud Functions)

- **functions/index.js**: 
  - `captureWebsiteScreenshot`: Cloud Function für Screenshot-Erfassung
  - Rate Limiting (wie bei AI Scan)
  - URL-Validierung

### Benutzerberechtigungen

Webimport ist eine optionale Funktion, die pro Benutzer aktiviert werden kann:

- Administratoren können die Webimport-Berechtigung in der Benutzerverwaltung aktivieren/deaktivieren
- Nur Benutzer mit aktivierter Berechtigung sehen den Webimport-Button
- Rate Limits gelten wie bei der Fotoscan-Funktion

### Konfiguration

#### Button-Icon

Das Webimport-Button-Icon kann in den Einstellungen unter "Allgemein" > "Button-Icons" angepasst werden:
- Standard: 🌐 (Globus-Emoji)
- Kann durch Emoji, Text oder eigenes Bild ersetzt werden

#### Puppeteer-Installation

Puppeteer (`puppeteer@^21.0.0`) und `@sparticuz/chromium` sind in `functions/package.json` als Dependencies eingetragen und in `captureWebsiteScreenshot` (`functions/index.js`) aktiv implementiert (kein Platzhalter, kein auskommentierter Code). Die Function nutzt `chromium.executablePath()`, `memory: '2GiB'` und `timeoutSeconds: 120`.

Falls die Cloud Functions noch nicht mit dieser Version deployed wurden:

```bash
cd functions
npm install
firebase deploy --only functions:captureWebsiteScreenshot
```

#### Aktuelle Implementierung

Die Cloud Function enthält:
- ✅ URL-Validierung (inkl. SSRF-Schutz via `assertPublicUrl`)
- ✅ Rate Limiting
- ✅ Authentifizierung
- ✅ Puppeteer-Integration (aktiv, inkl. User-Agent-Spoofing und Automation-Fingerprint-Unterdrückung)

### Nutzung

1. Benutzer öffnet "Neues Rezept hinzufügen"
2. Klickt auf den Webimport-Button (🌐)
3. Gibt eine Rezept-URL ein (z.B. von chefkoch.de)
4. Klickt auf "Weiter"
5. System erfasst Screenshot und analysiert mit Gemini AI
6. Erkannte Rezeptdaten werden angezeigt
7. Benutzer klickt "Übernehmen" um Daten ins Formular zu laden

### Fehlerbehandlung

- Ungültige URLs werden abgefangen
- Rate Limits werden durchgesetzt (wie bei Fotoscan)
- Timeout-Fehler bei langsamen Websites
- Gemini AI OCR Fehler werden abgefangen
- Benutzerfreundliche Fehlermeldungen auf Deutsch

### Erweiterungsmöglichkeiten

#### Optional implementiert:
- Duplikatsprüfung: `findRecipesByUrl()` in `webImportService.js` vorhanden
  - Kann verwendet werden um zu prüfen, ob ein Rezept von derselben URL bereits existiert
  - Benötigt `sourceUrl` Feld im Rezept-Schema

#### Zukünftige Erweiterungen:
- URL-Historie speichern
- Automatische Quellen-Attribution
- Unterstützung für mehrere Seiten (Seitennummerierung)
- Screenshot-Caching für häufig verwendete URLs

### Technische Details

#### Rate Limits
- Authentifizierte Benutzer: 20 Captures/Tag
- Gast-Benutzer: 5 Captures/Tag
- Gleiche Limits wie AI Scan (geteilter Counter)

#### Unterstützte Formate
- Protokolle: http://, https://
- Alle öffentlich zugänglichen Websites
- Keine Authentifizierung für geschützte Seiten

#### Performance
- Screenshot-Erfassung: ~5-15 Sekunden
- Gemini AI Analyse: ~2-5 Sekunden
- Gesamt: ~10-20 Sekunden pro Import

### Sicherheit

- Server-seitige URL-Validierung
- Rate Limiting
- Authentifizierung erforderlich
- Keine Speicherung der Screenshots
- Puppeteer läuft in isoliertem Browser-Kontext
