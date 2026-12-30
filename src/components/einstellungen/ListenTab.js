import { useEffect, useState } from 'react';
import Button from '../Button';
import ListenUebersetzungen from '../ListenUebersetzungen';
import UndoSnackbar from '../UndoSnackbar';
import useRueckfrage from '../../hooks/useRueckfrage';
import useUndoableDelete from '../../hooks/useUndoableDelete';
import { getRolePermissions } from '../../utils/userManagement';
import EinheitenTabelle from './EinheitenTabelle';
import KulinarikListen from './KulinarikListen';
import SpeisekategorienListe from './SpeisekategorienListe';
import UmrechnungsTabelle from './UmrechnungsTabelle';

/** Einstellungen › Listen & Kategorien (Admins und Moderatoren). */
export default function ListenTab({ werte, setWerte, aenderungen, rolle, isAdmin, onZuruecksetzen, onSave, speichert }) {
  const [rechte, setRechte] = useState(null);
  const { frageNach, rueckfrage } = useRueckfrage();
  const geloescht = useUndoableDelete();

  useEffect(() => {
    getRolePermissions().then(setRechte);
  }, []);

  const setzeZurueck = async () => {
    const ja = await frageNach({
      title: 'Listen zurücksetzen',
      message: 'Möchtest du wirklich alle Listen auf die Standardwerte zurücksetzen?',
      confirmLabel: 'Zurücksetzen',
    });
    if (ja) await onZuruecksetzen();
  };

  // Gespeichert heißt gelöscht, auch in den Rezepten: „Rückgängig“ holte danach nur noch den Namen zurück
  const speichere = () => {
    geloescht.commitAll();
    onSave();
  };

  const liste = {
    werte,
    setWerte,
    meldeGeloescht: geloescht.notifyDeleted,
    darfUmbenennen: isAdmin || rechte?.[rolle]?.editLists === true,
  };
  return (
    <>
      <div className="settings-tab-header">
        <h2>Listen &amp; Kategorien</h2>
      </div>
      <KulinarikListen {...liste} vorgemerkt={aenderungen.kuechentypen} />
      <SpeisekategorienListe {...liste} vorgemerkt={aenderungen.kategorien} />
      <EinheitenTabelle {...liste} />
      <UmrechnungsTabelle {...liste} />
      <ListenUebersetzungen lists={werte} kiVorschlaege={isAdmin} />
      <div className="settings-actions">
        <Button variant="ghost" onClick={setzeZurueck}>
          Auf Standard zurücksetzen
        </Button>
        <Button variant="primary" onClick={speichere} loading={speichert}>
          Einstellungen speichern
        </Button>
      </div>
      <UndoSnackbar itemName={geloescht.pendingName} seit={geloescht.pendingSeit} onUndo={geloescht.undo} />
      {rueckfrage}
    </>
  );
}
