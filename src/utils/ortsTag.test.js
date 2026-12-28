import { ortsTag } from './ortsTag';

const fs = require('fs');
const path = require('path');

// Die Tests laufen in deutscher Zeit (jest.config.js)
test('nennt den Tag, den die Uhr des Geräts zeigt, auch kurz nach Mitternacht', () => {
  expect(ortsTag(new Date('2026-12-28T23:30:00Z'))).toBe('2026-12-29'); // 0:30 Uhr
  expect(ortsTag(new Date('2027-07-01T22:30:00Z'))).toBe('2027-07-02'); // Sommerzeit: 0:30 Uhr
  expect(ortsTag(new Date('2026-12-28T12:00:00Z'))).toBe('2026-12-28');
});

test('ohne Angabe heute', () => {
  jest.useFakeTimers({ now: new Date('2026-12-31T23:15:00Z') });
  expect(ortsTag()).toBe('2027-01-01');
  jest.useRealTimers();
});

test('keine Datei der App schneidet den Tag aus toISOString()', () => {
  const SRC = path.join(__dirname, '..');
  const erlaubt = ['utils/nutzungTage.js']; // rechnet mit Kalendertagen, die es selbst in UTC angelegt hat
  const treffer = fs.readdirSync(SRC, { recursive: true })
    .filter((datei) => datei.endsWith('.js') && !datei.endsWith('.test.js') && !erlaubt.includes(datei))
    .filter((datei) => /toISOString\(\)\s*\.(slice\(0, ?10\)|substring\(0, ?10\)|split\(['"]T)/.test(fs.readFileSync(path.join(SRC, datei), 'utf8')));
  expect(treffer).toEqual([]);
});
