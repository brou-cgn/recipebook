import React from 'react';
import { useTexte } from '../../contexts/SpracheContext';
import kochmodusTexte from '../../i18n/texte/kochmodus';
import Button from '../Button';
import KnopfSymbol from '../icons/KnopfSymbol';
import StepCardScroll from '../StepCardScroll';
import { restzeit, zeitImSchritt } from './schrittZeit';

/** Ein Klick auf diesen Knopf ist keiner auf die Karte */
const ohneKarte = (tue) => (e) => {
  e.stopPropagation();
  tue();
};

/**
 * Karte eines Schritts im Kochmodus. Nennt der Schritt eine Zeit, lässt sich dafür ein Timer starten.
 *
 * Nur Timer-Knopf und Text scrollen, wenn der Schritt nicht in die Karte passt. Zähler und Fortschrittsbalken liegen außerhalb und bleiben
 * am unteren Kartenrand stehen; der Scrollbalken steht am rechten (StepCardScroll).
 *
 * @param {object} props
 * @param {string} props.original - daraus kommt die Zeit
 * @param {string} props.text - in der geltenden Sprache
 * @param {boolean} props.aktiv
 * @param {object} [props.timer] - der Timer dieses Schritts, wenn einer läuft oder abgelaufen ist
 * @param {{start: string, stopp: string}} props.symbole - der Timer-Knöpfe
 * @param {string|null} props.zaehler - „Schritt 2 von 5“, wenn er nicht oben in der Titelzeile steht
 * @param {function(): void} props.onWaehlen
 * @param {function({sekunden: number, lang: string}): void} props.onTimerStart
 * @param {function(): void} props.onTimerStop
 * @param {function(): void} [props.onHeuteGekocht] - an der letzten Karte
 */
export default function Schrittkarte({
  original, text, aktiv, timer, symbole, zaehler, onWaehlen, onTimerStart, onTimerStop, onHeuteGekocht,
}) {
  const tKoch = useTexte(kochmodusTexte);
  const zeit = zeitImSchritt(original, tKoch);
  const mitFusszeile = Boolean(zaehler || onHeuteGekocht);
  const fertig = timer?.finished ? ' finished' : '';

  return (
    <div className={`step-card ${aktiv ? 'active' : ''}${mitFusszeile ? '' : ' step-card--no-counter'}`} onClick={onWaehlen}>
      <StepCardScroll>
        {zeit && (
          <div className="step-timer-header">
            {timer ? (
              <div className="step-timer-top-area">
                <span className={`step-timer-time${fertig}`}>{fertig ? '✓' : restzeit(timer.remainingSeconds)}</span>
                <button
                  type="button"
                  className="step-timer-btn stop"
                  onClick={ohneKarte(onTimerStop)}
                  aria-label={tKoch('timerStoppen')}
                  title={tKoch('stoppen')}
                >
                  <KnopfSymbol icon={symbole.stopp} alt={tKoch('timerStoppen')} className="timer-stop-icon-img" />
                </button>
              </div>
            ) : (
              <button
                type="button"
                className="step-timer-start-btn"
                onClick={ohneKarte(() => onTimerStart(zeit))}
                aria-label={tKoch('timerFuerStarten', { dauer: zeit.lang })}
                title={tKoch('timerFuerStarten', { dauer: zeit.lang })}
              >
                <KnopfSymbol icon={symbole.start} alt={tKoch('timerStarten')} className="timer-start-icon-img" />
                <span className="step-timer-start-label">{zeit.kurz}</span>
              </button>
            )}
          </div>
        )}
        <div className="step-content">{text}</div>
      </StepCardScroll>
      {mitFusszeile && (
        <div className="step-counter">
          {onHeuteGekocht && (
            <Button variant="primary" className="step-heute-gekocht-btn" onClick={ohneKarte(onHeuteGekocht)}>
              {tKoch('heuteGekocht')}
            </Button>
          )}
          {zaehler}
        </div>
      )}
      {zeit && timer && (
        <div className="step-timer-progress-bar" aria-hidden="true">
          <div
            className={`step-timer-progress-fill${fertig}`}
            style={{ width: `${(timer.remainingSeconds / timer.totalSeconds) * 100}%` }}
          />
        </div>
      )}
    </div>
  );
}
