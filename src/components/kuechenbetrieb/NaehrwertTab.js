import { useEffect, useMemo, useState } from 'react';
import useButtonIcons from '../../hooks/useButtonIcons';
import { hasNotIncludedNutritionIngredients, hasProblematicCompletedNutritionCalculation } from '../../utils/kuechenbetriebTabs';
import { normalizeNutritionEmptyIcon } from '../../utils/nutritionIconUtils';
import { getSetting } from '../../utils/settingsFirestore';
import Button from '../Button';
import NutritionModal from '../NutritionModal';
import RezeptTabelle from './RezeptTabelle';
import useZuordnung from './useZuordnung';

const MINUTE_MS = 60_000;

/** Uhrzeit, seit der gerechnet wird, und wie lange das her ist; rückt alle 30 Sekunden vor */
function useGestartet() {
  const [jetzt, setJetzt] = useState(() => Date.now());
  useEffect(() => {
    const id = setInterval(() => setJetzt(Date.now()), MINUTE_MS / 2);
    return () => clearInterval(id);
  }, []);

  return ({ naehrwerte: { calcPendingAt } }) => {
    if (!calcPendingAt) return null;
    const uhrzeit = new Date(calcPendingAt).toLocaleTimeString('de-DE', { hour: '2-digit', minute: '2-digit' });
    const minuten = Math.floor((jetzt - calcPendingAt) / MINUTE_MS);
    if (minuten < 1) return `${uhrzeit} Uhr (< 1 min)`;
    if (minuten < 60) return `${uhrzeit} Uhr (${minuten} min)`;
    return `${uhrzeit} Uhr (${Math.floor(minuten / 60)} h ${minuten % 60} min)`;
  };
}

const berechnetAm = ({ naehrwerte }) => naehrwerte.calcCompletedAt ?? naehrwerte.calcPendingAt ?? 0;
const berechnetAmText = (rezept) => (berechnetAm(rezept) ? new Date(berechnetAm(rezept)).toLocaleString('de-DE') : null);
const nachNeuesten = (a, b) => berechnetAm(b) - berechnetAm(a) || String(a.title || a.id).localeCompare(String(b.title || b.id), 'de-DE');

function NichtEinkalkuliert() {
  const text = 'Enthält nicht einkalkulierte Zutaten';
  return <span className="app-calls-warning-icon" title={text} role="img" aria-label={text}>!</span>;
}

/** Küchenbetrieb › Nährwertberechnungen: laufende abbrechen, abgeschlossene prüfen. */
export default function NaehrwertTab({ currentUser, recipes, onUpdateRecipe, onSelectRecipe }) {
  const { icon } = useButtonIcons();
  const gestartet = useGestartet();
  const [nurMitFehlern, setNurMitFehlern] = useState(true);
  const [brichtAb, setBrichtAb] = useState(null);
  const [offenesRezeptId, setOffenesRezeptId] = useState(null);
  const [neuRechnen, setNeuRechnen] = useState(0);
  const [portionUnits, setPortionUnits] = useState([]);
  const offenesRezept = recipes.find((rezept) => rezept.id === offenesRezeptId) || null;
  const { referenzen, ladeReferenzenNeu, ordneZu, dialog } = useZuordnung({
    recipe: offenesRezept,
    currentUser,
    onUpdateRecipe,
    // Gerechnet wird im Nährwert-Dialog, sobald er neu angestoßen ist
    onZugeordnet: () => setNeuRechnen((bisher) => bisher + 1),
  });

  useEffect(() => {
    getSetting('portionUnits').then((einheiten) => setPortionUnits(einheiten || []));
  }, []);

  const { laufend, fertig, mitFehlern } = useMemo(() => {
    const mitNaehrwerten = recipes.filter((rezept) => rezept.naehrwerte);
    const abgeschlossen = mitNaehrwerten.filter((rezept) => rezept.naehrwerte.calcPending !== true).sort(nachNeuesten);
    return {
      laufend: mitNaehrwerten.filter((rezept) => rezept.naehrwerte.calcPending === true),
      fertig: abgeschlossen,
      mitFehlern: abgeschlossen.filter((rezept) => hasProblematicCompletedNutritionCalculation(rezept, referenzen)),
    };
  }, [recipes, referenzen]);
  const angezeigt = nurMitFehlern ? mitFehlern : fertig;

  const brichAb = async ({ id, naehrwerte }) => {
    if (!onUpdateRecipe) return;
    setBrichtAb(id);
    try {
      await onUpdateRecipe(id, {
        naehrwerte: { ...naehrwerte, calcPending: false, calcCompletedAt: Date.now(), calcError: 'Berechnung abgebrochen' },
      });
    } catch (error) {
      console.error('Error aborting calculation:', error);
    } finally {
      setBrichtAb(null);
    }
  };

  return (
    <>
      <p className="app-calls-info-text">
        Übersicht aktiver und abgeschlossener Nährwertberechnungen. Laufende Berechnungen können abgebrochen werden, abgeschlossene Berechnungen lassen sich direkt öffnen.
      </p>
      <RezeptTabelle
        rezepte={laufend}
        leer="Keine aktiven Berechnungen vorhanden."
        gesamt={laufend.length === 1 ? 'aktive Berechnung' : 'aktive Berechnungen'}
        onOeffne={onSelectRecipe}
        zeitpunkt={{ titel: 'Gestartet', zeige: gestartet }}
        aktion={(rezept) => (
          <Button onClick={() => brichAb(rezept)} loading={brichtAb === rezept.id} title="Berechnung abbrechen">
            {brichtAb === rezept.id ? 'Wird abgebrochen…' : 'Abbrechen'}
          </Button>
        )}
      />
      <div className="app-calls-filter-row">
        <label className="app-calls-filter-label">
          <input
            type="checkbox"
            checked={nurMitFehlern}
            onChange={(e) => setNurMitFehlern(e.target.checked)}
            className="app-calls-filter-checkbox"
          />
          Fehlerfreie Nährwertberechnungen verbergen
        </label>
      </div>
      <h3>Abgeschlossene Berechnungen</h3>
      <RezeptTabelle
        rezepte={angezeigt}
        leer="Keine abgeschlossenen Berechnungen vorhanden."
        gesamt={angezeigt.length === fertig.length
          ? (fertig.length === 1 ? 'abgeschlossene Berechnung' : 'abgeschlossene Berechnungen')
          : `von ${fertig.length} abgeschlossenen Berechnungen (gefiltert)`}
        onOeffne={onSelectRecipe}
        zeitpunkt={{ titel: 'Abgeschlossen', zeige: berechnetAmText }}
        aktion={(rezept) => (
          <>
            {hasNotIncludedNutritionIngredients(rezept) && <NichtEinkalkuliert />}
            <Button onClick={() => setOffenesRezeptId(rezept.id)} title="Nährwertedialog öffnen">Öffnen</Button>
          </>
        )}
      />
      {offenesRezept && (
        <NutritionModal
          recipe={offenesRezept}
          allRecipes={recipes}
          onOpenLinkedRecipe={setOffenesRezeptId}
          currentUser={currentUser}
          onClose={() => setOffenesRezeptId(null)}
          onSave={(naehrwerte) => onUpdateRecipe?.(offenesRezept.id, { naehrwerte })}
          onEnsureIngredientIDs={ordneZu}
          nutritionReferenceRows={referenzen}
          onReloadNutritionReferences={ladeReferenzenNeu}
          retryAutoCalculateToken={neuRechnen}
          autoCalcIcon={normalizeNutritionEmptyIcon(icon('nutritionEmpty'))}
          manualSaveIcon={icon('saveRecipe')}
          portionUnits={portionUnits}
        />
      )}
      {dialog}
    </>
  );
}
