import fs from 'fs';
import path from 'path';

const getRuleBody = (css, selector) => {
  const escapedSelector = selector.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const match = css.match(new RegExp(`${escapedSelector}\\s*\\{([\\s\\S]*?)\\}`, 'm'));
  return match ? match[1] : '';
};

describe('NutritionModal dark mode styles', () => {
  let css = '';

  beforeAll(() => {
    const cssPath = path.join(__dirname, '..', 'darkMode.css');
    css = fs.readFileSync(cssPath, 'utf8');
  });

  test('uses dark backgrounds for composition toggle and table header', () => {
    const toggleRule = getRuleBody(css, '[data-theme="dark"] .nutrition-composition-toggle');
    const headerRule = getRuleBody(css, '[data-theme="dark"] .nutrition-composition-table th');

    expect(toggleRule).toContain('background: #2a2a2a;');
    expect(toggleRule).toContain('color: #e8e8e8;');
    expect(headerRule).toContain('background: #2a2a2a;');
    expect(headerRule).toContain('color: #ccc;');
  });

  test('uses readable dark-mode colors for nutrition value rows and table cells', () => {
    const valueRowRule = getRuleBody(css, '[data-theme="dark"] .nutrition-value-row');
    const valueLabelRule = getRuleBody(css, '[data-theme="dark"] .nutrition-value-label');
    const valueAmountRule = getRuleBody(css, '[data-theme="dark"] .nutrition-value-amount');
    const tableHeaderRule = getRuleBody(css, '[data-theme="dark"] .nutrition-values-table thead tr');
    const amountColRule = getRuleBody(css, '[data-theme="dark"] .nutrition-values-table__amount-col');
    const tableRowRule = getRuleBody(css, '[data-theme="dark"] .nutrition-values-table__row td');
    const tableLabelRule = getRuleBody(css, '[data-theme="dark"] .nutrition-values-table__label');
    const tableAmountRule = getRuleBody(css, '[data-theme="dark"] .nutrition-values-table__amount');

    expect(valueRowRule).toContain('border-bottom-color: #3d3d3d;');
    expect(valueLabelRule).toContain('color: #ccc;');
    expect(valueAmountRule).toContain('color: #e8e8e8;');
    expect(tableHeaderRule).toContain('border-bottom-color: #3d3d3d;');
    expect(amountColRule).toContain('color: #888;');
    expect(tableRowRule).toContain('border-bottom-color: #3d3d3d;');
    expect(tableLabelRule).toContain('color: #ccc;');
    expect(tableAmountRule).toContain('color: #e8e8e8;');
  });

  // Seit 21.12.2026 über Tokens statt darkMode.css: dunkel lag die Spur vorher in der Farbe der Box
  // und die Füllung blieb dunkelbraun, der Balken war kaum zu sehen.
  test('calculation progress banner uses tokens with a visible bar in dark mode', () => {
    const modalCss = fs.readFileSync(path.join(__dirname, 'NutritionModal.css'), 'utf8');
    const tokensCss = fs.readFileSync(path.join(__dirname, '..', 'tokens.css'), 'utf8');
    const darkTokens = tokensCss.slice(tokensCss.indexOf('[data-theme="dark"] {'));
    const darkToken = (name) => {
      const match = darkTokens.match(new RegExp(`--${name}:\\s*([^;]+);`));
      return match ? match[1].trim() : null;
    };

    expect(getRuleBody(modalCss, '.nutrition-calc-progress')).toContain('var(--color-progress-surface)');
    expect(getRuleBody(modalCss, '.nutrition-calc-progress-bar-track')).toContain('var(--color-progress-track)');
    expect(getRuleBody(modalCss, '.nutrition-calc-progress-bar-fill')).toContain('var(--color-progress-fill)');
    expect(css).not.toContain('.nutrition-calc-progress');

    expect(darkToken('color-progress-fill')).toBe('var(--color-accent)');
    expect(darkToken('color-progress-track')).not.toBe(darkToken('color-progress-surface'));
  });

  test('uses a distinct readable highlight color for composition rows that need review', () => {
    const rowRule = getRuleBody(css, '[data-theme="dark"] .nutrition-composition-row--needs-review td');

    expect(rowRule).toContain('background: #33280f;');
  });
});
