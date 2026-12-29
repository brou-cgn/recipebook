import { useState } from 'react';
import { useTexte } from '../../contexts/SpracheContext';
import festtafelTexte from '../../i18n/texte/festtafel';
import { zeigeHinweis } from '../../utils/hinweis';
import { compressImage, fileToBase64 } from '../../utils/imageUtils';

/**
 * Das eigene Foto des Menüs. Es steht verkleinert im Menü selbst, hochgeladen wird nichts.
 *
 * @param {object} props
 * @param {string} props.url
 * @param {function(string, *): void} props.setze
 * @param {function(string, function(): void): void} props.meldeEntfernt - Name und was „Rückgängig“ tut
 * @returns {{url: string, laedt: boolean, nimm: function(Event): Promise<void>, entferne: function(): void}} `nimm` für das Dateifeld
 */
export default function useMenuefoto({ url, setze, meldeEntfernt }) {
  const t = useTexte(festtafelTexte);
  const [laedt, setLaedt] = useState(false);

  return {
    url,
    laedt,
    nimm: async (e) => {
      const [datei] = e.target.files;
      e.target.value = ''; // Dieselbe Datei lässt sich dann noch einmal wählen
      if (!datei) return;
      setLaedt(true);
      try {
        setze('foto', await compressImage(await fileToBase64(datei)));
      } catch {
        zeigeHinweis(t('fehlerBild'));
      } finally {
        setLaedt(false);
      }
    },
    entferne: () => {
      setze('foto', '');
      meldeEntfernt(t('menueFoto'), () => setze('foto', (jetzt) => jetzt || url));
    },
  };
}
