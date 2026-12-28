/**
 * Fotos ohne Aufnahmeort (Tech-Check S46): dieselben Fälle für beide Seiten, die App (src/utils/bildMetadaten.js) und
 * die Functions (functions/shared/bildMetadaten.js). Dazu der Vergleich der beiden Dateien selbst.
 */
import fs from 'fs';
import path from 'path';
import { ohneMetadaten } from './bildMetadaten';

const functionsSeite = require('../../functions/shared/bildMetadaten');

const bytes = (...teile) => Uint8Array.from(teile.flatMap((teil) => (
  typeof teil === 'string' ? [...teil].map((zeichen) => zeichen.charCodeAt(0)) : [...teil]
)));
const alsText = (b) => [...b].map((byte) => String.fromCharCode(byte)).join('');
const u16 = (zahl) => [zahl >> 8, zahl & 0xFF];
const u32 = (zahl) => [(zahl >>> 24) & 0xFF, (zahl >>> 16) & 0xFF, (zahl >>> 8) & 0xFF, zahl & 0xFF];

const KOORDINATEN = 'BREITE50.9375LAENGE6.9603';
const abschnitt = (kennung, ...inhalt) => {
  const daten = bytes(...inhalt);
  return bytes([0xFF, kennung], u16(daten.length + 2), daten);
};
/** Exif mit Kamera, Drehung und Ortsangaben, in beiden Schreibweisen (iPhone: MM, viele Android-Handys: II). */
const exif = (drehung, ordnung = 'MM') => {
  const z = (zahl, laenge) => {
    const gross = laenge === 2 ? u16(zahl) : u32(zahl);
    return ordnung === 'MM' ? gross : gross.reverse();
  };
  return abschnitt(0xE1, 'Exif\0\0', ordnung, z(0x2A, 2), z(8, 4),
    z(3, 2),
    z(0x010F, 2), z(2, 2), z(5, 4), z(50, 4),
    z(0x0112, 2), z(3, 2), z(1, 4), z(drehung, 2), [0, 0],
    z(0x8825, 2), z(4, 2), z(1, 4), z(56, 4),
    z(0, 4), 'Apple\0', KOORDINATEN);
};
const xmp = (inhalt) => abschnitt(0xE1, 'http://ns.adobe.com/xap/1.0/\0', inhalt);
const farbprofil = abschnitt(0xE2, 'ICC_PROFILE\0\x01\x01', 'Display P3');
const hdrLage = abschnitt(0xE2, 'MPF\0', 'Abstand zum HDR-Bild');
const adobe = abschnitt(0xEE, 'Adobe\0', [0x64, 0, 0, 0, 0, 1]);
// Bilddaten mit FF 00 (ein gewöhnliches Byte) und einer Neustart-Marke, dahinter ein zweiter Durchlauf
const bild = bytes(
  abschnitt(0xDB, 'Quantisierung'), abschnitt(0xC2, 'Rahmen'),
  abschnitt(0xDA, 'Kopf1'), [1, 2, 0xFF, 0, 3, 0xFF, 0xD0, 4, 5],
  abschnitt(0xC4, 'Huffman'), abschnitt(0xDA, 'Kopf2'), [6, 7, 0xFF, 0, 8],
);
const SOI = [0xFF, 0xD8];
const EOI = [0xFF, 0xD9];

describe.each([
  ['App', ohneMetadaten],
  ['Functions', functionsSeite.ohneMetadaten],
])('ohneMetadaten (%s)', (_seite, entferne) => {
  test.each(['MM', 'II'])('JPEG: Ort, Kamera und Zeit gehen, Drehung und Bild bleiben (%s)', (ordnung) => {
    const vorher = bytes(
      SOI, abschnitt(0xE0, 'JFIF\0', [1, 1]), exif(6, ordnung),
      xmp(`<x photoshop:DateCreated="2026-12-24" exif:GPSLatitude="${KOORDINATEN}"/>`),
      farbprofil, adobe, abschnitt(0xED, 'Photoshop 3.0\0', KOORDINATEN), abschnitt(0xE6, 'GoPro\0', KOORDINATEN),
      abschnitt(0xFE, `Kommentar ${KOORDINATEN}`), bild, EOI,
    );
    const nachher = entferne(vorher);

    // Gleich lang, nichts verschoben: Das HDR-Bild wird über seinen Abstand gefunden
    expect(nachher).toHaveLength(vorher.length);
    const inhalt = alsText(nachher);
    for (const angabe of ['BREITE', 'Apple', 'DateCreated', 'GPS', 'Photoshop', 'GoPro', 'Kommentar']) {
      expect(inhalt).not.toContain(angabe);
    }
    expect(inhalt).toContain(alsText(farbprofil));
    expect(inhalt).toContain(alsText(adobe));
    expect(inhalt).toContain('JFIF');
    expect(inhalt.endsWith(alsText(bytes(bild, EOI)))).toBe(true);
    // Leeres Exif mit genau einem Eintrag: Drehung = 6
    expect(inhalt).toContain(alsText(bytes(
      'Exif\0\0MM', [0, 0x2A], u32(8), u16(1), u16(0x0112), u16(3), u32(1), u16(6), [0, 0], u32(0),
    )));
  });

  // Auch als Buffer: So kommt die Datei auf dem Server an, und Buffer.slice() kopiert nicht
  test.each([['Uint8Array', (b) => b], ['Buffer', (b) => Buffer.from(b)]])('die Datei des Aufrufers bleibt unberührt (%s)', (_art, alsEingabe) => {
    const vorher = bytes(SOI, exif(1), bild, EOI);
    const eingabe = alsEingabe(vorher);
    expect(alsText(entferne(eingabe))).not.toContain('Apple');
    expect(alsText(eingabe)).toBe(alsText(vorher));
  });

  test('iPhone mit HDR: Das zweite Bild bleibt an seinem Platz, ohne eigene Ortsangaben; was danach kommt, fällt weg', () => {
    const hdrAngaben = `<x HDRGainMap:HDRGainMapVersion="131072" exif:GPSLatitude="${KOORDINATEN}"><exif:GPSLongitude>${KOORDINATEN}</exif:GPSLongitude></x>`;
    const erstes = bytes(SOI, exif(1), hdrLage, bild, EOI);
    const zweites = bytes(SOI, xmp(hdrAngaben), abschnitt(0xE2, 'urn:iso:std:iso:ts:21496:-1\0'), bild, EOI);
    const nachher = entferne(bytes(erstes, zweites, 'ftypmp42 Bewegungsfoto', KOORDINATEN));

    expect(nachher).toHaveLength(erstes.length + zweites.length);
    const inhalt = alsText(nachher);
    expect(inhalt.slice(erstes.length, erstes.length + 2)).toBe(alsText(bytes(SOI)));
    expect(inhalt).toContain('MPF\0Abstand zum HDR-Bild');
    expect(inhalt).toContain('HDRGainMap:HDRGainMapVersion="131072"');
    expect(inhalt).toContain('urn:iso:std:iso:ts:21496:-1');
    expect(inhalt).not.toContain('BREITE');
    expect(inhalt).not.toContain('Bewegungsfoto');
  });

  test('PNG: Textfelder und Exif gehen, die übrigen Abschnitte bleiben Byte für Byte', () => {
    const teil = (art, inhalt) => bytes(u32(inhalt.length), art, inhalt, [9, 9, 9, 9]);
    const kopf = bytes([0x89], 'PNG\r\n\x1a\n');
    const nachher = entferne(bytes(
      kopf, teil('IHDR', 'Kopf'), teil('eXIf', KOORDINATEN), teil('tEXt', KOORDINATEN), teil('iTXt', KOORDINATEN),
      teil('iCCP', 'Farbe'), teil('IDAT', 'Bild'), teil('tIME', 'Zeit'), teil('IEND', ''), 'Anhang',
    ));
    expect(alsText(nachher)).toBe(alsText(bytes(
      kopf, teil('IHDR', 'Kopf'), teil('iCCP', 'Farbe'), teil('IDAT', 'Bild'), teil('IEND', ''),
    )));
  });

  test('WebP: Exif und XMP gehen, Länge und Merker stimmen danach', () => {
    const teil = (art, inhalt) => {
      const daten = bytes(inhalt);
      return bytes(art, u32(daten.length).reverse(), daten, daten.length % 2 ? [0] : []);
    };
    const datei = (...teile) => {
      const rest = bytes('WEBP', ...teile);
      return bytes('RIFF', u32(rest.length).reverse(), rest);
    };
    const maße = [0, 0, 0, 7, 0, 0, 7, 0, 0];
    const nachher = entferne(datei(
      teil('VP8X', [0x3C, ...maße]), teil('ICCP', 'Farbe'), teil('VP8 ', 'Bild'), teil('EXIF', KOORDINATEN), teil('XMP ', KOORDINATEN),
    ));
    expect(alsText(nachher)).toBe(alsText(datei(teil('VP8X', [0x30, ...maße]), teil('ICCP', 'Farbe'), teil('VP8 ', 'Bild'))));
  });

  test.each([
    ['GIF', bytes('GIF89a', KOORDINATEN)],
    ['abgeschnittenes JPEG', bytes(SOI, exif(1), bild)],
    ['JPEG mit falscher Länge', bytes(SOI, [0xFF, 0xE1, 0xFF, 0xFF], 'Exif\0\0')],
    ['abgeschnittenes PNG', bytes([0x89], 'PNG\r\n\x1a\n', u32(900), 'IDAT')],
    ['etwas anderes', bytes('kein Bild')],
    ['leer', bytes()],
  ])('%s: null, der Aufrufer entscheidet', (_name, datei) => {
    expect(entferne(datei)).toBeNull();
  });
});

test('src/utils/bildMetadaten.js und functions/shared/bildMetadaten.js haben denselben Code', () => {
  // Kopfkommentar, export-Schlüsselwörter und die module.exports-Zeile weg; der Rest muss gleich sein.
  const rumpf = (datei) => fs.readFileSync(path.join(__dirname, datei), 'utf8')
    .replace(/^\/\*\*[\s\S]*?\*\/\n/, '')
    .replace(/^export /gm, '')
    .replace(/\nmodule\.exports = .*\n$/, '')
    .trimEnd();
  expect(rumpf('bildMetadaten.js')).toBe(rumpf('../../functions/shared/bildMetadaten.js'));
});
