/**
 * Entfernt aus einer Bilddatei, was nicht zum Bild gehört: Aufnahmeort, Aufnahmezeit, Kamera, Bearbeitungsverlauf
 * (Tech-Check S46). Rezept- und Getränkefotos sind öffentlich abrufbar, und Handys schreiben die Koordinaten der
 * eigenen Küche hinein.
 *
 * Das Bild wird dafür nicht neu kodiert, es verliert also nichts. Bei JPEG werden die Angaben nicht herausgeschnitten,
 * sondern an Ort und Stelle überschrieben: Ein iPhone-Foto trägt hinter dem Bild ein zweites für die HDR-Darstellung,
 * und dessen Platz steht als Abstand in der Datei. Was dahinter noch kommt (etwa das kurze Video eines
 * Bewegungsfotos), fällt weg.
 *
 * Gegenstück in den Functions: functions/shared/bildMetadaten.js mit demselben Code (App und Functions werden getrennt
 * gebaut). src/utils/bildMetadaten.test.js prüft beide Seiten: Wer hier etwas ändert, ändert es dort genauso.
 */

/** Bytes als Text, ein Zeichen je Byte: So stimmen Fundstellen im Text und in der Datei überein. */
const text = (b, ab, laenge) => {
  let ergebnis = '';
  for (let i = ab; i < Math.min(ab + laenge, b.length); i++) ergebnis += String.fromCharCode(b[i]);
  return ergebnis;
};
const u16 = (b, i, klein) => (klein ? b[i] | (b[i + 1] << 8) : (b[i] << 8) | b[i + 1]);
const u32 = (b, i, klein) => (klein
  ? b[i] + b[i + 1] * 0x100 + b[i + 2] * 0x10000 + b[i + 3] * 0x1000000
  : b[i] * 0x1000000 + b[i + 1] * 0x10000 + b[i + 2] * 0x100 + b[i + 3]);

const APP0 = 0xE0;
const APP1 = 0xE1;
const APP15 = 0xEF;
const SOS = 0xDA;
const EOI = 0xD9;
const KOMMENTAR = 0xFE;
// Was ein Bild zum Anzeigen braucht: Dateikopf, Farbprofil, Lage und Umrechnung des HDR-Bilds, HDR-Kurve, Farbraum
const ZUM_BILD = ['JFIF', 'JFXX', 'ICC_PROFILE', 'MPF', 'urn:iso:', 'AROT', 'Adobe'];
const EXIF = 'Exif\0\0';
const XMP = 'http://ns.adobe.com/xap/1.0/\0';
const DREHUNG = 0x0112;

/** Die Drehung aus einem Exif-Block (1 bis 8), sonst 1: Sie gehört zum Bild, ohne sie läge ein Hochformat quer. */
function leseDrehung(b, ab, ende) {
  const klein = text(b, ab, 2) === 'II';
  if (ab + 8 > ende || (!klein && text(b, ab, 2) !== 'MM')) return 1;
  const ifd = ab + u32(b, ab + 4, klein);
  if (ifd + 2 > ende) return 1;
  for (let i = 0; i < u16(b, ifd, klein); i++) {
    const eintrag = ifd + 2 + i * 12;
    if (eintrag + 12 > ende) return 1;
    if (u16(b, eintrag, klein) === DREHUNG) {
      const drehung = u16(b, eintrag + 8, klein);
      return drehung >= 1 && drehung <= 8 ? drehung : 1;
    }
  }
  return 1;
}

/** Überschreibt einen Exif-Block mit einem leeren, der nur noch die Drehung kennt. */
function leereExif(b, ab, ende) {
  const drehung = leseDrehung(b, ab, ende);
  b.fill(0, ab, ende);
  // Kopf „MM“, Verzeichnis ab Byte 8 mit einem Eintrag: Drehung, SHORT, 1 Wert
  const leer = [0x4D, 0x4D, 0, 0x2A, 0, 0, 0, 8, 0, 1, DREHUNG >> 8, DREHUNG & 0xFF, 0, 3, 0, 0, 0, 1, 0, drehung];
  if (ende - ab >= leer.length + 6) b.set(leer, ab);
}

/** Überschreibt, was in einem Abschnitt der JPEG-Datei nicht zum Bild gehört. */
function leereAbschnitt(b, kennung, ab, ende) {
  if (kennung === APP1 && text(b, ab, EXIF.length) === EXIF) {
    leereExif(b, ab + EXIF.length, ende);
  } else if (kennung === APP1 && text(b, ab, XMP.length) === XMP) {
    // Neuere Fotos beschreiben hier ihr HDR-Bild; das bleibt, nur Ortsangaben gehen
    const inhalt = text(b, ab, ende - ab);
    if (/hdrgm:|HDRGainMap/.test(inhalt)) {
      for (const treffer of inhalt.matchAll(/(GPS\w+)(="|='|>)([^"'<]*)/g)) {
        const wert = ab + treffer.index + treffer[1].length + treffer[2].length;
        b.fill(0x20, wert, wert + treffer[3].length);
      }
    } else {
      b.fill(0x20, ab + XMP.length, ende);
    }
  } else if (kennung === KOMMENTAR) {
    b.fill(0x20, ab, ende);
  } else if (kennung >= APP0 && kennung <= APP15) {
    const name = text(b, ab, 12);
    if (!ZUM_BILD.some((erlaubt) => name.startsWith(erlaubt))) b.fill(0, ab, ende);
  }
}

/**
 * Leert die Angaben eines JPEG-Bilds ab `start` und gibt die Stelle hinter seinem Ende zurück.
 * @throws wenn der Aufbau nicht stimmt
 */
function leereJpegBild(b, start) {
  let i = start + 2;
  while (i + 4 <= b.length) {
    if (b[i] !== 0xFF) throw new Error('JPEG: Abschnitt erwartet');
    const kennung = b[i + 1];
    if (kennung === EOI) return i + 2;
    if (kennung === 0xFF) {
      i += 1; // Füllbyte
    } else {
      const ende = i + 2 + u16(b, i + 2);
      if (ende < i + 4 || ende > b.length) throw new Error('JPEG: Abschnitt zu lang');
      leereAbschnitt(b, kennung, i + 4, ende);
      i = ende;
      if (kennung === SOS) {
        // Bilddaten: bis zum nächsten Abschnitt. FF 00 ist ein gewöhnliches Byte, FF D0 bis D7 eine Marke darin
        while (i + 1 < b.length && (b[i] !== 0xFF || b[i + 1] === 0 || (b[i + 1] >= 0xD0 && b[i + 1] <= 0xD7))) i += 1;
      }
    }
  }
  if (b[i] === 0xFF && b[i + 1] === EOI) return i + 2;
  throw new Error('JPEG: kein Ende gefunden');
}

const istJpeg = (b, ab = 0) => b[ab] === 0xFF && b[ab + 1] === 0xD8 && b[ab + 2] === 0xFF;

function jpegOhneMetadaten(b) {
  let ende = leereJpegBild(b, 0);
  // Direkt dahinter liegende Bilder gehören dazu (HDR), alles andere nicht
  while (istJpeg(b, ende)) {
    try {
      ende = leereJpegBild(b, ende);
    } catch {
      break;
    }
  }
  return b.subarray(0, ende);
}

function zusammen(teile) {
  const alles = new Uint8Array(teile.reduce((summe, teil) => summe + teil.length, 0));
  let ab = 0;
  teile.forEach((teil) => {
    alles.set(teil, ab);
    ab += teil.length;
  });
  return alles;
}

const PNG_KOPF = '\x89PNG\r\n\x1a\n';
const PNG_ANGABEN = new Set(['eXIf', 'tEXt', 'iTXt', 'zTXt', 'tIME']);

function pngOhneMetadaten(b) {
  const teile = [b.subarray(0, 8)];
  for (let i = 8; i + 12 <= b.length;) {
    const ende = i + 12 + u32(b, i);
    const art = text(b, i + 4, 4);
    if (ende > b.length) throw new Error('PNG: Abschnitt zu lang');
    if (!PNG_ANGABEN.has(art)) teile.push(b.subarray(i, ende));
    if (art === 'IEND') return zusammen(teile);
    i = ende;
  }
  throw new Error('PNG: kein Ende gefunden');
}

function webpOhneMetadaten(b) {
  const teile = [b.slice(0, 12)];
  const dateiEnde = Math.min(b.length, 8 + u32(b, 4, true));
  for (let i = 12; i + 8 <= dateiEnde;) {
    const laenge = u32(b, i + 4, true);
    const ende = i + 8 + laenge + (laenge % 2);
    const art = text(b, i, 4);
    if (i + 8 + laenge > b.length) throw new Error('WebP: Abschnitt zu lang');
    if (art === 'VP8X') {
      const kopf = b.slice(i, ende);
      kopf[8] &= ~0x0C; // Merker „enthält Exif“ und „enthält XMP“
      teile.push(kopf);
    } else if (art !== 'EXIF' && art !== 'XMP ') {
      teile.push(b.subarray(i, ende));
    }
    i = ende;
  }
  const alles = zusammen(teile);
  new DataView(alles.buffer).setUint32(4, alles.length - 8, true);
  return alles;
}

/**
 * @param {Uint8Array} bytes - Inhalt der Bilddatei
 * @returns {Uint8Array|null} die Datei ohne Angaben; null bei einem anderen Format (etwa GIF) oder beschädigtem Aufbau
 */
export function ohneMetadaten(bytes) {
  // Kopie, die Datei des Aufrufers bleibt unberührt. Nicht slice(): Bei einem Buffer (Node) teilt es den Speicher
  const b = new Uint8Array(bytes);
  try {
    if (istJpeg(b)) return jpegOhneMetadaten(b);
    if (text(b, 0, 8) === PNG_KOPF) return pngOhneMetadaten(b);
    if (text(b, 0, 4) === 'RIFF' && text(b, 8, 4) === 'WEBP') return webpOhneMetadaten(b);
  } catch {
    // Aufbau nicht verstanden: Der Aufrufer entscheidet
  }
  return null;
}
