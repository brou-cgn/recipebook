import Button from './Button';
import useSeitenweiserBackfill, { BACKFILL_STATUS } from '../hooks/useSeitenweiserBackfill';

/**
 * Wie weit ein seitenweiser Nachtrag ist, in einer Zeile, darunter der Fehler, der ihn angehalten hat.
 *
 * @param {object} props
 * @param {object} props.lauf - aus useSeitenweiserBackfill
 * @param {string} props.einheit - was gezählt wird, in der Mehrzahl („Rezepte“, „Einträge“)
 * @param {string} props.neuText - was mit den neuen geschehen ist („übersetzt“)
 */
export function BackfillStand({ lauf: { status, stand, fehler, haltAngefragt }, einheit, neuText }) {
  const vonGesamt = typeof stand.gesamt === 'number' ? ` von ${stand.gesamt}` : '';
  const zustand = {
    [BACKFILL_STATUS.LAEUFT]: haltAngefragt ? 'Hält nach dieser Seite an …' : 'Läuft …',
    [BACKFILL_STATUS.ANGEHALTEN]: 'Angehalten.',
    [BACKFILL_STATUS.TAGESLIMIT]: 'Tageslimit erreicht, morgen geht es mit „Fortsetzen“ weiter.',
    [BACKFILL_STATUS.FERTIG]: 'Fertig.',
  }[status];

  return (
    <>
      {status !== BACKFILL_STATUS.BEREIT && (
        <p className="section-description" role="status">
          {`${stand.geprueft}${vonGesamt} ${einheit} geprüft · ${stand.neu} ${neuText} · `
            + `${stand.uebersprungen} übersprungen · ${stand.fehlgeschlagen} fehlgeschlagen`
            + (zustand ? ` · ${zustand}` : '')}
        </p>
      )}
      {fehler && <p className="section-description" role="alert">{fehler}</p>}
    </>
  );
}

/**
 * Einstellungen › KI: Übersetzungen für den Bestand nachtragen (Vorhaben Mehrsprachigkeit: Rezepttitel
 * mit PR 3, Inhalte mit PR 4, Namen und Beschreibungen von Listen, Menüs, Events, Tutorials und der Kochschule mit
 * PR 6u und 6w; nur Admins).
 * Neue und geänderte Einträge übersetzen die Trigger ohnehin. Admin-Bereich, deshalb deutsch (NUR_DEUTSCH
 * in src/i18nPolicy.test.js).
 *
 * @param {object} props
 * @param {function({cursor: (string|null)}): Promise<object>} props.aufruf - Callable einer Seite
 * @param {string} props.textNurAdmins - Meldung, wenn die Function den Aufruf ablehnt
 * @param {string} [props.einheit] - was gezählt wird, in der Mehrzahl („Rezepte“, „Einträge“)
 */
function UebersetzungBackfill({ aufruf, textNurAdmins, einheit = 'Rezepte' }) {
  const lauf = useSeitenweiserBackfill(aufruf, { textNurAdmins });

  return (
    <>
      <BackfillStand lauf={lauf} einheit={einheit} neuText="übersetzt" />
      <div className="settings-actions">
        {lauf.status === BACKFILL_STATUS.LAEUFT ? (
          <Button variant="secondary" onClick={lauf.anhalten} disabled={lauf.haltAngefragt}>Anhalten</Button>
        ) : (
          <>
            {lauf.kannFortsetzen && <Button variant="secondary" onClick={lauf.fortsetzen}>Fortsetzen</Button>}
            <Button variant="secondary" onClick={lauf.starten}>
              {lauf.status === BACKFILL_STATUS.BEREIT ? 'Übersetzungen nachtragen' : 'Von vorn beginnen'}
            </Button>
          </>
        )}
      </div>
    </>
  );
}

export default UebersetzungBackfill;
