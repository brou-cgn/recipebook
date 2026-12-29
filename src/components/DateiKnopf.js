import React, { useRef } from 'react';

/**
 * Symbol-Knopf zum Auswählen einer Datei (Tech-Check M26). Ein echter <button>: mit Tab erreichbar, reagiert auf Enter
 * und Leertaste. Das Datei-Feld des Browsers liegt versteckt daneben und bekommt nur den Klick weitergereicht. Ein <label>
 * zum versteckten Feld sieht genauso aus, geht aber nur mit Maus und Finger.
 * Knöpfe mit Text nehmen components/Button.js und klicken ihr verstecktes Feld selbst an.
 *
 * @param {string} props.label - Name des Knopfs für Screenreader, ohne `title` auch der Tooltip
 * @param {string} [props.id] - ID des Datei-Felds
 * @param {boolean} [props.disabled] - sperrt Knopf und Feld
 */
export default function DateiKnopf({ label, title = label, id, accept, multiple = false, onChange, disabled = false, children, ...rest }) {
  const feldRef = useRef(null);
  return (
    <>
      <button type="button" title={title} aria-label={label} disabled={disabled} onClick={() => feldRef.current?.click()} {...rest}>
        {children}
      </button>
      <input
        ref={feldRef}
        type="file"
        id={id}
        accept={accept}
        multiple={multiple}
        onChange={(e) => {
          onChange(e);
          e.target.value = ''; // Dieselbe Datei lässt sich dann noch einmal wählen
        }}
        disabled={disabled}
        style={{ display: 'none' }}
      />
    </>
  );
}
