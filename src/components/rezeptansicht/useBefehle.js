import { useState } from 'react';
import { useTexte } from '../../contexts/SpracheContext';
import useFavoritenIds from '../../hooks/useFavoritenIds';
import useRueckfrage from '../../hooks/useRueckfrage';
import rezeptansichtTexte from '../../i18n/texte/rezeptansicht';
import { zeigeHinweis } from '../../utils/hinweis';
import { recipeHasContent } from '../../utils/recipeContent';
import { resetRecipeThumbnail, updateRecipe } from '../../utils/recipeFirestore';

/**
 * Was man mit dem gezeigten Rezept tut, je mit Rückfrage und Hinweis: löschen, veröffentlichen, Vorschaubild zurücksetzen, Entwurf an und
 * aus, Favorit an und aus. Was davon jemand darf, sagt rechte.js.
 *
 * @param {object} props
 * @param {object} props.stand - aus useRezeptStand
 * @param {string} props.titel - in der geltenden Sprache
 * @param {object} [props.currentUser]
 * @param {function(string): void} [props.onDelete]
 * @param {function(string): Promise<boolean>} [props.onPublish] - ob es geklappt hat; warum nicht, hat dann schon ein Hinweis gesagt
 * @param {function(string, boolean): Promise<boolean>} [props.onToggleFavorite] - ob es danach Favorit ist; ebenso
 */
export default function useBefehle({ stand: { recipe, aendere }, titel, currentUser, onDelete, onPublish, onToggleFavorite }) {
  const tAnsicht = useTexte(rezeptansichtTexte);
  const { frageNach, rueckfrage } = useRueckfrage();
  const { ids: gemerkteFavoriten, geladen: favoritenGelesen } = useFavoritenIds(currentUser?.id);
  // Rezept-ID → Favorit oder nicht, für alles, was hier umgeschaltet wurde: Der Hook liest nur beim Öffnen
  const [umgeschaltet, setUmgeschaltet] = useState({});
  const [veroeffentlicht, setVeroeffentlicht] = useState(false);
  const [setztZurueck, setSetztZurueck] = useState(false);

  const istFavorit = (recipeId) => umgeschaltet[recipeId] ?? gemerkteFavoriten.includes(recipeId);

  return {
    /** Der Dialog der offenen Rückfrage, gehört ins JSX der Ansicht */
    rueckfrage,
    istFavorit,
    /** Sind die Favoriten gelesen? Vorher steht jedes Rezept als keiner da */
    favoritenGelesen,
    /** Läuft das Veröffentlichen bzw. Zurücksetzen gerade? */
    veroeffentlicht,
    setztZurueck,

    schalteFavorit: async () => {
      const favorit = !istFavorit(recipe.id);
      if (!await onToggleFavorite(recipe.id, favorit)) return;
      setUmgeschaltet((alle) => ({ ...alle, [recipe.id]: favorit }));
      // Die App zeichnet danach neu. Kennt sie einen eben angelegten Freigabe-Link noch nicht, bliebe hier sonst „Teilen“ statt „Link
      // kopieren“ stehen, und ein zweiter Link entwertete den ersten
      if (recipe.shareId) aendere(recipe.id, { shareId: recipe.shareId });
    },

    // Löschregel (AGENTS.md, Löschaktionen): Ein Rezept mit Inhalt fragt nach, ein leeres (nur Titel) nicht
    loesche: async () => {
      if (recipeHasContent(recipe) && !await frageNach({ title: tAnsicht('rezeptLoeschen'), message: tAnsicht('loeschenFrage', { titel }) })) return;
      onDelete(recipe.id);
    },

    veroeffentliche: async () => {
      const ja = await frageNach({
        title: tAnsicht('rezeptVeroeffentlichen'),
        message: tAnsicht('veroeffentlichenFrage', { titel }),
        confirmLabel: tAnsicht('veroeffentlichen'),
        confirmVariant: 'primary',
      });
      if (!ja) return;
      setVeroeffentlicht(true);
      if (await onPublish(recipe.id)) aendere(recipe.id, { publishedToPublic: true });
      setVeroeffentlicht(false);
    },

    setzeVorschaubildZurueck: async () => {
      const ja = await frageNach({
        title: tAnsicht('thumbnailZuruecksetzenTitel'),
        message: tAnsicht('thumbnailFrage', { titel }),
        confirmLabel: tAnsicht('thumbnailZuruecksetzen'),
        confirmVariant: 'primary',
      });
      if (!ja) return;
      setSetztZurueck(true);
      try {
        await resetRecipeThumbnail(recipe.id);
        aendere(recipe.id, { imageThumbnail: undefined });
      } catch (error) {
        console.error('Error resetting thumbnail:', error);
        zeigeHinweis(tAnsicht('fehlerThumbnail'), { art: 'fehler' });
      } finally {
        setSetztZurueck(false);
      }
    },

    schalteEntwurf: async () => {
      const isPrivate = !recipe.isPrivate;
      try {
        await updateRecipe(recipe.id, { isPrivate });
        aendere(recipe.id, { isPrivate });
      } catch (error) {
        console.error('Error updating draft status:', error);
        zeigeHinweis(tAnsicht('fehlerStatus'), { art: 'fehler' });
      }
    },
  };
}
