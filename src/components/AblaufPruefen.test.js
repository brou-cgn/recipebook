import { screen, fireEvent, waitFor, within } from '@testing-library/react';
import { webcrypto } from 'crypto';
import { TextEncoder as NodeTextEncoder } from 'util';
import { renderWithProviders } from '../test-utils';
import AblaufPruefen from './AblaufPruefen';
import { ladeAblaufprofil } from '../utils/ablaufprofil/laden';
import { bestaetigeAblaufprofil, ergaenzeAblaufStufen, schaetzeAblaufprofile } from '../utils/ablaufprofil/callables';
import { ablaufInputHash, geltenderTeil } from '../utils/ablaufprofil/hash';
import { SCHEMA_VERSION } from '../utils/ablaufprofil/schema';

jest.mock('../utils/ablaufprofil/laden', () => ({ ladeAblaufprofil: jest.fn() }));
// Echte Rechnung; mitgezählt, damit Tests wissen, wann die Rezeptansicht den Stand ausgewertet hat
jest.mock('../utils/ablaufprofil/hash', () => {
  const echt = jest.requireActual('../utils/ablaufprofil/hash');
  return { ...echt, geltenderTeil: jest.fn(echt.geltenderTeil) };
});
jest.mock('../utils/ablaufprofil/callables', () => ({
  schaetzeAblaufprofile: jest.fn(),
  bestaetigeAblaufprofil: jest.fn(),
  ergaenzeAblaufStufen: jest.fn(),
}));

// Wie in der App: ab Rolle edit; direkt bearbeiten nur Autor und Admin
jest.mock('../utils/userManagement', () => ({
  ROLES: { ADMIN: 'admin' },
  canEditRecipes: (user) => ['edit', 'moderator', 'admin'].includes(user?.role),
  canDirectlyEditRecipe: (user, recipe) => user?.role === 'admin' || (Boolean(recipe) && recipe.authorId === user?.id),
}));

const AUTOR = { id: 'u1', role: 'edit' };
const ADMIN = { id: 'admin', role: 'admin' };

const REZEPT = {
  id: 'r1',
  title: 'Kirsch-Rotkohl',
  portionen: 6,
  kochdauer: 80,
  ingredients: ['1 Rotkohl', '200 g Kirschen'],
  steps: ['Rotkohl fein hobeln.', 'Im Topf anschwitzen und 60 Minuten schmoren.', 'Kirschen unterheben.'],
  authorId: 'u1',
};

const kurz = (de, en = `${de} EN`) => ({ de, en, fr: `${de} FR` });
const ABSCHNITTE = [
  { id: 'a1', kurz: kurz('Rotkohl hobeln', 'Slice the cabbage'), schritte: [1], minuten: 15, haende: true, betreuung: 'dauernd',
    geraet: 'keins', grad: null, heizart: null, nach: [], wartetHoechstens: 60, vorab: false, griffStart: null, griffEnde: null,
    empfindlich: [], quelle: 'geschaetzt' },
  { id: 'a2', kurz: kurz('Rotkohl schmoren'), schritte: [2], minuten: 60, haende: false, betreuung: 'ab_und_zu', geraet: 'herd',
    grad: null, heizart: null, nach: ['a1'], wartetHoechstens: 120, vorab: true, griffStart: null, griffEnde: 'vom_herd',
    empfindlich: [], quelle: 'rezept' },
  { id: 'a3', kurz: kurz('Kirschen unterheben'), schritte: [3], minuten: 5, haende: true, betreuung: 'dauernd', geraet: 'herd',
    grad: null, heizart: null, nach: ['a2'], wartetHoechstens: 120, vorab: true, griffStart: null, griffEnde: null,
    empfindlich: [], quelle: 'geschaetzt' },
];

let hash;
const ki = (extra = {}) => ({
  abschnitte: ABSCHNITTE, inputHash: hash, portionenBasis: 6, schemaVersion: SCHEMA_VERSION, modell: 'm', modellAntwort: 'm', erstelltAm: 1, ...extra,
});

const zeige = (props = {}, optionen = {}) => renderWithProviders(
  <AblaufPruefen recipe={REZEPT} currentUser={AUTOR} {...props} />,
  optionen,
);
// Ein berechneter Ablauf ist nur noch für Admins zu öffnen
const zeigeAdmin = (props = {}, optionen = {}) => zeige({ currentUser: ADMIN, ...props }, optionen);
// Für den Autor erscheint der Chip erst, wenn feststeht, dass noch kein Ablauf berechnet ist
const oeffne = async () => fireEvent.click(await screen.findByRole('button', { name: 'Ablauf prüfen' }));
const sheet = () => screen.getByRole('dialog', { name: 'Ablauf prüfen' });
const feld = (name) => screen.getByRole('textbox', { name: `Minuten für „${name}“` });

beforeAll(async () => {
  if (typeof globalThis.TextEncoder === 'undefined') globalThis.TextEncoder = NodeTextEncoder;
  hash = await ablaufInputHash(REZEPT, { subtle: webcrypto.subtle });
});

beforeEach(() => {
  global.crypto = { subtle: webcrypto.subtle };
  ladeAblaufprofil.mockReset();
  // resetMocks (jest.config.js) nimmt der Attrappe vor jedem Test die echte Rechnung
  geltenderTeil.mockImplementation(jest.requireActual('../utils/ablaufprofil/hash').geltenderTeil);
  schaetzeAblaufprofile.mockReset();
  bestaetigeAblaufprofil.mockReset();
  ergaenzeAblaufStufen.mockReset();
});

afterEach(() => {
  global.crypto = undefined;
});

describe('AblaufPruefen: wer es sieht', () => {
  it.each([
    ['Leser', { currentUser: { id: 'u1', role: 'read' } }],
    ['andere Bearbeiter', { currentUser: { id: 'u2', role: 'edit' } }],
    ['Moderatoren, die nicht Autor sind', { currentUser: { id: 'u3', role: 'moderator' } }],
    ['Freigabe-Seiten', { isSharedView: true }],
    ['Rezepte ohne Schritte', { recipe: { ...REZEPT, steps: [{ type: 'heading', text: 'Später' }] } }],
    ['Rezepte im Import', { recipe: { ...REZEPT, importStatus: 'processing' } }],
    ['ohne Anmeldung', { currentUser: null }],
  ])('nicht für %s, ohne etwas zu lesen', (_name, props) => {
    const { container } = zeige(props);
    expect(container).toBeEmptyDOMElement();
    expect(ladeAblaufprofil).not.toHaveBeenCalled();
  });

  it('für Admins sofort, auch mit berechnetem Ablauf, ohne beim Anzeigen etwas zu lesen', () => {
    ladeAblaufprofil.mockResolvedValue({ ki: ki() });
    zeigeAdmin();
    expect(screen.getByRole('button', { name: 'Ablauf prüfen' })).toHaveAttribute('aria-haspopup', 'dialog');
    expect(ladeAblaufprofil).not.toHaveBeenCalled();
    expect(schaetzeAblaufprofile).not.toHaveBeenCalled();
  });

  it('für den Autor, solange kein Ablauf berechnet ist: erst nach dem Lesen, ohne KI-Aufruf', async () => {
    ladeAblaufprofil.mockResolvedValue(null);
    const { container } = zeige();
    expect(container).toBeEmptyDOMElement();
    expect(await screen.findByRole('button', { name: 'Ablauf prüfen' })).toHaveAttribute('aria-haspopup', 'dialog');
    expect(ladeAblaufprofil).toHaveBeenCalledTimes(1);
    expect(ladeAblaufprofil).toHaveBeenCalledWith('r1');
    expect(schaetzeAblaufprofile).not.toHaveBeenCalled();
  });

  it.each([
    ['eine Schätzung', () => ({ ki: ki() })],
    ['eine Bestätigung', () => ({
      autor: { abschnitte: ABSCHNITTE, inputHash: hash, portionenBasis: 6, schemaVersion: SCHEMA_VERSION, bestaetigtVon: 'u1', bestaetigtAm: 1 },
    })],
    ['eine Schätzung neben einer veralteten Bestätigung', () => ({
      ki: ki(),
      autor: { abschnitte: ABSCHNITTE, inputHash: 'vorher', portionenBasis: 6, schemaVersion: SCHEMA_VERSION, bestaetigtVon: 'u1', bestaetigtAm: 1 },
    })],
  ])('nicht mehr für den Autor, wenn %s zum Rezept passt', async (_name, dokument) => {
    ladeAblaufprofil.mockResolvedValue(dokument());
    const { container } = zeige();
    await waitFor(() => expect(geltenderTeil).toHaveBeenCalled());
    expect(container).toBeEmptyDOMElement();
  });

  it('für den Autor wieder, wenn der Ablauf nach einer Rezeptänderung nicht mehr passt', async () => {
    ladeAblaufprofil.mockResolvedValue({ ki: ki({ inputHash: 'alter-stand' }) });
    zeige();
    expect(await screen.findByRole('button', { name: 'Ablauf prüfen' })).toBeInTheDocument();
  });

  it('für den Autor auch nach einer verworfenen Schätzung (kein Ablauf berechnet)', async () => {
    ladeAblaufprofil.mockResolvedValue({ fehlversuch: { inputHash: hash, schemaVersion: SCHEMA_VERSION, fehler: 'nach' } });
    zeige();
    expect(await screen.findByRole('button', { name: 'Ablauf prüfen' })).toBeInTheDocument();
  });

  it('für den Autor, wenn sich der Stand nicht lesen lässt', async () => {
    ladeAblaufprofil.mockRejectedValue(new Error('offline'));
    jest.spyOn(console, 'error').mockImplementation(() => {});
    zeige();
    expect(await screen.findByRole('button', { name: 'Ablauf prüfen' })).toBeInTheDocument();
    console.error.mockRestore();
  });

  it('schätzt der Autor im Sheet, bleibt der Chip bis zum nächsten Öffnen des Rezepts', async () => {
    ladeAblaufprofil.mockResolvedValue(null);
    schaetzeAblaufprofile.mockResolvedValue({ profile: { r1: { teil: 'ki', ...ki() } }, uebersprungen: [], fehlgeschlagen: [], fehlerGruende: {} });
    const { unmount } = zeige();
    await oeffne();
    fireEvent.click(await screen.findByRole('button', { name: 'Ablauf schätzen' }));
    expect(await screen.findByRole('textbox', { name: 'Minuten für „Rotkohl schmoren“' })).toHaveValue('60');
    fireEvent.keyDown(document, { key: 'Escape' });
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
    expect(screen.getByRole('button', { name: 'Ablauf prüfen' })).toHaveFocus();
    unmount();

    ladeAblaufprofil.mockResolvedValue({ ki: ki() });
    geltenderTeil.mockClear();
    const { container } = zeige();
    await waitFor(() => expect(geltenderTeil).toHaveBeenCalled());
    expect(container).toBeEmptyDOMElement();
  });
});

describe('AblaufPruefen: Abschnitte prüfen und bestätigen (Admins)', () => {
  it('lädt erst beim Öffnen und zeigt die Abschnitte der Schätzung, ohne KI-Aufruf', async () => {
    ladeAblaufprofil.mockResolvedValue({ ki: ki() });
    zeigeAdmin();
    await oeffne();
    expect(ladeAblaufprofil).toHaveBeenCalledWith('r1');
    expect(within(sheet()).getByRole('status')).toHaveTextContent('Ablauf wird geladen');

    expect(await within(sheet()).findByText('Geschätzt, noch nicht bestätigt · Für 6 Portionen')).toBeInTheDocument();
    const zeilen = within(screen.getByRole('list', { name: 'Abschnitte' })).getAllByRole('listitem');
    expect(zeilen).toHaveLength(3);
    expect(within(zeilen[1]).getByText('Rotkohl schmoren')).toBeInTheDocument();
    expect(within(zeilen[1]).getByText('Schritt 2 · Ab und zu nachsehen · Herd')).toBeInTheDocument();
    expect(within(zeilen[1]).getByText('Steht im Rezept')).toBeInTheDocument();
    expect(within(zeilen[0]).queryByText('Steht im Rezept')).not.toBeInTheDocument();
    expect(feld('Rotkohl hobeln')).toHaveValue('15');
    expect(feld('Rotkohl schmoren')).toHaveValue('60');
    expect(schaetzeAblaufprofile).not.toHaveBeenCalled();
    expect(screen.queryByText(/passen schlecht/)).not.toBeInTheDocument();
  });

  it('nennt die Schritte mit der Nummer aus der Rezeptansicht, auch in der Diagnose', async () => {
    const steps = [{ type: 'heading', text: 'Rotkohl' }, REZEPT.steps[0], REZEPT.steps[1], { type: 'heading', text: 'Kirschen' }, REZEPT.steps[2]];
    const gegliedert = { ...REZEPT, steps };
    const inputHash = await ablaufInputHash(gegliedert, { subtle: webcrypto.subtle });
    const fehlversuch = { schemaVersion: SCHEMA_VERSION, fehler: 'schritt_fehlt', detail: [2, 3], modell: 'm', modellAntwort: 'm', am: 1 };
    ladeAblaufprofil.mockResolvedValue({
      ki: ki({ inputHash, arbeitFehlt: [{ schritt: 3, woerter: ['reiben'] }] }), fehlversuch: { ...fehlversuch, inputHash },
    });
    zeigeAdmin({ recipe: gegliedert });
    await oeffne();
    const zeilen = within(await screen.findByRole('list', { name: 'Abschnitte' })).getAllByRole('listitem');
    expect(within(zeilen[1]).getByText('Schritt 1.2 · Ab und zu nachsehen · Herd')).toBeInTheDocument();
    expect(within(zeilen[2]).getByText('Schritt 2.1 · Mit den Händen · Herd')).toBeInTheDocument();
    const diagnose = screen.getByRole('region', { name: 'Diagnose' });
    expect(diagnose).toHaveTextContent('ohne Abschnitt: Schritt 2.1 (reiben)');
    expect(diagnose).toHaveTextContent('Schritte ohne Abschnitt: 1.2, 2.1');
  });

  it('nennt beim Abschnitt das verlinkte Rezept, das er fertig braucht, und dass dessen Zeit nicht mitzählt', async () => {
    const mitLink = { ...REZEPT, ingredients: [...REZEPT.ingredients, '100 ml #recipe:sirup01:Kirschsirup'] };
    const mitLinkHash = await ablaufInputHash(mitLink, { subtle: webcrypto.subtle });
    const abschnitte = ABSCHNITTE.map((abschnitt) => ({ ...abschnitt, rezepte: abschnitt.id === 'a3' ? ['sirup01'] : [] }));
    ladeAblaufprofil.mockResolvedValue({ ki: ki({ abschnitte, inputHash: mitLinkHash }) });
    zeigeAdmin({ recipe: mitLink });
    await oeffne();
    const zeilen = within(await screen.findByRole('list', { name: 'Abschnitte' })).getAllByRole('listitem');
    expect(within(zeilen[2]).getByText('Schritt 3 · Mit den Händen · Herd · Braucht fertiges Rezept: Kirschsirup')).toBeInTheDocument();
    expect(within(zeilen[1]).getByText('Schritt 2 · Ab und zu nachsehen · Herd')).toBeInTheDocument();
    expect(screen.getByText('Verlinkte Rezepte haben einen eigenen Ablauf und zählen hier nicht mit.')).toBeInTheDocument();
  });

  it('ohne verlinkte Rezepte gibt es den Hinweis nicht', async () => {
    ladeAblaufprofil.mockResolvedValue({ ki: ki() });
    zeigeAdmin();
    await oeffne();
    await screen.findByRole('list', { name: 'Abschnitte' });
    expect(screen.queryByText(/Verlinkte Rezepte/)).not.toBeInTheDocument();
  });

  it('schickt geänderte Minuten mit dem gesehenen Stand und zeigt danach die Bestätigung', async () => {
    ladeAblaufprofil.mockResolvedValue({ ki: ki() });
    let fertig;
    bestaetigeAblaufprofil.mockReturnValue(new Promise((resolve) => { fertig = resolve; }));
    zeigeAdmin();
    await oeffne();
    fireEvent.change(await screen.findByRole('textbox', { name: 'Minuten für „Rotkohl schmoren“' }), { target: { value: '45' } });
    fireEvent.click(screen.getByRole('button', { name: 'Ablauf bestätigen' }));

    expect(bestaetigeAblaufprofil).toHaveBeenCalledWith({ recipeId: 'r1', inputHash: hash, minuten: { a1: 15, a2: 45, a3: 5 } });
    expect(screen.getByRole('button', { name: 'Wird gespeichert …' })).toBeDisabled();
    expect(feld('Rotkohl hobeln')).toBeDisabled();

    const bestaetigtAm = new Date(2026, 11, 21).getTime();
    const abschnitte = ABSCHNITTE.map((a) => (a.id === 'a2' ? { ...a, minuten: 45, quelle: 'geschaetzt' } : a));
    fertig({ profil: { teil: 'autor', abschnitte, inputHash: hash, portionenBasis: 6, schemaVersion: SCHEMA_VERSION, bestaetigtVon: 'u1', bestaetigtAm } });

    expect(await screen.findByText('Ablauf bestätigt.')).toBeInTheDocument();
    expect(screen.getByText('Bestätigt am 21. Dezember 2026 · Für 6 Portionen')).toBeInTheDocument();
    expect(feld('Rotkohl schmoren')).toHaveValue('45');
    expect(within(screen.getAllByRole('listitem')[1]).queryByText('Steht im Rezept')).not.toBeInTheDocument();
  });

  it('nimmt nur ganze Minuten von 1 bis 2880 an', async () => {
    ladeAblaufprofil.mockResolvedValue({ ki: ki() });
    zeigeAdmin();
    await oeffne();
    const eingabe = await screen.findByRole('textbox', { name: 'Minuten für „Rotkohl hobeln“' });
    for (const wert of ['', '0', '3000']) {
      fireEvent.change(eingabe, { target: { value: wert } });
      expect(eingabe).toHaveAttribute('aria-invalid', 'true');
      expect(screen.getByText('Ganze Minuten von 1 bis 2880')).toBeInTheDocument();
      expect(screen.getByRole('button', { name: 'Ablauf bestätigen' })).toBeDisabled();
    }
    fireEvent.change(eingabe, { target: { value: '2a0' } });
    expect(eingabe).toHaveValue('20');
    expect(eingabe).not.toHaveAttribute('aria-invalid');
    expect(screen.getByRole('button', { name: 'Ablauf bestätigen' })).toBeEnabled();
  });

  it('markiert ein Profil, das schlecht zur Zeitangabe des Rezepts passt, auch während der Eingabe', async () => {
    ladeAblaufprofil.mockResolvedValue({ ki: ki() });
    zeigeAdmin();
    await oeffne();
    // Hände und Herd: 15 + 60 + 5 = 80 Minuten, so viel wie die kochdauer
    const eingabe = await screen.findByRole('textbox', { name: 'Minuten für „Rotkohl schmoren“' });
    expect(screen.queryByText(/passen schlecht/)).not.toBeInTheDocument();
    fireEvent.change(eingabe, { target: { value: '300' } });
    expect(screen.getByText(/passen schlecht zur Zeitangabe/)).toBeInTheDocument();
  });

  it('nach einer Änderung des Rezepts seit dem Öffnen: Hinweis und „Neu laden“', async () => {
    ladeAblaufprofil.mockResolvedValue({ ki: ki() });
    bestaetigeAblaufprofil.mockRejectedValue(Object.assign(new Error('geändert'), { code: 'functions/failed-precondition' }));
    zeigeAdmin();
    await oeffne();
    fireEvent.click(await screen.findByRole('button', { name: 'Ablauf bestätigen' }));
    expect(await screen.findByRole('alert')).toHaveTextContent('Das Rezept wurde inzwischen geändert. Lade den Ablauf neu.');
    fireEvent.click(screen.getByRole('button', { name: 'Neu laden' }));
    await waitFor(() => expect(ladeAblaufprofil).toHaveBeenCalledTimes(2));
  });

  it('zeigt Kurztexte auf Englisch nur mit übersetzten Inhalten', async () => {
    ladeAblaufprofil.mockResolvedValue({ ki: ki() });
    zeigeAdmin({}, { sprache: 'en', inhalteUebersetzen: true });
    fireEvent.click(screen.getByRole('button', { name: 'Check timing' }));
    expect(await screen.findByText('Slice the cabbage')).toBeInTheDocument();
    expect(screen.getByText('Estimated, not yet confirmed · For 6 servings')).toBeInTheDocument();
  });

  it('zeigt auf Englisch ohne übersetzte Inhalte das deutsche Original', async () => {
    ladeAblaufprofil.mockResolvedValue({ ki: ki() });
    zeigeAdmin({}, { sprache: 'en' });
    fireEvent.click(screen.getByRole('button', { name: 'Check timing' }));
    expect(await screen.findByText('Rotkohl hobeln')).toBeInTheDocument();
  });
});

describe('AblaufPruefen: ohne passenden Ablauf', () => {
  it('schätzt erst auf ausdrücklichen Wunsch und zeigt danach die Abschnitte', async () => {
    ladeAblaufprofil.mockResolvedValue({ ki: ki({ inputHash: 'alter-stand' }) });
    let fertig;
    schaetzeAblaufprofile.mockReturnValue(new Promise((resolve) => { fertig = resolve; }));
    zeige();
    await oeffne();
    expect(await screen.findByText('Für diesen Stand des Rezepts gibt es noch keinen Ablauf.')).toBeInTheDocument();
    expect(schaetzeAblaufprofile).not.toHaveBeenCalled();

    fireEvent.click(screen.getByRole('button', { name: 'Ablauf schätzen' }));
    expect(schaetzeAblaufprofile).toHaveBeenCalledWith(['r1']);
    expect(screen.getByText('Ablauf wird geschätzt …')).toBeInTheDocument();

    fertig({ profile: { r1: { teil: 'ki', ...ki() } }, uebersprungen: [], fehlgeschlagen: [], fehlerGruende: {} });
    expect(await screen.findByRole('textbox', { name: 'Minuten für „Rotkohl schmoren“' })).toHaveValue('60');
  });

  it('schlägt nach dem neuen Schätzen die alten Minuten gleichnamiger Abschnitte vor', async () => {
    const altAutor = {
      abschnitte: [{ ...ABSCHNITTE[0], minuten: 25 }, { ...ABSCHNITTE[1], minuten: 60 }],
      inputHash: 'vorher', portionenBasis: 6, schemaVersion: SCHEMA_VERSION, bestaetigtVon: 'u1', bestaetigtAm: 1,
    };
    ladeAblaufprofil.mockResolvedValue({ autor: altAutor });
    schaetzeAblaufprofile.mockResolvedValue({ profile: { r1: { teil: 'ki', ...ki() } }, uebersprungen: [], fehlgeschlagen: [], fehlerGruende: {} });
    zeige();
    await oeffne();
    fireEvent.click(await screen.findByRole('button', { name: 'Ablauf schätzen' }));
    expect(await screen.findByText(/seit deiner letzten Bestätigung geändert/)).toBeInTheDocument();
    expect(screen.getByText('Geschätzt, noch nicht bestätigt · Für 6 Portionen')).toBeInTheDocument();
    expect(screen.getAllByText(/Vorher bestätigt/)).toHaveLength(1);
    fireEvent.click(screen.getByRole('button', { name: 'Alte Minutenzahl für „Rotkohl hobeln“ übernehmen' }));
    expect(feld('Rotkohl hobeln')).toHaveValue('25');
  });

  it('zeigt bei verworfener Schätzung den Hinweis statt des Knopfs', async () => {
    ladeAblaufprofil.mockResolvedValue({ fehlversuch: { inputHash: hash, schemaVersion: SCHEMA_VERSION, fehler: 'nach' } });
    zeige();
    await oeffne();
    expect(await screen.findByText(/war unbrauchbar und wurde verworfen/)).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Ablauf schätzen' })).not.toBeInTheDocument();
  });

  it('wird die neue Schätzung verworfen, erscheint derselbe Hinweis', async () => {
    ladeAblaufprofil.mockResolvedValue(null);
    schaetzeAblaufprofile.mockResolvedValue({ profile: {}, uebersprungen: [], fehlgeschlagen: ['r1'], fehlerGruende: { r1: 'kiUngueltig' } });
    zeige();
    await oeffne();
    fireEvent.click(await screen.findByRole('button', { name: 'Ablauf schätzen' }));
    expect(await screen.findByText(/war unbrauchbar und wurde verworfen/)).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Ablauf schätzen' })).not.toBeInTheDocument();
  });

  it('meldet das Tageslimit', async () => {
    ladeAblaufprofil.mockResolvedValue(null);
    schaetzeAblaufprofile.mockRejectedValue(Object.assign(new Error('limit'), { code: 'functions/resource-exhausted' }));
    zeige();
    await oeffne();
    fireEvent.click(await screen.findByRole('button', { name: 'Ablauf schätzen' }));
    expect(await screen.findByRole('alert')).toHaveTextContent('Tageslimit für Ablauf-Schätzungen erreicht');
    expect(screen.getByRole('button', { name: 'Ablauf schätzen' })).toBeEnabled();
  });

  it('meldet einen Ladefehler und lädt auf Wunsch erneut', async () => {
    ladeAblaufprofil.mockRejectedValueOnce(new Error('offline')).mockResolvedValueOnce({ ki: ki() });
    jest.spyOn(console, 'error').mockImplementation(() => {});
    zeigeAdmin();
    await oeffne();
    expect(await screen.findByRole('alert')).toHaveTextContent('Der Ablauf konnte nicht geladen werden.');
    fireEvent.click(screen.getByRole('button', { name: 'Erneut versuchen' }));
    expect(await screen.findByRole('textbox', { name: 'Minuten für „Rotkohl hobeln“' })).toBeInTheDocument();
    console.error.mockRestore();
  });
});

describe('AblaufPruefen: Sheet', () => {
  it('schließt mit Escape und gibt den Fokus an den Chip zurück', async () => {
    ladeAblaufprofil.mockResolvedValue({ ki: ki() });
    zeigeAdmin();
    const chip = screen.getByRole('button', { name: 'Ablauf prüfen' });
    fireEvent.click(chip);
    await screen.findByRole('list', { name: 'Abschnitte' });
    fireEvent.keyDown(document, { key: 'Escape' });
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
    expect(chip).toHaveFocus();
  });

  it('schließt beim Wischen nach unten am Griff, nicht bei einem kurzen Zug', async () => {
    ladeAblaufprofil.mockResolvedValue({ ki: ki() });
    zeigeAdmin();
    await oeffne();
    await screen.findByRole('list', { name: 'Abschnitte' });
    const zone = sheet().querySelector('.unten-sheet-ziehzone');

    fireEvent.touchStart(zone, { touches: [{ clientY: 100 }] });
    fireEvent.touchMove(zone, { touches: [{ clientY: 120 }] });
    expect(sheet().style.transform).toBe('translateY(20px)');
    fireEvent.touchEnd(zone);
    expect(sheet().style.transform).toBe('');

    fireEvent.touchStart(zone, { touches: [{ clientY: 100 }] });
    fireEvent.touchMove(zone, { touches: [{ clientY: 260 }] });
    fireEvent.touchEnd(zone);
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
  });
});

describe('AblaufPruefen: Diagnose für Admins', () => {
  const diagnose = () => screen.getByRole('region', { name: 'Diagnose' });
  const verworfen = (extra = {}) => ({
    fehlversuch: {
      inputHash: hash, schemaVersion: SCHEMA_VERSION, fehler: 'gruppe_fehlt', detail: ['gefluegel'],
      antwortText: '{"abschnitte":[]}', modell: 'gemini-x', modellAntwort: 'gemini-x', am: Date.UTC(2026, 11, 21, 12), ...extra,
    },
  });

  it('nicht für den Autor ohne Admin-Rolle', async () => {
    ladeAblaufprofil.mockResolvedValue(verworfen());
    zeige();
    await oeffne();
    await screen.findByText(/war unbrauchbar und wurde verworfen/);
    expect(screen.queryByRole('region', { name: 'Diagnose' })).not.toBeInTheDocument();
  });

  it('zeigt bei verworfener Schätzung gleich den Grund und was fehlte', async () => {
    ladeAblaufprofil.mockResolvedValue(verworfen());
    zeige({ currentUser: ADMIN });
    await oeffne();
    await screen.findByRole('region', { name: 'Diagnose' });
    expect(within(diagnose()).getByRole('button', { name: 'Diagnose (nur Admins)' })).toHaveAttribute('aria-expanded', 'true');
    expect(diagnose()).toHaveTextContent('Letzte Schätzung verworfen');
    expect(diagnose()).toHaveTextContent('Eine Zutatengruppe aus der Zutatenliste trägt kein Abschnitt gruppe_fehlt');
    expect(diagnose()).toHaveTextContent('Fehlt: Geflügel');
    expect(diagnose()).not.toHaveTextContent('älterer Stand');
  });

  it.each([
    [{ fehler: 'kurz', detail: ['a3', 'fr', 'zu_lang', 63] }, 'Abschnitt a3, Französisch: zu lang (63 Zeichen)'],
    [{ fehler: 'kurz', detail: ['a1', 'en', 'leer', 0] }, 'Abschnitt a1, Englisch: fehlt'],
    [{ fehler: 'minuten', detail: ['a2'] }, 'Abschnitt a2'],
    [{ fehler: 'kuehlschrank', detail: ['a1'] }, 'Abschnitt im Kühlschrank mit Händen kuehlschrankAbschnitt a1'],
    [{ fehler: 'geraet_fehlt', detail: ['pizzaofen'] }, 'Das Rezept nennt ein Gerät, das kein Abschnitt benutzt geraet_fehltFehlt: Pizzaofen'],
    [{ fehler: 'zeit_fehlt', detail: [1, 240, 20] }, 'Schritt 1: mindestens 240 Min. nötig, die Abschnitte haben 20 Min.'],
  ])('nennt beim Fehler eines Abschnitts, welcher es war (%o)', async (fehler, text) => {
    ladeAblaufprofil.mockResolvedValue(verworfen(fehler));
    zeige({ currentUser: ADMIN });
    await oeffne();
    await screen.findByRole('region', { name: 'Diagnose' });
    expect(diagnose()).toHaveTextContent(text);
  });

  it('„Erneut schätzen“ schickt die Option mit und lädt danach den neuen Stand', async () => {
    ladeAblaufprofil.mockResolvedValueOnce(verworfen())
      .mockResolvedValueOnce(verworfen({ fehler: 'schritt_fehlt', detail: [2, 3] }));
    schaetzeAblaufprofile.mockResolvedValue({ profile: {}, uebersprungen: [], fehlgeschlagen: ['r1'], fehlerGruende: { r1: 'kiUngueltig' } });
    zeige({ currentUser: ADMIN });
    await oeffne();
    fireEvent.click(await screen.findByRole('button', { name: 'Erneut schätzen' }));
    expect(schaetzeAblaufprofile).toHaveBeenCalledWith(['r1'], { fehlversucheWiederholen: true });
    expect(await screen.findByText('Schritte ohne Abschnitt: 2, 3')).toBeInTheDocument();
    expect(ladeAblaufprofil).toHaveBeenCalledTimes(2);
  });

  it('„Erneut schätzen“ mit gültiger Antwort zeigt die Abschnitte', async () => {
    ladeAblaufprofil.mockResolvedValue(verworfen());
    schaetzeAblaufprofile.mockResolvedValue({ profile: { r1: { teil: 'ki', ...ki() } }, uebersprungen: [], fehlgeschlagen: [], fehlerGruende: {} });
    zeige({ currentUser: ADMIN });
    await oeffne();
    fireEvent.click(await screen.findByRole('button', { name: 'Erneut schätzen' }));
    expect(await screen.findByRole('textbox', { name: 'Minuten für „Rotkohl schmoren“' })).toHaveValue('60');
    expect(screen.queryByRole('button', { name: 'Erneut schätzen' })).not.toBeInTheDocument();
  });

  it('„Neu schätzen“ ersetzt eine bestätigte Schätzung und zeigt die neue, noch nicht bestätigt', async () => {
    const autor = { abschnitte: ABSCHNITTE.map((a) => ({ ...a, minuten: a.minuten + 10 })), inputHash: hash, portionenBasis: 6,
      schemaVersion: SCHEMA_VERSION, bestaetigtVon: 'u1', bestaetigtAm: 1 };
    ladeAblaufprofil.mockResolvedValue({ ki: ki(), autor });
    const neueAbschnitte = ABSCHNITTE.map((a) => (a.id === 'a1' ? { ...a, minuten: 18 } : a));
    schaetzeAblaufprofile.mockResolvedValue({
      profile: { r1: { teil: 'ki', ...ki({ abschnitte: neueAbschnitte }) } }, uebersprungen: [], fehlgeschlagen: [], fehlerGruende: {},
    });
    zeigeAdmin();
    await oeffne();
    expect(await screen.findByRole('textbox', { name: 'Minuten für „Rotkohl hobeln“' })).toHaveValue('25');
    fireEvent.click(within(diagnose()).getByRole('button', { name: 'Diagnose (nur Admins)' }));
    expect(diagnose()).toHaveTextContent('ersetzt die Schätzung und verwirft die Bestätigung');
    fireEvent.click(within(diagnose()).getByRole('button', { name: 'Neu schätzen' }));
    expect(schaetzeAblaufprofile).toHaveBeenCalledWith(['r1'], { neuSchaetzen: true });
    await waitFor(() => expect(feld('Rotkohl hobeln')).toHaveValue('18'));
    expect(screen.getByText('Geschätzt, noch nicht bestätigt · Für 6 Portionen')).toBeInTheDocument();
    expect(diagnose()).not.toHaveTextContent('verwirft die Bestätigung');
  });

  it('ohne geltenden Teil gibt es kein „Neu schätzen“', async () => {
    ladeAblaufprofil.mockResolvedValue(verworfen());
    zeige({ currentUser: ADMIN });
    await oeffne();
    await screen.findByRole('button', { name: 'Erneut schätzen' });
    expect(screen.queryByRole('button', { name: 'Neu schätzen' })).not.toBeInTheDocument();
  });

  const mitStufen = (abschnitte) => abschnitte.map((a, i) => ({ ...a, stufe: ['kuehl', 'vortag', 'vortag'][i], heissWeiter: i === 2, empfindlich: i === 0 ? ['fleisch'] : [] }));

  it('zeigt Schneidearbeit im Ablauf und in der Diagnose, dort auch die Stufe „bereit“', async () => {
    const abschnitte = mitStufen(ABSCHNITTE).map((a) => ({ ...a, schneiden: a.id === 'a1', ...(a.id === 'a3' ? { stufe: 'bereit', heissWeiter: false } : {}) }));
    ladeAblaufprofil.mockResolvedValue({ ki: ki({ abschnitte }) });
    zeigeAdmin();
    await oeffne();
    const liste = await screen.findByRole('list', { name: 'Abschnitte' });
    expect(within(liste).getAllByText(/Schneidearbeit|Mit den Händen|Ab und zu/).map((zeile) => zeile.textContent)).toEqual([
      'Schritt 1 · Schneidearbeit', 'Schritt 2 · Ab und zu nachsehen · Herd', 'Schritt 3 · Mit den Händen · Herd',
    ]);
    fireEvent.click(within(diagnose()).getByRole('button', { name: 'Diagnose (nur Admins)' }));
    expect(diagnose()).toHaveTextContent('a1 Rotkohl hobelnkühl · Schneiden · Fleisch');
    expect(diagnose()).toHaveTextContent('a3 Kirschen unterhebenbereit');
  });

  it('„Ablauf ergänzen“ trägt Stufen und fehlende Arbeit nach und lässt Minuten und Bestätigung stehen', async () => {
    const eigene = ABSCHNITTE.map((a) => (a.id === 'a1' ? { ...a, minuten: 25 } : a));
    const autor = { abschnitte: eigene, inputHash: hash, portionenBasis: 6, schemaVersion: SCHEMA_VERSION, bestaetigtVon: 'u1', bestaetigtAm: 1 };
    const abfuellen = { ...ABSCHNITTE[2], id: 'n1', kurz: { de: 'Rotkohl abfüllen', en: 'Bottle the cabbage', fr: 'Mettre en bocal' }, minuten: 3,
      stufe: 'haltbar', neu: true, geteiltAus: 'a2' };
    ladeAblaufprofil.mockResolvedValue({ ki: ki(), autor });
    ergaenzeAblaufStufen.mockResolvedValue({
      profile: { r1: { teil: 'autor', ...autor, abschnitte: [...mitStufen(eigene), abfuellen], arbeitFehlt: [], handgriffe: [{ schritt: 2, woerter: ['verteile'] }] } },
      fehlgeschlagen: [], fehlerGruende: {}, verworfen: {},
    });
    zeigeAdmin();
    await oeffne();
    await screen.findByRole('list', { name: 'Abschnitte' });
    fireEvent.click(within(diagnose()).getByRole('button', { name: 'Diagnose (nur Admins)' }));
    expect(within(diagnose()).queryByText('Wartestufen')).not.toBeInTheDocument();
    expect(diagnose()).toHaveTextContent('Handarbeitnoch nicht geprüft');
    expect(sheet()).not.toHaveTextContent('Neue Abschnitte sind nur geschätzt');
    fireEvent.click(within(diagnose()).getByRole('button', { name: 'Ablauf ergänzen' }));
    expect(ergaenzeAblaufStufen).toHaveBeenCalledWith(['r1']);
    // Solange die KI rechnet, lässt sich nichts bestätigen
    expect(within(sheet()).getByRole('button', { name: 'Ablauf bestätigen' })).toBeDisabled();
    expect(await screen.findByRole('textbox', { name: 'Minuten für „Rotkohl abfüllen“' })).toHaveValue('3');
    expect(diagnose()).toHaveTextContent('a1 Rotkohl hobelnkühl · Fleisch');
    expect(diagnose()).toHaveTextContent('a3 Kirschen unterhebenVortag · heiß weiter');
    expect(diagnose()).toHaveTextContent('n1 Rotkohl abfüllenhaltbar · neu, aus a2 herausgelöst');
    expect(diagnose()).toHaveTextContent('Handarbeitvollständig');
    expect(diagnose()).toHaveTextContent('Nur HandgriffSchritt 2 (verteile)');
    expect(within(screen.getByRole('list', { name: 'Abschnitte' })).getAllByText('Neu, geschätzt')).toHaveLength(1);
    expect(sheet()).toHaveTextContent('Neue Abschnitte sind nur geschätzt');
    expect(feld('Rotkohl hobeln')).toHaveValue('25');
    expect(screen.getByText(/^Bestätigt am/)).toBeInTheDocument();
    expect(schaetzeAblaufprofile).not.toHaveBeenCalled();

    // Bestätigt jemand, ist das Neue nicht mehr neu (die Function nimmt das Kennzeichen weg)
    const { neu: _neu, geteiltAus: _geteiltAus, ...bestaetigt } = abfuellen;
    bestaetigeAblaufprofil.mockResolvedValue({ profil: { teil: 'autor', ...autor, abschnitte: [...mitStufen(eigene), bestaetigt], arbeitFehlt: [], handgriffe: [] } });
    fireEvent.click(within(sheet()).getByRole('button', { name: 'Ablauf bestätigen' }));
    await screen.findByText('Ablauf bestätigt.');
    expect(bestaetigeAblaufprofil).toHaveBeenCalledWith(expect.objectContaining({ minuten: { a1: 25, a2: 60, a3: 5, n1: 3 } }));
    expect(screen.queryByText('Neu, geschätzt')).not.toBeInTheDocument();
    expect(sheet()).not.toHaveTextContent('Neue Abschnitte sind nur geschätzt');
  });

  it('nennt in der Diagnose Handarbeit ohne Abschnitt', async () => {
    ladeAblaufprofil.mockResolvedValue({ ki: ki({ arbeitFehlt: [{ schritt: 3, woerter: ['reiben', 'verteilen'] }, { zutat: '1 Zwiebel, gewürfelt' }] }) });
    zeigeAdmin();
    await oeffne();
    await screen.findByRole('list', { name: 'Abschnitte' });
    fireEvent.click(within(diagnose()).getByRole('button', { name: 'Diagnose (nur Admins)' }));
    expect(diagnose()).toHaveTextContent('Handarbeitohne Abschnitt: Schritt 3 (reiben, verteilen), Zutat „1 Zwiebel, gewürfelt“');
    expect(diagnose()).not.toHaveTextContent('Nur Handgriff');
  });

  it('„Ablauf ergänzen“ nennt bei einer verworfenen Antwort den Grund, der Ablauf bleibt', async () => {
    ladeAblaufprofil.mockResolvedValue({ ki: ki() });
    ergaenzeAblaufStufen.mockResolvedValue({
      profile: {}, fehlgeschlagen: ['r1'], fehlerGruende: { r1: 'kiUngueltig' }, verworfen: { r1: { fehler: 'gruppe_fehlt', detail: ['fleisch'] } },
    });
    zeigeAdmin();
    await oeffne();
    await screen.findByRole('list', { name: 'Abschnitte' });
    fireEvent.click(within(diagnose()).getByRole('button', { name: 'Diagnose (nur Admins)' }));
    const nochmal = () => fireEvent.click(within(diagnose()).getByRole('button', { name: 'Ablauf ergänzen' }));
    nochmal();
    expect(await screen.findByRole('alert')).toHaveTextContent('Die Antwort der KI wurde verworfen, der Ablauf ist unverändert.');
    expect(screen.getByRole('alert')).toHaveTextContent('Fehlt: Fleisch');
    expect(feld('Rotkohl hobeln')).toHaveValue('15');

    const verwirft = (verworfen) => ergaenzeAblaufStufen.mockResolvedValue({ profile: {}, fehlerGruende: { r1: 'kiUngueltig' }, verworfen: { r1: verworfen } });
    verwirft({ fehler: 'feld', detail: ['arbeit 2', 'bei'] });
    nochmal();
    await waitFor(() => expect(screen.getByRole('alert')).toHaveTextContent('Eine Angabe fehlt oder hat einen unbekannten Wert. Neuer Abschnitt 2: bei'));
    verwirft({ fehler: 'kurz', detail: ['a2', 'fr', 'zeichen', 41] });
    nochmal();
    await waitFor(() => expect(screen.getByRole('alert')).toHaveTextContent('Abschnitt a2, Französisch: unlesbare Zeichen'));

    jest.spyOn(console, 'error').mockImplementation(() => {});
    ergaenzeAblaufStufen.mockRejectedValue(new Error('offline'));
    nochmal();
    await waitFor(() => expect(screen.getByRole('alert')).toHaveTextContent('Das hat nicht geklappt'));
    console.error.mockRestore();
  });

  it('ein Fehlversuch zu einem älteren Stand bietet kein erneutes Schätzen an', async () => {
    ladeAblaufprofil.mockResolvedValue(verworfen({ inputHash: 'alt' }));
    zeige({ currentUser: ADMIN });
    await oeffne();
    await screen.findByRole('button', { name: 'Ablauf schätzen' });
    fireEvent.click(within(diagnose()).getByRole('button', { name: 'Diagnose (nur Admins)' }));
    expect(diagnose()).toHaveTextContent('Letzte Schätzung verworfen (älterer Stand des Rezepts)');
    expect(screen.queryByRole('button', { name: 'Erneut schätzen' })).not.toBeInTheDocument();
  });

  it.each([
    [{ art: 'schaetzen' }, 'Letzte Schätzung verworfen', 'Fehlt: Geflügel'],
    [{ art: 'ergaenzen', fehler: 'minuten', detail: ['a2'] }, 'Letzte Ergänzung verworfen', 'Abschnitt a2'],
    [{ art: 'benennen', fehler: 'ergebnis', detail: ['a1', 'a3'] }, 'Namen der Teilerzeugnisse verworfen', 'Abschnitt a1, a3'],
  ])('eine verworfene Antwort neben einem geltenden Ablauf ändert an ihm nichts (%o)', async (extra, titel, detail) => {
    ladeAblaufprofil.mockResolvedValue({ ki: ki({ anweisungStand: 2 }), ...verworfen(extra) });
    zeigeAdmin();
    await oeffne();
    await screen.findByRole('list', { name: 'Abschnitte' });
    expect(diagnose()).toHaveTextContent(titel);
    expect(diagnose()).toHaveTextContent(`${detail}Der Ablauf gilt trotzdem.`);
    expect(diagnose()).toHaveTextContent('Stand der Anweisung2');
    expect(screen.queryByText(/war unbrauchbar und wurde verworfen/)).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Erneut schätzen' })).not.toBeInTheDocument();
    expect(within(sheet()).getByRole('button', { name: 'Ablauf bestätigen' })).toBeEnabled();

    // Gelingt es danach, ist der Vermerk weg wie in der Datenbank
    ergaenzeAblaufStufen.mockResolvedValue({ profile: { r1: { teil: 'ki', ...ki() } }, fehlgeschlagen: [], fehlerGruende: {}, verworfen: {} });
    fireEvent.click(within(diagnose()).getByRole('button', { name: 'Ablauf ergänzen' }));
    await waitFor(() => expect(diagnose()).not.toHaveTextContent(titel));
    expect(diagnose()).toHaveTextContent('Stand der Anweisungnicht vermerkt');
  });

  it('kopiert Rezept, Schätzung und Fehlversuch als eine Zeile JSON für die Abnahme', async () => {
    const writeText = jest.fn().mockResolvedValue();
    Object.defineProperty(navigator, 'clipboard', { value: { writeText }, configurable: true });
    const dokument = { ki: ki(), ...verworfen({ inputHash: 'alt' }) };
    ladeAblaufprofil.mockResolvedValue(dokument);
    zeige({ currentUser: ADMIN });
    await oeffne();
    await screen.findByRole('list', { name: 'Abschnitte' });
    fireEvent.click(within(diagnose()).getByRole('button', { name: 'Diagnose (nur Admins)' }));
    expect(diagnose()).toHaveTextContent('Es gilt');
    expect(diagnose()).toHaveTextContent('Schätzung');
    fireEvent.click(screen.getByRole('button', { name: 'Für Abnahme kopieren' }));
    expect(await screen.findByText('Kopiert')).toBeInTheDocument();
    const text = writeText.mock.calls[0][0];
    expect(text).not.toContain('\n');
    expect(JSON.parse(text)).toEqual({
      art: 'ablaufprofil-abnahme',
      rezeptId: 'r1',
      titel: 'Kirsch-Rotkohl',
      portionen: 6,
      kochdauer: 80,
      ingredients: REZEPT.ingredients,
      steps: REZEPT.steps,
      inputHash: hash,
      teil: 'ki',
      ki: dokument.ki,
      autor: null,
      fehlversuch: dokument.fehlversuch,
    });
    delete navigator.clipboard;
  });
});
