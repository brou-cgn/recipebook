import { act, fireEvent, screen } from '@testing-library/react';
import Einfuehrung from './Einfuehrung';
import { renderWithProviders } from '../../test-utils';
import { getEinfuehrungTexte } from '../../utils/einfuehrungSaetze';

jest.mock('../../utils/einfuehrungSaetze', () => ({ getEinfuehrungTexte: jest.fn() }));
// Die Küche hat hier neben ihrer eigenen Folge drei weitere (regeln.md R8): eine zu einer neuen Funktion, eine, deren Funktion
// nur mancher Rolle gehört, und eine mit Bildschirmfotos (R11)
jest.mock('./kueche', () => {
  const knopf = (name) => () => global.document.querySelector(`[data-probe="${name}"]`);
  const foto = (src) => ({ src, breite: 100, hoehe: 200, alt: 'weiter', stelle: { x: 10, y: 150, w: 80, h: 20 } });
  return {
    __esModule: true,
    default: {
      bereich: 'kueche',
      schritte: [{ text: 'kuecheKarussell', ziel: knopf('alt'), ereignis: 'click' }],
      folgen: {
        'kueche-neu': [{ text: 'kuecheLeiste', ziel: knopf('neu'), ereignis: 'click' }],
        'kueche-fuer-manche': [{ text: 'kuecheLeiste', wenn: ({ currentUser }) => Boolean(currentUser.hatFunktion), ziel: knopf('neu') }],
        'kueche-fotos': [{ text: 'kuecheKarussell', bild: foto('/eins.webp') }, { text: 'kuecheLeiste', bild: foto('/zwei.webp') }],
      },
    },
  };
});

beforeEach(() => {
  jest.useFakeTimers();
  // jsdom kennt keine Maße: Ohne sie stünde für die Einführung nichts auf der Seite
  jest.spyOn(Element.prototype, 'getClientRects').mockReturnValue([{}]);
  getEinfuehrungTexte.mockResolvedValue({});
});

afterEach(() => {
  jest.useRealTimers();
  jest.restoreAllMocks();
});

// Ohne Sortier-Karussell und ohne eigene Liste bleiben Suche und Filter
const oeffne = async (onEnde = jest.fn(), oeffneSuche = jest.fn()) => {
  renderWithProviders(
    <>
      <button data-einfuehrung="suche" aria-label="Suche" onClick={oeffneSuche} />
      <Einfuehrung folge="kochbuch" currentUser={{ sortCarousel: false }} listen={[]} onEnde={onEnde} />
    </>
  );
  // Erst die eigenen Sätze aus den Einstellungen, dann der erste Schritt
  await act(async () => {});
  act(() => { jest.advanceTimersByTime(50); });
  return screen.getByRole('dialog', { name: 'Einführung' });
};

test('führt durch das Kochbuch: nur die Schritte, die es für die Rolle gibt', async () => {
  const onEnde = jest.fn();
  const oeffneSuche = jest.fn();
  const karte = await oeffne(onEnde, oeffneSuche);

  expect(karte).toHaveTextContent('Schritt 1 von 2');
  expect(karte).toHaveTextContent('Tippe auf das Such-Symbol, um zu suchen und zu filtern.');
  fireEvent.click(screen.getByRole('button', { name: 'Suche' }));
  expect(oeffneSuche).toHaveBeenCalledTimes(1);
  expect(onEnde).not.toHaveBeenCalled();
});

test('steht in den Einstellungen ein eigener Satz, zeigt der Schritt ihn statt der Vorgabe', async () => {
  getEinfuehrungTexte.mockResolvedValue({ kochbuchSuche: { de: 'Hier findest du jedes Rezept.' } });
  const karte = await oeffne();

  expect(karte).toHaveTextContent('Hier findest du jedes Rezept.');
  expect(karte).not.toHaveTextContent('Such-Symbol');
});

test('beginnt erst, wenn die eigenen Sätze geladen sind: Vorher steht nichts da, auch nicht die Vorgabe', async () => {
  let liefere;
  getEinfuehrungTexte.mockReturnValue(new Promise((fertig) => { liefere = fertig; }));
  renderWithProviders(
    <>
      <button data-einfuehrung="suche" aria-label="Suche" />
      <Einfuehrung folge="kochbuch" currentUser={{ sortCarousel: false }} listen={[]} onEnde={jest.fn()} />
    </>
  );
  await act(async () => {});
  act(() => { jest.advanceTimersByTime(500); });
  expect(screen.queryByRole('dialog', { name: 'Einführung' })).not.toBeInTheDocument();

  await act(async () => { liefere({}); });
  act(() => { jest.advanceTimersByTime(50); });
  expect(screen.getByRole('dialog', { name: 'Einführung' })).toHaveTextContent('Such-Symbol');
});

describe('eine Seite mit mehreren Folgen (regeln.md R8)', () => {
  const kueche = (folge, onEnde, currentUser = {}) => (
    <>
      <button data-probe="alt" aria-label="Alt" />
      <button data-probe="neu" aria-label="Neu" />
      <Einfuehrung folge={folge} currentUser={currentUser} listen={[]} onEnde={onEnde} />
    </>
  );
  const karte = () => screen.getByRole('dialog', { name: 'Einführung' });

  test('ist eine Folge zu Ende, beginnt die nächste mit eigener Zählung; die eigenen Sätze lädt sie nicht noch einmal', async () => {
    const onEnde = jest.fn();
    const { rerender } = renderWithProviders(kueche('kueche', onEnde));
    await act(async () => {});
    act(() => { jest.advanceTimersByTime(50); });
    expect(karte()).toHaveTextContent('Schritt 1 von 1');
    expect(karte()).toHaveTextContent('Wische nach links, um mehr Rezepte zu sehen.');

    fireEvent.click(screen.getByRole('button', { name: 'Alt' }));
    act(() => { jest.advanceTimersByTime(600); });
    expect(onEnde).toHaveBeenCalledWith('fertig');

    // Die App nennt die nächste Folge, sobald die erste als gesehen gilt (app/useSeitenEinfuehrung.js)
    rerender(kueche('kueche-neu', onEnde));
    act(() => { jest.advanceTimersByTime(50); });
    expect(karte()).toHaveTextContent('Schritt 1 von 1');
    expect(karte()).toHaveTextContent('Unten wechselst du zwischen den Bereichen. Tippe auf einen davon.');
    expect(getEinfuehrungTexte).toHaveBeenCalledTimes(1);

    fireEvent.click(screen.getByRole('button', { name: 'Neu' }));
    act(() => { jest.advanceTimersByTime(600); });
    expect(onEnde).toHaveBeenCalledTimes(2);
    expect(onEnde).toHaveBeenLastCalledWith('fertig');
  });

  test('hat die Rolle nichts von dem, was eine Folge zeigt, meldet sie „leer“ und zeigt nichts: Gesehen ist sie damit nicht', async () => {
    const onEnde = jest.fn();
    renderWithProviders(kueche('kueche-fuer-manche', onEnde));
    await act(async () => {});
    act(() => { jest.advanceTimersByTime(3000); });

    expect(screen.queryByRole('dialog', { name: 'Einführung' })).not.toBeInTheDocument();
    expect(onEnde).toHaveBeenCalledTimes(1);
    expect(onEnde).toHaveBeenCalledWith('leer');
  });

  test('hat die Rolle die Funktion, läuft dieselbe Folge', async () => {
    renderWithProviders(kueche('kueche-fuer-manche', jest.fn(), { hatFunktion: true }));
    await act(async () => {});
    act(() => { jest.advanceTimersByTime(50); });
    expect(karte()).toHaveTextContent('Schritt 1 von 1');
  });
});

describe('eine Folge mit Bildschirmfotos (regeln.md R11)', () => {
  // jsdom lädt keine Bilder: Die Fotos melden sich hier von Hand
  let fotos;
  beforeEach(() => {
    fotos = [];
    jest.spyOn(window, 'Image').mockImplementation(function Foto() {
      fotos.push(this);
    });
  });
  const einfuehrung = () => document.querySelector('.seiten-einfuehrung');
  const oeffneFotos = async (onEnde = jest.fn()) => {
    renderWithProviders(<Einfuehrung folge="kueche-fotos" currentUser={{}} listen={[]} onEnde={onEnde} />);
    await act(async () => {});
    act(() => { jest.advanceTimersByTime(50); });
  };

  test('beginnt erst, wenn alle ihre Fotos geladen sind: Sonst stünde mittendrin eine abgedunkelte Seite da', async () => {
    await oeffneFotos();
    expect(fotos.map((foto) => foto.src)).toEqual(['/eins.webp', '/zwei.webp']);
    expect(einfuehrung()).toBeNull();

    act(() => fotos[1].onload());
    expect(einfuehrung()).toBeNull();
    act(() => fotos[0].onload());
    expect(einfuehrung().querySelector('img')).toHaveAttribute('src', '/eins.webp');
  });

  test('lädt eins nicht, zeigt sie nichts und meldet „leer“: Gesehen ist sie damit nicht', async () => {
    const onEnde = jest.fn();
    await oeffneFotos(onEnde);
    act(() => fotos[0].onload());
    act(() => fotos[1].onerror());
    act(() => { jest.advanceTimersByTime(3000); });

    expect(einfuehrung()).toBeNull();
    expect(onEnde).toHaveBeenCalledTimes(1);
    expect(onEnde).toHaveBeenCalledWith('leer');
  });

  test('eine Folge ohne Fotos lädt nichts und beginnt sofort', async () => {
    renderWithProviders(
      <>
        <button data-probe="alt" aria-label="Alt" />
        <Einfuehrung folge="kueche" currentUser={{}} listen={[]} onEnde={jest.fn()} />
      </>
    );
    await act(async () => {});
    act(() => { jest.advanceTimersByTime(50); });
    expect(fotos).toEqual([]);
    expect(screen.getByRole('dialog', { name: 'Einführung' })).toHaveTextContent('Schritt 1 von 1');
  });
});
