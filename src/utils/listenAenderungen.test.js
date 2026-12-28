import { httpsCallable } from 'firebase/functions';
import { functions } from '../firebase';
import { verlegeKuechentypIcons } from './buttonIconsFirestore';
import { uebernimmListenAenderungen } from './listenAenderungen';
import { vergissKategorieBilder } from './rezeptBilder';

jest.mock('firebase/functions', () => ({ httpsCallable: jest.fn() }));
jest.mock('./buttonIconsFirestore');
jest.mock('./rezeptBilder');

const AENDERUNGEN = [{ von: 'Thai', nach: 'Thailändisch' }, { von: 'Spanisch', nach: null }];
const rufe = jest.fn();

beforeEach(() => {
  httpsCallable.mockReturnValue(rufe);
  rufe.mockResolvedValue({ data: {} });
});

test('Küchentypen: der Server zieht sie nach, dann folgen die gemerkten Icons', async () => {
  await uebernimmListenAenderungen('cuisineTypes', AENDERUNGEN);
  expect(httpsCallable).toHaveBeenCalledWith(functions, 'uebernimmListenAenderungen');
  expect(rufe.mock.calls).toEqual([[{ liste: 'cuisineTypes', aenderungen: AENDERUNGEN }]]);
  expect(verlegeKuechentypIcons).toHaveBeenCalledWith(AENDERUNGEN);
  expect(vergissKategorieBilder).not.toHaveBeenCalled();
});

test('Speisekategorien: die Kategoriebilder kommen beim nächsten Mal neu', async () => {
  await uebernimmListenAenderungen('mealCategories', AENDERUNGEN);
  expect(rufe.mock.calls).toEqual([[{ liste: 'mealCategories', aenderungen: AENDERUNGEN }]]);
  expect(vergissKategorieBilder).toHaveBeenCalledTimes(1);
  expect(verlegeKuechentypIcons).not.toHaveBeenCalled();
});

test('ohne Änderung kein Aufruf', async () => {
  await uebernimmListenAenderungen('cuisineTypes', []);
  expect(httpsCallable).not.toHaveBeenCalled();
});

test('scheitert der Server, bleibt auch hier alles beim Alten', async () => {
  rufe.mockRejectedValue(new Error('offline'));
  await expect(uebernimmListenAenderungen('cuisineTypes', AENDERUNGEN)).rejects.toThrow('offline');
  await expect(uebernimmListenAenderungen('mealCategories', AENDERUNGEN)).rejects.toThrow('offline');
  expect(verlegeKuechentypIcons).not.toHaveBeenCalled();
  expect(vergissKategorieBilder).not.toHaveBeenCalled();
});
