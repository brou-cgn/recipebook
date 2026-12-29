const PLATZ = 'ungespeicherteEingaben';
const TAG = 24 * 60 * 60 * 1000;
const ICH = 'ada';

/** Jede Seite, die sich lädt, bekommt ihr eigenes Modul */
const neueSeite = () => {
  let modul;
  jest.isolateModules(() => { modul = require('./eingabenSpeicher'); });
  return modul;
};
const imPlatz = () => JSON.parse(localStorage.getItem(PLATZ));
const tippe = (seite, text, userId = ICH) => {
  seite.merkeEingaben({ userId, eingaben: { text } });
  jest.advanceTimersByTime(400);
};
const verstecke = () => {
  Object.defineProperty(document, 'visibilityState', { configurable: true, value: 'hidden' });
  document.dispatchEvent(new Event('visibilitychange'));
};

beforeEach(() => jest.useFakeTimers());
afterEach(() => {
  jest.useRealTimers();
  delete document.visibilityState;
  delete navigator.locks;
  localStorage.clear();
});

test('schreibt erst, wenn jemand beim Tippen innehält, und dann nur den letzten Stand', () => {
  const seite = neueSeite();
  const schreiben = jest.spyOn(Storage.prototype, 'setItem');
  ['S', 'Su', 'Suppe'].forEach((text) => {
    seite.merkeEingaben({ userId: ICH, eingaben: { text } });
    jest.advanceTimersByTime(100);
  });
  expect(imPlatz()).toBeNull();
  jest.advanceTimersByTime(300);
  expect(imPlatz()).toMatchObject({ userId: ICH, eingaben: { text: 'Suppe' } });
  expect(schreiben).toHaveBeenCalledTimes(1);
  schreiben.mockRestore();
});

test('geht die App in den Hintergrund, wartet es nicht: Dort räumt iOS sie weg', () => {
  neueSeite().merkeEingaben({ userId: ICH, eingaben: { text: 'Suppe' } });
  verstecke();
  expect(imPlatz().eingaben).toEqual({ text: 'Suppe' });
});

test('gespeichert oder verworfen: weg, auch was noch nicht geschrieben war', () => {
  const seite = neueSeite();
  tippe(seite, 'Suppe');
  seite.merkeEingaben({ userId: ICH, eingaben: { text: 'Suppe mit Ei' } });
  seite.vergissEingaben();
  jest.advanceTimersByTime(1000);
  verstecke();
  expect(imPlatz()).toBeNull();
});

test('nach einem Neustart sind sie da, aber nur für dieselbe Person und einen Tag lang', async () => {
  tippe(neueSeite(), 'Suppe');
  await expect(neueSeite().findeEingaben(ICH)).resolves.toMatchObject({ eingaben: { text: 'Suppe' } });
  expect(imPlatz()).not.toBeNull(); // Erst wenn das Formular steht, schreibt es den Platz neu

  await expect(neueSeite().findeEingaben('leo')).resolves.toBeNull();
  expect(imPlatz()).toBeNull();

  tippe(neueSeite(), 'Suppe');
  jest.advanceTimersByTime(TAG + 1);
  await expect(neueSeite().findeEingaben(ICH)).resolves.toBeNull();
  expect(imPlatz()).toBeNull();
});

test('stürzt die App damit zweimal ab, kommt sie beim dritten Start ohne sie hoch', async () => {
  tippe(neueSeite(), 'kaputt');
  for (const _start of [1, 2]) {
    const seite = neueSeite();
    seite.uebernimmEingaben(await seite.findeEingaben(ICH));
  }
  await expect(neueSeite().findeEingaben(ICH)).resolves.toBeNull();
  expect(imPlatz()).toBeNull();
});

test('steht das Formular wieder, zählt der Versuch nicht mehr, und was darin gespeichert wird, ist weg', async () => {
  tippe(neueSeite(), 'Suppe');
  const seite = neueSeite();
  seite.uebernimmEingaben(await seite.findeEingaben(ICH));
  tippe(seite, 'Suppe mit Ei');
  expect(imPlatz()).toMatchObject({ eingaben: { text: 'Suppe mit Ei' } });
  expect(imPlatz()).not.toHaveProperty('versuche');

  // Auch ohne eine Änderung: Der Eintrag gehört schon dieser Seite
  const naechste = neueSeite();
  naechste.uebernimmEingaben(await naechste.findeEingaben(ICH));
  naechste.vergissEingaben();
  expect(imPlatz()).toBeNull();
});

test('ein Speicher, der nicht zu lesen oder zu beschreiben ist, stört niemanden', async () => {
  localStorage.setItem(PLATZ, 'kein JSON');
  await expect(neueSeite().findeEingaben(ICH)).resolves.toBeNull();

  const voll = jest.spyOn(Storage.prototype, 'setItem').mockImplementation(() => { throw new Error('QuotaExceededError'); });
  expect(() => tippe(neueSeite(), 'Suppe')).not.toThrow();
  voll.mockRestore();
});

describe('mehrere Tabs', () => {
  // So viel von den Web Locks, wie es braucht: Eine Sperre gehört, wer sie zuerst nimmt, bis sein Versprechen endet
  const sperren = () => {
    const vergeben = new Map();
    return {
      vergeben,
      request: async (name, optionen, rueckruf = optionen) => {
        if (vergeben.has(name)) {
          await Promise.race([vergeben.get(name), new Promise((_, wirf) => { optionen.signal.addEventListener('abort', () => wirf(new Error('Zeit um'))); })]);
        }
        const laeuft = Promise.resolve(rueckruf());
        vergeben.set(name, laeuft);
        return laeuft.finally(() => vergeben.delete(name));
      },
    };
  };
  beforeEach(() => {
    jest.useRealTimers();
    navigator.locks = sperren();
    // jsdom kennt es nicht
    AbortSignal.timeout = () => {
      const abbruch = new AbortController();
      setTimeout(() => abbruch.abort(), 20);
      return abbruch.signal;
    };
  });
  afterEach(() => { delete AbortSignal.timeout; });
  const schreibe = (seite, text) => {
    seite.merkeEingaben({ userId: ICH, eingaben: { text } });
    verstecke();
  };

  test('was gerade in einem anderen Tab steht, übernimmt keiner', async () => {
    const offen = neueSeite();
    schreibe(offen, 'Suppe');
    await expect(neueSeite().findeEingaben(ICH)).resolves.toBeNull();
    expect(imPlatz().eingaben).toEqual({ text: 'Suppe' });

    // Der andere Tab ist zu, seine Sperre frei. Wer sie dann übernimmt, dem gehören sie, auch solange das Formular dort noch lädt
    navigator.locks.vergeben.clear();
    const naechster = neueSeite();
    const gefunden = await naechster.findeEingaben(ICH);
    expect(gefunden).toMatchObject({ eingaben: { text: 'Suppe' } });
    naechster.uebernimmEingaben(gefunden);
    await expect(neueSeite().findeEingaben(ICH)).resolves.toBeNull();
  });

  test('ein Tab räumt nur weg, was er selbst gemerkt hat, beim Abmelden alles', () => {
    schreibe(neueSeite(), 'Suppe');
    const anderer = neueSeite();
    anderer.vergissEingaben();
    expect(imPlatz().eingaben).toEqual({ text: 'Suppe' });
    anderer.vergissEingaben({ auchFremde: true });
    expect(imPlatz()).toBeNull();
  });

  test('hat ein Tab nichts Ungespeichertes mehr, gibt er seine Sperre her', async () => {
    const seite = neueSeite();
    schreibe(seite, 'Suppe');
    expect(navigator.locks.vergeben.size).toBe(1);
    seite.vergissEingaben();
    await new Promise((weiter) => { setTimeout(weiter); });
    expect(navigator.locks.vergeben.size).toBe(0);
  });
});
