import { useState } from 'react';
import { useListenwerte } from '../../contexts/SpracheContext';
import { addCuisineProposal } from '../../utils/cuisineProposalsFirestore';
import { reorderActiveFirst } from '../../utils/pillCarousel';
import { ergaenzeListe } from '../../utils/settingsFirestore';

const enthaelt = (text, teil) => text.toLowerCase().includes(teil.toLowerCase());
const gleich = (text, anderer) => text.toLowerCase() === anderer.toLowerCase();

/**
 * Kulinarik und Speisekategorien zum Antippen. Das Suchfeld filtert beide; einen Küchentyp, den es nicht gibt, legt es an.
 *
 * @param {object} props
 * @param {object} props.werte
 * @param {function(string, *): void} props.setze
 * @param {object} props.listen - Listen aus settings/app
 * @param {function(string): void} props.zeigeTyp - nimmt einen neuen Küchentyp in `listen` auf, bevor er gespeichert ist
 * @param {Array<string>} [props.vorschlaege] - beim Import erkannte Küchentypen, die noch nicht in der Liste stehen
 * @param {string} [props.userId]
 */
export default function useKulinarik({ werte, setze, listen, zeigeTyp, vorschlaege = [], userId = '' }) {
  const uebersetzt = useListenwerte();
  const [suche, setSuche] = useState('');
  const [legtAn, setLegtAn] = useState(false);

  const begriff = suche.trim();
  const kategorieText = (name) => uebersetzt.text('mealCategories', name);
  const passende = (namen, zuText) => namen.filter((name) => enthaelt(name, begriff) || enthaelt(zuText(name), begriff));
  // Einen Typ gibt es auch unter seiner Übersetzung („Italian“ für Italienisch), sonst entstünden Dubletten
  const gibtEs = (name) => listen.cuisineTypes.some((typ) => gleich(typ, name) || gleich(uebersetzt.kulinarik(typ), name));
  const schalte = (feld, name) => setze(feld, (jetzt) => (jetzt.includes(name) ? jetzt.filter((anderer) => anderer !== name) : [...jetzt, name]));

  return {
    suche,
    setSuche,
    // Gewählte stehen vorn
    kategorien: reorderActiveFirst(passende(listen.mealCategories, kategorieText), werte.speisekategorie),
    kategorieText,
    schalteKategorie: (name) => schalte('speisekategorie', name),
    typen: reorderActiveFirst(passende(listen.cuisineTypes, uebersetzt.kulinarik), werte.kulinarik),
    typText: uebersetzt.kulinarik,
    schalteTyp: (name) => schalte('kulinarik', name),

    vorschlaege: vorschlaege.filter((name) => !gibtEs(name)),
    /** Steht im Suchfeld, aber nicht in der Liste */
    neuerTyp: begriff && !gibtEs(begriff) ? begriff : '',
    legtAn,
    legeAn: async (name) => {
      setSuche('');
      zeigeTyp(name);
      setze('kulinarik', (jetzt) => [...new Set([...jetzt, name])]);
      setLegtAn(true);
      try {
        await ergaenzeListe('cuisineTypes', name);
        await addCuisineProposal({ name, groupName: null, createdBy: userId, source: 'recipe_form' });
      } catch (err) {
        console.error('Error adding new cuisine type:', err);
      } finally {
        setLegtAn(false);
      }
    },
  };
}
