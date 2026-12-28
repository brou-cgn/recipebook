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

  test('nimmt Farben in beiden Modi aus den Tokens der Navigation', () => {
    const css = fs.readFileSync(path.join(__dirname, 'BottomNavigation.css'), 'utf8');
    const tokens = fs.readFileSync(path.join(__dirname, '..', 'tokens.css'), 'utf8');
    const dunkel = tokens.slice(tokens.indexOf('[data-theme="dark"] {'));

    expect(css).not.toContain('data-theme');
    expect(getRuleBody(css, '.bottom-navigation')).toContain('background: var(--color-nav-bg);');
    expect(getRuleBody(css, '.bottom-navigation__tab')).toContain('color: var(--color-nav-text);');
    expect(getRuleBody(css, '.bottom-navigation-pill__item')).toContain('color: var(--color-nav-text);');
    expect(getRuleBody(css, '.bottom-navigation__tab--active')).toContain('color: var(--color-nav-active);');
    expect(getRuleBody(css, '.bottom-navigation-pill__item--active')).toContain('color: var(--color-nav-active);');
    // Dunkel: dunkler Grund, beige Schrift, der aktive Tab orange
    expect(dunkel).toContain('--color-nav-bg: #1e1e1c;');
    expect(dunkel).toContain('--color-nav-text: #e0d5c7;');
    expect(dunkel).toContain('--color-nav-active: #d4820a;');
  });

  test('Icons und Beschriftungen haben keine eigene Farbe und erben die des Tabs', () => {
    const css = fs.readFileSync(path.join(__dirname, 'BottomNavigation.css'), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '');
    const eigene = [...css.matchAll(/([^{}]+)\{([^}]*)\}/g)]
      .filter(([, selektor, inhalt]) => /__(icon|icon-wrapper|label)\b/.test(selektor) && /(^|[;\s])color:/.test(inhalt))
      .map(([, selektor]) => selektor.trim());
    expect(eigene).toEqual([]);
  });

  test('keeps the pill container fully opaque so its text/icon colors are not dimmed', () => {
    const cssPath = path.join(__dirname, 'BottomNavigation.css');
    const css = fs.readFileSync(cssPath, 'utf8');
    const pillRule = getRuleBody(css, '.bottom-navigation-pill');

    // Translucency lives in the background color (rgba), not in the
    // element's own opacity — an opacity < 1 would fade every descendant,
    // including the active item's orange label/icon.
    const tokens = fs.readFileSync(path.join(__dirname, '..', 'tokens.css'), 'utf8');
    expect(pillRule).toContain('opacity: 1;');
    expect(pillRule).toContain('background: var(--color-nav-pill);');
    expect(tokens.match(/--color-nav-pill:\s*rgba\(/g)).toHaveLength(2);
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

  test('die runden Knöpfe der Pillen-Seiten wachsen nur während des Übergangs zur Pille auf', () => {
    const css = fs.readFileSync(path.join(__dirname, 'BottomNavigation.css'), 'utf8');

    ['button.filter-button', 'button.add-icon-button', '.add-menu-fab-button', '.menu-favorites-filter-button', '.add-group-fab-button']
      .forEach((knopf) => expect(css).toContain(`html[data-bottom-nav-morph="pill"] ${knopf}`));
    expect(css).toMatch(/animation: bottom-nav-fab-in [^;]*both;/);
    expect(css).toMatch(/@keyframes bottom-nav-fab-in \{\s*from \{\s*opacity: 0;\s*scale: 0\.6;/);
  });
});
