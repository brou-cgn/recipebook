import { useState } from 'react';
import useInlineRename from '../../hooks/useInlineRename';
import useKulinarikListen from '../../hooks/useKulinarikListen';
import useUndoableDelete from '../../hooks/useUndoableDelete';
import {
  addChildToGroup, addCuisineGroup, addCuisineType, removeChildFromGroup, removeCuisineGroup, removeCuisineType, renameCuisineType,
} from '../../utils/cuisineListOps';
import { zeigeHinweis } from '../../utils/hinweis';
import { pruefeLowCarb } from '../../utils/kuechenbetriebAuftraege';
import Button from '../Button';
import KulinarikGruppen from '../einstellungen/KulinarikGruppen';
import PencilIcon from '../icons/PencilIcon';
import LoeschZeile from '../LoeschZeile';
import RowIconButton from '../RowIconButton';
import UndoSnackbar from '../UndoSnackbar';
import { AuftragsMeldung, useAuftrag } from './Auftrag';
import KulinarikVorschlaege from './KulinarikVorschlaege';

function LowCarb() {
  const { laeuft, meldung, starte } = useAuftrag();
  return (
    <div className="settings-section">
      <h3>Low Carb</h3>
      <p className="app-calls-info-text">
        Prüft alle Rezepte anhand ihrer gespeicherten Nährwerte und setzt oder entfernt den
        Kulinariktyp „Low Carb“. Einmalig für den Bestand nötig – neu angelegte und geänderte
        Rezepte werden bereits bei jeder Nährwertberechnung automatisch mitgeprüft.
        Rezepte mit unvollständigen Nährwerten werden übersprungen und behalten ihren Tag.
        Mehrfaches Ausführen ist unschädlich: ein Rezept mit korrektem Tag wird nicht geschrieben.
        Die Zahlen erscheinen direkt hier; welche Rezepte betroffen sind und auf welcher
        Rechengrundlage sie beurteilt wurden, geht zusätzlich per E-Mail an alle Admins.
      </p>
      <div className="app-calls-action-row">
        <Button onClick={() => starte('lowCarb', pruefeLowCarb, 'Fehler bei der Low-Carb-Vollversorgung')} loading={Boolean(laeuft)}>
          {laeuft ? 'Prüfung läuft…' : 'Low Carb für alle Rezepte prüfen'}
        </Button>
        <AuftragsMeldung meldung={meldung} />
      </div>
    </div>
  );
}

function Typ({ name, onUmbenennen, onLoeschen }) {
  const { isEditing, editValue, setEditValue, start, confirm, onKeyDown } = useInlineRename(name, onUmbenennen);
  return (
    <LoeschZeile name={name} onRemove={() => onLoeschen(name)} gesperrt={isEditing}>
      {isEditing ? (
        <input
          type="text"
          value={editValue}
          onChange={(e) => setEditValue(e.target.value)}
          onBlur={confirm}
          onKeyDown={onKeyDown}
          autoFocus
          className="list-item-edit-input"
          aria-label="Kulinariktyp umbenennen"
        />
      ) : (
        <>
          <span>{name}</span>
          <RowIconButton label={`${name} umbenennen`} onClick={start}><PencilIcon /></RowIconButton>
        </>
      )}
    </LoeschZeile>
  );
}

function Typen({ typen, onNeu, onUmbenennen, onLoeschen }) {
  const [name, setName] = useState('');
  const fuegeHinzu = () => {
    if (onNeu(name)) setName('');
  };
  return (
    <div className="settings-section">
      <h3>Kulinarik-Typen</h3>
      <div className="list-input">
        <input
          type="text"
          value={name}
          onChange={(e) => setName(e.target.value)}
          onKeyDown={(e) => e.key === 'Enter' && fuegeHinzu()}
          placeholder="Neuen Kulinarik-Typ hinzufügen..."
          aria-label="Neuen Kulinarik-Typ eingeben"
        />
        <Button onClick={fuegeHinzu}>Hinzufügen</Button>
      </div>
      <div className="list-items">
        {typen.length === 0 && <p className="section-description">Noch keine Kulinarik-Typen vorhanden.</p>}
        {typen.map((typ) => <Typ key={typ} name={typ} onUmbenennen={onUmbenennen} onLoeschen={onLoeschen} />)}
      </div>
    </div>
  );
}

/** Küchenbetrieb › Kulinariktypen: Low Carb prüfen, Vorschläge freigeben, Typen und Gruppen pflegen. */
export default function KulinariktypenTab({ recipes, onUpdateRecipe }) {
  const listen = useKulinarikListen();
  const geloescht = useUndoableDelete();
  const { stand } = listen;
  const banner = geloescht.banners.at(-1);

  // Neuer Stand oder null, wenn die Regeln ihn ablehnen (Name leer oder schon vergeben)
  const uebernimm = (neu) => {
    if (neu) {
      listen.speichere(neu).catch((error) => {
        console.error('Error saving cuisine lists:', error);
        zeigeHinweis('Fehler beim Speichern der Kulinarik-Listen. Bitte versuche es erneut.');
      });
    }
    return Boolean(neu);
  };
  const entferne = (entfernt, id, name) => {
    uebernimm(entfernt.state);
    geloescht.notifyDeleted({ id, name, undo: async () => uebernimm(entfernt.restore(await listen.holeStand())) });
  };

  return (
    <>
      {/* Vor den Abschnitten: Settings.css gestaltet den letzten anders (:last-of-type) */}
      <UndoSnackbar message={banner?.message} onUndo={() => geloescht.undoDelete(banner.id)} />
      <LowCarb />
      <KulinarikVorschlaege recipes={recipes} onUpdateRecipe={onUpdateRecipe} listen={listen} geloescht={geloescht} />
      {stand && (
        <>
          <Typen
            typen={stand.types}
            onNeu={(name) => uebernimm(addCuisineType(stand, name))}
            onUmbenennen={(alt, neu) => uebernimm(renameCuisineType(stand, alt, neu))}
            onLoeschen={(typ) => entferne(removeCuisineType(stand, typ), `type:${typ}`, typ)}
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
      )}
    </>
  );
}
