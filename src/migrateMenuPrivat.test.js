/**
 * privat in Menüs nachtragen (scripts/migrateMenuPrivat.js, Tech-Check S38): Was die App bisher
 * als öffentlich zeigte (!menu.privat), wird privat: false, sonst nichts. Dry-Run ist Standard,
 * vor dem Schreiben gibt es eine Sicherung außerhalb des Repos, ein zweiter Lauf ändert nichts.
 */
import fs from 'fs';
import os from 'os';
import path from 'path';

const {
  planeMenue,
  planeWiederherstellung,
  leseArgumente,
  migriere,
  stelleWiederHer,
} = require('../scripts/migrateMenuPrivat');

const REPO_ROOT = path.resolve(__dirname, '..');
const LOESCHEN = '__geloescht__';
const FieldValue = { delete: () => LOESCHEN };
const Timestamp = { fromDate: (datum) => ({ zeitstempel: datum.toISOString() }) };
const kopie = (wert) => JSON.parse(JSON.stringify(wert));

// Firestore im Speicher wie in migrateImportQuelle.test.js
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

const BESTAND = {
  ohneFeld: { name: 'Sommerfest', authorId: 'u1', updatedAt: 'alt' },
  nullWert: { name: 'Grillabend', authorId: 'u1', privat: null },
  leer: { name: 'Brunch', authorId: 'u2', privat: '' },
  text: { name: 'Jahrestag', authorId: 'u2', privat: 'ja' },
  oeffentlich: { name: 'Weihnachten', authorId: 'u1', privat: false },
  privat: { name: 'Geburtstag', authorId: 'u2', privat: true },
};

let ausgabe;
let tmp;
beforeEach(() => {
  ausgabe = [];
  jest.spyOn(console, 'log').mockImplementation((...teile) => ausgabe.push(teile.join(' ')));
  tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'menue-privat-'));
});
afterEach(() => {
  fs.rmSync(tmp, { recursive: true, force: true });
  jest.restoreAllMocks();
});
const alleZeilen = () => ausgabe.join('\n').split('\n').map((z) => z.trim());
const zeilen = (praefix) => alleZeilen().filter((z) => z.startsWith(praefix));
const args = (weitere = {}) => ({ apply: false, projekt: 'broubook', nur: '', sicherung: '', wiederherstellen: '', ...weitere });

describe('planeMenue: schreibt, was die App bisher angenommen hat (!menu.privat = öffentlich)', () => {
  test('fehlend, null oder leer wird öffentlich', () => {
    expect(planeMenue(BESTAND.ohneFeld)).toEqual({ aktion: 'aendern', setzen: false, vorher: {} });
    expect(planeMenue(BESTAND.nullWert)).toEqual({ aktion: 'aendern', setzen: false, vorher: { privat: null } });
    expect(planeMenue(BESTAND.leer)).toEqual({ aktion: 'aendern', setzen: false, vorher: { privat: '' } });
  });

  test('ein anderer gefüllter Wert wird privat', () => {
    expect(planeMenue(BESTAND.text)).toEqual({ aktion: 'aendern', setzen: true, vorher: { privat: 'ja' } });
  });

  test('true und false bleiben', () => {
    expect(planeMenue(BESTAND.oeffentlich).aktion).toBe('nichts');
    expect(planeMenue(BESTAND.privat).aktion).toBe('nichts');
  });
});

describe('leseArgumente', () => {
  test('Dry-Run ist Standard, das Projekt muss genannt sein', () => {
    expect(leseArgumente(['--projekt', 'broubook'])).toEqual(args());
    expect(() => leseArgumente([])).toThrow('--projekt');
  });
});

describe('migriere', () => {
  test('Dry-Run schreibt nichts und legt keine Sicherung an', async () => {
    const db = fakeDb(BESTAND);

    const ok = await migriere(db, args({ sicherung: path.join(tmp, 's.json') }));

    expect(ok).toBe(true);
    expect(db.writes).toEqual([]);
    expect(fs.existsSync(path.join(tmp, 's.json'))).toBe(false);
    expect(alleZeilen()).toEqual(expect.arrayContaining(['Menüs gelesen: 6', 'privat nachtragen: 4 (öffentlich 3, privat 1)']));
    expect(zeilen('[ändern]')).toContain('[ändern]       „Sommerfest“ (ohneFeld): privat = false (fehlte)');
  });

  test('Schreiblauf ändert nur privat, updatedAt bleibt; zweiter Lauf findet nichts', async () => {
    const db = fakeDb(BESTAND);

    const ok = await migriere(db, args({ apply: true, sicherung: path.join(tmp, 'alle.json') }));

    expect(ok).toBe(true);
    expect(db.writes.map((w) => w.id).sort()).toEqual(['leer', 'nullWert', 'ohneFeld', 'text']);
    expect(db.daten('ohneFeld')).toEqual({ ...BESTAND.ohneFeld, privat: false });
    expect(db.daten('text').privat).toBe(true);
    expect(db.daten('privat')).toEqual(BESTAND.privat);
    expect(fs.statSync(path.join(tmp, 'alle.json')).mode & 0o777).toBe(0o600);

    db.writes.length = 0;
    ausgabe.length = 0;
    await migriere(db, args({ apply: true, sicherung: path.join(tmp, 'zweiter.json') }));
    expect(db.writes).toEqual([]);
    expect(alleZeilen()).toContain('Nichts zu ändern.');
  });

  test('lehnt eine Sicherung im Repo ab', async () => {
    const db = fakeDb(BESTAND);
    await expect(migriere(db, args({ apply: true, sicherung: path.join(REPO_ROOT, 'sicherung.json') })))
      .rejects.toThrow('nicht im Repo');
    expect(db.writes).toEqual([]);
  });

  test('ein seit dem Lesen geändertes Menü wird nicht überschrieben', async () => {
    const db = fakeDb(BESTAND, {
      nachDemLesen: (id, store) => {
        if (id === 'ohneFeld') store.get('ohneFeld').version += 1;
      },
    });

    const ok = await migriere(db, args({ apply: true, sicherung: path.join(tmp, 'f.json') }));

    expect(ok).toBe(false);
    expect(zeilen('[fehler]')).toEqual(['[fehler]       „Sommerfest“ (ohneFeld): FAILED_PRECONDITION']);
    expect(db.daten('ohneFeld')).not.toHaveProperty('privat');
  });
});

describe('Rückweg aus der Sicherung', () => {
  test('stellt den alten Zustand her, auch ein fehlendes Feld', async () => {
    const db = fakeDb(BESTAND);
    const datei = path.join(tmp, 'rueck.json');
    await migriere(db, args({ apply: true, sicherung: datei }));

    const ok = await stelleWiederHer(db, FieldValue, Timestamp, args({ apply: true, wiederherstellen: datei }));

    expect(ok).toBe(true);
    Object.keys(BESTAND).forEach((id) => expect(db.daten(id)).toEqual(BESTAND[id]));
  });

  test('ein seitdem veröffentlichtes oder privat gestelltes Menü bleibt', () => {
    expect(planeWiederherstellung({ setzen: false, vorher: {} }, { privat: true }, FieldValue.delete))
      .toEqual({ update: null, konflikt: 'privat seit der Migration geändert' });
    expect(planeWiederherstellung({ setzen: false, vorher: {} }, undefined, FieldValue.delete))
      .toEqual({ update: null, konflikt: 'Menü gibt es nicht mehr' });
  });
});
