import { renderHook } from '@testing-library/react';
import useGemerktePortionen from './useGemerktePortionen';
import { ladeEinkaufsliste } from '../utils/einkaufslistenFirestore';
import { portionenZumMerken } from '../utils/einkaufPortionen';

jest.mock('../utils/einkaufslistenFirestore', () => ({ ladeEinkaufsliste: jest.fn() }));

const VORGABE = { reh: 4 };
const GEMERKT = portionenZumMerken(VORGABE, { reh: 6 });
const starte = (props = {}) => renderHook((p) => useGemerktePortionen(p), {
  initialProps: { uid: 'user-1', listeId: 'rezept_reh', ...props },
});
const antworte = (stand, aufruf = 0) => ladeEinkaufsliste.mock.calls[aufruf][2](stand);

test('ohne Person geht die Liste sofort mit der Vorgabe auf', () => {
  const oeffne = jest.fn();
  starte({ uid: null }).result.current(VORGABE, null, oeffne);
  expect(oeffne).toHaveBeenCalledWith(null);
  expect(ladeEinkaufsliste).not.toHaveBeenCalled();
});

test('ein zweiter Tipp während des Ladens öffnet nichts doppelt, danach geht es wieder', () => {
  const oeffne = jest.fn();
  const { result } = starte();
  result.current(VORGABE, null, oeffne);
  result.current(VORGABE, null, oeffne);
  expect(ladeEinkaufsliste).toHaveBeenCalledTimes(1);
  antworte(GEMERKT);
  expect(oeffne.mock.calls).toEqual([[{ reh: 6 }]]);
  result.current(VORGABE, null, oeffne);
  expect(ladeEinkaufsliste).toHaveBeenCalledTimes(2);
});

test('zeigt die Ansicht inzwischen ein anderes Rezept oder ist sie zu, geht nichts auf', () => {
  const oeffne = jest.fn();
  const { result, rerender, unmount } = starte();
  result.current(VORGABE, null, oeffne);
  rerender({ uid: 'user-1', listeId: 'rezept_rotkohl' });
  antworte(GEMERKT);
  result.current(VORGABE, null, oeffne);
  unmount();
  antworte(GEMERKT, 1);
  expect(oeffne).not.toHaveBeenCalled();
});
