import { useState } from 'react';
import Button from '../Button';
import LoeschZeile from '../LoeschZeile';
import UndoSnackbar from '../UndoSnackbar';
import { ADJEKTIVGRUPPEN, EINHEITENGRUPPEN } from './begriffsgruppen';

/**
 * Eingabe und Liste der Begriffe einer Gruppe.
 * @param {React.ReactNode} props.leer - steht da, solange die Gruppe leer ist
 * @param {(begriff: string) => boolean} props.onNeu - true, wenn der Begriff angenommen ist; dann leert sich das Feld
 */
function BegriffeListe({ begriffe, platzhalter, leer, onNeu, onLoeschen }) {
  const [eingabe, setEingabe] = useState('');
  const fuegeHinzu = () => {
    if (onNeu(eingabe)) setEingabe('');
  };
  return (
    <>
      <div className="list-input">
        <input
          type="text"
          value={eingabe}
          onChange={(e) => setEingabe(e.target.value)}
          onKeyDown={(e) => e.key === 'Enter' && fuegeHinzu()}
          placeholder={`${platzhalter}...`}
          aria-label={platzhalter}
        />
        <Button onClick={fuegeHinzu} disabled={!eingabe.trim()}>Hinzufügen</Button>
      </div>
      <div className="list-items">
        {begriffe.length === 0 ? leer : begriffe.map((begriff) => (
          <LoeschZeile key={begriff} name={begriff} onRemove={() => onLoeschen(begriff)}>
            <span>{begriff}</span>
          </LoeschZeile>
        ))}
      </div>
    </>
  );
}

/** Küchenbetrieb › Standardeinheiten/-adjektive: Begriffe, die die Zuordnung der Zutaten kennt (useStandardbegriffe). */
export default function StandardbegriffeTab({ standardbegriffe }) {
  const { begriffe, meldung, geloescht, fuegeHinzu, entferne } = standardbegriffe;
  const gruppe = (art, name) => ({
    begriffe: begriffe[art]?.[name] || [],
    onNeu: (begriff) => fuegeHinzu(art, name, begriff),
    onLoeschen: (begriff) => entferne(art, name, begriff),
  });

  return (
    <>
      {ADJEKTIVGRUPPEN.map(({ gruppe: name, titel, beschreibung }) => (
        <div key={name} className="settings-section">
          <h3>{titel}</h3>
          <p className="section-description">{beschreibung}</p>
          <BegriffeListe
            {...gruppe('adjektive', name)}
            platzhalter={`Neues Adjektiv für ${titel} hinzufügen`}
            leer={<p className="section-description">Noch keine Adjektive vorhanden.</p>}
          />
        </div>
      ))}

      <div className="settings-section">
        <h3>Ignorierte Begriffe</h3>
        <p className="section-description">
          Diese Begriffe werden bei der ingredientID-Zuordnung ignoriert (z.B. „optional“, „ggf“).
        </p>
        <BegriffeListe
          {...gruppe('ignoriert', 'alle')}
          platzhalter="Neuen Begriff hinzufügen"
          leer={<p className="section-description">Noch keine Begriffe vorhanden.</p>}
        />
      </div>

      <div className="standard-terms-groups-container">
        {EINHEITENGRUPPEN.map(({ gruppe: name, titel, beschreibung }) => (
          <div key={name} className="standard-terms-group-section">
            <h4>{titel}</h4>
            <p className="group-description">{beschreibung}</p>
            <BegriffeListe
              {...gruppe('einheiten', name)}
              platzhalter={`${titel} hinzufügen`}
              leer={<p className="empty-group-hint">Keine Einträge vorhanden</p>}
            />
          </div>
        ))}
      </div>
      {meldung && <p className="app-calls-info-text" role="status">{meldung}</p>}
      <UndoSnackbar itemName={geloescht.pendingName} seit={geloescht.pendingSeit} onUndo={geloescht.undo} />
    </>
  );
}
