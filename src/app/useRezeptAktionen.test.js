import { act, renderHook } from '@testing-library/react';
import { aktuellerHinweis, schliesseHinweis } from '../utils/hinweis';
import { updateRecipe } from '../utils/recipeFirestore';
import { setzeFavorit } from '../utils/userFavorites';
import useRezeptAktionen from './useRezeptAktionen';

jest.mock('firebase/firestore', () => jest.requireActual('../../config/jest/leereDatenbank'));
jest.mock('../utils/recipeFirestore', () => ({ deleteRecipe: jest.fn(), updateRecipe: jest.fn() }));
jest.mock('../utils/groupFirestore', () => ({ addRecipeToGroup: jest.fn(), removeRecipeFromGroup: jest.fn() }));
jest.mock('../utils/pushNotifications', () => ({ notifyPrivateListMembers: jest.fn() }));
jest.mock('../utils/recipeCallsFirestore', () => ({ logRecipeCall: jest.fn() }));
jest.mock('../utils/userFavorites', () => ({ setzeFavorit: jest.fn() }));

const suppe = { id: 'suppe', title: 'Suppe' };
const kuchen = { id: 'kuchen', title: 'Kuchen', groupId: 'familie', publishedToPublic: true };
const zeichneRezepteNeu = jest.fn();
const starte = () => renderHook(() => useRezeptAktionen(
  { id: 'anna' }, { recipes: [suppe, kuchen], publicGroupId: 'alle', zeichneRezepteNeu }, { selectedMenu: null, oeffne: jest.fn(), setAtelierStand: jest.fn() },
)).result.current;
const tue = async (arbeite) => {
  let ergebnis;
  await act(async () => { ergebnis = await arbeite(); });
  return ergebnis;
};

afterEach(() => act(() => schliesseHinweis()));

test('speichert den Favoriten so, wie er werden soll, und frischt die Listen auf', async () => {
  const { schalteFavorit } = starte();
  expect(await tue(() => schalteFavorit('suppe', true))).toBe(true);
  expect(setzeFavorit).toHaveBeenLastCalledWith('anna', 'suppe', true);
  expect(await tue(() => schalteFavorit('suppe', false))).toBe(true);
  expect(setzeFavorit).toHaveBeenLastCalledWith('anna', 'suppe', false);
  expect(zeichneRezepteNeu).toHaveBeenCalledTimes(2);
  expect(aktuellerHinweis()).toBeNull();
});

test('scheitern Favorit oder Veröffentlichen, sagt das ein Hinweis, und der Aufrufer erfährt es', async () => {
  jest.spyOn(console, 'error').mockImplementation(() => {});
  const { schalteFavorit, veroeffentliche } = starte();
  setzeFavorit.mockRejectedValueOnce(new Error('kein Netz'));
  expect(await tue(() => schalteFavorit('suppe', true))).toBe(false);
  expect(aktuellerHinweis().text).toMatch(/Favoriten/);
  expect(zeichneRezepteNeu).not.toHaveBeenCalled();

  updateRecipe.mockRejectedValueOnce(new Error('kein Netz'));
  expect(await tue(() => veroeffentliche('suppe'))).toBe(false);
  expect(aktuellerHinweis().text).toMatch(/Veröffentlichen/);
});

test('aus einer privaten Liste heraus wird ein Rezept veröffentlicht; war es das schon, wechselt es nur die Liste', async () => {
  const { macheOeffentlich } = starte();
  expect(await tue(() => macheOeffentlich('suppe'))).toBe(true);
  const [, felder] = updateRecipe.mock.lastCall;
  expect(felder).toMatchObject({ groupId: 'alle', publishedToPublic: true });
  expect(felder).toHaveProperty('publishedAt');

  // Ein neues publishedAt machte aus ihm wieder ein neues Rezept (isNewRecipe)
  expect(await tue(() => macheOeffentlich('kuchen'))).toBe(true);
  expect(updateRecipe).toHaveBeenLastCalledWith('kuchen', { groupId: 'alle' });
});
