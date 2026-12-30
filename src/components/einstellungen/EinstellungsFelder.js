import { useLayoutEffect, useRef, useState } from 'react';
import Button from '../Button';
import { compressImage, fileToBase64 } from '../../utils/imageUtils';
import { zeigeHinweis } from '../../utils/hinweis';

/*
 * Felder der Einstellungsseite. `feld` ist der Name der Einstellung in Firestore (settingsDefaults.js) und
 * zugleich die id der Eingabe; `werte` und `setze` kommen aus useEinstellungen.
 */

/**
 * Zahl zwischen min und max, ohne `step` eine ganze. Ein ungültiger oder leerer Text gilt nicht: Verlässt man
 * das Feld, steht wieder der letzte gültige Wert da. Mit `leer` (Text für „kein Wert“) heißt leer null.
 */
export function ZahlFeld({ feld, label, hinweis, werte, setze, min, max, step, leer }) {
  // Der getippte Text, solange das Feld bearbeitet wird; sonst ließe sich „30“ nicht löschen und „7“ schreiben
  const [eingabe, setEingabe] = useState(null);
  const aendere = (e) => {
    const text = e.target.value;
    setEingabe(text);
    const zahl = step ? parseFloat(text) : parseInt(text, 10);
    if (zahl >= min && !(zahl > max)) setze(feld, zahl);
    else if (text === '' && leer) setze(feld, null);
  };
  return (
    <div className="sort-settings-field">
      <label htmlFor={feld}>{label}</label>
      <input
        id={feld}
        type="number"
        min={min}
        max={max}
        step={step}
        placeholder={leer}
        value={eingabe ?? werte[feld] ?? ''}
        onChange={aendere}
        onBlur={() => setEingabe(null)}
      />
      <span className="sort-settings-hint">{hinweis}</span>
    </div>
  );
}

/** Text; mehrzeilig wächst das Feld mit seinem Inhalt. */
export function TextFeld({ feld, label, werte, setze, mehrzeilig = false }) {
  const textareaRef = useRef(null);
  const wert = werte[feld];
  useLayoutEffect(() => {
    if (!textareaRef.current) return;
    textareaRef.current.style.height = 'auto';
    textareaRef.current.style.height = `${textareaRef.current.scrollHeight}px`;
  }, [wert]);
  const eingabe = { id: feld, value: wert ?? '', onChange: (e) => setze(feld, e.target.value) };
  return (
    <div className="sort-settings-field">
      <label htmlFor={feld}>{label}</label>
      {mehrzeilig ? <textarea ref={textareaRef} rows={2} {...eingabe} /> : <input type="text" {...eingabe} />}
    </div>
  );
}

/**
 * Bild mit Vorschau, Hochladen und Entfernen.
 * @param {(base64: string, file: File) => Promise<string>} [props.verkleinere]
 */
export function BildFeld({
  feld, label, hinweis, alt, hochladen, vorschau, werte, setze, verkleinere = (base64) => compressImage(base64),
}) {
  const [laedt, setLaedt] = useState(false);
  const dateiRef = useRef(null);
  const bild = werte[feld];

  const nimm = async (e) => {
    const file = e.target.files[0];
    if (!file) return;
    setLaedt(true);
    try {
      setze(feld, await verkleinere(await fileToBase64(file), file));
    } catch (error) {
      zeigeHinweis(error.message, { art: 'fehler' });
    } finally {
      e.target.value = ''; // sonst meldet dieselbe Datei nach „Entfernen“ keine Änderung
      setLaedt(false);
    }
  };

  return (
    <div className="favicon-image-section">
      <label>{label}</label>
      {bild ? (
        <div className="favicon-preview">
          <img src={bild} alt={alt} style={{ width: `${vorschau}px`, height: `${vorschau}px` }} />
          <div className="favicon-actions">
            <Button onClick={() => dateiRef.current?.click()} loading={laedt}>
              {laedt ? 'Lädt hoch …' : 'Ändern'}
            </Button>
            <Button onClick={() => setze(feld, null)} disabled={laedt}>
              Entfernen
            </Button>
          </div>
        </div>
      ) : (
        <div className="favicon-upload">
          <Button onClick={() => dateiRef.current?.click()} loading={laedt}>
            {laedt ? 'Lädt hoch …' : hochladen}
          </Button>
        </div>
      )}
      <input
        ref={dateiRef}
        type="file"
        id={`${feld}File`}
        accept="image/*"
        onChange={nimm}
        style={{ display: 'none' }}
        disabled={laedt}
      />
      <p className="input-hint">{hinweis}</p>
    </div>
  );
}
