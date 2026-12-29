# Eigenes Dienstkonto für die Cloud Functions (Tech-Check S15, S53)

Stand: 29.12.2026. Seit Deploy-Lauf 2432 laufen alle Functions unter dem eigenen Konto (Schritte 1 bis 4, S15). Offen ist
Schritt 5 (S53): den beiden Standardkonten die Rolle Bearbeiter entziehen. **Nicht einfach entfernen:** Ohne 5a
droht ein stiller Ausfall (geplante Jobs, BigQuery-Export), und der nächste Deploy, der Functions ändert, scheitert beim
Bauen.

## Worum es geht

Bis zum 29.12.2026 liefen die Cloud Functions unter dem Compute-Standardkonto
(`78971303279-compute@developer.gserviceaccount.com`). Es hat, wie das App-Engine-Standardkonto
(`broubook@appspot.gserviceaccount.com`), die Projektrolle **Bearbeiter**: Eine Lücke in einer
einzigen Function (z. B. Prompt-Injection im Webimport) hätte damit Reichweite über das ganze
Projekt. Jetzt laufen sie unter `recipebook-functions@broubook.iam.gserviceaccount.com`, einem eigenen
Konto mit nur den Rollen, die der Code wirklich braucht.

Welches Konto gilt, steht in `functions/shared/runtimeOptions.js` (`FUNCTIONS_SERVICE_ACCOUNT`). Eine
Änderung gilt beim nächsten Deploy für **alle** Functions auf einmal; `functions/runtimeOptions.test.js`
prüft, dass keine Function ausschert.

## Was noch an den Standardkonten hängt

Erhoben am 29.12.2026 aus dem Quelltext der Firebase-CLI, der Dokumentation von Google und
`gcloud builds get-default-service-account`. Was im Projekt wirklich eingestellt ist, zeigt 5b.

| Was | Konto | Was es ohne Bearbeiter braucht |
|---|---|---|
| Cloud Build: baut die Functions bei jedem Deploy, der sie ändert | Compute | `roles/cloudbuild.builds.builder` |
| Auslöser der Erweiterung „Stream Firestore to BigQuery“ (`docs/architecture/security.md`) | Compute | `roles/eventarc.eventReceiver` und `roles/run.invoker` |
| Geplante Jobs, die es vor der Umstellung schon gab | Compute | auf das eigene Konto umstellen |
| Prüfung der Firebase-CLI vor jedem Deploy | App Engine | keine Rolle, aber das Konto muss bestehen bleiben |

**Falle bei den geplanten Jobs:** Wechselt das Konto, schreibt die Firebase-CLI (16.0.1) einen vorhandenen Job in Cloud
Scheduler nur neu, wenn sich auch Zeitplan, Zeitzone, Frist oder Wiederholung ändern. Nachgespielt mit der echten CLI
und unseren Functions gegen nachgebaute Google-Dienste, rufen mindestens 9 von 16 Jobs ihre Function
weiter mit dem Compute-Standardkonto auf. Solange es Bearbeiter ist, fällt das nicht auf. Danach käme es nur noch mit
`roles/run.invoker` durch, denn das Aufrufrecht an der einzelnen Function trägt die CLI nur für das neue Konto ein.
Saubere Nachtläufe beweisen also erst nach 5a etwas. Wer `FUNCTIONS_SERVICE_ACCOUNT` noch einmal ändert, stellt die Jobs
danach wieder so um.

## Welche Rollen der Code braucht

Aus dem Code erhoben (23.11.2026), nicht aus den Google-Empfehlungen. Vor dem Anlegen mit den
IAM-Empfehlungen abgleichen (Cloud Console › IAM › beim Compute-Standardkonto „Empfehlungen“,
zeigt die in den letzten 90 Tagen genutzten Berechtigungen).

| Rolle | Wofür im Code |
|---|---|
| `roles/datastore.user` (Cloud Datastore-Nutzer) | Firestore lesen und schreiben, fast jede Function |
| `roles/storage.objectAdmin` (Storage-Objekt-Administrator), nur auf dem Bucket `broubook.firebasestorage.app` | Rezeptbilder, Vorschaubilder, Video-Upload, `makePublic` in `vorschaubilderNachtragen` und `shareRecipe`, Auflisten und Überschreiben von Fotos in `fotosOhneAufnahmeort`, Löschen in `raeumeRezeptFotosAuf` |
| `roles/firebaseauth.admin` (Firebase Authentication-Administrator) | `getUserByEmail` (Einladungen), `updateUser` (`setUserPassword`), `deleteUser` (Kontolöschung, `accountCleanup.js`), `createCustomToken` (nächtlicher Importer-Test) |
| `roles/firebasecloudmessaging.admin` (Firebase Cloud Messaging API-Administrator) | Push-Mitteilungen (`getMessaging`: Kochtimer, Follow, Listen, Für dich entdeckt, fertiger Import, Erinnerung im Event) |
| `roles/monitoring.viewer` (Monitoring-Betrachter) | Firestore-Nutzung im Bericht des Nährwert-Recalc (`functions/firestoreUsage.js`) |
| `roles/iam.serviceAccountTokenCreator` (Ersteller von Dienstkonto-Tokens), **auf dem Konto selbst** | signierte Upload-Adresse (`getVideoUploadUrl`) und `createCustomToken`: beide signieren über das Konto |
| `roles/eventarc.eventReceiver` (Eventarc-Ereignisempfänger) | Firestore- und Storage-Trigger |
| `roles/run.invoker` (Cloud Run-Aufrufer) | Eventarc und Cloud Scheduler rufen die Trigger und geplanten Functions mit diesem Konto auf |
| `roles/secretmanager.secretAccessor` (Secret Manager-Zugriffsberechtigter) | Secrets (Gemini-Schlüssel, SMTP). Nach meinem Kenntnisstand vergibt der Firebase-Deploy diesen Zugriff je Secret selbst an das Konto der Function; im Deploy-Log prüfen, sonst projektweit vergeben |
| `roles/logging.logWriter` (Log-Autor) | Vorsorglich: Cloud Run nimmt die Ausgaben der Functions auch ohne sie auf, schaden tut sie nicht |

Nicht nötig: Gemini läuft über einen API-Schlüssel (Secret), nicht über Vertex AI; Cloud Tasks und
Pub/Sub nutzt der Code nicht selbst.

## Schritte (Betreiber, Cloud Shell)

Die Schritte 1 bis 4 sind seit dem 29.12.2026 erledigt.

1. Konto anlegen und Rollen vergeben:

   ```bash
   gcloud config set project broubook
   gcloud iam service-accounts create recipebook-functions --display-name="RecipeBook Cloud Functions"
   SA=recipebook-functions@broubook.iam.gserviceaccount.com
   for role in roles/datastore.user roles/firebaseauth.admin roles/firebasecloudmessaging.admin \
       roles/monitoring.viewer roles/eventarc.eventReceiver roles/run.invoker roles/logging.logWriter; do
     gcloud projects add-iam-policy-binding broubook --member="serviceAccount:$SA" --role="$role" --condition=None
   done
   gcloud storage buckets add-iam-policy-binding gs://broubook.firebasestorage.app \
     --member="serviceAccount:$SA" --role=roles/storage.objectAdmin
   gcloud iam service-accounts add-iam-policy-binding "$SA" \
     --member="serviceAccount:$SA" --role=roles/iam.serviceAccountTokenCreator
   ```

2. Deploy-Konto: Der GitHub-Deploy läuft mit `FIREBASE_TOKEN`, also mit den Rechten des
   Google-Kontos, das den Token erzeugt hat (Tech-Check B3). Es braucht `iam.serviceAccounts.actAs`
   auf dem neuen Konto. Inhaber haben das; sonst die Rolle Dienstkontonutzer vergeben:

   ```bash
   gcloud iam service-accounts add-iam-policy-binding "$SA" \
     --member="user:<Adresse des Deploy-Kontos>" --role=roles/iam.serviceAccountUser
   ```

3. Umstellen: In `functions/shared/runtimeOptions.js` `FUNCTIONS_SERVICE_ACCOUNT` auf die Adresse
   setzen, den Test auf die Adresse in `functions/runtimeOptions.test.js` anpassen, eigener PR, Merge,
   Deploy abwarten, die geplanten Jobs umstellen (5a).

4. Direkt danach prüfen:
   - Nährwerte: Recalc-Knopf, der Bericht nennt die Firestore-Nutzung (Monitoring)
   - Webimport und Fotoscan (Secrets, Gemini, Firestore)
   - Rezept teilen (Share-Link, `makePublic`) und Video-Import (signierte Adresse)
   - Einladung in eine private Liste (Auth, SMTP)
   - Push, z. B. Kochtimer
   - Rezept speichern: die Übersetzung kommt (Firestore-Trigger)
   - am nächsten Morgen die nächtlichen Jobs (5c)

   Fehler zeigen sich als `PERMISSION_DENIED` im Log der jeweiligen Function. Dann die fehlende
   Rolle ergänzen, nicht zurück auf das Standardkonto.

5. Den Standardkonten die Rolle Bearbeiter entziehen (S53), in dieser Reihenfolge.

   **a) Vorbereiten.** Nimmt niemandem etwas weg: Das Compute-Standardkonto bekommt die drei Rollen, die es ohne
   Bearbeiter braucht, und geplante Jobs, die es noch benutzen, wechseln auf das eigene Konto. Die letzte Zeile schaltet
   die Auskunft frei, wann ein Konto zuletzt benutzt wurde (kostenlos).

   ```bash
   gcloud config set project broubook
   ALT=78971303279-compute@developer.gserviceaccount.com
   NEU=recipebook-functions@broubook.iam.gserviceaccount.com

   for rolle in roles/cloudbuild.builds.builder roles/eventarc.eventReceiver roles/run.invoker; do
     gcloud projects add-iam-policy-binding broubook --member="serviceAccount:$ALT" --role="$rolle" --condition=None --format=none
   done

   for job in $(gcloud scheduler jobs list --location=us-central1 --filter="httpTarget.oidcToken.serviceAccountEmail=$ALT" --format="value(name.basename())"); do
     gcloud scheduler jobs update http "$job" --location=us-central1 --oidc-service-account-email="$NEU" --format=none && echo "umgestellt: $job"
   done

   gcloud services enable policyanalyzer.googleapis.com
   ```

   **b) Nachsehen, was noch an den Standardkonten hängt.** Liest nur.

   ```bash
   ALTE='compute@developer|@appspot'
   echo "== Rollen"
   gcloud projects get-iam-policy broubook --flatten="bindings[].members" --filter="bindings.members~'$ALTE'" --format="value(bindings.members, bindings.role)"
   echo "== Geplante Jobs unter altem Konto"
   gcloud scheduler jobs list --location=us-central1 --filter="httpTarget.oidcToken.serviceAccountEmail~'$ALTE'" --format="value(name.basename())"
   echo "== Auslöser unter altem Konto"
   gcloud eventarc triggers list --location=- --filter="serviceAccount~'$ALTE'" --format="value(name.basename())"
   echo "== Functions und Dienste unter altem oder unbekanntem Konto"
   gcloud functions list --filter="NOT serviceAccountEmail~'^(recipebook-functions|ext-)' AND NOT serviceConfig.serviceAccountEmail~'^(recipebook-functions|ext-)'" --format="value(name.basename(), serviceAccountEmail, serviceConfig.serviceAccountEmail)"
   gcloud run services list --filter="NOT spec.template.spec.serviceAccountName~'^(recipebook-functions|ext-)'" --format="value(metadata.name, spec.template.spec.serviceAccountName)"
   echo "== Zuletzt benutzt"
   gcloud policy-intelligence query-activity --activity-type=serviceAccountLastAuthentication --project=broubook --limit=unlimited --format="value(fullResourceName.basename(), activity.lastAuthenticatedTime)" | grep -E "$ALTE"
   ```

   Weiter geht es, wenn unter „Rollen“ beim Compute-Standardkonto neben `roles/editor` die drei Rollen aus a) stehen,
   unter „Geplante Jobs“ und „Functions und Dienste“ nichts steht und unter „Auslöser“ höchstens Namen, die mit `ext-`
   beginnen (die Erweiterung). Alles andere zuerst klären.

   **c) Eine Nacht abwarten,** nach 10 Uhr dann die letzten Läufe ansehen:

   ```bash
   gcloud scheduler jobs list --location=us-central1 --format="table(name.basename():label=JOB, lastAttemptTime.date(tz='Europe/Berlin', format='%d.%m. %H:%M'):label=LETZTER_LAUF, status.code:label=FEHLER)"
   ```

   `FEHLER` ist leer, wenn der letzte Lauf geklappt hat; 7 heißt, der Aufruf war nicht erlaubt. Alle Jobs müssen seit a)
   gelaufen sein, außer `vorschaubilderNachtragen` (nur dienstags).

   **d) Dem Compute-Standardkonto die Rolle Bearbeiter entziehen:**

   ```bash
   gcloud projects remove-iam-policy-binding broubook --member="serviceAccount:78971303279-compute@developer.gserviceaccount.com" --role=roles/editor --condition=None --format=none
   ```

   Zurück geht es mit demselben Befehl und `add-iam-policy-binding` statt `remove-iam-policy-binding`. Beides braucht ein
   paar Minuten, bis es wirkt.

   **e) Prüfen:**
   - einen PR mergen, der etwas in `functions/` ändert, und den Deploy ansehen (ohne Änderung überspringt die CLI das
     Bauen, dann beweist ein grüner Deploy nichts)
   - ein Rezept speichern: In BigQuery steht danach eine neue Zeile in `firestore_export.recipes_raw_changelog`.
     Bleibt sie aus, gleich zurück: Nicht zugestellte Ereignisse versucht Google nur 24 Stunden lang erneut
   - am nächsten Morgen c) wiederholen

   **f) App-Engine-Standardkonto,** wenn e) in Ordnung ist. Nur entziehen, wenn b) unter „Zuletzt benutzt“ für
   `broubook@appspot.gserviceaccount.com` kein Datum nennt (die Auskunft reicht etwa 90 Tage zurück) und das Konto keine
   eigenen Schlüssel hat:

   ```bash
   gcloud iam service-accounts keys list --iam-account=broubook@appspot.gserviceaccount.com --managed-by=user
   ```

   ```bash
   gcloud projects remove-iam-policy-binding broubook --member="serviceAccount:broubook@appspot.gserviceaccount.com" --role=roles/editor --condition=None --format=none
   ```

   Das Konto selbst weder löschen noch deaktivieren: Die Firebase-CLI prüft vor jedem Deploy, ob sie es benutzen darf.

Steht in der Konsole auch `78971303279@cloudservices.gserviceaccount.com` mit Bearbeiter, bleibt es dabei: Das ist der
Dienst-Agent von Google, kein Standardkonto.

## Was danach bleibt

Das Compute-Standardkonto hat dann rund 80 statt rund 12.000 Rechte: keine auf Firestore, Anmeldungen, Secrets oder
Rollen. Mit `roles/cloudbuild.builds.builder` darf es aber in **allen** Storage-Buckets des Projekts lesen, schreiben und
löschen, also auch bei den Rezeptfotos. Enger wäre `roles/run.builder`; ob unsere Functions damit bauen, ist nicht
getestet.

## Fehlt einer Function ein Recht

Die Rolle am eigenen Konto ergänzen und in der Tabelle oben nachtragen. `FUNCTIONS_SERVICE_ACCOUNT` auf `null` ist mit
Schritt 5 kein Rückweg mehr: Der Deploy wäre grün, aber alle Functions liefen unter dem Compute-Standardkonto ohne Zugriff
auf Firestore.
