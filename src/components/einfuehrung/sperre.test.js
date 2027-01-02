import { fireEvent } from '@testing-library/react';
import sperreSeite, { NUR_GEHALTEN, STUMM } from './sperre';

let stelle;
let daneben;
let gehoert;
let oeffne;

const hoere = (element, art) => element.addEventListener(art, () => gehoert.push(`${art}@${element.id}`));

beforeEach(() => {
  document.body.innerHTML = '<button id="stelle">Neue Rezepte</button><button id="daneben">Rezept öffnen</button>';
  stelle = document.getElementById('stelle');
  daneben = document.getElementById('daneben');
  gehoert = [];
  for (const element of [stelle, daneben]) {
    for (const art of ['touchstart', 'touchmove', 'touchend', 'touchcancel', 'pointerdown', 'mousedown', 'click', 'keydown', 'wheel', 'contextmenu']) hoere(element, art);
  }
  oeffne = sperreSeite((ereignis) => stelle.contains(ereignis.target));
});

afterEach(() => oeffne());

test('eine Berührung neben der Stelle kommt nicht an und löst auch keinen Klick aus', () => {
  // dispatchEvent meldet false, wenn die Berührung verworfen ist: Dann macht der Browser keinen Klick daraus
  expect(fireEvent.touchStart(daneben, { touches: [{ clientX: 10, clientY: 10 }] })).toBe(false);
  expect(fireEvent.touchMove(daneben, { touches: [{ clientX: 40, clientY: 10 }] })).toBe(false);
  expect(fireEvent.touchEnd(daneben, { touches: [] })).toBe(false);
  expect(gehoert).toEqual([]);
});

test('eine Berührung der Stelle kommt an, mit Bewegung und Ende', () => {
  expect(fireEvent.touchStart(stelle, { touches: [{ clientX: 10, clientY: 10 }] })).toBe(true);
  expect(fireEvent.touchMove(stelle, { touches: [{ clientX: 40, clientY: 10 }] })).toBe(true);
  expect(fireEvent.touchEnd(stelle, { touches: [] })).toBe(true);
  expect(gehoert).toEqual(['touchstart@stelle', 'touchmove@stelle', 'touchend@stelle']);
});

test('mit zwei Fingern kommt nichts an, auch nicht auf der Stelle', () => {
  expect(fireEvent.touchStart(stelle, { touches: [{ clientX: 10, clientY: 10 }, { clientX: 60, clientY: 10 }] })).toBe(false);
  fireEvent.touchMove(stelle, { touches: [{ clientX: 5, clientY: 10 }, { clientX: 90, clientY: 10 }] });
  expect(gehoert).toEqual([]);
});

test('über eine Berührung entscheidet ihr Anfang: Was erlaubt begann, kommt bis zum Ende an', () => {
  let erlaubt = true;
  oeffne();
  oeffne = sperreSeite(() => erlaubt);
  fireEvent.touchStart(stelle, { touches: [{ clientX: 10, clientY: 10 }] });
  erlaubt = false;
  fireEvent.touchMove(stelle, { touches: [{ clientX: 40, clientY: 10 }] });
  fireEvent.touchEnd(stelle, { touches: [] });
  expect(gehoert).toEqual(['touchstart@stelle', 'touchmove@stelle', 'touchend@stelle']);
});

test('Maus und Zeiger: nur auf der Stelle', () => {
  fireEvent.pointerDown(daneben);
  fireEvent.mouseDown(daneben);
  expect(fireEvent.click(daneben)).toBe(false);
  fireEvent.contextMenu(daneben);
  expect(gehoert).toEqual([]);

  fireEvent.pointerDown(stelle);
  fireEvent.mouseDown(stelle);
  expect(fireEvent.click(stelle)).toBe(true);
  expect(gehoert).toEqual(['pointerdown@stelle', 'mousedown@stelle', 'click@stelle']);
});

test('Tasten: Tab und Escape immer, alles andere nur auf der Stelle', () => {
  fireEvent.keyDown(daneben, { key: 'Enter' });
  fireEvent.keyDown(daneben, { key: ' ' });
  expect(gehoert).toEqual([]);

  fireEvent.keyDown(daneben, { key: 'Tab' });
  fireEvent.keyDown(daneben, { key: 'Escape' });
  fireEvent.keyDown(stelle, { key: 'Enter' });
  expect(gehoert).toEqual(['keydown@daneben', 'keydown@daneben', 'keydown@stelle']);
});

describe('stumm: Die Seite sieht das Ereignis nicht, der Browser behält es', () => {
  beforeEach(() => {
    oeffne();
    oeffne = sperreSeite((ereignis) => (stelle.contains(ereignis.target) ? STUMM : false));
  });

  test('die Berührung kommt bei der Seite nicht an, ist aber nicht verworfen: Der Browser macht noch einen Klick daraus', () => {
    // dispatchEvent meldet true, solange niemand die Berührung verworfen hat
    expect(fireEvent.touchStart(stelle, { touches: [{ clientX: 10, clientY: 10 }] })).toBe(true);
    expect(fireEvent.touchEnd(stelle, { touches: [] })).toBe(true);
    expect(gehoert).toEqual([]);
  });

  test('bewegt sich der Finger dabei, scrollt nichts: Was unter der Stelle rollt, bleibt stehen', () => {
    expect(fireEvent.touchStart(stelle, { touches: [{ clientX: 10, clientY: 10 }] })).toBe(true);
    // Verworfen: Der Browser scrollt nicht. Die Scroll-Sperre der Dialoge sieht die stumme Berührung nicht
    expect(fireEvent.touchMove(stelle, { touches: [{ clientX: 40, clientY: 10 }] })).toBe(false);
    expect(fireEvent.touchEnd(stelle, { touches: [] })).toBe(true);
    expect(gehoert).toEqual([]);
  });

  test('ebenso Zeiger, Maus und Tasten: Ein gehaltener Knopf merkt nichts davon', () => {
    expect(fireEvent.pointerDown(stelle)).toBe(true);
    expect(fireEvent.mouseDown(stelle)).toBe(true);
    expect(fireEvent.keyDown(stelle, { key: 'Enter' })).toBe(true);
    expect(gehoert).toEqual([]);
  });

  test('daneben bleibt alles angehalten und verworfen', () => {
    expect(fireEvent.touchStart(daneben, { touches: [{ clientX: 10, clientY: 10 }] })).toBe(false);
    expect(fireEvent.mouseDown(daneben)).toBe(false);
    expect(gehoert).toEqual([]);
  });
});

describe('nur gehalten: Die Berührung kommt an, zählt aber nicht als Tipp', () => {
  beforeEach(() => {
    jest.useFakeTimers();
    oeffne();
    oeffne = sperreSeite((ereignis) => (stelle.contains(ereignis.target) ? NUR_GEHALTEN : false));
  });
  afterEach(() => jest.useRealTimers());

  const druecke = (ms) => {
    expect(fireEvent.touchStart(stelle, { touches: [{ clientX: 10, clientY: 10 }] })).toBe(true);
    jest.advanceTimersByTime(ms);
    return fireEvent.touchEnd(stelle, { touches: [] });
  };

  test('lange gedrückt sieht die Seite Anfang und Ende', () => {
    druecke(700);
    expect(gehoert).toEqual(['touchstart@stelle', 'touchend@stelle']);
  });

  test('ein kurzer Tipp endet für sie mit einem Abbruch, und der Browser macht keinen Klick daraus', () => {
    expect(druecke(150)).toBe(false);
    expect(gehoert).toEqual(['touchstart@stelle', 'touchcancel@stelle']);
  });

  test('bewegt sich der Finger dabei, scrollt nichts, und das Halten gilt weiter', () => {
    fireEvent.touchStart(stelle, { touches: [{ clientX: 10, clientY: 10 }] });
    expect(fireEvent.touchMove(stelle, { touches: [{ clientX: 14, clientY: 30 }] })).toBe(false);
    jest.advanceTimersByTime(700);
    fireEvent.touchEnd(stelle, { touches: [] });
    expect(gehoert).toEqual(['touchstart@stelle', 'touchend@stelle']);
  });
});

test('das Mausrad scrollt die Seite nicht, auch nicht über der Stelle', () => {
  expect(fireEvent.wheel(stelle, { deltaY: 120 })).toBe(false);
  expect(fireEvent.wheel(daneben, { deltaY: 120 })).toBe(false);
  expect(gehoert).toEqual([]);
});

test('nach dem Öffnen kommt wieder alles an', () => {
  oeffne();
  fireEvent.touchStart(daneben, { touches: [{ clientX: 10, clientY: 10 }] });
  fireEvent.click(daneben);
  fireEvent.keyDown(daneben, { key: 'Enter' });
  fireEvent.wheel(daneben, { deltaY: 120 });
  expect(gehoert).toEqual(['touchstart@daneben', 'click@daneben', 'keydown@daneben', 'wheel@daneben']);
});
