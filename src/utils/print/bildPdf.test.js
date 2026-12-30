import { baueBildPdf } from './bildPdf';

const text = (bytes) => Array.from(bytes, (b) => String.fromCharCode(b)).join('');
const seite = (n) => ({ jpeg: Uint8Array.from({ length: n }, (_, i) => i % 256), breite: 1654, hoehe: 2339 });

describe('baueBildPdf', () => {
  const pdf = text(baueBildPdf([seite(300), seite(10)], { breiteCm: 21, hoeheCm: 29.7, titel: 'Käse „½“' }));

  test('hat je Bild eine Seite in Papiergröße', () => {
    expect(pdf.startsWith('%PDF-1.4\n')).toBe(true);
    expect(pdf).toContain('/Count 2 /Kids [4 0 R 7 0 R]');
    expect(pdf.match(/\/MediaBox \[0 0 595\.28 841\.89\]/g)).toHaveLength(2);
    expect(pdf).toContain(`/Filter /DCTDecode /Length 300 >>\nstream\n${text(seite(300).jpeg)}\nendstream`);
  });

  test('jeder Eintrag im Verzeichnis zeigt auf sein Objekt', () => {
    const verzeichnis = Number(pdf.match(/startxref\n(\d+)\n%%EOF\n$/)[1]);
    expect(pdf.slice(verzeichnis, verzeichnis + 9)).toBe('xref\n0 10');
    const stellen = [...pdf.slice(verzeichnis).matchAll(/(\d{10}) 00000 n \n/g)].map(([, stelle]) => Number(stelle));
    expect(stellen).toHaveLength(9);
    stellen.forEach((stelle, i) => expect(pdf.slice(stelle)).toMatch(new RegExp(`^${i + 1} 0 obj\\n`)));
  });

  test('der Titel steht als UTF-16, mit Umlauten und Sonderzeichen', () => {
    expect(pdf).toContain('/Title <FEFF004b00e400730065');
  });
});
