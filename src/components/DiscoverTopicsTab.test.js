import React from 'react';
import { render, screen, fireEvent, act, waitFor } from '@testing-library/react';
import DiscoverTopicsTab from './DiscoverTopicsTab';
import * as topicsApi from '../utils/discoverTopics';
import { useOptionalNutritionReference } from '../contexts/NutritionReferenceContext';
import { getCustomLists } from '../utils/customLists';

jest.mock('../utils/discoverTopics', () => ({
  ...jest.requireActual('../utils/discoverTopics'),
  subscribeToDiscoverTopics: jest.fn(),
  saveDiscoverTopic: jest.fn(),
  deleteDiscoverTopic: jest.fn(),
}));
jest.mock('../firebase', () => ({ db: {} }));
jest.mock('../firebaseStorage', () => ({ storage: {} }));
jest.mock('../contexts/NutritionReferenceContext', () => ({
  useOptionalNutritionReference: jest.fn(),
}));
jest.mock('../utils/customLists', () => ({
  getCustomLists: jest.fn(),
}));

const admin = { id: 'u1', role: 'admin', vorname: 'Ada', nachname: 'A' };
const recipes = [{ id: 'r1', title: 'Kürbissuppe' }, { id: 'r2', title: 'Risotto' }];
const topic = {
  id: 't1', rubrik: 'Saison', beschreibung: 'Kürbis-Zeit',
  recipeIds: ['r1'], periodStart: '09-15', periodEnd: '11-30', isActive: true,
};

const setup = (topics = [topic], user = admin) => {
  useOptionalNutritionReference.mockReturnValue({ rows: [{ ingredientID: 'Spargel', displayName: 'Spargel, weiß' }, { ingredientID: 'Tomate' }] });
  getCustomLists.mockResolvedValue({ cuisineTypes: ['Weihnachtliche Küche'], mealCategories: ['Salate', 'Desserts'] });
  topicsApi.saveDiscoverTopic.mockResolvedValue('new');
  topicsApi.deleteDiscoverTopic.mockResolvedValue();
  topicsApi.subscribeToDiscoverTopics.mockImplementation((cb) => { cb(topics); return () => {}; });
  return render(<DiscoverTopicsTab currentUser={user} allRecipes={recipes} />);
};

afterEach(() => jest.useRealTimers());

test('non-admins get no list and no subscription', () => {
  setup([topic], { id: 'u2', role: 'edit' });
  expect(screen.getByText(/Nur Administratoren/)).toBeInTheDocument();
  expect(topicsApi.subscribeToDiscoverTopics).not.toHaveBeenCalled();
});

test('shows the columns for each topic', () => {
  setup();
  ['Rubrik', 'Beschreibung', 'Foto', 'Relevante Rezepte', 'Zeitraum', 'Anzeige-Dauer', 'Rezepte-Regel'].forEach((h) => {
    expect(screen.getByRole('columnheader', { name: h })).toBeInTheDocument();
  });
  expect(screen.getByText('Kürbis-Zeit')).toBeInTheDocument();
  expect(screen.getByText('1 Rezept')).toBeInTheDocument();
  expect(screen.getByText('15. September – 30. November')).toBeInTheDocument();
  expect(screen.getByText('7 Tage')).toBeInTheDocument();
});

test('shows a thumbnail for topics with a photo and a dash for those without', () => {
  setup([
    { ...topic, imageUrl: 'https://example.com/kuerbis.jpg' },
    { ...topic, id: 't2', rubrik: 'Anlass', beschreibung: 'Grillabend', recipeIds: [], imageUrl: '  ' },
  ]);
  const thumb = screen.getByRole('img', { name: 'Foto zu Saison' });
  expect(thumb).toHaveAttribute('src', 'https://example.com/kuerbis.jpg');
  expect(screen.queryByRole('img', { name: 'Foto zu Anlass' })).not.toBeInTheDocument();
  const noPhoto = screen.getByTitle(/Kein Foto/);
  expect(noPhoto).toHaveTextContent('—');
  expect(noPhoto.closest('.dtt-row')).toHaveTextContent('Grillabend');
});

test('shows display days and a summary of the rule', () => {
  setup([{
    ...topic,
    displayDays: 14,
    recipeRule: { ingredientIds: { include: ['Spargel'] }, lastCooked: { minDays: 365, maxDays: 365 } },
  }]);
  expect(screen.getByText('14 Tage')).toBeInTheDocument();
  expect(screen.getByText('Zutat: Spargel · gekocht vor genau 365 Tagen')).toBeInTheDocument();
});

test('saves display days and rule from the editor', async () => {
  setup([]);
  fireEvent.click(screen.getByText('Thema hinzufügen'));
  fireEvent.change(screen.getByLabelText('Rubrik'), { target: { value: 'Saison' } });
  fireEvent.change(screen.getByLabelText(/Beschreibung/), { target: { value: 'Spargelzeit' } });
  fireEvent.change(screen.getByLabelText(/Anzeige-Dauer/), { target: { value: '10' } });
  const ingredient = screen.getByLabelText('Zutat (ingredientID) einschließen');
  fireEvent.change(ingredient, { target: { value: 'spargl' } });
  fireEvent.click(screen.getByRole('button', { name: /Spargel/ }));
  fireEvent.change(screen.getByLabelText('Zuletzt gekocht: mindestens Tage'), { target: { value: '180' } });
  fireEvent.click(screen.getByText('Speichern'));

  await waitFor(() => expect(topicsApi.saveDiscoverTopic).toHaveBeenCalled());
  const saved = topicsApi.saveDiscoverTopic.mock.calls[0][0];
  expect(saved.displayDays).toBe('10');
  expect(saved.recipeRule.ingredientIds.include).toEqual(['Spargel']);
  expect(saved.recipeRule.lastCooked.minDays).toBe('180');
});

test('rejects a min larger than max in a rule range', () => {
  const rule = { lastCooked: { minDays: 400, maxDays: 180 } };
  expect(topicsApi.validateTopic({ rubrik: 'a', beschreibung: 'b', recipeRule: rule })).toMatch(/Zuletzt gekocht/);
  expect(topicsApi.validateTopic({ rubrik: 'a', beschreibung: 'b', displayDays: 0 })).toMatch(/Anzeige-Dauer/);
});

test('creates a topic with recipes and period', async () => {
  setup([]);
  fireEvent.click(screen.getByText('Thema hinzufügen'));
  fireEvent.change(screen.getByLabelText('Rubrik'), { target: { value: 'Anlass' } });
  fireEvent.change(screen.getByLabelText(/Beschreibung/), { target: { value: 'Weihnachten' } });
  fireEvent.click(screen.getByLabelText('Ganzjährig'));
  fireEvent.change(screen.getByLabelText('Von: Tag'), { target: { value: '15' } });
  fireEvent.change(screen.getByLabelText('Von: Monat'), { target: { value: '12' } });
  fireEvent.change(screen.getByLabelText('Bis: Tag'), { target: { value: '6' } });
  fireEvent.change(screen.getByLabelText('Bis: Monat'), { target: { value: '1' } });
  fireEvent.change(screen.getByLabelText('Rezept suchen'), { target: { value: 'risot' } });
  fireEvent.click(screen.getByRole('button', { name: 'Risotto' }));
  fireEvent.click(screen.getByText('Speichern'));

  await waitFor(() => expect(topicsApi.saveDiscoverTopic).toHaveBeenCalled());
  expect(topicsApi.saveDiscoverTopic.mock.calls[0][0]).toMatchObject({
    rubrik: 'Anlass', beschreibung: 'Weihnachten', periodStart: '12-15', periodEnd: '01-06', recipeIds: ['r2'],
  });
});

test('invalid form shows the validation message and does not save', () => {
  setup([]);
  fireEvent.click(screen.getByText('Thema hinzufügen'));
  fireEvent.click(screen.getByText('Speichern'));
  expect(screen.getByText('Bitte eine Rubrik angeben.')).toBeInTheDocument();
  expect(topicsApi.saveDiscoverTopic).not.toHaveBeenCalled();
});

test('delete hides the row at once, deletes after 6 s, undo keeps it', () => {
  jest.useFakeTimers();
  setup();
  fireEvent.click(screen.getByRole('button', { name: 'Saison entfernen' }));
  expect(screen.queryByText('Kürbis-Zeit')).not.toBeInTheDocument();
  expect(topicsApi.deleteDiscoverTopic).not.toHaveBeenCalled();

  fireEvent.click(screen.getByText('Rückgängig'));
  expect(screen.getByText('Kürbis-Zeit')).toBeInTheDocument();
  act(() => { jest.advanceTimersByTime(7000); });
  expect(topicsApi.deleteDiscoverTopic).not.toHaveBeenCalled();

  fireEvent.click(screen.getByRole('button', { name: 'Saison entfernen' }));
  act(() => { jest.advanceTimersByTime(6000); });
  expect(topicsApi.deleteDiscoverTopic).toHaveBeenCalledWith('t1');
});

test('ingredient typeahead only adds IDs from the reference, not free text', () => {
  setup([]);
  fireEvent.click(screen.getByText('Thema hinzufügen'));
  const ingredient = screen.getByLabelText('Zutat (ingredientID) einschließen');
  fireEvent.change(ingredient, { target: { value: 'qqqq' } });
  fireEvent.keyDown(ingredient, { key: 'Enter' });
  expect(screen.queryByRole('button', { name: 'qqqq entfernen' })).not.toBeInTheDocument();
  fireEvent.change(ingredient, { target: { value: 'tomat' } });
  fireEvent.keyDown(ingredient, { key: 'Enter' });
  expect(screen.getByRole('button', { name: 'Tomate entfernen' })).toBeInTheDocument();
});

describe('Filter Kochdauer, Anzahl Zutaten, Titel enthält, eigenes Foto', () => {
  const ruleTopic = {
    ...topic,
    recipeRule: {
      cookingTime: { min: null, max: 20 },
      ingredientCount: { min: 2, max: 5 },
      titleContains: { include: ['zitron', 'limon'], exclude: [] },
      ownPhoto: true,
    },
  };
  const groupOf = (title) => screen.getByText(title, { selector: '.dtt-rule-group-title' }).closest('details');
  const savedRule = () => topicsApi.normalizeRecipeRule(topicsApi.saveDiscoverTopic.mock.calls[0][0].recipeRule);

  test('a new topic: content open, rare criteria collapsed', () => {
    setup([]);
    fireEvent.click(screen.getByText('Thema hinzufügen'));
    expect(groupOf('Inhalt').open).toBe(true);
    expect(groupOf('Rezeptmerkmale').open).toBe(false);
    expect(groupOf('Zeit und Personen').open).toBe(false);
    expect(screen.queryByText(/gesetzt$/)).not.toBeInTheDocument();
  });

  test('sets and saves all four filters', async () => {
    setup([]);
    fireEvent.click(screen.getByText('Thema hinzufügen'));
    fireEvent.change(screen.getByLabelText('Rubrik'), { target: { value: 'Schnell' } });
    fireEvent.change(screen.getByLabelText(/Beschreibung/), { target: { value: 'Zitroniges' } });
    fireEvent.click(groupOf('Rezeptmerkmale').querySelector('summary'));
    fireEvent.change(screen.getByLabelText('Kochdauer: höchstens'), { target: { value: '20' } });
    fireEvent.change(screen.getByLabelText('Anzahl Zutaten: mindestens'), { target: { value: '2' } });
    fireEvent.change(screen.getByLabelText('Anzahl Zutaten: höchstens'), { target: { value: '5' } });
    fireEvent.click(screen.getByLabelText('Nur Rezepte mit eigenem Foto'));
    const include = screen.getByLabelText('Titel enthält einschließen');
    fireEvent.change(include, { target: { value: 'zitron' } });
    fireEvent.keyDown(include, { key: 'Enter' });
    const exclude = screen.getByLabelText('Titel enthält ausschließen');
    fireEvent.change(exclude, { target: { value: 'kuchen' } });
    fireEvent.keyDown(exclude, { key: 'Enter' });
    fireEvent.click(screen.getByText('Speichern'));

    await waitFor(() => expect(topicsApi.saveDiscoverTopic).toHaveBeenCalled());
    expect(savedRule()).toMatchObject({
      cookingTime: { min: null, max: 20 },
      ingredientCount: { min: 2, max: 5 },
      titleContains: { include: ['zitron'], exclude: ['kuchen'] },
      ownPhoto: true,
    });
  });

  test('summary in the topic list', () => {
    setup([ruleTopic]);
    expect(screen.getByText('Titel: zitron / limon · höchstens 20 Min. · 2–5 Zutaten · eigenes Foto')).toBeInTheDocument();
  });

  test('reopening shows the values, and groups with set criteria are open', () => {
    setup([ruleTopic]);
    fireEvent.click(screen.getByText('Kürbis-Zeit'));
    expect(groupOf('Rezeptmerkmale').open).toBe(true);
    expect(screen.getByText('3 gesetzt')).toBeInTheDocument();
    expect(screen.getByText('1 gesetzt')).toBeInTheDocument(); // Inhalt: Titel enthält
    expect(groupOf('Zeit und Personen').open).toBe(false);
    expect(screen.getByLabelText('Kochdauer: höchstens')).toHaveValue(20);
    expect(screen.getByLabelText('Kochdauer: mindestens')).toHaveValue(null);
    expect(screen.getByLabelText('Anzahl Zutaten: mindestens')).toHaveValue(2);
    expect(screen.getByLabelText('Nur Rezepte mit eigenem Foto')).toBeChecked();
    expect(screen.getByRole('button', { name: 'zitron entfernen' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'limon entfernen' })).toBeInTheDocument();
  });

  test('removes the filters again', async () => {
    setup([ruleTopic]);
    fireEvent.click(screen.getByText('Kürbis-Zeit'));
    fireEvent.change(screen.getByLabelText('Kochdauer: höchstens'), { target: { value: '' } });
    fireEvent.change(screen.getByLabelText('Anzahl Zutaten: mindestens'), { target: { value: '' } });
    fireEvent.change(screen.getByLabelText('Anzahl Zutaten: höchstens'), { target: { value: '' } });
    fireEvent.click(screen.getByLabelText('Nur Rezepte mit eigenem Foto'));
    fireEvent.click(screen.getByRole('button', { name: 'zitron entfernen' }));
    fireEvent.click(screen.getByText('Speichern'));

    await waitFor(() => expect(topicsApi.saveDiscoverTopic).toHaveBeenCalled());
    expect(savedRule()).toMatchObject({
      cookingTime: { min: null, max: null },
      ingredientCount: { min: null, max: null },
      titleContains: { include: ['limon'], exclude: [] },
      ownPhoto: false,
    });
  });

  test('rejects negative values and a min larger than max, and does not save', () => {
    setup([]);
    fireEvent.click(screen.getByText('Thema hinzufügen'));
    fireEvent.change(screen.getByLabelText('Rubrik'), { target: { value: 'Schnell' } });
    fireEvent.change(screen.getByLabelText(/Beschreibung/), { target: { value: 'Zitroniges' } });
    // Negative values: the field itself blocks the form (min="0"); validateTopic guards as well (unit test).
    fireEvent.change(screen.getByLabelText('Kochdauer: mindestens'), { target: { value: '-5' } });
    fireEvent.click(screen.getByText('Speichern'));
    expect(screen.getByLabelText('Kochdauer: mindestens')).toBeInvalid();
    expect(topicsApi.saveDiscoverTopic).not.toHaveBeenCalled();

    fireEvent.change(screen.getByLabelText('Kochdauer: mindestens'), { target: { value: '30' } });
    fireEvent.change(screen.getByLabelText('Kochdauer: höchstens'), { target: { value: '20' } });
    fireEvent.click(screen.getByText('Speichern'));
    expect(screen.getByText('Kochdauer: „Mindestens" darf nicht größer sein als „Höchstens".')).toBeInTheDocument();

    fireEvent.change(screen.getByLabelText('Kochdauer: mindestens'), { target: { value: '' } });
    fireEvent.change(screen.getByLabelText('Anzahl Zutaten: mindestens'), { target: { value: '8' } });
    fireEvent.change(screen.getByLabelText('Anzahl Zutaten: höchstens'), { target: { value: '5' } });
    fireEvent.click(screen.getByText('Speichern'));
    expect(screen.getByText('Anzahl Zutaten: „Mindestens" darf nicht größer sein als „Höchstens".')).toBeInTheDocument();
    expect(topicsApi.saveDiscoverTopic).not.toHaveBeenCalled();
  });
});

describe('Filter „nie gekocht"', () => {
  const neverTopic = {
    ...topic,
    recipeRule: { lastCooked: { minDays: 365, maxDays: null, includeNever: true }, scopes: ['own'] },
  };
  const groupOf = (title) => screen.getByText(title, { selector: '.dtt-rule-group-title' }).closest('details');
  const savedRule = () => topicsApi.normalizeRecipeRule(topicsApi.saveDiscoverTopic.mock.calls[0][0].recipeRule);
  const checkbox = () => screen.getByLabelText('Nie gekochte Rezepte einschließen');

  test('sets and saves the checkbox without days', async () => {
    setup([]);
    fireEvent.click(screen.getByText('Thema hinzufügen'));
    fireEvent.change(screen.getByLabelText('Rubrik'), { target: { value: 'Neu' } });
    fireEvent.change(screen.getByLabelText(/Beschreibung/), { target: { value: 'Noch nie gekocht' } });
    fireEvent.click(groupOf('Zeit und Personen').querySelector('summary'));
    expect(checkbox()).not.toBeChecked();
    fireEvent.click(checkbox());
    expect(screen.getByText('1 gesetzt')).toBeInTheDocument();
    fireEvent.click(screen.getByText('Speichern'));

    await waitFor(() => expect(topicsApi.saveDiscoverTopic).toHaveBeenCalled());
    expect(savedRule().lastCooked).toEqual({ minDays: null, maxDays: null, includeNever: true });
  });

  test('the old hint is gone, the new one explains the scopes', () => {
    setup([]);
    fireEvent.click(screen.getByText('Thema hinzufügen'));
    expect(screen.queryByText(/Nie gekochte Rezepte erfüllen keine Bedingung/)).not.toBeInTheDocument();
    expect(screen.getByText(/Mit Haken und ohne Tage: nur nie gekochte/)).toBeInTheDocument();
  });

  test('summary in the topic list', () => {
    setup([neverTopic]);
    expect(screen.getByText('gekocht vor mind. 365 Tagen oder nie (eigene)')).toBeInTheDocument();
  });

  test('reopening shows the checkbox with the days; changing the days keeps it', async () => {
    setup([neverTopic]);
    fireEvent.click(screen.getByText('Kürbis-Zeit'));
    expect(groupOf('Zeit und Personen').open).toBe(true);
    expect(checkbox()).toBeChecked();
    expect(screen.getByLabelText('Zuletzt gekocht: mindestens Tage')).toHaveValue(365);
    fireEvent.change(screen.getByLabelText('Zuletzt gekocht: mindestens Tage'), { target: { value: '180' } });
    fireEvent.click(screen.getByText('Speichern'));

    await waitFor(() => expect(topicsApi.saveDiscoverTopic).toHaveBeenCalled());
    expect(savedRule().lastCooked).toEqual({ minDays: 180, maxDays: null, includeNever: true });
  });

  test('removes the checkbox again', async () => {
    setup([neverTopic]);
    fireEvent.click(screen.getByText('Kürbis-Zeit'));
    fireEvent.click(checkbox());
    fireEvent.click(screen.getByText('Speichern'));

    await waitFor(() => expect(topicsApi.saveDiscoverTopic).toHaveBeenCalled());
    expect(savedRule().lastCooked).toEqual({ minDays: 365, maxDays: null, includeNever: false });
  });

  test('with "Aktionen der Gefolgten" the editor shows the message and does not save', () => {
    setup([neverTopic]);
    fireEvent.click(screen.getByText('Kürbis-Zeit'));
    fireEvent.click(screen.getByLabelText('Aktionen der Gefolgten'));
    fireEvent.click(screen.getByText('Speichern'));
    expect(screen.getByText('„Nie gekochte einschließen" lässt sich nicht mit „Aktionen der Gefolgten" kombinieren.'))
      .toBeInTheDocument();
    expect(topicsApi.saveDiscoverTopic).not.toHaveBeenCalled();
  });
});

describe('Filter „In Saison"', () => {
  const seasonTopic = { ...topic, recipeRule: { inSeason: true, mealCategories: { exclude: ['Desserts'] } } };
  const groupOf = (title) => screen.getByText(title, { selector: '.dtt-rule-group-title' }).closest('details');
  const savedRule = () => topicsApi.normalizeRecipeRule(topicsApi.saveDiscoverTopic.mock.calls[0][0].recipeRule);
  const checkbox = () => screen.getByLabelText('Nur Rezepte in Saison');

  test('sets and saves the checkbox', async () => {
    setup([]);
    fireEvent.click(screen.getByText('Thema hinzufügen'));
    fireEvent.change(screen.getByLabelText('Rubrik'), { target: { value: 'Saison' } });
    fireEvent.change(screen.getByLabelText(/Beschreibung/), { target: { value: 'Gerade frisch' } });
    fireEvent.click(groupOf('Rezeptmerkmale').querySelector('summary'));
    expect(checkbox()).not.toBeChecked();
    fireEvent.click(checkbox());
    expect(screen.getByText('1 gesetzt')).toBeInTheDocument();
    expect(screen.getByText(/wie bei „Saisonale Rezepte" auf der/)).toBeInTheDocument();
    fireEvent.click(screen.getByText('Speichern'));

    await waitFor(() => expect(topicsApi.saveDiscoverTopic).toHaveBeenCalled());
    expect(savedRule().inSeason).toBe(true);
  });

  test('summary in the topic list', () => {
    setup([seasonTopic]);
    expect(screen.getByText('Kategorie nicht: Desserts · in Saison')).toBeInTheDocument();
  });

  test('reopening shows the checkbox in the open group, removing it saves false', async () => {
    setup([seasonTopic]);
    fireEvent.click(screen.getByText('Kürbis-Zeit'));
    expect(groupOf('Rezeptmerkmale').open).toBe(true);
    expect(checkbox()).toBeChecked();
    fireEvent.click(checkbox());
    fireEvent.click(screen.getByText('Speichern'));

    await waitFor(() => expect(topicsApi.saveDiscoverTopic).toHaveBeenCalled());
    expect(savedRule()).toMatchObject({ inSeason: false, mealCategories: { include: [], exclude: ['Desserts'] } });
  });
});

describe('Filter „Geschmacksprofil"', () => {
  const tasteTopic = {
    ...topic,
    recipeRule: { tasteProfile: { mainIngredient: { include: ['gefluegel'] }, preparation: { exclude: ['frittiert'] }, minSpice: 2 } },
  };
  const groupOf = (title) => screen.getByText(title, { selector: '.dtt-rule-group-title' }).closest('details');
  const savedRule = () => topicsApi.normalizeRecipeRule(topicsApi.saveDiscoverTopic.mock.calls[0][0].recipeRule);
  const spice = () => screen.getByLabelText('Schärfe mindestens');

  test('sets main ingredient, preparation and spice with German names and saves the stored values', async () => {
    setup([]);
    fireEvent.click(screen.getByText('Thema hinzufügen'));
    fireEvent.change(screen.getByLabelText('Rubrik'), { target: { value: 'Scharf' } });
    fireEvent.change(screen.getByLabelText(/Beschreibung/), { target: { value: 'Für Mutige' } });
    fireEvent.click(groupOf('Rezeptmerkmale').querySelector('summary'));

    const include = screen.getByLabelText('Hauptzutat einschließen');
    expect(screen.getAllByRole('option', { name: 'Geflügel' }).length).toBeGreaterThan(0);
    fireEvent.change(include, { target: { value: 'gefluegel' } });
    fireEvent.change(include, { target: { value: 'rind_lamm' } });
    expect(screen.getByRole('button', { name: 'Geflügel entfernen' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Rind oder Lamm entfernen' })).toBeInTheDocument();
    fireEvent.change(screen.getByLabelText('Zubereitung ausschließen'), { target: { value: 'gedaempft_pochiert' } });
    expect(screen.getByRole('button', { name: 'gedämpft oder pochiert entfernen' })).toBeInTheDocument();
    expect(spice()).toHaveValue('');
    fireEvent.change(spice(), { target: { value: '2' } });
    expect(screen.getByText('3 gesetzt')).toBeInTheDocument();
    expect(screen.getByText(/keinen neuen KI-Aufruf/)).toBeInTheDocument();
    fireEvent.click(screen.getByText('Speichern'));

    await waitFor(() => expect(topicsApi.saveDiscoverTopic).toHaveBeenCalled());
    expect(savedRule().tasteProfile).toEqual({
      mainIngredient: { include: ['gefluegel', 'rind_lamm'], exclude: [] },
      preparation: { include: [], exclude: ['gedaempft_pochiert'] },
      minSpice: 2,
    });
  });

  test('summary in the topic list', () => {
    setup([tasteTopic]);
    expect(screen.getByText('Hauptzutat: Geflügel · Zubereitung nicht: frittiert · Schärfe ab 2')).toBeInTheDocument();
  });

  test('reopening shows the values in the open group, removing them saves an empty profile', async () => {
    setup([tasteTopic]);
    fireEvent.click(screen.getByText('Kürbis-Zeit'));
    expect(groupOf('Rezeptmerkmale').open).toBe(true);
    expect(screen.getByText('3 gesetzt')).toBeInTheDocument();
    expect(spice()).toHaveValue('2');
    fireEvent.click(screen.getByRole('button', { name: 'Geflügel entfernen' }));
    fireEvent.click(screen.getByRole('button', { name: 'frittiert entfernen' }));
    fireEvent.change(spice(), { target: { value: '' } });
    expect(screen.queryByText('Geflügel', { selector: '.dtt-chip span' })).not.toBeInTheDocument();
    fireEvent.click(screen.getByText('Speichern'));

    await waitFor(() => expect(topicsApi.saveDiscoverTopic).toHaveBeenCalled());
    expect(savedRule().tasteProfile).toEqual(topicsApi.emptyRecipeRule().tasteProfile);
    expect(topicsApi.hasRecipeRule(savedRule())).toBe(false);
  });
});
