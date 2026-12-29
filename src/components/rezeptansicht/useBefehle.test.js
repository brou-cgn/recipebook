import React from 'react';
import { act, fireEvent, render, screen } from '@testing-library/react';
import { aktuellerHinweis, schliesseHinweis } from '../../utils/hinweis';
import { resetRecipeThumbnail, updateRecipe } from '../../utils/recipeFirestore';
import useBefehle from './useBefehle';

jest.mock('../../utils/recipeFirestore', () => ({ resetRecipeThumbnail: jest.fn(), updateRecipe: jest.fn() }));
jest.mock('../../hooks/useFavoritenIds', () => () => ({ ids: ['suppe'], geladen: true }));

const suppe = { id: 'suppe', title: 'Suppe', ingredients: ['1 l Wasser'], steps: [] };
const aendere = jest.fn();
let befehle;

function Ansicht({ recipe = suppe, ...props }) {
  befehle = useBefehle({ stand: { recipe, aendere }, titel: recipe.title, currentUser: { id: 'anna' }, ...props });
  return befehle.rueckfrage;
}
const tue = (was) => act(async () => { was(befehle); });
const antworte = (name) => act(async () => { fireEvent.click(screen.getByRole('button', { name })); });

afterEach(() => act(() => schliesseHinweis()));

test('löscht ein Rezept mit Inhalt nur nach einer Rückfrage, eines nur mit Titel sofort', async () => {
  const onDelete = jest.fn();
  const { rerender } = render(<Ansicht onDelete={onDelete} />);
  await tue((b) => b.loesche());
  await antworte('Abbrechen');
  expect(onDelete).not.toHaveBeenCalled();
  await tue((b) => b.loesche());
  await antworte('Löschen');
  expect(onDelete).toHaveBeenCalledWith('suppe');

  rerender(<Ansicht onDelete={onDelete} recipe={{ id: 'leer', title: 'Neu', ingredients: [], steps: [] }} />);
  await tue((b) => b.loesche());
  expect(onDelete).toHaveBeenLastCalledWith('leer');
});

test('veröffentlicht nach einer Rückfrage und sperrt den Knopf, bis es fertig ist', async () => {
  let fertig;
  const onPublish = jest.fn(() => new Promise((resolve) => { fertig = resolve; }));
  render(<Ansicht onPublish={onPublish} />);
  await tue((b) => b.veroeffentliche());
  expect(onPublish).not.toHaveBeenCalled();
  await antworte('Veröffentlichen');
  expect(onPublish).toHaveBeenCalledWith('suppe');
  expect(befehle.veroeffentlicht).toBe(true);
  expect(aendere).not.toHaveBeenCalled();
  await act(async () => fertig(true));
  expect(aendere).toHaveBeenCalledWith('suppe', { publishedToPublic: true });
  expect(befehle.veroeffentlicht).toBe(false);
});

test('scheitert das Veröffentlichen, bleibt das Rezept unveröffentlicht und der Knopf frei', async () => {
  render(<Ansicht onPublish={async () => false} />);
  await tue((b) => b.veroeffentliche());
  await antworte('Veröffentlichen');
  expect(aendere).not.toHaveBeenCalled();
  expect(befehle.veroeffentlicht).toBe(false);
});

describe('Favorit', () => {
  test('schaltet um, sobald es gespeichert ist, und zurück', async () => {
    const onToggleFavorite = jest.fn().mockResolvedValue(true);
    render(<Ansicht onToggleFavorite={onToggleFavorite} />);
    expect(befehle.istFavorit('suppe')).toBe(true);
    await tue((b) => b.schalteFavorit());
    expect(onToggleFavorite).toHaveBeenLastCalledWith('suppe', false);
    expect(befehle.istFavorit('suppe')).toBe(false);
    await tue((b) => b.schalteFavorit());
    expect(onToggleFavorite).toHaveBeenLastCalledWith('suppe', true);
    expect(befehle.istFavorit('suppe')).toBe(true);
    expect(befehle.istFavorit('fond')).toBe(false);
  });

  test('scheitert das Speichern, bleibt das Herz, wie es ist', async () => {
    render(<Ansicht onToggleFavorite={async () => false} />);
    await tue((b) => b.schalteFavorit());
    expect(befehle.istFavorit('suppe')).toBe(true);
  });

  test('ein eben angelegter Freigabe-Link bleibt dabei stehen, auch wenn die App ihn noch nicht kennt', async () => {
    render(<Ansicht recipe={{ ...suppe, shareId: 'abc' }} onToggleFavorite={async () => true} />);
    await tue((b) => b.schalteFavorit());
    expect(aendere).toHaveBeenCalledWith('suppe', { shareId: 'abc' });
  });
});

test('Entwurf und Vorschaubild ändern das Rezept erst, wenn es gespeichert ist; scheitert es, sagt ein Hinweis das', async () => {
  jest.spyOn(console, 'error').mockImplementation(() => {});
  render(<Ansicht recipe={{ ...suppe, isPrivate: true }} />);
  updateRecipe.mockRejectedValueOnce(new Error('offline'));
  await tue((b) => b.schalteEntwurf());
  expect(aendere).not.toHaveBeenCalled();
  expect(aktuellerHinweis()).not.toBeNull();
  await tue((b) => b.schalteEntwurf());
  expect(updateRecipe).toHaveBeenLastCalledWith('suppe', { isPrivate: false });
  expect(aendere).toHaveBeenLastCalledWith('suppe', { isPrivate: false });

  act(() => schliesseHinweis());
  resetRecipeThumbnail.mockRejectedValueOnce(new Error('offline'));
  await tue((b) => b.setzeVorschaubildZurueck());
  await antworte('Thumbnail zurücksetzen');
  expect(aktuellerHinweis()).not.toBeNull();
  expect(befehle.setztZurueck).toBe(false);
});
