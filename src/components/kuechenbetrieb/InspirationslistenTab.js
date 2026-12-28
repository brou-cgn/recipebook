import { useEffect, useRef, useState } from 'react';
import { getInspirationListSettings } from '../../utils/customLists';
import { istModeration } from '../../utils/kuechenbetriebTabs';
import { saveSettings } from '../../utils/settingsFirestore';
import Button from '../Button';

const LISTEN = [
  { titel: 'Inspirationsliste (interaktiv)', name: 'inspirationListName', beschreibung: 'inspirationListDescription' },
  { titel: 'Zielliste (klassisch)', name: 'inspirationTargetListName', beschreibung: 'inspirationTargetListDescription' },
];

/** Mehrzeiliges Feld, so hoch wie sein Text */
function TextFlaeche({ value, ...rest }) {
  const ref = useRef(null);
  useEffect(() => {
    ref.current.style.height = 'auto';
    ref.current.style.height = `${ref.current.scrollHeight}px`;
  }, [value]);
  return <textarea ref={ref} rows={2} value={value} {...rest} />;
}

/** Küchenbetrieb › Kochateliereinstellungen: Name und Beschreibung der beiden Listen des Kochateliers. */
export default function InspirationslistenTab({ currentUser }) {
  const darfAendern = istModeration(currentUser);
  const [werte, setWerte] = useState(null); // null, bis sie geladen sind
  const [gespeichert, setGespeichert] = useState(null);
  const [speichert, setSpeichert] = useState(false);
  const [meldung, setMeldung] = useState('');

  useEffect(() => {
    const lade = async () => {
      const geladen = await getInspirationListSettings();
      setWerte((bisher) => bisher || geladen);
      setGespeichert((bisher) => bisher || geladen);
    };
    lade();
  }, []);

  const speichere = async () => {
    setSpeichert(true);
    setMeldung('');
    try {
      await saveSettings(werte);
      setGespeichert(werte);
      setMeldung('Kochateliereinstellungen gespeichert.');
    } catch (error) {
      console.error('Error saving kochatelier settings:', error);
      setMeldung('Fehler beim Speichern der Kochateliereinstellungen.');
    } finally {
      setSpeichert(false);
    }
  };

  const feld = (name) => ({
    id: `kochatelier-${name}`,
    value: werte[name] || '',
    onChange: (e) => setWerte((bisher) => ({ ...bisher, [name]: e.target.value })),
    onBlur: () => werte[name] !== gespeichert[name] && speichere(),
    disabled: !darfAendern,
  });

  return (
    <div className="kochatelier-settings-section">
      <p className="app-calls-info-text">
        Konfigurieren Sie Name und Beschreibung für Inspirationsliste und Zielliste. Beschreibungen sind mehrzeilig und wachsen automatisch mit dem Inhalt.
      </p>
      {!darfAendern && (
        <p className="app-calls-info-text">
          Nur Administratoren und Moderatoren können diese Einstellungen bearbeiten.
        </p>
      )}
      {werte && (
        <>
          <div className="kochatelier-settings-grid">
            {LISTEN.map(({ titel, name, beschreibung }) => (
              <div key={name} className="kochatelier-settings-group">
                <h3>{titel}</h3>
                <div className="kochatelier-settings-field">
                  <label htmlFor={`kochatelier-${name}`}>Name:</label>
                  <input type="text" {...feld(name)} />
                </div>
                <div className="kochatelier-settings-field">
                  <label htmlFor={`kochatelier-${beschreibung}`}>Beschreibung:</label>
                  <TextFlaeche {...feld(beschreibung)} />
                </div>
              </div>
            ))}
          </div>
          <div className="kochatelier-settings-actions">
            <Button variant="primary" onClick={speichere} loading={speichert} disabled={!darfAendern}>
              {speichert ? 'Wird gespeichert…' : 'Kochateliereinstellungen speichern'}
            </Button>
            {meldung && <span className="kochatelier-settings-feedback" role="status">{meldung}</span>}
          </div>
        </>
      )}
    </div>
  );
}
