/**
 * Migration B (scripts/migrateKategoriebilder.js): entfernt gespeicherte Kategoriebilder aus image und images, nur
 * bei exakter Übereinstimmung mit categoryImages; eigene Fotos und Base64 ohne Treffer bleiben. Das Vorschaubild zum
 * Teilen fällt mit dem alten Hauptbild weg, seine Datei nur, wenn sie allein diesem Rezept gehört. Probelauf ist
 * Standard, geschrieben wird nur ohne veraltete Titelübersetzung, mit Sicherung und Rückweg. Gelesen wird in kleinen
 * Antworten über eine Verbindung, die sich erneuert, mit Zwischenstand je Rezept. Alle Titel, IDs und Bilder hier sind
 * erfunden.
 */
import fs from 'fs';
import os from 'os';
import path from 'path';
import { spawnSync } from 'child_process';

const {
  KLEINE_FELDER,
  BILD_FELDER,
  kategorieBildIndex,
  planeRezept,
  entsprichtZiel,
  storageOrt,
  verweisIndex,
  dateiEntscheidung,
  planeWiederherstellung,
  mitWiederholung,
  Zeitueberschreitung,
  standardSicherungsOrdner,
  leseArgumente,
  migriere,
  stelleWiederHer,
} = require('../scripts/migrateKategoriebilder');

const REPO_ROOT = path.resolve(__dirname, '..');
const LOESCHEN = '__geloescht__';
const kopie = (wert) => (wert === undefined ? undefined : JSON.parse(JSON.stringify(wert)));

const KUCHEN = 'data:image/png;base64,S1VDSEVOLUtBVEVHT1JJRUJJTEQ=';
const SUPPE = 'data:image/png;base64,U1VQUEUtS0FURUdPUklFQklMRA==';
const KATEGORIEN = {
  'kat-dessert': { image: KUCHEN, categories: ['Dessert'], order: 0 },
  'kat-haupt': { image: SUPPE, categories: ['Hauptgericht'], order: 1 },
};
const BUCKET = 'demo-test.appspot.com';
const vorschau = (pfad) => `https://storage.googleapis.com/${BUCKET}/${pfad}`;
const FOTO = `https://firebasestorage.googleapis.com/v0/b/${BUCKET}/o/recipes%2Ffoto.jpg?alt=media&token=t1`;
const FOTO_ZWEI = `https://firebasestorage.googleapis.com/v0/b/${BUCKET}/o/recipes%2Ffoto2.jpg?alt=media&token=t2`;
const EIGENES_BASE64 = 'data:image/jpeg;base64,RUlHRU5FUy1GT1RP';
const uebersetzt = (titel) => ({ quelle: titel, version: 2, en: `${titel} (en)`, fr: `${titel} (fr)` });
const rezept = (titel, felder = {}) => ({ title: titel, titelUebersetzung: uebersetzt(titel), updatedAt: 'vorher', portionen: 4, ...felder });

const BESTAND = {
  'r-kuchen': rezept('Apfelkuchen', {
    image: KUCHEN, images: [{ url: KUCHEN, isDefault: true, thumbnailUrl: null }],
    imageThumbnail: vorschau('thumbnails/r-kuchen_a1.jpg'),
  }),
  'r-suppe': rezept('Linsensuppe', { image: SUPPE }),
  'r-geteilt': rezept('Curry', {
    image: SUPPE, images: [{ url: SUPPE, isDefault: true }], imageThumbnail: vorschau('thumbnails/r-geteilt_b2.jpg'),
  }),
  'r-kopie': rezept('Curry, Kopie', {
    image: FOTO_ZWEI, images: [{ url: FOTO_ZWEI, isDefault: true }], imageThumbnail: vorschau('thumbnails/r-geteilt_b2.jpg'),
  }),
  'r-fremd': rezept('Gulasch', { image: SUPPE, imageThumbnail: vorschau('thumbnails/r-anderes_c3.jpg') }),
  'r-gemischt': rezept('Tarte', {
    image: KUCHEN,
    images: [{ url: KUCHEN, isDefault: true }, { url: FOTO, isDefault: false, thumbnailUrl: 'https://example.com/t.jpg' }],
    imageThumbnail: vorschau('thumbnails/r-gemischt_d4.jpg'),
  }),
  'r-foto': rezept('Brot', { image: FOTO, images: [{ url: FOTO, isDefault: true }], imageThumbnail: vorschau('thumbnails/r-foto_e5.jpg') }),
  'r-base64': rezept('Foto-Import', { image: EIGENES_BASE64, images: [{ url: EIGENES_BASE64, isDefault: true }] }),
  'r-fast': rezept('Fast gleich', { image: `${KUCHEN}x` }),
  'r-beides': rezept('Kategoriebild und Base64', {
    image: KUCHEN, images: [{ url: KUCHEN, isDefault: true }, { url: EIGENES_BASE64, isDefault: false }],
  }),
  'r-temp': rezept('Unfertiger Import', { isTemp: true, image: KUCHEN }),
  'r-leer': rezept('Ohne Bild'),
};
const DATEIEN = {
  [`${BUCKET}/thumbnails/r-kuchen_a1.jpg`]: { inhalt: 'JPEG-KUCHEN', metadata: { firebaseStorageDownloadTokens: 'tok' } },
  [`${BUCKET}/thumbnails/r-geteilt_b2.jpg`]: { inhalt: 'JPEG-GETEILT' },
  [`${BUCKET}/thumbnails/r-anderes_c3.jpg`]: { inhalt: 'JPEG-ANDERES' },
  [`${BUCKET}/thumbnails/r-gemischt_d4.jpg`]: { inhalt: 'JPEG-GEMISCHT' },
  [`${BUCKET}/thumbnails/r-foto_e5.jpg`]: { inhalt: 'JPEG-FOTO' },
};

// Firestore im Speicher mit mehreren Clients (neuerClient), die sich die Daten teilen. updateTime ist eine
// Versionsnummer, update prüft sie wie lastUpdateTime. Abfragen und getAll beachten select bzw. die Feldmaske und werden
// mit der Client-Nummer mitgeschrieben. stoerung(art, id, nr, client) kann einen Aufruf hängen lassen ('haengen'),
// nach dem Schreiben hängen lassen ('haengenNachSchreiben') oder scheitern lassen (Error).
function fakeDb(rezepte, kategorien, { stoerung = () => null } = {}) {
  const sammlungen = {
    recipes: new Map(Object.entries(rezepte).map(([id, daten]) => [id, { daten: kopie(daten), version: 1 }])),
    categoryImages: new Map(Object.entries(kategorien).map(([id, daten]) => [id, { daten: kopie(daten), version: 1 }])),
  };
  const zaehler = {};
  const protokoll = { abfragen: [], getAll: [], writes: [], clients: 0, geschlossen: [] };
  const nie = () => new Promise(() => {});
  const pruefeStoerung = (art, id, client) => {
    const schluessel = `${art}:${id}`;
    zaehler[schluessel] = (zaehler[schluessel] || 0) + 1;
    return stoerung(art, id, zaehler[schluessel], client);
  };
  const nurFelder = (daten, felder) => (felder ? Object.fromEntries(Object.entries(daten).filter(([f]) => felder.includes(f))) : daten);
  const client = (nr) => {
    const ref = (sammlung, id) => ({
      id,
      sammlung,
      update: async (update, vorbedingung) => {
        const s = pruefeStoerung('update', id, nr);
        if (s === 'haengen') return nie();
        if (s instanceof Error) throw s;
        const aktuell = sammlungen[sammlung].get(id);
        if (!aktuell) throw Object.assign(new Error('NOT_FOUND'), { code: 5 });
        if (!vorbedingung || vorbedingung.lastUpdateTime !== aktuell.version) {
          throw Object.assign(new Error('FAILED_PRECONDITION'), { code: 9 });
        }
        protokoll.writes.push({ id, update: kopie(update), client: nr });
        Object.entries(update).forEach(([feld, wert]) => {
          if (wert === LOESCHEN) delete aktuell.daten[feld];
          else aktuell.daten[feld] = kopie(wert);
        });
        aktuell.version += 1;
        if (s === 'haengenNachSchreiben') return nie();
        return undefined;
      },
    });
    const abfrage = (sammlung, zustand) => ({
      orderBy: () => abfrage(sammlung, zustand),
      select: (...felder) => abfrage(sammlung, { ...zustand, felder }),
      limit: (n) => abfrage(sammlung, { ...zustand, limit: n }),
      startAfter: (id) => abfrage(sammlung, { ...zustand, nach: id }),
      get: async () => {
        protokoll.abfragen.push({ sammlung, felder: zustand.felder, nach: zustand.nach || null, client: nr });
        const ids = [...sammlungen[sammlung].keys()].sort().filter((id) => !zustand.nach || id > zustand.nach);
        const seite = zustand.limit ? ids.slice(0, zustand.limit) : ids;
        return {
          docs: seite.map((id) => ({
            id,
            updateTime: sammlungen[sammlung].get(id).version,
            data: () => kopie(nurFelder(sammlungen[sammlung].get(id).daten, zustand.felder)),
          })),
        };
      },
    });
    return {
      collection: (name) => ({ doc: (id) => ref(name, id), ...abfrage(name, {}) }),
      getAll: async (...argumente) => {
        const optionen = argumente.pop();
        const s = pruefeStoerung('getAll', argumente[0].id, nr);
        if (s === 'haengen') return nie();
        if (s instanceof Error) throw s;
        protokoll.getAll.push({ ids: argumente.map((r) => r.id), fieldMask: optionen && optionen.fieldMask, client: nr });
        return argumente.map((r) => {
          const eintrag = sammlungen[r.sammlung].get(r.id);
          return {
            id: r.id,
            exists: Boolean(eintrag),
            updateTime: eintrag && eintrag.version,
            data: () => eintrag && kopie(nurFelder(eintrag.daten, optionen.fieldMask)),
          };
        });
      },
    };
  };
  return {
    protokoll,
    daten: (id) => sammlungen.recipes.get(id) && sammlungen.recipes.get(id).daten,
    setze: (id, daten) => {
      const eintrag = sammlungen.recipes.get(id);
      eintrag.daten = kopie(daten);
      eintrag.version += 1;
    },
    neuerClient: () => {
      protokoll.clients += 1;
      const nr = protokoll.clients;
      return {
        db: client(nr),
        schliesse: async () => {
          protokoll.geschlossen.push(nr);
        },
      };
    },
  };
}

function fakeStorage(dateien, { loeschFehler = () => null } = {}) {
  const store = new Map(Object.entries(dateien).map(([k, v]) => [k, {
    inhalt: Buffer.from(v.inhalt), contentType: 'image/jpeg', cacheControl: 'public, max-age=31536000',
    metadata: v.metadata || null, oeffentlich: true,
  }]));
  const geloescht = [];
  const nichtDa = () => Object.assign(new Error('No such object'), { code: 404 });
  return {
    store,
    geloescht,
    bucket: (bucket) => ({
      file: (pfad) => {
        const k = `${bucket}/${pfad}`;
        return {
          download: async () => {
            if (!store.has(k)) throw nichtDa();
            return [Buffer.from(store.get(k).inhalt)];
          },
          getMetadata: async () => [{ contentType: store.get(k).contentType, cacheControl: store.get(k).cacheControl, metadata: store.get(k).metadata }],
          isPublic: async () => [store.get(k).oeffentlich],
          delete: async () => {
            const fehler = loeschFehler(k);
            if (fehler) throw fehler;
            if (!store.has(k)) throw nichtDa();
            store.delete(k);
            geloescht.push(k);
          },
          exists: async () => [store.has(k)],
          save: async (inhalt, { metadata }) => {
            store.set(k, { inhalt: Buffer.from(inhalt), contentType: metadata.contentType, cacheControl: metadata.cacheControl, metadata: metadata.metadata || null, oeffentlich: false });
          },
          makePublic: async () => {
            store.get(k).oeffentlich = true;
          },
        };
      },
    }),
  };
}

let ausgabe;
let tmp;
beforeEach(() => {
  ausgabe = [];
  tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'migration-b-'));
});
afterEach(() => {
  fs.rmSync(tmp, { recursive: true, force: true });
});
const text = () => ausgabe.join('\n');
const zeile = (anfang) => ausgabe.join('\n').split('\n').map((z) => z.trim()).find((z) => z.startsWith(anfang));
const umgebung = (weitere = {}) => ({
  zeitlimitMs: 1000, versuche: 4, pauseMs: 1, erneuernAlle: 20, schlafe: async () => {}, log: (...t) => ausgabe.push(t.join(' ')),
  jetzt: () => new Date('2026-12-21T08:00:00Z'), repoRoot: REPO_ROOT, ...weitere,
});
const args = (weitere = {}) => ({
  apply: false, projekt: 'testprojekt', nur: '', sicherung: path.join(tmp, 'sicherung'), fortsetzen: '', wiederherstellen: '',
  zwischenstand: path.join(tmp, 'zwischenstand.jsonl'), neu: false, zeitlimit: 30, ...weitere,
});
const zugriffe = (db, storage) => ({
  neuerClient: db.neuerClient, storage, FieldValue: { delete: () => LOESCHEN }, FieldPath: { documentId: () => '__name__' }, Timestamp: { fromDate: (d) => d },
});
const INDEX = kategorieBildIndex(Object.entries(KATEGORIEN).map(([id, k]) => ({ id, ...k })));
const zeilenVon = (datei) => fs.readFileSync(datei, 'utf8').trim().split('\n').map((z) => JSON.parse(z));
const PERMISSION_DENIED = () => Object.assign(new Error('PERMISSION_DENIED'), { code: 7 });
// Einzeln gelesene Rezepte (mit den Bildfeldern), in Reihenfolge
const rezeptLesungen = (db) => db.protokoll.getAll.filter((g) => g.fieldMask.join() === BILD_FELDER.join());

describe('planeRezept', () => {
  test('nur Kategoriebild in image und images: beides leer, Vorschaubild weg', () => {
    const plan = planeRezept(BESTAND['r-kuchen'], INDEX);
    expect(plan.aktion).toBe('aendern');
    expect(plan.aenderungen).toEqual({ image: { setzen: '' }, images: { setzen: [] }, imageThumbnail: { loeschen: true } });
    expect(plan.vorher).toEqual({
      image: KUCHEN, images: BESTAND['r-kuchen'].images, imageThumbnail: BESTAND['r-kuchen'].imageThumbnail,
    });
    expect(plan.merkmale).toEqual(expect.objectContaining({ kategoriebild: true, kategorien: ['Dessert'], eigenesFoto: false }));
  });

  test('nur das alte Feld image: images wird [] wie beim Speichern in der App', () => {
    const plan = planeRezept(BESTAND['r-suppe'], INDEX);
    expect(plan.aenderungen).toEqual({ image: { setzen: '' }, images: { setzen: [] } });
    expect(plan.vorher).toEqual({ image: SUPPE });
  });

  test('eigenes Foto daneben: bleibt, wird Standard und Hauptbild; Vorschaubild weg', () => {
    const plan = planeRezept(BESTAND['r-gemischt'], INDEX);
    expect(plan.aenderungen.images.setzen).toEqual([{ url: FOTO, isDefault: true, thumbnailUrl: 'https://example.com/t.jpg' }]);
    expect(plan.aenderungen.image.setzen).toBe(FOTO);
    expect(plan.aenderungen.imageThumbnail).toEqual({ loeschen: true });
    expect(plan.merkmale.eigenesFoto).toBe(true);
  });

  test('Kategoriebild nur in images, Hauptbild eigen: image und Vorschaubild bleiben', () => {
    const plan = planeRezept({
      image: FOTO, images: [{ url: FOTO, isDefault: true }, { url: SUPPE, isDefault: false }], imageThumbnail: vorschau('thumbnails/x_1.jpg'),
    }, INDEX);
    expect(plan.aenderungen).toEqual({ image: { setzen: FOTO }, images: { setzen: [{ url: FOTO, isDefault: true }] } });
  });

  test('eigene Fotos, ohne Bild und fast gleiche Daten-URLs: nichts; Base64 ohne Treffer wird gemeldet', () => {
    expect(planeRezept(BESTAND['r-foto'], INDEX).aktion).toBe('nichts');
    expect(planeRezept(BESTAND['r-leer'], INDEX)).toEqual(expect.objectContaining({ aktion: 'nichts', merkmale: expect.objectContaining({ ohneBild: true }) }));
    const fast = planeRezept(BESTAND['r-fast'], INDEX);
    expect(fast.aktion).toBe('nichts');
    expect(fast.merkmale.base64OhneTreffer).toEqual([expect.objectContaining({ feld: 'image', typ: 'image/png' })]);
    const eigen = planeRezept(BESTAND['r-base64'], INDEX);
    expect(eigen.aktion).toBe('nichts');
    expect(eigen.merkmale.base64OhneTreffer.map((b) => b.feld)).toEqual(['image', 'images[0].url']);
  });

  test('Kategoriebild neben Base64 ohne Treffer: ganzes Rezept nur melden', () => {
    expect(planeRezept(BESTAND['r-beides'], INDEX)).toEqual(expect.objectContaining({
      aktion: 'melden', grund: 'enthält auch Base64 ohne Treffer in categoryImages', aenderungen: {},
    }));
  });

  test('unfertiger Import und unbekanntes Format bleiben', () => {
    expect(planeRezept(BESTAND['r-temp'], INDEX).aktion).toBe('ueberspringen');
    expect(planeRezept({ image: KUCHEN, images: [KUCHEN] }, INDEX)).toEqual(expect.objectContaining({ aktion: 'melden', grund: 'images in unbekanntem Format' }));
  });

  test('abgeleitete Einträge (kategoriebild: true) gehören nie ins Rezept', () => {
    const plan = planeRezept({ image: '', images: [{ url: 'https://x/irgendwas.png', isDefault: true, kategoriebild: true }] }, INDEX);
    expect(plan.aenderungen).toEqual({ image: { setzen: '' }, images: { setzen: [] } });
  });

  test('entsprichtZiel erkennt, ob das Schreiben angekommen ist', () => {
    const plan = planeRezept(BESTAND['r-kuchen'], INDEX);
    expect(entsprichtZiel({ image: '', images: [] }, plan.aenderungen)).toBe(true);
    expect(entsprichtZiel({ image: '', images: [], imageThumbnail: 'x' }, plan.aenderungen)).toBe(false);
  });
});

// Dieselbe Regel wie beim Speichern in der App (src/utils/rezeptBilder.js)
describe('Gleichlauf mit ohneGespeicherteKategoriebilder', () => {
  const { ohneGespeicherteKategoriebilder } = require('./utils/rezeptBilder');
  const liste = Object.entries(KATEGORIEN).map(([id, k]) => ({ id, ...k }));
  test.each([
    ['nur Kategoriebild', BESTAND['r-kuchen']],
    ['nur image', BESTAND['r-suppe']],
    ['gemischt', BESTAND['r-gemischt']],
    ['Kategoriebild nur in images', { image: FOTO, images: [{ url: FOTO, isDefault: true }, { url: SUPPE, isDefault: false }] }],
    ['Standard fällt weg', { image: KUCHEN, images: [{ url: FOTO, isDefault: false }, { url: KUCHEN, isDefault: true }, { url: FOTO_ZWEI }] }],
    ['altes image eigen, images nur Kategoriebild', { image: FOTO, images: [{ url: SUPPE, isDefault: true }] }],
  ])('%s', (_name, daten) => {
    const app = ohneGespeicherteKategoriebilder({ image: daten.image, images: daten.images }, liste, true);
    const appImage = ((app.bilder.find((b) => b.isDefault) || app.bilder[0] || {}).url || app.bild || '').trim();
    const plan = planeRezept(daten, INDEX);
    expect(plan.aenderungen.images.setzen).toEqual(app.bilder);
    expect(plan.aenderungen.image.setzen).toBe(appImage);
  });
});

describe('Storage-Dateien der Vorschaubilder', () => {
  test('storageOrt liest öffentliche und Firebase-Download-URLs', () => {
    expect(storageOrt(vorschau('thumbnails/r1_x.jpg'))).toEqual({ bucket: BUCKET, pfad: 'thumbnails/r1_x.jpg' });
    expect(storageOrt(FOTO)).toEqual({ bucket: BUCKET, pfad: 'recipes/foto.jpg' });
    expect(storageOrt(KUCHEN)).toBeNull();
    expect(storageOrt('https://example.com/bild.jpg')).toBeNull();
  });

  test('gelöscht wird nur eine Datei, die für dieses Rezept erzeugt wurde und sonst nirgends verwendet wird', () => {
    const verweise = verweisIndex(Object.entries(BESTAND).map(([id, daten]) => ({ id, daten })));
    expect(dateiEntscheidung('r-kuchen', BESTAND['r-kuchen'].imageThumbnail, verweise)).toEqual(expect.objectContaining({ art: 'loeschen' }));
    expect(dateiEntscheidung('r-geteilt', BESTAND['r-geteilt'].imageThumbnail, verweise))
      .toEqual(expect.objectContaining({ art: 'behalten', grund: 'auch verwendet von r-kopie:imageThumbnail' }));
    expect(dateiEntscheidung('r-fremd', BESTAND['r-fremd'].imageThumbnail, verweise))
      .toEqual(expect.objectContaining({ art: 'behalten', grund: 'nicht beim Teilen dieses Rezepts erzeugt (thumbnails/r-anderes_c3.jpg)' }));
    expect(dateiEntscheidung('r-x', 'data:image/jpeg;base64,AAA', verweise)).toEqual({ art: 'keine', grund: 'Base64, keine Datei' });
  });
});

describe('Zeitlimit und Wiederholung', () => {
  test('hängt ein Aufruf, wird er nach dem Zeitlimit wiederholt', async () => {
    let aufrufe = 0;
    const ergebnis = await mitWiederholung('Test', () => {
      aufrufe += 1;
      return aufrufe === 1 ? new Promise(() => {}) : Promise.resolve('da');
    }, umgebung({ zeitlimitMs: 20 }));
    expect(ergebnis).toBe('da');
    expect(aufrufe).toBe(2);
    expect(text()).toContain('Test: keine Antwort nach 0 s – Versuch 2/4');
  });

  test('vorübergehende Fehler werden wiederholt, andere nicht; nach dem letzten Versuch Abbruch', async () => {
    const nichtVerfuegbar = Object.assign(new Error('UNAVAILABLE'), { code: 14 });
    let aufrufe = 0;
    await expect(mitWiederholung('A', async () => {
      aufrufe += 1;
      throw nichtVerfuegbar;
    }, umgebung())).rejects.toBe(nichtVerfuegbar);
    expect(aufrufe).toBe(4);
    aufrufe = 0;
    await expect(mitWiederholung('B', async () => {
      aufrufe += 1;
      throw Object.assign(new Error('PERMISSION_DENIED'), { code: 7 });
    }, umgebung())).rejects.toThrow('PERMISSION_DENIED');
    expect(aufrufe).toBe(1);
    await expect(mitWiederholung('C', () => new Promise(() => {}), umgebung({ zeitlimitMs: 5, versuche: 2 })))
      .rejects.toBeInstanceOf(Zeitueberschreitung);
  });
});

describe('leseArgumente', () => {
  test('Probelauf ist Standard; Fortsetzen nur beim Schreiben', () => {
    expect(leseArgumente(['--projekt', 'p'])).toEqual(expect.objectContaining({ apply: false, zeitlimit: 30 }));
    expect(leseArgumente(['--projekt', 'p', '--apply', '--fortsetzen', '/x', '--zeitlimit', '60']))
      .toEqual(expect.objectContaining({ apply: true, fortsetzen: '/x', zeitlimit: 60 }));
    expect(() => leseArgumente([])).toThrow('--projekt');
    expect(() => leseArgumente(['--projekt', 'p', '--fortsetzen', '/x'])).toThrow('nur zusammen mit --apply');
    expect(() => leseArgumente(['--projekt', 'p', '--zeitlimit', '0'])).toThrow('--zeitlimit');
    expect(() => leseArgumente(['--projekt', 'p', '--gibtsnicht'])).toThrow('Unbekanntes Argument');
    expect(() => leseArgumente(['--projekt', 'p', '--nur', ' , '])).toThrow('--nur braucht');
    expect(leseArgumente(['--projekt', 'p', '--nur', 'a,b', '--neu', '--zwischenstand', '/z.jsonl']))
      .toEqual(expect.objectContaining({ nur: 'a,b', neu: true, zwischenstand: '/z.jsonl' }));
  });

  test('Standardordner der Sicherung liegt außerhalb des Repos', () => {
    expect(standardSicherungsOrdner(new Date('2026-12-21T08:00:00Z')))
      .toBe(path.join(os.homedir(), 'recipebook-sicherungen', 'migration-b-2026-12-21T08-00-00-000Z'));
  });
});

describe('migriere', () => {
  test('Probelauf: liest erst IDs und kleine Felder, dann jedes Rezept einzeln; schreibt nichts', async () => {
    const db = fakeDb(BESTAND, KATEGORIEN);
    const storage = fakeStorage(DATEIEN);
    const ok = await migriere(zugriffe(db, storage), args(), umgebung());

    expect(ok).toBe(true);
    expect(db.protokoll.writes).toEqual([]);
    expect(storage.geloescht).toEqual([]);
    expect(fs.existsSync(path.join(tmp, 'sicherung'))).toBe(false);
    // Kleine Antworten: Liste nur mit kleinen Feldern, Kategoriebilder und Rezepte einzeln mit Feldmaske
    const liste = db.protokoll.abfragen.filter((a) => a.sammlung === 'recipes');
    expect(liste.every((a) => a.felder.join() === KLEINE_FELDER.join())).toBe(true);
    expect(db.protokoll.abfragen.find((a) => a.sammlung === 'categoryImages').felder).toEqual([]);
    expect(db.protokoll.getAll.every((g) => g.ids.length === 1)).toBe(true);
    expect(db.protokoll.getAll.filter((g) => g.fieldMask.join() === BILD_FELDER.join())).toHaveLength(Object.keys(BESTAND).length);

    expect(zeile('Rezepte geprüft:')).toBe('Rezepte geprüft: 12');
    expect(zeile('mit gespeichertem Kategoriebild:')).toBe('mit gespeichertem Kategoriebild: 7 (davon mit eigenem Foto daneben: 2)');
    expect(zeile('nur mit eigenem Foto:')).toBe('nur mit eigenem Foto: 4');
    expect(zeile('ohne Bild:')).toBe('ohne Bild: 1');
    expect(zeile('Zu ändern:')).toBe('Zu ändern: 5');
    expect(zeile('Vorschaubild (imageThumbnail) entfernen:'))
      .toBe('Vorschaubild (imageThumbnail) entfernen: 4 (Datei löschen 2, Datei bleibt 2, ohne Storage-Datei 0)');
    expect(zeile('Unfertige Importe')).toBe('Unfertige Importe (isTemp), übersprungen: 1');
    expect(zeile('Nicht geändert, nur gemeldet:')).toBe('Nicht geändert, nur gemeldet: 1');
    expect(zeile('Base64 ohne Treffer in categoryImages (nicht')).toBe('Base64 ohne Treffer in categoryImages (nicht geändert): 3 Rezept(e)');
    expect(zeile('Titelübersetzung veraltet: 0')).toBe('Titelübersetzung veraltet: 0 der zu schreibenden Rezepte (alle Rezepte: 0)');
    expect(text()).toContain('[ändern]       „Apfelkuchen“ (r-kuchen): Kategoriebild (Dessert) entfernen; danach ohne gespeichertes Bild; Vorschaubild entfernen, Datei löschen');
    expect(text()).toContain('„Curry“ (r-geteilt): Kategoriebild (Hauptgericht) entfernen; danach ohne gespeichertes Bild; Vorschaubild entfernen, Datei bleibt: auch verwendet von r-kopie:imageThumbnail');
    expect(text()).toContain('[melden]       „Kategoriebild und Base64“ (r-beides)');
    expect(text()).toContain('[base64]       „Foto-Import“ (r-base64): image image/jpeg');
    expect(text()).toContain('[12/12] geprüft (einzeln gelesen 12, aus dem Zwischenstand 0, Verbindung 1)');
    expect(text()).toContain('PROBELAUF: nichts geschrieben');
  });

  test('ohne Kategoriebilder Abbruch (falsches Projekt?)', async () => {
    const db = fakeDb(BESTAND, {});
    await expect(migriere(zugriffe(db, fakeStorage({})), args({ apply: true }), umgebung())).rejects.toThrow('Keine Kategoriebilder');
    expect(db.protokoll.writes).toEqual([]);
  });

  test('Titelübersetzung veraltet: Probelauf zählt, Schreiben bricht ohne Sicherung und Schreibzugriff ab', async () => {
    const bestand = {
      ...BESTAND,
      'r-veraltet': rezept('Rote Grütze', { image: KUCHEN, titelUebersetzung: { ...uebersetzt('Rote Grütze'), version: 1 } }),
      'r-anders': rezept('Brötchen', { image: FOTO, titelUebersetzung: null }),
    };
    await migriere(zugriffe(fakeDb(bestand, KATEGORIEN), fakeStorage(DATEIEN)), args(), umgebung());
    expect(zeile('Titelübersetzung veraltet: 1')).toBe('Titelübersetzung veraltet: 1 der zu schreibenden Rezepte (alle Rezepte: 2)');
    expect(text()).toContain('[übersetzung]  „Rote Grütze“ (r-veraltet)');
    expect(text()).toContain('SCHREIBEN GESPERRT');

    ausgabe = [];
    const db = fakeDb(bestand, KATEGORIEN);
    const ok = await migriere(zugriffe(db, fakeStorage(DATEIEN)), args({ apply: true }), umgebung());
    expect(ok).toBe(false);
    expect(db.protokoll.writes).toEqual([]);
    expect(fs.existsSync(path.join(tmp, 'sicherung'))).toBe(false);

    // Mit --nur zählt nur das eine Rezept
    ausgabe = [];
    const nurEins = fakeDb(bestand, KATEGORIEN);
    expect(await migriere(zugriffe(nurEins, fakeStorage(DATEIEN)), args({ apply: true, nur: 'r-suppe' }), umgebung())).toBe(true);
    expect(nurEins.protokoll.writes.map((w) => w.id)).toEqual(['r-suppe']);
  });

  test('Schreiben: Sicherung zuerst, nur image/images/imageThumbnail, Dateien nur, wenn sie allein dem Rezept gehören', async () => {
    const db = fakeDb(BESTAND, KATEGORIEN);
    const storage = fakeStorage(DATEIEN);
    const ok = await migriere(zugriffe(db, storage), args({ apply: true }), umgebung());

    expect(ok).toBe(true);
    expect(db.protokoll.writes.map((w) => w.id).sort()).toEqual(['r-fremd', 'r-gemischt', 'r-geteilt', 'r-kuchen', 'r-suppe']);
    db.protokoll.writes.forEach((w) => expect(Object.keys(w.update).every((f) => ['image', 'images', 'imageThumbnail'].includes(f))).toBe(true));
    expect(db.daten('r-kuchen')).toEqual({ ...BESTAND['r-kuchen'], image: '', images: [], imageThumbnail: undefined });
    expect(db.daten('r-kuchen')).not.toHaveProperty('imageThumbnail');
    expect(db.daten('r-kuchen').updatedAt).toBe('vorher');
    expect(db.daten('r-gemischt')).toEqual(expect.objectContaining({ image: FOTO, images: [{ url: FOTO, isDefault: true, thumbnailUrl: 'https://example.com/t.jpg' }] }));
    ['r-foto', 'r-base64', 'r-fast', 'r-beides', 'r-temp', 'r-leer', 'r-kopie'].forEach((id) => expect(db.daten(id)).toEqual(BESTAND[id]));

    expect(storage.geloescht.sort()).toEqual([`${BUCKET}/thumbnails/r-gemischt_d4.jpg`, `${BUCKET}/thumbnails/r-kuchen_a1.jpg`]);
    expect(storage.store.has(`${BUCKET}/thumbnails/r-geteilt_b2.jpg`)).toBe(true);
    expect(storage.store.has(`${BUCKET}/thumbnails/r-anderes_c3.jpg`)).toBe(true);

    const ordner = path.join(tmp, 'sicherung');
    expect(fs.statSync(ordner).mode & 0o777).toBe(0o700);
    expect(fs.statSync(path.join(ordner, 'rezepte.jsonl')).mode & 0o777).toBe(0o600);
    const gesichert = zeilenVon(path.join(ordner, 'rezepte.jsonl'));
    const kuchen = gesichert.find((e) => e.id === 'r-kuchen');
    expect(kuchen.vorher).toEqual({ image: KUCHEN, images: BESTAND['r-kuchen'].images, imageThumbnail: BESTAND['r-kuchen'].imageThumbnail });
    expect(kuchen.datei).toEqual(expect.objectContaining({ art: 'loeschen', oeffentlich: true, contentType: 'image/jpeg', metadata: { firebaseStorageDownloadTokens: 'tok' } }));
    expect(fs.readFileSync(path.join(ordner, kuchen.datei.sicherung), 'utf8')).toBe('JPEG-KUCHEN');
    expect(text()).toContain('[5/5]');
    expect(text()).toContain('Geändert: 5 · schon bereinigt: 0 · übersprungen: 0 · Fehler oder offen: 0');

    // Ein zweiter Lauf findet nichts mehr und legt keine Sicherung an
    ausgabe = [];
    expect(await migriere(zugriffe(db, storage), args({ apply: true, sicherung: path.join(tmp, 'zwei') }), umgebung())).toBe(true);
    expect(zeile('Zu ändern:')).toBe('Zu ändern: 0');
    expect(text()).toContain('Nichts zu ändern, keine Sicherung angelegt.');
    expect(fs.existsSync(path.join(tmp, 'zwei'))).toBe(false);
    expect(db.protokoll.writes).toHaveLength(5);
  });

  test('erst ein Rezept mit --nur, eine vorhandene Sicherung wird nie überschrieben, Pfad im Repo abgelehnt', async () => {
    const db = fakeDb(BESTAND, KATEGORIEN);
    const storage = fakeStorage(DATEIEN);
    expect(await migriere(zugriffe(db, storage), args({ apply: true, nur: 'r-kuchen' }), umgebung())).toBe(true);
    expect(db.protokoll.writes.map((w) => w.id)).toEqual(['r-kuchen']);
    expect(text()).toContain('Nur „Apfelkuchen“ (r-kuchen):');

    await expect(migriere(zugriffe(db, storage), args({ apply: true }), umgebung())).rejects.toThrow('EEXIST');
    await expect(migriere(zugriffe(db, storage), args({ apply: true, sicherung: path.join(REPO_ROOT, 'sicherung-b') }), umgebung()))
      .rejects.toThrow('nicht im Repo');
    expect(db.protokoll.writes).toHaveLength(1);
    await expect(migriere(zugriffe(db, storage), args({ nur: 'r-gibtsnicht' }), umgebung())).rejects.toThrow('gibt es nicht');
  });

  test('hängende Antworten: Lesen wird wiederholt; kam ein Schreiben trotz Zeitüberschreitung an, gilt es', async () => {
    const db = fakeDb(BESTAND, KATEGORIEN, {
      stoerung: (art, id, nr) => {
        if (art === 'getAll' && id === 'r-suppe' && nr === 1) return 'haengen';
        if (art === 'update' && id === 'r-kuchen' && nr === 1) return 'haengenNachSchreiben';
        if (art === 'update' && id === 'r-fremd' && nr === 1) return Object.assign(new Error('UNAVAILABLE'), { code: 14 });
        return null;
      },
    });
    const ok = await migriere(zugriffe(db, fakeStorage(DATEIEN)), args({ apply: true }), umgebung({ zeitlimitMs: 30 }));
    expect(ok).toBe(true);
    expect(text()).toContain('Rezept r-suppe: keine Antwort nach 0 s – Versuch 2/4');
    expect(text()).toContain('Neue Verbindung 2 nach Zeitüberschreitung (Rezept r-suppe)');
    expect(text()).toContain('Neue Verbindung 3 nach Zeitüberschreitung (Rezept r-kuchen schreiben)');
    expect(text()).toContain('Rezept r-fremd schreiben: UNAVAILABLE – Versuch 2/4');
    expect(db.daten('r-kuchen')).toEqual(expect.objectContaining({ image: '', images: [] }));
    expect(db.protokoll.writes.filter((w) => w.id === 'r-kuchen')).toHaveLength(1);
    expect(db.daten('r-fremd')).toEqual(expect.objectContaining({ image: '', images: [] }));
  });

  test('anderes Feld in der App geändert: neuer Versuch mit frischem Stand; neuer Titel: übersprungen', async () => {
    let db;
    db = fakeDb(BESTAND, KATEGORIEN, {
      stoerung: (art, id, nr) => {
        if (art === 'update' && id === 'r-suppe' && nr === 1) db.setze('r-suppe', { ...BESTAND['r-suppe'], portionen: 6 });
        if (art === 'update' && id === 'r-fremd' && nr === 1) db.setze('r-fremd', { ...BESTAND['r-fremd'], title: 'Szegediner Gulasch' });
        return null;
      },
    });
    const ok = await migriere(zugriffe(db, fakeStorage(DATEIEN)), args({ apply: true }), umgebung());
    expect(ok).toBe(true);
    expect(text()).toContain('Rezept r-suppe schreiben: FAILED_PRECONDITION – Versuch 2/4');
    expect(db.daten('r-suppe')).toEqual({ ...BESTAND['r-suppe'], portionen: 6, image: '', images: [] });
    expect(db.daten('r-fremd')).toEqual({ ...BESTAND['r-fremd'], title: 'Szegediner Gulasch' });
    expect(text()).toContain('„Gulasch“ (r-fremd): übersprungen (Titelübersetzung inzwischen veraltet)');
    expect(text()).toContain('Geändert: 4 · schon bereinigt: 0 · übersprungen: 1 · Fehler oder offen: 0');
  });

  test('inzwischen in der App geändert: nicht überschreiben, Fehler melden', async () => {
    let db;
    db = fakeDb(BESTAND, KATEGORIEN, {
      stoerung: (art, id, nr) => {
        if (art === 'update' && id === 'r-suppe' && nr === 1) {
          db.setze('r-suppe', { ...BESTAND['r-suppe'], image: FOTO });
          return Object.assign(new Error('FAILED_PRECONDITION'), { code: 9 });
        }
        return null;
      },
    });
    const ok = await migriere(zugriffe(db, fakeStorage(DATEIEN)), args({ apply: true }), umgebung());
    expect(ok).toBe(false);
    expect(db.daten('r-suppe').image).toBe(FOTO);
    expect(text()).toContain('„Linsensuppe“ (r-suppe): FEHLER inzwischen geändert');
    expect(text()).toContain('--fortsetzen');
  });

  test('Abbruch mitten im Lauf: --fortsetzen schreibt die offenen Rezepte und holt Löschungen nach', async () => {
    let geweigert = false;
    const storage = fakeStorage(DATEIEN, {
      loeschFehler: (k) => {
        if (!k.endsWith('r-kuchen_a1.jpg') || geweigert) return null;
        geweigert = true;
        return Object.assign(new Error('Forbidden'), { code: 403 });
      },
    });
    const verweigert = () => Object.assign(new Error('PERMISSION_DENIED'), { code: 7 });
    const db = fakeDb(BESTAND, KATEGORIEN, {
      stoerung: (art, id, nr) => (art === 'update' && ['r-suppe', 'r-gemischt'].includes(id) && nr === 1 ? verweigert() : null),
    });
    expect(await migriere(zugriffe(db, storage), args({ apply: true }), umgebung())).toBe(false);
    expect(storage.store.has(`${BUCKET}/thumbnails/r-kuchen_a1.jpg`)).toBe(true);
    expect(db.daten('r-suppe')).toEqual(BESTAND['r-suppe']);
    expect(db.daten('r-gemischt')).toEqual(BESTAND['r-gemischt']);
    const ordner = path.join(tmp, 'sicherung');
    expect(text()).toContain(`--apply --fortsetzen ${ordner}`);

    ausgabe = [];
    expect(await migriere(zugriffe(db, storage), args({ apply: true, sicherung: '', fortsetzen: ordner }), umgebung())).toBe(true);
    // Kuchen: geschrieben, Datei offen → nachgeholt; Tarte: nie geschrieben, Datei noch verwendet → bleibt bis zum Schreiben
    expect(text()).toContain('[offen]        „Tarte“ (r-gemischt): Datei thumbnails/r-gemischt_d4.jpg noch verwendet, bleibt');
    expect(text()).toContain('Offene Löschungen aus dem früheren Lauf: 2, nachgeholt: 1');
    expect(zeile('Zu ändern:')).toBe('Zu ändern: 2');
    expect(storage.store.has(`${BUCKET}/thumbnails/r-kuchen_a1.jpg`)).toBe(false);
    expect(storage.store.has(`${BUCKET}/thumbnails/r-gemischt_d4.jpg`)).toBe(false);
    expect(db.daten('r-suppe')).toEqual(expect.objectContaining({ image: '', images: [] }));
    expect(db.daten('r-gemischt')).toEqual(expect.objectContaining({ image: FOTO }));
    const gesichert = zeilenVon(path.join(ordner, 'rezepte.jsonl'));
    expect(gesichert.filter((e) => e.id === 'r-suppe')).toHaveLength(2);
    expect(gesichert.filter((e) => e.id === 'r-gemischt')).toHaveLength(2);
    // Die Datei aus dem ersten Versuch wird wiederverwendet, nicht überschrieben
    expect(fs.readdirSync(path.join(ordner, 'dateien')).filter((n) => n.startsWith('r-gemischt'))).toHaveLength(1);

    // Ein weiteres Fortsetzen hat nichts mehr offen
    ausgabe = [];
    expect(await migriere(zugriffe(db, storage), args({ apply: true, sicherung: '', fortsetzen: ordner }), umgebung())).toBe(true);
    expect(text()).toContain('Offene Löschungen aus dem früheren Lauf: 0, nachgeholt: 0');
  });
});

// Echte Kindprozesse mit echten Timern: Eine Pause darf den Prozess nicht still mit Exit-Code 0 beenden, und ohne
// Abschlusszeile ist der Exit-Code 1.
describe('Prozess', () => {
  const SKRIPT = path.join(REPO_ROOT, 'scripts', 'migrateKategoriebilder.js');
  const kind = (code) => spawnSync(process.execPath, ['-e', `const m = require(${JSON.stringify(SKRIPT)});\n${code}`], {
    cwd: REPO_ROOT, encoding: 'utf8', timeout: 20000,
  });

  test('Fehler code 14 in der Wiederholung: Pause, zweiter Versuch, Ergebnis, Exit 0', () => {
    const r = kind(`
      const abschluss = m.ueberwacheAbschluss();
      let n = 0;
      const u = { ...m.umgebungFuer(m.leseArgumente(['--projekt', 'p'])), pauseMs: 200 };
      m.mitWiederholung('Test', async () => {
        n += 1;
        if (n === 1) throw Object.assign(new Error('UNAVAILABLE'), { code: 14 });
        return 'da';
      }, u).then((ergebnis) => {
        console.log('ERGEBNIS', ergebnis, n);
        abschluss.schliesseAb(true, console.log);
      });
    `);
    expect(r.stdout).toContain('Test: UNAVAILABLE – Versuch 2/4');
    expect(r.stdout).toContain('ERGEBNIS da 2');
    expect(r.stdout).toContain('ENDE: fertig, ohne Fehler');
    expect(r.status).toBe(0);
  });

  test('Antwort bleibt aus: das Zeitlimit hält den Prozess am Leben, dann neuer Versuch', () => {
    const r = kind(`
      const abschluss = m.ueberwacheAbschluss();
      let n = 0;
      const u = { ...m.umgebungFuer(m.leseArgumente(['--projekt', 'p', '--zeitlimit', '0.2'])), pauseMs: 50 };
      m.mitWiederholung('Test', () => {
        n += 1;
        return n === 1 ? new Promise(() => {}) : 'da';
      }, u).then((ergebnis) => {
        console.log('ERGEBNIS', ergebnis, n);
        abschluss.schliesseAb(true, console.log);
      });
    `);
    expect(r.stdout).toContain('ERGEBNIS da 2');
    expect(r.status).toBe(0);
  });

  test('ohne Abschlusszeile Exit-Code 1: leere Ereignisschleife', () => {
    const r = kind(`
      m.ueberwacheAbschluss();
      new Promise(() => {}).then(() => console.log('nie'));
    `);
    expect(r.status).toBe(1);
    expect(r.stderr).toContain('ABBRUCH: Das Skript endete ohne Abschlusszeile');
  });

  test('ohne Abschlusszeile Exit-Code 1: process.exit(0)', () => {
    const r = kind(`
      m.ueberwacheAbschluss();
      setTimeout(() => process.exit(0), 10);
    `);
    expect(r.status).toBe(1);
  });

  test('der echte Aufruf mit falschem Argument endet mit Exit-Code 1', () => {
    const r = spawnSync(process.execPath, [SKRIPT, '--projekt', 'p', '--gibtsnicht'], { cwd: REPO_ROOT, encoding: 'utf8', timeout: 20000 });
    expect(r.status).toBe(1);
    expect(r.stderr).toContain('Unbekanntes Argument: --gibtsnicht');
  });
});

describe('--nur', () => {
  test('liest nur die genannten Rezepte einzeln; die Verweise kommen aus der kleinen Liste', async () => {
    const db = fakeDb(BESTAND, KATEGORIEN);
    const storage = fakeStorage(DATEIEN);
    expect(await migriere(zugriffe(db, storage), args({ nur: 'r-kuchen, r-geteilt' }), umgebung())).toBe(true);
    expect(rezeptLesungen(db).map((g) => g.ids[0])).toEqual(['r-geteilt', 'r-kuchen']);
    expect(zeile('Rezepte geprüft:')).toBe('Rezepte geprüft: 2');
    expect(text()).toContain('Rezeptliste: 12 · geprüft: 2 (nur r-kuchen, r-geteilt)');
    // r-kopie wird nicht einzeln gelesen; sein imageThumbnail aus der kleinen Liste hält die geteilte Datei
    expect(text()).toContain('„Curry“ (r-geteilt): Kategoriebild (Hauptgericht) entfernen; danach ohne gespeichertes Bild; ' +
      'Vorschaubild entfernen, Datei bleibt: auch verwendet von r-kopie:imageThumbnail');

    ausgabe = [];
    expect(await migriere(zugriffe(db, storage), args({ apply: true, nur: 'r-geteilt,r-kuchen' }), umgebung())).toBe(true);
    expect(db.protokoll.writes.map((w) => w.id)).toEqual(['r-geteilt', 'r-kuchen']);
    expect(storage.geloescht).toEqual([`${BUCKET}/thumbnails/r-kuchen_a1.jpg`]);
    expect(storage.store.has(`${BUCKET}/thumbnails/r-geteilt_b2.jpg`)).toBe(true);
    // Im Schreiblauf kommt die Prüfung aus dem Zwischenstand; gelesen werden nur die beiden, frisch vor dem Schreiben
    expect(rezeptLesungen(db).slice(2).map((g) => g.ids[0])).toEqual(['r-geteilt', 'r-kuchen']);
    expect(db.daten('r-kopie')).toEqual(BESTAND['r-kopie']);
  });
});

describe('Verbindung', () => {
  test('alle n Rezepte ein neuer Client, die alten werden geschlossen', async () => {
    const db = fakeDb(BESTAND, KATEGORIEN);
    expect(await migriere(zugriffe(db, fakeStorage(DATEIEN)), args(), umgebung({ erneuernAlle: 5 }))).toBe(true);
    expect(rezeptLesungen(db).map((g) => g.client)).toEqual([1, 1, 1, 1, 1, 2, 2, 2, 2, 2, 3, 3]);
    expect(db.protokoll.clients).toBe(3);
    expect([...db.protokoll.geschlossen].sort()).toEqual([1, 2, 3]);
    expect(text()).toContain('Verbindungen: 3 (neu alle 5 Rezepte und nach jeder Zeitüberschreitung, davon 0 nach Zeitüberschreitung)');
  });

  test('hängt die Verbindung, geht es nach der Zeitüberschreitung mit einem neuen Client weiter', async () => {
    // Client 1 antwortet ab dem dritten Rezept nicht mehr, wie die Cloud Shell in Migration A
    let beantwortet = 0;
    const db = fakeDb(BESTAND, KATEGORIEN, {
      stoerung: (art, id, nr, client) => {
        if (art !== 'getAll' || !id.startsWith('r-') || client !== 1) return null;
        beantwortet += 1;
        return beantwortet > 2 ? 'haengen' : null;
      },
    });
    expect(await migriere(zugriffe(db, fakeStorage(DATEIEN)), args(), umgebung({ zeitlimitMs: 20, erneuernAlle: 100 }))).toBe(true);
    expect(text()).toContain('Neue Verbindung 2 nach Zeitüberschreitung (Rezept r-fast)');
    expect(zeile('Rezepte geprüft:')).toBe('Rezepte geprüft: 12');
    expect(rezeptLesungen(db).map((g) => g.client)).toEqual([1, 1, ...Array(10).fill(2)]);
    expect(db.protokoll.geschlossen).toContain(1);
  });
});

describe('Zwischenstand', () => {
  const zusammenfassung = () => {
    const alle = text().split('\n');
    return alle.slice(alle.findIndex((z) => z.startsWith('Rezepte geprüft:')), alle.findIndex((z) => z.includes('PROBELAUF:')));
  };

  test('ein neuer Start liest nur, was sich geändert hat oder fehlt, mit derselben Zusammenfassung', async () => {
    const db = fakeDb(BESTAND, KATEGORIEN);
    const storage = fakeStorage(DATEIEN);
    await migriere(zugriffe(db, storage), args(), umgebung());
    const erste = zusammenfassung();
    const datei = path.join(tmp, 'zwischenstand.jsonl');
    expect(fs.statSync(datei).mode & 0o777).toBe(0o600);
    const inhalt = fs.readFileSync(datei, 'utf8');
    expect(inhalt).not.toContain('data:');
    expect(inhalt).not.toContain('base64,');
    expect(inhalt).not.toContain('Apfelkuchen');
    expect(zeilenVon(datei)[0]).toEqual(expect.objectContaining({ art: 'kopf', projekt: 'testprojekt', version: 1 }));

    ausgabe = [];
    await migriere(zugriffe(db, storage), args(), umgebung());
    expect(rezeptLesungen(db)).toHaveLength(12);
    expect(text()).toContain('einzeln gelesen: 0 · aus dem Zwischenstand: 12');
    expect(zusammenfassung()).toEqual(erste);

    // Ein in der App geändertes Rezept wird neu gelesen
    db.setze('r-foto', { ...BESTAND['r-foto'], image: SUPPE, images: [{ url: SUPPE, isDefault: true }] });
    ausgabe = [];
    await migriere(zugriffe(db, storage), args(), umgebung());
    expect(rezeptLesungen(db).slice(12).map((g) => g.ids[0])).toEqual(['r-foto']);
    expect(zeile('Zu ändern:')).toBe('Zu ändern: 6');
  });

  test('Abbruch im Probelauf: der nächste Start liest nur die offenen Rezepte', async () => {
    let kaputt = true;
    const db = fakeDb(BESTAND, KATEGORIEN, {
      stoerung: (art, id) => (kaputt && art === 'getAll' && id === 'r-suppe' ? PERMISSION_DENIED() : null),
    });
    const storage = fakeStorage(DATEIEN);
    expect(await migriere(zugriffe(db, storage), args(), umgebung())).toBe(false);
    expect(text()).toContain('[fehler]       „Linsensuppe“ (r-suppe): PERMISSION_DENIED');
    expect(rezeptLesungen(db)).toHaveLength(11);

    kaputt = false;
    ausgabe = [];
    expect(await migriere(zugriffe(db, storage), args(), umgebung())).toBe(true);
    expect(rezeptLesungen(db).slice(11).map((g) => g.ids[0])).toEqual(['r-suppe']);
    expect(text()).toContain('einzeln gelesen: 1 · aus dem Zwischenstand: 11 · Lesefehler: 0');
    expect(zeile('Zu ändern:')).toBe('Zu ändern: 5');
  });

  test('andere Kategoriebilder oder --neu: Zwischenstand verworfen; unvollständige letzte Zeile übersprungen; nicht im Repo', async () => {
    const storage = fakeStorage(DATEIEN);
    await migriere(zugriffe(fakeDb(BESTAND, KATEGORIEN), storage), args(), umgebung());

    ausgabe = [];
    const andere = fakeDb(BESTAND, { ...KATEGORIEN, 'kat-neu': { image: 'data:image/png;base64,TkVV', categories: ['Neu'] } });
    await migriere(zugriffe(andere, storage), args(), umgebung());
    expect(text()).toContain('passt nicht (anderes Projekt oder geänderte Kategoriebilder): neu begonnen');
    expect(rezeptLesungen(andere)).toHaveLength(12);

    ausgabe = [];
    const neu = fakeDb(BESTAND, { ...KATEGORIEN, 'kat-neu': { image: 'data:image/png;base64,TkVV', categories: ['Neu'] } });
    await migriere(zugriffe(neu, storage), args({ neu: true }), umgebung());
    expect(rezeptLesungen(neu)).toHaveLength(12);

    // Abbruch mitten im Anhängen: die abgeschnittene Zeile zählt nicht, die nächste beginnt in einer neuen Zeile
    const datei = path.join(tmp, 'zwischenstand.jsonl');
    fs.appendFileSync(datei, '{"id":"r-kuchen","zeit":"1","pl');
    neu.setze('r-leer', { ...BESTAND['r-leer'], portionen: 2 });
    ausgabe = [];
    await migriere(zugriffe(neu, storage), args(), umgebung());
    expect(text()).toContain('1 unvollständige Zeile(n)');
    expect(rezeptLesungen(neu).slice(12).map((g) => g.ids[0])).toEqual(['r-leer']);
    ausgabe = [];
    await migriere(zugriffe(neu, storage), args(), umgebung());
    expect(text()).toContain('einzeln gelesen: 0 · aus dem Zwischenstand: 12');
    expect(text()).toContain('1 unvollständige Zeile(n)');

    await expect(migriere(zugriffe(neu, storage), args({ zwischenstand: path.join(REPO_ROOT, 'zwischenstand.jsonl') }), umgebung()))
      .rejects.toThrow('nicht im Repo');
  });
});

describe('Lesefehler: keine Dateien löschen', () => {
  test('Lesefehler beim Prüfen: Dateien bleiben offen, --fortsetzen holt sie ohne Lesefehler nach', async () => {
    let kaputt = true;
    const db = fakeDb(BESTAND, KATEGORIEN, {
      stoerung: (art, id) => (kaputt && art === 'getAll' && id === 'r-base64' ? PERMISSION_DENIED() : null),
    });
    const storage = fakeStorage(DATEIEN);
    const ordner = path.join(tmp, 'sicherung');
    expect(await migriere(zugriffe(db, storage), args({ apply: true }), umgebung())).toBe(false);
    expect(db.protokoll.writes.map((w) => w.id).sort()).toEqual(['r-fremd', 'r-gemischt', 'r-geteilt', 'r-kuchen', 'r-suppe']);
    expect(storage.geloescht).toEqual([]);
    expect(text()).toContain('In diesem Lauf werden keine Vorschaubild-Dateien gelöscht');
    expect(text()).toContain('„Apfelkuchen“ (r-kuchen): geändert (Datei bleibt bis --fortsetzen (Lesefehler in diesem Lauf))');
    expect(text()).toContain(`--apply --fortsetzen ${ordner}`);
    const offen = zeilenVon(path.join(ordner, 'protokoll.jsonl')).filter((p) => p.schritt === 'datei-offen');
    expect(offen.map((p) => p.id).sort()).toEqual(['r-gemischt', 'r-kuchen']);

    // Solange der Lesefehler bleibt, holt auch --fortsetzen nichts nach
    ausgabe = [];
    expect(await migriere(zugriffe(db, storage), args({ apply: true, sicherung: '', fortsetzen: ordner }), umgebung())).toBe(false);
    expect(text()).toContain('Offene Löschungen aus dem früheren Lauf: 2, bleiben offen (Lesefehler in diesem Lauf)');
    expect(storage.geloescht).toEqual([]);

    kaputt = false;
    ausgabe = [];
    expect(await migriere(zugriffe(db, storage), args({ apply: true, sicherung: '', fortsetzen: ordner }), umgebung())).toBe(true);
    expect(text()).toContain('Offene Löschungen aus dem früheren Lauf: 2, nachgeholt: 2');
    expect(storage.geloescht.sort()).toEqual([`${BUCKET}/thumbnails/r-gemischt_d4.jpg`, `${BUCKET}/thumbnails/r-kuchen_a1.jpg`]);
  });

  test('Lesefehler mitten im Schreiben: ab da keine Löschungen mehr', async () => {
    const db = fakeDb(BESTAND, KATEGORIEN, {
      stoerung: (art, id, nr) => (art === 'getAll' && id === 'r-fremd' && nr === 2 ? PERMISSION_DENIED() : null),
    });
    const storage = fakeStorage(DATEIEN);
    expect(await migriere(zugriffe(db, storage), args({ apply: true }), umgebung())).toBe(false);
    expect(text()).toContain('„Gulasch“ (r-fremd): FEHLER PERMISSION_DENIED');
    expect(text()).toContain('Lesefehler: Ab hier werden keine Vorschaubild-Dateien mehr gelöscht');
    expect(db.protokoll.writes.map((w) => w.id).sort()).toEqual(['r-gemischt', 'r-geteilt', 'r-kuchen', 'r-suppe']);
    expect(storage.geloescht).toEqual([]);
  });
});

describe('Rückweg aus der Sicherung', () => {
  test('stellt Felder und Vorschaubild-Dateien wieder her; geänderte Rezepte bleiben, alles oder nichts', async () => {
    const db = fakeDb(BESTAND, KATEGORIEN);
    const storage = fakeStorage(DATEIEN);
    await migriere(zugriffe(db, storage), args({ apply: true }), umgebung());
    // Nach der Migration ein eigenes Foto hinzugefügt: dieses Rezept nicht zurückdrehen
    db.setze('r-gemischt', { ...db.daten('r-gemischt'), images: [...db.daten('r-gemischt').images, { url: FOTO_ZWEI }] });
    const ordner = path.join(tmp, 'sicherung');

    ausgabe = [];
    expect(await stelleWiederHer(zugriffe(db, storage), args({ sicherung: '', wiederherstellen: ordner }), umgebung())).toBe(true);
    expect(text()).toContain('Würde zurückschreiben (4)');
    expect(db.daten('r-kuchen').image).toBe('');

    ausgabe = [];
    const schreibend = args({ sicherung: '', wiederherstellen: ordner, apply: true });
    expect(await stelleWiederHer(zugriffe(db, storage), schreibend, umgebung())).toBe(true);
    ['r-kuchen', 'r-suppe', 'r-geteilt', 'r-fremd'].forEach((id) => expect(db.daten(id)).toEqual(BESTAND[id]));
    expect(db.daten('r-gemischt').images).toHaveLength(2);
    expect(text()).toContain('[übersprungen] „Tarte“ (r-gemischt): images seit der Migration geändert');
    const datei = storage.store.get(`${BUCKET}/thumbnails/r-kuchen_a1.jpg`);
    expect(datei.inhalt.toString()).toBe('JPEG-KUCHEN');
    expect(datei).toEqual(expect.objectContaining({ oeffentlich: true, contentType: 'image/jpeg', metadata: { firebaseStorageDownloadTokens: 'tok' } }));
    expect(storage.store.has(`${BUCKET}/thumbnails/r-gemischt_d4.jpg`)).toBe(false);

    // Ein zweiter Rückweg ändert nichts mehr
    ausgabe = [];
    await stelleWiederHer(zugriffe(db, storage), schreibend, umgebung());
    expect(text()).toContain('Zurückgeschrieben (0)');
    expect(text()).toContain('steht schon auf dem alten Stand');
  });

  test('Zeitüberschreitung beim Zurückschreiben, aber angekommen: gilt als zurück', async () => {
    const db = fakeDb(BESTAND, KATEGORIEN, {
      stoerung: (art, id, nr) => (art === 'update' && id === 'r-kuchen' && nr === 2 ? 'haengenNachSchreiben' : null),
    });
    const storage = fakeStorage(DATEIEN);
    await migriere(zugriffe(db, storage), args({ apply: true, nur: 'r-kuchen' }), umgebung());
    ausgabe = [];
    const ok = await stelleWiederHer(zugriffe(db, storage), args({ sicherung: '', wiederherstellen: path.join(tmp, 'sicherung'), apply: true }), umgebung({ zeitlimitMs: 30 }));
    expect(ok).toBe(true);
    expect(db.daten('r-kuchen')).toEqual(BESTAND['r-kuchen']);
    expect(text()).toContain('Zurückgeschrieben (1)');
  });

  test('Sicherung aus einem anderen Projekt wird abgelehnt', async () => {
    const db = fakeDb(BESTAND, KATEGORIEN);
    await migriere(zugriffe(db, fakeStorage(DATEIEN)), args({ apply: true, nur: 'r-suppe' }), umgebung());
    await expect(stelleWiederHer(zugriffe(db, fakeStorage({})), args({ projekt: 'anderes', sicherung: '', wiederherstellen: path.join(tmp, 'sicherung') }), umgebung()))
      .rejects.toThrow('stammt aus Projekt testprojekt');
  });

  test('planeWiederherstellung: nur wenn alle Felder noch auf dem Stand der Migration sind', () => {
    const eintrag = { aenderungen: { image: { setzen: '' }, images: { setzen: [] }, imageThumbnail: { loeschen: true } }, vorher: { image: KUCHEN, imageThumbnail: 'u' } };
    expect(planeWiederherstellung(eintrag, { image: '', images: [] }).aenderungen)
      .toEqual({ image: { setzen: KUCHEN }, images: { loeschen: true }, imageThumbnail: { setzen: 'u' } });
    expect(planeWiederherstellung(eintrag, { image: 'neu', images: [] })).toEqual({ aenderungen: {}, konflikte: ['image seit der Migration geändert'] });
    expect(planeWiederherstellung(eintrag, undefined).konflikte).toEqual(['Rezept gibt es nicht mehr']);
  });
});
