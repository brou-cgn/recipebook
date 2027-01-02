import React, { useState } from 'react';
import { render, act, fireEvent, screen } from '@testing-library/react';
import Kochatelier from './Tagesmenu';
import { SpracheProvider } from '../contexts/SpracheContext';
import { updateRecipe } from '../utils/recipeFirestore';
import { addRecipeToGroup, removeRecipeFromGroup } from '../utils/groupFirestore';
import { setzeFavorit } from '../utils/userFavorites';
import { aktuellerHinweis } from '../utils/hinweis';
import { useGemeldet } from './einfuehrung/gemeldet';
import { verbergeNachbau, zeigeNachbau } from './einfuehrung/nachbau';
import { GEUEBT, beendeUebung, beginneUebung } from './einfuehrung/uebung';

let mockActiveFlagsValue = {};
let mockAllMembersFlagsValue = {};
let mockAllMembersFlagDocsValue = {};
let mockLiesListe = null; // (listId) => Promise: hält die Antwort für eine Liste zurück
let mockMaxKandidatenSchwelle = Infinity;
let mockComputeGroupRecipeStatus = () => 'kandidat';
let mockStatusValiditySettings = {
  statusValidityDaysKandidat: null,
  statusValidityDaysGeparkt: null,
  statusValidityDaysArchiv: null,
};

let mockAttribution = {};
jest.mock('../utils/fuerDichAttribution', () => ({
  ...jest.requireActual('../utils/fuerDichAttribution'),
  useFuerDichAttribution: () => mockAttribution,
}));

jest.mock('../utils/recipeSwipeFlags', () => {
  const actual = jest.requireActual('../utils/recipeSwipeFlags');
  const mock = {
    ...actual,
    setRecipeSwipeFlag: jest.fn(),
    bulkUpdateSwipeFlagsByListAndRecipe: jest.fn(),
    deleteSwipeFlagsByListAndRecipe: jest.fn(),
    getAllMembersSwipeFlagDocsForList: () => Promise.resolve(mockAllMembersFlagDocsValue),
    computeGroupRecipeStatus: (...args) => mockComputeGroupRecipeStatus(...args),
    // Was der Test als Stand auf dem Server vorgibt, samt allem, was die App seither gespeichert hat.
    // mockActiveFlagsValue: { recipeId: Stimme }; eine Stimme null heißt „offen“, das Rezept bleibt im Stapel.
    getListSwipeState: async (listId, memberIds, userId, recipeId = null) => {
      await mockLiesListe?.(listId);
      const own = { ...mockActiveFlagsValue };
      const flags = JSON.parse(JSON.stringify(mockAllMembersFlagsValue));
      const docs = JSON.parse(JSON.stringify(mockAllMembersFlagDocsValue));
      mock.setRecipeSwipeFlag.mock.calls.filter((call) => call[1] === listId).forEach(([uid, , id, flag]) => {
        if (uid === userId) own[id] = flag;
        flags[uid] = { ...flags[uid], [id]: flag };
      });
      mock.bulkUpdateSwipeFlagsByListAndRecipe.mock.calls.filter((call) => call[0] === listId).forEach(([, id, flag]) => {
        if (id in own) own[id] = flag;
        Object.values(flags).filter((werte) => id in werte).forEach((werte) => { werte[id] = flag; });
        Object.values(docs).filter((werte) => id in werte).forEach((werte) => { Object.assign(werte[id], { flag, explicitFlag: flag }); });
      });
      const nur = (werte) => (recipeId ? Object.fromEntries(Object.entries(werte).filter(([id]) => id === recipeId)) : werte);
      const jeMitglied = (werte) => Object.fromEntries(Object.entries(werte).map(([uid, eintraege]) => [uid, nur(eintraege)]));
      return {
        own: Object.fromEntries(Object.entries(nur(own)).map(([id, flag]) => (
          [id, { flag, calculatedFlag: null, expiresAt: null, expiresAtMillis: null, isExpired: false }]
        ))),
        flags: jeMitglied(flags),
        docs: jeMitglied(docs),
      };
    },
  };
  return mock;
});

jest.mock('../utils/customLists', () => ({
  getStatusValiditySettings: () => Promise.resolve(mockStatusValiditySettings),
  getGroupStatusThresholds: () => Promise.resolve({
    groupThresholdKandidatMinKandidat: 50,
    groupThresholdKandidatMaxArchiv: 50,
    groupThresholdArchivMinArchiv: 50,
    groupThresholdArchivMaxKandidat: 50,
  }),
  getMaxKandidatenSchwelle: () => Promise.resolve(mockMaxKandidatenSchwelle),
  getButtonIcons: () => Promise.resolve({
    swipeRight: '👍',
    swipeLeft: '👎',
    swipeUp: '⭐',
    tagesmenuKachelMenu: '⋯',
    tagesmenuKachelMenuAlt: '⚪',
  }),
  DEFAULT_BUTTON_ICONS: {
    swipeRight: '👍',
    swipeLeft: '👎',
    swipeUp: '⭐',
    tagesmenuKachelMenu: '⋯',
    tagesmenuKachelMenuAlt: '⚪',
  },
  getEffectiveIcon: (icons, key) => icons[key] ?? '',
  getDarkModePreference: () => false,
}));

jest.mock('../utils/imageUtils', () => ({
  isBase64Image: jest.fn(() => false),
}));

jest.mock('../utils/recipeFirestore', () => ({
  updateRecipe: jest.fn(() => Promise.resolve()),
}));

jest.mock('../utils/groupFirestore', () => ({
  addRecipeToGroup: jest.fn(() => Promise.resolve()),
  removeRecipeFromGroup: jest.fn(() => Promise.resolve()),
}));

jest.mock('../utils/userFavorites', () => ({
  setzeFavorit: jest.fn(),
  getUserFavorites: async () => [],
  getCachedUserFavorites: () => null,
}));

// Saison-Matching läuft über ingredientID + Referenztabelle (seasonalFamily == Matrix-Name).
jest.mock('../contexts/NutritionReferenceContext', () => ({
  useOptionalNutritionReference: () => ({
    rows: [
      { ingredientID: 'spargel', seasonRelevant: true, seasonalFamily: 'Spargel' },
    ],
  }),
}));

beforeAll(() => {
  if (!HTMLElement.prototype.setPointerCapture) {
    HTMLElement.prototype.setPointerCapture = jest.fn();
  }
  if (!HTMLElement.prototype.releasePointerCapture) {
    HTMLElement.prototype.releasePointerCapture = jest.fn();
  }
});

beforeEach(() => {
  jest.clearAllMocks();
  mockActiveFlagsValue = {};
  mockAllMembersFlagsValue = {};
  mockAllMembersFlagDocsValue = {};
  mockLiesListe = null;
  mockMaxKandidatenSchwelle = Infinity;
  mockComputeGroupRecipeStatus = () => 'kandidat';
  mockStatusValiditySettings = {
    statusValidityDaysKandidat: null,
    statusValidityDaysGeparkt: null,
    statusValidityDaysArchiv: null,
  };
});

/** Wie in der App: Die gewählten Speisekategorien liegen eine Ebene höher (src/app/useAtelier.js) */
function Tagesmenu({ selectedCategories = [], ...props }) {
  const [gewaehlt, setGewaehlt] = useState(selectedCategories);
  return <Kochatelier {...props} selectedCategories={gewaehlt} onSelectedCategoriesChange={setGewaehlt} />;
}

const makeRecipe = (id, title) => ({ id, title, groupId: 'list1' });

const list = { id: 'list1', name: 'Test Liste', listKind: 'interactive', recipeIds: [] };
const currentUser = { id: 'user1', role: 'edit' };

const recipes = [
  makeRecipe('r1', 'Rezept 1'),
  makeRecipe('r2', 'Rezept 2'),
  makeRecipe('r3', 'Rezept 3'),
];

function renderMenu(recipeList = recipes) {
  return render(
    <Tagesmenu
      interactiveLists={[list]}
      recipes={recipeList}
      allUsers={[]}
      onSelectRecipe={() => {}}
      currentUser={currentUser}
    />
  );
}

function renderMenuWithListOverrides(recipeList = recipes, listOverride = {}, props = {}) {
  return render(
    <Tagesmenu
      interactiveLists={[{ ...list, ...listOverride }]}
      recipes={recipeList}
      allUsers={[]}
      onSelectRecipe={() => {}}
      currentUser={currentUser}
      {...props}
    />
  );
}

/**
 * Retrieve a React component's event props directly from the DOM node.
 * JSDOM's PointerEvent does not support clientX, so we bypass fireEvent
 * and call the handlers directly with plain mock event objects.
 */
function getReactProps(element) {
  const key = Object.keys(element).find((k) => k.startsWith('__reactProps$'));
  return key ? element[key] : null;
}

const TRANSITION_EVENT = { propertyName: 'transform' };

/** Simulate a full left-swipe gesture by calling the handlers directly. */
function swipeLeft(element) {
  const props = getReactProps(element);
  if (!props) throw new Error('No React props found on element');
  act(() => {
    props.onPointerDown({ clientX: 200, clientY: 300, pointerId: 1, currentTarget: element });
  });
  act(() => {
    // Move far enough to exceed DIRECTION_THRESHOLD (5 px) and SWIPE_THRESHOLD (50 px)
    props.onPointerMove({ clientX: 100, clientY: 300, pointerId: 1, currentTarget: element });
  });
  act(() => {
    props.onPointerUp({ clientX: 100, clientY: 300, pointerId: 1, currentTarget: element });
  });
}

/** Simulate a full right-swipe gesture. */
function swipeRight(element) {
  const props = getReactProps(element);
  if (!props) throw new Error('No React props found on element');
  act(() => {
    props.onPointerDown({ clientX: 200, clientY: 300, pointerId: 1, currentTarget: element });
  });
  act(() => {
    props.onPointerMove({ clientX: 300, clientY: 300, pointerId: 1, currentTarget: element });
  });
  act(() => {
    props.onPointerUp({ clientX: 300, clientY: 300, pointerId: 1, currentTarget: element });
  });
}

/** Simulate a full up-swipe gesture. */
function swipeUp(element) {
  const props = getReactProps(element);
  if (!props) throw new Error('No React props found on element');
  act(() => {
    props.onPointerDown({ clientX: 200, clientY: 300, pointerId: 1, currentTarget: element });
  });
  act(() => {
    props.onPointerMove({ clientX: 200, clientY: 200, pointerId: 1, currentTarget: element });
  });
  act(() => {
    props.onPointerUp({ clientX: 200, clientY: 200, pointerId: 1, currentTarget: element });
  });
}

/** Complete the flying animation for the top card. */
function finishSwipeAnimation(element) {
  act(() => {
    const props = getReactProps(element);
    props.onTransitionEnd?.(TRANSITION_EVENT);
  });
}

describe('Tagesmenu – swipe card consistency', () => {
  test('initial render shows the first recipe as the top card', async () => {
    await act(async () => { renderMenu(); });

    const topCard = document.querySelector('.tagesmenu-card-top');
    expect(topCard).not.toBeNull();
    expect(topCard).toHaveTextContent('Rezept 1');

    // Second and third cards are also rendered in the stack
    const allCards = document.querySelectorAll('.tagesmenu-card');
    expect(allCards).toHaveLength(3);
  });

  test('after swiping, the card that was second becomes the new top card', async () => {
    const { setRecipeSwipeFlag } = require('../utils/recipeSwipeFlags');
    await act(async () => { renderMenu(); });

    const topCard = document.querySelector('.tagesmenu-card-top');
    swipeLeft(topCard);
    finishSwipeAnimation(topCard);

    // Rezept 2 was behind Rezept 1 and must now be the top card
    expect(document.querySelector('.tagesmenu-card-top')).toHaveTextContent('Rezept 2');
    expect(setRecipeSwipeFlag).toHaveBeenCalledWith(
      'user1',
      'list1',
      'r1',
      'archiv',
      expect.objectContaining({
        recipeTitle: 'Rezept 1',
        memberIds: [],
        thresholds: {
          groupThresholdKandidatMinKandidat: 50,
          groupThresholdKandidatMaxArchiv: 50,
          groupThresholdArchivMinArchiv: 50,
          groupThresholdArchivMaxKandidat: 50,
        },
      })
    );
  });

  describe('in der Einführung der Seite ist der Wisch eine Übung (einfuehrung/uebung.js, Ablaufplan 9)', () => {
    const { setRecipeSwipeFlag } = require('../utils/recipeSwipeFlags');
    const stapel = () => document.querySelector('[data-einfuehrung="stapel"]');
    const oben = () => document.querySelector('.tagesmenu-card-top');
    const gemeldet = jest.fn();

    beforeEach(() => window.addEventListener(GEUEBT, gemeldet, true));
    afterEach(() => window.removeEventListener(GEUEBT, gemeldet, true));

    test('der Platz der obersten Karte steht fest, während sie selbst wegfliegt: Dorthin zeigt die Einführung', async () => {
      await act(async () => { renderMenu(); });
      expect(stapel().querySelector('[data-einfuehrung="stapel-karte"]')).toBeInTheDocument();
    });

    test.each([
      ['rechts', swipeRight],
      ['links', swipeLeft],
      ['hoch', swipeUp],
    ])('nach %s: Es wird nicht abgestimmt, der Stapel meldet die Richtung, und dieselbe Karte liegt wieder oben', async (richtung, wische) => {
      await act(async () => { renderMenu(); });
      beginneUebung(stapel());
      const karte = oben();
      wische(karte);
      expect(gemeldet).not.toHaveBeenCalled();
      finishSwipeAnimation(karte);

      expect(setRecipeSwipeFlag).not.toHaveBeenCalled();
      expect(gemeldet.mock.calls.map(([ereignis]) => ereignis.detail)).toEqual([richtung]);
      expect(oben()).toHaveTextContent('Rezept 1');
      // Ein neues Element, das einblendet, statt aufzuspringen
      expect(oben()).not.toBe(karte);
      expect(oben()).toHaveClass('tagesmenu-card--zurueck');
      expect(document.querySelectorAll('.tagesmenu-card')).toHaveLength(3);
    });

    test('jede weitere Übung blendet die Karte neu ein', async () => {
      await act(async () => { renderMenu(); });
      beginneUebung(stapel());
      const erste = oben();
      swipeRight(erste);
      finishSwipeAnimation(erste);
      const zweite = oben();
      swipeLeft(zweite);
      finishSwipeAnimation(zweite);

      expect(oben()).not.toBe(zweite);
      expect(oben()).toHaveTextContent('Rezept 1');
      expect(gemeldet.mock.calls.map(([ereignis]) => ereignis.detail)).toEqual(['rechts', 'links']);
      expect(setRecipeSwipeFlag).not.toHaveBeenCalled();
    });

    test('was als Übung begann, stimmt nicht ab, auch wenn die Einführung endet, während die Karte noch fliegt', async () => {
      await act(async () => { renderMenu(); });
      beginneUebung(stapel());
      const karte = oben();
      swipeLeft(karte);
      beendeUebung(stapel());
      finishSwipeAnimation(karte);

      expect(setRecipeSwipeFlag).not.toHaveBeenCalled();
      expect(oben()).toHaveTextContent('Rezept 1');
    });

    test('nach der Einführung stimmt derselbe Wisch wieder ab, und die nächste Karte rückt nach', async () => {
      await act(async () => { renderMenu(); });
      beginneUebung(stapel());
      swipeLeft(oben());
      finishSwipeAnimation(oben());
      beendeUebung(stapel());
      gemeldet.mockClear();

      const karte = oben();
      swipeLeft(karte);
      finishSwipeAnimation(karte);

      expect(setRecipeSwipeFlag).toHaveBeenCalledWith('user1', 'list1', 'r1', 'archiv', expect.anything());
      expect(gemeldet).not.toHaveBeenCalled();
      expect(oben()).toHaveTextContent('Rezept 2');
      expect(oben()).not.toHaveClass('tagesmenu-card--zurueck');
    });

    test('ohne Einführung trägt der Stapel kein Zeichen der Übung: Jeder Wisch stimmt ab', async () => {
      await act(async () => { renderMenu(); });
      const karte = oben();
      swipeUp(karte);
      finishSwipeAnimation(karte);

      expect(setRecipeSwipeFlag).toHaveBeenCalledWith('user1', 'list1', 'r1', 'kandidat', expect.anything());
      expect(gemeldet).not.toHaveBeenCalled();
    });
  });

  test('swipe metadata includes all list member ids for calculated flag updates', async () => {
    const { setRecipeSwipeFlag } = require('../utils/recipeSwipeFlags');
    await act(async () => {
      renderMenuWithListOverrides(recipes, { ownerId: 'user1', memberIds: ['user2'] });
    });

    const topCard = document.querySelector('.tagesmenu-card-top');
    swipeRight(topCard);
    finishSwipeAnimation(topCard);

    expect(setRecipeSwipeFlag).toHaveBeenCalledWith(
      'user1',
      'list1',
      'r1',
      'geparkt',
      expect.objectContaining({
        memberIds: ['user1', 'user2'],
        thresholds: {
          groupThresholdKandidatMinKandidat: 50,
          groupThresholdKandidatMaxArchiv: 50,
          groupThresholdArchivMinArchiv: 50,
          groupThresholdArchivMaxKandidat: 50,
        },
      })
    );
  });

  test('background card transitions are suppressed immediately after a swipe (justSwiped)', async () => {
    jest.useFakeTimers();
    try {
      await act(async () => { renderMenu(); });

      const topCard = document.querySelector('.tagesmenu-card-top');
      swipeLeft(topCard);
      finishSwipeAnimation(topCard);

      // Right after the swipe (before the RAF fires) background cards must have
      // transition: none so they do NOT animate back to their smaller stacked sizes.
      const backgroundCards = Array.from(
        document.querySelectorAll('.tagesmenu-card')
      ).filter((c) => !c.classList.contains('tagesmenu-card-top'));

      backgroundCards.forEach((card) => {
        expect(card.style.transition).toBe('none');
      });

      // After the requestAnimationFrame fires, transitions are restored
      act(() => { jest.runAllTimers(); });

      backgroundCards.forEach((card) => {
        expect(card.style.transition).toBe('transform 0.3s ease');
      });
    } finally {
      jest.useRealTimers();
    }
  });

  test('background card transitions are suppressed during the flying phase (geparkt swipe)', async () => {
    await act(async () => { renderMenu(); });

    const topCard = document.querySelector('.tagesmenu-card-top');
    // Start a right swipe (geparkt) – this puts the card into flying phase
    swipeRight(topCard);

    // During flying (before finishSwipeAnimation fires), background cards must have
    // transition: none so that a mid-animation reshuffle of listRecipes is invisible.
    const backgroundCards = Array.from(
      document.querySelectorAll('.tagesmenu-card')
    ).filter((c) => !c.classList.contains('tagesmenu-card-top'));

    backgroundCards.forEach((card) => {
      expect(card.style.transition).toBe('none');
    });
  });

  test('background card order is stable during flying phase (geparkt swipe)', async () => {
    await act(async () => { renderMenu(); });

    // Record the background-card titles before the swipe begins
    const getBackgroundTitles = () =>
      Array.from(document.querySelectorAll('.tagesmenu-card'))
        .filter((c) => !c.classList.contains('tagesmenu-card-top'))
        .map((c) => c.textContent.trim().split('\n')[0]);

    const backgroundTitlesBefore = getBackgroundTitles();

    const topCard = document.querySelector('.tagesmenu-card-top');
    // Swipe right (geparkt) – moves into flying phase without finishing animation
    swipeRight(topCard);

    // The background cards in the rendered stack must be the same as before
    expect(getBackgroundTitles()).toEqual(backgroundTitlesBefore);
  });

  test('after a geparkt swipe completes, the correct next card becomes top card', async () => {
    const { setRecipeSwipeFlag } = require('../utils/recipeSwipeFlags');
    await act(async () => { renderMenu(); });

    const topCard = document.querySelector('.tagesmenu-card-top');
    expect(topCard).toHaveTextContent('Rezept 1');

    swipeRight(topCard);
    finishSwipeAnimation(topCard);

    expect(document.querySelector('.tagesmenu-card-top')).toHaveTextContent('Rezept 2');
    expect(setRecipeSwipeFlag).toHaveBeenCalledWith(
      'user1',
      'list1',
      'r1',
      'geparkt',
      expect.objectContaining({
        recipeTitle: 'Rezept 1',
        memberIds: [],
        thresholds: {
          groupThresholdKandidatMinKandidat: 50,
          groupThresholdKandidatMaxArchiv: 50,
          groupThresholdArchivMinArchiv: 50,
          groupThresholdArchivMaxKandidat: 50,
        },
      })
    );
  });

  test('after a kandidat swipe completes, the correct next card becomes top card', async () => {
    await act(async () => { renderMenu(); });

    const topCard = document.querySelector('.tagesmenu-card-top');
    expect(topCard).toHaveTextContent('Rezept 1');

    swipeUp(topCard);
    finishSwipeAnimation(topCard);

    expect(document.querySelector('.tagesmenu-card-top')).toHaveTextContent('Rezept 2');
  });
});

describe('Tagesmenu – swipe stack prioritization', () => {
  test('ignores current user kandidat flags for priority-1 ordering', async () => {
    expect(currentUser.id).toBe('user1');

    mockActiveFlagsValue = {};
    mockAllMembersFlagsValue = {
      user1: { r2: 'kandidat' },
      user2: { r1: 'geparkt', r2: 'geparkt', r3: 'geparkt' },
    };
    mockAllMembersFlagDocsValue = {
      user1: {
        r2: { flag: 'kandidat', expiresAt: null, expiresAtMillis: null, isExpired: false },
      },
      user2: {
        r1: { flag: 'geparkt', expiresAt: null, expiresAtMillis: null, isExpired: false },
        r2: { flag: 'geparkt', expiresAt: null, expiresAtMillis: null, isExpired: false },
        r3: { flag: 'geparkt', expiresAt: null, expiresAtMillis: null, isExpired: false },
      },
    };

    await act(async () => {
      renderMenuWithListOverrides(recipes, { ownerId: 'user1', memberIds: ['user2'] });
    });

    expect(document.querySelector('.tagesmenu-card-top')).toHaveTextContent('Rezept 1');
  });

  test('priority-2 checks all members: recipe with a doc from any member is not P2', async () => {
    expect(currentUser.id).toBe('user1');

    // user1 has explicit geparkt flags for all recipes; user2 has no flags
    mockActiveFlagsValue = {};
    mockAllMembersFlagsValue = {
      user1: { r1: 'geparkt', r2: 'geparkt', r3: 'geparkt' },
      user2: { r1: 'geparkt', r2: 'geparkt', r3: 'geparkt' },
    };
    // Only user1 has a doc for r1 – but P2 checks ALL members, so r1 is not P2.
    // r2 and r3 have no docs from either member → P2.
    mockAllMembersFlagDocsValue = {
      user1: {
        r1: { flag: 'geparkt', expiresAt: null, expiresAtMillis: null, isExpired: false },
      },
      user2: {},
    };

    await act(async () => {
      renderMenuWithListOverrides(recipes, { ownerId: 'user1', memberIds: ['user2'] });
    });

    // Not P1 (all explicit 'geparkt' → positive and negative projections = 'geparkt')
    // r1 has a doc from user1 → not P2; r2 and r3 have no docs → P2
    // Expected order: r2 (P2), r3 (P2), r1 (P3)
    expect(document.querySelector('.tagesmenu-card-top')).toHaveTextContent('Rezept 2');
  });

  test('sorts recipes within the same priority by calculateRecipeSortIndex descending', async () => {
    const currentMonth = new Date().getMonth() + 1;
    mockAllMembersFlagsValue = {
      user1: {},
      user2: {},
    };
    mockAllMembersFlagDocsValue = {
      user1: {},
      user2: {},
    };
    const seasonMatrixEntries = [
      {
        name: 'Spargel',
        mainSeasonMonths: [currentMonth],
        secondarySeasonMonths: [],
        seasonScore: 100,
        isActive: true,
      },
    ];
    const p2Recipes = [
      {
        ...makeRecipe('r1', 'Rezept 1'),
        ingredients: [{ type: 'ingredient', text: '200g Tomaten' }],
      },
      {
        ...makeRecipe('r2', 'Rezept 2'),
        ingredients: [{ type: 'ingredient', text: '500g Spargel', ingredientID: 'spargel' }],
      },
    ];

    await act(async () => {
      renderMenuWithListOverrides(p2Recipes, { ownerId: 'user1', memberIds: ['user2'] }, { seasonMatrixEntries });
    });

    expect(document.querySelector('.tagesmenu-card-top')).toHaveTextContent('Rezept 2');
  });

  test('zählt die eigenen Kochdaten mit, die die App durchreicht: gestern gekocht rutscht nach hinten (Tech-Check P32)', async () => {
    mockAllMembersFlagsValue = { user1: {}, user2: {} };
    mockAllMembersFlagDocsValue = { user1: {}, user2: {} };

    await act(async () => {
      renderMenuWithListOverrides(
        [makeRecipe('r1', 'Rezept 1'), makeRecipe('r2', 'Rezept 2')],
        { ownerId: 'user1', memberIds: ['user2'] },
        { cookDatesMap: new Map([['r1', Date.now() - 24 * 60 * 60 * 1000]]) }
      );
    });

    expect(document.querySelector('.tagesmenu-card-top')).toHaveTextContent('Rezept 2');
  });

  test('prioritizes recipes with valid kandidat flag or pessimistic archiv potential before recipes without a swipe document', async () => {
    mockActiveFlagsValue = {};
    // user1 has no swipe docs; user2 has active flags: r1=archiv, r2=kandidat
    mockAllMembersFlagsValue = {
      user1: {},
      user2: {
        r1: 'archiv',
        r2: 'kandidat',
      },
    };
    // allMembersFlagDocs reflects the same active flags (no expired docs here)
    mockAllMembersFlagDocsValue = {
      user1: {},
      user2: {
        r1: { flag: 'archiv', expiresAt: null, expiresAtMillis: null, isExpired: false },
        r2: { flag: 'kandidat', expiresAt: null, expiresAtMillis: null, isExpired: false },
      },
    };

    await act(async () => {
      renderMenuWithListOverrides(recipes, { ownerId: 'user1', memberIds: ['user2'] });
    });

    // With the explicit-flag guard, P1 only applies when at least one member has voted.
    // r1: user2='archiv', user1=undefined → has explicit flag. Positive: user1→kandidat, user2=archiv → 50%/50% → 'kandidat' → P1
    // r2: user2='kandidat', user1=undefined → has explicit flag. Positive: both kandidat → 100% → P1
    // r3: no flags from either → no explicit flag → NOT P1 → P2 (no docs)
    // Expected order: r1 (P1), r2 (P1), r3 (P2)
    expect(document.querySelector('.tagesmenu-card-top')).toHaveTextContent('Rezept 1');

    swipeLeft(document.querySelector('.tagesmenu-card-top'));
    finishSwipeAnimation(document.querySelector('.tagesmenu-card-top'));
    expect(document.querySelector('.tagesmenu-card-top')).toHaveTextContent('Rezept 2');

    swipeLeft(document.querySelector('.tagesmenu-card-top'));
    finishSwipeAnimation(document.querySelector('.tagesmenu-card-top'));
    expect(document.querySelector('.tagesmenu-card-top')).toHaveTextContent('Rezept 3');
  });

  test('priority-3 sorts remaining recipes by createdAt descending (newest first)', async () => {
    const now = Date.now();
    // Recipes have explicit createdAt timestamps so P3 ordering is deterministic.
    // Both members have 'geparkt' for all recipes → neither P1 (geparkt not archiv/kandidat)
    // All recipes have docs from both members → not P2.
    // P3: sort by createdAt descending = newest timestamp first.
    mockActiveFlagsValue = {};
    mockAllMembersFlagsValue = {
      user1: { r1: 'geparkt', r2: 'geparkt', r3: 'geparkt' },
      user2: { r1: 'geparkt', r2: 'geparkt', r3: 'geparkt' },
    };
    mockAllMembersFlagDocsValue = {
      user1: {
        r1: { flag: 'geparkt', expiresAt: null, expiresAtMillis: null, isExpired: false },
        r2: { flag: 'geparkt', expiresAt: null, expiresAtMillis: null, isExpired: false },
        r3: { flag: 'geparkt', expiresAt: null, expiresAtMillis: null, isExpired: false },
      },
      user2: {
        r1: { flag: 'geparkt', expiresAt: null, expiresAtMillis: null, isExpired: false },
        r2: { flag: 'geparkt', expiresAt: null, expiresAtMillis: null, isExpired: false },
        r3: { flag: 'geparkt', expiresAt: null, expiresAtMillis: null, isExpired: false },
      },
    };

    const r1CreatedAt = now - 3 * 24 * 60 * 60 * 1000; // 3 days ago
    const r2CreatedAt = now - 7 * 24 * 60 * 60 * 1000; // 7 days ago (oldest)
    const r3CreatedAt = now - 1 * 24 * 60 * 60 * 1000; // 1 day ago (newest)
    // Beide Formate, die in Firestore stehen: Timestamp und ISO-Text (Tech-Check A18)
    const recipesWithCreatedAt = [
      { ...makeRecipe('r1', 'Rezept 1'), createdAt: { toDate: () => new Date(r1CreatedAt) } },
      { ...makeRecipe('r2', 'Rezept 2'), createdAt: { toDate: () => new Date(r2CreatedAt) } },
      { ...makeRecipe('r3', 'Rezept 3'), createdAt: new Date(r3CreatedAt).toISOString() },
    ];

    await act(async () => {
      renderMenuWithListOverrides(recipesWithCreatedAt, { ownerId: 'user1', memberIds: ['user2'] });
    });

    // P3: createdAt descending → r3 (1d ago, newest), r1 (3d ago), r2 (7d ago, oldest)
    expect(document.querySelector('.tagesmenu-card-top')).toHaveTextContent('Rezept 3');

    swipeLeft(document.querySelector('.tagesmenu-card-top'));
    finishSwipeAnimation(document.querySelector('.tagesmenu-card-top'));
    expect(document.querySelector('.tagesmenu-card-top')).toHaveTextContent('Rezept 1');

    swipeLeft(document.querySelector('.tagesmenu-card-top'));
    finishSwipeAnimation(document.querySelector('.tagesmenu-card-top'));
    expect(document.querySelector('.tagesmenu-card-top')).toHaveTextContent('Rezept 2');
  });

  test('current user is prioritized based on other member swipes', async () => {
    mockActiveFlagsValue = {};
    // currentUser=user1, other member=user2
    // user2 has already swiped: r2=kandidat, r3=archiv; user1 has nothing
    mockAllMembersFlagsValue = {
      user1: {},
      user2: { r2: 'kandidat', r3: 'archiv' },
    };
    mockAllMembersFlagDocsValue = {
      user1: {},
      user2: {
        r2: { flag: 'kandidat', expiresAt: null, expiresAtMillis: null, isExpired: false },
        r3: { flag: 'archiv', expiresAt: null, expiresAtMillis: null, isExpired: false },
      },
    };

    await act(async () => {
      renderMenuWithListOverrides(recipes, { ownerId: 'user1', memberIds: ['user2'] });
    });

    // With the explicit-flag guard, P1 requires at least one explicit flag.
    // r1: no flags from either user → NOT P1 → P2 (no docs in list)
    // r2: user2='kandidat', user1 nothing → has explicit flag. Positive: user2=kandidat, user1→kandidat → 100% → P1
    // r3: user2='archiv', user1 nothing → has explicit flag. Positive: user2=archiv, user1→kandidat → 50%/50% → 'kandidat' → P1
    // Expected order: r2 (P1), r3 (P1), r1 (P2)
    expect(document.querySelector('.tagesmenu-card-top')).toHaveTextContent('Rezept 2');

    swipeLeft(document.querySelector('.tagesmenu-card-top'));
    finishSwipeAnimation(document.querySelector('.tagesmenu-card-top'));
    expect(document.querySelector('.tagesmenu-card-top')).toHaveTextContent('Rezept 3');

    swipeLeft(document.querySelector('.tagesmenu-card-top'));
    finishSwipeAnimation(document.querySelector('.tagesmenu-card-top'));
    expect(document.querySelector('.tagesmenu-card-top')).toHaveTextContent('Rezept 1');
  });

  // ---- 9 required new test scenarios ----

  // A. Stack filter tests

  test('[A1] recipe with no swipeFlags doc appears in the stack', async () => {
    // currentUser has no doc for r1 → should appear
    mockActiveFlagsValue = {};
    mockAllMembersFlagsValue = {};
    mockAllMembersFlagDocsValue = {};

    await act(async () => {
      renderMenu([makeRecipe('r1', 'Rezept 1')]);
    });

    expect(document.querySelector('.tagesmenu-card-top')).toHaveTextContent('Rezept 1');
  });

  test('[A2] recipe with flag=null and expiresAt=null appears in the stack', async () => {
    // getSwipeFlagDocsByRecipeForUser returns a doc with flag=null → still available
    // We simulate by having mockActiveFlagsValue with flag=null (which our mock converts to a doc)
    mockActiveFlagsValue = { r1: null };
    mockAllMembersFlagsValue = {};
    mockAllMembersFlagDocsValue = {};

    await act(async () => {
      renderMenu([makeRecipe('r1', 'Rezept 1')]);
    });

    expect(document.querySelector('.tagesmenu-card-top')).toHaveTextContent('Rezept 1');
  });

  test('[A3] recipe with an explicit non-null flag does not appear in the stack', async () => {
    // r1 has flag='archiv' → not in stack. r2 has no doc → in stack
    mockActiveFlagsValue = { r1: 'archiv' };
    mockAllMembersFlagsValue = {};
    mockAllMembersFlagDocsValue = {};

    await act(async () => {
      renderMenu([makeRecipe('r1', 'Rezept 1'), makeRecipe('r2', 'Rezept 2')]);
    });

    // r1 is excluded; r2 is top
    expect(document.querySelector('.tagesmenu-card-top')).toHaveTextContent('Rezept 2');
  });

  // B. Prioritization tests

  test('[B4] priority-1 via positive projection to kandidat', async () => {
    // user2 voted kandidat for r1; user1 has no vote → positive projection = 'kandidat' → P1
    // r2 has no docs from anyone → P2
    // Expected: r1 first (P1), then r2 (P2)
    mockActiveFlagsValue = {};
    mockAllMembersFlagsValue = {
      user1: {},
      user2: { r1: 'kandidat' },
    };
    mockAllMembersFlagDocsValue = {
      user1: {},
      user2: {
        r1: { flag: 'kandidat', expiresAt: null, expiresAtMillis: null, isExpired: false },
      },
    };

    await act(async () => {
      renderMenuWithListOverrides(
        [makeRecipe('r1', 'Rezept 1'), makeRecipe('r2', 'Rezept 2')],
        { ownerId: 'user1', memberIds: ['user2'] }
      );
    });

    expect(document.querySelector('.tagesmenu-card-top')).toHaveTextContent('Rezept 1');
  });

  test('[B5] priority-1 via negative projection to archiv (3 members)', async () => {
    // 3 members: user1 (no vote), user2 (geparkt/abstain), user3 (archiv)
    // Positive: user1→kandidat, user2=geparkt (abstain), user3=archiv → 1/3 kandidat, 1/3 archiv → geparkt (NOT P1 via positive)
    // Negative: user1→archiv, user2=geparkt (abstain), user3=archiv → 2/3 archiv → archiv (P1 via negative!)
    mockActiveFlagsValue = {};
    mockAllMembersFlagsValue = {
      user1: {},
      user2: { r1: 'geparkt' },
      user3: { r1: 'archiv' },
    };
    mockAllMembersFlagDocsValue = {
      user1: {},
      user2: { r1: { flag: 'geparkt', expiresAt: null, expiresAtMillis: null, isExpired: false } },
      user3: { r1: { flag: 'archiv', expiresAt: null, expiresAtMillis: null, isExpired: false } },
    };
    // r2 has no docs → P2
    // Expected: r1 (P1 via negative), then r2 (P2)

    await act(async () => {
      renderMenuWithListOverrides(
        [makeRecipe('r1', 'Rezept 1'), makeRecipe('r2', 'Rezept 2')],
        { ownerId: 'user1', memberIds: ['user2', 'user3'] }
      );
    });

    expect(document.querySelector('.tagesmenu-card-top')).toHaveTextContent('Rezept 1');
  });

  test('[B6] priority-2 for recipes with no docs in the list', async () => {
    // r1 has a doc from user2; r2 has no docs from anyone → r2 is P2
    // Neither is P1 (explicit geparkt for r1, nothing for r2 but only 1 member with explicit vote)
    // Wait – with 2 members (user1, user2) and r2 having no votes:
    // Positive for r2: both undefined → both treated as kandidat → 'kandidat' → P1!
    // So r2 would be P1 too. Let me set up so r1 is also P1 to test P2.
    // We need: r3 to be P2 and not P1.
    // For r3 not P1: user1=geparkt (abstain), user2=geparkt (abstain) → positive=geparkt → not P1
    //                                                                     negative=geparkt → not P1
    // r3 has no docs or flags from any member → P2
    // r1 and r2 have docs (geparkt) from both members, geparkt→NOT P1 → P3
    mockActiveFlagsValue = {};
    mockAllMembersFlagsValue = {
      user1: { r1: 'geparkt', r2: 'geparkt' },
      user2: { r1: 'geparkt', r2: 'geparkt' },
    };
    // r1 and r2 have docs from both; r3 has no docs from either → P2
    mockAllMembersFlagDocsValue = {
      user1: {
        r1: { flag: 'geparkt', expiresAt: null, expiresAtMillis: null, isExpired: false },
        r2: { flag: 'geparkt', expiresAt: null, expiresAtMillis: null, isExpired: false },
      },
      user2: {
        r1: { flag: 'geparkt', expiresAt: null, expiresAtMillis: null, isExpired: false },
        r2: { flag: 'geparkt', expiresAt: null, expiresAtMillis: null, isExpired: false },
      },
    };

    await act(async () => {
      renderMenuWithListOverrides(
        [makeRecipe('r1', 'Rezept 1'), makeRecipe('r2', 'Rezept 2'), makeRecipe('r3', 'Rezept 3')],
        { ownerId: 'user1', memberIds: ['user2'] }
      );
    });

    // r1 and r2 are P3 (has docs, not P1); r3 has no docs → P2 → top card
    expect(document.querySelector('.tagesmenu-card-top')).toHaveTextContent('Rezept 3');
  });

  test('[B7] priority-3 orders by createdAt descending (newest first)', async () => {
    const now = Date.now();
    // Neither P1 (both geparkt → geparkt) nor P2 (both have docs)
    // P3 sort by createdAt descending: r3 newest, then r1, then r2
    mockActiveFlagsValue = {};
    mockAllMembersFlagsValue = {
      user1: { r1: 'geparkt', r2: 'geparkt', r3: 'geparkt' },
      user2: { r1: 'geparkt', r2: 'geparkt', r3: 'geparkt' },
    };
    mockAllMembersFlagDocsValue = {
      user1: {
        r1: { flag: 'geparkt', expiresAt: null, expiresAtMillis: null, isExpired: false },
        r2: { flag: 'geparkt', expiresAt: null, expiresAtMillis: null, isExpired: false },
        r3: { flag: 'geparkt', expiresAt: null, expiresAtMillis: null, isExpired: false },
      },
      user2: {
        r1: { flag: 'geparkt', expiresAt: null, expiresAtMillis: null, isExpired: false },
        r2: { flag: 'geparkt', expiresAt: null, expiresAtMillis: null, isExpired: false },
        r3: { flag: 'geparkt', expiresAt: null, expiresAtMillis: null, isExpired: false },
      },
    };

    const recipesWithTs = [
      { ...makeRecipe('r1', 'Rezept 1'), createdAt: { toDate: () => new Date(now - 3 * 86400000) } },
      { ...makeRecipe('r2', 'Rezept 2'), createdAt: { toDate: () => new Date(now - 7 * 86400000) } },
      { ...makeRecipe('r3', 'Rezept 3'), createdAt: { toDate: () => new Date(now - 1 * 86400000) } },
    ];

    await act(async () => {
      renderMenuWithListOverrides(recipesWithTs, { ownerId: 'user1', memberIds: ['user2'] });
    });

    // createdAt desc: r3 (1d ago) → r1 (3d ago) → r2 (7d ago)
    expect(document.querySelector('.tagesmenu-card-top')).toHaveTextContent('Rezept 3');
  });

  // C. Shared-candidate tests (using the Gemeinsame Kandidaten section at results view)

  test('[C8] shared candidates shown only when calculatedFlag=kandidat and future calculatedExpiresAt', async () => {
    const futureMs = Date.now() + 7 * 24 * 60 * 60 * 1000;
    const pastMs = Date.now() - 1 * 24 * 60 * 60 * 1000;
    mockMaxKandidatenSchwelle = 3;
    mockAllMembersFlagDocsValue = {
      user1: {
        r1: { flag: 'kandidat', explicitFlag: 'kandidat', expiresAtMillis: futureMs, isExpired: false },
        r2: { flag: 'kandidat', explicitFlag: 'kandidat', expiresAtMillis: pastMs, isExpired: true }, // expired → excluded
      },
      user2: {},
    };
    mockAllMembersFlagsValue = {
      user1: { r1: 'kandidat', r2: 'kandidat' },
      user2: {},
    };

    await act(async () => {
      renderMenuWithListOverrides(
        [makeRecipe('r1', 'Rezept 1'), makeRecipe('r2', 'Rezept 2'), makeRecipe('r3', 'Rezept 3')],
        { ownerId: 'user1', memberIds: ['user2'] }
      );
    });

    swipeLeft(document.querySelector('.tagesmenu-card-top'));
    finishSwipeAnimation(document.querySelector('.tagesmenu-card-top'));
    swipeLeft(document.querySelector('.tagesmenu-card-top'));
    finishSwipeAnimation(document.querySelector('.tagesmenu-card-top'));
    swipeLeft(document.querySelector('.tagesmenu-card-top'));
    finishSwipeAnimation(document.querySelector('.tagesmenu-card-top'));
    await act(async () => {}); // let the authoritative flag-doc reload settle

    const gemeinsameGroup = document.querySelector('.tagesmenu-results-group--gemeinsame-kandidaten');
    expect(gemeinsameGroup).not.toBeNull();
    const tileNames = Array.from(gemeinsameGroup.querySelectorAll('.tagesmenu-results-tile-name'))
      .map((el) => el.textContent);
    // Only r1 qualifies (future expiresAt and kandidat); r2 is expired; r3 has no kandidat doc
    expect(tileNames).toContain('Rezept 1');
    expect(tileNames).not.toContain('Rezept 2');
    expect(tileNames).not.toContain('Rezept 3');
  });

  test('[C9] shared candidates capped by maxKandidatenSchwelle', async () => {
    const futureMs = Date.now() + 7 * 24 * 60 * 60 * 1000;
    mockMaxKandidatenSchwelle = 1; // cap at 1
    // Use 'geparkt' for groupRecipeStatus so candidateScore stays 0 and the threshold
    // is not triggered immediately (which would skip the swipe stack entirely).
    mockComputeGroupRecipeStatus = () => 'geparkt';
    mockAllMembersFlagDocsValue = {
      user1: {
        r1: { flag: 'kandidat', explicitFlag: 'kandidat', expiresAtMillis: futureMs, isExpired: false },
        r2: { flag: 'kandidat', explicitFlag: 'kandidat', expiresAtMillis: futureMs, isExpired: false },
        r3: { flag: 'kandidat', explicitFlag: 'kandidat', expiresAtMillis: futureMs, isExpired: false },
      },
      user2: {},
    };
    mockAllMembersFlagsValue = {
      user1: { r1: 'kandidat', r2: 'kandidat', r3: 'kandidat' },
      user2: {},
    };

    await act(async () => {
      renderMenuWithListOverrides(
        [makeRecipe('r1', 'Rezept 1'), makeRecipe('r2', 'Rezept 2'), makeRecipe('r3', 'Rezept 3')],
        { ownerId: 'user1', memberIds: ['user2'] }
      );
    });

    swipeLeft(document.querySelector('.tagesmenu-card-top'));
    finishSwipeAnimation(document.querySelector('.tagesmenu-card-top'));
    swipeLeft(document.querySelector('.tagesmenu-card-top'));
    finishSwipeAnimation(document.querySelector('.tagesmenu-card-top'));
    swipeLeft(document.querySelector('.tagesmenu-card-top'));
    finishSwipeAnimation(document.querySelector('.tagesmenu-card-top'));

    const gemeinsameGroup = document.querySelector('.tagesmenu-results-group--gemeinsame-kandidaten');
    expect(gemeinsameGroup).not.toBeNull();
    const tiles = gemeinsameGroup.querySelectorAll('.tagesmenu-results-tile');
    // All 3 qualify but cap = 1
    expect(tiles).toHaveLength(1);
  });
});

describe('Tagesmenu – completion tile view', () => {
  /** Swipe all three recipes and complete the animations. */
  function swipeAllCards(swipeActions) {
    swipeActions.forEach((swipeFn) => {
      const topCard = document.querySelector('.tagesmenu-card-top');
      swipeFn(topCard);
      finishSwipeAnimation(topCard);
    });
  }

  test('shows tile view after all cards are swiped', async () => {
    await act(async () => { renderMenu(); });
    swipeAllCards([swipeLeft, swipeLeft, swipeLeft]);

    expect(document.querySelector('.tagesmenu-results')).not.toBeNull();
    expect(document.querySelector('.tagesmenu-stack')).toBeNull();
  });

  test('groups swiped-left recipes under Archiviert', async () => {
    await act(async () => { renderMenu(); });
    swipeAllCards([swipeLeft, swipeLeft, swipeLeft]);

    const groups = document.querySelectorAll('.tagesmenu-results-group');
    expect(groups).toHaveLength(1);
    expect(groups[0]).toHaveTextContent('Archiviert');
    expect(document.querySelectorAll('.tagesmenu-results-tile')).toHaveLength(3);
  });

  test('groups swiped-right recipes under Für später', async () => {
    await act(async () => { renderMenu(); });
    swipeAllCards([swipeRight, swipeRight, swipeRight]);

    const group = document.querySelector('.tagesmenu-results-group');
    expect(group).toHaveTextContent('Für später');
    expect(document.querySelectorAll('.tagesmenu-results-tile')).toHaveLength(3);
  });

  test('groups swiped-up recipes under Kandidat', async () => {
    await act(async () => { renderMenu(); });
    swipeAllCards([swipeUp, swipeUp, swipeUp]);

    const group = document.querySelector('.tagesmenu-results-group');
    expect(group).toHaveTextContent('Kandidat');
    expect(document.querySelectorAll('.tagesmenu-results-tile')).toHaveLength(3);
  });

  test('shows multiple groups when different swipe directions are used', async () => {
    await act(async () => { renderMenu(); });
    swipeAllCards([swipeUp, swipeRight, swipeLeft]);

    const groups = document.querySelectorAll('.tagesmenu-results-group');
    expect(groups).toHaveLength(3);
    expect(groups[0]).toHaveTextContent('Kandidat');
    expect(groups[1]).toHaveTextContent('Für später');
    expect(groups[2]).toHaveTextContent('Archiviert');
    expect(document.querySelectorAll('.tagesmenu-results-tile')).toHaveLength(3);
  });

  test('tiles display recipe titles', async () => {
    await act(async () => { renderMenu(); });
    swipeAllCards([swipeLeft, swipeLeft, swipeLeft]);

    const tiles = document.querySelectorAll('.tagesmenu-results-tile');
    const tileTexts = Array.from(tiles).map((t) =>
      t.querySelector('.tagesmenu-results-tile-name')?.textContent
    );
    expect(tileTexts).toEqual(
      expect.arrayContaining(['Rezept 1', 'Rezept 2', 'Rezept 3'])
    );
  });

  test('long tile titles render in the dedicated title element', async () => {
    const longTitle = 'Ein sehr sehr sehr sehr sehr sehr sehr sehr sehr langer Rezepttitel';
    await act(async () => { renderMenu([makeRecipe('r1', longTitle)]); });
    swipeAllCards([swipeLeft]);

    const tileTitle = document.querySelector('.tagesmenu-results-tile-name');
    expect(tileTitle).not.toBeNull();
    expect(tileTitle).toHaveTextContent(longTitle);
    expect(tileTitle.innerHTML).not.toContain('<br');
  });

  test('results view has no restart button', async () => {
    await act(async () => { renderMenu(); });
    swipeAllCards([swipeLeft, swipeLeft, swipeLeft]);

    // Results view should be visible
    expect(document.querySelector('.tagesmenu-results')).not.toBeNull();

    // Restart button should not exist
    expect(document.querySelector('.tagesmenu-restart-btn')).toBeNull();
  });

  test('tile click triggers onSelectRecipe with the correct recipe', async () => {
    const onSelectRecipe = jest.fn();
    await act(async () => {
      render(
        <Tagesmenu
          interactiveLists={[list]}
          recipes={recipes}
          allUsers={[]}
          onSelectRecipe={onSelectRecipe}
          currentUser={currentUser}
        />
      );
    });
    swipeAllCards([swipeLeft, swipeLeft, swipeLeft]);

    const firstTile = document.querySelector('.tagesmenu-results-tile');
    act(() => { firstTile.click(); });

    expect(onSelectRecipe).toHaveBeenCalledTimes(1);
    expect(onSelectRecipe).toHaveBeenCalledWith(
      expect.objectContaining({ id: 'r1' }),
      { listId: 'list1', view: 'results' }
    );
  });

  test('restoreState reopens the results grid of the given list', async () => {
    await act(async () => {
      render(
        <Tagesmenu
          interactiveLists={[list]}
          recipes={recipes}
          allUsers={[]}
          onSelectRecipe={jest.fn()}
          currentUser={currentUser}
          restoreState={{ listId: 'list1', view: 'results' }}
        />
      );
    });
    expect(document.querySelector('.tagesmenu-results')).not.toBeNull();
  });

  test('grid reached via restoreState shows "Zurück zum Swipestapel" and returns to the stack', async () => {
    await act(async () => {
      render(
        <Tagesmenu
          interactiveLists={[list]}
          recipes={recipes}
          allUsers={[]}
          onSelectRecipe={jest.fn()}
          currentUser={currentUser}
          restoreState={{ listId: 'list1', view: 'results' }}
        />
      );
    });
    const btn = document.querySelector('.tagesmenu-zurueck-zum-stapel-btn');
    expect(btn).not.toBeNull();
    expect(btn.getAttribute('aria-label')).toBe('Zurück zum Swipestapel');
    act(() => { btn.click(); });
    expect(document.querySelector('.tagesmenu-results')).toBeNull();
    expect(document.querySelector('.tagesmenu-zurueck-zum-stapel-btn')).toBeNull();
  });
});

describe('Tagesmenu – pre-existing active flags', () => {
  beforeEach(() => {
    mockActiveFlagsValue = {};
    mockAllMembersFlagsValue = {};
  });

  afterEach(() => {
    mockActiveFlagsValue = {};
    mockAllMembersFlagsValue = {};
  });

  test('no swipe card is shown before active flags are loaded', async () => {
    // Do NOT await – check the synchronous state before the promise resolves
    renderMenu();

    // While flags are still loading, neither the swipe stack nor the results
    // view should be visible, preventing any flash of recipe cards.
    expect(document.querySelector('.tagesmenu-stack')).toBeNull();
    expect(document.querySelector('.tagesmenu-results')).toBeNull();

    // Flush pending async operations so the component can unmount cleanly
    await act(async () => {});
  });

  test('shows tile view immediately when all recipes already have active flags', async () => {
    mockActiveFlagsValue = { r1: 'kandidat', r2: 'geparkt', r3: 'archiv' };

    await act(async () => {
      renderMenu();
    });

    // No swipeable cards remain → tile view should be shown
    expect(document.querySelector('.tagesmenu-results')).not.toBeNull();
    expect(document.querySelector('.tagesmenu-stack')).toBeNull();

    const groups = document.querySelectorAll('.tagesmenu-results-group');
    expect(groups).toHaveLength(3);
    expect(groups[0]).toHaveTextContent('Kandidat');
    expect(groups[1]).toHaveTextContent('Für später');
    expect(groups[2]).toHaveTextContent('Archiviert');
    expect(document.querySelectorAll('.tagesmenu-results-tile')).toHaveLength(3);
  });

  test('shows only un-swiped recipes when some flags are pre-existing', async () => {
    // r1 already has a flag; only r2 and r3 should appear in the swipe stack
    mockActiveFlagsValue = { r1: 'kandidat' };

    await act(async () => {
      renderMenu();
    });

    // The swipe stack should show r2 as the top card (r1 is filtered out)
    const topCard = document.querySelector('.tagesmenu-card-top');
    expect(topCard).not.toBeNull();
    expect(topCard).toHaveTextContent('Rezept 2');
  });

  test('tile view includes pre-flagged recipes alongside current-session swipes', async () => {
    // r1 already has a flag from a previous session; r2 and r3 are new
    mockActiveFlagsValue = { r1: 'kandidat' };

    await act(async () => {
      renderMenu();
    });

    // Only r2 and r3 are in the swipe stack; swipe them both left (archiv)
    function swipeCardLeft() {
      const topCard = document.querySelector('.tagesmenu-card-top');
      const propsKey = Object.keys(topCard).find((k) => k.startsWith('__reactProps$'));
      const props = topCard[propsKey];
      act(() => { props.onPointerDown({ clientX: 200, clientY: 300, pointerId: 1, currentTarget: topCard }); });
      act(() => { props.onPointerMove({ clientX: 100, clientY: 300, pointerId: 1, currentTarget: topCard }); });
      act(() => { props.onPointerUp({ clientX: 100, clientY: 300, pointerId: 1, currentTarget: topCard }); });
      // Re-read props after the state update so we get the updated handleTransitionEnd
      act(() => {
        const freshPropsKey = Object.keys(topCard).find((k) => k.startsWith('__reactProps$'));
        topCard[freshPropsKey].onTransitionEnd?.({ propertyName: 'transform' });
      });
    }

    swipeCardLeft(); // swipe r2 left → archiv
    swipeCardLeft(); // swipe r3 left → archiv

    // Tile view should now show all 3 recipes:
    // r1 (kandidat from activeFlags) + r2, r3 (archiv from current-session swipeResults)
    expect(document.querySelector('.tagesmenu-results')).not.toBeNull();

    const groups = document.querySelectorAll('.tagesmenu-results-group');
    expect(groups).toHaveLength(2);
    expect(groups[0]).toHaveTextContent('Kandidat');
    expect(groups[1]).toHaveTextContent('Archiviert');
    expect(document.querySelectorAll('.tagesmenu-results-tile')).toHaveLength(3);
  });

  test('Gemeinsamer Status does not show a Kandidat group; kandidat recipes appear only in Meine Auswahl', async () => {
    // Setup: 5 recipes total, r1 and r2 have pre-existing flags from a previous session, r3-r5 are new
    mockActiveFlagsValue = { r1: 'kandidat', r2: 'archiv' };
    
    // Multi-member list to enable "Gemeinsamer Status" section
    const multiMemberList = {
      id: 'list1',
      name: 'Test Liste',
      listKind: 'interactive',
      recipeIds: [],
      ownerId: 'user1',
      memberIds: ['user2'],
    };

    // Set up group status: all recipes are considered 'kandidat' by the mock
    mockAllMembersFlagsValue = {
      user1: { r1: 'kandidat', r2: 'kandidat', r3: 'kandidat', r4: 'kandidat', r5: 'kandidat' },
      user2: { r1: 'kandidat', r2: 'kandidat', r3: 'kandidat', r4: 'kandidat', r5: 'kandidat' },
    };

    const allRecipes = [
      makeRecipe('r1', 'Old Recipe 1'),
      makeRecipe('r2', 'Old Recipe 2'),
      makeRecipe('r3', 'New Recipe 3'),
      makeRecipe('r4', 'New Recipe 4'),
      makeRecipe('r5', 'New Recipe 5'),
    ];

    await act(async () => {
      render(
        <Tagesmenu
          interactiveLists={[multiMemberList]}
          recipes={allRecipes}
          allUsers={[]}
          onSelectRecipe={() => {}}
          currentUser={currentUser}
        />
      );
    });

    // Swipe through all new recipes (r3, r4, r5)
    function swipeCardUp() {
      const topCard = document.querySelector('.tagesmenu-card-top');
      if (!topCard) return;
      const propsKey = Object.keys(topCard).find((k) => k.startsWith('__reactProps$'));
      const props = topCard[propsKey];
      act(() => { props.onPointerDown({ clientX: 200, clientY: 300, pointerId: 1, currentTarget: topCard }); });
      act(() => { props.onPointerMove({ clientX: 200, clientY: 200, pointerId: 1, currentTarget: topCard }); });
      act(() => { props.onPointerUp({ clientX: 200, clientY: 200, pointerId: 1, currentTarget: topCard }); });
      act(() => {
        const freshPropsKey = Object.keys(topCard).find((k) => k.startsWith('__reactProps$'));
        topCard[freshPropsKey].onTransitionEnd?.({ propertyName: 'transform' });
      });
    }

    swipeCardUp(); // swipe r3 up → kandidat
    swipeCardUp(); // swipe r4 up → kandidat
    swipeCardUp(); // swipe r5 up → kandidat

    // Results view should be shown
    expect(document.querySelector('.tagesmenu-results')).not.toBeNull();

    // "Gemeinsamer Status" section should NOT be shown since all group statuses are 'kandidat'
    // (Kandidat group removed from "Gemeinsamer Status"; no archiv recipes; no flag docs, so no shared candidates)
    const sharedStatusTitle = Array.from(document.querySelectorAll('.tagesmenu-results-section-title'))
      .find(el => el.textContent === 'Gemeinsamer Status');
    expect(sharedStatusTitle).toBeUndefined();

    // Meine Auswahl is now in a dedicated view accessible via the bottom-center button
    // Verify the button is shown (currentUser has no tagesmenuTestmode=false, so button is visible)
    expect(document.querySelector('.tagesmenu-meine-auswahl-btn')).not.toBeNull();

    // Verify no "Kandidat" group heading appears in the results view (it belongs in Meine Auswahl view)
    const resultGroupHeadings = Array.from(document.querySelectorAll('.tagesmenu-results .tagesmenu-results-group-title'))
      .map(el => el.textContent);
    expect(resultGroupHeadings.filter(h => h === 'Kandidat')).toHaveLength(0);
  });

  test('Gemeinsamer Status does not show Kandidat group for pre-existing kandidat flags; recipes appear in Meine Auswahl', async () => {
    // Simulate returning to Tagesmenü: all recipes already flagged from a previous session.
    // swipeResults will be empty (no swipes this session).
    mockActiveFlagsValue = { r1: 'kandidat', r2: 'kandidat', r3: 'kandidat' };

    const multiMemberList = {
      id: 'list1',
      name: 'Test Liste',
      listKind: 'interactive',
      recipeIds: [],
      ownerId: 'user1',
      memberIds: ['user2'],
    };

    mockAllMembersFlagsValue = {
      user1: { r1: 'kandidat', r2: 'kandidat', r3: 'kandidat' },
      user2: { r1: 'kandidat', r2: 'kandidat', r3: 'kandidat' },
    };

    const allRecipes = [
      makeRecipe('r1', 'Rezept 1'),
      makeRecipe('r2', 'Rezept 2'),
      makeRecipe('r3', 'Rezept 3'),
    ];

    await act(async () => {
      render(
        <Tagesmenu
          interactiveLists={[multiMemberList]}
          recipes={allRecipes}
          allUsers={[]}
          onSelectRecipe={() => {}}
          currentUser={currentUser}
        />
      );
    });

    // All recipes have active flags, so the swipe stack is empty and results page shows immediately
    expect(document.querySelector('.tagesmenu-results')).not.toBeNull();

    // "Gemeinsamer Status" section should NOT be shown:
    // all group statuses are 'kandidat', Kandidat group was removed from Gemeinsamer Status,
    // no archiv recipes exist, and there are no flag docs (no Gemeinsame Kandidaten).
    const sharedStatusTitle = Array.from(document.querySelectorAll('.tagesmenu-results-section-title'))
      .find(el => el.textContent === 'Gemeinsamer Status');
    expect(sharedStatusTitle).toBeUndefined();

    // "Meine Auswahl" is now in a dedicated view accessible via the bottom-center button
    const meineAuswahlBtn = document.querySelector('.tagesmenu-meine-auswahl-btn');
    expect(meineAuswahlBtn).not.toBeNull();

    // Click the button to open the Meine Auswahl view
    act(() => { fireEvent.click(meineAuswahlBtn); });

    expect(document.querySelector('.tagesmenu-meine-auswahl')).not.toBeNull();

    const meineAuswahlKandidatGroup = Array.from(document.querySelectorAll('.tagesmenu-results-group'))
      .find(el => el.querySelector('.tagesmenu-results-group-title')?.textContent === 'Kandidat');
    expect(meineAuswahlKandidatGroup).not.toBeNull();

    const tileNames = Array.from(meineAuswahlKandidatGroup.querySelectorAll('.tagesmenu-results-tile-name'))
      .map(el => el.textContent);
    expect(tileNames).toContain('Rezept 1');
    expect(tileNames).toContain('Rezept 2');
    expect(tileNames).toContain('Rezept 3');
  });
});

describe('Tagesmenu – candidate score threshold (maxKandidatenSchwelle)', () => {
  // Two-member list: user1 = current swiper (owner), user2 = other member.
  // The score is computed from user2's votes only (current user excluded).
  const listWithTwoMembers = {
    id: 'list1',
    name: 'Test Liste',
    listKind: 'interactive',
    recipeIds: [],
    ownerId: 'user1',
    memberIds: ['user2'],
  };

  function renderMenuWithTwoMembers(recipeList = recipes) {
    return render(
      <Tagesmenu
        interactiveLists={[listWithTwoMembers]}
        recipes={recipeList}
        allUsers={[]}
        onSelectRecipe={() => {}}
        currentUser={currentUser}
      />
    );
  }

  beforeEach(() => {
    mockActiveFlagsValue = {};
    mockAllMembersFlagsValue = {};
    mockMaxKandidatenSchwelle = Infinity;
  });

  afterEach(() => {
    mockActiveFlagsValue = {};
    mockAllMembersFlagsValue = {};
    mockMaxKandidatenSchwelle = Infinity;
  });

  test('swipe stack is not ended early without a limit', async () => {
    // user2 has voted all recipes → S = 3 * 1/(1+0) = 3, but there is no limit to reach.
    mockMaxKandidatenSchwelle = Infinity;
    mockAllMembersFlagsValue = { user2: { r1: 'kandidat', r2: 'kandidat', r3: 'kandidat' } };

    await act(async () => { renderMenuWithTwoMembers(); });

    expect(document.querySelector('.tagesmenu-stack')).not.toBeNull();
    expect(document.querySelector('.tagesmenu-results')).toBeNull();
  });

  test('stack ends immediately when other members have voted all recipes (current user excluded from formula)', async () => {
    // user2 has voted all 3 recipes → otherMembers (user2) have ni=0 for every recipe
    // S = 3 * 1/(1+0) = 3; threshold = 2 → 3 >= 2 → stack ends immediately
    // user1/currentUser has not swiped anything but their missing votes are excluded
    mockMaxKandidatenSchwelle = 2;
    mockAllMembersFlagsValue = { user2: { r1: 'kandidat', r2: 'kandidat', r3: 'kandidat' } };

    await act(async () => { renderMenuWithTwoMembers(); });

    expect(document.querySelector('.tagesmenu-results')).not.toBeNull();
    expect(document.querySelector('.tagesmenu-stack')).toBeNull();
  });

  test('no swipe card flickers before results view when threshold is already met at initial load', async () => {
    // Regression test: before the fix, flagsLoaded became true before maxKandidatenSchwelle
    // and allMembersFlags resolved, causing the swipe stack to briefly appear (flicker)
    // even when the threshold was already exceeded at load time.
    mockMaxKandidatenSchwelle = 2;
    mockAllMembersFlagsValue = { user2: { r1: 'kandidat', r2: 'kandidat', r3: 'kandidat' } };

    // Do NOT await – check the state while async loads are still pending.
    // The swipe stack must never be visible at any point during loading.
    renderMenuWithTwoMembers();

    expect(document.querySelector('.tagesmenu-stack')).toBeNull();
    expect(document.querySelector('.tagesmenu-results')).toBeNull();

    // After all data resolves, results view appears directly with no stack visible.
    await act(async () => {});

    expect(document.querySelector('.tagesmenu-results')).not.toBeNull();
    expect(document.querySelector('.tagesmenu-stack')).toBeNull();
  });

  test('stack stays open when other member has not yet voted (S < threshold)', async () => {
    // user2 has not voted any recipe → ni=1 for each (1 other member, none swiped)
    // S = 3 * 1/(1+1) = 1.5; threshold = 2 → 1.5 < 2 → stack continues
    mockMaxKandidatenSchwelle = 2;
    mockAllMembersFlagsValue = {}; // user2 has no votes yet

    await act(async () => { renderMenuWithTwoMembers(); });

    expect(document.querySelector('.tagesmenu-stack')).not.toBeNull();
    expect(document.querySelector('.tagesmenu-results')).toBeNull();
  });

  test('stack ends when other member has voted partially and S exactly meets threshold', async () => {
    // user2 voted r1 and r2 (not r3) → ni: r1=0, r2=0, r3=1
    // S = 1/(1+0) + 1/(1+0) + 1/(1+1) = 1 + 1 + 0.5 = 2.5; threshold = 2 → 2.5 >= 2 → ends
    mockMaxKandidatenSchwelle = 2;
    mockAllMembersFlagsValue = { user2: { r1: 'kandidat', r2: 'kandidat' } };

    await act(async () => { renderMenuWithTwoMembers(); });

    expect(document.querySelector('.tagesmenu-results')).not.toBeNull();
    expect(document.querySelector('.tagesmenu-stack')).toBeNull();
  });

  test('threshold is preserved and reloaded when switching between lists', async () => {
    // List 1: threshold set, all recipes voted → results shown immediately
    mockMaxKandidatenSchwelle = 2;
    mockAllMembersFlagsValue = { user2: { r1: 'kandidat', r2: 'kandidat', r3: 'kandidat' } };

    const list1 = {
      id: 'list1',
      name: 'Liste 1',
      listKind: 'interactive',
      recipeIds: [],
      ownerId: 'user1',
      memberIds: ['user2'],
    };
    const list2 = {
      id: 'list2',
      name: 'Liste 2',
      listKind: 'interactive',
      recipeIds: [],
      ownerId: 'user1',
      memberIds: ['user2'],
    };
    const recipesForBothLists = [
      { id: 'r1', title: 'Rezept 1', groupId: 'list1' },
      { id: 'r2', title: 'Rezept 2', groupId: 'list1' },
      { id: 'r3', title: 'Rezept 3', groupId: 'list1' },
      { id: 'r4', title: 'Rezept 4', groupId: 'list2' },
    ];

    const { container } = await act(async () =>
      render(
        <Tagesmenu
          interactiveLists={[list1, list2]}
          recipes={recipesForBothLists}
          allUsers={[]}
          onSelectRecipe={() => {}}
          currentUser={currentUser}
        />
      )
    );

    // List 1 starts selected; all recipes voted → results view due to threshold
    expect(container.querySelector('.tagesmenu-results')).not.toBeNull();

    // Open the filter overlay and switch to list 2
    const filterBtn = container.querySelector('.tagesmenu-filter-btn');
    await act(async () => { filterBtn.click(); });

    const pills = container.querySelectorAll('.mobile-search-filter-pill');
    // Second pill = list2
    await act(async () => { pills[1].click(); });

    // List 2 has r4 not voted by user2 → score 1/(1+1) = 0.5 < threshold 2 → stack shown
    expect(container.querySelector('.tagesmenu-stack')).not.toBeNull();
    expect(container.querySelector('.tagesmenu-results')).toBeNull();

    // Open overlay again and switch back to list 1
    // Note: the active list (list2) is shown first in the overlay, so list1 is at index 1
    const filterBtn2 = container.querySelector('.tagesmenu-filter-btn');
    await act(async () => { filterBtn2.click(); });

    const pills2 = container.querySelectorAll('.mobile-search-filter-pill');
    await act(async () => { pills2[1].click(); });

    expect(container.querySelector('.tagesmenu-results')).not.toBeNull();
  });
});

describe('Tagesmenu – Listenwechsel behält Ansicht', () => {
  test('Wechsel der Liste aus der Gridansicht bleibt in der Gridansicht', async () => {
    const mk = (id) => ({ id, name: id, listKind: 'interactive', recipeIds: [], ownerId: 'user1', memberIds: [] });
    const lists = [mk('listA'), mk('listB')];
    const recs = [
      { id: 'a1', title: 'A1', groupId: 'listA' },
      { id: 'b1', title: 'B1', groupId: 'listB' },
    ];
    const { container } = await act(async () =>
      render(
        <Tagesmenu
          interactiveLists={lists}
          recipes={recs}
          allUsers={[]}
          onSelectRecipe={() => {}}
          currentUser={currentUser}
        />
      )
    );
    // Stack view first; open grid via the "Zum Tagesmenü" FAB if available, else skip assertions on it
    const switchList = async () => {
      await act(async () => { container.querySelector('.tagesmenu-filter-btn').click(); });
      const pills = container.querySelectorAll('.mobile-search-filter-pill');
      await act(async () => { pills[1].click(); });
    };
    const wasGrid = container.querySelector('.tagesmenu-results') !== null;
    await switchList();
    expect(container.querySelector('.tagesmenu-results') !== null).toBe(wasGrid);
  });
});

describe('Tagesmenu – Speisekategorien-Filter', () => {
  test('übernimmt vorausgewählte Kategorien in den Kochatelier-Filter', async () => {
    const categoryRecipes = [
      { ...makeRecipe('r1', 'Herzhaft'), speisekategorie: ['Hauptspeisen'] },
      { ...makeRecipe('r2', 'Süßspeise'), speisekategorie: ['Dessert'] },
    ];

    const { container } = await act(async () =>
      render(
        <Tagesmenu
          interactiveLists={[list]}
          recipes={categoryRecipes}
          allUsers={[]}
          onSelectRecipe={() => {}}
          currentUser={currentUser}
          selectedCategories={['Dessert']}
          onSelectedCategoriesChange={() => {}}
        />
      )
    );

    expect(container.querySelector('.tagesmenu-card-top')).toHaveTextContent('Süßspeise');

    await act(async () => {
      screen.getByRole('button', { name: /filter öffnen/i }).click();
    });

    expect(screen.getByRole('button', { name: 'Dessert' })).toHaveAttribute('aria-pressed', 'true');
  });

  test('zeigt den Speisekategorien-Filter auch bei nur einer Liste und filtert den Swipekarten-Stapel', async () => {
    const categoryRecipes = [
      { ...makeRecipe('r1', 'Herzhaft'), speisekategorie: ['Hauptspeisen'] },
      { ...makeRecipe('r2', 'Süßspeise'), speisekategorie: ['Dessert'] },
    ];

    const { container } = await act(async () => renderMenu(categoryRecipes));

    await act(async () => {
      screen.getByRole('button', { name: /filter öffnen/i }).click();
    });

    const dessertPill = screen.getByRole('button', { name: 'Dessert' });
    expect(dessertPill).toBeInTheDocument();

    await act(async () => {
      dessertPill.click();
    });

    expect(container.querySelector('.tagesmenu-card-top')).toHaveTextContent('Süßspeise');
  });

  test('lässt gemeinsame Kandidaten trotz aktivem Speisekategorien-Filter unverändert', async () => {
    const futureMs = Date.now() + 60_000;
    mockMaxKandidatenSchwelle = 2;
    mockAllMembersFlagsValue = {
      user1: { r1: 'kandidat', r2: 'kandidat' },
      user2: { r1: 'kandidat', r2: 'kandidat' },
    };
    mockAllMembersFlagDocsValue = {
      user1: {
        r1: { flag: 'kandidat', explicitFlag: 'kandidat', expiresAtMillis: futureMs, isExpired: false },
        r2: { flag: 'kandidat', explicitFlag: 'kandidat', expiresAtMillis: futureMs, isExpired: false },
      },
      user2: {
        r1: { flag: 'kandidat', explicitFlag: 'kandidat', expiresAtMillis: futureMs, isExpired: false },
        r2: { flag: 'kandidat', explicitFlag: 'kandidat', expiresAtMillis: futureMs, isExpired: false },
      },
    };

    const { container } = await act(async () => renderMenuWithListOverrides([
      { ...makeRecipe('r1', 'Herzhaft'), speisekategorie: ['Hauptspeisen'] },
      { ...makeRecipe('r2', 'Süßspeise'), speisekategorie: ['Dessert'] },
    ], { ownerId: 'user1', memberIds: ['user2'] }));

    expect(container.querySelector('.tagesmenu-results')).not.toBeNull();

    await act(async () => {
      screen.getByRole('button', { name: /filter öffnen/i }).click();
    });
    await act(async () => {
      screen.getByRole('button', { name: 'Dessert' }).click();
    });

    const gemeinsameGroup = container.querySelector('.tagesmenu-results-group--gemeinsame-kandidaten');
    expect(gemeinsameGroup).not.toBeNull();
    expect(gemeinsameGroup).toHaveTextContent('Herzhaft');
    expect(gemeinsameGroup).toHaveTextContent('Süßspeise');
  });

  test('arbeitet unabhängig vom Listenfilter weiter', async () => {
    const list1 = { id: 'list1', name: 'Liste 1', listKind: 'interactive', recipeIds: [] };
    const list2 = { id: 'list2', name: 'Liste 2', listKind: 'interactive', recipeIds: [] };
    const recipeList = [
      { id: 'r1', title: 'Liste 1 Dessert', groupId: 'list1', speisekategorie: ['Dessert'] },
      { id: 'r2', title: 'Liste 1 Herzhaft', groupId: 'list1', speisekategorie: ['Hauptspeisen'] },
      { id: 'r3', title: 'Liste 2 Dessert', groupId: 'list2', speisekategorie: ['Dessert'] },
      { id: 'r4', title: 'Liste 2 Herzhaft', groupId: 'list2', speisekategorie: ['Hauptspeisen'] },
    ];

    const { container } = await act(async () =>
      render(
        <Tagesmenu
          interactiveLists={[list1, list2]}
          recipes={recipeList}
          allUsers={[]}
          onSelectRecipe={() => {}}
          currentUser={currentUser}
        />
      )
    );

    await act(async () => {
      screen.getByRole('button', { name: /filter öffnen/i }).click();
    });
    await act(async () => {
      screen.getByRole('button', { name: 'Dessert' }).click();
    });
    await act(async () => {
      screen.getByRole('button', { name: 'Liste 2' }).click();
    });

    expect(container.querySelector('.tagesmenu-card-top')).toHaveTextContent('Liste 2 Dessert');
  });

  test('Mehrfachauswahl: Rezepte mit mindestens einer der gewählten Kategorien werden angezeigt (OR-Logik)', async () => {
    const categoryRecipes = [
      { ...makeRecipe('r1', 'Hauptspeise'), speisekategorie: ['Hauptspeisen'] },
      { ...makeRecipe('r2', 'Dessert'), speisekategorie: ['Dessert'] },
      { ...makeRecipe('r3', 'Suppe'), speisekategorie: ['Suppen'] },
    ];

    const { container } = await act(async () => renderMenu(categoryRecipes));

    await act(async () => {
      screen.getByRole('button', { name: /filter öffnen/i }).click();
    });

    // Select both Hauptspeisen and Dessert
    await act(async () => {
      screen.getByRole('button', { name: 'Dessert' }).click();
    });
    await act(async () => {
      screen.getByRole('button', { name: 'Hauptspeisen' }).click();
    });

    // Close the overlay
    await act(async () => {
      screen.getByRole('button', { name: /filter öffnen/i }).click();
    });

    // Only the first card in the swipe stack is visible as .tagesmenu-card-top;
    // verify it belongs to one of the selected categories (not Suppe)
    const topCard = container.querySelector('.tagesmenu-card-top');
    expect(topCard).not.toHaveTextContent('Suppe');
  });
});

describe('Tagesmenu – one extra card shown when threshold is crossed mid-session by a swipe', () => {
  // Simulates a realistic scenario where group status is 'kandidat' only when both
  // user1 (current user) AND user2 (other member) have voted the recipe. This means
  // user1's swipes can increase the candidateScore, allowing the threshold to be
  // crossed mid-session (not at initial load time).
  function requireBothMembers(_memberIds, flags, recipeId) {
    const user1Voted = flags['user1']?.[recipeId] !== undefined;
    const user2Voted = flags['user2']?.[recipeId] !== undefined;
    return user1Voted && user2Voted ? 'kandidat' : 'archiv';
  }

  const listWithTwoMembers = {
    id: 'list1',
    name: 'Test Liste',
    listKind: 'interactive',
    recipeIds: [],
    ownerId: 'user1',
    memberIds: ['user2'],
  };

  function renderMenuWithTwoMembers() {
    return render(
      <Tagesmenu
        interactiveLists={[listWithTwoMembers]}
        recipes={recipes}
        allUsers={[]}
        onSelectRecipe={() => {}}
        currentUser={currentUser}
      />
    );
  }

  beforeEach(() => {
    // user2 has voted all 3 recipes as kandidat; user1 has not yet voted
    mockAllMembersFlagsValue = { user2: { r1: 'kandidat', r2: 'kandidat', r3: 'kandidat' } };
    mockMaxKandidatenSchwelle = 2;
    // Score only counts recipes where BOTH user1 and user2 have voted (dynamic mock)
    mockComputeGroupRecipeStatus = requireBothMembers;
  });

  afterEach(() => {
    mockActiveFlagsValue = {};
    mockAllMembersFlagsValue = {};
    mockMaxKandidatenSchwelle = Infinity;
    mockComputeGroupRecipeStatus = () => 'kandidat';
  });

  test('stack stays open before any swipe when score is below threshold', async () => {
    // user1 has not voted yet → no recipe has 'kandidat' group status → score = 0 < threshold 2
    await act(async () => { renderMenuWithTwoMembers(); });

    expect(document.querySelector('.tagesmenu-stack')).not.toBeNull();
    expect(document.querySelector('.tagesmenu-results')).toBeNull();
  });

  test('after a swipe crosses the threshold, the already-visible next card remains as the last swipeable card', async () => {
    await act(async () => { renderMenuWithTwoMembers(); });

    // Swipe r1 as kandidat: r1 now 'kandidat' (both user1+user2 voted), score = 1 < threshold 2
    const card1 = document.querySelector('.tagesmenu-card-top');
    swipeUp(card1);
    finishSwipeAnimation(card1);
    expect(document.querySelector('.tagesmenu-stack')).not.toBeNull();
    expect(document.querySelector('.tagesmenu-results')).toBeNull();

    // Swipe r2 as kandidat: r2 now 'kandidat', score = 2 = threshold → threshold crossed by swipe
    const card2 = document.querySelector('.tagesmenu-card-top');
    swipeUp(card2);
    finishSwipeAnimation(card2);

    // Stack must still be visible: r3 is the extra last swipeable card
    expect(document.querySelector('.tagesmenu-stack')).not.toBeNull();
    expect(document.querySelector('.tagesmenu-results')).toBeNull();
    expect(document.querySelector('.tagesmenu-card-top')).toHaveTextContent('Rezept 3');
  });

  test('only 1 card is shown in the stack after the threshold is crossed mid-session', async () => {
    await act(async () => { renderMenuWithTwoMembers(); });

    // Swipe r1 and r2 to cross the threshold (score becomes 2 = threshold)
    const card1 = document.querySelector('.tagesmenu-card-top');
    swipeUp(card1);
    finishSwipeAnimation(card1);

    const card2 = document.querySelector('.tagesmenu-card-top');
    swipeUp(card2);
    finishSwipeAnimation(card2);

    // After threshold crossed mid-session: only 1 card shown (the last swipeable card)
    const allCards = document.querySelectorAll('.tagesmenu-card');
    expect(allCards).toHaveLength(1);
  });

  test('results view appears after swiping the extra last card following threshold crossing', async () => {
    await act(async () => { renderMenuWithTwoMembers(); });

    // Swipe r1 and r2 to cross the threshold
    const card1 = document.querySelector('.tagesmenu-card-top');
    swipeUp(card1);
    finishSwipeAnimation(card1);

    const card2 = document.querySelector('.tagesmenu-card-top');
    swipeUp(card2);
    finishSwipeAnimation(card2);

    // Stack still visible (r3 is the extra last card)
    expect(document.querySelector('.tagesmenu-stack')).not.toBeNull();

    // Swipe the last card (r3)
    const card3 = document.querySelector('.tagesmenu-card-top');
    swipeUp(card3);
    finishSwipeAnimation(card3);

    // Results view should now appear
    expect(document.querySelector('.tagesmenu-results')).not.toBeNull();
    expect(document.querySelector('.tagesmenu-stack')).toBeNull();
  });
});

describe('Tagesmenu – Gemeinsame Kandidaten group', () => {
  const multiMemberList = {
    id: 'list1',
    name: 'Test Liste',
    listKind: 'interactive',
    recipeIds: [],
    ownerId: 'user1',
    memberIds: ['user2'],
  };

  const allRecipes = [
    makeRecipe('r1', 'Rezept 1'),
    makeRecipe('r2', 'Rezept 2'),
    makeRecipe('r3', 'Rezept 3'),
  ];

  beforeEach(() => {
    mockActiveFlagsValue = {};
    mockAllMembersFlagsValue = {};
    mockAllMembersFlagDocsValue = {};
    mockMaxKandidatenSchwelle = Infinity;
    mockComputeGroupRecipeStatus = () => 'kandidat';
  });

  afterEach(() => {
    mockActiveFlagsValue = {};
    mockAllMembersFlagsValue = {};
    mockAllMembersFlagDocsValue = {};
    mockMaxKandidatenSchwelle = Infinity;
    mockComputeGroupRecipeStatus = () => 'kandidat';
  });

  function swipeCardUp() {
    const topCard = document.querySelector('.tagesmenu-card-top');
    if (!topCard) return;
    const propsKey = Object.keys(topCard).find((k) => k.startsWith('__reactProps$'));
    const props = topCard[propsKey];
    act(() => { props.onPointerDown({ clientX: 200, clientY: 300, pointerId: 1, currentTarget: topCard }); });
    act(() => { props.onPointerMove({ clientX: 200, clientY: 200, pointerId: 1, currentTarget: topCard }); });
    act(() => { props.onPointerUp({ clientX: 200, clientY: 200, pointerId: 1, currentTarget: topCard }); });
    act(() => {
      const freshPropsKey = Object.keys(topCard).find((k) => k.startsWith('__reactProps$'));
      topCard[freshPropsKey].onTransitionEnd?.({ propertyName: 'transform' });
    });
  }

  test('ohne Grenze erscheinen alle gemeinsamen Kandidaten (Tech-Check P62)', async () => {
    const futureMs = Date.now() + 7 * 24 * 60 * 60 * 1000;
    mockMaxKandidatenSchwelle = Infinity;
    mockAllMembersFlagDocsValue = {
      user1: {
        r1: { flag: 'kandidat', explicitFlag: 'kandidat', expiresAtMillis: futureMs, isExpired: false },
        r2: { flag: 'kandidat', explicitFlag: 'kandidat', expiresAtMillis: futureMs, isExpired: false },
        r3: { flag: 'kandidat', explicitFlag: 'kandidat', expiresAtMillis: futureMs, isExpired: false },
      },
      user2: {
        r1: { flag: 'kandidat', explicitFlag: 'kandidat', expiresAtMillis: futureMs, isExpired: false },
        r2: { flag: 'kandidat', explicitFlag: 'kandidat', expiresAtMillis: futureMs, isExpired: false },
        r3: { flag: 'kandidat', explicitFlag: 'kandidat', expiresAtMillis: futureMs, isExpired: false },
      },
    };
    // Stack: all recipes have no currentUser doc and are in availableRecipes
    mockAllMembersFlagsValue = {
      user1: { r1: 'kandidat', r2: 'kandidat', r3: 'kandidat' },
      user2: { r1: 'kandidat', r2: 'kandidat', r3: 'kandidat' },
    };

    await act(async () => {
      render(
        <Tagesmenu
          interactiveLists={[multiMemberList]}
          recipes={allRecipes}
          allUsers={[]}
          onSelectRecipe={() => {}}
          currentUser={currentUser}
        />
      );
    });

    swipeCardUp();
    swipeCardUp();
    swipeCardUp();
    await act(async () => {}); // let the authoritative flag-doc reload settle

    const gemeinsameGroup = document.querySelector('.tagesmenu-results-group--gemeinsame-kandidaten');
    expect(gemeinsameGroup.querySelectorAll('.tagesmenu-results-tile')).toHaveLength(3);
  });

  test('Gemeinsame Kandidaten group appears when maxKandidatenSchwelle is set and kandidaten exist', async () => {
    const futureMs = Date.now() + 7 * 24 * 60 * 60 * 1000;
    mockMaxKandidatenSchwelle = 3;
    // allMembersFlagDocs: .flag stores calculatedFlag, .explicitFlag stores explicit swipe flag
    mockAllMembersFlagDocsValue = {
      user1: {
        r1: { flag: 'kandidat', explicitFlag: 'kandidat', expiresAtMillis: futureMs, isExpired: false },
        r2: { flag: 'kandidat', explicitFlag: 'kandidat', expiresAtMillis: futureMs, isExpired: false },
        r3: { flag: 'kandidat', explicitFlag: 'kandidat', expiresAtMillis: futureMs, isExpired: false },
      },
      user2: {
        r1: { flag: 'kandidat', explicitFlag: 'kandidat', expiresAtMillis: futureMs, isExpired: false },
        r2: { flag: 'kandidat', explicitFlag: 'kandidat', expiresAtMillis: futureMs, isExpired: false },
        r3: { flag: 'kandidat', explicitFlag: 'kandidat', expiresAtMillis: futureMs, isExpired: false },
      },
    };
    mockAllMembersFlagsValue = {
      user1: { r1: 'kandidat', r2: 'kandidat', r3: 'kandidat' },
      user2: { r1: 'kandidat', r2: 'kandidat', r3: 'kandidat' },
    };

    await act(async () => {
      render(
        <Tagesmenu
          interactiveLists={[multiMemberList]}
          recipes={allRecipes}
          allUsers={[]}
          onSelectRecipe={() => {}}
          currentUser={currentUser}
        />
      );
    });

    swipeCardUp();
    swipeCardUp();
    swipeCardUp();
    await act(async () => {}); // let the authoritative flag-doc reload settle

    expect(document.querySelector('.tagesmenu-results')).not.toBeNull();
    const gemeinsameGroup = document.querySelector('.tagesmenu-results-group--gemeinsame-kandidaten');
    expect(gemeinsameGroup).not.toBeNull();
    const tiles = gemeinsameGroup.querySelectorAll('.tagesmenu-results-tile');
    expect(tiles).toHaveLength(3);
  });

  test('Gemeinsame Kandidaten group is limited to maxKandidatenSchwelle items', async () => {
    const futureMs = Date.now() + 7 * 24 * 60 * 60 * 1000;
    mockMaxKandidatenSchwelle = 2;
    mockAllMembersFlagDocsValue = {
      user1: {
        r1: { flag: 'kandidat', explicitFlag: 'kandidat', expiresAtMillis: futureMs, isExpired: false },
        r2: { flag: 'kandidat', explicitFlag: 'kandidat', expiresAtMillis: futureMs, isExpired: false },
        r3: { flag: 'kandidat', explicitFlag: 'kandidat', expiresAtMillis: futureMs, isExpired: false },
      },
      user2: {
        r1: { flag: 'kandidat', explicitFlag: 'kandidat', expiresAtMillis: futureMs, isExpired: false },
        r2: { flag: 'kandidat', explicitFlag: 'kandidat', expiresAtMillis: futureMs, isExpired: false },
        r3: { flag: 'kandidat', explicitFlag: 'kandidat', expiresAtMillis: futureMs, isExpired: false },
      },
    };
    mockAllMembersFlagsValue = {
      user1: { r1: 'kandidat', r2: 'kandidat', r3: 'kandidat' },
      user2: { r1: 'kandidat', r2: 'kandidat', r3: 'kandidat' },
    };

    await act(async () => {
      render(
        <Tagesmenu
          interactiveLists={[multiMemberList]}
          recipes={allRecipes}
          allUsers={[]}
          onSelectRecipe={() => {}}
          currentUser={currentUser}
        />
      );
    });

    swipeCardUp();
    swipeCardUp();
    swipeCardUp();
    await act(async () => {}); // let the authoritative flag-doc reload settle

    expect(document.querySelector('.tagesmenu-results')).not.toBeNull();
    const gemeinsameGroup = document.querySelector('.tagesmenu-results-group--gemeinsame-kandidaten');
    expect(gemeinsameGroup).not.toBeNull();
    const tiles = gemeinsameGroup.querySelectorAll('.tagesmenu-results-tile');
    // Group capped at maxKandidatenSchwelle = 2, even though 3 candidates qualify
    expect(tiles).toHaveLength(2);
  });

  test('Gemeinsame Kandidaten group shows only recipes with calculatedFlag=kandidat and future expiresAt', async () => {
    const futureMs = Date.now() + 7 * 24 * 60 * 60 * 1000;
    const pastMs = Date.now() - 1 * 24 * 60 * 60 * 1000;
    mockMaxKandidatenSchwelle = 3;
    // r1: future calculatedExpiresAt → qualifies
    // r2: past calculatedExpiresAt (expired) → does NOT qualify
    // r3: flag=archiv → does NOT qualify
    mockAllMembersFlagDocsValue = {
      user1: {
        r1: { flag: 'kandidat', explicitFlag: 'kandidat', expiresAtMillis: futureMs, isExpired: false },
        r2: { flag: 'kandidat', explicitFlag: 'kandidat', expiresAtMillis: pastMs, isExpired: true },
        r3: { flag: 'archiv', expiresAtMillis: futureMs, isExpired: false },
      },
      user2: {
        r1: { flag: 'kandidat', explicitFlag: 'kandidat', expiresAtMillis: futureMs, isExpired: false },
      },
    };
    mockAllMembersFlagsValue = {
      user1: { r1: 'kandidat', r2: 'kandidat', r3: 'archiv' },
      user2: { r1: 'kandidat' },
    };

    await act(async () => {
      render(
        <Tagesmenu
          interactiveLists={[multiMemberList]}
          recipes={allRecipes}
          allUsers={[]}
          onSelectRecipe={() => {}}
          currentUser={currentUser}
        />
      );
    });

    swipeCardUp();
    swipeCardUp();
    swipeCardUp();
    await act(async () => {}); // let the authoritative flag-doc reload settle

    expect(document.querySelector('.tagesmenu-results')).not.toBeNull();
    const gemeinsameGroup = document.querySelector('.tagesmenu-results-group--gemeinsame-kandidaten');
    expect(gemeinsameGroup).not.toBeNull();

    const tileNames = Array.from(gemeinsameGroup.querySelectorAll('.tagesmenu-results-tile-name'))
      .map((el) => el.textContent);
    // Only r1 qualifies: future expiresAt and flag='kandidat'; r2 is expired; r3 is archiv
    expect(tileNames).toContain('Rezept 1');
    expect(tileNames).not.toContain('Rezept 2');
    expect(tileNames).not.toContain('Rezept 3');
  });

  test('Gemeinsame Kandidaten group includes all recipes with kandidat group status, including pre-existing ones', async () => {
    const futureMs = Date.now() + 7 * 24 * 60 * 60 * 1000;
    // r1 has a pre-existing active flag from a previous session → should now be INCLUDED
    // because r1's calculatedFlag in allMembersFlagDocs is 'kandidat' with future expiresAt
    mockActiveFlagsValue = { r1: 'kandidat' };
    mockMaxKandidatenSchwelle = 3;
    mockAllMembersFlagDocsValue = {
      user1: {
        r1: { flag: 'kandidat', explicitFlag: 'kandidat', expiresAtMillis: futureMs, isExpired: false },
        r2: { flag: 'kandidat', explicitFlag: 'kandidat', expiresAtMillis: futureMs, isExpired: false },
        r3: { flag: 'kandidat', explicitFlag: 'kandidat', expiresAtMillis: futureMs, isExpired: false },
      },
      user2: {
        r1: { flag: 'kandidat', explicitFlag: 'kandidat', expiresAtMillis: futureMs, isExpired: false },
        r2: { flag: 'kandidat', explicitFlag: 'kandidat', expiresAtMillis: futureMs, isExpired: false },
        r3: { flag: 'kandidat', explicitFlag: 'kandidat', expiresAtMillis: futureMs, isExpired: false },
      },
    };
    mockAllMembersFlagsValue = {
      user1: { r1: 'kandidat', r2: 'kandidat', r3: 'kandidat' },
      user2: { r1: 'kandidat', r2: 'kandidat', r3: 'kandidat' },
    };

    await act(async () => {
      render(
        <Tagesmenu
          interactiveLists={[multiMemberList]}
          recipes={allRecipes}
          allUsers={[]}
          onSelectRecipe={() => {}}
          currentUser={currentUser}
        />
      );
    });

    // Only r2 and r3 are in the swipe stack (r1 is pre-flagged with kandidat); swipe them up
    swipeCardUp();
    swipeCardUp();

    expect(document.querySelector('.tagesmenu-results')).not.toBeNull();
    const gemeinsameGroup = document.querySelector('.tagesmenu-results-group--gemeinsame-kandidaten');
    expect(gemeinsameGroup).not.toBeNull();
    const tileNames = Array.from(gemeinsameGroup.querySelectorAll('.tagesmenu-results-tile-name'))
      .map((el) => el.textContent);
    // All 3 recipes should appear: r1 (pre-existing), r2 and r3 (current session)
    expect(tileNames).toContain('Rezept 1');
    expect(tileNames).toContain('Rezept 2');
    expect(tileNames).toContain('Rezept 3');
  });

  test('Gemeinsame Kandidaten group excludes recipes with explicitFlag=null', async () => {
    const futureMs = Date.now() + 7 * 24 * 60 * 60 * 1000;
    mockMaxKandidatenSchwelle = 3;
    mockAllMembersFlagDocsValue = {
      user1: {
        r1: { flag: 'kandidat', explicitFlag: null, expiresAtMillis: futureMs, isExpired: false },
      },
      user2: {
        r1: { flag: 'kandidat', explicitFlag: 'kandidat', expiresAtMillis: futureMs, isExpired: false },
      },
    };
    mockAllMembersFlagsValue = {
      user1: { r1: null },
      user2: {},
    };

    await act(async () => {
      render(
        <Tagesmenu
          interactiveLists={[multiMemberList]}
          recipes={[makeRecipe('r1', 'Rezept 1')]}
          allUsers={[]}
          onSelectRecipe={() => {}}
          currentUser={currentUser}
        />
      );
    });

    swipeCardUp();
    await act(async () => {}); // let the authoritative flag-doc reload settle

    expect(document.querySelector('.tagesmenu-results')).not.toBeNull();
    const gemeinsameGroup = document.querySelector('.tagesmenu-results-group--gemeinsame-kandidaten');
    expect(gemeinsameGroup).toBeNull();
  });

  test('Gemeinsame Kandidaten group is not shown when no recipes qualify', async () => {
    mockMaxKandidatenSchwelle = 3;
    // All recipes have flag='archiv' in allMembersFlagDocs → no kandidaten
    mockAllMembersFlagDocsValue = {
      user1: {
        r1: { flag: 'archiv', expiresAtMillis: null, isExpired: false },
        r2: { flag: 'archiv', expiresAtMillis: null, isExpired: false },
        r3: { flag: 'archiv', expiresAtMillis: null, isExpired: false },
      },
      user2: {
        r1: { flag: 'archiv', expiresAtMillis: null, isExpired: false },
        r2: { flag: 'archiv', expiresAtMillis: null, isExpired: false },
        r3: { flag: 'archiv', expiresAtMillis: null, isExpired: false },
      },
    };
    mockAllMembersFlagsValue = {
      user1: { r1: 'archiv', r2: 'archiv', r3: 'archiv' },
      user2: { r1: 'archiv', r2: 'archiv', r3: 'archiv' },
    };

    await act(async () => {
      render(
        <Tagesmenu
          interactiveLists={[multiMemberList]}
          recipes={allRecipes}
          allUsers={[]}
          onSelectRecipe={() => {}}
          currentUser={currentUser}
        />
      );
    });

    swipeCardUp();
    swipeCardUp();
    swipeCardUp();

    expect(document.querySelector('.tagesmenu-results')).not.toBeNull();
    expect(document.querySelector('.tagesmenu-results-group--gemeinsame-kandidaten')).toBeNull();
  });
});

describe('Tagesmenu – Testmodus Tagesmenü permission', () => {
  const multiMemberList = {
    id: 'list1',
    name: 'Test Liste',
    listKind: 'interactive',
    recipeIds: [],
    ownerId: 'user1',
    memberIds: ['user2'],
  };

  const allRecipes = [
    makeRecipe('r1', 'Rezept 1'),
    makeRecipe('r2', 'Rezept 2'),
    makeRecipe('r3', 'Rezept 3'),
  ];

  beforeEach(() => {
    mockActiveFlagsValue = { r1: 'kandidat', r2: 'geparkt', r3: 'archiv' };
    mockAllMembersFlagsValue = {};
    mockMaxKandidatenSchwelle = Infinity;
  });

  test('Meine Auswahl groups are shown when tagesmenuTestmode is true', async () => {
    const userWithTestmode = { id: 'user1', tagesmenuTestmode: true };

    await act(async () => {
      render(
        <Tagesmenu
          interactiveLists={[multiMemberList]}
          recipes={allRecipes}
          allUsers={[]}
          onSelectRecipe={() => {}}
          currentUser={userWithTestmode}
        />
      );
    });

    expect(document.querySelector('.tagesmenu-results')).not.toBeNull();

    // The Meine Auswahl button should be visible in test mode
    const meineAuswahlBtn = document.querySelector('.tagesmenu-meine-auswahl-btn');
    expect(meineAuswahlBtn).not.toBeNull();

    // Click the button to open the dedicated Meine Auswahl view
    act(() => { fireEvent.click(meineAuswahlBtn); });

    expect(document.querySelector('.tagesmenu-meine-auswahl')).not.toBeNull();
    const groups = document.querySelectorAll('.tagesmenu-results-group');
    expect(groups.length).toBeGreaterThan(0);
  });

  test('Meine Auswahl groups are hidden when tagesmenuTestmode is false', async () => {
    const userWithoutTestmode = { id: 'user1', tagesmenuTestmode: false };

    await act(async () => {
      render(
        <Tagesmenu
          interactiveLists={[multiMemberList]}
          recipes={allRecipes}
          allUsers={[]}
          onSelectRecipe={() => {}}
          currentUser={userWithoutTestmode}
        />
      );
    });

    expect(document.querySelector('.tagesmenu-results')).not.toBeNull();
    // Button should not be shown when tagesmenuTestmode is false
    expect(document.querySelector('.tagesmenu-meine-auswahl-btn')).toBeNull();
    // No groups shown (Meine Auswahl view not accessible without button)
    const groups = document.querySelectorAll('.tagesmenu-results-group');
    expect(groups).toHaveLength(0);
  });

  test('Meine Auswahl heading is hidden when tagesmenuTestmode is false (multi-member list)', async () => {
    mockMaxKandidatenSchwelle = 2;
    mockAllMembersFlagsValue = {
      user1: { r1: 'kandidat', r2: 'kandidat', r3: 'kandidat' },
      user2: { r1: 'kandidat', r2: 'kandidat', r3: 'kandidat' },
    };
    mockActiveFlagsValue = { r1: 'kandidat', r2: 'kandidat', r3: 'kandidat' };

    const userWithoutTestmode = { id: 'user1', tagesmenuTestmode: false };

    await act(async () => {
      render(
        <Tagesmenu
          interactiveLists={[multiMemberList]}
          recipes={allRecipes}
          allUsers={[]}
          onSelectRecipe={() => {}}
          currentUser={userWithoutTestmode}
        />
      );
    });

    expect(document.querySelector('.tagesmenu-results')).not.toBeNull();

    // Button should not be shown when tagesmenuTestmode is false
    expect(document.querySelector('.tagesmenu-meine-auswahl-btn')).toBeNull();
    // Meine Auswahl section title should not appear anywhere
    const meineAuswahlTitle = Array.from(document.querySelectorAll('.tagesmenu-results-section-title'))
      .find(el => el.textContent === 'Meine Auswahl');
    expect(meineAuswahlTitle).toBeUndefined();
  });

  test('Meine Auswahl heading is shown when tagesmenuTestmode is true (multi-member list)', async () => {
    mockMaxKandidatenSchwelle = 2;
    mockAllMembersFlagsValue = {
      user1: { r1: 'kandidat', r2: 'kandidat', r3: 'kandidat' },
      user2: { r1: 'kandidat', r2: 'kandidat', r3: 'kandidat' },
    };
    mockActiveFlagsValue = { r1: 'kandidat', r2: 'kandidat', r3: 'kandidat' };

    const userWithTestmode = { id: 'user1', tagesmenuTestmode: true };

    await act(async () => {
      render(
        <Tagesmenu
          interactiveLists={[multiMemberList]}
          recipes={allRecipes}
          allUsers={[]}
          onSelectRecipe={() => {}}
          currentUser={userWithTestmode}
        />
      );
    });

    expect(document.querySelector('.tagesmenu-results')).not.toBeNull();

    // The Meine Auswahl view is accessible via the bottom-center button in test mode
    const meineAuswahlBtn = document.querySelector('.tagesmenu-meine-auswahl-btn');
    expect(meineAuswahlBtn).not.toBeNull();

    // Click the button to open the dedicated Meine Auswahl view
    act(() => { fireEvent.click(meineAuswahlBtn); });

    // The page title "Meine Auswahl" should appear in the dedicated view
    const meineAuswahlTitle = Array.from(document.querySelectorAll('.tagesmenu-results-page-title'))
      .find(el => el.textContent === 'Meine Auswahl');
    expect(meineAuswahlTitle).not.toBeNull();
  });
});

describe('Tagesmenu – Meine Auswahl FAB button', () => {
  const multiMemberList = {
    id: 'list1',
    name: 'Test Liste',
    listKind: 'interactive',
    recipeIds: [],
    ownerId: 'user1',
    memberIds: ['user2'],
  };

  const allRecipes = [
    makeRecipe('r1', 'Rezept 1'),
    makeRecipe('r2', 'Rezept 2'),
    makeRecipe('r3', 'Rezept 3'),
  ];

  beforeEach(() => {
    mockActiveFlagsValue = { r1: 'kandidat', r2: 'geparkt', r3: 'archiv' };
    mockAllMembersFlagsValue = {};
    mockMaxKandidatenSchwelle = Infinity;
  });

  test('button is shown during swipe stack in test mode', async () => {
    // No active flags → swipe stack is shown (not results)
    mockActiveFlagsValue = {};
    const userWithTestmode = { id: 'user1', tagesmenuTestmode: true };

    await act(async () => {
      render(
        <Tagesmenu
          interactiveLists={[multiMemberList]}
          recipes={allRecipes}
          allUsers={[]}
          onSelectRecipe={() => {}}
          currentUser={userWithTestmode}
        />
      );
    });

    expect(document.querySelector('.tagesmenu-stack')).not.toBeNull();
    expect(document.querySelector('.tagesmenu-meine-auswahl-btn')).not.toBeNull();
  });

  test('button is NOT shown during swipe stack when tagesmenuTestmode is false', async () => {
    mockActiveFlagsValue = {};
    const userWithoutTestmode = { id: 'user1', tagesmenuTestmode: false };

    await act(async () => {
      render(
        <Tagesmenu
          interactiveLists={[multiMemberList]}
          recipes={allRecipes}
          allUsers={[]}
          onSelectRecipe={() => {}}
          currentUser={userWithoutTestmode}
        />
      );
    });

    expect(document.querySelector('.tagesmenu-stack')).not.toBeNull();
    expect(document.querySelector('.tagesmenu-meine-auswahl-btn')).toBeNull();
  });

  test('clicking button during swipe stack shows Meine Auswahl view', async () => {
    mockActiveFlagsValue = {};
    const userWithTestmode = { id: 'user1', tagesmenuTestmode: true };
    // Pre-populate some flags in the active state for the Meine Auswahl view
    mockActiveFlagsValue = { r1: 'kandidat' };

    await act(async () => {
      render(
        <Tagesmenu
          interactiveLists={[multiMemberList]}
          recipes={allRecipes}
          allUsers={[]}
          onSelectRecipe={() => {}}
          currentUser={userWithTestmode}
        />
      );
    });

    const btn = document.querySelector('.tagesmenu-meine-auswahl-btn');
    expect(btn).not.toBeNull();

    act(() => { fireEvent.click(btn); });

    expect(document.querySelector('.tagesmenu-meine-auswahl')).not.toBeNull();
    expect(document.querySelector('.tagesmenu-stack')).toBeNull();
  });

  test('clicking button again from Meine Auswahl view returns to previous view', async () => {
    mockActiveFlagsValue = { r1: 'kandidat', r2: 'geparkt', r3: 'archiv' };
    const userWithTestmode = { id: 'user1', tagesmenuTestmode: true };

    await act(async () => {
      render(
        <Tagesmenu
          interactiveLists={[multiMemberList]}
          recipes={allRecipes}
          allUsers={[]}
          onSelectRecipe={() => {}}
          currentUser={userWithTestmode}
        />
      );
    });

    // All recipes have flags → results view shown
    expect(document.querySelector('.tagesmenu-results')).not.toBeNull();

    const btn = document.querySelector('.tagesmenu-meine-auswahl-btn');

    // Open Meine Auswahl view
    act(() => { fireEvent.click(btn); });
    expect(document.querySelector('.tagesmenu-meine-auswahl')).not.toBeNull();
    expect(document.querySelector('.tagesmenu-results')).toBeNull();

    // Close Meine Auswahl view → results view should return
    act(() => { fireEvent.click(btn); });
    expect(document.querySelector('.tagesmenu-meine-auswahl')).toBeNull();
    expect(document.querySelector('.tagesmenu-results')).not.toBeNull();
  });

  test('Meine Auswahl view shows own groups (Kandidat, Für später, Archiviert)', async () => {
    const userWithTestmode = { id: 'user1', tagesmenuTestmode: true };

    await act(async () => {
      render(
        <Tagesmenu
          interactiveLists={[multiMemberList]}
          recipes={allRecipes}
          allUsers={[]}
          onSelectRecipe={() => {}}
          currentUser={userWithTestmode}
        />
      );
    });

    const btn = document.querySelector('.tagesmenu-meine-auswahl-btn');
    act(() => { fireEvent.click(btn); });

    const groupTitles = Array.from(document.querySelectorAll('.tagesmenu-meine-auswahl .tagesmenu-results-group-title'))
      .map(el => el.textContent);
    expect(groupTitles).toContain('Kandidat');
    expect(groupTitles).toContain('Für später');
    expect(groupTitles).toContain('Archiviert');
  });

  test('Meine Auswahl view groups are separate from Gemeinsame Kandidaten view', async () => {
    mockMaxKandidatenSchwelle = 2;
    mockAllMembersFlagsValue = {
      user1: { r1: 'kandidat', r2: 'kandidat', r3: 'kandidat' },
      user2: { r1: 'kandidat', r2: 'kandidat', r3: 'kandidat' },
    };
    mockActiveFlagsValue = { r1: 'kandidat', r2: 'geparkt', r3: 'archiv' };
    const userWithTestmode = { id: 'user1', tagesmenuTestmode: true };

    await act(async () => {
      render(
        <Tagesmenu
          interactiveLists={[multiMemberList]}
          recipes={allRecipes}
          allUsers={[]}
          onSelectRecipe={() => {}}
          currentUser={userWithTestmode}
        />
      );
    });

    // Results view shows Gemeinsame Kandidaten without Meine Auswahl groups
    expect(document.querySelector('.tagesmenu-results')).not.toBeNull();
    expect(document.querySelector('.tagesmenu-meine-auswahl')).toBeNull();

    // Open Meine Auswahl view → Gemeinsame Kandidaten view hidden
    const btn = document.querySelector('.tagesmenu-meine-auswahl-btn');
    act(() => { fireEvent.click(btn); });
    expect(document.querySelector('.tagesmenu-meine-auswahl')).not.toBeNull();
    expect(document.querySelector('.tagesmenu-results')).toBeNull();
  });
});

describe('Tagesmenu – Kachel-Kontextmenü', () => {
  const swipeAllCardsToResults = () => {
    [swipeLeft, swipeLeft, swipeLeft].forEach((swipeFn) => {
      const topCard = document.querySelector('.tagesmenu-card-top');
      swipeFn(topCard);
      finishSwipeAnimation(topCard);
    });
  };

  beforeEach(() => {
    mockActiveFlagsValue = {};
    mockAllMembersFlagsValue = {};
    mockMaxKandidatenSchwelle = Infinity;
    mockStatusValiditySettings = {
      statusValidityDaysKandidat: null,
      statusValidityDaysGeparkt: null,
      statusValidityDaysArchiv: 14,
    };
  });

  test('"Für dich entdeckt" zeigt das Kandidaten-Grid auch als Einzelliste', async () => {
    await act(async () => {
      renderMenuWithListOverrides(recipes, { systemKey: 'fuerDichEntdeckt', memberIds: [] });
    });
    [swipeUp, swipeUp, swipeUp].forEach((swipeFn) => {
      const topCard = document.querySelector('.tagesmenu-card-top');
      swipeFn(topCard);
      finishSwipeAnimation(topCard);
    });

    const grid = document.querySelector('.tagesmenu-results-group--gemeinsame-kandidaten');
    expect(grid).not.toBeNull();
    expect(grid.querySelectorAll('.tagesmenu-results-tile')).toHaveLength(3);
  });

  test.each([
    ['die geteilte', { id: 'geteilt', name: 'Familie', recipeIds: ['r1'] }],
    ['„Für dich entdeckt“', { id: 'entdeckt', name: 'Für dich entdeckt', recipeIds: ['r1'], systemKey: 'fuerDichEntdeckt' }],
  ])('neben der leeren Inspirationssammlung eines neuen Kontos öffnet sich %s Liste', async (_name, gefuellt) => {
    const leer = { ...list, id: 'inspirationen', name: 'Inspirationen' };
    await act(async () => {
      render(
        <Tagesmenu
          interactiveLists={[leer, gefuellt]}
          recipes={[{ ...recipes[0], id: 'r1', groupId: 'oeffentlich' }]}
          allUsers={[]}
          onSelectRecipe={() => {}}
          currentUser={currentUser}
        />
      );
    });
    expect(document.querySelector('.tagesmenu-empty')).toBeNull();
    expect(document.querySelector('.tagesmenu-card-top')).not.toBeNull();
  });

  test('"Für dich entdeckt" nennt auf der Karte, wer das Rezept gekocht hat', async () => {
    const day = new Date(Date.now() - 24 * 60 * 60 * 1000);
    const yesterday = `${day.getFullYear()}-${String(day.getMonth() + 1).padStart(2, '0')}-${String(day.getDate()).padStart(2, '0')}`;
    mockAttribution = { r1: [{ userId: 'u2', kind: 'cooked', day: yesterday }] };
    try {
      await act(async () => {
        render(
          <Tagesmenu
            interactiveLists={[{ ...list, systemKey: 'fuerDichEntdeckt', memberIds: [] }]}
            recipes={recipes}
            allUsers={[{ id: 'u2', vorname: 'Anna' }]}
            onSelectRecipe={() => {}}
            currentUser={currentUser}
          />
        );
      });
      const lines = [...document.querySelectorAll('.tagesmenu-card-followed')].map((n) => n.textContent);
      expect(lines).toEqual(['Anna hat das gekocht · gestern']);
    } finally {
      mockAttribution = {};
    }
  });

  test('blendet das Menü "Erzähl, wie war es?" aus, wenn das Rezept schon in der Zielliste liegt', async () => {
    const targetList = { id: 'target1', name: 'Alltagsklassiker', recipeIds: ['r1'] };
    await act(async () => {
      render(
        <Tagesmenu
          interactiveLists={[{ ...list, targetListId: 'target1' }]}
          groups={[targetList]}
          recipes={recipes}
          allUsers={[]}
          onSelectRecipe={() => {}}
          currentUser={currentUser}
        />
      );
    });
    swipeAllCardsToResults();

    const tiles = Array.from(document.querySelectorAll('.tagesmenu-results-tile'));
    const withMenu = tiles.filter((t) => t.querySelector('.tagesmenu-kachel-context-select'));
    expect(tiles).toHaveLength(3);
    expect(withMenu).toHaveLength(2);
    const r1Tile = tiles.find((t) => t.textContent.includes('Rezept 1'));
    expect(r1Tile.querySelector('.tagesmenu-kachel-context-select')).toBeNull();
  });

  test('zeigt das Select-Overlay nur in den Kacheln mit allen Aktionen', async () => {
    await act(async () => { renderMenuWithListOverrides(recipes, { targetListId: 'ziel' }); });

    expect(document.querySelector('.tagesmenu-stack .tagesmenu-kachel-context-select')).toBeNull();
    swipeAllCardsToResults();

    const selects = document.querySelectorAll('.tagesmenu-results-tile .tagesmenu-kachel-context-select');
    expect(selects).toHaveLength(3);

    const optionLabels = Array.from(selects[0].querySelectorAll('option')).map((option) => option.textContent);
    expect(optionLabels).toEqual([
      'Erzähl, wie war es?',
      'Ich bin enttäuscht',
      'Zweite Chance, bitte',
      'Koche ich mal wieder',
      'Koche ich regelmäßig',
    ]);
    expect(document.querySelector('.tagesmenu-kachel-context-menu')).toBeNull();
  });

  test('setzt den nativen Select nach Auswahl eines Eintrags zurück', async () => {
    await act(async () => { renderMenu(); });
    swipeAllCardsToResults();

    const select = document.querySelector('.tagesmenu-results-tile .tagesmenu-kachel-context-select');
    await act(async () => { fireEvent.change(select, { target: { value: 'Ich bin enttäuscht' } }); });
    expect(select.value).toBe('');
    expect(document.querySelector('.tagesmenu-kachel-context-menu')).toBeNull();
  });

  test('ruft showPicker beim Klick auf das Select auf', async () => {
    await act(async () => { renderMenu(); });
    swipeAllCardsToResults();

    const select = document.querySelector('.tagesmenu-results-tile .tagesmenu-kachel-context-select');
    const showPickerMock = jest.fn();
    select.showPicker = showPickerMock;

    await act(async () => { fireEvent.click(select); });
    expect(showPickerMock).toHaveBeenCalledTimes(1);
  });

  test('verwendet das Alt-Icon im Kachel-Menü bei dunklem Bild (isBright === false)', async () => {
    const darkRecipe = {
      ...makeRecipe('r-dark', 'Dunkles Rezept'),
      images: [{ url: '/test/dark.jpg', isDefault: true, imageBrightness: { isBright: false } }],
    };
    await act(async () => { renderMenu([darkRecipe]); });

    const topCard = document.querySelector('.tagesmenu-card-top');
    swipeLeft(topCard);
    finishSwipeAnimation(topCard);

    const icon = document.querySelector('.tagesmenu-results-tile .tagesmenu-kachel-context-icon');
    expect(icon).not.toBeNull();
    expect(icon.textContent).toContain('⚪');
  });

  test('verwendet beim Kachel-Menü das normale Icon bei hellem oder unbekanntem Bild', async () => {
    const brightRecipe = {
      ...makeRecipe('r-bright', 'Helles Rezept'),
      images: [{ url: '/test/bright.jpg', isDefault: true, imageBrightness: { isBright: true } }],
    };
    await act(async () => { renderMenu([brightRecipe]); });

    const topCardBright = document.querySelector('.tagesmenu-card-top');
    swipeLeft(topCardBright);
    finishSwipeAnimation(topCardBright);

    let icon = document.querySelector('.tagesmenu-results-tile .tagesmenu-kachel-context-icon');
    expect(icon).not.toBeNull();
    expect(icon.textContent).toContain('⋯');
    expect(icon.textContent).not.toContain('⚪');

    const unknownRecipe = {
      ...makeRecipe('r-unknown', 'Unbekanntes Rezept'),
      images: [{ url: '/test/unknown.jpg', isDefault: true }],
    };
    await act(async () => { renderMenu([unknownRecipe]); });

    const topCardUnknown = document.querySelector('.tagesmenu-card-top');
    swipeLeft(topCardUnknown);
    finishSwipeAnimation(topCardUnknown);

    icon = document.querySelector('.tagesmenu-results-tile .tagesmenu-kachel-context-icon');
    expect(icon).not.toBeNull();
    expect(icon.textContent).toContain('⋯');
    expect(icon.textContent).not.toContain('⚪');
  });

  test.each([
    ['Zweite Chance, bitte', swipeLeft, 'geparkt', 'Archiviert', 'Für später'],
    ['Ich bin enttäuscht', swipeRight, 'archiv', 'Für später', 'Archiviert'],
  ])('„%s“ legt die Kachel gleich in die passende Gruppe', async (punkt, wische, stimme, vorher, nachher) => {
    const { bulkUpdateSwipeFlagsByListAndRecipe } = require('../utils/recipeSwipeFlags');
    await act(async () => { renderMenu([makeRecipe('r-special', 'Spezialrezept')]); });
    const topCard = document.querySelector('.tagesmenu-card-top');
    wische(topCard);
    finishSwipeAnimation(topCard);
    expect(document.querySelector('.tagesmenu-results-group')).toHaveTextContent(vorher);

    const select = document.querySelector('.tagesmenu-results-tile .tagesmenu-kachel-context-select');
    let gespeichert;
    bulkUpdateSwipeFlagsByListAndRecipe.mockReturnValue(new Promise((resolve) => { gespeichert = resolve; }));
    fireEvent.change(select, { target: { value: punkt } });
    expect(bulkUpdateSwipeFlagsByListAndRecipe).toHaveBeenCalledWith('list1', 'r-special', stimme);
    expect(document.querySelector('.tagesmenu-results-group')).toHaveTextContent(nachher);

    await act(async () => { gespeichert(true); });
    expect(document.querySelector('.tagesmenu-results-group')).toHaveTextContent(nachher);
  });

  test('Option "Koche ich mal wieder" weist Rezept der Zielliste zu', async () => {
    const { deleteSwipeFlagsByListAndRecipe } = require('../utils/recipeSwipeFlags');
    const interactiveListWithTarget = {
      ...list,
      targetListId: 'target-list-1',
    };
    const targetRecipe = { id: 'r-target', title: 'Zielrezept', groupId: 'list1' };

    await act(async () => {
      render(
        <Tagesmenu
          interactiveLists={[interactiveListWithTarget]}
          recipes={[targetRecipe]}
          allUsers={[]}
          onSelectRecipe={() => {}}
          currentUser={currentUser}
        />
      );
    });

    const topCard = document.querySelector('.tagesmenu-card-top');
    swipeUp(topCard);
    finishSwipeAnimation(topCard);

    const select = document.querySelector('.tagesmenu-results-tile .tagesmenu-kachel-context-select');
    await act(async () => { fireEvent.change(select, { target: { value: 'Koche ich mal wieder' } }); });

    expect(removeRecipeFromGroup).toHaveBeenCalledWith('list1', 'r-target');
    expect(addRecipeToGroup).toHaveBeenCalledWith('target-list-1', 'r-target', { ausListe: 'list1' });
    expect(deleteSwipeFlagsByListAndRecipe).toHaveBeenCalledWith('list1', 'r-target');
    expect(updateRecipe).toHaveBeenCalledWith('r-target', { groupId: 'target-list-1' });
    expect(setzeFavorit).not.toHaveBeenCalled();
  });

  test('Option "Koche ich regelmäßig" setzt zusätzlich den Favoritenstatus', async () => {
    const { deleteSwipeFlagsByListAndRecipe } = require('../utils/recipeSwipeFlags');
    const interactiveListWithTarget = {
      ...list,
      targetListId: 'target-list-2',
    };
    const targetRecipe = { id: 'r-fav', title: 'Favoritenrezept', groupId: 'list1' };

    await act(async () => {
      render(
        <Tagesmenu
          interactiveLists={[interactiveListWithTarget]}
          recipes={[targetRecipe]}
          allUsers={[]}
          onSelectRecipe={() => {}}
          currentUser={currentUser}
        />
      );
    });

    const topCard = document.querySelector('.tagesmenu-card-top');
    swipeUp(topCard);
    finishSwipeAnimation(topCard);

    const select = document.querySelector('.tagesmenu-results-tile .tagesmenu-kachel-context-select');
    await act(async () => { fireEvent.change(select, { target: { value: 'Koche ich regelmäßig' } }); });

    expect(removeRecipeFromGroup).toHaveBeenCalledWith('list1', 'r-fav');
    expect(addRecipeToGroup).toHaveBeenCalledWith('target-list-2', 'r-fav', { ausListe: 'list1' });
    expect(deleteSwipeFlagsByListAndRecipe).toHaveBeenCalledWith('list1', 'r-fav');
    expect(updateRecipe).toHaveBeenCalledWith('r-fav', { groupId: 'target-list-2' });
    expect(setzeFavorit).toHaveBeenCalledWith('user1', 'r-fav', true);
  });
});

describe('Tagesmenu – Kochatelier: kein Kachel-Menü bei selbstreferenzieller Liste', () => {
  const futureMs = Date.now() + 7 * 24 * 60 * 60 * 1000;

  beforeEach(() => {
    mockMaxKandidatenSchwelle = 3;
    mockAllMembersFlagDocsValue = {
      user1: {
        r1: { flag: 'kandidat', explicitFlag: 'kandidat', expiresAtMillis: futureMs, isExpired: false },
      },
      user2: {
        r1: { flag: 'kandidat', explicitFlag: 'kandidat', expiresAtMillis: futureMs, isExpired: false },
      },
    };
    mockAllMembersFlagsValue = {
      user1: { r1: 'kandidat' },
      user2: { r1: 'kandidat' },
    };
    mockActiveFlagsValue = { r1: 'kandidat' };
  });

  test('blendet das Kachel-Menü aus, wenn die Liste sich selbst als Zielliste hat', async () => {
    const selfTargetList = {
      id: 'list1',
      name: 'Test Liste',
      listKind: 'interactive',
      targetListId: 'list1',
      recipeIds: [],
      ownerId: 'user1',
      memberIds: ['user2'],
    };
    const recipe = makeRecipe('r1', 'Rezept 1');

    await act(async () => {
      render(
        <Tagesmenu
          interactiveLists={[selfTargetList]}
          recipes={[recipe]}
          allUsers={[]}
          onSelectRecipe={() => {}}
          currentUser={currentUser}
        />
      );
    });

    expect(document.querySelector('.tagesmenu-results')).not.toBeNull();
    const gemeinsameGroup = document.querySelector('.tagesmenu-results-group--gemeinsame-kandidaten');
    expect(gemeinsameGroup).not.toBeNull();

    // Kachel-Menü should NOT be visible for gemeinsame Kandidaten when list targets itself
    expect(gemeinsameGroup.querySelector('.tagesmenu-kachel-context-select')).toBeNull();
  });

  test('zeigt das Kachel-Menü, wenn die Liste eine andere Zielliste hat', async () => {
    const externalTargetList = {
      id: 'list1',
      name: 'Test Liste',
      listKind: 'interactive',
      targetListId: 'other-list',
      recipeIds: [],
      ownerId: 'user1',
      memberIds: ['user2'],
    };
    const recipe = makeRecipe('r1', 'Rezept 1');

    await act(async () => {
      render(
        <Tagesmenu
          interactiveLists={[externalTargetList]}
          recipes={[recipe]}
          allUsers={[]}
          onSelectRecipe={() => {}}
          currentUser={currentUser}
        />
      );
    });

    expect(document.querySelector('.tagesmenu-results')).not.toBeNull();
    const gemeinsameGroup = document.querySelector('.tagesmenu-results-group--gemeinsame-kandidaten');
    expect(gemeinsameGroup).not.toBeNull();

    // Kachel-Menü SHOULD be visible when list has a different target list
    expect(gemeinsameGroup.querySelector('.tagesmenu-kachel-context-select')).not.toBeNull();
  });
});

describe('Tagesmenu – Zutatenliste: Rezeptlinks zeigen Rezeptnamen an', () => {
  test('zeigt den Rezeptnamen statt der kodierten ID für Zutaten mit Rezeptlink', async () => {
    const linkedRecipe = makeRecipe('linked1', 'Hähnchen Marinieren');
    const mainRecipe = {
      ...makeRecipe('main1', 'Hauptrezept'),
      ingredients: [
        { type: 'ingredient', text: '#recipe:linked1:Hähnchen Marinieren' },
      ],
    };

    await act(async () => {
      render(
        <Tagesmenu
          interactiveLists={[list]}
          recipes={[mainRecipe, linkedRecipe]}
          allUsers={[]}
          onSelectRecipe={() => {}}
          currentUser={currentUser}
        />
      );
    });

    const topCard = document.querySelector('.tagesmenu-card-top');
    expect(topCard).not.toBeNull();
    // Should show the linked recipe title, not the raw encoded text or ID
    expect(topCard).toHaveTextContent('Hähnchen Marinieren');
    expect(topCard).not.toHaveTextContent('#recipe:linked1');
  });

  test('zeigt den Namen aus dem kodierten Link, wenn das verlinkte Rezept nicht gefunden wird', async () => {
    const mainRecipe = {
      ...makeRecipe('main1', 'Hauptrezept'),
      ingredients: [
        { type: 'ingredient', text: '#recipe:unknown-id:Fallback Rezeptname' },
      ],
    };

    await act(async () => {
      render(
        <Tagesmenu
          interactiveLists={[list]}
          recipes={[mainRecipe]}
          allUsers={[]}
          onSelectRecipe={() => {}}
          currentUser={currentUser}
        />
      );
    });

    const topCard = document.querySelector('.tagesmenu-card-top');
    expect(topCard).not.toBeNull();
    // Should show the name from the encoded link when linked recipe is not in recipes list
    expect(topCard).toHaveTextContent('Fallback Rezeptname');
    expect(topCard).not.toHaveTextContent('#recipe:unknown-id');
  });

  test('zeigt Mengenangabe und Rezeptnamen für Rezeptlinks mit Mengenprefix', async () => {
    const linkedRecipe = makeRecipe('sauce1', 'Tomatensoße');
    const mainRecipe = {
      ...makeRecipe('main1', 'Hauptrezept'),
      ingredients: [
        { type: 'ingredient', text: '2 EL #recipe:sauce1:Tomatensoße' },
      ],
    };

    await act(async () => {
      render(
        <Tagesmenu
          interactiveLists={[list]}
          recipes={[mainRecipe, linkedRecipe]}
          allUsers={[]}
          onSelectRecipe={() => {}}
          currentUser={currentUser}
        />
      );
    });

    const topCard = document.querySelector('.tagesmenu-card-top');
    expect(topCard).not.toBeNull();
    expect(topCard).toHaveTextContent('2 EL Tomatensoße');
    expect(topCard).not.toHaveTextContent('#recipe:sauce1');
  });
});

describe('Tagesmenu – Bewegung reduzieren', () => {
  const originalMatchMedia = window.matchMedia;

  beforeEach(() => {
    window.matchMedia = jest.fn(() => ({
      matches: true,
      addEventListener: jest.fn(),
      removeEventListener: jest.fn(),
    }));
  });

  afterEach(() => {
    window.matchMedia = originalMatchMedia;
  });

  test('Swipe schließt ohne transitionend ab und speichert das Flag', async () => {
    const { setRecipeSwipeFlag } = require('../utils/recipeSwipeFlags');
    setRecipeSwipeFlag.mockClear();
    await act(async () => { renderMenu(); });

    const topCard = document.querySelector('.tagesmenu-card-top');
    expect(topCard.style.transition).toBe('none');

    swipeLeft(topCard);

    // Kein finishSwipeAnimation: ohne Transition feuert kein transitionend
    expect(document.querySelector('.tagesmenu-card-top')).toHaveTextContent('Rezept 2');
    expect(setRecipeSwipeFlag).toHaveBeenCalledWith(
      'user1', 'list1', 'r1', 'archiv', expect.any(Object)
    );
  });
});

describe('Tagesmenu in anderer Sprache (Mehrsprachigkeit PR 6n)', () => {
  const uebersetzt = (id, titel, en) => ({
    ...makeRecipe(id, titel),
    titelUebersetzung: { quelle: titel, originalSprache: 'de', de: titel, en, fr: en },
  });
  const rezepte = [
    uebersetzt('r1', 'Kartoffelsuppe', 'Potato soup'),
    uebersetzt('r2', 'Linsensalat', 'Lentil salad'),
    uebersetzt('r3', 'Apfelkuchen', 'Apple cake'),
  ];

  test('Englisch: übersetzte Titel auf der Karte und in den Ergebnissen, Knöpfe und Gruppen in der Sprache', async () => {
    await act(async () => {
      render(
        <SpracheProvider profilSprache="en" speicher={null} inhalteUebersetzen>
          <Tagesmenu interactiveLists={[list]} recipes={rezepte} allUsers={[]} onSelectRecipe={() => {}} currentUser={currentUser} />
        </SpracheProvider>
      );
    });
    expect(document.querySelector('.tagesmenu-card-top .tagesmenu-card-title')).toHaveTextContent(/Potato soup|Lentil salad|Apple cake/);

    ['first', 'second', 'third'].forEach(() => {
      const topCard = document.querySelector('.tagesmenu-card-top');
      swipeLeft(topCard);
      finishSwipeAnimation(topCard);
    });

    expect(screen.getByRole('heading', { name: 'Cooking studio' })).toBeInTheDocument();
    expect(document.querySelector('.tagesmenu-results-group')).toHaveTextContent('Archived');
    expect(screen.getByText('Apple cake')).toBeInTheDocument();
  });
});

// Kategoriebilder (Tech-Check P34, PR 2a): Rezept ohne image und images zeigt sein Kategoriebild,
// abgeleitet und nicht gespeichert; eigene Bilder bleiben wie bisher.
describe('Tagesmenu – Rezepte ohne eigenes Bild', () => {
  const { _kategorieBilderFuerTests } = require('../utils/rezeptBilder');
  const KUCHEN_BILD = 'data:image/png;base64,S1VDSEVO';

  test('Stapelkarte und Ergebnis-Kachel zeigen das Kategoriebild', async () => {
    _kategorieBilderFuerTests([{ id: 'kat-kuchen', image: KUCHEN_BILD, categories: ['Kuchen'], order: 0 }]);
    const ohneBild = { ...makeRecipe('r-ohne', 'Apfelkuchen'), speisekategorie: ['Kuchen'] };
    await act(async () => { renderMenu([ohneBild]); });

    const topCard = document.querySelector('.tagesmenu-card-top');
    expect(topCard.querySelector(`img[src="${KUCHEN_BILD}"]`)).not.toBeNull();

    swipeLeft(topCard);
    finishSwipeAnimation(topCard);
    expect(document.querySelector(`.tagesmenu-results-tile img[src="${KUCHEN_BILD}"]`)).not.toBeNull();
    expect(ohneBild.image).toBeUndefined();
    expect(ohneBild.images).toBeUndefined();
  });

  test('eigenes Bild geht vor dem Kategoriebild', async () => {
    _kategorieBilderFuerTests([{ id: 'kat-kuchen', image: KUCHEN_BILD, categories: ['Kuchen'], order: 0 }]);
    const mitBild = { ...makeRecipe('r-eigen', 'Tiramisu'), speisekategorie: ['Kuchen'], image: '/test/eigen.jpg' };
    await act(async () => { renderMenu([mitBild]); });

    const topCard = document.querySelector('.tagesmenu-card-top');
    expect(topCard.querySelector('img[src="/test/eigen.jpg"]')).not.toBeNull();
    expect(topCard.querySelector(`img[src="${KUCHEN_BILD}"]`)).toBeNull();
  });
});

describe('Tagesmenu – Zusammenspiel von Stapel, Kacheln und Listen (Tech-Check P68)', () => {
  const zuZweit = { ...list, targetListId: 'ziel', ownerId: 'user1', memberIds: ['user2'] };
  const fuenf = ['1', '2', '3', '4', '5'].map((n) => makeRecipe(`r${n}`, `Rezept ${n}`));
  const alle = (wert) => Object.fromEntries(fuenf.map(({ id }) => [id, wert]));
  const eintrag = { flag: 'kandidat', explicitFlag: 'kandidat', expiresAtMillis: Date.now() + 24 * 60 * 60 * 1000, isExpired: false };

  const karten = () => document.querySelectorAll('.tagesmenu-card');
  const kacheln = () => document.querySelectorAll('.tagesmenu-results-tile');
  const knopf = (name) => screen.getByRole('button', { name });
  const wische = async (richtung) => {
    const karte = document.querySelector('.tagesmenu-card-top');
    richtung(karte);
    await act(async () => { getReactProps(karte).onTransitionEnd(TRANSITION_EVENT); });
  };
  const waehle = (punkt, kachel = 0) => act(async () => {
    fireEvent.change(document.querySelectorAll('.tagesmenu-kachel-context-select')[kachel], { target: { value: punkt } });
  });
  const zeige = (props = {}) => act(async () => {
    render(<Tagesmenu interactiveLists={[zuZweit]} recipes={fuenf} onSelectRecipe={() => {}} currentUser={currentUser} {...props} />);
  });

  /** Beide haben überall „Kandidat“ gestimmt */
  const beideWollenAlles = () => {
    mockActiveFlagsValue = alle('kandidat');
    mockAllMembersFlagsValue = { user1: alle('kandidat'), user2: alle('kandidat') };
    mockAllMembersFlagDocsValue = { user1: alle(eintrag), user2: alle(eintrag) };
    mockComputeGroupRecipeStatus = (_ids, stimmen, id) => (stimmen.user1?.[id] === 'kandidat' ? 'kandidat' : 'archiv');
  };

  test('ein Tipp auf das Bild der Karte öffnet das Rezept einmal', async () => {
    const onSelectRecipe = jest.fn();
    await zeige({ onSelectRecipe, recipes: [{ ...fuenf[0], images: [{ url: 'bild.jpg', isDefault: true }] }] });
    fireEvent.click(document.querySelector('.tagesmenu-card-image img'));
    expect(onSelectRecipe).toHaveBeenCalledTimes(1);
    expect(onSelectRecipe.mock.calls[0][1]).toEqual({ listId: 'list1', view: 'stack' });
  });

  test('ist der Grenzwert erreicht, kommt noch genau eine Karte, dann das Tagesmenü', async () => {
    mockAllMembersFlagsValue = { user2: alle('kandidat') };
    mockMaxKandidatenSchwelle = 2;
    mockComputeGroupRecipeStatus = (_ids, stimmen, id) => (stimmen.user1?.[id] && stimmen.user2?.[id] ? 'kandidat' : 'archiv');
    await zeige();
    await wische(swipeUp);
    expect(karten()).toHaveLength(3);
    await wische(swipeUp);
    expect(karten()).toHaveLength(1);
    await wische(swipeUp);
    expect(karten()).toHaveLength(0);
    expect(document.querySelector('.tagesmenu-results')).not.toBeNull();
  });

  test('„Ich bin enttäuscht“ nimmt die Kachel sofort aus den gemeinsamen Kandidaten', async () => {
    const { bulkUpdateSwipeFlagsByListAndRecipe } = require('../utils/recipeSwipeFlags');
    beideWollenAlles();
    await zeige();
    expect(kacheln()).toHaveLength(5);
    bulkUpdateSwipeFlagsByListAndRecipe.mockReturnValue(new Promise(() => {}));
    await waehle('Ich bin enttäuscht');
    expect(kacheln()).toHaveLength(4);
  });

  test('ging das Speichern schief, ist die Kachel mit einem Hinweis wieder da', async () => {
    const { bulkUpdateSwipeFlagsByListAndRecipe } = require('../utils/recipeSwipeFlags');
    beideWollenAlles();
    await zeige();
    bulkUpdateSwipeFlagsByListAndRecipe.mockImplementation(async () => { bulkUpdateSwipeFlagsByListAndRecipe.mock.calls.length = 0; return false; });
    await waehle('Ich bin enttäuscht');
    expect(kacheln()).toHaveLength(5);
    expect(aktuellerHinweis().text).toMatch(/nicht geklappt/);
  });

  test('macht „Ich bin enttäuscht“ den Grenzwert wieder frei, bleiben die Kacheln trotzdem da', async () => {
    beideWollenAlles();
    delete mockActiveFlagsValue.r5;
    mockMaxKandidatenSchwelle = 5;
    await zeige();
    expect(kacheln()).toHaveLength(5);
    await waehle('Ich bin enttäuscht');
    expect(kacheln()).toHaveLength(4);
    fireEvent.click(knopf('Zurück zum Swipestapel'));
    expect(karten()).toHaveLength(1);
  });

  test('Tasten im Kachelmenü öffnen das Menü, auf der Kachel das Rezept', async () => {
    beideWollenAlles();
    const onSelectRecipe = jest.fn();
    await zeige({ onSelectRecipe });
    fireEvent.keyDown(document.querySelector('.tagesmenu-kachel-context-select'), { key: ' ' });
    fireEvent.keyDown(document.querySelector('.tagesmenu-kachel-context-select'), { key: 'Enter' });
    expect(onSelectRecipe).not.toHaveBeenCalled();
    fireEvent.keyDown(kacheln()[0], { key: 'Enter' });
    expect(onSelectRecipe).toHaveBeenCalledTimes(1);
    expect(onSelectRecipe.mock.calls[0][1]).toEqual({ listId: 'list1', view: 'results' });
  });

  test.each([
    ['ohne Zielliste', { interactiveLists: [{ ...zuZweit, targetListId: undefined }] }],
    ['wer Listen nicht ändern darf', { currentUser: { ...currentUser, role: 'read' } }],
  ])('%s: nur die Punkte, die keinen Umzug brauchen', async (_fall, props) => {
    beideWollenAlles();
    await zeige(props);
    const punkte = [...document.querySelector('.tagesmenu-kachel-context-select').options].map(({ value }) => value);
    expect(punkte).toEqual(['', 'Ich bin enttäuscht', 'Zweite Chance, bitte']);
  });

  test('ein Umzug, der schiefgeht, nimmt das Rezept nicht aus der alten Liste', async () => {
    erwarteMeldung('Rezept nicht in die Zielliste übernommen');
    beideWollenAlles();
    addRecipeToGroup.mockRejectedValueOnce(new Error('keine Verbindung'));
    await zeige();
    await waehle('Koche ich mal wieder');
    expect(removeRecipeFromGroup).not.toHaveBeenCalled();
    expect(updateRecipe).not.toHaveBeenCalled();
    expect(kacheln()).toHaveLength(5);
    expect(aktuellerHinweis().text).toMatch(/nicht geklappt/);
  });

  test('„Zum Tagesmenü“ führt auch aus „Meine Auswahl“ dorthin', async () => {
    beideWollenAlles();
    mockActiveFlagsValue = { r1: 'kandidat', r2: 'kandidat' };
    await zeige();
    fireEvent.click(knopf('Meine Auswahl'));
    expect(document.querySelector('.tagesmenu-meine-auswahl')).not.toBeNull();
    fireEvent.click(knopf('Zum Tagesmenü'));
    expect(document.querySelector('.tagesmenu-meine-auswahl')).toBeNull();
    expect(kacheln()).toHaveLength(5);
  });

  describe('„Zum Tagesmenü“ in der Einführung der Seite (einfuehrung/nachbau.js, Ablaufplan 11)', () => {
    const STELLE = 'atelier-tagesmenue';
    const tagesmenue = () => screen.queryByRole('button', { name: 'Zum Tagesmenü' });
    const frage = () => act(() => zeigeNachbau(STELLE));

    afterEach(() => act(() => verbergeNachbau(STELLE)));

    test('ohne Kandidaten gibt es den Knopf nicht; für ihren Schritt zeigt die Seite ihn trotzdem, so wie er später dasteht', async () => {
      await zeige();
      expect(tagesmenue()).toBeNull();

      frage();
      expect(tagesmenue()).toHaveClass('tagesmenu-fab', 'tagesmenu-zum-tagesMenu-btn');
      expect(tagesmenue()).toHaveAttribute('data-einfuehrung', STELLE);

      act(() => verbergeNachbau(STELLE));
      expect(tagesmenue()).toBeNull();
    });

    test('der nachgebaute Knopf öffnet nichts: Der Stapel bleibt stehen', async () => {
      await zeige();
      frage();
      fireEvent.click(tagesmenue());
      expect(karten().length).toBeGreaterThan(0);
      expect(kacheln()).toHaveLength(0);
      expect(document.querySelector('.tagesmenu-results')).toBeNull();
    });

    test('„Meine Auswahl“ liegt direkt vor ihm und rückt deshalb wie später im Betrieb (Tagesmenu.css)', async () => {
      await zeige();
      frage();
      expect(knopf('Meine Auswahl').nextElementSibling).toBe(tagesmenue());
    });

    test('nur über dem Stapel: nicht, solange „Meine Auswahl“ offen ist', async () => {
      await zeige();
      frage();
      fireEvent.click(knopf('Meine Auswahl'));
      expect(tagesmenue()).toBeNull();
      fireEvent.click(knopf('Meine Auswahl'));
      expect(tagesmenue()).toBeInTheDocument();
    });

    test('in einer leeren Liste gibt es ihn auch für die Einführung nicht', async () => {
      await zeige({ recipes: [] });
      frage();
      expect(tagesmenue()).toBeNull();
    });

    test('gibt es Kandidaten, trägt der echte Knopf die Stelle, und er öffnet das Tagesmenü wie immer', async () => {
      beideWollenAlles();
      mockActiveFlagsValue = { r1: 'kandidat', r2: 'kandidat' };
      await zeige();
      frage();
      expect(screen.getAllByRole('button', { name: 'Zum Tagesmenü' })).toHaveLength(1);
      expect(tagesmenue()).toHaveAttribute('data-einfuehrung', STELLE);
      fireEvent.click(tagesmenue());
      expect(kacheln()).toHaveLength(5);
    });
  });

  test('ein eigener Swipe, der nicht gespeichert wurde, legt die Karte zurück', async () => {
    const { setRecipeSwipeFlag } = require('../utils/recipeSwipeFlags');
    await zeige();
    setRecipeSwipeFlag.mockImplementation(async () => { setRecipeSwipeFlag.mock.calls.length = 0; return false; });
    await wische(swipeUp);
    expect(document.querySelector('.tagesmenu-card-top')).toHaveTextContent('Rezept 1');
    expect(aktuellerHinweis().text).toMatch(/nicht geklappt/);
  });

  describe('das Tagesmenü hat eine eigene Einführung (einfuehrung/tagesmenue.js, Ablaufplan 15)', () => {
    const { bulkUpdateSwipeFlagsByListAndRecipe } = require('../utils/recipeSwipeFlags');
    /** Was app/Hauptapp.js von der Seite erfährt: ob die Einführung des Tagesmenüs beginnen kann */
    function Gemeldet() {
      return <output data-testid="gemeldet">{String(useGemeldet('tagesmenue'))}</output>;
    }
    const gemeldet = () => screen.getByTestId('gemeldet').textContent === 'true';
    const zeigeMit = (props = {}) => act(async () => {
      render(
        <>
          <Gemeldet />
          <Tagesmenu interactiveLists={[zuZweit]} recipes={fuenf} onSelectRecipe={() => {}} currentUser={currentUser} {...props} />
        </>
      );
    });
    const auswahl = (kachel = 0) => document.querySelectorAll('.tagesmenu-kachel-context-select')[kachel];
    const geuebt = jest.fn();

    beforeEach(() => window.addEventListener(GEUEBT, geuebt, true));
    afterEach(() => {
      window.removeEventListener(GEUEBT, geuebt, true);
      geuebt.mockClear();
    });

    test('die Seite meldet das Tagesmenü einer gemeinsamen Liste, sobald es mit einer Kachel dasteht', async () => {
      beideWollenAlles();
      await zeigeMit();
      expect(kacheln()).toHaveLength(5);
      expect(gemeldet()).toBe(true);
    });

    test('am Stapel nicht: erst nach „Zum Tagesmenü“, und nach „Zurück zum Swipestapel“ nicht mehr', async () => {
      beideWollenAlles();
      mockActiveFlagsValue = { r1: 'kandidat', r2: 'kandidat' };
      await zeigeMit();
      expect(gemeldet()).toBe(false);

      fireEvent.click(knopf('Zum Tagesmenü'));
      expect(gemeldet()).toBe(true);
      expect(knopf('Zurück zum Swipestapel')).toHaveAttribute('data-einfuehrung', 'atelier-zurueck');

      fireEvent.click(knopf('Zurück zum Swipestapel'));
      expect(gemeldet()).toBe(false);
    });

    test('auch unter dem offenen Filter: Sonst begänne dort, wo diese Einführung endet, die des Ateliers', async () => {
      beideWollenAlles();
      await zeigeMit({ interactiveLists: [zuZweit, { ...zuZweit, id: 'list2', name: 'Zweite Liste' }] });
      expect(gemeldet()).toBe(true);
      fireEvent.click(knopf('Filter öffnen'));
      expect(document.querySelector('.tagesmenu-filter-overlay')).not.toBeNull();
      expect(gemeldet()).toBe(true);
    });

    test('nicht ohne gemeinsame Kandidaten: Dann steht keine Kachel da', async () => {
      mockActiveFlagsValue = alle('archiv');
      mockAllMembersFlagsValue = { user1: alle('archiv') };
      await zeigeMit();
      expect(document.querySelector('.tagesmenu-results')).not.toBeNull();
      expect(kacheln()).toHaveLength(0);
      expect(gemeldet()).toBe(false);
    });

    test('nicht in einer Liste, die jemand allein nutzt: Dort steht die eigene Auswahl', async () => {
      beideWollenAlles();
      await zeigeMit({ interactiveLists: [{ ...zuZweit, memberIds: [] }] });
      expect(kacheln().length).toBeGreaterThan(0);
      expect(gemeldet()).toBe(false);
    });

    test('nicht in der Ansicht aller Listen', async () => {
      beideWollenAlles();
      await zeigeMit({ interactiveLists: [zuZweit, { ...zuZweit, id: 'list2', name: 'Zweite Liste' }] });
      fireEvent.click(knopf('Filter öffnen'));
      // Ein Tipp auf die gewählte Liste hebt den Listenfilter auf
      await act(async () => { fireEvent.click(screen.getByRole('button', { name: 'Test Liste' })); });
      expect(kacheln().length).toBeGreaterThan(0);
      expect(gemeldet()).toBe(false);
    });

    test('die Auswahl an der Kachel ist in der Einführung eine Übung: nichts gespeichert, die Kachel bleibt, die Antwort ist gemeldet', async () => {
      beideWollenAlles();
      await zeigeMit();
      beginneUebung(auswahl());
      await waehle('Ich bin enttäuscht');

      expect(bulkUpdateSwipeFlagsByListAndRecipe).not.toHaveBeenCalled();
      expect(kacheln()).toHaveLength(5);
      expect(geuebt.mock.calls.map(([ereignis]) => [ereignis.target, ereignis.detail])).toEqual([[auswahl(), 'Ich bin enttäuscht']]);
      expect(auswahl().value).toBe('');
    });

    test('auch der Umzug in die Ziel-Liste bleibt in der Übung aus', async () => {
      beideWollenAlles();
      await zeigeMit({ groups: [{ id: 'ziel', name: 'Alltagsklassiker', recipeIds: [] }] });
      beginneUebung(auswahl());
      await waehle('Koche ich regelmäßig');

      expect(addRecipeToGroup).not.toHaveBeenCalled();
      expect(removeRecipeFromGroup).not.toHaveBeenCalled();
      expect(setzeFavorit).not.toHaveBeenCalled();
      expect(kacheln()).toHaveLength(5);
    });

    test('solange die Kacheln selbst die Stelle sind, speichert eine Antwort ebenfalls nichts', async () => {
      beideWollenAlles();
      await zeigeMit();
      beginneUebung(document.querySelector('.tagesmenu-results-tiles'));
      await waehle('Zweite Chance, bitte');
      expect(bulkUpdateSwipeFlagsByListAndRecipe).not.toHaveBeenCalled();
      expect(kacheln()).toHaveLength(5);
    });

    test('nach der Einführung speichert dieselbe Antwort wieder', async () => {
      beideWollenAlles();
      await zeigeMit();
      beginneUebung(auswahl());
      beendeUebung(auswahl());
      bulkUpdateSwipeFlagsByListAndRecipe.mockReturnValue(new Promise(() => {}));
      await waehle('Ich bin enttäuscht');

      expect(bulkUpdateSwipeFlagsByListAndRecipe).toHaveBeenCalledTimes(1);
      expect(kacheln()).toHaveLength(4);
      expect(geuebt).not.toHaveBeenCalled();
    });
  });

  describe('zwei Listen', () => {
    const zweite = { ...zuZweit, id: 'list2', name: 'Zweite Liste', recipeIds: ['r1', 'r2'] };
    const wechsleZu = async (name) => {
      fireEvent.click(knopf('Filter öffnen'));
      await act(async () => { fireEvent.click(screen.getByRole('button', { name })); });
    };

    test('schneller Wechsel: Die späte Antwort der ersten Liste zählt nicht mehr', async () => {
      const antworte = {};
      mockLiesListe = (listId) => new Promise((resolve) => { antworte[listId] = resolve; });
      await zeige({ interactiveLists: [zuZweit, zweite] });
      await wechsleZu('Zweite Liste');
      await act(async () => { antworte.list2(); });
      mockActiveFlagsValue = { r1: 'archiv', r2: 'archiv' };
      await act(async () => { antworte.list1(); });
      expect(karten()).toHaveLength(2);
    });

    test('ohne gemeinsame Kandidaten in der neuen Liste liegt dort der Stapel, auch wenn beim Wischen einer dazukommt', async () => {
      beideWollenAlles();
      mockActiveFlagsValue = {};
      await zeige({ interactiveLists: [zuZweit, zweite] });
      fireEvent.click(knopf('Zum Tagesmenü'));
      expect(kacheln()).toHaveLength(5);

      mockAllMembersFlagsValue = { user2: alle('kandidat') };
      mockAllMembersFlagDocsValue = { user2: alle(eintrag) };
      await wechsleZu('Zweite Liste');
      expect(karten()).toHaveLength(2);
      mockAllMembersFlagDocsValue = { user1: { r1: eintrag }, user2: alle(eintrag) };
      await wische(swipeUp);
      expect(knopf('Zum Tagesmenü')).toBeInTheDocument();
      expect(karten()).toHaveLength(1);
    });

    test('alle Listen: jedes Rezept einmal, geöffnet mit der Liste, aus der es kommt', async () => {
      beideWollenAlles();
      mockAllMembersFlagDocsValue = { user1: { r1: eintrag, r3: eintrag }, user2: {} };
      const onSelectRecipe = jest.fn();
      await zeige({ onSelectRecipe, interactiveLists: [zweite, zuZweit] });
      await wechsleZu('Zweite Liste'); // noch einmal auf die gewählte tippen: alle Listen
      expect([...document.querySelectorAll('.tagesmenu-results-tile-name')].map((name) => name.textContent)).toEqual(['Rezept 1', 'Rezept 3']);
      expect(screen.queryByRole('button', { name: 'Meine Auswahl' })).toBeNull();

      kacheln().forEach((kachel) => fireEvent.click(kachel));
      expect(onSelectRecipe.mock.calls.map(([{ id }, herkunft]) => [id, herkunft])).toEqual([
        ['r1', { listId: 'list2', view: 'results' }],
        ['r3', { listId: 'list1', view: 'results' }],
      ]);
    });

    test('alle Listen ohne gemeinsame Kandidaten sagen das', async () => {
      beideWollenAlles();
      await zeige({ interactiveLists: [zuZweit, zweite] });
      mockAllMembersFlagDocsValue = {};
      await wechsleZu('Test Liste');
      expect(kacheln()).toHaveLength(0);
      expect(screen.getByText(/gemeinsamen Kandidaten/)).toBeInTheDocument();
    });
  });
});
