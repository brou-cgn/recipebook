import React from 'react';
import KnopfSymbol from '../icons/KnopfSymbol';

/**
 * Runder Knopf unten im Kochatelier.
 *
 * @param {string} props.className - sagt, wo er liegt (Tagesmenu.css)
 * @param {string} props.icon - aus „Bilder & Icons“
 * @param {string} props.text - Beschriftung für Hilfsmittel und Maus
 * @param {function(): void} [props.onClick] - fehlt nur, wo eine Einführung den Knopf zeigt, bevor die Seite ihn hat (einfuehrung/nachbau.js)
 * @param {string} [props.stelle] - Name, unter dem eine Einführung den Knopf findet (einfuehrung/atelier.js, einfuehrung/tagesmenue.js)
 */
export default function AtelierKnopf({ className, icon, text, onClick, stelle }) {
  return (
    <button type="button" className={`tagesmenu-fab ${className}`} onClick={onClick} aria-label={text} title={text} data-einfuehrung={stelle}>
      <KnopfSymbol icon={icon} alt={text} className="button-icon-image" draggable="false" />
    </button>
  );
}
