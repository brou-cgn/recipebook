import React, { useState } from 'react';
import { useTexte } from '../../contexts/SpracheContext';
import useButtonIcons from '../../hooks/useButtonIcons';
import festtafelTexte from '../../i18n/texte/festtafel';
import { zeigeHinweis } from '../../utils/hinweis';
import Button from '../Button';
import { SYMBOL } from '../FormularKnoepfe';
import KnopfSymbol from '../icons/KnopfSymbol';
import RunderKnopf from '../RunderKnopf';
import ZiehListe from '../ZiehListe';
import Abschnitt from './Abschnitt';
import NeuerAbschnitt from './NeuerAbschnitt';

/**
 * Die Abschnitte des Menüs. Einen neuen legt am Rechner der Knopf in der Überschrift an, auf dem Handy ein rundes „+“ in jeder Lücke: Dort
 * entsteht er dann auch.
 *
 * @param {object} props
 * @param {Array<object>} props.sections
 * @param {Array<object>} props.recipes
 * @param {Array<{id: string, recipeId?: string}>} props.imEvent - Getränke des verknüpften Events
 * @param {object} props.auswahl - aus useAuswahl
 * @param {object} props.aktionen - aus abschnittsAktionen.js
 * @param {React.ReactNode} props.fehler
 */
export default function Abschnitte({ sections, recipes, imEvent, auswahl, aktionen, fehler }) {
  const t = useTexte(festtafelTexte);
  const { icon } = useButtonIcons();
  const [offen, setOffen] = useState(null); // 'oben' oder die Nummer der Lücke
  const schalte = (stelle) => setOffen(offen === stelle ? null : stelle);
  const neuerAbschnitt = (index) => (
    <NeuerAbschnitt
      sections={sections}
      onNeu={(name) => {
        aktionen.ergaenze(name, index);
        setOffen(null);
      }}
    />
  );
  const luecke = (index) => (
    <>
      <div className="add-section-gap">
        <RunderKnopf
          className="add-section-fab-button"
          beschriftung={t('abschnittHinzufuegen')}
          aria-expanded={offen === index}
          onClick={() => schalte(index)}
        >
          <KnopfSymbol icon={icon('addSection')} {...SYMBOL} />
        </RunderKnopf>
      </div>
      {offen === index && neuerAbschnitt(index)}
    </>
  );

  return (
    <div className="form-section sections-management">
      <div className="sections-header">
        <h3>{t('abschnitteRezepte')}</h3>
        <Button className="add-section-button" aria-expanded={offen === 'oben'} onClick={() => schalte('oben')}>{t('plusAbschnitt')}</Button>
      </div>
      {fehler}
      {offen === 'oben' && neuerAbschnitt(sections.length)}
      {recipes.length === 0 ? (
        <p className="no-recipes">{t('keineRezepteVerfuegbar')}</p>
      ) : (
        <div className="sections-list">
          {luecke(0)}
          <ZiehListe ids={sections.map(({ id }) => id)} onVerschiebe={aktionen.verschiebe} fingerHaelt>
            {sections.map((abschnitt, index) => (
              <React.Fragment key={abschnitt.id}>
                <Abschnitt
                  abschnitt={abschnitt}
                  recipes={recipes}
                  imEvent={imEvent}
                  auswahl={auswahl}
                  aktionen={aktionen}
                  swipeIcon={icon('swipeDelete')}
                  onEntferne={(name) => (sections.length > 1 ? aktionen.entferne(abschnitt, name) : zeigeHinweis(t('letzterAbschnitt')))}
                />
                {luecke(index + 1)}
              </React.Fragment>
            ))}
          </ZiehListe>
        </div>
      )}
    </div>
  );
}
