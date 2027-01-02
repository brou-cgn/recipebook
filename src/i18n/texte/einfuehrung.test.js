import einfuehrung from './einfuehrung';

/**
 * Der Stil der Sätze (.claude/skills/onboarding-videos/regeln.md, R16; Eigentümer, 02.01.2027): Ein Satz beschreibt seine Stelle,
 * statt zum Tippen aufzufordern. Hier steht, was sich am Wortlaut festmachen lässt; der Rest steht dort unter „Prüfen“.
 */
const RAHMEN = ['name', 'fortschritt', 'ueberspringen', 'weiter'];

/** Die Schlüssel der Sätze einer Sprache, auf die das Muster passt; ohne den Rahmen und die Texte der Fotos */
const mit = (sprache, muster) => Object.entries(einfuehrung[sprache])
  .filter(([schluessel, satz]) => !RAHMEN.includes(schluessel) && !schluessel.endsWith('Bild') && muster.test(satz))
  .map(([schluessel]) => schluessel);

test('kein deutscher Satz fordert zum Tippen auf: Die Stelle ist hervorgehoben, der Satz sagt, wozu sie da ist', () => {
  expect(mit('de', /\bTippe\b/)).toEqual([]);
});

test('es heißt „Swipe“, nicht „Wische“', () => {
  expect(mit('de', /\bWisch/)).toEqual([]);
});

test('kein Satz endet mit einer Schlussformel: Am Ende einer Folge steht höchstens „Viel Spaß!“', () => {
  expect(mit('de', /geht weiter|Einführung (ist )?zu Ende/)).toEqual([]);
  expect(mit('en', /we move on|introduction is over|ends the introduction/)).toEqual([]);
  expect(mit('fr', /on continue|introduction est (alors )?terminée/)).toEqual([]);
});

test('„Viel Spaß!“ steht in allen drei Sprachen am Ende derselben Sätze', () => {
  const deutsch = mit('de', /Viel Spaß!$/);
  expect(deutsch).not.toEqual([]);
  expect(mit('en', /Have fun!$/)).toEqual(deutsch);
  expect(mit('fr', /Amuse-toi bien\u00a0!$/)).toEqual(deutsch);
});
