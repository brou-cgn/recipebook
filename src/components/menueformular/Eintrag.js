import React from 'react';
import StarIcon from '../icons/StarIcon';
import LoeschZeile from '../LoeschZeile';
import { useZiehZeile } from '../ZiehListe';

/**
 * Rezept oder Getränk in einem Abschnitt, zum Ziehen und Entfernen.
 *
 * @param {object} props
 * @param {{key: string, name: string, hinweis?: string, favorit?: boolean}} props.eintrag
 * @param {string} props.verschieben - Name des Griffs für Screenreader
 * @param {string} props.swipeIcon - Symbol unter der weggewischten Zeile
 * @param {function(): void} props.onEntferne
 */
export default function Eintrag({ eintrag: { key, name, hinweis, favorit }, verschieben, swipeIcon, onEntferne }) {
  const { griff, isDragging, ...zeile } = useZiehZeile(key);
  return (
    <LoeschZeile
      {...zeile}
      name={name}
      onRemove={onEntferne}
      className={`selected-recipe-item${isDragging ? ' dragging' : ''}`}
      inhaltClassName="selected-recipe-item-content"
      swipeIcon={swipeIcon}
      gesperrt={isDragging}
    >
      <button type="button" className="drag-handle" {...griff} aria-label={verschieben}>⋮⋮</button>
      <span className="recipe-name">
        {name}
        {favorit && <span className="favorite-indicator"><StarIcon /></span>}
        {hinweis && <span className="selected-recipe-hinweis">{hinweis}</span>}
      </span>
    </LoeschZeile>
  );
}
