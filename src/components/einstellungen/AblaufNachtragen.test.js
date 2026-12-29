import { act, fireEvent, screen, waitFor, within } from '@testing-library/react';
import AblaufNachtragen from './AblaufNachtragen';
import { ladeAblaufVorschau, trageAblaufprofileNach } from '../../utils/ablaufprofil/callables';
import { istWach } from '../../hooks/useBildschirmWach';
import { renderWithProviders } from '../../test-utils';

jest.mock('../../utils/ablaufprofil/callables');
// Das Sheet selbst prüft AblaufPruefen.test.js
jest.mock('../AblaufPruefen', () => ({
  AblaufSheet: ({ recipe, titel, onClose, onBestaetigt }) => (
    <div role="dialog" aria-label={titel}>
      {recipe.id}
      <button onClick={onBestaetigt}>Ablauf bestätigen</button>
      <button onClick={onClose}>Schließen</button>
    </div>
  ),
}));

const REZEPTE = [{ id: 'r1', title: 'Kartoffelsuppe' }, { id: 'r2', title: 'Pizzateig' }];
const vorschau = ({ faelle, ruht, ...rest } = {}) => ({
  stand: 7,
  gesamt: 291,
  faelle: { neuSchaetzen: 0, schaetzen: 0, ergaenzen: 0, benennen: 0, ...faelle },
  ruht: { aktuell: 0, fehlversuch: 0, bleibt: 0, regeln: 0, keineSchritte: 0, importLaeuft: 0, ...ruht },
  dollar: 0,
  minuten: 0,
  ansehen: [],
  ...rest,
});
const VORHER = vorschau({
  faelle: { neuSchaetzen: 246, schaetzen: 22, ergaenzen: 12, benennen: 8 }, ruht: { aktuell: 2, fehlversuch: 1 }, dollar: 2.24, minuten: 16,
});
const seite = (extra = {}) => ({ geprueft: 12, neu: 12, uebersprungen: 0, fehlgeschlagen: [], gesamt: null, naechsterCursor: 'c', fertig: false, ...extra });

const zeige = () => renderWithProviders(<AblaufNachtragen rezepte={REZEPTE} />);
const tippe = (name) => act(async () => fireEvent.click(screen.getByRole('button', { name })));
const gruppen = () => within(screen.getByRole('list', { name: 'Rezepte je Gruppe' })).getAllByRole('listitem').map((zeile) => zeile.textContent);

test('zeigt erst Anzahl je Gruppe und Kosten; ohne einen zweiten Tipp läuft nichts', async () => {
  ladeAblaufVorschau.mockResolvedValue(VORHER);
  zeige();
  expect(ladeAblaufVorschau).not.toHaveBeenCalled();

  await tippe('Ablaufprofile nachtragen');
  expect(gruppen()).toEqual([
    '246neu schätzen (nur geschätzt, nach einer älteren Anweisung)',
    '22schätzen (noch kein Ablauf, der zum Rezept passt)',
    '12ergänzen (bestätigt oder mit gemerkten Minuten, beides bleibt)',
    '8nur benennen (es fehlen Namen für die Mise en Place)',
    '2auf dem aktuellen Stand',
    '1ohne Ablauf (die Antwort der KI bestand die Prüfung nicht)',
  ]);
  expect(screen.getByText(/^Kostet rund 2,30 \$ und dauert etwa 16 Minuten\./)).toBeInTheDocument();

  await tippe('Abbrechen');
  expect(screen.queryByRole('list')).not.toBeInTheDocument();
  expect(screen.getByRole('button', { name: 'Ablaufprofile nachtragen' })).toBeEnabled();
  expect(trageAblaufprofileNach).not.toHaveBeenCalled();
});

test('der Lauf nimmt den Stand aus der Vorschau, zählt danach neu und nennt bestätigte Abläufe mit neuen Abschnitten', async () => {
  ladeAblaufVorschau.mockResolvedValueOnce(VORHER).mockResolvedValueOnce(vorschau({
    ruht: { aktuell: 283, bleibt: 7, fehlversuch: 1 },
    ansehen: [{ id: 'r1', titel: 'Kartoffelsuppe', neueAbschnitte: 2 }, { id: 'r2', titel: 'Pizzateig', neueAbschnitte: 1 }],
  }));
  let antworte;
  trageAblaufprofileNach.mockResolvedValueOnce(seite({ gesamt: 24 })).mockImplementationOnce(() => new Promise((resolve) => { antworte = resolve; }));
  zeige();
  await tippe('Ablaufprofile nachtragen');
  await tippe('Jetzt starten');

  expect(trageAblaufprofileNach.mock.calls).toEqual([[{ cursor: null, stand: 7 }], [{ cursor: 'c', stand: 7 }]]);
  expect(screen.getByText('12 von 24 Rezepte geprüft · 12 erledigt · 0 übersprungen · 0 fehlgeschlagen · Läuft …')).toBeInTheDocument();
  expect(screen.queryByRole('list')).not.toBeInTheDocument();
  expect(istWach()).toBe(true); // sonst lüde eine neue Version die App mitten im Lauf neu

  await act(async () => antworte(seite({ neu: 4, fehlgeschlagen: ['x'], uebersprungen: 7, naechsterCursor: null, fertig: true })));
  expect(istWach()).toBe(false);
  expect(screen.getByText(/^24 von 24 Rezepte geprüft · 16 erledigt · 7 übersprungen · 1 fehlgeschlagen · Fertig\.$/)).toBeInTheDocument();
  expect(gruppen()).toEqual([
    '283auf dem aktuellen Stand',
    '7mit dem bisherigen Ablauf (die Antwort der KI bestand die Prüfung nicht)',
    '1ohne Ablauf (die Antwort der KI bestand die Prüfung nicht)',
  ]);
  expect(screen.getByText('Ein Lauf hätte nichts zu tun.')).toBeInTheDocument();
  expect(screen.queryByRole('button', { name: 'Jetzt starten' })).not.toBeInTheDocument();

  await tippe('Kartoffelsuppe 2 neue Abschnitte');
  const sheet = screen.getByRole('dialog', { name: 'Kartoffelsuppe' });
  expect(sheet).toHaveTextContent('r1');
  fireEvent.click(within(sheet).getByRole('button', { name: 'Ablauf bestätigen' }));
  fireEvent.click(within(sheet).getByRole('button', { name: 'Schließen' }));
  expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  expect(screen.queryByText('Kartoffelsuppe')).not.toBeInTheDocument();
  expect(screen.getByRole('button', { name: 'Pizzateig 1 neuer Abschnitt' })).toBeEnabled();
});

test('hält auf Wunsch nach der laufenden Seite an und setzt dort fort, wieder mit dem Stand aus der Vorschau', async () => {
  ladeAblaufVorschau.mockResolvedValue(VORHER);
  let antworte;
  trageAblaufprofileNach.mockImplementation(() => new Promise((resolve) => { antworte = resolve; }));
  zeige();
  await tippe('Ablaufprofile nachtragen');
  await tippe('Jetzt starten');
  await tippe('Anhalten');
  await act(async () => antworte(seite({ gesamt: 291 })));
  expect(screen.getByText(/Angehalten\.$/)).toBeInTheDocument();
  expect(ladeAblaufVorschau).toHaveBeenCalledTimes(1);

  await tippe('Fortsetzen');
  expect(trageAblaufprofileNach).toHaveBeenLastCalledWith({ cursor: 'c', stand: 7 });
});

test('fragt nach dem Lauf noch einmal, wenn die KI bei einigen nicht erreichbar war', async () => {
  ladeAblaufVorschau.mockResolvedValueOnce(VORHER)
    .mockResolvedValueOnce(vorschau({ faelle: { neuSchaetzen: 2 }, ruht: { aktuell: 289 }, dollar: 0.016, minuten: 1 }));
  trageAblaufprofileNach.mockResolvedValue(seite({ naechsterCursor: null, fertig: true }));
  zeige();
  await tippe('Ablaufprofile nachtragen');
  await tippe('Jetzt starten');
  expect(screen.getByText(/^Kostet unter 0,10 \$ und dauert etwa eine Minute\./)).toBeInTheDocument();
  expect(screen.getByRole('button', { name: 'Jetzt starten' })).toBeEnabled();
  expect(trageAblaufprofileNach).toHaveBeenCalledTimes(1);
});

test('ein Ablauf, der die Prüfung nicht mehr besteht, steht auch in der Liste; ohne geladenes Rezept nur als Name', async () => {
  ladeAblaufVorschau.mockResolvedValue(vorschau({ ruht: { aktuell: 290, regeln: 1 }, ansehen: [{ id: 'weg', titel: 'Gelöscht', neueAbschnitte: 0 }] }));
  zeige();
  await tippe('Ablaufprofile nachtragen');
  expect(gruppen()).toContain('1bestätigt, aber nach der heutigen Prüfung ungültig');
  expect(screen.getByRole('button', { name: 'Gelöscht besteht die Prüfung nicht' })).toBeDisabled();
});

test('sagt, warum das Zählen nicht ging', async () => {
  ladeAblaufVorschau.mockRejectedValueOnce(Object.assign(new Error('Ablaufprofile nachtragen dürfen nur Admins.'), { code: 'functions/permission-denied' }));
  zeige();
  await tippe('Ablaufprofile nachtragen');
  expect(screen.getByRole('alert')).toHaveTextContent('Ablaufprofile nachtragen dürfen nur Admins.');

  // Antwortet kurz nach einem Deploy noch die Function von vorher, kommt eine Seite des Laufs statt der Vorschau
  ladeAblaufVorschau.mockResolvedValueOnce(seite());
  await tippe('Ablaufprofile nachtragen');
  expect(screen.getByRole('alert')).toHaveTextContent('Das Zählen hat nicht geklappt. Versuch es gleich noch einmal.');
  expect(screen.queryByRole('button', { name: 'Jetzt starten' })).not.toBeInTheDocument();

  ladeAblaufVorschau.mockResolvedValueOnce(VORHER);
  await tippe('Ablaufprofile nachtragen');
  await waitFor(() => expect(screen.queryByRole('alert')).not.toBeInTheDocument());
});
