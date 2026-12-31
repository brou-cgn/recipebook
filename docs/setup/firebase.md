# Firebase einrichten

Stand: 31.12.2026. Diese Seite sagt, was die App von Firebase braucht, wie man sie lokal damit startet und wie man ein eigenes
Projekt aufsetzt. Das echte Projekt heißt `broubook` und läuft; daran ist nach dieser Anleitung nichts zu tun. Die Schritte
für ein neues Projekt sind aus dem Code zusammengestellt und an keinem neuen Projekt durchgespielt.

| Dienst | Wofür |
|---|---|
| Firestore | alle Daten; auf dem Gerät liegt eine Kopie für den Betrieb ohne Netz (`src/firebase.js`) |
| Authentication | Anmeldung mit E-Mail und Passwort, dazu anonym für „Als Gast anmelden“ |
| Cloud Functions | Registrierung, Import, KI, Freigabe-Links, Mails, Nachtläufe ([Übersicht](../../functions/README.md)) |
| Storage | Fotos |
| Cloud Messaging | Push-Mitteilungen |
| Hosting | die App selbst ([Deployment](deployment.md)) |

Wer was lesen und schreiben darf, steht in [Zugriffsregeln](../architecture/security.md).

## Lokal starten

**Gegen die Emulatoren, ohne Firebase-Projekt:** `scripts/screenshots/run.sh` startet sie mit Testdaten und fotografiert die
App ([Screenshots](screenshots.md)). Die Tests (`npm run test:ci`) brauchen gar kein Firebase.

**Gegen ein Firebase-Projekt:**

1. Node 24 installieren (wie in der CI), dann `npm ci`.
2. `.env.example` nach `.env.local` kopieren und die Werte aus der [Firebase-Konsole](https://console.firebase.google.com/)
   eintragen: Projekteinstellungen, „Meine Apps“. `.env.local` steht in `.gitignore` und kommt nie ins Repo.
3. `npm start`, die App läuft unter <http://localhost:3000>.

Achtung: Mit den Werten von `broubook` arbeitet die lokale App auf den echten Daten.

## Eigenes Projekt aufsetzen

1. **Projekt anlegen** in der Firebase-Konsole, Tarif Blaze (Cloud Functions gibt es nur dort), und darin eine Web-App
   registrieren.
2. **Firestore anlegen**, im Produktionsmodus, Standort in Europa. Er lässt sich später nicht ändern.
3. **Anmeldung einschalten:** Authentication, Anmeldemethoden „E-Mail/Passwort“ und „Anonym“.
4. **Storage anlegen.**
5. **Push:** Projekteinstellungen, Cloud Messaging, Web-Push-Zertifikat erzeugen. Der öffentliche Schlüssel ist
   `REACT_APP_FIREBASE_VAPID_KEY`.
6. **Projektnamen ersetzen.** `broubook` steht an mehreren Stellen fest im Code, unter anderem in `firebase.json`,
   `storage-cors.json`, `.github/workflows/deploy-firebase.yml` und `functions/shared/runtimeOptions.js`. Alle zeigt
   `git grep broubook -- . ':!docs'`.
7. **Dienstkonto der Functions anlegen**, mit den Rollen aus [Dienstkonto](functions-dienstkonto.md).
8. **Secrets der Functions setzen**, jedes mit `firebase functions:secrets:set <NAME> --project <PROJEKT-ID>`:
   `GEMINI_API_KEY`, `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASSWORD`, `SMTP_FROM` und `WEB_API_KEY` (der `apiKey` der
   Web-App, für den täglichen Test der Importe).
9. **Regeln, Indizes und Functions ausliefern:**

   ```bash
   (cd functions && npm ci)
   firebase deploy --only firestore:rules,firestore:indexes,storage,functions --project <PROJEKT-ID>
   ```

   Die Regeln kommen immer aus `firestore.rules` und `storage.rules`, nie von Hand in der Konsole. `storage.rules` liest die
   Rolle aus Firestore; das muss man einmal erlauben, die CLI fragt danach.
10. **CORS für Storage setzen** (unten).
11. **GitHub Secrets** für Build und Deploy: Liste in [Deployment](deployment.md#benötigte-secrets).

## Erstes Konto

Das erste Konto, das sich registriert, wird Admin, alle weiteren bekommen die Rolle `read`. Das Profil legt die Function
`createUserProfile` an; ohne ausgelieferte Functions scheitert deshalb jede Registrierung. Rollen vergeben Admins in der App
unter Einstellungen, „Benutzerverwaltung“.

## CORS für Storage

Ohne diese Einstellung lädt der Browser Fotos nicht überall und meldet CORS-Fehler. Welche Adressen dürfen, steht in
`storage-cors.json`. Nach einer Änderung dort, mit dem [Google Cloud SDK](https://cloud.google.com/sdk/docs/install):

```bash
gcloud auth login
./scripts/deploy-cors.sh
```

Das Skript nimmt den Bucket `broubook.firebasestorage.app` und zeigt danach, was gilt. Für ein anderes Projekt den Namen darin
ändern; er steht in der Firebase-Konsole unter Storage. Bei „403“ fehlt dem angemeldeten Konto die Rolle „Storage-Administrator“.

## Datensicherung

Die Datenbank von `broubook` wird täglich und wöchentlich gesichert. Eingerichtet ist das seit dem 30.12.2026 in Google Cloud,
nicht im Repo. Nachsehen, in der Cloud Shell:

```bash
gcloud firestore backups schedules list --database='(default)' --project broubook
gcloud firestore backups list --project broubook
```

Ein neues Projekt hat keine Sicherung, bis jemand sie einrichtet (`gcloud firestore backups schedules create --help`).

## Wenn etwas nicht geht

| Meldung | Ursache |
|---|---|
| `Firebase configuration is missing` | `.env.local` fehlt oder ist unvollständig. Nach einer Änderung `npm start` neu starten. |
| `auth/operation-not-allowed` | Die Anmeldemethode ist nicht eingeschaltet (Schritt 3). |
| `Missing or insufficient permissions` | Die Regeln erlauben den Zugriff nicht oder sind nicht ausgeliefert. Was gilt, steht in [Zugriffsregeln](../architecture/security.md). |
| 401 oder 403 beim Aufruf einer Function | siehe [Callable Functions](../functions-callable-auth-fix.md) |
| Weiße Seite nach einem Deploy | siehe [Deployment](deployment.md#wenn-ein-deploy-fehlschlägt) |
