import { useState } from 'react';
import { enableRecipeSharing } from '../../utils/recipeFirestore';
import Button from '../Button';
import RezeptTabelle from './RezeptTabelle';

/** Küchenbetrieb › Rezepte ohne Link: öffentliche Rezepte, die sich noch nicht teilen lassen. */
export default function OhneLinkTab({ recipes }) {
  const [stand, setStand] = useState({}); // Rezept-ID → 'laeuft' | 'fertig' | 'fehler'
  const setze = (id, wert) => setStand((bisher) => ({ ...bisher, [id]: wert }));
  const ohneLink = recipes.filter((rezept) => rezept.publishedToPublic && !rezept.shareId && stand[rezept.id] !== 'fertig');

  const erstelleLink = async ({ id }) => {
    setze(id, 'laeuft');
    try {
      await enableRecipeSharing(id);
      setze(id, 'fertig');
    } catch (error) {
      console.error('Error creating share link:', error);
      setze(id, 'fehler');
    }
  };

  return (
    <>
      <p className="app-calls-info-text">
        Hier sind alle öffentlichen Rezepte aufgelistet, die noch keinen Shared Link besitzen.
        Per Klick auf den Button kann ein Shared Link für das jeweilige Rezept erstellt werden.
      </p>
      <RezeptTabelle
        rezepte={ohneLink}
        leer="Alle öffentlichen Rezepte haben bereits einen Shared Link."
        gesamt={`${ohneLink.length === 1 ? 'Rezept' : 'Rezepte'} ohne Link`}
        aktion={(rezept) => (
          <>
            <Button onClick={() => erstelleLink(rezept)} loading={stand[rezept.id] === 'laeuft'}>
              {stand[rezept.id] === 'laeuft' ? 'Wird erstellt…' : 'Link erstellen'}
            </Button>
            {stand[rezept.id] === 'fehler' && <span className="app-calls-share-error">Fehler beim Erstellen des Links.</span>}
          </>
        )}
      />
    </>
  );
}
