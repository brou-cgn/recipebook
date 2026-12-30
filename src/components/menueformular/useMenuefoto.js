import { useState } from 'react';
import { useTexte } from '../../contexts/SpracheContext';
import festtafelTexte from '../../i18n/texte/festtafel';
import { zeigeHinweis } from '../../utils/hinweis';
import { compressAlsJpeg, fileToBase64 } from '../../utils/imageUtils';

/**
 * Das eigene Foto des Menüs. Es steht verkleinert im Menü selbst, hochgeladen wird nichts. Immer als JPEG: Ein Foto als
 * PNG hat auch verkleinert noch über 1 MB, und so viel nimmt Firestore je Dokument nicht an (Tech-Check P82).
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
        setze('foto', await compressAlsJpeg(await fileToBase64(datei), 800, 600, 0.7));
      } catch {
        zeigeHinweis(t('fehlerBild'), { art: 'fehler' });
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
