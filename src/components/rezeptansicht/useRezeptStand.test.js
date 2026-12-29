import { act, renderHook } from '@testing-library/react';
import { stelleSeiteNach } from '../../test-utils';
import { aktuellerHinweis, schliesseHinweis } from '../../utils/hinweis';
import useRezeptStand from './useRezeptStand';

const suppe = { id: 'suppe', title: 'Suppe', portionen: 4 };
const fond = { id: 'fond', title: 'Fond', portionen: 2 };

const sitzung = {
  lastOpened: null,
  getCookingState: jest.fn(),
  saveCookingState: jest.fn(),
  setActiveRecipe: jest.fn(),
  clearActiveRecipe: jest.fn(),
  parkIfTimerRunning: jest.fn(),
  isInSession: jest.fn(),
  leaveSession: jest.fn(),
};
const onBack = jest.fn();

function starte(props) {
  const initialProps = {
    initialRecipe: suppe, allRecipes: [suppe, fond], quer: false, ausAblauf: false, startSchritt: null, onBack, sitzung, parallel: false, ...props,
  };
  const { result, rerender, unmount } = renderHook((p) => useRezeptStand(p), { initialProps });
  return {
    stand: () => result.current,
    tue: (was) => act(() => was(result.current)),
    zeichne: (neu) => rerender(Object.assign(initialProps, neu)),
    unmount,
  };
}

afterEach(() => act(() => schliesseHinweis()));

describe('Portionen', () => {
  test('kommen aus dem Menü, auch wenn es erst später geladen ist', () => {
    const { stand, zeichne } = starte({ menuPortionCount: null });
    expect(stand().faktor).toBe(1);
    zeichne({ menuPortionCount: 6 });
    expect(stand().faktor).toBe(1.5);
  });

  test('wer hier selbst welche einstellt, behält sie, bis das Menü sie kennt', () => {
    const { stand, tue, zeichne } = starte({ menuPortionCount: 4 });
    tue((s) => s.waehlePortionen(8));
    expect(stand().faktor).toBe(2);
    expect(stand().portionenGewaehlt.current).toBe(true);
    zeichne({ menuPortionCount: 6 });
    expect(stand().faktor).toBe(2);
    zeichne({ menuPortionCount: 8 });
    zeichne({ menuPortionCount: 10 });
    expect(stand().faktor).toBe(2.5);
  });
});

describe('neuer Stand vom Server', () => {
  test('frischt das Rezept auf und lässt Portionen, Schritt und Kochmodus stehen', () => {
    const { stand, tue, zeichne } = starte();
    tue((s) => s.schalteKochmodus());
    tue((s) => { s.waehlePortionen(8); s.setSchritt(2); });
    zeichne({ initialRecipe: { ...suppe, title: 'Suppe, verbessert' } });
    expect(stand()).toMatchObject({ recipe: { title: 'Suppe, verbessert' }, faktor: 2, schritt: 2, kochmodus: true });
  });

  test('ein anderes Rezept beginnt von vorn', () => {
    const { stand, tue, zeichne } = starte();
    tue((s) => s.waehlePortionen(8));
    zeichne({ initialRecipe: fond });
    expect(stand()).toMatchObject({ recipe: fond, faktor: 1 });
    expect(stand().portionenGewaehlt.current).toBe(false);
  });
});

describe('verlinkte Zutat', () => {
  test('öffnet ihr Rezept in der Menge der Zutat, zurück geht es zu Portionen, Schritt und Kochmodus', () => {
    const { stand, tue } = starte();
    tue((s) => s.schalteKochmodus());
    tue((s) => { s.waehlePortionen(8); s.setSchritt(1); });
    tue((s) => s.oeffneVerweis('fond', 'Fond', '3 Portionen'));
    expect(stand()).toMatchObject({ recipe: fond, faktor: 3, schritt: 0, kochmodus: true, voriges: suppe });
    tue((s) => s.zurueck());
    expect(stand()).toMatchObject({ recipe: suppe, faktor: 2, schritt: 1, kochmodus: true, voriges: undefined });
    expect(onBack).not.toHaveBeenCalled();
    tue((s) => s.zurueck());
    expect(onBack).toHaveBeenCalledTimes(1);
  });

  test('gibt es das Rezept nicht mehr, sagt ein Hinweis das', () => {
    const { stand, tue } = starte();
    tue((s) => s.oeffneVerweis('weg', 'Kalbsfond', null));
    expect(stand().recipe).toBe(suppe);
    expect(aktuellerHinweis().text).toContain('Kalbsfond');
  });

  test('was für ein Rezept gespeichert ist, landet nicht in dem, das inzwischen da steht', () => {
    const { stand, tue } = starte();
    tue((s) => s.aendere('suppe', { shareId: 'abc' }));
    expect(stand().recipe).toEqual({ ...suppe, shareId: 'abc' });
    tue((s) => s.oeffneVerweis('fond', 'Fond', null));
    tue((s) => s.aendere('suppe', { naehrwerte: { kalorien: 800 } }));
    expect(stand().recipe).toBe(fond);
  });
});

describe('Stelle auf der Seite (Tech-Check P77)', () => {
  const seite = stelleSeiteNach();

  test('ein verlinktes Rezept und der Kochmodus beginnen oben, zurück geht es an die alte Stelle', () => {
    const { tue } = starte();
    seite.scrolle(700);
    tue((s) => s.oeffneVerweis('fond', 'Fond', null));
    expect(window.scrollY).toBe(0);
    seite.scrolle(200);
    tue((s) => s.schalteKochmodus());
    expect(window.scrollY).toBe(0);
    tue((s) => s.schalteKochmodus());
    expect(window.scrollY).toBe(200);
    tue((s) => s.zurueck());
    expect(window.scrollY).toBe(700);
  });

  test('eine andere Version und ein neuer Stand des Rezepts lassen die Seite stehen', () => {
    const { tue, zeichne } = starte();
    seite.scrolle(700);
    tue((s) => s.zeigeVersion({ ...suppe, id: 'suppe-2', parentRecipeId: 'suppe' }));
    zeichne({ initialRecipe: { ...suppe, title: 'Suppe, verbessert' } });
    expect(window.scrollY).toBe(700);
  });
});

describe('Kochmodus', () => {
  test('das Querformat öffnet ihn, das Zurückdrehen beendet ihn', () => {
    const { stand, zeichne } = starte();
    zeichne({ quer: true });
    expect(stand().kochmodus).toBe(true);
    zeichne({ quer: false });
    expect(stand().kochmodus).toBe(false);
  });

  test('aus dem Ablauf beginnt er am genannten Schritt, meldet das einmal und übersteht das Drehen', () => {
    const onGestartet = jest.fn();
    const { stand, zeichne } = starte({ ausAblauf: true, startSchritt: 2, onGestartet });
    expect(stand()).toMatchObject({ kochmodus: true, schritt: 2 });
    expect(onGestartet).toHaveBeenCalledTimes(1);
    zeichne({ startSchritt: null, quer: true });
    zeichne({ quer: false });
    expect(stand()).toMatchObject({ kochmodus: true, schritt: 2 });
    expect(onGestartet).toHaveBeenCalledTimes(1);
  });
});

describe('mit einer Kochsitzung (parallelKochen)', () => {
  test('ein Rezept, das dort schon kocht, öffnet im Kochmodus an seinem Schritt; was sich ändert, steht auch dort', () => {
    sitzung.getCookingState.mockImplementation((id) => (id === 'suppe' ? { stepIndex: 3, servingMultiplier: 1.5 } : null));
    const { stand, tue } = starte({ parallel: true });
    expect(stand()).toMatchObject({ kochmodus: true, schritt: 3, faktor: 1.5 });
    expect(sitzung.setActiveRecipe).toHaveBeenCalledWith('suppe');
    tue((s) => s.setSchritt(4));
    expect(sitzung.saveCookingState).toHaveBeenLastCalledWith('suppe', { stepIndex: 4, servingMultiplier: 1.5 });
  });

  test('wer es verlässt, übergibt der Sitzung den letzten Stand: Mit laufendem Timer kocht es im Hintergrund weiter', () => {
    const { tue, unmount } = starte({ parallel: true });
    tue((s) => s.schalteKochmodus());
    tue((s) => s.setSchritt(2));
    unmount();
    expect(sitzung.parkIfTimerRunning).toHaveBeenCalledWith({ recipe: suppe, stepIndex: 2, servingMultiplier: 1 });
    expect(sitzung.clearActiveRecipe).toHaveBeenCalledWith('suppe');
  });

  test('rückt nach dem Beenden das nächste Rezept nach, bleibt der Kochmodus offen', () => {
    sitzung.isInSession.mockReturnValue(true);
    sitzung.leaveSession.mockReturnValue(true);
    const { stand, tue } = starte({ parallel: true, startSchritt: 0 });
    tue((s) => s.schalteKochmodus());
    expect(sitzung.leaveSession).toHaveBeenCalledWith('suppe');
    expect(stand().kochmodus).toBe(true);
    sitzung.leaveSession.mockReturnValue(false);
    tue((s) => s.schalteKochmodus());
    expect(stand().kochmodus).toBe(false);
  });
});
