import React from 'react';
import { act, cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import RecipeDetail from '../RecipeDetail';
import folgenVon from './folgen';
import { istBereit, schritteFuer } from './seiten';
import { encodeRecipeLink } from '../../utils/recipeLinks';
import { getUserFavorites } from '../../utils/userFavorites';

// Die Schritte suchen ihre Stellen in der echten Rezeptansicht: Verschwindet dort eine Markierung oder ändert ein Fenster seinen
// Aufbau, fällt es hier auf und nicht erst am Handy. Nachgestellt ist nur, was die Ansicht in der Datenbank nachfragt.
jest.mock('../../firebase', () => ({ db: {}, functions: {} }));
jest.mock('../../utils/customLists', () => {
  const echt = jest.requireActual('../../utils/customLists');
  return {
    ...echt,
    getCustomLists: async () => ({ portionUnits: [], conversionTable: echt.DEFAULT_CONVERSION_TABLE }),
    getButtonIcons: async () => ({}),
    getCommonAdjectives: async () => ({ temperature: [], state: [], sizing: [], protected: [] }),
    getIgnoredTerms: async () => [],
    getAvailableUnits: async () => [],
    addMissingConversionEntries: async () => {},
  };
});
jest.mock('../../utils/seasonMatrix', () => ({ subscribeToSeasonMatrix: (melde) => { melde([]); return () => {}; } }));
jest.mock('../../utils/recipeCookDates', () => ({
  getCookDatesForRecipes: async () => [],
  subscribeCookDates: (_recipeId, melde) => { melde([]); return () => {}; },
  setCookDate: async () => {},
  deleteCookDate: async () => {},
}));
jest.mock('../../utils/recipeRatings', () => ({
  getUserRating: async () => null,
  getUserRatingData: async () => ({ rating: null, comment: null }),
  getAllRatings: async () => [],
  subscribeToRatingSummary: () => () => {},
  rateRecipe: async () => {},
  deleteRating: async () => {},
}));
jest.mock('../../contexts/NutritionReferenceContext', () => ({
  useNutritionReference: () => ({ rows: [], loading: false, reload: async () => [] }),
}));
jest.mock('../../utils/userFavorites', () => ({ getCachedUserFavorites: () => null, getUserFavorites: jest.fn() }));
jest.mock('../../utils/recipeFirestore', () => ({
  updateRecipe: async () => {}, enableRecipeSharing: async () => 'neu', resetRecipeThumbnail: async () => {},
}));
jest.mock('../../hooks/useRezeptInhalt', () => () => null);
jest.mock('../../utils/vorratFirestore', () => ({ subscribeVorrat: () => () => {}, saveVorrat: async () => {} }));
jest.mock('../../utils/printFormatsFirestore', () => ({ getPrintFormats: async () => [] }));
jest.mock('../../utils/einkaufslistenFirestore', () => ({
  ladeEinkaufsliste: (_uid, _listeId, melde) => melde(null),
  subscribeEinkaufsliste: () => () => {},
  saveEinkaufsliste: async () => {},
  deleteEinkaufsliste: async () => {},
}));
jest.mock('../FollowButton', () => () => null);
jest.mock('../AblaufPruefen', () => () => null);

const anna = { id: 'anna', vorname: 'Anna', nachname: 'Muster', role: 'edit' };
const suppe = {
  id: 'suppe',
  title: 'Spargelsuppe',
  authorId: 'anna',
  portionen: 4,
  images: [{ url: 'eins.jpg' }],
  ingredients: ['500 g Spargel', '200 ml Sahne'],
  steps: ['Schälen', 'Kochen'],
};
// Ein Rezept von jemand anderem, mit Freigabe-Link
const fremdes = { ...suppe, id: 'fremd', authorId: 'mia', shareId: 'abc' };
// Ein eigenes, das in einer privaten Liste liegt: Noch sehen es nicht alle
const privates = { ...suppe, id: 'privat', groupId: 'meine-liste', isPrivate: true };

const kontext = { currentUser: anna, listen: [], menues: [] };
const texte = (folge) => schritteFuer(folge, kontext).map((schritt) => schritt.text);
const schritt = (folge, text) => schritteFuer(folge, kontext).find((s) => s.text === text);
const breite = window.innerWidth;

async function zeige(recipe = suppe, props = {}) {
  render(
    <RecipeDetail
      recipe={recipe}
      currentUser={anna}
      allRecipes={[suppe, fremdes, privates]}
      publicGroupId="alle"
      onBack={() => {}}
      onEdit={() => {}}
      onCreateVersion={() => {}}
      onPublish={() => {}}
      onToggleFavorite={async (_id, favorit) => favorit}
      {...props}
    />
  );
  await act(async () => {});
}

beforeEach(() => {
  getUserFavorites.mockResolvedValue([]);
  window.scrollTo = () => {};
  window.innerWidth = 390;
  window.dispatchEvent(new Event('resize'));
  // jsdom kennt keine Maße: Ohne sie stünde für die Einführung nichts auf der Seite
  jest.spyOn(Element.prototype, 'getClientRects').mockReturnValue([{}]);
});

afterEach(() => {
  jest.restoreAllMocks();
  window.innerWidth = breite;
});

const stelle = (name) => document.querySelector(`[data-einfuehrung="rezept-${name}"]`);
const fenster = () => document.querySelector('[aria-modal="true"]');
/** Was sich im Schritt, der ein Fenster schließt, bedienen lässt */
const kreuz = (schliessen) => schliessen.bedienbar(schliessen.ziel());

describe('vor dem Kochen (Folge `rezeptansicht`)', () => {
  test('fünf Schritte, jede Stelle steht in der echten Ansicht', async () => {
    await zeige();
    expect(texte('rezeptansicht')).toEqual(['rezeptFavorit', 'rezeptPortionen', 'rezeptEinkauf', 'rezeptEinkaufZu', 'rezeptKochmodus']);
    expect(schritt('rezeptansicht', 'rezeptFavorit').ziel()).toBe(screen.getByRole('button', { name: 'Zu Favoriten hinzufügen' }));
    expect(schritt('rezeptansicht', 'rezeptPortionen').ziel()).toBe(screen.getByRole('heading', { name: 'Zutaten für' }).parentElement);
    expect(schritt('rezeptansicht', 'rezeptEinkauf').ziel()).toBe(screen.getByRole('button', { name: 'Einkaufsliste öffnen' }));
    expect(schritt('rezeptansicht', 'rezeptKochmodus').ziel()).toBe(screen.getByRole('button', { name: 'Kochmodus aktivieren' }));
  });

  test('die Folge wartet, bis die Favoriten gelesen sind: Vorher stünde ein Favorit noch als keiner da', async () => {
    let liefere;
    getUserFavorites.mockReturnValue(new Promise((fertig) => { liefere = fertig; }));
    await zeige();
    expect(istBereit('rezeptansicht')).toBe(false);
    expect(istBereit('rezeptansicht-danach')).toBe(false);

    await act(async () => liefere(['suppe']));
    expect(istBereit('rezeptansicht')).toBe(true);
    expect(istBereit('rezeptansicht-danach')).toBe(true);
    // Das Rezept ist schon Favorit: Der Tipp nähme es wieder heraus
    expect(texte('rezeptansicht')).toEqual(['rezeptPortionen', 'rezeptEinkauf', 'rezeptEinkaufZu', 'rezeptKochmodus']);
  });

  test('der Tipp auf den Favoriten zählt nur (Ablaufplan 10): Der echte bliebe am Konto hängen', async () => {
    await zeige();
    const favorit = schritt('rezeptansicht', 'rezeptFavorit');
    expect(favorit).toMatchObject({ ereignis: 'click', ohneWirkung: true });
    // Nichts an der Seite entscheidet mehr, ob der Schritt erledigt ist: Es zählt der Tipp, den die Sperre abfängt
    expect(favorit.erledigt).toBeUndefined();
    expect(favorit.ziel()).toHaveAttribute('aria-pressed', 'false');
  });

  test('Portionen: Hervorgehoben ist die Kopfzeile der Zutaten, bedienen lässt sich die Wahl; + oder − zählt, die Zahl dazwischen nicht', async () => {
    await zeige();
    const portionen = schritt('rezeptansicht', 'rezeptPortionen');
    const kopf = portionen.ziel();
    const wahl = portionen.bedienbar(kopf);
    expect(wahl).toBe(document.querySelector('.serving-control'));
    expect(kopf).toContainElement(wahl);
    expect(portionen.ereignis).toBe('click');
    expect([...wahl.querySelectorAll('button')].map((knopf) => portionen.trifft(knopf))).toEqual([true, true]);
    expect(portionen.trifft(wahl.querySelector('.serving-display'))).toBe(false);
    expect(portionen.trifft(screen.getByRole('heading', { name: 'Zutaten für' }))).toBe(false);
  });

  test('Portionen: Der Rahmen reicht bis zur vierten Zutat, bei einem kurzen Rezept bis zur letzten', async () => {
    await zeige();
    const portionen = schritt('rezeptansicht', 'rezeptPortionen');
    expect(portionen.bis(portionen.ziel())).toHaveTextContent('200 ml Sahne');

    cleanup();
    await zeige({ ...suppe, ingredients: ['500 g Spargel', '200 ml Sahne', { type: 'heading', text: 'Zum Würzen' }, 'Salz', 'Pfeffer', 'Muskat'] });
    const zeile = portionen.bis(portionen.ziel());
    expect(zeile).toHaveTextContent('Salz');
    expect([...zeile.parentElement.children].indexOf(zeile)).toBe(3);
  });

  test('ohne Portionen am Rezept gibt es den Schritt nicht', async () => {
    await zeige({ ...suppe, portionen: undefined });
    expect(texte('rezeptansicht')).not.toContain('rezeptPortionen');
  });

  test('die Einkaufsliste öffnet sich echt; der Schritt danach zeigt das Fenster selbst, und sein Kreuz schließt es', async () => {
    await zeige();
    const oeffnen = schritt('rezeptansicht', 'rezeptEinkauf');
    const schliessen = schritt('rezeptansicht', 'rezeptEinkaufZu');
    expect(oeffnen.erledigt()).toBe(false);
    expect(schliessen.ziel()).toBeNull();

    fireEvent.click(oeffnen.ziel());
    await waitFor(() => expect(oeffnen.erledigt()).toBe(true));
    expect(fenster()).toHaveClass('shopping-list-modal');
    // Das Fenster gehört zum Schritt: Die Einführung tritt davor nicht zurück
    expect(fenster().matches(schliessen.fenster)).toBe(true);
    // Hell und scharf steht das ganze Fenster da (R12); bedienen lässt sich darin nur das Kreuz, und es trägt den Ring
    expect(schliessen.ziel()).toBe(fenster());
    expect(kreuz(schliessen)).toBe(within(fenster()).getByRole('button', { name: 'Einkaufsliste schließen' }));
    expect(schliessen).toMatchObject({ ereignis: 'click', ring: true, ohneNachklang: true });

    fireEvent.click(kreuz(schliessen));
    await waitFor(() => expect(fenster()).toBeNull());
  });

  test('verlinkt das Rezept ein anderes, fragt die Einkaufsliste zuerst nach den Portionen: Auch dieses Fenster schließt das Kreuz', async () => {
    const mitFond = { ...suppe, ingredients: ['500 g Spargel', `200 ml ${encodeRecipeLink('fremd', 'Gemüsefond')}`] };
    await zeige(mitFond);
    const oeffnen = schritt('rezeptansicht', 'rezeptEinkauf');
    const schliessen = schritt('rezeptansicht', 'rezeptEinkaufZu');

    fireEvent.click(oeffnen.ziel());
    await waitFor(() => expect(oeffnen.erledigt()).toBe(true));
    expect(fenster()).toHaveClass('portion-selector-modal');
    expect(fenster().matches(schliessen.fenster)).toBe(true);
    expect(schliessen.ziel()).toBe(fenster());
    expect(fenster()).toContainElement(kreuz(schliessen));

    fireEvent.click(kreuz(schliessen));
    await waitFor(() => expect(fenster()).toBeNull());
  });

  test('der Kochmodus beendet die Folge: Danach steht die Ansicht nicht mehr da, an der eine Folge beginnen könnte', async () => {
    await zeige();
    const kochmodus = schritt('rezeptansicht', 'rezeptKochmodus');
    expect(kochmodus).toMatchObject({ ereignis: 'click', verlaesst: true });

    fireEvent.click(kochmodus.ziel());
    await act(async () => {});
    expect(screen.getByRole('button', { name: 'Kochmodus beenden' })).toBeInTheDocument();
    expect(istBereit('rezeptansicht')).toBe(false);
  });
});

describe('nach dem Kochen (Folge `rezeptansicht-danach`)', () => {
  test.each([
    ['das Kochtagebuch', 'rezeptKochtagebuch', 'rezeptKochtagebuchZu', 'cook-date-modal', 'Kochtagebuch'],
    ['die Bewertung', 'rezeptBewerten', 'rezeptBewertenZu', 'rating-modal', 'Rezept bewerten'],
  ])('%s öffnet sich echt; der Schritt danach zeigt das Fenster selbst, und sein Kreuz schließt es', async (_was, auf, zu, klasse, titel) => {
    await zeige();
    const oeffnen = schritt('rezeptansicht-danach', auf);
    const schliessen = schritt('rezeptansicht-danach', zu);
    expect(oeffnen.erledigt()).toBe(false);

    fireEvent.click(oeffnen.ziel());
    await waitFor(() => expect(oeffnen.erledigt()).toBe(true));
    expect(fenster()).toHaveClass(klasse);
    expect(fenster()).toHaveTextContent(titel);
    expect(fenster().matches(schliessen.fenster)).toBe(true);
    expect(schliessen.ziel()).toBe(fenster());
    expect(fenster()).toContainElement(kreuz(schliessen));
    expect(schliessen).toMatchObject({ ereignis: 'click', ring: true, ohneNachklang: true });

    fireEvent.click(kreuz(schliessen));
    await waitFor(() => expect(fenster()).toBeNull());
  });

  test('am eigenen Rezept: Teilen und Bearbeiten zählen nur, der echte Tipp gäbe das Rezept heraus oder führte weg', async () => {
    await zeige();
    expect(texte('rezeptansicht-danach')).toEqual([
      'rezeptKochtagebuch', 'rezeptKochtagebuchZu', 'rezeptBewerten', 'rezeptBewertenZu', 'rezeptTeilen', 'rezeptBearbeiten',
    ]);
    const teilen = schritt('rezeptansicht-danach', 'rezeptTeilen');
    const bearbeiten = schritt('rezeptansicht-danach', 'rezeptBearbeiten');
    expect(teilen).toMatchObject({ ereignis: 'click', ohneWirkung: true });
    expect(teilen.ziel()).toBe(screen.getByRole('button', { name: /Teilen/ }));
    expect(bearbeiten).toMatchObject({ ereignis: 'click', ohneWirkung: true });
    expect(bearbeiten.ziel()).toBe(screen.getByRole('button', { name: 'Rezept bearbeiten' }));
    expect(bearbeiten.verlaesst).toBeUndefined();
  });

  test('am fremden Rezept: statt Bearbeiten die eigene Version, und Teilen ist der Knopf zum Link, den es schon gibt', async () => {
    await zeige(fremdes);
    expect(texte('rezeptansicht-danach').slice(-2)).toEqual(['rezeptTeilen', 'rezeptEigeneVersion']);
    expect(schritt('rezeptansicht-danach', 'rezeptTeilen').ziel()).toBe(document.querySelector('.share-copy-url-button'));
    const version = schritt('rezeptansicht-danach', 'rezeptEigeneVersion');
    expect(version).toMatchObject({ ereignis: 'click', ohneWirkung: true });
    expect(version.ziel()).toBe(screen.getByRole('button', { name: 'Eigene Version erstellen' }));
  });

  test('fehlt ein Knopf der Zeile, fehlen sein Schritt und der zum Schließen: Die Einführung wartete sonst auf ein Fenster, das nie kommt', async () => {
    // Ein Gast hat kein Kochtagebuch. Einführungen bekommt er nie, die Zeile ohne den Knopf gibt es aber nur bei ihm
    await zeige(suppe, { currentUser: { ...anna, isGuest: true } });
    expect(stelle('kochtagebuch')).toBeNull();
    expect(texte('rezeptansicht-danach').slice(0, 2)).toEqual(['rezeptBewerten', 'rezeptBewertenZu']);
  });

  test('wer weder teilen noch ändern darf, bekommt nur Kochtagebuch und Bewerten', async () => {
    await zeige(fremdes, { currentUser: { ...anna, role: 'read' }, recipe: { ...fremdes, shareId: undefined } });
    expect(texte('rezeptansicht-danach')).toEqual(['rezeptKochtagebuch', 'rezeptKochtagebuchZu', 'rezeptBewerten', 'rezeptBewertenZu']);
  });

  test('wer nur lesen darf, endet am Knopf zum Link: Teilen ist dann der letzte Schritt, und sein Satz sagt das', async () => {
    await zeige(fremdes, { currentUser: { ...anna, role: 'read' } });
    expect(stelle('bearbeiten')).toBeNull();
    expect(stelle('version')).toBeNull();
    expect(texte('rezeptansicht-danach')).toEqual([
      'rezeptKochtagebuch', 'rezeptKochtagebuchZu', 'rezeptBewerten', 'rezeptBewertenZu', 'rezeptTeilenEnde',
    ]);
    const teilen = schritt('rezeptansicht-danach', 'rezeptTeilenEnde');
    expect(teilen).toMatchObject({ ereignis: 'click', ohneWirkung: true });
    expect(teilen.ziel()).toBe(document.querySelector('.share-copy-url-button'));
  });
});

describe('Rezept veröffentlichen (Folge `rezeptansicht-veroeffentlichen`)', () => {
  test('am eigenen Rezept, das noch nicht alle sehen: das Schloss, und der Tipp zählt nur', async () => {
    const onPublish = jest.fn();
    await zeige(privates, { onPublish });
    expect(texte('rezeptansicht-veroeffentlichen')).toEqual(['rezeptVeroeffentlichen']);
    const schloss = schritt('rezeptansicht-veroeffentlichen', 'rezeptVeroeffentlichen');
    expect(schloss).toMatchObject({ ereignis: 'click', ohneWirkung: true });
    expect(schloss.ziel()).toBe(screen.getByRole('button', { name: 'Rezept veröffentlichen' }));
  });

  test.each([
    ['an einem Rezept, das alle sehen', suppe, {}],
    ['an einem fremden Rezept', { ...privates, authorId: 'mia' }, {}],
    ['wo das Schloss nur anzeigt und nichts veröffentlicht (das Rezept liegt in keiner privaten Liste)', { ...suppe, isPrivate: true }, {}],
    ['wo die Ansicht nicht veröffentlichen kann', privates, { onPublish: undefined }],
  ])('kein Schritt %s', async (_wo, recipe, props) => {
    await zeige(recipe, props);
    expect(istBereit('rezeptansicht-veroeffentlichen')).toBe(true);
    expect(texte('rezeptansicht-veroeffentlichen')).toEqual([]);
  });
});

test('die Folgen der Rezeptansicht, in der Reihenfolge, in der sie laufen', () => {
  expect(folgenVon('rezeptansicht')).toEqual(['rezeptansicht', 'rezeptansicht-danach', 'rezeptansicht-veroeffentlichen']);
});

test('steht keine Rezeptansicht da, wartet jede ihrer Folgen', () => {
  expect(stelle('aktionen')).toBeNull();
  expect(folgenVon('rezeptansicht').map(istBereit)).toEqual([false, false, false]);
});
