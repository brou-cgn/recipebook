// Link-Erkennung der Importe (Tech-Check P42, shared/linkQuelle.js). Die volle Falltabelle steht in
// src/utils/linkQuelle.test.js und prüft App und Functions gemeinsam; hier die Formen, um die es in P42 ging,
// und die Grundform, mit der der Instagram-Weg arbeitet.
const test = require('node:test');
const assert = require('node:assert/strict');
const {erkenneLink, isInstagramUrl} = require('./shared/linkQuelle');

const GRUNDFORM_REEL = 'https://www.instagram.com/reel/DTXPDu9DHHb/';

test('die fünf Formen aus P42 sind Instagram-Beiträge', () => {
  for (const url of [
    'https://www.instagram.com/reels/DTXPDu9DHHb/',
    'https://www.instagram.com/share/reel/BAbC123xyz/',
    'https://www.instagram.com/kochprofi/reel/DTXPDu9DHHb/',
    'https://www.instagram.com/kochprofi/p/DTXPDu9DHHb/',
    'https://m.instagram.com/reel/DTXPDu9DHHb/',
  ]) {
    assert.equal(isInstagramUrl(url), true, url);
  }
});

test('Grundform: ohne Nutzernamen, m.-Host und Anhänge', () => {
  assert.equal(erkenneLink('https://m.instagram.com/kochprofi/reel/DTXPDu9DHHb/?igsh=abc&utm_source=x').url, GRUNDFORM_REEL);
  assert.equal(erkenneLink('https://www.instagram.com/reels/DTXPDu9DHHb').url, GRUNDFORM_REEL);
});

test('Teilen-Links behalten ihre Kennung, nur Host und Anhänge werden vereinheitlicht', () => {
  assert.equal(
      erkenneLink('https://instagram.com/share/reel/BAbC123xyz?igsh=abc').url,
      'https://www.instagram.com/share/reel/BAbC123xyz/',
  );
});

test('andere Plattformen werden erkannt, sind aber kein Instagram-Beitrag', () => {
  assert.equal(erkenneLink('https://www.tiktok.com/@koch/video/1').plattform, 'tiktok');
  assert.equal(erkenneLink('https://youtu.be/dQw4w9WgXcQ').plattform, 'youtube');
  assert.equal(erkenneLink('https://pin.it/abc').plattform, 'pinterest');
  assert.equal(erkenneLink('https://fb.watch/abc/').plattform, 'facebook');
  assert.equal(erkenneLink('https://www.chefkoch.de/rezepte/1').plattform, 'web');
  assert.equal(isInstagramUrl('https://www.instagram.com/kochprofi/'), false);
});
