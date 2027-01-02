import React, { useCallback, useEffect, useRef, useState } from 'react';
import SeitenEinfuehrung from './SeitenEinfuehrung';
import { istBereit, schritteFuer } from './seiten';
import { getEinfuehrungTexte } from '../../utils/einfuehrungSaetze';

// So oft sieht eine Folge nach, ob ihre Seite schon dasteht
const BEREIT_ALLE_MS = 150;
// So lange wartet sie darauf. Steht die Seite dann nicht da (kein Netz), gibt sie auf, statt weiter nachzusehen
const BEREIT_GEDULD_MS = 10000;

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
 * Eine Folge, sobald feststeht, dass sie etwas zu zeigen hat. Welche Schritte es gibt, steht fest, sobald sie beginnt.
 *
 * @param {object} props
 * @param {string} props.name - Name der Folge (folgen.js)
 * @param {object} props.kontext - für `wenn` der Schritte (seiten.js)
 * @param {object} props.eigeneTexte
 * @param {function('fertig'|'uebersprungen'|'leer'): void} props.onEnde
 */
function Lauf({ name, kontext, eigeneTexte, onEnde }) {
  const [schritte] = useState(() => schritteFuer(name, kontext));
  const fotos = useFotos(schritte);
  const leer = schritte.length === 0 || fotos === 'fehlt';
  const gemeldet = useRef(false);

  // Gibt es inzwischen keinen ihrer Schritte mehr, gibt es nichts zu sehen: wie bei einer Folge, die keine ihrer Stellen fand.
  // Ebenso, wenn eins ihrer Fotos nicht lädt: Sie gilt dann nicht als gesehen und kommt nach dem nächsten Start der App wieder
  useEffect(() => {
    if (!leer || gemeldet.current) return;
    gemeldet.current = true;
    onEnde('leer');
  }, [leer, onEnde]);

  return leer || fotos !== 'da' ? null : <SeitenEinfuehrung schritte={schritte} eigeneTexte={eigeneTexte} onEnde={onEnde} />;
}

/**
 * Eine Folge. Sie wartet, bis ihre Seite dasteht (`bereit` der Seite, seiten.js): Die Rezeptansicht zeigt ihre Knöpfe erst, wenn ihre
 * Symbole geladen sind, und `wenn` der Schritte liest an der Seite ab, was es dort gibt. Dann sieht sie nach, ob es für dieses
 * Mitglied überhaupt einen Schritt gibt. Gibt es keinen (die Rolle hat nichts davon, oder an diesem Rezept fehlt die Stelle),
 * meldet sie „leer“, ohne die Sätze aus den Einstellungen zu laden: Das kostete sonst bei jedem geöffneten Rezept einen Lesezugriff.
 * „Leer“ meldet sie auch, wenn die Seite nach zehn Sekunden nicht dasteht.
 *
 * @param {object} props
 * @param {string} props.name - Name der Folge (folgen.js)
 * @param {object} props.kontext - für `wenn` der Schritte (seiten.js)
 * @param {?object} props.eigeneTexte - null, solange sie nicht geladen sind
 * @param {function(): void} props.onBrauchtTexte - die Folge hat etwas zu zeigen
 * @param {function('fertig'|'uebersprungen'|'leer'): void} props.onEnde
 */
function Folge({ name, kontext, eigeneTexte, onBrauchtTexte, onEnde }) {
  const [laeuft, setLaeuft] = useState(false);
  const entschieden = useRef(false);
  const kontextRef = useRef(kontext);
  useEffect(() => {
    kontextRef.current = kontext;
  });

  // Nach dem Zeichnen, nie währenddessen: Öffnet derselbe Handgriff Seite und Einführung, steht die Seite erst dann im Dokument
  useEffect(() => {
    if (entschieden.current) return undefined;
    let zeit = 0;
    const seit = Date.now();
    const pruefe = () => {
      const bereit = istBereit(name);
      if (!bereit && Date.now() - seit < BEREIT_GEDULD_MS) {
        zeit = window.setTimeout(pruefe, BEREIT_ALLE_MS);
        return;
      }
      entschieden.current = true;
      if (!bereit || schritteFuer(name, kontextRef.current).length === 0) {
        onEnde('leer');
        return;
      }
      setLaeuft(true);
      onBrauchtTexte();
    };
    pruefe();
    return () => window.clearTimeout(zeit);
  }, [name, onBrauchtTexte, onEnde]);

  return laeuft && eigeneTexte ? <Lauf name={name} kontext={kontext} eigeneTexte={eigeneTexte} onEnde={onEnde} /> : null;
}

/**
 * Die Einführung einer Seite, nachgeladen, sobald eine ihrer Folgen dran ist (app/Hauptapp.js). Eine Folge beginnt, sobald ihre Seite
 * dasteht und feststeht, welche Sätze in den Einstellungen anders eingerichtet sind: Sonst stünde erst die Vorgabe da und dann der
 * eigene Satz. Geladen werden die Sätze erst für die erste Folge, die etwas zu zeigen hat. Folgt auf eine Folge gleich die nächste
 * (regeln.md R8), bleiben sie geladen, und sie beginnt ohne Pause.
 *
 * @param {object} props
 * @param {string} props.folge - Name der Folge, die dran ist (folgen.js)
 * @param {object} props.currentUser
 * @param {Array} props.listen - Listen, in die er Rezepte legen darf
 * @param {Array} props.menues - Menüs, die er auf der Festtafel sieht
 * @param {Array} props.rezepte - Rezepte, die er im Kochbuch sieht
 * @param {function('fertig'|'uebersprungen'|'leer'): void} props.onEnde
 */
export default function Einfuehrung({ folge, currentUser, listen, menues, rezepte, onEnde }) {
  const [eigeneTexte, setEigeneTexte] = useState(null);
  const [gebraucht, setGebraucht] = useState(false);
  const brauchtTexte = useCallback(() => setGebraucht(true), []);

  useEffect(() => {
    if (!gebraucht) return undefined;
    let aktiv = true;
    getEinfuehrungTexte().then((texte) => {
      if (aktiv) setEigeneTexte(texte);
    });
    return () => {
      aktiv = false;
    };
  }, [gebraucht]);

  return (
    <Folge
      key={folge}
      name={folge}
      kontext={{ currentUser, listen, menues, rezepte }}
      eigeneTexte={eigeneTexte}
      onBrauchtTexte={brauchtTexte}
      onEnde={onEnde}
    />
  );
}
