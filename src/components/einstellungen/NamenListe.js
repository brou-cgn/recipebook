import { useState } from 'react';
import { defaultIcon } from '../../utils/defaultButtonIcons';
import useInlineRename from '../../hooks/useInlineRename';
import Button from '../Button';
import LoeschZeile from '../LoeschZeile';
import PencilIcon from '../icons/PencilIcon';
import RowIconButton from '../RowIconButton';
import ZiehListe, { useZiehZeile } from './ZiehListe';

function NeuerName({ platzhalter, onNeu }) {
  const [name, setName] = useState('');
  const fuegeHinzu = () => {
    if (onNeu(name.trim())) setName('');
  };
  return (
    <div className="list-input">
      <input
        type="text"
        value={name}
        onChange={(e) => setName(e.target.value)}
        onKeyDown={(e) => e.key === 'Enter' && fuegeHinzu()}
        placeholder={platzhalter}
      />
      <Button onClick={fuegeHinzu}>Hinzufügen</Button>
    </div>
  );
}

function NamenZeile({ name, bildHinweis, onUmbenennen, onLoeschen }) {
  const { isEditing, editValue, setEditValue, start, confirm, onKeyDown } = useInlineRename(name, onUmbenennen);
  const { griff, isDragging, ...zeile } = useZiehZeile(name);
  return (
    <LoeschZeile {...zeile} name={name} onRemove={() => onLoeschen(name)} gesperrt={isEditing || isDragging} className={isDragging ? 'dragging' : ''}>
      <button type="button" className="drag-handle" {...griff} aria-label="Verschieben">⋮⋮</button>
      {isEditing ? (
        <input
          type="text"
          value={editValue}
          onChange={(e) => setEditValue(e.target.value)}
          onBlur={confirm}
          onKeyDown={onKeyDown}
          autoFocus
          className="list-item-edit-input"
          aria-label={`${name} umbenennen`}
        />
      ) : (
        <>
          <span>{name}</span>
          <div className="list-item-icon-group">
            <span className="list-item-column-placeholder" title={bildHinweis} aria-label={`${bildHinweis} (${name})`}>
              <img src={defaultIcon('image')} alt="" width="16" height="16" />
            </span>
          </div>
          {onUmbenennen && (
            <RowIconButton label={`${name} umbenennen`} onClick={start}><PencilIcon /></RowIconButton>
          )}
        </>
      )}
    </LoeschZeile>
  );
}

/**
 * Abschnitt mit einer Liste von Namen (Küchentypen, Speisekategorien): anlegen, sortieren, umbenennen, löschen.
 * @param {string} props.bildHinweis - Tooltip des Bildsymbols in jeder Zeile
 * @param {(name: string) => boolean} props.onNeu - true, wenn der Name angenommen ist; dann leert sich das Feld
 * @param {(gezogen: string, ziel: string) => void} props.onVerschiebe
 * @param {(alt: string, neu: string) => void} [props.onUmbenennen] - ohne die Funktion gibt es keinen Stift
 */
export default function NamenListe({ titel, platzhalter, bildHinweis, namen, onNeu, onVerschiebe, onUmbenennen, onLoeschen }) {
  return (
    <div className="settings-section">
      <h3>{titel}</h3>
      <NeuerName platzhalter={platzhalter} onNeu={onNeu} />
      <ZiehListe ids={namen} onVerschiebe={onVerschiebe}>
        <div className="list-items">
          {namen.map((name) => (
            <NamenZeile key={name} name={name} bildHinweis={bildHinweis} onUmbenennen={onUmbenennen} onLoeschen={onLoeschen} />
          ))}
        </div>
      </ZiehListe>
    </div>
  );
}
