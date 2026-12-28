import fs from 'fs';
import path from 'path';

// Schrift, Größe und Farbe setzt der Aufrufer (z. B. der orange Slogan im Header). Setzt HandschriftText selbst eine
// Farbe, geht der Slogan in einem der beiden Modi verloren.
describe('HandschriftText CSS', () => {
  const css = fs.readFileSync(path.join(__dirname, 'HandschriftText.css'), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '');

  test('setzt keine eigene Farbe, alle Teile erben die des Aufrufers', () => {
    const farbig = [...css.matchAll(/([^{}]+)\{([^}]*)\}/g)]
      .filter(([, , inhalt]) => /(^|[;\s])color:/.test(inhalt)).map(([, selektor]) => selektor.trim());
    expect(farbig).toEqual([]);
  });
});
