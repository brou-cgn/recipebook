import { act, renderHook } from '@testing-library/react';
import useBildschirmWach, { istWach } from './useBildschirmWach';

let gewaehrt;

const request = jest.fn();
beforeEach(() => {
  gewaehrt = [];
  request.mockImplementation(async () => {
    const sperre = { release: jest.fn().mockResolvedValue() };
    gewaehrt.push(sperre);
    return sperre;
  });
  navigator.wakeLock = { request };
});
afterEach(() => { delete navigator.wakeLock; });

const starte = async (aktiv) => {
  const ergebnis = renderHook((gilt) => useBildschirmWach(gilt), { initialProps: aktiv });
  await act(async () => {});
  return ergebnis;
};

test('hält den Bildschirm wach, solange es gilt, und gibt ihn danach frei', async () => {
  const { rerender } = await starte(false);
  expect(request).not.toHaveBeenCalled();
  await act(async () => rerender(true));
  expect(request).toHaveBeenCalledWith('screen');
  expect(gewaehrt[0].release).not.toHaveBeenCalled();
  await act(async () => rerender(false));
  expect(gewaehrt[0].release).toHaveBeenCalledTimes(1);
});

test('gibt eine Sperre gleich wieder frei, die erst nach dem Ende kommt', async () => {
  let gewaehre;
  const sperre = { release: jest.fn().mockResolvedValue() };
  request.mockImplementation(() => new Promise((resolve) => { gewaehre = () => resolve(sperre); }));
  const { unmount } = await starte(true);
  unmount();
  await act(async () => gewaehre());
  expect(sperre.release).toHaveBeenCalledTimes(1);
});

test('holt sie neu, wenn die Seite wieder zu sehen ist, und hält dabei nur eine', async () => {
  const { unmount } = await starte(true);
  await act(async () => { document.dispatchEvent(new Event('visibilitychange')); });
  expect(gewaehrt).toHaveLength(2);
  expect(gewaehrt[0].release).toHaveBeenCalledTimes(1);
  unmount();
  expect(gewaehrt[1].release).toHaveBeenCalledTimes(1);
  await act(async () => { document.dispatchEvent(new Event('visibilitychange')); });
  expect(gewaehrt).toHaveLength(2);
});

test('verweigert der Browser sie oder kennt er sie nicht, bleibt es dabei', async () => {
  request.mockRejectedValue(new Error('NotAllowedError'));
  const { unmount } = await starte(true);
  unmount();
  delete navigator.wakeLock;
  (await starte(true)).unmount();
  expect(request).toHaveBeenCalledTimes(1);
});

test('sagt, ob gerade jemand kocht, auch ohne Unterstützung im Browser', async () => {
  delete navigator.wakeLock;
  expect(istWach()).toBe(false);
  const kochmodus = await starte(true);
  const timer = await starte(true);
  kochmodus.unmount();
  expect(istWach()).toBe(true);
  timer.unmount();
  expect(istWach()).toBe(false);
});
