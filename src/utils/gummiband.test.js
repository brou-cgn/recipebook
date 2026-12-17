import {
  feder,
  geschwindigkeit,
  gummiband,
  gummibandWeg,
  versatzFuerWeg,
  wegFuerVersatz,
  FEDER_OMEGA,
  GUMMI_KONSTANTE,
} from './gummiband';

const HOEHE = 800;

describe('gummiband (Widerstand über die Kante hinaus, Rückmeldung 17.12.2026)', () => {
  test('folgt anfangs etwa zur Hälfte, dann immer schwerer, nie über die Sichthöhe', () => {
    expect(gummiband(0, HOEHE)).toBe(0);
    expect(gummiband(-20, HOEHE)).toBe(0);
    // kleine Wege: Steigung ≈ Konstante
    expect(gummiband(10, HOEHE) / 10).toBeCloseTo(GUMMI_KONSTANTE, 1);
    const kurz = gummiband(100, HOEHE);
    const lang = gummiband(400, HOEHE);
    expect(kurz).toBeGreaterThan(40);
    expect(kurz).toBeLessThan(100 * GUMMI_KONSTANTE);
    // doppelter Weg, weniger als doppelter Versatz
    expect(lang).toBeLessThan(4 * kurz);
    expect(gummiband(100000, HOEHE)).toBeLessThan(HOEHE);
  });

  test('Umkehrung trifft den Weg wieder (Weiterziehen einer laufenden Feder)', () => {
    [5, 60, 250, 700].forEach((weg) => {
      expect(gummibandWeg(gummiband(weg, HOEHE), HOEHE)).toBeCloseTo(weg, 6);
    });
    expect(wegFuerVersatz(versatzFuerWeg(-150, HOEHE), HOEHE)).toBeCloseTo(-150, 6);
    expect(versatzFuerWeg(0, HOEHE)).toBe(0);
  });
});

describe('feder (zurück zur Kante)', () => {
  test('beginnt bei Lage und Tempo und kommt ohne Überschwingen zur Ruhe', () => {
    const start = feder(80, 0, 0);
    expect(start.x).toBe(80);
    expect(start.v).toBe(0);
    let vorher = 80;
    for (let t = 0.02; t <= 1.2; t += 0.02) {
      const { x } = feder(80, 0, t);
      expect(x).toBeGreaterThan(0);
      expect(x).toBeLessThanOrEqual(vorher);
      vorher = x;
    }
    expect(feder(80, 0, 1.2).x).toBeLessThan(0.5);
  });

  test('Schwung an der Kante: schießt einmal über, höchstens v/(ω·e), und kommt zurück', () => {
    const v0 = 3000;
    let spitze = 0;
    for (let t = 0; t <= 1.5; t += 0.005) spitze = Math.max(spitze, feder(0, v0, t).x);
    expect(spitze).toBeCloseTo(v0 / (FEDER_OMEGA * Math.E), 0);
    expect(spitze).toBeGreaterThan(40);
    expect(spitze).toBeLessThan(120);
    expect(feder(0, v0, 1.5).x).toBeLessThan(0.5);
  });
});

describe('geschwindigkeit', () => {
  test('aus den Proben der letzten 100 ms', () => {
    const proben = [
      { t: 0, wert: 0 },
      { t: 500, wert: 10 },
      { t: 520, wert: 30 },
      { t: 540, wert: 50 },
    ];
    expect(geschwindigkeit(proben)).toBeCloseTo(1000, 6);
  });

  test('zu wenig Proben: kein Tempo', () => {
    expect(geschwindigkeit([])).toBe(0);
    expect(geschwindigkeit([{ t: 0, wert: 5 }])).toBe(0);
    expect(geschwindigkeit([{ t: 0, wert: 5 }, { t: 400, wert: 50 }])).toBe(0);
  });
});
