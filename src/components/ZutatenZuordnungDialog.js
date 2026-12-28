import React, { useState } from 'react';
import Button from './Button';
import CloseThinIcon from './icons/CloseThinIcon';
import IngredientIDSelect from './IngredientIDSelect';
import RowIconButton from './RowIconButton';
import useModalScrollLock from '../hooks/useModalScrollLock';
import { useTexte } from '../contexts/SpracheContext';
import allgemeineTexte from '../i18n/texte/allgemein';
import naehrwerteTexte from '../i18n/texte/naehrwerte';
import { classifyIngredientWords } from '../utils/ingredientIdMatching';
import './ZutatenZuordnungDialog.css';

/** Was die Erkennung aus einer Zutatenzeile liest: Menge, Einheit, Zutat und was sie übergeht. */
function Erkennung({ zutat }) {
  const t = useTexte(naehrwerteTexte);
  const { amount, unit, ingredientWords, ignoredWords } = classifyIngredientWords(zutat);
  const zeilen = [
    ['menge', amount],
    ['einheit', unit],
    ['zutat', ingredientWords.join(' ')],
    ['ignoriert', ignoredWords.join(' ')],
  ];
  return (
    <dl className="zuordnung-erkennung">
      {zeilen.map(([schluessel, wert]) => (
        <div key={schluessel} className="zuordnung-erkennung-zeile">
          <dt>{t(schluessel)}</dt>
          <dd>{wert || '—'}</dd>
        </div>
      ))}
    </dl>
  );
}

/**
 * „ingredientID prüfen“: Zutaten, die keine eindeutige Nährwert-Referenz haben. Rezeptansicht und Küchenbetrieb zeigen
 * denselben Dialog; Zustand und Speichern stehen in useIngredientIDMatching (Tech-Check A17).
 *
 * @param {object} props.dialog - `ingredientMatchDialog` aus dem Hook
 * @param {function(string): React.ReactNode} [props.zeigeZutat] - eigene Darstellung der Zutatenzeile
 */
function ZutatenZuordnungDialog({
  dialog,
  nutritionReferenceRows,
  onAuswahl,
  onLernen,
  onSchliessen,
  onBestaetigen,
  zeigeZutat = (zutat) => <span>{zutat}</span>,
}) {
  const t = useTexte(naehrwerteTexte);
  const tAllgemein = useTexte(allgemeineTexte);
  const [offen, setOffen] = useState(null);
  useModalScrollLock(true);

  return (
    <div className="zuordnung-overlay" onClick={onSchliessen}>
      <div
        className="zuordnung-dialog"
        role="dialog"
        aria-modal="true"
        aria-label={t('zuordnung')}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="zuordnung-kopf">
          <h2 className="zuordnung-titel">{t('zuordnungPruefen')}</h2>
          <RowIconButton label={t('zuordnungSchliessen')} onClick={onSchliessen}>
            <CloseThinIcon />
          </RowIconButton>
        </div>
        <p className="zuordnung-hinweis">{t('zuordnungHinweis')}</p>
        {dialog.fehler && (
          <p className="zuordnung-fehler" role="alert">{t(dialog.fehler.schluessel, dialog.fehler.werte)}</p>
        )}
        <ul className="zuordnung-liste">
          {dialog.unresolved.map((eintrag) => (
            <li key={eintrag.index}>
              <span className="zuordnung-zutat">
                {zeigeZutat(eintrag.ingredient)}
                <button
                  type="button"
                  className="zuordnung-details"
                  aria-label={t('erkennungDetails', { zutat: eintrag.ingredient })}
                  aria-expanded={offen === eintrag.index}
                  onClick={() => setOffen(offen === eintrag.index ? null : eintrag.index)}
                >
                  ⓘ
                </button>
              </span>
              {offen === eintrag.index && <Erkennung zutat={eintrag.ingredient} />}
              <IngredientIDSelect
                entry={eintrag}
                value={dialog.selections?.[eintrag.index]}
                onChange={onAuswahl}
                nutritionReferenceRows={nutritionReferenceRows}
                learnSynonymChecked={dialog.learnSynonyms?.[eintrag.index]}
                onLearnSynonymChange={onLernen}
              />
            </li>
          ))}
        </ul>
        <div className="zuordnung-aktionen">
          <Button variant="secondary" onClick={onSchliessen}>{tAllgemein('abbrechen')}</Button>
          <Button variant="primary" onClick={onBestaetigen}>{t('uebernehmenBerechnen')}</Button>
        </div>
      </div>
    </div>
  );
}

export default ZutatenZuordnungDialog;
