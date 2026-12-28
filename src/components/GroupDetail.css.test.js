import fs from 'fs';
import path from 'path';

const getRuleBody = (css, selector) => {
  const escapedSelector = selector.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const match = css.match(new RegExp(`${escapedSelector}\\s*\\{([\\s\\S]*?)\\}`, 'm'));
  return match ? match[1] : '';
};

describe('GroupDetail FAB position CSS', () => {
  const groupDetailCssPath = path.join(__dirname, 'GroupDetail.css');
  const groupDetailCss = fs.readFileSync(groupDetailCssPath, 'utf8');
  const mediaMatch = groupDetailCss.match(/@media\s*\(max-width:\s*768px\)\s*\{([\s\S]*?)\n\}/m);
  const mediaBody = mediaMatch ? mediaMatch[1] : '';


  it('places the edit FAB on the add-recipe side (bottom right)', () => {
    const editFabRule = getRuleBody(mediaBody, '.group-edit-fab-button');
    expect(editFabRule).toContain('left: auto;');
    expect(editFabRule).toContain('right: 20px;');
  });

  it('keeps the delete FAB at the former edit position (bottom left)', () => {
    const deleteFabPositionRule = getRuleBody(mediaBody, '.delete-fab-button.at-publish-position');
    expect(deleteFabPositionRule).toContain('left: 20px !important;');
  });
});

describe('GroupDetail delete FAB base styles', () => {
  // RecipeDetail/MenuDetail are lazy-loaded; GroupDetail must not depend on
  // their CSS for the delete FAB, or it renders unstyled until one is opened.
  it('imports the shared DeleteFabButton.css itself', () => {
    const source = fs.readFileSync(path.join(__dirname, 'GroupDetail.js'), 'utf8');
    expect(source).toContain("import './DeleteFabButton.css';");
  });

  it('shared stylesheet sizes the FAB and its icon', () => {
    const css = fs.readFileSync(path.join(__dirname, 'DeleteFabButton.css'), 'utf8');
    expect(css).toMatch(/\.delete-fab-button\s*\{[^}]*position:\s*fixed;[^}]*width:\s*44px;/);
    expect(css).toMatch(/\.delete-fab-button \.button-icon-image\s*\{[^}]*width:\s*1\.4rem;/);
  });
});

describe('GroupDetail Bereiche und Kopfzeile', () => {
  test('keeps settings button boxed in header actions', () => {
    const cssPath = path.join(__dirname, 'GroupDetail.css');
    const css = fs.readFileSync(cssPath, 'utf8');
    const settingsRule = getRuleBody(css, '.group-header-actions .list-settings-trigger-button');
    const shoppingRule = getRuleBody(css, '.group-header-actions .shopping-list-trigger-button');
    const settingsIconRule = getRuleBody(css, '.list-settings-icon-img');

    expect(settingsRule).toContain('background: var(--color-surface) !important;');
    expect(settingsRule).toContain('border: 1px solid var(--color-border) !important;');
    expect(settingsRule).toContain('display: inline-flex;');
    expect(settingsRule).toContain('-webkit-tap-highlight-color: transparent;');
    expect(settingsRule).toContain('touch-action: manipulation;');
    expect(shoppingRule).toContain('-webkit-tap-highlight-color: transparent;');
    expect(shoppingRule).toContain('touch-action: manipulation;');
    expect(settingsIconRule).toContain('width: 1.5rem;');
    expect(settingsIconRule).toContain('height: 1.5rem;');
  });

  test('uses unified active feedback on settings and shopping list header action buttons', () => {
    const cssPath = path.join(__dirname, 'GroupDetail.css');
    const css = fs.readFileSync(cssPath, 'utf8');
    const settingsActiveRule = getRuleBody(css, '.group-header-actions .list-settings-trigger-button:active');
    const shoppingActiveRule = getRuleBody(css, '.group-header-actions .shopping-list-trigger-button:active');

    expect(settingsActiveRule).toContain('transform: scale(1.1);');
    expect(settingsActiveRule).toContain('opacity: 0.2;');
    expect(shoppingActiveRule).toContain('transform: scale(1.1);');
    expect(shoppingActiveRule).toContain('opacity: 0.2;');
  });

  test('group-recipes-section removes the panel background and padding for recipe overview tiles', () => {
    const cssPath = path.join(__dirname, 'GroupDetail.css');
    const css = fs.readFileSync(cssPath, 'utf8');
    const rule = getRuleBody(css, '.group-recipes-section');

    expect(rule).toContain('background: transparent;');
    expect(rule).toContain('padding: 0;');
  });

  test('group-detail-section has no box-shadow', () => {
    const cssPath = path.join(__dirname, 'GroupDetail.css');
    const css = fs.readFileSync(cssPath, 'utf8');
    const rule = getRuleBody(css, '.group-detail-section');

    expect(rule).toContain('border: 1px solid transparent;');
    expect(rule).not.toContain('box-shadow');
  });

  test('group-member-row has the same box border as invite email input', () => {
    const cssPath = path.join(__dirname, 'GroupDetail.css');
    const css = fs.readFileSync(cssPath, 'utf8');
    const rule = getRuleBody(css, '.group-member-row');
    const invite = getRuleBody(css, '.group-invite-email-input');

    expect(rule).toContain('border: 1px solid var(--color-border);');
    expect(invite).toContain('border: 1px solid var(--color-border);');
  });

  test('group-member-row has min-height set for equal row heights', () => {
    const cssPath = path.join(__dirname, 'GroupDetail.css');
    const css = fs.readFileSync(cssPath, 'utf8');
    const rule = getRuleBody(css, '.group-member-row');

    expect(rule).toContain('min-height');
  });
});
