import React, { useState } from 'react';
import { act, fireEvent, screen } from '@testing-library/react';
import SeitenEinfuehrung from './SeitenEinfuehrung';
import { useNachbau } from './nachbau';
import { GEUEBT, istUebung, meldeUebung } from './uebung';
import { useUebungslauf } from './uebungslauf';
import { renderWithProviders } from '../../test-utils';

// Eine kleine Seite mit dem, was die Einführung des Kochbuchs antrifft: ein Knopf zum Tippen, eine Kachel zum Wischen, eine Auswahl
const geklickt = jest.fn();

function Seite() {
  const [sortiert, setSortiert] = useState(false);
  const [aufgedeckt, setAufgedeckt] = useState(false);
  return (
    <main>
      <button id="pille" aria-selected={sortiert} onClick={() => { geklickt('pille'); setSortiert(true); }}>Neue Rezepte</button>
      <button id="daneben" onClick={() => geklickt('daneben')}>Rezept öffnen</button>
      <div id="kachel" data-aufgedeckt={aufgedeckt ? '' : undefined} onClick={() => geklickt('kachel')} onTouchEnd={() => setAufgedeckt(true)}>
        Linsensuppe
      </div>
      <span id="symbol-rahmen">
        <span id="symbol" />
        <select aria-label="Liste" onChange={() => geklickt('auswahl')}>
          <option value="">Zu Liste hinzufügen…</option>
          <option value="familie">Familienrezepte</option>
        </select>
      </span>
    </main>
  );
}

const TIPPEN = {
  text: 'kochbuchSortieren',
  ziel: () => document.getElementById('pille'),
  erledigt: (ziel) => ziel.getAttribute('aria-selected') === 'true',
};
const WISCHEN = {
  text: 'kochbuchWischen',
  geste: 'wischen',
  ziel: () => document.getElementById('kachel'),
  erledigt: (ziel) => ziel.hasAttribute('data-aufgedeckt'),
};
const WAEHLEN = {
  text: 'kochbuchListe',
  ziel: () => document.getElementById('symbol'),
  bedienbar: (ziel) => ziel.parentElement,
  ereignis: 'change',
};
const FEHLT = { text: 'kochbuchSuche', ziel: () => document.getElementById('gibt-es-nicht'), geduld: 200 };

const onEnde = jest.fn();
const vor = (ms) => act(() => { jest.advanceTimersByTime(ms); });
const wurzel = () => document.querySelector('.seiten-einfuehrung');
const karte = () => screen.queryByRole('dialog', { name: 'Einführung' });

function oeffne(schritte, optionen) {
  const ansicht = renderWithProviders(
    <>
      <Seite />
      <SeitenEinfuehrung schritte={schritte} onEnde={onEnde} />
    </>,
    optionen
  );
  vor(50);
  return ansicht;
}

beforeEach(() => {
  jest.useFakeTimers();
  jest.clearAllMocks();
});

afterEach(() => {
  jest.useRealTimers();
  document.body.querySelectorAll('.splash-screen, [aria-modal="true"]').forEach((el) => el.remove());
});

test('zeigt den ersten Schritt: Text mit dem Namen der Stelle, Fortschritt und „Überspringen“', () => {
  oeffne([TIPPEN, WISCHEN]);
  expect(karte()).toHaveTextContent('Schritt 1 von 2');
  expect(karte()).toHaveTextContent('Mit „Neue Rezepte“ sortierst du das Kochbuch neu.');
  expect(screen.getByRole('button', { name: 'Überspringen' })).toBeInTheDocument();
  expect(wurzel()).not.toHaveAttribute('hidden');
  // Solange sie zu sehen ist, lädt die App nicht von selbst neu (utils/neueVersion.js)
  expect(wurzel()).toHaveAttribute('data-einfuehrung-laeuft');
});

test('der Rahmen steht um die Stelle, mit Abstand und nie über den Bildschirm hinaus', () => {
  const rechteck = { left: 100, top: 200, right: 180, bottom: 240, width: 80, height: 40 };
  const messen = jest.spyOn(Element.prototype, 'getBoundingClientRect').mockImplementation(function miss() {
    return this.id === 'pille' ? rechteck : { left: 0, top: 0, right: 0, bottom: 0, width: 0, height: 0 };
  });
  oeffne([TIPPEN]);
  const stil = wurzel().style;
  expect(['--x', '--y', '--w', '--h'].map((name) => stil.getPropertyValue(name))).toEqual(['92px', '192px', '96px', '56px']);
  expect(wurzel()).toHaveAttribute('data-stelle', 'ja');

  // Am Rand des Bildschirms (1024 × 768 in jsdom) endet der Rahmen mit ihm
  Object.assign(rechteck, { left: 2, top: 740, right: 1020, bottom: 764 });
  vor(300);
  expect(['--x', '--y', '--w', '--h'].map((name) => stil.getPropertyValue(name))).toEqual(['0px', '732px', '1024px', '36px']);
  messen.mockRestore();
});

test('steht nach dem Handgriff etwas anderes an der Stelle, liegt der Rahmen im Nachklang darum (`danach`)', () => {
  const masse = {
    pille: { left: 100, top: 200, right: 180, bottom: 240, width: 80, height: 40 },
    daneben: { left: 300, top: 400, right: 380, bottom: 440, width: 80, height: 40 },
  };
  const messen = jest.spyOn(Element.prototype, 'getBoundingClientRect').mockImplementation(function miss() {
    return masse[this.id] || { left: 0, top: 0, right: 0, bottom: 0, width: 0, height: 0 };
  });
  // Wie die Schrittkarte im Kochmodus: Die gewischte steht nicht mehr im Bild, vorn steht die nächste
  oeffne([{ ...TIPPEN, danach: () => document.getElementById('daneben') }, WISCHEN]);
  const stil = wurzel().style;
  expect(['--x', '--y'].map((name) => stil.getPropertyValue(name))).toEqual(['92px', '192px']);

  fireEvent.click(screen.getByRole('button', { name: 'Neue Rezepte' }));
  vor(100);
  expect(['--x', '--y'].map((name) => stil.getPropertyValue(name))).toEqual(['292px', '392px']);
  expect(karte()).toHaveTextContent('Schritt 1 von 2');
  // Der Rahmen gehörte zur alten Stelle: An der neuen taucht er nicht auf (SeitenEinfuehrung.css), erst wieder im nächsten Schritt
  expect(wurzel()).toHaveAttribute('data-versetzt');
  vor(500);
  expect(karte()).toHaveTextContent('Schritt 2 von 2');
  // Die Seite rollt die nächste Stelle erst ins Bild
  vor(500);
  expect(wurzel()).toHaveAttribute('data-blende', 'auf');
  expect(wurzel()).not.toHaveAttribute('data-versetzt');
  messen.mockRestore();
});

test('die Karte mit dem Satz steht, wo Platz ist; füllt die Stelle den Bildschirm, in ihr', () => {
  const rechteck = { left: 100, top: 200, right: 180, bottom: 240, width: 80, height: 40 };
  const messen = jest.spyOn(Element.prototype, 'getBoundingClientRect').mockImplementation(function miss() {
    return this.id === 'pille' ? rechteck : { left: 0, top: 0, right: 0, bottom: 0, width: 0, height: 0 };
  });
  const hoehe = jest.spyOn(HTMLElement.prototype, 'offsetHeight', 'get').mockReturnValue(140);
  oeffne([TIPPEN]);
  // Unter der Stelle ist Platz (jsdom: 1024 × 768)
  expect(wurzel()).toHaveAttribute('data-lage', 'unten');
  expect(wurzel().style.getPropertyValue('--karte-h')).toBe('140px');

  // Am unteren Rand: darüber
  Object.assign(rechteck, { top: 700, bottom: 740 });
  vor(300);
  expect(wurzel()).toHaveAttribute('data-lage', 'oben');

  // Die Karte im Kochatelier: weder darüber noch darunter ist Platz
  Object.assign(rechteck, { left: 12, top: 72, right: 1012, bottom: 740 });
  vor(300);
  expect(wurzel()).toHaveAttribute('data-lage', 'innen');
  messen.mockRestore();
  hoehe.mockRestore();
});

test('mit `bis` reicht der Rahmen bis zu einem zweiten Element, bedienen lässt sich nur die Stelle selbst', () => {
  const MASSE = {
    pille: { left: 100, top: 200, right: 180, bottom: 240 },
    kachel: { left: 60, top: 260, right: 300, bottom: 400 },
  };
  const messen = jest.spyOn(Element.prototype, 'getBoundingClientRect').mockImplementation(function miss() {
    return MASSE[this.id] || { left: 0, top: 0, right: 0, bottom: 0 };
  });
  oeffne([{ ...TIPPEN, bis: () => document.getElementById('kachel') }]);
  // Von der Pille oben links bis zur Kachel unten rechts, je 8 Rand
  expect(['--x', '--y', '--w', '--h'].map((name) => wurzel().style.getPropertyValue(name))).toEqual(['52px', '192px', '256px', '216px']);

  fireEvent.click(document.getElementById('kachel'));
  expect(geklickt).not.toHaveBeenCalled();
  fireEvent.click(screen.getByRole('button', { name: 'Neue Rezepte' }));
  expect(geklickt).toHaveBeenCalledWith('pille');
  messen.mockRestore();
});

test('das zweite Element zieht den Rahmen nicht hinter die untere Leiste der App', () => {
  const MASSE = {
    pille: { left: 100, top: 200, right: 180, bottom: 240 },
    kachel: { left: 60, top: 260, right: 300, bottom: 400 },
    leiste: { left: 0, top: 380, right: 1024, bottom: 768 },
  };
  const leiste = document.createElement('nav');
  leiste.id = 'leiste';
  leiste.setAttribute('data-scrollbalken-leiste', 'unten');
  document.body.appendChild(leiste);
  const messen = jest.spyOn(Element.prototype, 'getBoundingClientRect').mockImplementation(function miss() {
    return MASSE[this.id] || { left: 0, top: 0, right: 0, bottom: 0 };
  });
  // jsdom kennt keine Maße: Die Leiste steht da
  const da = jest.spyOn(Element.prototype, 'getClientRects').mockImplementation(function rechtecke() {
    return this.id === 'leiste' ? [{}] : [];
  });
  oeffne([{ ...TIPPEN, bis: () => document.getElementById('kachel') }]);
  // Bis 8 über der Leiste (372), darum wieder 8 Rand: 380 − 192
  expect(wurzel().style.getPropertyValue('--h')).toBe('188px');
  messen.mockRestore();
  da.mockRestore();
  leiste.remove();
});

describe('eine Stelle in einer Liste, die über der Seite liegt und selbst scrollt (`innerhalb`: das aufgeklappte Menü)', () => {
  // Die Pille steht in <main>; das spielt hier die Liste
  const IN_LISTE = { ...TIPPEN, innerhalb: (ziel) => ziel.parentElement };
  const LISTE = { left: 100, top: 100, right: 380, bottom: 430 };
  const messe = (pille) => jest.spyOn(Element.prototype, 'getBoundingClientRect').mockImplementation(function miss() {
    if (this.id === 'pille') return pille;
    return this.tagName === 'MAIN' ? LISTE : { left: 0, top: 0, right: 0, bottom: 0 };
  });
  let messen;
  let hoehen;
  let ausschnitte;
  let staende;
  // Wie weit die Liste gescrollt ist: 800 hoch ihr Inhalt, 330 davon zu sehen
  let stand;
  const blende = () => wurzel().getAttribute('data-blende');

  // jsdom kennt weder scrollBy noch eine Liste, die scrollt
  beforeEach(() => {
    stand = 200;
    Element.prototype.scrollBy = jest.fn();
    Element.prototype.scrollIntoView = jest.fn();
    hoehen = jest.spyOn(Element.prototype, 'scrollHeight', 'get').mockImplementation(function hoch() {
      return this.tagName === 'MAIN' ? 800 : 0;
    });
    ausschnitte = jest.spyOn(Element.prototype, 'clientHeight', 'get').mockImplementation(function hoch() {
      return this.tagName === 'MAIN' ? 330 : 0;
    });
    staende = jest.spyOn(Element.prototype, 'scrollTop', 'get').mockImplementation(function wo() {
      return this.tagName === 'MAIN' ? stand : 0;
    });
  });

  afterEach(() => {
    [messen, hoehen, ausschnitte, staende].forEach((spion) => spion.mockRestore());
    delete Element.prototype.scrollBy;
    delete Element.prototype.scrollIntoView;
  });

  test('der Rahmen endet an den Kanten der Liste: Neben ihr stünde ein Streifen der Seite darunter scharf im Rahmen', () => {
    // So breit wie die Liste, und unten schneidet sie die Stelle ab
    messen = messe({ left: 100, top: 400, right: 380, bottom: 450 });
    oeffne([IN_LISTE]);
    expect(['--x', '--y', '--w', '--h'].map((name) => wurzel().style.getPropertyValue(name))).toEqual(['100px', '392px', '280px', '38px']);
  });

  test('ragt die Stelle unten aus der Liste, scrollt die Liste, bis sie samt Rand ganz zu sehen ist; die Seite bleibt stehen', () => {
    messen = messe({ left: 100, top: 400, right: 380, bottom: 450 });
    oeffne([IN_LISTE]);
    // 450 + 8 Rand − 430
    expect(Element.prototype.scrollBy).toHaveBeenCalledTimes(1);
    expect(Element.prototype.scrollBy).toHaveBeenCalledWith(expect.objectContaining({ top: 28 }));
    expect(Element.prototype.scrollBy.mock.contexts[0]).toBe(document.querySelector('main'));
    expect(Element.prototype.scrollIntoView).not.toHaveBeenCalled();
  });

  test('ragt sie oben heraus, scrollt die Liste zurück', () => {
    messen = messe({ left: 100, top: 90, right: 380, bottom: 140 });
    oeffne([IN_LISTE]);
    // 90 − 8 Rand − 100
    expect(Element.prototype.scrollBy).toHaveBeenCalledWith(expect.objectContaining({ top: -18 }));
  });

  test('steht sie ganz in der Liste, scrollt nichts', () => {
    messen = messe({ left: 100, top: 200, right: 380, bottom: 250 });
    oeffne([IN_LISTE]);
    expect(Element.prototype.scrollBy).not.toHaveBeenCalled();
    expect(Element.prototype.scrollIntoView).not.toHaveBeenCalled();
    // Oben und unten 8 Rand, links und rechts die Kanten der Liste
    expect(['--x', '--y', '--w', '--h'].map((name) => wurzel().style.getPropertyValue(name))).toEqual(['100px', '192px', '280px', '66px']);
  });

  test('scrollt die Liste, erscheint der Schritt erst, wenn sie ruht; bis dahin zählt ein Tipp auf die Stelle nicht', () => {
    messen = messe({ left: 100, top: 400, right: 380, bottom: 450 });
    oeffne([IN_LISTE]);
    expect(Element.prototype.scrollBy).toHaveBeenCalledTimes(1);
    expect(blende()).toBe('zu');
    fireEvent.click(screen.getByRole('button', { name: 'Neue Rezepte' }));
    expect(geklickt).not.toHaveBeenCalled();
    vor(250);
    expect(blende()).toBe('auf');
    fireEvent.click(screen.getByRole('button', { name: 'Neue Rezepte' }));
    expect(geklickt).toHaveBeenCalledWith('pille');
  });

  // Der erste Eintrag eines Menüs liegt dichter an dessen Kante, als der Rand des Rahmens breit ist: Weiter zurück geht es nicht
  test.each([
    ['am Anfang der Liste, die Stelle ragt oben heraus', 0, { left: 100, top: 104, right: 380, bottom: 154 }],
    ['am Ende der Liste, die Stelle ragt unten heraus', 470, { left: 100, top: 400, right: 380, bottom: 450 }],
  ])('kann die Liste nicht weiter (%s), scrollt nichts, und der Schritt steht sofort da und lässt sich bedienen', (_, wo, pille) => {
    stand = wo;
    messen = messe(pille);
    oeffne([IN_LISTE]);
    expect(Element.prototype.scrollBy).not.toHaveBeenCalled();
    // Der erste Auftritt schneidet: Zu war die Stelle nie
    expect(blende()).not.toBe('zu');
    expect(wurzel()).toHaveAttribute('data-stelle', 'ja');
    fireEvent.click(screen.getByRole('button', { name: 'Neue Rezepte' }));
    expect(geklickt).toHaveBeenCalledWith('pille');
  });
});

describe('eine Stelle am Rand des Bildschirms rollt die Seite zuerst in die Mitte (regeln.md R13)', () => {
  const NULL = { left: 0, top: 0, right: 0, bottom: 0 };
  let masse;
  let messen;
  let hoehen;
  let ausschnitte;
  let da;

  // jsdom kennt weder Maße noch eine Seite, die rollt: 1024 × 768 der Bildschirm, 3000 hoch die Seite
  const seite = ({ hoehe = 3000, stand = 0 } = {}) => {
    Object.defineProperty(window, 'scrollY', { configurable: true, writable: true, value: stand });
    hoehen = jest.spyOn(Element.prototype, 'scrollHeight', 'get').mockImplementation(function hoch() {
      if (this === document.documentElement) return hoehe;
      return this.tagName === 'MAIN' ? 2000 : 0;
    });
    ausschnitte = jest.spyOn(Element.prototype, 'clientHeight', 'get').mockImplementation(function hoch() {
      return this.tagName === 'MAIN' ? 600 : 0;
    });
  };
  const blende = () => wurzel().getAttribute('data-blende');
  const leiste = (id, wo) => {
    const el = document.createElement('div');
    el.id = id;
    el.setAttribute('data-scrollbalken-leiste', wo);
    document.body.appendChild(el);
    return el;
  };
  // Ein runder Knopf, der fest über der Seite steht (Bearbeiten am Rezept)
  const runderKnopf = (rechteck) => {
    const el = document.createElement('button');
    el.id = 'rund';
    el.style.position = 'fixed';
    document.body.appendChild(el);
    masse.rund = rechteck;
    return el;
  };

  beforeEach(() => {
    masse = { pille: { left: 100, top: 700, right: 180, bottom: 740 } };
    messen = jest.spyOn(Element.prototype, 'getBoundingClientRect').mockImplementation(function miss() {
      return masse[this.id] || masse[this.tagName] || NULL;
    });
    da = jest.spyOn(Element.prototype, 'getClientRects').mockImplementation(function rechtecke() {
      return masse[this.id] ? [{}] : [];
    });
    window.scrollBy = jest.fn();
    Element.prototype.scrollBy = jest.fn();
    Element.prototype.scrollIntoView = jest.fn();
    seite();
  });

  afterEach(() => {
    [messen, hoehen, ausschnitte, da].forEach((spion) => spion.mockRestore());
    Object.defineProperty(window, 'scrollY', { configurable: true, writable: true, value: 0 });
    delete Element.prototype.scrollBy;
    delete Element.prototype.scrollIntoView;
    delete window.matchMedia;
    document.querySelectorAll('[data-scrollbalken-leiste], #rund').forEach((el) => el.remove());
  });

  test('Rahmen und Satz erscheinen erst, wenn die Seite ruht; bis dahin lässt sich die Stelle nicht bedienen', () => {
    oeffne([TIPPEN]);
    // Mitte der Stelle 720, Mitte des Bildschirms 384
    expect(window.scrollBy).toHaveBeenCalledTimes(1);
    expect(window.scrollBy).toHaveBeenCalledWith({ top: 336, behavior: 'smooth' });
    expect(Element.prototype.scrollIntoView).not.toHaveBeenCalled();
    // Abgedunkelt ist die Seite sofort, hervorgehoben noch nichts: auch kein Umriss der Stelle, der mit der Seite mitzöge
    expect(wurzel()).not.toHaveAttribute('hidden');
    expect(blende()).toBe('zu');
    expect(wurzel()).toHaveAttribute('data-stelle', 'nein');

    // Die Seite rollt: Die Stelle wandert nach oben
    Object.assign(masse.pille, { top: 520, bottom: 560 });
    vor(50);
    Object.assign(masse.pille, { top: 364, bottom: 404 });
    vor(50);
    expect(blende()).toBe('zu');
    expect(wurzel()).toHaveAttribute('data-stelle', 'nein');
    fireEvent.click(screen.getByRole('button', { name: 'Neue Rezepte' }));
    expect(geklickt).not.toHaveBeenCalled();

    // Sie steht: Jetzt blendet die Stelle ein, wo sie angekommen ist, und im selben Bild steht sie auch da
    for (let bild = 0; bild < 12 && blende() === 'zu'; bild += 1) vor(16);
    expect(blende()).toBe('auf');
    expect(wurzel()).toHaveAttribute('data-stelle', 'ja');
    expect(wurzel().style.getPropertyValue('--y')).toBe('356px');
    fireEvent.click(screen.getByRole('button', { name: 'Neue Rezepte' }));
    expect(geklickt).toHaveBeenCalledWith('pille');
  });

  test('ein Tipp auf die Stelle, solange die Seite noch rollt, zählt auch als Ereignis nicht', () => {
    oeffne([{ text: 'kochbuchSortieren', ziel: TIPPEN.ziel, ereignis: 'click' }, WISCHEN]);
    fireEvent.click(screen.getByRole('button', { name: 'Neue Rezepte' }));
    vor(1000);
    expect(karte()).toHaveTextContent('Schritt 1 von 2');
    expect(blende()).toBe('auf');
  });

  test('rührt sich die Seite nicht, steht der Schritt nach einem Augenblick trotzdem da', () => {
    oeffne([TIPPEN]);
    expect(blende()).toBe('zu');
    vor(250);
    expect(blende()).toBe('auf');
  });

  test('im mittleren Feld bleibt die Stelle, wo sie ist, und der Schritt steht sofort da', () => {
    masse.pille = { left: 100, top: 300, right: 180, bottom: 340 };
    oeffne([TIPPEN]);
    expect(window.scrollBy).not.toHaveBeenCalled();
    expect(Element.prototype.scrollIntoView).not.toHaveBeenCalled();
    expect(blende()).not.toBe('zu');
  });

  test('oben am Rand rollt die Seite zurück', () => {
    masse.pille = { left: 100, top: 20, right: 180, bottom: 60 };
    seite({ stand: 900 });
    oeffne([TIPPEN]);
    expect(window.scrollBy).toHaveBeenCalledWith({ top: -344, behavior: 'smooth' });
  });

  test('am Anfang und am Ende der Seite geht es nicht weiter: Die Stelle bleibt, und nichts wartet', () => {
    // Die Seite ist so hoch wie der Bildschirm
    seite({ hoehe: 768 });
    oeffne([TIPPEN]);
    expect(window.scrollBy).not.toHaveBeenCalled();
    expect(blende()).not.toBe('zu');
  });

  test('zum Rahmen zählt, was `bis` dazunimmt: Ragt er unten aus dem Feld, rollt die Seite ihn als Ganzes in die Mitte', () => {
    masse.pille = { left: 100, top: 500, right: 180, bottom: 540 };
    masse.kachel = { left: 60, top: 560, right: 300, bottom: 760 };
    oeffne([{ ...TIPPEN, bis: () => document.getElementById('kachel') }]);
    // Der Rahmen reicht von 492 bis 768, seine Mitte liegt bei 630
    expect(window.scrollBy).toHaveBeenCalledWith({ top: 246, behavior: 'smooth' });
  });

  test('die Mitte liegt zwischen den Leisten der App; von mehreren zählt die, die zu sehen ist', () => {
    leiste('versteckt', 'oben');
    leiste('kopf', 'oben');
    leiste('fuss', 'unten');
    masse.kopf = { left: 0, top: 0, right: 1024, bottom: 168 };
    masse.fuss = { left: 0, top: 700, right: 1024, bottom: 768 };
    masse.pille = { left: 100, top: 640, right: 180, bottom: 680 };
    oeffne([TIPPEN]);
    // Das Feld reicht von 168 bis 700: Mitte 434, die Stelle liegt bei 660
    expect(window.scrollBy).toHaveBeenCalledWith({ top: 226, behavior: 'smooth' });
  });

  test('das Feld endet über einem runden Knopf, der fest über der Seite steht und dem Rahmen im Weg ist', () => {
    runderKnopf({ left: 900, top: 680, right: 960, bottom: 740, width: 60 });
    masse.pille = { left: 100, top: 700, right: 950, bottom: 740 };
    oeffne([TIPPEN]);
    // Das Feld reicht bis 8 über den Knopf (672): Mitte 336, die Stelle liegt bei 720
    expect(window.scrollBy).toHaveBeenCalledWith({ top: 384, behavior: 'smooth' });
  });

  test('nicht im Weg steht ein Knopf neben der Stelle, einer in der oberen Hälfte des Bildschirms und einer, der mit der Seite rollt', () => {
    const knopf = runderKnopf();
    const ohneKnopf = { top: 336, behavior: 'smooth' };
    [
      // Neben der Stelle: Der Rahmen reicht bis 188, der Knopf beginnt bei 900
      { left: 900, top: 680, right: 960, bottom: 740, width: 60 },
      // Oben: Dort steht kein Knopf über dem unteren Rand der Seite
      { left: 100, top: 100, right: 160, bottom: 160, width: 60 },
      // Ein Knopf der Seite selbst, unter der Stelle: Er rollt mit ihr
      { left: 100, top: 750, right: 160, bottom: 768, width: 60, rolltMit: true },
    ].forEach(({ rolltMit, ...rechteck }) => {
      masse.rund = rechteck;
      knopf.style.position = rolltMit ? '' : 'fixed';
      window.scrollBy.mockClear();
      const { unmount } = oeffne([TIPPEN]);
      expect(window.scrollBy).toHaveBeenCalledWith(ohneKnopf);
      unmount();
    });
  });

  test('kann die Seite nicht weiter rollen, endet, was `bis` zum Rahmen dazunimmt, über dem runden Knopf', () => {
    seite({ hoehe: 768 });
    runderKnopf({ left: 240, top: 680, right: 300, bottom: 740, width: 60 });
    masse.pille = { left: 100, top: 500, right: 180, bottom: 540 };
    masse.kachel = { left: 60, top: 560, right: 300, bottom: 760 };
    oeffne([{ ...TIPPEN, bis: () => document.getElementById('kachel') }]);
    expect(window.scrollBy).not.toHaveBeenCalled();
    // Von 492 bis 672, acht über dem Knopf; ohne ihn reichte der Rahmen bis 768
    expect(wurzel().style.getPropertyValue('--y')).toBe('492px');
    expect(wurzel().style.getPropertyValue('--h')).toBe('180px');
  });

  test('was fest steht, rollt nicht: der runde Knopf am Rand und alles, was in einer Leiste liegt', () => {
    const { unmount } = oeffne([{ ...TIPPEN, ziel: () => Object.assign(document.getElementById('pille'), { style: 'position: fixed' }) }]);
    expect(window.scrollBy).not.toHaveBeenCalled();
    expect(blende()).not.toBe('zu');
    unmount();

    // Auch ein runder Knopf darüber ändert daran nichts: Im Weg steht er nur dem, was mit der Seite rollt
    runderKnopf({ left: 100, top: 600, right: 160, bottom: 660, width: 60 });
    oeffne([{ ...TIPPEN, ziel: () => {
      document.querySelector('main').style.position = 'sticky';
      return document.getElementById('pille');
    } }]);
    expect(window.scrollBy).not.toHaveBeenCalled();
    expect(Element.prototype.scrollIntoView).not.toHaveBeenCalled();
    expect(blende()).not.toBe('zu');
  });

  test('steht die Stelle in einer Liste, die selbst scrollt (die Suche), rollt die Liste und nicht die Seite', () => {
    masse.MAIN = { left: 0, top: 100, right: 1024, bottom: 700 };
    masse.pille = { left: 100, top: 620, right: 180, bottom: 660 };
    oeffne([{ ...TIPPEN, ziel: () => {
      document.querySelector('main').style.overflowY = 'auto';
      return document.getElementById('pille');
    } }]);
    // Das Feld ist der Ausschnitt der Liste (100 bis 700): Mitte 400, die Stelle liegt bei 640
    expect(Element.prototype.scrollBy).toHaveBeenCalledWith({ top: 240, behavior: 'smooth' });
    expect(Element.prototype.scrollBy.mock.contexts[0]).toBe(document.querySelector('main'));
    expect(window.scrollBy).not.toHaveBeenCalled();
  });

  test('wer weniger Bewegung eingestellt hat, bekommt den Sprung ohne Warten', () => {
    window.matchMedia = (abfrage) => ({ matches: abfrage.includes('prefers-reduced-motion') });
    oeffne([TIPPEN]);
    expect(window.scrollBy).toHaveBeenCalledWith({ top: 336, behavior: 'auto' });
    expect(blende()).not.toBe('zu');
  });

  test('liegt die Stelle seitlich außerhalb (eine Pille im Karussell), holt die Seite sie wie bisher herein', () => {
    masse.pille = { left: 1000, top: 300, right: 1100, bottom: 340 };
    oeffne([TIPPEN]);
    expect(Element.prototype.scrollIntoView).toHaveBeenCalledWith({ block: 'nearest', inline: 'center', behavior: 'smooth' });
    expect(window.scrollBy).not.toHaveBeenCalled();
  });
});

test('bedienen lässt sich nur die hervorgehobene Stelle', () => {
  oeffne([TIPPEN, WISCHEN]);
  fireEvent.click(screen.getByRole('button', { name: 'Rezept öffnen' }));
  expect(fireEvent.touchStart(document.getElementById('kachel'), { touches: [{ clientX: 5, clientY: 5 }] })).toBe(false);
  expect(geklickt).not.toHaveBeenCalled();

  fireEvent.click(screen.getByRole('button', { name: 'Neue Rezepte' }));
  expect(geklickt).toHaveBeenCalledWith('pille');
});

test('die Meldungsleiste der App bleibt bedienbar, wie bei jedem Dialog', () => {
  const ok = jest.fn();
  const leiste = document.createElement('div');
  leiste.className = 'undo-snackbar';
  leiste.innerHTML = '<button>OK</button>';
  leiste.firstChild.addEventListener('click', ok);
  document.body.appendChild(leiste);
  oeffne([TIPPEN]);
  fireEvent.click(screen.getByRole('button', { name: 'OK' }));
  expect(ok).toHaveBeenCalled();
  leiste.remove();
});

test('weiter geht es erst, wenn der Anwender es selbst getan hat, und nach einem Augenblick zum Hinsehen', () => {
  oeffne([TIPPEN, WISCHEN]);
  vor(3000);
  expect(karte()).toHaveTextContent('Schritt 1 von 2');

  fireEvent.click(screen.getByRole('button', { name: 'Neue Rezepte' }));
  vor(100);
  // Bis es weitergeht, lässt sich nichts bedienen, auch die erledigte Stelle nicht
  expect(karte()).toHaveTextContent('Schritt 1 von 2');
  fireEvent.click(screen.getByRole('button', { name: 'Neue Rezepte' }));
  expect(geklickt).toHaveBeenCalledTimes(1);

  vor(500);
  expect(karte()).toHaveTextContent('Schritt 2 von 2');
  expect(karte()).toHaveTextContent('Swipe die Kachel nach rechts.');
  expect(wurzel()).toHaveAttribute('data-geste', 'wischen');
});

describe('von einem Schritt zum nächsten blendet sie weich über (regeln.md R10)', () => {
  const blende = () => wurzel().getAttribute('data-blende');
  const tippe = () => fireEvent.click(screen.getByRole('button', { name: 'Neue Rezepte' }));

  test('Rahmen und Satz gehen mit dem Handgriff, die Stelle bleibt noch hell und schließt sich dann; die nächste blendet ein', () => {
    oeffne([TIPPEN, WISCHEN]);
    // Der erste Auftritt ist kein Übergang
    expect(blende()).not.toBe('zu');
    // Wie lange das Ausblenden dauert, weiß das Stylesheet vom Code
    expect(wurzel().style.getPropertyValue('--ausblenden')).toBe('200ms');

    tippe();
    vor(20);
    // Kein Rahmen in dem, was der Handgriff bringt
    expect(blende()).toBe('getan');
    vor(180);
    // Man sieht noch, was der eigene Handgriff bewirkt hat
    expect(blende()).toBe('getan');
    vor(100);
    expect(blende()).toBe('zu');
    expect(karte()).toHaveTextContent('Schritt 1 von 2');

    // Der Satz wechselt, solange die Karte ausgeblendet ist; erst wenn er dasteht, blendet die neue Stelle ein
    vor(200);
    expect(karte()).toHaveTextContent('Schritt 2 von 2');
    expect(blende()).toBe('zu');
    vor(50);
    expect(blende()).toBe('auf');
  });

  test('öffnet der Handgriff ein Fenster, schließt sich die Stelle sofort: Sonst stünde ein Ausschnitt davon scharf darin', () => {
    // Das Fenster liegt über der Stelle, im Ablauf folgt der Schritt, der es zeigt. Bis dahin dauert es so lange wie sonst
    oeffne([{ ...TIPPEN, erledigt: () => Boolean(document.getElementById('fenster')) }, WISCHEN]);
    const fenster = document.createElement('div');
    fenster.id = 'fenster';
    fenster.setAttribute('role', 'dialog');
    fenster.setAttribute('aria-modal', 'true');
    fenster.getClientRects = () => [{ width: 300, height: 300 }];
    document.body.append(fenster);
    vor(20);
    expect(blende()).toBe('zu');
    expect(wurzel()).toHaveAttribute('data-stelle', 'ja');
    vor(380);
    expect(karte()).toHaveTextContent('Schritt 1 von 2');
    // Ganz zu: Auch ihr Rand ist nicht mehr zu sehen
    expect(wurzel()).toHaveAttribute('data-stelle', 'nein');
  });

  test('nach dem letzten Schritt gehen Rahmen und Satz auch, die Stelle bleibt: Es folgt nichts, wohin es überblendet', () => {
    oeffne([TIPPEN]);
    tippe();
    vor(440);
    expect(onEnde).not.toHaveBeenCalled();
    expect(blende()).toBe('getan');
  });

  test('fehlt die nächste Stelle noch, bleibt es zu, bis sie da ist', () => {
    oeffne([TIPPEN, FEHLT, WISCHEN]);
    tippe();
    vor(500);
    expect(wurzel()).toHaveAttribute('data-stelle', 'nein');
    expect(blende()).toBe('zu');
    vor(300);
    expect(wurzel()).toHaveAttribute('data-stelle', 'ja');
    vor(50);
    expect(blende()).toBe('auf');
  });

  test('verschwindet die Stelle mitten im Schritt, blendet sie beim Wiederkommen ein', () => {
    const spaeter = { ...TIPPEN, ziel: () => document.getElementById('pille') };
    oeffne([spaeter]);
    const pille = document.getElementById('pille');
    const eltern = pille.parentElement;
    pille.remove();
    vor(100);
    expect(wurzel()).toHaveAttribute('data-stelle', 'nein');
    expect(blende()).toBe('zu');
    eltern.prepend(pille);
    vor(100);
    expect(wurzel()).toHaveAttribute('data-stelle', 'ja');
    expect(blende()).toBe('auf');
  });

  test('wer weniger Bewegung eingestellt hat, bekommt den Wechsel ohne Blende', () => {
    window.matchMedia = (abfrage) => ({ matches: abfrage.includes('prefers-reduced-motion') });
    try {
      oeffne([TIPPEN, WISCHEN]);
      tippe();
      for (let i = 0; i < 12; i += 1) {
        vor(50);
        expect(blende()).not.toBe('zu');
      }
      expect(karte()).toHaveTextContent('Schritt 2 von 2');
    } finally {
      delete window.matchMedia;
    }
  });
});

test('bei einem Schritt zum Wischen löst ein Tipp nichts aus, der Wisch kommt an', () => {
  oeffne([WISCHEN]);
  const kachel = document.getElementById('kachel');
  fireEvent.click(kachel);
  expect(geklickt).not.toHaveBeenCalled();

  expect(fireEvent.touchStart(kachel, { touches: [{ clientX: 5, clientY: 5 }] })).toBe(true);
  fireEvent.touchMove(kachel, { touches: [{ clientX: 80, clientY: 5 }] });
  fireEvent.touchEnd(kachel, { touches: [] });
  vor(600);
  expect(onEnde).toHaveBeenCalledWith('fertig');
});

test('bei einem Schritt zum Halten bewirkt ein kurzer Tipp nichts, langes Drücken kommt an', () => {
  const HALTEN = { ...WISCHEN, text: 'kochbuchFilterLoesen', geste: 'halten' };
  oeffne([HALTEN]);
  expect(wurzel()).toHaveAttribute('data-geste', 'halten');
  const kachel = document.getElementById('kachel');
  const druecke = (ms) => {
    fireEvent.touchStart(kachel, { touches: [{ clientX: 5, clientY: 5 }] });
    vor(ms);
    fireEvent.touchEnd(kachel, { touches: [] });
    vor(600);
  };
  druecke(200);
  fireEvent.click(kachel);
  // Auch das Menü, das mancher Browser beim Halten aufklappt, bleibt zu
  expect(fireEvent.contextMenu(kachel)).toBe(false);
  expect(geklickt).not.toHaveBeenCalled();
  expect(kachel).not.toHaveAttribute('data-aufgedeckt');
  expect(onEnde).not.toHaveBeenCalled();

  druecke(700);
  expect(kachel).toHaveAttribute('data-aufgedeckt');
  expect(onEnde).toHaveBeenCalledWith('fertig');
});

test('eine Auswahl unter einem Symbol: Bedient wird die Auswahl, fertig ist der Schritt, wenn sie sich ändert', () => {
  oeffne([WAEHLEN, TIPPEN]);
  expect(karte()).toHaveTextContent('Der Tipp auf eine Sammlung fügt das Rezept zu deiner Sammlung hinzu.');
  // Tab erreicht neben „Überspringen“ auch die Stelle (hooks/useDialog.js)
  expect(document.getElementById('symbol-rahmen')).toHaveAttribute('data-zum-dialog');

  fireEvent.change(screen.getByRole('combobox', { name: 'Liste' }), { target: { value: 'familie' } });
  expect(geklickt).toHaveBeenCalledWith('auswahl');
  vor(600);
  expect(karte()).toHaveTextContent('Schritt 2 von 2');
  expect(document.getElementById('symbol-rahmen')).not.toHaveAttribute('data-zum-dialog');
});

test('fehlt die Stelle eines Schritts, entfällt er nach kurzer Wartezeit', () => {
  oeffne([TIPPEN, FEHLT, WISCHEN]);
  fireEvent.click(screen.getByRole('button', { name: 'Neue Rezepte' }));
  vor(500);
  // Solange nichts hervorgehoben ist, steht auch kein Satz da
  expect(karte()).toHaveTextContent('Schritt 2 von 3');
  expect(wurzel()).toHaveAttribute('data-stelle', 'nein');
  vor(300);
  expect(karte()).toHaveTextContent('Schritt 3 von 3');
  expect(wurzel()).toHaveAttribute('data-stelle', 'ja');
});

test('nach dem letzten Schritt ist die Einführung fertig, genau einmal', () => {
  oeffne([TIPPEN]);
  fireEvent.click(screen.getByRole('button', { name: 'Neue Rezepte' }));
  vor(2000);
  expect(onEnde).toHaveBeenCalledTimes(1);
  expect(onEnde).toHaveBeenCalledWith('fertig');
});

test('fand sie keine einzige Stelle, hat sie nichts gezeigt und meldet das', () => {
  oeffne([FEHLT, { ...FEHLT, text: 'kochbuchFilter' }]);
  expect(wurzel()).toHaveAttribute('hidden');
  // Ohne etwas zu zeigen, sperrt sie auch nichts
  fireEvent.click(screen.getByRole('button', { name: 'Rezept öffnen' }));
  expect(geklickt).toHaveBeenCalledWith('daneben');
  vor(600);
  expect(onEnde).toHaveBeenCalledTimes(1);
  expect(onEnde).toHaveBeenCalledWith('leer');
});

test('„Überspringen“ und Escape beenden sie', () => {
  const erste = oeffne([TIPPEN, WISCHEN]);
  fireEvent.click(screen.getByRole('button', { name: 'Überspringen' }));
  expect(onEnde).toHaveBeenCalledWith('uebersprungen');
  erste.unmount();

  onEnde.mockClear();
  oeffne([TIPPEN, WISCHEN]);
  fireEvent.keyDown(document.body, { key: 'Escape' });
  expect(onEnde).toHaveBeenCalledTimes(1);
  expect(onEnde).toHaveBeenCalledWith('uebersprungen');
});

test('ein Fenster der App geht vor: Solange es offen ist, tritt die Einführung zurück und sperrt nichts', () => {
  oeffne([TIPPEN]);
  const fenster = document.createElement('div');
  fenster.setAttribute('role', 'dialog');
  fenster.setAttribute('aria-modal', 'true');
  document.body.appendChild(fenster);
  vor(300);
  expect(wurzel()).toHaveAttribute('hidden');
  expect(wurzel()).not.toHaveAttribute('data-einfuehrung-laeuft');
  fireEvent.click(screen.getByRole('button', { name: 'Rezept öffnen' }));
  expect(geklickt).toHaveBeenCalledWith('daneben');

  fenster.remove();
  vor(300);
  expect(wurzel()).not.toHaveAttribute('hidden');
  geklickt.mockClear();
  fireEvent.click(screen.getByRole('button', { name: 'Rezept öffnen' }));
  expect(geklickt).not.toHaveBeenCalled();
});

test('öffnet der Handgriff selbst ein Fenster, ist der Schritt getan, in welchem Augenblick es auch aufgeht', () => {
  // Die Einführung sieht nur alle 150 ms nach fremden Fenstern. Ging die Suche genau dann auf, trat sie zurück, statt weiterzugehen.
  const SUCHEN = {
    text: 'kochbuchSuche',
    ziel: () => document.getElementById('pille'),
    erledigt: () => Boolean(document.querySelector('.suche')),
  };
  const FILTERN = { text: 'kochbuchFilter', fenster: '.suche', ziel: () => document.getElementById('filter'), erledigt: () => false };
  for (let versatz = 0; versatz <= 160; versatz += 8) {
    const { unmount } = oeffne([SUCHEN, FILTERN]);
    vor(versatz);
    const fenster = document.createElement('div');
    fenster.className = 'suche';
    fenster.setAttribute('aria-modal', 'true');
    fenster.innerHTML = '<button id="filter">Italienische Küche</button>';
    document.body.appendChild(fenster);
    vor(1000);
    expect(wurzel()).not.toHaveAttribute('hidden');
    expect(karte()).toHaveTextContent('Schritt 2 von 2');
    unmount();
    fenster.remove();
  }
});

test('das Fenster, in dem die Stelle liegt, gehört zum Schritt', () => {
  const fenster = document.createElement('div');
  fenster.className = 'suche';
  fenster.setAttribute('aria-modal', 'true');
  fenster.innerHTML = '<button id="filter" aria-pressed="false">Italienische Küche</button>';
  document.body.appendChild(fenster);
  oeffne([{ text: 'kochbuchFilter', fenster: '.suche', ziel: () => document.getElementById('filter'), erledigt: (ziel) => ziel.getAttribute('aria-pressed') === 'true' }]);
  vor(300);
  expect(wurzel()).not.toHaveAttribute('hidden');
  expect(karte()).toHaveTextContent('Mit „Italienische Küche“ siehst du nur die passenden Rezepte.');
});

test('sie wartet, bis das Startbild der App weg ist', () => {
  const startbild = document.createElement('div');
  startbild.className = 'splash-screen';
  document.body.appendChild(startbild);
  oeffne([TIPPEN]);
  vor(4000);
  expect(wurzel()).toHaveAttribute('hidden');
  expect(onEnde).not.toHaveBeenCalled();

  startbild.remove();
  vor(300);
  expect(wurzel()).not.toHaveAttribute('hidden');
});

test('verschwindet sie mitten im Schritt, bleibt an der Seite nichts zurück', () => {
  const { rerender } = oeffne([TIPPEN]);
  const pille = document.getElementById('pille');
  expect(pille).toHaveAttribute('data-zum-dialog');
  // Der Anwender verlässt die Seite (ein Link von außen, „Zurück“ des Handys): Die App nimmt die Einführung weg
  rerender(<Seite />);
  expect(pille).not.toHaveAttribute('data-zum-dialog');
  expect(wurzel()).toBeNull();
  fireEvent.click(screen.getByRole('button', { name: 'Rezept öffnen' }));
  expect(geklickt).toHaveBeenCalledWith('daneben');
  expect(onEnde).not.toHaveBeenCalled();
});

test.each([
  ['en', 'Step 1 of 2', 'With “Neue Rezepte” you sort the cookbook differently.', 'Skip', 'Introduction'],
  ['fr', 'Étape 1 sur 2', 'Avec «\u00a0Neue Rezepte\u00a0», tu tries les recettes autrement.', 'Passer', 'Introduction'],
])('spricht die Sprache des Anwenders (%s)', (sprache, fortschritt, text, ueberspringen, name) => {
  oeffne([TIPPEN, WISCHEN], { sprache });
  const dialog = screen.getByRole('dialog', { name });
  expect(dialog).toHaveTextContent(fortschritt);
  // textContent statt toHaveTextContent: Das geschützte Leerzeichen des Französischen soll erhalten sein
  expect(dialog.textContent).toContain(text);
  expect(screen.getByRole('button', { name: ueberspringen })).toBeInTheDocument();
});

describe('eigene Sätze aus den Einstellungen (Einstellungen › Allgemein)', () => {
  const mitSaetzen = (eigeneTexte, optionen) => {
    renderWithProviders(
      <>
        <Seite />
        <SeitenEinfuehrung schritte={[TIPPEN, WISCHEN]} eigeneTexte={eigeneTexte} onEnde={onEnde} />
      </>,
      optionen
    );
    vor(50);
  };

  test('ein eigener Satz ersetzt die Vorgabe; {name} füllt sich wie dort mit der Beschriftung der Stelle', () => {
    mitSaetzen({ kochbuchSortieren: { de: 'Mit „{name}“ siehst du zuerst, was neu ist.' } });
    expect(karte()).toHaveTextContent('Mit „Neue Rezepte“ siehst du zuerst, was neu ist.');
    expect(karte()).not.toHaveTextContent('sortierst du das Kochbuch neu');
    // Der Rahmen der Einführung bleibt, wie er ist
    expect(karte()).toHaveTextContent('Schritt 1 von 2');
  });

  test('ein Schritt ohne eigenen Satz zeigt die Vorgabe', () => {
    mitSaetzen({ kochbuchSortieren: { de: 'Mein Satz.' } });
    fireEvent.click(document.getElementById('pille'));
    vor(1000);
    expect(karte()).toHaveTextContent('Swipe die Kachel nach rechts.');
  });

  test('gilt je Sprache: Wer Englisch nutzt, bekommt ohne englischen Satz die englische Vorgabe', () => {
    mitSaetzen({ kochbuchSortieren: { de: 'Mein Satz.' } }, { sprache: 'en' });
    const englisch = screen.getByRole('dialog', { name: 'Introduction' });
    expect(englisch).toHaveTextContent('With “Neue Rezepte” you sort the cookbook differently.');
    expect(englisch).not.toHaveTextContent('Mein Satz.');
  });

  test('{name} bleibt stehen, wo die Vorgabe keinen Namen kennt: Sonst stünde dort der ganze Text der Kachel', () => {
    mitSaetzen({ kochbuchWischen: { de: 'Wische „{name}“ nach rechts.' } });
    fireEvent.click(document.getElementById('pille'));
    vor(1000);
    expect(karte()).toHaveTextContent('Wische „{name}“ nach rechts.');
  });
});

describe('ein Handgriff, der von der Seite wegführt', () => {
  const LEISTE = {
    text: 'kuecheLeiste',
    ziel: () => document.querySelector('main'),
    ereignis: 'click',
    trifft: (el) => Boolean(el.closest('button')),
    verlaesst: true,
  };

  test('beendet die Einführung im selben Augenblick: Danach steht die Seite nicht mehr da, auf der sie es melden könnte', () => {
    oeffne([TIPPEN, LEISTE]);
    fireEvent.click(document.getElementById('pille'));
    vor(1000);
    expect(karte()).toHaveTextContent('Schritt 2 von 2');
    expect(onEnde).not.toHaveBeenCalled();

    fireEvent.click(document.getElementById('daneben'));
    // Ohne ein weiteres Bild abzuwarten, und der Tipp kam bei der Seite an
    expect(onEnde).toHaveBeenCalledWith('fertig');
    expect(geklickt).toHaveBeenCalledWith('daneben');
    vor(2000);
    expect(onEnde).toHaveBeenCalledTimes(1);
  });

  test('zählt nur, wo der Schritt es sagt: Ein Tipp auf den Rand der Stelle beendet nichts', () => {
    oeffne([LEISTE]);
    fireEvent.click(document.getElementById('kachel'));
    vor(1000);
    expect(onEnde).not.toHaveBeenCalled();
    expect(karte()).toHaveTextContent('Schritt 1 von 1');
  });
});

test('der Punkt zum Wischen kennt die Richtung des Schritts', () => {
  oeffne([{ ...WISCHEN, richtung: 'links' }]);
  expect(wurzel()).toHaveAttribute('data-geste', 'wischen');
  expect(wurzel()).toHaveAttribute('data-richtung', 'links');
});

describe('ein Tipp ohne Wirkung: Die Vorschau beginnt an dem Knopf, um den es geht', () => {
  const VORSCHAU = { text: 'menueKurzbefehl', ziel: () => document.getElementById('pille'), ereignis: 'click', ohneWirkung: true };

  test('der Tipp zählt, kommt bei der Seite aber nicht an', () => {
    oeffne([VORSCHAU, WISCHEN]);
    expect(karte()).toHaveTextContent('Mit „Neue Rezepte“ schickst du Rezepte aus anderen Apps ins Kochbuch.');

    fireEvent.click(screen.getByRole('button', { name: 'Neue Rezepte' }));
    expect(geklickt).not.toHaveBeenCalled();
    vor(300);
    expect(karte()).toHaveTextContent('Schritt 2 von 2');
  });

  test('die Stelle blendet gleich aus: Auf der Seite hat sich nichts getan, was man ansehen müsste', () => {
    oeffne([VORSCHAU, WISCHEN]);
    fireEvent.click(screen.getByRole('button', { name: 'Neue Rezepte' }));
    vor(50);
    expect(wurzel()).toHaveAttribute('data-blende', 'zu');
    expect(karte()).toHaveTextContent('Schritt 1 von 2');
  });

  test('ein Tipp daneben zählt nicht', () => {
    oeffne([VORSCHAU, WISCHEN]);
    fireEvent.click(screen.getByRole('button', { name: 'Rezept öffnen' }));
    vor(1000);
    expect(geklickt).not.toHaveBeenCalled();
    expect(karte()).toHaveTextContent('Schritt 1 von 2');
  });

  test('auch was dem Klick vorausgeht, kommt bei der Seite nicht an: Ein Knopf, der auf Halten hört, merkt nichts', () => {
    oeffne([VORSCHAU, WISCHEN]);
    const knopf = screen.getByRole('button', { name: 'Neue Rezepte' });
    const gedrueckt = jest.fn();
    ['touchstart', 'touchend', 'pointerdown', 'mousedown', 'keydown', 'contextmenu'].forEach((art) => knopf.addEventListener(art, gedrueckt));

    // Nicht verworfen (dispatchEvent meldet true): Der Browser macht aus der Berührung noch den Klick, den die Einführung zählt
    expect(fireEvent.touchStart(knopf, { touches: [{ clientX: 10, clientY: 10 }] })).toBe(true);
    expect(fireEvent.touchEnd(knopf, { touches: [] })).toBe(true);
    expect(fireEvent.pointerDown(knopf)).toBe(true);
    expect(fireEvent.mouseDown(knopf)).toBe(true);
    expect(fireEvent.keyDown(knopf, { key: 'Enter' })).toBe(true);
    // Das Menü eines langen Drucks bleibt ganz aus
    expect(fireEvent.contextMenu(knopf)).toBe(false);
    expect(gedrueckt).not.toHaveBeenCalled();
    expect(karte()).toHaveTextContent('Schritt 1 von 2');

    fireEvent.click(knopf);
    vor(300);
    expect(geklickt).not.toHaveBeenCalled();
    expect(karte()).toHaveTextContent('Schritt 2 von 2');
  });
});

describe('ein Tipp, der die Stelle selbst wegnimmt: das Kreuz eines Fensters, das sofort schließt', () => {
  function Fenster() {
    const [offen, setOffen] = useState(true);
    if (!offen) return null;
    return <button id="kreuz" onClick={() => { geklickt('kreuz'); setOffen(false); }}>Fenster schließen</button>;
  }
  const KREUZ = { text: 'kochbuchSuche', ziel: () => document.getElementById('kreuz'), ereignis: 'click' };

  function oeffneMitFenster(schritte) {
    renderWithProviders(
      <>
        <Seite />
        <Fenster />
        <SeitenEinfuehrung schritte={schritte} onEnde={onEnde} />
      </>
    );
    vor(50);
  }

  test('zählt, obwohl es die Stelle danach nicht mehr gibt; der Rahmen blendet gleich aus, und es geht ohne Wartezeit weiter', () => {
    oeffneMitFenster([KREUZ, TIPPEN]);
    expect(karte()).toHaveTextContent('Schritt 1 von 2');

    fireEvent.click(screen.getByRole('button', { name: 'Fenster schließen' }));
    expect(geklickt).toHaveBeenCalledWith('kreuz');
    expect(document.getElementById('kreuz')).toBeNull();
    vor(50);
    expect(wurzel()).toHaveAttribute('data-blende', 'zu');
    expect(karte()).toHaveTextContent('Schritt 1 von 2');
    vor(250);
    expect(karte()).toHaveTextContent('Schritt 2 von 2');
    expect(karte()).toHaveTextContent('Mit „Neue Rezepte“ sortierst du das Kochbuch neu.');
  });

  test('nennt der Schritt, was danach dasteht (`danach`), bleibt das hell, so lange der Schritt es sagt (`nachklang`)', () => {
    const messen = jest.spyOn(Element.prototype, 'getBoundingClientRect').mockImplementation(function miss() {
      const x = this.id === 'pille' ? 300 : 100;
      return { left: x, top: 200, right: x + 80, bottom: 240, width: 80, height: 40 };
    });
    // Die Rezeptsuche des Formulars: Die Wahl schließt sie, und das Rezept steht in der Zeile darunter
    oeffneMitFenster([{ ...KREUZ, danach: () => document.getElementById('pille'), nachklang: 1000 }, WISCHEN]);
    expect(wurzel().style.getPropertyValue('--x')).toBe('92px');

    fireEvent.click(screen.getByRole('button', { name: 'Fenster schließen' }));
    vor(50);
    expect(wurzel().style.getPropertyValue('--x')).toBe('292px');
    // Rahmen und Karte kommen nicht mit, sie gehörten zum Fenster (SeitenEinfuehrung.css)
    expect(wurzel()).toHaveAttribute('data-versetzt');
    vor(700);
    expect(wurzel()).toHaveAttribute('data-blende', 'getan');
    expect(karte()).toHaveTextContent('Schritt 1 von 2');
    vor(350);
    expect(karte()).toHaveTextContent('Schritt 2 von 2');
    messen.mockRestore();
  });

  // Die Wahl im Fenster schließt es (das Rezept dazunehmen im Kochmodus): Abgelesen wird an der Seite, was danach dasteht
  const WAHL = {
    text: 'kochbuchSuche', ziel: () => document.getElementById('kreuz'), erledigt: () => !document.getElementById('kreuz'), geduld: 6000,
  };

  test('auch an der Seite abgelesen (`nimmtStelleWeg`): Es geht gleich weiter, ohne die Geduld des Schritts abzuwarten', () => {
    oeffneMitFenster([{ ...WAHL, nimmtStelleWeg: true }, TIPPEN]);
    expect(karte()).toHaveTextContent('Schritt 1 von 2');
    fireEvent.click(screen.getByRole('button', { name: 'Fenster schließen' }));
    vor(50);
    expect(wurzel()).toHaveAttribute('data-blende', 'zu');
    vor(250);
    expect(karte()).toHaveTextContent('Schritt 2 von 2');
  });

  test('ohne `nimmtStelleWeg` wartet der Schritt auf seine Stelle: Verschwunden heißt nicht erledigt', () => {
    oeffneMitFenster([WAHL, TIPPEN]);
    fireEvent.click(screen.getByRole('button', { name: 'Fenster schließen' }));
    vor(3000);
    expect(karte()).toHaveTextContent('Schritt 1 von 2');
  });

  test('`nimmtStelleWeg` zählt erst, wenn die Stelle einmal dastand', () => {
    oeffne([{ ...WAHL, nimmtStelleWeg: true, geduld: 2000 }, TIPPEN]);
    vor(1000);
    expect(karte()).toBeNull();
  });

  test('als letzter Schritt ist die Einführung damit zu Ende, und sie gilt als gesehen', () => {
    oeffneMitFenster([KREUZ]);
    fireEvent.click(screen.getByRole('button', { name: 'Fenster schließen' }));
    vor(300);
    expect(onEnde).toHaveBeenCalledWith('fertig');
    expect(onEnde).toHaveBeenCalledTimes(1);
  });
});

describe('ein Fenster der App als Stelle: hell und scharf im Rahmen, der Ring an seinem Kreuz (regeln.md R12)', () => {
  const NULL = { left: 0, top: 0, right: 0, bottom: 0 };
  let masse;
  let messen;
  let hoehe;

  // Das Fenster zeichnet sein Kreuz von sich aus neu (von außen angestoßen: Die Seite selbst ist gesperrt)
  let zeichneKreuzNeu;

  // `bleibt`: Das Fenster schließt mit einer Bewegung und steht nach dem Tipp noch einen Augenblick da
  // Das Fenster geht erst auf, wenn die Seite es öffnet (`zuerstZu`)
  let oeffneFenster;

  // `mitGrund`: Das Fenster steht wie in der App in seinem Grund (DialogHuelle.js); `rollt`: Sein Inhalt ist eine Liste, die rollt
  function Fenster({ bleibt, mitGrund, zuerstZu, rollt }) {
    const [offen, setOffen] = useState(!zuerstZu);
    const [fassung, setFassung] = useState(0);
    zeichneKreuzNeu = () => setFassung((zahl) => zahl + 1);
    oeffneFenster = () => setOffen(true);
    if (!offen) return null;
    const fenster = (
      <div id="fenster" role="dialog" aria-modal="true" aria-label="Kochtagebuch" style={rollt ? { overflowY: 'auto' } : undefined}>
        <button key={fassung} id="kreuz" onClick={() => { geklickt('kreuz'); if (!bleibt) setOffen(false); }}>Fenster schließen</button>
        <button id="drin" onClick={() => geklickt('drin')}>Kochdatum speichern</button>
      </div>
    );
    return mitGrund ? <div id="grund" data-dialog-grund="">{fenster}</div> : fenster;
  }
  const FENSTER = {
    text: 'kochbuchSuche',
    fenster: '#fenster',
    ziel: () => document.getElementById('fenster'),
    bedienbar: () => document.getElementById('kreuz'),
    ring: true,
    ereignis: 'click',
    ohneNachklang: true,
  };
  const oeffneMitFenster = (schritte, props) => {
    const ansicht = renderWithProviders(
      <>
        <Seite />
        <Fenster {...props} />
        <SeitenEinfuehrung schritte={schritte} onEnde={onEnde} />
      </>
    );
    vor(50);
    return ansicht;
  };
  const werte = (...namen) => namen.map((name) => wurzel().style.getPropertyValue(name));
  const grund = () => document.getElementById('grund');
  const platz = () => grund().style.getPropertyValue('--einfuehrung-platz');

  beforeEach(() => {
    masse = {
      fenster: { left: 40, top: 200, right: 360, bottom: 500 },
      kreuz: { left: 310, top: 210, right: 350, bottom: 250 },
    };
    messen = jest.spyOn(Element.prototype, 'getBoundingClientRect').mockImplementation(function miss() {
      return masse[this.id] || NULL;
    });
    hoehe = jest.spyOn(HTMLElement.prototype, 'offsetHeight', 'get').mockReturnValue(120);
  });

  afterEach(() => {
    messen.mockRestore();
    hoehe.mockRestore();
  });

  test('der Rahmen steht um das ganze Fenster, der Ring um sein Kreuz; antippen lässt sich nur das Kreuz', () => {
    oeffneMitFenster([FENSTER, TIPPEN]);
    expect(wurzel()).not.toHaveAttribute('hidden');
    expect(werte('--x', '--y', '--w', '--h')).toEqual(['32px', '192px', '336px', '316px']);
    expect(wurzel()).toHaveAttribute('data-ring', 'ja');
    expect(werte('--ring-x', '--ring-y', '--ring-w', '--ring-h')).toEqual(['306px', '206px', '48px', '48px']);

    fireEvent.click(screen.getByRole('button', { name: 'Kochdatum speichern' }));
    expect(geklickt).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole('button', { name: 'Fenster schließen' }));
    expect(geklickt).toHaveBeenCalledWith('kreuz');

    // Ohne Nachklang weiter; der nächste Schritt hat keinen Ring mehr
    vor(300);
    expect(karte()).toHaveTextContent('Schritt 2 von 2');
    expect(wurzel()).not.toHaveAttribute('data-ring');
  });

  test('ohne `ring` bleibt es beim Rahmen: Der Ring gehört nur dorthin, wo ein Teil der Stelle gemeint ist', () => {
    oeffneMitFenster([{ ...FENSTER, ring: false }]);
    expect(wurzel()).toHaveAttribute('data-stelle', 'ja');
    expect(wurzel()).not.toHaveAttribute('data-ring');
  });

  test('die Karte mit dem Satz steht neben dem Fenster: darunter, wenn dort Platz ist, sonst darüber', () => {
    oeffneMitFenster([FENSTER]);
    expect(wurzel()).toHaveAttribute('data-lage', 'unten');

    Object.assign(masse.fenster, { top: 300, bottom: 700 });
    Object.assign(masse.kreuz, { top: 310, bottom: 350 });
    vor(50);
    expect(wurzel()).toHaveAttribute('data-lage', 'oben');
  });

  test('passt sie nur knapp daneben, steht sie am Rand des Bildschirms und liegt noch nicht auf dem Fenster', () => {
    // Unter dem Rahmen bleiben 146: Die Karte (120) braucht bequem 152, knapp 142
    Object.assign(masse.fenster, { top: 100, bottom: 614 });
    Object.assign(masse.kreuz, { top: 110, bottom: 150 });
    oeffneMitFenster([FENSTER]);
    expect(wurzel()).toHaveAttribute('data-lage', 'unten');

    // Dasselbe über dem Fenster
    Object.assign(masse.fenster, { top: 154, bottom: 700 });
    Object.assign(masse.kreuz, { top: 164, bottom: 204 });
    vor(50);
    expect(wurzel()).toHaveAttribute('data-lage', 'oben');
  });

  test('füllt das Fenster den Bildschirm, steht die Karte am Rand gegenüber dem Kreuz, nie auf ihm und nicht mitten im Fenster', () => {
    Object.assign(masse.fenster, { top: 60, bottom: 720 });
    Object.assign(masse.kreuz, { top: 70, bottom: 110 });
    oeffneMitFenster([FENSTER]);
    expect(wurzel()).toHaveAttribute('data-lage', 'unten');

    // Ein Fenster, das unten schließt
    Object.assign(masse.kreuz, { top: 670, bottom: 710 });
    vor(50);
    expect(wurzel()).toHaveAttribute('data-lage', 'oben');
  });

  describe('ein Fenster in seinem Grund (DialogHuelle) macht der Karte Platz', () => {
    // Der Platz hängt am Satz der Karte: Es gibt ihn ein Bild, nachdem React sie gezeichnet hat
    const oeffneMitGrund = (schritte, props) => {
      const ansicht = oeffneMitFenster(schritte, { mitGrund: true, ...props });
      vor(50);
      return ansicht;
    };
    // Wie in der App: Mit ihrem Ende verschwindet die Einführung, das Fenster bleibt offen
    function Ansicht() {
      const [laeuft, setLaeuft] = useState(true);
      return (
        <>
          <Fenster mitGrund />
          {laeuft && <SeitenEinfuehrung schritte={[FENSTER]} onEnde={(wie) => { onEnde(wie); setLaeuft(false); }} />}
        </>
      );
    }
    const oeffneWieInDerApp = () => {
      renderWithProviders(<Ansicht />);
      vor(50);
      vor(50);
    };

    test('am Grund stehen Attribut und Maß: so viel, dass die Karte (120) mit Abstand unter dem Rahmen steht', () => {
      oeffneMitGrund([FENSTER]);
      expect(grund()).toHaveAttribute('data-einfuehrung-platz');
      // Karte 120, darüber und darunter je 16, dazu der Rand des Rahmens (8)
      expect(platz()).toBe('160px');
    });

    describe('das Fenster ist danach niedriger', () => {
      const nachgerollt = () => Element.prototype.scrollIntoView.mock.contexts;

      beforeEach(() => {
        Element.prototype.scrollIntoView = jest.fn();
      });

      afterEach(() => {
        delete Element.prototype.scrollIntoView;
      });

      test('steht die Stelle mit dem Ring in einer Liste darin, die rollt (eine Zeile der Einkaufsliste), rollt sie ins Bild', () => {
        jest.spyOn(Element.prototype, 'scrollHeight', 'get').mockReturnValue(500);
        oeffneMitGrund([FENSTER], { rollt: true });
        expect(nachgerollt()).toContain(document.getElementById('kreuz'));
        expect(Element.prototype.scrollIntoView).toHaveBeenCalledWith({ block: 'nearest' });
      });

      test('steht sie fest im Fenster (sein Kreuz), rollt nichts', () => {
        oeffneMitGrund([FENSTER]);
        expect(grund()).toHaveAttribute('data-einfuehrung-platz');
        expect(nachgerollt()).not.toContain(document.getElementById('kreuz'));
      });
    });

    test('das Maß hängt am Satz: Wird die Karte höher, wächst der Platz mit', () => {
      oeffneMitGrund([FENSTER]);
      hoehe.mockReturnValue(142);
      vor(50);
      expect(platz()).toBe('182px');
    });

    test('öffnet der Handgriff das Fenster des nächsten Schritts, macht es gleich Platz: erst geschätzt, dann genau nach seinem Satz', () => {
      oeffneMitGrund([TIPPEN, FENSTER], { zuerstZu: true });

      // Der Tipp öffnet das Fenster. Die Karte zeigt noch den ersten Satz: Ihre Höhe (120) ist die Schätzung
      fireEvent.click(screen.getByRole('button', { name: 'Neue Rezepte' }));
      act(() => oeffneFenster());
      vor(50);
      expect(karte()).toHaveTextContent('Schritt 1 von 2');
      expect(platz()).toBe('160px');

      // Der zweite Satz ist länger. Die Schätzung bleibt, bis die Karte ihn zeigt: Das Fenster rückt höchstens einmal nach
      hoehe.mockReturnValue(142);
      vor(450);
      expect(karte()).toHaveTextContent('Schritt 2 von 2');
      expect(platz()).toBe('160px');
      expect(wurzel()).toHaveAttribute('data-blende', 'zu');

      vor(50);
      expect(platz()).toBe('182px');
      expect(wurzel()).toHaveAttribute('data-blende', 'auf');
    });

    test('das nächste Fenster macht seinen eigenen Platz, auch wenn die Karte dort gleich hoch ist', () => {
      oeffneMitGrund([FENSTER, FENSTER]);
      const erstes = grund();
      fireEvent.click(screen.getByRole('button', { name: 'Fenster schließen' }));
      expect(grund()).toBeNull();

      act(() => oeffneFenster());
      vor(400);
      expect(karte()).toHaveTextContent('Schritt 2 von 2');
      vor(50);
      expect(grund()).not.toBe(erstes);
      expect(platz()).toBe('160px');
    });

    test('steht das Fenster des nächsten Schritts nicht da, bleibt alles, wie es ist', () => {
      oeffneMitGrund([TIPPEN, FENSTER], { zuerstZu: true });
      fireEvent.click(screen.getByRole('button', { name: 'Neue Rezepte' }));
      vor(300);
      expect(grund()).toBeNull();
      expect(document.querySelector('[data-einfuehrung-platz]')).toBeNull();
    });

    test('die Karte steht dann unter dem Fenster, auch wenn dort einen Bruchteil weniger frei ist, als sie braucht', () => {
      // Das Fenster endet 160 über dem unteren Rand (768): Unter dem Rahmen bleiben 152, so viel braucht die Karte bequem. Auf
      // einem Bildschirm mit krummen Maßen fehlt davon ein Bruchteil; über dem Fenster wäre reichlich Platz
      Object.assign(masse.fenster, { top: 300, bottom: 608.3 });
      Object.assign(masse.kreuz, { top: 310, bottom: 350 });
      oeffneMitGrund([FENSTER]);
      expect(wurzel()).toHaveAttribute('data-lage', 'unten');
    });

    test('der Platz bleibt, solange das Fenster nach dem Tipp noch dasteht: Es spränge sonst, während es ausblendet', () => {
      const { unmount } = oeffneMitGrund([FENSTER, TIPPEN], { bleibt: true });
      fireEvent.click(screen.getByRole('button', { name: 'Fenster schließen' }));
      vor(300);
      expect(grund()).toHaveAttribute('data-einfuehrung-platz');

      // Mit der Einführung endet er
      const nochDa = grund();
      unmount();
      expect(nochDa).not.toHaveAttribute('data-einfuehrung-platz');
      expect(nochDa.style.getPropertyValue('--einfuehrung-platz')).toBe('');
    });

    test('wer „Überspringen“ tippt, solange das Fenster offen ist, bekommt es zurück, wie es war', () => {
      oeffneWieInDerApp();
      expect(platz()).toBe('160px');

      fireEvent.click(screen.getByRole('button', { name: 'Überspringen' }));
      expect(onEnde).toHaveBeenCalledWith('uebersprungen');
      expect(wurzel()).toBeNull();
      expect(grund()).not.toHaveAttribute('data-einfuehrung-platz');
      expect(platz()).toBe('');
    });

    test('ohne Ring macht ein Fenster keinen Platz: Dann ist ein Knopf darin die Stelle, und die Karte steht neben ihm', () => {
      oeffneMitGrund([{ ...FENSTER, ring: false }]);
      expect(wurzel()).toHaveAttribute('data-stelle', 'ja');
      expect(grund()).not.toHaveAttribute('data-einfuehrung-platz');
    });

    test('am Grund steht das Attribut leer: Daran hängt der Platz unter dem Fenster (SeitenEinfuehrung.css)', () => {
      oeffneMitGrund([FENSTER]);
      expect(grund().getAttribute('data-einfuehrung-platz')).toBe('');
    });

    describe('auf einem niedrigen Bildschirm (ein Handy quer)', () => {
      let vorher;
      beforeEach(() => {
        vorher = window.innerHeight;
        window.innerHeight = 400;
      });
      afterEach(() => {
        window.innerHeight = vorher;
      });

      test('macht das Fenster keinen Platz, ihm bliebe zu wenig Höhe; im Bild bleibt es trotzdem (`ohne`)', () => {
        oeffneMitGrund([FENSTER]);
        expect(wurzel()).toHaveAttribute('data-stelle', 'ja');
        expect(grund()).toHaveAttribute('data-einfuehrung-platz', 'ohne');
        expect(platz()).toBe('0px');
      });

      test('wird der Bildschirm wieder hoch (das Handy steht wieder aufrecht), macht das Fenster Platz', () => {
        oeffneMitGrund([FENSTER]);
        window.innerHeight = vorher;
        vor(50);
        expect(grund().getAttribute('data-einfuehrung-platz')).toBe('');
        expect(platz()).toBe('160px');
      });

      test('nach „Überspringen“ ist das Fenster wieder, wie die App es zeigt', () => {
        oeffneWieInDerApp();
        expect(grund()).toHaveAttribute('data-einfuehrung-platz', 'ohne');
        fireEvent.click(screen.getByRole('button', { name: 'Überspringen' }));
        expect(wurzel()).toBeNull();
        expect(grund()).not.toHaveAttribute('data-einfuehrung-platz');
        expect(platz()).toBe('');
      });
    });

    test('wird der Bildschirm niedrig, während das Fenster dasteht (das Handy wird gedreht), bleibt es im Bild, ohne Platz', () => {
      const vorher = window.innerHeight;
      oeffneMitGrund([FENSTER]);
      expect(platz()).toBe('160px');
      window.innerHeight = 400;
      vor(50);
      expect(grund()).toHaveAttribute('data-einfuehrung-platz', 'ohne');
      window.innerHeight = vorher;
    });
  });

  test('steht das Fenster schon, sein Kreuz aber noch nicht, wartet der Schritt darauf', () => {
    let kreuzDa = false;
    oeffneMitFenster([{ ...FENSTER, bedienbar: () => (kreuzDa ? document.getElementById('kreuz') : null) }]);
    expect(wurzel()).toHaveAttribute('data-stelle', 'nein');

    kreuzDa = true;
    vor(50);
    expect(wurzel()).toHaveAttribute('data-stelle', 'ja');
    fireEvent.click(screen.getByRole('button', { name: 'Fenster schließen' }));
    expect(geklickt).toHaveBeenCalledWith('kreuz');
  });

  test('zeichnet das Fenster sein Kreuz neu, findet der Schritt es wieder', () => {
    oeffneMitFenster([FENSTER, TIPPEN]);
    const altes = document.getElementById('kreuz');
    act(() => zeichneKreuzNeu());
    expect(document.getElementById('kreuz')).not.toBe(altes);
    vor(50);

    fireEvent.click(screen.getByRole('button', { name: 'Fenster schließen' }));
    expect(geklickt).toHaveBeenCalledWith('kreuz');
    vor(300);
    expect(karte()).toHaveTextContent('Schritt 2 von 2');
  });

  test('schließt das Fenster mit einer Bewegung, blendet der Rahmen trotzdem gleich aus', () => {
    oeffneMitFenster([FENSTER, TIPPEN], { bleibt: true });
    fireEvent.click(screen.getByRole('button', { name: 'Fenster schließen' }));
    expect(document.getElementById('fenster')).not.toBeNull();
    vor(50);
    expect(wurzel()).toHaveAttribute('data-blende', 'zu');
  });
});

describe('ein Schritt mit Bildschirmfoto: was außerhalb der App folgt (regeln.md R11)', () => {
  const FOTO = {
    text: 'menueSeite',
    bild: { src: '/einfuehrung/eins.webp', breite: 1000, hoehe: 2000, alt: 'menueSeiteBild', stelle: { x: 100, y: 1500, w: 800, h: 200 } },
  };
  const ZWEITES = {
    text: 'menueApp',
    bild: { src: '/einfuehrung/zwei.webp', breite: 1000, hoehe: 2000, alt: 'menueAppBild', stelle: { x: 50, y: 1800, w: 900, h: 100 } },
  };
  const foto = () => document.querySelector('.seiten-einfuehrung__foto img');
  const stelle = () => document.querySelector('.seiten-einfuehrung__bildstelle');
  // jsdom lädt keine Bilder: Das Foto meldet sich hier von Hand
  const lade = () => {
    fireEvent.load(foto());
    vor(50);
  };

  test('zeigt das Foto mit seinem Satz; die Stelle liegt dort, wo der Schritt sie nennt', () => {
    oeffne([FOTO, TIPPEN]);
    expect(foto()).toHaveAttribute('src', '/einfuehrung/eins.webp');
    expect(foto()).toHaveAttribute('alt', 'Bildschirmfoto: die Seite des Kurzbefehls „Rezept hinzufügen“ mit dem Knopf „Kurzbefehl erhalten“');
    // Solange das Foto lädt, gibt es keine Stelle und nichts zu sehen
    expect(stelle()).toBeNull();
    expect(wurzel()).toHaveAttribute('hidden');

    lade();
    expect(wurzel()).not.toHaveAttribute('hidden');
    expect(wurzel()).toHaveAttribute('data-bild');
    expect(wurzel()).toHaveAttribute('data-stelle', 'ja');
    expect(stelle()).toHaveStyle({ left: '10%', top: '75%', width: '80%', height: '10%' });
    expect(screen.getByRole('button', { name: 'Weiter' })).toBe(stelle());
    expect(karte()).toHaveTextContent('Schritt 1 von 2');
    expect(karte()).toHaveTextContent('Zuerst öffnet sich diese Seite. Dort tippst du auf „Kurzbefehl erhalten“.');
  });

  test('der Rahmen liegt um die Stelle im Foto, enger als um eine Stelle der Seite, die Karte darüber', () => {
    const messen = jest.spyOn(Element.prototype, 'getBoundingClientRect').mockImplementation(function miss() {
      return this.hasAttribute('data-bildstelle')
        ? { left: 100, top: 600, right: 300, bottom: 650, width: 200, height: 50 }
        : { left: 0, top: 0, right: 0, bottom: 0, width: 0, height: 0 };
    });
    const hoehe = jest.spyOn(HTMLElement.prototype, 'offsetHeight', 'get').mockReturnValue(140);
    oeffne([FOTO]);
    lade();
    vor(50);
    expect(['--x', '--y', '--w', '--h'].map((name) => wurzel().style.getPropertyValue(name))).toEqual(['94px', '594px', '212px', '62px']);
    // Unter dem Knopf ist kein Platz (jsdom: 1024 × 768)
    expect(wurzel()).toHaveAttribute('data-lage', 'oben');
    messen.mockRestore();
    hoehe.mockRestore();
  });

  test('ein Tipp auf die Stelle im Foto führt weiter, ein Tipp daneben nicht', () => {
    oeffne([FOTO, TIPPEN]);
    lade();
    fireEvent.click(foto());
    fireEvent.click(screen.getByRole('button', { name: 'Rezept öffnen' }));
    vor(1000);
    expect(karte()).toHaveTextContent('Schritt 1 von 2');
    expect(geklickt).not.toHaveBeenCalled();

    fireEvent.click(stelle());
    // Ohne Augenblick zum Hinsehen: Im Foto ändert sich nichts
    vor(50);
    expect(wurzel()).toHaveAttribute('data-blende', 'zu');
    vor(250);
    expect(karte()).toHaveTextContent('Schritt 2 von 2');
    expect(karte()).toHaveTextContent('Mit „Neue Rezepte“ sortierst du das Kochbuch neu.');
    expect(foto()).toBeNull();
    expect(wurzel()).not.toHaveAttribute('data-bild');
  });

  test('das nächste Foto bekommt seine Stelle erst, wenn es selbst geladen ist', () => {
    oeffne([FOTO, ZWEITES]);
    lade();
    fireEvent.click(stelle());
    vor(300);
    expect(karte()).toHaveTextContent('Schritt 2 von 2');
    expect(foto()).toHaveAttribute('src', '/einfuehrung/zwei.webp');
    expect(stelle()).toBeNull();
    expect(wurzel()).toHaveAttribute('data-stelle', 'nein');

    lade();
    expect(stelle()).toHaveStyle({ left: '5%', top: '90%', width: '90%', height: '5%' });
    expect(wurzel()).toHaveAttribute('data-stelle', 'ja');
    fireEvent.click(stelle());
    vor(300);
    expect(onEnde).toHaveBeenCalledWith('fertig');
  });

  test('lädt das Foto nicht, entfällt der Schritt nach kurzer Wartezeit', () => {
    oeffne([TIPPEN, FOTO, WISCHEN]);
    fireEvent.click(screen.getByRole('button', { name: 'Neue Rezepte' }));
    vor(500);
    expect(karte()).toHaveTextContent('Schritt 2 von 3');
    vor(2600);
    expect(karte()).toHaveTextContent('Schritt 3 von 3');
    expect(foto()).toBeNull();
  });
});

describe('eine Übung: Die Seite führt den Handgriff aus, speichert aber nichts (regeln.md R12)', () => {
  const UEBUNG = 'data-einfuehrung-uebung';
  const kachel = () => document.getElementById('kachel');
  const melde = (was) => act(() => { meldeUebung(kachel(), was); });
  const UEBEN = {
    text: 'atelierParken',
    geste: 'wischen',
    uebung: true,
    ziel: kachel,
    ereignis: GEUEBT,
    trifft: (stelle, ereignis) => ereignis.detail === 'rechts',
  };

  test('solange der Schritt seine Stelle zeigt, trägt sie das Zeichen der Übung; andere Schritte setzen es nicht', () => {
    oeffne([TIPPEN, UEBEN]);
    expect(document.querySelector(`[${UEBUNG}]`)).toBeNull();
    fireEvent.click(document.getElementById('pille'));
    vor(1000);
    expect(karte()).toHaveTextContent('Schritt 2 von 2');
    expect(kachel()).toHaveAttribute(UEBUNG);
    expect(istUebung(kachel())).toBe(true);
  });

  test('es zählt nur die Meldung, die der Schritt erwartet; mit ihr ist die Übung vorbei, noch ehe es weitergeht', () => {
    oeffne([UEBEN, TIPPEN]);
    melde('links');
    vor(1000);
    expect(karte()).toHaveTextContent('Schritt 1 von 2');
    expect(kachel()).toHaveAttribute(UEBUNG);

    melde('rechts');
    vor(50);
    expect(kachel()).not.toHaveAttribute(UEBUNG);
    vor(1000);
    expect(karte()).toHaveTextContent('Schritt 2 von 2');
  });

  test('nach „Überspringen“ übt die Seite nicht mehr: Was dann geschieht, speichert sie wie immer', () => {
    const { unmount } = oeffne([UEBEN]);
    expect(kachel()).toHaveAttribute(UEBUNG);
    fireEvent.click(screen.getByRole('button', { name: 'Überspringen' }));
    expect(onEnde).toHaveBeenCalledWith('uebersprungen');
    // Die App nimmt die Einführung danach vom Bildschirm (app/Hauptapp.js)
    const stelle = kachel();
    unmount();
    expect(stelle).not.toHaveAttribute(UEBUNG);
  });

  test('tritt die Einführung hinter ein Fenster der App zurück, ist die Seite frei und übt nicht; danach wieder', () => {
    oeffne([UEBEN]);
    const fenster = document.createElement('div');
    fenster.setAttribute('role', 'dialog');
    fenster.setAttribute('aria-modal', 'true');
    document.body.appendChild(fenster);
    vor(300);
    expect(wurzel()).toHaveAttribute('hidden');
    expect(kachel()).not.toHaveAttribute(UEBUNG);

    fenster.remove();
    vor(300);
    expect(wurzel()).not.toHaveAttribute('hidden');
    expect(kachel()).toHaveAttribute(UEBUNG);
  });
});

describe('eine nachgebaute Stelle: Die Seite zeigt sie nur, solange ihr Schritt dran ist (regeln.md R14)', () => {
  const geoeffnet = jest.fn();

  // Den Knopf hat die Seite erst mit Daten; fragt die Einführung nach ihm, zeichnet sie ihn trotzdem
  function SeiteMitNachbau() {
    const gefragt = useNachbau('atelier-tagesmenue');
    return gefragt ? <button id="nachbau" onClick={geoeffnet}>Zum Tagesmenü</button> : null;
  }

  const NACHBAU = {
    text: 'atelierTagesmenue',
    nachbau: 'atelier-tagesmenue',
    ziel: () => document.getElementById('nachbau'),
    ereignis: 'click',
    ohneWirkung: true,
    geduld: 600,
  };
  const nachbau = () => document.getElementById('nachbau');

  // Die App nimmt die Einführung vom Bildschirm, sobald sie zu Ende ist (app/Hauptapp.js); die Seite bleibt stehen
  const MitSeite = ({ schritte, einfuehrung = true }) => (
    <>
      <Seite />
      <SeiteMitNachbau />
      {einfuehrung ? <SeitenEinfuehrung schritte={schritte} onEnde={onEnde} /> : null}
    </>
  );

  function oeffneMitNachbau(schritte) {
    const ansicht = renderWithProviders(<MitSeite schritte={schritte} />);
    vor(50);
    return ansicht;
  }

  test('vor ihrem Schritt gibt es die Stelle nicht; im Schritt steht sie da, und der Satz erklärt sie', () => {
    oeffneMitNachbau([TIPPEN, NACHBAU]);
    expect(nachbau()).toBeNull();

    fireEvent.click(document.getElementById('pille'));
    vor(1000);
    expect(karte()).toHaveTextContent('Schritt 2 von 2');
    expect(nachbau()).toBeInTheDocument();
    expect(karte()).toHaveTextContent('Gibt es in einer gemeinsamen Sammlung Kandidaten, führt dieser Knopf zu ihnen');
  });

  test('der Tipp zählt, öffnet aber nichts; mit dem nächsten Schritt ist die Stelle wieder weg', () => {
    oeffneMitNachbau([NACHBAU, WISCHEN]);
    fireEvent.click(nachbau());
    expect(geoeffnet).not.toHaveBeenCalled();
    vor(300);
    expect(karte()).toHaveTextContent('Schritt 2 von 2');
    expect(nachbau()).toBeNull();
  });

  test('ist es der letzte Schritt, ist die Einführung mit dem Tipp zu Ende, und die Stelle geht mit ihr', () => {
    const { rerender } = oeffneMitNachbau([NACHBAU]);
    fireEvent.click(nachbau());
    vor(300);
    expect(geoeffnet).not.toHaveBeenCalled();
    expect(onEnde).toHaveBeenCalledWith('fertig');
    rerender(<MitSeite schritte={[NACHBAU]} einfuehrung={false} />);
    expect(nachbau()).toBeNull();
  });

  test('nach „Überspringen“ steht die Stelle nicht mehr da, die Seite schon', () => {
    const { rerender } = oeffneMitNachbau([NACHBAU]);
    expect(nachbau()).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Überspringen' }));
    expect(onEnde).toHaveBeenCalledWith('uebersprungen');
    rerender(<MitSeite schritte={[NACHBAU]} einfuehrung={false} />);
    expect(nachbau()).toBeNull();
    expect(document.getElementById('pille')).toBeInTheDocument();
  });

  test('zeichnet die Seite die Stelle nicht (kein Stapel), entfällt der Schritt', () => {
    renderWithProviders(
      <>
        <Seite />
        <SeitenEinfuehrung schritte={[NACHBAU, TIPPEN]} onEnde={onEnde} />
      </>
    );
    vor(50);
    vor(700);
    expect(karte()).toHaveTextContent('Schritt 2 von 2');
  });
});

describe('eine Übung über mehrere Schritte: Sie läuft, solange einer von ihnen dran ist (uebungslauf.js)', () => {
  // Was die Seite nacheinander erfährt: So fiele eine Pause zwischen zwei Schritten auf
  let verlauf = [];

  function SeiteMitUebung() {
    const laeuft = useUebungslauf('kochen');
    verlauf.push(laeuft);
    return <output id="uebungslauf">{laeuft ? 'läuft' : 'ruht'}</output>;
  }

  const UEBT_TIPPEN = { ...TIPPEN, uebungslauf: 'kochen' };
  const UEBT_WISCHEN = { ...WISCHEN, uebungslauf: 'kochen' };
  const stand = () => document.getElementById('uebungslauf').textContent;

  // Die App nimmt die Einführung vom Bildschirm, sobald sie zu Ende ist (app/Hauptapp.js); die Seite bleibt stehen
  const MitSeite = ({ schritte, einfuehrung = true }) => (
    <>
      <Seite />
      <SeiteMitUebung />
      {einfuehrung ? <SeitenEinfuehrung schritte={schritte} onEnde={onEnde} /> : null}
    </>
  );

  function oeffneMitUebung(schritte) {
    verlauf = [];
    const ansicht = renderWithProviders(<MitSeite schritte={schritte} />);
    vor(50);
    return ansicht;
  }

  test('sie beginnt mit ihrem ersten Schritt, läuft über den nächsten ohne Pause weiter und endet mit der Einführung', () => {
    const { rerender } = oeffneMitUebung([UEBT_TIPPEN, UEBT_WISCHEN]);
    expect(stand()).toBe('läuft');

    fireEvent.click(document.getElementById('pille'));
    vor(1000);
    expect(karte()).toHaveTextContent('Schritt 2 von 2');
    expect(stand()).toBe('läuft');
    expect(verlauf.slice(verlauf.indexOf(true))).not.toContain(false);

    rerender(<MitSeite schritte={[UEBT_TIPPEN, UEBT_WISCHEN]} einfuehrung={false} />);
    expect(stand()).toBe('ruht');
  });

  test('vor einem Schritt ohne sie ruht sie, und nach ihrem letzten Schritt wieder', () => {
    oeffneMitUebung([WAEHLEN, UEBT_TIPPEN, FEHLT]);
    expect(stand()).toBe('ruht');

    fireEvent.change(screen.getByLabelText('Liste'), { target: { value: 'familie' } });
    vor(1000);
    expect(karte()).toHaveTextContent('Schritt 2 von 3');
    expect(stand()).toBe('läuft');

    fireEvent.click(document.getElementById('pille'));
    vor(1000);
    expect(stand()).toBe('ruht');
  });

  test('nach „Überspringen“ ruht sie, die Seite bleibt stehen', () => {
    const { rerender } = oeffneMitUebung([UEBT_TIPPEN, UEBT_WISCHEN]);
    fireEvent.click(screen.getByRole('button', { name: 'Überspringen' }));
    expect(onEnde).toHaveBeenCalledWith('uebersprungen');
    rerender(<MitSeite schritte={[UEBT_TIPPEN, UEBT_WISCHEN]} einfuehrung={false} />);
    expect(stand()).toBe('ruht');
    expect(document.getElementById('pille')).toBeInTheDocument();
  });
});
