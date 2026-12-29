import { useState } from 'react';
import { arrayMove } from '@dnd-kit/sortable';
import useSwipeToDelete from '../../hooks/useSwipeToDelete';
import holeEintragZurueck from '../../utils/holeEintragZurueck';
import Button from '../Button';
import DeleteRowButton from '../DeleteRowButton';
import TrashIcon from '../icons/TrashIcon';
import ZiehListe, { useZiehZeile } from '../ZiehListe';

// Gespeichert werden die Einheiten weiter in vier Listen: Maßeinheiten als Texte, die übrigen als { id, singular, plural }.
// Nur diese Tabelle führt sie zusammen und nennt die Liste in der Spalte „Art“.
const ARTEN = [
  { art: 'unit', liste: 'units', label: 'Maßeinheit' },
  { art: 'portion', liste: 'portionUnits', label: 'Portionseinheit' },
  { art: 'package', liste: 'packageUnits', label: 'Gebindeeinheit' },
  { art: 'drink', liste: 'drinkUnits', label: 'Getränkeeinheit' },
];
const listeZu = (art) => ARTEN.find((eintrag) => eintrag.art === art).liste;
const idAus = (singular) => singular.toLowerCase().replace(/\s+/g, '-');
const LEER = { art: 'unit', singular: '', plural: '' };

/** Alle Einheiten als Zeilen; `index` ist die Stelle in der eigenen Liste */
const zeilenAus = (werte) => ARTEN.flatMap(({ art, liste }) => werte[liste].map((eintrag, index) => (
  art === 'unit'
    ? { key: `unit:${index}`, art, index, eintrag, singular: eintrag, plural: '' }
    : { key: `${art}:${eintrag.id}`, art, index, eintrag, singular: eintrag.singular, plural: eintrag.plural }
)));

function ArtAuswahl({ art, onAendere, label }) {
  return (
    <select className="ut-cell-select" value={art} onChange={(e) => onAendere(e.target.value)} aria-label={label}>
      {ARTEN.map((eintrag) => <option key={eintrag.art} value={eintrag.art}>{eintrag.label}</option>)}
    </select>
  );
}

function EinheitZeile({ zeile, loeschenSichtbar, onLoeschenSichtbar, onText, onArt, onLoeschen }) {
  const { griff, isDragging, ref, style } = useZiehZeile(zeile.key);
  const { offset, isDeleteVisible, reset, handlers } = useSwipeToDelete({
    isDeleteVisible: loeschenSichtbar,
    onDeleteVisibleChange: onLoeschenSichtbar,
  });
  const name = zeile.singular || 'Einheit';
  return (
    <div ref={ref} style={style} className={`ut-row${isDragging ? ' ut-dragging' : ''}${offset < 0 ? ' ut-swipe-active' : ''}`}>
      <div className="swipe-delete-background" aria-hidden={!isDeleteVisible}>
        {isDeleteVisible && (
          <button
            type="button"
            className="swipe-delete-action"
            onClick={() => {
              onLoeschen(zeile);
              reset();
            }}
            aria-label={`${name} entfernen`}
          >
            <span className="swipe-delete-icon-text"><TrashIcon /></span>
          </button>
        )}
      </div>
      <div
        className="ut-row-content delete-row-hover-target"
        style={{ transform: `translateX(${offset}px)`, transition: isDragging ? style.transition : 'transform 0.15s ease' }}
        {...handlers}
      >
        <button type="button" className="ut-drag-handle" {...griff} aria-label={`${name} verschieben`}>⠿</button>
        <input
          type="text"
          className="ut-cell-input"
          value={zeile.singular}
          onChange={(e) => onText(zeile, 'singular', e.target.value)}
          aria-label={`Name (Singular) – ${name}`}
        />
        <input
          type="text"
          className="ut-cell-input"
          value={zeile.plural}
          onChange={(e) => onText(zeile, 'plural', e.target.value)}
          disabled={zeile.art === 'unit'}
          placeholder={zeile.art === 'unit' ? '–' : ''}
          aria-label={`Name (Plural) – ${name}`}
        />
        <ArtAuswahl art={zeile.art} onAendere={(art) => onArt(zeile, art)} label={`Art – ${name}`} />
        <DeleteRowButton itemName={name} onClick={() => onLoeschen(zeile)} className="ut-row-delete-btn" />
      </div>
    </div>
  );
}

function NeueEinheit({ onNeu }) {
  const [neu, setNeu] = useState(LEER);
  const setze = (feld) => (e) => setNeu({ ...neu, [feld]: e.target.value });
  const fuegeHinzu = () => {
    if (onNeu({ art: neu.art, singular: neu.singular.trim(), plural: neu.plural.trim() })) setNeu({ ...LEER, art: neu.art });
  };
  const beiEnter = (e) => e.key === 'Enter' && fuegeHinzu();
  const ohnePlural = neu.art === 'unit';
  return (
    <div className="ut-new-row">
      <input
        type="text"
        className="ut-cell-input"
        value={neu.singular}
        onChange={setze('singular')}
        onKeyDown={beiEnter}
        placeholder="Singular (z.B. Flasche)"
        aria-label="Neue Einheit – Singular"
      />
      <input
        type="text"
        className="ut-cell-input"
        value={neu.plural}
        onChange={setze('plural')}
        onKeyDown={beiEnter}
        placeholder={ohnePlural ? '– (nicht benötigt)' : 'Plural (z.B. Flaschen)'}
        disabled={ohnePlural}
        aria-label="Neue Einheit – Plural"
      />
      <ArtAuswahl art={neu.art} onAendere={(art) => setNeu({ ...neu, art })} label="Neue Einheit – Art" />
      <Button onClick={fuegeHinzu}>Hinzufügen</Button>
    </div>
  );
}

/**
 * Abschnitt „Einheiten“: Maß-, Portions-, Gebinde- und Getränkeeinheiten in einer Tabelle.
 * @param {Function} props.meldeGeloescht - notifyDeleted aus useUndoableDelete
 */
export default function EinheitenTabelle({ werte, setWerte, meldeGeloescht }) {
  const [loeschZeile, setLoeschZeile] = useState(null);
  const zeilen = zeilenAus(werte);
  const aendere = (liste, aendereListe) => setWerte((bisher) => ({ ...bisher, [liste]: aendereListe(bisher[liste]) }));

  // Eintrag für die Liste dieser Art oder null, wenn etwas fehlt oder es ihn dort schon gibt
  const eintragFuer = ({ art, singular, plural }) => {
    if (!singular) return null;
    if (art === 'unit') return werte.units.includes(singular) ? null : singular;
    const id = idAus(singular);
    return !plural || werte[listeZu(art)].some((einheit) => einheit.id === id) ? null : { id, singular, plural };
  };

  const fuegeHinzu = (neu) => {
    const eintrag = eintragFuer(neu);
    if (eintrag) aendere(listeZu(neu.art), (liste) => [...liste, eintrag]);
    return Boolean(eintrag);
  };
  const setzeText = ({ art, index }, feld, text) => aendere(
    listeZu(art),
    (liste) => liste.with(index, art === 'unit' ? text : { ...liste[index], [feld]: text }),
  );
  const setzeArt = (zeile, art) => {
    const eintrag = art !== zeile.art && eintragFuer({ art, singular: zeile.singular, plural: zeile.plural || zeile.singular });
    if (!eintrag) return;
    aendere(listeZu(zeile.art), (liste) => liste.toSpliced(zeile.index, 1));
    aendere(listeZu(art), (liste) => [...liste, eintrag]);
  };
  const loesche = ({ key, art, index, eintrag, singular }) => {
    aendere(listeZu(art), (liste) => liste.toSpliced(index, 1));
    meldeGeloescht({
      id: key,
      name: singular || 'Einheit',
      undo: () => aendere(listeZu(art), (liste) => holeEintragZurueck(liste, eintrag, index)),
    });
  };
  // Nur innerhalb einer Art: Es bleiben vier getrennte Listen, die Art wechselt man in ihrer Spalte
  const verschiebe = (gezogen, ziel) => {
    const [von, nach] = [gezogen, ziel].map((key) => zeilen.find((zeile) => zeile.key === key));
    if (von.art === nach.art) aendere(listeZu(von.art), (liste) => arrayMove(liste, von.index, nach.index));
  };

  return (
    <div className="settings-section">
      <h3>Einheiten</h3>
      <p className="section-description">
        Maßeinheiten, Portionseinheiten, Gebindeeinheiten und Getränkeeinheiten in einer Tabelle.
        Die Spalte „Art“ legt fest, wofür eine Einheit zur Auswahl steht; eine bestehende Zeile lässt sich
        dort jederzeit einem anderen Typ zuordnen.
      </p>
      <div className="ut-card">
        <div className="ut-header-row">
          <span className="ut-header-handle" aria-hidden="true" />
          <span>Name (Singular)</span>
          <span>Name (Plural)</span>
          <span>Art</span>
          <span className="ut-header-spacer" aria-hidden="true" />
        </div>
        <ZiehListe ids={zeilen.map(({ key }) => key)} onVerschiebe={verschiebe}>
          {zeilen.map((zeile) => (
            <EinheitZeile
              key={zeile.key}
              zeile={zeile}
              loeschenSichtbar={loeschZeile === zeile.key}
              onLoeschenSichtbar={(sichtbar) => setLoeschZeile(sichtbar ? zeile.key : null)}
              onText={setzeText}
              onArt={setzeArt}
              onLoeschen={loesche}
            />
          ))}
        </ZiehListe>
        <NeueEinheit onNeu={fuegeHinzu} />
      </div>
    </div>
  );
}
