# Scripts Directory

This directory contains utility scripts for managing recipe data.

## updateRecipeCreationDates.js

Script to update recipe creation dates in Firestore based on the `ImportDatum.csv` file.

**Usage:**
```bash
node scripts/updateRecipeCreationDates.js
```

**Prerequisites:**
- Firebase service account key (`serviceAccountKey.json`) in the root directory
- `ImportDatum.csv` file in the root directory

See [IMPORTDATUM_GUIDE.md](../docs/archive/IMPORTDATUM_GUIDE.md) for detailed instructions.

## csvParser.js

Pure JavaScript module for parsing the `ImportDatum.csv` file. Used by `updateRecipeCreationDates.js`.

**Features:**
- Parses semicolon-separated CSV files
- Validates German date format (DD.MM.YYYY)
- Skips invalid entries
- No external dependencies

**Exports:**
- `parseCSV(filePath)` - Parse CSV file and return array of recipe data

## migrateNutritionReferenceApprovedAt.js

One-time migration for `nutritionReferences`: sets `approvedAt` for entries with status `Freigegeben` where the field is still missing.

**Usage:**
```bash
node scripts/migrateNutritionReferenceApprovedAt.js [--dry-run]
```

## migrateRemoveIsAdmin.js

One-time migration: removes the legacy `isAdmin` field from all `users` documents. `role == 'admin'` is the only admin marker. Must run **before** deploying the functions and rules that no longer read `isAdmin`. Users with `isAdmin: true` but another role are listed; they are only promoted with `--promote-legacy-admins`.

**Usage:**
```bash
node scripts/migrateRemoveIsAdmin.js                 # dry run
node scripts/migrateRemoveIsAdmin.js --apply         # remove the field
node scripts/migrateRemoveIsAdmin.js --apply --promote-legacy-admins
```

## migrateImportQuelle.js

Migration A der Base64-Bereinigung (Tech-Check S33, P34, F26). Räumt bestätigte Rezepte auf, die noch Reste ihres Imports tragen:
- `importSource` entfernen.
- `sourceUrl` aus `importSource.url` nachtragen, wenn es leer ist. Die Regel ist dieselbe wie im Formular: nur http(s), keine Token-Links.
- Einen Importstatus entfernen, den ein später Import-Fehler auf ein schon bestätigtes Rezept geschrieben hat.
- Ein Vorschaubild (`imageThumbnail`) als Base64 entfernen.

Unfertige Importe (`isTemp == true`) bleiben unverändert und stehen als übersprungen in der Ausgabe. `updatedAt` bleibt unverändert, geschrieben werden nur diese Felder. Ein Rezept, das sich seit dem Lesen geändert hat, wird nicht überschrieben, sondern als Fehler gelistet. Ein zweiter Lauf findet nichts mehr.

**Usage** (Application Default Credentials oder `GOOGLE_APPLICATION_CREDENTIALS`):
```bash
node scripts/migrateImportQuelle.js --projekt broubook                      # Dry-Run, alle Rezepte
node scripts/migrateImportQuelle.js --projekt broubook --nur <id>           # Dry-Run, ein Rezept
node scripts/migrateImportQuelle.js --projekt broubook --nur <id> --apply   # erst ein Rezept schreiben
node scripts/migrateImportQuelle.js --projekt broubook --apply              # dann den Rest
node scripts/migrateImportQuelle.js --projekt broubook --wiederherstellen <sicherung.json> [--apply]   # Rückweg
```

**Sicherung:** Vor jedem Schreiben legt das Skript die vollständigen betroffenen Rezepte als JSON ab. Standardort ist `~/recipebook-sicherungen/migration-a-<Zeit>.json`, ein anderer Ort geht mit `--sicherung <datei>`.
- Die Datei enthält Fotos aus Importen und darf nicht ins (öffentliche) Repo. Ein Pfad im Repo wird abgelehnt, eine vorhandene Datei nie überschrieben, die Datei ist nur für den Eigentümer lesbar (600).
- Der Rückweg schreibt nur die Felder zurück, die die Migration geändert hat, und nur, solange sie seitdem unverändert sind.
- Die Sicherung nach der Prüfung des Laufs löschen.
- Die BigQuery-Erweiterung behält die alten Fassungen zusätzlich in `recipes_raw_changelog` (Spalten `data` und `old_data`, Tech-Check S34).

## migrateAutorName.js

Entfernt das alte Feld `authorName` aus den Rezepten (Tech-Check S39). Der frühere CSV-Import schrieb den Autor als Vor- und Nachnamen ins Rezept; die App liest das Feld nicht (sie löst `authorId` auf). Seit S39 schreibt der Import es nicht mehr und die Functions liefern es nicht aus (`functions/shared/rezeptAusgabe.js`).

Geschrieben wird nur `authorName` (gelöscht, auch wenn leer), `updatedAt` bleibt unverändert. Die Ausgabe nennt Titel, IDs und Zahlen, keine Namen. Ein Rezept, das sich seit dem Lesen geändert hat, wird nicht überschrieben, sondern als Fehler gelistet. Ein zweiter Lauf findet nichts mehr.

**Usage** (Application Default Credentials oder `GOOGLE_APPLICATION_CREDENTIALS`):
```bash
node scripts/migrateAutorName.js --projekt broubook                      # Dry-Run, alle Rezepte
node scripts/migrateAutorName.js --projekt broubook --nur <id>           # Dry-Run, ein Rezept
node scripts/migrateAutorName.js --projekt broubook --nur <id> --apply   # erst ein Rezept schreiben
node scripts/migrateAutorName.js --projekt broubook --apply              # dann den Rest
node scripts/migrateAutorName.js --projekt broubook --wiederherstellen <sicherung.json> [--apply]   # Rückweg
```

**Sicherung:** Vor jedem Schreiben legt das Skript ID, Titel und den bisherigen `authorName` je Rezept als JSON ab (`~/recipebook-sicherungen/autorname-<Zeit>.json`, sonst `--sicherung <datei>`). Sie enthält Namen: nicht ins Repo (wird abgelehnt), nach der Prüfung des Laufs löschen. Die alten Fassungen im BigQuery-Export (`recipes_raw_changelog`) ändert das Skript nicht, die bereinigt S34.

## loescheFailedWebImports.js

Löscht den Altbestand der Sammlung `failedWebImports` (Fahrplan zum Abendplaner, Paket 4, PR 3; Tech-Check S41). Seit PR 3 schreibt niemand mehr dorthin, das Import-Protokoll ohne Personenbezug steht in `importTage` und `importFehlschlaege` (`functions/shared/importProtokoll.js`). Die alten Einträge enthalten Nutzer-IDs, Links, Titel und Fehlertexte; Entscheidung des Eigentümers vom 21.12.2026: alles löschen, ohne Sicherung. Erst nach dem Deploy von PR 3 ausführen.

**Usage** (Application Default Credentials oder `GOOGLE_APPLICATION_CREDENTIALS`):
```bash
node scripts/loescheFailedWebImports.js --projekt broubook           # Dry-Run: zählt nur
node scripts/loescheFailedWebImports.js --projekt broubook --apply   # löscht alles in Stapeln zu 400
```

Die Ausgabe nennt nur Zahlen. Ein zweiter Lauf findet nichts mehr; Exit-Code 1, wenn nach dem Löschen noch Einträge übrig sind.

## migrateKochdauer.js

Überträgt eine Kochdauer-Vorschlagsliste (CSV) auf die Rezepte. Geschrieben wird nur `kochdauer`, `updatedAt` bleibt unverändert.

**Liste:** Die Spalten heißen „Rezept“, „Kochdauer alt“, „Kochdauer neu“, „Übernehmen“ und „Rezept-ID“. Die Reihenfolge ist egal, weitere Spalten werden ignoriert. Die Datei kann mit Semikolon, Komma oder Tabulator getrennt sein und ein BOM haben, also auch ein de-DE-Export mit WAHR/FALSCH. Ein Häkchen in „Übernehmen“ ist TRUE, WAHR, ja oder x. „780,0“ und „780.0“ werden als 780 gelesen.

**Prüfung vorab:** Bevor das Skript etwas liest oder schreibt, bricht es mit Zeilennummer ab (wie in der Tabelle, die Kopfzeile ist Zeile 1), wenn:
- eine Spalte fehlt,
- eine Rezept-ID doppelt ist,
- eine Zeile mit Häkchen keine ID hat,
- „Kochdauer neu“ in einer Zeile mit Häkchen keine ganze Zahl von 1 bis 1000 ist,
- „Kochdauer alt“ weder leer noch eine ganze Zahl ist,
- „Übernehmen“ einen unbekannten Wert hat,
- `--nur <id>` nicht in der Liste steht.

„1.000“ ist mehrdeutig und führt ebenfalls zum Abbruch.

**Je Zeile mit Häkchen:** Gelesen werden nur `title`, `kochdauer` und `isTemp`.
- Fehlt das Rezept oder ist es ein unfertiger Import (`isTemp`), wird es übersprungen.
- Steht der neue Wert schon drin, passiert nichts.
- Steht noch der alte Wert drin, wird der neue geschrieben.
- Steht etwas anderes drin, wird es als „inzwischen geändert“ übersprungen.
- Ein Rezept, das sich zwischen Lesen und Schreiben ändert, wird nicht überschrieben, sondern als Fehler gelistet.

Die Ausgabe ist im Probelauf und beim Schreiben gleich: eine Tabelle mit Zeile, Rezept, Kochdauer alt, Kochdauer neu und Status, danach die Summen je Status.

**Usage** (Application Default Credentials oder `GOOGLE_APPLICATION_CREDENTIALS`):
```bash
node scripts/migrateKochdauer.js --projekt broubook --liste <datei.csv>                        # Probelauf
node scripts/migrateKochdauer.js --projekt broubook --liste <datei.csv> --nur <id> --apply     # erst ein Rezept
node scripts/migrateKochdauer.js --projekt broubook --liste <datei.csv> --apply                # dann alle mit Häkchen
node scripts/migrateKochdauer.js --projekt broubook --wiederherstellen <sicherung.json> [--apply]   # Rückweg
```

**Sicherung:** Vor dem Schreiben legt das Skript ID, Titel, alten und neuen Wert als JSON ab, unter `~/recipebook-sicherungen/kochdauer-<Zeit>.json` oder an dem Ort aus `--sicherung <datei>`. Es gelten dieselben Regeln wie bei `migrateImportQuelle.js`: nicht im Repo, nie überschreiben, Rechte 600. Jeder Schreiblauf legt eine eigene Sicherung an. Der Rückweg setzt den alten Wert zurück oder löscht das Feld, wenn es vorher fehlte. Er tut das nur, solange noch der neue Wert drinsteht.

Liste und Sicherung enthalten echte Titel und IDs und gehören nicht ins öffentliche Repo.

## migrateKategoriebilder.js

Migration B der Base64-Bereinigung (Tech-Check P34). Entfernt gespeicherte Kategoriebilder aus den Rezepten. Seit PR 2a leitet die App das Kategoriebild bei der Anzeige ab, seit PR 2b schreibt sie es nicht mehr ins Rezept.
- Ein Bild in `image` oder `images` wird entfernt, wenn es **exakt** einem Bild aus `categoryImages` entspricht. Ohne eigenes Foto bleiben `image: ""` und `images: []`, wie beim Speichern in der App.
- Eigene Fotos bleiben unverändert. Fällt das Standardbild weg, wird das erste eigene Foto Standard.
- Ändert sich das Hauptbild, wird das Vorschaubild zum Teilen (`imageThumbnail`) entfernt, wie beim Speichern in der App.
  - Die Datei in Storage wird nur gelöscht, wenn sie beim Teilen dieses Rezepts erzeugt wurde (`thumbnails/<Rezept-ID>_…`) und kein anderes Rezept auf sie verweist. Sonst bleibt sie, mit Grund in der Ausgabe.
  - Ein geteilter Link zeigt danach das Vorschaubild der Kategorie.
- Base64-Bilder ohne Treffer in `categoryImages` werden nicht geändert, sondern gemeldet (Feld, Typ, Größe, Kurz-Hash). Ein Rezept, das neben einem Kategoriebild noch so ein Bild trägt, bleibt ganz unverändert.
- Unfertige Importe (`isTemp`) bleiben unverändert.

Geschrieben werden nur `image`, `images` und `imageThumbnail`, `updatedAt` bleibt unverändert. Jedes Schreiben setzt voraus, dass das Rezept seit dem Lesen unverändert ist. Ändert die App zwischendurch ein anderes Feld, liest das Skript neu und versucht es noch einmal. Ändert sie ein Bildfeld, wird das Rezept nicht überschrieben, sondern als Fehler gelistet. Ein zweiter Lauf findet nichts mehr.

**Titelübersetzung:** Der Trigger `uebersetzeRezeptTitel` übersetzt bei jedem Schreiben neu, wenn die Übersetzung eines Rezepts veraltet ist.
- Deshalb zählt der Probelauf die zu schreibenden Rezepte mit veralteter Übersetzung. Es gilt dieselbe Regel wie im Trigger.
- Geschrieben wird nur, wenn es 0 sind. Sonst bricht `--apply` vor der Sicherung ab (Exit 1).
- Vorher in den Einstellungen „Titelübersetzungen nachtragen“ ausführen.

**Lesen in kleinen Antworten:** Bei Migration A blieb die Cloud Shell bei großen Antworten hängen. Deshalb liest das Skript in drei Schritten:
1. Die Kategoriebilder einzeln.
2. Die Rezeptliste seitenweise, nur mit IDs und kleinen Feldern.
3. Jedes Rezept einzeln, nur mit den Bildfeldern.

Jeder Zugriff hat ein Zeitlimit (Standard 30 s, `--zeitlimit <s>`) und bis zu 4 Versuche mit wachsender Pause. Kommt ein Schreiben trotz Zeitüberschreitung an, zählt es als geschrieben. Der Fortschritt steht alle 25 Rezepte in der Ausgabe, beim Schreiben bei jedem Rezept.

**Neue Verbindung:** In Migration A wurden Läufe in der Cloud Shell mit jedem Rezept langsamer, ein neuer Prozess lief sofort wieder.
- Das Skript nimmt deshalb alle 20 Rezepte und nach jeder Zeitüberschreitung einen neuen Firestore-Client. Der alte wird im Hintergrund geschlossen.
- Jeder Client hat einen eigenen Verbindungspool (`grpc.use_local_subchannel_pool`). Ohne diese Einstellung teilen sich alle Clients eines Prozesses dieselbe TCP-Verbindung, und ein neuer Client hilft nicht.
- Am Ende steht die Zahl der Verbindungen in der Ausgabe.

**Zwischenstand:** Der Probelauf merkt sich je Rezept die Entscheidung, ohne Bilddaten und Titel.
- Der Zwischenstand liegt unter `~/recipebook-sicherungen/migration-b-<Projekt>-zwischenstand.jsonl` oder an dem Ort aus `--zwischenstand <datei>`. Er enthält IDs, Updatezeit, Aktion und Feldnamen, Rechte 600. Ein Pfad im Repo wird abgelehnt.
- Ein neuer Start liest nur Rezepte neu, deren Updatezeit sich geändert hat. Nach einem Abbruch geht es also beim nächsten offenen Rezept weiter.
- Ändern sich die Kategoriebilder oder das Projekt, beginnt der Zwischenstand neu. Mit `--neu` geht das auch von Hand.
- Vor dem Schreiben liest das Skript jedes Rezept trotzdem frisch.
- Den Zwischenstand nach der Migration löschen.

**Lesefehler:** Konnte ein Rezept auch nach allen Versuchen nicht gelesen werden, löscht der Lauf ab dann keine Vorschaubild-Dateien mehr.
- Das gilt für den ganzen Lauf, wenn es beim Prüfen passiert, sonst ab dem Fehler.
- Die Rezepte werden trotzdem bereinigt. Die Dateien bleiben in der Sicherung als offen vermerkt, `--fortsetzen <ordner>` holt sie in einem Lauf ohne Lesefehler nach.
- Grund: Ohne vollständiges Lesen ist nicht sicher, dass kein anderes Rezept auf die Datei verweist.

**Ende:** Ein vollständiger Lauf endet mit der Zeile `ENDE: fertig, ohne Fehler` (Exit 0) oder `ENDE: fertig, mit Fehlern oder Offenem` (Exit 1). Endet der Prozess ohne diese Zeile, ist der Exit-Code 1, mit `ABBRUCH` auf stderr. Dann denselben Aufruf neu starten.

**Usage** (Application Default Credentials oder `GOOGLE_APPLICATION_CREDENTIALS`):
```bash
node scripts/migrateKategoriebilder.js --projekt broubook                                  # Probelauf, alle Rezepte
node scripts/migrateKategoriebilder.js --projekt broubook --nur <id>[,<id>…] --apply       # erst ein Rezept schreiben
node scripts/migrateKategoriebilder.js --projekt broubook --apply                          # dann den Rest
node scripts/migrateKategoriebilder.js --projekt broubook --apply --fortsetzen <ordner>    # nach einem Abbruch
node scripts/migrateKategoriebilder.js --projekt broubook --wiederherstellen <ordner> [--nur <id>[,<id>…]] [--apply]   # Rückweg
```

Mit `--nur` (eine oder mehrere IDs, durch Komma getrennt) liest das Skript nur diese Rezepte einzeln. Die Verweise auf Storage-Dateien kommen aus `imageThumbnail` in der kleinen Rezeptliste, sind also trotzdem vollständig. Eine unbekannte ID bricht ab.

**Nach einem Abbruch:**
- `--fortsetzen <ordner>` schreibt in dieselbe Sicherung weiter, macht beim nächsten offenen Rezept weiter und holt Datei-Löschungen nach, die ein früherer Lauf nicht mehr geschafft oder wegen eines Lesefehlers zurückgestellt hat.
- Ein einfacher neuer Lauf ist ebenso sicher, er lässt nur solche Dateien liegen.
- Der Befehl zum Fortsetzen steht am Ende der Ausgabe, wenn etwas offen ist.

**Sicherung:** ein Ordner, standardmäßig `~/recipebook-sicherungen/migration-b-<Zeit>/`, sonst an dem Ort aus `--sicherung <ordner>`.
- Vor dem Schreiben eines Rezepts hängt das Skript dessen alte Werte an `rezepte.jsonl` an. Eine zu löschende Vorschaubild-Datei legt es mit Metadaten unter `dateien/` ab.
- `protokoll.jsonl` hält fest, was geschrieben und gelöscht ist.
- Der Ordner enthält echte Titel, IDs und Bilder und darf nicht ins (öffentliche) Repo. Ein Pfad im Repo wird abgelehnt, ein vorhandener Ordner nie überschrieben (außer mit `--fortsetzen`). Der Ordner hat die Rechte 700, die Dateien 600.
- Ohne zu ändernde Rezepte legt `--apply` keine Sicherung an.
- Der Rückweg arbeitet je Rezept ganz oder gar nicht: nur solange `image`, `images` und `imageThumbnail` noch so sind, wie die Migration sie hinterlassen hat.
  - Er lädt gelöschte Vorschaubild-Dateien mit Inhalt und Metadaten wieder hoch und gibt sie wieder frei.
  - Ein zweiter Rückweg ändert nichts mehr.
- Die Sicherung nach der Prüfung des Laufs löschen, ebenso den Zwischenstand.
- Die BigQuery-Erweiterung behält die alten Fassungen zusätzlich in `recipes_raw_changelog`.

## migrateMenuPrivat.js

Trägt das Feld `privat` in Menüs nach (Tech-Check S38). Die App zeigte ein Menü ohne `privat` als öffentlich; seit S38 lesen Mitglieder fremde Menüs nur mit `privat == false` (`firestore.rules`), und die App fragt genau das ab. **Vor dem Deploy der neuen Regeln laufen lassen**, sonst verschwinden solche Menüs für alle außer Autor und Admins.

Fehlt `privat`, ist es `null` oder leer, wird es `false`; ein anderer gefüllter Wert wird `true` (wie `!menu.privat` in der App bisher). `true` und `false` bleiben. `updatedAt` bleibt unverändert, ein seit dem Lesen geändertes Menü wird nicht überschrieben, ein zweiter Lauf findet nichts mehr.

**Usage** (Application Default Credentials oder `GOOGLE_APPLICATION_CREDENTIALS`):
```bash
node scripts/migrateMenuPrivat.js --projekt broubook                      # Dry-Run, alle Menüs
node scripts/migrateMenuPrivat.js --projekt broubook --nur <id> --apply   # erst ein Menü schreiben
node scripts/migrateMenuPrivat.js --projekt broubook --apply              # dann den Rest
node scripts/migrateMenuPrivat.js --projekt broubook --wiederherstellen <sicherung.json> [--apply]   # Rückweg
```

**Sicherung:** ID, Name und alter Wert von `privat` je Menü unter `~/recipebook-sicherungen/menue-privat-<Zeit>.json` (oder `--sicherung <datei>`), nicht im Repo, nach der Prüfung löschen.

## audit-functions-invoker.sh

Auditiert Gen2 Functions, zugehörige Cloud-Run-Services und `roles/run.invoker` Bindings.
Wertet zusätzlich die Annotation `run.googleapis.com/invoker-iam-disabled` aus und meldet je Service, ob er öffentlich erreichbar ist (`allUsers` oder Prüfung abgeschaltet). Services ohne beides liefern bei Browser-Aufrufen 403. Der Hinweis ist zugleich die Warnung, dass Callables auch ohne `allUsers` öffentlich sein können, wenn die Prüfung abgeschaltet ist.

**Usage:**
```bash
./scripts/audit-functions-invoker.sh <PROJECT_ID> [REGION]
```

## fix-callable-invoker.sh

Nicht-destruktiver IAM-Fix für callable (`onCall`) Functions in Gen2.
Ergänzt fehlende Invoker-Principal(s), ohne bestehende Bindings zu löschen.

**Usage:**
```bash
./scripts/fix-callable-invoker.sh <PROJECT_ID> [REGION] [FUNCTIONS|all-callables]
```

## setup-function-error-alert.sh

Legt in Cloud Monitoring eine Mail-Warnung an, wenn eine Cloud Function mit HTTP 5xx endet
oder ungefangen abstürzt (Tech-Check F18). Läuft außerhalb des App-Codes, fällt also nicht
mit aus, wenn z. B. `firebase-admin` kaputt ist. Höchstens eine Mail pro Stunde.
Einmalig in der Cloud Shell ausführen; erneutes Ausführen aktualisiert die Regel.

**Usage:**
```bash
./scripts/setup-function-error-alert.sh <MAIL_ADRESSE> [PROJECT_ID]
```

## techCheckAbgleich.js

Abgleich des Dashboards „RecipeBook Tech-Check“ mit `main` (Tech-Check W6). Meldet Einträge in den Datensätzen `umsetzungen` und `findings`, die noch einen Stand vor dem Merge nennen („Branch …, noch kein PR“, „PR #… (offen, …)“), obwohl der Branch bzw. PR gemergt ist. Nennt ein Eintrag einen Commit, zählt er nur als gemergt, wenn dieser Commit auf `main` liegt.

**Usage:**
```bash
git fetch origin main            # im flachen Klon: git fetch --unshallow origin main
node scripts/techCheckAbgleich.js umsetzungen.json findings.json
```

Die beiden JSON-Dateien sind die Datensätze des Dashboards (Blob-ID aus `datasets/<id>.source.url`, Download per Artifact read mit `path`). Exit-Code 1, wenn veraltete Einträge gefunden wurden. Regel dazu: `CLAUDE.md`, Abschnitt Tech-Check.
