import React from 'react';
import { render, screen, within } from '@testing-library/react';
import CookingAddRecipeSheet from './CookingAddRecipeSheet';
import { getRecentlyCookedRecipeIds } from '../utils/recipeCookDates';

jest.mock('../utils/recipeCookDates', () => ({
  getRecentlyCookedRecipeIds: jest.fn(),
}));

const recipe = (id, title) => ({ id, title });
const rouladen = recipe('rouladen', 'Rinderrouladen');
const kloesse = recipe('kloesse', 'Kartoffelklöße');
const bratapfel = recipe('bratapfel', 'Bratapfel');
const spaetzle = recipe('spaetzle', 'Spätzle');
const allRecipes = [rouladen, kloesse, bratapfel, spaetzle];

function renderSheet(props = {}) {
  return render(
    <CookingAddRecipeSheet
      currentRecipe={rouladen}
      allRecipes={allRecipes}
      onSelect={() => {}}
      onClose={() => {}}
      {...props}
    />
  );
}

function rowLabels(section) {
  return within(section).getAllByRole('button').map((button) => button.getAttribute('aria-label'));
}

describe('CookingAddRecipeSheet – Zuletzt gekocht', () => {
  test('lists what the user cooked last, without the current recipe, running ones and other suggestions', async () => {
    getRecentlyCookedRecipeIds.mockResolvedValue(['rouladen', 'kloesse', 'bratapfel', 'spaetzle', 'unbekannt']);
    renderSheet({
      userId: 'user-1',
      excludedIds: ['kloesse'],
      menu: { name: 'Sonntagsessen', sections: [{ name: 'Dessert', recipeIds: ['bratapfel'] }] },
    });

    const section = await screen.findByRole('region', { name: 'Zuletzt gekocht' });
    expect(rowLabels(section)).toEqual(['Spätzle dazunehmen']);
    expect(getRecentlyCookedRecipeIds).toHaveBeenCalledWith('user-1');
  });

  test('shows at most five recently cooked recipes, newest first', async () => {
    const cooked = Array.from({ length: 7 }, (_, i) => recipe(`r${i}`, `Rezept ${i}`));
    getRecentlyCookedRecipeIds.mockResolvedValue(cooked.map((r) => r.id));
    renderSheet({ userId: 'user-1', allRecipes: [rouladen, ...cooked] });

    const section = await screen.findByRole('region', { name: 'Zuletzt gekocht' });
    expect(rowLabels(section)).toEqual([0, 1, 2, 3, 4].map((i) => `Rezept ${i} dazunehmen`));
  });

  test('without a user there is no query and no section', () => {
    renderSheet();

    expect(getRecentlyCookedRecipeIds).not.toHaveBeenCalled();
    expect(screen.queryByRole('region', { name: 'Zuletzt gekocht' })).toBeNull();
    expect(screen.getByText('Such nach dem Rezept, das du dazunehmen willst.')).toBeInTheDocument();
  });
});

describe('CookingAddRecipeSheet – Übung einer Einführung', () => {
  const mitSchritten = (id, title) => ({ id, title, steps: ['Anbraten.', 'Schmoren.'] });
  const kochbuch = [
    mitSchritten('rouladen', 'Rinderrouladen'),
    mitSchritten('kloesse', 'Kartoffelklöße'),
    recipe('notiz', 'Notiz ohne Schritte'),
    mitSchritten('bratapfel', 'Bratapfel'),
    mitSchritten('spaetzle', 'Spätzle'),
    mitSchritten('rotkohl', 'Rotkohl'),
  ];

  test('ohne eigene Vorschläge stehen bis zu drei Rezepte mit Schritten zum Antippen da, ohne das Rezept vorn', async () => {
    getRecentlyCookedRecipeIds.mockResolvedValue([]);
    renderSheet({ userId: 'user-1', allRecipes: kochbuch, uebung: true });

    const section = await screen.findByRole('region', { name: 'Zum Üben' });
    expect(rowLabels(section)).toEqual(['Kartoffelklöße dazunehmen', 'Bratapfel dazunehmen', 'Spätzle dazunehmen']);
    expect(screen.queryByText('Such nach dem Rezept, das du dazunehmen willst.')).toBeNull();
    expect(screen.getByRole('dialog')).toHaveClass('add-recipe-sheet--uebung');
  });

  test('der Tipp auf eines davon nimmt es dazu', async () => {
    getRecentlyCookedRecipeIds.mockResolvedValue([]);
    const onSelect = jest.fn();
    renderSheet({ userId: 'user-1', allRecipes: kochbuch, uebung: true, onSelect });

    (await screen.findByRole('button', { name: 'Bratapfel dazunehmen' })).click();
    expect(onSelect).toHaveBeenCalledWith(kochbuch[3]);
  });

  test('hat das Mitglied eigene Vorschläge, bleiben die: „Zum Üben“ gibt es dann nicht, auch nicht für einen Augenblick', async () => {
    let liefere;
    getRecentlyCookedRecipeIds.mockReturnValue(new Promise((resolve) => { liefere = resolve; }));
    renderSheet({ userId: 'user-1', allRecipes: kochbuch, uebung: true });
    expect(screen.queryByRole('region', { name: 'Zum Üben' })).toBeNull();

    liefere(['rotkohl']);
    const section = await screen.findByRole('region', { name: 'Zuletzt gekocht' });
    expect(rowLabels(section)).toEqual(['Rotkohl dazunehmen']);
    expect(screen.queryByRole('region', { name: 'Zum Üben' })).toBeNull();
  });

  test('ohne Übung bleibt das Fenster, wie es ist: der Hinweis auf die Suche, keine Rezepte zum Üben', async () => {
    getRecentlyCookedRecipeIds.mockResolvedValue([]);
    renderSheet({ userId: 'user-1', allRecipes: kochbuch });

    expect(await screen.findByText('Such nach dem Rezept, das du dazunehmen willst.')).toBeInTheDocument();
    expect(screen.queryByRole('region', { name: 'Zum Üben' })).toBeNull();
    expect(screen.getByRole('dialog')).not.toHaveClass('add-recipe-sheet--uebung');
  });

  test('gibt es im Kochbuch kein weiteres Rezept mit Schritten, bleibt der Hinweis auf die Suche', async () => {
    getRecentlyCookedRecipeIds.mockResolvedValue([]);
    renderSheet({ userId: 'user-1', allRecipes: [kochbuch[0], kochbuch[2]], uebung: true });

    expect(await screen.findByText('Such nach dem Rezept, das du dazunehmen willst.')).toBeInTheDocument();
    expect(screen.queryByRole('region', { name: 'Zum Üben' })).toBeNull();
  });
});
