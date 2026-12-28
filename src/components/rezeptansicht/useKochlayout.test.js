import { renderHook } from '@testing-library/react';
import useLandscapeCameraSide from '../../hooks/useLandscapeCameraSide';
import useTabletOrientation from '../../hooks/useTabletOrientation';
import useKochlayout, { kochklassen } from './useKochlayout';

jest.mock('../../hooks/useLandscapeCameraSide', () => jest.fn());
jest.mock('../../hooks/useTabletOrientation', () => ({ __esModule: true, default: jest.fn(), useHasCookingMode: () => true }));

const ALLEIN = [{ recipe: { id: 'suppe' } }];
const ZU_ZWEIT = [...ALLEIN, { recipe: { id: 'fond' } }];

function klassen({ lage = null, quer = false, parallel = true, rezepte = ALLEIN, kamera = null, chips = false }) {
  useTabletOrientation.mockReturnValue(lage);
  useLandscapeCameraSide.mockReturnValue(kamera);
  const { result } = renderHook(() => useKochlayout({ sitzung: { sessionRecipes: rezepte }, parallel, recipeId: 'suppe', quer }));
  return kochklassen(result.current, chips).split(' ').map((klasse) => klasse.replace('cooking-mode-', ''));
}

test.each([
  ['Handy hochkant, ein Rezept', {}, []],
  ['Handy hochkant, zwei Rezepte: Leiste', { rezepte: ZU_ZWEIT }, ['has-dock']],
  ['Handy quer: Schiene statt Leiste', { quer: true, rezepte: ZU_ZWEIT }, ['landscape', 'has-rail']],
  ['Handy quer, Kamera links: Schiene rechts', { quer: true, kamera: 'left' }, ['landscape', 'has-rail', 'rail-right']],
  ['Handy quer ohne das Recht', { quer: true, parallel: false, kamera: 'left' }, ['landscape']],
  ['Tablet, ein Rezept: ganze Breite', { lage: 'landscape' }, ['tablet-full', 'step-in-titlebar']],
  ['Tablet, zwei Rezepte: Karussell', { lage: 'portrait', rezepte: ZU_ZWEIT }, ['split', 'step-in-titlebar']],
  ['Tablet ohne das Recht: Timer anderer Schritte stehen allein', { lage: 'portrait', parallel: false, chips: true }, ['tablet-full', 'has-timer-chips']],
])('%s', (_name, bildschirm, erwartet) => {
  expect(klassen(bildschirm)).toEqual(['active', ...erwartet]);
});
