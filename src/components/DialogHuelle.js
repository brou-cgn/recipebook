import React, { useRef } from 'react';
import useDialog from '../hooks/useDialog';
import './DialogGrund.css';

/**
 * Dialog mit Hintergrund und Karte (Tech-Check A9). Rolle, Fokus, Tab, Escape und Scroll-Sperre bringt er mit
 * (`hooks/useDialog.js`), das Aussehen des Hintergrunds auch (`DialogGrund.css`). Lage und Ebene des Hintergrunds und die
 * Karte selbst sagen die Klassen. Sheets und Vollbild-Fenster nehmen den Hook direkt.
 *
 * @param {string} props.grundKlasse - Klasse des Hintergrunds
 * @param {string} props.className - Klasse der Karte
 * @param {string} [props.titel] - Name des Dialogs für Screenreader (oder `titelId`: ID der Überschrift)
 * @param {string} [props.beschreibungId] - ID des Textes, den Screenreader beim Öffnen mit vorlesen
 * @param {'dialog'|'alertdialog'} [props.rolle]
 * @param {() => void} [props.onSchliessen] - Escape und Klick auf den Hintergrund; fehlt sie, geht beides nicht
 * @param {() => void} [props.beiEscape] - nur nötig, wenn Escape zuerst etwas im Dialog schließt
 * @param {boolean} [props.klickDaneben=true] - false: Ein Klick auf den Hintergrund schließt nicht (Formulare)
 * @param {Object} [props.style] - Lage der Karte, wenn sie sich erst beim Öffnen ergibt
 * @param {React.ReactNode} [props.daneben] - steht über dem Hintergrund, aber nicht in der Karte (Rückgängig-Leiste)
 */
export default function DialogHuelle({
  grundKlasse, className, titel, titelId, beschreibungId, rolle = 'dialog', onSchliessen, beiEscape = onSchliessen,
  klickDaneben = true, style, daneben = null, children,
}) {
  const dialogRef = useDialog({ beiEscape });
  // Text in der Karte markiert und die Maus erst daneben losgelassen: Der Klick landet auf dem Hintergrund, war aber keiner
  const inDerKarteBegonnen = useRef(false);

  const beiKlick = (event) => {
    event.stopPropagation();
    const aufDemGrund = event.target === event.currentTarget && !inDerKarteBegonnen.current;
    inDerKarteBegonnen.current = false;
    if (aufDemGrund && klickDaneben && onSchliessen) onSchliessen();
  };

  return (
    <div
      className={`dialog-grund ${grundKlasse}`}
      data-dialog-grund=""
      onMouseDown={(event) => { inDerKarteBegonnen.current = event.target !== event.currentTarget; }}
      onClick={beiKlick}
    >
      <div
        ref={dialogRef}
        className={className}
        style={style}
        role={rolle}
        aria-modal="true"
        aria-label={titel}
        aria-labelledby={titelId}
        aria-describedby={beschreibungId}
        tabIndex={-1}
      >
        {children}
      </div>
      {daneben}
    </div>
  );
}
