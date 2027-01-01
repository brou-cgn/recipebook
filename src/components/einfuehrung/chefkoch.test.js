import { schritteFuer } from './seiten';

const schritt = (text) => schritteFuer('chefkoch', { currentUser: {}, listen: [], menues: [] }).find((s) => s.text === text);
const seite = (html) => { document.body.innerHTML = html; };

const kochbuch = (offen, versteckt = '') => `
  <div data-einfuehrung="chefkoch-kochbuch" ${versteckt}>
    <h3><button aria-expanded="${offen}"> Mein Kochbuch </button></h3>
    <span>6 Rezepte</span>
  </div>`;
const PROFIL = '<div data-einfuehrung="chefkoch-profil"><h3><button>Chefkoch</button></h3><p>Anna Koch</p></div>';
const kachelZu = (stelle, titel, versteckt = '') => `
  <div data-einfuehrung="chefkoch-${stelle}" ${versteckt}>
    <h3><button> ${titel} </button></h3>
    <span>3 private Listen</span>
  </div>`;
const stelle = (name) => document.querySelector(`[data-einfuehrung="chefkoch-${name}"]:not([data-versteckt])`);
const kachel = () => document.querySelector('[data-einfuehrung="chefkoch-kochbuch"]:not([data-versteckt])');
const klappe = (offen) => kachel().querySelector('button').setAttribute('aria-expanded', String(offen));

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

test('fünf Schritte für alle: Zeitleiste öffnen, wieder schließen, zwei Kacheln, das Profil', () => {
  const texte = schritteFuer('chefkoch', { currentUser: {}, listen: [], menues: [] }).map((s) => s.text);
  expect(texte).toEqual(['chefkochZeitleiste', 'chefkochZu', 'chefkochKuechenstars', 'chefkochMiseEnPlace', 'chefkochProfil']);
});

describe('die Zeitleiste öffnen und wieder schließen', () => {
  test('erst die Kachel „Mein Kochbuch“, solange die Zeitleiste zu ist; getan, sobald sie offen ist', () => {
    seite(PROFIL + kochbuch(false));
    const s = schritt('chefkochZeitleiste');
    const ziel = s.ziel();
    expect(ziel).toBe(kachel());
    expect(s.name(ziel)).toBe('Mein Kochbuch');
    expect(s.erledigt(ziel)).toBe(false);
    expect(schritt('chefkochZu').ziel()).toBeNull();

    klappe(true);
    expect(s.erledigt(ziel)).toBe(true);
  });

  test('dann dieselbe Kachel noch einmal; getan, sobald die Zeitleiste wieder zu ist', () => {
    seite(PROFIL + kochbuch(true));
    const s = schritt('chefkochZu');
    const ziel = s.ziel();
    expect(ziel).toBe(kachel());
    expect(s.name(ziel)).toBe('Mein Kochbuch');
    expect(s.erledigt(ziel)).toBe(false);
    expect(schritt('chefkochZeitleiste').ziel()).toBeNull();

    klappe(false);
    expect(s.erledigt(ziel)).toBe(true);
  });

  test('ist die Zeitleiste offen, reicht der Rahmen bis zu ihrem ersten Eintrag; ist sie leer, bis zu ihrem Hinweis', () => {
    seite(`${PROFIL}${kochbuch(true)}<div class="kueche-zeitleiste"><div class="timeline-card">Linsensuppe</div><div class="timeline-card">Aglio e Olio</div></div>`);
    expect(schritt('chefkochZu').bis()).toBe(document.querySelector('.timeline-card'));
    expect(schritt('chefkochZeitleiste').bis).toBeUndefined();

    seite(`${PROFIL}${kochbuch(true)}<div class="kueche-zeitleiste"><p>Keine Rezepte vorhanden</p></div>`);
    expect(schritt('chefkochZu').bis()).toBe(document.querySelector('.kueche-zeitleiste'));
  });

  test('es zählt die Kachel, die auf der Seite steht', () => {
    seite(kochbuch(true, 'data-versteckt') + kochbuch(false));
    expect(schritt('chefkochZeitleiste').ziel()).toBe(kachel());
  });

  test('stehen die Kacheln nicht da (persönliche Daten, Netzwerk, Weinbegleitung), gibt es nichts zu zeigen', () => {
    seite('<h2>Persönliche Daten</h2>');
    expect(schritt('chefkochZeitleiste').ziel()).toBeNull();
    expect(schritt('chefkochZu').ziel()).toBeNull();
    expect(schritt('chefkochProfil').ziel()).toBeNull();
  });
});

describe('die Kacheln, die auf eine andere Seite führen', () => {
  test.each([
    ['chefkochKuechenstars', 'kuechenstars', 'Meine Küchenstars'],
    ['chefkochMiseEnPlace', 'mise-en-place', 'Meine Mise en Place'],
  ])('%s: Die Kachel steht im Rahmen, und der Tipp zählt nur', (text, name, titel) => {
    seite(PROFIL + kochbuch(false) + kachelZu(name, titel, 'data-versteckt') + kachelZu(name, titel));
    const s = schritt(text);
    const ziel = s.ziel();
    expect(ziel).toBe(stelle(name));
    expect(s.name(ziel)).toBe(titel);
    // Der echte Tipp führte mitten in der Einführung von der Seite weg (regeln.md R12)
    expect(s).toMatchObject({ ereignis: 'click', ohneWirkung: true });
    expect(s.verlaesst).toBeUndefined();
    expect(s.wenn).toBeUndefined();
  });

  test('stehen die Kacheln nicht da, gibt es nichts zu zeigen', () => {
    seite('<h2>Persönliche Daten</h2>');
    expect(schritt('chefkochKuechenstars').ziel()).toBeNull();
    expect(schritt('chefkochMiseEnPlace').ziel()).toBeNull();
  });
});

describe('„Mein Netzwerk“ hat eine eigene Folge (regeln.md R8)', () => {
  const netzwerk = (currentUser) => schritteFuer('chefkoch-netzwerk', { currentUser, listen: [], menues: [] });

  // Für wen die Folge ansteht, entscheidet folgen.js (folgen.test.js)
  test('ein Schritt an der Kachel; der Tipp zählt nur', () => {
    seite(PROFIL + kochbuch(false) + kachelZu('netzwerk', 'Mein Netzwerk'));
    const [s, ...weitere] = netzwerk({ follow: true });
    expect(weitere).toEqual([]);
    expect(s.text).toBe('chefkochNetzwerk');
    const ziel = s.ziel();
    expect(ziel).toBe(stelle('netzwerk'));
    expect(s.name(ziel)).toBe('Mein Netzwerk');
    expect(s).toMatchObject({ ereignis: 'click', ohneWirkung: true });
  });

  test('steht die Kachel nicht da, gibt es nichts zu zeigen', () => {
    seite(PROFIL + kochbuch(false));
    expect(netzwerk({ follow: true })[0].ziel()).toBeNull();
  });

  test('die Folge der Seite selbst zeigt die Kachel nicht', () => {
    const texte = schritteFuer('chefkoch', { currentUser: { follow: true }, listen: [], menues: [] }).map((s) => s.text);
    expect(texte).not.toContain('chefkochNetzwerk');
  });
});

test('das Profil: Der Tipp öffnet die persönlichen Daten und beendet die Einführung', () => {
  seite(PROFIL + kochbuch(false));
  const s = schritt('chefkochProfil');
  expect(s.ziel()).toBe(document.querySelector('[data-einfuehrung="chefkoch-profil"]'));
  expect(s).toMatchObject({ ereignis: 'click', verlaesst: true });
});
