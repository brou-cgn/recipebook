import { act, renderHook } from '@testing-library/react';
import useStartlinks from './useStartlinks';
import { takePendingReviewImport } from '../utils/pushTapHandoff';

jest.mock('../utils/pushTapHandoff', () => ({
  appendPushLog: jest.fn(),
  takePendingReviewImport: jest.fn(),
}));

const oeffne = (adresse) => {
  window.history.pushState({}, '', adresse);
  return renderHook(() => useStartlinks()).result;
};
const adresse = () => window.location.pathname + window.location.search + window.location.hash;

describe('useStartlinks', () => {
  beforeEach(() => {
    sessionStorage.clear();
    takePendingReviewImport.mockResolvedValue(null);
  });
  afterEach(() => window.history.pushState({}, '', '/'));

  test('nimmt die Direktlinks aus der Adresse und lässt alles andere stehen', async () => {
    const result = oeffne('/?webimport=https%3A%2F%2Fexample.com%2Fr%3Fa%3D1&webimportAuthor=u7&eventReminder=e1&followNetwork=1&share-target&x=1#stelle');
    expect(result.current.links).toMatchObject({
      webimport: { url: 'https://example.com/r?a=1', autorId: 'u7' },
      eventErinnerung: 'e1',
      importPruefung: null,
      netzwerk: true,
      geteilteInhalte: true,
      wichtelSeite: false,
    });
    expect(adresse()).toBe('/?x=1#stelle');
    await act(async () => {});
  });

  test('ohne Direktlinks bleibt die Adresse, wie sie ist', async () => {
    oeffne('/?a=b%20c');
    expect(adresse()).toBe('/?a=b%20c');
    await act(async () => {});
  });

  test('was erst nach der Anmeldung geht, übersteht ein Neuladen, bis es erledigt ist', async () => {
    oeffne('/?webimport=https%3A%2F%2Fexample.com&eventReminder=e1&reviewImport=i1');
    const result = oeffne('/');
    expect(result.current.links).toMatchObject({
      webimport: { url: 'https://example.com', autorId: '' }, eventErinnerung: 'e1', importPruefung: 'i1',
    });

    ['webimport', 'eventErinnerung', 'importPruefung'].forEach((name) => act(() => result.current.erledige(name)));
    expect(result.current.links).toMatchObject({ webimport: null, eventErinnerung: null, importPruefung: null });
    expect(oeffne('/').current.links).toMatchObject({ webimport: null, eventErinnerung: null, importPruefung: null });
    await act(async () => {});
  });

  test('ein neuer Webimport ohne Autor übernimmt nicht den Autor des vorigen', async () => {
    oeffne('/?webimport=https%3A%2F%2Fexample.com%2Falt&webimportAuthor=u7');
    expect(oeffne('/?webimport=https%3A%2F%2Fexample.com%2Fneu').current.links.webimport).toEqual({ url: 'https://example.com/neu', autorId: '' });
    await act(async () => {});
  });

  test('/wichteln bleibt in der Adresse, bis die Seite offen ist', async () => {
    const result = oeffne('/wichteln?x=1');
    expect(result.current.links.wichtelSeite).toBe(true);
    expect(adresse()).toBe('/wichteln?x=1');
    act(() => result.current.erledige('wichtelSeite'));
    expect(result.current.links.wichtelSeite).toBeNull();
    expect(adresse()).toBe('/?x=1');
    await act(async () => {});
  });

  test('bei laufender App: Tipps auf Push-Nachrichten kommen vom Service-Worker', async () => {
    const serviceWorker = new EventTarget();
    Object.defineProperty(navigator, 'serviceWorker', { configurable: true, value: serviceWorker });
    const melde = (data) => act(async () => { serviceWorker.dispatchEvent(new MessageEvent('message', { data })); });
    const result = oeffne('/');

    await melde({ type: 'REVIEW_IMPORT', recipeId: 'i2' });
    expect(result.current.links.importPruefung).toBe('i2');
    await melde({ type: 'REVIEW_IMPORT' });
    expect(result.current.links.importPruefung).toBe('1');
    await melde({ type: 'OPEN_NETWORK' });
    expect(result.current.links.netzwerk).toBe(true);
    delete navigator.serviceWorker;
  });
});
