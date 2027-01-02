import React from 'react';
import FuerDichAttributionText from '../FuerDichAttributionText';
import { istUebung, meldeUebung } from '../einfuehrung/uebung';
import KnopfSymbol from '../icons/KnopfSymbol';
import { useRezeptTitel, useTexte } from '../../contexts/SpracheContext';
import tagesmenuTexte from '../../i18n/texte/tagesmenu';
import { rezeptBilderGeordnet } from '../../utils/rezeptBilder';

/** Klappt schon beim Klick auf; wo es showPicker nicht gibt, öffnet der Browser die Auswahl von selbst */
const klappeAuf = (e) => {
  e.stopPropagation();
  try { e.target.showPicker(); } catch { /* siehe oben */ }
};

/**
 * Die Auswahl liegt unsichtbar über dem Symbol: So öffnet sich das Menü des Systems.
 *
 * In der Einführung des Tagesmenüs ist die Antwort eine Übung (einfuehrung/tagesmenue.js, einfuehrung/uebung.js): Die Auswahl geht
 * auf wie immer, gespeichert wird nichts, die Kachel bleibt stehen.
 */
function Menue({ punkte, icon, onWahl }) {
  const t = useTexte(tagesmenuTexte);
  return (
    <div className="tagesmenu-kachel-menu-wrapper" onPointerDown={(e) => e.stopPropagation()}>
      <span className="tagesmenu-kachel-context-icon" aria-hidden="true">
        <KnopfSymbol icon={icon} className="tagesmenu-kachel-context-trigger-img" draggable="false" />
      </span>
      <select
        className="tagesmenu-kachel-context-select"
        aria-label={t('kachelMenueOeffnen')}
        value=""
        onClick={klappeAuf}
        onChange={(e) => {
          if (istUebung(e.target)) meldeUebung(e.target, e.target.value);
          else onWahl(punkte.find(({ id }) => id === e.target.value));
        }}
      >
        <option value="" disabled>{t('menuePrompt')}</option>
        {punkte.map(({ id, text }) => <option key={id} value={id}>{t(text)}</option>)}
      </select>
    </div>
  );
}

/**
 * Kachel eines Rezepts im Kochatelier, mit dem Menü „Erzähl, wie war es?“.
 *
 * @param {object} props.recipe
 * @param {object} props.liste - in der das Rezept liegt
 * @param {string|null} [props.archivHinweis] - liegt für die ganze Liste im Archiv: Marke auf dem Bild, das hier erklärt sie
 * @param {Array<object>|null} [props.gefolgte] - wer dahintersteht („Für dich entdeckt“)
 * @param {object} props.anzeige - siehe Tagesmenu.js
 */
export default function Kachel({ recipe, liste, archivHinweis, gefolgte, anzeige }) {
  const t = useTexte(tagesmenuTexte);
  const titel = useRezeptTitel()(recipe);
  const bild = rezeptBilderGeordnet(recipe, anzeige.kategorieBilder)[0];
  const punkte = anzeige.menuePunkte(recipe, liste);
  const autor = anzeige.autorName(recipe.authorId);
  const oeffne = () => anzeige.oeffne(recipe, liste.id);

  return (
    <div
      role="button"
      tabIndex={0}
      className="tagesmenu-results-tile"
      onClick={oeffne}
      onKeyDown={(e) => {
        // Nur auf der Kachel selbst: Im Menü darin öffnen dieselben Tasten das Menü
        if (e.target !== e.currentTarget || (e.key !== 'Enter' && e.key !== ' ')) return;
        e.preventDefault();
        oeffne();
      }}
    >
      {punkte.length > 0 && (
        <Menue punkte={punkte} icon={anzeige.menueSymbol(bild)} onWahl={(punkt) => anzeige.waehle(punkt, recipe, liste)} />
      )}
      {archivHinweis && <div className="tagesmenu-permanent-archive-badge" title={archivHinweis}>{t('archiv')}</div>}
      <div className="tagesmenu-results-tile-image">
        {bild ? <img src={bild.url} alt={titel} /> : <span></span>}
      </div>
      <p className="tagesmenu-results-tile-name">{titel}</p>
      {autor && <p className="tagesmenu-results-tile-author">{autor}</p>}
      {gefolgte && (
        <p className="tagesmenu-results-tile-author">
          <FuerDichAttributionText entries={gefolgte} nameOf={anzeige.autorName} />
        </p>
      )}
    </div>
  );
}
