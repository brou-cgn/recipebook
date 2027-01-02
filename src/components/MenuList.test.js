import React from 'react';
import { act, render, screen, fireEvent } from '@testing-library/react';
import fs from 'fs';
import path from 'path';
import MenuList, { menuKachelBilder } from './MenuList';
import { renderWithProviders } from '../test-utils';
import * as menuFavorites from '../utils/menuFavorites';

jest.mock('firebase/firestore', () => jest.requireActual('../../config/jest/leereDatenbank'));

// Mock getUserMenuFavorites to avoid async Firestore calls
jest.mock('../utils/menuFavorites', () => ({
  getUserMenuFavorites: jest.fn()
}));

beforeEach(() => {
  menuFavorites.getUserMenuFavorites.mockResolvedValue([]);
});

const currentUser = { id: 'user1' };

const makeMenu = (id, name, menuDate) => ({
  id,
  name,
  menuDate,
  recipeIds: [],
  isPrivate: false,
  authorId: 'user1'
});

describe('MenuList - date sorting', () => {
  test('renders menus sorted by date descending (newest first)', async () => {
    const menus = [
      makeMenu('1', 'Altes Menü', '2023-01-01'),
      makeMenu('2', 'Neues Menü', '2024-06-15'),
      makeMenu('3', 'Mittleres Menü', '2023-09-10'),
    ];

    render(
      <MenuList
        menus={menus}
        recipes={[]}
        onSelectMenu={() => {}}
        onAddMenu={() => {}}
        onToggleMenuFavorite={() => {}}
        currentUser={currentUser}
        allUsers={[]}
      />
    );

    const cards = await screen.findAllByRole('heading', { level: 3 });
    const names = cards.map(h => h.textContent);

    expect(names[0]).toBe('Neues Menü');
    expect(names[1]).toBe('Mittleres Menü');
    expect(names[2]).toBe('Altes Menü');
  });

  test('ohne onAddMenu fehlen Knöpfe und Hinweis zum Anlegen, etwa bei der Rolle Lesen (Tech-Check P55)', async () => {
    const ansicht = (props) => (
      <MenuList menus={[]} recipes={[]} onSelectMenu={() => {}} onToggleMenuFavorite={() => {}} currentUser={currentUser} allUsers={[]} {...props} />
    );
    const { rerender, container } = render(ansicht({ onAddMenu: () => {} }));
    expect(await screen.findAllByRole('button', { name: /Menü (erstellen|hinzufügen)/ })).toHaveLength(2);
    expect(container.querySelectorAll('.empty-hint')).toHaveLength(2);
    rerender(ansicht({}));
    expect(screen.getByText('Noch keine Menüs!')).toBeInTheDocument();
    expect(screen.queryAllByRole('button', { name: /Menü (erstellen|hinzufügen)/ })).toHaveLength(0);
    expect(container.querySelectorAll('.empty-hint')).toHaveLength(0);
  });

  test('renders menus with createdAt fallback sorted descending', async () => {
    const menus = [
      { id: '1', name: 'Frühes Menü', recipeIds: [], isPrivate: false, authorId: 'user1', createdAt: new Date('2022-03-01') },
      { id: '2', name: 'Spätes Menü', recipeIds: [], isPrivate: false, authorId: 'user1', createdAt: new Date('2025-11-20') },
    ];

    render(
      <MenuList
        menus={menus}
        recipes={[]}
        onSelectMenu={() => {}}
        onAddMenu={() => {}}
        onToggleMenuFavorite={() => {}}
        currentUser={currentUser}
        allUsers={[]}
      />
    );

    const cards = await screen.findAllByRole('heading', { level: 3 });
    const names = cards.map(h => h.textContent);

    expect(names[0]).toBe('Spätes Menü');
    expect(names[1]).toBe('Frühes Menü');
  });

  test('menuDate takes precedence over createdAt for sorting', async () => {
    const menus = [
      {
        id: '1',
        name: 'Menü A',
        menuDate: '2020-01-01',
        recipeIds: [],
        isPrivate: false,
        authorId: 'user1',
        createdAt: new Date('2025-01-01') // newer createdAt but older menuDate
      },
      {
        id: '2',
        name: 'Menü B',
        menuDate: '2024-01-01',
        recipeIds: [],
        isPrivate: false,
        authorId: 'user1',
        createdAt: new Date('2019-01-01')
      },
    ];

    render(
      <MenuList
        menus={menus}
        recipes={[]}
        onSelectMenu={() => {}}
        onAddMenu={() => {}}
        onToggleMenuFavorite={() => {}}
        currentUser={currentUser}
        allUsers={[]}
      />
    );

    const cards = await screen.findAllByRole('heading', { level: 3 });
    const names = cards.map(h => h.textContent);

    expect(names[0]).toBe('Menü B'); // menuDate 2024 > menuDate 2020
    expect(names[1]).toBe('Menü A');
  });
});

describe('MenuList - dynamic title', () => {
  const menus = [
    { id: '1', name: 'Testmenü', menuDate: '2024-01-01', recipeIds: [], isPrivate: false, authorId: 'user1' },
  ];

  test('shows "Festtafel" by default', async () => {
    render(
      <MenuList
        menus={menus}
        recipes={[]}
        onSelectMenu={() => {}}
        onAddMenu={() => {}}
        onToggleMenuFavorite={() => {}}
        currentUser={currentUser}
        allUsers={[]}
      />
    );

    expect(await screen.findByRole('heading', { level: 2 })).toHaveTextContent('Festtafel');
  });

  test('shows "Meine Festtafel" when favorites filter is active', async () => {
    menuFavorites.getUserMenuFavorites.mockResolvedValue(['1']);

    render(
      <MenuList
        menus={menus}
        recipes={[]}
        onSelectMenu={() => {}}
        onAddMenu={() => {}}
        onToggleMenuFavorite={() => {}}
        currentUser={currentUser}
        allUsers={[]}
      />
    );

    // Both the desktop sidebar pill and the mobile FAB expose this title;
    // CSS media queries that hide one of them per viewport aren't applied
    // in jsdom, so either match toggles the same shared state.
    const [favButton] = await screen.findAllByTitle('Nur Favoriten anzeigen');
    fireEvent.click(favButton);

    expect(screen.getByRole('heading', { level: 2 })).toHaveTextContent('Meine Festtafel');
  });

  test('reverts to "Festtafel" when favorites filter is deactivated', async () => {
    menuFavorites.getUserMenuFavorites.mockResolvedValue(['1']);

    render(
      <MenuList
        menus={menus}
        recipes={[]}
        onSelectMenu={() => {}}
        onAddMenu={() => {}}
        onToggleMenuFavorite={() => {}}
        currentUser={currentUser}
        allUsers={[]}
      />
    );

    const [favButton] = await screen.findAllByTitle('Nur Favoriten anzeigen');
    fireEvent.click(favButton);
    expect(screen.getByRole('heading', { level: 2 })).toHaveTextContent('Meine Festtafel');

    const [allButton] = screen.getAllByTitle('Alle Festtafeln anzeigen');
    fireEvent.click(allButton);
    expect(screen.getByRole('heading', { level: 2 })).toHaveTextContent('Festtafel');
  });
});

describe('MenuList in anderer Sprache (Mehrsprachigkeit PR 6f)', () => {
  test('Englisch: Überschrift aus den Bereichsnamen und leere Liste', async () => {
    renderWithProviders(
      <MenuList menus={[]} recipes={[]} onSelectMenu={() => {}} onAddMenu={() => {}} onToggleMenuFavorite={() => {}} currentUser={{ id: 'u1' }} allUsers={[]} />,
      { sprache: 'en' }
    );
    expect(await screen.findByRole('heading', { name: 'Feast' })).toBeInTheDocument();
    expect(screen.getByText('No menus yet!')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Create menu' })).toBeInTheDocument();
  });
});

describe('MenuList: Name und Beschreibung übersetzt (Mehrsprachigkeit PR 6u)', () => {
  const menue = {
    id: 'm1',
    name: 'Weihnachtsessen',
    description: 'Mit der ganzen Familie',
    recipeIds: [],
    authorId: 'u1',
    textUebersetzung: {
      quelle: { name: 'Weihnachtsessen', description: 'Mit der ganzen Familie' },
      en: { name: 'Christmas dinner', description: 'With the whole family' },
      fr: { name: 'Repas de Noël', description: 'Avec toute la famille' },
      version: 1,
    },
  };
  const zeige = (optionen) => renderWithProviders(
    <MenuList menus={[menue]} recipes={[]} onSelectMenu={() => {}} onAddMenu={() => {}} onToggleMenuFavorite={() => {}} currentUser={{ id: 'u1' }} allUsers={[]} />,
    optionen
  );

  test('mit der Berechtigung sprachwahl in der geltenden Sprache', async () => {
    zeige({ sprache: 'fr', inhalteUebersetzen: true });
    expect(await screen.findByRole('heading', { name: 'Repas de Noël' })).toBeInTheDocument();
    expect(screen.getByText('Avec toute la famille')).toBeInTheDocument();
  });

  test('ohne Berechtigung das Original', async () => {
    zeige({ sprache: 'en' });
    expect(await screen.findByRole('heading', { name: 'Weihnachtsessen' })).toBeInTheDocument();
    expect(screen.getByText('Mit der ganzen Familie')).toBeInTheDocument();
  });
});

// Tech-Check P38: Die Menü-Kachel tauscht beim Wechsel des Dark Modes nicht mehr das src.
// Sonst zeigt der Browser die helle Collage, bis die dunkle geladen ist.
describe('MenuList - Kachelbild hell und dunkel', () => {
  const HELL = 'https://firebasestorage.googleapis.com/v0/b/x/o/recipes%2Fmenu-grid-hell.jpg';
  const DUNKEL = 'https://firebasestorage.googleapis.com/v0/b/x/o/recipes%2Fmenu-grid-dunkel.jpg';
  const EIGENES = 'https://firebasestorage.googleapis.com/v0/b/x/o/menus%2Feigenes.jpg';

  afterEach(() => localStorage.clear());

  describe('menuKachelBilder', () => {
    test('beide Varianten der Collage, hell zuerst', () => {
      expect(menuKachelBilder({ gridImage: HELL, gridImageDark: DUNKEL })).toEqual([
        { src: HELL, modus: 'hell' },
        { src: DUNKEL, modus: 'dunkel' },
      ]);
    });

    test('ein eigenes Bild gilt in beiden Modi und geht der Collage vor', () => {
      expect(menuKachelBilder({ image: EIGENES, gridImage: HELL, gridImageDark: DUNKEL })).toEqual([{ src: EIGENES }]);
    });

    test('fehlt eine Variante, gilt die andere in beiden Modi', () => {
      expect(menuKachelBilder({ gridImage: HELL })).toEqual([{ src: HELL }]);
      expect(menuKachelBilder({ gridImage: HELL, gridImageDark: null })).toEqual([{ src: HELL }]);
      expect(menuKachelBilder({ gridImageDark: DUNKEL })).toEqual([{ src: DUNKEL }]);
    });

    test('Base64-Collagen werden nicht gezeigt', () => {
      const base64 = 'data:image/jpeg;base64,AAAA';
      expect(menuKachelBilder({ gridImage: base64, gridImageDark: DUNKEL })).toEqual([{ src: DUNKEL }]);
      expect(menuKachelBilder({ gridImage: base64, gridImageDark: base64 })).toEqual([]);
      expect(menuKachelBilder({})).toEqual([]);
    });
  });

  const zeige = (menue) => render(
    <MenuList
      menus={[{ id: '1', name: 'Weihnachtsmenü', menuDate: '2026-12-24', recipeIds: [], authorId: 'user1', ...menue }]}
      recipes={[]}
      onSelectMenu={() => {}}
      onAddMenu={() => {}}
      onToggleMenuFavorite={() => {}}
      currentUser={currentUser}
      allUsers={[]}
    />
  );
  const bilder = (container) => [...container.querySelectorAll('.menu-card-image img')]
    .map((img) => ({ src: img.getAttribute('src'), klasse: img.className }));

  const BEIDE = [
    { src: HELL, klasse: 'menu-card-image-img menu-card-image-img--hell' },
    { src: DUNKEL, klasse: 'menu-card-image-img menu-card-image-img--dunkel' },
  ];

  test.each([['false'], ['true']])('rendert beide Varianten, gespeicherter Dark Mode %s', async (gespeichert) => {
    localStorage.setItem('darkModePreference', gespeichert);
    const { container } = zeige({ gridImage: HELL, gridImageDark: DUNKEL });
    await screen.findByRole('heading', { name: 'Weihnachtsmenü' });
    expect(bilder(container)).toEqual(BEIDE);
  });

  test('der Wechsel des Dark Modes ändert die Bilder nicht', async () => {
    localStorage.setItem('darkModePreference', 'false');
    const { container } = zeige({ gridImage: HELL, gridImageDark: DUNKEL });
    await screen.findByRole('heading', { name: 'Weihnachtsmenü' });
    const vorher = [...container.querySelectorAll('.menu-card-image img')];

    act(() => {
      window.dispatchEvent(new CustomEvent('darkModeChange', { detail: { isDark: true } }));
    });

    const nachher = [...container.querySelectorAll('.menu-card-image img')];
    expect(nachher).toHaveLength(2);
    nachher.forEach((img, i) => expect(img).toBe(vorher[i]));
    expect(bilder(container)).toEqual(BEIDE);
  });

  test('ein eigenes Bild erscheint einmal, ohne Modus-Klasse', async () => {
    const { container } = zeige({ image: EIGENES, gridImage: HELL, gridImageDark: DUNKEL });
    await screen.findByRole('heading', { name: 'Weihnachtsmenü' });
    expect(bilder(container)).toEqual([{ src: EIGENES, klasse: 'menu-card-image-img' }]);
    expect(screen.getByAltText('Weihnachtsmenü')).toBeInTheDocument();
  });

  test('ohne Bild keine Bildfläche', async () => {
    const { container } = zeige({});
    await screen.findByRole('heading', { name: 'Weihnachtsmenü' });
    expect(container.querySelector('.menu-card-image')).toBeNull();
  });

  describe('Stylesheet', () => {
    const css = fs.readFileSync(path.join(__dirname, 'MenuList.css'), 'utf8');
    const regel = (selektor) => {
      const maskiert = selektor.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
      const treffer = [...css.matchAll(new RegExp(`(?:^|\\}|\\*\\/)\\s*${maskiert}\\s*\\{([^}]*)\\}`, 'g'))];
      return treffer.map((m) => m[1].replace(/\s+/g, ' ').trim());
    };

    test('hell zeigt die helle, dunkel die dunkle Variante', () => {
      expect(regel('.menu-card-image-img--dunkel')).toEqual(['display: none;']);
      expect(regel('[data-theme="dark"] .menu-card-image-img--hell')).toEqual(['display: none;']);
      expect(regel('[data-theme="dark"] .menu-card-image-img--dunkel')).toEqual(['display: block;']);
    });

    test('die Modus-Regeln stehen nach der Grundregel, die display: block setzt', () => {
      const grund = css.search(/(?:^|\})\s*\.menu-card-image-img\s*\{/);
      expect(grund).toBeGreaterThan(-1);
      expect(css.indexOf('.menu-card-image-img--dunkel {')).toBeGreaterThan(grund);
    });
  });
});

// Die Einführung der Festtafel liest am Favoriten-Knopf ab, ob der Filter etwas zeigt (einfuehrung/festtafel.js, regeln.md R15)
describe('MenuList - Stand der Favoriten am Filter-Knopf', () => {
  const zeige = (menus) => render(
    <MenuList
      menus={menus}
      recipes={[]}
      onSelectMenu={() => {}}
      onAddMenu={() => {}}
      onToggleMenuFavorite={() => {}}
      currentUser={currentUser}
      allUsers={[]}
    />
  );
  const knopf = () => document.querySelector('[data-einfuehrung="festtafel-favoriten"]');

  test('solange die Favoriten laden, steht nichts am Knopf', async () => {
    let fertig;
    menuFavorites.getUserMenuFavorites.mockReturnValue(new Promise((ok) => { fertig = ok; }));
    zeige([makeMenu('1', 'Sonntagsessen', '2024-06-15')]);

    expect(knopf()).not.toHaveAttribute('data-favoriten');

    await act(async () => { fertig(['1']); });
    expect(knopf()).toHaveAttribute('data-favoriten', 'ja');
  });

  test('ohne Favoriten unter den Menüs der Seite: „keine“', async () => {
    // Ein Favorit, den die Seite nicht zeigt (ein gelöschtes Menü), füllt den Filter nicht
    menuFavorites.getUserMenuFavorites.mockResolvedValue(['gibt-es-nicht']);
    zeige([makeMenu('1', 'Sonntagsessen', '2024-06-15')]);

    await screen.findByRole('heading', { level: 3 });
    await act(async () => {});
    expect(knopf()).toHaveAttribute('data-favoriten', 'keine');
  });
});
