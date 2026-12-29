import React from 'react';
import { useTexte } from '../../contexts/SpracheContext';
import useButtonIcons from '../../hooks/useButtonIcons';
import rezeptformularTexte from '../../i18n/texte/rezeptformular';
import { SpeichernKnopf, SYMBOL } from '../FormularKnoepfe';
import KnopfSymbol from '../icons/KnopfSymbol';
import RecipeVersionDescribe from '../RecipeVersionDescribe';

// Was der Knopf gerade tut (useKiBearbeitung): Die Symbole liegen übereinander und blenden ineinander über, dieselben wie im Rezept
const SYMBOLE = { save: 'saveRecipe', edit: 'editRecipe', describing: 'newVersionDescribing', text: 'newVersionWithText' };
const TEXTE = { edit: 'mitKiBearbeiten', describing: 'kiZurueckZumFormular', text: 'kiEinarbeiten' };

// Darüber steht Speichern in der Kopfzeile, den runden Knopf gibt es nicht (FormularKnoepfe.css)
const hatRundenKnopf = () => window.innerWidth <= 768;

/**
 * Der runde Speichern-Knopf und „Änderungen beschreiben“, das er öffnet, solange am Rezept nichts geändert ist.
 *
 * @param {object} props
 * @param {boolean} props.erlaubt - Bearbeiten mit KI; sonst speichert der Knopf nur
 * @param {object} props.ki - aus useKiBearbeitung
 * @param {string} props.speichern - Beschriftung zum Speichern
 * @param {function(): void} props.onSpeichern
 * @param {boolean} props.gesperrt
 */
export default function KiBearbeitung({ erlaubt, ki, speichern, onSpeichern, gesperrt }) {
  const t = useTexte(rezeptformularTexte);
  const { icon } = useButtonIcons();
  const { zustand, offen } = ki;
  const weiter = () => ki.weiter.current?.();
  const tuWas = { save: onSpeichern, edit: ki.oeffne, describing: weiter, text: weiter };

  return (
    <>
      {offen && (
        <RecipeVersionDescribe
          modus="bearbeiten"
          onApply={ki.arbeiteEin}
          onSkip={ki.schliesse}
          onCancel={ki.schliesse}
          continueRef={ki.weiter}
          onHasTextChange={ki.setBeschrieben}
          hasFab={hatRundenKnopf}
        />
      )}
      <SpeichernKnopf
        className={offen ? ' version-describing' : ''}
        beschriftung={zustand === 'save' ? speichern : t(TEXTE[zustand])}
        onClick={tuWas[zustand]}
        disabled={gesperrt}
        // Der Knopf gehört dann zum Dialog, der davor offen ist (useDialog.js)
        data-zum-dialog={offen || undefined}
      >
        {erlaubt && (
          <span className="save-fab-icons">
            {Object.entries(SYMBOLE).map(([name, key]) => (
              <span key={name} className={`save-fab-icon${name === 'save' ? '' : ' is-ki'}${name === zustand ? ' active' : ''}`} aria-hidden="true">
                <KnopfSymbol icon={icon(key)} {...SYMBOL} />
              </span>
            ))}
          </span>
        )}
      </SpeichernKnopf>
    </>
  );
}
