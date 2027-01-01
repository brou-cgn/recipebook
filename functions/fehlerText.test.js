// Fehlertexte ohne Personenbezug (Tech-Check M29): Was in shared/fehlerText.js übrig bleibt, wird gespeichert und steht in der Mail.
const test = require('node:test');
const assert = require('node:assert/strict');
const {MAX_TEXT, saeubereFehlertext} = require('./shared/fehlerText');

const pruefe = (faelle) => {
  for (const [roh, sauber] of faelle) assert.equal(saeubereFehlertext(roh), sauber);
};

test('was die Browser aus dem Programm zitieren, bleibt lesbar', () => {
  pruefe([
    'TypeError: Cannot read properties of undefined (reading \'titel\')',
    'TypeError: undefined is not an object (evaluating \'a.recipe.titel\')',
    'TypeError: e.map is not a function. (In \'e.map(t)\', \'e.map\' is undefined)',
    'TypeError: can\'t access property "titel", e is undefined',
    'ReferenceError: Cannot access \'ingredients\' before initialization',
    'NotFoundError: Failed to execute \'removeChild\' on \'Node\': The node to be removed is not a child of this node.',
    'Error: Rendered more hooks than during the previous render.',
    'recipes: permission-denied',
    'recipeSwipeFlags: failed-precondition',
    'TypeError: t.removeEventListener is not a function',
    'NetworkError: net::ERR_NETWORK_CHANGED',
    // Verstöße gegen die Content-Security-Policy, aus src/utils/fehlerMeldung.js
    'img-src www.chefkoch.de',
    'connect-src firestore.googleapis.com',
    'script-src-elem inline',
  ].map((text) => [text, text]));
});

test('IDs, Pfade von Dokumenten und Adressen fallen weg', () => {
  pruefe([
    ['FirebaseError: No document to update: projects/broubook/databases/(default)/documents/recipes/8fKq2LmZpX0aBcDeFgHi',
      'FirebaseError: No document to update: recipes/[ID]'],
    ['Error: users/Xy7pQ2mNvB4sLkJhGfDsAzTr1cW3/favorites fehlt', 'Error: users/[ID] fehlt'],
    ['Error: Rezept 8fKq2LmZpX0aBcDeFgHi fehlt', 'Error: Rezept [ID] fehlt'],
    ['Error: Rezept aBcDXeFgHZZiJkLmNoPq fehlt', 'Error: Rezept [ID] fehlt'],
    ['Error: Rezept UzSeIrtmWokEkKeGgpMh fehlt', 'Error: Rezept [ID] fehlt'],
    ['Error: 123e4567-e89b-12d3-a456-426614174000', 'Error: [ID]'],
    ['Error: 015112345678', 'Error: [ID]'],
    ['TypeError: Cannot read properties of undefined (reading \'aB3dE6gH9jK2mN5pQ8sT\')',
      'TypeError: Cannot read properties of undefined (reading \'[ID]\')'],
    ['Error: https://broubook.web.app/wichteln/runde1/geheimesToken kaputt', 'Error: [Adresse] kaputt'],
    ['Error: /share/geheim kaputt', 'Error: [Adresse] kaputt'],
    ['Error: blob:https://broubook.web.app/1234-abcd', 'Error: [Adresse]'],
    ['Error: Minified React error #185; visit https://react.dev/errors/185?args[]=Anna for the full message',
      'Error: Minified React error #185; visit [Adresse] for the full message'],
    ['TypeError: Failed to fetch dynamically imported module: https://broubook.web.app/assets/RecipeDetail-DjK3x9_a.js',
      'TypeError: Failed to fetch dynamically imported module: RecipeDetail-DjK3x9_a.js'],
  ]);
});

test('E-Mail-Adressen und zitierte Inhalte fallen weg', () => {
  pruefe([
    ['Error: anna.mueller@example.test ist schon Mitglied', 'Error: [E-Mail] ist schon Mitglied'],
    ['SyntaxError: Unexpected token \'T\', "Tomatensuppe von Oma" is not valid JSON',
      'SyntaxError: Unexpected token [Text], [Text] is not valid JSON'],
    ['Error: Feld „Omas Suppe“ fehlt', 'Error: Feld [Text] fehlt'],
    ['Error: Zeile "Omas Suppe', 'Error: Zeile [Text]'],
    // Groß geschrieben ist es eher ein Schlüssel aus den Daten als eine Eigenschaft im Programm
    ['TypeError: Cannot read properties of undefined (reading \'Anna Müller\')', 'TypeError: Cannot read properties of undefined (reading \'…\')'],
    ['TypeError: Cannot read properties of undefined (reading \'Anna\')', 'TypeError: Cannot read properties of undefined (reading \'…\')'],
  ]);
});

test('Länge: gekürzt, und von einer abgeschnittenen ID bleibt kein Anfang', () => {
  assert.equal(saeubereFehlertext('Wort '.repeat(300)).length, MAX_TEXT);
  assert.doesNotMatch(saeubereFehlertext(`${'„x“ '.repeat(123)}Rezept8fKq2LmZpX0aBcDeFgHi`), /8fK|Rezept/);
});

test('Zeilenumbrüche und Unbrauchbares', () => {
  assert.equal(saeubereFehlertext('Error:\n  Zeile\u0000 zwei'), 'Error: Zeile zwei');
  assert.equal(saeubereFehlertext(undefined), '');
  assert.equal(saeubereFehlertext({}), '[object Object]');
});
