import { useState } from 'react';
import { fireEvent, screen } from '@testing-library/react';
import { renderWithProviders } from '../test-utils';
import AblaufBlatt from './AblaufBlatt';

// jsdom hat kein Layout: 600 px hoch, davon stehen 200 zugeklappt da
const HOEHE = 600;
const KURZ = 200;
const HUB = HOEHE - KURZ;
const HOEHEN = { 'ablauf-blatt': HOEHE, 'ablauf-blatt-kurz': KURZ };

const onOffen = jest.fn();
const onZu = jest.fn();
const onHoehe = jest.fn();
function Blatt({ einzeln = false }) {
  const [offen, setOffen] = useState(false);
  return (
    <AblaufBlatt
      name="Jetzt"
      kopf={<p>18:10</p>}
      mehr={einzeln ? null : <p>Danach</p>}
      offen={offen}
      onOffen={(neu) => { onOffen(neu); setOffen(neu); }}
      onZu={onZu}
      zuName="Zurück"
      onHoehe={onHoehe}
    />
  );
}

const blatt = () => screen.getByRole('complementary');
let um;
const zeiger = (art, y, nach = 16) => {
  um += nach;
  const event = new MouseEvent(`pointer${art}`, { bubbles: true, cancelable: true, clientX: 100, clientY: y, button: 0 });
  Object.defineProperties(event, { pointerId: { value: 7 }, isPrimary: { value: true }, timeStamp: { value: um } });
  fireEvent(screen.getByText('18:10'), event);
};
/** Zieht um `weg` in gleichen Schritten, `takt` Millisekunden auseinander */
const ziehe = (weg, { takt = 16, halten = 0, ende = 'up' } = {}) => {
  zeiger('down', 500);
  for (let i = 1; i <= 10; i += 1) zeiger('move', 500 + (weg * i) / 10, takt);
  if (ende) zeiger(ende, 500 + weg, halten + 1);
};

describe('AblaufBlatt', () => {
  beforeEach(() => {
    um = 1000;
    jest.spyOn(HTMLElement.prototype, 'offsetHeight', 'get').mockImplementation(function hoehe() {
      return Object.entries(HOEHEN).find(([name]) => this.classList.contains(name))?.[1] ?? 0;
    });
    jest.spyOn(Element.prototype, 'getBoundingClientRect').mockImplementation(function lage() {
      return { bottom: this.classList.contains('ablauf-blatt--zu') ? HUB : 0 };
    });
  });
  afterEach(() => jest.restoreAllMocks());

  it('meldet, wie hoch es über dem unteren Rand steht', () => {
    renderWithProviders(<Blatt />);
    expect(onHoehe).toHaveBeenLastCalledWith(KURZ);
    fireEvent.click(screen.getByRole('button', { name: 'Mehr zeigen' }));
    expect(onHoehe).toHaveBeenLastCalledWith(HOEHE);
  });

  it('hängt am Finger, und wer nach kurzem Weg innehält, lässt es zugeklappt', () => {
    renderWithProviders(<Blatt />);
    ziehe(-100, { ende: null });
    expect(blatt().style.transform).toBe(`translateY(${HUB - 90}px)`); // die ersten 10 Pixel waren die Schwelle
    zeiger('up', 400, 300);
    expect(onOffen).toHaveBeenLastCalledWith(false);
    expect(blatt().style.transform).toBe('');
  });

  it('ein kurzer schneller Wisch klappt auf, ein weiter langsamer auch', () => {
    const { unmount } = renderWithProviders(<Blatt />);
    ziehe(-80, { takt: 8 });
    expect(onOffen).toHaveBeenLastCalledWith(true);
    expect(blatt()).toHaveClass('ablauf-blatt--offen');
    unmount();
    renderWithProviders(<Blatt />);
    ziehe(-260, { takt: 40, halten: 300 });
    expect(onOffen).toHaveBeenLastCalledWith(true);
  });

  it('über das Ende hinaus wird es zäh', () => {
    renderWithProviders(<Blatt />);
    ziehe(-HUB - 210, { ende: null });
    const weit = Number(blatt().style.transform.match(/-?[\d.]+/)[0]);
    expect(weit).toBeLessThan(0);
    expect(weit).toBeGreaterThan(-80);
  });

  it('ein Tipp mit etwas Wackeln zieht nicht, und bricht das Gerät ab, bleibt es, wie es war', () => {
    renderWithProviders(<Blatt />);
    ziehe(-6);
    expect(onOffen).not.toHaveBeenCalled();
    ziehe(-300, { ende: 'cancel' });
    expect(onOffen).toHaveBeenLastCalledWith(false);
  });

  it('Einzelheiten schließen sich, wenn man sie weit genug nach unten zieht oder auf den Griff tippt', () => {
    renderWithProviders(<Blatt einzeln />);
    ziehe(40, { halten: 300 });
    ziehe(-200);
    expect(onZu).not.toHaveBeenCalled();
    ziehe(120, { halten: 300 });
    expect(onZu).toHaveBeenCalledTimes(1);
    fireEvent.click(screen.getByRole('button', { name: 'Zurück' }));
    expect(onZu).toHaveBeenCalledTimes(2);
  });
});
