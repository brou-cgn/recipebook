import React from 'react';
import { act, render, waitFor, within } from '@testing-library/react';
import BottomNavigation from './BottomNavigation';
import { renderWithProviders } from '../test-utils';

jest.mock('../utils/customLists', () => ({
  ...jest.requireActual('../utils/customLists'),
  getButtonIcons: jest.fn(),
}));

const { getButtonIcons } = require('../utils/customLists');

describe('BottomNavigation icon rendering', () => {
  const tabs = [
    { key: 'home', label: 'Küche' },
    { key: 'recipes', label: 'Kochbuch' },
  ];

  beforeEach(() => {
    getButtonIcons.mockResolvedValue({});
  });

  afterEach(() => {
    jest.clearAllMocks();
  });

  test('renders fallback SVG icon when no custom icon is configured', async () => {
    const { container } = render(
      <BottomNavigation tabs={tabs} activeKey="home" isVisible onSelect={() => {}} />
    );

    await waitFor(() => expect(getButtonIcons).toHaveBeenCalled());

    expect(container.querySelector('.bottom-navigation__tab svg')).toBeTruthy();
  });

  test('renders configured text icon from button icon list', async () => {
    getButtonIcons.mockResolvedValue({ bottomNavHome: '🍳' });

    const { container } = render(
      <BottomNavigation tabs={tabs} activeKey="home" isVisible onSelect={() => {}} />
    );
    const fullBar = within(container.querySelector('.bottom-navigation'));

    expect(await fullBar.findByText('🍳')).toBeInTheDocument();
  });

  test('renders configured image icon from button icon list', async () => {
    const iconData = 'data:image/png;base64,AAA=';
    getButtonIcons.mockResolvedValue({ bottomNavHome: iconData });

    const { container } = render(
      <BottomNavigation tabs={tabs} activeKey="home" isVisible onSelect={() => {}} />
    );

    await waitFor(() => {
      expect(container.querySelector('.bottom-navigation__icon-image')).toBeTruthy();
    });

    expect(container.querySelector('.bottom-navigation__icon-image').getAttribute('src')).toBe(iconData);
  });

  test('renders configured active icon for the active tab', async () => {
    getButtonIcons.mockResolvedValue({
      bottomNavHome: '🍳',
      bottomNavHomeActive: '🔥',
      bottomNavRecipes: '📖',
    });

    const { container } = render(
      <BottomNavigation tabs={tabs} activeKey="home" isVisible onSelect={() => {}} />
    );
    const fullBar = within(container.querySelector('.bottom-navigation'));

    expect(await fullBar.findByText('🔥')).toBeInTheDocument();
    expect(fullBar.getByText('📖')).toBeInTheDocument();
    expect(fullBar.queryByText('🍳')).not.toBeInTheDocument();
  });

  test('pill navigation carousel keeps Küche and Chefkoch reachable by scrolling', async () => {
    const allTabs = [
      { key: 'home', label: 'Küche' },
      { key: 'recipes', label: 'Kochbuch' },
      { key: 'menus', label: 'Festtafel' },
      { key: 'atelier', label: 'Atelier' },
      { key: 'chef', label: 'Chefkoch' },
    ];

    const { container } = render(
      <BottomNavigation tabs={allTabs} activeKey="recipes" isVisible onSelect={() => {}} />
    );

    await waitFor(() => expect(getButtonIcons).toHaveBeenCalled());

    // Kochbuch, Festtafel and Atelier are the three tabs visible by default
    // (activeKey is always one of these while the pill carousel is shown).
    // Küche and Chefkoch stay in the rail too, just scrolled out of view, so
    // the carousel can be scrolled to reach them.
    const pill = within(container.querySelector('.bottom-navigation-pill'));
    expect(pill.getByLabelText('Kochbuch')).toBeInTheDocument();
    expect(pill.getByLabelText('Festtafel')).toBeInTheDocument();
    expect(pill.getByLabelText('Atelier')).toBeInTheDocument();
    expect(pill.getByLabelText('Küche')).toBeInTheDocument();
    expect(pill.getByLabelText('Chefkoch')).toBeInTheDocument();
  });

  test('pill mounted in pill mode starts directly on the active tab without animation, then animates tab switches', async () => {
    const allTabs = [
      { key: 'home', label: 'Küche' },
      { key: 'recipes', label: 'Kochbuch' },
      { key: 'menus', label: 'Festtafel' },
      { key: 'atelier', label: 'Atelier' },
      { key: 'chef', label: 'Chefkoch' },
    ];
    const labelOrder = allTabs.map((tab) => tab.label);

    const offsetLeftSpy = jest
      .spyOn(window.HTMLElement.prototype, 'offsetLeft', 'get')
      .mockImplementation(function offsetLeftMock() {
        const index = labelOrder.indexOf(this.getAttribute('aria-label'));
        return index >= 0 ? index * 100 : 0;
      });
    const offsetWidthSpy = jest
      .spyOn(window.HTMLElement.prototype, 'offsetWidth', 'get')
      .mockReturnValue(100);
    const clientWidthSpy = jest
      .spyOn(window.HTMLElement.prototype, 'clientWidth', 'get')
      .mockReturnValue(300);
    const scrollToMock = jest.fn();
    window.HTMLElement.prototype.scrollTo = scrollToMock;

    try {
      // Mounting straight into pill mode (e.g. returning from a recipe detail)
      // must start on the active tab without any rotation from Festtafel...
      const { rerender } = render(
        <BottomNavigation tabs={allTabs} activeKey="recipes" isVisible onSelect={() => {}} />
      );

      await waitFor(() => expect(getButtonIcons).toHaveBeenCalled());
      expect(scrollToMock).toHaveBeenCalledTimes(1);
      expect(scrollToMock).toHaveBeenCalledWith({ left: 0, behavior: 'auto' });

      // Selecting a different pill tab afterwards centers that active tab instead.
      rerender(
        <BottomNavigation tabs={allTabs} activeKey="atelier" isVisible onSelect={() => {}} />
      );
      expect(scrollToMock).toHaveBeenLastCalledWith({ left: 200, behavior: 'smooth' });
    } finally {
      offsetLeftSpy.mockRestore();
      offsetWidthSpy.mockRestore();
      clientWidthSpy.mockRestore();
      delete window.HTMLElement.prototype.scrollTo;
    }
  });

  test('pill opens centered on the active tab, not on the tab it was left on', async () => {
    const allTabs = [
      { key: 'home', label: 'Küche' },
      { key: 'recipes', label: 'Kochbuch' },
      { key: 'menus', label: 'Festtafel' },
      { key: 'atelier', label: 'Atelier' },
      { key: 'chef', label: 'Chefkoch' },
    ];
    const labelOrder = allTabs.map((tab) => tab.label);

    const offsetLeftSpy = jest
      .spyOn(window.HTMLElement.prototype, 'offsetLeft', 'get')
      .mockImplementation(function offsetLeftMock() {
        const index = labelOrder.indexOf(this.getAttribute('aria-label'));
        return index >= 0 ? index * 100 : 0;
      });
    const offsetWidthSpy = jest
      .spyOn(window.HTMLElement.prototype, 'offsetWidth', 'get')
      .mockReturnValue(100);
    const clientWidthSpy = jest
      .spyOn(window.HTMLElement.prototype, 'clientWidth', 'get')
      .mockReturnValue(300);
    // A scrollTo mock that actually tracks scrollLeft, so a stale position
    // carried across a close/reopen cycle would show up here too.
    const scrollToMock = jest.fn(function scrollToImpl({ left }) {
      this.scrollLeft = left;
    });
    window.HTMLElement.prototype.scrollTo = scrollToMock;

    try {
      const { rerender } = render(
        <BottomNavigation tabs={allTabs} activeKey="recipes" isVisible onSelect={() => {}} />
      );
      await waitFor(() => expect(getButtonIcons).toHaveBeenCalled());

      // Wander to Atelier while the pill is open.
      rerender(
        <BottomNavigation tabs={allTabs} activeKey="atelier" isVisible onSelect={() => {}} />
      );
      expect(scrollToMock).toHaveBeenLastCalledWith({ left: 200, behavior: 'smooth' });

      // Close the pill via Chefkoch (outside the pill tabs): the rail is left alone.
      scrollToMock.mockClear();
      rerender(
        <BottomNavigation tabs={allTabs} activeKey="chef" isVisible onSelect={() => {}} />
      );
      expect(scrollToMock).not.toHaveBeenCalled();

      // Reopening on Kochbuch lands there at once (the bar morphs into the pill
      // with Kochbuch in the middle), without a detour over the last tab.
      rerender(
        <BottomNavigation tabs={allTabs} activeKey="recipes" isVisible onSelect={() => {}} />
      );
      expect(scrollToMock).toHaveBeenCalledTimes(1);
      expect(scrollToMock).toHaveBeenCalledWith({ left: 0, behavior: 'auto' });
    } finally {
      offsetLeftSpy.mockRestore();
      offsetWidthSpy.mockRestore();
      clientWidthSpy.mockRestore();
      delete window.HTMLElement.prototype.scrollTo;
    }
  });

  test('shows a count badge on a tab with pending items', async () => {
    const { container } = render(
      <BottomNavigation
        tabs={tabs}
        activeKey="home"
        isVisible
        onSelect={() => {}}
        badgeCounts={{ recipes: 3 }}
      />
    );

    await waitFor(() => expect(getButtonIcons).toHaveBeenCalled());

    const fullBar = within(container.querySelector('.bottom-navigation'));
    expect(fullBar.getByText('3')).toBeInTheDocument();
    expect(fullBar.getByLabelText('Kochbuch (3)')).toBeInTheDocument();
  });

  test('hides the badge and plain label when the count is zero', async () => {
    const { container } = render(
      <BottomNavigation
        tabs={tabs}
        activeKey="home"
        isVisible
        onSelect={() => {}}
        badgeCounts={{ recipes: 0 }}
      />
    );

    await waitFor(() => expect(getButtonIcons).toHaveBeenCalled());

    const fullBar = within(container.querySelector('.bottom-navigation'));
    expect(container.querySelector('.bottom-navigation__badge')).not.toBeInTheDocument();
    expect(fullBar.getByLabelText('Kochbuch')).toBeInTheDocument();
  });
});

describe('BottomNavigation – Sprache (Mehrsprachigkeit)', () => {
  beforeEach(() => {
    jest.requireMock('../utils/customLists').getButtonIcons.mockResolvedValue({});
  });

  test('benennt die Navigation in der geltenden Sprache', () => {
    const { getAllByRole, unmount } = renderWithProviders(
      <BottomNavigation tabs={[{ key: 'home', label: 'Kitchen' }]} activeKey="home" isVisible onSelect={() => {}} />,
      { sprache: 'en' },
    );
    expect(getAllByRole('navigation').map((nav) => nav.getAttribute('aria-label')))
      .toEqual(expect.arrayContaining(['Main navigation']));
    unmount();

    const fr = renderWithProviders(
      <BottomNavigation tabs={[{ key: 'home', label: 'Cuisine' }]} activeKey="home" isVisible onSelect={() => {}} />,
      { sprache: 'fr' },
    );
    expect(fr.getAllByRole('navigation').map((nav) => nav.getAttribute('aria-label')))
      .toEqual(expect.arrayContaining(['Navigation principale']));
  });
});

describe('BottomNavigation – Übergang Leiste <-> Pille', () => {
  const allTabs = [
    { key: 'home', label: 'Küche' },
    { key: 'recipes', label: 'Kochbuch' },
    { key: 'menus', label: 'Festtafel' },
    { key: 'atelier', label: 'Atelier' },
    { key: 'chef', label: 'Chefkoch' },
  ];
  let laeufe;
  let rectSpy;
  const originalAnimate = window.HTMLElement.prototype.animate;
  const originalMatchMedia = window.matchMedia;

  // Jede Animation bekommt ein eigenes finished-Versprechen; beenden() löst alle bisherigen ein
  const beenden = async () => {
    await act(async () => {
      laeufe.forEach((lauf) => lauf.fertig());
    });
  };

  beforeEach(() => {
    // Eigene Icons spielen hier keine Rolle; ein offenes Versprechen hält Zustandswechsel nach dem Test fern
    jest.requireMock('../utils/customLists').getButtonIcons.mockReturnValue(new Promise(() => {}));
    laeufe = [];
    window.HTMLElement.prototype.animate = jest.fn(function animate(keyframes, options) {
      let fertig;
      const finished = new Promise((resolve) => { fertig = resolve; });
      const lauf = { element: this, keyframes, options, finished, fertig };
      // Merkt sich, ob die Ebene beim Abbruch noch sichtbar war (dann zeigte sie einen Frame lang ihre Grundform)
      lauf.cancel = jest.fn(() => {
        // Beim Unmount ist die Ebene schon aus dem DOM
        lauf.ebeneBeimAbbruch = document.querySelector('.bottom-navigation-morph')?.className ?? null;
      });
      laeufe.push(lauf);
      return lauf;
    });
    // jsdom misst nichts; ohne Größe wechselt die Navigation direkt (wie auf dem Desktop)
    rectSpy = jest.spyOn(window.HTMLElement.prototype, 'getBoundingClientRect').mockReturnValue({
      left: 0, top: 0, right: 393, bottom: 852, width: 393, height: 852, x: 0, y: 0,
    });
  });

  afterEach(() => {
    rectSpy.mockRestore();
    window.HTMLElement.prototype.animate = originalAnimate;
    window.matchMedia = originalMatchMedia;
    document.documentElement.removeAttribute('data-bottom-nav-morph');
  });

  const nav = (container) => container.querySelector('.bottom-navigation');
  const pill = (container) => container.querySelector('.bottom-navigation-pill');
  const ebene = (container) => container.querySelector('.bottom-navigation-morph');

  test('rendert die Übergangsebene verborgen für Screenreader, mit Icon und Label je Tab', () => {
    const { container } = render(
      <BottomNavigation tabs={allTabs} activeKey="home" isVisible onSelect={() => {}} />
    );
    expect(ebene(container)).toHaveAttribute('aria-hidden', 'true');
    expect(ebene(container)).not.toHaveClass('bottom-navigation-morph--active');
    expect(ebene(container).querySelectorAll('.bottom-navigation-morph__icon')).toHaveLength(5);
    expect(ebene(container).querySelectorAll('.bottom-navigation-morph__label')).toHaveLength(5);
    // Beim ersten Anzeigen läuft nichts
    expect(window.HTMLElement.prototype.animate).not.toHaveBeenCalled();
  });

  test('Leiste zieht sich zur Pille zusammen; danach übernimmt die Pille ohne Blende', async () => {
    const { container, rerender } = render(
      <BottomNavigation tabs={allTabs} activeKey="home" isVisible onSelect={() => {}} />
    );
    rerender(<BottomNavigation tabs={allTabs} activeKey="recipes" isVisible onSelect={() => {}} />);

    expect(window.HTMLElement.prototype.animate).toHaveBeenCalled();
    expect(ebene(container)).toHaveClass('bottom-navigation-morph--active');
    expect(pill(container)).toHaveClass('bottom-navigation-pill--morph-target');
    expect(nav(container)).toHaveClass('bottom-navigation--crossfaded');
    // Die runden Knöpfe der Pillen-Seite wachsen mit
    expect(document.documentElement.getAttribute('data-bottom-nav-morph')).toBe('pill');
    // Fläche, Clip und je Tab Icon und Label laufen
    expect(laeufe).toHaveLength(2 + allTabs.length * 2);

    await beenden();

    expect(ebene(container)).not.toHaveClass('bottom-navigation-morph--active');
    expect(pill(container)).toHaveClass('bottom-navigation-pill--morphed');
    expect(nav(container)).toHaveClass('bottom-navigation--crossfaded');
    expect(document.documentElement.hasAttribute('data-bottom-nav-morph')).toBe(false);
    laeufe.forEach((lauf) => expect(lauf.cancel).toHaveBeenCalled());
  });

  test('meldet den Übergang: Seiten mit teurem Laden warten bis zu seinem Ende (Tech-Check P33)', async () => {
    const { nachUebergang } = jest.requireActual('./bottomNavMorph');
    const { rerender } = render(
      <BottomNavigation tabs={allTabs} activeKey="recipes" isVisible onSelect={() => {}} />
    );
    // Zur Küche: die Pille wird zur Leiste
    rerender(<BottomNavigation tabs={allTabs} activeKey="home" isVisible onSelect={() => {}} />);
    let fertig = false;
    // Lange Frist: Hier zählt nur das gemeldete Ende, nicht der Notausgang nach einer Sekunde
    nachUebergang(60000).then(() => { fertig = true; });
    await act(async () => { await new Promise((resolve) => { setTimeout(resolve, 60); }); });
    expect(fertig).toBe(false);

    await beenden();
    await waitFor(() => expect(fertig).toBe(true));
  });

  test('am Ende bricht er die Animationen erst ab, wenn die Ebene schon unsichtbar ist (sonst blitzt sie)', async () => {
    const { container, rerender } = render(
      <BottomNavigation tabs={allTabs} activeKey="home" isVisible onSelect={() => {}} />
    );
    rerender(<BottomNavigation tabs={allTabs} activeKey="recipes" isVisible onSelect={() => {}} />);
    // Bis zum Ende hält die Ebene ihren Stand, nichts wird vorher abgebrochen
    laeufe.forEach((lauf) => expect(lauf.cancel).not.toHaveBeenCalled());

    await beenden();

    expect(ebene(container)).not.toHaveClass('bottom-navigation-morph--active');
    laeufe.forEach((lauf) => {
      expect(lauf.cancel).toHaveBeenCalledTimes(1);
      expect(lauf.ebeneBeimAbbruch).not.toContain('bottom-navigation-morph--active');
    });
  });

  test('Pille weitet sich zur Leiste, ohne die Eckknöpfe zu animieren', async () => {
    const { container, rerender } = render(
      <BottomNavigation tabs={allTabs} activeKey="recipes" isVisible onSelect={() => {}} />
    );
    rerender(<BottomNavigation tabs={allTabs} activeKey="home" isVisible onSelect={() => {}} />);

    expect(nav(container)).toHaveClass('bottom-navigation--morph-target');
    expect(pill(container)).toHaveClass('bottom-navigation-pill--crossfaded');
    expect(document.documentElement.hasAttribute('data-bottom-nav-morph')).toBe(false);

    await beenden();
    expect(nav(container)).toHaveClass('bottom-navigation--morphed');
  });

  test('ein Tipp mitten im Übergang kehrt ihn von der gerade sichtbaren Lage aus um', async () => {
    const { container, rerender } = render(
      <BottomNavigation tabs={allTabs} activeKey="home" isVisible onSelect={() => {}} />
    );
    rerender(<BottomNavigation tabs={allTabs} activeKey="recipes" isVisible onSelect={() => {}} />);
    const ersteRunde = [...laeufe];

    rerender(<BottomNavigation tabs={allTabs} activeKey="home" isVisible onSelect={() => {}} />);

    ersteRunde.forEach((lauf) => expect(lauf.cancel).toHaveBeenCalled());
    expect(laeufe.length).toBeGreaterThan(ersteRunde.length);
    expect(nav(container)).toHaveClass('bottom-navigation--morph-target');
    expect(document.documentElement.hasAttribute('data-bottom-nav-morph')).toBe(false);

    // Das Ende der abgebrochenen Runde ändert nichts mehr
    await act(async () => { ersteRunde.forEach((lauf) => lauf.fertig()); });
    expect(ebene(container)).toHaveClass('bottom-navigation-morph--active');
  });

  test('Ausblenden beim Scrollen beendet einen laufenden Übergang sofort', () => {
    const { container, rerender } = render(
      <BottomNavigation tabs={allTabs} activeKey="home" isVisible onSelect={() => {}} />
    );
    rerender(<BottomNavigation tabs={allTabs} activeKey="recipes" isVisible onSelect={() => {}} />);
    rerender(<BottomNavigation tabs={allTabs} activeKey="recipes" isVisible={false} onSelect={() => {}} />);

    laeufe.forEach((lauf) => {
      expect(lauf.cancel).toHaveBeenCalled();
      expect(lauf.ebeneBeimAbbruch).not.toContain('bottom-navigation-morph--active');
    });
    expect(ebene(container)).not.toHaveClass('bottom-navigation-morph--active');
    expect(pill(container)).toHaveClass('bottom-navigation-pill--hidden');
    expect(document.documentElement.hasAttribute('data-bottom-nav-morph')).toBe(false);
  });

  test('mit „Bewegung reduzieren“ wechselt die Navigation ohne Übergang', () => {
    window.matchMedia = jest.fn().mockReturnValue({ matches: true });
    const { container, rerender } = render(
      <BottomNavigation tabs={allTabs} activeKey="home" isVisible onSelect={() => {}} />
    );
    rerender(<BottomNavigation tabs={allTabs} activeKey="recipes" isVisible onSelect={() => {}} />);

    expect(window.HTMLElement.prototype.animate).not.toHaveBeenCalled();
    expect(ebene(container)).not.toHaveClass('bottom-navigation-morph--active');
    expect(pill(container).className).toBe('bottom-navigation-pill');
    expect(nav(container)).toHaveClass('bottom-navigation--crossfaded');
  });

  test('ohne Größe (Desktop, Navigation ausgeblendet) wechselt sie ebenfalls direkt', () => {
    rectSpy.mockReturnValue({ left: 0, top: 0, right: 0, bottom: 0, width: 0, height: 0, x: 0, y: 0 });
    const { container, rerender } = render(
      <BottomNavigation tabs={allTabs} activeKey="home" isVisible onSelect={() => {}} />
    );
    rerender(<BottomNavigation tabs={allTabs} activeKey="recipes" isVisible onSelect={() => {}} />);

    expect(window.HTMLElement.prototype.animate).not.toHaveBeenCalled();
    expect(pill(container).className).toBe('bottom-navigation-pill');
  });
});
