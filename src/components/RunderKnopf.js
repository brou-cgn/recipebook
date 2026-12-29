import React, { useState } from 'react';
import { useLongPress } from '../utils/useLongPress';

/**
 * Runder Knopf am unteren Rand (Handy): wächst, solange er gedrückt ist (Klasse `pressed`). Mit `onHalten` tut er nach einer halben Sekunde
 * etwas anderes, der Klick beim Loslassen zählt dann nicht.
 *
 * @param {object} props - Was hier nicht steht, geht an den <button>
 * @param {string} props.className - bestimmt Platz und Aussehen
 * @param {string} props.beschriftung - Tooltip und aria-label
 * @param {function(): void} props.onClick
 * @param {function(): void} [props.onHalten]
 */
export default function RunderKnopf({ className, beschriftung, onClick, onHalten, children, ...props }) {
  const [gedrueckt, setGedrueckt] = useState(false);
  const { triggeredRef, start, end } = useLongPress();
  const druecke = () => {
    setGedrueckt(true);
    if (onHalten) start('halten', onHalten);
  };
  const lasseLos = () => {
    setGedrueckt(false);
    end();
  };

  return (
    <button
      type="button"
      className={`${className}${gedrueckt ? ' pressed' : ''}`}
      onClick={() => {
        if (triggeredRef.current) triggeredRef.current = false;
        else onClick();
      }}
      onTouchStart={druecke}
      onTouchEnd={lasseLos}
      onTouchCancel={lasseLos}
      onMouseDown={druecke}
      onMouseUp={lasseLos}
      onMouseLeave={lasseLos}
      title={beschriftung}
      aria-label={beschriftung}
      {...props}
    >
      {children}
    </button>
  );
}
