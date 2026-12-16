/**
 * Erzwingt die Regel "Bilder eines Rezepts nur über utils/rezeptBilder.js lesen"
 * (Tech-Check P34, PR 2a). Grund: Ein Rezept ohne eigenes Bild zeigt sein Kategoriebild,
 * das nicht im Rezept steht, sondern beim Anzeigen abgeleitet wird. Wer image oder images
 * direkt liest, zeigt für so ein Rezept kein Bild.
 *
 * Gezählt wird im Produktivcode unter src/ (ohne Tests und ohne den Helfer selbst) jeder
 * Zugriff auf ein Feld image oder images: obj.image, obj?.images, obj['image'] und die
 * Zerlegung const { image } = obj. Der Parser kennt die Typen nicht und zählt deshalb auch fremde
 * Objekte mit dem gleichen Feldnamen (Getränke, Menüs, Kategoriebilder, Importquellen).
 *
 * Bestehende Funde stehen als Baseline: je Datei die erlaubte Anzahl. Die Baseline darf
 * nur sinken. Neue Dateien starten bei 0. Wer ein Rezeptbild anzeigt, nimmt rezeptBilder,
 * rezeptBilderGeordnet, rezeptHauptbild oder rezeptHauptbildUrl mit useKategorieBilder.
 * Erhöhen nur mit Begründung im Kommentar, und nur für ein Objekt, das kein Rezept ist.
 */
const fs = require('fs');
const path = require('path');
const { parse } = require('@babel/parser');

const SRC = __dirname;
const HELFER = 'utils/rezeptBilder.js';
const FELDER = new Set(['image', 'images']);

// Stand 16.12.2026 (PR 2b). PR 2a: vorher 165 Zugriffe, davon 84 Rezept-Leser, die jetzt den
// Helfer nehmen. PR 2b: Formular und CSV-Import schreiben kein Kategoriebild mehr, 83 → 69.
const BASELINE = {
  // Web-Share-Target (geteilte Dateien, kein Rezept) und das neue Bild beim Bearbeiten
  // (updates.image, ob das Teilen-Vorschaubild veraltet ist)
  'App.js': 6,
  // Kategoriebilder und Icons in der Verwaltung (Felder der Kategoriebild-Dokumente)
  'components/ButtonIconsAdminTab.js': 6,
  // Getränke (drink.image) und ihr Formular
  'components/DrinkManagementPage.js': 13,
  // Menübild (menu.image)
  'components/Kueche.js': 1,
  // Getränkefoto (drink.image) und Menübild (menu.image)
  'components/MenuDetail.js': 4,
  // Menübild (menu.image)
  'components/MenuForm.js': 1,
  'components/MenuList.js': 1,
  // Kategoriebild-Dokumente (ci.image), um gespeicherte Kategoriebilder zu erkennen
  'components/RecipeDetail.js': 1,
  // Bearbeiten: Formular lädt die gespeicherten Felder in den Formularstand (Laden, Vergleich
  // auf ungespeicherte Änderungen, Import ins Formular). Gespeichert wird über
  // ohneGespeicherteKategoriebilder, das Laden der Bilder über eigeneRezeptBilder.
  'components/RecipeForm.js': 6,
  // Prop images: bekommt die Bilder vom Aufrufer (rezeptBilderGeordnet)
  'components/RecipeImageCarousel.js': 1,
  // Menübild (menu.image) in der Zeitleiste
  'components/RecipeTimeline.js': 1,
  // Importquelle (Fotos des Imports)
  'components/UniversalImportModal.js': 1,
  'contexts/RecipeImportQueueContext.js': 5,
  // Kategoriebild-Dokumente
  'utils/categoryImages.js': 10,
  // Kategoriebild-Dokumente (ci.image) im Menü-Raster
  'utils/imageUtils.js': 1,
  // Importquelle (Fotos des Imports)
  'utils/importRunners.js': 1,
  // Notion-Import schreibt das Feld
  'utils/notionParser.js': 2,
  // Prüft gespeicherten Inhalt, keine Anzeige
  'utils/recipeContent.js': 2,
  // Löschen: entfernt die gespeicherten Bilder aus Storage
  'utils/recipeFirestore.js': 5,
  // Import liest das Feld der Importdaten
  'utils/recipeImport.js': 1,
};

function walk(node, visit, parent) {
  if (!node || typeof node.type !== 'string') return;
  visit(node, parent);
  Object.keys(node).forEach((key) => {
    if (key === 'loc' || key === 'start' || key === 'end' || key === 'extra') return;
    const value = node[key];
    if (Array.isArray(value)) value.forEach((child) => walk(child, visit, node));
    else if (value && typeof value.type === 'string') walk(value, visit, node);
  });
}

// obj.image und obj['image'] (nicht obj[variable])
const feldName = (key, computed) => {
  if (!key) return null;
  if (!computed && key.type === 'Identifier') return key.name;
  if (computed && key.type === 'StringLiteral') return key.value;
  return null;
};
const istFeld = (key, computed) => FELDER.has(feldName(key, computed));

/** Zugriffe auf image/images in einem Quelltext, je Fund mit Zeile. */
function bildZugriffe(source) {
  const ast = parse(source, { sourceType: 'module', plugins: ['jsx'] });
  const found = [];
  walk(ast.program, (node) => {
    if ((node.type === 'MemberExpression' || node.type === 'OptionalMemberExpression') && istFeld(node.property, node.computed)) {
      found.push(`Zeile ${node.loc.start.line}: .${feldName(node.property, node.computed)}`);
    }
    if (node.type === 'ObjectPattern') {
      node.properties
        .filter((prop) => prop.type === 'ObjectProperty' && istFeld(prop.key, prop.computed))
        .forEach((prop) => found.push(`Zeile ${prop.loc.start.line}: { ${feldName(prop.key, prop.computed)} }`));
    }
  });
  return found;
}

function sourceFiles(dir) {
  return fs.readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) return entry.name === '__tests__' || entry.name === '__mocks__' ? [] : sourceFiles(full);
    return /\.jsx?$/.test(entry.name) && !/\.test\.jsx?$/.test(entry.name) ? [full] : [];
  });
}

describe('Rezeptbilder-Richtlinie (nur über rezeptBilder.js lesen)', () => {
  const found = {};
  sourceFiles(SRC).forEach((file) => {
    const relativ = path.relative(SRC, file).split(path.sep).join('/');
    if (relativ === HELFER) return;
    const source = fs.readFileSync(file, 'utf8');
    if (!/\bimages?\b/.test(source)) return;
    const zugriffe = bildZugriffe(source);
    if (zugriffe.length > 0) found[relativ] = zugriffe;
  });

  it('führt keine neuen direkten Zugriffe auf image/images ein und erhöht keine Baseline', () => {
    const violations = Object.entries(found)
      .filter(([file, zugriffe]) => zugriffe.length > (BASELINE[file] || 0))
      .map(([file, zugriffe]) =>
        `${file}: ${zugriffe.length} Zugriffe auf image/images (erlaubt: ${BASELINE[file] || 0}); ` +
        `Rezeptbilder über utils/rezeptBilder.js lesen (rezeptBilder, rezeptHauptbildUrl mit useKategorieBilder) – ${zugriffe.join(', ')}`);
    expect(violations).toEqual([]);
  });

  it('hält die Baseline aktuell (wer auf den Helfer umstellt, senkt den Wert)', () => {
    const stale = Object.entries(BASELINE)
      .filter(([file, n]) => (found[file] || []).length < n)
      .map(([file, n]) => `${file}: Baseline ${n}, tatsächlich ${(found[file] || []).length}`);
    expect(stale).toEqual([]);
  });

  it('erkennt Lesen, optionales Lesen, Zerlegung und Schreiben, aber keine Objektliterale', () => {
    const src = `
      const a = recipe.image;
      const b = recipe?.images?.[0];
      const { image, title } = recipe;
      recipe.image = 'x';
      const c = { image: 'x', images: [] };
      const d = recipe['image'];
      const e = recipe.imageThumbnail;
    `;
    expect(bildZugriffe(src)).toEqual([
      'Zeile 2: .image',
      'Zeile 3: .images',
      'Zeile 4: { image }',
      'Zeile 5: .image',
      'Zeile 7: .image',
    ]);
  });
});
