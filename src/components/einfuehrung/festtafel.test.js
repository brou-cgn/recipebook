import { schritteFuer } from './seiten';

const MIT_MENUE = { currentUser: { role: 'edit' }, listen: [], menues: [{ id: 'm1' }] };
const OHNE_MENUE = { ...MIT_MENUE, menues: [] };
const schritt = (text, kontext = MIT_MENUE) => schritteFuer('festtafel', kontext).find((s) => s.text === text);
const seite = (html) => { document.body.innerHTML = html; };

const favoriten = (gewaehlt = 'nein', versteckt = '') => (
  `<button data-einfuehrung="festtafel-favoriten" data-gewaehlt="${gewaehlt}" ${versteckt}></button>`
);
const KACHELN = '<div data-einfuehrung="festtafel-menue">Sonntagsessen</div><div data-einfuehrung="festtafel-menue">Wildabend</div>';
const NEU = '<button data-einfuehrung="festtafel-neu"></button>';
const knopf = () => document.querySelector('[data-einfuehrung="festtafel-favoriten"]:not([data-versteckt])');

beforeEach(() => {
  // jsdom kennt keine Maße: Was `data-versteckt` trägt, steht nicht auf der Seite
  jest.spyOn(Element.prototype, 'getClientRects').mockImplementation(function rechtecke() {
    return this.closest('[data-versteckt]') ? [] : [{}];
  });
});

afterEach(() => {
  jest.restoreAllMocks();
  document.body.innerHTML = '';
});

describe('welche Schritte es für jemanden gibt', () => {
  const texte = (kontext) => schritteFuer('festtafel', kontext).map((s) => s.text);

  test('mit Menüs: nur die Favoriten, wieder alle, der Knopf für ein neues, ein Menü öffnen', () => {
    expect(texte(MIT_MENUE)).toEqual(['festtafelFavoriten', 'festtafelAlle', 'festtafelNeuesMenue', 'festtafelMenue']);
  });

  test.each(['read', 'comment'])('wer kein Menü anlegen darf (%s), hat den Knopf nicht und bekommt den Schritt nicht', (role) => {
    expect(texte({ ...MIT_MENUE, currentUser: { role } })).toEqual(['festtafelFavoriten', 'festtafelAlle', 'festtafelMenue']);
  });

  test('auf der leeren Festtafel bleibt ein Schritt: das erste Menü anlegen', () => {
    expect(texte(OHNE_MENUE)).toEqual(['festtafelNeu']);
  });
});

describe('nur die Favoriten und wieder alle', () => {
  test('erst der Knopf, solange alle Menüs dastehen; getan, sobald nur die Favoriten dastehen', () => {
    seite(favoriten('nein') + KACHELN);
    const s = schritt('festtafelFavoriten');
    const ziel = s.ziel();
    expect(ziel).toBe(knopf());
    expect(s.erledigt(ziel)).toBe(false);
    expect(schritt('festtafelAlle').ziel()).toBeNull();

    ziel.dataset.gewaehlt = 'ja';
    expect(s.erledigt(ziel)).toBe(true);
  });

  test('dann derselbe Knopf noch einmal; getan, sobald wieder alle dastehen', () => {
    seite(favoriten('ja'));
    const s = schritt('festtafelAlle');
    const ziel = s.ziel();
    expect(ziel).toBe(knopf());
    expect(s.erledigt(ziel)).toBe(false);
    expect(schritt('festtafelFavoriten').ziel()).toBeNull();

    ziel.dataset.gewaehlt = 'nein';
    expect(s.erledigt(ziel)).toBe(true);
  });

  test('es zählt der Knopf, der auf der Seite steht', () => {
    seite(favoriten('ja', 'data-versteckt') + favoriten('nein'));
    expect(schritt('festtafelFavoriten').ziel()).toBe(knopf());
  });
});

test('ein neues Menü: der runde Knopf; der Tipp zählt nur, das Formular öffnet er nicht', () => {
  seite(favoriten() + KACHELN + NEU);
  const s = schritt('festtafelNeuesMenue');
  expect(s.ziel()).toBe(document.querySelector('[data-einfuehrung="festtafel-neu"]'));
  expect(s).toMatchObject({ ereignis: 'click', ohneWirkung: true });
});

describe('ein Menü öffnen', () => {
  test('die erste Kachel; der Tipp öffnet das Menü und beendet die Einführung', () => {
    seite(favoriten() + KACHELN);
    const s = schritt('festtafelMenue');
    expect(s.ziel()).toHaveTextContent('Sonntagsessen');
    expect(s).toMatchObject({ ereignis: 'click', verlaesst: true });
  });

  test('ohne Kachel gibt es nichts zu öffnen', () => {
    seite(favoriten());
    expect(schritt('festtafelMenue').ziel()).toBeNull();
  });
});

describe('das erste Menü anlegen', () => {
  test('der Knopf für ein neues Menü; der Tipp öffnet das Formular und beendet die Einführung', () => {
    seite(favoriten() + NEU);
    const s = schritt('festtafelNeu', OHNE_MENUE);
    expect(s.ziel()).toBe(document.querySelector('[data-einfuehrung="festtafel-neu"]'));
    expect(s).toMatchObject({ ereignis: 'click', verlaesst: true });
  });

  test('wer keins anlegen darf, hat den Knopf nicht: Die Einführung kommt, wenn es ein Menü gibt', () => {
    seite(favoriten());
    expect(schritt('festtafelNeu', OHNE_MENUE).ziel()).toBeNull();
  });
});
