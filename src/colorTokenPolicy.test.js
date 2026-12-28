/**
 * Erzwingt die Regel "Keine Hex-Farben in Komponenten-CSS, nur Tokens aus
 * src/tokens.css" (AGENTS.md). Grund: darkMode.css ist eine Allowlist je
 * Klassenname; Komponenten mit festen Farben bleiben im Dark Mode hell,
 * sobald dort ein Eintrag fehlt. Tokens wechseln ihren Wert zentral.
 *
 * Bestehende Funde stehen als Baseline: je Datei die erlaubte Anzahl
 * Hex-Farben. Die Baseline darf nur sinken. Neue CSS-Dateien starten bei 0.
 * Ausgenommen: tokens.css (Definition) und darkMode.css (Altbestand, wird
 * abgebaut; dort gilt unten eine eigene Baseline für die Dark-Selektoren).
 */
const fs = require('fs');
const path = require('path');

const SRC = __dirname;
const HEX = /#[0-9a-fA-F]{3,8}\b/g;
const EXEMPT = ['tokens.css', 'darkMode.css'];

const BASELINE = {
  'App.css': 1,
  'components/AppCallsPage.css': 44,
  'components/AtelierCategorySelectionPage.css': 8,
  'components/AtelierOnboardingOverlay.css': 11,
  'components/AtelierSwipeTrainerOverlay.css': 58,
  'components/AtelierTasteIntroOverlay.css': 7,
  'components/BottomNavigation.css': 22,
  'components/ButtonIconsAdminTab.css': 167,
  'components/CookDateModal.css': 11,
  'components/DeleteRowButton.css': 4,
  'components/DiscoverTopicsTab.css': 13,
  'components/DrinkWeightsTab.css': 16,
  'components/EventsPage.css': 103,
  'components/EventsTable.css': 2,
  'components/FuerDichEntdecktKachel.css': 10,
  'components/GroupCreateDialog.css': 14,
  'components/GroupDetail.css': 19,
  'components/GroupList.css': 9,
  'components/Header.css': 24,
  'components/ImportProgressDialog.css': 13,
  'components/ImportProgressIndicator.css': 5,
  'components/KalibrierungsAuswertung.css': 4,
  'components/Login.css': 43,
  'components/MenuDetail.css': 12,
  'components/MenuFilterSidebar.css': 8,
  'components/MenuForm.css': 37,
  'components/MenuList.css': 6,
  'components/MobileSearchOverlay.css': 21,
  'components/NutritionModal.css': 34,
  'components/OcrScanModal.css': 20,
  'components/PasswordChangeModal.css': 9,
  'components/PortionSelector.css': 6,
  'components/RatingModal.css': 13,
  'components/RecipeDetail.css': 49,
  'components/RecipeFilterSidebar.css': 14,
  'components/RecipeForm.css': 71,
  'components/RecipeImageCarousel.css': 4,
  'components/RecipeImportModal.css': 10,
  'components/RecipeList.css': 9,
  'components/RecipeRating.css': 7,
  'components/SavingOverlay.css': 1,
  'components/SeasonMatrixTab.css': 58,
  'components/Settings.css': 112,
  'components/SharePage.css': 2,
  'components/ShoppingListModal.css': 23,
  'components/SortCarousel.css': 1,
  'components/SplashScreen.css': 3,
  'components/Startseite.css': 20,
  'components/StartseitenKarussell.css': 4,
  'components/Tagesmenu.css': 24,
  'components/TrendingCard.css': 10,
  'components/TutorialCard.css': 4,
  'components/TutorialForm.css': 4,
  'components/TutorialVideoModal.css': 6,
  'components/UniversalImportModal.css': 9,
  'components/UserManagement.css': 60,
  'components/WebImportModal.css': 19,
  'components/print/FlowPage.css': 9,
  'components/print/PrintPage.css': 9,
};

function cssFiles(dir) {
  return fs.readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) return cssFiles(full);
    return /\.css$/.test(entry.name) && !EXEMPT.includes(entry.name) ? [full] : [];
  });
}

describe('Farb-Token-Richtlinie', () => {
  const counts = {};
  cssFiles(SRC).forEach((file) => {
    const css = fs.readFileSync(file, 'utf8').replace(/\/\*[\s\S]*?\*\//g, '');
    const n = (css.match(HEX) || []).length;
    if (n > 0) counts[path.relative(SRC, file).split(path.sep).join('/')] = n;
  });

  it('führt keine neuen Hex-Farben ein und erhöht keine Baseline', () => {
    const violations = Object.entries(counts)
      .filter(([file, n]) => n > (BASELINE[file] || 0))
      .map(([file, n]) => `${file}: ${n} Hex-Farben (erlaubt: ${BASELINE[file] || 0}); Tokens aus src/tokens.css nutzen`);
    expect(violations).toEqual([]);
  });

  it('hält die Baseline aktuell (entfernte Farben senken den Wert)', () => {
    const stale = Object.entries(BASELINE)
      .filter(([file, n]) => (counts[file] || 0) < n)
      .map(([file, n]) => `${file}: Baseline ${n}, tatsächlich ${counts[file] || 0}`);
    expect(stale).toEqual([]);
  });

  it('definiert jedes genutzte --color-Token für Light und Dark', () => {
    const tokens = fs.readFileSync(path.join(SRC, 'tokens.css'), 'utf8');
    const [light, dark] = tokens.split(/\n\[data-theme="dark"\] \{/);
    const defined = (block) => new Set(block.match(/--color-[\w-]+(?=\s*:)/g) || []);
    const lightSet = defined(light);
    const darkSet = defined(dark);
    const used = new Set();
    cssFiles(SRC).forEach((file) => {
      (fs.readFileSync(file, 'utf8').match(/var\((--color-[\w-]+)/g) || []).forEach((m) =>
        used.add(m.slice(4))
      );
    });
    const missing = [...used].filter((name) => !lightSet.has(name) || !darkSet.has(name));
    expect(missing).toEqual([]);
  });
});

// Orange auf Hell erreicht als Schrift nur 3 : 1 (Tech-Check A13). Text nimmt --color-accent-text; --color-accent als
// Vordergrund bleibt den Symbolen: Sterne, Herzen, Pfeile der Fassungen, „+“ der Startseite.
const SYMBOLE = /^\.(star|trending-card-stars|rating-heart-(btn|icon)|version-arrow|favorite-indicator|startseite-add-recipe-btn)$/;

describe('Akzentfarbe', () => {
  it('ist keine Schriftfarbe', () => {
    const verstoesse = cssFiles(SRC).flatMap((file) => {
      const css = fs.readFileSync(file, 'utf8').replace(/\/\*[\s\S]*?\*\//g, '');
      return [...css.matchAll(/([^{}]+)\{([^{}]*)\}/g)]
        .filter(([, , body]) => /(?:^|[;\s])color:\s*var\(--color-accent\)/.test(body))
        .flatMap(([, selektoren]) => selektoren.split(','))
        .filter((selektor) => !(selektor.trim().split(/[\s>+~]+/).pop().match(/\.[\w-]+/g) || []).some((k) => SYMBOLE.test(k)))
        .map((selektor) => `${path.relative(SRC, file)}: ${selektor.trim()}; für Schrift --color-accent-text nutzen`);
    });
    expect(verstoesse).toEqual([]);
  });
});

// darkMode.css ist Altbestand: neue Dark-Regeln gehören als Token in tokens.css
// (AGENTS.md). Gezählt werden die [data-theme="dark"]-Selektoren; der Wert darf nur
// sinken (Tech-Check D5: am 27.10.2026 kamen trotz Regel sieben neue dazu). 22.11.2026: 947 → 935,
// die zwölf Regeln der Profilseite stehen jetzt als Tokens in PersonalDataPage.css. 22.11.2026: 935 → 934,
// der Slogan im Header nutzt das Token --color-accent-text. 934 → 928: die sechs Regeln von
// „Chefkoch & mehr“ ersetzen die Kachel-Tokens in Kueche.css (Variante A). 928 → 904: die Regeln der
// Unterseiten (Küchenstars, Eventplanung, Mise en Place, Küchenbetrieb) nach Variante A. 904 → 903:
// der Privat-Knopf der Detailansichten hat keinen Rahmen mehr (gestaltet wie Teilen, App.css). 903 → 899:
// Button-System Schritt 5a, alte Knopf-Regeln der Rezeptansicht (Tech-Check A8). 899 → 898: Löschen in
// Kochtagebuch und Bewertung (D9). 898 → 888: Button-System Schritt 6, Knöpfe von Kochbuch, Festtafel und
// Menüformular sowie tote Regeln (A8). 888 → 885: Schritt 7, Zeilen-Aktionen der Benutzerverwaltung (A8).
// 885 → 883: Stift der Verwaltungslisten als RowIconButton (A8). 868 → 865: Sprachwahl im Foto-Scan
// entfallen (Tech-Check F23). 865 → 849: Zeitleiste „Mein Kochbuch“ nach Variante A, RecipeTimeline.css nur
// mit Tokens (14 Regeln), dazu zwei tote Regeln (.timeline-version-badge, .timeline-no-data). 849 → 848:
// Spur des Timer-Fortschrittsbalkens als Token --color-timer-track. 848 → 846: Schrittanzeige (.step-dot,
// .step-dot.active) als Tokens --color-step-dot und --color-step-dot-active. 846 → 838: RecipeTypeahead.css nur
// mit Tokens (markierte Zeile im Dunkelmodus unlesbar, Rückmeldung 18.12.2026); drei Regeln überflüssig, fünf
// tot (.recipe-typeahead-result*, .recipe-typeahead-no-results). 838 → 834: Fortschritt der Nährwert-Berechnung
// als Tokens --color-progress-* (Balken im Dunkelmodus kaum sichtbar, Rückmeldung 21.12.2026). 804 → 730: letzte
// eigene Knöpfe und Kreuze sowie tote Regeln von zwölf Dateien (Tech-Check A8, 28.12.2026). 730 → 724:
// Zutaten-Zuordnung als ein Dialog mit Tokens (A17).
const DARK_MODE_SELECTORS = 724;

describe('darkMode.css (Altbestand)', () => {
  const css = fs.readFileSync(path.join(SRC, 'darkMode.css'), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '');
  const count = (css.match(/\[data-theme="dark"\]/g) || []).length;

  it('bekommt keine neuen Dark-Selektoren', () => {
    const violations = count > DARK_MODE_SELECTORS
      ? [`darkMode.css: ${count} Dark-Selektoren (erlaubt: ${DARK_MODE_SELECTORS}); Farbe als Token in src/tokens.css anlegen`]
      : [];
    expect(violations).toEqual([]);
  });

  it('hält die Baseline aktuell (entfernte Regeln senken den Wert)', () => {
    const stale = count < DARK_MODE_SELECTORS
      ? [`darkMode.css: Baseline ${DARK_MODE_SELECTORS}, tatsächlich ${count}`]
      : [];
    expect(stale).toEqual([]);
  });
});
