import { webcrypto } from 'crypto';
import { TextEncoder as NodeTextEncoder } from 'util';
import { act, fireEvent, screen, waitFor, within } from '@testing-library/react';
import { renderWithProviders } from '../test-utils';
import MenuDetail from './MenuDetail';
import { ab } from '../utils/ablauf/__fixtures__/profil';
import { ladeGeltendeProfile } from '../utils/ablaufprofil/laden';
import { schaetzeAblaufprofile } from '../utils/ablaufprofil/callables';
import { canEditMenu, canEditRecipes } from '../utils/userManagement';
import { saveMenuAblauf, saveMenuGangZeiten } from '../utils/menuFirestore';

jest.mock('./RecipeCard', () => ({ recipe }) => <span>{recipe.title}</span>);
jest.mock('../utils/ablaufprofil/laden', () => ({ ladeGeltendeProfile: jest.fn() }));
jest.mock('../utils/ablaufprofil/callables', () => ({ schaetzeAblaufprofile: jest.fn() }));
jest.mock('../utils/userFavorites', () => ({ getUserFavorites: () => Promise.resolve([]) }));
jest.mock('../utils/menuFavorites', () => ({ getUserMenuFavorites: () => Promise.resolve([]) }));
jest.mock('../utils/customLists', () => ({
  getButtonIcons: () => Promise.resolve({}),
  getCustomLists: () => Promise.resolve({ conversionTable: [] }),
  getEffectiveIcon: () => '',
  getDarkModePreference: () => false,
}));
jest.mock('../utils/userManagement', () => ({ canEditMenu: jest.fn(), canDeleteMenu: () => false, canEditRecipes: jest.fn() }));
jest.mock('../utils/menuFirestore', () => ({
  getSharedMenuWeine: () => Promise.resolve({ event: [], menue: [] }),
  saveMenuWeinbegleitung: jest.fn(),
  saveMenuGangZeiten: jest.fn(),
  saveMenuAblauf: jest.fn(),
}));
jest.mock('../utils/categoryImages', () => ({ getImageForCategory: () => Promise.resolve(null) }));
jest.mock('../utils/eventsFirestore', () => ({
  getAllCustomDrinks: () => Promise.resolve([]),
  subscribeToEvent: (_besitzer, _id, melde) => { melde(null); return () => {}; },
  subscribeToCustomDrinks: (_besitzer, melde) => { melde([]); return () => {}; },
}));

const rezept = (id, title) => ({ id, title, portionen: 4, ingredients: ['Salz'], steps: ['Kochen'] });
const recipes = [rezept('a', 'Suppe'), rezept('b', 'Reh')];
const abschnitte = {
  a: [
    { ...ab('a1', 'Gemüse schneiden', 20, 'hand', [], 240), kurz: { de: 'Gemüse schneiden', en: 'Cut the vegetables', fr: 'Couper les légumes' } },
    ab('a2', 'Suppe kochen', 30, 'herd', ['a1'], 60),
  ],
  b: [ab('b1', 'Reh würzen', 10, 'hand', [], 60), ab('b2', 'Reh braten', 40, 'ofen200', ['b1'], 5)],
};
const zeiten = [{ sektionName: 'Vorspeise', beginn: 1170 }, { sektionName: 'Hauptspeise', beginn: 1230 }];
const ohneZeiten = {
  id: 'm1', name: 'Wildmenü', authorId: 'u1', menuDate: '2027-01-09',
  sections: [{ name: 'Vorspeise', recipeIds: ['a'] }, { name: 'Hauptspeise', recipeIds: ['b'] }],
};
const menu = { ...ohneZeiten, gangZeiten: zeiten };

let profile;
const setzeProfile = (...ids) => { profile = new Map(ids.map((id) => [id, { teil: 'ki', abschnitte: abschnitte[id] }])); };
const ansicht = (menue, props = {}) => (
  <MenuDetail menu={menue} recipes={recipes} onBack={() => {}} currentUser={{ id: 'u1', role: 'edit' }} allUsers={[]} {...props} />
);
const zeige = async (menue = menu, props, optionen) => {
  let ergebnis;
  await act(async () => { ergebnis = renderWithProviders(ansicht(menue, props), optionen); });
  return ergebnis;
};
const knopf = (name) => screen.getByRole('button', { name });
const tippe = (name) => act(async () => { fireEvent.click(typeof name === 'string' ? knopf(name) : name); });
const fenster = () => screen.getByRole('dialog', { name: 'Ablauf' });
const ueberschriften = () => within(fenster()).getAllByRole('heading', { level: 3 }).map((h) => h.textContent);
const gespeichert = () => saveMenuAblauf.mock.calls[saveMenuAblauf.mock.calls.length - 1][1];
const breite = (px) => {
  Object.defineProperty(window, 'innerWidth', { writable: true, configurable: true, value: px });
};
const stelleUhr = (...datum) => jest.setSystemTime(new Date(...datum));

/** Rechnet einmal und gibt den gespeicherten Plan zurück. */
const rechne = async (menue = menu) => {
  const { unmount } = await zeige(menue);
  await tippe('Ablauf planen');
  await waitFor(() => expect(saveMenuAblauf).toHaveBeenCalled());
  const plan = gespeichert();
  unmount();
  saveMenuAblauf.mockClear();
  schaetzeAblaufprofile.mockClear();
  return plan;
};

describe('Ablauf des Abends am Menü', () => {
  const cryptoVorher = global.crypto;
  beforeAll(() => { global.TextEncoder = global.TextEncoder || NodeTextEncoder; });
  beforeEach(() => {
    // Nur das Datum steht still, Timer laufen weiter
    jest.useFakeTimers({ doNotFake: ['setTimeout', 'clearTimeout', 'setInterval', 'clearInterval', 'setImmediate', 'clearImmediate', 'queueMicrotask', 'nextTick', 'performance', 'requestAnimationFrame', 'cancelAnimationFrame'] });
    stelleUhr(2026, 11, 22, 10, 0);
    global.crypto = { subtle: webcrypto.subtle };
    canEditMenu.mockReturnValue(true);
    canEditRecipes.mockReturnValue(true);
    saveMenuAblauf.mockResolvedValue();
    saveMenuGangZeiten.mockResolvedValue();
    setzeProfile('a', 'b');
    ladeGeltendeProfile.mockImplementation(async (rezepte) => new Map([...profile].filter(([id]) => rezepte.some((r) => r.id === id))));
    breite(1200);
  });
  afterEach(() => {
    jest.useRealTimers();
    global.crypto = cryptoVorher;
    breite(1024);
  });

  describe('planen', () => {
    it('ein Tipp genügt, wenn Uhrzeiten und Abläufe da sind; ohne KI-Aufruf', async () => {
      await zeige();
      await tippe('Ablauf planen');
      expect(await within(fenster()).findByRole('heading', { name: 'Als Nächstes' })).toBeInTheDocument();
      expect(within(fenster()).getAllByText('Gemüse schneiden').length).toBeGreaterThan(0);
      expect(within(fenster()).getByText('Kochen bis zum ersten Gang')).toBeInTheDocument();
      expect(schaetzeAblaufprofile).not.toHaveBeenCalled();
      expect(ladeGeltendeProfile).toHaveBeenCalledTimes(1);
      expect(saveMenuAblauf).toHaveBeenCalledWith('m1', expect.objectContaining({ version: 3, personen: 1, rechenTage: { '2026-12-22': 1 } }));
    });

    it('ist die Vorarbeit eine Stunde vor dem ersten Gang getan, steht das über dem Plan', async () => {
      const mitStufen = (id) => abschnitte[id].map((abschnitt, i) => ({ ...abschnitt, stufe: i === 0 ? 'kuehl' : 'kurz' }));
      profile = new Map(['a', 'b'].map((id) => [id, { teil: 'ki', abschnitte: mitStufen(id) }]));
      await zeige();
      await tippe('Ablauf planen');
      expect(await within(fenster()).findByText('Bis 18:30 Uhr ist die Vorarbeit getan. Danach kommen nur noch die letzten Schritte.')).toBeInTheDocument();
      expect(gespeichert().hinweise).toContainEqual({ art: 'vorarbeit_fertig', bis: 1110 });
      expect(ueberschriften()).toEqual(['Als Nächstes', 'Samstag, 9. Januar', 'Vor dem ersten Gang', 'Nach dem ersten Gang']);
    });

    it('steht der Tag schon in der Spalte davor, heißt die nächste bei nur einem Gang „Vor dem Essen“', async () => {
      profile = new Map([['a', { teil: 'ki', abschnitte: [ab('a1', 'Rühren', 20, 'hand', [], 5), ab('a2', 'Kühlen', 180, 'kalt', ['a1'], 5), ab('a3', 'Anrichten', 5, 'hand', ['a2'], 5)] }]]);
      await zeige({ ...menu, sections: menu.sections.slice(0, 1), gangZeiten: zeiten.slice(0, 1) });
      await tippe('Ablauf planen');
      expect(await within(fenster()).findByText('Kochen bis zum Essen')).toBeInTheDocument();
      expect(ueberschriften()).toEqual(['Als Nächstes', 'Samstag, 9. Januar', 'Vor dem Essen']);
    });

    it('ohne Uhrzeiten fragt er zuerst danach und plant nach dem Speichern weiter', async () => {
      await zeige(ohneZeiten);
      await tippe('Ablauf planen');
      expect(screen.queryByRole('dialog', { name: 'Ablauf' })).not.toBeInTheDocument();
      fireEvent.change(screen.getByLabelText('Uhrzeit für Vorspeise'), { target: { value: '19:30' } });
      await tippe('Speichern');
      expect(await within(fenster()).findByRole('heading', { name: 'Als Nächstes' })).toBeInTheDocument();
      expect(gespeichert().gaenge.map(({ beginn }) => beginn)).toEqual([1170, 1215]);
    });

    it('bricht man die Uhrzeiten ab, passiert nichts; späteres Ändern der Zeiten plant nicht ungefragt', async () => {
      await zeige(ohneZeiten);
      await tippe('Ablauf planen');
      await act(async () => { fireEvent.keyDown(document, { key: 'Escape' }); });
      await waitFor(() => expect(screen.queryByLabelText('Uhrzeit für Vorspeise')).not.toBeInTheDocument());
      await tippe('Uhrzeiten festlegen');
      fireEvent.change(screen.getByLabelText('Uhrzeit für Vorspeise'), { target: { value: '19:30' } });
      await tippe('Speichern');
      expect(saveMenuAblauf).not.toHaveBeenCalled();
    });

    it('scheitert das Speichern, bleibt der Plan zu sehen, mit Meldung', async () => {
      jest.spyOn(console, 'error').mockImplementation(() => {});
      saveMenuAblauf.mockRejectedValue(new Error('permission-denied'));
      await zeige();
      await tippe('Ablauf planen');
      expect(await screen.findByRole('alert')).toHaveTextContent('Der Ablauf konnte nicht gespeichert werden.');
      expect(within(fenster()).getByRole('heading', { name: 'Als Nächstes' })).toBeInTheDocument();
    });

    it('ohne Netz wartet die Ansicht nicht auf das Speichern', async () => {
      saveMenuAblauf.mockReturnValue(new Promise(() => {}));
      await zeige();
      await tippe('Ablauf planen');
      expect(await within(fenster()).findByRole('heading', { name: 'Als Nächstes' })).toBeInTheDocument();
      expect(within(fenster()).queryByRole('status')).not.toBeInTheDocument();
    });

    it('lassen sich die Abläufe nicht lesen, sagt sie es und bietet einen zweiten Versuch', async () => {
      ladeGeltendeProfile.mockRejectedValueOnce(new Error('offline'));
      await zeige();
      await tippe('Ablauf planen');
      expect(await screen.findByRole('alert')).toHaveTextContent('konnten nicht geladen werden');
      await tippe('Neu berechnen');
      expect(await within(fenster()).findByRole('heading', { name: 'Als Nächstes' })).toBeInTheDocument();
    });
  });

  describe('Rezepte ohne Ablauf', () => {
    it('fragt vor der Schätzung und plant danach selbst weiter', async () => {
      setzeProfile('a');
      schaetzeAblaufprofile.mockImplementation(async (ids) => {
        setzeProfile('a', 'b');
        return { profile: Object.fromEntries(ids.map((id) => [id, profile.get(id)])), uebersprungen: [], fehlgeschlagen: [], fehlerGruende: {} };
      });
      await zeige();
      await tippe('Ablauf planen');
      expect(await screen.findByText('Für ein Rezept fehlt noch der Ablauf')).toBeInTheDocument();
      expect(schaetzeAblaufprofile).not.toHaveBeenCalled();
      await tippe('Ablauf schätzen');
      expect(await within(fenster()).findByRole('heading', { name: 'Als Nächstes' })).toBeInTheDocument();
      expect(schaetzeAblaufprofile.mock.calls).toEqual([[['b']]]);
    });

    it('ohne das Rezept planen geht auch; der Plan sagt, was fehlt, und „Zu zweit“ fragt nicht erneut', async () => {
      setzeProfile('a');
      await zeige();
      await tippe('Ablauf planen');
      await screen.findByText('Für ein Rezept fehlt noch der Ablauf');
      await tippe('Ohne dieses Rezept planen');
      expect(await screen.findByText('Nicht im Plan, weil der Ablauf fehlt: Reh.')).toBeInTheDocument();
      expect(gespeichert().ohne).toEqual(['b']);
      await tippe(screen.getByRole('radio', { name: 'Zu zweit' }));
      await waitFor(() => expect(gespeichert().personen).toBe(2));
      expect(gespeichert().rechenTage).toEqual({ '2026-12-22': 2 });
      expect(schaetzeAblaufprofile).not.toHaveBeenCalled();
    });

    it('scheitert die Schätzung, steht der Grund am Rezept', async () => {
      setzeProfile('a');
      schaetzeAblaufprofile.mockRejectedValue(Object.assign(new Error('zu viele'), { code: 'functions/resource-exhausted' }));
      await zeige();
      await tippe('Ablauf planen');
      await screen.findByText('Für ein Rezept fehlt noch der Ablauf');
      await tippe('Ablauf schätzen');
      const zeile = await screen.findByText(/Limit|limit/);
      expect(zeile.closest('li')).toHaveTextContent('Reh');
      expect(saveMenuAblauf).not.toHaveBeenCalled();
    });

    it.each([
      ['unbrauchbar', 'kiUngueltig'],
      ['schon früher gescheitert, ohne neue Chance', 'fehlversuch'],
    ])('Schätzung %s: danach bleibt nur „Ohne dieses Rezept planen“', async (_was, grund) => {
      setzeProfile('a');
      schaetzeAblaufprofile.mockResolvedValue({ profile: {}, uebersprungen: [], fehlgeschlagen: ['b'], fehlerGruende: { b: grund } });
      await zeige();
      await tippe('Ablauf planen');
      await screen.findByText('Für ein Rezept fehlt noch der Ablauf');
      await tippe('Ablauf schätzen');
      expect(await screen.findByText('Diese Rezepte lassen sich gerade nicht einschätzen. Du kannst ohne sie planen.')).toBeInTheDocument();
      expect(screen.queryByRole('button', { name: /schätzen/ })).not.toBeInTheDocument();
      expect(knopf('Ohne dieses Rezept planen')).toBeInTheDocument();
    });

    it('ein Rezept ohne Schritte bietet sie gar nicht erst zum Schätzen an', async () => {
      setzeProfile('a');
      await zeige(menu, { recipes: [recipes[0], { ...recipes[1], steps: [] }] });
      await tippe('Ablauf planen');
      await screen.findByText('Für ein Rezept fehlt noch der Ablauf');
      expect(screen.queryByRole('button', { name: /schätzen/ })).not.toBeInTheDocument();
    });
  });

  describe('gespeicherter Plan', () => {
    it('öffnet ohne neue Rechnung und ohne Abfrage der Uhrzeiten', async () => {
      const ablauf = await rechne();
      await zeige({ ...menu, ablauf });
      expect(screen.queryByText('Der Ablauf passt nicht mehr zum Menü.')).not.toBeInTheDocument();
      await tippe('Ablauf ansehen');
      expect(within(fenster()).getByRole('heading', { name: 'Als Nächstes' })).toBeInTheDocument();
      await waitFor(() => expect(ladeGeltendeProfile).toHaveBeenCalled());
      expect(screen.queryByText('Der Ablauf ist nicht mehr aktuell')).not.toBeInTheDocument();
      expect(saveMenuAblauf).not.toHaveBeenCalled();
    });

    it.each([
      ['ein Rezept', () => ({ props: { recipes: [recipes[0], { ...recipes[1], steps: ['Anders kochen'] }] } })],
      ['die Portionen', () => ({ menue: { portionCounts: { a: 8 } } })],
      ['eine Uhrzeit', () => ({ menue: { gangZeiten: [zeiten[0], { ...zeiten[1], beginn: 1260 }] } })],
    ])('%s geändert: veraltet, mit „Neu berechnen“', async (_was, aenderung) => {
      const ablauf = await rechne();
      const { menue = {}, props } = aenderung();
      await zeige({ ...menu, ...menue, ablauf }, props);
      expect(await screen.findByText('Der Ablauf passt nicht mehr zum Menü.')).toBeInTheDocument();
      await tippe('Ablauf ansehen');
      expect(within(fenster()).getByText('Der Ablauf ist nicht mehr aktuell')).toBeInTheDocument();
      expect(saveMenuAblauf).not.toHaveBeenCalled();
      await tippe('Neu berechnen');
      await waitFor(() => expect(saveMenuAblauf).toHaveBeenCalled());
      await waitFor(() => expect(screen.queryByText('Der Ablauf ist nicht mehr aktuell')).not.toBeInTheDocument());
    });

    it('ein neu geschätzter oder bestätigter Ablauf fällt beim Öffnen auf', async () => {
      const ablauf = await rechne();
      profile = new Map([...profile, ['b', { teil: 'autor', abschnitte: abschnitte.b.map((a) => ({ ...a, minuten: a.minuten + 5 })) }]]);
      await zeige({ ...menu, ablauf });
      await tippe('Ablauf ansehen');
      expect(await screen.findByText('Der Ablauf ist nicht mehr aktuell')).toBeInTheDocument();
    });

    it('kam ein Gang ohne Uhrzeit dazu, fragt „Neu berechnen“ zuerst danach', async () => {
      const ablauf = await rechne();
      await zeige({ ...menu, sections: [...menu.sections, { name: 'Dessert', recipeIds: ['a'] }], ablauf });
      await tippe('Ablauf ansehen');
      await screen.findByText('Der Ablauf ist nicht mehr aktuell');
      await tippe('Neu berechnen');
      expect(screen.getByLabelText('Uhrzeit für Dessert')).toBeInTheDocument();
      expect(saveMenuAblauf).not.toHaveBeenCalled();
      await tippe('Speichern');
      await waitFor(() => expect(gespeichert().gaenge).toHaveLength(3));
    });

    it('eine Uhrzeit in der Ansicht geändert rechnet gleich neu', async () => {
      const ablauf = await rechne();
      await zeige({ ...menu, ablauf });
      await tippe('Ablauf ansehen');
      await tippe(within(fenster()).getByRole('button', { name: /20:30/ }));
      fireEvent.change(screen.getByLabelText('Uhrzeit für Hauptspeise'), { target: { value: '21:00' } });
      await tippe('Speichern');
      await waitFor(() => expect(saveMenuAblauf).toHaveBeenCalled());
      expect(gespeichert().gaenge[1].beginn).toBe(1260);
    });

    it('ein Plan aus einer anderen App-Version wird neu gerechnet statt falsch gezeigt', async () => {
      const ablauf = await rechne();
      await zeige({ ...menu, ablauf: { ...ablauf, version: 99 } });
      expect(knopf('Ablauf planen')).toBeInTheDocument();
    });
  });

  describe('wer was sieht', () => {
    it('ohne Schreibrecht am Menü: ansehen ja, rechnen und Uhrzeiten ändern nein', async () => {
      const ablauf = await rechne();
      canEditMenu.mockReturnValue(false);
      await zeige({ ...menu, portionCounts: { a: 8 }, ablauf }, { currentUser: { id: 'u2', role: 'read' } });
      await tippe('Ablauf ansehen');
      expect(await within(fenster()).findByText('Der Ablauf ist nicht mehr aktuell')).toBeInTheDocument();
      expect(within(fenster()).queryByRole('button', { name: 'Neu berechnen' })).not.toBeInTheDocument();
      expect(within(fenster()).queryByRole('radio', { name: 'Zu zweit' })).not.toBeInTheDocument();
      expect(within(fenster()).queryByRole('button', { name: /19:30/ })).not.toBeInTheDocument();
      expect(within(fenster()).getAllByText('19:30').length).toBeGreaterThan(0);
    });

    it('fehlt der Person ein Rezept des Menüs, behauptet die Ansicht nicht „veraltet“', async () => {
      const ablauf = await rechne();
      canEditMenu.mockReturnValue(false);
      await zeige({ ...menu, ablauf }, { currentUser: { id: 'u2', role: 'read' }, recipes: [recipes[0]] });
      await tippe('Ablauf ansehen');
      expect(within(fenster()).getAllByText('Reh würzen').length).toBeGreaterThan(0);
      await act(async () => { await new Promise((r) => { setTimeout(r, 20); }); });
      expect(screen.queryByText('Der Ablauf ist nicht mehr aktuell')).not.toBeInTheDocument();
    });

    it.each([
      ['Gäste', { currentUser: { id: 'g1', role: 'guest', isGuest: true } }],
      ['die Freigabe-Seite', { currentUser: null, isSharedView: true }],
    ])('%s sehen nur die Uhrzeiten, keinen Ablauf', async (_wer, props) => {
      const ablauf = await rechne();
      await zeige({ ...menu, ablauf }, props);
      expect(screen.queryByRole('button', { name: /^Ablauf/ })).not.toBeInTheDocument();
      expect(screen.getByText('19:30 Uhr')).toBeInTheDocument();
    });

    it('ohne Plan sehen andere keinen Knopf', async () => {
      canEditMenu.mockReturnValue(false);
      await zeige();
      expect(screen.queryByRole('button', { name: /^Ablauf/ })).not.toBeInTheDocument();
    });

    it('ein leeres Menü hat keinen Knopf', async () => {
      await zeige({ ...ohneZeiten, sections: [] });
      expect(screen.queryByRole('button', { name: /^Ablauf/ })).not.toBeInTheDocument();
    });
  });

  describe('Zeit', () => {
    it('geht es mit den Uhrzeiten nicht auf, steht ein Satz statt eines Plans; „Zu zweit“ bleibt wählbar', async () => {
      const eng = { ...menu, sections: [{ name: 'Vorspeise', recipeIds: ['a', 'b'] }], gangZeiten: [zeiten[0]] };
      // Zwei Handarbeiten, die beide genau vor dem Servieren enden müssen
      profile = new Map(['a', 'b'].map((id) => [id, { teil: 'ki', abschnitte: [ab('x', `Schritt ${id}`, 40, 'hand', [], 0)] }]));
      await zeige(eng);
      await tippe('Ablauf planen');
      expect(await screen.findByRole('alert')).toHaveTextContent('Mit diesen Uhrzeiten geht der Ablauf nicht auf.');
      expect(saveMenuAblauf).not.toHaveBeenCalled();
      expect(screen.getByRole('radio', { name: 'Allein' })).toBeChecked();
      await tippe(screen.getByRole('radio', { name: 'Zu zweit' }));
      await waitFor(() => expect(gespeichert()?.personen).toBe(2));
    });

    it('während des Kochens zeigt sie, was jetzt dran ist', async () => {
      const ablauf = await rechne();
      const [erste] = ablauf.zeilen;
      stelleUhr(2027, 0, 9, 0, erste.von + 1);
      await zeige({ ...menu, ablauf });
      await tippe('Ablauf ansehen');
      expect(within(fenster()).getByRole('region', { name: 'Jetzt' })).toHaveTextContent('Gemüse schneiden');
      expect(knopf('Noch nicht angefangen? Ab jetzt neu berechnen')).toBeInTheDocument();
    });

    it('reicht die Zeit nicht mehr, sagt der Plan, wann es hätte losgehen müssen', async () => {
      stelleUhr(2027, 0, 9, 19, 20);
      await zeige();
      await tippe('Ablauf planen');
      expect(await screen.findByText(/Ab jetzt reicht die Zeit nicht mehr\. Nach Plan ging es los: Samstag, 9\. Januar, \d\d:\d\d Uhr\./)).toBeInTheDocument();
      expect(gespeichert().zuSpaet).toBe(true);
    });

    it('nach dem Essen bleibt der Plan lesbar, ohne „Als Nächstes“', async () => {
      const ablauf = await rechne();
      stelleUhr(2027, 0, 10, 12, 0);
      await zeige({ ...menu, ablauf });
      await tippe('Ablauf ansehen');
      expect(within(fenster()).queryByRole('heading', { name: 'Als Nächstes' })).not.toBeInTheDocument();
      expect(within(fenster()).getByText('Gemüse schneiden')).toBeInTheDocument();
    });
  });

  describe('Handy, Sprache, Bedienung', () => {
    it('auf dem Handy ist nur der Block mit dem nächsten Schritt offen, die anderen klappen auf', async () => {
      breite(390);
      const ablauf = await rechne();
      await zeige({ ...menu, ablauf });
      await tippe('Ablauf ansehen');
      const bloecke = within(fenster()).getAllByRole('button', { expanded: false });
      expect(within(fenster()).getAllByRole('button', { expanded: true })).toHaveLength(1);
      expect(bloecke.length).toBeGreaterThan(0);
      await tippe(bloecke[0]);
      expect(bloecke[0]).toHaveAttribute('aria-expanded', 'true');
    });

    it('auf Englisch ist alles englisch, auch die Schritte', async () => {
      const ablauf = await rechne();
      await zeige({ ...menu, ablauf }, {}, { sprache: 'en', inhalteUebersetzen: true });
      await tippe('View cooking plan');
      const dialog = screen.getByRole('dialog');
      expect(within(dialog).getAllByText('Cut the vegetables').length).toBeGreaterThan(0);
      expect(dialog.querySelector('.menue-ablauf-datum')).toHaveTextContent(/^Saturday,? (9 January|January 9)$/);
      expect(dialog).not.toHaveTextContent(/Uhr|Handarbeit|Nächstes/);
    });

    it('Escape schließt zuerst die Uhrzeiten, dann die Ansicht', async () => {
      const ablauf = await rechne();
      await zeige({ ...menu, ablauf });
      await tippe('Ablauf ansehen');
      await tippe(within(fenster()).getByRole('button', { name: /19:30/ }));
      await act(async () => { fireEvent.keyDown(document, { key: 'Escape' }); });
      await waitFor(() => expect(screen.queryByLabelText('Uhrzeit für Vorspeise')).not.toBeInTheDocument());
      expect(fenster()).toBeInTheDocument();
      await act(async () => { fireEvent.keyDown(document, { key: 'Escape' }); });
      await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
    });
  });
});
