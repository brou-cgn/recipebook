import './EinfuehrungTexte.css';
import SEITEN, { alleSchritte } from '../einfuehrung/seiten';
import bereicheTexte from '../../i18n/texte/bereiche';
import einfuehrungTexte from '../../i18n/texte/einfuehrung';
import { EINFUEHRUNG_SATZ_MAX } from '../../utils/einfuehrungSaetze';

const SPRACHEN = [['de', 'Deutsch'], ['en', 'Englisch'], ['fr', 'Französisch']];

const istGeaendert = (texte, schritt) => SPRACHEN.some(([sprache]) => (texte[schritt.text]?.[sprache] || '').trim());

/**
 * Die Sätze der Einführungen einrichten (Wunsch des Eigentümers vom 31.12.2026, .claude/skills/onboarding-videos/regeln.md, R6): je
 * Seite die Schritte aller ihrer Folgen, je Schritt ein Feld je Sprache der App. Im leeren Feld steht grau der Satz, den die App
 * mitbringt; er gilt, bis jemand einen eigenen einträgt. Welche Seiten und Schritte es gibt, kommt aus
 * components/einfuehrung/seiten.js: Eine neue Einführung steht hier von selbst, auch die Folge zu einer neuen Funktion (R8).
 *
 * Einrichtbar ist der Satz, nicht die Folge der Schritte oder die hervorgehobene Stelle.
 *
 * @param {object} props
 * @param {Object<string, {de?: string, en?: string, fr?: string}>} props.texte - eigene Sätze je Schritt (utils/einfuehrungSaetze.js)
 * @param {function(object): void} props.onChange - bekommt alle eigenen Sätze; gespeichert wird mit „Einstellungen speichern“
 */
export default function EinfuehrungTexte({ texte, onChange }) {
  const setze = (schritt, sprache, satz) => onChange({ ...texte, [schritt]: { ...texte[schritt], [sprache]: satz } });

  return (
    <div className="einfuehrung-texte">
      <h4>Sätze der Einführungen</h4>
      <p className="section-description">
        Jeder Schritt einer Einführung zeigt einen Satz. Hier änderst du ihn je Sprache. In einem leeren Feld steht grau der Satz, den die
        App mitbringt; er gilt, bis du einen eigenen einträgst. Ein Satz sollte in zwei Zeilen passen (rund 80 Zeichen).
        Steht in der Vorgabe <code>{'{name}'}</code>, setzt die App dort die Beschriftung der hervorgehobenen Stelle ein, etwa
        „Neue Rezepte“; das geht dann auch im eigenen Satz. Welche Stelle ein Schritt hervorhebt, lässt sich hier nicht ändern.
      </p>
      {Object.entries(SEITEN).map(([seite, { bereich }]) => {
        const schritte = alleSchritte(seite);
        const geaendert = schritte.filter((schritt) => istGeaendert(texte, schritt)).length;
        return (
          <details key={seite} className="einfuehrung-texte__seite">
            <summary>
              <span className="einfuehrung-texte__name">{bereicheTexte.de[bereich]}</span>
              <span className="einfuehrung-texte__stand">
                {schritte.length} {schritte.length === 1 ? 'Schritt' : 'Schritte'}{geaendert > 0 && `, ${geaendert} geändert`}
              </span>
            </summary>
            {schritte.map((schritt, nummer) => (
              <fieldset key={schritt.text} className="einfuehrung-texte__schritt">
                <legend>Schritt {nummer + 1}</legend>
                {SPRACHEN.map(([sprache, name]) => {
                  const eigener = texte[schritt.text]?.[sprache] || '';
                  const vorgabe = einfuehrungTexte[sprache][schritt.text];
                  return (
                    <div key={sprache} className="einfuehrung-texte__feld">
                      <label>
                        <span className="einfuehrung-texte__sprache">{name}</span>
                        <textarea
                          rows={2}
                          lang={sprache}
                          maxLength={EINFUEHRUNG_SATZ_MAX}
                          value={eigener}
                          onChange={(e) => setze(schritt.text, sprache, e.target.value)}
                          placeholder={vorgabe}
                        />
                      </label>
                      {/* Im gefüllten Feld steht die Vorgabe nicht mehr: Hier bleibt sichtbar, was der Schritt ohne eigenen Satz sagt */}
                      {eigener.trim() && <p className="einfuehrung-texte__vorgabe">Vorgabe: <span lang={sprache}>{vorgabe}</span></p>}
                    </div>
                  );
                })}
              </fieldset>
            ))}
          </details>
        );
      })}
    </div>
  );
}
