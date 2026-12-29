# Handover: Tech-Check-Durchgang vom 28. und 29.12.2026

Übergabe der Session `claude/quirky-maxwell-ywa6lb` an die nächste. Stand: 29.12.2026,
`main` nach PR #4057, App-Version v2.217.40.

## Kurzfassung

- **Auftrag:** Tech-Check-Dashboard aktualisieren und alles umsetzen, was den Eigentümer nicht
  braucht. Je Befund ein PR, dazwischen jeweils mergen und deployen.
- **Ergebnis:** 80 PRs zwischen #3971 und #4057, alle gemergt und deployt. 105 Befunde behoben, 49 davon
  kamen erst während des Durchgangs ins Dashboard.
- **Dashboard:** 281 Befunde, davon 259 behoben, 10 teilweise, 6 offen und 6 positive ohne Aufgabe.
- **Offen:** kein angefangener Code, kein offener PR dieser Session. Keiner der 16 übrigen Befunde geht
  ohne den Eigentümer, eine Zahl aus der Produktion oder einen späteren Zeitpunkt weiter.
- **Abnahme:** Am 29.12. auf dem Endstand alle Bildschirme am Rechner (hell) und auf dem Handy (dunkel)
  fotografiert und durchgesehen, 372 von 379 Bildern, kein Rückschritt. Sechs fehlende Bilder sind
  Freigabe-Seiten mit Wein, die den Functions-Emulator brauchen. Das siebte gibt es nur auf dem Handy;
  das Skript wusste das nicht und ist korrigiert.

Der Stand je Befund steht nur im Dashboard „RecipeBook Tech-Check“ (Link und Pflegeregeln in
`CLAUDE.md`). Dieses Dokument ist eine Momentaufnahme und wird nicht nachgeführt.

## Einstieg für die neue Session

> Lies `docs/handover/claude__quirky-maxwell-ywa6lb.md`, gleiche das Tech-Check-Dashboard mit `main` ab
> und mach mit … weiter.

Die Freigabe, eigene PRs selbst zu mergen, galt nur für diesen Durchgang. Soll sie weiter gelten, muss
der Eigentümer das in der neuen Session sagen.

## Was noch offen ist

In der Reihenfolge, in der es sich lohnt:

| Was | Nächster Schritt | Wer |
|---|---|---|
| S52 GitHub-Sicherheit | Unter Settings › Code security einschalten: Dependabot alerts, Dependabot security updates, Secret scanning, Push protection | Eigentümer, 5 Minuten |
| PR #4043 (Dependabot, nodemailer 11.3.0) | „Update branch“ (er liegt hinter `main`), CI abwarten, mergen. Am nächsten Morgen prüfen, ob die Recalc-Mail kommt | Eigentümer |
| **S15** (mittel), B3, B5 | In einem Zug in der Cloud Console: Dienstkonto für die Functions nach `docs/setup/functions-dienstkonto.md`, eigenes Konto statt `FIREBASE_TOKEN` für den Deploy, Aufräum-Richtlinie für `gcf-artifacts` | Eigentümer, danach Claude (Schalter, Workflow) |
| S16 Einladungen | Im Log von `nightlyGroupInvitationsMigration` nachsehen, ob zuletzt „cleaned 0“ steht. Dann kann die Migration samt Lesezweig weg und die Regel schärfer werden | Eigentümer, danach Claude |
| F24 Übersetzungen | Einstellungen › KI: „Rezepttitel übersetzen“ und „Rezeptinhalte übersetzen“ je einmal starten | Eigentümer |
| S24 Eigene Version | In der App „Eigene Version“ › Beschreibung einarbeiten ausprobieren. Kommt kein Fehler, ist der Befund behoben | Eigentümer |
| **P27** (mittel) Drucklayout | „Umfang wählen“ in `docs/vorhaben/drucklayout.md` entscheiden, danach Stufe 4. Das größte offene Produktthema | Eigentümer, danach Claude |
| **W2** (mittel) Design vor Code | PR #3459 (Hosting-Vorschau, offen seit 18.10.) mergen oder schließen | Eigentümer |
| S50 Name nach Kontolöschung | Der Vorname bleibt an Bewertungen stehen, Vor- und Nachname in den Aufruf-Protokollen. Entscheiden: so lassen oder ersetzen | Eigentümer |
| P33 Wechsel zur Küche | Am iPhone prüfen, ob die Pille in der unteren Navigation noch stockt | Eigentümer |
| F33 Kurze Rezepte | Zehn echte Rezeptseiten importieren. Keine sollte bis zum Bildschirmfoto gehen (`importTage` zählt die Stufe) | Eigentümer |
| K8 Menüfotos | Erst zählen, wie viele Menüs ein eigenes Foto haben. Nur bei vielen lohnt der Umzug nach Storage | Claude, mit Zahl aus der Produktion |
| M5 Content-Security-Policy | Erst als Report-Only ausliefern und live beobachten, dann scharf schalten | Claude, Eigentümer prüft live |
| F37 Node 24 | Im Frühjahr 2027 umstellen, danach den Instagram-Import live prüfen. Für Node 22 gibt es nach dem 30.04.2027 keine Updates mehr, ab dem 31.10.2027 kann Google die Functions abschalten | Claude, Eigentümer prüft live |
| K1 Rezept-Listener | Nichts tun, solange die Lesevorgänge in der Recalc-Mail unter dem Gratis-Kontingent bleiben | – |

## Kontrollen, die erst ab dem 30.12. möglich sind

- **Recalc-Mail vom 30.12.:** Sie muss ankommen (zweiter Nachweis für firebase-admin 14). „Summen
  korrigiert“ steht dann auf 0, einmalig stehen einige „verlinktes Rezept neu berechnet“ darin, und es
  gibt den Abschnitt „KI-Verbrauch in Tokens“.
- **Lesevorgänge je Tag:** Sie sollten nach K7, K3 und #4028 sinken.
- **„Im Trend“ (S42):** zählt Aufrufe jetzt ohne Namen. Mit echten Daten noch nicht nachgerechnet.
- **Collagen gelöschter Menüs (S51):** erster Aufräumlauf in der Nacht zum 30.12.
- **Push und Kurzbefehl-Import:** mit firebase-admin 14 nur live zu prüfen. Anmeldung, Import und Mail
  sind belegt.

## Was Mitglieder merken

- **Ungespeicherte Eingaben** im Rezept- und Menüformular überleben Bereichswechsel, Abbrechen
  („Rückgängig“, 6 Sekunden) und Neustart. Eine neue App-Version wartet, solange etwas offen ist.
- **Ansichten** beginnen oben, „Zurück“ führt an die alte Stelle.
- **Kochmodus und Schließen** gibt es auf dem Handy auch bei Rezepten ohne Bild.
- **Events** lassen sich wieder am Rechner anlegen.
- **„Teilen“ und Bring!** (ohne vorhandenen Link) sehen nur noch Leute, die das Rezept bearbeiten dürfen.
- **Herz und „Veröffentlicht“** wechseln erst, wenn gespeichert ist. Ein Fehler wird angezeigt.
- **Ein Absturz** zeigt eine Meldung statt einer weißen Seite.
- **Menü und Event:** Wer in einem Menü die Gäste ändert, ändert auch die Personenzahl des Events, die
  Mengen können sich also ändern.
- **Neues Logo:** Andere Geräte sehen es nach höchstens einer Stunde.

## Von Claude festgelegt, noch nicht bestätigt

- Geteilte Listen eines gelöschten Kontos gehen an ein anderes Mitglied über, seine Wichtelrunden werden
  gelöscht. Früher gelöschte Konten räumt niemand nachträglich auf.
- Mitglieder einer Liste entscheiden im Kachelmenü des Kochateliers für die ganze Liste.
- Fehlende Programmteile beantwortet Hosting mit 404 statt mit der Startseite. Browser merken sich
  Programmteile zehn Minuten, danach liefert sie der Service Worker.
- Nach einem Rollback müssen betroffene Geräte die App einmal ganz schließen und neu öffnen.

## Nicht geprüft

- **Kein echtes iPhone:** Alles Mobile ist in Chromium mit iPhone-Maßen gemessen. Offen sind vor allem
  die weichgezeichneten Dialog-Hintergründe, die installierte App nach langer Pause (P66) und Hinweise am
  unteren Rand bei geöffneter Tastatur.
- **Kontolöschung (S49)** lief nur gegen die Emulatoren, nie an einem echten Konto.
- **Zwei neue Functions** haben noch keinen Nachweis aus der Produktion: `uebernimmListenAenderungen`
  (Küchentypen und Speisekategorien umbenennen oder löschen, P61) und `ordneZutatenIdsZu` (Moderatoren
  ordnen Zutaten zu, S43). Kommt dort ein 403, fehlt wie bei S24 der öffentliche Zugriff in Cloud Run.
- **Rettung von Eingaben (P73)** deckt `TutorialForm.js` und `EventForm.js` nicht ab.

## Beobachtungen ohne eigenen Befund

- Niemand erfährt, wenn die App bei einem Mitglied abstürzt. Eine Fehlererfassung fehlt.
- **Das Start-JavaScript liegt bei 349,5 von erlaubten 352 kB** (`scripts/startBudget.js`). Der nächste
  Zuwachs im Start lässt die CI scheitern, neue Teile also nachladen.
- `subscribeToRecipes` leert das Kochbuch bei jedem Fehler des Listeners (`callback([])`), in der Praxis
  nur beim Abmelden. Dasselbe Muster steht in `recipeCookDates.js`, `discoverTopics.js`, `faqFirestore.js`,
  `seasonMatrix.js` und `tutorialsFirestore.js`.
- Kontrast: Hellgrau `#999` nur 2,8:1, das aktive Feld der unteren Navigation rund 3:1.
- In den Einstellungen am Rechner kleben Text und Tabellen von „Für dich entdeckt“, „Saisonmatrix“,
  „Nährwerte“ und „Getränkegewichtung“ ohne Abstand an der Seitenleiste (`.settings-content--full`). Das war
  schon vor dem Durchgang so.
- Der Wischstapel im Kochatelier ist nicht per Tastatur bedienbar. `RecipeTypeahead.js` ist es, sagt
  Vorleseprogrammen die Auswahl aber nicht an.
- Scheitert das Speichern eines Rezepts und wird danach abgebrochen, bleiben hochgeladene Fotos liegen.
- Zutaten mit gelöschter Nährwert-Referenz stehen unter Küchenbetrieb › „Fehlende IDs“.
- Nächste Kandidaten zum Zerlegen: `ButtonIconsAdminTab.js` (1.504 Zeilen), `NutritionModal.js` (1.360),
  `DrinkManagementPage.js` (1.335), `PersonalDataPage.js` (37 `useState`). Der Abendplaner ist inzwischen
  der größte Bereich.
- `RecipeList.css` enthält auskommentierte „Liquid Glass“-Regeln des Eigentümers. Sie blieben absichtlich.

## Handwerk für die nächste Session

**Vor dem PR prüfen**

- App: `npm run lint:ci`, `npm run knip`, `npm run test:ci`, `npm run build`, dann `node scripts/startBudget.js`.
- Functions: in `functions/` `npm run lint:ci` und `npm run test:ci`. Regeln: in `rules-tests/` `npm test`.
- Einzelne Jest-Läufe beenden sich oft nicht von selbst: `npx jest --forceExit <pfad>`.
- Ein unerwartetes `console.error` lässt App-Tests scheitern (T7). Erwartete Meldungen kündigt
  `erwarteMeldung('…')` am Anfang des Tests an.
- Regel-Tests und Bilder brauchen Java 25, der Cloud-Container bringt nur Java 21 mit. Die Befehle stehen in
  `docs/setup/screenshots.md` unter „Voraussetzungen“. So am 29.12. ausprobiert: alle 208 Regel-Tests grün,
  Bilder in Ordnung.
- Eine neue Session beginnt ohne installierte Pakete. Wer das nicht jedes Mal abwarten will, hinterlegt Java
  und `npm ci` als Setup-Skript der Cloud-Umgebung (`update_environment`, der Eigentümer muss zustimmen).
- Build ohne Firebase-Zugang: die Variablen `REACT_APP_FIREBASE_*` mit Platzhaltern füllen. Ob die App damit
  startet, prüft `node scripts/startProbe.js`.

**Release-Kette**

PR → CI (drei Jobs, 3 bis 10 Minuten) → Merge (der Branch muss auf dem Stand von `main` sein) → „Auto Version
Bump“ (setzt nur ein Tag) → „Deploy to Firebase Hosting“ (2 bis 10 Minuten). Im Deploy-Log stehen „Die App
startet (…)“ und was Hosting ausliefert. Jede Änderung in `functions/` deployt alle 93 Functions neu;
einzelne Zeilen „Quota Exceeded“ vor „Deploy complete!“ sind normal. Hängt der Version Bump: seinen Lauf mit
`rerun-failed-jobs` neu starten.

**Dashboard pflegen**

1. `git fetch origin main`, Versionen der Datensätze lesen (`db_list` auf `datasets`), `findings` und
   `umsetzungen` herunterladen, `node scripts/techCheckAbgleich.js umsetzungen.json findings.json` ausführen.
2. JSON ändern, mit `upload_asset` hochladen und die Prüfsumme vergleichen. Dann `db_write` mit `update` und
   `ifVersion`: `source.url` auf die neue Datei, `updated.at` auf die echte Uhrzeit. Nie `set`.
3. Andere Sessions schreiben mit: vor jedem Schreiben die Version prüfen und fremde Einträge behalten.
4. Nächste freie IDs: A24, B12, D14, DOC6, F38, K9, M29, P82, S53, T11, V8, W7.

Die Kennzahlen sind am 29.12. nach PR #4057 neu gemessen. Die Zählregeln je Bereich stehen im Datensatz
`features` als `bereiche.js`.
