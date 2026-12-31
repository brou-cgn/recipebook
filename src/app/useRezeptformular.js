import { useEffect, useLayoutEffect, useRef } from 'react';
import { deleteField } from 'firebase/firestore';
import {
  addRecipe, deleteRecipe, enableRecipeSharing, geleerteFelderZumLoeschen, importFelderZumLoeschen, updateRecipe,
} from '../utils/recipeFirestore';
import { recipeHasContent } from '../utils/recipeContent';
import { vorschaubildVeraltet } from '../utils/rezeptBilder';
import { privateListeDerVorlage, resolveImportGroupContext } from '../utils/recipeGroupContext';
import { notifyPrivateListMembers } from '../utils/pushNotifications';
import { zeigeHinweis } from '../utils/hinweis';
import useRueckfrage from '../hooks/useRueckfrage';
import { useSprache, useTexte } from '../contexts/SpracheContext';
import appMeldungenTexte from '../i18n/texte/appMeldungen';
import useVersuch from './useVersuch';

// Was das Formular bearbeitet. Es steht als `rezeptFormular` in der Navigation: Schließt es sich, ist auch das alles weg.
const NEUES_REZEPT = {
  recipe: null, // Rezept, das bearbeitet oder als Import geprüft wird (isTemp), oder die Vorlage einer neuen Version
  groupId: null, // Liste, aus der „Rezept hinzufügen“ kam
  neueVersion: false,
  // Vorschritt „Änderungen beschreiben“ (Berechtigung versionDictation), solange steht dahinter noch das Rezept
  beschreiben: false,
  aenderungen: '', // Zusammenfassung der KI, was sie an der neuen Version geändert hat
  webimportUrl: '',
  webimportAutorId: '',
};

/** Formular mit einem fertigen Import, der auf die Prüfung wartet */
export const zurPruefung = (recipe) => ({ ...NEUES_REZEPT, recipe });

/** Was beim Speichern vom Rezept wegfällt: im Formular geleerte Felder, Felder nur für den Import und ein Vorschaubild, zu dem das Bild nicht mehr passt */
const wegfallendeFelder = (bisher, felder) => ({
  // Beim nächsten Teilen entsteht es neu. Auch, wenn das Bild ganz wegfällt (Tech-Check P34)
  ...(vorschaubildVeraltet(felder.image, bisher) ? { imageThumbnail: deleteField() } : {}),
  ...importFelderZumLoeschen(bisher),
  ...geleerteFelderZumLoeschen(bisher, felder),
});

/**
 * Das Rezeptformular: neue Rezepte, Bearbeiten, neue Versionen und Importe, die jemand prüft und dann bestätigt oder verwirft.
 *
 * @param {object} currentUser
 * @param {object} daten - aus useAppDaten
 * @param {object} nav - aus useNavigation
 * @param {object} startlinks - aus useStartlinks
 * @param {object} melde
 * @param {function(string): void} melde.merkeGeprueft - ein Import ist bestätigt oder verworfen (useImportPruefung)
 * @param {function(): void} melde.vergissEingaben - was im Formular steht, ist hinfällig (useUngespeicherteEingaben)
 */
export default function useRezeptformular(currentUser, daten, nav, { links, erledige }, { merkeGeprueft, vergissEingaben }) {
  const { recipes, groups, publicGroupId } = daten;
  const { rezeptFormular: formular, oeffne } = nav;
  const t = useTexte(appMeldungenTexte);
  const { sprache } = useSprache();
  const versuche = useVersuch();
  const { frageNach, rueckfrage } = useRueckfrage();
  // Speichern, KI und Rückfrage dauern. Ist danach ein anderes Formular offen oder keins mehr, bleibt es dabei: Wer inzwischen woanders
  // ist, den holt ein verspätetes Ergebnis nicht zurück.
  const neuestes = useRef(formular);
  useLayoutEffect(() => {
    neuestes.current = formular;
  });
  const nochOffen = () => neuestes.current === formular;

  // Rezept von einer Webseite (Direktlink oder Kurzbefehl): Das Formular geht immer auf, der Import darin nur mit der Berechtigung dafür
  const { webimport } = links;
  const darfWebimport = currentUser.webimport;
  useEffect(() => {
    if (!webimport) return;
    oeffne({
      selectedRecipe: null,
      rezeptFormular: { ...NEUES_REZEPT, webimportUrl: darfWebimport ? webimport.url : '', webimportAutorId: webimport.autorId },
    });
    erledige('webimport');
  }, [webimport, darfWebimport, oeffne, erledige]);

  /** @param {object} [danach] - was danach offen ist */
  const schliesse = (danach) => {
    if (nochOffen()) oeffne({ rezeptFormular: null, ...danach });
  };

  /** Zeigt das Formular statt des Rezepts */
  const wechsleInsFormular = (rezeptFormular) => oeffne({ rezeptFormular, selectedRecipe: null });

  /** Für ein Rezept, das gerade erst ins Kochbuch kommt: Link zum Teilen anlegen und die Mitglieder seiner Liste benachrichtigen */
  const macheBekannt = async (id, { groupId, groupType }) => {
    let shareId;
    try {
      shareId = await enableRecipeSharing(id);
    } catch (error) {
      console.error('Error generating share link:', error);
    }
    if (groupType === 'private') notifyPrivateListMembers(groupId, id, currentUser.id, 'created');
    return shareId ? { shareId } : {};
  };

  /** Bearbeiten oder Import bestätigen. @returns {Promise<object>} was danach offen ist */
  const speichereBestehendes = async ({ id, selectedGroupId, ...felder }) => {
    const { recipe: bisher, groupId } = formular;
    // Erst mit der Bestätigung gehört ein Import in eine Liste und bekommt seinen Link, wie sonst ein neues Rezept
    const liste = bisher.isTemp ? resolveImportGroupContext({ selectedGroupId, activeGroupId: groupId, groups, publicGroupId }) : {};
    if (bisher.isTemp) merkeGeprueft(bisher.id);
    const weg = wegfallendeFelder(bisher, felder);
    await updateRecipe(id, { ...felder, ...liste, ...weg }, bisher.authorId);
    if (bisher.isTemp) {
      await macheBekannt(id, liste);
      return {}; // zurück in die Übersicht, dort öffnet sich der nächste Import (useImportPruefung)
    }
    const gespeichert = { ...bisher, ...felder };
    Object.keys(weg).forEach((feld) => delete gespeichert[feld]);
    return { selectedRecipe: gespeichert };
  };

  const legeAn = async ({ selectedGroupId, ...felder }) => {
    const { groupId, neueVersion, recipe: vorlage } = formular;
    // Aus der Vorlage einer Version kann auch ein Rezept für sich werden (Wahl im Formular, nur am eigenen Rezept). Es kommt ins Kochbuch
    // wie ein neues Rezept, aus einer privaten Liste heraus in dieselbe Liste.
    const version = neueVersion && Boolean(felder.parentRecipeId);
    const listeDerVorlage = neueVersion && !version ? privateListeDerVorlage(vorlage, groups) : undefined;
    const liste = resolveImportGroupContext({
      selectedGroupId: selectedGroupId || listeDerVorlage, activeGroupId: groupId, groups, publicGroupId, isCreatingVersion: version,
    });
    const angelegt = await addRecipe({ ...felder, ...liste }, currentUser.id);
    return { selectedRecipe: angelegt?.id ? { ...angelegt, ...await macheBekannt(angelegt.id, liste) } : angelegt };
  };

  const verwirf = (recipe) => {
    merkeGeprueft(recipe.id);
    deleteRecipe(recipe.id).catch((error) => console.error('Error discarding temp recipe:', error));
    if (nochOffen()) vergissEingaben();
    schliesse();
  };

  return {
    rueckfrage,

    neu: (groupId = null) => oeffne({ rezeptFormular: { ...NEUES_REZEPT, groupId } }),
    bearbeite: (recipe) => wechsleInsFormular({ ...NEUES_REZEPT, recipe }),
    pruefe: (recipe) => oeffne({ rezeptFormular: zurPruefung(recipe) }),

    neueVersion: (recipe) => {
      const version = { ...NEUES_REZEPT, recipe, neueVersion: true };
      // Beim Beschreiben bleibt das Rezept dahinter stehen
      if (currentUser.versionDictation) oeffne({ rezeptFormular: { ...version, beschreiben: true } });
      else wechsleInsFormular(version);
    },
    ueberspringeBeschreibung: () => wechsleInsFormular({ ...formular, beschreiben: false }),
    /** Arbeitet die Beschreibung per KI ein. Wirft bei Fehlern, die Meldung zeigt RecipeVersionDescribe. */
    uebernimmBeschreibung: async (beschreibung) => {
      const { recipe: original } = formular;
      const [{ applyRecipeVersionChanges }, { buildVersionRequest, mergeVersionChanges }] = await Promise.all([
        import('../utils/aiOcrService'),
        import('../utils/versionChanges'),
      ]);
      // Zusammenfassung in der geltenden Sprache, das Rezept bleibt deutsch (Mehrsprachigkeit PR 6q)
      const ergebnis = await applyRecipeVersionChanges(buildVersionRequest(original), beschreibung, sprache);
      if (!nochOffen()) return;
      wechsleInsFormular({
        ...formular, beschreiben: false, recipe: mergeVersionChanges(original, ergebnis), aenderungen: ergebnis.summary || '',
      });
    },

    speichere: (recipe) => versuche('fehlerRezeptSpeichern', async () => {
      const bearbeitet = formular.recipe?.id !== undefined && !formular.neueVersion;
      schliesse(await (bearbeitet ? speichereBestehendes(recipe) : legeAn(recipe)));
    }),

    /** Mehrere Rezepte auf einmal (CSV) */
    speichereViele: async (rezepte) => {
      const fehlgeschlagen = [];
      for (const rezept of rezepte) {
        try {
          await addRecipe(rezept, currentUser.id);
        } catch (error) {
          console.error('Error importing recipe:', rezept.title, error);
          fehlgeschlagen.push(`- ${rezept.title}: ${error.message}`);
        }
      }
      schliesse();
      const anzahl = rezepte.length - fehlgeschlagen.length;
      if (fehlgeschlagen.length === 0) {
        zeigeHinweis(t('rezepteImportiert', { anzahl }), { art: 'fertig' });
        return;
      }
      // Bleibt stehen: Welche Rezepte fehlen, steht nur hier
      zeigeHinweis([
        t('importAbgeschlossen'),
        t('rezepteImportiertKurz', { anzahl }),
        t('rezepteFehlgeschlagen', { anzahl: fehlgeschlagen.length }),
        ...fehlgeschlagen,
      ].join('\n'), { art: 'fehler', bleibt: true });
    },

    brichAb: async () => {
      const { recipe, neueVersion } = formular;
      if (recipe?.isTemp) {
        // Einen Import zu verwerfen löscht das Rezept. Wie bei jedem Rezept fragt die App nur nach, wenn schon etwas darin steht (AGENTS.md,
        // Löschaktionen).
        const verwerfen = !recipeHasContent(recipe) || await frageNach({
          title: t('importVerwerfen'),
          message: t('importVerwerfenFrage', { titel: recipe.title || t('unbenanntesRezept') }),
          confirmLabel: t('verwerfen'),
        });
        if (verwerfen) verwirf(recipe);
        return;
      }
      // Nach dem Bearbeiten zurück zum Rezept, von dem es ausging
      const bearbeitet = recipe?.id !== undefined && !neueVersion;
      schliesse(bearbeitet && { selectedRecipe: recipes.find((r) => r.id === recipe.id) || recipe });
    },
  };
}
