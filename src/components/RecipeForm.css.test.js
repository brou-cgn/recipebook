import fs from 'fs';
import path from 'path';

// Überschriften in Zutaten- und Schrittliste des Rezeptformulars sehen gleich aus. Die Zutat-Überschrift
// ist ein input, und für input setzt darkMode.css eine Sammelregel mit drei :not(), die eine gewöhnliche
// Regel überstimmt (Zutat-Überschrift weiß auf Grau statt in der Überschriftenfarbe wie die Schritte).
describe('RecipeForm CSS: Überschriften in Zutaten und Schritten', () => {
  const css = fs.readFileSync(path.join(__dirname, 'RecipeForm.css'), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '');
  const darkCss = fs.readFileSync(path.join(__dirname, '..', 'darkMode.css'), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '');

  const rule = (selector) => {
    const escaped = selector.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const match = css.match(new RegExp(`(?:^|\\})\\s*${escaped}\\s*\\{([\\s\\S]*?)\\}`, 'm'));
    return match ? match[1] : '';
  };

  // Spezifität [IDs, Klassen/Attribute/Pseudoklassen, Elemente]; :not(x) zählt wie x.
  const specificity = (selector) => {
    const s = selector.replace(/:not\(([^)]*)\)/g, ' $1');
    const ids = (s.match(/#[\w-]+/g) || []).length;
    const classes = (s.match(/\.[\w-]+|\[[^\]]+\]|:(?!:)[\w-]+/g) || []).length;
    const elements = (s.replace(/\[[^\]]+\]/g, '').match(/(^|[\s>+~])[a-z][\w-]*/gi) || []).length;
    return [ids, classes, elements];
  };
  const greater = (a, b) => a[0] - b[0] || a[1] - b[1] || a[2] - b[2];

  const HEADING_INPUT = '.form-list-item.heading-item .input-wrapper.has-drag-handle input.heading-input';

  test('die Zutat-Überschrift (input) schlägt die Dunkel-Sammelregel für Eingabefelder', () => {
    const darkInput = darkCss.match(/\[data-theme="dark"\] input(?::not\([^)]*\))+(?=\s*,)/);
    expect(darkInput).not.toBeNull();
    expect(specificity(darkInput[0])).toEqual([0, 4, 1]);
    expect(greater(specificity(HEADING_INPUT), specificity(darkInput[0]))).toBeGreaterThan(0);
  });

  test('Zutat- und Schritt-Überschrift nutzen dieselben Tokens für Schrift, Fläche und Rahmen', () => {
    const shared = rule('.form-list-item.heading-item input,\n.form-list-item.heading-item textarea');
    const input = rule(HEADING_INPUT);
    expect(shared).toContain('color: var(--color-heading);');
    expect(shared).toContain('border-color: var(--color-heading-field-border);');
    expect(shared).toContain('background: transparent;');
    expect(input).toContain('color: var(--color-heading);');
    expect(input).toContain('border-color: var(--color-heading-field-border);');
    expect(input).toContain('background: transparent;');
  });
});
