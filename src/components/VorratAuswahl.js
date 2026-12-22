import React, { useState } from 'react';
import Button from './Button';
import { GRUNDZUTATEN } from '../utils/vorrat';
import { useTexte } from '../contexts/SpracheContext';
import vorratTexte from '../i18n/texte/vorrat';
import allgemeinTexte from '../i18n/texte/allgemein';
import './VorratFach.css';

/**
 * „Was hast du immer da?“ unten in der Einkaufsliste (Vorhaben docs/vorhaben/vorrat.md): beim ersten Öffnen mit
 * allen Grundzutaten vorausgewählt, später über „Auswahl ändern“ mit dem gespeicherten Stand.
 *
 * @param {Object} props
 * @param {string[]|null} props.vorrat - gespeicherte Auswahl, null beim ersten Mal
 * @param {(zutaten: string[]) => void} props.onUebernehmen
 * @param {() => void} props.onAbbrechen - „Nicht jetzt“ bzw. „Abbrechen“
 */
function VorratAuswahl({ vorrat, onUebernehmen, onAbbrechen }) {
  const t = useTexte(vorratTexte);
  const tAllgemein = useTexte(allgemeinTexte);
  // Zutaten außerhalb der Grundzutaten bleiben in der Auswahl, auch wenn es hier keinen Chip dafür gibt
  const [wahl, setWahl] = useState(() => (vorrat && vorrat.length > 0 ? vorrat : GRUNDZUTATEN));

  const wechsle = (id) => setWahl((vorher) => (
    vorher.includes(id) ? vorher.filter((x) => x !== id) : [...vorher, id]
  ));

  return (
    <section className="vorrat-fach vorrat-auswahl" aria-labelledby="vorrat-auswahl-titel">
      <h3 id="vorrat-auswahl-titel" className="vorrat-auswahl-titel">{t('frage')}</h3>
      <p className="vorrat-auswahl-erklaerung">{t('erklaerung')}</p>
      <div className="vorrat-auswahl-chips">
        {GRUNDZUTATEN.map((id) => (
          <button
            key={id}
            type="button"
            className="vorrat-chip vorrat-chip--wahl"
            aria-pressed={wahl.includes(id)}
            onClick={() => wechsle(id)}
          >
            {t(`zutat_${id}`)}
          </button>
        ))}
      </div>
      <div className="vorrat-auswahl-aktionen">
        <Button variant="ghost" onClick={onAbbrechen}>{vorrat ? tAllgemein('abbrechen') : t('nichtJetzt')}</Button>
        <Button variant="primary" className="vorrat-auswahl-uebernehmen" onClick={() => onUebernehmen(wahl)}>
          {wahl.length > 0 ? t('uebernehmenAnzahl', { anzahl: wahl.length }) : t('uebernehmen')}
        </Button>
      </div>
    </section>
  );
}

export default VorratAuswahl;
