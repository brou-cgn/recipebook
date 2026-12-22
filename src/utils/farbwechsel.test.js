import { wechsleFarbschema, kreisFuer } from './farbwechsel';

const wurzel = document.documentElement;
const warten = async () => { for (let i = 0; i < 4; i += 1) await Promise.resolve(); };

function mockUebergang() {
  const uebergaenge = [];
  document.startViewTransition = jest.fn((callback) => {
    let beenden;
    const finished = new Promise((resolve) => { beenden = resolve; });
    const uebergang = { callback, beenden, finished, ready: Promise.resolve(), skipTransition: jest.fn(() => beenden()) };
    uebergaenge.push(uebergang);
    return uebergang;
  });
  return uebergaenge;
}

function mockMedia({ reduziert = false, systemDunkel = false } = {}) {
  window.matchMedia = jest.fn((query) => ({ matches: query.includes('reduced-motion') ? reduziert : systemDunkel }));
}

const setze = (thema) => () => {
  if (thema === 'dark') wurzel.setAttribute('data-theme', 'dark');
  else wurzel.removeAttribute('data-theme');
};

describe('wechsleFarbschema', () => {
  const originalMatchMedia = window.matchMedia;
  const originalElementFromPoint = document.elementFromPoint;
  let schalter;

  beforeEach(() => {
    mockMedia();
    schalter = document.createElement('div');
    schalter.getBoundingClientRect = () => ({ left: 100, top: 200, width: 300, height: 40 });
    document.body.append(schalter);
    window.innerWidth = 1000;
    window.innerHeight = 800;
  });

  afterEach(() => {
    delete document.startViewTransition;
    window.matchMedia = originalMatchMedia;
    document.elementFromPoint = originalElementFromPoint;
    document.body.innerHTML = '';
    wurzel.removeAttribute('data-theme');
    wurzel.removeAttribute('data-farbwechsel');
  });

  test('der Kreis beginnt in der Mitte des Schalters und reicht bis zur entferntesten Ecke', () => {
    expect(kreisFuer(schalter)).toEqual({ x: 250, y: 220, radius: Math.ceil(Math.hypot(750, 580)) });
  });

  test('wechselt innerhalb des Übergangs und räumt danach auf', async () => {
    const uebergaenge = mockUebergang();
    const wechsle = jest.fn(setze('dark'));
    wechsleFarbschema('dark', schalter, wechsle);

    expect(wechsle).not.toHaveBeenCalled();
    expect(wurzel).toHaveAttribute('data-farbwechsel');
    expect(wurzel.style.getPropertyValue('--farbwechsel-x')).toBe('250px');
    expect(wurzel.style.getPropertyValue('--farbwechsel-y')).toBe('220px');

    uebergaenge[0].callback();
    expect(wechsle).toHaveBeenCalledTimes(1);

    uebergaenge[0].beenden();
    await warten();
    expect(wurzel).not.toHaveAttribute('data-farbwechsel');
    expect(wurzel.style.getPropertyValue('--farbwechsel-x')).toBe('');
  });

  test('bei „Bewegung reduzieren“ wechselt das Schema direkt, ohne Überblenden einzelner Flächen', () => {
    mockMedia({ reduziert: true });
    mockUebergang();
    const wechsle = jest.fn(() => { expect(wurzel).toHaveAttribute('data-farbwechsel'); });
    wechsleFarbschema('dark', schalter, wechsle);
    expect(wechsle).toHaveBeenCalledTimes(1);
    expect(document.startViewTransition).not.toHaveBeenCalled();
    expect(wurzel).not.toHaveAttribute('data-farbwechsel');
  });

  test('ohne View Transitions API wechselt das Schema direkt', () => {
    const wechsle = jest.fn();
    wechsleFarbschema('dark', schalter, wechsle);
    expect(wechsle).toHaveBeenCalledTimes(1);
  });

  test.each([
    ['light', false, false],
    ['auto', false, false],
    ['auto', true, true],
    ['dark', false, true],
  ])('von Hell zu „%s“ (System dunkel: %s): Kreis %s', (modus, systemDunkel, kreis) => {
    mockMedia({ systemDunkel });
    mockUebergang();
    const wechsle = jest.fn();
    wechsleFarbschema(modus, schalter, wechsle);
    expect(document.startViewTransition).toHaveBeenCalledTimes(kreis ? 1 : 0);
    expect(wechsle).toHaveBeenCalledTimes(kreis ? 0 : 1);
  });

  test('zwei Wechsel kurz hintereinander: der letzte gilt, das Aufräumen des ersten stört ihn nicht', async () => {
    const uebergaenge = mockUebergang();
    wechsleFarbschema('dark', schalter, setze('dark'));
    // Der erste Wechsel steht noch aus, data-theme ist noch hell
    wechsleFarbschema('light', schalter, setze('light'));
    expect(uebergaenge).toHaveLength(2);
    uebergaenge.forEach(({ callback }) => callback());
    expect(wurzel).not.toHaveAttribute('data-theme');

    uebergaenge[0].beenden();
    await warten();
    expect(wurzel).toHaveAttribute('data-farbwechsel');
    uebergaenge[1].beenden();
    await warten();
    expect(wurzel).not.toHaveAttribute('data-farbwechsel');
  });

  test('ein Tipp während des Kreises beendet ihn und erreicht das Element darunter', () => {
    const uebergaenge = mockUebergang();
    const knopf = document.createElement('button');
    const klick = jest.fn();
    knopf.addEventListener('click', klick);
    document.body.append(knopf);
    document.elementFromPoint = jest.fn(() => knopf);

    wechsleFarbschema('dark', schalter, setze('dark'));
    uebergaenge[0].callback();
    // Während des Übergangs meldet der Browser <html> als Ziel
    wurzel.dispatchEvent(new MouseEvent('pointerdown', { bubbles: true }));
    expect(uebergaenge[0].skipTransition).toHaveBeenCalled();
    wurzel.dispatchEvent(new MouseEvent('click', { bubbles: true, clientX: 5, clientY: 6 }));
    expect(document.elementFromPoint).toHaveBeenCalledWith(5, 6);
    expect(klick).toHaveBeenCalledTimes(1);
    expect(knopf).toHaveFocus();

    // Nur dieser eine Klick wird nachgereicht
    wurzel.dispatchEvent(new MouseEvent('click', { bubbles: true }));
    expect(klick).toHaveBeenCalledTimes(1);
  });
});
