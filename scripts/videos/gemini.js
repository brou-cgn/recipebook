/**
 * Sprecherstimme und Beispielfotos für die Videos über die Gemini-Schnittstelle (docs/setup/videos.md).
 *
 * Schlüssel: In den Claude-Cloud-Sessions setzt ihn der Proxy der Sitzung ein, dann genügt ein Platzhalter
 * und Node muss über den Proxy gehen (NODE_USE_ENV_PROXY=1, setzt run.sh). Sonst GEMINI_API_KEY setzen.
 * Jede Antwort liegt danach in videos-out/cache/, dieselbe Anfrage kostet also nur einmal.
 */
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const { execFileSync } = require('child_process');
const { wavKopf } = require('./schnitt');

const CACHE = path.join(__dirname, '..', '..', 'videos-out', 'cache');
const PROTOKOLL = path.join(CACHE, 'aufrufe.jsonl');
const SPRECHER = 'gemini-3.8-flash-tts';
const FOTO = 'gemini-3.1-flash-image';
const HOERER = 'gemini-3.8-flash';

const hash = (o) => crypto.createHash('sha1').update(JSON.stringify(o)).digest('hex').slice(0, 16);
const woerter = (t) => t.toLowerCase().replace(/[^a-zäöüß0-9 ]+/g, ' ').split(/\s+/).filter(Boolean);

/** Ein Aufruf; jeder steht mit seinem Verbrauch in videos-out/cache/aufrufe.jsonl. */
async function frage(modell, zweck, body) {
  const key = process.env.GEMINI_API_KEY;
  if (!key && process.env.NODE_USE_ENV_PROXY !== '1') {
    throw new Error('Kein GEMINI_API_KEY gesetzt. In einer Claude-Cloud-Session mit NODE_USE_ENV_PROXY=1 starten (macht scripts/videos/run.sh).');
  }
  fs.mkdirSync(CACHE, { recursive: true });
  const res = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${modell}:generateContent`, {
    method: 'POST', headers: { 'Content-Type': 'application/json', 'x-goog-api-key': key || 'dummy' }, body: JSON.stringify(body),
  });
  const json = await res.json();
  if (!res.ok) throw new Error(`${modell}: ${res.status} ${JSON.stringify(json).slice(0, 400)}`);
  fs.appendFileSync(PROTOKOLL, `${JSON.stringify({ am: new Date().toISOString(), modell, zweck, usage: json.usageMetadata })}\n`);
  return json.candidates?.[0]?.content?.parts || [];
}

function datei(teile, modell) {
  const teil = teile.find((p) => p.inlineData);
  if (!teil) throw new Error(`${modell}: keine Datei in der Antwort`);
  return { mime: teil.inlineData.mimeType, daten: Buffer.from(teil.inlineData.data, 'base64') };
}

/**
 * Stille am Anfang und Ende wegschneiden und die Lautstärke angleichen. In Node statt mit ffmpeg-Filtern:
 * Die Kette silenceremove, areverse, loudnorm blieb mit ffmpeg 6.1 hängen (31.12.2026).
 */
function zuschnitt(pcm, rate) {
  const proben = new Int16Array(pcm.buffer.slice(pcm.byteOffset, pcm.byteOffset + Math.floor(pcm.length / 2) * 2));
  const SCHWELLE = 200; // rund -44 dB
  let von = 0;
  let bis = proben.length - 1;
  while (von < proben.length && Math.abs(proben[von]) < SCHWELLE) von += 1;
  while (bis > von && Math.abs(proben[bis]) < SCHWELLE) bis -= 1;
  von = Math.max(0, von - Math.round(0.04 * rate));
  bis = Math.min(proben.length - 1, bis + Math.round(0.15 * rate));
  const teil = proben.slice(von, bis + 1);
  let summe = 0;
  let spitze = 1;
  for (const p of teil) { summe += p * p; spitze = Math.max(spitze, Math.abs(p)); }
  const rms = Math.sqrt(summe / Math.max(1, teil.length));
  // Ziel: -20 dB im Mittel, Spitzen höchstens -1,5 dB
  const faktor = Math.min((32768 * 10 ** (-20 / 20)) / Math.max(1, rms), (32768 * 10 ** (-1.5 / 20)) / spitze);
  for (let i = 0; i < teil.length; i += 1) teil[i] = Math.max(-32768, Math.min(32767, Math.round(teil[i] * faktor)));
  return Buffer.from(teil.buffer);
}

/** Was wird in der Datei gesprochen? Rück-Transkription, weil das Skript nicht hören kann. */
async function hoere(wav) {
  const teile = await frage(HOERER, 'pruefung', {
    contents: [{ parts: [
      { text: 'Transkribiere diese Aufnahme wörtlich auf Deutsch. Gib nur den gesprochenen Text aus, nichts sonst.' },
      { inlineData: { mimeType: 'audio/wav', data: fs.readFileSync(wav).toString('base64') } },
    ] }],
    generationConfig: { temperature: 0 },
  });
  return teile.map((p) => p.text || '').join('').trim();
}

/**
 * Ein Satz als Sprachdatei (WAV, mono). Rückgabe: { datei, dauer, gehoert, passt }.
 * Der Text geht ohne Regieanweisung an das Modell: Eine deutsche Anweisung davor („Sprich ruhig: …“) hat es am
 * 31.12.2026 mitgesprochen. Deshalb wird jede neue Datei zurück in Text gewandelt und mit dem Soll verglichen.
 */
async function sprich(text, { stimme = 'Kore' } = {}) {
  const ziel = path.join(CACHE, `sprecher-${hash({ modell: SPRECHER, stimme, text })}.wav`);
  const pruefung = `${ziel}.txt`;
  if (!fs.existsSync(ziel)) {
    const { mime, daten } = datei(await frage(SPRECHER, 'sprecher', {
      contents: [{ parts: [{ text }] }],
      generationConfig: { responseModalities: ['AUDIO'], speechConfig: { voiceConfig: { prebuiltVoiceConfig: { voiceName: stimme } } } },
    }), SPRECHER);
    const istWav = daten.subarray(0, 4).toString('latin1') === 'RIFF';
    const rate = istWav ? daten.readUInt32LE(daten.indexOf(Buffer.from('fmt ')) + 12) : Number((mime.match(/rate=(\d+)/) || [])[1] || 24000);
    if (istWav && daten.readUInt16LE(daten.indexOf(Buffer.from('fmt ')) + 10) !== 1) throw new Error('Sprachdatei ist nicht mono');
    const pcm = zuschnitt(istWav ? daten.subarray(daten.indexOf(Buffer.from('data')) + 8) : daten, rate);
    fs.writeFileSync(ziel, Buffer.concat([wavKopf(pcm.length, rate), pcm]));
    fs.writeFileSync(pruefung, await hoere(ziel));
  }
  const gehoert = fs.existsSync(pruefung) ? fs.readFileSync(pruefung, 'utf8') : '';
  const soll = woerter(text);
  const ist = woerter(gehoert);
  const passt = ist.length > 0 && soll.filter((w) => ist.includes(w)).length / soll.length >= 0.85 && ist.length <= soll.length + 2;
  const dauer = Number(execFileSync('ffprobe', ['-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', ziel]).toString().trim());
  return { datei: ziel, dauer, gehoert, passt };
}

/** Ein Beispielfoto (JPEG 1200 x 900). Rückgabe: Dateipfad. */
async function foto(name, beschreibung) {
  const ziel = path.join(CACHE, `foto-${name}-${hash({ modell: FOTO, beschreibung })}.jpg`);
  if (!fs.existsSync(ziel)) {
    const { daten } = datei(await frage(FOTO, 'foto', {
      contents: [{ parts: [{ text: beschreibung }] }],
      generationConfig: { responseModalities: ['IMAGE'], imageConfig: { aspectRatio: '4:3' } },
    }), FOTO);
    const roh = `${ziel}.roh`;
    fs.writeFileSync(roh, daten);
    execFileSync('ffmpeg', ['-hide_banner', '-loglevel', 'error', '-nostdin', '-y', '-i', roh,
      '-vf', 'scale=1200:900:force_original_aspect_ratio=increase,crop=1200:900', '-q:v', '4', ziel]);
    fs.rmSync(roh);
  }
  return ziel;
}

module.exports = { sprich, foto };
