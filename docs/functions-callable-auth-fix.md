# Callable Functions (Gen2): 401 "access token could not be verified" beheben

## Symptom

Bei Aufrufen von Firebase `httpsCallable(...)` auf Gen2 Functions (z. B. `scanRecipeWithAI`) kann ein HTTP 401 auftreten:

- `The request was not authorized to invoke this service.`
- `The access token could not be verified.`

Der Fehler liegt dann weder im Code der Function noch bei Gemini: Cloud Run weist den Aufruf ab, bevor der Code läuft.

## Ursache und Abhilfe (geklärt am 29.12.2026, Tech-Check S24)

Ein `onCall` muss in Cloud Run öffentlich aufrufbar sein: `allUsers` als `roles/run.invoker`, oder die Prüfung ist mit
`invoker-iam-disabled` ganz abgeschaltet. Sonst weist Cloud Run jeden Aufruf aus der App mit 401 oder 403 ab, bevor
unser Code läuft. Wer etwas darf, prüft der Handler über `request.auth`.

- **`invoker: 'public'` im Code bewirkt bei `onCall` nichts**, nur bei `onRequest`. Im Manifest, das die Firebase-CLI
  beim Deploy liest, steht ein Callable als `callableTrigger: {}`; die Angabe kommt dort nie an.
- **Beim Anlegen** einer Function vergibt die CLI den öffentlichen Zugriff von selbst. Scheitert das, gilt die Function
  als fehlgeschlagen. Steht im Deploy-Log „Successful create operation“, ist er gesetzt.
- **Beim Aktualisieren** fasst die CLI den Zugriff eines `onCall` nicht an. Fehlt er einmal, holt ihn kein Deploy nach.

Fehlt er, einmal von Hand setzen: in der Cloud Console beim Cloud-Run-Service „Öffentlichen Zugriff zulassen“, oder

```bash
gcloud functions add-invoker-policy-binding <NAME> \
  --gen2 --region=us-central1 --project=<PROJECT_ID> --member=allUsers
```

Nachgelesen in firebase-tools 13.35.1 und 16.0.1 (`createV2Function` und `updateV2Function` in
`lib/deploy/functions/release/fabricator.js`) und in firebase-functions 7.4.1.

## Diagnose und Kontrolle

Das Skript zeigt je Function, ob sie öffentlich aufrufbar ist. Es liest nur:

```bash
./scripts/audit-functions-invoker.sh <PROJECT_ID> [REGION]
```

Steht dort „NICHT öffentlich“, fehlt der Zugriff: setzen wie oben. Danach **3 bis 5 Minuten warten**, bis die Änderung
am Google Front End ankommt; ein sofortiger Test kann noch denselben 401 zeigen. Dann in der App prüfen (z. B. ein Rezept
per Foto einlesen) oder den nächtlichen Importtest von Hand anstoßen, sein Ergebnis kommt per E-Mail an die Admins:

```bash
gcloud scheduler jobs run firebase-schedule-dailyAiImporterTest-us-central1 \
  --project=<PROJECT_ID> --location=<REGION>
```

## Realer Vorfall: `fetchRecipeHtml` (31.08.2026)

Der nächtliche `dailyAiImporterTest` meldete für `fetchRecipeHtml` den 401 von oben, sichtbar im Log-Explorer als
`POST 401` mit `0 ms` Dauer: Cloud Run hat den Aufruf abgewiesen, bevor er den Code erreichte.

Dienstkonten als Invoker einzutragen (`gcf-admin-robot`, `gcp-sa-cloudfunctions`) half nicht. Ein Firebase-ID-Token
besteht die IAM-Prüfung von Cloud Run nie, egal welche Dienstkonten dort stehen. Das Skript, das genau das tat
(`fix-callable-invoker.sh`), gibt es deshalb nicht mehr (Tech-Check DOC6).

Den Unterschied zeigte der Vergleich mit einer Function, die lief: `scanRecipeWithAI` trug am Cloud-Run-Service die
Annotation `run.googleapis.com/invoker-iam-disabled: 'true'`, die die Prüfung ganz abschaltet, `fetchRecipeHtml` nicht.
Behoben hat es `allUsers` als `roles/run.invoker`, der Befehl steht oben unter „Ursache und Abhilfe“. Die Annotation
einer Function:

```bash
gcloud run services describe <SERVICE_NAME> \
  --region=<REGION> --project=<PROJECT_ID> \
  --format="value(metadata.annotations['run.googleapis.com/invoker-iam-disabled'])"
```
