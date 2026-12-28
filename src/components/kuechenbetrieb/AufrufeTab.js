import { useMemo } from 'react';
import useCallLog from '../../hooks/useCallLog';
import { APP_CALLS_LIMIT, getAppCallAggregates, getAppCallDays, getAppCalls } from '../../utils/appCallsFirestore';
import { entferneEmailsAusProtokollen } from '../../utils/kuechenbetriebAuftraege';
import { getRecipeCallAggregates, getRecipeCallDays, getRecipeCalls, RECIPE_CALLS_LIMIT } from '../../utils/recipeCallsFirestore';
import Button from '../Button';
import CallLogPanel from '../CallLogPanel';
import { AuftragsMeldung, useAuftrag } from './Auftrag';

/** Einzelaufrufe (begrenzt), Tagesdokumente und die zusammengefassten Monate und Jahre (Tech-Check K2) */
const protokoll = (getCalls, getDays, getAggregates) => async () => {
  const [calls, days, aggregates] = await Promise.all([getCalls(), getDays(), getAggregates()]);
  return { calls, days, aggregates };
};
const ladeAppAufrufe = protokoll(getAppCalls, getAppCallDays, getAppCallAggregates);
const ladeRezeptAufrufe = protokoll(getRecipeCalls, getRecipeCallDays, getRecipeCallAggregates);

/**
 * Die Protokolle enthalten keine E-Mail-Adressen. Admins sehen sie aus den Nutzerprofilen ergänzt (allUsers trägt
 * Adressen nur bei Admins, siehe getUsers in userManagement.js), alle anderen haben keine Spalte dafür.
 */
function useEmails(currentUser, allUsers) {
  const jeNutzer = useMemo(
    () => new Map(allUsers.filter((nutzer) => nutzer?.id && nutzer.email).map((nutzer) => [nutzer.id, nutzer.email])),
    [allUsers]
  );
  return { canSeeEmails: currentUser.role === 'admin', getEmail: (id) => jeNutzer.get(id) || '' };
}

/** Küchenbetrieb › App-Aufrufe */
export function AppAufrufeTab({ currentUser, allUsers }) {
  const log = useCallLog(ladeAppAufrufe);
  const emails = useEmails(currentUser, allUsers);
  return (
    <>
      <p className="app-calls-info-text">
        Hier sind alle Appaufrufe gemeinsam mit den zugehörigen Anwendern dokumentiert.
        Diese Übersicht dient der Nachvollziehbarkeit und kann für Auditing- oder Supportzwecke
        herangezogen werden. Ein nächtlicher Job fasst Aufrufe, die älter als 14 Tage sind, je Tag
        zusammen, Aufrufe vor dem Vormonat je Anwender und Monat, frühere Jahre je Anwender und Jahr.
      </p>
      <CallLogPanel kind="app" log={log} limit={APP_CALLS_LIMIT} ownUserId={currentUser.id} {...emails} />
    </>
  );
}

function EmailBereinigung() {
  const { laeuft, meldung, starte } = useAuftrag();
  return (
    <div className="settings-section">
      <h3>Datenschutz-Bereinigung</h3>
      <p className="app-calls-info-text">
        Ältere App- und Rezeptaufrufe enthalten noch die E-Mail-Adresse des Anwenders.
        Diese einmalige Bereinigung entfernt sie aus beiden Protokollen; neue Einträge
        speichern keine Adresse mehr. Admins sehen die Adresse hier weiterhin, sie wird aus
        den Nutzerprofilen ergänzt. Mehrfaches Ausführen ist unschädlich.
      </p>
      <div className="app-calls-action-row">
        <Button onClick={() => starte('emails', entferneEmailsAusProtokollen, 'Fehler bei der Bereinigung')} loading={Boolean(laeuft)}>
          {laeuft ? 'Bereinigung läuft…' : 'E-Mail-Adressen aus Aufruf-Protokollen entfernen'}
        </Button>
        <AuftragsMeldung meldung={meldung} />
      </div>
    </div>
  );
}

/** Küchenbetrieb › Rezeptaufrufe */
export function RezeptAufrufeTab({ currentUser, allUsers }) {
  const log = useCallLog(ladeRezeptAufrufe);
  const emails = useEmails(currentUser, allUsers);
  return (
    <>
      <p className="app-calls-info-text">
        Hier werden alle Rezeptaufrufe mit den zugehörigen Anwendern und Rezepten protokolliert.
        Diese Übersicht ermöglicht die Auswertung, welche Rezepte wie häufig aufgerufen werden.
        Ein nächtlicher Job fasst Aufrufe, die älter als 14 Tage sind, je Tag zusammen, Aufrufe vor dem
        Vormonat je Anwender und Monat, frühere Jahre je Anwender und Jahr; die Tage im Zeitfenster
        von „Im Trend“ bleiben als Tage erhalten.
      </p>
      {emails.canSeeEmails && <EmailBereinigung />}
      <CallLogPanel kind="recipe" log={log} limit={RECIPE_CALLS_LIMIT} {...emails} />
    </>
  );
}
