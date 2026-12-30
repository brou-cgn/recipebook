import React, { useState } from 'react';
import { useTexte } from '../contexts/SpracheContext';
import allgemeinTexte from '../i18n/texte/allgemein';
import { UNDO_TIMEOUT_MS } from '../hooks/useUndoableDelete';
import './UndoSnackbar.css';

// Symbol je Art der Meldung; „laeuft“ hat keines, dort dreht sich der Ring. Weitere nennt `symbol`.
const SYMBOLE = {
  zurueck: 'M9 14 4 9l5-5M4 9h10a6 6 0 0 1 0 12h-3',
  fertig: 'M5 12.6l4.6 4.6L19 7.4',
  fehler: 'M12 5v8.6M12 18.6h.01',
  hinweis: 'M12 10.5v9M12 4.8h.01',
  drucken: 'M7 9V3h10v6M7 17H5a1 1 0 0 1-1-1v-6a1 1 0 0 1 1-1h14a1 1 0 0 1 1 1v6a1 1 0 0 1-1 1h-2M7 14h10v7H7z',
};

/** Ring um das Symbol: dreht sich, solange etwas läuft, sonst nimmt er mit der Zeit ab, die „Rückgängig“ noch bleibt. */
function Ring({ dauer, seit }) {
  // Steht die Leiste erst später da (die neuere darunter ist weg), ist ein Teil der Zeit schon um
  const [vorbei] = useState(() => (seit ? Math.max(0, Date.now() - seit) : 0));
  return (
    <svg className="undo-snackbar-ring" viewBox="0 0 44 44" fill="none">
      <circle className="undo-snackbar-spur" cx="22" cy="22" r="20.75" />
      <circle
        className="undo-snackbar-rest"
        cx="22"
        cy="22"
        r="20.75"
        pathLength="100"
        style={dauer ? { animationDuration: `${dauer}ms`, animationDelay: `-${vorbei}ms` } : undefined}
      />
    </svg>
  );
}

// Karte unten in der Mitte: Symbol, Text und ein Knopf. Ohne weitere Angaben „<Name> entfernt“ +
// „Rückgängig“ zu useUndoableDelete (`pendingName`/`undo`); rendert nichts, solange nichts gelöscht ist.
//
// `message` und `actionLabel` ersetzen den Wortlaut für andere kurze Meldungen mit einer Aktion (z. B. „… läuft im
// Hintergrund“ + Zurück im Kochmodus). Ohne `onUndo` gibt es keinen Knopf, nur den Text.
// `art` bestimmt Symbol und Farbe: `zurueck` (Vorgabe, solange der Knopf „Rückgängig“ heißt), `laeuft`, `fertig`,
// `fehler`, sonst `hinweis`. `symbol` nimmt ein anderes aus SYMBOLE (`drucken`).
// `dauer` (ms) und `seit` (Zeitstempel, `banner.seit`) gehören zum Ring um „Rückgängig“: wie lange die Leiste steht und
// seit wann.
// `mehrzeilig` zeigt den ganzen Text statt höchstens dreier Zeilen (AblaufKalender).
// `ueberAblauf` hält sie über dem offenen Ablauf eines Menüs (MenueAblauf). `ueberAllem` gehört zum Hinweis der App
// (HinweisAnzeige): über Dialogen, und er rückt höher, solange eine andere Leiste zu sehen ist, damit „Rückgängig“
// erreichbar bleibt. `platz` zählt die neueren Leisten darunter (UndoLeisten).
// Texte in der geltenden Sprache (Mehrsprachigkeit PR 6a, src/i18n/texte/allgemein.js).
function UndoSnackbar({
  itemName, onUndo, message, actionLabel, art = onUndo && !actionLabel ? 'zurueck' : 'hinweis', symbol = art,
  dauer = UNDO_TIMEOUT_MS, seit = null, mehrzeilig = false, ueberAblauf = false, ueberAllem = false, platz = 0,
}) {
  const t = useTexte(allgemeinTexte);
  if (!itemName && !message) return null;

  const text = message || t('entfernt', { name: itemName });
  return (
    <div
      className={`undo-snackbar undo-snackbar--${art}${mehrzeilig ? ' undo-snackbar--mehrzeilig' : ''}${ueberAblauf ? ' undo-snackbar--ueber-ablauf' : ''}${ueberAllem ? ' undo-snackbar--ueber-allem' : ''}`}
      style={platz ? { '--undo-platz': platz } : undefined}
      role="status"
    >
      <span className="undo-snackbar-symbol" aria-hidden="true">
        {art === 'laeuft' && <Ring />}
        {/* Neuer Schlüssel, neuer Ring: Er beginnt für jeden Eintrag von vorn */}
        {art === 'zurueck' && <Ring key={seit ?? text} dauer={dauer} seit={seit} />}
        {SYMBOLE[symbol] && (
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <path d={SYMBOLE[symbol]} />
          </svg>
        )}
      </span>
      <span className="undo-snackbar-message">{text}</span>
      {onUndo && (
        <button type="button" className="undo-snackbar-action" onClick={onUndo}>
          {actionLabel || t('rueckgaengig')}
        </button>
      )}
    </div>
  );
}

export default UndoSnackbar;
