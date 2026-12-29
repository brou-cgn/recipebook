import React, { useEffect, useRef } from 'react';
import { useTexte } from '../../contexts/SpracheContext';
import useButtonIcons from '../../hooks/useButtonIcons';
import usePrefersReducedMotion from '../../hooks/usePrefersReducedMotion';
import useStepCardFit from '../../hooks/useStepCardFit';
import kochmodusTexte from '../../i18n/texte/kochmodus';
import { cookingSteps } from '../../utils/cookingSessionStatus';
import { getAlarmSoundPreference } from '../../utils/customLists';
import { CookingTimerChips } from '../CookingModeTitleBar';
import Schrittkarte from './Schrittkarte';

const WISCHPAUSE_MS = 100;

const texteVon = (schritte) => cookingSteps({ steps: schritte }).map((schritt) => (typeof schritt === 'string' ? schritt : schritt.text));

/** Pfeiltasten blättern, im Querformat auch hoch und runter: Dort liegen die Karten untereinander. In einem Dialog gehören sie ihm */
function usePfeiltasten({ anzahl, quer, setSchritt }) {
  useEffect(() => {
    const beiTaste = (e) => {
      const zurueck = e.key === 'ArrowLeft' || (quer && e.key === 'ArrowUp');
      const weiter = e.key === 'ArrowRight' || (quer && e.key === 'ArrowDown');
      if ((!zurueck && !weiter) || e.defaultPrevented || e.target.closest?.('[aria-modal="true"]')) return;
      e.preventDefault();
      setSchritt((schritt) => Math.max(0, Math.min(anzahl - 1, schritt + (weiter ? 1 : -1))));
    };
    window.addEventListener('keydown', beiTaste);
    return () => window.removeEventListener('keydown', beiTaste);
  }, [anzahl, quer, setSchritt]);
}

/**
 * Holt die Karte des Schritts nach vorn, auch wenn sich auf dem Tablet die Breite der Karten ändert (`aufbau`).
 *
 * Weich fährt der Kochmodus nur zum Schritt daneben. Beim Öffnen, Drehen, Rezeptwechsel und zu einem entfernten Schritt springt er: Stockt
 * die Fahrt durch die Schritte dazwischen, hält useWischen einen davon für gewischt und bleibt dort stehen.
 */
function useKarteVorn(kartenRef, { schritt, quer, aufbau }) {
  const ruhig = usePrefersReducedMotion();
  const zuletzt = useRef({ aufbau: null, schritt: 0 });
  useEffect(() => {
    const springt = zuletzt.current.aufbau !== aufbau || Math.abs(schritt - zuletzt.current.schritt) > 1;
    zuletzt.current = { aufbau, schritt };
    const spur = kartenRef.current;
    const karte = spur.querySelectorAll('.step-card')[schritt];
    if (!karte?.scrollIntoView) return;
    if (springt) spur.style.scrollBehavior = 'auto'; // sonst gälte bei 'auto' das weiche Scrollen aus dem CSS
    karte.scrollIntoView({
      behavior: ruhig || springt ? 'auto' : 'smooth',
      ...(quer ? { block: 'start', inline: 'nearest' } : { block: 'nearest', inline: 'center' }),
    });
    spur.style.scrollBehavior = '';
  }, [kartenRef, schritt, quer, aufbau, ruhig]);
}

/** Wer wischt, macht die Karte in der Mitte zum aktuellen Schritt */
function useWischen(kartenRef, { quer, setSchritt }) {
  useEffect(() => {
    const spur = kartenRef.current;
    const mitte = (element) => {
      const { top, left, width, height } = element.getBoundingClientRect();
      return quer ? top + height / 2 : left + width / 2;
    };
    const uebernimm = () => {
      const abstaende = [...spur.querySelectorAll('.step-card')].map((karte) => Math.abs(mitte(karte) - mitte(spur)));
      if (abstaende.length > 0) setSchritt(abstaende.indexOf(Math.min(...abstaende)));
    };
    let pause = null;
    const beimScrollen = () => {
      clearTimeout(pause);
      pause = setTimeout(uebernimm, WISCHPAUSE_MS);
    };
    spur.addEventListener('scroll', beimScrollen);
    return () => {
      spur.removeEventListener('scroll', beimScrollen);
      clearTimeout(pause);
    };
  }, [kartenRef, quer, setSchritt]);
}

/**
 * Die Schritte im Kochmodus als Karten zum Wischen, darunter die Punkte. Im Querformat auf dem Handy liegen sie untereinander.
 *
 * @param {object} props
 * @param {object} props.stand - aus useRezeptStand
 * @param {object} props.text - aus useRezeptText
 * @param {object} props.layout - aus useKochlayout
 * @param {object} props.sitzung - aus useCookingSession: Die Timer überleben dort das Verlassen des Rezepts
 * @param {object[]} props.chips - Timer anderer Schritte, wenn sie hier und nicht in der Titelzeile stehen (Tech-Check P9)
 * @param {function(): void} [props.onHeuteGekocht] - fehlt ohne Anmeldung
 */
export default function Schrittkarussell({ stand: { recipe, schritt, setSchritt }, text, layout, sitzung, chips, onHeuteGekocht }) {
  const tKoch = useTexte(kochmodusTexte);
  const { icon } = useButtonIcons();
  const symbole = { start: icon('timerStart'), stopp: icon('timerStop') };
  const kartenRef = useRef(null);
  const { quer } = layout;
  const originale = texteVon(recipe.steps);
  const texte = texteVon(text.schritte);
  const timer = sitzung.getTimers(recipe.id);
  const timerAn = (index) => timer[`step_${index}`]?.[0];
  const letzter = originale.length - 1;

  usePfeiltasten({ anzahl: originale.length, quer, setSchritt });
  useKarteVorn(kartenRef, { schritt, quer, aufbau: [recipe.id, quer, layout.lage, layout.karussell].join() });
  useWischen(kartenRef, { quer, setSchritt });
  // Lange Schritte auf dem Tablet: Schrift eine bzw. zwei Stufen kleiner, wenn der Text sonst nicht in die Karte passt (Feinschliff Tablet,
  // Punkt 6). Neu gemessen wird, wenn sich ihr Inhalt ändert; Start-Knopf und laufende Zeit sind verschieden breit
  const timerForm = originale.map((_, index) => (timerAn(index) ? `${index}${timerAn(index).finished ? 'f' : 'r'}` : '')).join();
  useStepCardFit(kartenRef, layout.tablet, [recipe.id, originale.length, layout.schrittInTitelzeile, timerForm].join('|'));

  const startTimer = (index, { sekunden, lang }) => sitzung.startTimer({
    recipeId: recipe.id,
    recipeTitle: text.titel,
    stepKey: `step_${index}`,
    timerIndex: 0,
    totalSeconds: sekunden,
    label: lang,
    soundKey: getAlarmSoundPreference(),
  });

  return (
    <section className="cooking-mode-steps">
      <CookingTimerChips chips={chips} onJumpToStep={setSchritt} className="cooking-mode-timer-chips--alone" />
      <div className="step-carousel" ref={kartenRef}>
        {originale.map((original, index) => (
          <Schrittkarte
            key={index}
            original={original}
            text={texte[index] ?? original}
            aktiv={index === schritt}
            timer={timerAn(index)}
            symbole={symbole}
            zaehler={layout.schrittInTitelzeile ? null : tKoch('schrittVon', { schritt: index + 1, gesamt: originale.length })}
            onWaehlen={() => setSchritt(index)}
            onTimerStart={(zeit) => startTimer(index, zeit)}
            onTimerStop={() => sitzung.stopTimer(recipe.id, `step_${index}`, 0)}
            onHeuteGekocht={index === letzter ? onHeuteGekocht : undefined}
          />
        ))}
      </div>
      <div className="step-dots">
        {originale.map((_, index) => (
          <button
            key={index}
            type="button"
            className={`step-dot ${index === schritt ? 'active' : ''}`}
            onClick={() => setSchritt(index)}
            aria-label={tKoch('zuSchritt', { schritt: index + 1 })}
          />
        ))}
      </div>
    </section>
  );
}
