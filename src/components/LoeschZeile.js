import React from 'react';
import DeleteRowButton from './DeleteRowButton';
import TrashIcon from './icons/TrashIcon';
import useSwipeToDelete from '../hooks/useSwipeToDelete';
import { useTexte } from '../contexts/SpracheContext';
import allgemeinTexte from '../i18n/texte/allgemein';
import { isBase64Image } from '../utils/imageUtils';
import './LoeschZeile.css';

/** Klasse für den DeleteRowButton, den der Aufrufer selbst setzt (`knopf={false}`): Auf dem Handy ist er weg, dort wird gewischt */
export const LOESCH_KNOPF = 'loesch-zeile-knopf';

/**
 * Listenzeile mit dem einheitlichen Löschen (AGENTS.md): am Rechner der DeleteRowButton am rechten Rand, auf dem Handy der
 * Linksswipe. Das Löschen selbst (sofort weg, Snackbar „Rückgängig“) steuert der Aufrufer über useUndoableDelete.
 *
 * @param {Object} props - Was hier nicht steht (`ref`, `style` fürs Sortieren), geht an die Zeile
 * @param {string} props.name - für „<Name> entfernen“
 * @param {Function} props.onRemove
 * @param {string} [props.className] - Klasse der Zeile
 * @param {string} [props.inhaltClassName] - Klasse der Fläche, die beim Wischen wandert; braucht einen deckenden Grund
 * @param {string} [props.swipeIcon] - eigenes Icon (Text oder Bild) statt des Papierkorbs
 * @param {boolean} [props.gesperrt] - kein Wischen, etwa solange jemand in der Zeile schreibt
 * @param {boolean} [props.knopf] - false: Der Knopf steht schon in der Zeile, mit LOESCH_KNOPF
 */
export default function LoeschZeile({
  name, onRemove, className = '', inhaltClassName = 'list-item', swipeIcon, gesperrt = false, knopf = true, children, ...zeile
}) {
  const t = useTexte(allgemeinTexte);
  const { offset, isDeleteVisible, reset, handlers } = useSwipeToDelete({ disabled: gesperrt });
  const entferne = (e) => {
    e.stopPropagation();
    onRemove();
    reset();
  };
  // Rot ist nur zu sehen, während jemand wischt oder die Aktion offen ist. Den Grund allein mit der Zeile abzudecken, reicht
  // nicht: Safari auf iOS malte ihn darüber
  const zustand = `${isDeleteVisible ? ' swipe-delete-active' : ''}${offset < 0 && !isDeleteVisible ? ' is-swiping' : ''}`;

  return (
    <div {...zeile} className={`loesch-zeile${className ? ` ${className}` : ''}${zustand}`}>
      <div className="swipe-delete-background" aria-hidden={!isDeleteVisible && offset === 0}>
        <button type="button" className="swipe-delete-action" onClick={entferne} aria-label={t('nameEntfernen', { name })} tabIndex={isDeleteVisible ? 0 : -1}>
          {isBase64Image(swipeIcon) ? (
            <img src={swipeIcon} alt="" className="swipe-delete-icon-image" draggable="false" />
          ) : (
            <span className="swipe-delete-icon-text">{swipeIcon || <TrashIcon />}</span>
          )}
        </button>
      </div>
      <div
        className={`loesch-zeile-inhalt ${inhaltClassName} delete-row-hover-target`}
        style={{ transform: `translateX(${offset}px)`, transition: 'transform 0.15s ease' }}
        onClick={isDeleteVisible ? () => reset() : undefined}
        {...handlers}
      >
        {children}
        {knopf && <DeleteRowButton className={LOESCH_KNOPF} itemName={name} onClick={entferne} />}
      </div>
    </div>
  );
}
