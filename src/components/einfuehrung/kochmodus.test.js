import React from 'react';
import { act, fireEvent, render, screen, within } from '@testing-library/react';
import RecipeDetail from '../RecipeDetail';
import { CookingSessionProvider } from '../../contexts/CookingSessionContext';
import folgenVon from './folgen';
import { istBereit, schritteFuer } from './seiten';
import { beendeUebungslauf, beginneUebungslauf } from './uebungslauf';
import { getUserFavorites } from '../../utils/userFavorites';

// Die Schritte suchen ihre Stellen im echten Kochmodus: Ändert dort eine Karte, der Timer oder die Lasche ihren Aufbau, fällt es hier
// auf und nicht erst am Handy. Nachgestellt ist nur, was die Ansicht in der Datenbank nachfragt.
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
  getRecentlyCookedRecipeIds: async () => [],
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
  steps: ['Spargel schälen.', 'In Brühe 20 Minuten kochen.', 'Mit Sahne pürieren.'],
};

const kontext = { currentUser: anna, listen: [], menues: [] };
const schritte = () => schritteFuer('kochmodus', kontext);
const texte = () => schritte().map((schritt) => schritt.text);
const schritt = (text) => schritte().find((s) => s.text === text);
const breite = window.innerWidth;

const karten = () => [...document.querySelectorAll('.step-card')];
const geheZu = (nummer) => fireEvent.click(screen.getByRole('button', { name: `Gehe zu Schritt ${nummer}` }));

/** Wie das Mitglied über den Knopf am Rezept; der Kochmodus lädt danach seine Symbole */
const oeffneKochmodus = () => act(async () => {
  fireEvent.click(screen.getByRole('button', { name: 'Kochmodus aktivieren' }));
});

/** Die Rezeptansicht am Handy im Hochformat, mit `kochmodus` gleich darin */
async function zeige(recipe = suppe, { kochmodus = true } = {}) {
  render(
    <RecipeDetail
      recipe={recipe}
      currentUser={anna}
      allRecipes={[recipe]}
      publicGroupId="alle"
      onBack={() => {}}
      onEdit={() => {}}
      onCreateVersion={() => {}}
      onPublish={() => {}}
      onToggleFavorite={async (_id, favorit) => favorit}
    />
  );
  await act(async () => {});
  if (kochmodus) await oeffneKochmodus();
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

test('die Folge der Seite heißt wie die Seite; wer mehrere Rezepte zugleich kochen darf, hat eine zweite', () => {
  expect(folgenVon('kochmodus', anna)).toEqual(['kochmodus']);
  expect(folgenVon('kochmodus', { ...anna, parallelKochen: true })).toEqual(['kochmodus', 'kochmodus-mehrere']);
});

test('die Folge wartet, bis der Kochmodus hochkant dasteht', async () => {
  await zeige(suppe, { kochmodus: false });
  expect(istBereit('kochmodus')).toBe(false);

  await oeffneKochmodus();
  expect(istBereit('kochmodus')).toBe(true);
});

test('drei Schritte, jede Stelle steht im echten Kochmodus', async () => {
  await zeige();
  expect(texte()).toEqual(['kochmodusKarte', 'kochmodusTimer', 'kochmodusLasche']);
  expect(schritt('kochmodusKarte').ziel()).toBe(karten()[0]);
  expect(schritt('kochmodusTimer').ziel()).toBe(screen.getByRole('button', { name: 'Timer für 20 Minuten starten' }));
  expect(schritt('kochmodusLasche').ziel()).toContainElement(screen.getByRole('button', { name: 'Kochmodus beenden' }));
});

test('der Wisch ist echt: Erledigt ist er, sobald eine andere Karte vorn steht, und der Rahmen liegt dann um sie', async () => {
  await zeige();
  const wischen = schritt('kochmodusKarte');
  expect(wischen).toMatchObject({ geste: 'wischen', richtung: 'links' });
  const erste = wischen.ziel();
  // Den Wisch bekommt die Spur, in der die Karten rollen: Die Scroll-Sperre der Dialoge lässt nur wischen, was zur Stelle gehört
  expect(wischen.bedienbar(erste)).toBe(document.querySelector('.step-carousel'));
  expect(wischen.bedienbar(erste)).toContainElement(erste);
  expect(wischen.erledigt(erste)).toBe(false);

  geheZu(2);
  expect(wischen.erledigt(erste)).toBe(true);
  expect(wischen.danach(erste)).toBe(karten()[1]);
});

test('die Tipps auf Timer und Lasche zählen nur: Kein Timer läuft los, und der Kochmodus bleibt offen', async () => {
  await zeige();
  expect(schritt('kochmodusTimer')).toMatchObject({ ereignis: 'click', ohneWirkung: true });
  expect(schritt('kochmodusLasche')).toMatchObject({ ereignis: 'click', ohneWirkung: true });
});

test('an der letzten Karte gibt es nichts weiterzuwischen', async () => {
  await zeige();
  geheZu(3);
  expect(texte()).toEqual(['kochmodusTimer', 'kochmodusLasche']);
});

test('der Timer steht an der Karte vorn oder der nächsten danach, sonst an der ersten davor', async () => {
  await zeige({ ...suppe, steps: ['Linsen 10 Minuten einweichen.', 'Zwiebel würfeln.', 'Alles 30 Minuten köcheln.', 'Abschmecken.'] });
  const timer = schritt('kochmodusTimer');
  expect(timer.ziel()).toBe(screen.getByRole('button', { name: 'Timer für 10 Minuten starten' }));

  geheZu(2);
  expect(timer.ziel()).toBe(screen.getByRole('button', { name: 'Timer für 30 Minuten starten' }));

  geheZu(4);
  expect(timer.ziel()).toBe(screen.getByRole('button', { name: 'Timer für 10 Minuten starten' }));
});

test('ein Rezept ohne Zeitangabe hat keinen Schritt für den Timer', async () => {
  await zeige({ ...suppe, steps: ['Spargel schälen.', 'Mit Sahne pürieren.'] });
  expect(texte()).toEqual(['kochmodusKarte', 'kochmodusLasche']);
});

test('ein Rezept mit einem Schritt und ohne Zeitangabe: Es bleibt die Lasche, und ihr Satz sagt das Ende an', async () => {
  await zeige({ ...suppe, steps: ['Alles in den Topf geben.'] });
  expect(texte()).toEqual(['kochmodusLasche']);
});

describe('mehrere Rezepte zugleich (Folge `kochmodus-mehrere`): eine Übung, die Kochsitzung speichert nichts', () => {
  const berta = { ...anna, id: 'berta', parallelKochen: true };
  const rotkohl = { ...suppe, id: 'rotkohl', title: 'Apfelrotkohl', steps: ['Rotkohl hobeln.', 'Zugedeckt köcheln.'] };
  const kloesse = { ...suppe, id: 'kloesse', title: 'Kartoffelklöße', steps: ['Kartoffeln kochen.', 'Klöße formen.'] };
  const kochbuch = [suppe, rotkohl, kloesse];
  const FOLGE = 'kochmodus-mehrere';
  const GESPEICHERT = 'cookingSession_berta';

  const mehrere = (currentUser = berta) => schritteFuer(FOLGE, { ...kontext, currentUser });
  // Welche Schritte es gibt, steht fest, sobald die Folge beginnt (Einfuehrung.js): hier, sobald der Kochmodus dasteht
  let folge = [];
  const schrittMehrere = (text) => folge.find((s) => s.text === text);
  const titel = () => document.querySelector('.cooking-mode-titlebar-title')?.textContent;
  const vorn = () => karten().findIndex((karte) => karte.classList.contains('active'));
  const leiste = () => document.querySelector('.cooking-dock--inline');
  const fenster = () => screen.queryByRole('dialog', { name: 'Was kochst du dazu?' });

  // Spielt die App nach: Die Kochsitzung öffnet ein Rezept, indem sie das angezeigte wechselt (app/useRezeptAktionen.js)
  function App({ currentUser }) {
    const [rezept, setRezept] = React.useState(suppe);
    return (
      <CookingSessionProvider persistForUserId={currentUser.id} recipes={kochbuch} onOpenRecipe={(recipe) => setRezept(recipe)}>
        <RecipeDetail
          recipe={rezept}
          currentUser={currentUser}
          allRecipes={kochbuch}
          publicGroupId="alle"
          onBack={() => {}}
          onEdit={() => {}}
          onCreateVersion={() => {}}
          onPublish={() => {}}
          onToggleFavorite={async (_id, favorit) => favorit}
        />
      </CookingSessionProvider>
    );
  }

  async function koche(currentUser = berta) {
    render(<App currentUser={currentUser} />);
    await act(async () => {});
    await oeffneKochmodus();
    folge = mehrere(currentUser);
  }

  /** Die Einführung lässt die Übung laufen, solange einer ihrer Schritte dran ist (SeitenEinfuehrung.js) */
  const beginne = () => act(async () => beginneUebungslauf(FOLGE));
  const beende = () => act(async () => beendeUebungslauf(FOLGE));
  const tippe = (element) => act(async () => { fireEvent.click(element); });

  async function nimmDazu(name) {
    await tippe(schrittMehrere('kochmodusDazu').ziel());
    await tippe(within(fenster()).getByRole('button', { name: `${name} dazunehmen` }));
  }

  beforeEach(() => localStorage.clear());
  afterEach(() => act(() => beendeUebungslauf(FOLGE)));

  test('drei Schritte, alle in derselben Übung; der erste steht am Knopf „Rezept dazunehmen“', async () => {
    await koche();
    expect(mehrere().map((s) => s.text)).toEqual(['kochmodusDazu', 'kochmodusWaehlen', 'kochmodusWechseln']);
    mehrere().forEach((s) => expect(s.uebungslauf).toBe(FOLGE));
    expect(schrittMehrere('kochmodusDazu').ziel()).toBe(screen.getByRole('button', { name: 'Weiteres Rezept dazunehmen' }));
  });

  test('ohne den Schalter der Rolle gibt es den Knopf nicht und damit keinen Schritt', async () => {
    await koche(anna);
    expect(mehrere(anna)).toEqual([]);
  });

  test('der Tipp auf den Knopf ist echt: Das Fenster öffnet sich und zeigt die Rezepte zum Üben', async () => {
    await koche();
    await beginne();
    const dazu = schrittMehrere('kochmodusDazu');
    expect(dazu.erledigt()).toBe(false);
    await tippe(dazu.ziel());
    expect(dazu.erledigt()).toBe(true);

    const waehlen = schrittMehrere('kochmodusWaehlen');
    expect(waehlen.ziel()).toBe(fenster());
    const ueben = within(fenster()).getByRole('region', { name: 'Zum Üben' });
    expect(within(ueben).getAllByRole('button').map((b) => b.getAttribute('aria-label')))
      .toEqual(['Apfelrotkohl dazunehmen', 'Kartoffelklöße dazunehmen']);
    // Bedienen lässt sich die Liste, nicht „Abbrechen“ und nicht die Suche
    const bedienbar = waehlen.bedienbar(fenster());
    expect(bedienbar).toContainElement(ueben);
    expect(bedienbar).not.toContainElement(within(fenster()).getByRole('button', { name: 'Abbrechen' }));
    expect(bedienbar).not.toContainElement(within(fenster()).getByLabelText('Rezept suchen'));
  });

  test('solange das Fenster kein Rezept zum Antippen zeigt, hat der Schritt keine Stelle', async () => {
    await koche();
    await tippe(schrittMehrere('kochmodusDazu').ziel());
    // Ohne Übung: nur der Hinweis auf die Suche
    expect(fenster()).toBeInTheDocument();
    expect(schrittMehrere('kochmodusWaehlen').ziel()).toBeNull();
  });

  test('das gewählte Rezept kommt nach vorn, das erste wartet in der Leiste; ein Tipp darauf holt es an seinem Schritt zurück', async () => {
    await koche();
    geheZu(2);
    await beginne();
    await nimmDazu('Apfelrotkohl');

    expect(titel()).toBe('Apfelrotkohl');
    expect(fenster()).toBeNull();
    expect(schrittMehrere('kochmodusWaehlen').erledigt()).toBe(true);
    const wechseln = schrittMehrere('kochmodusWechseln');
    expect(wechseln).toMatchObject({ ereignis: 'click' });
    expect(wechseln.ziel()).toBe(leiste());
    expect(within(leiste()).getByText('Spargelsuppe')).toBeInTheDocument();

    await tippe(wechseln.bedienbar(leiste()));
    expect(titel()).toBe('Spargelsuppe');
    expect(vorn()).toBe(1);
    expect(within(leiste()).getByText('Apfelrotkohl')).toBeInTheDocument();
  });

  test('am Ende kocht wieder nur das erste Rezept, am selben Schritt, und gespeichert ist nichts', async () => {
    await koche();
    geheZu(2);
    await beginne();
    await nimmDazu('Apfelrotkohl');
    await tippe(schrittMehrere('kochmodusWechseln').bedienbar(leiste()));
    await beende();

    expect(titel()).toBe('Spargelsuppe');
    expect(vorn()).toBe(1);
    expect(leiste()).toBeNull();
    expect(screen.queryByText(/läuft im Hintergrund/)).toBeNull();
    expect(localStorage.getItem(GESPEICHERT)).toBeNull();
  });

  test('„Überspringen“ am offenen Fenster: Es schließt, und nichts ist dazugekommen', async () => {
    await koche();
    await beginne();
    await tippe(schrittMehrere('kochmodusDazu').ziel());
    expect(fenster()).toBeInTheDocument();
    await beende();

    expect(fenster()).toBeNull();
    expect(titel()).toBe('Spargelsuppe');
    expect(leiste()).toBeNull();
    expect(localStorage.getItem(GESPEICHERT)).toBeNull();
  });

  test('„Überspringen“, während das Übungs-Rezept vorn steht: Das erste kommt an seinem Schritt zurück, das andere ist weg', async () => {
    await koche();
    geheZu(3);
    await beginne();
    await nimmDazu('Kartoffelklöße');
    expect(titel()).toBe('Kartoffelklöße');
    await beende();

    expect(titel()).toBe('Spargelsuppe');
    expect(vorn()).toBe(2);
    expect(leiste()).toBeNull();
    expect(screen.getByRole('button', { name: 'Kochmodus beenden' })).toBeInTheDocument();
    expect(localStorage.getItem(GESPEICHERT)).toBeNull();
  });

  test('ohne Übung speichert dasselbe Dazunehmen: Das zweite Rezept bleibt in der Sitzung', async () => {
    await koche();
    await tippe(screen.getByRole('button', { name: 'Weiteres Rezept dazunehmen' }));
    fireEvent.change(within(fenster()).getByLabelText('Rezept suchen'), { target: { value: 'Rotkohl' } });
    await tippe(within(fenster()).getByRole('button', { name: 'Apfelrotkohl dazunehmen' }));

    expect(titel()).toBe('Apfelrotkohl');
    expect(JSON.parse(localStorage.getItem(GESPEICHERT)).entries.map((e) => e.recipeId ?? e.recipe?.id ?? e.id))
      .toEqual(['suppe', 'rotkohl']);
  });

  test('kochen schon zwei Rezepte, gibt es keinen Schritt: In eine echte Kochsitzung greift die Übung nicht ein', async () => {
    await koche();
    await tippe(screen.getByRole('button', { name: 'Weiteres Rezept dazunehmen' }));
    fireEvent.change(within(fenster()).getByLabelText('Rezept suchen'), { target: { value: 'Rotkohl' } });
    await tippe(within(fenster()).getByRole('button', { name: 'Apfelrotkohl dazunehmen' }));

    expect(leiste()).toBeInTheDocument();
    expect(mehrere()).toEqual([]);
  });
});
