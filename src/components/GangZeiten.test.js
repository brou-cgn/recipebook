import { act, fireEvent, screen, within } from '@testing-library/react';
import { renderWithProviders } from '../test-utils';
import MenuDetail from './MenuDetail';
import { defaultButtonIcon } from '../utils/defaultButtonIcons';
import { canEditMenu, canEditRecipes } from '../utils/userManagement';
import { saveMenuGangZeiten } from '../utils/menuFirestore';

jest.mock('./RecipeCard', () => ({ recipe }) => <span>{recipe.title}</span>);
jest.mock('../utils/userFavorites', () => ({ getUserFavorites: () => Promise.resolve([]) }));
jest.mock('../utils/menuFavorites', () => ({ getUserMenuFavorites: () => Promise.resolve([]) }));
jest.mock('../utils/customLists', () => ({
  getButtonIcons: () => Promise.resolve({}),
  getCustomLists: () => Promise.resolve({ conversionTable: [] }),
  getEffectiveIcon: () => '',
  getDarkModePreference: () => false,
}));
jest.mock('../utils/userManagement', () => ({ canEditMenu: jest.fn(), canDeleteMenu: () => false, canEditRecipes: jest.fn() }));
jest.mock('../utils/menuFirestore', () => ({
  getSharedMenuWeine: () => Promise.resolve({ event: [], menue: [] }),
  saveMenuWeinbegleitung: jest.fn(),
  saveMenuGangZeiten: jest.fn(),
}));
jest.mock('../utils/categoryImages', () => ({ getImageForCategory: () => Promise.resolve(null) }));
let mockEvent = null;
jest.mock('../utils/eventsFirestore', () => ({
  getAllCustomDrinks: () => Promise.resolve([]),
  subscribeToEvent: (_besitzer, _id, melde) => { melde(mockEvent); return () => {}; },
  subscribeToCustomDrinks: (_besitzer, melde) => { melde([]); return () => {}; },
}));

const recipes = [{ id: 'a', title: 'Suppe' }, { id: 'b', title: 'Reh' }, { id: 'c', title: 'Crème' }];
const menu = {
  id: 'm1',
  name: 'Wildmenü',
  authorId: 'u1',
  menuDate: '2027-01-09',
  sections: [
    { name: 'Vorspeise', recipeIds: ['a'] },
    { name: 'Hauptspeise', recipeIds: ['b'] },
    { name: 'Dessert', recipeIds: ['c'] },
  ],
};
const mitZeiten = {
  ...menu,
  gangZeiten: [
    { sektionName: 'Vorspeise', beginn: 1170 },
    { sektionName: 'Hauptspeise', beginn: 1215 },
    { sektionName: 'Dessert', beginn: 1260 },
  ],
};

const ansicht = (menue, props = {}) => (
  <MenuDetail menu={menue} recipes={recipes} onBack={() => {}} currentUser={{ id: 'u1', role: 'edit' }} allUsers={[]} {...props} />
);
const zeige = async (menue, props, optionen) => {
  let ergebnis;
  await act(async () => { ergebnis = renderWithProviders(ansicht(menue, props), optionen); });
  return ergebnis;
};
const feld = (gang) => screen.getByLabelText(`Uhrzeit für ${gang}`);
const werte = () => ['Vorspeise', 'Hauptspeise', 'Dessert'].map((gang) => feld(gang).value);
const kopf = (gang) => screen.getByRole('heading', { name: gang }).parentElement;

describe('Uhrzeit je Gang im Menü', () => {
  beforeEach(() => {
    mockEvent = null;
    canEditMenu.mockReturnValue(true);
    canEditRecipes.mockReturnValue(true);
    saveMenuGangZeiten.mockResolvedValue();
  });

  it('der Knopf steht als Symbol in der Kopfleiste, wie die Einkaufsliste, und verschwindet mit der ersten Uhrzeit', async () => {
    const { unmount } = await zeige(menu);
    const knopf = screen.getByRole('button', { name: 'Uhrzeiten festlegen' });
    const einkauf = screen.getByRole('button', { name: 'Einkaufsliste öffnen' });
    expect(knopf.parentElement).toBe(einkauf.parentElement);
    expect(knopf).toHaveClass(...einkauf.classList);
    expect(knopf).toHaveTextContent(/^$/);
    expect(knopf.querySelector('img')).toHaveAttribute('src', defaultButtonIcon('menueUhrzeiten'));
    unmount();
    await zeige(mitZeiten);
    expect(screen.queryByRole('button', { name: 'Uhrzeiten festlegen' })).not.toBeInTheDocument();
  });

  it('eine Uhrzeit genügt: die übrigen Gänge folgen, gespeichert wird je Gang', async () => {
    await zeige(menu);
    fireEvent.click(screen.getByRole('button', { name: 'Uhrzeiten festlegen' }));
    expect(werte()).toEqual(['', '', '']);
    fireEvent.change(feld('Vorspeise'), { target: { value: '19:30' } });
    expect(werte()).toEqual(['19:30', '20:15', '21:00']);
    fireEvent.click(screen.getByRole('button', { name: 'Speichern' }));

    expect(saveMenuGangZeiten).toHaveBeenCalledWith('m1', mitZeiten.gangZeiten);
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(within(kopf('Hauptspeise')).getByText('20:15 Uhr')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Uhrzeiten festlegen' })).not.toBeInTheDocument();
  });

  it('zeigt die Uhrzeiten sofort, auch wenn das Speichern ohne Netz offen bleibt', async () => {
    saveMenuGangZeiten.mockReturnValue(new Promise(() => {}));
    await zeige(menu);
    fireEvent.click(screen.getByRole('button', { name: 'Uhrzeiten festlegen' }));
    fireEvent.change(feld('Vorspeise'), { target: { value: '18:00' } });
    fireEvent.click(screen.getByRole('button', { name: 'Speichern' }));
    expect(within(kopf('Vorspeise')).getByText('18:00 Uhr')).toBeInTheDocument();
  });

  it('stellt den alten Stand wieder her und meldet es, wenn das Speichern scheitert', async () => {
    jest.spyOn(console, 'error').mockImplementation(() => {});
    saveMenuGangZeiten.mockRejectedValue(new Error('permission-denied'));
    await zeige(mitZeiten);
    fireEvent.click(screen.getByRole('button', { name: 'Uhrzeit ändern: Vorspeise, 19:30 Uhr' }));
    fireEvent.change(feld('Vorspeise'), { target: { value: '20:00' } });
    await act(async () => { fireEvent.click(screen.getByRole('button', { name: 'Speichern' })); });
    expect(screen.getByRole('alert')).toHaveTextContent('Die Uhrzeiten konnten nicht gespeichert werden.');
    expect(within(kopf('Vorspeise')).getByText('19:30 Uhr')).toBeInTheDocument();
  });

  it('schlägt die Uhrzeiten aus dem Event vor und sagt, woher sie kommen', async () => {
    mockEvent = { startTime: '18:30', date: '2027-01-09' };
    await zeige({ ...menu, eventId: 'e1', eventOwnerId: 'u1' });
    fireEvent.click(screen.getByRole('button', { name: 'Uhrzeiten festlegen' }));
    expect(werte()).toEqual(['19:00', '19:45', '20:30']);
    expect(screen.getByText(/Vorschlag aus dem Event: Ankunft 18:30 Uhr/)).toBeInTheDocument();
    expect(screen.queryByText(/Das Event ist am/)).not.toBeInTheDocument();
    // Erst das Speichern übernimmt sie ins Menü
    expect(saveMenuGangZeiten).not.toHaveBeenCalled();
  });

  it('überschreibt gespeicherte Uhrzeiten nur auf Wunsch mit denen des Events und nennt ein anderes Datum', async () => {
    mockEvent = { startTime: '18:30', date: '2027-01-12' };
    await zeige({ ...mitZeiten, eventId: 'e1', eventOwnerId: 'u1' });
    fireEvent.click(screen.getByRole('button', { name: /^Uhrzeit ändern: Dessert/ }));
    expect(werte()).toEqual(['19:30', '20:15', '21:00']);
    expect(screen.getByText('Das Event ist am 12. Januar, das Menü am 9. Januar.')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Vom Event übernehmen (Ankunft 18:30 Uhr)' }));
    expect(werte()).toEqual(['19:00', '19:45', '20:30']);
  });

  it('speichert erst, wenn jeder Gang eine Uhrzeit hat; ganz ohne entfällt das Feld', async () => {
    await zeige(mitZeiten);
    fireEvent.click(screen.getByRole('button', { name: /^Uhrzeit ändern: Vorspeise/ }));
    fireEvent.change(feld('Hauptspeise'), { target: { value: '' } });
    expect(screen.getByText('Gib jedem Gang eine Uhrzeit.')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Speichern' })).toBeDisabled();
    fireEvent.change(feld('Vorspeise'), { target: { value: '' } });
    fireEvent.change(feld('Dessert'), { target: { value: '' } });
    fireEvent.click(screen.getByRole('button', { name: 'Speichern' }));
    expect(saveMenuGangZeiten).toHaveBeenCalledWith('m1', null);
    expect(screen.getByRole('button', { name: 'Uhrzeiten festlegen' })).toBeInTheDocument();
  });

  it('warnt, wenn ein Gang vor dem Gang davor liegt', async () => {
    await zeige(mitZeiten);
    fireEvent.click(screen.getByRole('button', { name: /^Uhrzeit ändern: Dessert/ }));
    fireEvent.change(feld('Dessert'), { target: { value: '19:00' } });
    expect(screen.getByText('Dessert liegt vor dem Gang davor. Stimmt die Uhrzeit?')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Speichern' })).toBeEnabled();
  });

  it('weist auf einen später ergänzten Gang ohne Uhrzeit hin', async () => {
    await zeige({ ...mitZeiten, gangZeiten: mitZeiten.gangZeiten.slice(0, 2) });
    expect(within(kopf('Dessert')).getByText('Uhrzeit fehlt')).toBeInTheDocument();
  });

  it('übernimmt Uhrzeiten, die ein anderes Gerät gespeichert hat', async () => {
    const { rerender } = await zeige(menu);
    await act(async () => { rerender(ansicht(mitZeiten)); });
    expect(within(kopf('Vorspeise')).getByText('19:30 Uhr')).toBeInTheDocument();
  });

  it('wer das Menü nicht bearbeiten darf, sieht nur die Uhrzeiten', async () => {
    canEditMenu.mockReturnValue(false);
    await zeige(mitZeiten);
    expect(within(kopf('Dessert')).getByText('21:00 Uhr')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /Uhrzeit/ })).not.toBeInTheDocument();
  });

  it('auf der Freigabe-Seite sieht auch der Autor nur die Uhrzeiten', async () => {
    await zeige(mitZeiten, { isSharedView: true });
    expect(within(kopf('Vorspeise')).getByText('19:30 Uhr')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /Uhrzeit/ })).not.toBeInTheDocument();
  });

  it('auf Englisch', async () => {
    await zeige(mitZeiten, {}, { sprache: 'en' });
    expect(screen.getByRole('button', { name: 'Change time: Main course, 20:15' })).toBeInTheDocument();
  });
});
