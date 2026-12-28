import { arrayMove } from '@dnd-kit/sortable';
import {
  addChildToGroup, addCuisineGroup, addCuisineType, removeChildFromGroup, removeCuisineGroup, removeCuisineType, renameCuisineType,
} from '../../utils/cuisineListOps';
import KulinarikGruppen from './KulinarikGruppen';
import NamenListe from './NamenListe';

const ausWerten = (werte) => ({ types: werte.cuisineTypes, groups: werte.cuisineGroups || [] });
const inWerte = (werte, stand) => ({ ...werte, cuisineTypes: stand.types, cuisineGroups: stand.groups });

/**
 * Küchentypen und ihre Gruppen. Die Regeln der Listen stehen in utils/cuisineListOps (gemeinsam mit den App-Aufrufen).
 * @param {Object} props.vorgemerkt - `kuechentypen` aus useListenAenderungen
 * @param {Function} props.meldeGeloescht - notifyDeleted aus useUndoableDelete
 */
export default function KulinarikListen({ werte, setWerte, vorgemerkt, meldeGeloescht, darfUmbenennen }) {
  const stand = ausWerten(werte);
  // Neuer Stand oder null, wenn die Regeln ihn ablehnen (Name leer oder schon vergeben)
  const uebernimm = (neu) => {
    if (neu) setWerte((bisher) => inWerte(bisher, neu));
    return Boolean(neu);
  };
  const entferne = (entfernt, id, name, beimZurueckholen) => {
    uebernimm(entfernt.state);
    meldeGeloescht({
      id,
      name,
      undo: () => {
        setWerte((bisher) => inWerte(bisher, entfernt.restore(ausWerten(bisher))));
        beimZurueckholen?.();
      },
    });
  };

  const neuerTyp = (name) => {
    const angenommen = uebernimm(addCuisineType(stand, name));
    if (angenommen) vorgemerkt.behalte(name);
    return angenommen;
  };
  const loescheTyp = (typ) => {
    const warVorgemerkt = vorgemerkt.geloescht.includes(typ);
    vorgemerkt.loesche(typ);
    entferne(removeCuisineType(stand, typ), `cuisine:${typ}`, typ, () => {
      if (!warVorgemerkt) vorgemerkt.behalte(typ);
    });
  };
  const benenneTypUm = (alt, neu) => {
    if (uebernimm(renameCuisineType(stand, alt, neu))) vorgemerkt.benenneUm(alt, neu);
  };
  const verschiebeTyp = (gezogen, ziel) => setWerte((bisher) => ({
    ...bisher,
    cuisineTypes: arrayMove(bisher.cuisineTypes, bisher.cuisineTypes.indexOf(gezogen), bisher.cuisineTypes.indexOf(ziel)),
  }));

  return (
    <>
      <NamenListe
        titel="Kulinarik-Typen"
        platzhalter="Neuen Kulinarik-Typ hinzufügen..."
        bildHinweis="Icon – siehe „Bilder & Icons“"
        namen={stand.types}
        onNeu={neuerTyp}
        onVerschiebe={verschiebeTyp}
        onUmbenennen={darfUmbenennen ? benenneTypUm : undefined}
        onLoeschen={loescheTyp}
      />
      <KulinarikGruppen
        gruppen={stand.groups}
        typen={stand.types}
        onNeu={(name) => uebernimm(addCuisineGroup(stand, name))}
        onLoeschen={(gruppe) => entferne(removeCuisineGroup(stand, gruppe), `group:${gruppe}`, gruppe)}
        onUntertypNeu={(gruppe, typ) => uebernimm(addChildToGroup(stand, gruppe, typ))}
        onUntertypLoeschen={(gruppe, typ) => entferne(removeChildFromGroup(stand, gruppe, typ), `group-child:${gruppe}:${typ}`, typ)}
      />
    </>
  );
}
