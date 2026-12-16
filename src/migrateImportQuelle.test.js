/**
 * Migration A der Base64-Bereinigung (scripts/migrateImportQuelle.js): bestätigte
 * Rezepte verlieren importSource, Importstatus und ein Base64-Vorschaubild,
 * sourceUrl wird nachgetragen. Dry-Run ist Standard, vor dem Schreiben gibt es
 * eine Sicherung außerhalb des Repos, ein zweiter Lauf ändert nichts.
 */
import fs from 'fs';
import os from 'os';
import path from 'path';
import { quellenLinkAusImport } from './utils/webImportService';

jest.mock('./firebase', () => ({ functions: {} }));
jest.mock('firebase/functions', () => ({ httpsCallable: jest.fn() }));
jest.mock('./utils/aiOcrService', () => ({ recognizeRecipeWithAI: jest.fn(), processHtmlWithGemini: jest.fn() }));
jest.mock('./utils/ocrParser', () => ({ parseOcrText: jest.fn(), extractKulinarikFromTags: jest.fn() }));

const {
  quellenLink,
  planeRezept,
  alsUpdate,
  planeWiederherstellung,
  pruefeSicherungsPfad,
  sicherungsReplacer,
  sicherungsReviver,
  leseArgumente,
  migriere,
  stelleWiederHer,
} = require('../scripts/migrateImportQuelle');

const REPO_ROOT = path.resolve(__dirname, '..');
const LOESCHEN = '__geloescht__';
const FieldValue = { delete: () => LOESCHEN };
const Timestamp = { fromDate: (datum) => ({ zeitstempel: datum.toISOString() }) };
const kopie = (wert) => JSON.parse(JSON.stringify(wert));

// Firestore im Speicher: updateTime ist eine Versionsnummer, update prüft sie wie lastUpdateTime.
// nachDemLesen(id, store) läuft nach jedem doc().get(), um eine gleichzeitige Änderung nachzustellen.
function fakeDb(dokumente, { nachDemLesen = () => {} } = {}) {
  const store = new Map(Object.entries(dokumente).map(([id, daten]) => [id, { daten: kopie(daten), version: 1 }]));
  const writes = [];
  const snap = (id, felder) => {
    const eintrag = store.get(id);
    const daten = eintrag ? kopie(eintrag.daten) : undefined;
    const sichtbar = daten && felder
      ? Object.fromEntries(Object.entries(daten).filter(([feld]) => felder.includes(feld)))
      : daten;
    return {
      id,
      exists: Boolean(eintrag),
      updateTime: eintrag && eintrag.version,
      data: () => sichtbar,
      ref: {
        update: async (update, vorbedingung) => {
          const aktuell = store.get(id);
          if (!aktuell) throw new Error('NOT_FOUND');
          if (vorbedingung && vorbedingung.lastUpdateTime !== aktuell.version) throw new Error('FAILED_PRECONDITION');
          writes.push({ id, update });
          Object.entries(update).forEach(([feld, wert]) => {
            if (wert === LOESCHEN) delete aktuell.daten[feld];
            else aktuell.daten[feld] = wert;
          });
          aktuell.version += 1;
        },
      },
    };
  };
  return {
    store,
    writes,
    daten: (id) => store.get(id).daten,
    doc: (pfad) => ({ pfad }),
    collection: () => ({
      doc: (id) => ({
        get: async () => {
          const ergebnis = snap(id);
          nachDemLesen(id, store);
          return ergebnis;
        },
      }),
      select: (...felder) => ({
        get: async () => {
          const docs = [...store.keys()].map((id) => snap(id, felder));
          return { size: docs.length, docs };
        },
      }),
    }),
  };
}

const FOTO = { type: 'photo', images: ['data:image/jpeg;base64,AAAA'], language: 'de' };
const BESTAND = {
  foto: { title: 'Kirschtomaten', image: 'https://firebasestorage.googleapis.com/x.jpg', importSource: FOTO, updatedAt: 'alt' },
  web: { title: 'Steinpilzravioli', importSource: { type: 'web', url: 'www.example.com/ravioli' } },
  mitLink: { title: 'Mit Link', sourceUrl: 'https://original.example.com', importSource: { type: 'web', url: 'https://anders.example.com' } },
  token: { title: 'Textimport', importSource: { type: 'web', url: 'https://broubook.web.app/recipeImportPage?token=abc' } },
  brie: {
    title: 'Brie',
    shareId: 's1',
    importStatus: 'error',
    importError: 'Instagram-Import fehlgeschlagen. Bitte versuche es erneut.',
    importAttempts: 2,
    importOrigin: 'shortcut',
    importSource: { type: 'web', url: 'https://www.instagram.com/reel/abc/' },
  },
  donauwelle: { title: 'Donauwelle', imageThumbnail: 'data:image/jpeg;base64,BBBB' },
  laeuft: { title: 'Import läuft', isTemp: true, importStatus: 'processing', importSource: FOTO },
  sauber: { title: 'Dal', sourceUrl: 'https://dal.example.com', imageThumbnail: 'https://firebasestorage.googleapis.com/t.jpg' },
};

let ausgabe;
let tmp;
beforeEach(() => {
  ausgabe = [];
  jest.spyOn(console, 'log').mockImplementation((...teile) => ausgabe.push(teile.join(' ')));
  tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'migration-a-'));
});
afterEach(() => {
  fs.rmSync(tmp, { recursive: true, force: true });
});
const alleZeilen = () => ausgabe.join('\n').split('\n').map((z) => z.trim());
const zeilen = (praefix) => alleZeilen().filter((z) => z.startsWith(praefix));
const args = (weitere = {}) => ({ apply: false, projekt: 'broubook', nur: '', sicherung: '', wiederherstellen: '', ...weitere });

describe('quellenLink', () => {
  test('gleiche Regel wie quellenLinkAusImport im Formular', () => {
    [
      { type: 'web', url: 'https://www.chefkoch.de/rezepte/123' },
      { type: 'web', url: ' www.lecker.de/puffer ' },
      { type: 'web', url: 'https:/www.lecker.de/puffer' },
      { type: 'web', url: '//example.com/a' },
      { type: 'web', url: 'https://broubook.web.app/recipeImportPage?token=abc' },
      { type: 'web', url: 'https://broubook.web.app/recipeImportPage' },
      { type: 'web', url: 'javascript:alert(1)' },
      { type: 'web', url: 'ftp://example.com/x' },
      { type: 'web', url: 'kein Link' },
      { type: 'universal', url: '', text: 'x' },
      { type: 'photo', images: [] },
      null,
      undefined,
    ].forEach((quelle) => expect(quellenLink(quelle)).toBe(quellenLinkAusImport(quelle)));
  });
});

describe('planeRezept', () => {
  test('Foto-Import: importSource weg, kein Link', () => {
    const plan = planeRezept(BESTAND.foto);
    expect(plan.aktion).toBe('aendern');
    expect(plan.aenderungen).toEqual({ importSource: { loeschen: true } });
    expect(plan.vorher).toEqual({ importSource: FOTO });
  });

  test('Web-Import ohne sourceUrl: Link wird nachgetragen, normalisiert', () => {
    expect(planeRezept(BESTAND.web).aenderungen).toEqual({
      importSource: { loeschen: true },
      sourceUrl: { setzen: 'https://www.example.com/ravioli' },
    });
    // vorher kennt sourceUrl nicht: beim Rückweg wird es wieder gelöscht
    expect(planeRezept(BESTAND.web).vorher).toEqual({ importSource: BESTAND.web.importSource });
  });

  test('vorhandenes sourceUrl bleibt, Token-Link wird nicht übernommen', () => {
    expect(planeRezept(BESTAND.mitLink).aenderungen).toEqual({ importSource: { loeschen: true } });
    expect(planeRezept(BESTAND.token).aenderungen).toEqual({ importSource: { loeschen: true } });
  });

  test('Fehlerstatus auf bestätigtem Rezept: nur die Statusfelder, importOrigin und importAttempts bleiben', () => {
    const plan = planeRezept(BESTAND.brie);
    expect(plan.aenderungen).toEqual({
      importSource: { loeschen: true },
      sourceUrl: { setzen: 'https://www.instagram.com/reel/abc/' },
      importStatus: { loeschen: true },
      importError: { loeschen: true },
    });
    expect(plan.merkmale.importStatus).toBe('error');
  });

  test('Base64-Vorschaubild weg, eines in Storage bleibt', () => {
    expect(planeRezept(BESTAND.donauwelle).aenderungen).toEqual({ imageThumbnail: { loeschen: true } });
    expect(planeRezept(BESTAND.sauber).aktion).toBe('nichts');
  });

  test('unfertiger Import wird übersprungen, ohne Änderungen', () => {
    expect(planeRezept(BESTAND.laeuft)).toEqual(expect.objectContaining({
      aktion: 'ueberspringen',
      grund: 'unfertiger Import (isTemp)',
      aenderungen: {},
    }));
  });

  test('alsUpdate schreibt nur die geplanten Felder, kein updatedAt', () => {
    expect(alsUpdate(planeRezept(BESTAND.web).aenderungen, FieldValue.delete)).toEqual({
      importSource: LOESCHEN,
      sourceUrl: 'https://www.example.com/ravioli',
    });
  });
});

describe('pruefeSicherungsPfad', () => {
  test('lehnt jeden Pfad im Repo ab, auch das Repo selbst', () => {
    expect(() => pruefeSicherungsPfad(path.join(REPO_ROOT, 'sicherung.json'), REPO_ROOT)).toThrow('nicht im Repo');
    expect(() => pruefeSicherungsPfad(path.join(REPO_ROOT, 'scripts', 'x.json'), REPO_ROOT)).toThrow('nicht im Repo');
    expect(() => pruefeSicherungsPfad(REPO_ROOT, REPO_ROOT)).toThrow('nicht im Repo');
  });

  test('erlaubt Pfade außerhalb, auch mit ähnlichem Namen', () => {
    expect(pruefeSicherungsPfad(`${REPO_ROOT}-sicherungen/a.json`, REPO_ROOT)).toBe(`${REPO_ROOT}-sicherungen/a.json`);
    expect(pruefeSicherungsPfad(path.join(tmp, 'a.json'), REPO_ROOT)).toBe(path.join(tmp, 'a.json'));
  });
});

describe('leseArgumente', () => {
  test('Dry-Run ist Standard, das Projekt muss genannt sein', () => {
    expect(leseArgumente(['--projekt', 'broubook'])).toEqual(args());
    expect(() => leseArgumente([])).toThrow('--projekt');
    expect(() => leseArgumente(['--projekt', 'broubook', '--schreiben'])).toThrow('Unbekanntes Argument');
  });
});

describe('Sicherung als JSON', () => {
  test('Zeitstempel und Referenzen gehen hin und zurück', () => {
    const zeit = { toDate: () => new Date('2026-12-16T10:00:00.000Z'), toMillis: () => 0 };
    const text = JSON.stringify({ a: zeit, b: { path: 'users/u1', firestore: {} }, c: 'x' }, sicherungsReplacer);
    expect(JSON.parse(text)).toEqual({ a: { __zeitstempel: '2026-12-16T10:00:00.000Z' }, b: { __referenz: 'users/u1' }, c: 'x' });
    const db = { doc: (pfad) => ({ pfad }) };
    expect(JSON.parse(text, sicherungsReviver(Timestamp, db))).toEqual({
      a: { zeitstempel: '2026-12-16T10:00:00.000Z' },
      b: { pfad: 'users/u1' },
      c: 'x',
    });
  });
});

describe('migriere', () => {
  test('Dry-Run schreibt nichts und legt keine Sicherung an, listet geändert und übersprungen', async () => {
    const db = fakeDb(BESTAND);

    const ok = await migriere(db, FieldValue, args({ sicherung: path.join(tmp, 's.json') }));

    expect(ok).toBe(true);
    expect(db.writes).toEqual([]);
    expect(fs.existsSync(path.join(tmp, 's.json'))).toBe(false);
    expect(alleZeilen()).toEqual(expect.arrayContaining([
      'Rezepte gelesen: 8',
      'Bestätigte Rezepte mit importSource: 5 (photo 1, web 4)',
      'sourceUrl nachtragen: 2',
      'Importstatus entfernen: 1',
      'Base64-Vorschaubild entfernen: 1',
      'Unfertige Importe (übersprungen): 1',
    ]));
    expect(zeilen('[ändern]')).toHaveLength(6);
    expect(zeilen('[übersprungen]')).toEqual(['[übersprungen] „Import läuft“ (laeuft): unfertiger Import (isTemp)']);
  });

  test('--nur schreibt genau ein Rezept, mit Sicherung vorher', async () => {
    const db = fakeDb(BESTAND);
    const datei = path.join(tmp, 'eins.json');

    await migriere(db, FieldValue, args({ apply: true, nur: 'web', sicherung: datei }));

    expect(db.writes).toEqual([{ id: 'web', update: { importSource: LOESCHEN, sourceUrl: 'https://www.example.com/ravioli' } }]);
    const sicherung = JSON.parse(fs.readFileSync(datei, 'utf8'));
    expect(sicherung.rezepte.map((r) => r.id)).toEqual(['web']);
    expect(sicherung.rezepte[0].dokument).toEqual(BESTAND.web);
    expect(fs.statSync(datei).mode & 0o777).toBe(0o600);
  });

  test('Schreiblauf ändert nur die nötigen Felder, updatedAt bleibt; zweiter Lauf findet nichts', async () => {
    const db = fakeDb(BESTAND);

    const ok = await migriere(db, FieldValue, args({ apply: true, sicherung: path.join(tmp, 'alle.json') }));

    expect(ok).toBe(true);
    expect(db.writes.map((w) => w.id).sort()).toEqual(['brie', 'donauwelle', 'foto', 'mitLink', 'token', 'web']);
    expect(db.daten('foto')).toEqual({ title: 'Kirschtomaten', image: BESTAND.foto.image, updatedAt: 'alt' });
    expect(db.daten('brie')).toEqual({
      title: 'Brie',
      shareId: 's1',
      importAttempts: 2,
      importOrigin: 'shortcut',
      sourceUrl: 'https://www.instagram.com/reel/abc/',
    });
    expect(db.daten('laeuft')).toEqual(BESTAND.laeuft);
    expect(db.daten('sauber')).toEqual(BESTAND.sauber);
    expect(zeilen('[geändert]')).toHaveLength(6);

    db.writes.length = 0;
    ausgabe.length = 0;
    await migriere(db, FieldValue, args({ apply: true, sicherung: path.join(tmp, 'zweiter.json') }));
    expect(db.writes).toEqual([]);
    expect(alleZeilen()).toContain('Nichts zu ändern.');
    expect(fs.existsSync(path.join(tmp, 'zweiter.json'))).toBe(false);
  });

  test('überschreibt keine vorhandene Sicherung und lehnt eine im Repo ab', async () => {
    const vorhanden = path.join(tmp, 'vorhanden.json');
    fs.writeFileSync(vorhanden, 'alt');
    const db = fakeDb(BESTAND);

    await expect(migriere(db, FieldValue, args({ apply: true, sicherung: vorhanden }))).rejects.toThrow('EEXIST');
    await expect(migriere(db, FieldValue, args({ apply: true, sicherung: path.join(REPO_ROOT, 'sicherung.json') })))
      .rejects.toThrow('nicht im Repo');
    expect(db.writes).toEqual([]);
    expect(fs.readFileSync(vorhanden, 'utf8')).toBe('alt');
  });

  test('ein seit dem Lesen geändertes Rezept wird nicht überschrieben, sondern als Fehler gelistet', async () => {
    // Zwischen Lesen und Schreiben ändert jemand das Rezept „foto“.
    const db = fakeDb(BESTAND, {
      nachDemLesen: (id, store) => {
        if (id === 'foto') store.get('foto').version += 1;
      },
    });

    const ok = await migriere(db, FieldValue, args({ apply: true, sicherung: path.join(tmp, 'f.json') }));

    expect(ok).toBe(false);
    expect(zeilen('[fehler]')).toEqual(['[fehler]       „Kirschtomaten“ (foto): FAILED_PRECONDITION']);
    expect(db.daten('foto').importSource).toEqual(FOTO);
  });
});

describe('Rückweg aus der Sicherung', () => {
  test('stellt die geänderten Felder wieder her, ein neuer Lauf findet sie wieder', async () => {
    const db = fakeDb(BESTAND);
    const datei = path.join(tmp, 'rueck.json');
    await migriere(db, FieldValue, args({ apply: true, sicherung: datei }));

    const ok = await stelleWiederHer(db, FieldValue, Timestamp, args({ apply: true, wiederherstellen: datei }));

    expect(ok).toBe(true);
    Object.keys(BESTAND).forEach((id) => expect(db.daten(id)).toEqual(BESTAND[id]));
  });

  test('Dry-Run schreibt nichts; ein inzwischen geändertes Feld bleibt, mit Hinweis', async () => {
    const db = fakeDb(BESTAND);
    const datei = path.join(tmp, 'konflikt.json');
    await migriere(db, FieldValue, args({ apply: true, nur: 'web', sicherung: datei }));
    db.daten('web').sourceUrl = 'https://von-hand.example.com';
    db.writes.length = 0;

    await stelleWiederHer(db, FieldValue, Timestamp, args({ wiederherstellen: datei }));
    expect(db.writes).toEqual([]);

    await stelleWiederHer(db, FieldValue, Timestamp, args({ apply: true, wiederherstellen: datei }));
    expect(db.daten('web')).toEqual({ ...BESTAND.web, sourceUrl: 'https://von-hand.example.com' });
    expect(zeilen('[übersprungen]')).toContain('[übersprungen] „Steinpilzravioli“ (web): sourceUrl seit der Migration geändert');
  });

  test('Sicherung aus einem anderen Projekt wird abgelehnt', async () => {
    const datei = path.join(tmp, 'anders.json');
    fs.writeFileSync(datei, JSON.stringify({ projekt: 'broubook-test', rezepte: [] }));

    await expect(stelleWiederHer(fakeDb({}), FieldValue, Timestamp, args({ wiederherstellen: datei })))
      .rejects.toThrow('broubook-test');
  });

  test('planeWiederherstellung: gelöschtes Rezept ist ein Konflikt', () => {
    expect(planeWiederherstellung({ aenderungen: { importSource: { loeschen: true } }, vorher: {} }, undefined))
      .toEqual({ aenderungen: {}, konflikte: ['Rezept gibt es nicht mehr'] });
  });
});
