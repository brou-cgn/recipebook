/**
 * Schreibt eine PDF-Datei, deren Seiten aus je einem JPEG bestehen (druckPdf.js). Mehr braucht der Druck auf dem iPhone
 * nicht, dafür lohnt keine Bibliothek. Rein, ohne DOM.
 */
const PUNKT_JE_CM = 72 / 2.54;
const punkt = (cm) => (cm * PUNKT_JE_CM).toFixed(2);

/** Text als UTF-16 in Hex, damit Umlaute im Titel stimmen */
const hexText = (text) => `<FEFF${Array.from({ length: text.length }, (_, i) => text.charCodeAt(i).toString(16).padStart(4, '0')).join('')}>`;

/**
 * @param {Array<{jpeg: Uint8Array, breite: number, hoehe: number}>} seiten - breite und hoehe in Bildpunkten
 * @param {{breiteCm: number, hoeheCm: number, titel?: string}} papier
 * @returns {Uint8Array}
 */
export function baueBildPdf(seiten, { breiteCm, hoeheCm, titel = '' }) {
  const teile = [];
  const stellen = [];
  let laenge = 0;
  const schreibe = (inhalt) => {
    const bytes = typeof inhalt === 'string' ? Uint8Array.from(inhalt, (z) => z.charCodeAt(0)) : inhalt;
    teile.push(bytes);
    laenge += bytes.length;
  };
  /** Objekte haben die Nummern 1, 2, 3, … in der Reihenfolge, in der sie geschrieben werden */
  const objekt = (kopf, strom) => {
    stellen.push(laenge);
    schreibe(`${stellen.length} 0 obj\n${kopf}\n`);
    if (strom) {
      schreibe('stream\n');
      schreibe(strom);
      schreibe('\nendstream\n');
    }
    schreibe('endobj\n');
  };
  const [b, h] = [punkt(breiteCm), punkt(hoeheCm)];
  const ersteSeite = 4; // davor Katalog, Seitenbaum und Titel; je Seite drei Objekte: Seite, Inhalt, Bild

  schreibe('%PDF-1.4\n%\xe2\xe3\xcf\xd3\n');
  objekt('<< /Type /Catalog /Pages 2 0 R >>');
  objekt(`<< /Type /Pages /Count ${seiten.length} /Kids [${seiten.map((_, i) => `${ersteSeite + i * 3} 0 R`).join(' ')}] >>`);
  objekt(`<< /Title ${hexText(titel)} >>`);
  seiten.forEach(({ jpeg, breite, hoehe }, i) => {
    const nr = ersteSeite + i * 3;
    const inhalt = `q ${b} 0 0 ${h} 0 0 cm /Bild Do Q`;
    objekt(`<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${b} ${h}] /Resources << /XObject << /Bild ${nr + 2} 0 R >> >> /Contents ${nr + 1} 0 R >>`);
    objekt(`<< /Length ${inhalt.length} >>`, inhalt);
    objekt(
      `<< /Type /XObject /Subtype /Image /Width ${breite} /Height ${hoehe} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${jpeg.length} >>`,
      jpeg,
    );
  });

  const verzeichnis = laenge;
  const zeile = (text) => `${text} \n`;
  schreibe(`xref\n0 ${stellen.length + 1}\n${zeile('0000000000 65535 f')}${stellen.map((s) => zeile(`${String(s).padStart(10, '0')} 00000 n`)).join('')}`);
  schreibe(`trailer\n<< /Size ${stellen.length + 1} /Root 1 0 R /Info 3 0 R >>\nstartxref\n${verzeichnis}\n%%EOF\n`);

  const datei = new Uint8Array(laenge);
  let stelle = 0;
  teile.forEach((bytes) => {
    datei.set(bytes, stelle);
    stelle += bytes.length;
  });
  return datei;
}
