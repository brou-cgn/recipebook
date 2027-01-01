import React, { useEffect, useRef, useState } from 'react';
import SeitenEinfuehrung from './SeitenEinfuehrung';
import { schritteFuer } from './seiten';
import { getEinfuehrungTexte } from '../../utils/einfuehrungSaetze';

/**
 * Eine Folge. Welche Schritte es gibt, steht fest, sobald sie beginnt.
 *
 * @param {object} props
 * @param {string} props.name - Name der Folge (folgen.js)
 * @param {object} props.kontext - für `wenn` der Schritte (seiten.js)
 * @param {object} props.eigeneTexte
 * @param {function('fertig'|'uebersprungen'|'leer'): void} props.onEnde
 */
function Folge({ name, kontext, eigeneTexte, onEnde }) {
  const [schritte] = useState(() => schritteFuer(name, kontext));
  const leer = schritte.length === 0;
  const gemeldet = useRef(false);

  // Hat die Rolle nichts von dem, was die Folge zeigt, gibt es nichts zu sehen: wie bei einer Folge, die keine ihrer Stellen fand
  useEffect(() => {
    if (!leer || gemeldet.current) return;
    gemeldet.current = true;
    onEnde('leer');
  }, [leer, onEnde]);

  return leer ? null : <SeitenEinfuehrung schritte={schritte} eigeneTexte={eigeneTexte} onEnde={onEnde} />;
}

/**
 * Die Einführung einer Seite, nachgeladen, sobald eine ihrer Folgen dran ist (app/Hauptapp.js). Sie beginnt, sobald feststeht, welche
 * Sätze in den Einstellungen anders eingerichtet sind: Sonst stünde erst die Vorgabe da und dann der eigene Satz. Folgt auf eine Folge
 * gleich die nächste (regeln.md R8), bleiben die Sätze geladen, und sie beginnt ohne Pause.
 *
 * @param {object} props
 * @param {string} props.folge - Name der Folge, die dran ist (folgen.js)
 * @param {object} props.currentUser
 * @param {Array} props.listen - Listen, in die er Rezepte legen darf
 * @param {Array} props.menues - Menüs, die er auf der Festtafel sieht
 * @param {function('fertig'|'uebersprungen'|'leer'): void} props.onEnde
 */
export default function Einfuehrung({ folge, currentUser, listen, menues, onEnde }) {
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
  return <Folge key={folge} name={folge} kontext={{ currentUser, listen, menues }} eigeneTexte={eigeneTexte} onEnde={onEnde} />;
}
