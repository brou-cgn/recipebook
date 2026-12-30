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
      <p className="section-description">Umbenennen und Löschen gilt auch für alle Rezepte mit diesem Typ.</p>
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

const typSchluessel = (typ) => `type:${typ}`;

/** Küchenbetrieb › Kulinariktypen: Low Carb prüfen, Vorschläge freigeben, Typen und Gruppen pflegen. */
export default function KulinariktypenTab() {
  const listen = useKulinarikListen();
  const geloescht = useUndoableDelete();
  const { stand } = listen;
  const banner = geloescht.banners.at(-1);

  // Umbenennen und Löschen geht auch an alle Rezepte, deshalb gilt ein gelöschter Typ erst nach „Rückgängig“ als weg
  const istDa = (typ) => !geloescht.pendingKeys.has(typSchluessel(typ));
  const typen = stand?.types.filter(istDa);
  const gruppen = stand?.groups.map((gruppe) => ({ ...gruppe, children: gruppe.children.filter(istDa) }));

  // false, wenn die Regeln der Listen die Änderung ablehnen (Name leer oder schon vergeben)
  const aendere = (aenderung, ueberall) => {
    if (!aenderung(stand)) return false;
    speichere(aenderung, ueberall);
    return true;
  };
  const speichere = (aenderung, ueberall) => listen.aendere(aenderung, ueberall).catch((error) => {
    console.error('Error saving cuisine lists:', error);
    zeigeHinweis('Fehler beim Speichern der Kulinarik-Listen. Bitte versuche es erneut.', { art: 'fehler' });
  });

  const neuerTyp = (name) => {
    const schluessel = typSchluessel(name.trim()).toLowerCase();
    const gerade = geloescht.banners.find(({ key }) => key.toLowerCase() === schluessel);
    if (gerade) geloescht.undoDelete(gerade.id);
    return Boolean(gerade) || aendere((bisher) => addCuisineType(bisher, name));
  };
  const loescheTyp = (typ) => geloescht.scheduleDelete({
    key: typSchluessel(typ),
    message: `„${typ}“ entfernt`,
    onUndo: () => {},
    onConfirm: () => speichere((bisher) => removeCuisineType(bisher, typ)?.state, [{ von: typ, nach: null }]),
  });
  // Die Gruppen stehen nur in den Listen: Sie sind sofort gelöscht, „Rückgängig“ setzt sie wieder ein
  const entferne = (loesche, id, name) => {
    const { restore } = loesche(stand);
    speichere((bisher) => loesche(bisher)?.state);
    geloescht.notifyDeleted({ id, name, undo: () => speichere(restore) });
  };

  return (
    <>
      {/* Vor den Abschnitten: Settings.css gestaltet den letzten anders (:last-of-type) */}
      <UndoSnackbar message={banner?.message} seit={banner?.seit} onUndo={() => geloescht.undoDelete(banner.id)} />
      <LowCarb />
      <KulinarikVorschlaege listen={listen} geloescht={geloescht} />
      {stand && (
        <>
          <Typen
            typen={typen}
            onNeu={neuerTyp}
            onUmbenennen={(alt, neu) => aendere((bisher) => renameCuisineType(bisher, alt, neu), [{ von: alt, nach: neu }])}
            onLoeschen={loescheTyp}
          />
          <KulinarikGruppen
            gruppen={gruppen}
            typen={typen}
            onNeu={(name) => aendere((bisher) => addCuisineGroup(bisher, name))}
            onLoeschen={(gruppe) => entferne((bisher) => removeCuisineGroup(bisher, gruppe), `group:${gruppe}`, gruppe)}
            onUntertypNeu={(gruppe, typ) => aendere((bisher) => addChildToGroup(bisher, gruppe, typ))}
            onUntertypLoeschen={(gruppe, typ) => entferne(
              (bisher) => removeChildFromGroup(bisher, gruppe, typ), `group-child:${gruppe}:${typ}`, typ,
            )}
          />
        </>
      )}
    </>
  );
}
