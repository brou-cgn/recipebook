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
