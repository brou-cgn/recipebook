/**
 * Schreibvorgänge eines Import-Jobs (Tech-Check F26): nur in unfertige Importe,
 * je Job in Aufrufreihenfolge, wartende zusammengeführt.
 */
import { erstelleJobSchreiber, istOffenerImport } from './importJobSchreiber';

describe('istOffenerImport', () => {
  test('laufender oder gescheiterter Job: ja', () => {
    expect(istOffenerImport({ isTemp: true, importStatus: 'processing' })).toBe(true);
    expect(istOffenerImport({ isTemp: true, importStatus: 'error' })).toBe(true);
  });

  test('bestätigtes Rezept: nie, auch nicht mit liegengebliebenem importStatus', () => {
    expect(istOffenerImport({ title: 'Brie', importStatus: 'error' })).toBe(false);
    expect(istOffenerImport({ title: 'Brie', importStatus: 'error' }, { nurLaufend: false })).toBe(false);
    expect(istOffenerImport({ isTemp: false, importStatus: 'processing' }, { nurLaufend: false })).toBe(false);
  });

  test('gelöschter Job: nie', () => {
    expect(istOffenerImport(null)).toBe(false);
    expect(istOffenerImport(null, { nurLaufend: false })).toBe(false);
  });

  test('Server-Ergebnis, noch nicht bestätigt: nur das Ergebnis aus dem Browser', () => {
    const vomServer = { isTemp: true, title: 'Brie' };
    expect(istOffenerImport(vomServer)).toBe(false);
    expect(istOffenerImport(vomServer, { nurLaufend: false })).toBe(true);
  });
});

describe('erstelleJobSchreiber', () => {
  // Schreibvorgänge, die erst auf Zuruf fertig werden
  const offeneSchreibvorgaenge = () => {
    const aufrufe = [];
    const schreibe = jest.fn((jobId, patch, optionen) => new Promise((resolve, reject) => {
      aufrufe.push({ jobId, patch, optionen, resolve, reject });
    }));
    return { aufrufe, schreibe };
  };
  const mikrotasks = () => new Promise((resolve) => setTimeout(resolve, 0));

  test('je Job immer nur ein Schreibvorgang, in Aufrufreihenfolge', async () => {
    const { aufrufe, schreibe } = offeneSchreibvorgaenge();
    const schreiber = erstelleJobSchreiber(schreibe);

    const neustart = schreiber('j1', { importStatus: 'queued' });
    const start = schreiber('j1', { importStatus: 'processing' }, { nurLaufend: false });
    await mikrotasks();
    expect(aufrufe.map((a) => a.patch)).toEqual([{ importStatus: 'queued' }]);

    aufrufe[0].resolve(true);
    await expect(neustart).resolves.toBe(true);
    await mikrotasks();
    expect(aufrufe.map((a) => a.patch)).toEqual([{ importStatus: 'queued' }, { importStatus: 'processing' }]);
    expect(aufrufe[1].optionen).toEqual({ nurLaufend: false });

    aufrufe[1].resolve(false);
    await expect(start).resolves.toBe(false);
  });

  test('wartende Vorgänge mit derselben Bedingung werden zusammengeführt', async () => {
    const { aufrufe, schreibe } = offeneSchreibvorgaenge();
    const schreiber = erstelleJobSchreiber(schreibe);

    schreiber('j1', { importStatus: 'processing', importHeartbeatAt: 1 });
    const p1 = schreiber('j1', { importProgress: 10 });
    const p2 = schreiber('j1', { importProgress: 20, title: 'Brie' });
    const p3 = schreiber('j1', { importHeartbeatAt: 2 });
    const ergebnis = schreiber('j1', { title: 'Ergebnis' }, { nurLaufend: false });
    const spaet = schreiber('j1', { importProgress: 100 });
    await mikrotasks();
    aufrufe[0].resolve(true);
    await mikrotasks();

    expect(aufrufe).toHaveLength(2);
    expect(aufrufe[1].patch).toEqual({ importProgress: 20, title: 'Brie', importHeartbeatAt: 2 });
    aufrufe[1].resolve(true);
    await expect(Promise.all([p1, p2, p3])).resolves.toEqual([true, true, true]);
    await mikrotasks();

    // Das Ergebnis aus dem Browser hat eine andere Bedingung und bleibt für sich.
    expect(aufrufe[2].patch).toEqual({ title: 'Ergebnis' });
    expect(aufrufe[2].optionen).toEqual({ nurLaufend: false });
    aufrufe[2].resolve(true);
    await expect(ergebnis).resolves.toBe(true);
    await mikrotasks();
    expect(aufrufe[3].patch).toEqual({ importProgress: 100 });
    aufrufe[3].resolve(false);
    await expect(spaet).resolves.toBe(false);
  });

  test('ein Fehler geht an den Aufrufer, die übrigen Vorgänge laufen weiter', async () => {
    const { aufrufe, schreibe } = offeneSchreibvorgaenge();
    const schreiber = erstelleJobSchreiber(schreibe);

    const erster = schreiber('j1', { importProgress: 10 });
    const zweiter = schreiber('j1', { importStatus: 'error' });
    await mikrotasks();
    aufrufe[0].reject(new Error('offline'));
    await expect(erster).rejects.toThrow('offline');
    await mikrotasks();
    aufrufe[1].resolve(true);
    await expect(zweiter).resolves.toBe(true);
  });

  test('verschiedene Jobs warten nicht aufeinander', async () => {
    const { aufrufe, schreibe } = offeneSchreibvorgaenge();
    const schreiber = erstelleJobSchreiber(schreibe);

    schreiber('j1', { importProgress: 10 });
    schreiber('j2', { importProgress: 10 });
    await mikrotasks();
    expect(aufrufe.map((a) => a.jobId)).toEqual(['j1', 'j2']);
  });
});
