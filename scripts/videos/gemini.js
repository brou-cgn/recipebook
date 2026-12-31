/**
 * Beispielfotos der Demo-Rezepte für die Videos über die Gemini-Schnittstelle (docs/setup/videos.md).
 *
 * Schlüssel: In den Claude-Cloud-Sessions setzt ihn der Proxy der Sitzung ein, dann genügt ein Platzhalter
 * und Node muss über den Proxy gehen (NODE_USE_ENV_PROXY=1, setzt run.sh). Sonst GEMINI_API_KEY setzen.
 * Jede Antwort liegt danach in videos-out/cache/, dieselbe Anfrage kostet also nur einmal.
 */
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const { execFileSync } = require('child_process');

const CACHE = path.join(__dirname, '..', '..', 'videos-out', 'cache');
const PROTOKOLL = path.join(CACHE, 'aufrufe.jsonl');
const FOTO = 'gemini-3.1-flash-image';

const hash = (o) => crypto.createHash('sha1').update(JSON.stringify(o)).digest('hex').slice(0, 16);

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

module.exports = { foto };
