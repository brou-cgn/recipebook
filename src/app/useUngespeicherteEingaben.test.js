import { StrictMode, Suspense, useEffect, useState } from 'react';
import { act, fireEvent, render, screen } from '@testing-library/react';
import UndoLeisten from '../components/UndoLeisten';
import useEingabenVonVorhin from '../hooks/useEingabenVonVorhin';
import { aktuellerHinweis, schliesseHinweis } from '../utils/hinweis';
import Ansicht from './Ansicht';
import useNavigation, { ohneRezept } from './useNavigation';
import useUngespeicherteEingaben from './useUngespeicherteEingaben';

// Beide Formulare verkürzt auf ein Feld, das meldet, was noch nicht gespeichert ist
const mockRaeumeAuf = jest.fn();
function MockFormular({ name, vorlage, eingaben }) {
  const original = vorlage?.title ?? '';
  const vorhin = useEingabenVonVorhin(eingaben);
  const [text, setText] = useState(vorhin?.werte.text ?? original);
  const [speichert, setSpeichert] = useState(false);
  useEffect(() => {
    eingaben.melde(text !== original && !speichert ? { werte: { text }, raeumeAuf: () => mockRaeumeAuf(text) } : null);
  }, [eingaben, text, original, speichert]);
  return (
    <>
      <input aria-label={name} value={text} onChange={(e) => setText(e.target.value)} />
      <button type="button" onClick={() => setSpeichert(true)}>Speichern</button>
    </>
  );
}
jest.mock('../components/RecipeForm', () => ({ recipe, eingaben }) => <MockFormular name="Rezept" vorlage={recipe} eingaben={eingaben} />);
jest.mock('../components/MenuForm', () => ({ menu, eingaben }) => <MockFormular name="Menü" vorlage={menu} eingaben={eingaben} />);
jest.mock('./RezeptAnsicht', () => ({ nav }) => <p>Ansicht {nav.selectedRecipe.title}</p>);
jest.mock('../components/MenuDetail', () => () => null);
jest.mock('../components/MenuList', () => () => null);
jest.mock('../components/Settings', () => () => <p>Einstellungen</p>);

const PLATZ = 'ungespeicherteEingaben';
const ICH = { id: 'ada' };
const SUPPE = { id: 'suppe', title: 'Suppe' };
const IMPORT = { id: 'import', title: 'Curry', isTemp: true };
const FEST = { id: 'fest', title: 'Fest' };
const neuesRezept = { recipe: null, webimportUrl: '' };
const bearbeite = (recipe) => ({ recipe, webimportUrl: '' });

let nav;
let eingaben;
function App({ recipes = [SUPPE], menus = [FEST], reviewRecipes = [], links = {} }) {
  nav = useNavigation('recipes');
  eingaben = useUngespeicherteEingaben(ICH, { recipes, menus }, reviewRecipes, nav, links);
  return (
    <Suspense>
      {nav.bereichSichtbar && <p>Bereich {nav.currentView}</p>}
      <Ansicht
        currentUser={ICH}
        startlinks={{ links }}
        daten={{ recipes, menus, allUsers: [], eventDaten: {} }}
        nav={nav}
        filter={{}}
        rezepte={{}}
        rezeptformular={{}}
        tutorialformular={{}}
        menues={{}}
        eingaben={eingaben}
      />
      <UndoLeisten banners={eingaben.banners} onUndo={eingaben.undoDelete} />
    </Suspense>
  );
}
const starte = async (props) => {
  const alles = (neue) => <StrictMode><App {...props} {...neue} /></StrictMode>;
  const ansicht = render(alles());
  await act(async () => {});
  return { unmount: ansicht.unmount, dann: async (neue) => { ansicht.rerender(alles(neue)); await act(async () => {}); } };
};

const oeffne = (teil) => act(async () => nav.oeffne(teil));
const wechsle = (bereich) => act(async () => nav.wechsle(bereich));
const feld = (name) => screen.queryByLabelText(name);
const schreibe = (name, text) => fireEvent.change(feld(name), { target: { value: text } });
const verworfen = () => screen.queryAllByText('Eingaben verworfen').length;
const rueckgaengig = () => act(async () => fireEvent.click(screen.getAllByRole('button', { name: 'Rückgängig' }).at(-1)));

beforeEach(() => jest.useFakeTimers());
afterEach(() => {
  jest.useRealTimers();
  delete document.visibilityState;
  schliesseHinweis();
  localStorage.clear();
});

describe('Wer ein Formular verlässt, ohne zu speichern', () => {
  test('bekommt mit „Rückgängig“ alles zurück, was darin stand', async () => {
    await starte();
    await oeffne({ rezeptFormular: neuesRezept });
    schreibe('Rezept', 'Omas Gulasch');
    await oeffne({ rezeptFormular: null });
    expect(screen.getByText('Bereich recipes')).toBeInTheDocument();
    expect(verworfen()).toBe(1);

    await rueckgaengig();
    expect(feld('Rezept')).toHaveValue('Omas Gulasch');
    expect(verworfen()).toBe(0);

    // Auch ein zweites Mal: Es ist ein neues Formular und meldet sich wieder selbst
    await oeffne({ rezeptFormular: null });
    await rueckgaengig();
    expect(feld('Rezept')).toHaveValue('Omas Gulasch');
  });

  test.each([
    ['die Einstellungen', { isSettingsOpen: true }],
    ['ein Rezept', { selectedRecipe: SUPPE }],
    ['das Formular eines Rezepts', { rezeptFormular: bearbeite(SUPPE) }],
  ])('kommt dorthin zurück, wo das Formular offen war, auch wenn zuletzt etwas davor lag: %s', async (_was, davor) => {
    await starte();
    await wechsle('menus');
    await oeffne({ menueFormular: { menu: FEST } });
    schreibe('Menü', 'Gartenfest');
    await oeffne(davor);
    await wechsle('recipes');
    expect(screen.getByText('Bereich recipes')).toBeInTheDocument();

    await rueckgaengig();
    expect(feld('Menü')).toHaveValue('Gartenfest');
    expect(nav.currentView).toBe('menus');
  });

  test('holt auch das Rezept von vorher zurück, wenn inzwischen ein anderes im Formular steht', async () => {
    await starte();
    await oeffne({ rezeptFormular: neuesRezept });
    schreibe('Rezept', 'Omas Gulasch');
    await oeffne({ rezeptFormular: bearbeite(SUPPE) });
    expect(feld('Rezept')).toHaveValue('Suppe');
    schreibe('Rezept', 'Kalte Suppe');

    await rueckgaengig();
    expect(feld('Rezept')).toHaveValue('Omas Gulasch');
    // Dafür musste das andere weichen
    await rueckgaengig();
    expect(feld('Rezept')).toHaveValue('Kalte Suppe');
  });

  test('holt von zwei neuen Rezepten jedes zurück', async () => {
    await starte();
    for (const text of ['Omas Gulasch', 'Opas Gulasch']) {
      await oeffne({ rezeptFormular: neuesRezept });
      schreibe('Rezept', text);
      await oeffne({ rezeptFormular: null });
    }
    await rueckgaengig();
    expect(feld('Rezept')).toHaveValue('Opas Gulasch');
    await rueckgaengig();
    expect(feld('Rezept')).toHaveValue('Omas Gulasch');
  });

  test('erfährt nichts davon, wenn nichts verloren geht', async () => {
    await starte();
    await oeffne({ rezeptFormular: bearbeite(SUPPE) });
    await oeffne({ rezeptFormular: null });
    expect(verworfen()).toBe(0);

    await oeffne({ rezeptFormular: bearbeite(SUPPE) });
    schreibe('Rezept', 'Kalte Suppe');
    fireEvent.click(screen.getByRole('button', { name: 'Speichern' }));
    await oeffne({ rezeptFormular: null });
    expect(verworfen()).toBe(0);
    expect(mockRaeumeAuf).not.toHaveBeenCalled();
  });

  test('hat 6 Sekunden Zeit, erst danach gehen auch die Fotos', async () => {
    await starte();
    await oeffne({ rezeptFormular: neuesRezept });
    schreibe('Rezept', 'Omas Gulasch');
    await oeffne({ rezeptFormular: null });
    act(() => jest.advanceTimersByTime(5900));
    expect(mockRaeumeAuf).not.toHaveBeenCalled();
    act(() => jest.advanceTimersByTime(200));
    expect(verworfen()).toBe(0);
    expect(mockRaeumeAuf.mock.calls).toEqual([['Omas Gulasch']]);
  });

  test('verliert mit einem verworfenen Import auch die Änderungen daran', async () => {
    await starte({ reviewRecipes: [IMPORT] });
    await oeffne({ rezeptFormular: bearbeite(IMPORT) });
    schreibe('Rezept', 'Rotes Curry');
    act(() => eingaben.vergiss());
    await oeffne({ rezeptFormular: null });
    expect(verworfen()).toBe(0);
    expect(mockRaeumeAuf.mock.calls).toEqual([['Rotes Curry']]);
  });

  test('hinterlässt beim Abmelden keine Fotos', async () => {
    const { unmount } = await starte();
    await oeffne({ rezeptFormular: neuesRezept });
    schreibe('Rezept', 'Omas Gulasch');
    unmount();
    expect(mockRaeumeAuf.mock.calls).toEqual([['Omas Gulasch']]);
    expect(localStorage).toHaveLength(0);
  });
});

test('Liegt nur etwas vor dem Formular, steht danach alles wieder da', async () => {
  await starte();
  await wechsle('menus');
  await oeffne({ menueFormular: { menu: null } });
  schreibe('Menü', 'Gartenfest');

  await oeffne({ isSettingsOpen: true });
  expect(screen.getByText('Einstellungen')).toBeInTheDocument();
  await oeffne({ isSettingsOpen: false });
  expect(feld('Menü')).toHaveValue('Gartenfest');

  // Ein Rezept aus der Suche, daraus sein Formular
  await oeffne({ selectedRecipe: SUPPE });
  expect(screen.getByText('Ansicht Suppe')).toBeInTheDocument();
  await oeffne({ selectedRecipe: null, rezeptFormular: bearbeite(SUPPE) });
  schreibe('Rezept', 'Kalte Suppe');
  await oeffne({ selectedRecipe: SUPPE });
  await oeffne(ohneRezept);
  expect(feld('Rezept')).toHaveValue('Kalte Suppe');
  expect(verworfen()).toBe(0);

  await oeffne({ rezeptFormular: null });
  expect(feld('Menü')).toHaveValue('Gartenfest');
  expect(verworfen()).toBe(1);
});

describe('Nach einem Neustart mitten in der Eingabe', () => {
  /** iOS räumt die App im Hintergrund weg: Danach steht im Speicher noch, was sie dort zuletzt festgehalten hat */
  const raeumeAppWeg = ({ unmount }) => {
    Object.defineProperty(document, 'visibilityState', { configurable: true, value: 'hidden' });
    act(() => document.dispatchEvent(new Event('visibilitychange')));
    const gemerkt = JSON.parse(localStorage.getItem(PLATZ));
    unmount();
    mockRaeumeAuf.mockClear();
    if (gemerkt) localStorage.setItem(PLATZ, JSON.stringify({ ...gemerkt, seite: 'vorige' }));
  };

  test('geht ein neues Rezept gleich weiter, mit einem Hinweis', async () => {
    const vorher = await starte();
    await oeffne({ rezeptFormular: { ...neuesRezept, groupId: 'familie' } });
    schreibe('Rezept', 'Omas Gulasch');
    raeumeAppWeg(vorher);

    await starte({ recipes: [] });
    expect(feld('Rezept')).toHaveValue('Omas Gulasch');
    // Stürzte die App jetzt ab, versuchte sie es noch einmal, dann nicht mehr (eingabenSpeicher.js)
    expect(JSON.parse(localStorage.getItem(PLATZ)).versuche).toBe(1);
    expect(nav.rezeptFormular).toMatchObject({ recipe: null, groupId: 'familie' });
    expect(aktuellerHinweis().text).toBe('Deine Eingaben von vorhin sind wieder da.');
    expect(verworfen()).toBe(0);
  });

  test.each([
    ['ein Rezept', { rezeptFormular: bearbeite(SUPPE) }, 'Rezept', { recipes: [] }, { recipes: [SUPPE] }],
    ['ein Import', { rezeptFormular: bearbeite(IMPORT) }, 'Rezept', {}, { reviewRecipes: [IMPORT] }],
    ['ein Menü', { menueFormular: { menu: FEST } }, 'Menü', { menus: [] }, { menus: [FEST] }],
  ])('wartet %s, bis es geladen ist', async (_was, formular, name, nochNicht, geladen) => {
    const vorher = await starte(geladen);
    await oeffne(formular);
    schreibe(name, 'geändert');
    raeumeAppWeg(vorher);

    const { dann } = await starte(nochNicht);
    expect(screen.getByText('Bereich recipes')).toBeInTheDocument();
    expect(aktuellerHinweis()).toBeNull();
    await dann(geladen);
    expect(feld(name)).toHaveValue('geändert');
    expect(aktuellerHinweis()).not.toBeNull();
  });

  test.each([
    ['dem, in dem zuletzt jemand geschrieben hat', () => schreibe('Rezept', 'Kalte Suppe'), 'Rezept', 'Kalte Suppe'],
    ['dem unteren, solange im oberen nichts steht', () => {}, 'Menü', 'Gartenfest'],
    ['dem unteren, sobald das obere gespeichert ist', () => {
      schreibe('Rezept', 'Kalte Suppe');
      fireEvent.click(screen.getByRole('button', { name: 'Speichern' }));
    }, 'Menü', 'Gartenfest'],
  ])('geht es von zwei Formularen übereinander weiter mit %s', async (_was, imRezept, name, wert) => {
    const vorher = await starte();
    await oeffne({ menueFormular: { menu: FEST } });
    schreibe('Menü', 'Gartenfest');
    await oeffne({ rezeptFormular: bearbeite(SUPPE) });
    imRezept();
    raeumeAppWeg(vorher);

    await starte();
    expect(feld(name)).toHaveValue(wert);
  });

  test('drängt sich nichts vor, was jemand inzwischen geöffnet hat oder öffnen will', async () => {
    const vorher = await starte();
    await oeffne({ rezeptFormular: bearbeite(SUPPE) });
    schreibe('Rezept', 'Kalte Suppe');
    raeumeAppWeg(vorher);

    const mitLink = await starte({ links: { eventErinnerung: 'fest' } });
    expect(feld('Rezept')).toBeNull();
    mitLink.unmount();

    const { dann, unmount } = await starte({ recipes: [] });
    await wechsle('menus');
    await dann({ recipes: [SUPPE] });
    expect(feld('Rezept')).toBeNull();
    unmount();

    await starte();
    expect(feld('Rezept')).toHaveValue('Kalte Suppe');
  });

  test('kommt nichts wieder, was gespeichert oder verworfen ist', async () => {
    const vorher = await starte();
    await oeffne({ rezeptFormular: neuesRezept });
    schreibe('Rezept', 'Omas Gulasch');
    act(() => jest.advanceTimersByTime(400));
    expect(localStorage.getItem(PLATZ)).toContain('Omas Gulasch');
    fireEvent.click(screen.getByRole('button', { name: 'Speichern' }));
    raeumeAppWeg(vorher);
    await starte();
    expect(screen.getByText('Bereich recipes')).toBeInTheDocument();
  });
});
