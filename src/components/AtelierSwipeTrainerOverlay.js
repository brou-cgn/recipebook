import React, { useCallback, useMemo, useRef, useState } from 'react';
import './AtelierSwipeTrainerOverlay.css';
import useDialog from '../hooks/useDialog';
import cocktailPlaceholder from '../assets/atelier-swipe-trainer-cocktail.png';
import { useTexte } from '../contexts/SpracheContext';
import atelierTexte from '../i18n/texte/atelier';
import allgemeinTexte from '../i18n/texte/allgemein';

// Preview thresholds (px) at which the direction hint label starts to appear while dragging.
const PREVIEW_THRESHOLD_H = 30;
const PREVIEW_THRESHOLD_V = 40;
// Commit thresholds (px) at which releasing the drag actually triggers the swipe.
const COMMIT_THRESHOLD = 70;
const FLY_DISTANCE_H = 500;
const FLY_DISTANCE_V = 700;

const STEPS = [
  { dir: 'r' },
  { dir: 'l' },
  { dir: 'u' },
  { dir: null, final: true },
];

// Inhalt der vier Karten in der geltenden Sprache (Mehrsprachigkeit PR 6n); t: atelier.js, tAllgemein: allgemein.js.
// Die Beispielkarte ist ausgedacht: Name und Tags übersetzt, der Autor bleibt.
function slotInhalte(t, tAllgemein) {
  const beispiel = t('beispielName');
  return [
    {
      type: 'recipe',
      name: beispiel,
      author: 'Benjamin',
      tags: [t('beispielVegetarisch'), t('beispielDauer')],
      imgAlt: beispiel,
      hints: [{ icon: '→', bg: 'var(--color-accent-tint)', title: t('parken'), sub: t('swipeRechts') }],
    },
    {
      type: 'note',
      tag: t('remindMeLater'),
      title: t('falscherMoment'),
      body: t('parkenText', { dauer: <strong key="dauer">{t('dreissigTage')}</strong> }),
      imgAlt: beispiel,
      hints: [{ icon: '←', bg: 'var(--color-surface-raised)', title: t('archivieren'), sub: t('swipeLinks') }],
    },
    {
      type: 'note',
      tag: t('dontFeelIt'),
      title: t('warmHalten'),
      body: t('archivText'),
      imgAlt: beispiel,
      hints: [{ icon: '↑', bg: 'var(--color-ok-tint)', title: t('kochen'), sub: t('swipeOben') }],
    },
    {
      type: 'final',
      tag: t('itsAMatch'),
      title: t('einKoch'),
      body: t('matchText', { dauer: <strong key="dauer">{t('siebenTage')}</strong> }),
      imgAlt: beispiel,
      hints: [
        { icon: '↑', bg: 'var(--color-ok-tint)', title: tAllgemein('weiter'), sub: t('swipeOben') },
        { icon: '→', bg: 'var(--color-accent-tint)', title: t('nochmalAnsehen'), sub: t('swipeRechts') },
        { icon: '←', bg: 'var(--color-surface-raised)', title: t('direktInsKochatelier'), sub: t('swipeLinks') },
      ],
    },
  ];
}

function CardHints({ hints }) {
  return (
    <div className="atelier-swipe-trainer-hints">
      <div className="atelier-swipe-trainer-hints-divider" />
      <div className="atelier-swipe-trainer-hints-rows">
        {hints.map((hint) => (
          <div key={hint.title} className="atelier-swipe-trainer-hint-row">
            <div className="atelier-swipe-trainer-hint-icon" style={{ background: hint.bg }}>
              {hint.icon}
            </div>
            <div>
              <div className="atelier-swipe-trainer-hint-title">{hint.title}</div>
              <div className="atelier-swipe-trainer-hint-sub">{hint.sub}</div>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

function CardContent({ slot }) {
  return (
    <>
      <div className="atelier-swipe-trainer-photo">
        <img src={cocktailPlaceholder} alt={slot.imgAlt || ''} draggable="false" />
      </div>
      {slot.type === 'recipe' && (
        <div className="atelier-swipe-trainer-body--recipe">
          <p className="atelier-swipe-trainer-name">{slot.name}</p>
          <p className="atelier-swipe-trainer-author">{slot.author}</p>
          <div className="atelier-swipe-trainer-tags">
            {slot.tags.map((tag) => (
              <span key={tag} className="atelier-swipe-trainer-tag">{tag}</span>
            ))}
          </div>
          <CardHints hints={slot.hints} />
        </div>
      )}
      {slot.type === 'note' && (
        <div className="atelier-swipe-trainer-body--note">
          <p className="atelier-swipe-trainer-note-tag">{slot.tag}</p>
          <p className="atelier-swipe-trainer-note-title">{slot.title}</p>
          <p className="atelier-swipe-trainer-note-body">{slot.body}</p>
          <CardHints hints={slot.hints} />
        </div>
      )}
      {slot.type === 'final' && (
        <div className="atelier-swipe-trainer-body--final">
          <p className="atelier-swipe-trainer-final-tag">{slot.tag}</p>
          <p className="atelier-swipe-trainer-final-title">{slot.title}</p>
          <p className="atelier-swipe-trainer-final-body">{slot.body}</p>
          <CardHints hints={slot.hints} />
        </div>
      )}
    </>
  );
}

function AtelierSwipeTrainerOverlay({ onComplete }) {
  const dialogRef = useDialog();
  const [trainerStep, setTrainerStep] = useState(0);
  const [cardPhase, setCardPhase] = useState('idle'); // idle | dragging | snap | flying
  const [dragOffset, setDragOffset] = useState({ x: 0, y: 0 });
  const [rotationDeg, setRotationDeg] = useState(0);
  const [activeLabel, setActiveLabel] = useState(null); // 'r' | 'l' | 'u' | null

  const gestureRef = useRef(null);
  const pendingOutcomeRef = useRef(null); // 'advance' | 'restart' | 'complete' | null

  // Texte des Swipe-Trainings (Mehrsprachigkeit PR 6n)
  const t = useTexte(atelierTexte);
  const tAllgemein = useTexte(allgemeinTexte);
  const slots = useMemo(() => slotInhalte(t, tAllgemein), [t, tAllgemein]);

  const step = STEPS[trainerStep];
  const slot = slots[trainerStep];
  const ghostSlot = slots[(trainerStep + 1) % slots.length];
  // Hinweis beim Ziehen: in den ersten Schritten die Aktion, in der letzten Karte, wohin es weitergeht
  const labels = step.final
    ? { r: t('nochmalAnsehen'), l: t('direktInsKochatelier'), u: tAllgemein('weiter') }
    : { r: t('labelParken'), l: t('labelArchivieren'), u: t('labelKochen') };

  const handlePointerDown = useCallback((e) => {
    if (cardPhase !== 'idle') return;
    gestureRef.current = { startX: e.clientX, startY: e.clientY, pointerId: e.pointerId };
    try { e.currentTarget.setPointerCapture(e.pointerId); } catch {}
    setCardPhase('dragging');
  }, [cardPhase]);

  const handlePointerMove = useCallback((e) => {
    const g = gestureRef.current;
    if (!g) return;
    const dx = e.clientX - g.startX;
    const dy = e.clientY - g.startY;
    setDragOffset({ x: dx, y: dy });
    setRotationDeg(dx * 0.07);

    const isUpPreview = dy < -PREVIEW_THRESHOLD_V && Math.abs(dy) > Math.abs(dx);
    if (step.final) {
      const label =
        !isUpPreview && dx > PREVIEW_THRESHOLD_H ? 'r' :
        !isUpPreview && dx < -PREVIEW_THRESHOLD_H ? 'l' :
        isUpPreview ? 'u' : null;
      setActiveLabel(label);
    } else {
      const show =
        (step.dir === 'r' && dx > PREVIEW_THRESHOLD_H && !isUpPreview) ||
        (step.dir === 'l' && dx < -PREVIEW_THRESHOLD_H && !isUpPreview) ||
        (step.dir === 'u' && isUpPreview);
      setActiveLabel(show ? step.dir : null);
    }
  }, [step]);

  const handlePointerUp = useCallback((e) => {
    const g = gestureRef.current;
    if (!g) return;
    gestureRef.current = null;
    const dx = e.clientX - g.startX;
    const dy = e.clientY - g.startY;
    setActiveLabel(null);

    const isUp = dy < -COMMIT_THRESHOLD && Math.abs(dy) > Math.abs(dx);
    const isR = dx > COMMIT_THRESHOLD && !isUp;
    const isL = dx < -COMMIT_THRESHOLD && !isUp;
    const det = isR ? 'r' : isL ? 'l' : isUp ? 'u' : null;

    if (step.final) {
      if (!det) {
        setRotationDeg(0);
        setDragOffset({ x: 0, y: 0 });
        setCardPhase('snap');
        return;
      }
      pendingOutcomeRef.current = det === 'r' ? 'restart' : `complete:${det}`;
      setRotationDeg(0);
      setDragOffset({
        x: det === 'r' ? FLY_DISTANCE_H : det === 'l' ? -FLY_DISTANCE_H : 0,
        y: det === 'u' ? -FLY_DISTANCE_V : 0,
      });
      setCardPhase('flying');
    } else if (det === step.dir) {
      pendingOutcomeRef.current = 'advance';
      setRotationDeg(dx * 0.04);
      setDragOffset({
        x: step.dir === 'r' ? FLY_DISTANCE_H : step.dir === 'l' ? -FLY_DISTANCE_H : 0,
        y: step.dir === 'u' ? -FLY_DISTANCE_V : 0,
      });
      setCardPhase('flying');
    } else {
      setRotationDeg(0);
      setDragOffset({ x: 0, y: 0 });
      setCardPhase('snap');
    }
  }, [step]);

  const handlePointerCancel = useCallback(() => {
    if (!gestureRef.current) return;
    gestureRef.current = null;
    setActiveLabel(null);
    setRotationDeg(0);
    setDragOffset({ x: 0, y: 0 });
    setCardPhase('snap');
  }, []);

  const handleTransitionEnd = useCallback((e) => {
    if (e.propertyName !== 'transform') return;
    if (cardPhase === 'flying') {
      const outcome = pendingOutcomeRef.current;
      pendingOutcomeRef.current = null;
      if (typeof outcome === 'string' && outcome.startsWith('complete:')) {
        onComplete(outcome.split(':')[1]);
        return;
      }
      setDragOffset({ x: 0, y: 0 });
      setRotationDeg(0);
      setCardPhase('idle');
      if (outcome === 'advance') {
        setTrainerStep((s) => s + 1);
      } else if (outcome === 'restart') {
        setTrainerStep(0);
      }
    } else if (cardPhase === 'snap') {
      setCardPhase('idle');
    }
  }, [cardPhase, onComplete]);

  const cardTransition =
    cardPhase === 'flying' ? 'transform 0.35s ease, opacity 0.35s ease'
    : cardPhase === 'snap' ? 'transform 0.4s cubic-bezier(0.34,1.56,0.64,1)'
    : 'none';

  const cardStyle = {
    transform: `translateX(calc(-50% + ${dragOffset.x}px)) translateY(${dragOffset.y}px) rotate(${rotationDeg}deg)`,
    transition: cardTransition,
    opacity: cardPhase === 'flying' ? 0 : 1,
  };

  return (
    <div ref={dialogRef} className="atelier-swipe-trainer-overlay" role="dialog" aria-modal="true" aria-label={t('swipeTraining')} tabIndex={-1}>
      <div className="atelier-swipe-trainer-stack">
        <div
          className={`atelier-swipe-trainer-label atelier-swipe-trainer-label--r${activeLabel === 'r' ? ' atelier-swipe-trainer-label--visible' : ''}`}
        >
          {labels.r}
        </div>
        <div
          className={`atelier-swipe-trainer-label atelier-swipe-trainer-label--l${activeLabel === 'l' ? ' atelier-swipe-trainer-label--visible' : ''}`}
        >
          {labels.l}
        </div>
        <div
          className={`atelier-swipe-trainer-label atelier-swipe-trainer-label--u${activeLabel === 'u' ? ' atelier-swipe-trainer-label--visible' : ''}`}
        >
          {labels.u}
        </div>

        <div className="atelier-swipe-trainer-ghost" data-testid="atelier-swipe-trainer-ghost">
          <CardContent slot={ghostSlot} />
        </div>

        <div
          className="atelier-swipe-trainer-card"
          data-testid="atelier-swipe-trainer-card"
          style={cardStyle}
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={handlePointerUp}
          onPointerCancel={handlePointerCancel}
          onTransitionEnd={handleTransitionEnd}
        >
          <CardContent slot={slot} />
        </div>
      </div>

      <div className="atelier-swipe-trainer-dots-wrap">
        <div className="atelier-swipe-trainer-dots">
          {Array.from({ length: 7 }).map((_, i) => (
            <div
              key={i}
              className={`atelier-swipe-trainer-dot${i === 2 ? ' atelier-swipe-trainer-dot--active' : ''}`}
            />
          ))}
        </div>
      </div>
    </div>
  );
}

export default AtelierSwipeTrainerOverlay;
