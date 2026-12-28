import React from 'react';
import Kachel from './Kachel';

/**
 * Kacheln in einem Gitter: bis sechs Rezepte zu zweit nebeneinander, darüber zu dritt.
 *
 * @param {string} [props.titel] - ohne Titel sind es die gemeinsamen Kandidaten
 * @param {Array<object>} props.kacheln - Props je Kachel
 * @param {object} props.anzeige - siehe Tagesmenu.js
 */
export default function Kachelgruppe({ titel, kacheln, anzeige }) {
  if (kacheln.length === 0) return null;
  return (
    <div className={`tagesmenu-results-group${titel ? '' : ' tagesmenu-results-group--gemeinsame-kandidaten'}`}>
      {titel && <h3 className="tagesmenu-results-group-title">{titel}</h3>}
      <div className={`tagesmenu-results-tiles tagesmenu-results-tiles--${kacheln.length <= 6 ? 2 : 3}col`}>
        {kacheln.map((kachel) => <Kachel key={kachel.recipe.id} {...kachel} anzeige={anzeige} />)}
      </div>
    </div>
  );
}
