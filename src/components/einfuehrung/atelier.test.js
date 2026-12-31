import { schritteFuer } from './seiten';

const MIT_AUSWAHL = { currentUser: { tagesmenuTestmode: true }, listen: [] };
const schritte = (kontext = MIT_AUSWAHL) => schritteFuer('atelier', kontext);
const schritt = (text) => schritte().find((s) => s.text === text);
const seite = (html) => { document.body.innerHTML = html; };

const stapel = ({ karte = true, gestimmt = 0 } = {}) => `
  <div data-einfuehrung="stapel" data-gestimmt="${gestimmt}">
    <div data-einfuehrung="stapel-karte"></div>
    ${karte ? '<div class="tagesmenu-card tagesmenu-card-top">Linsensuppe</div>' : ''}
  </div>`;
const knopf = (stelle, name) => `<button data-einfuehrung="${stelle}" aria-label="${name}"><img alt="${name}"></button>`;
const AUSWAHL = knopf('atelier-auswahl', 'Meine Auswahl');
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

  test('Karte wischen, „Meine Auswahl“ öffnen und schließen, Filter', () => {
    expect(texte(MIT_AUSWAHL)).toEqual(['atelierStapel', 'atelierAuswahl', 'atelierZurueck', 'atelierFilter']);
  });

  test('ohne die Funktion „Testmodus Tagesmenü“ gibt es „Meine Auswahl“ nicht', () => {
    expect(texte({ ...MIT_AUSWAHL, currentUser: { tagesmenuTestmode: false } })).toEqual(['atelierStapel', 'atelierFilter']);
  });
});

describe('Karte wischen', () => {
  const s = () => schritt('atelierStapel');

  test('hervorgehoben ist der Platz der obersten Karte, die Berührung gehört dem Stapel', () => {
    seite(stapel());
    const ziel = s().ziel();
    expect(ziel).toBe(document.querySelector('[data-einfuehrung="stapel-karte"]'));
    expect(s().bedienbar(ziel)).toBe(document.querySelector('[data-einfuehrung="stapel"]'));
    expect(s().geste).toBe('wischen');
  });

  test('ohne Karte gibt es nichts zu wischen', () => {
    seite(stapel({ karte: false }));
    expect(s().ziel()).toBeNull();
    seite('');
    expect(s().ziel()).toBeNull();
  });

  test('getan ist der Schritt, sobald im Stapel abgestimmt wurde', () => {
    seite(stapel());
    const ziel = s().ziel();
    expect(s().erledigt(ziel)).toBe(false);
    ziel.parentElement.dataset.gestimmt = '1';
    // Die oberste Karte ist jetzt eine andere, der Platz derselbe
    expect(s().ziel()).toBe(ziel);
    expect(s().erledigt(ziel)).toBe(true);
  });

  test('wer vor der Einführung schon gewischt hat, muss es in ihr noch einmal tun', () => {
    seite(stapel({ gestimmt: 3 }));
    const ziel = s().ziel();
    expect(s().erledigt(ziel)).toBe(false);
    ziel.parentElement.dataset.gestimmt = '4';
    expect(s().erledigt(ziel)).toBe(true);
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
