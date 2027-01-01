import React, { useState } from 'react';
import { act, fireEvent, screen } from '@testing-library/react';
import SeitenEinfuehrung from './SeitenEinfuehrung';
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
  expect(karte()).toHaveTextContent('Tippe auf „Neue Rezepte“, um das Kochbuch neu zu sortieren.');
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

  // jsdom kennt beides nicht
  beforeEach(() => {
    Element.prototype.scrollBy = jest.fn();
    Element.prototype.scrollIntoView = jest.fn();
  });

  afterEach(() => {
    messen.mockRestore();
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
  expect(karte()).toHaveTextContent('Wische die Kachel nach rechts.');
  expect(wurzel()).toHaveAttribute('data-geste', 'wischen');
});

describe('von einem Schritt zum nächsten blendet sie weich über (regeln.md R10)', () => {
  const blende = () => wurzel().getAttribute('data-blende');
  const tippe = () => fireEvent.click(screen.getByRole('button', { name: 'Neue Rezepte' }));

  test('die erledigte Stelle bleibt erst stehen, blendet dann aus, und die nächste blendet mit ihrem Satz ein', () => {
    oeffne([TIPPEN, WISCHEN]);
    // Der erste Auftritt ist kein Übergang
    expect(blende()).not.toBe('zu');
    // Wie lange das Ausblenden dauert, weiß das Stylesheet vom Code
    expect(wurzel().style.getPropertyValue('--ausblenden')).toBe('200ms');

    tippe();
    vor(200);
    // Man sieht noch, was der eigene Handgriff bewirkt hat
    expect(blende()).not.toBe('zu');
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

  test('nach dem letzten Schritt blendet nichts aus: Es folgt nichts, wohin es überblendet', () => {
    oeffne([TIPPEN]);
    tippe();
    vor(440);
    expect(onEnde).not.toHaveBeenCalled();
    expect(blende()).not.toBe('zu');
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
  expect(karte()).toHaveTextContent('Tippe auf das Symbol und wähle eine deiner Listen für das Rezept.');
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
  expect(karte()).toHaveTextContent('Tippe auf „Italienische Küche“, um nur diese Rezepte zu sehen.');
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
  ['en', 'Step 1 of 2', 'Tap “Neue Rezepte” to sort the cookbook differently.', 'Skip', 'Introduction'],
  ['fr', 'Étape 1 sur 2', 'Touche «\u00a0Neue Rezepte\u00a0» pour trier les recettes autrement.', 'Passer', 'Introduction'],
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
    expect(karte()).not.toHaveTextContent('neu zu sortieren');
    // Der Rahmen der Einführung bleibt, wie er ist
    expect(karte()).toHaveTextContent('Schritt 1 von 2');
  });

  test('ein Schritt ohne eigenen Satz zeigt die Vorgabe', () => {
    mitSaetzen({ kochbuchSortieren: { de: 'Mein Satz.' } });
    fireEvent.click(document.getElementById('pille'));
    vor(1000);
    expect(karte()).toHaveTextContent('Wische die Kachel nach rechts.');
  });

  test('gilt je Sprache: Wer Englisch nutzt, bekommt ohne englischen Satz die englische Vorgabe', () => {
    mitSaetzen({ kochbuchSortieren: { de: 'Mein Satz.' } }, { sprache: 'en' });
    const englisch = screen.getByRole('dialog', { name: 'Introduction' });
    expect(englisch).toHaveTextContent('Tap “Neue Rezepte” to sort the cookbook differently.');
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
    expect(karte()).toHaveTextContent('Tippe auf „Neue Rezepte“, um das Kochbuch neu zu sortieren.');
  });

  test('als letzter Schritt ist die Einführung damit zu Ende, und sie gilt als gesehen', () => {
    oeffneMitFenster([KREUZ]);
    fireEvent.click(screen.getByRole('button', { name: 'Fenster schließen' }));
    vor(300);
    expect(onEnde).toHaveBeenCalledWith('fertig');
    expect(onEnde).toHaveBeenCalledTimes(1);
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
    expect(karte()).toHaveTextContent('Zuerst öffnet sich diese Seite. Tippe dort auf „Kurzbefehl erhalten“.');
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
    expect(karte()).toHaveTextContent('Tippe auf „Neue Rezepte“, um das Kochbuch neu zu sortieren.');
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
