import React from 'react';
import './ConfirmDialog.css';
import Button from './Button';
import DialogHuelle from './DialogHuelle';
import { useTexte } from '../contexts/SpracheContext';
import allgemeinTexte from '../i18n/texte/allgemein';

/**
 * In-app confirmation for the few deletions that keep a question: a whole
 * recipe with content, a whole list, menu or event (AGENTS.md, Löschaktionen),
 * and for other steps that need one (publishing, resetting; hooks/useRueckfrage.js).
 * Replaces the native window.confirm. Escape cancels, as it does there.
 *
 * @param {Object} props
 * @param {string} props.title
 * @param {string} props.message
 * @param {string} [props.confirmLabel] - Standard „Löschen“ in der geltenden Sprache
 * @param {string} [props.confirmVariant] - Rolle des Bestätigungsknopfs (Button-System), Standard danger
 * @param {Function} props.onConfirm
 * @param {Function} props.onCancel
 * @param {string} [props.alternativeLabel] - zweite Antwort neben der Bestätigung, wenn es zwei Wege gibt
 * @param {Function} [props.onAlternative]
 */
function ConfirmDialog({
  title, message, confirmLabel, confirmVariant = 'danger', onConfirm, onCancel, alternativeLabel, onAlternative,
}) {
  const t = useTexte(allgemeinTexte);
  return (
    <DialogHuelle
      grundKlasse="confirm-dialog-overlay"
      className="confirm-dialog"
      rolle="alertdialog"
      titelId="confirm-dialog-title"
      beschreibungId="confirm-dialog-message"
      onSchliessen={onCancel}
    >
      <h2 id="confirm-dialog-title" className="confirm-dialog-title">{title}</h2>
      <p id="confirm-dialog-message" className="confirm-dialog-message">{message}</p>
      <div className="confirm-dialog-actions">
        <Button variant="secondary" onClick={onCancel}>
          {t('abbrechen')}
        </Button>
        {alternativeLabel && (
          <Button variant="secondary" onClick={onAlternative}>
            {alternativeLabel}
          </Button>
        )}
        <Button variant={confirmVariant} onClick={onConfirm} autoFocus>
          {confirmLabel || t('loeschen')}
        </Button>
      </div>
    </DialogHuelle>
  );
}

export default ConfirmDialog;
