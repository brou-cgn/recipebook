import React from 'react';
import { render, fireEvent } from '@testing-library/react';
import { updateScrollIndicator, SPUR_RAND_OBEN, SPUR_RAND_UNTEN, DAUMEN_MIN } from './useScrollIndicator';
import StepCardScroll from '../components/StepCardScroll';

// jsdom rechnet kein Layout: Maße des Scrollbereichs vorgeben
function mockScroller(el, { clientHeight, scrollHeight, scrollTop = 0, offsetTop = 0 }) {
  const werte = { clientHeight, scrollHeight, offsetTop };
  Object.keys(werte).forEach((key) => {
    Object.defineProperty(el, key, { configurable: true, get: () => werte[key] });
  });
  el.scrollTop = scrollTop;
  return werte;
}

function elemente() {
  const scroller = document.createElement('div');
  const track = document.createElement('div');
  const thumb = document.createElement('div');
  track.appendChild(thumb);
  return { scroller, track, thumb };
}

describe('updateScrollIndicator (eigener Scrollbalken der Schrittkarte, Rückmeldung 15.12.2026)', () => {
  test('passt der Text, gibt es keinen Balken', () => {
    const { scroller, track, thumb } = elemente();
    mockScroller(scroller, { clientHeight: 400, scrollHeight: 401 });
    updateScrollIndicator(scroller, track, thumb);
    expect(track.hidden).toBe(true);
  });

  test('läuft der Text über, spannt die Spur über den Scrollbereich, der Daumen zeigt den sichtbaren Anteil', () => {
    const { scroller, track, thumb } = elemente();
    mockScroller(scroller, { clientHeight: 416, scrollHeight: 832 });
    updateScrollIndicator(scroller, track, thumb);
    const spur = 416 - SPUR_RAND_OBEN - SPUR_RAND_UNTEN;
    expect(track.hidden).toBe(false);
    expect(track.style.top).toBe(`${SPUR_RAND_OBEN}px`);
    expect(track.style.height).toBe(`${spur}px`);
    // Die Hälfte des Textes ist sichtbar: Daumen halb so hoch wie die Spur, oben
    expect(thumb.style.height).toBe(`${spur / 2}px`);
    expect(thumb.style.transform).toBe('translateY(0px)');
  });

  test('am Ende steht der Daumen unten in der Spur', () => {
    const { scroller, track, thumb } = elemente();
    mockScroller(scroller, { clientHeight: 416, scrollHeight: 832, scrollTop: 416 });
    updateScrollIndicator(scroller, track, thumb);
    const spur = 416 - SPUR_RAND_OBEN - SPUR_RAND_UNTEN;
    expect(thumb.style.transform).toBe(`translateY(${spur / 2}px)`);
  });

  test('sehr langer Text: der Daumen bleibt mindestens DAUMEN_MIN hoch', () => {
    const { scroller, track, thumb } = elemente();
    mockScroller(scroller, { clientHeight: 300, scrollHeight: 30000 });
    updateScrollIndicator(scroller, track, thumb);
    expect(thumb.style.height).toBe(`${DAUMEN_MIN}px`);
  });

  test('iOS federt über das Ende hinaus: der Daumen bleibt in der Spur', () => {
    const { scroller, track, thumb } = elemente();
    mockScroller(scroller, { clientHeight: 416, scrollHeight: 832, scrollTop: 500 });
    updateScrollIndicator(scroller, track, thumb);
    const spur = 416 - SPUR_RAND_OBEN - SPUR_RAND_UNTEN;
    expect(thumb.style.transform).toBe(`translateY(${spur / 2}px)`);

    scroller.scrollTop = -40;
    updateScrollIndicator(scroller, track, thumb);
    expect(thumb.style.transform).toBe('translateY(0px)');
  });

  test('die Spur beginnt dort, wo der Scrollbereich in der Karte beginnt', () => {
    const { scroller, track, thumb } = elemente();
    mockScroller(scroller, { clientHeight: 416, scrollHeight: 832, offsetTop: 12 });
    updateScrollIndicator(scroller, track, thumb);
    expect(track.style.top).toBe(`${12 + SPUR_RAND_OBEN}px`);
  });
});

describe('StepCardScroll', () => {
  test('Scrollbereich und Balken liegen nebeneinander in der Karte, der Balken folgt dem Scrollen', () => {
    const { container } = render(
      <div className="step-card">
        <StepCardScroll><div className="step-content">Langer Schritt</div></StepCardScroll>
      </div>
    );
    const card = container.querySelector('.step-card');
    const scroller = card.querySelector(':scope > .step-card-scroll');
    const track = card.querySelector(':scope > .step-card-scrollbar');
    const thumb = track.querySelector('.step-card-scrollbar-thumb');
    expect(scroller).not.toBeNull();
    expect(track.getAttribute('aria-hidden')).toBe('true');
    // Ohne Maße (jsdom) läuft nichts über: kein Balken
    expect(track.hidden).toBe(true);

    mockScroller(scroller, { clientHeight: 416, scrollHeight: 832, scrollTop: 416 });
    fireEvent.scroll(scroller);
    const spur = 416 - SPUR_RAND_OBEN - SPUR_RAND_UNTEN;
    expect(track.hidden).toBe(false);
    expect(thumb.style.transform).toBe(`translateY(${spur / 2}px)`);
  });
});
