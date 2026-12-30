import React from 'react';
import UndoSnackbar from './UndoSnackbar';

// Alle noch laufenden „Rückgängig“ eines useUndoableDelete übereinander: das neueste unten, wo es
// immer steht, ältere darüber. So bleibt jedes seine 6 s lang erreichbar (CLAUDE.md, „Löschaktionen“).
function UndoLeisten({ banners, onUndo }) {
  return banners.map(({ id, message, seit }, index) => (
    <UndoSnackbar key={id} message={message} seit={seit} platz={banners.length - 1 - index} onUndo={() => onUndo(id)} />
  ));
}

export default UndoLeisten;
