import {
  clipForm, federVerlauf, flaecheLesen, kannMorphen, morphStarten, morphTiming, nachUebergang, tabsLesen, uebergangMelden,
} from './bottomNavMorph';

const rect = (left, top, width, height) => ({
  left, top, width, height, right: left + width, bottom: top + height, x: left, y: top,
});

describe('bottomNavMorph – Feder', () => {
  test('läuft von 0 nach 1, schwingt nur leicht über und ruht in unter einer Sekunde', () => {
    const { duration, easing } = federVerlauf();
    const werte = easing.replace(/^linear\(|\)$/g, '').split(', ').map(Number);

    expect(werte[0]).toBe(0);
    expect(werte[werte.length - 1]).toBe(1);
    expect(Math.max(...werte)).toBeGreaterThan(1);
    expect(Math.max(...werte)).toBeLessThan(1.02);
    expect(duration).toBeGreaterThan(400);
    expect(duration).toBeLessThan(1000);
  });

  test('nimmt ohne linear() die Ersatzkurve', () => {
    const original = global.CSS;
    global.CSS = { supports: () => false };
    try {
      expect(morphTiming()).toEqual({ duration: 420, easing: 'cubic-bezier(0.22, 1, 0.36, 1)' });
      global.CSS = { supports: () => true };
      expect(morphTiming().easing).toMatch(/^linear\(/);
    } finally {
      global.CSS = original;
    }
  });

  test('morpht nur mit Web Animations und ohne „Bewegung reduzieren“', () => {
    const original = window.matchMedia;
    try {
      expect(kannMorphen(null)).toBe(false);
      expect(kannMorphen({})).toBe(false);
      window.matchMedia = () => ({ matches: false });
      expect(kannMorphen({ animate: () => {} })).toBe(true);
      window.matchMedia = () => ({ matches: true });
      expect(kannMorphen({ animate: () => {} })).toBe(false);
    } finally {
      window.matchMedia = original;
    }
  });
});

describe('bottomNavMorph – Messen', () => {
  const ursprung = rect(0, 0, 393, 852);

  test('liest die Pille mit halber Höhe als Radius und der Leiste den Rand nach außen', () => {
    const pille = document.createElement('div');
    Object.assign(pille.style, { borderTopLeftRadius: '999px', backgroundColor: 'rgba(42, 42, 42, 0.85)', borderTopColor: 'rgb(85, 85, 85)' });
    pille.getBoundingClientRect = () => rect(81, 772, 231, 64);

    expect(flaecheLesen(pille, ursprung)).toEqual(expect.objectContaining({
      left: 81, top: 772, width: 231, height: 64, radius: 32,
      background: 'rgba(42, 42, 42, 0.85)', border: 'rgb(85, 85, 85)',
    }));

    const leiste = document.createElement('nav');
    leiste.getBoundingClientRect = () => rect(0, 767, 393, 85);
    expect(flaecheLesen(leiste, ursprung, { randAussen: true })).toEqual(expect.objectContaining({
      left: -1, top: 767, width: 395, height: 86, radius: 0,
    }));
  });

  test('findet Icon und Label je Tab im Knopf oder direkt am Element', () => {
    const behaelter = document.createElement('div');
    behaelter.innerHTML = `
      <button data-nav-key="home"><span class="i"><span class="i-innen"></span></span><span class="l" style="font-family: Arial">Küche</span></button>
      <span class="i" data-nav-key="chef"></span><span class="l" data-nav-key="chef">Chefkoch</span>`;
    behaelter.querySelectorAll('.i, .l').forEach((el, index) => {
      el.getBoundingClientRect = () => rect(index * 10, 800, 28, 28);
    });
    const tabs = tabsLesen(behaelter, ['home', 'chef', 'menus'], { icon: ['.i-innen', '.i'], label: ['.l'] }, ursprung);

    expect(Object.keys(tabs)).toEqual(['home', 'chef']);
    // Die erste Fundstelle zählt: der äußere Icon-Wrapper, nicht das innere Icon
    expect(tabs.home.icon.left).toBe(0);
    expect(tabs.chef.label.left).toBe(30);
    expect(tabs.home.label.fontFamily).toBe('Arial');
  });

  test('beschreibt die Form als inset() relativ zur Ebene', () => {
    expect(clipForm({ left: 81, top: 772, width: 231, height: 64, radius: 32 }, { width: 393, height: 852 }))
      .toBe('inset(772px 81px 16px 81px round 32px)');
  });
});

describe('bottomNavMorph – morphStarten', () => {
  test('setzt alles an den Endplatz und lässt es vom Anfang dorthin laufen', () => {
    const ebene = document.createElement('div');
    ebene.innerHTML = `
      <div class="bottom-navigation-morph__surface"></div>
      <div class="bottom-navigation-morph__clip">
        <span class="bottom-navigation-morph__icon" data-nav-key="recipes"></span>
        <span class="bottom-navigation-morph__label" data-nav-key="recipes"></span>
      </div>`;
    const animiert = [];
    ebene.querySelectorAll('*').forEach((el) => {
      el.animate = jest.fn((frames, optionen) => {
        animiert.push({ el, frames, optionen });
        return { finished: Promise.resolve(), cancel: () => {} };
      });
    });
    const flaeche = (left, top, width, height, radius) => ({
      left, top, width, height, radius, background: 'rgb(30, 30, 28)', border: 'rgb(59, 59, 56)', shadow: 'none',
    });
    const tab = (x) => ({
      icon: { left: x - 14, top: 778, width: 28, height: 28, color: 'rgb(212, 130, 10)' },
      label: { left: x - 25, top: 812, width: 50, height: 13, color: 'rgb(212, 130, 10)', fontFamily: 'Arial' },
    });
    const von = { flaeche: flaeche(-1, 767, 395, 86, 0), tabs: { recipes: tab(120.3) } };
    const nach = { flaeche: flaeche(81, 772, 231, 64, 32), tabs: { recipes: tab(196.5) } };

    const animationen = morphStarten(ebene, { von, nach, timing: { duration: 660, easing: 'linear(0, 1)' } });

    expect(animationen).toHaveLength(4);
    const surface = ebene.querySelector('.bottom-navigation-morph__surface');
    expect(surface.style.left).toBe('81px');
    expect(surface.style.borderRadius).toBe('32px');
    const icon = animiert.find((a) => a.el.classList.contains('bottom-navigation-morph__icon'));
    expect(icon.el.style.left).toBe('182.5px');
    expect(icon.frames[0].transform).toBe('translate(-76.2px, 0px)');
    expect(icon.frames[1].transform).toBe('translate(0px, 0px)');
    expect(icon.optionen).toEqual({ duration: 660, easing: 'linear(0, 1)', fill: 'both' });
    // Das Label übernimmt die Schrift des Ziels (Knopf-Schrift statt Body-Schrift)
    expect(ebene.querySelector('.bottom-navigation-morph__label').style.fontFamily).toBe('Arial');
  });
});

// Seiten mit teurem Laden warten auf das Ende des Übergangs (Tech-Check P33)
describe('bottomNavMorph – nachUebergang', () => {
  const offen = () => {
    let fertig;
    let abbrechen;
    const finished = new Promise((resolve, reject) => { fertig = resolve; abbrechen = reject; });
    return { finished, fertig, abbrechen };
  };
  // Länger, als ein Test dauern darf: `resolves` belegt dann das gemeldete Ende und nicht die abgelaufene Frist
  const LANGE_FRIST = 60000;
  const erledigt = async (versprechen, ms = 50) => {
    let fertig = false;
    versprechen.then(() => { fertig = true; });
    // Microtasks, ein Bild und das setTimeout danach
    await new Promise((resolve) => { setTimeout(resolve, ms); });
    return fertig;
  };

  test('löst ohne laufenden Übergang sofort ein', async () => {
    const a = offen();
    uebergangMelden([a]);
    a.fertig();
    await erledigt(Promise.resolve());
    await expect(erledigt(nachUebergang())).resolves.toBe(true);
  });

  test('wartet, bis alle Animationen des Übergangs fertig sind', async () => {
    const a = offen();
    const b = offen();
    uebergangMelden([a, b]);
    const warten = nachUebergang(LANGE_FRIST);
    a.fertig();
    expect(await erledigt(warten)).toBe(false);
    b.fertig();
    await expect(warten).resolves.toBeUndefined();
  });

  test('ein abgebrochener Übergang zählt als beendet', async () => {
    const a = offen();
    uebergangMelden([a]);
    const warten = nachUebergang(LANGE_FRIST);
    a.abbrechen(new Error('AbortError'));
    await expect(warten).resolves.toBeUndefined();
  });

  test('ein neuer Übergang ersetzt den alten; gewartet wird auf den neuen', async () => {
    const alt = offen();
    const neu = offen();
    uebergangMelden([alt]);
    uebergangMelden([neu]);
    const warten = nachUebergang(LANGE_FRIST);
    alt.abbrechen(new Error('AbortError'));
    expect(await erledigt(warten)).toBe(false);
    neu.fertig();
    await expect(warten).resolves.toBeUndefined();
  });

  test('wartet höchstens die Frist, falls kein Ende kommt', async () => {
    const a = offen();
    uebergangMelden([a]);
    const warten = nachUebergang(20);
    expect(await erledigt(warten, 300)).toBe(true);
    a.fertig();
  });
});
