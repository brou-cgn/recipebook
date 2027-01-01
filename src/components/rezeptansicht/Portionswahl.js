import React from 'react';
import { useAcceleratingLongPress } from '../../hooks/useAcceleratingLongPress';

/**
 * Portionen mit Minus und Plus. Gehalten zählt ein Knopf weiter und wird dabei schneller.
 * @param {object} props
 * @param {object} props.portionen - aus usePortionen
 */
export default function Portionswahl({ portionen }) {
  const { start, end, triggeredRef } = useAcceleratingLongPress(portionen.aendere);
  const knopf = (richtung) => ({
    type: 'button',
    className: 'serving-btn',
    onClick: () => {
      // Der Klick am Ende des Haltens zählt nicht noch einmal
      if (triggeredRef.current) triggeredRef.current = false;
      else portionen.aendere(richtung, 1);
    },
    onMouseDown: () => start(richtung),
    onMouseUp: end,
    onMouseLeave: end,
    onTouchStart: () => start(richtung),
    onTouchEnd: end,
    onTouchCancel: end,
  });

  return (
    <div className="serving-control" data-einfuehrung="rezept-portionen">
      <button {...knopf(-1)} disabled={portionen.anzahl <= 1}>-</button>
      <span className="serving-display">{portionen.text}</span>
      <button {...knopf(1)}>+</button>
    </div>
  );
}
