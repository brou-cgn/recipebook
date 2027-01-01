import { schritteFuer } from './seiten';
import { GEUEBT } from './uebung';

const MIT_AUSWAHL = { currentUser: { tagesmenuTestmode: true }, listen: [] };
const schritte = (kontext = MIT_AUSWAHL) => schritteFuer('atelier', kontext);
const schritt = (text) => schritte().find((s) => s.text === text);
const seite = (html) => { document.body.innerHTML = html; };

const stapel = ({ karte = true } = {}) => `
  <div data-einfuehrung="stapel">
    <div data-einfuehrung="stapel-karte"></div>
    ${karte ? '<div class="tagesmenu-card tagesmenu-card-top">Linsensuppe</div>' : ''}
  </div>`;
const knopf = (stelle, name) => `<button data-einfuehrung="${stelle}" aria-label="${name}"><img alt="${name}"></button>`;
const AUSWAHL = knopf('atelier-auswahl', 'Meine Auswahl');
const TAGESMENUE = knopf('atelier-tagesmenue', 'Zum Tagesmenü');
const FILTER = knopf('atelier-filter', 'Filter öffnen');
const OFFEN = '<div data-einfuehrung="atelier-auswahl-offen"></div>';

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
  const texte = (kontext) => schritte(kontext).map((s) => s.text);

  const WISCHE = ['atelierParken', 'atelierArchivieren', 'atelierKochen'];

  test('drei Wische, je Richtung einer, „Zum Tagesmenü“, „Meine Auswahl“ öffnen und schließen, Filter', () => {
    expect(texte(MIT_AUSWAHL)).toEqual([...WISCHE, 'atelierTagesmenue', 'atelierAuswahl', 'atelierZurueck', 'atelierFilter']);
  });

  test('ohne die Funktion „Testmodus Tagesmenü“ gibt es „Meine Auswahl“ nicht', () => {
    expect(texte({ ...MIT_AUSWAHL, currentUser: { tagesmenuTestmode: false } })).toEqual([...WISCHE, 'atelierTagesmenue', 'atelierFilter']);
  });
});

describe('Karte wischen: drei Übungen (Ablaufplan 9)', () => {
  const WISCHE = [['atelierParken', 'rechts'], ['atelierArchivieren', 'links'], ['atelierKochen', 'hoch']];

  test.each(WISCHE)('%s: der Platz der obersten Karte, die Berührung gehört dem Stapel, der Punkt zeigt nach %s', (text, richtung) => {
    seite(stapel());
    const s = schritt(text);
    const ziel = s.ziel();
    expect(ziel).toBe(document.querySelector('[data-einfuehrung="stapel-karte"]'));
    expect(s.bedienbar(ziel)).toBe(document.querySelector('[data-einfuehrung="stapel"]'));
    expect(s).toMatchObject({ geste: 'wischen', richtung });
  });

  test.each(WISCHE)('%s ist eine Übung: Die Seite speichert nichts und meldet den Wisch', (text) => {
    expect(schritt(text)).toMatchObject({ uebung: true, ereignis: GEUEBT });
  });

  test.each(WISCHE)('%s: Es zählt nur der Wisch nach %s', (text, richtung) => {
    const s = schritt(text);
    ['rechts', 'links', 'hoch'].forEach((gewischt) => {
      expect(s.trifft(document.body, { detail: gewischt })).toBe(gewischt === richtung);
    });
  });

  test('ohne Karte gibt es nichts zu wischen', () => {
    WISCHE.forEach(([text]) => {
      seite(stapel({ karte: false }));
      expect(schritt(text).ziel()).toBeNull();
      seite('');
      expect(schritt(text).ziel()).toBeNull();
    });
  });

  test('fehlt die Karte schon im ersten Schritt, warten die beiden nächsten nicht lange auf sie', () => {
    expect(schritt('atelierParken').geduld).toBeUndefined();
    expect(schritt('atelierArchivieren').geduld).toBeLessThan(1000);
    expect(schritt('atelierKochen').geduld).toBeLessThan(1000);
  });
});

describe('„Zum Tagesmenü“: Die Seite zeigt den Knopf für den Schritt, auch ohne Kandidaten (Ablaufplan 11, regeln.md R14)', () => {
  const s = () => schritt('atelierTagesmenue');

  test('der Schritt fragt die Seite nach dem Knopf und findet ihn dann wie jeden anderen', () => {
    expect(s().nachbau).toBe('atelier-tagesmenue');
    seite(stapel());
    expect(s().ziel()).toBeNull();
    seite(stapel() + TAGESMENUE);
    expect(s().ziel()).toBe(document.querySelector('[data-einfuehrung="atelier-tagesmenue"]'));
  });

  test('der Tipp zählt nur: Das Tagesmenü öffnet sich nicht, auch nicht am echten Knopf', () => {
    expect(s()).toMatchObject({ ereignis: 'click', ohneWirkung: true });
    expect(s().erledigt).toBeUndefined();
    expect(s().verlaesst).toBeUndefined();
  });

  test('steht kein Stapel da, zeigt die Seite den Knopf nicht: Der Schritt wartet nicht lange', () => {
    expect(s().geduld).toBeLessThan(1000);
  });
});

describe('„Meine Auswahl“', () => {
  test('öffnen: der runde Knopf, bis die Auswahl dasteht; im Satz steht sein Name', () => {
    const s = schritt('atelierAuswahl');
    seite(stapel() + AUSWAHL);
    const ziel = s.ziel();
    expect(s.name(ziel)).toBe('Meine Auswahl');
    expect(s.erledigt(ziel)).toBe(false);
    seite(OFFEN + AUSWAHL);
    expect(s.erledigt(ziel)).toBe(true);
  });

  test('steht die Auswahl schon offen, entfällt das Öffnen', () => {
    seite(OFFEN + AUSWAHL);
    expect(schritt('atelierAuswahl').ziel()).toBeNull();
  });

  test('schließen: derselbe Knopf, bis der Stapel wieder dasteht', () => {
    const s = schritt('atelierZurueck');
    seite(stapel() + AUSWAHL);
    expect(s.ziel()).toBeNull();
    seite(OFFEN + AUSWAHL);
    const ziel = s.ziel();
    expect(ziel).toBe(document.querySelector('[data-einfuehrung="atelier-auswahl"]'));
    expect(s.erledigt(ziel)).toBe(false);
    seite(stapel() + AUSWAHL);
    expect(s.erledigt(ziel)).toBe(true);
  });
});

describe('Filter', () => {
  const s = () => schritt('atelierFilter');

  test('der runde Knopf; der Tipp öffnet den Filter und beendet die Einführung', () => {
    seite(stapel() + FILTER);
    expect(s().ziel()).toBe(document.querySelector('[data-einfuehrung="atelier-filter"]'));
    expect(s()).toMatchObject({ ereignis: 'click', verlaesst: true });
  });

  test('ohne Rezepte im Atelier erklärt die Einführung nicht allein den Filter: Sie kommt wieder, wenn ein Stapel da ist', () => {
    seite(FILTER);
    expect(s().ziel()).toBeNull();
  });

  test('ist der Stapel zu Ende, stehen die Knöpfe noch da', () => {
    seite(AUSWAHL + FILTER);
    expect(s().ziel()).not.toBeNull();
  });
});
