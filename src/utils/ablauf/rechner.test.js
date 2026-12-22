import AblaufWorker from './planer.worker.js?worker';
import { oeffneRechner, rechneAblauf } from './rechner';
import { ab, gericht, uhr } from './__fixtures__/profil';

jest.mock('./planer.worker.js?worker', () => ({ __esModule: true, default: jest.fn() }));

const eingabe = {
  gaenge: [{ id: 'g1', art: 'hauptgang', beginn: uhr('19:00'), gerichte: [gericht('k', [ab('a', 'Schneiden', 20, 'hand', [], 240)])] }],
  verlinkt: [],
  regeln: { personen: 1 },
};

/** Worker, der auf jede Nachricht mit `antworte` reagiert. */
const worker = (antworte) => {
  const instanz = { terminate: jest.fn(), postMessage: jest.fn((nachricht) => antworte(instanz, nachricht)) };
  AblaufWorker.mockImplementation(function Worker() { return instanz; });
  return instanz;
};

beforeEach(() => AblaufWorker.mockReset());

describe('rechneAblauf', () => {
  it('rechnet im Worker und beendet ihn danach', async () => {
    const instanz = worker((w, { nummer }) => w.onmessage({ data: { nummer, ergebnis: { ok: true, zeilen: ['vom Worker'] } } }));
    expect(await rechneAblauf(eingabe, 60)).toEqual({ ok: true, zeilen: ['vom Worker'] });
    expect(instanz.postMessage).toHaveBeenCalledWith({ nummer: 1, art: 'plane', daten: { eingabe, jetzt: 60 } });
    expect(instanz.terminate).toHaveBeenCalled();
  });

  it('rechnet in der Seite, wenn der Worker nicht lädt', async () => {
    const instanz = worker((w) => w.onerror());
    const ergebnis = await rechneAblauf(eingabe);
    expect(ergebnis.ok).toBe(true);
    expect(ergebnis.zeilen).toHaveLength(1);
    expect(instanz.terminate).toHaveBeenCalled();
  });

  it('rechnet in der Seite, wenn es keine Worker gibt', async () => {
    AblaufWorker.mockImplementation(() => { throw new Error('kein Worker'); });
    expect((await rechneAblauf(eingabe)).ok).toBe(true);
  });
});

describe('oeffneRechner', () => {
  it('startet einen Worker für mehrere Fragen und ordnet die Antworten zu, egal in welcher Reihenfolge', async () => {
    const instanz = worker(() => {});
    const rechner = oeffneRechner();
    expect(AblaufWorker).not.toHaveBeenCalled();
    const antworten = Promise.all([rechner.frage('spielraum', { wen: 'a' }), rechner.frage('verschiebe', { wen: 'b' })]);
    instanz.onmessage({ data: { nummer: 2, ergebnis: 'zweite' } });
    instanz.onmessage({ data: { nummer: 1, ergebnis: 'erste' } });
    expect(await antworten).toEqual(['erste', 'zweite']);
    expect(AblaufWorker).toHaveBeenCalledTimes(1);
    rechner.schliesse();
    expect(instanz.terminate).toHaveBeenCalledTimes(1);
  });

  it('fällt der Worker aus, rechnet er alles Offene und jede weitere Frage in der Seite', async () => {
    const instanz = worker(() => {});
    const rechner = oeffneRechner();
    const offen = Promise.all([rechner.frage('plane', { eingabe, jetzt: null }), rechner.frage('plane', { eingabe, jetzt: null })]);
    instanz.onerror();
    expect((await offen).map(({ ok }) => ok)).toEqual([true, true]);
    expect((await rechner.frage('plane', { eingabe, jetzt: null })).ok).toBe(true);
    expect(AblaufWorker).toHaveBeenCalledTimes(1);
  });

  it('kennt alle Aufträge des Kalenders', async () => {
    AblaufWorker.mockImplementation(() => { throw new Error('kein Worker'); });
    const rechner = oeffneRechner();
    const { zeilen, hinweise } = await rechner.frage('plane', { eingabe, jetzt: null });
    const wen = { gang: 'g1', gericht: 'k', abschnitt: 'a' };
    const daten = { eingabe, bisher: { zeilen, hinweise }, jetzt: null };
    expect(await rechner.frage('spielraum', { ...daten, wen })).toMatchObject({ bis: uhr('18:40') });
    expect(await rechner.frage('verschiebe', { ...daten, wen, von: uhr('18:00') })).toMatchObject({ ok: true, fest: [{ ...wen, von: uhr('18:00') }] });
    expect(await rechner.frage('aendere', daten)).toMatchObject({ ok: true, zeilen });
  });
});
