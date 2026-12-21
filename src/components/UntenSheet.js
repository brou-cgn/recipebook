import { useEffect, useId, useRef, useState } from 'react';
import { useTexte } from '../contexts/SpracheContext';
import allgemeinTexte from '../i18n/texte/allgemein';
import useModalScrollLock from '../hooks/useModalScrollLock';
import useFadeOutClose from '../hooks/useFadeOutClose';
import './UntenSheet.css';

// Wischgeste am Griff wie in „Wein dazu“ (WeinDazu.js): ab dieser Strecke (px) oder mit Schwung schließt das Sheet
const WISCH_SCHWELLE = 90;
const WISCH_MIN_SCHWUNG = 30;
const WISCH_TEMPO = 0.5; // px/ms

/**
 * Sheet von unten (Handy) bzw. mittiges Fenster (ab 769 px) nach dem Muster von „Wein dazu“
 * (WeinDazu.js, Abendplaner Paket 6 PR 3 zuerst für „Ablauf prüfen“). Sperrt das Scrollen der Seite,
 * setzt den Fokus in den Dialog und blendet beim Schließen aus. Mobil schließt nur das Wischen nach
 * unten am Griff (Antippen des Hintergrunds nicht, damit ein Fehltipp keine Eingaben verwirft);
 * auf dem Desktop der Hintergrund und Escape, für Tastatur und Screenreader auch der Griff.
 *
 * @param {object} props
 * @param {string} props.titel - Überschrift, zugleich Name des Dialogs
 * @param {function(): void} props.onClose - nach dem Ausblenden
 * @param {React.ReactNode} props.children - scrollbarer Inhalt
 * @param {React.ReactNode} [props.fuss] - fester Bereich unter dem Inhalt (z. B. der Haupt-Knopf)
 * @param {string} [props.className] - zusätzliche Klasse am Dialog
 */
function UntenSheet({ titel, onClose, children, fuss = null, className = '' }) {
  useModalScrollLock();
  const tAllgemein = useTexte(allgemeinTexte);
  const [closing, schliessen] = useFadeOutClose(onClose);
  const [zug, setZug] = useState(0);
  const [ziehend, setZiehend] = useState(false);
  const [gewischt, setGewischt] = useState(false);
  const dialogRef = useRef(null);
  const startRef = useRef(null);
  const titelId = `unten-sheet-titel-${useId().replace(/[^a-zA-Z0-9_-]/g, '')}`;

  useEffect(() => {
    if (dialogRef.current) dialogRef.current.focus();
  }, []);

  useEffect(() => {
    const beiTaste = (event) => {
      if (event.key === 'Escape') schliessen();
    };
    document.addEventListener('keydown', beiTaste);
    return () => document.removeEventListener('keydown', beiTaste);
  }, [schliessen]);

  const zugStart = (event) => {
    startRef.current = { y: event.touches[0].clientY, zeit: Date.now() };
    setZiehend(true);
  };

  const zugBewegen = (event) => {
    if (!startRef.current) return;
    setZug(Math.max(0, event.touches[0].clientY - startRef.current.y));
  };

  const zugEnde = (event) => {
    if (!startRef.current) return;
    // Kein synthetischer Klick auf den Griff: Antippen allein schließt nicht
    if (event.cancelable) event.preventDefault();
    const dauer = Math.max(1, Date.now() - startRef.current.zeit);
    startRef.current = null;
    setZiehend(false);
    if (zug >= WISCH_SCHWELLE || (zug >= WISCH_MIN_SCHWUNG && zug / dauer >= WISCH_TEMPO)) {
      setGewischt(true);
      schliessen();
    } else {
      setZug(0);
    }
  };

  const rootKlassen = ['unten-sheet-root'];
  if (closing) rootKlassen.push('unten-sheet-root--closing');
  if (gewischt) rootKlassen.push('unten-sheet-root--gewischt');
  const sheetKlassen = ['unten-sheet'];
  if (ziehend) sheetKlassen.push('unten-sheet--ziehend');
  if (className) sheetKlassen.push(className);

  return (
    <div className={rootKlassen.join(' ')}>
      <button type="button" className="unten-sheet-scrim" aria-label={tAllgemein('schliessen')} tabIndex={-1} onClick={schliessen} />
      <div
        className={sheetKlassen.join(' ')}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titelId}
        tabIndex={-1}
        ref={dialogRef}
        style={{ '--unten-sheet-zug': `${zug}px`, transform: zug > 0 ? `translateY(${zug}px)` : undefined }}
      >
        <div
          className="unten-sheet-ziehzone"
          onTouchStart={zugStart}
          onTouchMove={zugBewegen}
          onTouchEnd={zugEnde}
          onTouchCancel={zugEnde}
        >
          {/* Für Tastatur und Screenreader; mit dem Finger schließt nur das Wischen */}
          <button type="button" className="unten-sheet-grabber" aria-label={tAllgemein('schliessen')} onClick={schliessen} />
          <h2 className="unten-sheet-titel" id={titelId}>{titel}</h2>
        </div>
        <div className="unten-sheet-inhalt">{children}</div>
        {fuss && <div className="unten-sheet-fuss">{fuss}</div>}
      </div>
    </div>
  );
}

export default UntenSheet;
