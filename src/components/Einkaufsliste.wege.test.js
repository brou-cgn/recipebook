import React from 'react';
import { screen, fireEvent, waitFor, act, within } from '@testing-library/react';
import { renderWithProviders } from '../test-utils';
import RecipeDetail from './RecipeDetail';
import MenuDetail from './MenuDetail';
import GroupDetail from './GroupDetail';
import ConsumptionForm from './ConsumptionForm';
import { encodeRecipeLink } from '../utils/recipeLinks';
import { addMissingConversionEntries } from '../utils/customLists';
import { GRUNDZUTATEN } from '../utils/vorrat';
import { TESTMENUE, GRUNDTEIG, SONDERFAELLE, VERWEIS_INS_LEERE } from '../utils/__fixtures__/einkaufRezepte';

jest.mock('firebase/firestore', () => jest.requireActual('../../config/jest/leereDatenbank'));
jest.mock('../utils/customLists', () => {
  const echt = jest.requireActual('../utils/customLists');
  return {
    ...echt,
    getCustomLists: () => Promise.resolve({
      portionUnits: [], cuisineTypes: [], mealCategories: [], units: [], packageUnits: [], drinkUnits: [],
      conversionTable: echt.DEFAULT_CONVERSION_TABLE,
    }),
    getButtonIcons: () => Promise.resolve({}),
    getCommonAdjectives: () => Promise.resolve({ temperature: [], state: [], sizing: [], protected: [] }),
    getIgnoredTerms: () => Promise.resolve([]),
    addMissingConversionEntries: jest.fn(),
  };
});

// Nichts davon berührt die Liste; ohne Mock liefen die Zugriffe gegen Firestore.
jest.mock('./RecipeRating', () => () => null);
jest.mock('./AblaufPruefen', () => () => null);
jest.mock('../utils/userFavorites', () => ({
  getUserFavorites: () => Promise.resolve([]), getCachedUserFavorites: () => null,
}));
jest.mock('../utils/menuFavorites', () => ({ getUserMenuFavorites: () => Promise.resolve([]) }));
// Verglichen wird die Liste ohne Vorrat; was der Vorrat abzieht, prüft der letzte Test und ShoppingListModal.vorrat.test.js
let mockVorrat;
jest.mock('../utils/vorratFirestore', () => ({
  subscribeVorrat: (uid, callback) => { if (mockVorrat) callback(mockVorrat); return () => {}; },
  saveVorrat: () => Promise.resolve(),
}));
// Unter welchem Namen jeder Weg seine Haken merkt
const mockListen = [];
// Datenbank mit den angefangenen Listen; leer heißt: nichts gemerkt
let mockGemerkt = {};
jest.mock('../utils/einkaufslistenFirestore', () => ({
  ladeEinkaufsliste: (uid, listeId, callback) => callback(mockGemerkt[listeId] || null),
  subscribeEinkaufsliste: (uid, listeId, callback) => {
    mockListen.push([uid, listeId]);
    callback(mockGemerkt[listeId] || null);
    return () => {};
  },
  saveEinkaufsliste: (uid, listeId, stand) => {
    mockGemerkt[listeId] = { ...stand, geaendertAmMs: Date.now() };
    return Promise.resolve();
  },
  deleteEinkaufsliste: (uid, listeId) => { delete mockGemerkt[listeId]; return Promise.resolve(); },
}));

// Die echte Liste rendern und nebenbei festhalten, was bei ihr ankommt
let mockItems;
jest.mock('./ShoppingListModal', () => {
  const Echt = jest.requireActual('./ShoppingListModal').default;
  return function MitlesendesModal(props) {
    mockItems = props.items;
    return <Echt {...props} />;
  };
});

const person = { id: 'user-1', vorname: 'Test', nachname: 'Person', role: 'edit' };
const REZEPTE = [...TESTMENUE, GRUNDTEIG, SONDERFAELLE, VERWEIS_INS_LEERE].map((r) => ({
  ...r, authorId: 'user-1', groupId: 'liste-1', steps: ['Kochen'],
}));

const zeilen = () => [...document.querySelectorAll('.shopping-list-item-text')].map((el) => el.textContent);
const idsVon = (text) => mockItems.find((item) => item.text === text)?.ingredientIDs;
const fehlendeRezepte = () => [...document.querySelectorAll('.shopping-list-item')]
  .filter((el) => within(el).queryByText('Rezept fehlt'))
  .map((el) => el.querySelector('.shopping-list-item-text').textContent);
const fehlendeUmrechnungen = () => (
  addMissingConversionEntries.mock.calls.flatMap(([fehlend]) => fehlend.map(({ unit, ingredient }) => [unit, ingredient]))
);

async function geladen() {
  await act(async () => { await new Promise((fertig) => setTimeout(fertig, 0)); });
}

async function oeffne() {
  await geladen();
  fireEvent.click(screen.getByLabelText('Einkaufsliste öffnen'));
  const erstellen = screen.queryByText('Einkaufsliste erstellen');
  if (erstellen) fireEvent.click(erstellen);
  await waitFor(() => expect(document.querySelector('.shopping-list-modal')).toBeInTheDocument());
}

/**
 * Vergleich vorher/nachher (Vorhaben Vorrat, PR 1): Die erwarteten Zeilen hat der Code vor dem Umbau
 * ausgegeben (main e6fa7c6), nicht jemand von Hand geschrieben. Wer die Ausgabe absichtlich ändert,
 * passt sie hier an. Auch Bekanntes, das kein Vorbild ist, steht deshalb so da: Der Weg „Liste“ fasst nichts
 * zusammen. Absichtlich geändert (PR 5): Liste und Event lösen verlinkte Rezepte auf, und ein Verweis auf ein
 * Rezept, das es nicht gibt, steht als eigene Zeile da.
 */
describe('Einkaufsliste: vier Wege, gleiche Ausgabe', () => {
  beforeEach(() => {
    addMissingConversionEntries.mockResolvedValue(undefined);
    mockVorrat = null;
    mockListen.length = 0;
    mockGemerkt = {};
  });

  test('Rezept', async () => {
    renderWithProviders(
      <RecipeDetail
        recipe={REZEPTE.find((r) => r.id === 'sonderfaelle')}
        allRecipes={REZEPTE}
        onBack={() => {}} onEdit={() => {}} onDelete={() => {}}
        currentUser={person}
      />
    );
    await oeffne();
    expect(zeilen()).toEqual([
      '3 Zwiebeln', '2 kleine Zwiebeln', '36 g Zucker', '19 g Salz', '1530 ml Milch', '40 ml Rum', 'Muskat',
      '100 ml lauwarmes Wasser', '600 g Mehl', '1 Würfel Hefe', 'Gewürze (nach Wahl)', '1 Msp. Backpulver', 'Salz',
      'Tomaten',
    ]);
    expect(fehlendeUmrechnungen()).toEqual([['Prise', 'Muskat'], ['Dose', 'Tomaten']]);
    // Grundteig (verlinkt) und eigene Zutat in einer Zeile; „Salz“ ohne Menge kommt aus einem reinen Text
    expect(idsVon('600 g Mehl')).toEqual(['weizenmehl', null]);
    expect(idsVon('3 Zwiebeln')).toEqual(['zwiebel']);
    expect(idsVon('Salz')).toEqual([null]);
    expect(idsVon('Gewürze (nach Wahl)')).toEqual([null]);
    expect(mockListen).toEqual([['user-1', 'rezept_sonderfaelle']]);
  });

  test('Menü', async () => {
    renderWithProviders(
      <MenuDetail
        menu={{ id: 'menu-1', name: 'Testmenü Wild', recipeIds: TESTMENUE.map((r) => r.id) }}
        recipes={REZEPTE}
        onBack={() => {}} onEdit={() => {}} onDelete={() => {}} onSelectRecipe={() => {}}
        onToggleMenuFavorite={() => Promise.resolve()}
        currentUser={person} allUsers={[]}
      />
    );
    await oeffne();
    expect(zeilen()).toEqual([
      '600 g Maronen', '2 Schalotten', '1 Zehe Knoblauch', '135 g Butter', '80 ml Weißwein', '1000 ml Gemüsebrühe',
      '200 g Sahne', '50 g Trüffelbutter', 'Salz', 'Pfeffer', 'Muskat', 'Cayennepfeffer', '1200 g Rehrücken',
      'Rotwein, trocken', '15 Wacholderbeeren, zerdrückt', '20 Pfefferkörner', 'Thymian', '2 Gewürznelken',
      '4 Lorbeerblätter', 'Preiselbeeren aus dem Glas', '1 Zimtstange',
      '5 cm Ingwerwurzel, in Scheiben geschnitten', 'Pflanzenöl', '75 g geräucherter Speck', 'Sahne (200 g)',
      '1000 g festkochende Kartoffeln', 'Rapsöl', '2 Knoblauchzehen', '5 Zweige Thymian', '6 g Salz',
      'Fleur de Sel', '1 Bio-Zitrone', 'Schnittlauch', '1 kleiner Rotkohl', '1 Gemüsezwiebel', '5 Wacholderbeeren',
      '2 Vanilleschote', '250 ml Kirschsaft', '150 ml Rotwein', '92 g Zucker', 'Gänseschmalz', 'Agavendicksaft',
      'Gemüsebrühe', '800 ml Schlagsahne', '8 Eigelb', 'Brauner Zucker',
    ]);
    expect(fehlendeUmrechnungen()).toEqual([
      ['TL', 'Thymian'], ['EL', 'Preiselbeeren aus dem Glas'], ['EL', 'Pflanzenöl'], ['Becher', 'Sahne (200 g)'],
      ['EL', 'Rapsöl'], ['TL', 'Fleur de Sel'], ['Bund', 'Schnittlauch'],
    ]);
    expect(mockItems.every((item) => item.ingredientIDs.length > 0 && item.ingredientIDs.every(Boolean))).toBe(true);
    expect(idsVon('92 g Zucker')).toEqual(['zucker']);
    expect(idsVon('Fleur de Sel')).toEqual(['salz']);
    expect(idsVon('135 g Butter')).toEqual(['butter']);
    expect(mockListen).toEqual([['user-1', 'menue_menu-1']]);
  });

  test('Menü mit Portionen und verlinktem Rezept', async () => {
    renderWithProviders(
      <MenuDetail
        menu={{
          id: 'menu-2', name: 'Sonderfälle', recipeIds: ['sonderfaelle', 'verweis-ins-leere', 'cremebrulee'],
          portionCounts: { sonderfaelle: 6, 'verweis-ins-leere': 2, cremebrulee: 0 },
        }}
        recipes={REZEPTE}
        onBack={() => {}} onEdit={() => {}} onDelete={() => {}} onSelectRecipe={() => {}}
        onToggleMenuFavorite={() => Promise.resolve()}
        currentUser={person} allUsers={[]}
      />
    );
    await oeffne();
    expect(zeilen()).toEqual([
      '4 1/2 Zwiebeln', '3 kleine Zwiebeln', '54 g Zucker', '19 1/8 g Salz', '2295 ml Milch', '60 ml Rum',
      'Muskat', '150 ml lauwarmes Wasser', 'Gewürze (nach Wahl)', '1 1/2 Msp. Backpulver', '431 1/4 g Mehl',
      'Salz', 'Tomaten', '3/5 Würfel Hefe', '1 Gelöschtes Rezept',
    ]);
    expect(fehlendeRezepte()).toEqual(['1 Gelöschtes Rezept']);
    expect(fehlendeUmrechnungen()).toEqual([['Prise', 'Muskat'], ['Dose', 'Tomaten']]);
  });

  test('Liste', async () => {
    renderWithProviders(
      <GroupDetail
        group={{ id: 'liste-1', type: 'private', name: 'Familie', ownerId: 'user-1', memberIds: ['user-1'], memberRoles: {} }}
        allUsers={[person]} currentUser={person}
        recipes={REZEPTE.filter((r) => ['sonderfaelle', 'cremebrulee', 'verweis-ins-leere'].includes(r.id))}
        allRecipes={REZEPTE}
        onBack={() => {}} onUpdateGroup={() => Promise.resolve()} onRemoveMember={() => Promise.resolve()}
        onDeleteGroup={() => {}} onSelectRecipe={() => {}} onAddRecipe={() => {}}
      />
    );
    await oeffne();
    expect(zeilen()).toEqual([
      '800 ml Schlagsahne', '80 g Zucker', '1 Vanilleschote', '8 Eigelb', 'Brauner Zucker', '1 Zwiebel',
      '2 Zwiebeln', '2 kleine Zwiebeln', '2-3 EL Zucker', '1/2 TL Salz', '1 TL Salz', '1 1/2 l Milch',
      '2 EL Milch', '4 cl Rum', '1 Prise Muskat', '100 ml lauwarmes Wasser', 'Gewürze (nach Wahl)',
      '1 Msp. Backpulver', '100 g Mehl', 'Salz', '1 Dose Tomaten', '1 Gelöschtes Rezept', '3 Tomaten', '1 Tomate',
      '187 1/2 g Mehl', '3 3/4 g Salz', '3/8 Würfel Hefe',
    ]);
    expect(fehlendeUmrechnungen()).toEqual([]);
    expect(idsVon('2-3 EL Zucker')).toEqual(['zucker']);
    // 3 von 8 Teilen Grundteig, obwohl er selbst nicht in der Liste steht
    expect(idsVon('187 1/2 g Mehl')).toEqual(['weizenmehl']);
    expect(fehlendeRezepte()).toEqual(['1 Gelöschtes Rezept']);
    expect(mockListen).toEqual([['user-1', 'liste_liste-1']]);
  });

  test('Rezept: ein Verweis auf ein Rezept, das es nicht gibt, steht als Zeile da; umbenannt ist es eine eigene Zeile', async () => {
    renderWithProviders(
      <RecipeDetail
        recipe={REZEPTE.find((r) => r.id === 'verweis-ins-leere')} allRecipes={REZEPTE}
        onBack={() => {}} onEdit={() => {}} onDelete={() => {}} currentUser={person}
      />
    );
    await oeffne();
    expect(zeilen()).toEqual(['4 Tomaten', '1 Gelöschtes Rezept']);
    expect(fehlendeRezepte()).toEqual(['1 Gelöschtes Rezept']);
    fireEvent.click(screen.getAllByLabelText('Zutat bearbeiten')[1]);
    fireEvent.change(document.querySelector('.shopping-list-edit-input'), { target: { value: '1 Tortenboden' } });
    fireEvent.keyDown(document.querySelector('.shopping-list-edit-input'), { key: 'Enter' });
    expect(zeilen()).toEqual(['4 Tomaten', '1 Tortenboden']);
    expect(fehlendeRezepte()).toEqual([]);
  });

  test('Event', async () => {
    mockVorrat = GRUNDZUTATEN; // Bei Events zieht der Vorrat bewusst nichts ab
    const einheiten = [{ einheitsgroesse: 0.2, einheit: 'Glas', gebindeinheit: '', einheitenProGebinde: '' }];
    const kasten = [{ einheitsgroesse: 0.33, einheit: 'Flasche', gebindeinheit: 'Kasten', einheitenProGebinde: 24 }];
    renderWithProviders(
      <ConsumptionForm
        event={{
          id: 'event1', eventName: 'Testfest',
          berechnung: {
            ergebnis: [
              {
                kategorie: 'd1:0', drinkId: 'd1', drinkLabel: encodeRecipeLink('sonderfaelle', 'Sonderfälle'),
                isCustomDrink: true, einheitIdx: 0, literMitPuffer: 4, gebinde: null, gebindeGroesseLiter: 0.2, einheiten,
              },
              {
                kategorie: 'd2:0', drinkId: 'd2', drinkLabel: 'Bier, 0,0%', isCustomDrink: true, einheitIdx: 0,
                literMitPuffer: 12.7, gebinde: 'Kasten', gebindeGroesseLiter: 0.33, einheiten: kasten,
              },
            ],
          },
        }}
        recipes={REZEPTE} onDone={() => {}} onCancel={() => {}} currentUser={person}
      />
    );
    await geladen();
    fireEvent.click(screen.getByRole('button', { name: /Einkaufsliste erstellen/ }));
    fireEvent.click(await screen.findByText('Einkaufsliste erstellen', { selector: '.portion-selector-footer button' }));
    await waitFor(() => expect(document.querySelector('.shopping-list-modal')).toBeInTheDocument());
    expect(zeilen()).toEqual([
      '15 Zwiebeln', '10 kleine Zwiebeln', '180 g Zucker', '63 3/4 g Salz', '7650 ml Milch', '200 ml Rum', 'Muskat',
      '500 ml lauwarmes Wasser', 'Gewürze (nach Wahl)', '5 Msp. Backpulver', '1437 1/2 g Mehl', 'Salz', '1 7/8 Würfel Hefe',
      'Bier. 0.0%, 1 3/4 Kasten',
    ]);
    expect(fehlendeUmrechnungen()).toEqual([['Prise', 'Muskat']]);
    expect(idsVon('180 g Zucker')).toEqual(['zucker']);
    expect(idsVon('Bier. 0.0%, 1 3/4 Kasten')).toEqual([null]);
    expect(mockListen).toEqual([['user-1', 'event_event1']]);
  });
});

describe('Einkaufsliste mit Vorrat', () => {
  const zeigeMenue = (props) => renderWithProviders(
    <MenuDetail
      menu={{ id: 'menu-1', name: 'Testmenü Wild', recipeIds: TESTMENUE.map((r) => r.id) }}
      recipes={REZEPTE}
      onBack={() => {}} onEdit={() => {}} onDelete={() => {}} onSelectRecipe={() => {}}
      onToggleMenuFavorite={() => Promise.resolve()}
      currentUser={person} allUsers={[]} {...props}
    />
  );
  beforeEach(() => {
    addMissingConversionEntries.mockResolvedValue(undefined);
    mockVorrat = GRUNDZUTATEN;
    mockListen.length = 0;
    mockGemerkt = {};
  });

  test('Menü: 34 statt 46 Zeilen, die übrigen 12 stehen im Abschnitt darunter', async () => {
    zeigeMenue();
    await oeffne();
    expect(mockItems).toHaveLength(46);
    expect(zeilen()).toHaveLength(34);
    expect(screen.getByRole('button', { name: /Habe ich immer da \(12\)/ })).toBeInTheDocument();
  });

  test('Menü: in der geteilten Ansicht und für Gäste bleibt die Liste vollständig', async () => {
    const { unmount } = zeigeMenue({ isSharedView: true });
    await oeffne();
    expect(zeilen()).toHaveLength(46);
    unmount();
    zeigeMenue({ currentUser: { ...person, isGuest: true, role: 'guest' } });
    await oeffne();
    expect(zeilen()).toHaveLength(46);
    expect(screen.queryByText(/immer da/)).not.toBeInTheDocument();
    expect(mockListen).toEqual([]);
  });

  test('Rezept: „600 g Mehl“ mit einer Zutat ohne ID bleibt auf der Liste', async () => {
    renderWithProviders(
      <RecipeDetail
        recipe={REZEPTE.find((r) => r.id === 'sonderfaelle')} allRecipes={REZEPTE}
        onBack={() => {}} onEdit={() => {}} onDelete={() => {}} currentUser={person}
      />
    );
    await oeffne();
    expect(zeilen()).toEqual([
      '3 Zwiebeln', '2 kleine Zwiebeln', '1530 ml Milch', '40 ml Rum', '100 ml lauwarmes Wasser', '600 g Mehl',
      '1 Würfel Hefe', 'Gewürze (nach Wahl)', 'Salz', 'Tomaten',
    ]);
  });

  test('Liste: auch hier fällt weg, was immer da ist', async () => {
    renderWithProviders(
      <GroupDetail
        group={{ id: 'liste-1', type: 'private', name: 'Familie', ownerId: 'user-1', memberIds: ['user-1'], memberRoles: {} }}
        allUsers={[person]} currentUser={person} recipes={REZEPTE.filter((r) => r.id === 'cremebrulee')}
        onBack={() => {}} onUpdateGroup={() => Promise.resolve()} onRemoveMember={() => Promise.resolve()}
        onDeleteGroup={() => {}} onSelectRecipe={() => {}} onAddRecipe={() => {}}
      />
    );
    await oeffne();
    expect(zeilen()).toEqual(['800 ml Schlagsahne', '1 Vanilleschote', '8 Eigelb']);
  });
});

/** „App geschlossen und wieder geöffnet“ heißt hier: unmount und neu rendern; mockGemerkt ist die Datenbank. */
describe('Einkaufsliste merkt sich die Portionen mit den Haken (PR 4)', () => {
  beforeEach(() => {
    addMissingConversionEntries.mockResolvedValue(undefined);
    mockVorrat = null;
    mockListen.length = 0;
    mockGemerkt = {};
  });

  const zeile = (rezept) => within(screen.getByRole('dialog', { name: 'Portionen auswählen' }))
    .getByText(rezept).closest('.portion-selector-item');
  const portionen = (rezept) => zeile(rezept).querySelector('.portion-selector-count').textContent;
  const plus = (rezept, mal = 1) => {
    for (let i = 0; i < mal; i += 1) fireEvent.click(within(zeile(rezept)).getByLabelText('Portionen erhöhen'));
  };
  const auswahl = async () => { await geladen(); fireEvent.click(screen.getByLabelText('Einkaufsliste öffnen')); await act(async () => {}); };
  const erstelle = async () => {
    fireEvent.click(screen.getByText('Einkaufsliste erstellen', { selector: '.portion-selector-footer button' }));
    await waitFor(() => expect(document.querySelector('.shopping-list-modal')).toBeInTheDocument());
  };
  const hakeAb = (text) => fireEvent.click(screen.getByRole('checkbox', { name: text }));
  const abgehakt = () => [...document.querySelectorAll('.shopping-list-checkbox')].filter((box) => box.checked)
    .map((box) => box.getAttribute('aria-label'));
  const schliesse = async () => {
    fireEvent.click(screen.getByLabelText('Einkaufsliste schließen'));
    await waitFor(() => expect(document.querySelector('.shopping-list-modal')).not.toBeInTheDocument());
  };

  const menue = (extra) => renderWithProviders(
    <MenuDetail
      menu={{ id: 'menu-2', name: 'Sonderfälle', recipeIds: ['sonderfaelle', 'cremebrulee'], ...extra }}
      recipes={REZEPTE}
      onBack={() => {}} onEdit={() => {}} onDelete={() => {}} onSelectRecipe={() => {}}
      onToggleMenuFavorite={() => Promise.resolve()}
      currentUser={person} allUsers={[]}
    />
  );
  const rezept = (id) => renderWithProviders(
    <RecipeDetail
      recipe={REZEPTE.find((r) => r.id === id)} allRecipes={REZEPTE}
      onBack={() => {}} onEdit={() => {}} onDelete={() => {}} currentUser={person}
    />
  );
  const portionenImRezept = () => document.querySelector('.serving-control').textContent;
  const mehrImRezept = (mal) => {
    for (let i = 0; i < mal; i += 1) fireEvent.click([...document.querySelectorAll('.serving-control .serving-btn')].at(-1));
  };

  test('Menü: 6 statt 4 und mehr vom verlinkten Rezept, nach dem Neustart dieselbe Liste mit Haken', async () => {
    const { unmount } = menue();
    await auswahl();
    expect([portionen('Sonderfälle'), portionen('Crème brûlée'), portionen('Grundteig')]).toEqual(['4', '4', '3']);
    plus('Sonderfälle', 2);
    plus('Grundteig', 1);
    await erstelle();
    const vorher = zeilen();
    hakeAb('8 Eigelb');
    unmount();

    menue();
    await auswahl();
    expect([portionen('Sonderfälle'), portionen('Crème brûlée'), portionen('Grundteig')]).toEqual(['6', '4', '4']);
    await erstelle();
    expect(zeilen()).toEqual(vorher);
    expect(abgehakt()).toEqual(['8 Eigelb']);
  });

  test('Menü: andere Portionen im Menü gespeichert, dann gelten die und keine alten Haken', async () => {
    const { unmount } = menue();
    await auswahl();
    plus('Crème brûlée', 2);
    await erstelle();
    hakeAb('12 Eigelb');
    unmount();
    menue({ portionCounts: { cremebrulee: 8 } });
    await auswahl();
    expect(portionen('Crème brûlée')).toBe('8');
    await erstelle();
    expect(abgehakt()).toEqual([]);
  });

  test('Menü: ohne Neustart geht vor, was zuletzt ausgewählt wurde', async () => {
    menue();
    await auswahl();
    plus('Crème brûlée', 2);
    await erstelle();
    hakeAb('12 Eigelb');
    await schliesse();
    await auswahl();
    expect(portionen('Crème brûlée')).toBe('6');
    plus('Crème brûlée', 2);
    await erstelle();
    await schliesse();
    await auswahl();
    expect(portionen('Crème brûlée')).toBe('8');
  });

  test('Menü: Liste zurückgesetzt oder nie etwas abgehakt, dann gilt wieder die Vorgabe', async () => {
    const { unmount } = menue();
    await auswahl();
    plus('Crème brûlée', 2);
    await erstelle();
    expect(mockGemerkt).toEqual({});
    hakeAb('12 Eigelb');
    expect(Object.keys(mockGemerkt)).toEqual(['menue_menu-2']);
    fireEvent.click(screen.getByText('Zurücksetzen'));
    expect(mockGemerkt).toEqual({});
    unmount();
    menue();
    await auswahl();
    expect(portionen('Crème brûlée')).toBe('4');
  });

  test('Rezept ohne Auswahlfenster: Liste und Anzeige springen auf 6, die Liste sagt es', async () => {
    const { unmount } = rezept('cremebrulee');
    await geladen();
    expect(portionenImRezept()).toContain('4 Portionen');
    mehrImRezept(2);
    await auswahl();
    expect(screen.queryByText(/wie zuletzt/)).not.toBeInTheDocument();
    hakeAb('12 Eigelb');
    unmount();

    rezept('cremebrulee');
    await auswahl();
    expect(abgehakt()).toEqual(['12 Eigelb']);
    expect(screen.getByText('Für 6 Portionen, wie zuletzt')).toBeInTheDocument();
    expect(portionenImRezept()).toContain('6 Portionen');
  });

  test('Rezept: selbst eingestellte Portionen gehen vor, auch die ursprünglichen', async () => {
    const { unmount } = rezept('cremebrulee');
    await geladen();
    mehrImRezept(2);
    await auswahl();
    hakeAb('12 Eigelb');
    unmount();

    rezept('cremebrulee');
    await geladen();
    mehrImRezept(4);
    await auswahl();
    expect(zeilen()).toContain('16 Eigelb');
    expect(abgehakt()).toEqual([]);
    await schliesse();
    for (let i = 0; i < 4; i += 1) fireEvent.click(document.querySelector('.serving-control .serving-btn'));
    expect(portionenImRezept()).toContain('4 Portionen');
    await auswahl();
    expect(zeilen()).toContain('8 Eigelb');
    expect(screen.queryByText(/wie zuletzt/)).not.toBeInTheDocument();
  });

  test('Rezept, aus einer Zutat heraus geöffnet: 1 1/3 Portionen bleiben genau, auch direkt geöffnet, und die Haken bleiben (Tech-Check P46)', async () => {
    const suppe = {
      id: 'suppe', title: 'Suppe', portionen: 6, authorId: 'user-1', groupId: 'liste-1', steps: ['Kochen'],
      ingredients: [{ type: 'ingredient', text: '2 Portionen #recipe:cremebrulee:Crème brûlée' }],
    };
    const ausDerSuppe = async () => {
      const ansicht = renderWithProviders(
        <RecipeDetail
          recipe={suppe} allRecipes={[...REZEPTE, suppe]}
          onBack={() => {}} onEdit={() => {}} onDelete={() => {}} currentUser={person}
        />
      );
      await geladen();
      for (let i = 0; i < 2; i += 1) fireEvent.click(document.querySelector('.serving-control .serving-btn'));
      fireEvent.click(document.querySelector('button.recipe-link-button'));
      expect(portionenImRezept()).toContain('1 1/3 Portionen');
      await auswahl();
      return ansicht;
    };
    let ansicht = await ausDerSuppe();
    const vorher = zeilen();
    expect(vorher).toContain('2 2/3 Eigelb');
    hakeAb('2 2/3 Eigelb');
    ansicht.unmount();

    ansicht = await ausDerSuppe();
    expect(zeilen()).toEqual(vorher);
    expect(abgehakt()).toEqual(['2 2/3 Eigelb']);
    ansicht.unmount();

    rezept('cremebrulee');
    await auswahl();
    expect(zeilen()).toEqual(vorher);
    expect(abgehakt()).toEqual(['2 2/3 Eigelb']);
    expect(screen.getByText('Für 1 1/3 Portionen, wie zuletzt')).toBeInTheDocument();
  });

  test('Rezept mit verlinktem Rezept: beide Portionen sind wieder da', async () => {
    const { unmount } = rezept('sonderfaelle');
    await geladen();
    mehrImRezept(2);
    await auswahl();
    plus('Grundteig', 2);
    await erstelle();
    const vorher = zeilen();
    hakeAb('Tomaten');
    unmount();

    rezept('sonderfaelle');
    await auswahl();
    expect(portionen('Grundteig')).toBe('10');
    await erstelle();
    expect(zeilen()).toEqual(vorher);
    expect(abgehakt()).toEqual(['Tomaten']);
    expect(screen.getByText('Für 6 Portionen, wie zuletzt')).toBeInTheDocument();
  });

  test('Liste: das verlinkte Rezept geht mit, bis es selbst eingestellt wird, und ist nach dem Neustart wieder da', async () => {
    const liste = () => renderWithProviders(
      <GroupDetail
        group={{ id: 'liste-1', type: 'private', name: 'Familie', ownerId: 'user-1', memberIds: ['user-1'], memberRoles: {} }}
        allUsers={[person]} currentUser={person}
        recipes={REZEPTE.filter((r) => r.id === 'sonderfaelle')} allRecipes={REZEPTE}
        onBack={() => {}} onUpdateGroup={() => Promise.resolve()} onRemoveMember={() => Promise.resolve()}
        onDeleteGroup={() => {}} onSelectRecipe={() => {}} onAddRecipe={() => {}}
      />
    );
    const { unmount } = liste();
    await auswahl();
    expect([portionen('Sonderfälle'), portionen('Grundteig')]).toEqual(['4', '3']);
    plus('Sonderfälle', 2);
    expect(portionen('Grundteig')).toBe('4,5');
    await erstelle();
    hakeAb('5 5/8 g Salz');
    unmount();

    const zweite = liste();
    await auswahl();
    expect([portionen('Sonderfälle'), portionen('Grundteig')]).toEqual(['6', '4,5']);
    plus('Sonderfälle', 2);
    expect(portionen('Grundteig')).toBe('6');
    plus('Grundteig', 2);
    plus('Sonderfälle', 4);
    expect([portionen('Sonderfälle'), portionen('Grundteig')]).toEqual(['12', '8']);
    await erstelle();
    const vorher = zeilen();
    hakeAb('500 g Mehl');
    zweite.unmount();

    liste();
    await auswahl();
    expect([portionen('Sonderfälle'), portionen('Grundteig')]).toEqual(['12', '8']);
    await erstelle();
    expect(zeilen()).toEqual(vorher);
    expect(abgehakt()).toEqual(['500 g Mehl']);
  });

  test('Liste und Event: die Auswahl ist nach dem Neustart wieder da', async () => {
    const liste = () => renderWithProviders(
      <GroupDetail
        group={{ id: 'liste-1', type: 'private', name: 'Familie', ownerId: 'user-1', memberIds: ['user-1'], memberRoles: {} }}
        allUsers={[person]} currentUser={person} recipes={REZEPTE.filter((r) => r.id === 'cremebrulee')}
        onBack={() => {}} onUpdateGroup={() => Promise.resolve()} onRemoveMember={() => Promise.resolve()}
        onDeleteGroup={() => {}} onSelectRecipe={() => {}} onAddRecipe={() => {}}
      />
    );
    const { unmount } = liste();
    await auswahl();
    plus('Crème brûlée', 2);
    await erstelle();
    hakeAb('12 Eigelb');
    unmount();
    const zweite = liste();
    await auswahl();
    expect(portionen('Crème brûlée')).toBe('6');
    await erstelle();
    expect(abgehakt()).toEqual(['12 Eigelb']);
    zweite.unmount();

    const event = () => renderWithProviders(
      <ConsumptionForm
        event={{
          id: 'event1', eventName: 'Testfest',
          berechnung: {
            ergebnis: [{
              kategorie: 'd1:0', drinkId: 'd1', drinkLabel: encodeRecipeLink('sonderfaelle', 'Sonderfälle'),
              isCustomDrink: true, einheitIdx: 0, literMitPuffer: 4, gebinde: null, gebindeGroesseLiter: 0.2,
              einheiten: [{ einheitsgroesse: 0.2, einheit: 'Glas', gebindeinheit: '', einheitenProGebinde: '' }],
            }],
          },
        }}
        recipes={REZEPTE} onDone={() => {}} onCancel={() => {}} currentUser={person}
      />
    );
    const oeffneEvent = async () => {
      await geladen();
      fireEvent.click(screen.getByRole('button', { name: /Einkaufsliste erstellen/ }));
    };
    const erstesEvent = event();
    await oeffneEvent();
    expect([portionen('Sonderfälle'), portionen('Grundteig')]).toEqual(['20', '15']);
    plus('Sonderfälle', 4);
    expect(portionen('Grundteig')).toBe('18');
    await erstelle();
    hakeAb('18 Zwiebeln');
    erstesEvent.unmount();
    event();
    await oeffneEvent();
    expect([portionen('Sonderfälle'), portionen('Grundteig')]).toEqual(['24', '18']);
    await erstelle();
    expect(abgehakt()).toEqual(['18 Zwiebeln']);
  });
});
