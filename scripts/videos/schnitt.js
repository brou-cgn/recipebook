/**
 * Schneidet aus einer Aufnahme (aufnahme.js) die Videos (docs/setup/videos.md):
 * - `roh`: nur der Bildschirm im Format des Handys, ohne Ton
 * - `schneide`: Hochformat 1080 x 1920 mit Handy im Rahmen, Titel, Einblendungen und Sprecherspur
 * - `kontaktboegen`: je Szene ein Streifen mit Einzelbildern, zum Prüfen vor der Abgabe
 * - `fingerbogen`: jede Berührung im Ausschnitt, zum Prüfen, was der Finger trifft und ob man ihn sieht
 * Rahmen und Texte zeichnet Chromium (saubere Schrift, runde Ecken), zusammengesetzt wird mit ffmpeg.
 */
const fs = require('fs');
const path = require('path');
const { execFileSync } = require('child_process');
const { chromium } = require('playwright');

// JPEG liefert volle Farbwerte nach BT.601; das Video bekommt BT.709 mit begrenztem Bereich und ist so gekennzeichnet
const VON_JPEG = 'in_color_matrix=bt601:in_range=pc';
const NACH_VIDEO = 'out_color_matrix=bt709:out_range=tv';
const KENNZEICHEN = ['-color_range', 'tv', '-colorspace', 'bt709', '-color_primaries', 'bt709', '-color_trc', 'bt709'];
const H264 = ['-c:v', 'libx264', '-preset', 'slow', ...KENNZEICHEN, '-movflags', '+faststart'];

const B = { breite: 1080, hoehe: 1920 };
// Bildschirm des Handys auf der Bühne (Seitenverhältnis 390 : 844) und der Rahmen darum
const SCHIRM = { x: 189, y: 318, breite: 702, hoehe: 1520, radius: 58 };
const RAHMEN = 14;
const TEXTFELD = { hoehe: 300 };
const FARBEN = { oben: '#fbf6ef', unten: '#f0e4d5', rahmen: '#1c1b1d', text: '#231d16', akzent: '#a65800' };
const BLENDE = 0.22;
const TONRATE = 24000;

/** Liste der Einzelbilder mit ihrer Standzeit für ffmpeg (der Screencast liefert nur Bilder, wenn sich etwas bewegt). */
function bildliste(ordner, daten) {
  const zeile = (datei) => `file '${datei.replace(/'/g, "'\\''")}'`;
  const zeilen = ['ffconcat version 1.0'];
  daten.bilder.forEach((b, i) => {
    const bis = i + 1 < daten.bilder.length ? daten.bilder[i + 1].t : daten.dauer;
    zeilen.push(zeile(b.datei), `duration ${Math.max(0.001, bis - b.t).toFixed(4)}`);
  });
  // Das letzte Bild noch einmal: ffmpeg wertet die Dauer des letzten Eintrags sonst nicht
  if (daten.bilder.length) zeilen.push(zeile(daten.bilder[daten.bilder.length - 1].datei));
  const datei = path.join(ordner, 'bilder.ffconcat');
  fs.writeFileSync(datei, zeilen.join('\n'));
  return datei;
}

/** Video ohne Rahmen und Ton, so groß wie die Aufnahme. */
function roh(ordner, daten, ziel, { fps = 30 } = {}) {
  execFileSync('ffmpeg', ['-hide_banner', '-loglevel', 'error', '-nostdin', '-y', '-f', 'concat', '-safe', '0', '-i', bildliste(ordner, daten),
    '-vf', `fps=${fps},scale=${daten.breite}:${daten.hoehe}:flags=lanczos:${VON_JPEG}:${NACH_VIDEO},format=yuv420p`,
    ...H264, '-crf', '17', '-t', daten.dauer.toFixed(3), ziel], { stdio: 'inherit' });
  return ziel;
}

const rund = ({ x, y, breite, hoehe, radius: r }) => `M${x + r} ${y}H${x + breite - r}A${r} ${r} 0 0 1 ${x + breite} ${y + r}V${y + hoehe - r}`
  + `A${r} ${r} 0 0 1 ${x + breite - r} ${y + hoehe}H${x + r}A${r} ${r} 0 0 1 ${x} ${y + hoehe - r}V${y + r}A${r} ${r} 0 0 1 ${x + r} ${y}Z`;
const html = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

function buehneHtml(titel) {
  const aussen = { x: SCHIRM.x - RAHMEN, y: SCHIRM.y - RAHMEN, breite: SCHIRM.breite + 2 * RAHMEN, hoehe: SCHIRM.hoehe + 2 * RAHMEN, radius: SCHIRM.radius + RAHMEN };
  return `<!doctype html><meta charset="utf-8"><style>
html,body{margin:0;background:transparent}
.titel{position:absolute;left:0;top:44px;width:${B.breite}px;text-align:center;font:650 27px/1 Inter,sans-serif;letter-spacing:.16em;text-transform:uppercase;color:${FARBEN.akzent}}
</style>
<svg width="${B.breite}" height="${B.hoehe}" xmlns="http://www.w3.org/2000/svg" style="position:absolute;left:0;top:0">
<defs>
<linearGradient id="grund" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${FARBEN.oben}"/><stop offset="1" stop-color="${FARBEN.unten}"/></linearGradient>
<filter id="weich" x="-30%" y="-30%" width="160%" height="160%"><feGaussianBlur stdDeviation="26"/></filter>
<clipPath id="ohneSchirm"><path clip-rule="evenodd" d="M0 0H${B.breite}V${B.hoehe}H0Z ${rund(SCHIRM)}"/></clipPath>
</defs>
<g clip-path="url(#ohneSchirm)">
<rect width="${B.breite}" height="${B.hoehe}" fill="url(#grund)"/>
<path d="${rund({ ...aussen, y: aussen.y + 16 })}" fill="rgba(70,45,20,.38)" filter="url(#weich)"/>
<path d="${rund(aussen)}" fill="${FARBEN.rahmen}"/>
</g>
</svg>
<div class="titel">${html(titel)}</div>`;
}

function textHtml(text) {
  return `<!doctype html><meta charset="utf-8"><style>
html,body{margin:0;background:transparent}
.feld{position:absolute;left:0;top:92px;width:${B.breite}px;height:${TEXTFELD.hoehe - 100}px;display:flex;align-items:center;justify-content:center}
.text{max-width:930px;text-align:center;font:640 45px/1.24 Inter,sans-serif;letter-spacing:-.012em;color:${FARBEN.text};text-wrap:balance}
</style><div class="feld"><div class="text">${html(text)}</div></div>`;
}

/** Zeichnet die Bühne (mit Loch für den Bildschirm) und je Einblendung eine Texttafel, beides mit durchsichtigem Grund. */
async function zeichne(ordner, titel, texte) {
  const browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: B.breite, height: B.hoehe }, deviceScaleFactor: 1 });
  await page.setContent(buehneHtml(titel));
  const buehne = path.join(ordner, 'buehne.png');
  await page.screenshot({ path: buehne, omitBackground: true });
  const tafeln = [];
  await page.setViewportSize({ width: B.breite, height: TEXTFELD.hoehe });
  for (const [i, text] of texte.entries()) {
    await page.setContent(textHtml(text));
    const zuHoch = await page.evaluate(() => document.querySelector('.text').offsetHeight > document.querySelector('.feld').offsetHeight);
    if (zuHoch) console.log(`  Achtung: Einblendung ${i + 1} ist zu lang für das Textfeld: „${text}“`);
    const datei = path.join(ordner, `text-${i}.png`);
    await page.screenshot({ path: datei, omitBackground: true });
    tafeln.push(datei);
  }
  await browser.close();
  return { buehne, tafeln };
}

/** Kopf einer WAV-Datei (16 Bit, mono) für `bytes` Bytes Ton. */
function wavKopf(bytes, rate) {
  const kopf = Buffer.alloc(44);
  kopf.write('RIFF', 0); kopf.writeUInt32LE(36 + bytes, 4); kopf.write('WAVEfmt ', 8); kopf.writeUInt32LE(16, 16);
  kopf.writeUInt16LE(1, 20); kopf.writeUInt16LE(1, 22); kopf.writeUInt32LE(rate, 24); kopf.writeUInt32LE(rate * 2, 28);
  kopf.writeUInt16LE(2, 32); kopf.writeUInt16LE(16, 34); kopf.write('data', 36); kopf.writeUInt32LE(bytes, 40);
  return kopf;
}

/** Sprecherspur: jede Sprachdatei an ihre Stelle der Zeitleiste. */
function tonspur(ordner, dauer, klips) {
  const spur = new Int16Array(Math.ceil(dauer * TONRATE));
  for (const { datei, ab } of klips) {
    const wav = fs.readFileSync(datei);
    const rate = wav.readUInt32LE(wav.indexOf(Buffer.from('fmt ')) + 12);
    if (rate !== TONRATE) throw new Error(`${datei}: ${rate} Hz statt ${TONRATE} Hz`);
    const start = wav.indexOf(Buffer.from('data')) + 8;
    const proben = new Int16Array(wav.buffer.slice(wav.byteOffset + start, wav.byteOffset + start + Math.floor((wav.length - start) / 2) * 2));
    const versatz = Math.round(ab * TONRATE);
    for (let i = 0; i < proben.length && versatz + i < spur.length; i += 1) spur[versatz + i] = proben[i];
  }
  const pcm = Buffer.from(spur.buffer);
  const ziel = path.join(ordner, 'ton.wav');
  fs.writeFileSync(ziel, Buffer.concat([wavKopf(pcm.length, TONRATE), pcm]));
  return ziel;
}

/**
 * Das fertige Video im Hochformat.
 * @param {string} ordner Arbeitsordner der Aufnahme
 * @param {object} daten Rückgabe von film.ende()
 * @param {{ titel: string, ziel: string, fps?: number }} opt
 */
async function schneide(ordner, daten, { titel, ziel, fps = 30 }) {
  const marken = daten.marken.filter((m) => m.text);
  const { buehne, tafeln } = await zeichne(ordner, titel, marken.map((m) => m.text));
  const klips = daten.marken.filter((m) => m.sprecherDatei).map((m) => ({ datei: m.sprecherDatei, ab: m.sprecherAb }));
  const ton = klips.length ? tonspur(ordner, daten.dauer, klips) : null;

  const args = ['-hide_banner', '-loglevel', 'error', '-nostdin', '-y', '-f', 'concat', '-safe', '0', '-i', bildliste(ordner, daten), '-i', buehne];
  // Zusammengesetzt wird in RGB, damit die Schrift der Tafeln scharf bleibt; erst am Ende entsteht das Videoformat
  const filter = [
    `[0:v]fps=${fps},scale=${SCHIRM.breite}:${SCHIRM.hoehe}:flags=lanczos:${VON_JPEG},format=gbrp[schirm]`,
    `color=c=black:s=${B.breite}x${B.hoehe}:r=${fps},format=gbrp[grund]`,
    `[grund][schirm]overlay=${SCHIRM.x}:${SCHIRM.y}:shortest=1:format=gbrp[v0]`,
    '[v0][1:v]overlay=0:0:format=gbrp[v1]',
  ];
  let letzter = 'v1';
  marken.forEach((m, i) => {
    const bis = i + 1 < marken.length ? marken[i + 1].t : daten.dauer;
    // Die erste Tafel steht vom ersten Bild an und blendet nicht ein: Das Video beginnt nicht ohne Text, und das
    // Vorschaubild (meist das erste Bild) trägt ihn auch
    const sofort = i === 0 && m.t < 0.5;
    const von = sofort ? 0 : Math.max(0, m.t);
    const laenge = Math.max(0.6, bis - von);
    args.push('-loop', '1', '-framerate', String(fps), '-t', laenge.toFixed(3), '-i', tafeln[i]);
    const ein = sofort ? '' : `fade=t=in:st=0:d=${BLENDE}:alpha=1,`;
    filter.push(`[${i + 2}:v]format=rgba,${ein}fade=t=out:st=${(laenge - BLENDE).toFixed(3)}:d=${BLENDE}:alpha=1,setpts=PTS-STARTPTS+${von.toFixed(3)}/TB[t${i}]`);
    filter.push(`[${letzter}][t${i}]overlay=0:0:format=gbrp:eof_action=pass[w${i}]`);
    letzter = `w${i}`;
  });
  filter.push(`[${letzter}]scale=${B.breite}:${B.hoehe}:${NACH_VIDEO},format=yuv420p[v]`);
  if (ton) args.push('-i', ton);
  args.push('-filter_complex', filter.join(';'), '-map', '[v]');
  // 3 dB Luft nach oben: AAC schwingt über die Spitzen der Vorlage hinaus
  if (ton) args.push('-map', `${marken.length + 2}:a`, '-af', 'volume=-3dB', '-c:a', 'aac', '-b:a', '160k', '-ar', '48000');
  args.push(...H264, '-crf', '18', '-t', daten.dauer.toFixed(3), ziel);
  execFileSync('ffmpeg', args, { stdio: 'inherit' });
  return ziel;
}

/** Das Bild der Aufnahme, das zur Zeit `t` zu sehen ist. */
const bildBei = (daten, t) => (daten.bilder.findLast((b) => b.t <= t) || daten.bilder[0]).datei;

/**
 * Je Szene ein Streifen mit Bildern der Aufnahme, um das Video vor der Abgabe zu prüfen, ohne es abzuspielen
 * (.claude/skills/onboarding-videos/SKILL.md, „Selbst prüfen“). Rückgabe: die Dateien, eine je Szene.
 */
function kontaktboegen(ordner, daten, { jeSzene = 6, breite = 300 } = {}) {
  fs.readdirSync(ordner).filter((f) => /^kontakt-\d+\.png$/.test(f)).forEach((f) => fs.rmSync(path.join(ordner, f)));
  const marken = daten.marken.filter((m) => m.text);
  return marken.map((m, i) => {
    const bis = i + 1 < marken.length ? marken[i + 1].t : daten.dauer;
    const zeiten = Array.from({ length: jeSzene }, (_, k) => m.t + 0.15 + ((bis - m.t - 0.25) * k) / (jeSzene - 1));
    const bilder = zeiten.map((t) => bildBei(daten, t));
    const ziel = path.join(ordner, `kontakt-${i + 1}.png`);
    execFileSync('ffmpeg', ['-hide_banner', '-loglevel', 'error', '-nostdin', '-y', ...bilder.flatMap((b) => ['-i', b]), '-filter_complex',
      `${bilder.map((_, k) => `[${k}:v]scale=${breite}:-1[b${k}]`).join(';')};${bilder.map((_, k) => `[b${k}]`).join('')}hstack=inputs=${bilder.length}`,
      '-frames:v', '1', ziel], { stdio: 'inherit' });
    return ziel;
  });
}

/**
 * Jede Berührung der Aufnahme im Ausschnitt, in der Reihenfolge des Videos: Trifft der Finger, wovon die Szene spricht,
 * und ist er auf seinem Untergrund zu sehen? Die Kontaktbögen treffen einen Tipp nur zufällig, er dauert 0,1 s.
 * Rückgabe: die Datei, oder null bei einer Aufnahme ohne Berührung.
 */
function fingerbogen(ordner, daten, { spalten = 6, kante = 260 } = {}) {
  const ziel = path.join(ordner, 'finger.png');
  fs.rmSync(ziel, { force: true });
  const tipps = daten.beruehrungen || [];
  if (!tipps.length) return null;
  // Ausschnitt um die Stelle, in Pixeln der Aufnahme; am Rand des Bildschirms rückt er nach innen
  const seite = Math.min(kante * daten.faktor, daten.breite, daten.hoehe);
  const ecke = (mitte, gesamt) => Math.round(Math.max(0, Math.min(gesamt - seite, mitte * daten.faktor - seite / 2)));
  const teile = tipps.map((b, k) => `[${k}:v]crop=${seite}:${seite}:${ecke(b.x, daten.breite)}:${ecke(b.y, daten.hoehe)},scale=${kante}:${kante}[f${k}]`);
  // 0,12 s nach dem Aufsetzen: Dann steht die Tipp-Anzeige voll im Bild, und ein Wisch hat sich noch kaum bewegt
  execFileSync('ffmpeg', ['-hide_banner', '-loglevel', 'error', '-nostdin', '-y', ...tipps.flatMap((b) => ['-i', bildBei(daten, b.t + 0.12)]), '-filter_complex',
    `${teile.join(';')};${tipps.map((_, k) => `[f${k}]`).join('')}concat=n=${tipps.length}:v=1:a=0,tile=${spalten}x${Math.ceil(tipps.length / spalten)}:padding=6:color=0x8a8a8a`,
    '-frames:v', '1', ziel], { stdio: 'inherit' });
  return ziel;
}

module.exports = { roh, schneide, kontaktboegen, fingerbogen, wavKopf, TONRATE };
