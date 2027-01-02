/**
 * Was im Rezeptformular steht, während sich ringsum etwas ändert (Tech-Check P70): das Profil, das nächste Rezept, eine
 * Antwort, die spät kommt. Gerendert wird über die Ansicht der App, denn sie entscheidet, wann ein Formular ein neues ist.
 */
import React from 'react';
import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import Ansicht from '../app/Ansicht';
import { zurPruefung } from '../app/useRezeptformular';
import { rephraseRecipeSteps } from '../utils/aiOcrService';
import { deleteRecipeImage, uploadRecipeImage } from '../utils/storageUtils';
import { getUserAiOcrScanCount, getUsers } from '../utils/userManagement';
import { fileToBase64 } from '../utils/imageUtils';
import { addCuisineProposal } from '../utils/cuisineProposalsFirestore';
import { updateDoc } from 'firebase/firestore';
import { schliesseHinweis } from '../utils/hinweis';

jest.mock('firebase/firestore', () => {
  const leer = jest.requireActual('../../config/jest/leereDatenbank');
  return { ...leer, updateDoc: jest.fn(), arrayUnion: (...werte) => ({ arrayUnion: werte }) };
});

jest.mock('../utils/aiOcrService', () => ({ rephraseRecipeSteps: jest.fn(), applyRecipeVersionChanges: jest.fn() }));

jest.mock('../utils/storageUtils', () => ({
  uploadRecipeImage: jest.fn(),
  uploadRecipeThumbnail: jest.fn(),
  deleteRecipeImage: jest.fn(),
}));

jest.mock('../utils/imageUtils', () => ({
  ...jest.requireActual('../utils/imageUtils'),
  fileToBase64: jest.fn(),
  generateThumbnailBlob: () => Promise.resolve(null),
  analyzeImageBrightness: () => Promise.resolve({ isBright: false }),
}));

jest.mock('../utils/userManagement', () => ({
  ...jest.requireActual('../utils/userManagement'),
  getUsers: jest.fn(),
  getUserAiOcrScanCount: jest.fn(),
}));

jest.mock('../utils/cuisineProposalsFirestore', () => ({ addCuisineProposal: jest.fn() }));

jest.mock('../contexts/NutritionReferenceContext', () => ({ useNutritionReference: () => ({ rows: [], loading: false }) }));

const mockImporte = []; // was im Hintergrund importiert werden soll
jest.mock('../contexts/RecipeImportQueueContext', () => {
  const { useRecipeImportQueue } = jest.requireActual('../contexts/RecipeImportQueueContext');
  return { useRecipeImportQueue: () => ({ ...useRecipeImportQueue(), enqueueImportJob: (auftrag) => mockImporte.push(auftrag) }) };
});

const ICH = { id: 'ich', vorname: 'Ada', nachname: 'Muster', email: 'ada@example.com', role: 'edit' };
const MITGLIEDER = [ICH, { id: 'leo', vorname: 'Leo', nachname: 'Probe', email: 'leo@example.com', role: 'edit' }];

const rezept = (id, felder) => ({
  id, title: `Rezept ${id}`, authorId: 'ich', speisekategorie: ['Hauptspeisen'], ingredients: [`Zutat aus ${id}`], steps: [`Schritt aus ${id}`], ...felder,
});
const importiert = (id, felder) => rezept(id, { isTemp: true, ...felder });

const NEU = { recipe: null, groupId: null, neueVersion: false, aenderungen: '', webimportUrl: '', webimportAutorId: '' };

let onSave;
let brichAb;
let vorhin; // was das Formular beim Öffnen mitbekommt, siehe src/app/useUngespeicherteEingaben.js
let ungespeichert; // was es zuletzt gemeldet hat
const anschluss = { lies: () => vorhin, melde: (stand) => { ungespeichert = stand; } };
const ansicht = (rezeptFormular, { currentUser = ICH, listen = [], recipes = [] } = {}) => (
  <Ansicht
    currentUser={currentUser}
    startlinks={{}}
    daten={{ recipes, allUsers: MITGLIEDER, eventDaten: {}, groups: listen, publicGroupId: 'offen', assignableLists: listen }}
    nav={{ rezeptFormular, oeffne: () => {} }}
    filter={{}}
    rezepte={{}}
    rezeptformular={{ speichere: onSave, speichereViele: () => {}, brichAb, pruefe: () => {} }}
    tutorialformular={{}}
    menues={{}}
    eingaben={{ rezeptFormular: anschluss }}
  />
);

const zeige = async (rezeptFormular, umgebung) => {
  const gerendert = render(ansicht(rezeptFormular, umgebung));
  await screen.findByLabelText(/^Rezepttitel/);
  await act(async () => {});
  return {
    ...gerendert,
    dann: async (naechstes, neueUmgebung) => {
      gerendert.rerender(ansicht(naechstes, neueUmgebung));
      await act(async () => {});
    },
  };
};

const zutaten = () => screen.queryAllByPlaceholderText(/^Zutat \d+$/).map((feld) => feld.value);
const schritte = () => screen.queryAllByPlaceholderText(/^Schritt \d+$/).map((feld) => feld.value);
const schreibe = (feld, value) => fireEvent.change(feld, { target: { value } });
const loesche = (name) => fireEvent.click(screen.getByRole('button', { name: `${name} entfernen` }));
const wischeWeg = (feld) => {
  fireEvent.touchStart(feld, { touches: [{ clientX: 220, clientY: 24 }] });
  fireEvent.touchMove(feld, { touches: [{ clientX: 80, clientY: 24 }] });
  fireEvent.touchEnd(feld, { changedTouches: [{ clientX: 80, clientY: 24 }] });
  fireEvent.click(screen.getByRole('button', { name: /^(Zutat|Schritt) löschen$/ }));
};
const macheRueckgaengig = () => fireEvent.click(screen.getByRole('button', { name: 'Rückgängig' }));
const waehleFotos = (id, ...namen) => fireEvent.change(document.getElementById(id), {
  target: { files: namen.map((name) => new File(['x'], name, { type: 'image/jpeg' })) },
});
const fotos = () => screen.queryAllByAltText(/^Rezeptbild \d+$/).map((bild) => bild.getAttribute('src'));
const speichere = () => fireEvent.click(screen.getAllByRole('button', { name: 'Rezept aktualisieren' })[0]);

beforeEach(() => {
  onSave = jest.fn(() => Promise.resolve());
  brichAb = jest.fn();
  vorhin = undefined;
  ungespeichert = undefined;
  getUsers.mockResolvedValue(MITGLIEDER);
  getUserAiOcrScanCount.mockResolvedValue(0);
  updateDoc.mockResolvedValue();
  addCuisineProposal.mockResolvedValue('vorschlag');
  URL.createObjectURL = () => 'blob:foto';
  URL.revokeObjectURL = () => {};
});

afterEach(() => {
  schliesseHinweis();
  delete URL.createObjectURL;
  delete URL.revokeObjectURL;
});

describe('ein anderes Rezept im offenen Formular (Tipp auf „Rezept bereit zur Prüfung“)', () => {
  test('beginnt von vorn: kein Rückgängig, kein Suchwort und keine Meldung vom vorigen', async () => {
    const { dann } = await zeige(zurPruefung(importiert('a', { ingredients: ['Mehl', 'Milch'], speisekategorie: [] })));
    wischeWeg(screen.getByPlaceholderText('Zutat 1'));
    expect(screen.getByRole('button', { name: 'Rückgängig' })).toBeInTheDocument();
    schreibe(screen.getByLabelText('Kulinarik und Speisekategorien suchen'), 'thai');
    speichere();
    expect(screen.getByText('Bitte wähle mindestens eine Speisekategorie aus.')).toBeInTheDocument();

    await dann(zurPruefung(importiert('b')));
    expect(zutaten()).toEqual(['Zutat aus b']);
    expect(screen.queryByRole('button', { name: 'Rückgängig' })).not.toBeInTheDocument();
    expect(screen.getByLabelText('Kulinarik und Speisekategorien suchen')).toHaveValue('');
    expect(screen.queryByText('Bitte wähle mindestens eine Speisekategorie aus.')).not.toBeInTheDocument();
  });

  test('ein Foto, das noch hochlädt, landet nicht im nächsten Rezept und bleibt nicht liegen', async () => {
    let fertig;
    uploadRecipeImage.mockImplementation(() => new Promise((resolve) => { fertig = resolve; }));
    const { dann } = await zeige(zurPruefung(importiert('a')));
    waehleFotos('imageFile', 'a.jpg');

    await dann(zurPruefung(importiert('b')));
    await act(async () => fertig('https://img/a.jpg'));
    expect(fotos()).toEqual([]);
    expect(deleteRecipeImage).toHaveBeenCalledWith('https://img/a.jpg');
  });

  test('umformulierte Schritte des vorigen überschreiben seine nicht', async () => {
    let antworte;
    rephraseRecipeSteps.mockImplementation(() => new Promise((resolve) => { antworte = resolve; }));
    const { dann } = await zeige(zurPruefung(importiert('a')));
    fireEvent.click(screen.getByRole('button', { name: 'Umformulieren' }));

    await dann(zurPruefung(importiert('b')));
    await act(async () => antworte(['Neu formuliert']));
    expect(schritte()).toEqual(['Schritt aus b']);
  });
});

describe('Eingaben bleiben stehen', () => {
  test('auch wenn sich das eigene Profil ändert', async () => {
    const formular = { ...NEU, recipe: rezept('a') };
    const { dann } = await zeige(formular);
    schreibe(screen.getByLabelText(/^Rezepttitel/), 'Neuer Titel');
    schreibe(screen.getByPlaceholderText('Zutat 1'), '200 g Mehl');

    await dann(formular, { currentUser: { ...ICH, shortcutTokenEnabled: true } });
    expect(screen.getByLabelText(/^Rezepttitel/)).toHaveValue('Neuer Titel');
    expect(zutaten()).toEqual(['200 g Mehl']);
  });

  test('auch in einem neuen Rezept: Notizen und die gewählte Liste', async () => {
    const listen = [{ id: 'l1', name: 'Familie', type: 'private' }, { id: 'l2', name: 'Büro', type: 'private' }];
    const { dann } = await zeige(NEU, { listen });
    schreibe(screen.getByLabelText('Notizen'), 'nächstes Mal weniger Salz');
    schreibe(screen.getByLabelText('Private Liste:'), 'l2');

    await dann(NEU, { listen, currentUser: { ...ICH, shortcutTokenEnabled: true } });
    expect(screen.getByLabelText('Notizen')).toHaveValue('nächstes Mal weniger Salz');
    expect(screen.getByLabelText('Private Liste:')).toHaveValue('l2');
  });

  test('während die KI die Schritte umformuliert', async () => {
    let antworte;
    rephraseRecipeSteps.mockImplementation(() => new Promise((resolve) => { antworte = resolve; }));
    await zeige({ ...NEU, recipe: rezept('a', { steps: ['Eins', 'Zwei', 'Drei'] }) });
    fireEvent.click(screen.getByRole('button', { name: 'Umformulieren' }));
    schreibe(screen.getByPlaceholderText('Schritt 2'), 'Zwei, selbst geändert');
    loesche('Drei');
    fireEvent.click(screen.getByRole('button', { name: 'Schritt hinzufügen' }));

    await act(async () => antworte(['Eins neu', 'Zwei neu', 'Drei neu']));
    expect(schritte()).toEqual(['Eins neu', 'Zwei, selbst geändert', '']);
  });
});

describe('Was verloren ginge, wenn sich das Formular jetzt schließt', () => {
  const LISTEN = [{ id: 'l1', name: 'Familie', type: 'private' }, { id: 'l2', name: 'Büro', type: 'private' }];
  const titel = () => screen.getByLabelText(/^Rezepttitel/);

  test.each([
    ['ein neues Rezept', NEU],
    ['ein bestehendes', {
      ...NEU,
      recipe: rezept('a', {
        kulinarik: 'Deutsche Küche', schwierigkeit: 2, portionen: 3, kochdauer: '45', images: [{ url: 'https://img/1.jpg', isDefault: true }],
        ingredients: ['### Teig', '500 g Mehl', { type: 'ingredient', text: 'Milch', ingredientID: 'i1' }],
      }),
    }],
    ['eine eigene Version', { ...NEU, recipe: rezept('a'), neueVersion: true }],
    ['ein Import mit einer Kategorie, die es nicht gibt', { ...NEU, recipe: importiert('a', { speisekategorie: ['Hauptspeise', 'Abendbrot'] }) }],
  ])('nichts, solange es nur offen ist: %s', async (_was, formular) => {
    await zeige(formular, { listen: LISTEN });
    expect(ungespeichert).toBeNull();
  });

  test('jede Änderung, auch die gewählte Liste, bis sie zurückgenommen ist', async () => {
    await zeige({ ...NEU, groupId: 'l1' }, { listen: LISTEN });
    schreibe(titel(), 'Suppe');
    expect(ungespeichert.werte.title).toBe('Suppe');
    schreibe(titel(), '');
    expect(ungespeichert).toBeNull();

    schreibe(screen.getByLabelText('Private Liste:'), 'l2');
    expect(ungespeichert.auswahl).toBe('l2');
    schreibe(screen.getByLabelText('Private Liste:'), 'l1');
    expect(ungespeichert).toBeNull();
  });

  test('auch was die KI an einer eigenen Version schon geändert hat', async () => {
    await zeige({ ...NEU, recipe: rezept('a'), neueVersion: true, aenderungen: 'Butter statt Öl' });
    expect(ungespeichert).not.toBeNull();
  });

  test('nichts mehr, sobald es gespeichert wird, außer das scheitert', async () => {
    let fertig;
    onSave.mockImplementation(() => new Promise((resolve) => { fertig = resolve; }));
    await zeige({ ...NEU, recipe: rezept('a') });
    schreibe(titel(), 'Suppe');
    await act(async () => speichere());
    expect(onSave).toHaveBeenCalled();
    expect(ungespeichert).toBeNull();
    await act(async () => fertig()); // Das Formular ist noch da: Die App hat gemeldet, dass es nicht ging
    expect(ungespeichert.werte.title).toBe('Suppe');
  });

  test('damit beginnt es wieder, auch nach einem Neustart', async () => {
    uploadRecipeImage.mockResolvedValue('https://img/neu.jpg');
    const { unmount } = await zeige(NEU, { listen: LISTEN });
    schreibe(titel(), 'Linsensuppe');
    schreibe(screen.getByPlaceholderText('Zutat 1'), '200 g Linsen');
    schreibe(screen.getByPlaceholderText('Schritt 1'), 'Kochen');
    schreibe(screen.getByLabelText('Private Liste:'), 'l2');
    waehleFotos('imageFile', 'neu.jpg');
    await screen.findByAltText('Rezeptbild 1');
    unmount();
    expect(deleteRecipeImage).not.toHaveBeenCalled();
    vorhin = JSON.parse(JSON.stringify(ungespeichert)); // Funktionen übersteht der Neustart nicht

    await zeige(NEU, { listen: LISTEN });
    expect(titel()).toHaveValue('Linsensuppe');
    expect([zutaten(), schritte(), fotos()]).toEqual([['200 g Linsen'], ['Kochen'], ['https://img/neu.jpg']]);
    expect(screen.getByLabelText('Private Liste:')).toHaveValue('l2');
    expect(ungespeichert).toMatchObject(vorhin);

    // Das Foto gehört weiter zu keinem Rezept: Verwirft jemand die Eingaben doch noch, geht es mit
    ungespeichert.raeumeAuf();
    expect(deleteRecipeImage.mock.calls).toEqual([['https://img/neu.jpg']]);
  });

  test('der Link zu einem Webimport startet dabei nicht noch einmal einen', async () => {
    const webimport = { ...NEU, webimportUrl: 'https://rezepte.example/suppe' };
    const { unmount } = await zeige(webimport);
    expect(brichAb).toHaveBeenCalledTimes(1); // Der Import läuft im Hintergrund, das leere Formular geht zu
    unmount();

    vorhin = { werte: { title: 'Linsensuppe' }, auswahl: null };
    await zeige(webimport);
    expect(titel()).toHaveValue('Linsensuppe');
    expect(brichAb).toHaveBeenCalledTimes(1);
  });
});

describe('Zeile löschen und „Rückgängig“', () => {
  test('der Löschknopf am Rechner bietet es auch an', async () => {
    await zeige({ ...NEU, recipe: rezept('a', { ingredients: ['Mehl', 'Milch', 'Eier'] }) });
    loesche('Milch');
    expect(zutaten()).toEqual(['Mehl', 'Eier']);
    macheRueckgaengig();
    expect(zutaten()).toEqual(['Mehl', 'Milch', 'Eier']);
  });

  test('eine leere Zeile verschwindet ohne: Es gibt nichts zurückzuholen', async () => {
    await zeige({ ...NEU, recipe: rezept('a', { ingredients: ['Mehl', ''] }) });
    loesche('Zutat');
    expect(zutaten()).toEqual(['Mehl']);
    expect(screen.queryByRole('button', { name: 'Rückgängig' })).not.toBeInTheDocument();
  });

  test('die einzige Zeile kommt zurück, ohne zu verwerfen, was inzwischen dasteht', async () => {
    await zeige({ ...NEU, recipe: rezept('a') });
    wischeWeg(screen.getByPlaceholderText('Zutat 1'));
    expect(zutaten()).toEqual(['']);
    schreibe(screen.getByPlaceholderText('Zutat 1'), 'Butter');
    macheRueckgaengig();
    expect(zutaten()).toEqual(['Zutat aus a', 'Butter']);
  });

  test('ein entferntes Foto kommt an seine Stelle zurück und bleibt Standardbild', async () => {
    const images = [{ url: 'https://img/1.jpg', isDefault: true }, { url: 'https://img/2.jpg', isDefault: false }];
    await zeige({ ...NEU, recipe: rezept('a', { image: images[0].url, images }) });
    loesche('Bild 1');
    expect(fotos()).toEqual(['https://img/2.jpg']);
    macheRueckgaengig();
    expect(fotos()).toEqual(['https://img/1.jpg', 'https://img/2.jpg']);

    speichere();
    await waitFor(() => expect(onSave).toHaveBeenCalledTimes(1));
    expect(onSave.mock.calls[0][0].images.map(({ url, isDefault }) => [url, isDefault])).toEqual([
      ['https://img/1.jpg', true], ['https://img/2.jpg', false],
    ]);
    expect(onSave.mock.calls[0][0].image).toBe('https://img/1.jpg');
  });
});

describe('Felder', () => {
  test('fehlt der Titel, steht die Meldung am Feld wie bei den anderen Pflichtfeldern', async () => {
    await zeige({ ...NEU, recipe: rezept('a') });
    schreibe(screen.getByLabelText(/^Rezepttitel/), '');
    speichere();
    expect(screen.getByText('Bitte gib einen Rezepttitel ein.')).toBeInTheDocument();
    expect(onSave).not.toHaveBeenCalled();
  });

  test('die Schwierigkeit lässt sich mit der Tastatur wählen', async () => {
    await zeige({ ...NEU, recipe: rezept('a', { schwierigkeit: 2 }) });
    const sterne = within(screen.getByRole('group', { name: 'Schwierigkeitsgrad' })).getAllByRole('button');
    expect(sterne.map((stern) => stern.getAttribute('aria-pressed'))).toEqual(['false', 'true', 'false', 'false', 'false']);
    fireEvent.click(screen.getByRole('button', { name: 'Schwierigkeit 4 von 5' }));
    speichere();
    await waitFor(() => expect(onSave).toHaveBeenCalledTimes(1));
    expect(onSave.mock.calls[0][0].schwierigkeit).toBe(4);
  });

  test('Admins sehen, wem ein Rezept gehört, auch wenn das Konto nicht in der Auswahl steht', async () => {
    await zeige({ ...NEU, recipe: rezept('a', { authorId: 'weg' }) }, { currentUser: { ...ICH, role: 'admin' } });
    const autor = screen.getByLabelText('Autor');
    expect(autor).toHaveValue('weg');
    expect(autor.selectedOptions[0]).toHaveTextContent('Nicht in der Mitgliederliste');
  });

  test('dasselbe Foto lässt sich nach dem Abbrechen noch einmal scannen', async () => {
    fileToBase64.mockResolvedValue('data:image/jpeg;base64,xx');
    await zeige(NEU, { currentUser: { ...ICH, fotoscan: true } });
    const feld = document.getElementById('ocrImageUpload');
    const geleert = jest.fn();
    Object.defineProperty(feld, 'value', { configurable: true, get: () => 'C:\\fakepath\\a.jpg', set: geleert });
    waehleFotos('ocrImageUpload', 'a.jpg');
    await screen.findByRole('dialog');
    expect(geleert).toHaveBeenCalledWith('');
  });

  test('Fotoscan öffnet die Dateiauswahl und heißt für Vorleseprogramme wie sein Text', async () => {
    await zeige(NEU, { currentUser: { ...ICH, fotoscan: true } });
    const geoeffnet = jest.spyOn(document.getElementById('ocrImageUpload'), 'click').mockImplementation(() => {});
    fireEvent.click(screen.getByRole('button', { name: 'Fotoscan' }));
    expect(geoeffnet).toHaveBeenCalledTimes(1);
  });

  test('ein neuer Küchentyp ergänzt die Liste, statt sie mit einem älteren Stand zu überschreiben', async () => {
    await zeige(NEU);
    schreibe(screen.getByLabelText('Kulinarik und Speisekategorien suchen'), 'Peruanische Küche');
    fireEvent.click(screen.getByRole('button', { name: 'Peruanische Küche' }));
    await waitFor(() => expect(addCuisineProposal).toHaveBeenCalled());
    expect(updateDoc.mock.calls.map(([, felder]) => felder)).toEqual([{ cuisineTypes: { arrayUnion: ['Peruanische Küche'] } }]);
  });
});

describe('Private Liste eines neuen Rezepts', () => {
  const LISTEN = [{ id: 'l1', name: 'Familie', type: 'private' }, { id: 'l2', name: 'Büro', type: 'private' }];
  const speichereNeues = async () => {
    fireEvent.click(screen.getAllByRole('button', { name: 'Rezept speichern' })[0]);
    await waitFor(() => expect(onSave).toHaveBeenCalledTimes(1));
    return onSave.mock.calls[0][0];
  };
  const waehle = (id) => schreibe(screen.getByLabelText('Private Liste:'), id);

  beforeEach(() => {
    vorhin = { werte: { title: 'Suppe', speisekategorie: ['Suppen'], ingredients: [{ type: 'ingredient', text: 'Linsen' }], steps: [{ type: 'step', text: 'Kochen' }] } };
  });

  test('vorgewählt ist die, aus der heraus es angelegt wird', async () => {
    await zeige({ ...NEU, groupId: 'l1' }, { listen: LISTEN });
    expect((await speichereNeues()).selectedGroupId).toBe('l1');
  });

  test('„Keine (öffentlich)“ ist auch eine Wahl: Das Rezept sagt es beim Speichern dazu', async () => {
    await zeige({ ...NEU, groupId: 'l1' }, { listen: LISTEN });
    waehle('');
    expect((await speichereNeues()).selectedGroupId).toBe('');
  });

  test('steht es nur da, weil nichts vorgewählt ist, entscheidet der Ort, an dem das Rezept entsteht', async () => {
    await zeige({ ...NEU, groupId: 'eine-andere' }, { listen: LISTEN });
    expect(screen.getByLabelText('Private Liste:')).toHaveValue('');
    expect(await speichereNeues()).not.toHaveProperty('selectedGroupId');
  });

  test('gilt auch für einen Webimport aus dem Formular heraus', async () => {
    vorhin = undefined;
    await zeige({ ...NEU, groupId: 'l1' }, { listen: [{ id: 'offen', type: 'public' }, ...LISTEN], currentUser: { ...ICH, webimport: true } });
    waehle('');
    fireEvent.click(screen.getByRole('button', { name: 'Webimport' }));
    schreibe(screen.getByLabelText('Website-URL:'), 'https://rezepte.example/suppe');
    fireEvent.click(screen.getByRole('button', { name: 'Import starten' }));
    expect(mockImporte.at(-1).context).toEqual({ groupId: 'offen', groupType: 'public', publishedToPublic: true });
  });
});

describe('Abfragen beim Öffnen', () => {
  test('ein Rezept bearbeiten fragt weder nach allen Mitgliedern noch nach dem Limit für Importe', async () => {
    await zeige({ ...NEU, recipe: rezept('a') });
    expect(getUsers).not.toHaveBeenCalled();
    expect(getUserAiOcrScanCount).not.toHaveBeenCalled();
  });

  test('ein neues Rezept fragt nach dem Limit, wenn es Importe anbietet', async () => {
    await zeige(NEU, { currentUser: { ...ICH, webimport: true } });
    expect(getUserAiOcrScanCount).toHaveBeenCalledWith('ich');
  });
});
