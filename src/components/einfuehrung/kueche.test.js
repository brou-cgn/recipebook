import { schritteFuer } from './seiten';

const KONTEXT = { currentUser: { defaultWebImportListId: 'ideen' }, listen: [{ id: 'familie', listKind: 'classic' }, { id: 'ideen', listKind: 'interactive' }] };
const schritt = (text) => schritteFuer('kueche', KONTEXT).find((s) => s.text === text);
const seite = (html) => { document.body.innerHTML = html; };
/** jsdom kennt keine Maße: Wie breit ein Karussell ist und wie viel darin steht, sagen `data-breite` und `data-inhalt` */
const karussell = (name, inhalt, breite = 390) => `<div data-einfuehrung="karussell" data-name="${name}" data-breite="${breite}" data-inhalt="${inhalt}"></div>`;

beforeEach(() => {
  jest.spyOn(Element.prototype, 'getClientRects').mockImplementation(function rechtecke() {
    return this.closest('[data-versteckt]') ? [] : [{}];
  });
  jest.spyOn(Element.prototype, 'clientWidth', 'get').mockImplementation(function breite() { return Number(this.dataset.breite || 0); });
  jest.spyOn(Element.prototype, 'scrollWidth', 'get').mockImplementation(function inhalt() { return Number(this.dataset.inhalt || 0); });
});

afterEach(() => {
  jest.restoreAllMocks();
  document.body.innerHTML = '';
});

describe('welche Schritte es für jemanden gibt', () => {
  const texte = (kontext) => schritteFuer('kueche', { ...KONTEXT, ...kontext }).map((s) => s.text);

  test('das Plus an „Meine Kochideen“, in einem Karussell weiterwischen, dann die untere Leiste', () => {
    expect(texte()).toEqual(['kuecheNeuesRezept', 'kuecheKarussell', 'kuecheLeiste']);
  });

  test.each([
    ['wer nichts anlegen darf, hat keine Listen zur Wahl', { listen: [] }],
    ['ohne Inspirationssammlung', { currentUser: {} }],
    ['die Inspirationssammlung ist keine interaktive Liste', { currentUser: { defaultWebImportListId: 'familie' } }],
  ])('ohne Plus kein Schritt dafür: %s', (_, kontext) => {
    expect(texte(kontext)).toEqual(['kuecheKarussell', 'kuecheLeiste']);
  });
});

test('das Plus: der Tipp zählt nur, das Formular öffnet er nicht', () => {
  seite('<div data-versteckt><button data-einfuehrung="kochideen-neu"></button></div><button id="plus" data-einfuehrung="kochideen-neu"></button>');
  const s = schritt('kuecheNeuesRezept');
  expect(s.ziel().id).toBe('plus');
  expect(s).toMatchObject({ ereignis: 'click', ohneWirkung: true });
  seite('');
  expect(s.ziel()).toBeNull();
});

describe('Karussell', () => {
  const s = () => schritt('kuecheKarussell');

  test('hebt das erste hervor, in dem mehr Kacheln stehen, als nebeneinander passen', () => {
    seite(karussell('alltag', 390) + karussell('trend', 900) + karussell('neu', 1200));
    expect(s().ziel().dataset.name).toBe('trend');
  });

  test('eines, das nur für eine andere Bildschirmbreite da ist, zählt nicht', () => {
    seite(`<div data-versteckt>${karussell('verborgen', 900)}</div>${karussell('neu', 1200)}`);
    expect(s().ziel().dataset.name).toBe('neu');
  });

  test('passt überall alles nebeneinander, gibt es nichts zu wischen', () => {
    seite(karussell('alltag', 390) + karussell('trend', 400));
    expect(s().ziel()).toBeNull();
  });

  test('getan ist der Schritt, wenn es sich von dort wegbewegt hat, wo es stand: nach links wie zurück nach rechts', () => {
    seite(karussell('trend', 900));
    const ziel = s().ziel();
    ziel.scrollLeft = 120;
    // Die Einführung sah es bei 0: Wer es jetzt erneut fragt, bekommt denselben Anfang
    expect(s().ziel()).toBe(ziel);
    expect(s().erledigt(ziel)).toBe(true);
    ziel.scrollLeft = 10;
    expect(s().erledigt(ziel)).toBe(false);
  });

  test('stand es beim Öffnen schon weiter rechts, zählt der Weg von dort', () => {
    seite(karussell('trend', 900));
    document.querySelector('[data-einfuehrung="karussell"]').scrollLeft = 200;
    const ziel = s().ziel();
    expect(s().erledigt(ziel)).toBe(false);
    ziel.scrollLeft = 150;
    expect(s().erledigt(ziel)).toBe(true);
  });

  test('ein Wisch nach links, und ein Tipp auf eine Kachel öffnet kein Rezept', () => {
    expect(s()).toMatchObject({ geste: 'wischen', richtung: 'links' });
  });
});

describe('untere Leiste', () => {
  const s = () => schritt('kuecheLeiste');
  const leiste = (sichtbar) => `<nav data-einfuehrung="leiste" data-visible="${sichtbar}"><button data-nav-key="recipes"><span>Kochbuch</span></button></nav>`;

  test('hebt die Leiste hervor, wenn sie zu sehen ist', () => {
    seite(leiste(true));
    expect(s().ziel()).toBe(document.querySelector('nav'));
    seite(leiste(false));
    expect(s().ziel()).toBeNull();
  });

  test('jeder Reiter zählt, der Rand der Leiste nicht; mit dem Tipp ist die Einführung zu Ende', () => {
    seite(leiste(true));
    expect(s().trifft(document.querySelector('span'))).toBe(true);
    expect(s().trifft(document.querySelector('nav'))).toBe(false);
    expect(s()).toMatchObject({ ereignis: 'click', verlaesst: true });
  });
});
