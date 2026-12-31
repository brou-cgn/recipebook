#!/usr/bin/env node
/**
 * Dreht Videos nach Drehbuch (filme/<name>.js): Sprechertexte holen, die App aufnehmen, schneiden.
 * Gestartet von scripts/videos/run.sh (docs/setup/videos.md): Der Befehl bringt die Emulatoren und die Demo-Daten mit.
 *
 *   node scripts/videos/dreh.js [name ...] [--ohne-ton] [--ohne-probe]     ohne Namen: alle Drehbücher
 *   node scripts/videos/dreh.js [name ...] --nur-schnitt                   die letzte Aufnahme neu schneiden, ohne App
 */
const fs = require('fs');
const path = require('path');
const { execFileSync } = require('child_process');
const { startVite, stopVite, assertPortFree, waitForServer } = require('../screenshots/capture');
const { oeffne, schlaf } = require('./aufnahme');
const { roh, schneide, kontaktboegen, fingerbogen } = require('./schnitt');
const { sprich } = require('./gemini');
const { verstoesse } = require('./regelpruefung');

const ROOT = path.join(__dirname, '..', '..');
const AUS = path.join(ROOT, 'videos-out');
const FILME = path.join(__dirname, 'filme');

const VORLAUF = 0.3; // Sekunden zwischen Einblendung und erstem Wort
const PAUSE = 0.55; // Sekunden nach dem letzten Wort einer Szene
const OHNE_TEXT = 2.5; // Mindestdauer einer Szene ohne Sprecher

/** Gesprochen wird die Einblendung, außer das Drehbuch nennt einen eigenen Text (`sprecher: null`: Szene ohne Stimme). */
const gesprochen = (szene) => (szene.sprecher === undefined ? szene.text : szene.sprecher);

/** Die Daten wieder so, wie run.sh sie angelegt hat: Ein Durchgang ändert sie (Portionen, Timer, Favoriten). */
function frischeDaten() {
  for (const skript of ['scripts/screenshots/seed.js', 'scripts/videos/demoDaten.js']) {
    execFileSync(process.execPath, [skript], { cwd: ROOT, stdio: ['ignore', 'ignore', 'inherit'] });
  }
}

/**
 * Ein Durchgang durch das Drehbuch. `stimmen` null: Probe ohne Aufnahme. Der Dev-Server übersetzt jede Ansicht erst
 * beim ersten Aufruf, das wären in der Aufnahme Wartezeiten, die es in der App nicht gibt; außerdem scheitert ein
 * falscher Selektor so vor der Aufnahme.
 */
async function durchgang(buch, ordner, stimmen) {
  const probe = !stimmen;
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
      const stimme = probe ? null : stimmen[i];
      const marke = probe ? null : film.marke({
        text: szene.text,
        ...(stimme ? { sprecherDatei: stimme.datei, sprecherAb: film.jetzt() + VORLAUF, sprecherDauer: stimme.dauer } : {}),
      });
      try {
        await szene.aktion(film);
      } catch (e) {
        throw new Error(`Szene ${i + 1}: ${e.message}`);
      }
      await pruefeRegeln(`nach Szene ${i + 1}`);
      if (!marke) continue;
      const rest = marke.t + (stimme ? VORLAUF + stimme.dauer + PAUSE : (szene.mindestens || OHNE_TEXT)) - film.jetzt();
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
      + `${m.sprecherDauer ? `, Sprecher ${m.sprecherDauer.toFixed(1)} s` : ''}`
      + `, ${finger.length ? `erste Berührung nach ${(finger[0].t - m.t).toFixed(1)} s (${finger.length} insgesamt)` : 'keine Berührung'}`);
  });
}

/** Aus einer Aufnahme die beiden Videos und die Prüfbilder. */
async function stelleFertig(name, buch, ordner, daten) {
  zeitleiste(daten);
  roh(ordner, daten, path.join(AUS, `${name}-ohne-rahmen.mp4`));
  const ziel = await schneide(ordner, daten, { titel: buch.titel, ziel: path.join(AUS, `${name}.mp4`) });
  console.log(`  ${daten.dauer.toFixed(1)} s, ${daten.bilder.length} Bilder → ${path.relative(ROOT, ziel)}`);
  const boegen = kontaktboegen(ordner, daten);
  const finger = fingerbogen(ordner, daten);
  console.log(`  Zum Prüfen vor der Abgabe: ${path.relative(ROOT, ordner)}/kontakt-1.png bis kontakt-${boegen.length}.png`
    + `${finger ? `, jede Berührung in ${path.relative(ROOT, finger)}` : ''}`);
}

/**
 * Schneidet die letzte Aufnahme neu, ohne die App zu starten: für Änderungen an Bühne, Titel und Aussehen der
 * Einblendungen (schnitt.js). Texte, Stimme und Zeiten bleiben die der Aufnahme; wer sie ändert, nimmt neu auf.
 */
async function nurSchnitt(name) {
  const buch = require(path.join(FILME, `${name}.js`));
  const ordner = path.join(AUS, name);
  const datei = path.join(ordner, 'aufnahme.json');
  if (!fs.existsSync(datei)) throw new Error(`Von ${name} liegt keine Aufnahme vor. Erst aufnehmen: scripts/videos/run.sh ${name}`);
  const daten = JSON.parse(fs.readFileSync(datei, 'utf8'));
  const fehlt = [...daten.bilder.map((b) => b.datei), ...daten.marken.map((m) => m.sprecherDatei).filter(Boolean)].find((d) => !fs.existsSync(d));
  if (fehlt) throw new Error(`Zur Aufnahme von ${name} fehlt ${path.relative(ROOT, fehlt)}. Neu aufnehmen: scripts/videos/run.sh ${name}`);
  console.log(`${name}: „${buch.titel}“, neu geschnitten aus der Aufnahme vom ${fs.statSync(datei).mtime.toLocaleString('de-DE')}`);
  await stelleFertig(name, buch, ordner, daten);
}

async function dreh(name, { ohneTon = false, ohneProbe = false } = {}) {
  const buch = require(path.join(FILME, `${name}.js`));
  const ordner = path.join(AUS, name);
  fs.mkdirSync(ordner, { recursive: true });
  fs.rmSync(path.join(ordner, 'fehler.png'), { force: true });
  console.log(`${name}: „${buch.titel}“`);

  const stimmen = [];
  for (const szene of buch.szenen) {
    const text = ohneTon ? null : gesprochen(szene);
    stimmen.push(text ? await sprich(text, buch.stimme ? { stimme: buch.stimme } : undefined) : null);
  }
  if (!ohneTon) console.log('  Sprecher:', stimmen.map((s) => (s ? `${s.dauer.toFixed(1)} s` : '–')).join(', '));
  stimmen.forEach((s, i) => {
    if (s && !s.passt) console.log(`  Achtung, Szene ${i + 1}: gesprochen wird „${s.gehoert}“ statt „${gesprochen(buch.szenen[i])}“`);
  });

  if (!ohneProbe) {
    await durchgang(buch, ordner, null);
    frischeDaten();
  }
  const daten = await durchgang(buch, ordner, stimmen);
  if (daten.fremd.length) console.log('  Die App wollte fremde Adressen laden:', daten.fremd.join(', '));
  await stelleFertig(name, buch, ordner, daten);
}

async function main() {
  const args = process.argv.slice(2);
  const alle = fs.readdirSync(FILME).filter((f) => f.endsWith('.js')).map((f) => f.slice(0, -3)).sort();
  const namen = args.filter((a) => !a.startsWith('--'));
  const fremd = namen.filter((n) => !alle.includes(n));
  if (fremd.length) throw new Error(`Kein Drehbuch für ${fremd.join(', ')}. Es gibt: ${alle.join(', ')}`);
  const opt = { ohneTon: args.includes('--ohne-ton'), ohneProbe: args.includes('--ohne-probe') };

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
