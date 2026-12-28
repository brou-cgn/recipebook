import { act, renderHook } from '@testing-library/react';
import { ladeEinkaufsliste } from '../../utils/einkaufslistenFirestore';
import { portionenZumMerken, verlinktSchluessel } from '../../utils/einkaufPortionen';
import { encodeRecipeLink } from '../../utils/recipeLinks';
import useEinkauf from './useEinkauf';

jest.mock('../../utils/einkaufslistenFirestore', () => ({ ladeEinkaufsliste: jest.fn() }));

const fond = { id: 'fond', title: 'Fond', portionen: 2 };
const suppe = { id: 'suppe', title: 'Suppe', portionen: 4, ingredients: [`200 ml ${encodeRecipeLink('fond', 'Fond')}`] };
const salat = { id: 'salat', title: 'Salat', portionen: 2, ingredients: ['1 Gurke'] };
const VERLINKT = verlinktSchluessel('fond');
const setFaktor = jest.fn();

function starte({ recipe = suppe, anzahl = recipe.portionen, person = 'anna' } = {}) {
  const props = (r) => ({
    stand: { recipe: r, setFaktor, portionenGewaehlt: { current: false } },
    portionen: { grundmenge: r.portionen, anzahl },
    allRecipes: [suppe, fond, salat],
    person,
  });
  const { result, rerender } = renderHook((r) => useEinkauf(props(r)), { initialProps: recipe });
  return { einkauf: () => result.current, tue: (was) => act(() => was(result.current)), wechsleZu: rerender };
}

test('verlinkt das Rezept andere, fragt sie zuerst nach deren Portionen', () => {
  const { einkauf, tue } = starte({ person: null });
  expect(einkauf()).toMatchObject({ fenster: null, verlinkte: [fond], listeId: 'rezept_suppe' });
  tue((e) => e.oeffne());
  expect(einkauf().fenster).toBe('portionen');
  tue((e) => e.waehlePortionen('fond', 0));
  expect(einkauf().portionenVon(fond)).toBe(0);
  tue((e) => e.zeigeListe());
  expect(einkauf()).toMatchObject({
    fenster: 'liste',
    gemerkt: { vorgabe: { suppe: 4, [VERLINKT]: 2 }, gewaehlt: { suppe: 4, [VERLINKT]: 0 } },
  });
  expect(ladeEinkaufsliste).not.toHaveBeenCalled();
});

test('ohne verlinkte Rezepte geht gleich die Liste auf', () => {
  const { einkauf, tue } = starte({ recipe: salat, person: null });
  tue((e) => e.oeffne());
  expect(einkauf().fenster).toBe('liste');
});

test('eine angefangene Liste bringt ihre Portionen mit, ins Rezept und für die verlinkten', () => {
  const gemerkt = portionenZumMerken({ suppe: 4, [VERLINKT]: 2 }, { suppe: 8, [VERLINKT]: 3 });
  ladeEinkaufsliste.mockImplementation((_uid, _id, melde) => melde(gemerkt));
  const { einkauf, tue } = starte();
  tue((e) => e.oeffne());
  expect(ladeEinkaufsliste).toHaveBeenCalledWith('anna', 'rezept_suppe', expect.any(Function));
  expect(setFaktor).toHaveBeenCalledWith(2);
  expect(einkauf().wieZuletzt).toBe(true);
  expect(einkauf().portionenVon(fond)).toBe(3);
});

test('kommt ein anderes Rezept nach vorn, gehört das offene Fenster nicht mehr dazu', () => {
  const { einkauf, tue, wechsleZu } = starte({ person: null });
  tue((e) => e.oeffne());
  wechsleZu(salat);
  expect(einkauf().fenster).toBeNull();
});
