import { gemerktePortionen, portionenZumMerken, verlinktSchluessel, MAX_PORTIONEN } from './einkaufPortionen';

const VORGABE = { reh: 4, rotkohl: 4, [verlinktSchluessel('teig')]: 8 };

describe('Portionen der angefangenen Einkaufsliste', () => {
  test('gemerkt wird nur, was von der Vorgabe abweicht', () => {
    expect(portionenZumMerken(VORGABE, { ...VORGABE })).toBeNull();
    expect(portionenZumMerken(VORGABE, { ...VORGABE, reh: 6, rotkohl: 0 }).portionen).toEqual({ reh: 6, rotkohl: 0 });
  });

  test('beim nächsten Öffnen kommen alle Portionen zurück, egal in welcher Reihenfolge', () => {
    const gemerkt = portionenZumMerken(VORGABE, { ...VORGABE, reh: 6, [verlinktSchluessel('teig')]: 12 });
    const andersSortiert = Object.fromEntries(Object.entries(VORGABE).reverse());
    expect(gemerktePortionen(gemerkt, andersSortiert)).toEqual({ reh: 6, rotkohl: 4, [verlinktSchluessel('teig')]: 12 });
  });

  test('nichts Gemerktes, alte Stände ohne Portionen und eine geänderte Vorgabe ergeben null', () => {
    const gemerkt = portionenZumMerken(VORGABE, { ...VORGABE, reh: 6 });
    expect(gemerktePortionen(null, VORGABE)).toBeNull();
    expect(gemerktePortionen({ fingerabdruck: 'f', haken: [], geholt: [] }, VORGABE)).toBeNull();
    expect(gemerktePortionen(gemerkt, { ...VORGABE, reh: 8 })).toBeNull();
    expect(gemerktePortionen(gemerkt, { ...VORGABE, dessert: 4 })).toBeNull();
  });

  test('eine eigene Auswahl in der offenen Ansicht geht vor', () => {
    const gemerkt = portionenZumMerken(VORGABE, { ...VORGABE, reh: 6 });
    expect(gemerktePortionen(gemerkt, VORGABE, { reh: 8 })).toBeNull();
    expect(gemerktePortionen(gemerkt, VORGABE, { reh: 4 })).toBeNull();
    expect(gemerktePortionen(gemerkt, VORGABE, { reh: 6 })).toMatchObject({ reh: 6 });
  });

  test('mehr Abweichungen, als die Regeln zulassen, werden nicht gemerkt', () => {
    const viele = Object.fromEntries(Array.from({ length: MAX_PORTIONEN + 1 }, (_, i) => [`r${i}`, 6]));
    expect(portionenZumMerken({}, viele)).toBeNull();
  });
});
