/**
 * Anweisung für die KI-Rezepterkennung: Feld `aiRecipePrompt` in settings/app, dazu der Verlauf
 * früherer Fassungen (settings/app/aiPromptHistory, nur Admins).
 *
 * Eine zweite Fassung der Standard-Anweisung steht in functions/shared/gemini.js; beide müssen gleich
 * sein (aiRecipePromptFirestore.test.js vergleicht sie). Eine veraltete gespeicherte Anweisung ersetzt
 * nur der Server (getRecipeExtractionPrompt), die App liest und zeigt sie nur.
 */
import { collection, doc, getDoc, getDocs, limit, orderBy, query, serverTimestamp, setDoc } from 'firebase/firestore';
import { db } from '../firebase';
import { getSetting, saveSettings } from './settingsFirestore';

// Stil und Schnitt der Zubereitungsschritte; in den Functions auch für das Umformulieren genutzt
const RECIPE_STEP_STYLE_RULE = `Schreibe jeden Schritt beschreibend, in der Du-Form und in einem energiegeladenen, aber sachlichen Du-Ton: Energie gehört in die Handlungsbeschreibung (z.B. "Schneide den Guanciale in Würfel und brate ihn an, bis er knusprig ist.", "Jetzt geht's ans Ausrollen!"), NICHT in lobende Superlative für das Ergebnis oder die Zutat selbst (kein "wunderbar", "perfekt", "super", "wohlverdient") und NICHT in angehängte Motivationssätze am Schrittende (kein "– du schaffst das!").`;

const RECIPE_STEP_BOUNDARY_RULE = `Jeder Eintrag ist EIN in sich abgeschlossener Arbeitsschritt. Ein Schritt bleibt EIN Array-Element, solange die einzelnen Handlungen unmittelbar aufeinander folgen (keine Wartezeit dazwischen) UND auf dasselbe unmittelbare Zwischenziel hinarbeiten (z.B. "Mehl und Eier auf eine Arbeitsfläche geben und 10 Minuten zu einem glatten Teig verkneten" ist EIN Schritt). Ein NEUER Schritt beginnt, sobald: (a) eine Ruhe- oder Wartezeit dazwischenliegt (z.B. Teig ruhen lassen, marinieren, backen), (b) ein anderer Rezeptbestandteil beginnt (z.B. von der Teig- zur Füllungszubereitung), oder (c) zwei unterschiedliche, parallel laufende Handlungsstränge vorliegen (z.B. Fleisch in einer Pfanne anbraten UND gleichzeitig Nudeln in einem anderen Topf kochen – das sind zwei Schritte, auch wenn sie gleichzeitig passieren). Fasse NIEMALS zwei Schritte, die eines dieser Kriterien für einen Bruch erfüllen, in einem Array-Element zusammen.`;

// Standard-Prompt für KI-Rezepterkennung (optimiert)
export const DEFAULT_AI_RECIPE_PROMPT = `Analysiere dieses Rezeptbild und extrahiere alle Informationen als strukturiertes JSON. Extrahiere nur das Rezept, ignoriere Kommentare, Likes, UI‑Text. Erfinde keine Zutaten/Mengen/Temperaturen/Zubereitungsschritte.

Bitte gib das Ergebnis im folgenden JSON-Format zurück:
{
  "titel": "Name des Rezepts",
  "portionen": Anzahl der Portionen als Zahl (nur die Zahl, z.B. 4),
  "zubereitungszeit": Zeit in Minuten als Zahl (nur die Zahl, z.B. 30),
  "kochzeit": Kochzeit in Minuten als Zahl (optional),
  "schwierigkeit": Schwierigkeitsgrad 1-5 (1=sehr einfach, 5=sehr schwer),
  "kulinarik": "Kulinarische Herkunft (z.B. Italienische Küche, Chinesische Küche, Deutsche Küche)",
  "kategorie": "Kategorie (z.B. Hauptgericht, Dessert, Vorspeise, Beilage, Snack)",
  "tags": ["vegetarisch", "vegan", "glutenfrei"], // nur falls explizit erwähnt
  "zutaten": [
    "500 g Spaghetti",
    "200 g Speck",
    "4 Eier"
  ],
  "zubereitung": [
    "Wasser in einem großen Topf zum Kochen bringen und salzen",
    "Spaghetti nach Packungsanweisung kochen",
    "Speck in Würfel schneiden und in einer Pfanne knusprig braten"
  ],
  "notizen": "Zusätzliche Hinweise oder Tipps (optional)"
}

WICHTIGE REGELN:
1. Mengenangaben: Verwende immer das Format "Zahl Einheit Zutat" (z.B. "500 g Mehl", "2 Esslöffel Olivenöl", "1 Prise Salz")
2. Zahlen: portionen, zubereitungszeit, kochzeit und schwierigkeit müssen reine Zahlen sein (kein Text!)
3. Zubereitungsschritte: ${RECIPE_STEP_STYLE_RULE} Übernimm NUR Schritte, die tatsächlich in der Quelle beschrieben oder eindeutig erkennbar sind – ergänze KEINE zusätzlichen Arbeitsschritte, Zeiten, Temperaturen oder Reihenfolgen aus allgemeinem Kochwissen, auch wenn sie plausibel wirken. Wenn die Quelle nur eine Zutatenliste ohne Zubereitungsanleitung enthält, lasse "zubereitung" als leeres Array – erfinde KEINE Schritte anhand der Zutaten.
4. Fehlende Informationen: Wenn eine Information nicht lesbar oder nicht vorhanden ist, verwende null oder lasse das Array leer
5. Einheiten: Standardisiere Einheiten (g statt Gramm, ml statt Milliliter). Verwende IMMER "Esslöffel" statt "EL" und "Teelöffel" statt "TL" – schreibe die Einheit NIE als Abkürzung (z.B. "2 Esslöffel Olivenöl", "1 Teelöffel Salz"). Wandle Brüche in Dezimalzahlen um (z.B. "1/2" wird zu "0,5", "1 1/2" wird zu "1,5"). WICHTIG: Rechne ALLE imperialen Einheiten in metrische Einheiten um! Verwende folgende Umrechnungen: 1 cup (Flüssigkeit) = 240 ml, 1 cup (Mehl) = 130 g, 1 cup (Zucker) = 200 g, 1 cup (Butter) = 227 g, 1 oz = 28 g, 1 lb = 454 g, 1 fl oz = 30 ml, 1 quart = 946 ml, 1 pint = 473 ml, 1 gallon = 3785 ml, 1 stick Butter = 113 g. Für cups: verwende das jeweils passende Gewicht abhängig von der Zutat (z.B. "1 cup flour" = "130 g Mehl", "1 cup milk" = "240 ml Milch"). Runde die Ergebnisse auf sinnvolle Werte (z.B. 454 g → 450 g, 227 g → 225 g).
6. Tags: Füge nur Tags hinzu, die explizit im Rezept erwähnt werden oder eindeutig aus den Zutaten ableitbar sind
7. Wähle für die Felder "kulinarik" und "kategorie" **NUR** Werte aus diesen Listen:
**Verfügbare Kulinarik-Typen:**
{{CUISINE_TYPES}}
Wenn kein Fleisch oder Fisch enthalten ist, setze zusätzlich **immer** "Vegetarisch".
Wenn keine tierischen Produkte enthalten sind (z.B. Butter, Fleisch, Fisch, Eier usw.), setze zusätzlich **immer** "Vegetarisch" und "Vegan".
**Verfügbare Speisekategorien:**
{{MEAL_CATEGORIES}}
Wenn das Rezept zu keiner dieser Kategorien passt, wähle die nächstliegende oder lasse das Feld leer. Mehrfachauswahlen sind möglich
8. Schritt-Grenzen: Das Feld "zubereitung" MUSS immer ein JSON-Array von Strings sein. ${RECIPE_STEP_BOUNDARY_RULE} Mindestens 1 Schritt muss vorhanden sein, wenn Zubereitungsinformationen erkennbar sind.

BEISPIEL GUTE EXTRAKTION:
{
  "titel": "Spaghetti Carbonara",
  "portionen": 4,
  "zubereitungszeit": 30,
  "schwierigkeit": 2,
  "kulinarik": "Italienische Küche",
  "kategorie": "Hauptgericht",
  "tags": [],
  "zutaten": [
    "400 g Spaghetti",
    "200 g Guanciale oder Pancetta",
    "4 Eigelb",
    "100 g Pecorino Romano",
    "Schwarzer Pfeffer",
    "Salz"
  ],
  "zubereitung": [
    "Bring reichlich Wasser in einem großen Topf zum Kochen und salze es großzügig – das ist deine Basis für alles Weitere.",
    "Schneide den Guanciale in kleine Würfel und brate ihn bei mittlerer Hitze an, bis er knusprig ist.",
    "Verrühr währenddessen das Eigelb mit dem geriebenen Pecorino und reichlich schwarzem Pfeffer.",
    "Koch die Spaghetti nach Packungsanweisung bissfest.",
    "Gieß die Pasta ab und fang dabei etwas Nudelwasser auf – das brauchst du gleich noch.",
    "Gib die Pasta zum Guanciale und nimm die Pfanne von der Hitze.",
    "Rühr die Ei-Käse-Mischung unter und mach sie mit dem Nudelwasser cremig.",
    "Serviere sofort, mit extra Pecorino und Pfeffer obendrauf."
  ],
  "notizen": "Wichtig: Die Pfanne muss von der Hitze genommen werden, bevor die Eier hinzugefügt werden, sonst stocken sie."
}

Extrahiere nun alle sichtbaren Informationen aus dem Bild genau nach diesem Schema.`;

const VERLAUF = ['settings', 'app', 'aiPromptHistory'];
const VERLAUF_MAX_EINTRAEGE = 15;

/**
 * Die gespeicherte Anweisung, sonst der Standard.
 * @returns {Promise<string>}
 */
export async function getAIRecipePrompt() {
  return (await getSetting('aiRecipePrompt')) || DEFAULT_AI_RECIPE_PROMPT;
}

/**
 * Speichert die Anweisung. Die bisherige wandert vorher in den Verlauf, damit sich eine frühere
 * Fassung ansehen und wiederherstellen lässt (getAIRecipePromptHistory).
 * @param {string} prompt - leer: Standard
 * @param {string} [userId] - wer sie ändert, für den Eintrag im Verlauf
 * @returns {Promise<void>}
 */
export async function saveAIRecipePrompt(prompt, userId) {
  const neu = prompt || DEFAULT_AI_RECIPE_PROMPT;
  // Frisch gelesen, nicht aus dem Cache: Auch der Server ersetzt die Anweisung
  const snapshot = await getDoc(doc(db, 'settings', 'app'));
  const bisher = snapshot.exists() ? snapshot.data().aiRecipePrompt : null;
  if (bisher && bisher !== neu) {
    await setDoc(doc(collection(db, ...VERLAUF)), {
      prompt: bisher,
      archivedAt: serverTimestamp(),
      archivedBy: userId || null,
    });
  }
  await saveSettings({ aiRecipePrompt: neu });
}

/**
 * Frühere Fassungen der Anweisung, die jüngste zuerst.
 * @param {number} [maxEntries]
 * @returns {Promise<Array<{id: string, prompt: string, archivedAt: *, archivedBy: string|null}>>}
 */
export async function getAIRecipePromptHistory(maxEntries = VERLAUF_MAX_EINTRAEGE) {
  try {
    const snapshot = await getDocs(query(collection(db, ...VERLAUF), orderBy('archivedAt', 'desc'), limit(maxEntries)));
    return snapshot.docs.map((eintrag) => {
      const { prompt, archivedAt, archivedBy } = eintrag.data();
      return { id: eintrag.id, prompt: prompt || '', archivedAt: archivedAt || null, archivedBy: archivedBy || null };
    });
  } catch (error) {
    console.error('Error loading AI recipe prompt history:', error);
    return [];
  }
}

/**
 * Setzt die Anweisung auf den Standard zurück.
 * @param {string} [userId] - wer zurücksetzt, für den Eintrag im Verlauf
 * @returns {Promise<string>} die Standard-Anweisung
 */
export async function resetAIRecipePrompt(userId) {
  await saveAIRecipePrompt(DEFAULT_AI_RECIPE_PROMPT, userId);
  return DEFAULT_AI_RECIPE_PROMPT;
}
