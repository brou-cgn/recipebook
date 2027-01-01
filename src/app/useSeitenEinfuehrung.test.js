import { act, renderHook, waitFor } from '@testing-library/react';
import useSeitenEinfuehrung from './useSeitenEinfuehrung';
import folgenVon from '../components/einfuehrung/folgen';
import { merkeEinfuehrungGesehen } from '../utils/userManagement';

jest.mock('../utils/userManagement', () => ({ merkeEinfuehrungGesehen: jest.fn() }));
// Welche Folgen eine Seite hat, stellt ein Test selbst ein (regeln.md R8); sonst nur die der Seite
jest.mock('../components/einfuehrung/folgen', () => ({ __esModule: true, default: jest.fn() }));

// Ein Mitglied, dessen Rolle die Berechtigung „Onboarding-Testmodus“ hat (Einstellungen › Funktionen nach Berechtigung)
const MITGLIED = { id: 'u1', role: 'edit', onboardingTestmode: true };
const aendereNutzer = jest.fn();
const breite = window.innerWidth;

function amGeraet({ breit, finger }) {
  window.innerWidth = breit;
  window.matchMedia = (frage) => ({ matches: frage === '(pointer: coarse)' && finger });
}

const lage = (args) => ({ currentUser: MITGLIED, aendereNutzer, testmodus: true, seite: 'kochbuch', ...args });
const starte = (args) => renderHook((props) => useSeitenEinfuehrung(props), { initialProps: lage(args) });

beforeEach(() => {
  jest.clearAllMocks();
  merkeEinfuehrungGesehen.mockResolvedValue();
  folgenVon.mockImplementation((seite) => [seite]);
  amGeraet({ breit: 390, finger: true });
});

afterEach(() => {
  window.innerWidth = breite;
  delete window.matchMedia;
});

test('wer die Einführung einer Seite noch nie gesehen hat, bekommt sie beim Öffnen der Seite', () => {
  expect(starte().result.current).toMatchObject({ seite: 'kochbuch', folge: 'kochbuch' });
});

test.each([
  ['der Onboarding-Testmodus ist aus (Einstellungen › Allgemein)', { testmodus: false }],
  ['der Rolle fehlt die Berechtigung „Onboarding-Testmodus“', { currentUser: { ...MITGLIED, onboardingTestmode: false } }],
  ['er hat sie schon gesehen', { currentUser: { ...MITGLIED, einfuehrungenGesehen: ['kochbuch'] } }],
  ['er ist Gast: Ohne Profil ließe sich „gesehen“ nicht merken', { currentUser: { ...MITGLIED, isGuest: true } }],
  ['gerade steht keine Seite mit Einführung offen da', { seite: null }],
])('keine Einführung: %s', (_warum, args) => {
  expect(starte(args).result.current.seite).toBeNull();
});

test.each([
  ['am Rechner', { breit: 1280, finger: false }],
  ['am Tablet', { breit: 1024, finger: true }],
  ['im schmalen Fenster am Rechner, mit der Maus', { breit: 390, finger: false }],
])('keine Einführung %s: Sie führt durch Gesten und Knöpfe des Handys', (_wo, geraet) => {
  amGeraet(geraet);
  expect(starte().result.current.seite).toBeNull();
});

test('die Einführungen anderer Seiten zählen nicht', () => {
  expect(starte({ currentUser: { ...MITGLIED, einfuehrungenGesehen: ['kueche'] } }).result.current.seite).toBe('kochbuch');
});

test.each(['fertig', 'uebersprungen'])('beendet (%s): gesehen, in der App sofort und am Profil für jedes Gerät', (grund) => {
  const { result } = starte({ currentUser: { ...MITGLIED, einfuehrungenGesehen: ['kueche'] } });
  act(() => result.current.beende(grund));
  expect(aendereNutzer).toHaveBeenCalledWith({ einfuehrungenGesehen: ['kueche', 'kochbuch'] });
  expect(merkeEinfuehrungGesehen).toHaveBeenCalledWith('u1', ['kochbuch']);
});

test('scheitert das Speichern, bleibt sie bis zum nächsten Start der App trotzdem weg', async () => {
  const fehler = new Error('offline');
  merkeEinfuehrungGesehen.mockRejectedValueOnce(fehler);
  const meldung = jest.spyOn(console, 'error').mockImplementation(() => {});
  const { result } = starte();
  act(() => result.current.beende('fertig'));
  expect(aendereNutzer).toHaveBeenCalledWith({ einfuehrungenGesehen: ['kochbuch'] });
  await waitFor(() => expect(meldung).toHaveBeenCalledWith('Einführung nicht als gesehen gespeichert:', fehler));
  meldung.mockRestore();
});

test('fand sie keine ihrer Stellen, gilt sie nicht als gesehen: jetzt weg, beim nächsten Start der App wieder', () => {
  const { result } = starte();
  act(() => result.current.beende('leer'));
  expect(result.current.seite).toBeNull();
  expect(aendereNutzer).not.toHaveBeenCalled();
  expect(merkeEinfuehrungGesehen).not.toHaveBeenCalled();
});

describe('kam zu einer Seite eine Funktion dazu, hat sie eine weitere Folge (regeln.md R8)', () => {
  const KENNT_DIE_SEITE = { ...MITGLIED, einfuehrungenGesehen: ['kochbuch'] };

  beforeEach(() => {
    folgenVon.mockImplementation((seite) => (seite === 'kochbuch' ? ['kochbuch', 'kochbuch-neu'] : [seite]));
  });

  test('wer die Seite schon kennt, bekommt nur die neue Folge', () => {
    const { result } = starte({ currentUser: KENNT_DIE_SEITE });
    expect(result.current).toMatchObject({ seite: 'kochbuch', folge: 'kochbuch-neu' });

    act(() => result.current.beende('fertig'));
    expect(aendereNutzer).toHaveBeenCalledWith({ einfuehrungenGesehen: ['kochbuch', 'kochbuch-neu'] });
    expect(merkeEinfuehrungGesehen).toHaveBeenCalledWith('u1', ['kochbuch-neu']);
  });

  test('wer noch keine gesehen hat, bekommt beide nacheinander: erst die der Seite, nach ihrem Ende die neue', () => {
    const { result, rerender } = starte();
    expect(result.current.folge).toBe('kochbuch');

    act(() => result.current.beende('fertig'));
    expect(merkeEinfuehrungGesehen).toHaveBeenCalledWith('u1', ['kochbuch']);
    // In der App ändert aendereNutzer das Mitglied, hier der Test
    rerender(lage({ currentUser: KENNT_DIE_SEITE }));
    expect(result.current).toMatchObject({ seite: 'kochbuch', folge: 'kochbuch-neu' });

    act(() => result.current.beende('fertig'));
    rerender(lage({ currentUser: { ...MITGLIED, einfuehrungenGesehen: ['kochbuch', 'kochbuch-neu'] } }));
    expect(result.current).toMatchObject({ seite: null, folge: null });
  });

  test('„Überspringen“ gilt allem, was auf der Seite ansteht: Die neue Folge beginnt nicht gleich danach', () => {
    const { result } = starte();
    act(() => result.current.beende('uebersprungen'));
    expect(aendereNutzer).toHaveBeenCalledWith({ einfuehrungenGesehen: ['kochbuch', 'kochbuch-neu'] });
    expect(merkeEinfuehrungGesehen).toHaveBeenCalledWith('u1', ['kochbuch', 'kochbuch-neu']);
  });

  test('eine Folge, deren Funktion die Rolle nicht hat, steht nicht an: Auch „Überspringen“ macht sie nicht gesehen', () => {
    // folgen.js lässt sie für dieses Mitglied aus; bekommt die Rolle die Funktion, steht sie an
    folgenVon.mockImplementation((seite, nutzer) => (seite === 'kochbuch' && nutzer.hatFunktion ? ['kochbuch', 'kochbuch-neu'] : [seite]));
    const { result, rerender } = starte();
    expect(folgenVon).toHaveBeenCalledWith('kochbuch', MITGLIED);

    act(() => result.current.beende('uebersprungen'));
    expect(aendereNutzer).toHaveBeenCalledWith({ einfuehrungenGesehen: ['kochbuch'] });
    expect(merkeEinfuehrungGesehen).toHaveBeenCalledWith('u1', ['kochbuch']);

    rerender(lage({ currentUser: { ...KENNT_DIE_SEITE, hatFunktion: true } }));
    expect(result.current).toMatchObject({ seite: 'kochbuch', folge: 'kochbuch-neu' });
  });

  test('fand eine Folge keine ihrer Stellen, ist die nächste dran; gesehen ist die erste damit nicht, auch nicht nach „Überspringen“', () => {
    const { result } = starte();
    act(() => result.current.beende('leer'));
    expect(result.current.folge).toBe('kochbuch-neu');
    expect(aendereNutzer).not.toHaveBeenCalled();

    act(() => result.current.beende('uebersprungen'));
    expect(aendereNutzer).toHaveBeenCalledWith({ einfuehrungenGesehen: ['kochbuch-neu'] });
    expect(merkeEinfuehrungGesehen).toHaveBeenCalledWith('u1', ['kochbuch-neu']);
  });

  test('die neue Folge gehört zu ihrer Seite: Auf einer anderen steht nur deren eigene an', () => {
    const { result } = starte({ seite: 'kueche' });
    expect(result.current.folge).toBe('kueche');
    act(() => result.current.beende('uebersprungen'));
    expect(merkeEinfuehrungGesehen).toHaveBeenCalledWith('u1', ['kueche']);
  });
});

describe('am geöffneten Rezept oder Menü läuft je Besuch eine Folge der Seite (regeln.md R3 und R8)', () => {
  const FOLGEN = ['rezeptansicht', 'rezeptansicht-danach', 'rezeptansicht-veroeffentlichen'];
  const kennt = (...gesehen) => ({ ...MITGLIED, einfuehrungenGesehen: gesehen });
  const amRezept = (besuch, args) => lage({ seite: 'rezeptansicht', besuch, ...args });

  beforeEach(() => {
    folgenVon.mockImplementation((seite) => (seite === 'rezeptansicht' ? FOLGEN : [seite]));
  });

  test('ist eine Folge zu Ende, folgt am selben Rezept keine weitere; die nächste beginnt am nächsten geöffneten', () => {
    const { result, rerender } = starte(amRezept('r1'));
    expect(result.current).toMatchObject({ seite: 'rezeptansicht', folge: 'rezeptansicht' });

    act(() => result.current.beende('fertig'));
    expect(merkeEinfuehrungGesehen).toHaveBeenCalledWith('u1', ['rezeptansicht']);
    rerender(amRezept('r1', { currentUser: kennt('rezeptansicht') }));
    expect(result.current).toMatchObject({ seite: null, folge: null });

    rerender(amRezept('r2', { currentUser: kennt('rezeptansicht') }));
    expect(result.current).toMatchObject({ seite: 'rezeptansicht', folge: 'rezeptansicht-danach' });
  });

  test('auch nicht nach dem Kochmodus: Das Rezept war die ganze Zeit geöffnet, nur stand seine Ansicht nicht da', () => {
    const { result, rerender } = starte(amRezept('r1'));
    act(() => result.current.beende('fertig'));
    rerender(amRezept('r1', { seite: null, currentUser: kennt('rezeptansicht') }));
    rerender(amRezept('r1', { currentUser: kennt('rezeptansicht') }));
    expect(result.current.folge).toBeNull();
  });

  test('dasselbe Rezept noch einmal geöffnet ist ein neuer Besuch', () => {
    const { result, rerender } = starte(amRezept('r1'));
    act(() => result.current.beende('fertig'));
    rerender(lage({ seite: null, currentUser: kennt('rezeptansicht') }));
    rerender(amRezept('r1', { currentUser: kennt('rezeptansicht') }));
    expect(result.current.folge).toBe('rezeptansicht-danach');
  });

  test('fand eine Folge an diesem Rezept keine ihrer Stellen, versucht sie es am nächsten wieder: gesehen ist sie nicht', () => {
    const bisAufsSchloss = kennt('rezeptansicht', 'rezeptansicht-danach');
    const { result, rerender } = starte(amRezept('r1', { currentUser: bisAufsSchloss }));
    expect(result.current.folge).toBe('rezeptansicht-veroeffentlichen');

    act(() => result.current.beende('leer'));
    expect(result.current.folge).toBeNull();
    expect(aendereNutzer).not.toHaveBeenCalled();
    expect(merkeEinfuehrungGesehen).not.toHaveBeenCalled();

    rerender(amRezept('r2', { currentUser: bisAufsSchloss }));
    expect(result.current.folge).toBe('rezeptansicht-veroeffentlichen');
  });

  test('„Überspringen“ gilt allen Folgen der Seite, nicht nur der an diesem Rezept', () => {
    const { result } = starte(amRezept('r1'));
    act(() => result.current.beende('uebersprungen'));
    expect(aendereNutzer).toHaveBeenCalledWith({ einfuehrungenGesehen: FOLGEN });
    expect(merkeEinfuehrungGesehen).toHaveBeenCalledWith('u1', FOLGEN);
  });

  test('eine andere Seite über dem Rezept hat ihre eigene Folge, und was dort geschieht, ändert am Rezept nichts', () => {
    const { result, rerender } = starte(amRezept('r1'));
    act(() => result.current.beende('fertig'));

    // Das Menü oben rechts, über dem geöffneten Rezept
    rerender(amRezept('r1', { seite: 'menue', currentUser: kennt('rezeptansicht') }));
    expect(result.current).toMatchObject({ seite: 'menue', folge: 'menue' });
    act(() => result.current.beende('leer'));
    expect(result.current.folge).toBeNull();

    rerender(amRezept('r1', { currentUser: kennt('rezeptansicht') }));
    expect(result.current.folge).toBeNull();
  });

  test('ohne geöffnetes Rezept oder Menü bleibt es wie bisher: Die nächste Folge beginnt gleich', () => {
    const { result, rerender } = starte(amRezept(null));
    act(() => result.current.beende('fertig'));
    rerender(amRezept(null, { currentUser: kennt('rezeptansicht') }));
    expect(result.current.folge).toBe('rezeptansicht-danach');
  });
});
