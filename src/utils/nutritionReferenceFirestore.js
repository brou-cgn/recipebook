/**
 * Schreibt in die Nährwert-Referenz (`nutritionReferences`), was der Dialog „ingredientID prüfen“ ergeben hat.
 * Rezeptansicht und Küchenbetrieb legten neue Zutaten früher verschieden an (Tech-Check A17); hier steht es einmal.
 */
import { doc, serverTimestamp, setDoc } from 'firebase/firestore';
import { db } from '../firebase';
import {
  NUTRITION_REFERENCE_NEW_STATUS,
  getNormalizedNutritionReferenceSynonyms,
  normalizeNutritionReferenceId,
} from './nutritionReferenceUtils';

const alsListe = (wert) => (Array.isArray(wert) ? wert : []);

/** Vorhandene Werte und die neuen, jeder nur einmal (Schreibweise, Umlaute und Leerzeichen zählen nicht). */
function vereine(vorhandene, neue) {
  const gesehen = new Set();
  return [...vorhandene, ...neue]
    .map((wert) => String(wert || '').trim())
    .filter((wert) => {
      const normalisiert = normalizeNutritionReferenceId(wert);
      if (!normalisiert || gesehen.has(normalisiert)) return false;
      gesehen.add(normalisiert);
      return true;
    });
}

const schreibe = (ingredientID, felder) =>
  setDoc(doc(db, 'nutritionReferences', ingredientID), { ingredientID, ...felder, updatedAt: serverTimestamp() }, { merge: true });

/**
 * Eine neue Zutat ohne Nährwerte. Die Quelle bleibt leer, bis Werte da sind: Ein eigener Wert stünde in keinem Filter
 * der Referenztabelle, und die ersten von Hand eingetragenen Werte sähen wie ein Wechsel der Quelle aus.
 */
function neueReferenz(entwurf, userId) {
  return {
    displayName: entwurf.displayName,
    synonyms: entwurf.synonyms,
    normalizedSynonyms: getNormalizedNutritionReferenceSynonyms({ synonyms: entwurf.synonyms }),
    name: entwurf.synonyms[0] || entwurf.displayName || entwurf.ingredientID,
    possibleUnits: entwurf.possibleUnits,
    status: NUTRITION_REFERENCE_NEW_STATUS,
    source: null,
    nutritionRelevant: true,
    updatedBy: userId,
  };
}

/** Gelernte Synonyme und Einheiten an einer Referenz; null, wenn sie alle schon kennt. */
function gelernt(zeile, { synonyms, possibleUnits }) {
  const alteSynonyme = alsListe(zeile?.synonyms);
  const alteEinheiten = alsListe(zeile?.possibleUnits);
  const neueSynonyme = vereine(alteSynonyme, synonyms);
  const neueEinheiten = vereine(alteEinheiten, possibleUnits);
  const unveraendert = neueSynonyme.length === vereine(alteSynonyme, []).length
    && neueEinheiten.length === vereine(alteEinheiten, []).length;
  if (unveraendert) return null;
  return {
    synonyms: neueSynonyme,
    normalizedSynonyms: getNormalizedNutritionReferenceSynonyms({ synonyms: neueSynonyme }),
    possibleUnits: neueEinheiten,
  };
}

/** Synonyme ohne die mehrdeutigen; null, wenn sich nichts ändert oder keines übrig bliebe. */
function bereinigt(zeile, mehrdeutig) {
  const alteSynonyme = alsListe(zeile?.synonyms);
  const uebrig = alteSynonyme.filter((synonym) => !mehrdeutig.has(synonym));
  if (uebrig.length === alteSynonyme.length || uebrig.length === 0) return null;
  return {
    synonyms: uebrig,
    normalizedSynonyms: getNormalizedNutritionReferenceSynonyms({ synonyms: uebrig }),
  };
}

/**
 * @param {object} zuordnung
 * @param {Array} [zuordnung.entwuerfe] - neue Zutaten aus buildPendingNutritionReferenceDraft
 * @param {Map} [zuordnung.ergaenzungen] - ingredientID → { synonyms, possibleUnits } (buildIngredientMatchLearningPlan)
 * @param {Map} [zuordnung.entfernungen] - ingredientID → mehrdeutige Synonyme (buildIngredientMatchLearningPlan)
 * @param {Array} [zuordnung.zeilen] - die geladenen Referenzen
 * @param {string|null} [zuordnung.userId]
 * Scheitert ein Eintrag, laufen die übrigen weiter: Das Rezept behält seine Zuordnung auch ohne ihn.
 */
export async function speichereZuordnungInReferenz({
  entwuerfe = [],
  ergaenzungen = new Map(),
  entfernungen = new Map(),
  zeilen = [],
  userId = null,
} = {}) {
  const zeileZu = (ingredientID) => zeilen.find((zeile) => String(zeile?.ingredientID || '').trim() === ingredientID);
  const versuche = async (ingredientID, felder) => {
    if (!felder) return;
    try {
      await schreibe(ingredientID, felder);
    } catch (err) {
      console.error(`Nährwert-Referenz „${ingredientID}“ konnte nicht gespeichert werden:`, err);
    }
  };

  await Promise.all(entwuerfe.map((entwurf) => versuche(entwurf.ingredientID, neueReferenz(entwurf, userId))));
  for (const [ingredientID, neu] of ergaenzungen) {
    await versuche(ingredientID, gelernt(zeileZu(ingredientID), neu));
  }
  for (const [ingredientID, mehrdeutig] of entfernungen) {
    await versuche(ingredientID, bereinigt(zeileZu(ingredientID), mehrdeutig));
  }
}
