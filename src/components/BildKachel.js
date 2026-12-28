import React from 'react';
import './BildKachel.css';
import DeleteRowButton from './DeleteRowButton';

/**
 * Bild in einem Formular oder Import-Dialog, das sich entfernen lässt. Der Löschknopf steht in einer Leiste unter
 * dem Bild statt als Kreis darauf; links daneben ist Platz für eine Angabe oder einen Symbol-Knopf (children).
 * Seitenverhältnis und Zuschnitt über --bild-format und --bild-passung.
 */
function BildKachel({ src, alt, entfernen, onEntfernen, className = '', children }) {
  return (
    <div className={`bild-kachel delete-row-hover-target${className ? ` ${className}` : ''}`}>
      <img src={src} alt={alt} onError={(e) => { e.target.style.visibility = 'hidden'; }} />
      <div className="bild-kachel-leiste">
        <span className="bild-kachel-angabe">{children}</span>
        <DeleteRowButton label={entfernen} onClick={onEntfernen} />
      </div>
    </div>
  );
}

export default BildKachel;
