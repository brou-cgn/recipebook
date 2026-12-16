import {
  daumenGeometrie,
  scrollTopFuerDaumen,
  DAUMEN_MIN,
  DAUMEN_GESTAUCHT_MIN,
} from './scrollbalkenGeometrie';

// iPhone hochkant: 844 px hoch, Kopfzeile bis 70, Bottom-Bar ab 744 (Rückmeldung 16.12.2026)
const BASIS = { viewportHeight: 844, spurOben: 73, spurUnten: 741 };
const SPUR = 741 - 73;

describe('daumenGeometrie (Scrollbalken der Seite zwischen den Leisten)', () => {
  test('nichts zu scrollen: kein Daumen', () => {
    expect(daumenGeometrie({ ...BASIS, scrollTop: 0, scrollHeight: 845 })).toBeNull();
  });

  test('Spur zu kurz für einen Daumen (Querformat mit beiden Leisten): kein Daumen', () => {
    expect(daumenGeometrie({ scrollTop: 0, scrollHeight: 3000, viewportHeight: 390, spurOben: 70, spurUnten: 70 + DAUMEN_MIN * 2 - 1 }))
      .toBeNull();
  });

  test('oben: Daumen beginnt an der Unterkante der Kopfzeile, Länge nach sichtbarem Anteil', () => {
    const g = daumenGeometrie({ ...BASIS, scrollTop: 0, scrollHeight: 844 * 4 });
    expect(g.oben).toBe(73);
    expect(g.hoehe).toBe(Math.round(SPUR / 4));
  });

  test('unten: Daumen endet an der Oberkante der Bottom-Bar', () => {
    const g = daumenGeometrie({ ...BASIS, scrollTop: 844 * 3, scrollHeight: 844 * 4 });
    expect(g.oben + g.hoehe).toBe(741);
  });

  test('Mitte: Daumen steht anteilig in der Spur', () => {
    const g = daumenGeometrie({ ...BASIS, scrollTop: (844 * 3) / 2, scrollHeight: 844 * 4 });
    expect(g.oben).toBe(Math.round(73 + (SPUR - g.hoehe) / 2));
  });

  test('sehr lange Liste: Daumen bleibt greifbar lang', () => {
    const g = daumenGeometrie({ ...BASIS, scrollTop: 0, scrollHeight: 200000 });
    expect(g.hoehe).toBe(DAUMEN_MIN);
  });

  test('Überziehen oben (iOS federt): Daumen bleibt oben und staucht bis zum Punkt', () => {
    const normal = daumenGeometrie({ ...BASIS, scrollTop: 0, scrollHeight: 844 * 4 });
    const etwas = daumenGeometrie({ ...BASIS, scrollTop: -40, scrollHeight: 844 * 4 });
    expect(etwas.oben).toBe(73);
    expect(etwas.hoehe).toBe(normal.hoehe - 40);
    const weit = daumenGeometrie({ ...BASIS, scrollTop: -1000, scrollHeight: 844 * 4 });
    expect(weit.hoehe).toBe(DAUMEN_GESTAUCHT_MIN);
  });

  test('Überziehen unten: Daumen bleibt an der Bottom-Bar und staucht', () => {
    const ueberstand = 844 * 3;
    const g = daumenGeometrie({ ...BASIS, scrollTop: ueberstand + 1000, scrollHeight: 844 * 4 });
    expect(g.hoehe).toBe(DAUMEN_GESTAUCHT_MIN);
    expect(g.oben + g.hoehe).toBe(741);
  });
});

describe('scrollTopFuerDaumen (Ziehen am Daumen)', () => {
  const g = daumenGeometrie({ ...BASIS, scrollTop: 0, scrollHeight: 844 * 4 });

  test('Daumen an der Kopfzeile: Seitenanfang', () => {
    expect(scrollTopFuerDaumen(g, g.spurOben)).toBe(0);
  });

  test('Daumen an der Bottom-Bar: Seitenende', () => {
    expect(scrollTopFuerDaumen(g, g.spurUnten - g.hoehe)).toBe(g.ueberstand);
  });

  test('über die Enden hinaus gezogen: bleibt am Anfang bzw. Ende', () => {
    expect(scrollTopFuerDaumen(g, -500)).toBe(0);
    expect(scrollTopFuerDaumen(g, 5000)).toBe(g.ueberstand);
  });

  test('Hin und zurück: Lage und Scroll-Position passen zusammen', () => {
    const mitte = daumenGeometrie({ ...BASIS, scrollTop: 1200, scrollHeight: 844 * 4 });
    expect(Math.abs(scrollTopFuerDaumen(mitte, mitte.oben) - 1200)).toBeLessThanOrEqual(5);
  });
});
