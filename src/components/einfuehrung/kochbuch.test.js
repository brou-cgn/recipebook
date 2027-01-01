import { schritteFuer } from './seiten';
import { GEUEBT } from './uebung';

const kochbuchSchritte = (kontext) => schritteFuer('kochbuch', kontext);

const ALLES = { currentUser: { role: 'edit', sortCarousel: true }, listen: [{ id: 'familie' }] };
const schritt = (text, kontext = ALLES) => kochbuchSchritte(kontext).find((s) => s.text === text);
const seite = (html) => { document.body.innerHTML = html; };
const pillen = (...eintraege) => eintraege
  .map(([id, gewaehlt, leer]) => `<button data-sortierung="${id}" aria-selected="${gewaehlt}"${leer ? ' data-leer=""' : ''}>${id}</button>`).join('');

beforeEach(() => {
  // jsdom kennt keine Maße: Was `data-versteckt` trägt, steht nicht auf der Seite; wo etwas steht, sagen `data-oben` und `data-unten`
  jest.spyOn(Element.prototype, 'getClientRects').mockImplementation(function rechtecke() {
    return this.closest('[data-versteckt]') ? [] : [{}];
  });
  jest.spyOn(Element.prototype, 'getBoundingClientRect').mockImplementation(function miss() {
    const top = Number(this.dataset.oben || 0);
    const bottom = Number(this.dataset.unten || 0);
    return { top, bottom, left: 0, right: 0, width: 0, height: bottom - top };
  });
});

afterEach(() => {
  jest.restoreAllMocks();
  document.body.innerHTML = '';
});

describe('welche Schritte es für jemanden gibt', () => {
  const SUCHE = ['kochbuchSuche', 'kochbuchFilter', 'kochbuchSucheZu', 'kochbuchFilterLoesen'];
  const texte = (kontext) => kochbuchSchritte(kontext).map((s) => s.text);

  test('alle acht in der Reihenfolge, die der Eigentümer freigegeben hat', () => {
    expect(texte(ALLES)).toEqual([
      'kochbuchSortieren', 'kochbuchWischen', 'kochbuchListe', 'kochbuchNeuesRezept', ...SUCHE,
    ]);
  });

  test('ohne die Funktion „Sortier-Karussell“ für die Rolle fehlt das Sortieren', () => {
    expect(texte({ ...ALLES, currentUser: { role: 'edit', sortCarousel: false } })).toEqual([
      'kochbuchWischen', 'kochbuchListe', 'kochbuchNeuesRezept', ...SUCHE,
    ]);
  });

  test('ohne eigene Liste gibt es unter der Kachel nichts aufzudecken', () => {
    expect(texte({ ...ALLES, listen: [] })).toEqual(['kochbuchSortieren', 'kochbuchNeuesRezept', ...SUCHE]);
  });

  test.each(['read', 'comment'])('wer kein Rezept anlegen darf (%s), hat den Knopf nicht und bekommt den Schritt nicht', (role) => {
    expect(texte({ ...ALLES, currentUser: { role, sortCarousel: true } })).not.toContain('kochbuchNeuesRezept');
  });
});

describe('Sortieren', () => {
  const ziel = () => schritt('kochbuchSortieren').ziel()?.dataset.sortierung;

  test('hebt „Neue Rezepte“ hervor', () => {
    seite(pillen(['alphabetical', true], ['trending', false], ['newest', false], ['rating', false]));
    expect(ziel()).toBe('newest');
  });

  test('kam zuletzt kein Rezept dazu, „Nach Bewertung“: Dort stehen immer alle Rezepte', () => {
    seite(pillen(['alphabetical', true], ['trending', false], ['newest', false, true], ['rating', false]));
    expect(ziel()).toBe('rating');
  });

  test('ist das Kochbuch schon nach „Neue Rezepte“ sortiert, eine andere Sortierung', () => {
    seite(pillen(['alphabetical', false], ['newest', true], ['rating', false]));
    expect(ziel()).toBe('rating');
    seite(pillen(['alphabetical', false], ['newest', false, true], ['rating', true]));
    expect(ziel()).toBe('alphabetical');
  });

  test('erledigt, sobald die Pille gewählt ist', () => {
    seite(pillen(['newest', false]));
    const { erledigt } = schritt('kochbuchSortieren');
    const pille = document.querySelector('[data-sortierung]');
    expect(erledigt(pille)).toBe(false);
    pille.setAttribute('aria-selected', 'true');
    expect(erledigt(pille)).toBe(true);
  });

  test('eine Leiste, die nur für eine andere Bildschirmbreite da ist, zählt nicht', () => {
    seite(`<div data-versteckt>${pillen(['newest', false])}</div>`);
    expect(ziel()).toBeUndefined();
  });
});

describe('Kachel wischen', () => {
  const ziel = () => schritt('kochbuchWischen').ziel()?.id;

  test('die erste Kachel, die ganz im Bild steht, unter der Kopfzeile', () => {
    seite(`
      <header data-scrollbalken-leiste="oben" data-oben="0" data-unten="60"></header>
      <div id="angeschnitten" data-einfuehrung="kachel" data-oben="20" data-unten="300"></div>
      <div id="ganz" data-einfuehrung="kachel" data-oben="320" data-unten="600"></div>
      <div id="weiter-unten" data-einfuehrung="kachel" data-oben="620" data-unten="900"></div>
    `);
    expect(ziel()).toBe('ganz');
  });

  test('steht keine ganz im Bild, die erste: Die Einführung holt sie dorthin', () => {
    seite(`
      <div id="erste" data-einfuehrung="kachel" data-oben="500" data-unten="900"></div>
      <div id="zweite" data-einfuehrung="kachel" data-oben="920" data-unten="1300"></div>
    `);
    expect(ziel()).toBe('erste');
  });

  test('Kacheln ohne die Markierung zählen nicht (privates Rezept, Rezept in einer eigenen Liste)', () => {
    seite('<div id="privat" class="recipe-card-swipe-wrapper" data-oben="100" data-unten="300"></div>');
    expect(ziel()).toBeUndefined();
  });

  test('ein Schritt zum Wischen, erledigt, sobald das Symbol unter der Kachel freiliegt', () => {
    seite('<div id="kachel" data-einfuehrung="kachel" data-oben="100" data-unten="300"></div>');
    const { geste, erledigt } = schritt('kochbuchWischen');
    const kachel = document.getElementById('kachel');
    expect(geste).toBe('wischen');
    expect(erledigt(kachel)).toBe(false);
    kachel.setAttribute('data-aufgedeckt', '');
    expect(erledigt(kachel)).toBe(true);
  });
});

describe('Liste wählen', () => {
  const html = (aufgedeckt) => `
    <div data-einfuehrung="kachel"${aufgedeckt ? ' data-aufgedeckt=""' : ''}>
      <div class="recipe-card-list-reveal-button">
        <span class="recipe-card-list-reveal-icon"></span>
        <select class="recipe-card-list-reveal-select"><option value="">Zu Liste hinzufügen…</option></select>
      </div>
    </div>`;

  test('hebt das Symbol der aufgedeckten Kachel hervor; bedient wird die Auswahl, die darüber liegt', () => {
    seite(html(true));
    const { ziel, bedienbar } = schritt('kochbuchListe');
    expect(ziel()).toHaveClass('recipe-card-list-reveal-icon');
    expect(bedienbar(ziel())).toContainElement(document.querySelector('select'));
  });

  test('die Wahl ist eine Übung (Ablaufplan 10): Der Schritt wartet auf die Meldung der Kachel, nicht auf die Wahl selbst', () => {
    // Auf `change` zu warten hieße: Der Schritt ginge auch weiter, wenn die Kachel das Rezept wirklich in die Liste gelegt hätte
    expect(schritt('kochbuchListe')).toMatchObject({ uebung: true, ereignis: GEUEBT });
    expect(schritt('kochbuchListe').trifft).toBeUndefined();
  });

  test('ohne aufgedeckte Kachel gibt es die Stelle nicht', () => {
    seite(html(false));
    expect(schritt('kochbuchListe').ziel()).toBeNull();
  });
});

describe('Neues Rezept', () => {
  test('hebt den runden Knopf hervor; der Tipp zählt nur, das Formular öffnet er nicht', () => {
    seite('<button data-einfuehrung="suche"></button><button data-einfuehrung="neues-rezept"></button>');
    const s = schritt('kochbuchNeuesRezept');
    expect(s.ziel()).toBe(document.querySelector('[data-einfuehrung="neues-rezept"]'));
    expect(s).toMatchObject({ ereignis: 'click', ohneWirkung: true });
  });
});

describe('Suche', () => {
  test('hebt den Such-Knopf hervor; erledigt, sobald die Suche offen ist', () => {
    seite('<button data-einfuehrung="suche"></button>');
    const { ziel, erledigt } = schritt('kochbuchSuche');
    expect(ziel()).toBe(document.querySelector('button'));
    expect(erledigt()).toBe(false);
    document.body.insertAdjacentHTML('beforeend', '<div class="mobile-search-overlay"></div>');
    expect(erledigt()).toBe(true);
  });
});

describe('Filter', () => {
  const suche = (inhalt) => seite(`<div class="mobile-search-overlay" aria-modal="true">${inhalt}</div>`);
  const kulinarik = (name, gewaehlt = false) => `<button class="mobile-search-cuisine-pill" data-kulinarik="${name}" aria-pressed="${gewaehlt}">${name}</button>`;
  const kategorie = (name) => `<button class="mobile-search-cuisine-pill" data-speisekategorie="${name}" aria-pressed="false">${name}</button>`;
  const andere = (name) => `<button class="mobile-search-cuisine-pill" aria-pressed="false">${name}</button>`;
  const ziel = () => schritt('kochbuchFilter').ziel()?.textContent;

  test('hebt „Italienische Küche“ hervor, das Beispiel des Eigentümers', () => {
    suche(kategorie('Vorspeisen') + kulinarik('Deutsche Küche') + kulinarik('Italienische Küche'));
    expect(ziel()).toBe('Italienische Küche');
  });

  test('gibt es sie nicht oder ist sie schon gewählt, die erste freie Kulinarik', () => {
    suche(kulinarik('Deutsche Küche') + kulinarik('Thailändische Küche'));
    expect(ziel()).toBe('Deutsche Küche');
    suche(kulinarik('Italienische Küche', true) + kulinarik('Thailändische Küche'));
    expect(ziel()).toBe('Thailändische Küche');
  });

  test('ohne Kulinarik eine Speisekategorie, aber nie ein Autor oder eine Liste: Eine Liste öffnete eine andere Ansicht', () => {
    suche(andere('Marc') + andere('Familienrezepte') + kategorie('Hauptspeisen'));
    expect(ziel()).toBe('Hauptspeisen');
    suche(andere('Marc') + andere('Familienrezepte'));
    expect(schritt('kochbuchFilter').ziel()).toBeNull();
  });

  test('gehört zum Fenster der Suche; erledigt, sobald der Filter gesetzt ist', () => {
    suche(kulinarik('Italienische Küche'));
    const { fenster, erledigt } = schritt('kochbuchFilter');
    const pille = document.querySelector('[data-kulinarik]');
    expect(document.querySelector('.mobile-search-overlay').matches(fenster)).toBe(true);
    expect(erledigt(pille)).toBe(false);
    pille.setAttribute('aria-pressed', 'true');
    expect(erledigt(pille)).toBe(true);
  });
});

describe('Suche schließen', () => {
  const suche = (gewaehlt, hoehe = 240) => seite(`<div class="mobile-search-overlay" aria-modal="true">
    <div data-einfuehrung="suche-daneben" data-oben="0" data-unten="${hoehe}"></div>
    <button data-kulinarik="Italienische Küche" aria-pressed="${gewaehlt}"></button>
  </div>`);

  test('hebt die freie Fläche über der Suche hervor; der Tipp dort schließt sie', () => {
    suche(true);
    const s = schritt('kochbuchSucheZu');
    expect(s.ziel()).toBe(document.querySelector('[data-einfuehrung="suche-daneben"]'));
    expect(document.querySelector('.mobile-search-overlay').matches(s.fenster)).toBe(true);
    expect(s.ereignis).toBe('click');
  });

  test('ohne gesetzten Filter entfällt sie: Der Satz sagt, dass er bleibt', () => {
    suche(false);
    expect(schritt('kochbuchSucheZu').ziel()).toBeNull();
  });

  test('ebenso, wenn die Tastatur über der Suche kaum etwas frei lässt', () => {
    suche(true, 30);
    expect(schritt('kochbuchSucheZu').ziel()).toBeNull();
  });
});

describe('Filter lösen', () => {
  test('hebt den Such-Knopf hervor, solange ein Filter gilt; langes Drücken, erledigt, sobald keiner mehr gilt', () => {
    seite('<button data-einfuehrung="suche" class="filter-button has-active-filters"></button>');
    const { ziel, geste, erledigt } = schritt('kochbuchFilterLoesen');
    const knopf = document.querySelector('button');
    expect(geste).toBe('halten');
    expect(ziel()).toBe(knopf);
    expect(erledigt(knopf)).toBe(false);
    knopf.classList.remove('has-active-filters');
    expect(erledigt(knopf)).toBe(true);
    expect(ziel()).toBeNull();
  });
});
