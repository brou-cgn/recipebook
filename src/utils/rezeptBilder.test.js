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
  _kategorieBilderFuerTests,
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

  test('ein Fehler (etwa offline ohne Cache) lässt die bekannten Bilder stehen', async () => {
    mockAuth.currentUser = { uid: 'u1' };
    merkeKategorieBilder([KUCHEN]);
    getCategoryImages.mockRejectedValue(new Error('offline'));
    const warn = jest.spyOn(console, 'warn').mockImplementation(() => {});
    const bilder = await ladeKategorieBilder();
    expect(bilder.map((b) => b.id)).toEqual(['kat-kuchen']);
    expect(kategorieBilderGeladen()).toBe(true);
    warn.mockRestore();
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
