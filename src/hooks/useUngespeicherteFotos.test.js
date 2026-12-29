import { StrictMode } from 'react';
import { renderHook } from '@testing-library/react';
import { deleteRecipeImage } from '../utils/storageUtils';
import { useUngespeicherteFotos } from './useUngespeicherteFotos';

jest.mock('../utils/storageUtils', () => ({ deleteRecipeImage: jest.fn() }));

const geloescht = () => deleteRecipeImage.mock.calls.map(([adresse]) => adresse);
const bild = (url, thumbnailUrl = null) => ({ url, thumbnailUrl });
/** `bilder` stehen im Formular, `gespeichert` im Rezept */
const starte = (bilder = [], gespeichert = [], optionen) => {
  const { result, rerender, unmount } = renderHook((props) => useUngespeicherteFotos(props.bilder, gespeichert), { initialProps: { bilder }, ...optionen });
  return { fotos: result.current, imFormular: (...neue) => rerender({ bilder: neue }), unmount };
};

test('gerade hochgeladenes Foto entfernen: löscht es samt Vorschaubild, aber nur einmal', () => {
  const { fotos, unmount } = starte();
  fotos.merke('neu', 'neu-klein');
  fotos.verwerfe('neu');
  unmount();
  fotos.raeumeAuf();
  expect(geloescht()).toEqual(['neu', 'neu-klein']);
});

test('ein gespeichertes Foto löscht die App nie', () => {
  const { fotos, unmount } = starte([bild('gespeichert')], [bild('gespeichert')]);
  fotos.verwerfe('gespeichert');
  unmount();
  fotos.raeumeAuf();
  expect(deleteRecipeImage).not.toHaveBeenCalled();
});

test('schließt sich das Formular, bleiben seine Fotos, bis die Eingaben verworfen sind', () => {
  const { fotos, imFormular, unmount } = starte();
  fotos.merke('eins', 'eins-klein');
  fotos.merke('zwei', null);
  imFormular(bild('eins', 'eins-klein'), bild('zwei'));
  unmount();
  expect(deleteRecipeImage).not.toHaveBeenCalled();
  fotos.raeumeAuf();
  expect(geloescht()).toEqual(['eins', 'eins-klein', 'zwei']);
});

test('schließt es sich, während andere derselben Auswahl noch laden, stehen sie noch nicht darin und gehen gleich', () => {
  const { fotos, unmount } = starte();
  fotos.merke('eins', 'eins-klein');
  unmount();
  expect(geloescht()).toEqual(['eins', 'eins-klein']);
});

test('zurückgeholte Eingaben: Ihre Fotos gehören weiter zu keinem Rezept', () => {
  const { fotos } = starte([bild('alt'), bild('neu', 'neu-klein')], [bild('alt')]);
  fotos.verwerfe('alt');
  fotos.verwerfe('neu');
  expect(geloescht()).toEqual(['neu', 'neu-klein']);
});

test('gespeichert: die Fotos gehören dem Rezept und bleiben', () => {
  const { fotos, unmount } = starte();
  fotos.merke('eins', 'eins-klein');
  fotos.uebergib();
  unmount();
  fotos.raeumeAuf();
  expect(deleteRecipeImage).not.toHaveBeenCalled();
});

test('Hochladen erst nach dem Abbrechen fertig: das Foto geht sofort wieder', () => {
  const { fotos, unmount } = starte();
  unmount();
  fotos.merke('spaet', 'spaet-klein');
  expect(geloescht()).toEqual(['spaet', 'spaet-klein']);
});

test('StrictMode hängt Effekte doppelt ein: Fotos bleiben trotzdem', () => {
  const { fotos } = starte([bild('mitgebracht')], [], { wrapper: StrictMode });
  fotos.merke('neu', null);
  expect(deleteRecipeImage).not.toHaveBeenCalled();
});
