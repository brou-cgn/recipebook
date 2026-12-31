import React, { useEffect, useState } from 'react';
import SeitenEinfuehrung from './SeitenEinfuehrung';
import { schritteFuer } from './seiten';
import { getEinfuehrungTexte } from '../../utils/onboardingSettings';

/**
 * Die Einführung einer Seite, nachgeladen, sobald sie dran ist (app/Hauptapp.js). Welche Schritte es gibt, steht beim Öffnen fest. Sie
 * beginnt, sobald feststeht, welche Sätze in den Einstellungen anders eingerichtet sind: Sonst stünde erst die Vorgabe da und dann der
 * eigene Satz.
 *
 * @param {object} props
 * @param {string} props.seite - Schlüssel aus seiten.js
 * @param {object} props.currentUser
 * @param {Array} props.listen - Listen, in die er Rezepte legen darf
 * @param {Array} props.menues - Menüs, die er auf der Festtafel sieht
 * @param {function('fertig'|'uebersprungen'|'leer'): void} props.onEnde
 */
export default function Einfuehrung({ seite, currentUser, listen, menues, onEnde }) {
  const [schritte] = useState(() => schritteFuer(seite, { currentUser, listen, menues }));
  const [eigeneTexte, setEigeneTexte] = useState(null);

  useEffect(() => {
    let aktiv = true;
    getEinfuehrungTexte().then((texte) => {
      if (aktiv) setEigeneTexte(texte);
    });
    return () => {
      aktiv = false;
    };
  }, []);

  if (!eigeneTexte) return null;
  return <SeitenEinfuehrung schritte={schritte} eigeneTexte={eigeneTexte} onEnde={onEnde} />;
}
