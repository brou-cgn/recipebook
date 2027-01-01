/** Profilfoto in den persönlichen Daten: wählen, ersetzen, entfernen mit Rückgängig. */
import React from 'react';
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import PersonalDataPage from './PersonalDataPage';
import { bildFehler } from '../utils/imageUtils';
import { aktuellerHinweis, schliesseHinweis } from '../utils/hinweis';
import { renderWithProviders } from '../test-utils';

const ALT = 'data:image/jpeg;base64,alt';
const NEU = 'data:image/jpeg;base64,neu';

const mockErstelle = jest.fn();
const mockSpeichere = jest.fn();
const mockLoesche = jest.fn();
let mockBild = null;
let mockMelde = () => {};

jest.mock('../utils/profilfotoBild', () => ({ erstelleProfilfoto: (...args) => mockErstelle(...args) }));
// Wie Firestore: Eigene Änderungen meldet die Beobachtung sofort, vor der Antwort des Servers
jest.mock('../utils/profilfotoFirestore', () => ({
  beobachteProfilfoto: (_userId, onChange) => {
    mockMelde = onChange;
    onChange(mockBild);
    return () => { mockMelde = () => {}; };
  },
  speichereProfilfoto: (...args) => mockSpeichere(...args),
  loescheProfilfoto: (...args) => mockLoesche(...args),
}));

jest.mock('../utils/userManagement', () => ({ canUseShortcuts: () => false, darfEinfuehrungenTesten: () => false }));
jest.mock('../utils/pushNotifications', () => ({}));

const nutzer = { id: 'user-1', vorname: 'John', nachname: 'Doe', email: 'john@example.com' };
const zeige = (extra = {}) => render(<PersonalDataPage currentUser={{ ...nutzer, ...extra }} onBack={() => {}} />);
const kreis = () => document.querySelector('.personal-data-avatar');
const waehle = async (feld) => {
  await act(async () => {
    fireEvent.change(screen.getByLabelText(feld), { target: { files: [new File(['x'], 'ich.jpg', { type: 'image/jpeg' })] } });
  });
};

beforeEach(() => {
  mockBild = null;
  mockErstelle.mockResolvedValue(NEU);
  mockSpeichere.mockImplementation(async (_uid, bild) => mockMelde(bild));
  mockLoesche.mockImplementation(async () => mockMelde(null));
  schliesseHinweis();
});

afterEach(() => jest.useRealTimers());

test('ohne Foto: Initialen, Hinweis auf die Sichtbarkeit; wählen speichert sofort', async () => {
  zeige();
  expect(kreis()).toHaveTextContent('JD');
  expect(screen.getByLabelText('Foto hinzufügen')).toHaveAccessibleDescription('Alle Mitglieder können es sehen.');
  expect(screen.queryByRole('button', { name: 'Profilfoto entfernen' })).not.toBeInTheDocument();

  await waehle('Foto hinzufügen');

  expect(mockSpeichere).toHaveBeenCalledWith('user-1', NEU);
  expect(kreis().querySelector('img')).toHaveAttribute('src', NEU);
  expect(screen.getByLabelText('Foto ändern')).toBeInTheDocument();
  expect(screen.queryByText('Alle Mitglieder können es sehen.')).not.toBeInTheDocument();
});

test('Entfernen wirkt sofort, gelöscht wird erst nach dem Rückgängig-Fenster', async () => {
  jest.useFakeTimers();
  mockBild = ALT;
  zeige();

  fireEvent.click(screen.getByRole('button', { name: 'Profilfoto entfernen' }));
  expect(kreis()).toHaveTextContent('JD');
  expect(screen.getByRole('status')).toHaveTextContent('„Profilfoto“ entfernt');
  expect(mockLoesche).not.toHaveBeenCalled();

  await act(async () => { jest.advanceTimersByTime(6000); });
  expect(mockLoesche).toHaveBeenCalledWith('user-1');
  expect(kreis()).toHaveTextContent('JD');
});

test('„Rückgängig“ behält das Foto', async () => {
  jest.useFakeTimers();
  mockBild = ALT;
  zeige();

  fireEvent.click(screen.getByRole('button', { name: 'Profilfoto entfernen' }));
  fireEvent.click(screen.getByRole('button', { name: 'Rückgängig' }));
  await act(async () => { jest.advanceTimersByTime(6000); });

  expect(mockLoesche).not.toHaveBeenCalled();
  expect(kreis().querySelector('img')).toHaveAttribute('src', ALT);
});

test('ein neues Foto während des Rückgängig-Fensters wird nicht mitgelöscht', async () => {
  jest.useFakeTimers();
  mockBild = ALT;
  zeige();

  fireEvent.click(screen.getByRole('button', { name: 'Profilfoto entfernen' }));
  await waehle('Foto hinzufügen');
  await act(async () => { jest.advanceTimersByTime(6000); });

  expect(mockLoesche).not.toHaveBeenCalled();
  expect(kreis().querySelector('img')).toHaveAttribute('src', NEU);
});

test('ungeeignete Datei und Fehler beim Speichern erscheinen als Hinweis', async () => {
  jest.spyOn(console, 'warn').mockImplementation(() => {});
  zeige();
  mockErstelle.mockRejectedValueOnce(bildFehler('bildTypUngueltig'));
  await waehle('Foto hinzufügen');
  expect(aktuellerHinweis().text).toMatch(/^Dieses Dateiformat geht nicht/);
  expect(mockSpeichere).not.toHaveBeenCalled();

  mockSpeichere.mockRejectedValueOnce(new Error('permission-denied'));
  await waehle('Foto hinzufügen');
  await waitFor(() => expect(aktuellerHinweis().text).toMatch(/konnte nicht hochgeladen werden/));
  expect(kreis()).toHaveTextContent('JD');
});

test('Gäste haben keinen Foto-Knopf', () => {
  zeige({ isGuest: true });
  expect(kreis()).toHaveTextContent('JD');
  expect(document.querySelector('input[type="file"]')).toBeNull();
});

test.each([['en', 'Add photo'], ['fr', 'Ajouter une photo']])('Sprache %s', (sprache, text) => {
  renderWithProviders(<PersonalDataPage currentUser={nutzer} onBack={() => {}} />, { sprache });
  expect(screen.getByLabelText(text)).toBeInTheDocument();
});
