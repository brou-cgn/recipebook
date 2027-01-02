import { act, renderHook } from '@testing-library/react';
import { addRecipe } from '../utils/recipeFirestore';
import { notifyPrivateListMembers } from '../utils/pushNotifications';
import useRezeptformular, { zurPruefung } from './useRezeptformular';

jest.mock('firebase/firestore', () => jest.requireActual('../../config/jest/leereDatenbank'));
jest.mock('../utils/recipeFirestore', () => ({
  ...jest.requireActual('../utils/recipeFirestore'), addRecipe: jest.fn(), enableRecipeSharing: jest.fn(),
}));
jest.mock('../utils/pushNotifications', () => ({ notifyPrivateListMembers: jest.fn() }));

const GRUPPEN = [{ id: 'alle', type: 'public' }, { id: 'familie', type: 'private' }, { id: 'buero', type: 'private' }];

/** @param {string|null} groupId - Liste, aus der heraus das Rezept angelegt wird @param {object} gewaehlt - was das Formular dazu sagt */
const speichereNeues = async (groupId, gewaehlt) => {
  addRecipe.mockResolvedValue({ id: 'neu' });
  const nav = { rezeptFormular: { ...zurPruefung(null), groupId }, oeffne: jest.fn() };
  const { result } = renderHook(() => useRezeptformular(
    { id: 'anna' }, { recipes: [], groups: GRUPPEN, publicGroupId: 'alle' }, nav, { links: {}, erledige: jest.fn() },
    { merkeGeprueft: jest.fn(), vergissEingaben: jest.fn() },
  ));
  await act(() => result.current.speichere({ title: 'Suppe', ...gewaehlt }));
  return addRecipe.mock.lastCall[0];
};

const FUER_ALLE = { title: 'Suppe', groupId: 'alle', groupType: 'public', publishedToPublic: true };

describe('wohin ein neues Rezept kommt', () => {
  test('ohne Wahl in die Liste, aus der heraus es angelegt wird, sonst für alle ins Kochbuch', async () => {
    expect(await speichereNeues('familie')).toEqual({ title: 'Suppe', groupId: 'familie', groupType: 'private' });
    expect(notifyPrivateListMembers).toHaveBeenLastCalledWith('familie', 'neu', 'anna', 'created');
    expect(await speichereNeues(null)).toEqual(FUER_ALLE);
  });

  test('die Wahl im Formular geht vor, auch „Keine (öffentlich)“', async () => {
    expect(await speichereNeues('familie', { selectedGroupId: 'buero' })).toMatchObject({ groupId: 'buero', groupType: 'private' });
    expect(await speichereNeues('familie', { selectedGroupId: '' })).toEqual(FUER_ALLE);
    // Die Mitglieder der Liste geht es dann nichts an
    expect(notifyPrivateListMembers).toHaveBeenCalledTimes(1);
  });
});
