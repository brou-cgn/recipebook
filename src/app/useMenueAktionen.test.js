import { act, renderHook } from '@testing-library/react';
import { aktuellerHinweis, schliesseHinweis } from '../utils/hinweis';
import { setzeMenueFavorit } from '../utils/menuFavorites';
import { updateMenu } from '../utils/menuFirestore';
import useMenueAktionen from './useMenueAktionen';

jest.mock('../utils/menuFirestore', () => ({
  addMenu: jest.fn(), deleteMenu: jest.fn(), updateMenu: jest.fn(), updateMenuPortionCount: jest.fn(),
}));
jest.mock('../utils/menuFavorites', () => ({ setzeMenueFavorit: jest.fn() }));
jest.mock('../utils/userManagement', () => ({
  canEditMenu: (user, menu) => menu?.authorId === user.id,
  canDeleteMenu: (user, menu) => menu?.authorId === user.id,
}));

const menus = [{ id: 'eigenes', authorId: 'anna', privat: true }, { id: 'fremdes', authorId: 'ben', privat: true }];
const zeichneMenuesNeu = jest.fn();
const starte = () => renderHook(() => useMenueAktionen(
  { id: 'anna' }, { menus, zeichneMenuesNeu }, { selectedMenu: null, menueFormular: null, oeffne: jest.fn(), wechsle: jest.fn() },
)).result.current;
const tue = async (arbeite) => {
  let ergebnis;
  await act(async () => { ergebnis = await arbeite(); });
  return ergebnis;
};

beforeEach(() => jest.spyOn(console, 'error').mockImplementation(() => {}));
afterEach(() => act(() => schliesseHinweis()));

test('speichert den Favoriten so, wie er werden soll; scheitert es, sagt das ein Hinweis', async () => {
  const { schalteFavorit } = starte();
  expect(await tue(() => schalteFavorit('fremdes', true))).toBe(true);
  expect(setzeMenueFavorit).toHaveBeenLastCalledWith('anna', 'fremdes', true);
  expect(zeichneMenuesNeu).toHaveBeenCalledTimes(1);

  setzeMenueFavorit.mockRejectedValueOnce(new Error('kein Netz'));
  expect(await tue(() => schalteFavorit('fremdes', false))).toBe(false);
  expect(zeichneMenuesNeu).toHaveBeenCalledTimes(1);
  expect(aktuellerHinweis().text).toMatch(/Favoriten/);
});

test('veröffentlicht nur eigene Menüs und sagt, ob es geklappt hat', async () => {
  const { veroeffentliche } = starte();
  expect(await tue(() => veroeffentliche('eigenes'))).toBe(true);
  expect(updateMenu).toHaveBeenCalledWith('eigenes', { privat: false });

  updateMenu.mockRejectedValueOnce(new Error('kein Netz'));
  expect(await tue(() => veroeffentliche('eigenes'))).toBe(false);
  expect(aktuellerHinweis().text).toMatch(/Veröffentlichen/);

  updateMenu.mockClear();
  expect(await tue(() => veroeffentliche('fremdes'))).toBe(false);
  expect(updateMenu).not.toHaveBeenCalled();
  expect(aktuellerHinweis().text).toMatch(/Berechtigung/);
});
