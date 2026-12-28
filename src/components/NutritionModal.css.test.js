import fs from 'fs';
import path from 'path';

const getRuleBody = (css, selector) => {
  const escapedSelector = selector.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const match = css.match(new RegExp(`${escapedSelector}\\s*\\{([\\s\\S]*?)\\}`, 'm'));
  return match ? match[1] : '';
};

describe('NutritionModal table spacing styles', () => {
  let css = '';

  beforeAll(() => {
    const cssPath = path.join(__dirname, 'NutritionModal.css');
    css = fs.readFileSync(cssPath, 'utf8');
  });

  test('keeps the nutrition table at full width while separating portion and per-100g columns', () => {
    const tableRule = getRuleBody(css, '.nutrition-values-table');
    const labelColRule = getRuleBody(css, '.nutrition-values-table__col--label');
    const portionColRule = getRuleBody(css, '.nutrition-values-table__col--portion');
    const per100gColRule = getRuleBody(css, '.nutrition-values-table__col--per100g');
    const mergedHeaderRule = getRuleBody(css, '.nutrition-values-table__amount-col--merged');
    const per100gHeaderRule = getRuleBody(css, '.nutrition-values-table__amount-col--per100g');
    const portionValueRule = getRuleBody(css, '.nutrition-values-table__amount--portion');
    const per100gValueRule = getRuleBody(css, '.nutrition-values-table__amount--per100g');

    expect(tableRule).toContain('width: 100%;');
    expect(tableRule).toContain('table-layout: fixed;');
    expect(labelColRule).toContain('width: 44%;');
    expect(portionColRule).toContain('width: 24%;');
    expect(per100gColRule).toContain('width: 32%;');
    expect(mergedHeaderRule).not.toContain('padding-right:');
    expect(mergedHeaderRule).toContain('white-space: nowrap;');
    expect(per100gHeaderRule).toBe('');
    expect(portionValueRule).toContain('padding-right: 0.9rem;');
    expect(per100gValueRule).toContain('padding-left: 0.35rem;');
  });

  test('reduces the added spacing slightly on small screens to keep headers readable', () => {
    expect(css).toContain('@media (max-width: 480px)');
    expect(css).toContain('.nutrition-values-table__amount--portion {\n    padding-right: 0.65rem;');
    expect(css).toContain('.nutrition-values-table__amount--per100g {\n    padding-left: 0.25rem;');
    expect(css).not.toContain('.nutrition-values-table__amount-col--merged,\n  .nutrition-values-table__amount--portion');
    expect(css).not.toContain('.nutrition-values-table__amount-col--per100g,\n  .nutrition-values-table__amount--per100g');
  });

  // Rückmeldung 21.12.2026: Im Dunkelmodus lag die Spur in der Farbe der Box
  // und die Füllung blieb dunkelbraun, der Balken war kaum zu sehen.
  test('calculation progress banner uses tokens with a visible bar in dark mode', () => {
    const tokensCss = fs.readFileSync(path.join(__dirname, '..', 'tokens.css'), 'utf8');
    const darkTokens = tokensCss.slice(tokensCss.indexOf('[data-theme="dark"] {'));
    const darkToken = (name) => {
      const match = darkTokens.match(new RegExp(`--${name}:\\s*([^;]+);`));
      return match ? match[1].trim() : null;
    };

    expect(getRuleBody(css, '.nutrition-calc-progress')).toContain('var(--color-progress-surface)');
    expect(getRuleBody(css, '.nutrition-calc-progress-bar-track')).toContain('var(--color-progress-track)');
    expect(getRuleBody(css, '.nutrition-calc-progress-bar-fill')).toContain('var(--color-progress-fill)');

    expect(darkToken('color-progress-fill')).toBe('var(--color-accent)');
    expect(darkToken('color-progress-track')).not.toBe(darkToken('color-progress-surface'));
  });
});
