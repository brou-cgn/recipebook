import AblaufWorker from './planer.worker.js?worker';
import { rechneAblauf } from './rechner';
import { ab, gericht, uhr } from './__fixtures__/profil';

jest.mock('./planer.worker.js?worker', () => ({ __esModule: true, default: jest.fn() }));

const eingabe = {
  gaenge: [{ id: 'g1', art: 'hauptgang', beginn: uhr('19:00'), gerichte: [gericht('k', [ab('a', 'Schneiden', 20, 'hand', [], 240)])] }],
  verlinkt: [],
  regeln: { personen: 1 },
};

/** Worker, der auf die erste Nachricht mit `antworte` reagiert. */
const worker = (antworte) => {
  const instanz = { terminate: jest.fn(), postMessage: jest.fn(() => antworte(instanz)) };
  AblaufWorker.mockImplementation(function Worker() { return instanz; });
  return instanz;
};

describe('rechneAblauf', () => {
  it('rechnet im Worker und beendet ihn danach', async () => {
    const instanz = worker((w) => w.onmessage({ data: { ok: true, zeilen: ['vom Worker'] } }));
    expect(await rechneAblauf(eingabe, 60)).toEqual({ ok: true, zeilen: ['vom Worker'] });
    expect(instanz.postMessage).toHaveBeenCalledWith({ eingabe, jetzt: 60 });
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
