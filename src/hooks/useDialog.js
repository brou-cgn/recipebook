import { useEffect, useRef, useState } from 'react';
import useModalScrollLock from './useModalScrollLock';

const TAB_STOPPS = [
  'a[href]', 'button', 'input', 'select', 'textarea', 'summary', 'iframe', 'audio[controls]', 'video[controls]',
  '[contenteditable="true"]', '[tabindex]',
].map((auswahl) => `${auswahl}:not([disabled]):not([type="hidden"]):not([tabindex="-1"])`).join(',');

// Offene Dialoge, der oberste zuletzt. Escape und Tab gehören immer nur ihm, auch wenn unter ihm weitere offen sind.
const offen = [];

/** Alles, was man in `bereich` mit Tab erreicht, in der Reihenfolge der Seite. */
function tabStopps(bereich) {
  const alle = [...bereich.querySelectorAll(TAB_STOPPS)];
  // Von einer Radio-Gruppe erreicht Tab nur den gewählten Eintrag
  const erreichbar = alle.filter((el) => el.type !== 'radio' || el.checked
    || !alle.some((anderes) => anderes.type === 'radio' && anderes.name === el.name && anderes.checked));
  const sichtbar = erreichbar.filter((el) => el.getClientRects().length > 0);
  return sichtbar.length ? sichtbar : erreichbar;
}

// Steht über dem Dialog und gehört zu ihm, obwohl es nicht darin liegt: „Rückgängig“ in einer Meldung (UndoSnackbar) und
// der runde Knopf der Seite, wenn er für den Dialog „Weiter“ übernimmt (KiEingabeOverlay)
const ZUM_DIALOG = '.undo-snackbar, [data-zum-dialog]';

/**
 * Hält Tab im Dialog: `aria-modal` verspricht, dass die Seite dahinter nicht erreichbar ist. Nur an den Rändern greift das
 * ein, dazwischen bestimmt der Browser die Reihenfolge.
 */
function halteTab(event, dialog) {
  const bereich = dialog.closest('[data-dialog-grund]') || dialog;
  const dazu = [...document.querySelectorAll(ZUM_DIALOG)].filter((el) => !bereich.contains(el));
  const runde = [bereich, ...dazu]
    .map((el) => (el !== bereich && el.matches(TAB_STOPPS) ? [el] : tabStopps(el)))
    .filter((stopps) => stopps.length);
  const jetzt = document.activeElement;
  const zurueck = event.shiftKey;
  const teil = runde.findIndex((stopps) => stopps.includes(jetzt));

  let ziel = dialog;
  if (teil !== -1) {
    const stopps = runde[teil];
    if (jetzt !== (zurueck ? stopps[0] : stopps[stopps.length - 1])) return;
    const naechster = runde[(teil + (zurueck ? runde.length - 1 : 1)) % runde.length];
    ziel = zurueck ? naechster[naechster.length - 1] : naechster[0];
  } else if (runde.length) {
    if (!zurueck && bereich.contains(jetzt)) return;
    ziel = zurueck ? runde[runde.length - 1].at(-1) : runde[0][0];
  }
  event.preventDefault();
  ziel.focus();
}

function beiTaste(event) {
  const oben = offen[offen.length - 1];
  if (!oben || event.defaultPrevented || event.isComposing) return;
  if (event.key === 'Tab') halteTab(event, oben.dialog);
  else if (event.key === 'Escape' && oben.beiEscape.current) oben.beiEscape.current();
}

/** Zurück zu einem Textfeld nur mit Tastatur: Auf dem Handy ginge dabei die Bildschirmtastatur auf. */
const nimmtFokusZurueck = (el) => !el.matches('input, textarea, select, [contenteditable="true"]')
  || !window.matchMedia?.('(hover: none)')?.matches;

/**
 * Verhalten aller Dialoge, Sheets und Vollbild-Fenster an einer Stelle (Tech-Check A9): Beim Öffnen geht der Fokus in den
 * Dialog (außer ein Feld darin hat ihn schon per autoFocus), beim Schließen zurück auf das, was ihn geöffnet hat. Tab bleibt
 * im Dialog, die Seite dahinter scrollt nicht, und Escape schließt nur den obersten von mehreren.
 *
 * Für einen Dialog mit Hintergrund und Karte ist das schon verpackt: `components/DialogHuelle.js`. Den Hook direkt nehmen
 * Fenster mit eigener Gestalt. Er liefert die ref für das Element mit `role="dialog"`; es braucht dazu `aria-modal="true"`,
 * einen Namen und `tabIndex={-1}`.
 *
 * Verbraucht ein Feld im Dialog Escape selbst (Bearbeiten abbrechen), ruft es `event.stopPropagation()` auf.
 *
 * @param {Object} [optionen]
 * @param {() => void} [optionen.beiEscape] - fehlt sie, lässt sich der Dialog mit Escape nicht schließen
 * @param {boolean} [optionen.aktiv=true] - false, solange ein eingebauter Dialog zu ist
 */
export default function useDialog({ beiEscape, aktiv = true } = {}) {
  const dialogRef = useRef(null);
  const beiEscapeRef = useRef(beiEscape);
  // Was den Dialog geöffnet hat. Schon beim Zeichnen gemerkt: Danach hätte ein Feld mit autoFocus den Fokus
  const [ausloeser, setAusloeser] = useState(() => document.activeElement);
  const [warAktiv, setWarAktiv] = useState(aktiv);
  if (aktiv !== warAktiv) {
    setWarAktiv(aktiv);
    if (aktiv) setAusloeser(document.activeElement);
  }
  useModalScrollLock(aktiv);

  useEffect(() => {
    beiEscapeRef.current = beiEscape;
  }, [beiEscape]);

  // In der Entwicklung (StrictMode) läuft jeder Effekt zweimal: Ein Feld mit autoFocus bekommt den Fokus beim zweiten Mal zurück
  const feldRef = useRef(null);
  useEffect(() => {
    const dialog = dialogRef.current;
    if (!aktiv || !dialog) {
      feldRef.current = null;
      return undefined;
    }
    if (!dialog.contains(document.activeElement)) (feldRef.current || dialog).focus({ preventScroll: true });

    const eintrag = { dialog, beiEscape: beiEscapeRef };
    offen.push(eintrag);
    if (offen.length === 1) document.addEventListener('keydown', beiTaste);

    return () => {
      offen.splice(offen.indexOf(eintrag), 1);
      if (offen.length === 0) document.removeEventListener('keydown', beiTaste);
      // Nur, wenn der Fokus sonst verloren wäre: Hat das Schließen ihn schon woandershin gesetzt, bleibt er dort
      const jetzt = document.activeElement;
      feldRef.current = dialog.contains(jetzt) ? jetzt : null;
      if (jetzt && jetzt !== document.body && !dialog.contains(jetzt)) return;
      const zurueck = ausloeser?.isConnected && ausloeser !== document.body && nimmtFokusZurueck(ausloeser)
        ? ausloeser : offen[offen.length - 1]?.dialog;
      zurueck?.focus({ preventScroll: true });
    };
  }, [aktiv, ausloeser]);

  return dialogRef;
}
