import React, { useEffect, useLayoutEffect, useRef, useState } from 'react';
import './RecipeVersionDescribe.css';

/**
 * Freigestellte KI-Eingabe: Die Seite dahinter bleibt unscharf sichtbar, die Eingabe sitzt als Pille am unteren
 * Rand. Daneben übernimmt der runde Button des Aufrufers „Weiter“; ohne ihn (Desktop) steht ein Knopf in der Pille.
 * Gemeinsame Hülle von RecipeVersionDescribe (eigene Version, Rezept mit KI bearbeiten) und WeinAnalyseEingabe
 * (Wein oder Sekt per Weblink bestimmen), damit beide gleich aussehen und sich gleich bedienen. Text, Ablauf und
 * Meldungen bleiben beim Aufrufer.
 *
 * @param {Object} props
 * @param {string} props.dialogLabel - Name des Dialogs für Screenreader
 * @param {string} props.feldLabel - Name des Eingabefelds
 * @param {string} props.platzhalter
 * @param {string} props.text
 * @param {(text: string) => void} props.onTextChange - bekommt den Text, schon auf maxLength gekürzt
 * @param {number} [props.maxLength=2000]
 * @param {string} [props.hinweis] - Karte über der Pille (Fortschritt oder Fehler), leer: keine Karte
 * @param {boolean} [props.hinweisIstFehler]
 * @param {boolean} [props.beschaeftigt] - läuft gerade: Feld gesperrt, Klick daneben schließt nicht
 * @param {() => boolean} props.hasFab - ob der runde Button des Aufrufers sichtbar ist und „Weiter“ übernimmt
 * @param {boolean} [props.imFormular] - runder Button 20 px über der Unterkante, ohne Navigationsleiste
 * @param {string} props.weiterLabel - Knopf in der Pille, wenn es den runden Button nicht gibt
 * @param {string} [props.weiterTitel]
 * @param {Function} props.onWeiter
 * @param {Function} props.onSubmit - Absenden des Formulars (Enter mit enterSendet)
 * @param {Function} props.onCancel - Klick neben Pille und Hinweis oder Escape
 * @param {boolean} [props.enterSendet] - Enter sendet ab statt eine neue Zeile zu beginnen (Shift+Enter bleibt Zeile)
 * @param {Object} [props.feldAttribute] - weitere Attribute des Textfelds (z. B. inputMode)
 */
function KiEingabeOverlay({
  dialogLabel,
  feldLabel,
  platzhalter,
  text,
  onTextChange,
  maxLength = 2000,
  hinweis = '',
  hinweisIstFehler = false,
  beschaeftigt = false,
  hasFab,
  imFormular = false,
  weiterLabel,
  weiterTitel,
  onWeiter,
  onSubmit,
  onCancel,
  enterSendet = false,
  feldAttribute = {},
}) {
  const textareaRef = useRef(null);
  const overlayRef = useRef(null);

  // Seite dahinter bleibt stehen, solange das Textfeld offen ist. Nativ
  // registriert, weil React touchmove/wheel passiv einhängt (preventDefault
  // wirkte sonst nicht). Das Textfeld selbst darf weiter scrollen.
  useEffect(() => {
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const overlay = overlayRef.current;
    const block = (e) => {
      if (!e.target.closest?.('.version-describe-textarea')) e.preventDefault();
    };
    overlay?.addEventListener('touchmove', block, { passive: false });
    overlay?.addEventListener('wheel', block, { passive: false });
    return () => {
      document.body.style.overflow = prevOverflow;
      overlay?.removeEventListener('touchmove', block);
      overlay?.removeEventListener('wheel', block);
    };
  }, []);

  // Pille wächst mit dem Text (mindestens 2 Zeilen Platz, danach nach Bedarf).
  useLayoutEffect(() => {
    const el = textareaRef.current;
    if (!el) return;
    el.style.height = 'auto';
    if (el.scrollHeight > 0) el.style.height = `${el.scrollHeight}px`;
  }, [text]);

  const [fabVisible, setFabVisible] = useState(hasFab);
  useEffect(() => {
    const onResize = () => setFabVisible(hasFab());
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, [hasFab]);

  const handleSubmit = (e) => {
    e.preventDefault();
    onSubmit();
  };

  const handleKeyDown = (e) => {
    if (!enterSendet || e.key !== 'Enter' || e.shiftKey || e.nativeEvent?.isComposing) return;
    e.preventDefault();
    onSubmit();
  };

  // Klick neben Pille und Hinweiskarte schließt.
  const handleOverlayClick = (e) => {
    if (beschaeftigt || e.target.closest('.version-describe-pill, .version-describe-note')) return;
    onCancel();
  };

  return (
    <div
      ref={overlayRef}
      className="version-describe-overlay"
      role="dialog"
      aria-modal="true"
      aria-label={dialogLabel}
      onClick={handleOverlayClick}
      onKeyDown={(e) => { if (e.key === 'Escape' && !beschaeftigt) onCancel(); }}
    >
      <form className={`version-describe${fabVisible ? ' has-fab' : ''}${imFormular ? ' im-formular' : ''}`} onSubmit={handleSubmit}>
        {hinweis && (
          <p
            className={`version-describe-note${hinweisIstFehler ? ' is-error' : ''}`}
            role={hinweisIstFehler ? 'alert' : undefined}
            aria-live="polite"
          >
            {hinweis}
          </p>
        )}

        <div className="version-describe-pill">
          <textarea
            {...feldAttribute}
            ref={textareaRef}
            id="version-describe-text"
            className="version-describe-textarea"
            value={text}
            onChange={(e) => onTextChange(e.target.value.slice(0, maxLength))}
            onKeyDown={handleKeyDown}
            aria-label={feldLabel}
            placeholder={platzhalter}
            rows={2}
            disabled={beschaeftigt}
          />
          {!fabVisible && (
            <button
              type="button"
              className="version-describe-continue"
              onClick={onWeiter}
              disabled={beschaeftigt}
              aria-label={weiterLabel}
              title={weiterTitel || weiterLabel}
            >
              {weiterLabel}
            </button>
          )}
        </div>
      </form>
    </div>
  );
}

export default KiEingabeOverlay;
