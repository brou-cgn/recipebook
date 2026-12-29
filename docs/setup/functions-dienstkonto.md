# Eigenes Dienstkonto für die Cloud Functions (Tech-Check S15, S53)

Stand: 29.12.2026. Seit Deploy-Lauf 2432 laufen alle Functions unter dem eigenen Konto (Schritte 1 bis 4, S15). Schritt 5
(S53), den beiden Standardkonten die Rolle Bearbeiter entziehen, läuft: a) und b) sind erledigt. **Die Reihenfolge
einhalten:** Ohne a) können geplante Jobs ausfallen, und der nächste Deploy, der Functions ändert, scheitert beim Bauen.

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

## Was an den Standardkonten hängt

Nachgesehen am 29.12.2026 mit den Befehlen aus 5b. Nur das Konto von Cloud Build stammt aus Googles Dokumentation, die
letzten Builds zeigt 5c.

| Was | Konto | Folge |
|---|---|---|
| Cloud Build: baut die Functions bei jedem Deploy, der sie ändert | Compute | braucht `roles/cloudbuild.builds.builder` |
| 9 von 16 geplanten Jobs | Compute | am selben Tag auf das eigene Konto umgestellt (5a) |
| Prüfung der Firebase-CLI vor jedem Deploy | App Engine | braucht keine Rolle, aber das Konto muss bestehen bleiben |

Sonst läuft nichts darunter, keine Function, kein Dienst und kein Auslöser. Auch der BigQuery-Export nicht: Er hat eigene
Konten (`docs/architecture/security.md`).

**Falle bei den geplanten Jobs:** Wechselt das Konto, schreibt die Firebase-CLI (16.0.1) einen vorhandenen Job in Cloud
Scheduler nur neu, wenn sich auch Zeitplan, Zeitzone, Frist oder Wiederholung ändern. Deshalb riefen nach der Umstellung
9 Jobs ihre Function weiter mit dem Compute-Standardkonto auf. Solange es Bearbeiter ist, fällt das nicht auf. Danach käme
es nur noch mit `roles/run.invoker` durch, denn das Aufrufrecht an der einzelnen Function trägt die CLI nur für das neue
Konto ein. Wer `FUNCTIONS_SERVICE_ACCOUNT` noch einmal ändert, stellt die Jobs danach wieder so um.

**Bearbeiter allein reicht nicht:** Das Compute-Standardkonto hat auf Projektebene auch
`roles/iam.serviceAccountTokenCreator`, vermutlich aus der Zeit, als die Functions damit signierten. Damit stellt es sich
Zugangstoken für **jedes** Dienstkonto des Projekts aus, auch für eins mit Bearbeiter. Die Functions brauchen das nicht
mehr, ihr eigenes Konto hat die Rolle nur auf sich selbst. Sie geht deshalb in 5d mit weg.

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

   **a) Vorbereiten** (erledigt am 29.12.2026). Nimmt niemandem etwas weg: Das Compute-Standardkonto bekommt die Rolle, mit
   der es ohne Bearbeiter noch bauen kann, und geplante Jobs, die es benutzen, wechseln auf das eigene Konto. Die letzte
   Zeile schaltet die Auskunft frei, wann ein Konto zuletzt benutzt wurde (kostenlos).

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

   **b) Nachsehen, was noch an den Standardkonten hängt** (erledigt am 29.12.2026, Ergebnis oben). Liest nur. Außer unter
   „Rollen“ und „Zuletzt benutzt“ darf nichts stehen.

   ```bash
   ALTE='compute@developer|@appspot'
   echo "== Rollen"
   gcloud projects get-iam-policy broubook --flatten="bindings[].members" --filter="bindings.members~'$ALTE'" --format="value(bindings.members, bindings.role)"
   echo "== Geplante Jobs unter altem Konto"
   gcloud scheduler jobs list --location=us-central1 --filter="httpTarget.oidcToken.serviceAccountEmail~'$ALTE'" --format="value(name.basename())"
   echo "== Auslöser unter altem Konto"
   gcloud eventarc triggers list --location=- --filter="serviceAccount~'$ALTE'" --format="value(name.basename())"
   echo "== Functions und Dienste unter altem oder unbekanntem Konto"
   gcloud functions list --filter="NOT serviceConfig.serviceAccountEmail~'^(recipebook-functions|firebase-fn-)'" --format="value(name.basename(), serviceConfig.serviceAccountEmail)"
   gcloud run services list --filter="NOT spec.template.spec.serviceAccountName~'^(recipebook-functions|firebase-fn-)'" --format="value(metadata.name, spec.template.spec.serviceAccountName)"
   echo "== Zuletzt benutzt"
   gcloud policy-intelligence query-activity --activity-type=serviceAccountLastAuthentication --project=broubook --limit=unlimited --format="value(fullResourceName.basename(), activity.lastAuthenticatedTime)" | grep -E "$ALTE"
   ```

   **c) Letzte Prüfung vor dem Entziehen.** Liest nur.

   ```bash
   echo "== Auslöser je Konto"
   gcloud eventarc triggers list --location=- --format="value(serviceAccount)" | sort | uniq -c
   echo "== Die letzten Builds je Konto"
   gcloud builds list --region=us-central1 --limit=50 --format="value(serviceAccount.basename())" | sort | uniq -c
   echo "== Virtuelle Maschinen und Cloud-Run-Jobs"
   gcloud compute instances list --quiet --format="value(name, serviceAccounts[].email)"
   gcloud run jobs list --format="value(metadata.name, spec.template.spec.template.spec.serviceAccountName)"
   echo "== Eigene Schlüssel der Standardkonten"
   for konto in 78971303279-compute@developer.gserviceaccount.com broubook@appspot.gserviceaccount.com; do
     gcloud iam service-accounts keys list --iam-account="$konto" --managed-by=user --format="value(name.basename(), validAfterTime)"
   done
   echo "== Letzte Läufe"
   gcloud scheduler jobs list --location=us-central1 --sort-by=~lastAttemptTime --format="table(name.basename():label=JOB, lastAttemptTime.date(tz='Europe/Berlin', format='%d.%m. %H:%M'):label=LETZTER_LAUF, status.code:label=FEHLER)"
   ```

   Weiter geht es, wenn
   - bei den Auslösern kein Standardkonto steht
   - keine virtuelle Maschine und kein Cloud-Run-Job aufgeführt ist (die Meldung, dass Compute Engine nicht eingeschaltet
     ist, heißt dasselbe)
   - kein Schlüssel aufgeführt ist, sonst benutzt vielleicht ein Programm von außen das Konto
   - Jobs, die seit a) gelaufen sind, unter `FEHLER` nichts zeigen (7 heißt, der Aufruf war nicht erlaubt);
     `recoverStuckImportJobs` läuft alle zehn Minuten und zeigt es deshalb als erster

   Eine Nacht abzuwarten ist nicht nötig: Bis auf die Builds benutzt dann nichts mehr das Compute-Standardkonto.

   **d) Dem Compute-Standardkonto alles außer dem Bauen entziehen:** Bearbeiter, den Token-Ersteller und zwei Rollen für
   Auslöser und Aufrufe, die es nicht mehr braucht.

   ```bash
   for rolle in roles/editor roles/iam.serviceAccountTokenCreator roles/run.invoker roles/eventarc.eventReceiver; do
     gcloud projects remove-iam-policy-binding broubook --member="serviceAccount:78971303279-compute@developer.gserviceaccount.com" --role="$rolle" --condition=None --format=none
   done
   ```

   Zurück geht es mit derselben Schleife und `add-iam-policy-binding` statt `remove-iam-policy-binding`. Beides braucht ein
   paar Minuten, bis es wirkt.

   **e) Prüfen:**
   - einen PR mergen, der etwas in `functions/` ändert, und den Deploy ansehen (ohne Änderung überspringt die CLI das
     Bauen, dann beweist ein grüner Deploy nichts)
   - am nächsten Morgen nach 10 Uhr die letzten Läufe aus c) ansehen: Alle Jobs müssen gelaufen sein, außer
     `vorschaubilderNachtragen` (nur dienstags)

   **f) App-Engine-Standardkonto,** wenn der Deploy aus e) durch ist. b) nannte unter „Zuletzt benutzt“ kein Datum (die Auskunft
   reicht etwa 90 Tage zurück, hinkt aber einige Tage nach). Hat es laut c) auch keinen eigenen Schlüssel:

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
