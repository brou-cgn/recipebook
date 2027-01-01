/**
 * Hosting- und Manifest-Vorgaben (Tech-Check M3, M5, M6, M13, F4).
 * Liest die Konfigurationsdateien direkt, damit ein späterer Eingriff
 * (Sourcemaps an, Sitemap zurück, Manifest ohne maskable Icon oder mit Hochformat-Sperre) die CI rot macht.
 */
const crypto = require('crypto');
const fs = require('fs');
const path = require('path');

const root = path.resolve(__dirname, '..');
const read = (file) => fs.readFileSync(path.join(root, file), 'utf8');

describe('Manifest', () => {
  const manifest = JSON.parse(read('public/manifest.json'));

  test('background_color ist eine gültige Farbe', () => {
    expect(manifest.background_color).toMatch(/^#[0-9a-fA-F]{6}$/);
  });

  test('es gibt ein maskable 512er-Icon, und die Datei existiert', () => {
    const icon = manifest.icons.find((i) => i.purpose === 'maskable');
    expect(icon).toBeDefined();
    expect(icon.sizes).toBe('512x512');
    expect(fs.existsSync(path.join(root, 'public', icon.src))).toBe(true);
  });

  test('sperrt die Ausrichtung nicht, Kochmodus und Tablet brauchen das Querformat (M13)', () => {
    // "portrait-primary" hielt die installierte App auf Android im Hochformat; iOS ignoriert das Feld.
    // "natural" wäre ebenso eine Sperre (Handy hochkant, Tablet quer).
    expect([undefined, 'any']).toContain(manifest.orientation);
  });
});

describe('Hosting', () => {
  const firebase = JSON.parse(read('firebase.json'));
  const headerFor = (source) =>
    firebase.hosting.headers.find((h) => h.source === source)?.headers || [];

  test('Build erzeugt keine Sourcemaps', () => {
    expect(read('vite.config.mjs')).toMatch(/sourcemap:\s*false/);
  });

  // Hosting gibt auch einem 404 diese Merkzeit. Mit einem Jahr fragt ein Gerät, das bei einem Deploy im falschen Augenblick kam, nach dem
  // Programmteil nie wieder, und der Service Worker bleibt auf der alten Version stehen. Er hebt die Programmteile ohnehin selbst auf.
  test('Programmteile merken sich Browser nur kurz, denn dasselbe gilt für fehlende (B11)', () => {
    expect(headerFor('/assets/**')).toEqual([{ key: 'Cache-Control', value: 'public, max-age=600' }]);
  });

  // Hosting vergleicht mit der aufgerufenen Adresse, nicht mit der Datei dahinter: „/index.html“ allein träfe niemanden. Ohne Regel
  // merken sich Browser die Seite eine Stunde und suchen nach einem Deploy Programmteile, die es nicht mehr gibt.
  test('die Seite selbst merkt sich niemand, unter keiner ihrer Adressen (B11)', () => {
    const gilt = (pfad) => firebase.hosting.headers
      .filter(({ regex }) => regex && new RegExp(regex).test(pfad))
      .flatMap(({ headers }) => headers);
    ['/', '/index.html', '/menu-share/m1', '/wichteln', '/wichteln/r1/t1'].forEach((pfad) => {
      expect([pfad, gilt(pfad)]).toEqual([pfad, [{ key: 'Cache-Control', value: 'no-cache' }]]);
    });
    expect(gilt('/assets/index-abc.js')).toEqual([]);
  });

  test('ein fehlender Programmteil ist ein 404, nicht die Startseite unter seinem Namen (B11)', () => {
    expect(firebase.hosting.rewrites.filter(({ destination }) => destination)).toEqual([{ source: '!/assets/**', destination: '/index.html' }]);
  });

  test('Basis-Security-Header sind gesetzt', () => {
    const keys = headerFor('**').map((h) => h.key);
    expect(keys).toEqual(
      expect.arrayContaining([
        'X-Content-Type-Options',
        'X-Frame-Options',
        'Referrer-Policy',
        'Content-Security-Policy',
      ])
    );
  });

  // Im Beobachtungsmodus blockiert sie nichts, die App meldet Verstöße (src/utils/fehlerMeldung.js). Scharf ist sie erst unter dem
  // Schlüssel Content-Security-Policy.
  describe('Content-Security-Policy im Beobachtungsmodus (M5)', () => {
    const [{ source, headers: [{ value }] }] = firebase.hosting.headers
      .filter(({ headers }) => headers.some(({ key }) => key === 'Content-Security-Policy-Report-Only'));
    const regeln = Object.fromEntries(value.split('; ').map((regel) => regel.split(' ')).map(([name, ...werte]) => [name, werte]));

    // Der Worker für Push-Nachrichten lädt Firebase von www.gstatic.com. Scharf geschaltet fiele er mit der Regel aus.
    test('gilt überall außer für den Worker der Push-Nachrichten', () => {
      expect(source).toBe('!/firebase-messaging-sw.js');
      expect(read('public/firebase-messaging-sw.js')).toMatch(/importScripts\('https:\/\/www\.gstatic\.com/);
    });

    test('erlaubt genau die beiden Skripte in index.html; wer dort eines ändert, trägt den neuen Hash in firebase.json ein', () => {
      const skripte = [...read('index.html').matchAll(/<script(?![^>]*\ssrc=)[^>]*>([\s\S]*?)<\/script>/g)];
      const hashes = skripte.map(([, inhalt]) => `'sha256-${crypto.createHash('sha256').update(inhalt).digest('base64')}'`);
      expect(hashes).toHaveLength(2);
      expect(regeln['script-src']).toEqual(["'self'", ...hashes]);
    });

    test('lässt sonst nur eigene Inhalte und einzeln genannte Hosts zu', () => {
      expect(regeln['default-src']).toEqual(["'self'"]);
      expect(regeln['object-src']).toEqual(["'none'"]);
      expect(value).not.toMatch(/unsafe-eval|\*|http:/);
    });
  });

  test('robots.txt sperrt alles, keine Sitemap, keine Demo-Seiten', () => {
    const robots = read('public/robots.txt');
    // Gruppen: je Absatz die User-agent-Zeilen und die Regeln darunter.
    const gruppen = robots
      .split(/\n\s*\n/)
      .map((absatz) => absatz.split('\n').map((z) => z.replace(/#.*/, '').trim()).filter(Boolean))
      .filter((zeilen) => zeilen.length > 0)
      .map((zeilen) => ({
        agents: zeilen.filter((z) => /^user-agent:/i.test(z)).map((z) => z.split(':')[1].trim()),
        regeln: zeilen.filter((z) => !/^user-agent:/i.test(z)),
      }));
    const gruppe = (agent) => gruppen.find((g) => g.agents.includes(agent));

    expect(gruppe('*').regeln).toEqual(['Disallow: /']);
    // Einzige Ausnahme: Claude-User liest Freigabe-Links (functions/rezeptLesefassung.js).
    // Training (ClaudeBot) und Suche (Claude-SearchBot) bekommen keine eigene Gruppe.
    expect(gruppe('Claude-User').regeln).toEqual(['Allow: /share/', 'Disallow: /']);
    expect(gruppen.flatMap((g) => g.agents).sort()).toEqual(['*', 'Claude-User']);
    expect(robots).not.toMatch(/sitemap/i);
    ['sitemap.xml', 'demo.html', 'draft-checkbox-demo.html'].forEach((file) => {
      expect(fs.existsSync(path.join(root, 'public', file))).toBe(false);
    });
  });
});
