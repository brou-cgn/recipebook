import { filtereRezepte } from './rezeptFilter';
import { hasHauptsaisonIngredient } from './recipeSortIndex';

jest.mock('./recipeSortIndex', () => ({ hasHauptsaisonIngredient: jest.fn() }));

const REZEPTE = [
  { id: 'pasta', speisekategorie: ['Hauptspeise', 'Schnell'], kulinarik: ['Italienische Küche'], authorId: 'anna', groupId: 'familie' },
  { id: 'curry', speisekategorie: 'Hauptspeise', kulinarik: 'Thailändische Küche', authorId: 'ben', isPrivate: true },
  { id: 'torte', speisekategorie: ['Dessert'], kulinarik: [], authorId: 'anna' },
  { id: 'ohne' },
];
const GRUPPEN = [{ id: 'familie', recipeIds: ['torte'] }, { id: 'fest', recipeIds: ['curry'] }, { id: 'leer' }];
const ids = (filter) => filtereRezepte(REZEPTE, filter).map((r) => r.id);

describe('filtereRezepte', () => {
  it('gibt ohne Filter dieselbe Liste zurück, damit abhängige Rechnungen stehen bleiben', () => {
    expect(filtereRezepte(REZEPTE, {})).toBe(REZEPTE);
    expect(filtereRezepte(REZEPTE, { entwuerfe: 'all', kategorien: [], kulinarik: [], autoren: [], listen: [], liste: '', gruppen: GRUPPEN })).toBe(REZEPTE);
  });

  it.each([
    ['Speisekategorie als Liste und als Text', { kategorien: ['Hauptspeise'] }, ['pasta', 'curry']],
    ['eine von mehreren Speisekategorien', { kategorien: ['Dessert', 'Schnell'] }, ['pasta', 'torte']],
    ['Kulinarik', { kulinarik: ['Thailändische Küche'] }, ['curry']],
    ['Obergruppe der Kulinarik', { kulinarik: ['Asien'], kulinarikGruppen: [{ name: 'Asien', children: ['Thailändische Küche'] }] }, ['curry']],
    ['Autoren', { autoren: ['anna'] }, ['pasta', 'torte']],
    ['nur Entwürfe', { entwuerfe: 'yes' }, ['curry']],
    ['ohne Entwürfe', { entwuerfe: 'no' }, ['pasta', 'torte', 'ohne']],
    ['Liste: fest zugeordnet und hineingelegt', { liste: 'familie', gruppen: GRUPPEN }, ['pasta', 'torte']],
    ['eine von mehreren Listen', { listen: ['fest', 'leer'], gruppen: GRUPPEN }, ['curry']],
    ['alle Filter zusammen', { kategorien: ['Hauptspeise'], autoren: ['anna'], liste: 'familie', gruppen: GRUPPEN }, ['pasta']],
  ])('%s', (_, filter, erwartet) => {
    expect(ids(filter)).toEqual(erwartet);
  });

  it('nur Saison fragt die Saisonmatrix mit den Nährwert-Zeilen', () => {
    hasHauptsaisonIngredient.mockImplementation((rezept) => rezept.id === 'torte');
    expect(ids({ nurSaison: true, saisonmatrix: ['m'], naehrwertZeilen: ['z'] })).toEqual(['torte']);
    expect(hasHauptsaisonIngredient).toHaveBeenCalledWith(REZEPTE[0], ['m'], undefined, ['z']);
  });
});
