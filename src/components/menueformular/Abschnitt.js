import React, { useState } from 'react';
import { useTexte } from '../../contexts/SpracheContext';
import festtafelTexte from '../../i18n/texte/festtafel';
import { abschnittAnzeige, istGetraenkeAbschnitt } from '../../utils/menuSections';
import DeleteRowButton from '../DeleteRowButton';
import ZiehListe, { useZiehZeile } from '../ZiehListe';
import Eintrag from './Eintrag';
import Suche from './Suche';
import { eintraegeVon } from './menueWerte';
import '../EventsPage.css';

/**
 * Ein Abschnitt des Menüs: seine Rezepte, darunter die Suche nach weiteren. Der Abschnitt „Drinks“ führt auch Getränke.
 *
 * @param {object} props
 * @param {object} props.abschnitt
 * @param {Array<object>} props.recipes
 * @param {Array<{id: string, recipeId?: string}>} props.imEvent - Getränke des verknüpften Events
 * @param {object} props.auswahl - aus useAuswahl
 * @param {object} props.aktionen - aus abschnittsAktionen.js
 * @param {string} props.swipeIcon - Symbol unter einer weggewischten Zeile
 * @param {function(string): void} props.onEntferne - bekommt den angezeigten Namen
 */
export default function Abschnitt({ abschnitt, recipes, imEvent, auswahl, aktionen, swipeIcon, onEntferne }) {
  const t = useTexte(festtafelTexte);
  const { griff, isDragging, ...zeile } = useZiehZeile(abschnitt.id);
  const [nurEigene, setNurEigene] = useState(true);
  const name = abschnittAnzeige(abschnitt.name, t);
  const drinks = istGetraenkeAbschnitt(abschnitt);
  const eintraege = eintraegeVon(abschnitt, recipes, imEvent);
  const rezepte = eintraege.filter(({ art }) => art === 'recipe').length;
  const getraenke = eintraege.length - rezepte;

  return (
    <div {...zeile} className={`section-block${isDragging ? ' dragging' : ''}`}>
      <div className="section-header">
        <button type="button" className="drag-handle section-drag-handle" {...griff} aria-label={t('abschnittVerschieben')}>⋮⋮</button>
        <h4>{name}</h4>
        <DeleteRowButton itemName={name} onClick={() => onEntferne(name)} />
      </div>
      <div className="recipe-selection">
        {eintraege.length > 0 && (
          <div className="selected-recipes">
            <h5>{t(drinks ? 'ausgewaehltRezepteGetraenke' : 'ausgewaehltRezepte')}</h5>
            <ZiehListe
              ids={eintraege.map(({ key }) => key)}
              onVerschiebe={(von, nach) => aktionen.verschiebeEintrag(abschnitt, eintraege, von, nach)}
              fingerHaelt
            >
              {eintraege.map(auswahl.beschreibe).map((eintrag) => (
                <Eintrag
                  key={eintrag.key}
                  eintrag={eintrag}
                  verschieben={t(drinks ? 'eintragVerschieben' : 'rezeptVerschieben')}
                  swipeIcon={swipeIcon}
                  onEntferne={() => aktionen.entferneEintrag(abschnitt, eintrag, eintrag.name)}
                />
              ))}
            </ZiehListe>
          </div>
        )}
        <Suche
          platzhalter={t(drinks ? 'rezeptOderGetraenkSuchen' : 'rezeptSuchen')}
          leer={t(drinks ? 'keineRezepteOderGetraenke' : 'keineRezepteGefunden')}
          finde={(text) => auswahl.finde(text, { ohne: eintraege, drinks, nurEigene })}
          onWaehle={(treffer) => aktionen.fuegeHinzu(abschnitt, treffer)}
        />
        {drinks && (
          <div className="drink-own-filter-row">
            <label className="drink-own-filter-label">
              <span>{t('eigeneGetraenke')}</span>
              <span className="drink-own-filter-toggle drink-own-filter-toggle--brown">
                <input
                  type="checkbox"
                  checked={nurEigene}
                  onChange={(e) => setNurEigene(e.target.checked)}
                  aria-label={t('nurEigeneGetraenke')}
                />
                <span className="drink-own-filter-toggle-slider" aria-hidden="true" />
              </span>
            </label>
          </div>
        )}
      </div>
      <div className="section-summary">
        {t('anzahlRezepte', { anzahl: rezepte })}
        {getraenke > 0 && `, ${t('anzahlGetraenke', { anzahl: getraenke })}`}
      </div>
    </div>
  );
}
