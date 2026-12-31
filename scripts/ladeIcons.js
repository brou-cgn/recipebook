/**
 * Lädt die echten Icons und Logos der App als Bilddateien, für Onboarding-Videos, Mockups und Entwürfe. Platzhalter
 * braucht dafür niemand: Was unter „Bilder & Icons“ gepflegt ist, ist ohne Anmeldung lesbar (`firestore.rules`).
 *
 * Aufruf:
 *   node scripts/ladeIcons.js            nach icons-out/ (steht in .gitignore)
 *   node scripts/ladeIcons.js <Ordner>   in einen anderen Ordner
 *
 * Ergebnis:
 *   original/<Schlüssel>.png   die hochgeladenen Bilder aus buttonIcons, bis 800 Pixel breit: für Videos diese nehmen
 *   klein/<Schlüssel>.png      dieselben auf Anzeigegröße aus settings/icons (128 Pixel), wie die App sie zeigt
 *   logo/                      App-Logo und Favicon aus settings/images
 *   uebersicht.json            je Schlüssel die Dateien; ein Icon, das nur ein Zeichen oder Emoji ist, steht dort als Text
 *   bestand.json               die drei Quellen unverändert (buttonIcons, settingsIcons, settingsImages), etwa um sie
 *                              in die lokalen Emulatoren zu legen: Dort zeigt die App sonst nur ihre Ersatzbilder
 *
 * Braucht Node ab 22 und Zugang zu firestore.googleapis.com. Hinter einem Proxy: NODE_USE_ENV_PROXY=1 davorsetzen.
 */
const fs = require('fs');
const path = require('path');

const PROJEKT = process.env.REACT_APP_FIREBASE_PROJECT_ID || 'broubook';
const BASIS = `https://firestore.googleapis.com/v1/projects/${PROJEKT}/databases/(default)/documents`;
const ENDUNGEN = { 'image/png': 'png', 'image/jpeg': 'jpg', 'image/svg+xml': 'svg', 'image/webp': 'webp', 'image/gif': 'gif', 'image/x-icon': 'ico' };

/**
 * Ein Bild aus einer data:-URI. Alles andere (Emoji, Text, Adresse) ist kein Bild.
 * @returns {{endung: string, daten: Buffer}|null}
 */
function ausDataUri(wert) {
  const treffer = /^data:(image\/[a-z0-9.+-]+);base64,(.+)$/is.exec(typeof wert === 'string' ? wert : '');
  if (!treffer) return null;
  const endung = ENDUNGEN[treffer[1].toLowerCase()] || 'bin';
  return { endung, daten: Buffer.from(treffer[2], 'base64') };
}

/** Der Schlüssel als Dateiname: Er kommt aus der Datenbank und darf nicht aus dem Ordner hinausführen. */
function dateiname(schluessel) {
  return String(schluessel).replace(/[^A-Za-z0-9_-]/g, '_').slice(0, 120) || '_';
}

/** Ein Wert, wie ihn die Firestore-Schnittstelle liefert, als gewöhnlicher Wert. Was hier nicht gebraucht wird, ist null. */
function wertAus(feld) {
  if (!feld) return null;
  if ('stringValue' in feld) return feld.stringValue;
  if ('integerValue' in feld) return Number(feld.integerValue);
  if ('mapValue' in feld) return felderAus(feld.mapValue.fields);
  return null;
}

function felderAus(felder = {}) {
  return Object.fromEntries(Object.entries(felder).map(([name, feld]) => [name, wertAus(feld)]));
}

async function lies(pfad) {
  const antwort = await fetch(`${BASIS}/${pfad}`);
  if (!antwort.ok) throw new Error(`${pfad}: HTTP ${antwort.status}`);
  return antwort.json();
}

/** Alle Dokumente einer Sammlung als { id: Felder }. */
async function liesSammlung(name) {
  const alle = {};
  let seite = '';
  do {
    const { documents = [], nextPageToken = '' } = await lies(`${name}?pageSize=100${seite && `&pageToken=${encodeURIComponent(seite)}`}`);
    for (const dokument of documents) alle[dokument.name.split('/').pop()] = felderAus(dokument.fields);
    seite = nextPageToken;
  } while (seite);
  return alle;
}

/**
 * Schreibt die Bilder in den Ordner und nennt je Schlüssel, was daraus wurde.
 * @param {string} ordner
 * @param {{originale: Object<string, string>, kleine: Object<string, string>, logos: Object<string, string>}} bestand
 * @returns {Object<string, {original?: string, klein?: string, logo?: string, text?: string, adresse?: string}>}
 */
function schreibe(ordner, { originale, kleine, logos }) {
  const uebersicht = {};
  const lege = (art, unterordner, werte) => {
    for (const [schluessel, wert] of Object.entries(werte)) {
      const eintrag = (uebersicht[schluessel] ||= {});
      const bild = ausDataUri(wert);
      if (!bild) {
        if (typeof wert === 'string' && wert) eintrag[/^https?:/i.test(wert) ? 'adresse' : 'text'] = wert;
        continue;
      }
      const datei = path.join(unterordner, `${dateiname(schluessel)}.${bild.endung}`);
      fs.mkdirSync(path.join(ordner, unterordner), { recursive: true });
      fs.writeFileSync(path.join(ordner, datei), bild.daten);
      eintrag[art] = datei;
    }
  };
  lege('original', 'original', originale);
  lege('klein', 'klein', kleine);
  lege('logo', 'logo', logos);
  fs.writeFileSync(path.join(ordner, 'uebersicht.json'), `${JSON.stringify(uebersicht, null, 2)}\n`);
  return uebersicht;
}

async function main() {
  const ordner = path.resolve(process.argv[2] || path.join(__dirname, '..', 'icons-out'));
  const [buttonIcons, paket, bilder] = await Promise.all([
    liesSammlung('buttonIcons'),
    lies('settings/icons').then((dokument) => felderAus(dokument.fields)),
    lies('settings/images').then((dokument) => felderAus(dokument.fields)),
  ]);
  const originale = Object.fromEntries(Object.entries(buttonIcons).map(([schluessel, { value }]) => [schluessel, value]));
  const uebersicht = schreibe(ordner, { originale, kleine: paket.icons || {}, logos: bilder });
  fs.writeFileSync(path.join(ordner, 'bestand.json'), JSON.stringify({ buttonIcons: originale, settingsIcons: paket, settingsImages: bilder }));
  const zahl = (art) => Object.values(uebersicht).filter((eintrag) => eintrag[art]).length;
  console.log(`${zahl('original')} Originale, ${zahl('klein')} auf Anzeigegröße, ${zahl('logo')} Logos, ${zahl('text')} nur als Text → ${ordner}`);
}

if (require.main === module) {
  main().catch((fehler) => {
    console.error(`Icons nicht geladen: ${fehler.message}`);
    process.exit(1);
  });
}

module.exports = { ausDataUri, dateiname, felderAus, schreibe };
