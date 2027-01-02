import React from 'react';
import { act, fireEvent, render, screen } from '@testing-library/react';
import '@testing-library/jest-dom';
import ShoppingListModal from '../ShoppingListModal';
import { useEinkaufslisteOffen } from './einkaufslisteOffen';
import { istBereit, schritteFuer } from './seiten';
import { beendeUebungslauf, beginneUebungslauf } from './uebungslauf';
import { saveEinkaufsliste, subscribeEinkaufsliste } from '../../utils/einkaufslistenFirestore';
import { subscribeVorrat } from '../../utils/vorratFirestore';
import { fingerabdruckVon, schluesselJeZeile } from '../../utils/einkaufsliste';

// Die Schritte suchen ihre Stellen in der echten Einkaufsliste: Ändert das Fenster seinen Aufbau, fällt es hier auf und nicht erst am
// Handy. Nachgestellt ist nur, was die Liste in der Datenbank nachfragt.
jest.mock('firebase/firestore', () => jest.requireActual('../../../config/jest/leereDatenbank'));
jest.mock('../../utils/customLists', () => ({
  ...jest.requireActual('../../utils/customLists'),
  getCommonAdjectives: () => Promise.resolve({ temperature: [], state: [], sizing: [], protected: [] }),
  getIgnoredTerms: () => Promise.resolve([]),
}));
jest.mock('../../utils/vorratFirestore', () => ({ saveVorrat: jest.fn(), subscribeVorrat: jest.fn() }));
jest.mock('../../utils/einkaufslistenFirestore', () => ({
  subscribeEinkaufsliste: jest.fn(), saveEinkaufsliste: jest.fn(), deleteEinkaufsliste: jest.fn(),
}));

const UEBUNG = 'einkaufsliste';
const zeile = (text, ...ingredientIDs) => ({ text, ingredientIDs });
const LISTE = [zeile('600 g Maronen', 'marone'), zeile('Salz', 'salz'), zeile('50 g Butter', 'butter')];

const anna = { id: 'anna', vorname: 'Anna', nachname: 'Muster', role: 'edit' };
const schritte = () => schritteFuer('einkaufsliste', { currentUser: anna, listen: [], menues: [] });
const schritt = (text) => schritte().find((s) => s.text === text);
const fenster = () => document.querySelector('.shopping-list-modal');
const kasten = (name) => screen.getByRole('checkbox', { name });
const fachKopf = () => screen.getByRole('button', { name: /^Habe ich immer da \(/ });

/** Was app/Hauptapp.js von der Liste erfährt: ob ihre Einführung an ihr beginnen kann */
function Gemeldet() {
  return <output data-testid="gemeldet">{String(useEinkaufslisteOffen())}</output>;
}
const gemeldet = () => screen.getByTestId('gemeldet').textContent === 'true';

let meldeListe;
/** `vorrat`: was das Mitglied immer da hat; null = noch nie gefragt. `gemerkt`: Haken, die am Konto stehen */
async function zeige({ vorrat = ['salz'], gemerkt = null, ...props } = {}) {
  subscribeVorrat.mockImplementation((_uid, callback) => { callback(vorrat); return () => {}; });
  render(
    <>
      <Gemeldet />
      <ShoppingListModal items={LISTE} title="Maronensuppe" onClose={() => {}} shareId="s1" person="anna" listeId="rezept_1" {...props} />
    </>
  );
  await act(async () => meldeListe(gemerkt));
}

/** Die Einführung lässt die Übung laufen, solange einer ihrer Schritte dran ist (SeitenEinfuehrung.js) */
const beginne = () => act(async () => beginneUebungslauf(UEBUNG));
const beende = () => act(async () => beendeUebungslauf(UEBUNG));

beforeEach(() => {
  subscribeEinkaufsliste.mockImplementation((_uid, _listeId, callback) => { meldeListe = callback; return () => {}; });
  saveEinkaufsliste.mockResolvedValue(undefined);
  // jsdom kennt keine Maße: Ohne sie stünde für die Einführung nichts auf der Seite
  jest.spyOn(Element.prototype, 'getClientRects').mockReturnValue([{}]);
});

afterEach(() => {
  act(() => beendeUebungslauf(UEBUNG));
  jest.restoreAllMocks();
  jest.clearAllMocks();
});

test('drei Schritte am ganzen Fenster, alle in derselben Übung; der Ring liegt an Zeile, Abschnitt und „Bring!“', async () => {
  expect(istBereit('einkaufsliste')).toBe(false);
  await zeige();
  expect(istBereit('einkaufsliste')).toBe(true);
  expect(gemeldet()).toBe(true);
  expect(schritte().map((s) => s.text)).toEqual(['einkaufslisteHaken', 'einkaufslisteVorrat', 'einkaufslisteBring']);
  schritte().forEach((s) => {
    expect(s.ziel()).toBe(fenster());
    expect(s.uebungslauf).toBe(UEBUNG);
    expect(s.ring).toBe(true);
    // Das Fenster selbst gilt der Einführung nicht als fremd
    expect(fenster().matches(s.fenster)).toBe(true);
  });
  // Die ganze Zeile ist bedienbar: Das Kästchen allein träfe ein Finger kaum
  expect(schritt('einkaufslisteHaken').bedienbar(fenster())).toBe(kasten('600 g Maronen').closest('.shopping-list-item'));
  expect(schritt('einkaufslisteVorrat').bedienbar(fenster())).toBe(fachKopf());
  expect(schritt('einkaufslisteBring').bedienbar(fenster())).toBe(document.querySelector('.shopping-list-bring-btn'));
});

test('der Ring liegt an der ersten Zeile, die noch offen ist: Eigene Haken von früher bleiben stehen', async () => {
  const schluessel = schluesselJeZeile(LISTE);
  await zeige({ gemerkt: { fingerabdruck: fingerabdruckVon(schluessel), haken: [schluessel[0]], geholt: [], geaendertAmMs: Date.now() } });
  expect(kasten('600 g Maronen')).toBeChecked();
  expect(schritt('einkaufslisteHaken').bedienbar(fenster())).toBe(kasten('50 g Butter').closest('.shopping-list-item'));
});

test('wer noch nichts gewählt hat, liest am Abschnitt einen eigenen Satz', async () => {
  await zeige({ vorrat: [] });
  expect(istBereit('einkaufsliste')).toBe(true);
  expect(schritte().map((s) => s.text)).toEqual(['einkaufslisteHaken', 'einkaufslisteVorratLeer', 'einkaufslisteBring']);
  expect(schritt('einkaufslisteVorratLeer').bedienbar(fenster())).toBe(fachKopf());
});

describe('die Einführung wartet', () => {
  test('solange die Abfrage „Was hast du immer da?“ im Fenster steht', async () => {
    await zeige({ vorrat: null });
    expect(screen.getByText('Was hast du immer da?')).toBeInTheDocument();
    expect(gemeldet()).toBe(false);
    expect(istBereit('einkaufsliste')).toBe(false);
  });

  test('an einer Liste ohne „Bring!“ (private Liste, Rolle ohne Freigabe-Link)', async () => {
    await zeige({ shareId: undefined });
    expect(document.querySelector('.shopping-list-bring-btn')).toBeNull();
    expect(gemeldet()).toBe(false);
    expect(istBereit('einkaufsliste')).toBe(false);
  });

  test('an einer Liste ohne Abschnitt „Habe ich immer da“ (Event)', async () => {
    await zeige({ mitVorrat: false });
    expect(gemeldet()).toBe(false);
    expect(istBereit('einkaufsliste')).toBe(false);
  });

  test('an einer Liste, auf der schon alles abgehakt ist', async () => {
    const schluessel = schluesselJeZeile(LISTE);
    await zeige({ gemerkt: { fingerabdruck: fingerabdruckVon(schluessel), haken: [schluessel[0], schluessel[2]], geholt: [], geaendertAmMs: Date.now() } });
    expect(gemeldet()).toBe(false);
    expect(istBereit('einkaufsliste')).toBe(false);
  });

  test('wenn eine andere Einführung das Fenster in ihrem Schritt geöffnet hat (Rezeptansicht)', async () => {
    const andere = document.body.appendChild(document.createElement('div'));
    andere.className = 'seiten-einfuehrung';
    try {
      await zeige();
      expect(gemeldet()).toBe(false);
    } finally {
      andere.remove();
    }
  });
});

test('ist das Fenster wieder zu, steht die Liste nicht mehr da', async () => {
  subscribeVorrat.mockImplementation((_uid, callback) => { callback(['salz']); return () => {}; });
  function Seite({ offen }) {
    return (
      <>
        <Gemeldet />
        {offen && <ShoppingListModal items={LISTE} title="Maronensuppe" onClose={() => {}} shareId="s1" person="anna" listeId="rezept_1" />}
      </>
    );
  }
  const { rerender } = render(<Seite offen />);
  await act(async () => meldeListe(null));
  expect(gemeldet()).toBe(true);
  rerender(<Seite offen={false} />);
  expect(gemeldet()).toBe(false);
});

describe('Schritt 1: abhaken ist eine Übung', () => {
  test('der Haken ist zu sehen und zählt, gemerkt wird er nicht; nach der Einführung ist er wieder weg', async () => {
    await zeige();
    await beginne();
    expect(schritt('einkaufslisteHaken').ereignis).toBe('change');
    fireEvent.click(kasten('600 g Maronen'));
    expect(kasten('600 g Maronen')).toBeChecked();
    expect(screen.getByText('1 / 2 erledigt')).toBeInTheDocument();
    expect(saveEinkaufsliste).not.toHaveBeenCalled();
    // Die letzte offene Zeile abgehakt: Die Liste bleibt für ihre Einführung stehen
    fireEvent.click(kasten('50 g Butter'));
    expect(gemeldet()).toBe(true);
    await beende();
    expect(kasten('600 g Maronen')).not.toBeChecked();
    expect(kasten('50 g Butter')).not.toBeChecked();
    expect(screen.getByText('0 / 2 erledigt')).toBeInTheDocument();
    expect(saveEinkaufsliste).not.toHaveBeenCalled();
  });

  test('eigene Haken von früher bleiben, wie sie waren: am Bildschirm und am Konto', async () => {
    const schluessel = schluesselJeZeile(LISTE);
    await zeige({ gemerkt: { fingerabdruck: fingerabdruckVon(schluessel), haken: [schluessel[0]], geholt: [], geaendertAmMs: Date.now() } });
    await beginne();
    fireEvent.click(kasten('50 g Butter'));
    expect(kasten('50 g Butter')).toBeChecked();
    await beende();
    expect(kasten('600 g Maronen')).toBeChecked();
    expect(kasten('50 g Butter')).not.toBeChecked();
    expect(saveEinkaufsliste).not.toHaveBeenCalled();
  });

  test('in der Übung lässt sich keine Zeile bearbeiten, danach wieder', async () => {
    await zeige();
    await beginne();
    fireEvent.doubleClick(screen.getByText('600 g Maronen'));
    expect(document.querySelector('.shopping-list-edit-input')).toBeNull();
    await beende();
    fireEvent.doubleClick(screen.getByText('600 g Maronen'));
    expect(document.querySelector('.shopping-list-edit-input')).not.toBeNull();
  });

  test('nach der Einführung speichert ein Haken wie immer', async () => {
    await zeige();
    await beginne();
    fireEvent.click(kasten('600 g Maronen'));
    await beende();
    fireEvent.click(kasten('50 g Butter'));
    expect(saveEinkaufsliste).toHaveBeenCalledTimes(1);
    expect(saveEinkaufsliste.mock.calls[0][2].haken).toEqual([schluesselJeZeile(LISTE)[2]]);
  });
});

test('Schritt 2: der Tipp auf den Abschnitt ist echt, er klappt auf und bleibt es', async () => {
  await zeige();
  await beginne();
  const vorrat = schritt('einkaufslisteVorrat');
  expect(vorrat.erledigt(fenster())).toBe(false);
  fireEvent.click(vorrat.bedienbar(fenster()));
  expect(vorrat.erledigt(fenster())).toBe(true);
  expect(screen.getByRole('button', { name: 'Salz auf die Liste holen' })).toBeInTheDocument();
  await beende();
  expect(fachKopf()).toHaveAttribute('aria-expanded', 'true');
});

test('Schritt 3: der Tipp auf „Bring!“ zählt nur', async () => {
  await zeige();
  const bring = schritt('einkaufslisteBring');
  expect(bring.ereignis).toBe('click');
  expect(bring.ohneWirkung).toBe(true);
});
