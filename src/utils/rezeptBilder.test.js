import {
  eigeneRezeptBilder,
  hatEigenesBild,
  kategorieBildFuer,
  rezeptBilder,
  rezeptBilderGeordnet,
  rezeptHauptbild,
  rezeptHauptbildUrl,
  speisekategorienVon,
  bekannteKategorieBilder,
  kategorieBilderGeladen,
  ladeKategorieBilder,
  merkeKategorieBilder,
  vergissKategorieBilder,
  abonniereKategorieBilder,
  kategorieBilderVollstaendig,
  istKategoriebildUrl,
  ohneGespeicherteKategoriebilder,
  ERSTER_ABSTAND_MS,
  MAX_VERSUCHE,
  _kategorieBilderFuerTests,
  vorschaubildVeraltet,
} from './rezeptBilder';

// Anmeldung und Kategoriebilder steuert der Test (rezeptBilder lädt beides dynamisch)
const mockAuth = { currentUser: null };
let mockAuthBeobachter = null;
jest.mock('../firebase', () => ({ auth: mockAuth }));
jest.mock('firebase/auth', () => ({
  onAuthStateChanged: (_auth, beobachter) => {
    mockAuthBeobachter = beobachter;
    return () => {};
  },
}));
jest.mock('./categoryImages', () => ({ getCategoryImages: jest.fn() }));
const { getCategoryImages } = require('./categoryImages');

const KUCHEN = { id: 'kat-kuchen', image: 'data:image/png;base64,S1VDSEVO', categories: ['Kuchen', 'Gebäck'], order: 1 };
const SUPPE = { id: 'kat-suppe', image: 'https://storage.example.com/suppe.jpg', categories: ['Suppe'], order: 0 };
const OHNE_ORDER = { id: 'kat-alt', image: 'data:image/png;base64,QUxU', categories: ['Suppe', 'Brot'] };
const KATEGORIEBILDER = [KUCHEN, SUPPE, OHNE_ORDER];

// Rezept ohne image und ohne images
const ohneBild = (speisekategorie) => ({ id: 'r', title: 'Ohne Bild', speisekategorie });

describe('Bilder eines Rezepts', () => {
  test('eigene Bilder gehen vor und bleiben unverändert (images, sonst image)', () => {
    const images = [{ url: 'b.jpg' }, { url: 'a.jpg', isDefault: true }];
    expect(rezeptBilder({ images, speisekategorie: ['Kuchen'] }, KATEGORIEBILDER)).toBe(images);
    expect(rezeptBilder({ image: 'x.jpg', speisekategorie: ['Kuchen'] }, KATEGORIEBILDER))
      .toEqual([{ url: 'x.jpg', isDefault: true }]);
    expect(eigeneRezeptBilder({ image: 'x.jpg', images: [] })).toEqual([{ url: 'x.jpg', isDefault: true }]);
    expect(hatEigenesBild({ images: [{ url: 'a.jpg' }] })).toBe(true);
    expect(hatEigenesBild(ohneBild(['Kuchen']))).toBe(false);
  });

  test('ohne image und images: das Kategoriebild, markiert und nicht im Rezept gespeichert', () => {
    const rezept = ohneBild(['Kuchen']);
    expect(rezeptBilder(rezept, KATEGORIEBILDER)).toEqual([{ url: KUCHEN.image, isDefault: true, kategoriebild: true }]);
    expect(rezept).toEqual(ohneBild(['Kuchen']));
    expect(rezeptHauptbildUrl(rezept, KATEGORIEBILDER)).toBe(KUCHEN.image);
  });

  test('erste Speisekategorie mit Bild; je Kategorie das erste Bild in der Reihenfolge (order, ohne order zuletzt)', () => {
    expect(kategorieBildFuer(ohneBild(['Frühstück', 'Gebäck']), KATEGORIEBILDER)).toBe(KUCHEN.image);
    // Suppe hat zwei Bilder: order 0 vor dem ohne order
    expect(kategorieBildFuer(ohneBild(['Suppe']), KATEGORIEBILDER)).toBe(SUPPE.image);
    expect(kategorieBildFuer(ohneBild(['Brot', 'Suppe']), KATEGORIEBILDER)).toBe(OHNE_ORDER.image);
    // älteres Format: Speisekategorie als Text
    expect(kategorieBildFuer(ohneBild('Kuchen'), KATEGORIEBILDER)).toBe(KUCHEN.image);
    expect(speisekategorienVon(ohneBild(undefined))).toEqual([]);
  });

  test('ohne passendes Kategoriebild kein Bild', () => {
    expect(rezeptBilder(ohneBild(['Salat']), KATEGORIEBILDER)).toEqual([]);
    expect(rezeptBilder(ohneBild(undefined), KATEGORIEBILDER)).toEqual([]);
    expect(rezeptHauptbild(ohneBild(['Salat']), KATEGORIEBILDER)).toBeNull();
    expect(rezeptHauptbildUrl({}, [])).toBeNull();
  });

  test('Hauptbild: Standardbild, sonst das erste; Einträge ohne url zählen nicht', () => {
    expect(rezeptHauptbildUrl({ images: [{ url: 'b.jpg' }, { url: 'a.jpg', isDefault: true }] })).toBe('a.jpg');
    expect(rezeptHauptbildUrl({ images: [{ url: 'b.jpg' }, { url: 'c.jpg' }] })).toBe('b.jpg');
    expect(rezeptHauptbildUrl({ images: [{ isDefault: true }, { url: 'c.jpg' }] })).toBe('c.jpg');
  });

  test('geordnet: Standardbild zuerst (Reihenfolge der Bildkarussells)', () => {
    const images = [{ url: 'b.jpg' }, { url: 'a.jpg', isDefault: true }, { url: 'c.jpg' }];
    expect(rezeptBilderGeordnet({ images }).map((b) => b.url)).toEqual(['a.jpg', 'b.jpg', 'c.jpg']);
  });

  test('ohne Angabe gilt der bekannte Stand der Kategoriebilder', () => {
    _kategorieBilderFuerTests(KATEGORIEBILDER);
    expect(rezeptHauptbildUrl(ohneBild(['Suppe']))).toBe(SUPPE.image);
  });
});

describe('Kategoriebilder laden und zwischenspeichern', () => {
  beforeEach(() => {
    _kategorieBilderFuerTests();
    mockAuth.currentUser = null;
    getCategoryImages.mockResolvedValue(KATEGORIEBILDER);
  });

  test('angemeldet: einmal aus Firestore laden, danach aus dem Zwischenspeicher', async () => {
    mockAuth.currentUser = { uid: 'u1' };
    const [erste, zweite] = await Promise.all([ladeKategorieBilder(), ladeKategorieBilder()]);
    const dritte = await ladeKategorieBilder();

    expect(getCategoryImages).toHaveBeenCalledTimes(1);
    expect(erste.map((b) => b.id)).toEqual(['kat-suppe', 'kat-kuchen', 'kat-alt']);
    expect(zweite).toBe(erste);
    expect(dritte).toBe(erste);
    expect(kategorieBilderGeladen()).toBe(true);
  });

  test('Gast (anonym angemeldet) liest sie selbst, wie die Detailansicht vorher', async () => {
    mockAuth.currentUser = { uid: 'gast', isAnonymous: true };
    await ladeKategorieBilder();
    expect(getCategoryImages).toHaveBeenCalledTimes(1);
    expect(rezeptHauptbildUrl(ohneBild(['Kuchen']))).toBe(KUCHEN.image);
  });

  test('ohne Anmeldung kein Firestore-Zugriff (categoryImages bleibt nicht öffentlich lesbar)', async () => {
    await ladeKategorieBilder();
    expect(getCategoryImages).not.toHaveBeenCalled();
    expect(bekannteKategorieBilder()).toEqual([]);
    expect(kategorieBilderGeladen()).toBe(true);
  });

  test('ohne Anmeldung kommen die Bilder aus den Function-Antworten, jedes einmal', async () => {
    await ladeKategorieBilder();
    merkeKategorieBilder([KUCHEN]);
    merkeKategorieBilder([KUCHEN, SUPPE]);
    expect(bekannteKategorieBilder().map((b) => b.id)).toEqual(['kat-suppe', 'kat-kuchen']);
    expect(rezeptHauptbildUrl(ohneBild(['Kuchen']))).toBe(KUCHEN.image);
    merkeKategorieBilder(undefined);
    expect(bekannteKategorieBilder()).toHaveLength(2);
  });

  test('ein Fehler lässt die bekannten Bilder stehen und gilt nicht als geladen', async () => {
    mockAuth.currentUser = { uid: 'u1' };
    merkeKategorieBilder([KUCHEN]);
    getCategoryImages.mockRejectedValue(new Error('offline'));
    const warn = jest.spyOn(console, 'warn').mockImplementation(() => {});
    const bilder = await ladeKategorieBilder();
    expect(bilder.map((b) => b.id)).toEqual(['kat-kuchen']);
    expect(kategorieBilderGeladen()).toBe(false);
    expect(kategorieBilderVollstaendig()).toBe(false);
    warn.mockRestore();
  });

  test('vollständig nur nach dem Laden aus Firestore, nicht ohne Anmeldung', async () => {
    await ladeKategorieBilder();
    expect(kategorieBilderGeladen()).toBe(true);
    expect(kategorieBilderVollstaendig()).toBe(false);

    _kategorieBilderFuerTests();
    mockAuth.currentUser = { uid: 'u1' };
    await ladeKategorieBilder();
    expect(kategorieBilderVollstaendig()).toBe(true);
  });

  test('vergessen (Admin ändert Kategoriebilder) und Anmeldewechsel laden neu', async () => {
    mockAuth.currentUser = { uid: 'u1' };
    const abonnent = jest.fn();
    const abmelden = abonniereKategorieBilder(abonnent);
    await ladeKategorieBilder();
    vergissKategorieBilder();
    expect(kategorieBilderGeladen()).toBe(false);
    await ladeKategorieBilder();
    expect(getCategoryImages).toHaveBeenCalledTimes(2);

    mockAuth.currentUser = { uid: 'u2' };
    mockAuthBeobachter?.({ uid: 'u2' });
    expect(kategorieBilderGeladen()).toBe(false);
    expect(abonnent).toHaveBeenCalled();
    abmelden();
  });
});

// Laden scheitert oder kommt leer zurück (PR 2b): nicht als geladen werten, erneut versuchen,
// mit Abstand und Obergrenze. getCategoryImages fängt Fehler selbst ab und liefert dann [];
// so sieht auch „offline ohne Cache“ aus.
describe('Kategoriebilder: erneut laden nach Fehler oder leerer Antwort', () => {
  const START = new Date('2026-12-16T12:00:00Z').getTime();
  let warn;

  beforeEach(() => {
    jest.useFakeTimers();
    jest.setSystemTime(START);
    _kategorieBilderFuerTests();
    mockAuth.currentUser = { uid: 'u1' };
    warn = jest.spyOn(console, 'warn').mockImplementation(() => {});
  });

  afterEach(() => {
    _kategorieBilderFuerTests();
    jest.useRealTimers();
    warn.mockRestore();
  });

  const nachMs = async (ms) => { await jest.advanceTimersByTimeAsync(ms); };

  test('leere Antwort: nicht geladen, der nächste Bedarf nach dem Abstand lädt die Bilder', async () => {
    getCategoryImages.mockResolvedValueOnce([]).mockResolvedValue(KATEGORIEBILDER);

    await ladeKategorieBilder();
    expect(kategorieBilderGeladen()).toBe(false);
    expect(bekannteKategorieBilder()).toEqual([]);

    // Gleich danach (etwa beim nächsten Zeichnen): noch kein neuer Versuch
    await ladeKategorieBilder();
    expect(getCategoryImages).toHaveBeenCalledTimes(1);

    await nachMs(ERSTER_ABSTAND_MS);
    const bilder = await ladeKategorieBilder();
    expect(getCategoryImages).toHaveBeenCalledTimes(2);
    expect(bilder).toHaveLength(3);
    expect(kategorieBilderGeladen()).toBe(true);
    expect(rezeptHauptbildUrl(ohneBild(['Kuchen']))).toBe(KUCHEN.image);
  });

  test('Fehler, danach Erfolg: lädt beim nächsten Bedarf und meldet es der Anzeige', async () => {
    getCategoryImages.mockRejectedValueOnce(new Error('unavailable')).mockResolvedValue(KATEGORIEBILDER);
    const abonnent = jest.fn();
    const abmelden = abonniereKategorieBilder(abonnent);

    await ladeKategorieBilder();
    expect(kategorieBilderGeladen()).toBe(false);
    // Ein Fehlversuch meldet nichts: keine neue Zeichnung, die wieder laden würde
    expect(abonnent).not.toHaveBeenCalled();

    await nachMs(ERSTER_ABSTAND_MS);
    await ladeKategorieBilder();
    expect(kategorieBilderGeladen()).toBe(true);
    expect(abonnent).toHaveBeenCalledTimes(1);
    abmelden();
  });

  test('offline ohne Cache, dann Verbindung zurück: lädt von selbst und zeigt die Bilder', async () => {
    getCategoryImages.mockResolvedValue([]);
    const abonnent = jest.fn();
    const abmelden = abonniereKategorieBilder(abonnent);

    await ladeKategorieBilder();
    expect(kategorieBilderGeladen()).toBe(false);

    getCategoryImages.mockResolvedValue(KATEGORIEBILDER);
    window.dispatchEvent(new Event('online'));
    // Mindestabstand zum letzten Versuch, dann lädt der Zeitgeber ohne weiteren Bedarf
    await nachMs(ERSTER_ABSTAND_MS);
    expect(getCategoryImages).toHaveBeenCalledTimes(2);
    expect(kategorieBilderGeladen()).toBe(true);
    expect(bekannteKategorieBilder()).toHaveLength(3);
    expect(abonnent).toHaveBeenCalled();
    abmelden();
  });

  test('wachsender Abstand und Obergrenze, auch wenn jede Zeichnung lädt', async () => {
    getCategoryImages.mockResolvedValue([]);
    const zeitpunkte = [];
    getCategoryImages.mockImplementation(async () => { zeitpunkte.push(Date.now() - START); return []; });

    // Zehn Minuten lang jede Sekunde ein Aufruf
    for (let sekunde = 0; sekunde < 600; sekunde += 1) {
      await ladeKategorieBilder();
      await nachMs(1000);
    }

    expect(getCategoryImages).toHaveBeenCalledTimes(MAX_VERSUCHE);
    expect(zeitpunkte).toEqual([0, 5000, 15000, 35000, 75000]);
    expect(kategorieBilderGeladen()).toBe(false);
  });

  test('nach der Obergrenze lädt erst die zurückgekehrte Verbindung wieder', async () => {
    getCategoryImages.mockResolvedValue([]);
    for (let sekunde = 0; sekunde < 300; sekunde += 1) {
      await ladeKategorieBilder();
      await nachMs(1000);
    }
    expect(getCategoryImages).toHaveBeenCalledTimes(MAX_VERSUCHE);

    getCategoryImages.mockResolvedValue(KATEGORIEBILDER);
    window.dispatchEvent(new Event('online'));
    await nachMs(0);
    expect(getCategoryImages).toHaveBeenCalledTimes(MAX_VERSUCHE + 1);
    expect(kategorieBilderGeladen()).toBe(true);
  });

  test('Verbindung zurück ohne vorherigen Bedarf lädt nichts', async () => {
    window.dispatchEvent(new Event('online'));
    await nachMs(ERSTER_ABSTAND_MS);
    expect(getCategoryImages).not.toHaveBeenCalled();
  });

  test('Anmeldewechsel setzt den Zähler zurück', async () => {
    getCategoryImages.mockResolvedValue([]);
    for (let sekunde = 0; sekunde < 300; sekunde += 1) {
      await ladeKategorieBilder();
      await nachMs(1000);
    }
    expect(getCategoryImages).toHaveBeenCalledTimes(MAX_VERSUCHE);

    mockAuth.currentUser = { uid: 'u2' };
    mockAuthBeobachter?.({ uid: 'u2' });
    getCategoryImages.mockResolvedValue(KATEGORIEBILDER);
    await ladeKategorieBilder();
    expect(kategorieBilderGeladen()).toBe(true);
  });
});

// Speichern ohne Kategoriebild (PR 2b): nur exakte Treffer, nur mit vollständig geladenen
// Kategoriebildern, eigene Fotos nie
describe('ohneGespeicherteKategoriebilder', () => {
  const FOTO = { url: 'https://firebasestorage.googleapis.com/v0/b/x/o/foto.jpg', isDefault: true };

  test('entfernt ein gespeichertes Kategoriebild bei exakter Übereinstimmung: image und images leer', () => {
    const ergebnis = ohneGespeicherteKategoriebilder(
      { image: KUCHEN.image, images: [{ url: KUCHEN.image, isDefault: true }] }, KATEGORIEBILDER, true,
    );
    expect(ergebnis).toEqual({ bild: '', bilder: [], entfernt: 2 });
  });

  test('ohne vollständig geladene Kategoriebilder bleibt alles stehen', () => {
    const felder = { image: KUCHEN.image, images: [{ url: KUCHEN.image, isDefault: true }] };
    expect(ohneGespeicherteKategoriebilder(felder, KATEGORIEBILDER, false))
      .toEqual({ bild: KUCHEN.image, bilder: felder.images, entfernt: 0 });
    // Standard: der Stand des Zwischenspeichers (hier nur aus Function-Antworten)
    _kategorieBilderFuerTests(KATEGORIEBILDER, { vollstaendig: false });
    expect(ohneGespeicherteKategoriebilder(felder).entfernt).toBe(0);
    _kategorieBilderFuerTests(KATEGORIEBILDER);
    expect(ohneGespeicherteKategoriebilder(felder).entfernt).toBe(2);
  });

  test('eigene Fotos bleiben unangetastet, auch neben einem Kategoriebild', () => {
    const nurFoto = { image: FOTO.url, images: [FOTO] };
    expect(ohneGespeicherteKategoriebilder(nurFoto, KATEGORIEBILDER, true)).toEqual({ bild: FOTO.url, bilder: [FOTO], entfernt: 0 });

    const gemischt = ohneGespeicherteKategoriebilder(
      { image: KUCHEN.image, images: [{ url: KUCHEN.image, isDefault: true }, { ...FOTO, isDefault: false }] },
      KATEGORIEBILDER, true,
    );
    expect(gemischt.bilder).toEqual([{ ...FOTO, isDefault: true }]);
    expect(gemischt.bild).toBe('');
  });

  test('nur exakte Treffer: ein ähnliches Bild bleibt', () => {
    const fast = `${KUCHEN.image}=`;
    expect(ohneGespeicherteKategoriebilder({ image: fast, images: [{ url: fast, isDefault: true }] }, KATEGORIEBILDER, true).entfernt)
      .toBe(0);
    expect(istKategoriebildUrl(KUCHEN.image, KATEGORIEBILDER)).toBe(true);
    expect(istKategoriebildUrl('', KATEGORIEBILDER)).toBe(false);
  });

  test('abgeleitete Einträge (kategoriebild: true) gehören nie ins Rezept', () => {
    const ergebnis = ohneGespeicherteKategoriebilder(
      { image: '', images: [{ url: SUPPE.image, isDefault: true, kategoriebild: true }] }, [], false,
    );
    expect(ergebnis).toEqual({ bild: '', bilder: [], entfernt: 1 });
  });

  test('ohne Bild bleibt es leer', () => {
    expect(ohneGespeicherteKategoriebilder({}, KATEGORIEBILDER, true)).toEqual({ bild: '', bilder: [], entfernt: 0 });
  });
});

// Vorschaubild zum Teilen (imageThumbnail) nach dem Speichern verwerfen (App.handleSaveRecipe)
describe('vorschaubildVeraltet', () => {
  const VORSCHAU = 'https://storage.googleapis.com/bucket/thumbnails/r1.jpg';

  test('Bild gewechselt oder weggefallen: veraltet', () => {
    expect(vorschaubildVeraltet('neu.jpg', { image: 'alt.jpg', imageThumbnail: VORSCHAU })).toBe(true);
    // Gespeichertes Kategoriebild entfernt (PR 2b): sonst zeigte das Teilen weiter die alte Vorschau
    expect(vorschaubildVeraltet('', { image: KUCHEN.image, imageThumbnail: VORSCHAU })).toBe(true);
    expect(vorschaubildVeraltet(undefined, { image: 'alt.jpg', imageThumbnail: VORSCHAU })).toBe(true);
  });

  test('gleiches Bild oder kein Vorschaubild: nichts zu tun', () => {
    expect(vorschaubildVeraltet('alt.jpg', { image: 'alt.jpg', imageThumbnail: VORSCHAU })).toBe(false);
    expect(vorschaubildVeraltet('', { image: '', imageThumbnail: VORSCHAU })).toBe(false);
    expect(vorschaubildVeraltet('', { imageThumbnail: VORSCHAU })).toBe(false);
    expect(vorschaubildVeraltet('neu.jpg', { image: 'alt.jpg' })).toBe(false);
    expect(vorschaubildVeraltet('neu.jpg', null)).toBe(false);
  });
});
