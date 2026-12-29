import React from 'react';
import { useTexte } from '../contexts/SpracheContext';
import useButtonIcons from '../hooks/useButtonIcons';
import allgemeinTexte from '../i18n/texte/allgemein';
import KnopfSymbol from './icons/KnopfSymbol';
import RunderKnopf from './RunderKnopf';
import './FormularKnoepfe.css';

/** Für jedes Symbol in einem runden Knopf */
export const SYMBOL = { className: 'button-icon-image', draggable: 'false' };

/**
 * Abbrechen und Speichern in einem Formular auf dem Handy: runde Knöpfe unten links und rechts. Am Rechner stehen beide in der Kopfzeile.
 * @param {object} props - `beschriftung`, `onClick` und was ein RunderKnopf sonst nimmt
 */
export function AbbrechenKnopf(props) {
  const tAllgemein = useTexte(allgemeinTexte);
  const { icon } = useButtonIcons();
  return (
    <RunderKnopf className="cancel-fab-button" title={tAllgemein('abbrechen')} {...props}>
      <KnopfSymbol icon={icon('closeButtonDefaultImg')} alt={tAllgemein('abbrechen')} {...SYMBOL} />
    </RunderKnopf>
  );
}

/** @param {object} props - wie AbbrechenKnopf; Kinder ersetzen das Symbol, `className` kommt dazu */
export function SpeichernKnopf({ className = '', children, ...props }) {
  const tAllgemein = useTexte(allgemeinTexte);
  const { icon } = useButtonIcons();
  return (
    <RunderKnopf className={`save-fab-button${className}`} {...props}>
      {children || <KnopfSymbol icon={icon('saveRecipe')} alt={tAllgemein('speichern')} {...SYMBOL} />}
    </RunderKnopf>
  );
}
