/**
 * scripts/ladeIcons.js: Icons und Logos der App als Dateien, für Videos und Entwürfe. Geprüft wird ohne Netz, was aus
 * den Werten der Datenbank wird.
 */
const fs = require('fs');
const os = require('os');
const path = require('path');
const { ausDataUri, dateiname, felderAus, schreibe } = require('../scripts/ladeIcons');

const PNG = `data:image/png;base64,${Buffer.from('bild').toString('base64')}`;

describe('ausDataUri', () => {
  it('liest Bild und Endung aus einer data:-URI', () => {
    expect(ausDataUri(PNG)).toEqual({ endung: 'png', daten: Buffer.from('bild') });
    expect(ausDataUri('data:image/svg+xml;base64,PHN2Zy8+').endung).toBe('svg');
  });

  it('hält Emoji, Text, Adressen und Leeres nicht für ein Bild', () => {
    for (const wert of ['🍳', '×', 'https://example.com/logo.png', '', null, undefined, 7]) expect(ausDataUri(wert)).toBeNull();
  });
});

describe('dateiname', () => {
  it('lässt gewöhnliche Schlüssel, wie sie sind', () => {
    expect(dateiname('categoryImageRow__1774624154399-0')).toBe('categoryImageRow__1774624154399-0');
  });

  it('führt nie aus dem Ordner hinaus', () => {
    expect(dateiname('../../etc/passwd')).toBe('______etc_passwd');
    expect(dateiname('')).toBe('_');
  });
});

describe('felderAus', () => {
  it('macht aus der Antwort der Firestore-Schnittstelle gewöhnliche Werte', () => {
    expect(felderAus({
      stand: { integerValue: '5000' },
      icons: { mapValue: { fields: { closeButton: { stringValue: '×' } } } },
      updatedAt: { timestampValue: '2026-12-01T00:00:00Z' },
    })).toEqual({ stand: 5000, icons: { closeButton: '×' }, updatedAt: null });
  });
});

describe('schreibe', () => {
  let ordner;
  beforeEach(() => { ordner = fs.mkdtempSync(path.join(os.tmpdir(), 'lade-icons-')); });
  afterEach(() => { fs.rmSync(ordner, { recursive: true, force: true }); });

  it('legt Originale, kleine Icons und Logos getrennt ab und nennt sie in der Übersicht', () => {
    const uebersicht = schreibe(ordner, {
      originale: { closeButton: PNG, nurVerwaltung: PNG },
      kleine: { closeButton: PNG, emoji: '🍳' },
      logos: { appLogoImage: PNG, appLogoImageUrl: 'https://example.com/logo.png' },
    });

    expect(uebersicht).toEqual({
      closeButton: { original: path.join('original', 'closeButton.png'), klein: path.join('klein', 'closeButton.png') },
      nurVerwaltung: { original: path.join('original', 'nurVerwaltung.png') },
      emoji: { text: '🍳' },
      appLogoImage: { logo: path.join('logo', 'appLogoImage.png') },
      appLogoImageUrl: { adresse: 'https://example.com/logo.png' },
    });
    expect(fs.readFileSync(path.join(ordner, 'original', 'closeButton.png'))).toEqual(Buffer.from('bild'));
    expect(JSON.parse(fs.readFileSync(path.join(ordner, 'uebersicht.json'), 'utf8'))).toEqual(uebersicht);
  });
});
