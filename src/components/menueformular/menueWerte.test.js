import { eintraegeVon, menueAus, mitNeuenKennungen, verschiebeEintrag, werteAus } from './menueWerte';

const REZEPTE = [{ id: 'mojito', title: 'Mojito' }, { id: 'bowle', title: 'Bowle' }, { id: 'eis', title: 'Vanilleeis' }];
const schluessel = (eintraege) => eintraege.map(({ key }) => key);

describe('werteAus und menueAus', () => {
  test('ein unverändertes Menü kommt so heraus, wie es hineinging, und ohne Kennungen des Formulars', () => {
    const menu = {
      id: 'm1', name: 'Sommerfest', description: 'Draußen', descriptionGuestIds: ['anna'], menuDate: '2026-07-04', image: '', createdBy: 'ada',
      sections: [{ name: 'Dessert', recipeIds: ['eis', 'geloescht'] }, { name: 'Drinks', recipeIds: ['mojito'], drinkIds: ['cola'], itemOrder: ['manual:cola'] }],
      recipeIds: ['eis', 'geloescht', 'mojito'], eventId: 'fest', eventOwnerId: 'ada',
    };
    expect(menueAus(werteAus(menu), { menu, userId: 'admin' })).toEqual(menu);
  });

  test('sehr alte Menüs ohne Abschnitte bekommen einen, ein neues Menü die Hauptspeise', () => {
    expect(werteAus({ recipeIds: ['eis'] }).sections).toMatchObject([{ name: 'Alle Rezepte', recipeIds: ['eis'] }]);
    expect(werteAus(null).sections).toMatchObject([{ name: 'Hauptspeise', recipeIds: [] }]);
  });

  test('mit verknüpftem Event gibt es den Abschnitt „Drinks“', () => {
    const { sections } = werteAus({ sections: [{ name: 'Dessert', recipeIds: ['eis'] }], eventId: 'fest', eventOwnerId: 'ada' });
    expect(sections.map(({ name }) => name)).toEqual(['Dessert', 'Drinks']);
  });

  test('Eingaben von vor einem Neustart bekommen neue Kennungen: Die alten vergäbe das Formular sonst ein zweites Mal', () => {
    const werte = werteAus({ name: 'Fest', sections: [{ name: 'Vorspeise', recipeIds: [] }, { name: 'Dessert', recipeIds: ['eis'] }] });
    const neue = mitNeuenKennungen(werte);
    const kennungen = [...werte.sections, ...neue.sections].map(({ id }) => id);
    expect(new Set(kennungen).size).toBe(4);
    expect(menueAus(neue, {})).toEqual(menueAus(werte, {}));
  });
});

describe('Einträge eines Abschnitts', () => {
  const drinks = { id: 'a1', name: 'Drinks', recipeIds: ['mojito', 'geloescht', 'bowle'], drinkIds: ['cola', 'saft'] };
  const imEvent = [{ id: 'd-mojito', recipeId: 'mojito' }, { id: 'cola' }, { id: 'wein' }];

  test('jedes Getränk steht einmal da: als Rezept, sonst aus dem Event, sonst als eigenes', () => {
    expect(schluessel(eintraegeVon(drinks, REZEPTE, imEvent))).toEqual(['recipe:mojito', 'recipe:bowle', 'event:cola', 'event:wein', 'manual:saft']);
  });

  test('andere Abschnitte zeigen nur Rezepte', () => {
    expect(schluessel(eintraegeVon({ ...drinks, name: 'Dessert' }, REZEPTE, imEvent))).toEqual(['recipe:mojito', 'recipe:bowle']);
  });

  test('beim Umsortieren behält, was nicht zu sehen ist, seinen Platz', () => {
    const eintraege = eintraegeVon(drinks, REZEPTE, imEvent);
    const { abschnitt, reihenfolge } = verschiebeEintrag(drinks, eintraege, 'event:wein', 'recipe:mojito', imEvent);
    expect(abschnitt).toEqual({
      ...drinks, itemOrder: ['event:wein', 'recipe:mojito', 'recipe:bowle', 'event:cola', 'manual:saft'],
    });
    expect(reihenfolge).toEqual(['d-mojito', 'wein', 'cola']);
    expect(schluessel(eintraegeVon(abschnitt, REZEPTE, imEvent))).toEqual(abschnitt.itemOrder);

    const dessert = { id: 'a2', name: 'Dessert', recipeIds: ['eis', 'geloescht', 'bowle'] };
    expect(verschiebeEintrag(dessert, eintraegeVon(dessert, REZEPTE, []), 'recipe:bowle', 'recipe:eis', []).abschnitt)
      .toEqual({ ...dessert, recipeIds: ['bowle', 'geloescht', 'eis'] });
  });
});
