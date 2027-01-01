import { GEUEBT, beendeUebung, beginneUebung, istUebung, meldeUebung } from './uebung';

afterEach(() => {
  document.body.innerHTML = '';
});

test('ohne Einführung übt niemand: Die Seite speichert wie immer', () => {
  document.body.innerHTML = '<div id="stapel"><div id="karte"></div></div>';
  expect(istUebung(document.getElementById('karte'))).toBe(false);
  expect(istUebung(null)).toBe(false);
});

test('geübt wird in der Stelle und allem, was in ihr liegt, bis die Übung endet', () => {
  document.body.innerHTML = '<div id="stapel"><div id="karte"></div></div><div id="daneben"></div>';
  const stapel = document.getElementById('stapel');
  beginneUebung(stapel);
  expect(istUebung(stapel)).toBe(true);
  expect(istUebung(document.getElementById('karte'))).toBe(true);
  expect(istUebung(document.getElementById('daneben'))).toBe(false);
  beendeUebung(stapel);
  expect(istUebung(document.getElementById('karte'))).toBe(false);
});

test('die Meldung steigt von der Stelle auf und sagt, was geübt wurde', () => {
  document.body.innerHTML = '<div id="stapel"><div id="karte"></div></div>';
  const gehoert = jest.fn();
  window.addEventListener(GEUEBT, gehoert, true);
  meldeUebung(document.getElementById('stapel'), 'links');
  window.removeEventListener(GEUEBT, gehoert, true);
  expect(gehoert).toHaveBeenCalledTimes(1);
  expect(gehoert.mock.calls[0][0]).toMatchObject({ detail: 'links', target: document.getElementById('stapel') });
});
