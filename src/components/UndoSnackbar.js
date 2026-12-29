import React from 'react';
import { useTexte } from '../contexts/SpracheContext';
import allgemeinTexte from '../i18n/texte/allgemein';
import './UndoSnackbar.css';

// Bottom-center "<Item> entfernt" + Rückgängig snackbar, driven by
// useUndoableDelete's `pendingName`/`undo`. Renders nothing while no
// deletion is pending; remounts fresh on every new pending item so its
// entrance animation always restarts (skipped under reduced motion, see
// UndoSnackbar.css). `message` and `actionLabel` replace the default
// wording for other short-lived hints with one action (e.g. the cooking
// session's „… läuft im Hintergrund“ + Zurück). `mehrzeilig` lets such a
// message wrap instead of cutting it off after one line (AblaufKalender).
// `ueberAblauf` keeps it visible above the open plan of a menu (MenueAblauf).
// `ueberAllem` is for the app-wide hint (HinweisAnzeige): above dialogs, too, and
// it moves up while another snackbar is showing, so „Rückgängig“ stays reachable.
// `platz` counts the newer snackbars below this one (UndoLeisten). Without `onUndo` there is
// no button, only the message.
// Default texts in the current language (Mehrsprachigkeit PR 6a,
// src/i18n/texte/allgemein.js).
function UndoSnackbar({ itemName, onUndo, message, actionLabel, mehrzeilig = false, ueberAblauf = false, ueberAllem = false, platz = 0 }) {
  const t = useTexte(allgemeinTexte);
  if (!itemName && !message) return null;

  return (
    <div
      className={`undo-snackbar${mehrzeilig ? ' undo-snackbar--mehrzeilig' : ''}${ueberAblauf ? ' undo-snackbar--ueber-ablauf' : ''}${ueberAllem ? ' undo-snackbar--ueber-allem' : ''}`}
      style={platz ? { '--undo-platz': platz } : undefined}
      role="status"
    >
      <span className="undo-snackbar-message">{message || t('entfernt', { name: itemName })}</span>
      {onUndo && (
        <button type="button" className="undo-snackbar-action" onClick={onUndo}>
          {actionLabel || t('rueckgaengig')}
        </button>
      )}
    </div>
  );
}

export default UndoSnackbar;
