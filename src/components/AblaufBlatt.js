import { useLayoutEffect, useRef } from 'react';
import { flushSync } from 'react-dom';
import usePrefersReducedMotion from '../hooks/usePrefersReducedMotion';
import { useTexte } from '../contexts/SpracheContext';
import tagTexte from '../i18n/texte/ablaufTag';
import './AblaufBlatt.css';

/**
 * Das Blatt unter dem Kalender des Ablaufs auf dem Handy (AblaufJetzt.js): Unten steht immer das Wichtigste, hochgezogen oder mit einem
 * Tipp auf den Griff kommt der Rest darüber. Der Kalender behält dabei seine Größe. Das Blatt hängt am Finger; beim Loslassen
 * entscheidet, wohin der Schwung es getragen hätte.
 */

/** Darunter ist es ein Tipp auf „Erledigt“, kein Ziehen */
const SCHWELLE_PX = 8;
const GUMMI_PX = 80;
/** So weit trüge der Schwung das Blatt nach dem Loslassen noch, wie beim Scrollen auf dem iPhone: Tempo mal so viele Millisekunden */
const NACHLAUF_MS = 500;
const TEMPO_MS = 100;
const DAUER_MS = 380;
/** Beginnt 1/0,22-mal so schnell wie im Schnitt: Daraus folgt die Dauer, bei der das Blatt so schnell weitergleitet, wie der Finger war */
const KURVE = 'cubic-bezier(0.22, 1, 0.36, 1)';
const ANFANG = 0.22;
/** So weit nach unten gezogen, schließen sich die Einzelheiten */
const ZU_ANTEIL = 0.4;

const klemme = (wert, von, bis) => Math.min(bis, Math.max(von, wert));
/** Über das Ende hinaus wird es zäh */
const gummi = (weit) => (weit * GUMMI_PX * 0.55) / (GUMMI_PX + 0.55 * Math.abs(weit));

/** Meldet die Höhe eines Elements, sobald und sooft sie sich ändert. */
export function useHoehe(ref, onHoehe) {
  const meldeRef = useRef(onHoehe);
  useLayoutEffect(() => { meldeRef.current = onHoehe; });
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return undefined;
    const melde = () => meldeRef.current?.(el.offsetHeight);
    melde();
    if (typeof ResizeObserver !== 'function') return undefined;
    const waechter = new ResizeObserver(melde);
    waechter.observe(el, { box: 'border-box' });
    return () => waechter.disconnect();
  }, [ref]);
}

/**
 * @param {object} props
 * @param {string} props.name - für Screenreader
 * @param {React.ReactNode} props.kopf - hier fasst man es an
 * @param {React.ReactNode} [props.text] - steht auch zugeklappt da und scrollt, wenn es zu viel ist
 * @param {React.ReactNode} [props.mehr] - erst aufgeklappt
 * @param {boolean} props.offen
 * @param {function(boolean): void} props.onOffen
 * @param {function(): void} [props.onZu] - ohne `mehr`: Nach unten gezogen, ist es weg
 * @param {string} [props.zuName] - was der Griff dann tut
 * @param {function(number): void} props.onHoehe - so hoch steht es über dem unteren Rand
 * @param {React.ReactNode} props.children - Meldungen; im Blatt selbst zögen sie beim Ziehen mit
 */
export default function AblaufBlatt({ name, kopf, text = null, mehr = null, offen, onOffen, onZu = null, zuName, onHoehe, children }) {
  const t = useTexte(tagTexte);
  const wenigBewegung = usePrefersReducedMotion();
  const platzRef = useRef(null);
  const blattRef = useRef(null);
  const kurzRef = useRef(null);
  const zugRef = useRef(null);
  const auf = offen && Boolean(mehr);

  const melde = () => {
    const kurz = kurzRef.current.offsetHeight;
    platzRef.current.style.setProperty('--kurz', `${kurz}px`);
    onHoehe(auf ? blattRef.current.offsetHeight : kurz);
  };
  useHoehe(kurzRef, melde);
  useHoehe(blattRef, melde);
  // eslint-disable-next-line react-hooks/exhaustive-deps -- die Höhe selbst melden die beiden darüber
  useLayoutEffect(melde, [auf]);

  const gleite = (ms) => { blattRef.current.style.transition = wenigBewegung ? 'none' : `transform ${ms}ms ${KURVE}`; };
  const schalte = () => {
    if (!mehr) return onZu?.();
    gleite(DAUER_MS);
    return onOffen(!auf);
  };

  const beimDruecken = (event) => {
    if (!event.isPrimary || event.button > 0) return;
    zugRef.current = { id: event.pointerId, y0: event.clientY, punkte: [], ab: null, y: 0 };
  };
  const beimBewegen = (event) => {
    const zug = zugRef.current;
    if (!zug || event.pointerId !== zug.id) return;
    const blatt = blattRef.current;
    if (zug.ab === null) {
      if (Math.abs(event.clientY - zug.y0) < SCHWELLE_PX) return;
      // Auch mitten im Gleiten fasst der Finger es da, wo es gerade ist
      zug.ab = blatt.getBoundingClientRect().bottom - platzRef.current.getBoundingClientRect().bottom;
      zug.y0 = event.clientY;
      zug.hub = mehr ? blatt.offsetHeight - kurzRef.current.offsetHeight : 0;
      event.currentTarget.setPointerCapture?.(event.pointerId);
      blatt.style.transition = 'none';
      blatt.classList.add('ablauf-blatt--zieht');
    }
    zug.punkte = [...zug.punkte.filter(({ um }) => event.timeStamp - um < TEMPO_MS), { um: event.timeStamp, y: event.clientY }];
    const y = zug.ab + event.clientY - zug.y0;
    zug.y = y < 0 ? gummi(y) : y > zug.hub && mehr ? zug.hub + gummi(y - zug.hub) : y;
    blatt.style.transform = `translateY(${zug.y}px)`;
  };
  const beimLoslassen = (event) => {
    const zug = zugRef.current;
    if (!zug || event.pointerId !== zug.id) return;
    zugRef.current = null;
    if (zug.ab === null) return;
    const blatt = blattRef.current;
    const [erster, letzter] = [zug.punkte[0], zug.punkte[zug.punkte.length - 1]];
    // Wer vor dem Loslassen innehält, wirft nicht
    const tempo = letzter.um > erster.um && event.timeStamp - letzter.um < TEMPO_MS ? (letzter.y - erster.y) / (letzter.um - erster.um) : 0;
    const abgebrochen = event.type === 'pointercancel';
    const landung = zug.y + tempo * NACHLAUF_MS;
    const oeffnet = abgebrochen ? auf : landung < zug.hub / 2;
    const weit = (mehr && !oeffnet ? zug.hub : 0) - zug.y;
    gleite(weit * tempo > 0 ? klemme(weit / tempo / ANFANG, DAUER_MS / 2, DAUER_MS) : DAUER_MS);
    blatt.classList.remove('ablauf-blatt--zieht');
    // Erst der neue Stand, dann der Finger weg: So gleitet es von da, wo er losgelassen hat
    if (mehr) flushSync(() => onOffen(oeffnet));
    else if (!abgebrochen && landung > kurzRef.current.offsetHeight * ZU_ANTEIL) flushSync(() => onZu?.());
    blatt.style.transform = '';
  };

  return (
    <div ref={platzRef} className="ablauf-blatt-platz">
      <aside
        ref={blattRef}
        className={`ablauf-jetzt ablauf-blatt${mehr ? auf ? ' ablauf-blatt--offen' : ' ablauf-blatt--zu' : ''}`}
        aria-label={name}
        onTransitionEnd={({ target, currentTarget }) => { if (target === currentTarget) currentTarget.style.transition = ''; }}
      >
        <div ref={kurzRef} className="ablauf-blatt-kurz">
          <div className="ablauf-blatt-kopf" onPointerDown={beimDruecken} onPointerMove={beimBewegen} onPointerUp={beimLoslassen} onPointerCancel={beimLoslassen}>
            <button type="button" className="ablauf-blatt-griff" aria-expanded={mehr ? auf : undefined} aria-label={mehr ? t(auf ? 'weniger' : 'mehr') : zuName} onClick={schalte} />
            {kopf}
          </div>
          {text && <div className="ablauf-blatt-text">{text}</div>}
        </div>
        {mehr && <div className="ablauf-blatt-mehr" inert={!auf}>{mehr}</div>}
      </aside>
      {children}
    </div>
  );
}
