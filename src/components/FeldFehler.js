import React from 'react';
import './FeldFehler.css';

/** Meldung an einem Formularfeld, dem noch etwas fehlt (hooks/usePflichtfelder.js). Steht direkt unter dem Feld. */
function FeldFehler({ id, children }) {
  return <p id={id} className="feld-fehler" role="alert">{children}</p>;
}

export default FeldFehler;
