import { useState } from 'react';
import Button from '../Button';
import DeleteRowButton from '../DeleteRowButton';
import LoeschZeile from '../LoeschZeile';

/**
 * Abschnitt „Kulinarik-Gruppen“ in den Einstellungen und im Küchenbetrieb: übergeordnete Typen für die Suche mit ihren
 * Untertypen.
 * @param {(name: string) => boolean} props.onNeu - true, wenn der Name angenommen ist; dann leert sich das Feld
 */
export default function KulinarikGruppen({ gruppen, typen, onNeu, onLoeschen, onUntertypNeu, onUntertypLoeschen }) {
  const [name, setName] = useState('');
  const fuegeHinzu = () => {
    if (onNeu(name)) setName('');
  };
  return (
    <div className="settings-section">
      <h3>Kulinarik-Gruppen</h3>
      <p className="section-description">
        Übergeordnete Kulinariktypen für die Suchfilterung. Untergeordnete Typen müssen aus der Liste der Kulinarik-Typen ausgewählt werden. Übergeordnete Typen können nicht direkt Rezepten zugeordnet werden.
      </p>
      <div className="list-input">
        <input
          type="text"
          value={name}
          onChange={(e) => setName(e.target.value)}
          onKeyDown={(e) => e.key === 'Enter' && fuegeHinzu()}
          placeholder="Neue Gruppe hinzufügen (z.B. Asiatische Küche)..."
          aria-label="Neue Kulinarik-Gruppe eingeben"
        />
        <Button onClick={fuegeHinzu}>Hinzufügen</Button>
      </div>
      <div className="list-items">
        {gruppen.length === 0 && <p className="section-description">Noch keine Kulinarik-Gruppen vorhanden.</p>}
        {gruppen.map((gruppe) => (
          <div key={gruppe.name} className="cuisine-group-item">
            <LoeschZeile name={gruppe.name} onRemove={() => onLoeschen(gruppe.name)} inhaltClassName="cuisine-group-header">
              <strong>{gruppe.name}</strong>
            </LoeschZeile>
            <div className="cuisine-group-children">
              {gruppe.children.map((typ) => (
                <span key={typ} className="cuisine-group-child-tag">
                  {typ}
                  <DeleteRowButton
                    itemName={`${typ} aus ${gruppe.name}`}
                    className="cuisine-group-child-delete"
                    onClick={() => onUntertypLoeschen(gruppe.name, typ)}
                  />
                </span>
              ))}
              <select
                className="cuisine-group-add-child"
                value=""
                onChange={(e) => e.target.value && onUntertypNeu(gruppe.name, e.target.value)}
                aria-label={`Untertyp zu ${gruppe.name} hinzufügen`}
              >
                <option value="">+ Untertyp hinzufügen...</option>
                {typen.filter((typ) => !gruppe.children.includes(typ)).map((typ) => (
                  <option key={typ} value={typ}>{typ}</option>
                ))}
              </select>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
