import { useEffect, useRef, useState } from 'react';
import useButtonIcons from '../../hooks/useButtonIcons';
import { discardProposals, releaseProposal } from '../../utils/cuisineListOps';
import {
  discardCuisineProposal, getCuisineProposals, releaseCuisineProposal, updateCuisineProposal,
} from '../../utils/cuisineProposalsFirestore';
import Button from '../Button';
import LoeschZeile from '../LoeschZeile';

const schluessel = ({ name }) => `cuisine-proposal:${(name || '').trim().toLowerCase()}`;
/** Unter diesen Namen stehen die Vorschläge in Listen und Rezepten; ein später geänderter Name gilt erst mit der Freigabe. */
const eingetrageneNamen = (vorschlaege) => [...new Set(vorschlaege.map(({ originalName, name }) => originalName || name))];
const grund = (fehler) => (fehler?.code === 'permission-denied'
  ? 'Keine Berechtigung (Firestore-Regeln).'
  : (fehler?.message || 'Unbekannter Fehler.'));

function Bearbeiten({ vorschlag, gruppen, onSpeichern, onAbbrechen }) {
  const [name, setName] = useState(vorschlag.name);
  const [groupName, setGroupName] = useState(vorschlag.groupName || '');
  const speichere = () => name.trim() && onSpeichern({ name: name.trim(), groupName: groupName || null });
  return (
    <div className="cuisine-proposal-main">
      <input
        type="text"
        className="cuisine-proposal-edit-input"
        value={name}
        onChange={(e) => setName(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === 'Enter') speichere();
          if (e.key === 'Escape') onAbbrechen();
        }}
        aria-label="Kulinariktyp Name bearbeiten"
        autoFocus
      />
      <select
        className="cuisine-proposal-group-select"
        value={groupName}
        onChange={(e) => setGroupName(e.target.value)}
        aria-label="Kulinarikgruppe bearbeiten"
      >
        <option value="">Keine Gruppe</option>
        {gruppen.map((gruppe) => <option key={gruppe.name} value={gruppe.name}>{gruppe.name}</option>)}
      </select>
      {/* Abbrechen links, Speichern rechts (Button-System) */}
      <div className="cuisine-proposal-actions">
        <Button onClick={onAbbrechen}>Abbrechen</Button>
        <Button variant="primary" onClick={speichere} disabled={!name.trim()}>Speichern</Button>
      </div>
    </div>
  );
}

function Anzeige({ vorschlag, wirdFreigegeben, onBearbeiten, onFreigeben }) {
  const ausRezept = vorschlag.source === 'recipe_form';
  return (
    <div className="cuisine-proposal-main">
      <div className="cuisine-proposal-info">
        <span className="cuisine-proposal-name">{vorschlag.name}</span>
        <span className="cuisine-proposal-group">
          {vorschlag.groupName || <span className="cuisine-proposal-no-group">Keine Gruppe</span>}
        </span>
        <span className={`cuisine-proposal-source-badge cuisine-proposal-source-${ausRezept ? 'recipe' : 'manual'}`}>
          {ausRezept ? 'Rezept-Formular' : 'Manuell'}
        </span>
      </div>
      <div className="cuisine-proposal-actions">
        <Button onClick={onBearbeiten} title="Kulinariktyp bearbeiten">Bearbeiten</Button>
        <Button onClick={onFreigeben} loading={wirdFreigegeben} title="Kulinariktyp freigeben">
          {wirdFreigegeben ? 'Wird freigegeben…' : 'Freigeben'}
        </Button>
      </div>
    </div>
  );
}

/**
 * Abschnitt „Offene Vorschläge“: Kulinariktypen, die jemand beim Anlegen eines Rezepts neu eingetragen hat. In den
 * Listen und im Rezept stehen sie schon (RecipeForm); freigeben bestätigt sie, verwerfen nimmt sie wieder heraus.
 *
 * @param {Object} props.listen - aus useKulinarikListen
 * @param {Object} props.geloescht - aus useUndoableDelete; die Snackbar zeigt der Reiter
 */
export default function KulinarikVorschlaege({ listen, geloescht }) {
  const { icon } = useButtonIcons();
  const [vorschlaege, setVorschlaege] = useState([]);
  const [bearbeitet, setBearbeitet] = useState(null);
  const [wirdFreigegeben, setWirdFreigegeben] = useState(null);
  const [fehler, setFehler] = useState('');
  const geladenRef = useRef(false);

  const lade = () => getCuisineProposals().then(setVorschlaege);
  useEffect(() => {
    if (geladenRef.current) return;
    geladenRef.current = true;
    lade();
  }, []);

  const sichtbar = vorschlaege.filter((vorschlag) => !geloescht.pendingKeys.has(schluessel(vorschlag)));
  // Doppelte Dokumente mit demselben Namen gehen zusammen: Sonst bliebe ein freigegebener oder verworfener Typ stehen
  const mitGleichemNamen = (vorschlag) => vorschlaege.filter((anderer) => schluessel(anderer) === schluessel(vorschlag));
  const nimmHeraus = (ids) => setVorschlaege((bisher) => bisher.filter(({ id }) => !ids.includes(id)));

  const speichereAenderung = async (id, aenderung) => {
    try {
      await updateCuisineProposal(id, aenderung);
      setVorschlaege((bisher) => bisher.map((vorschlag) => (vorschlag.id === id ? { ...vorschlag, ...aenderung } : vorschlag)));
      setBearbeitet(null);
    } catch (error) {
      console.error('Error updating cuisine proposal:', error);
      setFehler(`Die Änderung konnte nicht gespeichert werden: ${grund(error)}`);
    }
  };

  // Der Vorschlag kommt zuletzt dran: Scheitert vorher etwas, steht er noch da und lässt sich noch einmal freigeben
  const gibFrei = async (vorschlag) => {
    setWirdFreigegeben(vorschlag.id);
    setFehler('');
    const { name } = vorschlag;
    const gemeinsam = mitGleichemNamen(vorschlag);
    const alteNamen = eingetrageneNamen(gemeinsam).filter((alt) => alt !== name);
    try {
      await listen.aendere(
        (stand) => gemeinsam.reduce((bisher, { originalName }) => releaseProposal(bisher, { ...vorschlag, originalName }), stand),
        alteNamen.map((von) => ({ von, nach: name })),
      );
      for (const { id } of gemeinsam) {
        await releaseCuisineProposal(id);
        nimmHeraus([id]);
      }
    } catch (error) {
      console.error('Error releasing cuisine proposal:', error);
      setFehler(`„${name}“ konnte nicht freigegeben werden: ${grund(error)}`);
    }
    setWirdFreigegeben(null);
  };

  // Die Zeile verschwindet sofort; der Typ in Listen und Rezepten und das Dokument gehen erst, wenn „Rückgängig“ abgelaufen ist
  const verwirf = (vorschlag) => {
    setFehler('');
    if (bearbeitet === vorschlag.id) setBearbeitet(null);
    geloescht.scheduleDelete({
      key: schluessel(vorschlag),
      message: `„${vorschlag.name}“ verworfen`,
      onUndo: () => {},
      onConfirm: async () => {
        const gemeinsam = mitGleichemNamen(vorschlag);
        const namen = eingetrageneNamen(gemeinsam);
        nimmHeraus(gemeinsam.map(({ id }) => id));
        try {
          await listen.aendere((stand) => discardProposals(stand, namen), namen.map((von) => ({ von, nach: null })));
          for (const { id } of gemeinsam) await discardCuisineProposal(id);
        } catch (error) {
          console.error('Error discarding cuisine proposal:', error);
          setFehler(`„${vorschlag.name}“ konnte nicht verworfen werden: ${grund(error)}`);
          lade();
        }
      },
    });
  };

  return (
    <div className="settings-section">
      <h3>Offene Vorschläge</h3>
      <p className="app-calls-info-text">
        Hier können neue Kulinariktypen bestehenden Kulinarikgruppen zugeordnet, bearbeitet, freigegeben oder verworfen werden.
        Freigegebene Kulinariktypen werden in der Hauptliste ergänzt und erscheinen nicht mehr hier;
        verworfene werden auch aus der Hauptliste und den Rezepten entfernt.
      </p>
      {fehler && <div className="cuisine-proposal-error" role="alert">{fehler}</div>}
      {sichtbar.length === 0 ? (
        <div className="app-calls-empty">Keine offenen Kulinariktypen vorhanden.</div>
      ) : (
        <div className="cuisine-proposal-list">
          {sichtbar.map((vorschlag) => (
            <LoeschZeile
              key={vorschlag.id}
              name={vorschlag.name}
              onRemove={() => verwirf(vorschlag)}
              className="cuisine-proposal-row"
              inhaltClassName="cuisine-proposal-row-content"
              swipeIcon={icon('swipeDelete')}
              gesperrt={bearbeitet === vorschlag.id}
            >
              {bearbeitet === vorschlag.id ? (
                <Bearbeiten
                  vorschlag={vorschlag}
                  gruppen={listen.stand?.groups || []}
                  onSpeichern={(aenderung) => speichereAenderung(vorschlag.id, aenderung)}
                  onAbbrechen={() => setBearbeitet(null)}
                />
              ) : (
                <Anzeige
                  vorschlag={vorschlag}
                  wirdFreigegeben={wirdFreigegeben === vorschlag.id}
                  onBearbeiten={() => setBearbeitet(vorschlag.id)}
                  onFreigeben={() => gibFrei(vorschlag)}
                />
              )}
            </LoeschZeile>
          ))}
        </div>
      )}
      <div className="app-calls-stats">
        Gesamt: <strong>{sichtbar.length}</strong> {sichtbar.length === 1 ? 'offener Kulinariktyp' : 'offene Kulinariktypen'}
      </div>
    </div>
  );
}
