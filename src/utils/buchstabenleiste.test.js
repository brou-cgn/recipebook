import {
  BUCHSTABEN,
  SONSTIGE,
  buchstabeVon,
  buchstabenAnker,
  leistenZeichen,
  sichtbareZeichen,
  zeichenAnPosition,
  zielZeichen,
} from './buchstabenleiste';

describe('buchstabeVon', () => {
  test('nimmt den Anfangsbuchstaben in Großschreibung', () => {
    expect(buchstabeVon('Affenjäger')).toBe('A');
    expect(buchstabeVon('aglio e olio')).toBe('A');
    expect(buchstabeVon('Zucchini-Puffer')).toBe('Z');
  });

  test('Umlaute und Akzente zählen zum Grundbuchstaben, wie in der Sortierung', () => {
    expect(buchstabeVon('Äpfel im Schlafrock')).toBe('A');
    expect(buchstabeVon('Öl-Dressing')).toBe('O');
    expect(buchstabeVon('Éclair')).toBe('E');
  });

  test('Zahlen, Zeichen, Leerzeichen und leere Titel sind „#“', () => {
    expect(buchstabeVon('3-Minuten-Ei')).toBe(SONSTIGE);
    expect(buchstabeVon('„Omas“ Kuchen')).toBe(SONSTIGE);
    expect(buchstabeVon(' Apfel')).toBe(SONSTIGE);
    expect(buchstabeVon('')).toBe(SONSTIGE);
    expect(buchstabeVon(undefined)).toBe(SONSTIGE);
  });
});

describe('buchstabenAnker', () => {
  test('merkt sich je Buchstabe den ersten Eintrag in Listenreihenfolge', () => {
    const anker = buchstabenAnker([
      { schluessel: 'r1', titel: '1-2-3 Kuchen' },
      { schluessel: 'r2', titel: 'Affenjäger' },
      { schluessel: 'r3', titel: 'Aglio e Olio' },
      { schluessel: 'r4', titel: 'Äpfel' },
      { schluessel: 'r5', titel: 'Brot' },
    ]);
    expect(Array.from(anker)).toEqual([['#', 'r1'], ['A', 'r2'], ['B', 'r5']]);
  });
});

describe('leistenZeichen', () => {
  test('A bis Z immer, auch ohne Rezepte dazu', () => {
    expect(leistenZeichen(new Map([['A', 'r1']]))).toEqual(BUCHSTABEN);
  });

  test('„#“ nur mit solchen Titeln und dann oben, wo die Sortierung sie hinstellt', () => {
    expect(leistenZeichen(new Map([['#', 'r1'], ['A', 'r2']]))).toEqual([SONSTIGE, ...BUCHSTABEN]);
  });
});

describe('zielZeichen', () => {
  const anker = new Map([['A', 'r1'], ['D', 'r2'], ['M', 'r3']]);

  test('ein Buchstabe mit Rezepten springt zu sich selbst', () => {
    expect(zielZeichen(BUCHSTABEN, 'D', anker)).toBe('D');
  });

  test('ohne Rezepte zum nächsten folgenden Buchstaben', () => {
    expect(zielZeichen(BUCHSTABEN, 'B', anker)).toBe('D');
    expect(zielZeichen(BUCHSTABEN, 'E', anker)).toBe('M');
  });

  test('nach dem letzten Buchstaben mit Rezepten zum letzten davor', () => {
    expect(zielZeichen(BUCHSTABEN, 'X', anker)).toBe('M');
  });

  test('unbekanntes Zeichen oder leere Liste ergibt kein Ziel', () => {
    expect(zielZeichen(BUCHSTABEN, '#', anker)).toBeNull();
    expect(zielZeichen(BUCHSTABEN, 'A', new Map())).toBeNull();
  });
});

describe('sichtbareZeichen', () => {
  test('genug Platz: alle Zeichen', () => {
    expect(sichtbareZeichen(BUCHSTABEN, 40)).toEqual(BUCHSTABEN.map((zeichen) => ({ zeichen })));
  });

  test('zu wenig Platz: Buchstaben und Punkte im Wechsel, erster und letzter bleiben', () => {
    const zeilen = sichtbareZeichen(BUCHSTABEN, 14);
    expect(zeilen).toHaveLength(13);
    expect(zeilen[0]).toEqual({ zeichen: 'A' });
    expect(zeilen[12]).toEqual({ zeichen: 'Z' });
    zeilen.forEach((zeile, i) => {
      if (i % 2 === 1) expect(zeile).toEqual({ punkt: true });
      else expect(zeile.zeichen).toMatch(/^[A-Z]$/);
    });
  });

  test('auch bei sehr wenig Platz bleiben Anfang und Ende', () => {
    expect(sichtbareZeichen(BUCHSTABEN, 1)).toEqual([{ zeichen: 'A' }, { punkt: true }, { zeichen: 'Z' }]);
  });
});

describe('zeichenAnPosition', () => {
  // 26 Zeilen zu 14 px ab y = 100
  const oben = 100;
  const hoehe = 26 * 14;

  test('die Mitte jeder Zeile trifft ihren Buchstaben', () => {
    BUCHSTABEN.forEach((buchstabe, i) => {
      expect(zeichenAnPosition(BUCHSTABEN, oben + i * 14 + 7, oben, hoehe, 26)).toBe(buchstabe);
    });
  });

  test('über und unter der Leiste: erster bzw. letzter Buchstabe', () => {
    expect(zeichenAnPosition(BUCHSTABEN, 0, oben, hoehe, 26)).toBe('A');
    expect(zeichenAnPosition(BUCHSTABEN, 2000, oben, hoehe, 26)).toBe('Z');
  });

  test('verkürzte Leiste: ein gezeigter Buchstabe trifft genau sich selbst', () => {
    const zeilen = sichtbareZeichen(BUCHSTABEN, 13);
    const kurzHoehe = zeilen.length * 14;
    zeilen.forEach((zeile, i) => {
      if (zeile.punkt) return;
      expect(zeichenAnPosition(BUCHSTABEN, oben + i * 14 + 7, oben, kurzHoehe, zeilen.length)).toBe(zeile.zeichen);
    });
  });

  test('ohne Höhe oder Zeichen kein Treffer', () => {
    expect(zeichenAnPosition(BUCHSTABEN, 120, oben, 0, 26)).toBeNull();
    expect(zeichenAnPosition([], 120, oben, hoehe, 26)).toBeNull();
  });
});
