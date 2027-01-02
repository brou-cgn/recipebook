import React from 'react';
import { render, act } from '@testing-library/react';
import { CookingSessionProvider, useCookingSession } from './CookingSessionContext';
import { saveCookingSession, subscribeCookingSession } from '../utils/cookingSessionFirestore';

// Die Übung einer Einführung (components/einfuehrung/kochmodus.js, Folge `kochmodus-mehrere`): Das Mitglied nimmt ein zweites Rezept
// dazu und wechselt zurück. Die Sitzung speichert dabei nichts und steht danach wie vorher.

jest.mock('../utils/cookingSessionFirestore', () => ({
  getCookingDeviceId: () => 'device-a',
  subscribeCookingSession: jest.fn(),
  saveCookingSession: jest.fn(() => Promise.resolve()),
}));
jest.mock('../utils/timerPush', () => ({
  ...jest.requireActual('../utils/timerPush'),
  scheduleTimerPush: jest.fn(),
  cancelTimerPush: jest.fn(),
}));

const A = { id: 'a', title: 'Rouladen' };
const B = { id: 'b', title: 'Rotkohl' };
const C = { id: 'c', title: 'Kloesse' };
const RECIPES = [A, B, C];

let session;
let emit;
let schreibt;
const opened = [];
function Probe() {
  session = useCookingSession();
  return null;
}

const remote = (over) => ({
  recipes: [], activeRecipeId: null, deviceId: 'device-b', updatedAtMs: Date.now(), hasPendingWrites: false, ...over,
});
const vor = (ms) => act(() => { jest.advanceTimersByTime(ms); });
const eintraege = () => session.sessionRecipes.map((e) => [e.recipe.id, e.stepIndex]);

// Rouladen stehen im Kochmodus vorn, wie useRezeptStand es der Sitzung meldet; der erste Abruf der anderen Geräte ist da
function kocheRouladen() {
  subscribeCookingSession.mockImplementation((uid, cb) => {
    emit = cb;
    return jest.fn();
  });
  render(
    <CookingSessionProvider
      persistForUserId="u1"
      syncForUserId="u1"
      recipes={RECIPES}
      onOpenRecipe={(recipe, { isNew }) => opened.push([recipe.id, isNew])}
    >
      <Probe />
    </CookingSessionProvider>
  );
  act(() => emit(null));
  act(() => session.setActiveRecipe('a'));
  vor(2000);
  saveCookingSession.mockClear();
  schreibt.mockClear();
}

// Die zwei Handgriffe der Übung: Rotkohl dazunehmen, dann zurück zu den Rouladen
function nimmRotkohlDazu() {
  act(() => { session.addRecipe({ recipe: A, stepIndex: 2, servingMultiplier: 1.5 }, B); });
  act(() => session.setActiveRecipe('b'));
}
function wechsleZurueck() {
  act(() => { session.swapWith({ recipe: B, stepIndex: 0, servingMultiplier: null }, 'a'); });
  act(() => session.setActiveRecipe('a'));
}

beforeEach(() => {
  jest.useFakeTimers();
  localStorage.clear();
  schreibt = jest.spyOn(Storage.prototype, 'setItem');
  saveCookingSession.mockClear();
  opened.length = 0;
});
afterEach(() => {
  schreibt.mockRestore();
  jest.useRealTimers();
});

describe('Kochsitzung: Übung einer Einführung', () => {
  it('ohne Übung meldet das Dazunehmen „läuft im Hintergrund“, zählt den Aufruf und speichert', () => {
    kocheRouladen();
    nimmRotkohlDazu();
    vor(2000);
    expect(session.notice).toEqual({ recipe: A });
    expect(opened).toEqual([['b', true]]);
    expect(saveCookingSession).toHaveBeenCalled();
    expect(schreibt).toHaveBeenCalled();
  });

  it('in der Übung kommt das Rezept dazu, ohne Meldung, ohne Aufruf und ohne dass etwas gespeichert wird', () => {
    kocheRouladen();
    act(() => session.beginneUebung('a'));
    nimmRotkohlDazu();
    vor(2000);
    expect(eintraege()).toEqual([['a', 2], ['b', 0]]);
    expect(session.notice).toBeNull();
    expect(opened).toEqual([['b', false]]);
    expect(saveCookingSession).not.toHaveBeenCalled();
    expect(schreibt).not.toHaveBeenCalled();
  });

  it('nach dem Zurückwechseln und dem Ende steht die Sitzung wie vorher, und auch dann wird nichts gespeichert', () => {
    kocheRouladen();
    act(() => session.beginneUebung('a'));
    nimmRotkohlDazu();
    wechsleZurueck();
    expect(eintraege()).toEqual([['a', 2], ['b', 0]]);
    act(() => session.beendeUebung());
    expect(eintraege()).toEqual([]);
    expect(session.activeRecipeId).toBe('a');
    vor(2000);
    expect(saveCookingSession).not.toHaveBeenCalled();
    expect(schreibt).not.toHaveBeenCalled();
    expect(opened).toEqual([['b', false], ['a', false]]);
  });

  it('endet sie, während das Übungs-Rezept vorn steht, kommt das eigene mit seinem Schritt zurück; erst dann geht sein Eintrag', () => {
    kocheRouladen();
    act(() => session.beginneUebung('a'));
    nimmRotkohlDazu();
    act(() => session.beendeUebung());
    // Die Ansicht liest Schritt und Portionen aus dem Eintrag, sobald sie die Rouladen wieder zeigt
    expect(session.getCookingState('a')).toMatchObject({ stepIndex: 2, servingMultiplier: 1.5 });
    expect(session.isInSession('b')).toBe(false);
    expect(opened).toEqual([['b', false], ['a', false]]);

    act(() => session.setActiveRecipe('a'));
    expect(eintraege()).toEqual([]);
    vor(2000);
    expect(saveCookingSession).not.toHaveBeenCalled();
    expect(schreibt).not.toHaveBeenCalled();
  });

  it('meldet sich das eigene Rezept nicht zurück (die Ansicht ist zu), endet die Übung nach kurzer Frist von selbst', () => {
    kocheRouladen();
    act(() => session.beginneUebung('a'));
    nimmRotkohlDazu();
    act(() => session.beendeUebung());
    expect(eintraege()).toEqual([['a', 2]]);
    vor(2000);
    expect(eintraege()).toEqual([]);
  });

  it('endet sie vor dem ersten Handgriff, ändert sich nichts', () => {
    kocheRouladen();
    act(() => session.beginneUebung('a'));
    act(() => session.beendeUebung());
    expect(eintraege()).toEqual([]);
    expect(opened).toEqual([]);
    vor(2000);
    expect(saveCookingSession).not.toHaveBeenCalled();
  });

  it('was ein anderes Gerät währenddessen meldet, gilt hier nicht; danach wieder', () => {
    kocheRouladen();
    act(() => session.beginneUebung('a'));
    nimmRotkohlDazu();
    act(() => emit(remote({ recipes: [{ id: 'c', stepIndex: 1 }], activeRecipeId: 'c' })));
    expect(eintraege()).toEqual([['a', 2], ['b', 0]]);
    wechsleZurueck();
    act(() => session.beendeUebung());
    act(() => emit(remote({ recipes: [{ id: 'c', stepIndex: 1 }], activeRecipeId: 'c' })));
    expect(eintraege()).toEqual([['c', 1]]);
  });

  it('kochte vorher schon ein weiteres Rezept, steht es nach der Übung wieder in der Sitzung', () => {
    kocheRouladen();
    act(() => { session.addRecipe({ recipe: A, stepIndex: 1, servingMultiplier: null }, C); });
    act(() => session.setActiveRecipe('c'));
    vor(7000);
    act(() => session.beginneUebung('c'));
    act(() => { session.addRecipe({ recipe: C, stepIndex: 0, servingMultiplier: null }, B); });
    act(() => session.setActiveRecipe('b'));
    act(() => session.beendeUebung());
    act(() => session.setActiveRecipe('c'));
    expect(eintraege()).toEqual([['a', 1], ['c', 0]]);
  });

  it('nach der Übung speichert die Sitzung wieder wie immer', () => {
    kocheRouladen();
    act(() => session.beginneUebung('a'));
    nimmRotkohlDazu();
    wechsleZurueck();
    act(() => session.beendeUebung());
    nimmRotkohlDazu();
    vor(2000);
    expect(session.notice).toEqual({ recipe: A });
    expect(opened[opened.length - 1]).toEqual(['b', true]);
    expect(saveCookingSession).toHaveBeenCalledTimes(1);
    expect(schreibt).toHaveBeenCalled();
  });
});
