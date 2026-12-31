#!/usr/bin/env node
/**
 * Dreht Videos nach Drehbuch (filme/<name>.js): die App aufnehmen, schneiden.
 * Gestartet von scripts/videos/run.sh (docs/setup/videos.md): Der Befehl bringt die Emulatoren und die Demo-Daten mit.
 *
 *   node scripts/videos/dreh.js [name ...] [--ohne-probe]     ohne Namen: alle Drehbücher
 *   node scripts/videos/dreh.js [name ...] --nur-schnitt      die letzte Aufnahme neu schneiden, ohne App
 */
const fs = require('fs');
const path = require('path');
const { execFileSync } = require('child_process');
const { startVite, stopVite, assertPortFree, waitForServer } = require('../screenshots/capture');
const { oeffne, schlaf } = require('./aufnahme');
const { roh, schneide, kontaktboegen, fingerbogen } = require('./schnitt');
const { verstoesse } = require('./regelpruefung');

const ROOT = path.join(__dirname, '..', '..');
const AUS = path.join(ROOT, 'videos-out');
const FILME = path.join(__dirname, 'filme');

// Die Videos haben keinen Ton (AGENTS.md): Der Text im Bild erklärt allein. Deshalb steht er erst still, bevor sich
// etwas bewegt (wer liest, sieht nicht hin), und jede Szene dauert mindestens so lange, wie ihr Text zum Lesen braucht.
const LESEN = { grund: 1, zeichenJeSekunde: 14 }; // Lesezeit eines Textes in Sekunden: Grund + Zeichen / Tempo
const VORLAUF = { anteil: 0.5, hoechstens: 2 }; // so lange steht ein Text, bevor die Handlung beginnt
const OHNE_TEXT = 2.5; // Mindestdauer einer Szene ohne Text
// Regel R3 des Eigentümers: Ein Video zeigt kurz, was auf einer Seite zu sehen ist. Die Zahl hat er nicht genannt,
// sie ist ein Richtwert (regeln.md des Skills onboarding-videos); darüber warnt der Lauf.
const KURZ = 30;

const lesezeit = (text) => (text ? LESEN.grund + text.length / LESEN.zeichenJeSekunde : 0);

/** Die Daten wieder so, wie run.sh sie angelegt hat: Ein Durchgang ändert sie (Portionen, Timer, Favoriten). */
function frischeDaten() {
  for (const skript of ['scripts/screenshots/seed.js', 'scripts/videos/demoDaten.js']) {
    execFileSync(process.execPath, [skript], { cwd: ROOT, stdio: ['ignore', 'ignore', 'inherit'] });
  }
}

/**
 * Ein Durchgang durch das Drehbuch, als Probe ohne Aufnahme oder als Aufnahme. Die Probe gibt es, weil der Dev-Server
 * jede Ansicht erst beim ersten Aufruf übersetzt: Das wären in der Aufnahme Wartezeiten, die es in der App nicht gibt;
 * außerdem scheitert ein falscher Selektor so vor der Aufnahme.
 */
async function durchgang(buch, ordner, { probe = false } = {}) {
  const film = await oeffne({ ordner, faktor: buch.faktor || 2, dunkel: Boolean(buch.dunkel) });
  // Regeln des Eigentümers (regelpruefung.js): Ein Verstoß beendet den Durchgang, das Bild dazu ist fehler.png
  const pruefeRegeln = async (wo) => {
    const funde = await verstoesse(film.page, buch.ausnahmen);
    if (funde.length) throw new Error(`${funde.join(' ')} (${wo})`);
  };
  try {
    await film.anmelden();
    if (buch.vorher) await buch.vorher(film);
    await pruefeRegeln('vor der ersten Szene');
    if (!probe) {
      await film.start();
      await schlaf(350);
    }
    for (const [i, szene] of buch.szenen.entries()) {
      const lesen = lesezeit(szene.text);
      const marke = probe ? null : film.marke({ text: szene.text, lesezeit: lesen });
      if (!probe) await schlaf(Math.min(VORLAUF.hoechstens, VORLAUF.anteil * lesen) * 1000);
      try {
        await szene.aktion(film);
      } catch (e) {
        throw new Error(`Szene ${i + 1}: ${e.message}`);
      }
      await pruefeRegeln(`nach Szene ${i + 1}`);
      if (!marke) continue;
      const rest = marke.t + Math.max(lesen, szene.mindestens || (szene.text ? 0 : OHNE_TEXT)) - film.jetzt();
      if (rest > 0) await schlaf(rest * 1000);
    }
    if (probe) return film.abbruch();
    await schlaf(buch.ausklang ?? 900);
    return film.ende();
  } catch (e) {
    await film.page.screenshot({ path: path.join(ordner, 'fehler.png') }).catch(() => {});
    await film.abbruch();
    throw e;
  }
}

/**
 * Was wann geschieht, je Szene: das Maß für Wünsche zum Tempo („zu schnell“, „der Text steht zu kurz“). Erst hier
 * nachsehen, was die Aufnahme tut, dann ändern.
 */
function zeitleiste(daten) {
  const szenen = daten.marken.filter((m) => m.text);
  szenen.forEach((m, i) => {
    const bis = i + 1 < szenen.length ? szenen[i + 1].t : daten.dauer;
    const finger = (daten.beruehrungen || []).filter((b) => b.t >= m.t && b.t < bis);
    console.log(`  Szene ${i + 1}: ${m.t.toFixed(1)}–${bis.toFixed(1)} s, Einblendung steht ${(bis - m.t).toFixed(1)} s`
      + `${m.lesezeit ? ` (Lesezeit ${m.lesezeit.toFixed(1)} s)` : ''}`
      + `, ${finger.length ? `erste Berührung nach ${(finger[0].t - m.t).toFixed(1)} s (${finger.length} insgesamt)` : 'keine Berührung'}`);
  });
}

/** Aus einer Aufnahme die beiden Videos und die Prüfbilder. */
async function stelleFertig(name, buch, ordner, daten) {
  zeitleiste(daten);
  roh(ordner, daten, path.join(AUS, `${name}-ohne-rahmen.mp4`));
  const ziel = await schneide(ordner, daten, { titel: buch.titel, ziel: path.join(AUS, `${name}.mp4`) });
  console.log(`  ${daten.dauer.toFixed(1)} s, ${daten.bilder.length} Bilder → ${path.relative(ROOT, ziel)}`);
  if (daten.dauer > KURZ) console.log(`  Achtung: länger als ${KURZ} s. Regel R3 verlangt kurze Videos: einen Punkt streichen oder Texte kürzen`);
  const boegen = kontaktboegen(ordner, daten);
  const finger = fingerbogen(ordner, daten);
  console.log(`  Zum Prüfen vor der Abgabe: ${path.relative(ROOT, ordner)}/kontakt-1.png bis kontakt-${boegen.length}.png`
    + `${finger ? `, jede Berührung in ${path.relative(ROOT, finger)}` : ''}`);
}

/**
 * Schneidet die letzte Aufnahme neu, ohne die App zu starten: für Änderungen an Bühne, Titel und Aussehen der
 * Einblendungen (schnitt.js). Texte und Zeiten bleiben die der Aufnahme; wer sie ändert, nimmt neu auf.
 */
async function nurSchnitt(name) {
  const buch = require(path.join(FILME, `${name}.js`));
  const ordner = path.join(AUS, name);
  const datei = path.join(ordner, 'aufnahme.json');
  if (!fs.existsSync(datei)) throw new Error(`Von ${name} liegt keine Aufnahme vor. Erst aufnehmen: scripts/videos/run.sh ${name}`);
  const daten = JSON.parse(fs.readFileSync(datei, 'utf8'));
  const fehlt = daten.bilder.map((b) => b.datei).find((d) => !fs.existsSync(d));
  if (fehlt) throw new Error(`Zur Aufnahme von ${name} fehlt ${path.relative(ROOT, fehlt)}. Neu aufnehmen: scripts/videos/run.sh ${name}`);
  console.log(`${name}: „${buch.titel}“, neu geschnitten aus der Aufnahme vom ${fs.statSync(datei).mtime.toLocaleString('de-DE')}`);
  await stelleFertig(name, buch, ordner, daten);
}

async function dreh(name, { ohneProbe = false } = {}) {
  const buch = require(path.join(FILME, `${name}.js`));
  const ordner = path.join(AUS, name);
  fs.mkdirSync(ordner, { recursive: true });
  fs.rmSync(path.join(ordner, 'fehler.png'), { force: true });
  console.log(`${name}: „${buch.titel}“`);

  if (!ohneProbe) {
    await durchgang(buch, ordner, { probe: true });
    frischeDaten();
  }
  const daten = await durchgang(buch, ordner);
  if (daten.fremd.length) console.log('  Die App wollte fremde Adressen laden:', daten.fremd.join(', '));
  await stelleFertig(name, buch, ordner, daten);
}

async function main() {
  const args = process.argv.slice(2);
  const alle = fs.readdirSync(FILME).filter((f) => f.endsWith('.js')).map((f) => f.slice(0, -3)).sort();
  const namen = args.filter((a) => !a.startsWith('--'));
  const fremd = namen.filter((n) => !alle.includes(n));
  if (fremd.length) throw new Error(`Kein Drehbuch für ${fremd.join(', ')}. Es gibt: ${alle.join(', ')}`);
  const opt = { ohneProbe: args.includes('--ohne-probe') };

  if (args.includes('--nur-schnitt')) {
    for (const name of namen.length ? namen : alle) await nurSchnitt(name);
    return;
  }

  await assertPortFree();
  const vite = startVite();
  const fehler = [];
  try {
    await waitForServer();
    for (const [i, name] of (namen.length ? namen : alle).entries()) {
      try {
        if (i > 0) frischeDaten();
        await dreh(name, opt);
      } catch (e) {
        fehler.push(name);
        const bild = path.join(AUS, name, 'fehler.png');
        console.log(`  ${name} gescheitert: ${e.message.split('\n')[0]}${fs.existsSync(bild) ? ` (letztes Bild: ${path.relative(ROOT, bild)})` : ''}`);
      }
    }
  } finally {
    stopVite(vite);
  }
  if (fehler.length) throw new Error(`Nicht entstanden: ${fehler.join(', ')}`);
}

if (require.main === module) {
  main().catch((err) => {
    console.error(err.message);
    process.exit(1);
  });
}
