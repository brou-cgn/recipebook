import { act, renderHook } from '@testing-library/react';
import { deleteMenu } from '../utils/menuFirestore';
import { deleteMenuGridImage } from '../utils/storageUtils';
import useMenueAktionen from './useMenueAktionen';

jest.mock('firebase/firestore', () => jest.requireActual('../../config/jest/leereDatenbank'));
jest.mock('../utils/menuFirestore', () => ({ deleteMenu: jest.fn() }));
jest.mock('../utils/storageUtils', () => ({ deleteMenuGridImage: jest.fn() }));

const ICH = { id: 'ich', role: 'edit' };
const MENUE = { id: 'm1', authorId: 'ich', privat: true, gridImage: 'https://bilder.example/hell.jpg', gridImageDark: 'https://bilder.example/dunkel.jpg' };

const loesche = async (menu) => {
  const { result } = renderHook(() => useMenueAktionen(ICH, { menus: [menu] }, { oeffne: () => {} }));
  await act(() => result.current.loesche(menu.id));
};

describe('Menü löschen', () => {
  test('nimmt seine Rasterbilder mit, sobald es gelöscht ist', async () => {
    deleteMenu.mockImplementation(async () => {
      expect(deleteMenuGridImage).not.toHaveBeenCalled();
    });
    await loesche(MENUE);
    expect(deleteMenu).toHaveBeenCalledWith('m1');
    expect(deleteMenuGridImage.mock.calls).toEqual([[MENUE.gridImage], [MENUE.gridImageDark]]);
  });

  test('scheitert es, bleiben die Bilder', async () => {
    erwarteMeldung('fehlerMenueLoeschen');
    deleteMenu.mockRejectedValue(new Error('offline'));
    await loesche(MENUE);
    expect(deleteMenuGridImage).not.toHaveBeenCalled();
  });
});
