import React, { useEffect, useRef, useState } from 'react';
import SeitenEinfuehrung from './SeitenEinfuehrung';
import { schritteFuer } from './seiten';
import { getEinfuehrungTexte } from '../../utils/einfuehrungSaetze';

/**
 * Lädt die Fotos einer Folge (Schritte mit `bild`, SeitenEinfuehrung.js), bevor sie beginnt: Sonst stünde mitten in der Folge eine
 * abgedunkelte Seite da, bis das Foto kommt. Die Fotos bleiben gehalten, solange die Folge läuft; ihr Schritt zeigt sie dann sofort.
 *
 * @param {Array<object>} schritte
 * @returns {'da'|'laedt'|'fehlt'} 'da' auch ohne Fotos; 'fehlt', sobald eins nicht lädt (kein Netz)
 */
function useFotos(schritte) {
  const [stand, setStand] = useState(() => (schritte.some((schritt) => schritt.bild) ? 'laedt' : 'da'));

  useEffect(() => {
    const quellen = schritte.filter((schritt) => schritt.bild).map((schritt) => schritt.bild.src);
    let offen = quellen.length;
    const fotos = quellen.map((src) => {
      const foto = new window.Image();
      foto.onload = () => {
        offen -= 1;
        if (offen === 0) setStand('da');
      };
      foto.onerror = () => setStand('fehlt');
      foto.src = src;
      return foto;
    });
    return () => fotos.forEach((foto) => Object.assign(foto, { onload: null, onerror: null }));
  }, [schritte]);

  return stand;
}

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
  const fotos = useFotos(schritte);
  const leer = schritte.length === 0 || fotos === 'fehlt';
  const gemeldet = useRef(false);

  // Hat die Rolle nichts von dem, was die Folge zeigt, gibt es nichts zu sehen: wie bei einer Folge, die keine ihrer Stellen fand.
  // Ebenso, wenn eins ihrer Fotos nicht lädt: Sie gilt dann nicht als gesehen und kommt nach dem nächsten Start der App wieder
  useEffect(() => {
    if (!leer || gemeldet.current) return;
    gemeldet.current = true;
    onEnde('leer');
  }, [leer, onEnde]);

  return leer || fotos !== 'da' ? null : <SeitenEinfuehrung schritte={schritte} eigeneTexte={eigeneTexte} onEnde={onEnde} />;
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
