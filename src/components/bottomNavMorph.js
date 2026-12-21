/**
 * Übergang der Bottom Bar zwischen Leiste und Pille (Entwurf „Bottom Bar Animation“, 15.12.2026): Statt
 * überzublenden, zieht sich die Leiste zur Pille zusammen und umgekehrt. Anfang und Ende stehen exakt wie die
 * echten Elemente: Beide werden gemessen (getBoundingClientRect), die Übergangsebene läuft von der einen
 * Messung zur anderen. Unterbricht ein Tipp den Übergang, gilt die gerade sichtbare Lage der Ebene als Anfang.
 *
 * Die Ebene (BottomNavigation, .bottom-navigation-morph) hat eine Fläche, deren Lage, Ecken, Hintergrund, Rand
 * und Schatten wandern, und darüber Icons und Labels der fünf Tabs, die per Transform von ihrem Anfangs- an ihren
 * Endplatz gleiten. Was außerhalb der Fläche liegt (Küche und Chefkoch in der Pille), schneidet ein clip-path
 * mit derselben Form ab.
 */

// Feder wie im Entwurf: Antwort 0,45 s, Dämpfung 0,82 (leichtes Nachschwingen, unterbrechbar)
const FEDER_ANTWORT = 0.45;
const FEDER_DAEMPFUNG = 0.82;
// Ohne linear() (Safari vor 17.2) die bisherige Kurve der Leiste
const ERSATZ = { duration: 420, easing: 'cubic-bezier(0.22, 1, 0.36, 1)' };

// Die Feder als Verlauf für linear(): numerisch gelöst, bis sie auf 0,1 % am Ziel ruht
export function federVerlauf(antwort = FEDER_ANTWORT, daempfung = FEDER_DAEMPFUNG, stuetzstellen = 48) {
  const k = ((2 * Math.PI) / antwort) ** 2;
  const c = (4 * Math.PI * daempfung) / antwort;
  const dt = 1 / 600;
  const werte = [0];
  let x = 0;
  let v = 0;
  let t = 0;
  while (t < 2) {
    v += (k * (1 - x) - c * v) * dt;
    x += v * dt;
    t += dt;
    werte.push(x);
    if (Math.abs(1 - x) < 0.001 && Math.abs(v) < 0.01) break;
  }
  const punkte = [];
  for (let i = 0; i <= stuetzstellen; i += 1) {
    const wert = i === stuetzstellen ? 1 : werte[Math.round((i / stuetzstellen) * (werte.length - 1))];
    punkte.push(Math.round(wert * 10000) / 10000);
  }
  return { duration: Math.round(t * 1000), easing: `linear(${punkte.join(', ')})` };
}

export function morphTiming() {
  const kannLinear = typeof CSS !== 'undefined' && typeof CSS.supports === 'function'
    && CSS.supports('animation-timing-function', 'linear(0, 1)');
  return kannLinear ? federVerlauf() : ERSATZ;
}

export function bewegungReduziert() {
  return typeof window !== 'undefined' && typeof window.matchMedia === 'function'
    && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

export function kannMorphen(element) {
  return Boolean(element) && typeof element.animate === 'function' && !bewegungReduziert();
}

const relativ = (rect, ursprung) => ({
  left: rect.left - ursprung.left,
  top: rect.top - ursprung.top,
  width: rect.width,
  height: rect.height,
});

/**
 * Fläche eines Elements: Lage relativ zur Ebene, Eckenradius (999px der Pille wird zur halben Höhe), Farben,
 * Schatten. `randAussen` legt die Fläche 1 px über den Rand hinaus: Die Leiste hat nur oben einen Rand, die Fläche
 * der Ebene rundum; links, rechts und unten liegt er so außerhalb des Bildschirms.
 */
export function flaecheLesen(element, ursprung, { randAussen = false } = {}) {
  const rect = relativ(element.getBoundingClientRect(), ursprung);
  const stil = window.getComputedStyle(element);
  if (randAussen) {
    rect.left -= 1;
    rect.width += 2;
    rect.height += 1;
  }
  const radius = Math.min(parseFloat(stil.borderTopLeftRadius) || 0, rect.height / 2);
  const schatten = stil.boxShadow && stil.boxShadow !== 'none' ? stil.boxShadow : '0 4px 8px rgba(0, 0, 0, 0)';
  return {
    ...rect,
    radius,
    background: stil.backgroundColor,
    border: stil.borderTopColor,
    shadow: schatten,
  };
}

// Icon und Label je Tab: Lage relativ zur Ebene und Farbe, beim Label auch die Schrift (die echten Labels erben sie
// vom Knopf, nicht vom Body). Gesucht wird im Tab-Knopf (Leiste, Pille) oder direkt am Element mit data-nav-key
// (Ebene); die erste Fundstelle zählt (beim SVG-Icon der äußere Wrapper).
export function tabsLesen(container, keys, { icon, label }, ursprung) {
  const finde = (key, selektoren) => container.querySelector(
    selektoren.flatMap((s) => [`[data-nav-key="${key}"] ${s}`, `${s}[data-nav-key="${key}"]`]).join(', '),
  );
  const ergebnis = {};
  keys.forEach((key) => {
    const iconEl = finde(key, icon);
    const labelEl = finde(key, label);
    if (!iconEl || !labelEl) return;
    const labelStil = window.getComputedStyle(labelEl);
    ergebnis[key] = {
      icon: { ...relativ(iconEl.getBoundingClientRect(), ursprung), color: window.getComputedStyle(iconEl).color },
      label: {
        ...relativ(labelEl.getBoundingClientRect(), ursprung),
        color: labelStil.color,
        fontFamily: labelStil.fontFamily,
      },
    };
  });
  return ergebnis;
}

export function clipForm(flaeche, ebene) {
  const rechts = ebene.width - (flaeche.left + flaeche.width);
  const unten = ebene.height - (flaeche.top + flaeche.height);
  const r = (v) => `${Math.round(v * 100) / 100}px`;
  return `inset(${r(flaeche.top)} ${r(rechts)} ${r(unten)} ${r(flaeche.left)} round ${r(flaeche.radius)})`;
}

const flaechenFrame = (f) => ({
  left: `${f.left}px`,
  top: `${f.top}px`,
  width: `${f.width}px`,
  height: `${f.height}px`,
  borderRadius: `${f.radius}px`,
  backgroundColor: f.background,
  borderColor: f.border,
  boxShadow: f.shadow,
});

const versatz = (von, nach) => {
  const dx = (von.left + von.width / 2) - (nach.left + nach.width / 2);
  const dy = (von.top + von.height / 2) - (nach.top + nach.height / 2);
  return `translate(${Math.round(dx * 100) / 100}px, ${Math.round(dy * 100) / 100}px)`;
};

const platzieren = (element, rect) => {
  element.style.left = `${rect.left}px`;
  element.style.top = `${rect.top}px`;
  element.style.width = `${rect.width}px`;
  element.style.height = `${rect.height}px`;
};

// Der Übergang animiert Lage und Größe und braucht dafür den Main-Thread. Seiten, die beim Wechsel teure Arbeit
// anstoßen (Abfragen, Offline-Cache), warten mit nachUebergang darauf, sonst steht die Pille still und springt
// (Tech-Check P33). Gemeldet wird das Ende, ob fertig oder abgebrochen.
let laufenderUebergang = null;

export function uebergangMelden(animationen) {
  const ende = Promise.all(animationen.map((animation) => animation.finished)).then(() => {}, () => {});
  laufenderUebergang = ende;
  ende.then(() => {
    if (laufenderUebergang === ende) laufenderUebergang = null;
  });
}

/**
 * Löst ein, wenn kein Übergang (mehr) läuft: sofort, wenn keiner läuft, sonst ein Bild nach seinem Ende, spätestens
 * nach `hoechstensMs` (falls ein Ende nie gemeldet wird).
 */
export function nachUebergang(hoechstensMs = 1000) {
  const laufend = laufenderUebergang;
  if (!laufend) return Promise.resolve();
  const frist = new Promise((resolve) => { setTimeout(resolve, hoechstensMs); });
  return Promise.race([laufend, frist]).then(() => new Promise((resolve) => {
    // Erst das letzte Bild des Übergangs malen lassen
    if (typeof requestAnimationFrame === 'function') requestAnimationFrame(() => setTimeout(resolve, 0));
    else setTimeout(resolve, 0);
  }));
}

/**
 * Startet den Übergang auf der Ebene: setzt alles an den Endplatz und lässt es vom Anfang dorthin laufen.
 * Gibt die Animationen zurück; ihre `finished`-Versprechen sagen, wann die echten Elemente übernehmen.
 */
export function morphStarten(ebene, { von, nach, timing }) {
  const flaeche = ebene.querySelector('.bottom-navigation-morph__surface');
  const clip = ebene.querySelector('.bottom-navigation-morph__clip');
  const ebenenMass = { width: ebene.clientWidth, height: ebene.clientHeight };
  const optionen = { duration: timing.duration, easing: timing.easing, fill: 'both' };
  const animationen = [];

  Object.assign(flaeche.style, flaechenFrame(nach.flaeche));
  animationen.push(flaeche.animate([flaechenFrame(von.flaeche), flaechenFrame(nach.flaeche)], optionen));
  clip.style.clipPath = clipForm(nach.flaeche, ebenenMass);
  animationen.push(clip.animate(
    [{ clipPath: clipForm(von.flaeche, ebenenMass) }, { clipPath: clipForm(nach.flaeche, ebenenMass) }],
    optionen,
  ));

  Object.keys(nach.tabs).forEach((key) => {
    const ziel = nach.tabs[key];
    const start = von.tabs[key] || ziel;
    ['icon', 'label'].forEach((teil) => {
      const element = ebene.querySelector(`.bottom-navigation-morph__${teil}[data-nav-key="${key}"]`);
      if (!element) return;
      platzieren(element, ziel[teil]);
      if (ziel[teil].fontFamily) element.style.fontFamily = ziel[teil].fontFamily;
      animationen.push(element.animate(
        [
          { transform: versatz(start[teil], ziel[teil]), color: start[teil].color },
          { transform: 'translate(0px, 0px)', color: ziel[teil].color },
        ],
        optionen,
      ));
    });
  });
  return animationen;
}
