/** Eigene Zeilen der Mise en Place: Schlüssel, Menge und was gespeichert wird. Wie sie in der Liste stehen: miseListe.test.js. */
import { eigenerName, eigeneZutat, entfernt, gleicherEintrag, ohneZitat, schluesselDerTeile, schluesselDerZutaten, TEXT_HOECHSTENS, umbenannt, zurueckgeholt } from './miseZeilen';

const schritt = (id, kurz, ergebnis) => ({ id, kurz: { de: kurz }, ...(ergebnis ? { ergebnis: { de: ergebnis } } : {}) });

describe('Schlüssel', () => {
  it('Vorbereitetes: sein Name, damit es in einem anderen Ablauf auch nach einem anderen Schritt so heißt', () => {
    expect(schluesselDerTeile([schritt('a1', 'Sud einkochen lassen', 'Suppensud')], {})).toEqual(['teil|suppensud']);
    expect(schluesselDerTeile([schritt('a2', 'Sud passieren', ' Suppensud ')], {})).toEqual(['teil|suppensud']);
    expect(schluesselDerTeile([schritt('a1', 'Sud einkochen lassen')], {})).toEqual(['teil|sud einkochen lassen']);
  });

  it('bekam der Ablauf seinen Namen erst danach, gilt der alte Eintrag weiter', () => {
    const eintraege = { 'teil|sud einkochen lassen': { text: 'Sud' } };
    expect(schluesselDerTeile([schritt('a1', 'Sud einkochen lassen', 'Suppensud')], eintraege)).toEqual(['teil|sud einkochen lassen']);
  });

  it('gleiche Namen nebeneinander bleiben unterscheidbar', () => {
    const teile = [schritt('a1', 'Möhren hacken', 'Gemüse'), schritt('a2', 'Lauch hacken', 'Gemüse'), schritt('a3', 'Lauch hacken', 'Gemüse')];
    expect(schluesselDerTeile(teile, {})).toEqual(['teil|gemüse', 'teil|lauch hacken', 'teil|lauch hacken a3']);
    expect(schluesselDerTeile(teile, { 'teil|gemüse': { weg: true } })).toEqual(['teil|gemüse', 'teil|lauch hacken', 'teil|lauch hacken a3']);
  });

  it('Zutaten: ihr Name ohne Menge, der zweite mit Nummer', () => {
    expect(schluesselDerZutaten(['80 g Butter', '1 1/2 EL Öl', '20 g  butter', 'Salz und Pfeffer'])).toEqual(['zutat|butter', 'zutat|öl', 'zutat|butter|2', 'zutat|salz und pfeffer']);
    expect(schluesselDerZutaten(['x'.repeat(500)])[0]).toHaveLength(160);
  });
});

describe('Zutat umbenennen', () => {
  const zeile = '80 g Butter';
  const reihe = { zeile, faktor: 2 };
  const heisst = (eintrag, faktor = 2, imRezept = zeile) => eigeneZutat(eintrag, imRezept, faktor);

  it('bleibt die Menge, kommt sie weiter aus dem Rezept', () => {
    const eintrag = umbenannt(undefined, reihe, ' 160 g  weiche Butter ', '160 g Butter');
    expect(eintrag).toEqual({ text: 'weiche Butter' });
    expect([heisst(eintrag), heisst(eintrag, 1), heisst(eintrag, 1, '100 g Butter')]).toEqual(['160 g weiche Butter', '80 g weiche Butter', '100 g weiche Butter']);
  });

  it('eine andere Menge wächst mit den Portionen, bis sich die Zutat im Rezept ändert', () => {
    const eintrag = umbenannt({ text: 'alt' }, reihe, '200 g Butter, kalt', '160 g Butter');
    expect(eintrag).toEqual({ text: '200 g Butter, kalt', menge: { faktor: 2, zeile } });
    expect([heisst(eintrag), heisst(eintrag, 1), heisst(eintrag, 1, '50 g Butter')]).toEqual(['200 g Butter, kalt', '100 g Butter, kalt', '50 g Butter, kalt']);
    expect(eigenerName(eintrag)).toBe('Butter, kalt');
  });

  it('ohne Menge steht da, was jemand getippt hat', () => {
    const eintrag = umbenannt(undefined, reihe, 'Butter aus dem Kühlschrank', '160 g Butter');
    expect([heisst(eintrag), heisst(eintrag, 1, '50 g Butter')]).toEqual(['Butter aus dem Kühlschrank', 'Butter aus dem Kühlschrank']);
    // Im Rezept steht keine: Eine neue wächst mit
    const salz = umbenannt(undefined, { zeile: 'Salz', faktor: 1 }, '2 TL Meersalz', 'Salz');
    expect([eigeneZutat(salz, 'Salz', 1), eigeneZutat(salz, 'Salz', 2)]).toEqual(['2 TL Meersalz', '4 TL Meersalz']);
    expect(umbenannt(undefined, { zeile: 'Salz', faktor: 1 }, 'Meersalz', 'Salz')).toEqual({ text: 'Meersalz' });
  });

  it('auch Bruchteile und Bereiche', () => {
    expect(umbenannt(undefined, { zeile: '1 EL Öl', faktor: 1.5 }, '1 1/2 EL Rapsöl', '1 1/2 EL Öl')).toEqual({ text: 'Rapsöl' });
    expect(umbenannt(undefined, { zeile: '2-3 Eier', faktor: 1 }, '2-3 Eier (M)', '2-3 Eier')).toEqual({ text: 'Eier (M)' });
  });
});

it('ohneZitat: keine doppelten Anführungszeichen in Meldungen', () => {
  expect(['Ergebnis von „Mit Wein ablöschen“', 'Result of “Deglaze”', 'Résultat de «\u00a0Déglacer\u00a0»', 'Sud'].map(ohneZitat))
    .toEqual(['Ergebnis von Mit Wein ablöschen', 'Result of Deglaze', 'Résultat de Déglacer', 'Sud']);
});

describe('Eintrag', () => {
  it('leer oder wie von selbst heißt: nichts Eigenes mehr', () => {
    for (const getippt of ['', '  ', 'Suppensud']) expect(umbenannt({ text: 'Sud' }, {}, getippt, 'Suppensud')).toBeNull();
    expect(umbenannt({ text: 'Sud', rest: 'Rest vom Sud' }, { rest: true }, '', 'Sud (Rest)')).toEqual({ text: 'Sud' });
  });

  it('Vorbereitetes behält Zahlen als Teil des Namens, und lange Texte enden', () => {
    expect(umbenannt(undefined, {}, '2 Bleche Parmesanchips', 'Parmesanchips')).toEqual({ text: '2 Bleche Parmesanchips' });
    expect(umbenannt(undefined, {}, 'x'.repeat(500), 'y').text).toHaveLength(TEXT_HOECHSTENS);
  });

  it('Entfernen und Zurückholen lassen den eigenen Text stehen', () => {
    expect(entfernt({ text: 'Sud' })).toEqual({ text: 'Sud', weg: true });
    expect(zurueckgeholt({ text: 'Sud', weg: true })).toEqual({ text: 'Sud' });
    expect(zurueckgeholt(entfernt(undefined))).toBeNull();
  });

  it('gleich ist gleich, egal in welcher Reihenfolge die Felder kommen', () => {
    const eintrag = { text: '200 g Butter', menge: { faktor: 2, zeile: '80 g Butter' } };
    expect(gleicherEintrag(eintrag, { menge: { zeile: '80 g Butter', faktor: 2 }, text: '200 g Butter' })).toBe(true);
    expect(gleicherEintrag(eintrag, { ...eintrag, menge: { ...eintrag.menge, faktor: 1 } })).toBe(false);
    expect(gleicherEintrag(undefined, null)).toBe(true);
    expect(gleicherEintrag(undefined, { weg: true })).toBe(false);
  });
});
