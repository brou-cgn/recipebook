import { useState } from 'react';
import { useTexte } from '../../contexts/SpracheContext';
import { useUngespeicherteFotos } from '../../hooks/useUngespeicherteFotos';
import { ergebnisText } from '../../i18n/texte';
import allgemeinTexte from '../../i18n/texte/allgemein';
import rezeptformularTexte from '../../i18n/texte/rezeptformular';
import { zeigeHinweis } from '../../utils/hinweis';
import { analyzeImageBrightness, generateThumbnailBlob } from '../../utils/imageUtils';
import { uploadRecipeImage, uploadRecipeThumbnail } from '../../utils/storageUtils';

const GLEICHZEITIG = 3; // Mehr große Handyfotos auf einmal kosten zu viel Speicher

/** Solange es Bilder gibt, ist eines das Standardbild */
const mitStandard = (bilder) => (bilder.some((bild) => bild.isDefault) ? bilder : bilder.map((bild, i) => ({ ...bild, isDefault: i === 0 })));

/** Vorschaubild und Helligkeit sind Beiwerk: Klappt eines nicht, geht es ohne weiter */
async function ladeHoch(datei, merke) {
  const [url, vorschau] = await Promise.all([
    uploadRecipeImage(datei),
    generateThumbnailBlob(datei).catch((err) => {
      console.warn('Thumbnail generation failed (non-critical):', err);
      return null;
    }),
  ]);
  let thumbnailUrl = null;
  try {
    if (vorschau) thumbnailUrl = await uploadRecipeThumbnail(vorschau);
  } catch (err) {
    console.warn('Thumbnail upload failed (non-critical):', err);
  }
  merke(url, thumbnailUrl);

  let imageBrightness = null;
  try {
    const lokal = URL.createObjectURL(datei); // nicht von der Adresse im Speicher, das verhindert CORS
    imageBrightness = await analyzeImageBrightness(lokal);
    URL.revokeObjectURL(lokal);
  } catch {
    // ohne Helligkeit
  }
  return { url, thumbnailUrl, imageBrightness, isDefault: false };
}

/**
 * Fotos des Rezepts: hochladen, entfernen (mit „Rückgängig“), Standardbild wählen. Was hochgeladen, aber nicht gespeichert wird, verschwindet
 * wieder aus dem Speicher (useUngespeicherteFotos).
 *
 * @param {object} props
 * @param {Array<object>} props.bilder - `images` im Formular
 * @param {Array<object>} props.gespeichert - die des Rezepts
 * @param {function(function(Array): Array): void} props.aendere
 * @param {object} props.undo - aus useUndoableDelete
 */
export default function useFotos({ bilder, gespeichert, aendere, undo }) {
  const t = useTexte(rezeptformularTexte);
  const tAllgemein = useTexte(allgemeinTexte);
  const { merke, verwerfe, uebergib, raeumeAuf } = useUngespeicherteFotos(bilder, gespeichert);
  const [laden, setLaden] = useState(null);
  const [gescheitert, setGescheitert] = useState(false);

  return {
    /** { fertig, gesamt }, solange Fotos hochladen */
    laden,
    /** Beim letzten Hochladen fehlte eines */
    gescheitert,
    /** Das Rezept wird gespeichert, ab jetzt gehören die Fotos ihm */
    uebergib,
    /** Das Formular ist zu, und niemand holt seine Eingaben zurück */
    raeumeAuf,

    fuegeHinzu: async (e) => {
      const dateien = Array.from(e.target.files || []);
      if (dateien.length === 0) return;
      setGescheitert(false);
      setLaden({ fertig: 0, gesamt: dateien.length });

      const ergebnisse = []; // in der Reihenfolge der Auswahl, egal welches zuerst fertig ist
      const wartend = dateien.entries();
      const ladeNaechste = async () => {
        for (const [nummer, datei] of wartend) {
          ergebnisse[nummer] = await ladeHoch(datei, merke).then((bild) => ({ bild }), (fehler) => ({ fehler }));
          setLaden((jetzt) => ({ ...jetzt, fertig: jetzt.fertig + 1 }));
        }
      };
      await Promise.all(Array.from({ length: GLEICHZEITIG }, ladeNaechste));
      aendere((jetzt) => mitStandard([...jetzt, ...ergebnisse.flatMap(({ bild }) => bild ?? [])]));

      const fehler = ergebnisse.filter((ergebnis) => !ergebnis.bild);
      if (fehler.length > 0) {
        setGescheitert(true);
        const grund = ergebnisText(fehler[0].fehler, tAllgemein) || t('unbekannterFehler');
        zeigeHinweis(dateien.length === 1 ? grund : t('bilderFehlgeschlagen', { anzahl: fehler.length, gesamt: dateien.length, grund }), { art: 'fehler' });
      }
      setLaden(null);
    },

    entferne: (bild) => {
      const index = bilder.indexOf(bild);
      aendere((jetzt) => mitStandard(jetzt.filter(({ url }) => url !== bild.url)));
      undo.scheduleDelete({
        key: bild.url,
        message: t('bildGeloescht'),
        onConfirm: () => verwerfe(bild.url),
        onUndo: () => aendere((jetzt) => {
          const andere = bild.isDefault ? jetzt.map((anderes) => ({ ...anderes, isDefault: false })) : jetzt;
          return mitStandard(andere.toSpliced(index, 0, bild));
        }),
      });
    },

    alsStandard: (bild) => aendere((jetzt) => jetzt.map((anderes) => ({ ...anderes, isDefault: anderes.url === bild.url }))),
  };
}
