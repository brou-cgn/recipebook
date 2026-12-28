import { act, renderHook } from '@testing-library/react';
import useListenAenderungen, { mitListenAenderungen } from './useListenAenderungen';
import { deleteCuisineTypeIcon, renameCuisineTypeIcon } from '../utils/buttonIconsFirestore';
import { removeMealCategoryFromImages, renameMealCategoryInImages } from '../utils/categoryImages';

jest.mock('../utils/buttonIconsFirestore');
jest.mock('../utils/categoryImages');

const REZEPTE = [
  { id: 'r1', kulinarik: ['Italienisch', 'Thai'], speisekategorie: ['Dessert'] },
  { id: 'r2', kulinarik: 'Thai', speisekategorie: 'Suppe' }, // alte Rezepte tragen einen Text statt einer Liste
  { id: 'r3', kulinarik: ['Spanisch'] },
];

const starte = () => {
  const onUpdateRecipe = jest.fn(() => Promise.resolve());
  const { result } = renderHook(() => useListenAenderungen(REZEPTE, onUpdateRecipe));
  return {
    onUpdateRecipe,
    tue: (schritt) => act(() => schritt(result.current)),
    speichere: () => act(() => result.current.uebertrageAlle()),
  };
};

test('eine Umbenennung landet beim Speichern in Symbol und Rezepten, mit dem letzten Namen', async () => {
  const { onUpdateRecipe, tue, speichere } = starte();
  tue(({ kuechentypen }) => kuechentypen.benenneUm('Thai', 'Thailand'));
  tue(({ kuechentypen }) => kuechentypen.benenneUm('Thailand', 'Thailändisch'));
  expect(onUpdateRecipe).not.toHaveBeenCalled();

  await speichere();
  expect(renameCuisineTypeIcon.mock.calls).toEqual([['Thai', 'Thailändisch']]);
  expect(onUpdateRecipe.mock.calls).toEqual([
    ['r1', { kulinarik: ['Italienisch', 'Thailändisch'] }],
    ['r2', { kulinarik: ['Thailändisch'] }],
  ]);

  onUpdateRecipe.mockClear();
  await speichere();
  expect(onUpdateRecipe).not.toHaveBeenCalled();
});

test('zurück zum alten Namen ändert nichts', async () => {
  const { onUpdateRecipe, tue, speichere } = starte();
  tue(({ kuechentypen }) => kuechentypen.benenneUm('Thai', 'Thailand'));
  tue(({ kuechentypen }) => kuechentypen.benenneUm('Thailand', 'Thai'));
  await speichere();
  expect(renameCuisineTypeIcon).not.toHaveBeenCalled();
  expect(onUpdateRecipe).not.toHaveBeenCalled();
});

// Bis dahin blieb der neue Name in den Rezepten stehen, obwohl es ihn in der Liste nicht mehr gab
test('umbenannt und vor dem Speichern gelöscht: Der Name verschwindet aus den Rezepten, mit einem Schreibvorgang je Rezept', async () => {
  const { onUpdateRecipe, tue, speichere } = starte();
  tue(({ kuechentypen }) => kuechentypen.benenneUm('Thai', 'Thailand'));
  tue(({ kuechentypen }) => kuechentypen.loesche('Thailand'));
  await speichere();
  expect(deleteCuisineTypeIcon.mock.calls).toEqual([['Thailand']]);
  expect(onUpdateRecipe.mock.calls).toEqual([
    ['r1', { kulinarik: ['Italienisch'] }],
    ['r2', { kulinarik: [] }],
  ]);
});

test('Speisekategorien: Umbenennen und Löschen gelten für Bilder und Rezepte, Rückgängig hebt das Löschen auf', async () => {
  const { onUpdateRecipe, tue, speichere } = starte();
  tue(({ kategorien }) => kategorien.benenneUm('Dessert', 'Nachtisch'));
  tue(({ kategorien }) => kategorien.loesche('Suppe'));
  tue(({ kategorien }) => kategorien.behalte('Suppe'));
  await speichere();
  expect(renameMealCategoryInImages.mock.calls).toEqual([['Dessert', 'Nachtisch']]);
  expect(removeMealCategoryFromImages).not.toHaveBeenCalled();
  expect(onUpdateRecipe.mock.calls).toEqual([['r1', { speisekategorie: ['Nachtisch'] }]]);
});

test('nach dem Zurücksetzen der Listen ist nichts mehr vorgemerkt', async () => {
  const { onUpdateRecipe, tue, speichere } = starte();
  tue(({ kuechentypen }) => kuechentypen.loesche('Thai'));
  tue(({ vergissAlle }) => vergissAlle());
  await speichere();
  expect(onUpdateRecipe).not.toHaveBeenCalled();
});

test('mitListenAenderungen meldet unveränderte und fehlende Felder als null', () => {
  const vorgemerkt = { umbenannt: [{ von: 'A', nach: 'B' }], geloescht: ['C'] };
  expect(mitListenAenderungen(undefined, vorgemerkt)).toBeNull();
  expect(mitListenAenderungen(['D'], vorgemerkt)).toBeNull();
  expect(mitListenAenderungen(['A', 'C', 'D'], vorgemerkt)).toEqual(['B', 'D']);
});
