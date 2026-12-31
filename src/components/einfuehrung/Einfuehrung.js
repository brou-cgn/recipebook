import React, { useState } from 'react';
import SeitenEinfuehrung from './SeitenEinfuehrung';
import kochbuchSchritte from './kochbuch';

// Je Seite ihre Schritte. Der Schlüssel ist auch der Eintrag in `einfuehrungenGesehen` am Profil (app/useSeitenEinfuehrung.js).
const SEITEN = { kochbuch: kochbuchSchritte };

/**
 * Die Einführung einer Seite, nachgeladen, sobald sie dran ist (app/Hauptapp.js). Welche Schritte es gibt, steht beim Öffnen fest.
 *
 * @param {object} props
 * @param {string} props.seite - Schlüssel aus SEITEN
 * @param {object} props.currentUser
 * @param {Array} props.listen - Listen, in die er Rezepte legen darf
 * @param {function('fertig'|'uebersprungen'|'leer'): void} props.onEnde
 */
export default function Einfuehrung({ seite, currentUser, listen, onEnde }) {
  const [schritte] = useState(() => SEITEN[seite]({ currentUser, listen }));
  return <SeitenEinfuehrung schritte={schritte} onEnde={onEnde} />;
}
