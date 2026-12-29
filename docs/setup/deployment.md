# Deployment

## Deployment

_Quelle: `DEPLOYMENT.md` (zusammengeführt)._

Die App läuft auf **Firebase Hosting**: <https://broubook.web.app>

> Bis März 2026 lief das Deployment über GitHub Pages
> (`https://brou-cgn.github.io/recipebook`). Dieser Pfad ist abgeschaltet, der
> Workflow gelöscht. Ältere Dokumente im Repository, die noch die
> `github.io`-Adresse nennen, beschreiben diesen abgelösten Stand.

### Die Kette

Ein Deployment wird nicht von Hand angestoßen, sondern fällt am Ende der
normalen Arbeit heraus:

```
Pull Request
    └─> CI  (.github/workflows/ci.yml)
        Tests, Build und Startprobe. Das einzige Tor vor dem Merge.
            │
        Merge auf main
            └─> Auto Version Bump  (.github/workflows/version-bump.yml)
                Bestimmt patch/minor/major aus den Commit-Titeln
                und legt die neue Version als Git-Tag an.
                    │
                └─> Deploy to Firebase Hosting  (.github/workflows/deploy-firebase.yml)
                    Baut mit der frischen Versionsnummer, startet den Build
                    zur Probe und deployt Hosting, Functions, Firestore Rules
                    & Indexes. Danach prüft er, ob die Seite live startet.
```

#### Warum der Deploy am Version Bump hängt und nicht am Merge

Der Bump legt die neue Versionsnummer als Git-Tag an, der Build liest sie dort
und setzt sie als `REACT_APP_VERSION` ein. Hinge der Deploy direkt am Merge, ginge
die App mit der *alten* Versionsnummer live.

Der Deploy-Workflow checkt immer `main` aus und nicht den auslösenden Commit:
So liefert er auch dann den neuesten Stand aus, wenn sich Läufe überholen.

#### Was das für die Testabdeckung heißt

Getestet wird im Pull Request. Danach prüft nichts mehr nach. **Wer direkt auf
`main` pusht, umgeht die Tests und deployt ungeprüft** – `main` sollte sich
ausschließlich durch gemergte Pull Requests bewegen.

### Manuell deployen

Actions → *Deploy to Firebase Hosting* → *Run workflow*. Baut und deployt den
aktuellen Stand von `main`, ohne die Version zu erhöhen. Gedacht für den Fall,
dass ein automatischer Deploy fehlgeschlagen ist.

Zwei Deploys können sich nie überholen: der Workflow läuft in der
Concurrency-Gruppe `firebase-deploy` und bricht laufende Deploys **nicht** ab.
Ein mitten im `firebase deploy` abgebrochener Lauf hinterlässt Hosting,
Functions und Rules in unterschiedlichen Ständen.

### Wann ein Deploy als erfolgreich gilt

Exit-Code 0 der Firebase CLI reicht nicht. Der Schritt verlangt zusätzlich
`Deploy complete!` in der Ausgabe und keine Function, bei der es bei
`failed to … function` geblieben ist (Tech-Check B7). Im Deploy-Lauf 2130 (23.11.2026) endete die CLI nach einem
Kontingent-Fehler (HTTP 429) mit 0, obwohl eine Function auf dem alten Stand
blieb und die neue Hosting-Version nicht freigegeben war. Ein solcher Lauf wird
nach 30 Sekunden wiederholt; unveränderte Functions überspringt die CLI dabei.
Nach drei Versuchen wird der Workflow rot. Die übrigen Wiederholungen fangen nur
bekannte, vorübergehende Fehler der Firebase-APIs ab – seit dem Deploy-Lauf vom
04.12.2026 auch HTTP 500/502 der Functions-API (`Could not update Cloud Run
service`): Dort scheiterte eine einzige Function, die CLI endete vor der
Hosting-Freigabe, und zwei Tage lang lief der alte Client gegen die neuen
Functions.

Das Kontingent greift öfter, wenn mehrere Deploys kurz hintereinander alle
Functions ändern. Die CLI meldet dann `failed to update function`, wartet und
schafft es meist im selben Durchlauf (`Successful update operation`); das zählt
nicht als Fehler.

#### Startet die App auch?

Ein grüner Build heißt nur, dass sich alles übersetzen ließ. Ob die App startet,
sieht erst ein Browser: Fehlt eine Firebase-Einstellung oder stolpert ein Modul
beim Laden, bleibt die Seite weiß. `scripts/startProbe.js` öffnet sie deshalb in
Chrome und wartet, bis die Anmeldung erscheint (Tech-Check B10):

| Wann | Was | Scheitert es |
|---|---|---|
| CI, bei jedem Pull Request | der Build mit Platzhaltern | kein Merge |
| Deploy, vor dem Hochladen | der Build mit den echten Secrets | nichts geht live, die alte Version bleibt |
| Deploy, danach | <https://broubook.web.app>, und zwar der Build von eben (fünf Versuche über gut eine Minute) | Issue mit dem Weg zurück (Rollback, unten) |

Sie öffnet auch einen Direktlink (`/wichteln`). Und sie schreibt ins Log, wie
lange sich Browser was merken dürfen, mit einer Warnung, wenn es nicht stimmt
(Tech-Check B11). Gewollt ist, was in `firebase.json` steht:

- Die Seite selbst immer nachfragen (`no-cache`), auch unter einem Direktlink.
  Sonst sucht ein Gerät nach dem Deploy bis zu eine Stunde lang Programmteile der
  alten Version. Die Regel vergleicht mit der aufgerufenen Adresse, ein neuer
  Direktlink muss also mit hinein.
- Fehlt ein Programmteil unter `/assets/`, kommt ein 404 und nicht die Startseite
  unter seinem Namen.
- Programmteile nur zehn Minuten merken, obwohl sich ihr Name mit dem Inhalt
  ändert: Hosting gibt dem 404 dieselbe Merkzeit. Mit einem Jahr fragt ein Gerät,
  das bei einem Deploy im falschen Augenblick kam, nie wieder nach und bleibt auf
  der alten Version stehen. Langsamer wird dadurch kaum ein Start: Ab dem zweiten
  liefert der Service Worker die Programmteile.

Lokal: `npm run build && node scripts/startProbe.js` (braucht Google Chrome und
die Pakete aus `functions/`; ein anderer Browser über `CHROME_PATH`).

### Wenn ein Deploy rot wird oder ausbleibt

Der Job `hinweis` öffnet das Issue „Deploy fehlgeschlagen“ und weist es dem Konto
zu, dem das Repo gehört; GitHub benachrichtigt dann (in der Voreinstellung per
E-Mail). Weitere rote Läufe kommentieren dasselbe Issue, der nächste grüne
schließt es.

Das gilt auch, wenn der Deploy gar nicht erst beginnt, weil der Version Bump nicht
durchgelaufen ist. Am 29.12.2026 hing dort das Auschecken bis zur Zeitgrenze, und
der Merge blieb liegen (Tech-Check B9). Seitdem versucht der Bump es ein zweites
Mal. Hilft auch das nicht: den Lauf *Auto Version Bump* neu starten (*Re-run failed
jobs*), der Deploy folgt dann von selbst.

Ein roter Deploy ist nicht folgenlos: App, Functions und Regeln stehen womöglich
auf verschiedenen Ständen. Also gleich im Log nachsehen und den Lauf neu starten
(*Re-run failed jobs*) oder von Hand deployen (oben).

### Benötigte Secrets

Settings → Secrets and variables → Actions:

| Secret | Zweck |
|---|---|
| `FIREBASE_TOKEN` | Authentifiziert die Firebase CLI im Deploy |
| `REACT_APP_FIREBASE_API_KEY` | Firebase-Client-Konfiguration im Build |
| `REACT_APP_FIREBASE_AUTH_DOMAIN` | " |
| `REACT_APP_FIREBASE_PROJECT_ID` | " |
| `REACT_APP_FIREBASE_STORAGE_BUCKET` | " |
| `REACT_APP_FIREBASE_MESSAGING_SENDER_ID` | " |
| `REACT_APP_FIREBASE_APP_ID` | " |
| `REACT_APP_FIREBASE_MEASUREMENT_ID` | " |
| `REACT_APP_FIREBASE_VAPID_KEY` | Web-Push-Benachrichtigungen |

Fehlt eines der `REACT_APP_*`-Secrets, baut der Workflow trotzdem durch. Fehlt
die Firebase-Konfiguration, schlägt aber der Start im Browser fehl, die Seite
bliebe leer: Das bemerkt die Startprobe, bevor etwas live geht.

Wie man sie anlegt, steht unten unter „GitHub Secrets einrichten“.

### Wenn ein Deploy fehlschlägt

Der Workflow wiederholt sich **nur** bei bekannter Flakiness der Firebase-APIs
(HTTP 500/502/503, Timeouts beim Ausrollen von Functions, „Failed to list functions").
Jeder inhaltliche Fehler bricht sofort ab, statt dreimal dasselbe zu versuchen.

| Meldung im Log | Bedeutung |
|---|---|
| `Can't release to … is the current active version` | Derselbe Build ist bereits live. Wird als Erfolg gewertet. |
| `HTTP Error: 500` / `502` / `503` / `timed out after` | Firebase-seitig. Wird bis zu 3× wiederholt. |
| Fehler im Build-Schritt | Echter Fehler im Code. Deploy findet nicht statt, die alte Version bleibt live. |
| `Die App startet nicht (http://127.0.0.1…)` | Der Build läuft, die App nicht: meist ein fehlendes Secret. Deploy findet nicht statt, die alte Version bleibt live. |
| `Die App startet nicht (https://broubook.web.app/)` | Schon live und kaputt. Zuerst zurückrollen (unten), dann den Grund suchen. |

Ein fehlgeschlagener Deploy nimmt nichts zurück, ist aber nicht unbedingt
folgenlos: Functions, die vor dem Fehler fertig wurden, laufen schon im neuen
Stand, Hosting bleibt auf dem alten (die CLI gibt Hosting erst am Ende frei).
Client und Functions passen dann nicht zusammen. Ein roter Deploy-Lauf wird
deshalb zügig neu gestartet (Actions → Lauf → *Re-run failed jobs*), nicht bis
zum nächsten Merge liegen gelassen.

### Rollback

Firebase Console → Hosting → Release-Historie → *Rollback* auf einen früheren
Release. Das betrifft ausschließlich Hosting. Functions und Firestore Rules
müssen über einen Revert-Commit und den normalen Weg zurückgerollt werden.

Wer die kaputte Version schon geladen hat, behält sie erst einmal, der Service
Worker liefert sie aus dem Speicher des Geräts. Startet sie noch, holt sie sich
die nächste Version von selbst. Bleibt sie weiß, hilft Neuladen nicht (im Browser
nachgestellt, Tech-Check B10): Die App muss einmal **ganz geschlossen** und neu
geöffnet werden, im Browser heißt das jeder Tab mit ihr.

### Lokal bauen und prüfen

```bash
npm ci
npm run test:ci    # der Lauf, den auch die CI macht
npm run build
npx serve -s build
```

Warum `test:ci` und nicht `npm test`: eine Liste bekannt roter Suites liegt in
`scripts/quarantined-tests.js`. Siehe den Kopf der Datei.

## GitHub Secrets einrichten / Setup GitHub Secrets

_Quelle: `GITHUB_SECRETS_SETUP.md` (zusammengeführt)._

### 🔒 Problem gelöst: Leere Seite beim Deployment

Die leere Seite entstand, weil die Firebase-Konfiguration beim GitHub Actions Deployment fehlte. Dieses Problem wurde durch die Konfiguration von GitHub Secrets behoben.

### ✅ Erforderliche Schritte

Um die Web-App erfolgreich zu deployen, müssen Sie Firebase-Zugangsdaten als GitHub Secrets hinterlegen.

#### 1. Firebase-Zugangsdaten abrufen

1. Gehen Sie zur [Firebase Console](https://console.firebase.google.com/)
2. Wählen Sie Ihr Projekt aus
3. Klicken Sie auf das **Zahnrad-Symbol** (⚙️) → **Projekteinstellungen**
4. Scrollen Sie zu **"Deine Apps"**
5. Wählen Sie Ihre Web-App aus
6. Klicken Sie auf **"Firebase SDK snippet"** → **"Config"**
7. Kopieren Sie die Konfigurationswerte

Sie sollten Werte wie diese sehen:
```javascript
const firebaseConfig = {
  apiKey: "AIzaSy...",
  authDomain: "your-project.firebaseapp.com",
  projectId: "your-project",
  storageBucket: "your-project.firebasestorage.app",
  messagingSenderId: "123456789",
  appId: "1:123456789:web:abc123",
  measurementId: "G-XXXXXXXXXX"
};
```

#### 2. GitHub Secrets hinzufügen

1. Gehen Sie zu Ihrem GitHub Repository: **https://github.com/brou-cgn/recipebook**
2. Klicken Sie auf **Settings** (Einstellungen)
3. Navigieren Sie im linken Menü zu **Secrets and variables** → **Actions**
4. Klicken Sie auf **New repository secret**

Fügen Sie **alle 7 Secrets** einzeln hinzu:

| Secret Name | Wert aus Firebase Config | Beispiel |
|-------------|--------------------------|----------|
| `REACT_APP_FIREBASE_API_KEY` | `apiKey` | `AIzaSy...` |
| `REACT_APP_FIREBASE_AUTH_DOMAIN` | `authDomain` | `your-project.firebaseapp.com` |
| `REACT_APP_FIREBASE_PROJECT_ID` | `projectId` | `your-project` |
| `REACT_APP_FIREBASE_STORAGE_BUCKET` | `storageBucket` | `your-project.firebasestorage.app` |
| `REACT_APP_FIREBASE_MESSAGING_SENDER_ID` | `messagingSenderId` | `123456789` |
| `REACT_APP_FIREBASE_APP_ID` | `appId` | `1:123456789:web:abc123` |
| `REACT_APP_FIREBASE_MEASUREMENT_ID` | `measurementId` | `G-XXXXXXXXXX` |

**Wichtig:** 
- Der **Name** des Secrets muss exakt wie in der Tabelle sein (inklusive `REACT_APP_` Präfix)
- Der **Wert** entspricht dem jeweiligen Wert aus Ihrer Firebase-Konfiguration

#### 3. Deployment auslösen

Nachdem alle Secrets hinzugefügt wurden:

1. Gehen Sie zu **Actions** in Ihrem Repository
2. Wählen Sie den Workflow **"Deploy to Firebase Hosting"**
3. Klicken Sie auf **Run workflow** → **Run workflow**

Oder pushen Sie einfach eine Änderung zum `main`-Branch:
```bash
git commit --allow-empty -m "Trigger deployment with Firebase secrets"
git push origin main
```

#### 4. Überprüfung

Nach erfolgreichem Deployment (grüner Haken ✅ bei Actions):
- Öffnen Sie **https://broubook.web.app/**
- Die Web-App sollte nun korrekt geladen werden
- Sie sollten die Login-Seite sehen

### ❓ Problemlösung

**Problem: Secrets wurden hinzugefügt, aber die Seite ist immer noch leer**
- Lösung: Stellen Sie sicher, dass das Deployment nach dem Hinzufügen der Secrets erneut ausgeführt wurde
- Überprüfen Sie die Action-Logs auf Fehler

**Problem: Build schlägt fehl**
- Lösung: Überprüfen Sie, dass alle 7 Secret-Namen korrekt geschrieben sind (mit `REACT_APP_` Präfix)
- Stellen Sie sicher, dass die Werte korrekt aus der Firebase Console kopiert wurden

**Problem: Login funktioniert nicht**
- Lösung: Überprüfen Sie in der Firebase Console, ob die Authentifizierung (Authentication) aktiviert ist
- Stellen Sie sicher, dass die Email/Password-Anmeldemethode aktiviert ist

## Versionierung

_Quelle: `VERSIONING.md` (zusammengeführt), am 29.12.2026 an den heutigen Ablauf angepasst._

Die Version hat das Format `MAJOR.MINOR.PATCH`, z. B. 2.30.1. In der App steht sie im Menü unten rechts.

Sie lebt nur als Git-Tag (`v2.30.1`). Einen Commit dafür gibt es nicht, denn ein Ruleset mit Pflicht-PR würde ihn
blockieren, und die Version in der `package.json` wird nicht mehr gepflegt. Von Hand ist nichts zu tun: Bei jedem Merge
auf `main` legt der Workflow *Auto Version Bump* den nächsten Tag an. Wie weit die Version springt, entscheiden die
Commit-Titel seit dem letzten Tag; der größte Sprung gewinnt.

| Titel beginnt mit | Sprung | Beispiel |
|---|---|---|
| `feat!:`, `fix!:` oder enthält `BREAKING CHANGE` | Major | 2.30.1 → 3.0.0 |
| `feat:` | Minor | 2.30.1 → 2.31.0 |
| `fix:`, `chore:`, `refactor:`, `docs:` oder ohne Präfix | Patch | 2.30.1 → 2.30.2 |

Welches Präfix wann passt, steht in `AGENTS.md` unter „Versionierung“.

**Bewusst springen**, auch ohne passenden Titel: Actions → *Auto Version Bump* → *Run workflow* und bei `bump_type`
patch, minor oder major wählen. Nie `npm version` benutzen und keine lokalen Tags hochladen (`git push --tags`): Der
nächste Bump zählt vom jüngsten Tag weiter.

**Es kam keine neue Version:** siehe „Wenn ein Deploy rot wird oder ausbleibt“.
