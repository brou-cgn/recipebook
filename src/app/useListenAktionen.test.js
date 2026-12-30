import { act, renderHook } from '@testing-library/react';
import { addGroup } from '../utils/groupFirestore';
import { updateUserProfile } from '../utils/userManagement';
import useListenAktionen from './useListenAktionen';

jest.mock('../utils/groupFirestore', () => ({
  addGroup: jest.fn(), deleteGroup: jest.fn(), removeGroupMember: jest.fn(), updateGroup: jest.fn(),
}));
jest.mock('../utils/userManagement', () => ({ updateUserProfile: jest.fn() }));
jest.mock('../utils/customLists', () => ({
  getInspirationListSettings: async () => ({
    inspirationListName: 'Inspirationen', inspirationListDescription: '', inspirationTargetListName: 'Für jeden Tag', inspirationTargetListDescription: '',
  }),
}));

const anna = { id: 'anna', vorname: 'Anna', nachname: 'Test' };
const aendereNutzer = jest.fn();
const legeAn = async (auswahl, privateLists) => {
  const { result } = renderHook(() => useListenAktionen(
    { ...anna, ...auswahl }, aendereNutzer, { groups: privateLists, privateLists, setGroups: jest.fn() }, { oeffne: jest.fn() },
  ));
  await act(async () => { await result.current.legeInspirationAn(); });
};

beforeEach(() => {
  addGroup.mockImplementation(async (liste) => ({ id: liste.listKind === 'interactive' ? 'neueInspiration' : 'neueKlassiker', ...liste }));
  updateUserProfile.mockResolvedValue({ success: true });
});

test.each([
  ['noch nichts ausgewählt', {}],
  ['die ausgewählte Liste gelöscht', { defaultEverydayClassicsListId: 'geloescht' }],
])('Ist %s, richtet „Inspirationssammlung anlegen“ auch die Alltagsklassiker ein', async (_name, auswahl) => {
  await legeAn(auswahl, [{ id: 'familie' }]);
  expect(addGroup).toHaveBeenCalledWith(expect.objectContaining({ name: 'Inspirationen', targetListId: 'neueKlassiker' }), 'anna');
  const felder = { defaultWebImportListId: 'neueInspiration', defaultEverydayClassicsListId: 'neueKlassiker' };
  expect(updateUserProfile).toHaveBeenCalledWith('anna', { ...anna, ...felder });
  expect(aendereNutzer).toHaveBeenCalledWith(felder);
});

test('schon ausgewählte Alltagsklassiker bleiben', async () => {
  await legeAn({ defaultEverydayClassicsListId: 'familie' }, [{ id: 'familie' }]);
  expect(updateUserProfile).toHaveBeenCalledWith('anna', { ...anna, defaultWebImportListId: 'neueInspiration', defaultEverydayClassicsListId: 'familie' });
  expect(aendereNutzer).toHaveBeenCalledWith({ defaultWebImportListId: 'neueInspiration' });
});
