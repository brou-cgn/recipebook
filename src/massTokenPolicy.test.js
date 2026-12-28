/**
 * Erzwingt die Maß-Tokens aus src/tokens.css (AGENTS.md, Tech-Check A10): Schriftgröße, Radius, Schatten und Ebene nimmt
 * Komponenten-CSS aus der Skala. Vorher wählte jede Komponente neu, 13 / 13,6 / 14 / 14,4 / 15 px standen nebeneinander.
 *
 * Der Bestand steht als Baseline: je Datei die erlaubte Anzahl eigener Werte. Sie darf nur sinken, neue CSS-Dateien
 * starten bei 0. Frei bleiben Werte, die keine Stufe meinen: em, %, clamp() und inherit, runde Formen (50%), Ringe und
 * Innenlinien aus box-shadow und kleine Ebenen innerhalb einer Komponente (z-index unter 90).
 */
const fs = require('fs');
const path = require('path');

const SRC = __dirname;
const EXEMPT = ['tokens.css', 'darkMode.css'];

const BASELINE = {
  'App.css': 1,
  'components/AblaufAufgabe.css': 1,
  'components/AblaufBlatt.css': 3,
  'components/AblaufDauer.css': 4,
  'components/AblaufEinblick.css': 4,
  'components/AblaufJetzt.css': 18,
  'components/AblaufKalender.css': 17,
  'components/AblaufMiseListe.css': 2,
  'components/AblaufPruefen.css': 9,
  'components/AblaufSheets.css': 5,
  'components/AblaufTag.css': 23,
  'components/AppCallsPage.css': 13,
  'components/AtelierCategorySelectionPage.css': 1,
  'components/AtelierOnboardingOverlay.css': 5,
  'components/AtelierSwipeTrainerOverlay.css': 11,
  'components/AtelierTasteIntroOverlay.css': 2,
  'components/AuswahlGruppe.css': 6,
  'components/BottomNavigation.css': 6,
  'components/Buchstabenleiste.css': 3,
  'components/ButtonIconsAdminTab.css': 36,
  'components/ConfirmDialog.css': 2,
  'components/CookDateModal.css': 9,
  'components/CookingAddRecipeButton.css': 1,
  'components/CookingAddRecipeSheet.css': 7,
  'components/CookingAlarmModal.css': 4,
  'components/CookingModeTitleBar.css': 3,
  'components/CookingSessionCarousel.css': 5,
  'components/CookingSessionDock.css': 2,
  'components/CookingSessionRail.css': 6,
  'components/DeleteFabButton.css': 1,
  'components/DeleteRowButton.css': 1,
  'components/DiscoverTopicsTab.css': 9,
  'components/DrinkWeightsTab.css': 4,
  'components/EventplanungPage.css': 1,
  'components/EventsPage.css': 48,
  'components/FollowButton.css': 2,
  'components/FuerDichEntdecktKachel.css': 1,
  'components/GangZeiten.css': 5,
  'components/GroupCreateDialog.css': 7,
  'components/GroupDetail.css': 12,
  'components/GroupList.css': 12,
  'components/GuestLinkConflictDialog.css': 2,
  'components/Header.css': 15,
  'components/ImportProgressDialog.css': 9,
  'components/ImportProgressIndicator.css': 1,
  'components/IngredientCatalogSearchModal.css': 4,
  'components/KalibrierungsAuswertung.css': 2,
  'components/Kueche.css': 12,
  'components/ListenUebersetzungen.css': 1,
  'components/LoeschZeile.css': 1,
  'components/Login.css': 11,
  'components/MeineKuechenstarsPage.css': 10,
  'components/MemberProfilePage.css': 3,
  'components/MenuDetail.css': 6,
  'components/MenuFilterSidebar.css': 2,
  'components/MenuForm.css': 25,
  'components/MenuList.css': 11,
  'components/MenueAblauf.css': 28,
  'components/MobileSearchOverlay.css': 6,
  'components/NetworkPage.css': 5,
  'components/NutritionModal.css': 20,
  'components/NutzungTabelle.css': 1,
  'components/OcrScanModal.css': 18,
  'components/PasswordChangeModal.css': 5,
  'components/PersonalDataPage.css': 14,
  'components/PortionSelector.css': 5,
  'components/Profilfoto.css': 1,
  'components/RatingModal.css': 6,
  'components/RecipeDetail.css': 53,
  'components/RecipeFilterSidebar.css': 3,
  'components/RecipeForm.css': 30,
  'components/RecipeImageCarousel.css': 1,
  'components/RecipeImportModal.css': 10,
  'components/RecipeList.css': 13,
  'components/RecipeRating.css': 1,
  'components/RecipeTimeline.css': 6,
  'components/RecipeTypeahead.css': 5,
  'components/RezeptVorschau.css': 10,
  'components/SeasonMatrixTab.css': 10,
  'components/Settings.css': 55,
  'components/SharePage.css': 1,
  'components/ShoppingListModal.css': 11,
  'components/SortCarousel.css': 2,
  'components/SplashScreen.css': 1,
  'components/SprachWahl.css': 4,
  'components/Startseite.css': 3,
  'components/StartseitenKarussell.css': 2,
  'components/Tagesmenu.css': 19,
  'components/TrendingCard.css': 4,
  'components/TutorialCard.css': 3,
  'components/TutorialForm.css': 3,
  'components/TutorialVideoModal.css': 2,
  'components/UndoSnackbar.css': 4,
  'components/UniversalImportModal.css': 9,
  'components/UntenSheet.css': 3,
  'components/Unterseite.css': 7,
  'components/UserManagement.css': 11,
  'components/VorratFach.css': 6,
  'components/WebImportModal.css': 13,
  'components/WeinDazu.css': 19,
  'components/Weinbegleitung.css': 22,
  'components/WeinbegleitungSeite.css': 11,
  'components/WeinbegleitungTeile.css': 1,
  'components/WeinprofilEinblick.css': 9,
  'components/WichtelPage.css': 4,
  'components/WichtelTeilnahmePage.css': 9,
  'components/WichtelZeile.css': 3,
  'components/ZutatenZuordnungDialog.css': 9,
  'components/print/FlowPage.css': 2,
  'components/print/PrintFormatScreen.css': 7,
  'components/print/PrintFormatsSettings.css': 7,
  'components/print/PrintPage.css': 3,
  'components/print/TemplateFormatEditor.css': 11,
};

const LAENGE = /^-?(?:\d*\.)?\d+(?:px|rem)$/;
const RING = /^(?:inset\s|0 0 0 )/;

/** Eigene Werte einer Deklaration, die eine Stufe der Skala sein sollten. */
function eigenerWert(eigenschaft, roh) {
  const wert = roh.replace(/!important/, '').replace(/\s+/g, ' ').trim();
  if (eigenschaft === 'z-index') return Number(wert) >= 90;
  if (eigenschaft === 'font-size') return LAENGE.test(wert);
  if (eigenschaft === 'box-shadow') {
    return wert !== 'none' && wert.split(/,(?![^(]*\))/).some((lage) => !RING.test(lage.trim()) && !lage.trim().startsWith('var('));
  }
  return wert.split(/[\s/]+/).some((teil) => LAENGE.test(teil));
}

function eigeneWerte(css) {
  const ohneKommentare = css.replace(/\/\*[\s\S]*?\*\//g, '');
  return [...ohneKommentare.matchAll(/(?<![\w-])(font-size|border(?:-(?:top|bottom)-(?:left|right))?-radius|box-shadow|z-index)\s*:\s*([^;}]+)/g)]
    .filter(([, eigenschaft, wert]) => eigenerWert(eigenschaft, wert))
    .map(([, eigenschaft, wert]) => `${eigenschaft}: ${wert.trim()}`);
}

function cssFiles(dir) {
  return fs.readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) return cssFiles(full);
    return /\.css$/.test(entry.name) && !EXEMPT.includes(entry.name) ? [full] : [];
  });
}

describe('Maß-Token-Richtlinie', () => {
  const funde = Object.fromEntries(cssFiles(SRC)
    .map((file) => [path.relative(SRC, file).split(path.sep).join('/'), eigeneWerte(fs.readFileSync(file, 'utf8'))])
    .filter(([, werte]) => werte.length > 0));

  it('erkennt eigene Werte, nicht aber Tokens, relative Größen, Ringe und kleine Ebenen', () => {
    expect(eigeneWerte(`
      .a { font-size: 0.9rem; border-radius: 10px 10px 0 0; box-shadow: 0 2px 6px rgba(0, 0, 0, 0.2); z-index: 1300; }
      .b { font-size: var(--font-size-m); border-radius: var(--radius-l) var(--radius-l) 0 0; box-shadow: var(--shadow-card); z-index: var(--z-sheet); }
      .c { font-size: 0.9em; border-radius: 50%; box-shadow: 0 0 0 2px var(--color-accent); z-index: 2; }
      .d { font-size: clamp(1rem, 2vh, 2rem); border-radius: 0; box-shadow: inset 0 0 0 1px red; z-index: auto; }
      .e { box-shadow: 0 0 0 1px red, 0 10px 28px rgba(0, 0, 0, 0.28); }
      /* .f { font-size: 13.5px; } */
    `)).toEqual(['font-size: 0.9rem', 'border-radius: 10px 10px 0 0', 'box-shadow: 0 2px 6px rgba(0, 0, 0, 0.2)', 'z-index: 1300',
      'box-shadow: 0 0 0 1px red, 0 10px 28px rgba(0, 0, 0, 0.28)']);
  });

  it('führt keine neuen eigenen Maße ein und erhöht keine Baseline', () => {
    const verstoesse = Object.entries(funde)
      .filter(([file, werte]) => werte.length > (BASELINE[file] || 0))
      .map(([file, werte]) => `${file}: ${werte.length} eigene Maße (erlaubt: ${BASELINE[file] || 0}); Stufen aus src/tokens.css nutzen statt ${[...new Set(werte)].join(', ')}`);
    expect(verstoesse).toEqual([]);
  });

  it('hält die Baseline aktuell (ersetzte Maße senken den Wert)', () => {
    const veraltet = Object.entries(BASELINE)
      .filter(([file, n]) => (funde[file] || []).length < n)
      .map(([file, n]) => `${file}: Baseline ${n}, tatsächlich ${(funde[file] || []).length}`);
    expect(veraltet).toEqual([]);
  });

  it('definiert jedes genutzte Maß-Token', () => {
    const definiert = new Set(fs.readFileSync(path.join(SRC, 'tokens.css'), 'utf8').match(/--(?:font-size|radius|shadow|z)-[\w-]+(?=\s*:)/g));
    const genutzt = cssFiles(SRC).flatMap((file) => [...fs.readFileSync(file, 'utf8').matchAll(/var\((--(?:font-size|radius|shadow|z)-[\w-]+)/g)].map((m) => m[1]));
    expect([...new Set(genutzt)].filter((name) => !definiert.has(name))).toEqual([]);
  });
});
