# Skripte

Werkzeuge für Betrieb, Prüfung und Entwicklung. Einmalige Datenbereinigungen stehen hier nicht mehr, siehe
[Gelaufene Migrationen](#gelaufene-migrationen).

## audit-functions-invoker.sh

Auditiert Gen2 Functions, zugehörige Cloud-Run-Services und `roles/run.invoker` Bindings.
Wertet zusätzlich die Annotation `run.googleapis.com/invoker-iam-disabled` aus und meldet je Service, ob er öffentlich erreichbar ist (`allUsers` oder Prüfung abgeschaltet). Services ohne beides liefern bei Browser-Aufrufen 403, Abhilfe in `docs/functions-callable-auth-fix.md`. Der Hinweis ist zugleich die Warnung, dass Callables auch ohne `allUsers` öffentlich sein können, wenn die Prüfung abgeschaltet ist.

**Usage:**
```bash
./scripts/audit-functions-invoker.sh <PROJECT_ID> [REGION]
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

## ladeIcons.js

Lädt die Icons und Logos der App als Bilddateien nach `icons-out/` (nicht in Git), für Onboarding-Videos, Mockups und
Entwürfe. Liest ohne Anmeldung `buttonIcons` (Originale, bis 800 Pixel breit), `settings/icons` (Anzeigegröße) und
`settings/images` (App-Logo, Favicon). `uebersicht.json` nennt je Schlüssel die Dateien, `bestand.json` enthält die drei
Quellen unverändert, etwa für die lokalen Emulatoren.

**Usage:**
```bash
node scripts/ladeIcons.js [Ordner]
```

## Gelaufene Migrationen

Ist eine Bereinigung gelaufen und geprüft, wird ihr Skript gelöscht (Tech-Check B8): Es passt nach ein paar Monaten nicht
mehr zum Datenmodell, und ein versehentlicher zweiter Lauf schreibt in den echten Bestand. Der Code bleibt in der
Historie, zum Beispiel `git show 105e3492:scripts/migrateMenuPrivat.js`.

| Skript | Was es getan hat | Gelaufen |
|---|---|---|
| `migrateImportQuelle.js` | Importreste aus bestätigten Rezepten entfernt (Tech-Check S33) | 16.12.2026 |
| `migrateKochdauer.js` | Kochdauer aus einer geprüften Liste übertragen | 16.12.2026 |
| `migrateKategoriebilder.js` | Gespeicherte Kategoriebilder aus den Rezepten entfernt (P34) | 21.12.2026 |
| `migrateMenuPrivat.js` | Feld `privat` an alten Menüs nachgetragen (S38) | 21.12.2026 |
| `migrateAutorName.js` | Vor- und Nachnamen (`authorName`) aus den Rezepten entfernt (S39) | 21.12.2026 |
| `loescheFailedWebImports.js` | Alte Import-Protokolle mit Nutzer-IDs gelöscht (S41) | 21.12.2026 |

Ältere Skripte, für die kein Lauf notiert ist (Februar bis Oktober 2026, letzter Stand ebenfalls in `105e3492`):
`updateRecipeCreationDates.js` mit `csvParser.js`, `migrateRecipeGroupIds.js`, `migrateNutritionReferenceStatus.js`,
`migrateNutritionReferenceApprovedAt.js`, `migrateNutritionReferenceRecalcDate.js`, `migrateRecipeLowCarbTag.js` mit
`compareLowCarbBasis.js`, `migrateRemoveIsAdmin.js`. Das Schlagwort „Low Carb“ hält der nächtliche Nährwert-Lauf aktuell.
