import { StrictMode } from 'react';
import { renderHook } from '@testing-library/react';
import { deleteRecipeImage } from '../utils/storageUtils';
import { useUngespeicherteFotos } from './useUngespeicherteFotos';

jest.mock('../utils/storageUtils', () => ({ deleteRecipeImage: jest.fn() }));

const geloescht = () => deleteRecipeImage.mock.calls.map(([adresse]) => adresse);

beforeEach(() => jest.clearAllMocks());

test('gerade hochgeladenes Foto entfernen: löscht es samt Vorschaubild, aber nur einmal', () => {
  const { result, unmount } = renderHook(() => useUngespeicherteFotos());
  result.current.merke('neu', 'neu-klein');
  result.current.verwerfe('neu');
  unmount();
  expect(geloescht()).toEqual(['neu', 'neu-klein']);
});

test('ein gespeichertes Foto entfernen löscht nichts', () => {
  const { result, unmount } = renderHook(() => useUngespeicherteFotos());
  result.current.verwerfe('gespeichert');
  unmount();
  expect(deleteRecipeImage).not.toHaveBeenCalled();
});

test('abgebrochen: alle hochgeladenen Fotos gehen, auch ohne Vorschaubild', () => {
  const { result, unmount } = renderHook(() => useUngespeicherteFotos());
  result.current.merke('eins', 'eins-klein');
  result.current.merke('zwei', null);
  expect(deleteRecipeImage).not.toHaveBeenCalled();
  unmount();
  expect(geloescht()).toEqual(['eins', 'eins-klein', 'zwei']);
});

test('gespeichert: die Fotos gehören dem Rezept und bleiben', () => {
  const { result, unmount } = renderHook(() => useUngespeicherteFotos());
  result.current.merke('eins', 'eins-klein');
  result.current.uebergib();
  unmount();
  expect(deleteRecipeImage).not.toHaveBeenCalled();
});

test('Hochladen erst nach dem Abbrechen fertig: das Foto geht sofort wieder', () => {
  const { result, unmount } = renderHook(() => useUngespeicherteFotos());
  const { merke } = result.current;
  unmount();
  merke('spaet', 'spaet-klein');
  expect(geloescht()).toEqual(['spaet', 'spaet-klein']);
});

test('StrictMode hängt Effekte doppelt ein: neue Fotos bleiben trotzdem', () => {
  const { result } = renderHook(() => useUngespeicherteFotos(), { wrapper: StrictMode });
  result.current.merke('neu', null);
  expect(deleteRecipeImage).not.toHaveBeenCalled();
});
