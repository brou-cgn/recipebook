/**
 * Startet die gebaute App in einem echten Browser und wartet, bis die Anmeldung erscheint (Tech-Check B10). Dass der Build durchläuft, heißt
 * noch nicht, dass die App startet: Ohne Firebase-Konfiguration oder mit einem Fehler beim Laden der Module bleibt die Seite leer.
 *
 * Aufruf nach `npm run build`:
 *   node scripts/startProbe.js            den Build in build/ (CI, und im Deploy, bevor etwas live geht)
 *   node scripts/startProbe.js <Adresse>  was dort ausgeliefert wird; es muss der Build aus build/ sein (nach dem Deploy)
 *
 * Braucht Google Chrome (auf den GitHub-Runnern vorhanden) und die Pakete aus functions/, dort liegt puppeteer-core ohnehin.
 */
const fs = require('fs');
const path = require('path');
const puppeteer = require('../functions/node_modules/puppeteer-core');

const ROOT = path.join(__dirname, '..');
const CHROME = process.env.CHROME_PATH || '/usr/bin/google-chrome';
const GEDULD_MS = 30000;
// Eine frisch deployte Version ist nicht überall im selben Augenblick da
const VERSUCHE = 5;
const PAUSE_MS = 15000;

async function liefereBuildAus() {
  const { preview } = await import('vite');
  const server = await preview({ configFile: false, root: ROOT, build: { outDir: 'build' }, preview: { host: '127.0.0.1', port: 4173 } });
  return server.resolvedUrls.local[0];
}

/** @returns {Promise<string|null>} was nicht stimmt */
async function probiere(browser, adresse, startskript) {
  const context = await browser.createBrowserContext();
  const page = await context.newPage();
  const fehler = [];
  page.on('pageerror', ({ message }) => fehler.push(message));
  try {
    await page.goto(adresse, { timeout: GEDULD_MS });
    if (!(await page.$(`script[src$="${startskript}"]`))) return `Ausgeliefert wird eine andere Version, erwartet ist ${startskript}.`;
    await page.waitForSelector('input[type="password"]', { visible: true, timeout: GEDULD_MS });
    return null;
  } catch (err) {
    const text = await page.evaluate(() => document.body?.innerText.trim()).catch(() => '');
    return [`Die Anmeldung erscheint nicht: ${err.message}`, ...fehler, `Auf der Seite steht: ${text || 'nichts'}`].join('\n');
  } finally {
    await context.close();
  }
}

async function main(ziel) {
  const [startskript] = fs.readFileSync(path.join(ROOT, 'build', 'index.html'), 'utf8').match(/assets\/index-[^"]+\.js/);
  const adresse = ziel || await liefereBuildAus();
  const browser = await puppeteer.launch({ executablePath: CHROME, args: ['--no-sandbox'] });
  for (let versuch = 1; versuch <= VERSUCHE; versuch += 1) {
    const mangel = await probiere(browser, adresse, startskript);
    if (!mangel) {
      console.log(`Die App startet (${adresse}, ${startskript}).`);
      return 0;
    }
    console.log(`Versuch ${versuch}/${VERSUCHE}: ${mangel}`);
    if (!ziel) break;
    if (versuch < VERSUCHE) await new Promise((weiter) => { setTimeout(weiter, PAUSE_MS); });
  }
  console.log(`::error::Die App startet nicht (${adresse}).`);
  return 1;
}

main(process.argv[2]).then(process.exit, (err) => {
  console.error(err);
  process.exit(1);
});
