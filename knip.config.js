/**
 * knip meldet Dateien, Exporte und Pakete, die niemand benutzt (Tech-Check A4).
 *
 *   npm run knip   prüft beides: mit Tests (Pakete, ganz Ungenutztes) und ohne (was nur noch der eigene Test benutzt)
 *
 * Ein Export, den bewusst nur Tests lesen, trägt im Kommentar darüber die Marke `@internal`. Alles andere, was die
 * Prüfung meldet, gehört gelöscht, samt seinem Test. Ausnahmen unten nur mit Grund.
 */

// knip liest JSX nur in .jsx-Dateien, die App schreibt es in .js. Den Weg geht auch der Build (vite.config.mjs).
const jsxInJs = async (code, datei) => {
  if (!/<[A-Za-z>]/.test(code)) return code;
  const { transformWithOxc } = await import('vite');
  return (await transformWithOxc(code, datei, { lang: 'jsx', jsx: { runtime: 'automatic' } })).code;
};

module.exports = {
  ignoreExportsUsedInFile: true,
  asyncCompilers: { js: jsxInJs },
  // eventLeserecht.js: dieselbe Regel für Event und Gäste, zwei Namen mit Absicht
  rules: { duplicates: 'off' },
  // Bei CommonJS liest knip die Marke @internal nicht: `_internal` dieser drei brauchen nur ihre Tests
  ignoreIssues: { 'functions/{calculateEventDrinks,manageGuestProfile,submitConsumption}.js': ['exports'] },
  workspaces: {
    '.': {
      entry: [
        'src/index.js!',
        // Ersatz für re2js, den vite.config.mjs beim Bauen einsetzt
        'src/ersatz/re2js.js!',
        // Auswege des Abendplaners: fertig und getestet, die Oberfläche kommt mit Paket 10, PR 4 (docs/vorhaben/abendplaner.md)
        'src/utils/ablauf/auswege.js!',
        'src/**/*.test.js', 'scripts/*.js', 'scripts/screenshots/*.js', 'config/*.js', 'config/jest/*.js',
        // Videos (scripts/videos/run.sh): die beiden Befehle und die Drehbücher, die dreh.js nach Namen lädt
        'scripts/videos/{dreh,demoDaten}.js', 'scripts/videos/filme/*.js',
      ],
      project: ['src/**/*.js!', 'scripts/**/*.js', 'config/**/*.js', '!src/**/__fixtures__/**!', '!src/test-utils.js!', '!src/setupTests.js!'],
      // Playwright bringt die Umgebung mit, in der die Bildschirmfotos entstehen (scripts/screenshots/run.sh), puppeteer-core
      // nimmt die Startprobe aus functions/ (scripts/startProbe.js)
      ignoreDependencies: ['playwright', 'puppeteer-core'],
    },
    functions: {
      entry: ['handlers/*.js!', '**/*.test.js'],
      project: ['**/*.js!', '!testSupport.js!', '!quarantined-tests.js!', '!test-ci.js!'],
      // firebase-tools ist auf dem Rechner und in der CI installiert, nicht im Projekt
      ignoreBinaries: ['firebase'],
    },
  },
};
