import schliesstFenster from './fenster';

// Dass der Schritt dasteht wie verlangt (Rahmen um das Fenster, Ring am Kreuz, das Kreuz schließt), prüfen die Tests der Ansichten an
// den echten Fenstern (rezeptansicht.test.js, menueansicht.test.js). Hier steht, was dort nicht vorkommt: ein Fenster, das in der Seite
// steht, aber nicht zu sehen ist.
const schritt = schliesstFenster('satz', () => true, { karte: '.probe-fenster', kreuz: '.probe-kopf button' });

beforeEach(() => {
  document.body.innerHTML = `
    <div class="probe-fenster" data-ohne-flaeche><div class="probe-kopf"><button>Schließen</button></div></div>
    <div class="probe-fenster" style="visibility: hidden"><div class="probe-kopf"><button>Schließen</button></div></div>
    <div class="probe-fenster" id="offen"><div class="probe-kopf"><button>Schließen</button></div></div>`;
  // jsdom kennt keine Maße: Eine Fläche hat hier alles, was nicht in dem Fenster ohne Fläche steht
  jest.spyOn(Element.prototype, 'getClientRects').mockImplementation(function flaechen() {
    return this.closest('[data-ohne-flaeche]') ? [] : [{}];
  });
});

afterEach(() => {
  jest.restoreAllMocks();
  document.body.innerHTML = '';
});

test('Stelle und Kreuz sind die des Fensters, das zu sehen ist: eins ohne Fläche und ein verstecktes zählen nicht', () => {
  const offen = document.getElementById('offen');
  expect(schritt.ziel()).toBe(offen);
  expect(schritt.bedienbar()).toBe(offen.querySelector('button'));
});

test('ist kein Fenster zu sehen, gibt es keine Stelle und nichts zu bedienen', () => {
  document.getElementById('offen').remove();
  expect(schritt.ziel()).toBeNull();
  expect(schritt.bedienbar()).toBeNull();
});
