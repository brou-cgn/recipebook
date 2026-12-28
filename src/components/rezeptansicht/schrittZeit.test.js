import { erstelleT } from '../../i18n/texte';
import kochmodusTexte from '../../i18n/texte/kochmodus';
import { restzeit, zeitImSchritt } from './schrittZeit';

const deutsch = erstelleT(kochmodusTexte, 'de');

test.each([
  ['10 Minuten köcheln lassen', 600, '10 Minuten', '10 Min.'],
  ['nach 1,5 Stunden wenden', 5400, '1,5 Stunden', '1,5 Std.'],
  ['2 h ruhen lassen', 7200, '2 Stunden', '2 Std.'],
  ['45 Sek. anbraten, dann 5 Minuten ziehen lassen', 45, '45 Sekunden', '45 Sek.'],
  ['1 Minute', 60, '1 Minute', '1 Min.'],
])('„%s“: %d Sekunden', (text, sekunden, lang, kurz) => {
  expect(zeitImSchritt(text, deutsch)).toEqual({ sekunden, lang, kurz });
});

test('ohne Zeit kein Timer', () => {
  expect(zeitImSchritt('Mit Salz abschmecken', deutsch)).toBeNull();
  expect(zeitImSchritt('In 3 Scheiben schneiden', deutsch)).toBeNull();
});

test('Restzeit mit zwei Stellen für die Minuten', () => {
  expect([5, 65, 600, 3600, 3905].map(restzeit)).toEqual(['00:05', '01:05', '10:00', '1:00:00', '1:05:05']);
});
