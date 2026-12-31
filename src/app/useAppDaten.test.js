import { act, renderHook } from '@testing-library/react';
import useAppDaten from './useAppDaten';
import { loadGuestRecipes, subscribeToRecipes } from '../utils/recipeFirestore';
import { subscribeToMenus } from '../utils/menuFirestore';
import { subscribeToGroups } from '../utils/groupFirestore';
import { subscribeToTutorials } from '../utils/tutorialsFirestore';
import {
  subscribeToAllCustomDrinks, subscribeToAllEvents, subscribeToAllGuestProfiles, subscribeToEvents, subscribeToGuestProfiles,
} from '../utils/eventsFirestore';
import { ensurePublicProfiles, getUsers } from '../utils/userManagement';
import { migrateGlobalFavorites } from '../utils/userFavorites';

jest.mock('../utils/recipeFirestore', () => ({
  subscribeToRecipes: jest.fn(),
  loadGuestRecipes: jest.fn(),
  filterVisibleRecipes: jest.requireActual('../utils/recipeFirestore').filterVisibleRecipes,
}));
jest.mock('../utils/menuFirestore', () => ({ subscribeToMenus: jest.fn() }));
jest.mock('../utils/groupFirestore', () => ({ subscribeToGroups: jest.fn(), ensurePublicGroup: () => Promise.resolve('oeffentlich') }));
jest.mock('../utils/tutorialsFirestore', () => ({ subscribeToTutorials: jest.fn() }));
jest.mock('../utils/eventsFirestore', () => ({
  subscribeToAllCustomDrinks: jest.fn(),
  subscribeToAllEvents: jest.fn(),
  subscribeToAllGuestProfiles: jest.fn(),
  subscribeToEvents: jest.fn(),
  subscribeToGuestProfiles: jest.fn(),
}));
jest.mock('../utils/userManagement', () => ({
  canEditRecipes: (user) => ['edit', 'moderator', 'admin'].includes(user.role),
  ensurePublicProfiles: jest.fn(),
  getUsers: jest.fn(),
}));
jest.mock('../utils/userFavorites', () => ({ migrateGlobalFavorites: jest.fn() }));
jest.mock('../utils/faviconUtils', () => ({ applyFaviconSettings: jest.fn() }));
jest.mock('../hooks/useEigeneKochdaten', () => () => ({ kochdaten: new Map(), geladen: true }));
jest.mock('../hooks/useSaisonmatrix', () => () => ({ eintraege: [], geladen: true }));
jest.mock('../contexts/NutritionReferenceContext', () => ({ useNutritionReference: () => ({ rows: [] }) }));

const FUER_ALLE = {
  subscribeToRecipes, subscribeToTutorials, subscribeToMenus, subscribeToGroups, subscribeToEvents, subscribeToGuestProfiles, subscribeToAllCustomDrinks,
};
const NUR_ADMIN = { subscribeToAllEvents, subscribeToAllGuestProfiles };
const anzahl = (abos) => Object.fromEntries(Object.entries(abos).map(([name, abo]) => [name, abo.mock.calls.length]));
const alle = (abos, wert) => Object.fromEntries(Object.keys(abos).map((name) => [name, wert]));

const anna = { id: 'anna', vorname: 'Anna', role: 'edit' };
// Der Callback steht je nach Abo an anderer Stelle
const melde = (abo, stand) => act(async () => abo.mock.lastCall.find((arg) => typeof arg === 'function')(stand));

async function starte(currentUser) {
  const ergebnis = renderHook((props) => useAppDaten(props.currentUser), { initialProps: { currentUser } });
  await act(async () => {});
  return ergebnis;
}

describe('useAppDaten', () => {
  let beendet;

  beforeEach(() => {
    beendet = [];
    Object.entries({ ...FUER_ALLE, ...NUR_ADMIN, loadGuestRecipes }).forEach(([name, abo]) => abo.mockImplementation(() => () => beendet.push(name)));
    getUsers.mockResolvedValue([]);
  });

  test('jedes Abo beginnt einmal und bleibt, auch wenn Listen dazukommen oder sich das Profil ändert', async () => {
    const { rerender, unmount } = await starte(anna);
    expect(anzahl(FUER_ALLE)).toEqual(alle(FUER_ALLE, 1));

    await melde(subscribeToGroups, [{ id: 'g1', type: 'private', ownerId: 'anna' }]);
    await melde(subscribeToRecipes, [{ id: 'r1', groupId: 'g1' }]);
    rerender({ currentUser: { ...anna, defaultWebImportListId: 'g1' } });
    await act(async () => {});
    expect(anzahl(FUER_ALLE)).toEqual(alle(FUER_ALLE, 1));
    expect(beendet).toEqual([]);

    unmount();
    expect(beendet.toSorted()).toEqual(Object.keys(FUER_ALLE).toSorted());
  });

  test('Events und Gästeprofile aller lädt nur ein Admin, ebenso die öffentlichen Profile, die noch fehlen', async () => {
    getUsers.mockResolvedValue([{ id: 'ben' }]);
    await starte(anna);
    expect(anzahl(NUR_ADMIN)).toEqual(alle(NUR_ADMIN, 0));
    expect(ensurePublicProfiles).not.toHaveBeenCalled();

    await starte({ ...anna, role: 'admin' });
    expect(anzahl(NUR_ADMIN)).toEqual(alle(NUR_ADMIN, 1));
    expect(ensurePublicProfiles).toHaveBeenCalledWith([{ id: 'ben' }]);
  });

  test('Gäste bekommen ihre Rezepte vom Server und sehen alle davon', async () => {
    const { result } = await starte({ id: 'gast', isGuest: true, role: 'read' });
    expect(subscribeToRecipes).not.toHaveBeenCalled();
    await melde(loadGuestRecipes, [{ id: 'r1', groupId: 'fremd' }]);
    expect(result.current).toMatchObject({ recipes: [{ id: 'r1' }], recipesLoaded: true });
  });

  test('die Menüs gelten als geladen, sobald ihr erster Stand da ist, auch ein leerer', async () => {
    const { result } = await starte(anna);
    expect(result.current).toMatchObject({ menus: [], menusLoaded: false });
    await melde(subscribeToMenus, []);
    expect(result.current).toMatchObject({ menus: [], menusLoaded: true });
  });

  test('neue Listen filtern die geladenen Rezepte neu', async () => {
    const { result } = await starte(anna);
    await melde(subscribeToRecipes, [{ id: 'r1', authorId: 'ben', groupId: 'g1', groupType: 'private' }]);
    expect(result.current.recipes).toEqual([]);
    await melde(subscribeToGroups, [{ id: 'g1', type: 'private', ownerId: 'ben', memberIds: ['anna'] }]);
    expect(result.current.recipes.map(({ id }) => id)).toEqual(['r1']);
  });

  test('wer nur lesen darf, legt nichts an und bekommt keine Listen zum Hineinlegen', async () => {
    const listen = [{ id: 'g1', type: 'private', ownerId: 'anna', listKind: 'interactive' }, { id: 'g2', type: 'private', ownerId: 'ben' }];
    const { result } = await starte(anna);
    await melde(subscribeToGroups, listen);
    expect(result.current).toMatchObject({ darfAnlegen: true, privateLists: [{ id: 'g1' }], interactiveLists: [{ id: 'g1' }], assignableLists: [{ id: 'g1' }] });

    const { result: leser } = await starte({ ...anna, role: 'read' });
    await melde(subscribeToGroups, listen);
    expect(leser.current).toMatchObject({ darfAnlegen: false, privateLists: [{ id: 'g1' }], assignableLists: [] });
  });

  test('übernimmt alte Favoriten einmal, nicht bei jedem Stand der Rezepte', async () => {
    await starte(anna);
    await melde(subscribeToRecipes, []);
    expect(migrateGlobalFavorites).not.toHaveBeenCalled();
    await melde(subscribeToRecipes, [{ id: 'r1', authorId: 'anna' }]);
    await melde(subscribeToRecipes, [{ id: 'r1', authorId: 'anna' }, { id: 'r2', authorId: 'anna' }]);
    expect(migrateGlobalFavorites).toHaveBeenCalledTimes(1);
  });
});
