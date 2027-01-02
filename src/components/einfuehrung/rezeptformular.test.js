import React from 'react';
import { act, fireEvent, render, screen, within } from '@testing-library/react';
import '@testing-library/jest-dom';
import RecipeForm from '../RecipeForm';
import { useGemeldet } from './gemeldet';
import { istBereit, schritteFuer } from './seiten';
import { beendeUebungslauf, beginneUebungslauf } from './uebungslauf';
import einfuehrungTexte from '../../i18n/texte/einfuehrung';
import { getUserAiOcrScanCount } from '../../utils/userManagement';

// Die Schritte suchen ihre Stellen im echten Formular: Ändert es seinen Aufbau, fällt es hier auf und nicht erst am Handy.
// Nachgestellt ist nur, was es in der Datenbank nachfragt.
jest.mock('firebase/firestore', () => jest.requireActual('../../../config/jest/leereDatenbank'));
jest.mock('../../utils/storageUtils', () => ({}));
jest.mock('../../utils/userManagement', () => ({
  ...jest.requireActual('../../utils/userManagement'),
  getUserAiOcrScanCount: jest.fn(),
}));
jest.mock('../../contexts/NutritionReferenceContext', () => ({ useNutritionReference: () => ({ rows: [], loading: false }) }));

const ZEILE = 'rezeptformular-zeile';
const RAUTE = 'rezeptformular-raute';
const LISTEN = [{ id: 'l1', name: 'Familie', type: 'private' }];
const REZEPTE = [{ id: 'suppe', title: 'Linsensuppe' }, { id: 'sosse', title: 'Tomatensoße' }];
const ANNA = { id: 'anna', vorname: 'Anna', nachname: 'Muster', role: 'edit', webimport: true, fotoscan: true };

const schritte = (rezepte = REZEPTE) => schritteFuer('rezeptformular', { currentUser: ANNA, listen: [], menues: [], rezepte });
const texte = (rezepte) => schritte(rezepte).map((s) => s.text);
const schritt = (text) => schritte().find((s) => s.text === text);

/** Was app/Hauptapp.js vom Formular erfährt: ob seine Einführung beginnen kann */
function Gemeldet() {
  return <output data-testid="gemeldet">{String(useGemeldet('rezeptformular'))}</output>;
}
const gemeldet = () => screen.getByTestId('gemeldet').textContent === 'true';

let vorhin; // was das Formular beim Öffnen mitbekommt (src/app/useUngespeicherteEingaben.js)
let eingaben; // was es sich merken lässt
const anschluss = { lies: () => vorhin, melde: (stand) => { eingaben = stand; } };

async function zeige({ currentUser = ANNA, ...props } = {}) {
  const gerendert = render(
    <>
      <Gemeldet />
      <RecipeForm
        onSave={() => Promise.resolve()}
        onBulkImport={() => {}}
        onCancel={() => {}}
        currentUser={currentUser}
        allRecipes={REZEPTE}
        privateLists={LISTEN}
        groups={LISTEN}
        eingaben={anschluss}
        {...props}
      />
    </>
  );
  await act(async () => {});
  return gerendert;
}

const abschnitt = () => screen.getByRole('heading', { name: 'Zutaten' }).closest('.form-section');
const felder = () => within(abschnitt()).getAllByRole('textbox');
const zutaten = () => felder().map((feld) => feld.value);
const roterKnopf = () => screen.queryByRole('button', { name: 'Zutat löschen' });
const suche = () => screen.queryByRole('dialog', { name: 'Rezept suchen...' });
const swipeNachLinks = (feld) => {
  fireEvent.touchStart(feld, { touches: [{ clientX: 220, clientY: 24 }] });
  fireEvent.touchMove(feld, { touches: [{ clientX: 80, clientY: 24 }] });
  fireEvent.touchEnd(feld, { changedTouches: [{ clientX: 80, clientY: 24 }] });
};

/** Die Einführung lässt die Übung laufen, solange einer ihrer Schritte dran ist, und wechselt ohne Pause zur nächsten (SeitenEinfuehrung.js) */
const uebe = (name) => act(async () => {
  [ZEILE, RAUTE].forEach((anderer) => beendeUebungslauf(anderer));
  if (name) beginneUebungslauf(name);
});

let gerollt;
beforeEach(() => {
  vorhin = undefined;
  eingaben = undefined;
  getUserAiOcrScanCount.mockResolvedValue(0);
  // jsdom kennt keine Maße: Ohne sie stünde für die Einführung nichts auf der Seite
  jest.spyOn(Element.prototype, 'getClientRects').mockReturnValue([{}]);
  gerollt = jest.spyOn(window, 'scrollTo').mockImplementation(() => {});
});

afterEach(async () => {
  await uebe(null);
  jest.restoreAllMocks();
});

describe('wann sie beginnen kann', () => {
  test('an einem neuen Rezept, in dem noch nichts steht', async () => {
    expect(istBereit('rezeptformular')).toBe(false);
    await zeige();
    expect(istBereit('rezeptformular')).toBe(true);
    expect(gemeldet()).toBe(true);

    fireEvent.change(screen.getByLabelText(/^Rezepttitel/), { target: { value: 'Suppe' } });
    expect(gemeldet()).toBe(false);
    fireEvent.change(screen.getByLabelText(/^Rezepttitel/), { target: { value: '' } });
    expect(gemeldet()).toBe(true);
  });

  test('nicht, solange das Fenster eines Imports darüberliegt', async () => {
    await zeige();
    fireEvent.click(screen.getByRole('button', { name: 'Webimport' }));
    expect(gemeldet()).toBe(false);
    fireEvent.click(screen.getByRole('button', { name: 'Schließen' }));
    expect(gemeldet()).toBe(true);
  });

  test.each([
    ['beim Bearbeiten', { recipe: REZEPTE[0] }],
    ['an der eigenen Version', { recipe: REZEPTE[0], isCreatingVersion: true }],
    ['beim Prüfen eines Imports', { recipe: { ...REZEPTE[0], isTemp: true } }],
    ['mit einer geteilten Website', { initialWebImportUrl: 'https://rezepte.example/suppe' }],
  ])('nicht %s', async (_wann, props) => {
    await zeige(props);
    expect(gemeldet()).toBe(false);
  });

  test('nicht, wenn die Eingaben von vorhin wieder dastehen', async () => {
    vorhin = { werte: { title: 'Linsensuppe' }, auswahl: null };
    await zeige();
    expect(gemeldet()).toBe(false);
  });
});

describe('welche Schritte es gibt: Was die Seite nicht hat, entfällt (Ablaufplan 16)', () => {
  test('alle sechs, jeder an seiner Stelle', async () => {
    await zeige();
    expect(texte()).toEqual(['formularListe', 'formularImporte', 'formularZeile', 'formularRaute', 'formularVerlinken', 'formularSpeichern']);

    expect(schritt('formularListe').ziel()).toContainElement(screen.getByLabelText('Private Liste:'));
    const importe = schritt('formularImporte');
    expect(importe.ziel()).toBe(screen.getByRole('button', { name: 'Webimport' }));
    expect(importe.bis(importe.ziel())).toBe(screen.getByRole('button', { name: 'Fotoscan' }));
    expect(importe.bedienbar(importe.ziel())).toContainElement(screen.getByRole('button', { name: 'Fotoscan' }));
    expect(schritt('formularSpeichern').ziel()).toHaveClass('save-fab-button');
    // Hier zählt der Tipp nur: kein Fenster, keine Auswahl des Handys, kein Speichern
    ['formularListe', 'formularImporte', 'formularSpeichern'].forEach((text) => expect(schritt(text).ohneWirkung).toBe(true));
  });

  test('ohne private Liste gibt es nichts zu wählen', async () => {
    await zeige({ privateLists: [] });
    expect(texte()[0]).toBe('formularImporte');
  });

  test.each([
    ['nur den Webimport', { fotoscan: false }, 'Webimport', 'formularWebimport'],
    ['nur den Fotoscan', { webimport: false }, 'Fotoscan', 'formularFotoscan'],
  ])('wessen Rolle %s hat, liest nur davon', async (_was, rechte, name, text) => {
    await zeige({ currentUser: { ...ANNA, ...rechte } });
    expect(texte()).toEqual(['formularListe', text, 'formularZeile', 'formularRaute', 'formularVerlinken', 'formularSpeichern']);
    expect(schritt(text).ziel()).toBe(screen.getByRole('button', { name }));
  });

  test('ohne beide, oder wenn das Tageslimit erreicht ist, entfällt der Schritt', async () => {
    const ohne = ['formularListe', 'formularZeile', 'formularRaute', 'formularVerlinken', 'formularSpeichern'];
    const { unmount } = await zeige({ currentUser: { ...ANNA, webimport: false, fotoscan: false } });
    expect(texte()).toEqual(ohne);
    unmount();
    getUserAiOcrScanCount.mockResolvedValue(20);
    await zeige();
    expect(screen.getByRole('button', { name: 'Webimport' })).toBeDisabled();
    expect(texte()).toEqual(ohne);
  });

  test('in einem Kochbuch ohne Rezepte gibt es nichts zu verlinken', async () => {
    await zeige({ allRecipes: [] });
    expect(texte([])).toEqual(['formularListe', 'formularImporte', 'formularZeile', 'formularSpeichern']);
  });

  test('„Viel Spaß!“ steht nur im letzten Satz, „Jetzt nur zum Üben.“ einmal je Übung', async () => {
    await zeige();
    const saetze = schritte().map((s) => einfuehrungTexte.de[s.text]);
    expect(saetze.map((satz) => satz.endsWith('Viel Spaß!'))).toEqual([false, false, false, false, false, true]);
    expect(saetze.map((satz) => satz.endsWith('Jetzt nur zum Üben.'))).toEqual([false, false, true, false, true, false]);
    expect(schritte().map((s) => s.uebungslauf)).toEqual([undefined, undefined, ZEILE, RAUTE, RAUTE, undefined]);
  });
});

describe('das Beispiel in den Zutaten', () => {
  test('erst „200 g Mehl“ zum Swipen, dann „250 ml #“ mit der echten Rezeptsuche, danach ist das Formular so leer wie zuvor', async () => {
    await zeige();
    expect(schritt('formularZeile').ziel()).toBeNull();
    expect(zutaten()).toEqual(['']);

    await uebe(ZEILE);
    // Darunter steht eine leere Zeile: Sonst ragte das runde Plus in den Rahmen
    expect(zutaten()).toEqual(['200 g Mehl', '']);
    const { ziel, bedienbar, erledigt } = schritt('formularZeile');
    expect(bedienbar(ziel())).toBe(felder()[0]);
    expect(erledigt(ziel())).toBe(false);
    swipeNachLinks(felder()[0]);
    expect(roterKnopf()).toBeInTheDocument();
    expect(erledigt(ziel())).toBe(true);
    // Auch wer den roten Knopf erwischt, löscht nichts
    fireEvent.click(roterKnopf());
    expect(zutaten()).toEqual(['200 g Mehl', '']);
    swipeNachLinks(felder()[0]);

    await uebe(RAUTE);
    expect(zutaten()).toEqual(['250 ml #', '']);
    expect(roterKnopf()).toBeNull(); // Die Zeile liegt wieder zu
    expect(gerollt).not.toHaveBeenCalled();
    expect(schritt('formularRaute').erledigt()).toBe(false);
    expect(schritt('formularVerlinken').ziel()).toBeNull();
    fireEvent.click(felder()[0]);
    expect(schritt('formularRaute').erledigt()).toBe(true);

    const verlinken = schritt('formularVerlinken');
    expect(verlinken.ziel()).toBe(suche());
    expect(suche().matches(verlinken.fenster)).toBe(true);
    const rezept = within(suche()).getByText('Linsensuppe');
    expect(verlinken.bedienbar(suche())).toContainElement(rezept);
    expect(verlinken.trifft(rezept)).toBe(true);
    expect(verlinken.trifft(verlinken.bedienbar(suche()))).toBe(false);
    fireEvent.click(rezept);
    expect(suche()).toBeNull();
    expect(zutaten()).toEqual(['250 ml Linsensuppe', '']);
    expect(verlinken.danach()).toContainElement(felder()[0]);

    await uebe(null);
    expect(zutaten()).toEqual(['']);
    expect(gerollt.mock.calls).toEqual([[0, 0]]);
    // „Abbrechen“ meldet keine verworfenen Eingaben, und die Einführung stünde dem Formular wieder offen
    expect(eingaben).toBeNull();
    expect(gemeldet()).toBe(true);
  });

  test('„Überspringen“ mit offener Rezeptsuche räumt auch sie weg', async () => {
    await zeige();
    await uebe(RAUTE);
    fireEvent.click(felder()[0]);
    expect(suche()).toBeInTheDocument();
    await uebe(null);
    expect(suche()).toBeNull();
    expect(zutaten()).toEqual(['']);
    expect(eingaben).toBeNull();
  });

  test('es holt die Tastatur nicht, und ein langer Druck öffnet kein Menü', async () => {
    await zeige();
    await uebe(ZEILE);
    const feld = felder()[0];
    expect(feld).toHaveAttribute('readonly');
    // Ohne den Mausklick, den der Browser nach einem Tipp nachreicht, bekommt ein Feld keinen Fokus
    expect(fireEvent.mouseDown(feld)).toBe(false);
    fireEvent.contextMenu(feld);
    expect(screen.queryByRole('button', { name: 'Als Überschrift formatieren' })).not.toBeInTheDocument();

    await uebe(RAUTE);
    fireEvent.click(felder()[0]);
    expect(within(suche()).getByRole('textbox')).not.toHaveFocus();
    expect(suche()).toHaveFocus();
  });

  test('schließt das Formular mitten in der Übung, rollt die Seite darunter nicht', async () => {
    const { unmount } = await zeige();
    await uebe(ZEILE);
    unmount();
    await uebe(null);
    expect(gerollt).not.toHaveBeenCalled();
  });
});
