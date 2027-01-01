/**
 * Startet die gebaute App in einem echten Browser und wartet, bis die Anmeldung erscheint (Tech-Check B10). Dass der Build durchläuft, heißt
 * noch nicht, dass die App startet: Ohne Firebase-Konfiguration oder mit einem Fehler beim Laden der Module bleibt die Seite leer.
 * Dabei gilt die Content-Security-Policy aus firebase.json (Tech-Check M5): Was vor dem Startskript gegen sie verstößt, kann die App
 * nicht selbst melden.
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
// Ein Direktlink, etwa aus einer Einladung, ist keine Datei; dort muss Hosting die App selbst einsetzen
const SEITEN = ['/', '/wichteln'];

async function liefereBuildAus() {
  const { preview } = await import('vite');
  const richtlinien = JSON.parse(fs.readFileSync(path.join(ROOT, 'firebase.json'), 'utf8')).hosting.headers
    .flatMap(({ headers }) => headers)
    .filter(({ key }) => key.startsWith('Content-Security-Policy'));
  const server = await preview({
    configFile: false,
    root: ROOT,
    build: { outDir: 'build' },
    preview: { host: '127.0.0.1', port: 4173, headers: Object.fromEntries(richtlinien.map(({ key, value }) => [key, value])) },
  });
  return server.resolvedUrls.local[0];
}

/** @returns {Promise<string|null>} was nicht stimmt */
async function probiere(browser, adresse, startskript, istLive) {
  const context = await browser.createBrowserContext();
  const page = await context.newPage();
  const fehler = [];
  page.on('pageerror', ({ message }) => fehler.push(message));
  await page.evaluateOnNewDocument(() => {
    window.verstoesse = [];
    window.addEventListener('securitypolicyviolation', ({ effectiveDirective, blockedURI }) => {
      window.verstoesse.push(`${effectiveDirective} ${blockedURI}`);
    });
  });
  try {
    await page.goto(adresse, { timeout: GEDULD_MS });
    if (!(await page.$(`script[src$="${startskript}"]`))) return `Unter ${adresse} kommt eine andere Version, erwartet ist ${startskript}.`;
    await page.waitForSelector('input[type="password"]', { visible: true, timeout: GEDULD_MS });
    const verstoesse = await page.evaluate(() => window.verstoesse);
    if (verstoesse.length === 0) return null;
    const text = `${adresse} verstößt gegen die Content-Security-Policy in firebase.json: ${verstoesse.join(', ')}`;
    if (!istLive) return text;
    // Live ist das eine Warnung: Die App startet ja
    console.log(`::warning::${text}`);
    return null;
  } catch (err) {
    const text = await page.evaluate(() => document.body?.innerText.trim()).catch(() => '');
    return [`Unter ${adresse} erscheint die Anmeldung nicht: ${err.message}`, ...fehler, `Auf der Seite steht: ${text || 'nichts'}`].join('\n');
  } finally {
    await context.close();
  }
}

/**
 * Wie lange sich Browser was merken dürfen, steht in firebase.json; was Hosting daraus macht, zeigt erst die echte Adresse (Tech-Check B11).
 * Stimmt etwas nicht, ist das eine Warnung: Die App startet ja, und ein Rollback hülfe nicht.
 */
async function zeigeAuslieferung(adresse, startskript) {
  const hole = async (pfad) => {
    const { status, headers } = await fetch(new URL(pfad, adresse));
    return { pfad, status, cache: headers.get('cache-control') || 'keine Angabe' };
  };
  const seiten = await Promise.all(SEITEN.map(hole));
  const skript = await hole(`/${startskript}`);
  const fehlt = await hole('/assets/gibt-es-nicht.js');
  [...seiten, skript, fehlt].forEach(({ pfad, status, cache }) => console.log(`${pfad}: ${status}, ${cache}`));
  if (!seiten.every(({ cache }) => cache.includes('no-cache'))) console.log('::warning::Browser merken sich die Seite selbst, gewollt ist no-cache.');
  if (fehlt.status !== 404) console.log(`::warning::Ein fehlender Programmteil antwortet mit ${fehlt.status} statt 404.`);
  if (Number(fehlt.cache.match(/max-age=(\d+)/)?.[1]) > 3600) console.log('::warning::Browser merken sich einen fehlenden Programmteil länger als eine Stunde.');
}

async function main(ziel) {
  const [startskript] = fs.readFileSync(path.join(ROOT, 'build', 'index.html'), 'utf8').match(/assets\/index-[^"]+\.js/);
  const adresse = ziel || await liefereBuildAus();
  const browser = await puppeteer.launch({ executablePath: CHROME, args: ['--no-sandbox'] });
  for (let versuch = 1; versuch <= VERSUCHE; versuch += 1) {
    let mangel = null;
    for (const seite of SEITEN) mangel ??= await probiere(browser, new URL(seite, adresse).href, startskript, Boolean(ziel));
    if (!mangel) {
      console.log(`Die App startet (${adresse}, ${startskript}).`);
      // Der Server für den Build in build/ kennt die Merkzeiten aus firebase.json nicht
      if (ziel) await zeigeAuslieferung(adresse, startskript).catch((err) => console.log(`::warning::Auslieferung nicht geprüft: ${err.message}`));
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
