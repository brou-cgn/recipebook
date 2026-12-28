import { Fragment, useMemo, useState } from 'react';
import { hasMissingIngredientIDs } from '../../utils/ingredientIdMatching';
import { starteNaehrwertLauf } from '../../utils/kuechenbetriebAuftraege';
import { canAssignIngredientIDs } from '../../utils/userManagement';
import Button from '../Button';
import { AuftragsMeldung, useAuftrag } from './Auftrag';
import { ADJEKTIVGRUPPEN, EINHEITENGRUPPEN } from './begriffsgruppen';
import RezeptTabelle from './RezeptTabelle';
import useZuordnung from './useZuordnung';

const ohneSatzzeichen = (wort) => wort.replace(/^[^0-9A-Za-zÄÖÜäöüß]+|[^0-9A-Za-zÄÖÜäöüß-]+$/g, '');

const SEGMENTE = [
  { art: 'ignoriert', gruppe: 'alle', wert: 'ignoredTerms', titel: 'Ignorierte Wörter' },
  ...ADJEKTIVGRUPPEN.map(({ gruppe, titel }) => ({ art: 'adjektive', gruppe, wert: `commonAdjectives:${gruppe}`, titel: `${titel} (Adjektive)` })),
  ...EINHEITENGRUPPEN.map(({ gruppe, titel }) => ({ art: 'einheiten', gruppe, wert: `commonUnits:${gruppe}`, titel: `${titel} (Einheiten)` })),
];

/** Zutatenzeile im Zuordnungsdialog: Jedes Wort lässt sich einer Gruppe der Standardbegriffe zuweisen. */
function ZutatMitSegmenten({ zutat, standardbegriffe }) {
  const { begriffe, fuegeHinzu } = standardbegriffe;
  const geladen = Boolean(begriffe.adjektive && begriffe.ignoriert && begriffe.einheiten);
  const weiseZu = (wort, wert) => {
    const { art, gruppe } = SEGMENTE.find((segment) => segment.wert === wert);
    fuegeHinzu(art, gruppe, wort);
  };
  return zutat.split(/\s+/).filter(Boolean).map((wort, index) => {
    const begriff = ohneSatzzeichen(wort);
    return (
      <Fragment key={`${wort}-${index}`}>
        {index > 0 && ' '}
        <span className="ingredient-word-context-trigger">
          {wort}
          {begriff && (
            <select
              className="ingredient-word-context-select"
              value=""
              disabled={!geladen}
              onChange={(e) => weiseZu(begriff, e.target.value)}
              onClick={(e) => e.stopPropagation()}
              aria-label={`Segment für „${begriff}“`}
            >
              <option value="" disabled>Segment für „{begriff}“…</option>
              {SEGMENTE.map(({ wert, titel }) => <option key={wert} value={wert}>{titel}</option>)}
            </select>
          )}
        </span>
      </Fragment>
    );
  });
}

/** Küchenbetrieb › Fehlende Zutaten-IDs: Rezepte mit Zutaten ohne gültige Nährwert-Referenz. */
export default function FehlendeIdsTab({ currentUser, recipes, onUpdateRecipe, onSelectRecipe, standardbegriffe }) {
  const [ordnetZu, setOrdnetZu] = useState(null);
  const { laeuft, meldung, starte } = useAuftrag();
  const { referenzen, ladeReferenzenNeu, ordneZu, dialog } = useZuordnung({
    currentUser,
    onUpdateRecipe,
    zeigeZutat: (zutat) => <ZutatMitSegmenten zutat={zutat} standardbegriffe={standardbegriffe} />,
  });

  const ohneIds = useMemo(
    () => recipes
      .filter((rezept) => hasMissingIngredientIDs(rezept, referenzen))
      .sort((a, b) => (a.title || a.id || '').localeCompare(b.title || b.id || '', 'de-DE')),
    [recipes, referenzen]
  );

  const leereCache = async () => {
    await ladeReferenzenNeu({ throwOnError: true });
    return 'nutritionReferences-Cache wurde geleert und neu geladen.';
  };
  const ordneRezeptZu = async (rezept) => {
    setOrdnetZu(rezept.id);
    try {
      await ordneZu(rezept);
    } finally {
      setOrdnetZu(null);
    }
  };

  return (
    <>
      <p className="app-calls-info-text">
        Hier werden alle Rezepte aufgelistet, bei denen mindestens eine Zutat noch keine oder keine gültige ingredientID besitzt.
        Über den Button „IDs zuordnen“ kann die Zuordnung direkt vorgenommen werden.
      </p>
      <div className="app-calls-action-row">
        <Button
          onClick={() => starte('cache', leereCache, 'Fehler beim Leeren des nutritionReferences-Caches')}
          loading={laeuft === 'cache'}
          disabled={Boolean(laeuft)}
        >
          {laeuft === 'cache' ? 'Cache wird geleert…' : 'Cache leeren'}
        </Button>
        <Button
          onClick={() => starte('lauf', starteNaehrwertLauf, 'Fehler beim Starten des Nährwert-Recalc-Jobs')}
          loading={laeuft === 'lauf'}
          disabled={Boolean(laeuft)}
        >
          {laeuft === 'lauf' ? 'Recalc läuft…' : 'Nährwerte jetzt neu berechnen'}
        </Button>
        <AuftragsMeldung meldung={meldung} />
      </div>
      <RezeptTabelle
        rezepte={ohneIds}
        leer="Alle Zutaten haben bereits eine ingredientID."
        gesamt={`${ohneIds.length === 1 ? 'Rezept' : 'Rezepte'} mit fehlenden Zutaten-IDs`}
        onOeffne={onSelectRecipe}
        aktion={(rezept) => {
          const darf = canAssignIngredientIDs(currentUser, rezept);
          return (
            <Button
              onClick={() => ordneRezeptZu(rezept)}
              loading={ordnetZu === rezept.id}
              disabled={!darf}
              title={darf ? 'ingredientIDs zuordnen' : 'Zutaten fremder Rezepte speichern nur Autor, Moderatoren und Admins'}
            >
              {ordnetZu === rezept.id ? 'Wird zugeordnet…' : 'IDs zuordnen'}
            </Button>
          );
        }}
      />
      {dialog}
    </>
  );
}
