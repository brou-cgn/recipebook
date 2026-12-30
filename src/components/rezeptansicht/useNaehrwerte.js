import { useMemo, useRef, useState } from 'react';
import { httpsCallable } from 'firebase/functions';
import { db, functions } from '../../firebase';
import { useNutritionReference } from '../../contexts/NutritionReferenceContext';
import { useTexte } from '../../contexts/SpracheContext';
import { useIngredientIDMatching } from '../../hooks/useIngredientIDMatching';
import naehrwerteTexte from '../../i18n/texte/naehrwerte';
import { zeigeHinweis } from '../../utils/hinweis';
import { evaluateLowCarbTag } from '../../utils/lowCarb';
import { berechneNaehrwerte } from '../../utils/nutritionCalculation';
import { updateRecipe } from '../../utils/recipeFirestore';
import { canAssignIngredientIDs } from '../../utils/userManagement';
import { speichereZutatenIds } from '../../utils/zutatenIdsZuordnen';

function alsMs(zeit) {
  if (zeit?.toMillis) return zeit.toMillis();
  if (zeit instanceof Date) return zeit.getTime();
  return typeof zeit === 'number' ? zeit : null;
}

/** Hat sich nach der letzten Berechnung eine Referenz geändert, mit der dieses Rezept rechnet? */
function mussNeuGerechnetWerden(ingredients, berechnetAm, referenzen) {
  const geaendert = new Map(referenzen.flatMap((zeile) => {
    const id = zeile?.recalc === true ? String(zeile.ingredientID || '').trim() : '';
    return id ? [[id, alsMs(zeile.recalcDate)]] : [];
  }));
  if (geaendert.size === 0 || !Array.isArray(ingredients)) return false;
  return ingredients.some((zutat) => {
    if (!zutat || typeof zutat !== 'object' || zutat.type === 'heading') return false;
    const id = String(zutat.ingredientID || '').trim();
    if (!geaendert.has(id)) return false;
    const geaendertAm = geaendert.get(id);
    return geaendertAm === null || berechnetAm === null || geaendertAm > berechnetAm;
  });
}

/**
 * Nährwerte des gezeigten Rezepts: anzeigen, berechnen und speichern, vorher die Zutaten den Referenzen zuordnen. Die Dialoge dazu
 * zeichnet NaehrwertDialoge.js.
 *
 * @param {object} props
 * @param {object} props.stand - aus useRezeptStand
 * @param {object[]} props.allRecipes
 * @param {object} [props.currentUser]
 * @param {object[]} props.einheiten - Portionseinheiten
 */
export default function useNaehrwerte({ stand: { recipe, aendere }, allRecipes, currentUser, einheiten }) {
  const tNaehr = useTexte(naehrwerteTexte);
  const { rows: referenzen, loading: referenzenLaden, reload: ladeReferenzenNeu } = useNutritionReference();
  const [offen, setOffen] = useState(false);
  // Lässt den offenen Dialog noch einmal rechnen, nachdem darin Zutaten zugeordnet sind
  const [rechneNeu, setRechneNeu] = useState(0);
  const zuordnungAusDialog = useRef(false);

  const zuordnung = useIngredientIDMatching({
    recipe,
    nutritionReferenceRows: referenzen,
    reloadNutritionReferences: ladeReferenzenNeu,
    currentUserId: currentUser?.id || null,
    ingredientMatchFromModalRef: zuordnungAusDialog,
    persistIngredientIDs: async ({ recipe: ziel, fieldName, updatedIngredients }) => {
      // Zuordnen dürfen Autor, Moderatoren und Admins (Tech-Check S37). Für alle anderen gilt die Zuordnung nur in dieser Ansicht; die
      // Nährwerte rechnen trotzdem. Autor und Admin speichern direkt, Moderatoren an fremden Rezepten über die Cloud Function, die nur
      // die IDs setzt (S43)
      if (canAssignIngredientIDs(currentUser, ziel)) {
        try {
          await speichereZutatenIds({ currentUser, recipe: ziel, feld: fieldName, neueListe: updatedIngredients, updateRecipe });
        } catch (error) {
          console.error('Could not persist ingredientIDs:', error);
          return;
        }
      }
      aendere(ziel.id, { [fieldName]: updatedIngredients });
    },
  });

  // Mit den Nährwerten kann sich entscheiden, ob das Rezept „Low Carb“ ist. Bleibt es dabei, wird die Kulinarik nicht mitgeschrieben
  const speichere = async (naehrwerte) => {
    const lowCarb = evaluateLowCarbTag({ ...recipe, naehrwerte });
    const felder = lowCarb.changed ? { naehrwerte, kulinarik: lowCarb.kulinarik } : { naehrwerte };
    await updateRecipe(recipe.id, felder);
    aendere(recipe.id, felder);
  };

  // Rechnet ohne offenen Dialog, mit derselben Berechnung wie er
  const berechne = async (zutaten, protokoll, zeilen) => {
    const vorherigeNaehrwerte = recipe.naehrwerte || {};
    const berechnung = await berechneNaehrwerte({
      zutaten,
      vorherigeNaehrwerte,
      nutritionReferenceRows: zeilen,
      allRecipes,
      portionUnits: einheiten,
      dienste: { httpsCallable, functions, db },
      vorDemStart: async () => {
        const naehrwerte = { ...vorherigeNaehrwerte, calcPending: true, calcPendingAt: Date.now(), calcError: null };
        try {
          await updateRecipe(recipe.id, { naehrwerte });
        } catch (error) {
          console.error('Could not persist calcPending state:', error);
        }
        aendere(recipe.id, { naehrwerte });
      },
    });
    if (berechnung.status !== 'fertig') return;

    if (protokoll.length > 0) console.info('IngredientID matching results for nutrition calculation', protokoll);
    // Eine zurückgeschriebene Referenz neu laden, wie der Dialog es tut
    if (berechnung.referenzGeaendert) {
      Promise.resolve(ladeReferenzenNeu()).catch((error) => {
        console.error('Could not refresh nutritionReferences after nutrition calculation:', error);
      });
    }
    try {
      await speichere({
        ...berechnung.naehrwerte,
        ingredientIDMatchingLog: protokoll.length > 0 ? protokoll : null,
        ingredientIDMatchingLoggedAt: protokoll.length > 0 ? Date.now() : null,
      });
    } catch (error) {
      console.error('Could not persist nutrition data:', error);
    }
  };

  const ordneZuUndBerechne = async () => {
    if (referenzenLaden) {
      zeigeHinweis(tNaehr('referenzLaedt'));
      return;
    }
    if (referenzen.length === 0) {
      console.error('Nährwert-Referenzdaten konnten nicht geladen werden.');
      zeigeHinweis(tNaehr('referenzNichtGeladen'), { art: 'fehler' });
      return;
    }
    const fertig = await zuordnung.ensureIngredientIDsForNutrition();
    if (fertig) await berechne(fertig.updatedIngredients, fertig.matchingLog, referenzen);
  };

  const { kalorien, calcError, calcNotIncluded, calcPending, calcCompletedAt = null } = recipe.naehrwerte || {};
  const vorhanden = Boolean(kalorien != null || calcError || calcNotIncluded);
  const nachkalkulieren = useMemo(
    () => mussNeuGerechnetWerden(recipe.ingredients, calcCompletedAt, referenzen),
    [recipe.ingredients, calcCompletedAt, referenzen]
  );

  return {
    referenzen,
    ladeReferenzenNeu,
    vorhanden,
    veraltet: vorhanden && nachkalkulieren,
    offen,
    schliesse: () => setOffen(false),
    rechneNeu,
    speichere,
    zuordnung,

    /** Tipp auf den Knopf: vorhandene Werte anzeigen, fehlende berechnen */
    tippe: () => {
      if (vorhanden) setOffen(true);
      else if (!calcPending) ordneZuUndBerechne();
    },

    bestaetigeZuordnung: async () => {
      const fertig = await zuordnung.bestaetigeZuordnung();
      if (!fertig) return;
      // Hat der offene Dialog danach gefragt, rechnet er selbst, mit Fortschritt und Ergebnis. Er liest die Referenzen aus dem nächsten
      // Zeichnen: Das geht nur, wenn sie neu geladen sind, sonst rechnet die Ansicht mit den ergänzten Zeilen
      if (fertig.ausNaehrwertDialog && offen && fertig.neuGeladen) setRechneNeu((bisher) => bisher + 1);
      else await berechne(fertig.ingredients, fertig.matchingLog, fertig.referenzZeilen);
    },
  };
}
