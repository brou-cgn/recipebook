import { getAutoAssignedIngredients } from '../../utils/ingredientIdMatching';
import { expandSaltAndPepperIngredients, formatIngredientSpacing, istDieselbeZutat } from '../../utils/ingredientUtils';
import { encodeRecipeLink } from '../../utils/recipeLinks';
import { eigeneRezeptBilder, ohneGespeicherteKategoriebilder } from '../../utils/rezeptBilder';
import { withSignatureStep } from '../../utils/signatureStep';
import { findeSpeisekategorien } from '../../utils/speisekategorie';
import { quellenLinkAusImport } from '../../utils/webImportService';

const alsListe = (wert) => [wert || []].flat();

export const hatText = (zeile) => Boolean(zeile.text?.trim());

export const leereZeile = (type) => ({ type, text: '' });

/**
 * Der Text einer Zutat, sobald sie ein Rezept verlinkt: Was vor dem „#“ steht, ist die Menge.
 * @param {string} text - die Zutat mit dem „#“
 * @param {object} rezept - das gewählte; verlinkt wird mit seinem Originaltitel
 */
export const verlinkteZutat = (text, { id, title }) => [text.split('#')[0].trim(), encodeRecipeLink(id, title)].filter(Boolean).join(' ');

/** Zutaten oder Schritte als Zeilen des Formulars. Gespeichert sind sie als Text oder als Objekt; leer steht eine Zeile zum Ausfüllen da. */
export const alsZeilen = (eintraege, type) => (eintraege?.length > 0
  ? eintraege.map((eintrag) => (typeof eintrag === 'string' ? { type, text: eintrag } : eintrag))
  : [leereZeile(type)]);

export const ganzeZahl = (wert) => {
  const zahl = parseInt(wert, 10);
  return Number.isNaN(zahl) ? undefined : zahl;
};

/** Kategorien aus einem Import, soweit es sie in der Liste gibt. Ist die Liste noch nicht geladen, bleiben sie, wie sie sind. */
export const kategorienDerListe = (kategorien, liste) => (liste?.length ? findeSpeisekategorien(kategorien, liste) : kategorien);

/**
 * Was beim Öffnen im Formular steht.
 * @param {object} [recipe] - fehlt bei einem neuen Rezept
 * @param {object} optionen
 * @param {boolean} [optionen.neueVersion] - eine eigene Version von `recipe`, sie gehört dem, der sie anlegt
 * @param {string} [optionen.userId]
 */
export function werteAus(recipe, { neueVersion, userId = '' }) {
  return {
    title: recipe?.title || '',
    images: eigeneRezeptBilder(recipe),
    portionen: recipe?.portionen ?? '',
    portionUnitId: recipe?.portionUnitId || 'portion',
    // Ältere Rezepte speichern hier einen Text statt einer Liste
    kulinarik: alsListe(recipe?.kulinarik),
    speisekategorie: alsListe(recipe?.speisekategorie),
    schwierigkeit: recipe ? parseInt(recipe.schwierigkeit, 10) || 3 : 0,
    kochdauer: recipe?.kochdauer ?? '',
    ingredients: alsZeilen(recipe?.ingredients, 'ingredient'),
    steps: alsZeilen(recipe?.steps, 'step'),
    isPrivate: Boolean(recipe?.isPrivate),
    // Den Link eines Imports übernehmen: Das Speichern entfernt importSource (importFelderZumLoeschen in recipeFirestore.js)
    sourceUrl: recipe?.sourceUrl || quellenLinkAusImport(recipe?.importSource),
    authorId: (!neueVersion && recipe?.authorId) || userId,
    notizen: typeof recipe?.notizen === 'string' ? recipe.notizen : '',
  };
}

/** Zum Vergleichen, ob sich etwas geändert hat, das gespeichert würde: Leere Zeilen zählen nicht, und ein Eingabefeld macht aus 4 „4“ */
export const stand = (werte) => JSON.stringify({
  ...werte,
  portionen: String(werte.portionen),
  kochdauer: String(werte.kochdauer),
  ingredients: werte.ingredients.filter(hatText),
  steps: werte.steps.filter(hatText),
  notizen: werte.notizen.trim(),
});

/**
 * Private Liste, die ohne eigene Auswahl gilt: beim Prüfen eines Imports die, in die er sollte, sonst die für Importe eingestellte. Ein neues
 * Rezept kommt in die Liste, aus der heraus es angelegt wird.
 * @returns {string} '' für keine (öffentlich)
 */
export function vorausgewaehlteListe({ recipe, webimportUrl, activeGroupId, privateLists, currentUser }) {
  const fuerImporte = currentUser?.defaultWebImportListId;
  let kandidaten = [activeGroupId];
  if (recipe) kandidaten = [recipe.groupType === 'private' && recipe.groupId, fuerImporte];
  else if (webimportUrl) kandidaten = [fuerImporte, privateLists[0]?.id];
  return kandidaten.find((id) => privateLists.some((liste) => liste.id === id)) ?? '';
}

// Zeilen werden als Texte gespeichert, solange keine mehr trägt als ihren Text
const traegtMehr = (zeile) => zeile.type === 'heading' || zeile.ingredientID !== undefined || zeile.isAuthorSignature === true;
const zumSpeichern = (zeilen) => (zeilen.some(traegtMehr) ? zeilen : zeilen.map((zeile) => zeile.text));

/** Ohne Zuordnung zur Nährwertreferenz, wenn sie noch von einer anderen Zutat stammt. Beim Speichern sucht die Zeile sich dann eine neue. */
const mitEigenerZuordnung = (bisherige) => (zeile) => {
  const { ingredientID, ignoreNutritionCalculation, ...rest } = zeile;
  if (!ingredientID && !ignoreNutritionCalculation) return zeile;
  return bisherige.some((zutat) => zutat.ingredientID === ingredientID && istDieselbeZutat(zutat.text, zeile.text)) ? zeile : rest;
};

/**
 * Das Rezept, wie es gespeichert wird.
 * @param {object} werte - Stand des Formulars
 * @param {object} umgebung
 * @param {object} [umgebung.recipe] - das geöffnete Rezept
 * @param {boolean} [umgebung.neueVersion]
 * @param {boolean} [umgebung.eigenstaendig] - aus der Vorlage wird keine Version, sondern ein Rezept für sich
 * @param {object} [umgebung.currentUser]
 * @param {Array} umgebung.referenzen - Nährwertreferenz, für die IDs der Zutaten
 * @param {string} [umgebung.listeId] - private Liste für ein neues Rezept, '' für keine (öffentlich). Fehlt sie, entscheidet der Ort, an
 *   dem es angelegt wird (resolveRecipeGroupContext)
 */
export function rezeptAus(werte, { recipe, neueVersion, eigenstaendig = false, currentUser, referenzen, listeId }) {
  const jetzt = new Date().toISOString();
  const version = neueVersion && !eigenstaendig;
  // Ein Kategoriebild leitet die Anzeige aus der Speisekategorie ab, es gehört nicht ins Rezept (Tech-Check P34)
  const { bilder } = ohneGespeicherteKategoriebilder({ images: werte.images });
  const standard = bilder.find((bild) => bild.isDefault) ?? bilder[0];
  const zutaten = expandSaltAndPepperIngredients(werte.ingredients
    .filter(hatText)
    .map((zeile) => (zeile.type === 'heading' ? zeile : { ...zeile, text: formatIngredientSpacing(zeile.text) }))
    .map(mitEigenerZuordnung(recipe?.ingredients ?? [])));
  const geschrieben = werte.steps.filter(hatText);
  const eigenes = currentUser?.id && werte.authorId === currentUser.id;

  return {
    ...(recipe?.id && !neueVersion ? { id: recipe.id } : {}),
    title: werte.title.trim(),
    image: (standard?.url ?? '').trim(),
    images: bilder.map(({ url, thumbnailUrl, imageBrightness }) => ({
      url, thumbnailUrl: thumbnailUrl || null, isDefault: url === standard.url, imageBrightness: imageBrightness || null,
    })),
    portionen: ganzeZahl(werte.portionen),
    portionUnitId: werte.portionUnitId,
    kulinarik: werte.kulinarik,
    schwierigkeit: werte.schwierigkeit || 3,
    kochdauer: ganzeZahl(werte.kochdauer),
    speisekategorie: werte.speisekategorie,
    ingredients: zumSpeichern(getAutoAssignedIngredients(zutaten, referenzen).updatedIngredients),
    steps: zumSpeichern(eigenes
      ? withSignatureStep(geschrieben, { signatureSatz: currentUser.signatureSatz, storedSteps: recipe?.steps })
      : geschrieben),
    authorId: werte.authorId,
    // Ein Rezept für sich hängt an keinem anderen, auch wenn die Vorlage selbst eine Version war
    parentRecipeId: (neueVersion ? version && recipe?.id : recipe?.parentRecipeId) || null,
    isPrivate: werte.isPrivate,
    // Ein Import aus dem Kurzbefehl kommt ohne createdAt an, und updateRecipe trägt es nie nach
    createdAt: neueVersion ? jetzt : recipe && (recipe.createdAt || jetzt),
    versionCreatedFrom: version ? recipe?.title : null,
    ...(werte.sourceUrl ? { sourceUrl: werte.sourceUrl } : {}),
    // Leer: Beim Bearbeiten löscht geleerteFelderZumLoeschen (recipeFirestore.js) das Feld
    notizen: werte.notizen.trim() || undefined,
    ...((!recipe || recipe.isTemp) && listeId !== undefined ? { selectedGroupId: listeId } : {}),
  };
}

/**
 * Ob beim Speichern einer eigenen Version zur Wahl steht, daraus ein Rezept für sich zu machen: nur am eigenen Rezept. Aus einem fremden
 * wird immer eine Version, so bleibt zu sehen, woher es stammt (Entscheidung des Eigentümers, 31.12.2026).
 */
export const darfEigenstaendig = (recipe, currentUser) => Boolean(currentUser?.id && recipe?.authorId === currentUser.id);
