import { brichUm, schub } from './seitenumbruch';

// jsdom hat kein Layout. Hier misst eine kleine Nachbildung: jede Einheit hat eine Höhe, Spalten stapeln sie, padding-top
// und margin-top aus brichUm zählen mit. Im echten Browser geprüft am 30.12.2026 (Chromium und WebKit).
function mitLayout(sheet, hoehen) {
  const px = (wert) => parseFloat(wert) || 0;
  const hoeheVon = (li) => px(li.style.paddingTop) + hoehen[li.textContent];
  const messe = (el) => {
    if (el === sheet) return { oben: 0, hoehe: Math.max(...Array.from(sheet.children, (s) => messe(s).oben + messe(s).hoehe)) };
    if (!el.matches('li')) return { oben: px(el.style.marginTop), hoehe: Array.from(el.querySelectorAll('li')).reduce((summe, li) => summe + hoeheVon(li), 0) };
    const spalte = el.closest('.ppf-block');
    const vorher = Array.from(spalte.querySelectorAll('li')).filter((li) => li.compareDocumentPosition(el) & Node.DOCUMENT_POSITION_FOLLOWING);
    return { oben: vorher.reduce((summe, li) => summe + hoeheVon(li), px(spalte.style.marginTop)), hoehe: hoeheVon(el) };
  };
  jest.spyOn(Element.prototype, 'getBoundingClientRect').mockImplementation(function rechteck() {
    const { oben, hoehe } = messe(this);
    return { top: oben, bottom: oben + hoehe, height: hoehe };
  });
  return messe;
}

describe('schub', () => {
  test('was passt, bleibt; was auf der Grenze läge, rückt auf die nächste Seite', () => {
    expect(schub(0, 80, 100)).toBe(0);
    expect(schub(20, 100.3, 100)).toBe(0); // Rundung des Browsers
    expect(schub(85, 105, 100)).toBe(15);
    expect(schub(185, 205, 100)).toBe(15);
    expect(schub(100, 180, 100)).toBe(0);
  });

  test('was höher ist als eine Seite, rückt nicht', () => {
    expect(schub(50, 250, 100)).toBe(0);
  });
});

describe('brichUm', () => {
  const spalte = (id, eintraege) => `<div class="ppf-block ppf-block--${id}"><ul>${eintraege.map((e) => `<li${e.startsWith('#') ? ' class="ppv-el-list-heading"' : ''}>${e}</li>`).join('')}</ul></div>`;
  const sheetMit = (...spalten) => {
    const sheet = document.createElement('div');
    sheet.innerHTML = spalten.join('');
    return sheet;
  };
  const li = (sheet, text) => Array.from(sheet.querySelectorAll('li')).find((el) => el.textContent === text);
  const beginn = (messe, el) => messe(el).oben + parseFloat(el.style.paddingTop || 0);

  test('jede Spalte bricht für sich um, auch ohne gemeinsame Lücke', () => {
    const sheet = sheetMit(spalte('ingredients', ['z1', 'z2', 'z3', 'z4']), spalte('steps', ['s1', 's2', 's3', 's4']));
    const messe = mitLayout(sheet, { z1: 30, z2: 30, z3: 25, z4: 20, s1: 50, s2: 30, s3: 50, s4: 30 });
    expect(brichUm(sheet, 100)).toBe(2);
    expect(beginn(messe, li(sheet, 'z4'))).toBe(100);
    expect(beginn(messe, li(sheet, 's3'))).toBe(100);
    expect(beginn(messe, li(sheet, 's4'))).toBe(150);
  });

  test('eine Zwischenüberschrift bleibt bei ihrem ersten Eintrag', () => {
    const sheet = sheetMit(spalte('steps', ['s1', '#Salat', 's2']));
    const messe = mitLayout(sheet, { s1: 60, '#Salat': 20, s2: 40 });
    expect(brichUm(sheet, 100)).toBe(2);
    expect(beginn(messe, li(sheet, '#Salat'))).toBe(100);
    expect(beginn(messe, li(sheet, 's2'))).toBe(120);
  });

  test('passt alles auf eine Seite, ändert sich nichts', () => {
    const sheet = sheetMit(spalte('steps', ['s1', 's2']));
    const vorher = sheet.innerHTML;
    mitLayout(sheet, { s1: 40, s2: 60 });
    expect(brichUm(sheet, 100)).toBe(1);
    expect(sheet.innerHTML).toBe(vorher);
  });
});
