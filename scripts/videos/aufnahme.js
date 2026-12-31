/**
 * Nimmt die App im Handyformat als Video auf (docs/setup/videos.md): Bild für Bild über den Screencast von
 * Chromium, mit sichtbarer Tipp-Anzeige und einer Zeitleiste für Einblendungen, Sprechertext und Berührungen.
 *
 * Schärfe: Der Screencast liefert CSS-Pixel, ein iPhone-Layout (390 px) wäre nur 390 px breit. Deshalb ist das
 * Fenster `faktor`-mal so groß, und der viewport-Meta-Tag hält das Layout bei 390 px fest: Die Seite wird wie auf
 * einem Display mit hoher Pixeldichte vergrößert gezeichnet. Eingaben (Tipp, Wisch) rechnen weiter in 390 px.
 */
const fs = require('fs');
const path = require('path');
const { chromium, devices } = require('playwright');

const { login } = require('../screenshots/capture');

const LAYOUT = { breite: 390, hoehe: 844 };

const schlaf = (ms) => new Promise((r) => setTimeout(r, ms));
const weich = (t) => (t < 0.5 ? 2 * t * t : 1 - ((-2 * t + 2) ** 2) / 2); // easeInOutQuad

/** Läuft in der Seite vor allem anderen: Layoutbreite festhalten und Tipp-Anzeige einrichten. */
function seitenSkript({ faktor, breite }) {
  const soll = (alt) => {
    const rest = String(alt || '').split(',').map((t) => t.trim()).filter(Boolean)
      .filter((t) => !/^(width|initial-scale|maximum-scale|minimum-scale|user-scalable)\s*=/.test(t));
    return [`width=${breite}`, `initial-scale=${faktor}`, `minimum-scale=${faktor}`, `maximum-scale=${faktor}`, 'user-scalable=no', ...rest].join(', ');
  };
  const richte = (meta) => {
    const neu = soll(meta.getAttribute('content'));
    if (meta.getAttribute('content') !== neu) meta.setAttribute('content', neu);
  };
  new MutationObserver(() => {
    const meta = document.querySelector('meta[name="viewport"]');
    if (meta) richte(meta);
  }).observe(document, { childList: true, subtree: true, attributes: true, attributeFilter: ['content'] });

  // Tipp-Anzeige: ein Kreis, der dem Finger folgt. Dunkle Fläche, weißer Ring, dunkle Kante: So hebt er sich von Fotos,
  // weißen Karten und dunklen Knöpfen ab, und was er antippt, scheint durch (zu prüfen an finger.png)
  const anzeige = document.createElement('div');
  anzeige.setAttribute('data-video-finger', '');
  anzeige.style.cssText = 'position:fixed;left:0;top:0;box-sizing:border-box;width:50px;height:50px;margin:-25px 0 0 -25px;border-radius:50%;'
    + 'background:rgba(20,20,20,.42);border:3px solid rgba(255,255,255,.95);box-shadow:0 0 0 1.5px rgba(0,0,0,.5),0 2px 10px rgba(0,0,0,.3);'
    + 'pointer-events:none;z-index:2147483647;opacity:0;will-change:transform,opacity;transition:opacity .22s ease-out;';
  const setze = (x, y, gross) => { anzeige.style.transform = `translate3d(${x}px,${y}px,0) scale(${gross ? 1 : 0.72})`; };
  const stil = document.createElement('style');
  stil.textContent = '*{-webkit-tap-highlight-color:transparent !important}';
  const haenge = () => {
    if (!document.documentElement) return;
    if (!anzeige.isConnected) document.documentElement.appendChild(anzeige);
    if (!stil.isConnected) (document.head || document.documentElement).appendChild(stil);
  };
  document.addEventListener('DOMContentLoaded', haenge);
  const start = (e) => {
    const t = e.touches[0];
    if (!t) return;
    haenge();
    anzeige.style.transition = 'opacity .08s ease-out';
    setze(t.clientX, t.clientY, false);
    anzeige.style.opacity = '1';
    requestAnimationFrame(() => {
      anzeige.style.transition = 'opacity .08s ease-out, transform .12s ease-out';
      setze(t.clientX, t.clientY, true);
    });
  };
  const zieh = (e) => {
    const t = e.touches[0];
    if (!t) return;
    anzeige.style.transition = 'opacity .08s ease-out';
    setze(t.clientX, t.clientY, true);
  };
  const ende = () => {
    anzeige.style.transition = 'opacity .32s ease-out';
    anzeige.style.opacity = '0';
  };
  window.addEventListener('touchstart', start, { capture: true, passive: true });
  window.addEventListener('touchmove', zieh, { capture: true, passive: true });
  window.addEventListener('touchend', ende, { capture: true, passive: true });
  window.addEventListener('touchcancel', ende, { capture: true, passive: true });
}

/**
 * Startet Browser und Seite. Rückgabe: Werkzeuge für ein Drehbuch.
 * @param {{ faktor?: number, dunkel?: boolean, ordner: string }} opt
 */
async function oeffne({ faktor = 2, dunkel = false, ordner }) {
  // Mit den Bildern geht auch ihre Zeitleiste: Sonst schnitte `--nur-schnitt` nach einem gescheiterten Lauf aus den
  // Bildern des einen und den Zeiten des anderen
  fs.rmSync(path.join(ordner, 'aufnahme.json'), { force: true });
  fs.rmSync(path.join(ordner, 'bilder'), { recursive: true, force: true });
  fs.mkdirSync(path.join(ordner, 'bilder'), { recursive: true });
  const browser = await chromium.launch({ args: ['--disable-background-networking'] });
  const { deviceScaleFactor, viewport, screen, ...iphone } = devices['iPhone 13'];
  const context = await browser.newContext({
    ...iphone,
    viewport: { width: LAYOUT.breite * faktor, height: LAYOUT.hoehe * faktor },
    deviceScaleFactor: 1,
    locale: 'de-DE',
    timezoneId: 'Europe/Berlin',
  });
  await context.addInitScript((d) => localStorage.setItem('darkModePreference', d ? 'true' : 'false'), dunkel);
  await context.addInitScript(seitenSkript, { faktor, breite: LAYOUT.breite });
  const page = await context.newPage();
  const fremd = new Set();
  page.on('request', (r) => { const h = new URL(r.url()).host; if (h && !h.startsWith('127.0.0.1') && !r.url().startsWith('data:') && !r.url().startsWith('blob:')) fremd.add(h); });
  page.on('pageerror', (e) => console.log('  Seitenfehler:', e.message.split('\n')[0].slice(0, 200)));
  const cdp = await context.newCDPSession(page);

  const zustand = { t0: null, bilder: [], schreibt: [], marken: [], beruehrungen: [], laeuft: false };
  const jetzt = () => Date.now() / 1000 - zustand.t0;

  cdp.on('Page.screencastFrame', (f) => {
    cdp.send('Page.screencastFrameAck', { sessionId: f.sessionId }).catch(() => {});
    if (!zustand.laeuft) return;
    const nr = zustand.bilder.length;
    const datei = path.join(ordner, 'bilder', `b${String(nr).padStart(6, '0')}.jpg`);
    zustand.bilder.push({ t: f.metadata.timestamp - zustand.t0, datei });
    zustand.schreibt.push(fs.promises.writeFile(datei, Buffer.from(f.data, 'base64')));
  });

  /** Mitte eines Elements in den Koordinaten, die Chromium für Eingaben erwartet. */
  async function mitte(ziel) {
    if (typeof ziel.x === 'number') return ziel;
    await ziel.scrollIntoViewIfNeeded();
    const box = await ziel.boundingBox();
    if (!box) throw new Error('Element ist nicht sichtbar');
    return { x: box.x + box.width / 2, y: box.y + box.height / 2 };
  }
  const touch = (type, punkte) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: punkte });
  /** Wo und wann der Finger aufsetzt: daraus entstehen finger.png (schnitt.js) und die Zeiten je Szene (dreh.js). */
  const merke = (p, art) => { if (zustand.laeuft) zustand.beruehrungen.push({ t: jetzt(), x: p.x, y: p.y, art }); };

  const film = {
    page, context, cdp, faktor, LAYOUT, fremd,
    jetzt,
    warte: schlaf,

    /** Meldet das Testkonto an, wie die Sichtprüfung. */
    anmelden: () => login(page),

    async start() {
      zustand.t0 = Date.now() / 1000;
      zustand.laeuft = true;
      await cdp.send('Page.startScreencast', { format: 'jpeg', quality: 95, everyNthFrame: 1 });
      // Ein erstes Bild erzwingen, falls sich gerade nichts bewegt
      await page.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))));
    },

    /** Merkt eine Stelle der Zeitleiste (Einblendung, Sprecher). */
    marke(daten) {
      const m = { t: jetzt(), ...daten };
      zustand.marken.push(m);
      return m;
    },

    /** Sichtbarer Tipp: Finger auf, kurz halten, loslassen. */
    async tippe(ziel, { halten = 110, danach = 500 } = {}) {
      const p = await mitte(ziel);
      merke(p, 'tipp');
      await touch('touchStart', [p]);
      await schlaf(halten);
      await touch('touchEnd', []);
      await schlaf(danach);
    },

    /** Wischt vom Startpunkt um (dx, dy), mit weicher Bewegung. */
    async wische(ziel, { dx = 0, dy = 0, dauer = 420, danach = 600, schritte = null } = {}) {
      const p = await mitte(ziel);
      const n = schritte || Math.max(8, Math.round(dauer / 16));
      merke(p, 'wisch');
      await touch('touchStart', [p]);
      await schlaf(40);
      for (let i = 1; i <= n; i += 1) {
        const k = weich(i / n);
        await touch('touchMove', [{ x: p.x + dx * k, y: p.y + dy * k }]);
        await schlaf(dauer / n);
      }
      await touch('touchEnd', []);
      await schlaf(danach);
    },

    /** Scrollt mit dem Finger um `weg` Pixel nach unten (negativ: nach oben). */
    async scrolle(weg, { von = { x: LAYOUT.breite * 0.3, y: LAYOUT.hoehe * 0.62 }, dauer = 520, danach = 500 } = {}) {
      // Ein Fingerzug reicht höchstens über gut die halbe Bildschirmhöhe
      const maxZug = LAYOUT.hoehe * 0.48;
      let rest = weg;
      while (Math.abs(rest) > 1) {
        const zug = Math.sign(rest) * Math.min(Math.abs(rest), maxZug);
        const start = { x: von.x, y: zug > 0 ? von.y : LAYOUT.hoehe - von.y };
        await film.wische(start, { dy: -zug, dauer, danach: Math.abs(rest - zug) > 1 ? 180 : danach });
        rest -= zug;
      }
    },

    async ende() {
      const tEnde = jetzt();
      zustand.laeuft = false;
      await cdp.send('Page.stopScreencast').catch(() => {});
      await Promise.all(zustand.schreibt);
      await browser.close();
      const bilder = zustand.bilder.filter((b) => b.t <= tEnde).map((b) => ({ ...b, t: Math.max(0, b.t) }));
      const daten = {
        dauer: tEnde, faktor, breite: LAYOUT.breite * faktor, hoehe: LAYOUT.hoehe * faktor, bilder, marken: zustand.marken,
        beruehrungen: zustand.beruehrungen, fremd: [...fremd],
      };
      fs.writeFileSync(path.join(ordner, 'aufnahme.json'), JSON.stringify(daten, null, 1));
      return daten;
    },

    async abbruch() { await browser.close().catch(() => {}); },
  };
  return film;
}

module.exports = { oeffne, schlaf };
