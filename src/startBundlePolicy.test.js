/**
 * Start-Bundle (Tech-Check P2, P24, P58): Was beim App-Start geladen wird, hält jeden Aufruf auf. Große Module, die
 * erst später gebraucht werden, dürfen deshalb nicht über eine Kette fester Importe an src/index.js hängen. Wie groß
 * die Startdateien am Ende sind, prüft die CI nach dem Build (scripts/startBudget.js).
 */
const fs = require('fs');
const path = require('path');
const { startDateien, messe } = require('../scripts/startBudget');

const read = (file) => fs.readFileSync(path.join(__dirname, file), 'utf8');
const ohneKommentare = (code) => code.replace(/\/\*[\s\S]*?\*\//g, '').replace(/^\s*\/\/.*$/gm, '');

const FESTER_IMPORT = /(?:^|\n)\s*(?:import|export)\s+(?:[\w*{}\s,$]+\s+from\s+)?['"]([^'"]+)['"]/g;
const festeImporte = (code) => [...ohneKommentare(code).matchAll(FESTER_IMPORT)].map((treffer) => treffer[1]);

/** Alles, was src/index.js ohne import() lädt: Datei unter src/ bzw. Paket -> von wem zuerst. */
function startpfad() {
  const vonWem = new Map([['index.js', null]]);
  const offen = ['index.js'];
  while (offen.length > 0) {
    const datei = offen.shift();
    festeImporte(read(datei)).forEach((ziel) => {
      let name = ziel;
      if (ziel.startsWith('.')) {
        const pfad = path.join(path.dirname(datei), ziel);
        name = [pfad, `${pfad}.js`, path.join(pfad, 'index.js')].find((p) => {
          const voll = path.join(__dirname, p);
          return fs.existsSync(voll) && fs.statSync(voll).isFile();
        });
      }
      if (!name || vonWem.has(name)) return;
      vonWem.set(name, datei);
      if (ziel.startsWith('.') && name.endsWith('.js')) offen.push(name);
    });
  }
  return vonWem;
}

const kette = (vonWem, name) => {
  const weg = [];
  for (let x = name; x; x = vonWem.get(x)) weg.unshift(x);
  return weg.join(' > ');
};

describe('Start-Bundle', () => {
  const vonWem = startpfad();

  test('der Startpfad wird gefunden', () => {
    expect(vonWem.has('App.js')).toBe(true);
    expect(vonWem.size).toBeGreaterThan(100);
  });

  // Gemeldet wird die Kette der Importe: Der erste, der nicht nötig ist, gehört nachgeladen oder verschoben.
  test.each([
    // Import, KI und Parser
    'utils/webImportService.js', 'utils/importRunners.js', 'utils/aiOcrService.js', 'utils/ocrParser.js', 'utils/importAnzeige.js',
    // Nur für die Verwaltung: die lange Anweisung für die KI und die Gruppen unter „Bilder & Icons“
    'utils/aiRecipePromptFirestore.js', 'utils/buttonIconGroupsFirestore.js',
    // Fotos und Mitteilungen
    'firebaseStorage.js', 'firebaseMessaging.js', 'firebase/storage', 'firebase/messaging',
    // Bilder verkleinern, zuschneiden, Menübilder bauen: Der Start fragt nur, ob ein Bild eine Data-URL ist (utils/bildArt.js)
    'utils/imageUtils.js',
    // Wörterbücher ganzer Bereiche
    'i18n/texte/rezeptimport.js', 'i18n/texte/getraenke.js', 'i18n/texte/festtafel.js', 'i18n/texte/gruppen.js',
    'i18n/texte/rezeptansicht.js', 'i18n/texte/rezeptformular.js', 'i18n/texte/ablaufplan.js', 'i18n/texte/wein.js',
  ])('%s lädt nicht mit dem Start', (name) => {
    expect(vonWem.has(name) ? kette(vonWem, name) : '').toBe('');
  });

  test('RecipeImportQueueContext lädt die Runner dynamisch', () => {
    expect(read('contexts/RecipeImportQueueContext.js')).toMatch(/import\(['"]\.\.\/utils\/importRunners['"]\)/);
  });

  test('RecipeImportQueueContext lädt das Verkleinern der Fotos dynamisch', () => {
    expect(read('contexts/RecipeImportQueueContext.js')).toMatch(/import\(['"]\.\.\/utils\/imageUtils['"]\)/);
  });

  // getAuth() bringt die Anmeldung im Popup mit. Auf iPhone, iPad und Android lädt sie bei jedem Start erst
  // Skripte von Google, und so lange weiß die App nicht, wer angemeldet ist (Tech-Check P58).
  test('Anmeldung ohne Popup: der Start wartet nicht auf Skripte von Google', () => {
    const code = ohneKommentare(read('firebase.js'));
    expect(code).toMatch(/initializeAuth\(app, \{\s*persistence: \[indexedDBLocalPersistence, browserLocalPersistence, browserSessionPersistence\]/);
    expect(code).not.toMatch(/getAuth|popupRedirectResolver/);
  });
});

// Der Build ersetzt re2js durch src/ersatz/re2js.js (vite.config.mjs). Das geht nur, solange Firestore die
// Bibliothek allein für Ausdrücke in Pipeline-Abfragen nutzt und die App keine solchen Abfragen hat.
describe('Ersatz für re2js', () => {
  test('Firestore nutzt re2js nur für like, regex_contains und regex_match in Pipelines', () => {
    const ordner = path.join(__dirname, '../node_modules/@firebase/firestore/dist');
    const dateien = fs.readdirSync(ordner).filter((datei) => datei.endsWith('.esm.js'));
    const klassen = [];
    dateien.forEach((datei) => {
      const code = fs.readFileSync(path.join(ordner, datei), 'utf8');
      [...code.matchAll(/\bRE2JS\./g)].forEach(({ index }) => {
        klassen.push([...code.slice(0, index).matchAll(/\nclass (\w+)/g)].pop()[1].replace(/^__PRIVATE_/, ''));
      });
    });
    expect(klassen.sort()).toEqual(['CoreLike', 'CoreRegexContains', 'CoreRegexMatch']);
  });

  test('die App nutzt keine Pipeline-Abfragen', () => {
    const dateien = fs.readdirSync(__dirname, { recursive: true }).filter((datei) => /(?<!\.test)\.js$/.test(datei));
    expect(dateien.length).toBeGreaterThan(300);
    expect(dateien.filter((datei) => /firestore\/(?:lite\/)?pipelines|\.pipeline\(/.test(ohneKommentare(read(datei))))).toEqual([]);
  });
});

describe('Grenze für die Startdateien (scripts/startBudget.js)', () => {
  test('zählt Skript, vorgeladene Module und Stylesheets, je Datei einmal', () => {
    const html = `<link rel="icon" href="/favicon.ico" /><link rel="manifest" href="/manifest.json" />
      <script type="module" crossorigin src="/assets/index-a1.js"></script>
      <link rel="modulepreload" crossorigin href="/assets/teil-b2.js"><link rel="modulepreload" href="/assets/teil-b2.js">
      <link rel="stylesheet" crossorigin href="/assets/index-c3.css">`;
    expect(startDateien(html)).toEqual(['assets/index-a1.js', 'assets/teil-b2.js', 'assets/index-c3.css']);
  });

  test('misst gezippt und meldet, was über der Grenze liegt', () => {
    const lies = (datei) => Buffer.from(datei.endsWith('.css') ? 'a' : 'x'.repeat(5000));
    const { summe, zuGross } = messe(['a.js', 'b.js', 'c.css'], lies, { js: 40, css: 40 });
    expect(summe.js).toBeLessThan(200);
    expect(zuGross).toEqual(['js']);
  });
});
