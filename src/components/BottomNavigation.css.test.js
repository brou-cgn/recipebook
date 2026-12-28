import fs from 'fs';
import path from 'path';

describe('BottomNavigation CSS sizing', () => {
  const getRuleBody = (css, selector) => {
    const escapedSelector = selector.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const match = css.match(new RegExp(`${escapedSelector}\\s*\\{([\\s\\S]*?)\\}`, 'm'));
    return match ? match[1] : '';
  };

  test('uses shared custom properties for navigation height and safe-area padding', () => {
    const cssPath = path.join(__dirname, 'BottomNavigation.css');
    const css = fs.readFileSync(cssPath, 'utf8');
    const navRule = getRuleBody(css, '.bottom-navigation');

    expect(navRule).toContain('min-height: var(--bottom-nav-min-height, 77px);');
    expect(navRule).toContain('var(--bottom-nav-vertical-padding, 0.4rem)');
    expect(navRule).toContain('env(safe-area-inset-bottom, 0px)');
  });

  test('uses larger icon sizing', () => {
    const cssPath = path.join(__dirname, 'BottomNavigation.css');
    const css = fs.readFileSync(cssPath, 'utf8');
    const iconRule = getRuleBody(css, '.bottom-navigation__icon svg');

    expect(iconRule).toContain('width: 28px;');
    expect(iconRule).toContain('height: 28px;');
  });

  test('uses dark background in dark mode', () => {
    const cssPath = path.join(__dirname, 'BottomNavigation.css');
    const css = fs.readFileSync(cssPath, 'utf8');
    const darkRule = getRuleBody(css, '[data-theme="dark"] .bottom-navigation');

    expect(darkRule).toContain('background: #1E1E1C;');
  });

  test('uses updated dark mode tab color', () => {
    const cssPath = path.join(__dirname, 'BottomNavigation.css');
    const css = fs.readFileSync(cssPath, 'utf8');
    const darkTabRule = getRuleBody(css, '[data-theme="dark"] .bottom-navigation__tab');

    expect(darkTabRule).toContain('color: #E0D5C7;');
  });

  test('uses beige label color for inactive tabs in dark mode', () => {
    const cssPath = path.join(__dirname, 'BottomNavigation.css');
    const css = fs.readFileSync(cssPath, 'utf8');
    const darkLabelRule = getRuleBody(css, '[data-theme="dark"] .bottom-navigation__label');

    expect(darkLabelRule).toContain('color: #E0D5C7;');
  });

  test('highlights the active tab and pill item in orange in dark mode', () => {
    const cssPath = path.join(__dirname, 'BottomNavigation.css');
    const css = fs.readFileSync(cssPath, 'utf8');
    const darkActiveTabRule = getRuleBody(
      css,
      '[data-theme="dark"] .bottom-navigation__tab--active,\n[data-theme="dark"] .bottom-navigation__tab--active .bottom-navigation__label'
    );
    const darkActivePillRule = getRuleBody(
      css,
      '[data-theme="dark"] .bottom-navigation-pill__item--active'
    );

    expect(darkActiveTabRule).toContain('color: #D4820A;');
    expect(darkActivePillRule).toContain('color: #D4820A;');
  });

  test('keeps the pill container fully opaque so its text/icon colors are not dimmed', () => {
    const cssPath = path.join(__dirname, 'BottomNavigation.css');
    const css = fs.readFileSync(cssPath, 'utf8');
    const pillRule = getRuleBody(css, '.bottom-navigation-pill');

    // Translucency lives in the background color (rgba), not in the
    // element's own opacity — an opacity < 1 would fade every descendant,
    // including the active item's orange label/icon.
    expect(pillRule).toContain('opacity: 1;');
    expect(pillRule).toMatch(/background:\s*rgba\(/);
  });

  test('overrides the generic dark-mode span color for active tab/pill icons', () => {
    const cssPath = path.join(__dirname, 'BottomNavigation.css');
    const css = fs.readFileSync(cssPath, 'utf8');

    // darkMode.css sets `[data-theme="dark"] span { color: #e8e8e8 }`, which
    // matches the icon-wrapper spans directly and beats plain inheritance
    // from the active tab/item's orange color, so each needs its own rule.
    const darkActiveTabIconRule = getRuleBody(
      css,
      '[data-theme="dark"] .bottom-navigation__tab--active .bottom-navigation__icon,\n[data-theme="dark"] .bottom-navigation__tab--active .bottom-navigation__icon-wrapper'
    );
    const darkActivePillDescendantsRule = getRuleBody(
      css,
      '[data-theme="dark"] .bottom-navigation-pill__item--active .bottom-navigation-pill__label,\n[data-theme="dark"] .bottom-navigation-pill__item--active .bottom-navigation__icon,\n[data-theme="dark"] .bottom-navigation-pill__item--active .bottom-navigation__icon-wrapper'
    );

    expect(darkActiveTabIconRule).toContain('color: #D4820A;');
    expect(darkActivePillDescendantsRule).toContain('color: #D4820A;');
  });

  test('Übergangsebene liegt über Leiste und Pille, nur mobil und ohne Tipps abzufangen', () => {
    const css = fs.readFileSync(path.join(__dirname, 'BottomNavigation.css'), 'utf8');
    const ebene = getRuleBody(css, '.bottom-navigation-morph');

    expect(ebene).toContain('position: fixed;');
    expect(ebene).toContain('z-index: var(--z-bar);');
    expect(ebene).toContain('display: none;');
    expect(ebene).toContain('visibility: hidden;');
    expect(ebene).toContain('pointer-events: none;');
    expect(getRuleBody(css, '.bottom-navigation-morph--active')).toContain('visibility: visible;');
    expect(css).toMatch(/@media \(max-width: 768px\) \{\s*\.bottom-navigation-morph \{\s*display: block;/);
  });

  test('Ziel und Quelle wechseln ohne Blende, sonst stünde die Navigation doppelt da', () => {
    const css = fs.readFileSync(path.join(__dirname, 'BottomNavigation.css'), 'utf8');

    ['.bottom-navigation--crossfaded', '.bottom-navigation-pill--crossfaded'].forEach((selektor) => {
      expect(getRuleBody(css, selektor)).toContain('opacity: 0;');
      expect(getRuleBody(css, selektor)).toContain('transition: none;');
    });
    ['.bottom-navigation--morph-target', '.bottom-navigation-pill--morph-target'].forEach((selektor) => {
      const regel = getRuleBody(css, selektor);
      expect(regel).toContain('opacity: 0;');
      expect(regel).toContain('transition: none;');
      // Das Ziel nimmt während des Übergangs schon Tipps an
      expect(regel).not.toContain('pointer-events');
    });
    expect(getRuleBody(css, '.bottom-navigation--morphed')).toContain('transition: none;');
    expect(getRuleBody(css, '.bottom-navigation-pill--morphed')).toContain('transition: none;');
  });

  test('Icons der Ebene übernehmen deren Farbe statt der pauschalen Span-Farbe im Dunkelmodus', () => {
    const css = fs.readFileSync(path.join(__dirname, 'BottomNavigation.css'), 'utf8');
    const regel = getRuleBody(
      css,
      '.bottom-navigation-morph .bottom-navigation__icon,\n.bottom-navigation-morph .bottom-navigation__icon-wrapper'
    );
    expect(regel).toContain('color: inherit;');
  });

  test('die runden Knöpfe der Pillen-Seiten wachsen nur während des Übergangs zur Pille auf', () => {
    const css = fs.readFileSync(path.join(__dirname, 'BottomNavigation.css'), 'utf8');

    ['button.filter-button', 'button.add-icon-button', '.add-menu-fab-button', '.menu-favorites-filter-button', '.add-group-fab-button']
      .forEach((knopf) => expect(css).toContain(`html[data-bottom-nav-morph="pill"] ${knopf}`));
    expect(css).toMatch(/animation: bottom-nav-fab-in [^;]*both;/);
    expect(css).toMatch(/@keyframes bottom-nav-fab-in \{\s*from \{\s*opacity: 0;\s*scale: 0\.6;/);
  });
});
