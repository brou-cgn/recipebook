/**
 * Dunkelmodus ohne Sammelregeln (Tech-Check A7). Bis Dezember 2026 setzte darkMode.css h1–h6, p, span, label und li
 * pauschal auf #e8e8e8. `[data-theme="dark"] p` ist stärker als eine einzelne Klasse und überstimmte jede Farbe, die eine
 * Komponente über ein Token setzt: Rote Fehlertexte, gedämpfte Hinweise und Sterne waren im Dunkelmodus weiß. Jetzt erbt
 * Text die Farbe von body, alles andere kommt aus Tokens oder, im Altbestand, aus einer Dunkel-Regel je Klasse.
 *
 * Geprüft wird:
 * - Keine Dunkel-Regel färbt Text allein über einen Elementnamen.
 * - Feste Farben für Schrift, Fläche und Rand haben eine Dunkel-Regel, die dasselbe Element trifft. Wer in darkMode.css
 *   aufräumt, merkt so, wo noch eine feste helle Farbe dahintersteht. OHNE_DUNKELWERT zählt je Datei, was bewusst in
 *   beiden Modi gleich aussieht (weiße Schrift auf einem Foto, Wischflächen, Hintergrund hinter Dialogen). Darf nur sinken.
 */
const fs = require('fs');
const path = require('path');

const SRC = __dirname;
const DUNKEL = /\[data-theme=["']?dark["']?\]/;
const FEST = /#[0-9a-f]{3,8}\b|rgba?\([^)]*\)|\b(?:white|black)\b/i;

const OHNE_DUNKELWERT = {
  'components/AppCallsPage.css': 3,
  'components/AtelierOnboardingOverlay.css': 1,
  'components/AtelierTasteIntroOverlay.css': 1,
  'components/BottomNavigation.css': 2,
  'components/ButtonIconsAdminTab.css': 13,
  'components/ConfirmDialog.css': 1,
  'components/CookingAlarmModal.css': 1,
  'components/DeleteRowButton.css': 2,
  'components/EventsPage.css': 9,
  'components/FuerDichEntdecktKachel.css': 4,
  'components/GuestLinkConflictDialog.css': 1,
  'components/Header.css': 1,
  'components/IngredientCatalogSearchModal.css': 1,
  'components/MenuList.css': 3,
  'components/MobileSearchOverlay.css': 1,
  'components/OcrScanModal.css': 3,
  'components/RatingModal.css': 3,
  'components/RecipeDetail.css': 8,
  'components/RecipeForm.css': 6,
  'components/RecipeImageCarousel.css': 5,
  'components/RecipeList.css': 3,
  'components/Settings.css': 3,
  'components/ShoppingListModal.css': 2,
  'components/Startseite.css': 2,
  'components/Tagesmenu.css': 10,
  'components/TutorialCard.css': 1,
  'components/TutorialVideoModal.css': 4,
  'components/WebImportModal.css': 2,
};

function cssDateien(ordner) {
  return fs.readdirSync(ordner, { withFileTypes: true }).flatMap((eintrag) => {
    const voll = path.join(ordner, eintrag.name);
    if (eintrag.isDirectory()) return cssDateien(voll);
    return eintrag.name.endsWith('.css') ? [voll] : [];
  });
}

/** Regeln einer CSS-Datei, auch in @media, ohne @keyframes und @media print: [{ selektoren, angaben: [[eigenschaft, wert]] }] */
function regeln(css) {
  const text = css.replace(/\/\*[\s\S]*?\*\//g, '').replace(/@(?:-webkit-)?keyframes[^{]*\{(?:[^{}]*\{[^{}]*\})*\s*\}/g, '')
    .replace(/@media\s+print[^{]*\{(?:[^{}]*\{[^{}]*\})*\s*\}/g, '');
  return [...text.matchAll(/([^{}@;]+)\{([^{}]*)\}/g)].map(([, kopf, rumpf]) => ({
    selektoren: kopf.split(/,(?![^()]*\))/).map((s) => s.trim().replace(/\s+/g, ' ')).filter(Boolean),
    angaben: rumpf.split(/;(?![^()]*\))/).map((a) => a.split(/:(.*)/s).slice(0, 2).map((t) => (t || '').trim())).filter(([p, w]) => p && w),
  }));
}

/** Schrift, Fläche oder Rand: Eine Dunkel-Regel mit `border: none` deckt auch `border-color` ab */
function art(eigenschaft) {
  if (eigenschaft === 'color') return 'schrift';
  if (/^background(-color)?$/.test(eigenschaft)) return 'flaeche';
  return /^(border|outline)/.test(eigenschaft) && !/radius|width|style|offset|collapse|spacing/.test(eigenschaft) ? 'rand' : null;
}

/** „.a .b:hover span" → je Stufe Element, Klassen und Zustände */
function stufen(selektor) {
  return selektor.replace(DUNKEL, '').trim().split(/\s*[>+~]\s*|\s+/).filter(Boolean).map((stufe) => ({
    element: (stufe.match(/^[a-z][\w-]*/i) || [''])[0],
    klassen: stufe.match(/\.[A-Za-z_-][\w-]*/g) || [],
    zustand: (stufe.match(/::?[a-z-]+/g) || []).filter((z) => /^::|^:(hover|focus|focus-visible|focus-within|active|disabled|checked)$/.test(z)),
  }));
}

/** Trifft die Dunkel-Regel jedes Element der hellen Regel (im selben Zustand)? */
function deckt(dunkel, hell) {
  const d = dunkel[dunkel.length - 1];
  const h = hell[hell.length - 1];
  if (!d || !h || (!d.element && !d.klassen.length)) return false;
  if (d.element && d.element !== h.element) return false;
  if (!d.klassen.every((k) => h.klassen.includes(k))) return false;
  if (d.zustand.length !== h.zustand.length || !d.zustand.every((z) => h.zustand.includes(z))) return false;
  const alle = new Set(hell.flatMap((s) => s.klassen));
  return dunkel.slice(0, -1).every((s) => s.klassen.every((k) => alle.has(k)));
}

function dunkelRegeln(quellen) {
  return quellen.flatMap((css) => regeln(css)).flatMap(({ selektoren, angaben }) => {
    const arten = new Set(angaben.map(([p]) => art(p)).filter(Boolean));
    return selektoren.filter((s) => DUNKEL.test(s)).flatMap((s) => [...arten].map((a) => ({ art: a, stufen: stufen(s) })));
  });
}

/** Feste Farben einer Datei, zu denen keine Dunkel-Regel passt */
function ohneDunkelwert(css, dunkle) {
  return regeln(css).flatMap(({ selektoren, angaben }) => angaben.flatMap(([eigenschaft, wert]) => {
    const a = art(eigenschaft);
    if (!a || !FEST.test(wert)) return [];
    const offen = selektoren.filter((s) => !DUNKEL.test(s)
      && !dunkle.some((d) => d.art === a && deckt(d.stufen, stufen(s))));
    return offen.length ? [`${offen.join(', ')} { ${eigenschaft}: ${wert} }`] : [];
  }));
}

/** Dunkel-Regeln, die Text allein über den Elementnamen färben, z. B. `[data-theme="dark"] li` */
function sammelregeln(css) {
  return regeln(css).filter(({ angaben }) => angaben.some(([p]) => p === 'color')).flatMap(({ selektoren }) => selektoren)
    .filter((s) => DUNKEL.test(s) && /^\s*[a-z][a-z0-9]*$/.test(s.replace(DUNKEL, '')))
    .filter((s) => !/\s(body|input|textarea|select)$/.test(s));
}

describe('Dunkelmodus ohne Sammelregeln (Tech-Check A7)', () => {
  const dateien = cssDateien(SRC);
  const lies = (datei) => fs.readFileSync(datei, 'utf8');
  const name = (datei) => path.relative(SRC, datei).split(path.sep).join('/');

  it('färbt Text nirgends allein über den Elementnamen', () => {
    expect(dateien.flatMap((datei) => sammelregeln(lies(datei)).map((s) => `${name(datei)}: ${s}`))).toEqual([]);
  });

  // Der Druck ist Papier und in beiden Modi hell (printPaperPolicy.test.js)
  const dunkle = dunkelRegeln(dateien.map(lies));
  const gefunden = Object.fromEntries(dateien.filter((d) => !/(tokens|darkMode)\.css$|\/print\//.test(d.split(path.sep).join('/')))
    .map((datei) => [name(datei), ohneDunkelwert(lies(datei), dunkle)]).filter(([, liste]) => liste.length));

  it('gibt jeder festen Farbe einen Dunkelwert', () => {
    const verstoesse = Object.entries(gefunden).filter(([datei, liste]) => liste.length > (OHNE_DUNKELWERT[datei] || 0))
      .map(([datei, liste]) => `${datei}: ${liste.length} (erlaubt ${OHNE_DUNKELWERT[datei] || 0}), Token aus tokens.css nehmen:\n  ${liste.join('\n  ')}`);
    expect(verstoesse).toEqual([]);
  });

  it('hält die Baseline aktuell', () => {
    expect(Object.entries(OHNE_DUNKELWERT).filter(([datei, n]) => (gefunden[datei] || []).length < n)
      .map(([datei, n]) => `${datei}: Baseline ${n}, tatsächlich ${(gefunden[datei] || []).length}`)).toEqual([]);
  });

  it('erkennt, welche Dunkel-Regel zu welcher Farbe gehört', () => {
    const dunkel = dunkelRegeln(['[data-theme="dark"] .karte, [data-theme="dark"] .liste .zeile:hover { background: #111; } [data-theme="dark"] li { color: #eee; }']);
    const offen = (css) => ohneDunkelwert(css, dunkel).length;
    expect(offen('.karte { background: #fff; }')).toBe(0);
    expect(offen('.karte.aktiv { background: #fff; }')).toBe(0);
    expect(offen('.karte { color: #333; }')).toBe(1);
    expect(offen('.liste .zeile { background: #fff; }')).toBe(1);
    expect(offen('@media (max-width: 600px) { .liste .zeile:hover { background-color: white; } }')).toBe(0);
    expect(offen('.karte { border: 1px solid rgba(0, 0, 0, 0.1); }')).toBe(1);
    expect(offen('.punkt { background: var(--color-surface); color: inherit; border-radius: 4px; }')).toBe(0);
    expect(offen('@media print { .karte { color: #000; } }')).toBe(0);
    expect(sammelregeln('[data-theme="dark"] li, [data-theme="dark"] .a li { color: #eee; } [data-theme="dark"] p { margin: 0; }')).toEqual(['[data-theme="dark"] li']);
  });
});
