/**
 * authorName entfernen (scripts/migrateAutorName.js, Tech-Check S39): Rezepte verlieren
 * das Textfeld mit dem Namen des Autors, sonst nichts. Dry-Run ist Standard, vor dem
 * Schreiben gibt es eine Sicherung außerhalb des Repos, die Ausgabe nennt keine Namen,
 * ein zweiter Lauf ändert nichts.
 */
import fs from 'fs';
import os from 'os';
import path from 'path';

const {
  planeRezept,
  planeWiederherstellung,
  leseArgumente,
  migriere,
  stelleWiederHer,
} = require('../scripts/migrateAutorName');

const REPO_ROOT = path.resolve(__dirname, '..');
const LOESCHEN = '__geloescht__';
const FieldValue = { delete: () => LOESCHEN };
const Timestamp = { fromDate: (datum) => ({ zeitstempel: datum.toISOString() }) };
const kopie = (wert) => JSON.parse(JSON.stringify(wert));

// Firestore im Speicher wie in migrateImportQuelle.test.js: updateTime ist eine Versionsnummer,
// update prüft sie wie lastUpdateTime. nachDemLesen(id, store) stellt eine gleichzeitige Änderung nach.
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
  gruenkohl: { title: 'Grünkohl', authorId: 'u1', authorName: 'Erika Beispiel', updatedAt: 'alt' },
  brokkoli: { title: 'Babybrokkoli', authorId: 'u1', authorName: 'Erika Beispiel' },
  pizza: { title: 'Pizza Bianca', authorId: 'u2', authorName: 'Max Mustermann', shareId: 's1' },
  leer: { title: 'Ohne Namen', authorId: 'u2', authorName: '' },
  sauber: { title: 'Dal', authorId: 'u1' },
};

let ausgabe;
let tmp;
beforeEach(() => {
  ausgabe = [];
  jest.spyOn(console, 'log').mockImplementation((...teile) => ausgabe.push(teile.join(' ')));
  tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'autorname-'));
});
afterEach(() => {
  fs.rmSync(tmp, { recursive: true, force: true });
  jest.restoreAllMocks();
});
const alleZeilen = () => ausgabe.join('\n').split('\n').map((z) => z.trim());
const zeilen = (praefix) => alleZeilen().filter((z) => z.startsWith(praefix));
const args = (weitere = {}) => ({ apply: false, projekt: 'broubook', nur: '', sicherung: '', wiederherstellen: '', ...weitere });

describe('planeRezept', () => {
  test('Rezept mit Namen: authorName weg', () => {
    expect(planeRezept(BESTAND.gruenkohl)).toEqual({ aktion: 'aendern', vorher: { authorName: 'Erika Beispiel' }, mitName: true });
  });

  test('leeres authorName wird auch entfernt, zählt aber nicht als Name', () => {
    expect(planeRezept(BESTAND.leer)).toEqual({ aktion: 'aendern', vorher: { authorName: '' }, mitName: false });
  });

  test('Rezept ohne das Feld bleibt', () => {
    expect(planeRezept(BESTAND.sauber).aktion).toBe('nichts');
    expect(planeRezept(undefined).aktion).toBe('nichts');
  });
});

describe('leseArgumente', () => {
  test('Dry-Run ist Standard, das Projekt muss genannt sein', () => {
    expect(leseArgumente(['--projekt', 'broubook'])).toEqual(args());
    expect(() => leseArgumente([])).toThrow('--projekt');
    expect(() => leseArgumente(['--projekt', 'broubook', '--schreiben'])).toThrow('Unbekanntes Argument');
  });
});

describe('migriere', () => {
  test('Dry-Run schreibt nichts, legt keine Sicherung an und nennt keine Namen', async () => {
    const db = fakeDb(BESTAND);

    const ok = await migriere(db, FieldValue, args({ sicherung: path.join(tmp, 's.json') }));

    expect(ok).toBe(true);
    expect(db.writes).toEqual([]);
    expect(fs.existsSync(path.join(tmp, 's.json'))).toBe(false);
    expect(alleZeilen()).toEqual(expect.arrayContaining([
      'Rezepte gelesen: 5',
      'Rezepte mit authorName: 4 (mit Namen 3, leer 1)',
      'Verschiedene Namen: 2',
    ]));
    expect(zeilen('[ändern]')).toHaveLength(4);
    const text = ausgabe.join('\n');
    expect(text).not.toContain('Erika');
    expect(text).not.toContain('Mustermann');
  });

  test('--nur schreibt genau ein Rezept, mit Sicherung vorher (Datei 600)', async () => {
    const db = fakeDb(BESTAND);
    const datei = path.join(tmp, 'eins.json');

    await migriere(db, FieldValue, args({ apply: true, nur: 'pizza', sicherung: datei }));

    expect(db.writes).toEqual([{ id: 'pizza', update: { authorName: LOESCHEN } }]);
    const sicherung = JSON.parse(fs.readFileSync(datei, 'utf8'));
    expect(sicherung.rezepte).toEqual([{ id: 'pizza', titel: '„Pizza Bianca“ (pizza)', vorher: { authorName: 'Max Mustermann' } }]);
    expect(fs.statSync(datei).mode & 0o777).toBe(0o600);
  });

  test('Schreiblauf entfernt nur authorName, updatedAt bleibt; zweiter Lauf findet nichts', async () => {
    const db = fakeDb(BESTAND);

    const ok = await migriere(db, FieldValue, args({ apply: true, sicherung: path.join(tmp, 'alle.json') }));

    expect(ok).toBe(true);
    expect(db.writes.map((w) => w.id).sort()).toEqual(['brokkoli', 'gruenkohl', 'leer', 'pizza']);
    expect(db.daten('gruenkohl')).toEqual({ title: 'Grünkohl', authorId: 'u1', updatedAt: 'alt' });
    expect(db.daten('pizza')).toEqual({ title: 'Pizza Bianca', authorId: 'u2', shareId: 's1' });
    expect(db.daten('sauber')).toEqual(BESTAND.sauber);

    db.writes.length = 0;
    ausgabe.length = 0;
    await migriere(db, FieldValue, args({ apply: true, sicherung: path.join(tmp, 'zweiter.json') }));
    expect(db.writes).toEqual([]);
    expect(alleZeilen()).toContain('Nichts zu ändern.');
    expect(fs.existsSync(path.join(tmp, 'zweiter.json'))).toBe(false);
  });

  test('lehnt eine Sicherung im Repo ab und überschreibt keine vorhandene', async () => {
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
    const db = fakeDb(BESTAND, {
      nachDemLesen: (id, store) => {
        if (id === 'gruenkohl') store.get('gruenkohl').version += 1;
      },
    });

    const ok = await migriere(db, FieldValue, args({ apply: true, sicherung: path.join(tmp, 'f.json') }));

    expect(ok).toBe(false);
    expect(zeilen('[fehler]')).toEqual(['[fehler]       „Grünkohl“ (gruenkohl): FAILED_PRECONDITION']);
    expect(db.daten('gruenkohl').authorName).toBe('Erika Beispiel');
  });
});

describe('Rückweg aus der Sicherung', () => {
  test('stellt authorName wieder her', async () => {
    const db = fakeDb(BESTAND);
    const datei = path.join(tmp, 'rueck.json');
    await migriere(db, FieldValue, args({ apply: true, sicherung: datei }));

    const ok = await stelleWiederHer(db, Timestamp, args({ apply: true, wiederherstellen: datei }));

    expect(ok).toBe(true);
    Object.keys(BESTAND).forEach((id) => expect(db.daten(id)).toEqual(BESTAND[id]));
  });

  test('Dry-Run schreibt nichts; ein inzwischen wieder gesetztes Feld bleibt, mit Hinweis', async () => {
    const db = fakeDb(BESTAND);
    const datei = path.join(tmp, 'konflikt.json');
    await migriere(db, FieldValue, args({ apply: true, nur: 'pizza', sicherung: datei }));
    db.daten('pizza').authorName = 'Neu';
    db.writes.length = 0;

    await stelleWiederHer(db, Timestamp, args({ wiederherstellen: datei }));
    expect(db.writes).toEqual([]);
    expect(zeilen('[übersprungen]')).toContain('[übersprungen] „Pizza Bianca“ (pizza): authorName seit der Migration wieder gesetzt');
  });

  test('Sicherung aus einem anderen Projekt wird abgelehnt', async () => {
    const datei = path.join(tmp, 'anders.json');
    fs.writeFileSync(datei, JSON.stringify({ projekt: 'broubook-test', rezepte: [] }));

    await expect(stelleWiederHer(fakeDb({}), Timestamp, args({ wiederherstellen: datei })))
      .rejects.toThrow('broubook-test');
  });

  test('planeWiederherstellung: gelöschtes Rezept ist ein Konflikt', () => {
    expect(planeWiederherstellung({ vorher: { authorName: 'x' } }, undefined))
      .toEqual({ setzen: null, konflikt: 'Rezept gibt es nicht mehr' });
  });
});
