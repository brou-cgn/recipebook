# Eigenes Dienstkonto für die Cloud Functions (Tech-Check S15, S53)

Stand: 30.12.2026. Seit dem 29.12.2026 (Deploy-Lauf 2432) laufen die Functions unter dem eigenen Konto (S15), seit dem
30.12.2026 darf das Compute-Standardkonto nur noch bauen (S53). Welche Rollen die beiden Standardkonten gerade haben,
zeigt 5b; was von S53 noch offen ist, steht im Tech-Check-Dashboard.

## Worum es geht

Bis zum 29.12.2026 liefen die Cloud Functions unter dem Compute-Standardkonto
(`78971303279-compute@developer.gserviceaccount.com`). Es hatte, wie das App-Engine-Standardkonto
(`broubook@appspot.gserviceaccount.com`), die Projektrolle **Bearbeiter**: Eine Lücke in einer
einzigen Function (z. B. Prompt-Injection im Webimport) hätte damit Reichweite über das ganze
Projekt. Jetzt laufen sie unter `recipebook-functions@broubook.iam.gserviceaccount.com`, einem eigenen
Konto mit nur den Rollen, die der Code wirklich braucht.

Welches Konto gilt, steht in `functions/shared/runtimeOptions.js` (`FUNCTIONS_SERVICE_ACCOUNT`). Eine
Änderung gilt beim nächsten Deploy für **alle** Functions auf einmal; `functions/runtimeOptions.test.js`
prüft, dass keine Function ausschert.

## Was noch an den Standardkonten hängt

| Was | Konto | Folge |
|---|---|---|
| Cloud Build: baut die Functions bei jedem Deploy, der sie ändert | Compute | braucht `roles/cloudbuild.builds.builder` |
| Prüfung der Firebase-CLI vor jedem Deploy | App Engine | braucht keine Rolle, aber das Konto muss bestehen bleiben |

Sonst läuft nichts darunter (nachgesehen am 29. und 30.12.2026 mit 5b). Auch der BigQuery-Export nicht: Er hat eigene Konten
(`docs/architecture/security.md`).

**Falle bei den geplanten Jobs:** Wechselt das Konto der Functions, schreibt die Firebase-CLI (16.0.1) einen vorhandenen
Job in Cloud Scheduler nur neu, wenn sich auch Zeitplan, Zeitzone, Frist oder Wiederholung ändern. Nach der Umstellung
riefen deshalb 9 von 16 Jobs ihre Function weiter mit dem Compute-Standardkonto auf. Das fiel nur nicht auf, weil es noch
Bearbeiter war. Wer `FUNCTIONS_SERVICE_ACCOUNT` noch einmal ändert, stellt die Jobs danach von Hand um (Schleife in 5a).

**Token-Ersteller nie auf Projektebene:** Das Compute-Standardkonto hatte dort bis zum 30.12.2026 auch
`roles/iam.serviceAccountTokenCreator`. Damit stellt sich ein Konto Zugangstoken für **jedes** Dienstkonto des Projekts
aus und darf dann alles, was diese Konten dürfen. Bearbeiter allein zu entziehen hätte deshalb nicht gereicht. Die Rolle
gehört nur auf das einzelne Konto, wie in Schritt 1.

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

1 bis 4 sind seit dem 29.12.2026 erledigt. Den Stand von 5 führt der Befund S53 im Tech-Check-Dashboard.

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
   - am nächsten Morgen die nächtlichen Jobs (letzte Läufe in 5b)

   Fehler zeigen sich als `PERMISSION_DENIED` im Log der jeweiligen Function. Dann die fehlende
   Rolle ergänzen, nicht zurück auf das Standardkonto.

5. Den Standardkonten nehmen, was sie nicht brauchen (S53). Die Reihenfolge zählt: Ohne a) scheitert der nächste Deploy,
   der Functions ändert, beim Bauen, und geplante Jobs können ausfallen.

   **a) Vorbereiten.** Das Compute-Standardkonto bekommt die Rolle, mit der es ohne Bearbeiter noch bauen kann, und
   geplante Jobs, die es benutzen, wechseln auf das eigene Konto. Die letzte Zeile schaltet die Auskunft frei, wann ein
   Konto zuletzt benutzt wurde (kostenlos).

   ```bash
   gcloud config set project broubook
   ALT=78971303279-compute@developer.gserviceaccount.com
   NEU=recipebook-functions@broubook.iam.gserviceaccount.com

   gcloud projects add-iam-policy-binding broubook --member="serviceAccount:$ALT" --role=roles/cloudbuild.builds.builder --condition=None --format=none

   for job in $(gcloud scheduler jobs list --location=us-central1 --filter="httpTarget.oidcToken.serviceAccountEmail=$ALT" --format="value(name.basename())"); do
     gcloud scheduler jobs update http "$job" --location=us-central1 --oidc-service-account-email="$NEU" --format=none && echo "umgestellt: $job"
   done

   gcloud services enable policyanalyzer.googleapis.com
   ```

   **b) Nachsehen, was an den Standardkonten hängt.** Liest nur und taugt auch später zur Kontrolle.

   ```bash
   ALTE='compute@developer|@appspot'
   echo "== Rollen der Standardkonten"
   gcloud projects get-iam-policy broubook --flatten="bindings[].members" --filter="bindings.members~'$ALTE'" --format="value(bindings.members, bindings.role)"
   echo "== Geplante Jobs unter altem Konto"
   gcloud scheduler jobs list --location=us-central1 --filter="httpTarget.oidcToken.serviceAccountEmail~'$ALTE'" --format="value(name.basename())"
   echo "== Functions und Dienste unter altem oder unbekanntem Konto"
   gcloud functions list --filter="NOT serviceConfig.serviceAccountEmail~'^(recipebook-functions|firebase-fn-)'" --format="value(name.basename(), serviceConfig.serviceAccountEmail)"
   gcloud run services list --filter="NOT spec.template.spec.serviceAccountName~'^(recipebook-functions|firebase-fn-)'" --format="value(metadata.name, spec.template.spec.serviceAccountName)"
   echo "== Virtuelle Maschinen und Cloud-Run-Jobs"
   gcloud compute instances list --quiet --format="value(name, serviceAccounts[].email)"
   gcloud run jobs list --format="value(metadata.name, spec.template.spec.template.spec.serviceAccountName)"
   echo "== Eigene Schlüssel der Standardkonten"
   for konto in 78971303279-compute@developer.gserviceaccount.com broubook@appspot.gserviceaccount.com; do
     gcloud iam service-accounts keys list --iam-account="$konto" --managed-by=user --format="value(name.basename(), validAfterTime)"
   done
   echo "== Auslöser je Konto"
   gcloud eventarc triggers list --location=- --format="value(serviceAccount)" | sort | uniq -c
   echo "== Die letzten Builds je Konto"
   gcloud builds list --region=us-central1 --limit=50 --format="value(serviceAccount.basename())" | sort | uniq -c
   echo "== Zuletzt benutzt"
   gcloud policy-intelligence query-activity --activity-type=serviceAccountLastAuthentication --project=broubook --limit=unlimited --format="value(fullResourceName.basename(), activity.lastAuthenticatedTime)" | grep -E "$ALTE"
   echo "== Letzte Läufe"
   gcloud scheduler jobs list --location=us-central1 --sort-by=~lastAttemptTime --format="table(name.basename():label=JOB, lastAttemptTime.date(tz='Europe/Berlin', format='%d.%m. %H:%M'):label=LETZTER_LAUF, status.code:label=FEHLER)"
   ```

   So muss es aussehen, bevor c) dran ist:
   - Unter „Geplante Jobs“, „Functions und Dienste“, „Virtuelle Maschinen“ und „Eigene Schlüssel“ steht nichts. Die
     Meldung, dass Compute Engine nicht eingeschaltet ist, heißt dasselbe.
   - Bei den Auslösern taucht kein Standardkonto auf, bei den Builds nur das Compute-Standardkonto.
   - Das App-Engine-Standardkonto hat unter „Zuletzt benutzt“ kein Datum. Die Auskunft reicht rund 90 Tage zurück und
     hinkt einige Tage nach.
   - Jobs, die seit a) gelaufen sind, zeigen unter `FEHLER` nichts (7 heißt, der Aufruf war nicht erlaubt).

   **c) Entziehen.** Dem Compute-Standardkonto bleibt nur das Recht zum Bauen, dem App-Engine-Standardkonto nichts.

   ```bash
   for rolle in roles/editor roles/iam.serviceAccountTokenCreator roles/run.invoker roles/eventarc.eventReceiver; do
     gcloud projects remove-iam-policy-binding broubook --member="serviceAccount:78971303279-compute@developer.gserviceaccount.com" --role="$rolle" --condition=None --format=none
   done
   gcloud projects remove-iam-policy-binding broubook --member="serviceAccount:broubook@appspot.gserviceaccount.com" --role=roles/editor --condition=None --format=none
   ```

   Zurück geht es mit denselben Befehlen und `add-iam-policy-binding` statt `remove-iam-policy-binding`. Beides braucht
   ein paar Minuten, bis es wirkt.

   **d) Prüfen:** einen PR mergen, der etwas in `functions/` ändert. Ohne Änderung überspringt die CLI das Bauen, dann
   beweist ein grüner Deploy nichts.

Keins der beiden Standardkonten löschen oder deaktivieren: Das eine baut die Functions, beim anderen prüft die
Firebase-CLI vor jedem Deploy, ob sie es benutzen darf.

Steht in der Konsole auch `78971303279@cloudservices.gserviceaccount.com` mit Bearbeiter, bleibt es dabei: Das ist der
Dienst-Agent von Google, kein Standardkonto.

## Was das Compute-Standardkonto noch darf

Es hat noch rund 80 statt rund 12.000 Rechte: keine auf Firestore, Anmeldungen, Secrets oder
Rollen. Mit `roles/cloudbuild.builds.builder` darf es aber in **allen** Storage-Buckets des Projekts lesen, schreiben und
löschen, also auch bei den Rezeptfotos. Enger wäre `roles/run.builder`; ob unsere Functions damit bauen, ist nicht
getestet.

## Fehlt einer Function ein Recht

Die Rolle am eigenen Konto ergänzen und in der Tabelle oben nachtragen. `FUNCTIONS_SERVICE_ACCOUNT` auf `null` ist mit
Schritt 5 kein Rückweg mehr: Der Deploy wäre grün, aber alle Functions liefen unter dem Compute-Standardkonto ohne Zugriff
auf Firestore.
