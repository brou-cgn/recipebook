/**
 * Alle gepflegten Icons der Knöpfe klein in einem Dokument (Tech-Check P64).
 *
 * Unter „Bilder & Icons“ hochgeladene Bilder liegen je Schlüssel in buttonIcons, bis zu 800 Pixel breit und zusammen
 * 5,5 MB groß. Angezeigt werden sie mit höchstens 36 Pixeln. Bis Dezember 2026 lud jeder Start der App alle
 * 205 Dokumente (3,7 MB über das Netz). Jetzt lädt sie settings/icons: dieselben Icons auf Anzeigegröße, zusammen
 * unter 0,4 MB und damit klein genug für den Zwischenspeicher im Browser. Die Originale liest nur die Verwaltung.
 *
 * settings/icons: icons (Schlüssel → Bild als data:-URI oder kurzer Text) und stand (Lesezeitpunkt in ms). Derselbe
 * stand steht als iconsStand in settings/app: Daran sieht die App, ob ihr Zwischenspeicher noch gilt.
 */

const {isDeepStrictEqual} = require('node:util');

/** Höchstens 36 Pixel in der Anzeige, auf dem Handy drei Gerätepixel je Pixel. */
const KANTE = 128;
/** Das Standardbild der Menüs füllt in der Zeitleiste ein ganzes Feld (96 Pixel, beschnitten). */
const KANTE_JE_ICON = {timelineMenuDefaultImg: 512, timelineMenuDefaultImgDark: 512};
/** Weit über dem Bestand (205). */
const MAX_ICONS = 1000;
/** Ein Firestore-Dokument darf 1 MiB groß sein. */
const MAX_ZEICHEN = 950000;

/** Ob die App das Icon anzeigt. In der Verwaltung abgelegte Kategoriebilder (buttonIconRows.js) sieht nur der Admin. */
const zeigtDieApp = (schluessel) => !schluessel.startsWith('categoryImageRow__');

/**
 * Ein Icon auf Anzeigegröße. Text und Emoji bleiben, wie sie sind, ebenso ein Bild, das sich nicht lesen lässt oder
 * dabei nicht kleiner würde.
 * @param {*} wert - data:-URI oder kurzer Text
 * @param {number} [kante] - Pixel, in die das Bild passen soll
 * @return {Promise<string>}
 */
async function kleinesIcon(wert, kante = KANTE) {
  if (typeof wert !== 'string') return '';
  const kopf = /^data:image\/[a-z0-9.+-]+;base64,/i.exec(wert)?.[0];
  if (!kopf) return wert;
  const sharp = require('sharp');
  try {
    const klein = await sharp(Buffer.from(wert.slice(kopf.length), 'base64'))
        .resize({width: kante, height: kante, fit: 'inside', withoutEnlargement: true})
        .png({palette: true, quality: 95, effort: 7})
        .toBuffer();
    const neu = `data:image/png;base64,${klein.toString('base64')}`;
    return neu.length < wert.length ? neu : wert;
  } catch (error) {
    console.warn(`iconPaket: Bild nicht lesbar, bleibt wie hochgeladen: ${error.message}`);
    return wert;
  }
}

/**
 * Baut settings/icons aus buttonIcons neu. Geschrieben wird nur, wenn sich etwas geändert hat, sonst lüden alle Geräte
 * dieselben Icons noch einmal.
 * @param {Object} abhaengig
 * @param {FirebaseFirestore.Firestore} abhaengig.db
 * @return {Promise<{stand: number, anzahl: number, geschrieben: boolean}>} stand: Lesezeitpunkt in ms, jede frühere
 *   Änderung steckt im Paket
 */
async function baueIconPaket({db}) {
  const quelle = await db.collection('buttonIcons').limit(MAX_ICONS).get();
  const icons = Object.fromEntries(await Promise.all(quelle.docs
      .filter(({id}) => zeigtDieApp(id))
      .map(async (doc) => [doc.id, await kleinesIcon(doc.data().value, KANTE_JE_ICON[doc.id])])));

  const zeichen = JSON.stringify(icons).length;
  if (zeichen > MAX_ZEICHEN) {
    throw new Error(`Icon-Paket zu groß für ein Dokument: ${zeichen} Zeichen, ${Object.keys(icons).length} Icons`);
  }

  const stand = quelle.readTime.toMillis();
  const paketRef = db.collection('settings').doc('icons');
  const appRef = db.collection('settings').doc('app');
  const geschrieben = await db.runTransaction(async (tx) => {
    const [paket, app] = await tx.getAll(paketRef, appRef);
    const bisher = paket.data();
    if (bisher && bisher.stand === app.data()?.iconsStand && isDeepStrictEqual(bisher.icons, icons)) return false;
    tx.set(paketRef, {icons, stand});
    tx.set(appRef, {iconsStand: stand}, {merge: true});
    return true;
  });
  return {stand, anzahl: Object.keys(icons).length, geschrieben};
}

/**
 * Arbeitet Änderungen nacheinander ab. Die Verwaltung schreibt ein Icon oft auf einmal in bis zu vier Fassungen (hell,
 * dunkel, aktiv); was ein Lauf schon gelesen hat, baut kein weiterer noch einmal.
 * @param {function(): Promise<{stand: number}>} baue
 * @return {function(number): Promise<Object|null>} mit dem Zeitpunkt der Änderung in ms; null, wenn sie schon im
 *   Paket steckt
 */
function nacheinander(baue) {
  let enthaeltBis = 0;
  let laufend = Promise.resolve();
  return (geaendertUm) => {
    const lauf = laufend.then(async () => {
      if (geaendertUm < enthaeltBis) return null;
      const ergebnis = await baue();
      enthaeltBis = ergebnis.stand;
      return ergebnis;
    });
    laufend = lauf.catch(() => {});
    return lauf;
  };
}

module.exports = {KANTE, baueIconPaket, kleinesIcon, nacheinander};
