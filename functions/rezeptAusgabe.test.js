const test = require('node:test');
const assert = require('node:assert/strict');
const {NICHT_AUSGELIEFERTE_FELDER, rezeptFuerAusgabe} = require('./shared/rezeptAusgabe');

test('entfernt importSource und lässt alle anderen Felder stehen', () => {
  const rezept = {
    id: 'r1',
    title: 'Brie',
    sourceUrl: 'https://example.com/brie',
    image: 'https://firebasestorage.googleapis.com/v0/b/x/o/recipes%2Fa.jpg',
    importSource: {type: 'photo', images: ['/9j/4AAQSkZJRgABAQ']},
  };

  assert.deepEqual(rezeptFuerAusgabe(rezept), {
    id: 'r1',
    title: 'Brie',
    sourceUrl: 'https://example.com/brie',
    image: 'https://firebasestorage.googleapis.com/v0/b/x/o/recipes%2Fa.jpg',
  });
});

test('entfernt authorName aus dem alten CSV-Import (Tech-Check S39)', () => {
  const rezept = {id: 'r3', title: 'Grünkohl', authorId: 'u1', authorName: 'Erika Beispiel'};
  assert.deepEqual(rezeptFuerAusgabe(rezept), {id: 'r3', title: 'Grünkohl', authorId: 'u1'});
});

test('entfernt eigene Zeilen der Mise en Place, die nur der Ablauf am Menü braucht', () => {
  const rezept = {id: 'r4', title: 'Reh', miseZeilen: {'zutat|butter': {text: 'Butter von Oma'}}};
  assert.deepEqual(rezeptFuerAusgabe(rezept), {id: 'r4', title: 'Reh'});
});

test('ändert das übergebene Rezept nicht', () => {
  const rezept = {id: 'r1', importSource: {type: 'web', url: 'https://example.com'}};
  rezeptFuerAusgabe(rezept);
  assert.deepEqual(rezept.importSource, {type: 'web', url: 'https://example.com'});
});

test('Rezept ohne importSource bleibt gleich', () => {
  assert.deepEqual(rezeptFuerAusgabe({id: 'r2', title: 'Dal'}), {id: 'r2', title: 'Dal'});
});

test('die Liste der nicht ausgelieferten Felder ist eingefroren', () => {
  assert.ok(NICHT_AUSGELIEFERTE_FELDER.includes('importSource'));
  assert.ok(NICHT_AUSGELIEFERTE_FELDER.includes('authorName'));
  assert.ok(Object.isFrozen(NICHT_AUSGELIEFERTE_FELDER));
});
