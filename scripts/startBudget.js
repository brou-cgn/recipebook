/**
 * Größe der Startdateien nach dem Build (Tech-Check P24): alles, was ein Gerät laden muss, bevor die App etwas
 * zeigt, also Skripte, vorgeladene Module und Stylesheets aus build/index.html, gezippt.
 *
 * Aufruf nach `npm run build`: node scripts/startBudget.js [Build-Ordner]. Die CI bricht über der Grenze ab.
 * Mit der CI vergleichbar ist nur ein Build mit ihren Platzhaltern für Firebase (.github/workflows/ci.yml, Schritt
 * „Build“): Ohne sie fällt der Start rund 600 Bytes kleiner aus, und was hier noch passt, scheitert dort.
 *
 * Darüber? Meist hängt ein großes Modul an einem kleinen Import im Startpfad. Welche Module dort nicht hingehören
 * und wie ein verirrtes hineinkommt, zeigt src/startBundlePolicy.test.js; Ansichten und Dialoge lädt React.lazy,
 * alles andere import(). Die Grenzen dürfen sinken, steigen nur mit Begründung im PR.
 */
const fs = require('fs');
const path = require('path');
const zlib = require('zlib');

// Gezippte Bytes. Stand 28.12.2026: Skripte 343.600, Stylesheets 23.800.
// Stand 31.12.2026: Skripte 350.200, Stylesheets 17.500. Davor lag `main` bei 352.000, genau an der Grenze; seither lädt
// utils/imageUtils.js nicht mehr mit dem Start (rund 2.400 gespart, src/startBundlePolicy.test.js hält es fest).
// Stand 01.01.2027: Skripte 349.900, Stylesheets 17.500 (ohne die frühere Einführung des Kochateliers).
const GRENZEN = { js: 352000, css: 25000 };

/** Dateien, die build/index.html selbst lädt. */
function startDateien(html) {
  const tags = html.match(/<(?:script|link)\b[^>]*>/g) || [];
  const pfade = tags
    .filter((tag) => tag.startsWith('<script') || /rel="(?:modulepreload|stylesheet)"/.test(tag))
    .map((tag) => tag.match(/(?:src|href)="\/?(assets\/[^"]+\.(?:js|css))"/)?.[1])
    .filter(Boolean);
  return [...new Set(pfade)];
}

/** Gezippte Größe je Art und was über der Grenze liegt. */
function messe(dateien, lies, grenzen = GRENZEN) {
  const summe = { js: 0, css: 0 };
  dateien.forEach((datei) => {
    summe[path.extname(datei).slice(1)] += zlib.gzipSync(lies(datei), { level: 9 }).length;
  });
  return { summe, zuGross: Object.keys(grenzen).filter((art) => summe[art] > grenzen[art]) };
}

if (require.main === module) {
  const ordner = path.resolve(process.argv[2] || path.join(__dirname, '..', 'build'));
  const dateien = startDateien(fs.readFileSync(path.join(ordner, 'index.html'), 'utf8'));
  if (dateien.length === 0) {
    console.error(`Keine Startdateien in ${path.join(ordner, 'index.html')} gefunden.`);
    process.exit(1);
  }
  const { summe, zuGross } = messe(dateien, (datei) => fs.readFileSync(path.join(ordner, datei)));
  Object.keys(GRENZEN).forEach((art) => {
    console.log(`Start ${art}: ${(summe[art] / 1000).toFixed(1)} kB gezippt, Grenze ${GRENZEN[art] / 1000} kB`);
  });
  if (zuGross.length > 0) {
    console.error(`Zu groß: ${zuGross.join(', ')}. Was dagegen hilft, steht oben in scripts/startBudget.js.`);
    process.exit(1);
  }
}

module.exports = { GRENZEN, startDateien, messe };
