import React, { useEffect, useState } from 'react';
import { useRezeptTitel, useTexte } from '../../contexts/SpracheContext';
import useButtonIcons from '../../hooks/useButtonIcons';
import useFadeOutClose from '../../hooks/useFadeOutClose';
import rezeptansichtTexte from '../../i18n/texte/rezeptansicht';
import { addMissingConversionEntries } from '../../utils/customLists';
import { rechneZeilen, sammleZutaten } from '../../utils/einkaufsliste';
import { rezeptPortionen } from '../../utils/einkaufVerweise';
import Button from '../Button';
import DialogHuelle from '../DialogHuelle';
import CloseThinIcon from '../icons/CloseThinIcon';
import PortionenZeile from '../PortionenZeile';
import RowIconButton from '../RowIconButton';
import ShoppingListModal from '../ShoppingListModal';

/** Portionen der verlinkten Rezepte, bevor die Liste aufgeht. 0 lässt ein Rezept weg. */
function Portionsauswahl({ einkauf }) {
  const tAnsicht = useTexte(rezeptansichtTexte);
  const zeigeTitel = useRezeptTitel();
  // Blendet ein und aus wie die Einkaufsliste
  const [geht, schliesse] = useFadeOutClose(einkauf.schliesse);

  return (
    <DialogHuelle
      grundKlasse={`portion-selector-overlay${geht ? ' portion-selector-overlay--closing' : ''}`}
      className="portion-selector-modal"
      titel={tAnsicht('portionenAuswaehlen')}
      onSchliessen={schliesse}
    >
      <div className="portion-selector-header">
        <h2 className="portion-selector-title">{tAnsicht('portionenFuerEinkaufsliste')}</h2>
        <RowIconButton label={tAnsicht('portionsauswahlSchliessen')} onClick={schliesse}>
          <CloseThinIcon />
        </RowIconButton>
      </div>
      <div className="portion-selector-body">
        <div className="portion-selector-section-label">{tAnsicht('verlinkteRezepte')}</div>
        {einkauf.verlinkte.map((recipe) => (
          <PortionenZeile
            key={recipe.id}
            name={zeigeTitel(recipe)}
            anzahl={einkauf.portionenVon(recipe)}
            onAendern={(anzahl) => einkauf.waehlePortionen(recipe.id, anzahl)}
          />
        ))}
      </div>
      <div className="portion-selector-footer">
        <Button variant="primary" onClick={einkauf.zeigeListe}>{tAnsicht('einkaufslisteErstellen')}</Button>
      </div>
    </DialogHuelle>
  );
}

/** Zutaten des Rezepts, verlinkte Rezepte an der Stelle des Verweises aufgelöst, Verweise darin nicht mehr */
function zutatenAus(recipe, { portionen, einkauf, allRecipes }) {
  return sammleZutaten(recipe, {
    skaliere: portionen.rechneUm,
    beiVerweis: ({ recipeId }) => {
      const verlinktes = allRecipes.find((r) => r.id === recipeId);
      if (!verlinktes) return null;
      const anzahl = einkauf.portionenVon(verlinktes);
      return anzahl === 0 ? [] : sammleZutaten(verlinktes, { faktor: anzahl / rezeptPortionen(verlinktes) });
    },
  });
}

function Liste({ einkauf, recipe, titel, portionen, umrechnung, allRecipes, person, onGibFrei }) {
  const { icon } = useButtonIcons();
  // Die Liste merkt sich ihre Zeilen beim Öffnen; hier genügt es deshalb auch einmal
  const [{ zeilen, missing: fehlend }] = useState(() => rechneZeilen(zutatenAus(recipe, { portionen, einkauf, allRecipes }), umrechnung));
  // Umrechnungen, die es noch nicht gibt, stehen danach in den Einstellungen zum Ergänzen
  useEffect(() => {
    if (fehlend.length > 0) addMissingConversionEntries(fehlend, umrechnung).catch(console.error);
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  return (
    <ShoppingListModal
      items={zeilen}
      title={titel}
      onClose={einkauf.schliesse}
      person={person}
      listeId={einkauf.listeId}
      portionen={einkauf.gemerkt}
      wieZuletzt={einkauf.wieZuletzt ? portionen.text : null}
      shareId={recipe.shareId}
      bringButtonIcon={icon('bringButton')}
      onEnableSharing={onGibFrei}
    />
  );
}

/**
 * Einkaufsliste des Rezepts, bei verlinkten Rezepten davor die Frage nach deren Portionen.
 *
 * @param {object} props
 * @param {object} props.einkauf - aus useEinkauf
 * @param {object} props.recipe
 * @param {string} props.titel - in der geltenden Sprache
 * @param {object} props.portionen - aus usePortionen
 * @param {object[]} props.umrechnung - Umrechnungstabelle aus den Einstellungen
 * @param {object[]} props.allRecipes
 * @param {string|null|undefined} props.person - wie in useEinkauf
 * @param {function(): Promise<string>} [props.onGibFrei] - legt den Freigabe-Link an, den Bring! braucht; fehlt, wer das nicht darf
 */
export default function EinkaufsDialoge({ einkauf, ...liste }) {
  if (einkauf.fenster === 'portionen') return <Portionsauswahl einkauf={einkauf} />;
  if (einkauf.fenster === 'liste') return <Liste einkauf={einkauf} {...liste} />;
  return null;
}
