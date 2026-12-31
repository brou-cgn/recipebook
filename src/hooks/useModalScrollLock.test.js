import React from 'react';
import { render } from '@testing-library/react';
import useModalScrollLock from './useModalScrollLock';

function Probe({ active }) {
  useModalScrollLock(active);
  return null;
}

describe('useModalScrollLock', () => {
  afterEach(() => {
    document.body.style.overflow = '';
  });

  test('sperrt body-Overflow solange aktiv und stellt den alten Wert wieder her', () => {
    document.body.style.overflow = 'scroll';
    const { unmount } = render(<Probe active />);
    expect(document.body.style.overflow).toBe('hidden');
    unmount();
    expect(document.body.style.overflow).toBe('scroll');
  });

  test('tut nichts, solange inaktiv', () => {
    render(<Probe active={false} />);
    expect(document.body.style.overflow).toBe('');
  });

  test('blockiert touchmove auf dem Hintergrund, nicht im scrollbaren Dialogbereich', () => {
    const { container, unmount } = render(
      <>
        <Probe active />
        <div data-testid="backdrop">
          <div aria-modal="true" role="dialog">
            <div data-testid="list" style={{ overflowY: 'auto' }} />
          </div>
        </div>
      </>
    );
    const backdrop = container.querySelector('[data-testid="backdrop"]');
    const list = container.querySelector('[data-testid="list"]');
    // jsdom hat kein Layout: scrollHeight/clientHeight künstlich setzen
    Object.defineProperty(list, 'scrollHeight', { value: 500, configurable: true });
    Object.defineProperty(list, 'clientHeight', { value: 100, configurable: true });

    const onBackdrop = new Event('touchmove', { bubbles: true, cancelable: true });
    backdrop.dispatchEvent(onBackdrop);
    expect(onBackdrop.defaultPrevented).toBe(true);

    const onList = new Event('touchmove', { bubbles: true, cancelable: true });
    list.dispatchEvent(onList);
    expect(onList.defaultPrevented).toBe(false);

    unmount();
    const afterUnmount = new Event('touchmove', { bubbles: true, cancelable: true });
    document.body.dispatchEvent(afterUnmount);
    expect(afterUnmount.defaultPrevented).toBe(false);
  });

  describe('waagerechtes Karussell im Dialog (Rückmeldung 19.12.2026, Rezeptkarussell der Suche)', () => {
    const touch = (target, type, x, y) => {
      const event = new Event(type, { bubbles: true, cancelable: true });
      Object.defineProperty(event, 'touches', { value: [{ clientX: x, clientY: y }] });
      target.dispatchEvent(event);
      return event;
    };

    // Dialog wie die mobile Suche: Panel ohne senkrechten Scrollbereich, darin ein waagerechtes Karussell
    const renderDialog = () => {
      const utils = render(
        <>
          <Probe active />
          <div data-testid="backdrop">
            <div aria-modal="true" role="dialog">
              <div data-testid="karussell" style={{ overflowX: 'auto', overflowY: 'hidden' }}>
                <button type="button" data-testid="kachel">Maronensuppe</button>
              </div>
            </div>
          </div>
        </>
      );
      const karussell = utils.container.querySelector('[data-testid="karussell"]');
      Object.defineProperty(karussell, 'scrollWidth', { value: 900, configurable: true });
      Object.defineProperty(karussell, 'clientWidth', { value: 360, configurable: true });
      return {
        ...utils,
        karussell,
        kachel: utils.container.querySelector('[data-testid="kachel"]'),
        backdrop: utils.container.querySelector('[data-testid="backdrop"]'),
      };
    };

    test('waagerechtes Wischen auf einer Kachel bleibt dem Karussell', () => {
      const { kachel } = renderDialog();
      touch(kachel, 'touchstart', 200, 100);
      expect(touch(kachel, 'touchmove', 197, 101).defaultPrevented).toBe(false);
      expect(touch(kachel, 'touchmove', 170, 103).defaultPrevented).toBe(false);
      expect(touch(kachel, 'touchmove', 120, 108).defaultPrevented).toBe(false);
    });

    test('solange die Richtung offen ist, sperrt das erste Zucken das Karussell nicht', () => {
      const { kachel } = renderDialog();
      touch(kachel, 'touchstart', 200, 100);
      expect(touch(kachel, 'touchmove', 200, 102).defaultPrevented).toBe(false);
    });

    test('senkrechtes Wischen auf dem Karussell scrollt nicht die Seite dahinter', () => {
      const { kachel } = renderDialog();
      touch(kachel, 'touchstart', 200, 100);
      expect(touch(kachel, 'touchmove', 201, 130).defaultPrevented).toBe(true);
      // Richtung bleibt für die ganze Geste senkrecht, auch wenn der Finger danach seitlich zieht
      expect(touch(kachel, 'touchmove', 140, 135).defaultPrevented).toBe(true);
    });

    test('eine neue Geste entscheidet die Richtung neu', () => {
      const { kachel } = renderDialog();
      touch(kachel, 'touchstart', 200, 100);
      expect(touch(kachel, 'touchmove', 200, 140).defaultPrevented).toBe(true);
      touch(kachel, 'touchstart', 200, 100);
      expect(touch(kachel, 'touchmove', 150, 102).defaultPrevented).toBe(false);
    });

    test('Karussell ohne Überlauf und Hintergrund bleiben gesperrt, auch waagerecht', () => {
      const { kachel, karussell, backdrop } = renderDialog();
      touch(backdrop, 'touchstart', 200, 100);
      expect(touch(backdrop, 'touchmove', 150, 100).defaultPrevented).toBe(true);

      Object.defineProperty(karussell, 'scrollWidth', { value: 360, configurable: true });
      touch(kachel, 'touchstart', 200, 100);
      expect(touch(kachel, 'touchmove', 150, 100).defaultPrevented).toBe(true);
    });

    // Einführung einer Seite: Der Dialog ist nur die Karte mit dem Satz, die hervorgehobene Stelle liegt auf der Seite dahinter
    test('ein Karussell der Seite dahinter lässt sich wischen, solange der Dialog es als seine Stelle markiert', () => {
      const { container } = render(
        <>
          <Probe active />
          <div data-testid="karussell" data-zum-dialog="" style={{ overflowX: 'auto', overflowY: 'hidden' }}>
            <button type="button" data-testid="kachel">Maronensuppe</button>
          </div>
          <div data-testid="anderes" style={{ overflowX: 'auto', overflowY: 'hidden' }}>
            <button type="button" data-testid="andere-kachel">Linsensuppe</button>
          </div>
        </>
      );
      const [karussell, anderes] = ['karussell', 'anderes'].map((id) => container.querySelector(`[data-testid="${id}"]`));
      [karussell, anderes].forEach((el) => {
        Object.defineProperty(el, 'scrollWidth', { value: 900, configurable: true });
        Object.defineProperty(el, 'clientWidth', { value: 360, configurable: true });
      });
      const kachel = container.querySelector('[data-testid="kachel"]');
      const andereKachel = container.querySelector('[data-testid="andere-kachel"]');

      touch(kachel, 'touchstart', 200, 100);
      expect(touch(kachel, 'touchmove', 150, 102).defaultPrevented).toBe(false);
      // Senkrecht bleibt die Seite stehen, und jedes andere Karussell bleibt gesperrt
      touch(kachel, 'touchstart', 200, 100);
      expect(touch(kachel, 'touchmove', 201, 140).defaultPrevented).toBe(true);
      touch(andereKachel, 'touchstart', 200, 100);
      expect(touch(andereKachel, 'touchmove', 150, 102).defaultPrevented).toBe(true);
    });
  });
});
