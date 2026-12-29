import React, { useState } from 'react';
import { useTexte } from '../../contexts/SpracheContext';
import useLangerDruck from '../../hooks/useLangerDruck';
import rezeptvorschauTexte from '../../i18n/texte/rezeptvorschau';
import RezeptVorschau from '../RezeptVorschau';
import StarIcon from '../icons/StarIcon';

export const MAX_TREFFER = 10;

/**
 * Suchfeld, das unter sich zeigt, was es findet. Ein Tipp wählt aus und leert das Feld; langer Druck (Handy) oder Rechtsklick auf ein Rezept
 * zeigt erst eine Vorschau.
 *
 * @param {object} props
 * @param {string} props.platzhalter
 * @param {string} props.leer - Text, wenn nichts passt
 * @param {function(string): Array<{key: string, name: string, hinweis?: string, favorit?: boolean, rezept?: object}>} props.finde - mit
 *   `rezept` gibt es zum Treffer eine Vorschau
 * @param {function(object): void} props.onWaehle
 * @param {string} [props.className]
 * @param {string} [props.feldKlasse]
 */
export default function Suche({ platzhalter, leer, finde, onWaehle, className = '', feldKlasse = '' }) {
  const tVorschau = useTexte(rezeptvorschauTexte);
  const [text, setText] = useState('');
  const [vorschau, setVorschau] = useState(null);
  const langerDruck = useLangerDruck((treffer, { rect }) => setVorschau({ ...treffer, ursprung: rect }));
  const gefunden = text.trim() ? finde(text) : null;
  const waehle = (treffer) => {
    onWaehle(treffer);
    setText('');
  };

  return (
    <div className={`typeahead-container ${className}`}>
      <input
        type="text"
        className={`typeahead-input ${feldKlasse}`}
        placeholder={platzhalter}
        aria-label={platzhalter}
        value={text}
        onChange={(e) => setText(e.target.value)}
      />
      {gefunden && (
        <div className="typeahead-dropdown">
          {gefunden.length === 0 && <div className="typeahead-no-results">{leer}</div>}
          {gefunden.map((treffer) => (
            <button
              key={treffer.key}
              type="button"
              className={`typeahead-item${treffer.rezept ? ' typeahead-item--vorschau' : ''}`}
              {...(treffer.rezept ? langerDruck.binden(treffer) : {})}
              onClick={() => {
                if (!langerDruck.klickVerbraucht()) waehle(treffer);
              }}
            >
              <span className="typeahead-item-text">
                <span className="recipe-name">{treffer.name}</span>
                {treffer.hinweis && <span className="typeahead-item-hinweis">{treffer.hinweis}</span>}
              </span>
              {treffer.favorit && <span className="favorite-indicator"><StarIcon /></span>}
            </button>
          ))}
        </div>
      )}
      {vorschau && (
        <RezeptVorschau
          rezept={vorschau.rezept}
          hinweis={vorschau.hinweisMitAutor}
          ursprung={vorschau.ursprung}
          onSchliessen={() => setVorschau(null)}
          aktionen={[{ id: 'hinzufuegen', label: tVorschau('zumMenueHinzufuegen'), onClick: () => waehle(vorschau) }]}
        />
      )}
    </div>
  );
}
