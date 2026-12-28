import fs from 'fs';
import path from 'path';

describe('SprachWahl CSS', () => {
  const css = fs.readFileSync(path.join(__dirname, 'SprachWahl.css'), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '');
  const regeln = [...css.matchAll(/([^{}]+)\{([^}]*)\}/g)].map(([, selektoren, inhalt]) => ({
    selektoren: selektoren.split(',').map((s) => s.trim()),
    inhalt,
  }));
  const farbeFuer = (klasse) => regeln
    .filter(({ inhalt }) => /(^|;|\s)color:/.test(inhalt))
    .flatMap(({ selektoren }) => selektoren)
    .filter((selektor) => selektor.endsWith(`.${klasse}`));

  test('Hülle und Name übernehmen die Farbe der Zeile, damit die aktive Sprache orange ist', () => {
    expect(farbeFuer('sprachwahl-zeile__text')).toEqual([]);
    expect(farbeFuer('sprachwahl-zeile__name')).toEqual([]);
  });

  test('die aktive Zeile färbt sich mit dem Akzent für Text', () => {
    const aktiv = regeln.find(({ selektoren, inhalt }) => selektoren.includes('.sprachwahl-zeile--aktiv') && /color:/.test(inhalt));
    expect(aktiv.inhalt).toMatch(/color:\s*var\(--color-accent-text\)/);
  });
});
