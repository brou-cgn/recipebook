import { webcrypto } from 'crypto';
import { TextEncoder as NodeTextEncoder } from 'util';
import { act, cleanup, fireEvent, screen, waitFor, within } from '@testing-library/react';
import { renderWithProviders } from '../test-utils';
import MenuDetail from './MenuDetail';
import { ab } from '../utils/ablauf/__fixtures__/profil';
import { ladeGeltendeProfile } from '../utils/ablaufprofil/laden';
import { schaetzeAblaufprofile } from '../utils/ablaufprofil/callables';
import { defaultButtonIcon } from '../utils/defaultButtonIcons';
import { canDirectlyEditRecipe, canEditMenu, canEditRecipes } from '../utils/userManagement';
import { saveMenuAblauf, saveMenuAblaufHaken, saveMenuGangZeiten } from '../utils/menuFirestore';
import { saveRecipeMiseZeile } from '../utils/recipeFirestore';

jest.mock('./RecipeCard', () => ({ recipe }) => <span>{recipe.title}</span>);
jest.mock('../utils/ablaufprofil/laden', () => ({ ladeGeltendeProfile: jest.fn() }));
jest.mock('../utils/ablaufprofil/callables', () => ({ schaetzeAblaufprofile: jest.fn() }));
jest.mock('../utils/userFavorites', () => ({ getUserFavorites: () => Promise.resolve([]) }));
jest.mock('../utils/menuFavorites', () => ({ getUserMenuFavorites: () => Promise.resolve([]) }));
let mockIcons = {};
jest.mock('../utils/customLists', () => ({
  getButtonIcons: () => Promise.resolve({}),
  getCustomLists: () => Promise.resolve({ conversionTable: [] }),
  getEffectiveIcon: (_icons, key) => mockIcons[key] || '',
  getDarkModePreference: () => false,
}));
jest.mock('../utils/userManagement', () => ({ canEditMenu: jest.fn(), canDeleteMenu: () => false, canEditRecipes: jest.fn(), canDirectlyEditRecipe: jest.fn() }));
jest.mock('../utils/menuFirestore', () => ({
  getSharedMenuWeine: () => Promise.resolve({ event: [], menue: [] }),
  saveMenuWeinbegleitung: jest.fn(),
  saveMenuGangZeiten: jest.fn(),
  saveMenuAblauf: jest.fn(),
  saveMenuAblaufHaken: jest.fn(),
}));
jest.mock('../utils/recipeFirestore', () => ({ saveRecipeMiseZeile: jest.fn() }));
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
/** So sieht der Plan aus, wenn jemand die Mise en Place gelöscht hat. Sie hat ihre eigenen Tests, die anderen schauen auf die Gerichte. */
const ohneMise = (plan) => ({ ...plan, ereignisse: [], zeilen: plan.zeilen.filter(({ art }) => art !== 'ereignis') });
const breite = (px) => {
  Object.defineProperty(window, 'innerWidth', { writable: true, configurable: true, value: px });
};
const stelleUhr = (...datum) => jest.setSystemTime(new Date(...datum));

/** Rechnet einmal und gibt den gespeicherten Plan zurück. */
const rechne = async (menue = menu, props) => {
  const { unmount } = await zeige(menue, props);
  await tippe('Ablauf planen');
  await waitFor(() => expect(saveMenuAblauf).toHaveBeenCalled());
  const plan = ohneMise(gespeichert());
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

  describe('Knopf in der Kopfleiste', () => {
    afterEach(() => { mockIcons = {}; });

    it('steht als Symbol neben der Einkaufsliste, gleich gestaltet; Tooltip und Name sagen, ob es schon einen Plan gibt', async () => {
      const { unmount } = await zeige();
      const einkauf = knopf('Einkaufsliste öffnen');
      expect(einkauf.nextElementSibling).toBe(knopf('Ablauf planen'));
      expect(knopf('Ablauf planen')).toHaveClass(...einkauf.classList);
      expect(knopf('Ablauf planen')).toHaveAttribute('title', 'Ablauf planen');
      expect(knopf('Ablauf planen')).toHaveTextContent(/^$/);
      expect(knopf('Ablauf planen').querySelector('img')).toHaveAttribute('src', defaultButtonIcon('menueAblauf'));
      unmount();
      const ablauf = await rechne();
      await zeige({ ...menu, ablauf });
      expect(knopf('Einkaufsliste öffnen').nextElementSibling).toBe(knopf('Ablauf ansehen'));
      expect(screen.queryByRole('button', { name: 'Ablauf planen' })).not.toBeInTheDocument();
    });

    it('zeigt das eingerichtete Icon, auch eines aus Text', async () => {
      mockIcons = { menueAblauf: 'data:image/png;base64,QUJD', menueUhrzeiten: 'Uhr' };
      await zeige(ohneZeiten);
      expect(knopf('Ablauf planen').querySelector('img')).toHaveAttribute('src', 'data:image/png;base64,QUJD');
      expect(knopf('Uhrzeiten festlegen')).toHaveTextContent('Uhr');
    });

    it('auf der Freigabe-Seite gibt es ihn nicht', async () => {
      await zeige({ ...menu, shareId: 's1' }, { isSharedView: true });
      expect(screen.queryByRole('button', { name: /^Ablauf/ })).not.toBeInTheDocument();
    });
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
      expect(saveMenuAblauf).toHaveBeenCalledWith('m1', expect.objectContaining({ version: 12, personen: 1, vorbereitung: { tage: 0, amTag: [] }, rechenTage: { '2026-12-22': 1 } }), undefined);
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

    it('liest auch einen frisch geschätzten Ablauf wie einen geladenen: Der Grill heizt erst fürs Reh, nicht fürs Einrichten', async () => {
      setzeProfile('a');
      const reh = [ab('b1', 'Grill einrichten', 15, 'hand+grill', [], 30, { stufe: 'kurz' }), ab('b2', 'Reh grillen', 10, 'grill', ['b1'], 5, { stufe: 'sofort' })];
      schaetzeAblaufprofile.mockResolvedValue({ profile: { b: { teil: 'ki', abschnitte: reh } }, uebersprungen: [], fehlgeschlagen: [], fehlerGruende: {} });
      await zeige();
      await tippe('Ablauf planen');
      await screen.findByText('Für ein Rezept fehlt noch der Ablauf');
      await tippe('Ablauf schätzen');
      expect(await within(fenster()).findByRole('heading', { name: 'Als Nächstes' })).toBeInTheDocument();
      expect(gespeichert().zeilen.filter(({ art }) => art === 'vorheizen').map(({ abschnitt }) => abschnitt)).toEqual(['b2']);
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

    it('gleich wieder geschlossen, liest der Vergleich die Abläufe der Rezepte nicht mehr', async () => {
      const ablauf = await rechne();
      ladeGeltendeProfile.mockClear();
      let weiter;
      const gebremst = new Promise((r) => { weiter = r; });
      global.crypto = { subtle: { digest: async (...teile) => { await gebremst; return webcrypto.subtle.digest(...teile); } } };
      const { unmount } = await zeige({ ...menu, ablauf });
      await tippe('Ablauf ansehen');
      unmount();
      weiter();
      await new Promise((r) => { setTimeout(r, 30); });
      expect(ladeGeltendeProfile).not.toHaveBeenCalled();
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

    describe('nach älteren Regeln gerechnet', () => {
      const TITEL = 'Neu: Mise en Place nach allen Vorbereitungen';
      const alterPlan = async () => {
        const { regelStand, ...ablauf } = await rechne();
        expect(regelStand).toBe(4);
        return ablauf;
      };

      it('gilt der Plan weiter, und die Ansicht bietet „Neu berechnen“ an', async () => {
        await zeige({ ...menu, ablauf: await alterPlan() });
        expect(screen.queryByText('Der Ablauf passt nicht mehr zum Menü.')).not.toBeInTheDocument();
        await tippe('Ablauf ansehen');
        expect(within(fenster()).getByRole('heading', { name: TITEL })).toBeInTheDocument();
        expect(within(fenster()).getByText(/^Dieser Plan ist nach älteren Regeln gerechnet\./)).toBeInTheDocument();
        await tippe('Neu berechnen');
        await waitFor(() => expect(gespeichert().regelStand).toBe(4));
        expect(gespeichert().ereignisse).toMatchObject([{ id: 'mise', name: 'Mise en Place' }]);
        await waitFor(() => expect(screen.queryByText(TITEL)).not.toBeInTheDocument());
      });

      it('gelöscht kommt die Mise en Place nicht wieder, also bringt neu rechnen nichts', async () => {
        const ablauf = { ...ohneMise(await alterPlan()), regelStand: 3 };
        await zeige({ ...menu, ablauf });
        await tippe('Ablauf ansehen');
        expect(screen.queryByText(TITEL)).not.toBeInTheDocument();
      });

      it('hat sich auch das Menü geändert, geht diese Meldung vor', async () => {
        await zeige({ ...menu, portionCounts: { a: 8 }, ablauf: await alterPlan() });
        await tippe('Ablauf ansehen');
        expect(await screen.findByText('Der Ablauf ist nicht mehr aktuell')).toBeInTheDocument();
        expect(screen.queryByText(TITEL)).not.toBeInTheDocument();
      });

      it('wer schon kocht oder nur mitliest, sieht davon nichts', async () => {
        const ablauf = await alterPlan();
        stelleUhr(2027, 0, 9, 19, 0);
        const { unmount } = await zeige({ ...menu, ablauf });
        await tippe('Ablauf ansehen');
        expect(ueberschriften()).toContain('Jetzt');
        expect(screen.queryByText(TITEL)).not.toBeInTheDocument();
        unmount();
        stelleUhr(2026, 11, 22, 10, 0);
        canEditMenu.mockReturnValue(false);
        await zeige({ ...menu, ablauf }, { currentUser: { id: 'u2', role: 'read' } });
        await tippe('Ablauf ansehen');
        expect(ueberschriften()).toContain('Als Nächstes');
        expect(screen.queryByText(TITEL)).not.toBeInTheDocument();
      });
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

  describe('Mise en Place', () => {
    const vieleZutaten = { recipes: recipes.map((x) => ({ ...x, ingredients: Array(18).fill('Salz') })) };
    const ihre = ({ zeilen }) => zeilen.find(({ ereignis }) => ereignis === 'mise');
    const zeile = ({ zeilen }, id) => zeilen.find(({ art, abschnitt }) => art === 'abschnitt' && abschnitt === id);
    /** Gemüse schneiden (a1) ist Vorbereitung, der Abend beginnt mit dem Kochen der Suppe */
    const beginnt = (plan) => zeile(plan, 'a2').von;
    const kochen = async (wer, personen) => {
      await tippe(screen.getByRole('radio', { name: wer }));
      await waitFor(() => expect(gespeichert().personen).toBe(personen));
    };
    const zuZweit = () => kochen('Zu zweit', 2);
    const allein = () => kochen('Allein', 1);

    it('steht in jedem neuen Plan nach allen Vorbereitungen und sagt, was zu tun ist', async () => {
      await zeige();
      await tippe('Ablauf planen');
      await waitFor(() => expect(saveMenuAblauf).toHaveBeenCalled());
      const plan = gespeichert();
      expect(plan.ereignisse).toEqual([{
        id: 'mise', name: 'Mise en Place', minuten: 5, personen: 1, von: null, bis: null, unterbrechbar: true, bezug: { lage: 'vor', abstand: 0, kochbeginn: true }, automatisch: true,
      }]);
      expect(ihre(plan).bis).toBe(beginnt(plan));
      expect(zeile(plan, 'a1').bis).toBeLessThanOrEqual(ihre(plan).von);
      const eintrag = within(fenster()).getByText('Mise en Place').closest('li');
      expect(eintrag).toHaveTextContent('nach allen Vorbereitungen');
      expect(within(eintrag).getByText('Zutaten, Vorbereitetes und Geräte bereitstellen, abwiegen. Gekühltes bleibt im Kühlschrank.')).toBeInTheDocument();
    });

    describe('was bereitstehen muss', () => {
      const kochbar = [
        { ...recipes[0], ingredients: ['2 Möhren', '1 l Brühe', 'Salz'], steps: ['Das Gemüse schneiden: Möhren würfeln.', 'In der Brühe kochen und salzen.'] },
        { ...recipes[1], ingredients: ['1 kg Rehrücken', '4 Zweige Thymian'], steps: ['Das Reh würzen und mit dem Thymian braten.'] },
      ];
      const punkte = (bereich) => within(bereich).getAllByRole('listitem').map((punkt) => punkt.textContent);
      beforeEach(() => { profile.get('a').abschnitte = [abschnitte.a[0], { ...abschnitte.a[1], schritte: [2] }]; });
      afterEach(() => { profile.get('a').abschnitte = abschnitte.a; });
      const mitPlan = async (props = { recipes: kochbar }) => {
        const { unmount } = await zeige({ ...menu, portionCounts: { a: 8 } }, { recipes: kochbar });
        // Mehrere Pläne in einem Test: auf diesen warten, nicht auf den vorigen (fiel unter Last auf)
        saveMenuAblauf.mockClear();
        await tippe('Ablauf planen');
        await waitFor(() => expect(saveMenuAblauf).toHaveBeenCalled());
        const ablauf = gespeichert();
        unmount();
        return { ablauf, oeffne: async () => { await zeige({ ...menu, portionCounts: { a: 8 }, ablauf }, props); await tippe('Ablauf ansehen'); } };
      };

      it('in der Liste der Schritte zum Aufklappen: Vorbereitetes und Zutaten in den Mengen des Abends', async () => {
        const { oeffne } = await mitPlan();
        await oeffne();
        const klappe = within(fenster()).getByText('Das muss bereitstehen (5)').closest('details');
        expect(klappe).not.toHaveAttribute('open');
        expect([...klappe.querySelectorAll('.ablauf-mise-titel')].map((x) => x.textContent)).toEqual(['Suppe', 'Reh']);
        expect([...klappe.querySelectorAll('li')].map((x) => x.textContent)).toEqual(['Gemüse vorbereitet', '2 l Brühe', 'Salz', '1 kg Rehrücken', '4 Zweige Thymian']);
        expect(within(klappe).getByText('Aus den Rezepttexten abgeleitet. Schau im Zweifel ins Rezept.')).toBeInTheDocument();
      });

      it('Vorbereitetes heißt nach dem, was daliegt, nicht nach dem Schritt', async () => {
        const mitNamen = (kurz, ergebnis) => ({ ...abschnitte.a[0], kurz: { de: kurz, en: kurz, fr: kurz }, ...(ergebnis ? { ergebnis: { de: ergebnis, en: `${ergebnis} (en)`, fr: `${ergebnis} (fr)` } } : {}) });
        const zuerst = async (props) => {
          const { oeffne } = await mitPlan(props);
          await oeffne();
          const text = within(fenster()).getByText(/^Das muss bereitstehen/).closest('details').querySelector('li').textContent;
          cleanup();
          return text;
        };
        const [, kochen] = profile.get('a').abschnitte;
        profile.get('a').abschnitte = [mitNamen('Sud einkochen lassen', 'Suppensud'), kochen];
        expect(await zuerst()).toBe('Suppensud vorbereitet');
        // Kein Name am Ablauf und keiner, der sicher im Kurztext steckt
        profile.get('a').abschnitte = [mitNamen('Mit Wein ablöschen'), kochen];
        expect(await zuerst()).toBe('Ergebnis von „Mit Wein ablöschen“ vorbereitet');
        // Heißt es wie das Rezept, steht der Titel nur bei denen, die es lesen dürfen
        profile.get('a').abschnitte = [mitNamen('Mit Wein ablöschen', 'Suppe'), kochen];
        expect(await zuerst()).toBe('Suppe vorbereitet');
        expect(await zuerst({ recipes: [kochbar[1]] })).toBe('Ergebnis von „Mit Wein ablöschen“ vorbereitet');
      });

      it('ist sie dran, offen unter der Karte', async () => {
        const { ablauf, oeffne } = await mitPlan();
        stelleUhr(2027, 0, 9, 0, ihre(ablauf).von + 1);
        await oeffne();
        const liste = within(fenster()).getByRole('heading', { name: 'Das muss bereitstehen' }).parentElement;
        expect(punkte(liste)).toContain('2 l Brühe');
        expect(punkte(liste)).toHaveLength(5);
      });

      it('von einem nicht geteilten Rezept nur das Vorbereitete', async () => {
        const { oeffne } = await mitPlan({ recipes: [kochbar[1]] });
        await oeffne();
        const klappe = within(fenster()).getByText('Das muss bereitstehen (3)').closest('details');
        expect(within(klappe).getByText('Weiteres Gericht')).toBeInTheDocument();
        expect(within(klappe).getByText('Die Zutaten siehst du nicht, weil dieses Rezept nicht mit dir geteilt ist.')).toBeInTheDocument();
      });

      describe('abhaken, ändern, entfernen', () => {
        const klappe = () => within(fenster()).getByText(/^Das muss bereitstehen/).closest('details');
        const zeilen = () => [...klappe().querySelectorAll('.ablauf-mise-was')].map((x) => x.textContent);
        const kaestchen = (name) => within(klappe()).getByRole('checkbox', { name });
        const imKlappe = (name) => within(klappe()).getByRole('button', { name });
        const inhalt = (name) => kaestchen(name).closest('.ablauf-mise-inhalt');
        const loeschknopf = (name) => within(klappe()).queryByRole('button', { name: `${name} entfernen` });
        /** Zieht die Zeile mit dem Finger oder der Maus um so viele Pixel nach links */
        const wische = (name, { weit = 100, maus = false } = {}) => act(async () => {
          if (maus) {
            fireEvent.mouseDown(inhalt(name), { clientX: 300, clientY: 10, button: 0 });
            fireEvent.mouseMove(window, { clientX: 300 - weit, clientY: 12 });
            fireEvent.mouseUp(window);
          } else {
            fireEvent.touchStart(inhalt(name), { touches: [{ clientX: 300, clientY: 10 }] });
            fireEvent.touchMove(inhalt(name), { touches: [{ clientX: 300 - weit, clientY: 12 }] });
            fireEvent.touchEnd(inhalt(name));
          }
        });
        const entferne = async (name) => {
          await wische(name);
          await tippe(loeschknopf(name));
        };
        /** Ändert den Text einer Zeile und beendet mit dieser Taste */
        const schreibe = async (name, text, taste = 'Enter') => {
          await tippe(imKlappe(`„${name}“ bearbeiten`));
          const feld = within(klappe()).getByRole('textbox');
          expect(feld).toHaveValue(name);
          await act(async () => { fireEvent.change(feld, { target: { value: text } }); });
          await act(async () => { fireEvent.keyDown(feld, { key: taste }); });
        };
        let ablauf;
        let ansichtNeu;
        /** Rezepte, wie sie nach dem Speichern aus Firestore kommen */
        const mitZeilen = (miseZeilen) => [{ ...kochbar[0], miseZeilen }, kochbar[1]];
        const oeffne = async (rezepte = kochbar, menue = {}) => {
          const { rerender } = await zeige({ ...menu, portionCounts: { a: 8 }, ablauf, ...menue }, { recipes: rezepte });
          ansichtNeu = (neue) => act(async () => { rerender(ansicht({ ...menu, portionCounts: { a: 8 }, ablauf, ...menue }, { recipes: neue })); });
          await tippe('Ablauf ansehen');
        };
        beforeEach(async () => {
          canDirectlyEditRecipe.mockImplementation((_user, x) => x?.id === 'a');
          saveRecipeMiseZeile.mockReset();
          saveRecipeMiseZeile.mockResolvedValue();
          saveMenuAblaufHaken.mockReset();
          saveMenuAblaufHaken.mockResolvedValue();
          ({ ablauf } = await mitPlan());
        });
        afterEach(() => { canDirectlyEditRecipe.mockReset(); });

        it('ein Haken steht am Menü, gilt nur für diese Zeile und zählt oben mit', async () => {
          await oeffne();
          await tippe(kaestchen('2 l Brühe'));
          expect(saveMenuAblaufHaken).toHaveBeenCalledWith('m1', 'mise|mise|a|zutat|brühe', expect.objectContaining({ fuer: '2027-01-09' }));
          expect(kaestchen('2 l Brühe')).toBeChecked();
          expect(kaestchen('Salz')).not.toBeChecked();
          expect(within(fenster()).getByText('Das muss bereitstehen (1 von 5)')).toBeInTheDocument();
          await tippe(kaestchen('2 l Brühe'));
          expect(saveMenuAblaufHaken).toHaveBeenLastCalledWith('m1', 'mise|mise|a|zutat|brühe', null);
          expect(within(fenster()).getByText('Das muss bereitstehen (5)')).toBeInTheDocument();
        });

        it('wer nicht planen darf, sieht die Haken nur', async () => {
          canEditMenu.mockReturnValue(false);
          await oeffne(kochbar, { ablaufHaken: { 'mise|mise|a|zutat|salz': { am: 1, fuer: '2027-01-09' } } });
          expect(kaestchen('Salz')).toBeChecked();
          expect(kaestchen('Salz')).toBeDisabled();
          cleanup();
          await oeffne();
          expect(within(klappe()).queryByRole('checkbox')).not.toBeInTheDocument();
        });

        it('ein anderer Text steht am Rezept, ohne die Menge, und ist sofort zu sehen', async () => {
          await oeffne();
          await schreibe('2 l Brühe', '2 l Gemüsebrühe');
          expect(saveRecipeMiseZeile).toHaveBeenCalledWith('a', 'zutat|brühe', { text: 'Gemüsebrühe' });
          expect(zeilen()).toEqual(['Gemüse vorbereitet', '2 l Gemüsebrühe', 'Salz', '1 kg Rehrücken', '4 Zweige Thymian']);
          expect(imKlappe('„2 l Gemüsebrühe“ bearbeiten')).toHaveFocus();
          await schreibe('Gemüse', 'Gewürfelte Möhren');
          expect(saveRecipeMiseZeile).toHaveBeenLastCalledWith('a', 'teil|gemüse schneiden', { text: 'Gewürfelte Möhren' });
          // Angekommen gilt nur noch, was am Rezept steht, auch von einem anderen Gerät
          await ansichtNeu(mitZeilen({ 'zutat|brühe': { text: 'Gemüsebrühe' }, 'teil|gemüse schneiden': { text: 'Gewürfelte Möhren' } }));
          expect(zeilen().slice(0, 2)).toEqual(['Gewürfelte Möhren vorbereitet', '2 l Gemüsebrühe']);
          await ansichtNeu(mitZeilen({ 'zutat|brühe': { text: 'Hühnerbrühe' } }));
          expect(zeilen().slice(0, 2)).toEqual(['Gemüse vorbereitet', '2 l Hühnerbrühe']);
        });

        it('Escape verwirft nur die Eingabe, leer kommt der ursprüngliche Text zurück', async () => {
          await oeffne(mitZeilen({ 'zutat|brühe': { text: 'Gemüsebrühe' } }));
          await schreibe('2 l Gemüsebrühe', 'Quatsch', 'Escape');
          expect(saveRecipeMiseZeile).not.toHaveBeenCalled();
          expect(zeilen()[1]).toBe('2 l Gemüsebrühe');
          await tippe(imKlappe('„2 l Gemüsebrühe“ bearbeiten'));
          const feld = within(klappe()).getByRole('textbox');
          expect(feld).toHaveAttribute('placeholder', '2 l Brühe');
          await act(async () => { fireEvent.change(feld, { target: { value: '' } }); });
          await act(async () => { fireEvent.blur(feld); });
          expect(saveRecipeMiseZeile).toHaveBeenCalledWith('a', 'zutat|brühe', null);
          expect(zeilen()[1]).toBe('2 l Brühe');
        });

        it('entfernt ist sie sofort weg, gespeichert wird nach dem Rückgängig-Fenster oder beim Schließen', async () => {
          await oeffne();
          await entferne('Salz');
          expect(zeilen()).not.toContain('Salz');
          expect(within(fenster()).getByText('Das muss bereitstehen (4)')).toBeInTheDocument();
          await tippe('Rückgängig');
          expect(zeilen()).toContain('Salz');
          await entferne('Salz');
          expect(saveRecipeMiseZeile).not.toHaveBeenCalled();
          cleanup();
          expect(saveRecipeMiseZeile).toHaveBeenCalledTimes(1);
          expect(saveRecipeMiseZeile).toHaveBeenCalledWith('a', 'zutat|salz', { weg: true });
        });

        it('was entfernt ist, bleibt es im nächsten Ablauf und lässt sich dort zurückholen', async () => {
          await oeffne(mitZeilen({ 'zutat|salz': { text: 'Meersalz', weg: true }, 'zutat|brühe': { weg: true } }));
          expect(zeilen()).toEqual(['Gemüse vorbereitet', '1 kg Rehrücken', '4 Zweige Thymian']);
          await tippe(imKlappe('2 entfernte Zeilen zurückholen'));
          expect(saveRecipeMiseZeile.mock.calls).toEqual([['a', 'zutat|brühe', null], ['a', 'zutat|salz', { text: 'Meersalz' }]]);
          expect(zeilen()).toEqual(['Gemüse vorbereitet', '2 l Brühe', 'Meersalz', '1 kg Rehrücken', '4 Zweige Thymian']);
        });

        it('zurückholen nimmt auch ein Entfernen zurück, das noch nicht gespeichert ist', async () => {
          await oeffne();
          await entferne('Salz');
          await tippe(imKlappe('1 entfernte Zeile zurückholen'));
          expect(zeilen()).toContain('Salz');
          cleanup();
          expect(saveRecipeMiseZeile).not.toHaveBeenCalled();
        });

        it('ändern lässt sich nur, was zum eigenen Rezept gehört', async () => {
          await oeffne();
          await wische('1 kg Rehrücken');
          expect(loeschknopf('1 kg Rehrücken')).not.toBeInTheDocument();
          expect(within(klappe()).queryByRole('button', { name: '„1 kg Rehrücken“ bearbeiten' })).not.toBeInTheDocument();
          expect(kaestchen('1 kg Rehrücken')).toBeEnabled();
          expect(within(klappe()).getByText(/gilt auch in jedem künftigen Ablauf/)).toBeInTheDocument();
          cleanup();
          canDirectlyEditRecipe.mockReturnValue(false);
          await oeffne();
          expect(within(klappe()).queryByText(/gilt auch in jedem künftigen Ablauf/)).not.toBeInTheDocument();
        });

        it('ein × gibt es nicht, der Löschknopf kommt erst beim Wischen', async () => {
          await oeffne();
          expect(klappe().querySelector('.delete-row-button')).toBeNull();
          expect(loeschknopf('Salz')).not.toBeInTheDocument();
          await wische('Salz', { weit: 30 });
          expect(loeschknopf('Salz')).not.toBeInTheDocument();
          await wische('Salz');
          expect(loeschknopf('Salz')).toBeInTheDocument();
        });

        it.each([['dem Finger', false], ['der Maus', true]])('mit %s: ein Tipp daneben schließt nur und hakt nichts ab', async (_womit, maus) => {
          await oeffne();
          const klicke = () => act(async () => { fireEvent.click(kaestchen('Salz'), { detail: 1 }); });
          await wische('Salz', { maus });
          if (maus) await klicke(); // Loslassen am Ende des Ziehens ist für den Browser auch ein Klick
          expect(loeschknopf('Salz')).toBeInTheDocument();
          await act(async () => {
            if (maus) {
              fireEvent.mouseDown(inhalt('Salz'), { clientX: 300, clientY: 10, button: 0 });
              fireEvent.mouseUp(window);
            } else {
              fireEvent.touchStart(inhalt('Salz'), { touches: [{ clientX: 300, clientY: 10 }] });
              fireEvent.touchEnd(inhalt('Salz'));
              fireEvent.mouseDown(inhalt('Salz'), { clientX: 300, clientY: 10, button: 0 }); // schickt der Browser nach
              fireEvent.mouseUp(window);
            }
          });
          await klicke();
          expect(loeschknopf('Salz')).not.toBeInTheDocument();
          expect(saveMenuAblaufHaken).not.toHaveBeenCalled();
          await klicke();
          expect(saveMenuAblaufHaken).toHaveBeenCalledTimes(1);
          await wische('Salz', { maus });
          await tippe(loeschknopf('Salz'));
          expect(zeilen()).not.toContain('Salz');
        });

        it('auf der Tastatur entfernt Entf, im Eingabefeld nicht', async () => {
          await oeffne();
          await tippe(imKlappe('„Salz“ bearbeiten'));
          await act(async () => { fireEvent.keyDown(within(klappe()).getByRole('textbox'), { key: 'Delete' }); });
          expect(within(klappe()).getByRole('textbox')).toHaveValue('Salz');
          await act(async () => { fireEvent.keyDown(within(klappe()).getByRole('textbox'), { key: 'Escape' }); });
          await act(async () => { fireEvent.keyDown(kaestchen('Salz'), { key: 'Delete' }); });
          expect(zeilen()).not.toContain('Salz');
          expect(screen.getByText('„Salz“ entfernt')).toBeInTheDocument();
        });

        it('ließ sich etwas nicht speichern, steht es wieder wie vorher da, mit einem neuen Versuch', async () => {
          jest.spyOn(console, 'error').mockImplementation(() => {});
          saveRecipeMiseZeile.mockRejectedValueOnce(new Error('weg'));
          await oeffne();
          await schreibe('Salz', 'Meersalz');
          expect(screen.getByRole('status')).toHaveTextContent('Die Änderung an der Mise en Place ließ sich nicht speichern.');
          expect(zeilen()).toContain('Salz');
          await tippe('Noch einmal versuchen');
          expect(saveRecipeMiseZeile).toHaveBeenLastCalledWith('a', 'zutat|salz', { text: 'Meersalz' });
          expect(zeilen()).toContain('Meersalz');
          expect(screen.queryByRole('status')).not.toBeInTheDocument();
          saveMenuAblaufHaken.mockRejectedValueOnce(new Error('weg'));
          await tippe(kaestchen('Meersalz'));
          expect(kaestchen('Meersalz')).not.toBeChecked();
          expect(screen.getAllByRole('status')).toHaveLength(1);
          await tippe('Noch einmal versuchen');
          expect(kaestchen('Meersalz')).toBeChecked();
          console.error.mockRestore();
        });
      });

      it('in einem Plan aus der Zeit davor steht nur die Aufgabe', async () => {
        const { ablauf } = await mitPlan();
        const rezepte = Object.fromEntries(Object.entries(ablauf.rezepte).map(([id, x]) => [id, { ...x, abschnitte: Object.fromEntries(Object.entries(x.abschnitte).map(([nr, { nach, ...felder }]) => [nr, felder])) }]));
        await zeige({ ...menu, portionCounts: { a: 8 }, ablauf: { ...ablauf, version: 10, rezepte } }, { recipes: kochbar });
        await tippe('Ablauf ansehen');
        expect(within(fenster()).getByText('Mise en Place')).toBeInTheDocument();
        expect(within(fenster()).queryByText(/^Das muss bereitstehen/)).not.toBeInTheDocument();
      });
    });

    it('gelöscht kommt sie mit keiner neuen Rechnung wieder', async () => {
      const ablauf = await rechne();
      await zeige({ ...menu, ablauf });
      await tippe('Ablauf ansehen');
      await zuZweit();
      expect(gespeichert().ereignisse).toEqual([]);
    });

    it('zu zweit geht sie schneller; wer ihre Dauer ändert, behält seine', async () => {
      // Das Schneiden ist erledigt, dann ist sie dran
      await zeige({ ...menu, ablaufHaken: { 'a|a1|arbeit|Gemüse schneiden': { am: 1, fuer: '2027-01-09' } } }, vieleZutaten);
      await tippe('Ablauf planen');
      await waitFor(() => expect(gespeichert().ereignisse).toMatchObject([{ minuten: 20, personen: 1 }]));
      await zuZweit();
      expect(gespeichert().ereignisse).toMatchObject([{ minuten: 10, personen: 2, automatisch: true }]);
      await allein();
      expect(gespeichert().ereignisse).toMatchObject([{ minuten: 20, personen: 1, automatisch: true }]);
      const vorher = beginnt(gespeichert());
      await tippe(await screen.findByRole('button', { name: /^Mise en Place: .*Dauer ändern$/ }));
      await tippe('5 Minuten länger');
      await waitFor(() => expect(gespeichert().ereignisse).toMatchObject([{ minuten: 25, bezug: { kochbeginn: true } }]));
      expect(gespeichert().ereignisse[0]).not.toHaveProperty('automatisch');
      // Sie fängt früher an, der Abend nicht später
      expect(ihre(gespeichert())).toMatchObject({ von: vorher - 25, bis: vorher });
      expect(beginnt(gespeichert())).toBe(vorher);
      await zuZweit();
      expect(gespeichert().ereignisse).toMatchObject([{ minuten: 25 }]);
    });

    it('dauert sie am Abend zu zweit länger, wartet auch, was die zweite Person macht', async () => {
      // Nichts davon ist Vorbereitung, der Abend beginnt für beide zugleich
      profile.set('a', { teil: 'ki', abschnitte: [ab('a1', 'Gemüse schneiden', 20, 'hand', [], 60), abschnitte.a[1]] });
      profile.set('b', { teil: 'ki', abschnitte: [ab('b1', 'Reh würzen', 40, 'hand', [], 60), abschnitte.b[1]] });
      const { unmount } = await zeige();
      await tippe('Ablauf planen');
      await waitFor(() => expect(saveMenuAblauf).toHaveBeenCalled());
      await zuZweit();
      const ablauf = gespeichert();
      const { bis } = ihre(ablauf);
      const danach = (plan) => ['a1', 'b1'].map((id) => zeile(plan, id).von);
      const jetzt = bis + 5;
      expect(danach(ablauf).every((von) => bis <= von && von < jetzt)).toBe(true);
      unmount();

      stelleUhr(2027, 0, 9, 0, jetzt);
      await zeige({ ...menu, ablauf });
      await tippe('Ablauf ansehen');
      await tippe(screen.getByRole('radio', { name: 'Kalender' }));
      await tippe(await screen.findByRole('button', { name: /^Mise en Place, \d\d:\d\d bis/ }));
      // Seit zehn Minuten sind beide dabei, noch einmal fünf kommen dazu
      expect(await screen.findByRole('radio', { name: '10 Minuten' })).toBeDisabled();
      await tippe(screen.getByRole('radio', { name: '15 Minuten' }));
      await tippe('Übernehmen');
      await tippe(await screen.findByRole('button', { name: /^Um 19:\d\d Uhr servieren$/ }));
      await waitFor(() => expect(ihre(gespeichert()).bis).toBe(jetzt + 5));
      expect(danach(gespeichert()).every((von) => von >= jetzt + 5)).toBe(true);
    });
  });

  describe('Vorbereitung', () => {
    // Die Suppe hält sich bis zum nächsten Tag, das Reh nicht
    const mitStufen = () => {
      const stufen = { a1: 'kuehl', a2: 'vortag', b1: 'kuehl', b2: 'sofort' };
      profile = new Map(['a', 'b'].map((id) => [id, { teil: 'ki', abschnitte: abschnitte[id].map((x) => ({ ...x, stufe: stufen[x.id] })) }]));
    };
    /** Rechnen und Laden dauern einen Moment, dann erst ist der Knopf da. */
    const tippeAuf = async (name) => tippe(await screen.findByRole('button', { name }));
    const auswahl = () => within(screen.getByRole('dialog', { name: 'Vorbereitung' }));
    /** Wählt im offenen Fenster, wie viele Tage es vorher losgehen darf, und übernimmt es. */
    const stelleEin = async (tage) => {
      await tippe(await auswahl().findByRole('radio', { name: tage }));
      await tippe(auswahl().getByRole('button', { name: 'Übernehmen' }));
    };
    const beginn = (plan, id) => plan.zeilen.find((x) => x.art === 'abschnitt' && x.abschnitt === id).von;
    const anTagen = (plan) => plan.zeilen.filter((x) => x.art === 'abschnitt' && x.von < 0).map(({ abschnitt }) => abschnitt).sort();
    const vorbereitung = (tage, ...amTag) => ({ tage, amTag });
    /** Der Plan, den die App mit so vielen Tagen davor speichert. */
    const planMit = async (tage, erwartet) => {
      const { unmount } = await zeige();
      await tippe('Ablauf planen');
      await tippeAuf('Auf Vortage verteilen');
      await stelleEin(tage);
      await waitFor(() => expect(anTagen(gespeichert())).toEqual(erwartet));
      const plan = gespeichert();
      unmount();
      saveMenuAblauf.mockClear();
      return plan;
    };
    /** Die Suppe wird am Vortag gekocht. */
    const mitVortag = () => planMit('1', ['a1', 'a2']);
    const oeffne = async (ablauf) => {
      await zeige({ ...menu, ablauf });
      await tippe('Ablauf ansehen');
    };
    /** Wer auf etwas wartet, das nicht kommen soll */
    const warteKurz = () => act(async () => { await new Promise((r) => { setTimeout(r, 30); }); });
    beforeEach(mitStufen);

    it('zeigt sofort, was sich verteilt, und legt es nach „Übernehmen“ auf den Vortag', async () => {
      await zeige();
      await tippe('Ablauf planen');
      await tippeAuf('Auf Vortage verteilen');
      expect(anTagen(gespeichert())).toEqual([]);
      expect(await auswahl().findByRole('radio', { name: 'Keinen' })).toBeChecked();
      expect(auswahl().getAllByRole('radio').map((x) => x.textContent)).toEqual(['Keinen', '1', '2', '3']);
      expect(auswahl().getByText('Alles liegt am Tag des Essens, außer was länger braucht, etwa eine Marinade.')).toBeInTheDocument();
      await tippe(auswahl().getByRole('radio', { name: '1' }));
      expect(auswahl().getByRole('checkbox', { name: 'Suppe Fr., 8. Jan.: Gemüse schneiden (20 Min.)' })).toBeChecked();
      expect(auswahl().getByText('Erst am Tag selbst: Reh.')).toBeInTheDocument();
      const [davor, amTag] = within(auswahl().getByRole('heading', { name: 'Handarbeit je Tag' }).closest('section')).getAllByRole('listitem');
      expect(davor).toHaveTextContent(/^Fr\., 8\. Jan\.20 Min\.$/);
      expect(amTag).toHaveTextContent(/^Am Tag des Essens10 Min\.$/);
      await tippe(auswahl().getByRole('button', { name: 'Übernehmen' }));
      await waitFor(() => expect(anTagen(gespeichert())).toEqual(['a1', 'a2']));
      expect(gespeichert()).toMatchObject({ version: 12, vorbereitung: vorbereitung(1), wenigerVorher: false });
      expect(screen.queryByRole('dialog', { name: 'Vorbereitung' })).not.toBeInTheDocument();
      expect(ueberschriften()).toContain('Freitag, 8. Januar');
      expect(knopf('Vorbereitung: 1 Vortag')).toBeInTheDocument();

      // „Zu zweit“ behält die Tage, mit „Keinen“ kommt alles zurück
      await tippe(screen.getByRole('radio', { name: 'Zu zweit' }));
      await waitFor(() => expect(gespeichert()).toMatchObject({ personen: 2, vorbereitung: vorbereitung(1) }));
      expect(anTagen(gespeichert())).toEqual(['a1', 'a2']);
      await tippeAuf('Vorbereitung: 1 Vortag');
      expect(await auswahl().findByRole('radio', { name: '1' })).toBeChecked();
      await stelleEin('Keinen');
      await waitFor(() => expect(gespeichert().vorbereitung).toEqual(vorbereitung(0)));
      expect(anTagen(gespeichert())).toEqual([]);
      expect(knopf('Auf Vortage verteilen')).toBeInTheDocument();
    });

    it('ohne Haken bleibt ein Rezept am Tag selbst, bei jeder Rechnung danach', async () => {
      await oeffne(await mitVortag());
      await tippeAuf('Vorbereitung: 1 Vortag');
      await tippe(await auswahl().findByRole('checkbox', { name: /^Suppe/ }));
      expect(auswahl().getByRole('checkbox', { name: 'Suppe Erst am Tag selbst' })).not.toBeChecked();
      await tippe(auswahl().getByRole('button', { name: 'Übernehmen' }));
      await waitFor(() => expect(gespeichert().vorbereitung).toEqual(vorbereitung(1, 'a')));
      expect(anTagen(gespeichert())).toEqual([]);
      await tippe(screen.getByRole('radio', { name: 'Zu zweit' }));
      await waitFor(() => expect(gespeichert()).toMatchObject({ personen: 2, vorbereitung: vorbereitung(1, 'a') }));
      expect(anTagen(gespeichert())).toEqual([]);
    });

    it('ohne Änderung rechnet „Übernehmen“ nichts neu', async () => {
      await oeffne(await mitVortag());
      await tippeAuf('Vorbereitung: 1 Vortag');
      await auswahl().findByRole('checkbox', { name: /^Suppe/ });
      await tippe(auswahl().getByRole('button', { name: 'Übernehmen' }));
      expect(screen.queryByRole('dialog', { name: 'Vorbereitung' })).not.toBeInTheDocument();
      await warteKurz();
      expect(saveMenuAblauf).not.toHaveBeenCalled();
    });

    it('hält sich nichts so lange, sagt es das Fenster, und der Plan bleibt am Tag selbst', async () => {
      setzeProfile('a', 'b');
      await zeige();
      await tippe('Ablauf planen');
      await tippeAuf('Auf Vortage verteilen');
      await tippe(await auswahl().findByRole('radio', { name: '2' }));
      expect(auswahl().getByText('Auf die Tage davor passt hier nichts: Es hält sich nicht so lange, oder die Zeit reicht nicht mehr.')).toBeInTheDocument();
      expect(auswahl().queryByRole('checkbox')).not.toBeInTheDocument();
      await tippe(auswahl().getByRole('button', { name: 'Übernehmen' }));
      await waitFor(() => expect(gespeichert().vorbereitung).toEqual(vorbereitung(2)));
      expect(anTagen(gespeichert())).toEqual([]);
      expect(screen.queryByRole('alert')).not.toBeInTheDocument();
    });

    it('geht es am Tag selbst nicht auf, helfen vielleicht die Tage davor: Der Knopf steht bei der Meldung', async () => {
      profile.set('a', { teil: 'ki', abschnitte: [{ ...ab('a1', 'Plätzchen backen', 700, 'hand', [], 0), stufe: 'haltbar' }] });
      await zeige();
      await tippe('Ablauf planen');
      expect(await screen.findByRole('alert')).toHaveTextContent('Mit diesen Uhrzeiten geht der Ablauf nicht auf.');
      await tippeAuf('Auf Vortage verteilen');
      await stelleEin('1');
      await waitFor(() => expect(anTagen(gespeichert())).toEqual(['a1']));
      expect(screen.queryByRole('alert')).not.toBeInTheDocument();
    });

    it('reicht der Vorabend nicht mehr, bleibt es am Tag selbst, und der Plan geht trotzdem auf', async () => {
      stelleUhr(2027, 0, 8, 21, 30);
      await zeige();
      await tippe('Ablauf planen');
      await tippeAuf('Auf Vortage verteilen');
      // Vom Vortag ist noch eine halbe Stunde da, mehr Tage gibt es nicht mehr
      expect((await auswahl().findAllByRole('radio')).map((x) => x.textContent)).toEqual(['Keinen', '1']);
      await tippe(auswahl().getByRole('radio', { name: '1' }));
      expect(auswahl().getByText(/^Auf die Tage davor passt hier nichts/)).toBeInTheDocument();
      saveMenuAblauf.mockClear();
      await tippe(auswahl().getByRole('button', { name: 'Übernehmen' }));
      await waitFor(() => expect(saveMenuAblauf).toHaveBeenCalled());
      expect(gespeichert().vorbereitung).toEqual(vorbereitung(1));
      expect(anTagen(gespeichert())).toEqual([]);
      expect(screen.queryByRole('alert')).not.toBeInTheDocument();
    });

    it('passte nicht alles auf die Tage davor, steht das über dem Plan', async () => {
      const ablauf = await mitVortag();
      const hinweis = 'Nicht alles, was sich vorher machen ließe, passt auf die Tage davor. Der Rest liegt am Tag selbst.';
      const { rerender } = await zeige({ ...menu, ablauf: { ...ablauf, wenigerVorher: true } });
      await tippe('Ablauf ansehen');
      expect(within(fenster()).getByText(hinweis)).toBeInTheDocument();
      await act(async () => { rerender(ansicht({ ...menu, ablauf })); });
      expect(within(fenster()).queryByText(hinweis)).not.toBeInTheDocument();
    });

    it('„Zu zweit“ nach einer Absage versucht es mit denselben Tagen', async () => {
      // Vier Schritte zu zehn Stunden: allein passt am Tag des Essens einer und am Vortag einer, zu zweit je zwei
      const lange = (id) => ({ teil: 'ki', abschnitte: ['1', '2'].map((nr) => ({ ...ab(id + nr, `Teig ${id}${nr} kneten`, 600, 'hand', [], 0), stufe: 'haltbar' })) });
      profile = new Map([['a', lange('a')], ['b', lange('b')]]);
      await zeige();
      await tippe('Ablauf planen');
      expect(await screen.findByRole('alert')).toHaveTextContent('Mit diesen Uhrzeiten geht der Ablauf nicht auf.');
      await tippeAuf('Auf Vortage verteilen');
      await stelleEin('1');
      expect(await screen.findByRole('alert')).toHaveTextContent('Mit diesen Uhrzeiten geht der Ablauf nicht auf.');
      expect(saveMenuAblauf).not.toHaveBeenCalled();
      await tippe(screen.getByRole('radio', { name: 'Zu zweit' }));
      await waitFor(() => expect(saveMenuAblauf).toHaveBeenCalled());
      expect(gespeichert()).toMatchObject({ personen: 2, vorbereitung: vorbereitung(1) });
      expect(anTagen(gespeichert())).toHaveLength(2);
    });

    it('„Ab jetzt neu berechnen“ am Vorabend heißt: Es ist noch nichts getan', async () => {
      const ablauf = await mitVortag();
      stelleUhr(2027, 0, 8, 20, 0, 60 * (beginn(ablauf, 'a1') + 1440 - 1200 + 5));
      const jetzt = beginn(ablauf, 'a1') + 5;
      await zeige({ ...menu, ablauf: { ...ablauf, zeilen: ablauf.zeilen.map((x) => (x.von < 0 ? { ...x, von: x.von - 60, bis: x.bis - 60 } : x)) } });
      await tippe('Ablauf ansehen');
      await tippeAuf('Noch nicht angefangen? Ab jetzt neu berechnen');
      await waitFor(() => expect(saveMenuAblauf).toHaveBeenCalled());
      const neuerBeginn = beginn(gespeichert(), 'a1');
      expect(neuerBeginn).toBeGreaterThanOrEqual(jetzt);
      expect(anTagen(gespeichert())).toEqual(['a1', 'a2']);
      // Das gilt für dieses eine Mal: Was seitdem begonnen hat, bleibt bei der nächsten Rechnung stehen
      stelleUhr(2027, 0, 8, 0, 1440 + neuerBeginn + 5);
      saveMenuAblauf.mockClear();
      await tippe(screen.getByRole('radio', { name: 'Zu zweit' }));
      await waitFor(() => expect(saveMenuAblauf).toHaveBeenCalled());
      expect(beginn(gespeichert(), 'a1')).toBe(neuerBeginn);
    });

    it('„Ab jetzt neu berechnen“ am Tag selbst lässt den Vortag, wie er war', async () => {
      const ablauf = await mitVortag();
      const jetzt = beginn(ablauf, 'b1') + 3;
      stelleUhr(2027, 0, 9, 0, jetzt);
      await oeffne(ablauf);
      await tippeAuf('Noch nicht angefangen? Ab jetzt neu berechnen');
      await waitFor(() => expect(saveMenuAblauf).toHaveBeenCalled());
      for (const id of ['a1', 'a2']) expect(beginn(gespeichert(), id)).toBe(beginn(ablauf, id));
      expect(beginn(gespeichert(), 'b1')).toBeGreaterThanOrEqual(jetzt);
    });

    it('reicht die Zeit am Tag selbst nicht mehr, zählt, wann es dort hätte losgehen müssen', async () => {
      const ablauf = await mitVortag();
      stelleUhr(2027, 0, 9, 20, 0);
      await oeffne(ablauf);
      await tippe(screen.getByRole('radio', { name: 'Zu zweit' }));
      expect(await screen.findByText(/Nach Plan ging es los: Samstag, 9\. Januar, \d\d:\d\d Uhr\./)).toBeInTheDocument();
    });

    it('am Tag selbst gilt es als fertig und bleibt stehen, auch wenn dann jemand mitkocht', async () => {
      const ablauf = await mitVortag();
      stelleUhr(2027, 0, 9, 10, 0);
      await oeffne(ablauf);
      expect(within(fenster()).getByText('Was an den Tagen davor geplant war, gilt als fertig. Fehlt etwas, tippe auf „Vorbereitung erledigt?“.')).toBeInTheDocument();
      expect(within(fenster()).getByRole('region', { name: 'Als Nächstes' })).toHaveTextContent('Reh würzen');
      // Der Vortag steht zugeklappt da, sonst müsste man daran vorbei
      expect(within(fenster()).getAllByRole('button', { expanded: false }).filter((x) => !/Dauer ändern$/.test(x.getAttribute('aria-label')))).toHaveLength(1);
      expect(screen.queryByRole('button', { name: /Ab jetzt neu berechnen/ })).not.toBeInTheDocument();
      await tippe(screen.getByRole('radio', { name: 'Zu zweit' }));
      await waitFor(() => expect(saveMenuAblauf).toHaveBeenCalled());
      expect(gespeichert()).toMatchObject({ personen: 2, vorbereitung: vorbereitung(1) });
      for (const id of ['a1', 'a2']) expect(beginn(gespeichert(), id)).toBe(beginn(ablauf, id));
    });

    it('wer dort abgehakt hat, liest am Tag selbst nur, was fehlt', async () => {
      const ablauf = await mitVortag();
      stelleUhr(2027, 0, 9, 10, 0);
      const abgehakt = (...kennungen) => ({ ...menu, ablauf, ablaufHaken: Object.fromEntries(kennungen.map((x) => [x, { am: 1, fuer: '2027-01-09' }])) });
      const zwei = ['a|a1|arbeit|Gemüse schneiden', 'a|a2|laeuft|Suppe kochen'];
      const { rerender } = await zeige(abgehakt(...zwei));
      await tippe('Ablauf ansehen');
      expect(within(fenster()).getByText('Ein Schritt von den Tagen davor ist nicht abgehakt, gilt im Plan aber als fertig. Fehlt er wirklich, tippe auf „Vorbereitung erledigt?“.')).toBeInTheDocument();
      // Versäumtes vom Vortag mahnt die Karte nicht mehr an
      expect(within(fenster()).queryByText('Davor noch offen')).not.toBeInTheDocument();
      await act(async () => { rerender(ansicht(abgehakt(...zwei, 'a|a2|ende|Suppe kochen'))); });
      expect(within(fenster()).queryByText(/Tagen davor/)).not.toBeInTheDocument();
      expect(knopf('Vorbereitung erledigt?')).toBeInTheDocument();
    });

    it('ist am Vortag etwas nicht fertig geworden, kommt es auf den Tag selbst', async () => {
      const ablauf = await mitVortag();
      stelleUhr(2027, 0, 9, 10, 0);
      await oeffne(ablauf);
      await tippeAuf('Vorbereitung erledigt?');
      expect(auswahl().getByRole('heading', { name: 'Was ist fertig geworden?' })).toBeInTheDocument();
      expect(auswahl().queryByRole('radio')).not.toBeInTheDocument();
      expect(auswahl().getByRole('checkbox', { name: 'Suppe Gemüse schneiden' })).toBeChecked();
      await tippe(auswahl().getByRole('checkbox'));
      await tippe(auswahl().getByRole('button', { name: 'Übernehmen' }));
      await waitFor(() => expect(saveMenuAblauf).toHaveBeenCalled());
      expect(gespeichert().vorbereitung).toEqual(vorbereitung(1));
      expect(Math.min(...gespeichert().zeilen.map(({ von }) => von))).toBeGreaterThanOrEqual(600);
      expect(screen.queryByRole('button', { name: 'Vorbereitung erledigt?' })).not.toBeInTheDocument();
    });

    it('steht das Vorbereitete bis zu einem späteren Essen zu lange, hilft, es neu zu machen', async () => {
      // Gleich um 8 Uhr gekocht, hält die Suppe bis 20:20 Uhr am Tag darauf
      const ablauf = await mitVortag();
      const frueher = 960 + beginn(ablauf, 'a1');
      const fruehGekocht = { ...ablauf, zeilen: ablauf.zeilen.map((x) => (x.von < 0 ? { ...x, von: x.von - frueher, bis: x.bis - frueher } : x)) };
      stelleUhr(2027, 0, 9, 10, 0);
      await zeige({ ...menu, ablauf: fruehGekocht, gangZeiten: zeiten.map((x) => ({ ...x, beginn: x.beginn + 120 })) });
      await tippe('Ablauf ansehen');
      await tippe(screen.getByRole('radio', { name: 'Zu zweit' }));
      expect(await screen.findByRole('alert')).toHaveTextContent('Mit dem, was schon vorbereitet ist, geht der Ablauf nicht auf. Vielleicht steht es bis zum Essen zu lange: '
        + 'Lege die Gänge dann wieder früher. Oder nimm unter „Vorbereitung erledigt?“ den Haken weg, dann plant der Ablauf es neu ein. Unten steht noch der bisherige Plan.');
      expect(saveMenuAblauf).not.toHaveBeenCalled();
      await tippeAuf('Vorbereitung erledigt?');
      await tippe(auswahl().getByRole('checkbox', { name: /^Suppe/ }));
      await tippe(auswahl().getByRole('button', { name: 'Übernehmen' }));
      await waitFor(() => expect(saveMenuAblauf).toHaveBeenCalled());
      expect(screen.queryByRole('alert')).not.toBeInTheDocument();
      expect(anTagen(gespeichert())).toEqual([]);
    });

    describe('über zwei Tage', () => {
      // Zwei Mischungen, trocken haltbar: Je eine kommt auf jeden der beiden Tage
      beforeEach(() => {
        const mischung = (id, name) => ({ ...ab(id, name, 30, 'hand', [], 0), stufe: 'haltbar' });
        profile = new Map([
          ['a', { teil: 'ki', abschnitte: [mischung('a0', 'Croûtons rösten'), ...profile.get('a').abschnitte.map((x) => ({ ...x, stufe: 'sofort' }))] }],
          ['b', { teil: 'ki', abschnitte: [mischung('b0', 'Gewürze mörsern'), ...profile.get('b').abschnitte] }],
        ]);
      });
      const mitZweiTagen = () => planMit('2', ['a0', 'b0']);
      const tage = (plan) => Object.fromEntries(['a0', 'b0'].map((id) => [id, Math.floor(beginn(plan, id) / 1440)]));

      it('verteilt sich die Arbeit auf beide, jeder steht mit seinem Datum über dem Plan', async () => {
        const ablauf = await mitZweiTagen();
        expect(ablauf.vorbereitung).toEqual(vorbereitung(2));
        expect(Object.values(tage(ablauf)).sort()).toEqual([-1, -2]);
        await oeffne(ablauf);
        expect(ueberschriften()).toEqual(expect.arrayContaining(['Donnerstag, 7. Januar', 'Freitag, 8. Januar']));
        expect(knopf('Vorbereitung: 2 Vortage')).toBeInTheDocument();
      });

      it('am zweiten Tag gilt der erste als fertig, und von zwei Tagen ist noch einer da', async () => {
        const ablauf = await mitZweiTagen();
        const erste = tage(ablauf).a0 === -2 ? 'a0' : 'b0';
        const zweite = erste === 'a0' ? 'b0' : 'a0';
        stelleUhr(2027, 0, 8, 10, 0);
        await oeffne(ablauf);
        expect(within(fenster()).getByText('Was an den Tagen davor geplant war, gilt als fertig. Fehlt etwas, tippe auf „Vorbereitung: 1 Vortag“.')).toBeInTheDocument();
        expect(within(fenster()).getByRole('region', { name: 'Als Nächstes' })).toHaveTextContent(zweite === 'a0' ? 'Croûtons rösten' : 'Gewürze mörsern');
        await tippeAuf('Vorbereitung: 1 Vortag');
        expect(await auswahl().findByRole('radio', { name: '1' })).toBeChecked();
        const fertig = within(auswahl().getByRole('heading', { name: 'Was ist fertig geworden?' }).closest('section'));
        expect(fertig.getAllByRole('checkbox', { checked: true })).toHaveLength(1);
        await tippe(fertig.getByRole('checkbox'));
        await tippe(auswahl().getByRole('button', { name: 'Übernehmen' }));
        await waitFor(() => expect(saveMenuAblauf).toHaveBeenCalled());
        // Es bleiben die eingestellten zwei Tage, geplant wird ab heute
        expect(gespeichert().vorbereitung).toEqual(vorbereitung(2));
        expect(beginn(gespeichert(), erste)).toBeGreaterThanOrEqual(-840);
        expect(beginn(gespeichert(), zweite)).toBeGreaterThanOrEqual(-840);
      });

      it('was am ersten Tag getan ist, bleibt stehen, auch wenn der Rest auf den Tag des Essens rückt', async () => {
        const ablauf = await mitZweiTagen();
        const erste = tage(ablauf).a0 === -2 ? 'a0' : 'b0';
        stelleUhr(2027, 0, 8, 10, 0);
        await oeffne(ablauf);
        await tippeAuf('Vorbereitung: 1 Vortag');
        await stelleEin('Keinen');
        await waitFor(() => expect(anTagen(gespeichert())).toEqual([erste]));
        expect(beginn(gespeichert(), erste)).toBe(beginn(ablauf, erste));
        expect(gespeichert().vorbereitung).toEqual(vorbereitung(0));
      });
    });

    it('Escape schließt nur das Fenster', async () => {
      await oeffne(await mitVortag());
      await tippeAuf('Vorbereitung: 1 Vortag');
      await act(async () => { fireEvent.keyDown(document, { key: 'Escape' }); });
      await waitFor(() => expect(screen.queryByRole('dialog', { name: 'Vorbereitung' })).not.toBeInTheDocument());
      expect(fenster()).toBeInTheDocument();
    });

    it('lassen sich die Abläufe dafür nicht laden, sagt es das Fenster', async () => {
      // Seit der Rechnung hat sich ein Rezept geändert, deshalb liest es die Abläufe neu
      const ablauf = { ...await mitVortag(), inputHash: 'alt' };
      await zeige({ ...menu, ablauf });
      await tippe('Ablauf ansehen');
      ladeGeltendeProfile.mockRejectedValue(new Error('offline'));
      await tippeAuf('Vorbereitung: 1 Vortag');
      expect(await auswahl().findByRole('alert')).toHaveTextContent('Die Abläufe der Rezepte konnten nicht geladen werden.');
    });

    it('ein Plan aus der Zeit, als es nur einen Vortag gab, behält seine Auswahl', async () => {
      const { vorbereitung: _neu, ...ablauf } = await mitVortag();
      await oeffne({ ...ablauf, version: 9, vortag: ['a'] });
      await tippe(screen.getByRole('radio', { name: 'Zu zweit' }));
      await waitFor(() => expect(saveMenuAblauf).toHaveBeenCalled());
      // Das Reh war dort nicht ausgewählt und bleibt am Tag selbst
      expect(gespeichert()).toMatchObject({ version: 12, vorbereitung: vorbereitung(1, 'b') });
      expect(gespeichert()).not.toHaveProperty('vortag');
      expect(anTagen(gespeichert())).toEqual(['a1', 'a2']);
    });

    it('wer nur ansehen darf, stellt nichts ein', async () => {
      const ablauf = await mitVortag();
      canEditMenu.mockReturnValue(false);
      await zeige({ ...menu, ablauf }, { currentUser: { id: 'u2', role: 'read' } });
      await tippe('Ablauf ansehen');
      expect(ueberschriften()).toContain('Freitag, 8. Januar');
      expect(within(fenster()).queryByRole('button', { name: /Vorbereitung|Vortag/ })).not.toBeInTheDocument();
    });

    it('auf Englisch ist alles englisch', async () => {
      const ablauf = await mitVortag();
      await zeige({ ...menu, ablauf }, {}, { sprache: 'en', inhalteUebersetzen: true });
      await tippe('View cooking plan');
      await tippeAuf('Prep: 1 day ahead');
      const dialog = await screen.findByRole('dialog', { name: 'Preparation' });
      expect(await within(dialog).findByText('Fri 8 Jan: Cut the vegetables (20 mins)')).toBeInTheDocument();
      expect(dialog).not.toHaveTextContent(/Arbeit|Vortag|Übernehmen|Tage/);
    });
  });

  describe('Abhaken', () => {
    const SCHNEIDEN = 'a|a1|arbeit|Gemüse schneiden';
    const heute = { am: expect.any(Number), fuer: '2027-01-09' };
    const hakenFuer = (fuer, ...kennungen) => Object.fromEntries(kennungen.map((kennung) => [kennung, { am: 1, fuer }]));
    const karte = () => within(fenster()).getByRole('region', { name: /^(Jetzt|Als Nächstes|Noch offen)$/ });
    const zeile = (name) => within(fenster()).getByRole('checkbox', { name });
    /** Ein Moment später: So kurz nach einem Wechsel nimmt die Karte keinen Tipp an. */
    const warte = (sekunden = 1) => jest.setSystemTime(Date.now() + sekunden * 1000);
    const erledige = async () => {
      warte();
      await tippe('Erledigt');
    };

    /** Das Menü liegt wie in der App am Server: Was gespeichert wird, kommt als neuer Stand zurück. */
    let menue;
    let zeichne;
    const oeffne = async (teile = {}, props = {}) => {
      menue = { ...menu, ablauf: teile.ablauf ?? await rechne(), ...teile };
      const { rerender } = await zeige(menue, props);
      zeichne = (neu) => {
        menue = JSON.parse(JSON.stringify({ ...menue, ...neu }));
        rerender(ansicht(menue, props));
      };
      await tippe('Ablauf ansehen');
      await act(async () => {}); // Vergleich mit den Abläufen der Rezepte
    };
    beforeEach(() => {
      saveMenuAblaufHaken.mockImplementation(async (_id, kennung, haken) => {
        const { [kennung]: _bisher, ...andere } = menue.ablaufHaken ?? {};
        zeichne({ ablaufHaken: haken ? { ...andere, [kennung]: haken } : andere });
      });
    });

    it('in der Liste: Die Zeile ist abgehakt und gespeichert, die Karte zeigt den nächsten Schritt', async () => {
      await oeffne();
      expect(karte()).toHaveTextContent('Gemüse schneiden');
      expect(within(fenster()).queryByText(/erledigt$/)).not.toBeInTheDocument();
      await tippe(zeile(/Gemüse schneiden/));
      expect(saveMenuAblaufHaken).toHaveBeenCalledWith('m1', SCHNEIDEN, heute);
      expect(zeile(/Gemüse schneiden/)).toBeChecked();
      expect(within(fenster()).getByText('1 von 4 erledigt')).toBeInTheDocument();
      expect(karte()).toHaveTextContent('Suppe kochen');
      expect(screen.queryByRole('status')).not.toBeInTheDocument();
      expect(saveMenuAblauf).not.toHaveBeenCalled();
    });

    it('noch einmal tippen nimmt den Haken weg', async () => {
      await oeffne({ ablaufHaken: hakenFuer('2027-01-09', SCHNEIDEN) });
      expect(zeile(/Gemüse schneiden/)).toBeChecked();
      await tippe(zeile(/Gemüse schneiden/));
      expect(saveMenuAblaufHaken).toHaveBeenCalledWith('m1', SCHNEIDEN, null);
      expect(zeile(/Gemüse schneiden/)).not.toBeChecked();
      expect(karte()).toHaveTextContent('Gemüse schneiden');
    });

    it('auf der Karte: „Erledigt“ hakt ab, was dort steht, und lässt sich zurücknehmen', async () => {
      await oeffne();
      await tippe('Erledigt');
      expect(saveMenuAblaufHaken).toHaveBeenCalledWith('m1', SCHNEIDEN, heute);
      expect(karte()).toHaveTextContent('Suppe kochen');
      expect(screen.getByRole('status')).toHaveTextContent('„Gemüse schneiden“ ist erledigt.');
      await tippe('Rückgängig');
      expect(saveMenuAblaufHaken).toHaveBeenLastCalledWith('m1', SCHNEIDEN, null);
      expect(karte()).toHaveTextContent('Gemüse schneiden');
      expect(screen.queryByRole('status')).not.toBeInTheDocument();
    });

    describe('zu zweit', () => {
      const SCHNITT = { stufe: 'kuehl', schneiden: true };
      const zuZweit = async () => {
        profile = new Map([
          ['a', { teil: 'ki', abschnitte: [{ ...abschnitte.a[0], ...SCHNITT }, { ...abschnitte.a[1], stufe: 'kurz' }] }],
          ['b', { teil: 'ki', abschnitte: [ab('b1', 'Reh in Würfel schneiden', 10, 'hand', [], 60, { ...SCHNITT, empfindlich: ['fleisch'] }), { ...abschnitte.b[1], stufe: 'kurz' }] }],
        ]);
        const { unmount } = await zeige();
        await tippe('Ablauf planen');
        await waitFor(() => expect(saveMenuAblauf).toHaveBeenCalled());
        await tippe(screen.getByRole('radio', { name: 'Zu zweit' }));
        await waitFor(() => expect(gespeichert().personen).toBe(2));
        const ablauf = ohneMise(gespeichert());
        unmount();
        return ablauf;
      };
      const platz = (nr) => within(karte()).queryByRole('group', { name: `Person ${nr}` });

      it('steht auf der Karte je Person ein Schritt mit eigenem „Erledigt“, darunter, was nebenbei läuft', async () => {
        const ablauf = await zuZweit();
        const [erster] = ablauf.zeilen.filter(({ art }) => art === 'abschnitt');
        stelleUhr(2027, 0, 9, 0, erster.von + 1);
        await oeffne({ ablauf });
        expect([1, 2].map((nr) => platz(nr)?.textContent).join(' ')).toMatch(/Gemüse schneiden.*Reh in Würfel schneiden|Reh in Würfel schneiden.*Gemüse schneiden/);
        const [mitReh] = [1, 2].filter((nr) => within(platz(nr)).queryByText('Reh in Würfel schneiden'));
        expect(platz(mitReh)).toHaveTextContent('Eigenes Brett und Messer, danach heiß abwaschen.');
        const andere = platz(3 - mitReh).textContent;
        await tippe('Erledigt: Reh in Würfel schneiden');
        expect(saveMenuAblaufHaken).toHaveBeenCalledWith('m1', 'b|b1|arbeit|Reh in Würfel schneiden', heute);
        // Der andere Platz bleibt, wie er war
        expect(platz(3 - mitReh)?.textContent).toBe(andere);
        expect(within(karte()).queryByText('Reh in Würfel schneiden')).not.toBeInTheDocument();
        expect(within(karte()).queryByRole('button', { name: 'Erledigt' })).not.toBeInTheDocument();
      });

      it('steht in der Liste ein Block „Schneiden“ über alle Rezepte, Rohes zuletzt, der nur Schneideaufgaben zählt', async () => {
        await oeffne({ ablauf: await zuZweit() });
        const kopf = within(fenster()).getByRole('heading', { level: 4, name: /Schneiden 2 Aufgaben für 2 Rezepte, bis \d\d:\d\d Uhr/ });
        const block = within(kopf.closest('section'));
        expect(block.getAllByRole('heading', { level: 5 }).map((h) => h.textContent).slice(0, 2)).toEqual(['Zuerst, was noch gegart wird', 'Zuletzt rohes Fleisch und roher Fisch']);
        expect(block.getByText('Was nicht gleich in den Topf kommt, abgedeckt in den Kühlschrank. Rohes ganz nach unten.')).toBeInTheDocument();
        expect(block.queryByText(/^Danach .* in den Kühlschrank\.$/)).not.toBeInTheDocument();
        await tippe(block.getByRole('checkbox', { name: /Gemüse schneiden/ }));
        expect(kopf).toHaveTextContent('1 von 2 erledigt');
        expect(saveMenuAblaufHaken).toHaveBeenCalledWith('m1', SCHNEIDEN, heute);
      });
    });

    it('ein Doppeltipp hakt nicht gleich den nächsten Schritt mit ab', async () => {
      await oeffne();
      await tippe('Erledigt');
      await tippe('Erledigt');
      expect(saveMenuAblaufHaken).toHaveBeenCalledTimes(1);
      await erledige();
      expect(saveMenuAblaufHaken).toHaveBeenCalledTimes(2);
    });

    it('was liegen geblieben ist, steht unter dem nächsten Schritt, und nur für den, der abhakt', async () => {
      const ablauf = await rechne();
      const wuerzen = ablauf.zeilen.find(({ abschnitt }) => abschnitt === 'b1');
      stelleUhr(2027, 0, 9, 0, wuerzen.von + 1);
      await oeffne({ ablauf });
      expect(karte()).toHaveTextContent('Reh würzen');
      expect(within(karte()).queryByText('Davor noch offen')).not.toBeInTheDocument();
      await tippe(zeile(/Gemüse schneiden/));
      expect(within(karte()).getByRole('heading', { name: 'Davor noch offen' })).toBeInTheDocument();
      const offen = within(karte()).getByRole('checkbox', { name: /Suppe kochen/ });
      warte();
      await tippe(offen);
      expect(within(karte()).queryByText('Davor noch offen')).not.toBeInTheDocument();
      expect(karte()).toHaveTextContent('Reh würzen');
      expect(within(fenster()).getByText('2 von 4 erledigt')).toBeInTheDocument();
      expect(screen.getByRole('status')).toHaveTextContent('„Suppe kochen“ ist erledigt.');
    });

    it('ist der Abend geschafft, steht das da, und die Blöcke klappen zu', async () => {
      await oeffne();
      const anzahl = within(fenster()).getAllByRole('checkbox').length;
      for (let i = 0; i < anzahl; i += 1) await erledige();
      expect(within(fenster()).getByRole('heading', { level: 3, name: 'Alles erledigt' })).toBeInTheDocument();
      expect(screen.queryByRole('button', { name: 'Erledigt' })).not.toBeInTheDocument();
      expect(within(fenster()).queryByRole('checkbox')).not.toBeInTheDocument();
      const bloecke = within(fenster()).getAllByRole('button', { name: /Alles erledigt/, expanded: false });
      for (const block of bloecke) await tippe(block);
      expect(within(fenster()).getAllByRole('checkbox', { checked: true })).toHaveLength(anzahl);
    });

    it('ein Haken von einem anderen Gerät erscheint sofort', async () => {
      await oeffne();
      await act(async () => { zeichne({ ablaufHaken: hakenFuer('2027-01-09', SCHNEIDEN) }); });
      expect(zeile(/Gemüse schneiden/)).toBeChecked();
      await act(async () => { zeichne({ ablaufHaken: {} }); });
      expect(zeile(/Gemüse schneiden/)).not.toBeChecked();
    });

    it('ein neuer Plan behält die Haken', async () => {
      await oeffne({ ablaufHaken: hakenFuer('2027-01-09', SCHNEIDEN) });
      await tippe(screen.getByRole('radio', { name: 'Zu zweit' }));
      await waitFor(() => expect(gespeichert()?.personen).toBe(2));
      expect(zeile(/Gemüse schneiden/)).toBeChecked();
      expect(gespeichert()).not.toHaveProperty('ablaufHaken');
    });

    it('Haken aus dem letzten Jahr gelten nicht mehr', async () => {
      await oeffne({ ablaufHaken: hakenFuer('2026-01-09', SCHNEIDEN) });
      expect(zeile(/Gemüse schneiden/)).not.toBeChecked();
    });

    it('beim Öffnen liest sie die Abläufe einmal, auch wenn der Vergleich des Menüs länger braucht als das Lesen', async () => {
      const ablauf = await rechne();
      // Der Kalender fragt gleich beim Öffnen, sobald der Vergleich beim Anzeigen des Menüs fertig ist. Darauf warten,
      // auch auf einer langsamen Maschine
      const vergleiche = [];
      global.crypto = { subtle: { digest: (...teile) => {
        const hash = webcrypto.subtle.digest(...teile);
        vergleiche.push(hash);
        return hash;
      } } };
      await zeige({ ...menu, ablauf });
      await waitFor(() => expect(vergleiche.length).toBeGreaterThan(0));
      await act(async () => { await Promise.all(vergleiche); await new Promise((r) => { setTimeout(r, 0); }); });
      ladeGeltendeProfile.mockClear();
      let weiter;
      const gebremst = new Promise((fertig) => { weiter = fertig; });
      let erster = true; // nach dem Öffnen zuerst der Vergleich des Menüs, dann die Abläufe
      global.crypto = { subtle: { digest: async (...teile) => {
        const warte = erster;
        erster = false;
        if (warte) await gebremst;
        return webcrypto.subtle.digest(...teile);
      } } };
      await tippe('Ablauf ansehen');
      await waitFor(() => expect(ladeGeltendeProfile).toHaveBeenCalledTimes(1));
      await act(async () => { await new Promise((r) => { setTimeout(r, 30); }); });
      await act(async () => { weiter(); });
      await act(async () => { await new Promise((r) => { setTimeout(r, 30); }); });
      expect(ladeGeltendeProfile).toHaveBeenCalledTimes(1);
    });

    it('ein Haken liest die Abläufe der Rezepte nicht noch einmal', async () => {
      const ablauf = await rechne();
      ladeGeltendeProfile.mockClear();
      await oeffne({ ablauf });
      await waitFor(() => expect(ladeGeltendeProfile).toHaveBeenCalledTimes(1));
      await tippe(zeile(/Gemüse schneiden/));
      await act(async () => { await new Promise((r) => { setTimeout(r, 30); }); });
      expect(ladeGeltendeProfile).toHaveBeenCalledTimes(1);
    });

    it('ohne Netz gilt der Haken sofort', async () => {
      saveMenuAblaufHaken.mockReturnValue(new Promise(() => {}));
      await oeffne();
      await tippe(zeile(/Gemüse schneiden/));
      expect(zeile(/Gemüse schneiden/)).toBeChecked();
      await tippe(zeile(/Gemüse schneiden/));
      expect(zeile(/Gemüse schneiden/)).not.toBeChecked();
    });

    it('lässt er sich nicht speichern, geht er wieder weg, mit Meldung und zweitem Versuch', async () => {
      jest.spyOn(console, 'error').mockImplementation(() => {});
      await oeffne();
      const speichern = saveMenuAblaufHaken.getMockImplementation();
      saveMenuAblaufHaken.mockRejectedValue(new Error('permission-denied'));
      await tippe('Erledigt');
      expect(zeile(/Gemüse schneiden/)).not.toBeChecked();
      expect(screen.getByRole('status')).toHaveTextContent('Der Haken konnte nicht gespeichert werden.');
      saveMenuAblaufHaken.mockImplementation(speichern);
      await tippe('Noch einmal versuchen');
      expect(zeile(/Gemüse schneiden/)).toBeChecked();
    });

    it('wer nur ansehen darf, sieht Haken, setzt aber keine', async () => {
      const ablauf = await rechne();
      canEditMenu.mockReturnValue(false);
      await oeffne({ ablauf }, { currentUser: { id: 'u2', role: 'read' } });
      expect(within(fenster()).queryByRole('checkbox')).not.toBeInTheDocument();
      expect(screen.queryByRole('button', { name: 'Erledigt' })).not.toBeInTheDocument();
      await act(async () => { zeichne({ ablaufHaken: hakenFuer('2027-01-09', SCHNEIDEN) }); });
      expect(zeile(/Gemüse schneiden/)).toBeChecked();
      expect(zeile(/Gemüse schneiden/)).toBeDisabled();
      expect(karte()).toHaveTextContent('Suppe kochen');
    });

    it('wer schon abgehakt hat, hat angefangen; „Neu berechnen“ sagt dazu, was es mit Erledigtem macht', async () => {
      const ablauf = await rechne();
      stelleUhr(2027, 0, 9, 0, ablauf.zeilen[0].von + 5);
      await oeffne({ ablauf });
      expect(knopf('Noch nicht angefangen? Ab jetzt neu berechnen')).toBeInTheDocument();
      await tippe('Erledigt');
      expect(screen.queryByRole('button', { name: /Ab jetzt neu berechnen/ })).not.toBeInTheDocument();
      await act(async () => { zeichne({ portionCounts: { a: 8 } }); });
      expect(await screen.findByText(/Was du heute schon abgehakt hast, plant die neue Rechnung noch einmal ein\.$/)).toBeInTheDocument();
      // Ein Haupt-Knopf je Bildschirm
      expect(knopf('Neu berechnen')).toHaveClass('ui-button--primary');
      expect(knopf('Erledigt')).not.toHaveClass('ui-button--primary');
    });

    it('auf dem Handy klappt der Block beim Abhaken nicht zu', async () => {
      breite(390);
      const ablauf = await rechne();
      await oeffne({ ablauf });
      const kopf = within(fenster()).getByRole('button', { expanded: true });
      for (const kaestchen of within(fenster()).getAllByRole('checkbox')) await tippe(kaestchen);
      expect(kopf).toHaveAttribute('aria-expanded', 'true');
      expect(kopf).toHaveTextContent('Alles erledigt');
    });

    it('auf Englisch ist alles englisch', async () => {
      const ablauf = await rechne();
      await zeige({ ...menu, ablauf }, {}, { sprache: 'en', inhalteUebersetzen: true });
      saveMenuAblaufHaken.mockResolvedValue();
      await tippe('View cooking plan');
      await tippe('Done');
      expect(screen.getByRole('status')).toHaveTextContent('“Cut the vegetables” is done.');
      expect(screen.getByRole('dialog')).toHaveTextContent('1 of 4 done');
      expect(screen.getByRole('dialog')).not.toHaveTextContent(/rledigt|offen/);
    });
  });

  describe('Vom Plan in den Kochmodus', () => {
    const lange = [
      { ...recipes[0], steps: ['Schneiden', { type: 'heading', text: 'Suppe' }, 'Kochen', 'Pürieren'] },
      { ...recipes[1], steps: ['Würzen', 'Braten', 'Ruhen lassen'] },
    ];
    const fuer15 = { ...menu, portionCounts: { a: 15 } };
    const karte = () => within(within(fenster()).getByRole('region', { name: /^(Jetzt|Als Nächstes)$/ }));
    const zeile = (kennung) => fenster().querySelector(`.ablauf-spalte [data-kennung="${kennung}"]`);
    const topf = (kennung) => within(zeile(kennung)).queryByRole('button', { name: /^Im Kochmodus öffnen: / });
    const HERAUS = 'b|b2|ende|Reh braten';
    let onKochmodus;
    const oeffne = async (menue, props) => {
      const ergebnis = await zeige(menue, { recipes: lange, onKochmodus, ...props });
      if (!props?.ablaufStand) await tippe('Ablauf ansehen');
      await act(async () => {}); // Vergleich mit den Abläufen der Rezepte
      return ergebnis;
    };
    /** Klappt den Block mit diesem Schritt auf */
    const klappeAuf = async (kennung) => {
      for (const kopf of within(fenster()).queryAllByRole('button', { expanded: false })) {
        await tippe(kopf);
        if (zeile(kennung)) return;
        await tippe(kopf);
      }
    };
    beforeEach(() => {
      onKochmodus = jest.fn();
      breite(390);
      profile = new Map([
        ['a', { teil: 'ki', abschnitte: [abschnitte.a[0], { ...abschnitte.a[1], schritte: [2, 3] }] }],
        ['b', { teil: 'ki', abschnitte: [abschnitte.b[0], { ...abschnitte.b[1], schritte: [2, 3] }] }],
      ]);
    });

    it('der Knopf auf der Karte öffnet das Rezept am ersten Schritt, mit den Portionen des Menüs; Haken und Plan bleiben', async () => {
      const ablauf = await rechne(fuer15, { recipes: lange });
      await oeffne({ ...fuer15, ablauf });
      const kochmodus = karte().getByRole('button', { name: 'Im Kochmodus öffnen: Gemüse schneiden' });
      expect(kochmodus).toHaveTextContent('Im Kochmodus öffnen');
      expect(kochmodus).not.toHaveClass('ui-button--primary');
      await tippe(kochmodus);
      expect(onKochmodus).toHaveBeenCalledTimes(1);
      expect(onKochmodus).toHaveBeenCalledWith({ rezept: lange[0], stepIndex: 0, portionen: 15, stand: { umgeschaltet: {}, scrollTop: 0 } });
      expect(saveMenuAblaufHaken).not.toHaveBeenCalled();
      expect(saveMenuAblauf).not.toHaveBeenCalled();
    });

    it('der Topf an der Zeile hakt nicht ab, die Zeile selbst weiterhin schon; Herausnehmen öffnet den letzten Schritt', async () => {
      await oeffne({ ...menu, ablauf: await rechne(menu, { recipes: lange }) });
      await klappeAuf(HERAUS);
      await tippe(topf(HERAUS));
      expect(onKochmodus).toHaveBeenCalledWith(expect.objectContaining({ rezept: lange[1], stepIndex: 2, portionen: 4, stand: expect.objectContaining({ kennung: HERAUS }) }));
      const kaestchen = within(zeile(HERAUS)).getByRole('checkbox');
      expect(kaestchen).not.toBeChecked();
      expect(saveMenuAblaufHaken).not.toHaveBeenCalled();
      saveMenuAblaufHaken.mockResolvedValue();
      await tippe(kaestchen);
      expect(saveMenuAblaufHaken).toHaveBeenCalledWith('m1', HERAUS, expect.anything());
      expect(onKochmodus).toHaveBeenCalledTimes(1);
    });

    it('ein Plan von früher kennt die Rezeptschritte nicht: Das Rezept öffnet am Anfang', async () => {
      const ablauf = JSON.parse(JSON.stringify(await rechne(menu, { recipes: lange }), (key, wert) => (key === 'schritte' ? undefined : wert)));
      await oeffne({ ...menu, ablauf: { ...ablauf, version: 5 } });
      await klappeAuf(HERAUS);
      await tippe(topf(HERAUS));
      expect(onKochmodus).toHaveBeenCalledWith(expect.objectContaining({ stepIndex: 0 }));
    });

    it('eigene Aufgaben und Rezepte, die man nicht lesen darf, haben keinen Topf', async () => {
      const ablauf = await rechne(menu, { recipes: lange });
      const erster = ablauf.zeilen[0];
      const mitTisch = {
        ...ablauf,
        ereignisse: [{ id: 'x1', name: 'Tisch decken', von: erster.von - 30, minuten: 15 }],
        zeilen: [{ art: 'ereignis', ereignis: 'x1', von: erster.von - 30, bis: erster.von - 15 }, ...ablauf.zeilen],
      };
      canEditMenu.mockReturnValue(false);
      await oeffne({ ...menu, ablauf: mitTisch }, { currentUser: { id: 'u2', role: 'read' }, recipes: [lange[0]] });
      expect(karte().getByText('Tisch decken')).toBeInTheDocument();
      expect(karte().queryByRole('button', { name: /Kochmodus/ })).not.toBeInTheDocument();
      expect(topf('e|x1')).toBeNull();
      expect(topf('a|a1|arbeit|Gemüse schneiden')).not.toBeNull();
      await klappeAuf(HERAUS);
      expect(topf(HERAUS)).toBeNull();
    });

    it.each([
      ['am Rechner mit Maus', 1200, {}],
      ['ohne Weg dorthin', 390, { onKochmodus: null }],
    ])('%s gibt es keinen Kochmodus und keinen Topf', async (_name, px, props) => {
      const ablauf = await rechne(menu, { recipes: lange });
      breite(px);
      await oeffne({ ...menu, ablauf }, props);
      expect(within(fenster()).getAllByText('Gemüse schneiden').length).toBeGreaterThan(1);
      expect(within(fenster()).queryByRole('button', { name: /Kochmodus/ })).not.toBeInTheDocument();
    });

    it('zu zweit steht auf der Karte je Person nur der Topf, ohne Text', async () => {
      const { unmount } = await zeige(menu, { recipes: lange });
      await tippe('Ablauf planen');
      await waitFor(() => expect(saveMenuAblauf).toHaveBeenCalled());
      await tippe(screen.getByRole('radio', { name: 'Zu zweit' }));
      await waitFor(() => expect(gespeichert().personen).toBe(2));
      const ablauf = ohneMise(gespeichert());
      unmount();
      await oeffne({ ...menu, ablauf });
      const toepfe = karte().getAllByRole('group').map((platz) => within(platz).getByRole('button', { name: /^Im Kochmodus öffnen: / }));
      expect(toepfe.length).toBeGreaterThan(0);
      toepfe.forEach((knopfMitTopf) => expect(knopfMitTopf).toHaveTextContent(/^$/));
      await tippe(toepfe[0]);
      expect(onKochmodus).toHaveBeenCalledTimes(1);
    });

    it('auf Englisch und Französisch', async () => {
      const ablauf = await rechne(menu, { recipes: lange });
      const { unmount } = await zeige({ ...menu, ablauf }, { onKochmodus }, { sprache: 'en', inhalteUebersetzen: true });
      await tippe('View cooking plan');
      expect(screen.getAllByRole('button', { name: 'Open in cooking mode: Cut the vegetables' })).toHaveLength(2);
      unmount();
      await zeige({ ...menu, ablauf }, { onKochmodus }, { sprache: 'fr', inhalteUebersetzen: true });
      await tippe('Voir le plan');
      expect(screen.getAllByRole('button', { name: /^Ouvrir en mode cuisine\s: Couper les légumes$/ })).toHaveLength(2);
    });

    describe('zurück', () => {
      let oberhalb; // so viel steht in der Ansicht über jeder Zeile
      let rahmen; // der Teil des Bildschirms, in dem sie scrollt
      let rechteck;
      const rolle = () => document.querySelector('.menue-ablauf-inhalt');
      beforeEach(() => {
        oberhalb = 900;
        rahmen = { top: 160, bottom: 800 };
        rechteck = jest.spyOn(Element.prototype, 'getBoundingClientRect').mockImplementation(function rechteckVon() {
          return this === rolle() ? rahmen : { top: oberhalb - (rolle()?.scrollTop ?? 0), height: 100 };
        });
      });
      afterEach(() => rechteck.mockRestore());

      const geheHinein = async (menue, scrollTop) => {
        const { unmount } = await oeffne(menue);
        await klappeAuf(HERAUS);
        rolle().scrollTop = scrollTop;
        await tippe(topf(HERAUS));
        unmount();
        return onKochmodus.mock.calls[0][0].stand;
      };

      it('ist der Ablauf gleich offen, samt Block, und die Zeile steht, wo sie stand, auch wenn darüber etwas dazukam', async () => {
        const menue = { ...menu, ablauf: await rechne(menu, { recipes: lange }) };
        const stand = await geheHinein(menue, 400);
        expect(stand).toMatchObject({ kennung: HERAUS, oben: 500 });
        oberhalb = 1020;
        await oeffne(menue, { ablaufStand: stand });
        expect(zeile(HERAUS)).toBeInTheDocument();
        expect(rolle().scrollTop).toBe(520);
        expect(fenster()).toHaveClass('menue-ablauf--zurueck');
      });

      it.each([
        ['hochkant geöffnet und quer zurück', { top: 160, bottom: 800 }, 400, { top: 60, bottom: 390 }, 290],
        ['quer geöffnet und hochkant zurück', { top: 60, bottom: 390 }, 820, { top: 160, bottom: 800 }, 160],
      ])('%s: Die Zeile ist trotzdem ganz im Bild', async (_name, vorher, scrollTop, nachher, oben) => {
        const menue = { ...menu, ablauf: await rechne(menu, { recipes: lange }) };
        rahmen = vorher;
        const stand = await geheHinein(menue, scrollTop);
        rahmen = nachher;
        await oeffne(menue, { ablaufStand: stand });
        expect(zeile(HERAUS).getBoundingClientRect().top).toBe(oben);
      });

      it.each([
        ['wandert die Zeile nicht mit', undefined, 460],
        ['bleibt es dabei, wohin jemand selbst gescrollt hat', 50, 50],
      ])('schiebt die Meldung zum veralteten Plan später alles nach unten, %s', async (_name, selbstGescrollt, erwartet) => {
        const menue = { ...menu, ablauf: await rechne(menu, { recipes: lange }) };
        const stand = await geheHinein(menue, 400);
        const neuerAblauf = { teil: 'autor', abschnitte: abschnitte.b.map((a) => ({ ...a, minuten: a.minuten + 5 })) };
        let gelesen;
        ladeGeltendeProfile.mockImplementation(() => new Promise((fertig) => { gelesen = () => fertig(new Map([...profile, ['b', neuerAblauf]])); }));
        await oeffne(menue, { ablaufStand: stand });
        expect(rolle().scrollTop).toBe(400);
        await waitFor(() => expect(gelesen).toBeDefined());
        if (selbstGescrollt !== undefined) rolle().scrollTop = selbstGescrollt;
        oberhalb = 960;
        await act(async () => { gelesen(); });
        expect(await within(fenster()).findByText('Der Ablauf ist nicht mehr aktuell')).toBeInTheDocument();
        expect(rolle().scrollTop).toBe(erwartet);
      });

      it('steht die Zeile nicht mehr im Plan, bleibt die Ansicht, wo sie war', async () => {
        const menue = { ...menu, ablauf: await rechne(menu, { recipes: lange }) };
        const stand = await geheHinein(menue, 400);
        await oeffne(menue, { ablaufStand: { ...stand, kennung: 'b|weg|arbeit|Weg' } });
        expect(rolle().scrollTop).toBe(400);
      });

      it('schließt ihn jemand, endet der Weg', async () => {
        const menue = { ...menu, ablauf: await rechne(menu, { recipes: lange }) };
        const onAblaufGeschlossen = jest.fn();
        await oeffne(menue, { ablaufStand: { umgeschaltet: {}, scrollTop: 0 }, onAblaufGeschlossen });
        expect(onAblaufGeschlossen).not.toHaveBeenCalled();
        await tippe('Ablauf schließen');
        await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
        expect(onAblaufGeschlossen).toHaveBeenCalledTimes(1);
      });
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
