import { act, renderHook } from '@testing-library/react';
import { aktuellerHinweis, schliesseHinweis } from '../../utils/hinweis';
import { enableRecipeSharing } from '../../utils/recipeFirestore';
import useTeilen from './useTeilen';

jest.mock('../../utils/recipeFirestore', () => ({ enableRecipeSharing: jest.fn() }));

const LINK = 'https://test-project.web.app/share/abc';
const aendere = jest.fn();
const writeText = jest.fn();
const starte = (recipe) => {
  const { result } = renderHook(() => useTeilen({ recipe: { id: 'suppe', title: 'Suppe', ...recipe }, aendere }));
  return { teilen: () => result.current, tue: (was) => act(async () => { await was(result.current); }) };
};

beforeEach(() => {
  writeText.mockResolvedValue();
  Object.defineProperty(navigator, 'clipboard', { configurable: true, value: { writeText } });
});
afterEach(() => {
  delete navigator.share;
  delete navigator.clipboard;
  jest.useRealTimers();
  act(() => schliesseHinweis());
});

test('legt den Link an; scheitert das, sagt ein Hinweis es', async () => {
  jest.spyOn(console, 'error').mockImplementation(() => {});
  enableRecipeSharing.mockRejectedValueOnce(new Error('offline')).mockResolvedValueOnce('abc');
  const { teilen, tue } = starte();
  await tue((t) => t.teile());
  expect(aendere).not.toHaveBeenCalled();
  expect(aktuellerHinweis()).not.toBeNull();
  await tue((t) => t.teile());
  expect(aendere).toHaveBeenCalledWith('suppe', { shareId: 'abc' });
  expect(teilen().legtAn).toBe(false);
});

test('gibt ihn über das Teilen-Menü des Geräts weiter; wer es abbricht, hat nichts kopiert', async () => {
  navigator.share = jest.fn().mockResolvedValueOnce().mockRejectedValueOnce(Object.assign(new Error(), { name: 'AbortError' }));
  const { teilen, tue } = starte({ shareId: 'abc' });
  await tue((t) => t.gibLinkWeiter());
  expect(navigator.share).toHaveBeenCalledWith({ url: LINK, title: 'Suppe' });
  await tue((t) => t.gibLinkWeiter());
  expect(writeText).not.toHaveBeenCalled();
  expect(teilen().kopiert).toBe(false);
});

test('ohne Teilen-Menü oder wenn es nicht aufgeht, kopiert er ihn und zeigt das zwei Sekunden', async () => {
  jest.useFakeTimers();
  navigator.share = jest.fn().mockRejectedValue(new Error('nicht erlaubt'));
  const { teilen, tue } = starte({ shareId: 'abc' });
  await tue((t) => t.gibLinkWeiter());
  expect(writeText).toHaveBeenCalledWith(LINK);
  expect(teilen().kopiert).toBe(true);
  act(() => jest.advanceTimersByTime(2000));
  expect(teilen().kopiert).toBe(false);
});

test('ohne Clipboard-API kopiert er über ein Eingabefeld', async () => {
  delete navigator.clipboard;
  let kopiert = null;
  document.execCommand = () => { kopiert = document.querySelector('input').value; };
  const { teilen, tue } = starte({ shareId: 'abc' });
  await tue((t) => t.gibLinkWeiter());
  delete document.execCommand;
  expect(kopiert).toBe(LINK);
  expect(teilen().kopiert).toBe(true);
  expect(document.querySelector('input')).toBeNull();
});
