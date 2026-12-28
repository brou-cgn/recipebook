/**
 * Macht aus einer gewählten Bilddatei das Profilfoto: quadratisch, klein und neu kodiert. Dabei fallen Aufnahmeort und
 * andere Angaben der Kamera weg (Tech-Check S46).
 */
import { BILD_TYPEN, bildFehler } from './imageUtils';

/** Kantenlänge in Pixeln: Der größte Kreis hat 80 px, auf einem Handy mit dreifacher Dichte also 240. */
export const PROFILFOTO_KANTE = 320;
const QUALITAET = 0.85;

/**
 * Größtes Quadrat im Bild: im Querformat aus der Mitte, im Hochformat etwas darüber, denn dort ist das Gesicht.
 * @returns {{x: number, y: number, kante: number}}
 */
export function quadratAusschnitt(breite, hoehe) {
  const kante = Math.min(breite, hoehe);
  return { x: (breite - kante) / 2, y: (hoehe - kante) / 3, kante };
}

const ladeBild = (url) => new Promise((resolve, reject) => {
  const img = new Image();
  img.onload = () => resolve(img);
  img.onerror = () => reject(new Error('Bild nicht lesbar'));
  img.src = url;
});

/**
 * Anders als beim Rezeptfoto gibt es keine Obergrenze für die Datei: Hochgeladen wird nur das kleine Ergebnis.
 * @param {File} datei
 * @returns {Promise<string>} JPEG als Data-URL
 * @throws {Error} mit Schlüssel aus src/i18n/texte/allgemein.js (bildFehler)
 */
export async function erstelleProfilfoto(datei) {
  if (!datei) throw bildFehler('bildFehlt');
  if (!BILD_TYPEN.includes(datei.type)) throw bildFehler('bildTypUngueltig');

  const url = URL.createObjectURL(datei);
  try {
    const img = await ladeBild(url);
    const { x, y, kante } = quadratAusschnitt(img.width, img.height);
    const canvas = document.createElement('canvas');
    canvas.width = PROFILFOTO_KANTE;
    canvas.height = PROFILFOTO_KANTE;
    const ctx = canvas.getContext('2d');
    // JPEG kennt keine Durchsichtigkeit, ohne Grund würde sie schwarz
    ctx.fillStyle = 'white';
    ctx.fillRect(0, 0, PROFILFOTO_KANTE, PROFILFOTO_KANTE);
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(img, x, y, kante, kante, 0, 0, PROFILFOTO_KANTE, PROFILFOTO_KANTE);
    return canvas.toDataURL('image/jpeg', QUALITAET);
  } catch (error) {
    throw bildFehler('bildHochladenFehlgeschlagen', { cause: error });
  } finally {
    URL.revokeObjectURL(url);
  }
}
