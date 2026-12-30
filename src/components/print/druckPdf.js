import { brichUm } from './seitenumbruch';
import { CM_TO_PX } from './usePreviewScale';
import { baueBildPdf } from '../../utils/print/bildPdf';

const CM_JE_ZOLL = 2.54;
const DPI = 300;
// Größere Flächen zeichnet iOS nicht (Grenze 16,7 Mio. Bildpunkte je Canvas)
const HOECHSTENS_PIXEL = 16e6;
const JPEG_GUETE = 0.92;
const FOTO_TIMEOUT_MS = 5000;

/** Regeln, die das Blatt braucht: Tokens, box-sizing und alles aus FlowPage.css und PrintPage.css */
const BLATT_REGEL = /^(?:\*|:root)\s*\{|\.pp[fv]-/;

export const withTimeout = (promise, ms) =>
  Promise.race([promise, new Promise((resolve) => setTimeout(resolve, ms))]);

function blattCss() {
  return Array.from(document.styleSheets).flatMap((sheet) => {
    try {
      return Array.from(sheet.cssRules, (regel) => regel.cssText).filter((text) => BLATT_REGEL.test(text));
    } catch {
      return []; // fremde Herkunft: gehört nicht zum Blatt
    }
  }).join('\n');
}

/** Das Foto noch einmal, lesbar für das Canvas (mit CORS); null, wenn das nicht geht. Dann fehlt es auf dem Blatt */
async function ladeFoto(img) {
  const bild = new Image();
  bild.crossOrigin = 'anonymous';
  bild.src = img.src;
  try {
    await withTimeout(bild.decode(), FOTO_TIMEOUT_MS);
    return bild.naturalWidth > 0 ? bild : null;
  } catch {
    return null;
  }
}

/** Zeichnet ein Foto wie `object-fit: cover` mit runden Ecken */
function zeichneFoto(ctx, { bild, links, oben, breite, hoehe, radius }) {
  const faktor = Math.max(breite / bild.naturalWidth, hoehe / bild.naturalHeight);
  const [b, h] = [breite / faktor, hoehe / faktor];
  ctx.save();
  ctx.beginPath();
  ctx.roundRect(links, oben, breite, hoehe, radius);
  ctx.clip();
  ctx.drawImage(bild, (bild.naturalWidth - b) / 2, (bild.naturalHeight - h) / 2, b, h, links, oben, breite, hoehe);
  ctx.restore();
}

/**
 * Das Blatt ohne seine Fotos als Bild (SVG mit foreignObject, bleibt in jeder Größe scharf). Als data:-Adresse: Mit einer
 * blob:-Adresse gibt Safari das Canvas danach nicht mehr heraus. Die Fotos zeichnet zeichneFoto, denn in einem solchen
 * Bild lädt Safari sie nicht verlässlich. Links und rechts bleibt `rand` frei, dort stehen breite Nummern (1.10.).
 */
async function blattAlsBild(sheet, { breite, hoehe, rand }) {
  const kopie = sheet.cloneNode(true);
  const originale = sheet.querySelectorAll('img');
  kopie.querySelectorAll('img').forEach((img, i) => {
    const platz = document.createElement('div');
    const { width, height } = originale[i].getBoundingClientRect();
    platz.style.cssText = `width:${width}px;height:${height}px`;
    img.replaceWith(platz);
  });
  const rahmen = document.createElement('div');
  rahmen.style.padding = `0 ${rand}px`;
  const style = document.createElement('style');
  style.textContent = blattCss();
  rahmen.append(style, kopie);
  const html = new XMLSerializer().serializeToString(rahmen)
    // In XML verboten, in kopierten Rezepttexten möglich: Steuerzeichen und halbe Emojis
    // eslint-disable-next-line no-control-regex
    .replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\ufffe\uffff]|[\ud800-\udfff]/gu, '');
  const bild = new Image();
  bild.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(
    `<svg xmlns="http://www.w3.org/2000/svg" width="${breite}" height="${hoehe}"><foreignObject width="100%" height="100%">${html}</foreignObject></svg>`,
  )}`;
  await bild.decode();
  return bild;
}

const alsJpeg = (canvas) => new Promise((resolve, reject) => {
  canvas.toBlob((blob) => (blob ? resolve(blob.arrayBuffer().then((puffer) => new Uint8Array(puffer))) : reject(new Error('Seite nicht gezeichnet'))), 'image/jpeg', JPEG_GUETE);
});

/** Dateiname aus dem Rezepttitel, ohne Zeichen, die ein Dateisystem nicht nimmt */
const dateiname = (titel) => `${titel.replace(/[\\/:*?"<>|\s]+/g, ' ').trim().slice(0, 80) || 'Rezept'}.pdf`;

/**
 * Das Blatt als PDF, für Geräte, auf denen eine Webseite nicht drucken kann (printRunner.js). Gezeichnet wird, was sonst
 * gedruckt würde: das .ppf-sheet aus PrintPage, seitenweise mit 300 dpi. Der Text ist deshalb Teil des Bilds, nicht
 * markierbar.
 *
 * @param {HTMLElement} sheet - .ppf-sheet--print, im Dokument, geladen und mit Layout; der Seitenumbruch verändert es
 * @param {{breiteCm: number, hoeheCm: number, randCm: number, titel: string}} papier
 * @returns {Promise<File>}
 */
export async function erstelleBlattPdf(sheet, { breiteCm, hoeheCm, randCm, titel }) {
  const rand = randCm * CM_TO_PX;
  const seitenhoehe = (hoeheCm - 2 * randCm) * CM_TO_PX;
  const anzahl = brichUm(sheet, seitenhoehe);
  const blatt = sheet.getBoundingClientRect();
  const mass = { breite: breiteCm * CM_TO_PX, hoehe: Math.ceil(blatt.height), rand };
  const fotos = (await Promise.all(Array.from(sheet.querySelectorAll('img'), async (img) => {
    const { left, top, width, height } = img.getBoundingClientRect();
    return {
      bild: await ladeFoto(img), links: left - blatt.left, oben: top - blatt.top, breite: width, hoehe: height,
      radius: parseFloat(getComputedStyle(img).borderRadius) || 0,
    };
  }))).filter((foto) => foto.bild);
  const text = await blattAlsBild(sheet, mass);

  const flaeche = (breiteCm * hoeheCm) / CM_JE_ZOLL ** 2;
  const dpi = Math.min(DPI, Math.floor(Math.sqrt(HOECHSTENS_PIXEL / flaeche)));
  const canvas = document.createElement('canvas');
  canvas.width = Math.round((breiteCm / CM_JE_ZOLL) * dpi);
  canvas.height = Math.round((hoeheCm / CM_JE_ZOLL) * dpi);
  const ctx = canvas.getContext('2d');
  const massstab = canvas.width / mass.breite;

  const seiten = [];
  for (let nr = 0; nr < anzahl; nr += 1) {
    const von = nr * seitenhoehe;
    ctx.save();
    ctx.fillStyle = '#fff';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.scale(massstab, massstab);
    ctx.translate(rand, rand - von);
    ctx.beginPath();
    ctx.rect(-rand, von, mass.breite, seitenhoehe);
    ctx.clip();
    ctx.drawImage(text, -rand, 0, mass.breite, mass.hoehe);
    fotos.forEach((foto) => zeichneFoto(ctx, foto));
    ctx.restore();
    // eslint-disable-next-line no-await-in-loop -- eine Seite nach der anderen, sie teilen sich das Canvas
    seiten.push({ jpeg: await alsJpeg(canvas), breite: canvas.width, hoehe: canvas.height });
  }
  canvas.width = 0; // gibt den Speicher sofort frei, iOS räumt ihn sonst spät auf
  return new File([baueBildPdf(seiten, { breiteCm, hoeheCm, titel })], dateiname(titel), { type: 'application/pdf' });
}
