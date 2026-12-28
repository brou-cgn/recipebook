import fs from 'fs';
import path from 'path';

// Überschriften in Zutaten- und Schrittliste des Rezeptformulars sehen gleich aus, obwohl die eine ein input ist und die
// andere eine textarea. Eine Regel für beide; die Grundregel für Felder im Dunkelmodus (darkMode.css) wiegt nichts.
describe('RecipeForm CSS: Überschriften in Zutaten und Schritten', () => {
  const css = fs.readFileSync(path.join(__dirname, 'RecipeForm.css'), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '');
  const regeln = [...css.matchAll(/([^{}]+)\{([^{}]*)\}/g)].map(([, kopf, rumpf]) => [kopf.trim().replace(/\s+/g, ' '), rumpf]);

  test('beide nutzen dieselben Tokens für Schrift, Fläche und Rahmen', () => {
    const [, rumpf] = regeln.find(([kopf]) => kopf === '.form-list-item.heading-item input, .form-list-item.heading-item textarea');
    expect(rumpf).toContain('color: var(--color-heading);');
    expect(rumpf).toContain('border-color: var(--color-heading-field-border);');
    expect(rumpf).toContain('background: transparent;');
  });

  test('keine zweite Regel färbt nur eine der beiden', () => {
    const farben = regeln.filter(([kopf, rumpf]) => /heading-(item|input)/.test(kopf) && /(^|[;\s])(color|background|border-color):/.test(rumpf))
      .map(([kopf]) => kopf);
    expect(farben).toEqual(['.form-list-item.heading-item', '.form-list-item.heading-item input, .form-list-item.heading-item textarea', '.heading-input::placeholder']);
  });
});
