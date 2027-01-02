import { istBereit, schritteFuer } from './seiten';
import { GEUEBT } from './uebung';
import einfuehrungTexte from '../../i18n/texte/einfuehrung';

const schritte = () => schritteFuer('tagesmenue', { currentUser: {}, listen: [], menues: [] });
const texte = () => schritte().map((s) => s.text);
const schritt = (text) => schritte().find((s) => s.text === text);
const seite = (...teile) => { document.body.innerHTML = teile.join(''); };

const kachel = (name, { auswahl = true } = {}) => `
  <div class="tagesmenu-results-tile" data-name="${name}">
    ${auswahl ? '<div class="tagesmenu-kachel-menu-wrapper"><select class="tagesmenu-kachel-context-select"></select></div>' : ''}
    <p class="tagesmenu-results-tile-name">${name}</p>
  </div>`;
/** Die Kacheln der gemeinsamen Kandidaten, wie das Kochatelier sie zeigt (kochatelier/Kachelgruppe.js) */
const tagesmenue = (...kacheln) => `
  <div class="tagesmenu-results-group tagesmenu-results-group--gemeinsame-kandidaten">
    <div class="tagesmenu-results-tiles">${kacheln.join('')}</div>
  </div>`;
const knopf = (stelle, name) => `<button data-einfuehrung="${stelle}" aria-label="${name}"><img alt="${name}"></button>`;
const ZURUECK = knopf('atelier-zurueck', 'Zurück zum Swipestapel');
const FILTER = knopf('atelier-filter', 'Filter öffnen');

const kachelNamens = (name) => document.querySelector(`[data-name="${name}"]`);
const gitter = () => document.querySelector('.tagesmenu-results-tiles');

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

describe('wann die Einführung beginnen kann', () => {
  test('sobald die Kacheln der gemeinsamen Kandidaten dastehen', () => {
    seite(FILTER);
    expect(istBereit('tagesmenue')).toBe(false);
    seite(tagesmenue(kachel('Linsensuppe')), FILTER);
    expect(istBereit('tagesmenue')).toBe(true);
  });

  test('nicht, solange der Filter darüberliegt: Mit ihm endet die Einführung auch', () => {
    seite(tagesmenue(kachel('Linsensuppe')), FILTER, '<div class="tagesmenu-filter-overlay" role="dialog"></div>');
    expect(istBereit('tagesmenue')).toBe(false);
  });

  test('die Kacheln der eigenen Auswahl (mit Überschrift) sind nicht das Tagesmenü', () => {
    seite(`<div class="tagesmenu-results-group"><div class="tagesmenu-results-tiles">${kachel('Linsensuppe')}</div></div>`);
    expect(istBereit('tagesmenue')).toBe(false);
  });
});

describe('welche Schritte es gibt: Was die Seite nicht hat, entfällt (Ablaufplan 15)', () => {
  test('alle vier Stellen: Kacheln, Auswahl an der Kachel, „Zurück zum Swipestapel“, Filter', () => {
    seite(tagesmenue(kachel('Linsensuppe'), kachel('Thai-Curry')), ZURUECK, FILTER);
    expect(texte()).toEqual(['tagesmenueKacheln', 'tagesmenueWieWarEs', 'tagesmenueZurueck', 'tagesmenueFilter']);
  });

  test('liegt jedes Rezept schon in der Zielliste, hat keine Kachel die Auswahl', () => {
    seite(tagesmenue(kachel('Linsensuppe', { auswahl: false })), ZURUECK, FILTER);
    expect(texte()).toEqual(['tagesmenueKacheln', 'tagesmenueZurueck', 'tagesmenueFilter']);
  });

  test('am Ende des Stapels fehlt „Zurück zum Swipestapel“', () => {
    seite(tagesmenue(kachel('Linsensuppe')), FILTER);
    expect(texte()).toEqual(['tagesmenueKacheln', 'tagesmenueWieWarEs', 'tagesmenueFilter']);
  });

  test('ohne Filter sagt „Zurück zum Swipestapel“ das Ende an', () => {
    seite(tagesmenue(kachel('Linsensuppe')), ZURUECK);
    expect(texte()).toEqual(['tagesmenueKacheln', 'tagesmenueWieWarEs', 'tagesmenueZurueckEnde']);
  });

  test('ohne runde Knöpfe (Stapel zu Ende, nichts zu filtern) sagt die Auswahl das Ende an', () => {
    seite(tagesmenue(kachel('Linsensuppe')));
    expect(texte()).toEqual(['tagesmenueKacheln', 'tagesmenueWieWarEsEnde']);
  });

  test('stehen nur Kacheln ohne Auswahl da, sagt ihr Schritt das Ende an', () => {
    seite(tagesmenue(kachel('Linsensuppe', { auswahl: false })));
    expect(texte()).toEqual(['tagesmenueKachelnEnde']);
  });

  test('ein Knopf, der nur für eine andere Bildschirmbreite da ist, zählt nicht', () => {
    seite(tagesmenue(kachel('Linsensuppe')), `<div data-versteckt>${ZURUECK}${FILTER}</div>`);
    expect(texte()).toEqual(['tagesmenueKacheln', 'tagesmenueWieWarEsEnde']);
  });

  const SEITEN = [
    ['alle Stellen', [tagesmenue(kachel('a')), ZURUECK, FILTER]],
    ['ohne Filter', [tagesmenue(kachel('a')), ZURUECK]],
    ['ohne runde Knöpfe', [tagesmenue(kachel('a'))]],
    ['nur Kacheln ohne Auswahl', [tagesmenue(kachel('a', { auswahl: false }))]],
  ];

  test.each(SEITEN)('%s: Nur der letzte Satz endet mit „Viel Spaß!“, und nur, wenn sein Tipp nichts öffnet (regeln.md R12 und R16)', (_name, teile) => {
    seite(...teile);
    const alle = schritte();
    alle.forEach((s, i) => {
      const satz = einfuehrungTexte.de[s.text];
      const letzter = i === alle.length - 1;
      // Der Tipp auf den Filter öffnet ihn: Dort endet die Einführung ohne „Viel Spaß!“
      expect(satz.endsWith('Viel Spaß!')).toBe(letzter && !s.verlaesst);
    });
  });

  test('„Jetzt nur zum Üben.“ steht einmal: am Schritt der Auswahl, nicht an den Kacheln (regeln.md R16)', () => {
    seite(tagesmenue(kachel('a')), ZURUECK, FILTER);
    const mitHinweis = schritte().filter((s) => einfuehrungTexte.de[s.text].includes('Jetzt nur zum Üben.')).map((s) => s.text);
    expect(mitHinweis).toEqual(['tagesmenueWieWarEs']);
  });
});

describe('die Kacheln: Der Tipp zählt nur', () => {
  /** jsdom kennt keine Maße: die Reihen des Gitters, in denen die Kacheln stehen */
  const inReihen = (jeReihe) => [...gitter().children].forEach((k, i) => {
    Object.defineProperty(k, 'offsetTop', { configurable: true, value: Math.floor(i / jeReihe) * 180 });
  });

  test('der Rahmen reicht um alle Kacheln, jede nimmt den Tipp: auch wenn die letzte allein in ihrer Reihe steht', () => {
    seite(tagesmenue(kachel('Linsensuppe'), kachel('Thai-Curry'), kachel('Apfelkuchen')), FILTER);
    inReihen(2);
    const s = schritt('tagesmenueKacheln');
    const ziel = s.ziel();
    expect(ziel).toBe(kachelNamens('Linsensuppe'));
    // Bis zur letzten Kachel reichte er nur über die linke Spalte
    expect(s.bis(ziel)).toBe(gitter());
    expect(s.bedienbar(ziel)).toBe(gitter());
  });

  test('bei mehr als zwei Reihen reicht er um die ersten zwei: Darunter hat der Satz Platz', () => {
    seite(tagesmenue(...['a', 'b', 'c', 'd', 'e'].map((name) => kachel(name))), FILTER);
    inReihen(2);
    const s = schritt('tagesmenueKacheln');
    expect(s.bis(s.ziel())).toBe(kachelNamens('d'));
    // Jede Kachel nimmt den Tipp, auch die darunter
    expect(s.bedienbar(s.ziel())).toBe(gitter());
  });

  test('ebenso bei drei Kacheln je Reihe (mehr als sechs Kandidaten)', () => {
    seite(tagesmenue(...['a', 'b', 'c', 'd', 'e', 'f', 'g'].map((name) => kachel(name))), FILTER);
    inReihen(3);
    const s = schritt('tagesmenueKacheln');
    expect(s.bis(s.ziel())).toBe(kachelNamens('f'));
  });

  test('eine einzige Kachel steht allein im Rahmen', () => {
    seite(tagesmenue(kachel('Linsensuppe')), FILTER);
    const s = schritt('tagesmenueKacheln');
    expect(s.bis(s.ziel())).toBeNull();
  });

  test.each(['tagesmenueKacheln', 'tagesmenueKachelnEnde'])('%s: Das Rezept öffnet sich nicht, und die Auswahl an der Kachel nimmt den Tipp nicht', (text) => {
    seite(tagesmenue(kachel('Linsensuppe', { auswahl: text === 'tagesmenueKacheln' })));
    // `uebung`: Daran erkennt die Seite, dass die Kacheln die Stelle sind (Tagesmenu.css)
    expect(schritt(text)).toMatchObject({ ereignis: 'click', ohneWirkung: true, uebung: true });
  });
});

describe('die Auswahl „Erzähl, wie war es?“: eine Übung', () => {
  test('im Rahmen steht die erste Kachel, die eine Auswahl hat; die Auswahl bekommt den Tipp und trägt den Ring', () => {
    seite(tagesmenue(kachel('Linsensuppe', { auswahl: false }), kachel('Thai-Curry'), kachel('Apfelkuchen')), FILTER);
    const s = schritt('tagesmenueWieWarEs');
    const ziel = s.ziel();
    expect(ziel).toBe(kachelNamens('Thai-Curry'));
    expect(s.bedienbar(ziel)).toBe(ziel.querySelector('select'));
    expect(s.ring).toBe(true);
  });

  test.each(['tagesmenueWieWarEs', 'tagesmenueWieWarEsEnde'])('%s: Die Seite speichert nichts und meldet die Antwort', (text) => {
    seite(tagesmenue(kachel('Linsensuppe')), ...(text === 'tagesmenueWieWarEs' ? [FILTER] : []));
    expect(schritt(text)).toMatchObject({ uebung: true, ereignis: GEUEBT });
    expect(schritt(text).ohneWirkung).toBeUndefined();
  });
});

describe('die runden Knöpfe', () => {
  test.each(['tagesmenueZurueck', 'tagesmenueZurueckEnde'])('%s: Der Tipp zählt nur, das Tagesmenü bleibt stehen', (text) => {
    seite(tagesmenue(kachel('Linsensuppe')), ZURUECK, ...(text === 'tagesmenueZurueck' ? [FILTER] : []));
    const s = schritt(text);
    expect(s.ziel()).toBe(document.querySelector('[data-einfuehrung="atelier-zurueck"]'));
    expect(s).toMatchObject({ ereignis: 'click', ohneWirkung: true, rund: true });
  });

  test('der Tipp auf den Filter ist echt und beendet die Einführung', () => {
    seite(tagesmenue(kachel('Linsensuppe')), ZURUECK, FILTER);
    const s = schritt('tagesmenueFilter');
    expect(s.ziel()).toBe(document.querySelector('[data-einfuehrung="atelier-filter"]'));
    expect(s).toMatchObject({ ereignis: 'click', verlaesst: true, rund: true });
    expect(s.ohneWirkung).toBeUndefined();
  });
});
