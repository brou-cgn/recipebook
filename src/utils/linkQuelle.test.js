/**
 * Link-Erkennung der Importe (Tech-Check P42): eine Falltabelle für beide Seiten, die App (src/utils/linkQuelle.js)
 * und die Functions (functions/shared/linkQuelle.js). Dazu der Vergleich der beiden Dateien selbst: Bis auf Kopf
 * und Export-Zeilen müssen sie gleich sein, damit die Regel wirklich nur an einer Stelle steht.
 */
import fs from 'fs';
import path from 'path';
import { PLATTFORMEN, erkenneLink, isInstagramUrl } from './linkQuelle';

const functionsSeite = require('../../functions/shared/linkQuelle');

const reel = (kennung) => ({ plattform: 'instagram', art: 'reel', url: `https://www.instagram.com/reel/${kennung}/`, kennung });
const post = (kennung) => ({ plattform: 'instagram', art: 'post', url: `https://www.instagram.com/p/${kennung}/`, kennung });
const andere = (plattform, url) => ({ plattform, art: null, url, kennung: null });

// [Beschreibung, Eingabe, erwartetes Ergebnis von erkenneLink]
const FAELLE = [
  // Grundformen, wie bisher erkannt
  ['Reel', 'https://www.instagram.com/reel/DTXPDu9DHHb/', reel('DTXPDu9DHHb')],
  ['Reel ohne www und ohne Schrägstrich', 'https://instagram.com/reel/ABC123', reel('ABC123')],
  ['Reel mit Bindestrich und Unterstrich', 'https://www.instagram.com/reel/abc-def_123/', reel('abc-def_123')],
  ['Post mit igsh-Anhang', 'https://www.instagram.com/p/DXR8N5qk4Kk/?igsh=b3MzczRiZ3dudnJz', post('DXR8N5qk4Kk')],
  ['IGTV', 'https://www.instagram.com/tv/DTXPDu9DHHb/',
    { plattform: 'instagram', art: 'tv', url: 'https://www.instagram.com/tv/DTXPDu9DHHb/', kennung: 'DTXPDu9DHHb' }],
  // Die fünf Formen aus P42
  ['/reels/<id>/', 'https://www.instagram.com/reels/DTXPDu9DHHb/', reel('DTXPDu9DHHb')],
  ['/share/reel/<id>/', 'https://www.instagram.com/share/reel/BAbC123xyz/?igsh=MWx0',
    { plattform: 'instagram', art: 'reel', url: 'https://www.instagram.com/share/reel/BAbC123xyz/', kennung: null }],
  ['/<name>/reel/<id>/', 'https://www.instagram.com/kochprofi/reel/DTXPDu9DHHb/', reel('DTXPDu9DHHb')],
  ['/<name>/p/<id>/', 'https://www.instagram.com/koch.profi_1/p/DTXPDu9DHHb/?img_index=2', post('DTXPDu9DHHb')],
  ['m.instagram.com', 'https://m.instagram.com/reel/DTXPDu9DHHb/?utm_source=ig_web_copy_link', reel('DTXPDu9DHHb')],
  // weitere Varianten
  ['/share/p/<id>/', 'https://www.instagram.com/share/p/BAxyz_9/',
    { plattform: 'instagram', art: 'post', url: 'https://www.instagram.com/share/p/BAxyz_9/', kennung: null }],
  ['/share/<id>/ ohne Art', 'https://instagram.com/share/BAxyz9',
    { plattform: 'instagram', art: 'geteilt', url: 'https://www.instagram.com/share/BAxyz9/', kennung: null }],
  ['http statt https', 'http://instagram.com/p/X1/', post('X1')],
  ['Kurzdomain instagr.am', 'https://instagr.am/p/DTXPDu9DHHb/', post('DTXPDu9DHHb')],
  ['Leerzeichen und unsichtbares Zeichen', '  https://www.instagram.com/reel/DTXPDu9DHHb/\u200B ', reel('DTXPDu9DHHb')],
  // Instagram, aber kein Beitrag: normaler Weg, gezählt als Instagram
  ['Profil', 'https://www.instagram.com/kochprofi/', andere('instagram', 'https://www.instagram.com/kochprofi/')],
  ['/reel/ ohne Kennung', 'https://www.instagram.com/reel/', andere('instagram', 'https://www.instagram.com/reel/')],
  ['/share/reel/ ohne Kennung', 'https://www.instagram.com/share/reel/',
    andere('instagram', 'https://www.instagram.com/share/reel/')],
  ['Story', 'https://www.instagram.com/stories/kochprofi/3141592653589793238/',
    andere('instagram', 'https://www.instagram.com/stories/kochprofi/3141592653589793238/')],
  ['Audio-Seite unter /reels/', 'https://www.instagram.com/reels/audio/123456789/',
    andere('instagram', 'https://www.instagram.com/reels/audio/123456789/')],
  ['Explore', 'https://www.instagram.com/explore/tags/rezept/',
    andere('instagram', 'https://www.instagram.com/explore/tags/rezept/')],
  ['Weiterleitung nach außen', 'https://l.instagram.com/reel/DTXPDu9DHHb/',
    andere('instagram', 'https://l.instagram.com/reel/DTXPDu9DHHb/')],
  // Doppelgänger sind kein Instagram
  ['ähnlicher Host', 'https://evilinstagram.com/reel/ABC/', andere('web', 'https://evilinstagram.com/reel/ABC/')],
  ['Instagram als Subdomain', 'https://www.instagram.com.example.de/reel/ABC/',
    andere('web', 'https://www.instagram.com.example.de/reel/ABC/')],
  // andere Plattformen: nur erkennen
  ['Rezeptseite', 'https://www.chefkoch.de/rezepte/123/x.html', andere('web', 'https://www.chefkoch.de/rezepte/123/x.html')],
  ['TikTok-Video', 'https://www.tiktok.com/@koch/video/7234567890123456789',
    andere('tiktok', 'https://www.tiktok.com/@koch/video/7234567890123456789')],
  ['TikTok-Kurzlink', 'https://vm.tiktok.com/ZMabc123/', andere('tiktok', 'https://vm.tiktok.com/ZMabc123/')],
  ['YouTube', 'https://www.youtube.com/watch?v=dQw4w9WgXcQ', andere('youtube', 'https://www.youtube.com/watch?v=dQw4w9WgXcQ')],
  ['YouTube-Kurzlink', 'https://youtu.be/dQw4w9WgXcQ', andere('youtube', 'https://youtu.be/dQw4w9WgXcQ')],
  ['YouTube Shorts', 'https://m.youtube.com/shorts/abcdefghijk', andere('youtube', 'https://m.youtube.com/shorts/abcdefghijk')],
  ['Pinterest', 'https://de.pinterest.com/pin/123456/', andere('pinterest', 'https://de.pinterest.com/pin/123456/')],
  ['Pinterest-Länderdomain', 'https://www.pinterest.co.uk/pin/123/', andere('pinterest', 'https://www.pinterest.co.uk/pin/123/')],
  ['Pinterest-Kurzlink', 'https://pin.it/abc123', andere('pinterest', 'https://pin.it/abc123')],
  ['Facebook-Reel', 'https://www.facebook.com/reel/123', andere('facebook', 'https://www.facebook.com/reel/123')],
  ['Facebook mobil', 'https://m.facebook.com/story.php?id=1', andere('facebook', 'https://m.facebook.com/story.php?id=1')],
  ['fb.watch', 'https://fb.watch/abc/', andere('facebook', 'https://fb.watch/abc/')],
  // keine http(s)-Adresse
  ['leer', '', null],
  ['kein Link', 'not-a-url', null],
  ['javascript:', 'javascript:alert(1)', null],
  ['ftp', 'ftp://instagram.com/reel/ABC/', null],
  ['undefined', undefined, null],
  ['Zahl', 42, null],
];

describe('erkenneLink: App und Functions mit derselben Falltabelle', () => {
  test.each(FAELLE)('%s', (_name, eingabe, erwartet) => {
    expect(erkenneLink(eingabe)).toEqual(erwartet);
    expect(functionsSeite.erkenneLink(eingabe)).toEqual(erwartet);
  });

  test.each(FAELLE)('isInstagramUrl: %s', (_name, eingabe, erwartet) => {
    const beitrag = Boolean(erwartet && erwartet.plattform === 'instagram' && erwartet.art);
    expect(isInstagramUrl(eingabe)).toBe(beitrag);
    expect(functionsSeite.isInstagramUrl(eingabe)).toBe(beitrag);
  });

  test('jede Plattform der Liste kommt in der Tabelle vor', () => {
    expect(PLATTFORMEN).toEqual(functionsSeite.PLATTFORMEN);
    const gefunden = new Set(FAELLE.filter(([, , e]) => e).map(([, , e]) => e.plattform));
    expect([...gefunden].sort()).toEqual([...PLATTFORMEN].sort());
  });
});

describe('eine Regel an einer Stelle', () => {
  // Kopfkommentar, export-Schlüsselwörter und die module.exports-Zeile weg; der Rest muss gleich sein.
  const rumpf = (datei) => fs.readFileSync(path.join(__dirname, datei), 'utf8')
    .replace(/^\/\*\*[\s\S]*?\*\/\n/, '')
    .replace(/^export /gm, '')
    .replace(/\nmodule\.exports = .*\n$/, '')
    .trimEnd();

  test('src/utils/linkQuelle.js und functions/shared/linkQuelle.js haben denselben Code', () => {
    expect(rumpf('linkQuelle.js')).toBe(rumpf('../../functions/shared/linkQuelle.js'));
  });
});
