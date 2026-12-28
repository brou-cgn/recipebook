import { arrayMove } from '@dnd-kit/sortable';
import holeEintragZurueck from '../../utils/holeEintragZurueck';
import NamenListe from './NamenListe';

/**
 * Speisekategorien.
 * @param {Object} props.vorgemerkt - `kategorien` aus useListenAenderungen
 * @param {Function} props.meldeGeloescht - notifyDeleted aus useUndoableDelete
 */
export default function SpeisekategorienListe({ werte, setWerte, vorgemerkt, meldeGeloescht, darfUmbenennen }) {
  const aendere = (aendereListe) => setWerte((bisher) => ({ ...bisher, mealCategories: aendereListe(bisher.mealCategories) }));

  const neueKategorie = (name) => {
    if (!name || werte.mealCategories.includes(name)) return false;
    aendere((liste) => [...liste, name]);
    vorgemerkt.behalte(name);
    return true;
  };
  const benenneUm = (alt, neu) => {
    if (werte.mealCategories.includes(neu)) return;
    aendere((liste) => liste.map((name) => (name === alt ? neu : name)));
    vorgemerkt.benenneUm(alt, neu);
  };
  const loesche = (kategorie) => {
    const index = werte.mealCategories.indexOf(kategorie);
    const warVorgemerkt = vorgemerkt.geloescht.includes(kategorie);
    aendere((liste) => liste.filter((name) => name !== kategorie));
    vorgemerkt.loesche(kategorie);
    meldeGeloescht({
      id: `category:${kategorie}`,
      name: kategorie,
      undo: () => {
        aendere((liste) => holeEintragZurueck(liste, kategorie, index));
        if (!warVorgemerkt) vorgemerkt.behalte(kategorie);
      },
    });
  };

  return (
    <NamenListe
      titel="Speisekategorien"
      platzhalter="Neue Speisekategorie hinzufügen..."
      bildHinweis="Bild – siehe „Bilder & Icons“"
      namen={werte.mealCategories}
      onNeu={neueKategorie}
      onVerschiebe={(gezogen, ziel) => aendere((liste) => arrayMove(liste, liste.indexOf(gezogen), liste.indexOf(ziel)))}
      onUmbenennen={darfUmbenennen ? benenneUm : undefined}
      onLoeschen={loesche}
    />
  );
}
