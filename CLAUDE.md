# Projektregeln

Die verbindlichen Regeln für alle Agenten (Claude, Copilot, Codex u. a.) stehen in
**`AGENTS.md`** — dort ergänzen, nicht hier. Diese Datei enthält nur, was
zusätzlich Claude-spezifisch oder ein laufendes Vorhaben ist.

## Löschaktionen
Jede Löschaktion nutzt die Komponente `DeleteRowButton` — niemals ein eigenes ×,
keinen gefüllten Kreisbutton, kein Icon im Eingabefeld.
28 × 28, Radius 999, transparent; Rot (#a33a26) auf 12 % Fläche erst bei Hover/Fokus;
immer am rechten Zeilenrand; Tooltip + aria-label „<Name> entfernen".
Löschen wirkt sofort + Snackbar „Rückgängig" (6 s, Wiederherstellung an alten Index) —
kein Bestätigungsdialog außer beim Löschen eines ganzen Rezepts mit Inhalt, einer ganzen Liste, eines ganzen Menüs, eines ganzen Events oder eines ganzen Benutzerkontos (siehe `AGENTS.md`).
Spezifikation: design_handoff_pillenkarussell/Löschen Einheitlich.dc.html (liegt nicht im Repo; die Kernregeln stehen oben und in `AGENTS.md`)

Diese Spezifikation gilt nur für Desktop. Auf Mobile gilt stattdessen die
Linksswipe-Geste als Löschalternative — analog zur aktuell z. B. beim
Event-Löschen verwendeten Interaktion.

Die Touch-Gesten-Logik ist zentralisiert, nicht mehr pro Liste dupliziert:
- `src/hooks/useSwipeToDelete.js` — Linksswipe-Erkennung für mobile Listenzeilen
  (Events, Getränke, Gäste, Rezept-Zutaten/-Schritte). Direction-Lock (6 px),
  Swipe-Schwelle 56 px, Klemmung bei max. 72 px Offset. `handlers` komplett auf die
  wischbare Fläche setzen: Darin steckt auch das Attribut, das die Seite beim Wischen festhält.
- `src/hooks/useUndoableDelete.js` — verwaltet Snackbar-Banner + 6-s-Timer:
  die Zeile verschwindet sofort aus der Ansicht, die eigentliche Mutation
  (Firestore-Delete bzw. Entfernen aus dem lokalen Array) läuft erst nach
  Ablauf des Undo-Fensters — oder wird bei Klick auf „Rückgängig" verworfen.
  Wird die Ansicht vorher verlassen (Unmount oder `pagehide`), läuft die
  Mutation sofort; `onConfirm` muss also auch nach dem Unmount sicher sein.

Neue Lösch-UIs (Desktop wie Mobile) sollen diese beiden Hooks wiederverwenden
statt eigene Swipe-/Undo-Logik zu implementieren. Für einfache Listenzeilen gibt es die
fertige Zeile `src/components/LoeschZeile.js` (Knopf am Rechner, Linksswipe auf dem Handy).

## Tests
`npm run test:ci` ist der Lauf, den die CI macht (`.github/workflows/ci.yml`,
läuft bei jedem PR gegen `main`; nach dem Merge prüft keine CI `main` erneut). Er führt alles aus **außer** den
Suites in `scripts/quarantined-tests.js` — die Liste ist seit dem 17.10.2026 leer (alle
rot gewesenen Suites repariert oder gelöscht).

Neue Einträge dort nur mit Datum und Grund: eine Quarantäne, die still wächst, ist
dasselbe wie gar keine CI.

`npm test` führt weiterhin alles aus, inklusive der roten Suites.

## Vorhaben-Tracker
Größere Vorhaben, die über mehrere Sessions laufen, haben genau einen Tracker,
der festhält, was erledigt und was offen ist. Zu Beginn einer Arbeit an einem
solchen Vorhaben den Tracker lesen – nicht auf alte Chats verlassen.
Gepflegt wird nur an einer Stelle; alles Abgeleitete (Zähler, Fortschritt,
„Als Nächstes") berechnet der Tracker selbst.

Aktive Tracker:

### Tech-Check (Analyse-Dashboard)
Die App-Analyse vom 08.10.2026 liegt als Dashboard „RecipeBook Tech-Check“:
https://claude.ai/artifact/JixF4kfoeW7kxmwCqbgCfM

Jede Änderung, die einen Befund daraus ganz oder teilweise umsetzt, aktualisiert
das Dashboard im selben Arbeitsgang – nicht erst auf Nachfrage:
- Datensatz `findings`: `status` (offen / teilweise / behoben) und `umsetzung`
  (was, welcher PR, Datum) setzen.
- Bei „teilweise“ den verbleibenden Rest neu bewerten: `schwere`, `nutzen` und
  `aufwand` (1–5) beschreiben nur noch den Rest, Begründung in `umsetzung`.
  `schwere_ursprung` bleibt unverändert (Einstufung aus der Analyse).
- Datensatz `umsetzungen`: den PR mit Datum und Befund-IDs eintragen.
- Bei der Umsetzung neu entdeckte Probleme als eigenen Befund aufnehmen
  (nächste freie ID im Kapitel, mit Schwere, Konfidenz, Nutzen, Aufwand;
  `schwere_ursprung` = `schwere`).
- Jeder offene Befund (Status offen oder teilweise) trägt zusätzlich diese Felder.
  Neue Befunde bekommen sie gleich mit; ohne sie zeigt das Dashboard nur den Titel, und
  ohne `etikett` zählt der Befund wie `jetzt`, auch in der Ampel:
  - `klartext`: ein Satz in Alltagssprache – was ist das Problem?
  - `folge`: Was heißt das für den Eigentümer?
  - `schritt`: Was ist zu tun?
  - `etikett`: `jetzt` = Risiko für Sicherheit oder Kosten schon im heutigen Betrieb;
    `oeffnung` = erst vor der öffentlichen Freigabe nötig; `wartet` = kein
    Handlungsbedarf, bis es eine neue Funktion bremst oder ein Termin naht.
  - `wer`: `claude`, `du` (der Eigentümer) oder `beide`.
- Datensatz `anleitungen`: Jeder offene Befund mit `wer` = `du` oder `beide` hat dort eine
  Schritt-für-Schritt-Anleitung, ebenso ein Befund für Claude Code, der einen Handgriff des
  Eigentümers in einer Konsole braucht (Beispiele K11, S64). Neue Befunde bekommen sie gleich
  mit; ändert sich der Rest eines Befunds, wird sie im selben Arbeitsgang angepasst.
  - Eine Zeile je Schritt: `befund`, `nr`, `titel`, `text`, `link`, `link_text`, `eingabe`,
    `eingabe_art`, `achtung`, `pruefung`; `nr` 0 ist der Kopf mit `titel`, `text` und `dauer`.
  - `eingabe` ist ohne Nacharbeit einfügbar: Werte per Befehl ermitteln statt Platzhalter; wo
    es nicht anders geht, `[in Klammern]`. Nach einem Befehl mit Rückfrage folgt kein weiterer
    in einer neuen Zeile, er würde als Antwort gelesen (mit `&&` verbinden).
  - Vor Befehlen, die löschen oder Rechte ändern, steht `achtung`; `pruefung` sagt, woran man
    den Erfolg erkennt. Nie Passwörter, Schlüssel oder Token eintragen.
  - Befehle und Klickwege vorher an der aktuellen Doku oder `--help` prüfen; was ungeprüft ist,
    steht so im Text.
  - Anleitungen behobener Befunde blendet das Dashboard selbst aus.
- Bei `etikett` `oeffnung` ist die `schwere` am öffentlichen Start gemessen, nicht am
  heutigen Betrieb.
- Roadmap, Kacheln, Kernaussage und Umsetzungsstand nicht von Hand pflegen –
  sie werden aus `findings` und `umsetzungen` berechnet. Die Roadmap selbst
  nur ändern, wenn sich die Planung (Phasen, Zuordnung) ändert.
- Startseite, Ampel, nächste Schritte, Startklar-Liste und Fortschritt rechnet das
  Dashboard selbst aus `findings`, `umsetzungen` und `startklar`. Den Datensatz
  `startklar` nur ändern, wenn ein Punkt der Liste dazukommt oder wegfällt.
- Der Datensatz `neucheck` ist die Sicherung des Durchgangs vom 29.12.2026 und wird
  nicht gepflegt.
- Vor jedem Schreiben die Datensätze `findings`, `umsetzungen` und `anleitungen` frisch aus dem
  Dashboard laden, nie eine Kopie aus einer früheren Stunde zurückschreiben: Alle drei werden
  als ganze Datei ersetzt, sonst gehen Einträge anderer Sitzungen verloren.
- Vor jeder Arbeit am Tech-Check den Stand mit `main` abgleichen (Tech-Check W6):
  `git fetch origin main` (im flachen Klon `--unshallow`), die Datensätze
  `umsetzungen` und `findings` herunterladen (Blob-ID aus `datasets/<id>.source.url`,
  Artifact read mit `path`) und `node scripts/techCheckAbgleich.js umsetzungen.json findings.json`
  ausführen. Was es meldet, nachtragen: PR-Nummer, Merge-Commit, Deploy-Lauf, Status.
- Stände vor dem Merge so eintragen, dass der Abgleich sie findet:
  „Branch <name> (Commit <hash>, noch kein PR)“ bzw. „PR #<n> (offen, …)“.
  Wird der PR in derselben Session gemergt, den Eintrag gleich danach ersetzen.

### Follow-Feature (Vernetzung zwischen Mitgliedern)
Entscheidungen, PR-Plan und offene Punkte stehen in `docs/vorhaben/follow.md`.
Jede Änderung daran trägt dort den Stand nach und aktualisiert das Tech-Check-Dashboard.

### Parallel kochen (mehrere Rezepte im Hintergrund, Mobile)
Entscheidungen, PR-Plan und offene Punkte stehen in `docs/vorhaben/parallel-kochen.md`.
Jede Änderung daran trägt dort den Stand nach; berührt sie einen Tech-Check-Befund (z. B. A1),
aktualisiert sie auch das Dashboard.

### Mehrsprachigkeit (Deutsch, Englisch, Französisch)
Entscheidungen, PR-Plan und offene Punkte stehen in `docs/vorhaben/mehrsprachigkeit.md`.
Jede Änderung daran trägt dort den Stand nach; berührt sie einen Tech-Check-Befund,
aktualisiert sie auch das Dashboard.

### Weinbegleitung (Menüs und Einzelrezepte)
Entscheidungen, Spezifikation, PR-Plan und offene Punkte stehen in `docs/vorhaben/weinbegleitung.md`.
Jede Änderung daran trägt dort den Stand nach; berührt sie einen Tech-Check-Befund (z. B. S29, F20),
aktualisiert sie auch das Dashboard.

### Filter für „Für dich entdeckt“ (Rezepte-Regel der Themen)
Entscheidungen, PR-Plan, offene Punkte und die Abnahmezahlen stehen in `docs/vorhaben/entdeckt-filter.md`.
Jede Änderung an der Rezepte-Regel (Client und `functions/`) trägt dort den Stand nach und aktualisiert das
Tech-Check-Dashboard.

### Drucklayout (Vorlagen konfigurieren mit Word-Gefühl)
Entscheidungen, Entwürfe, Stufenplan und offene Punkte stehen in `docs/vorhaben/drucklayout.md`.
Jede Änderung am Druckmodul trägt dort den Stand nach; berührt sie einen Tech-Check-Befund (z. B. P5),
aktualisiert sie auch das Dashboard.

### Abendplaner (Fahrplan; Paket 5: Nutzungszähler, Paket 6: Ablaufprofil je Rezept, Paket 7: Planer, Paket 10: Ablauf im Menü)
Entscheidungen, Spezifikation, PR-Plan und offene Punkte stehen in `docs/vorhaben/abendplaner.md`.
Jede Änderung daran trägt dort den Stand nach; berührt sie einen Tech-Check-Befund (z. B. F29, S39),
aktualisiert sie auch das Dashboard. Das Ablaufprofil (`ablaufprofile/{recipeId}`) schreiben nur Cloud Functions.
Die Nutzungszähler (`nutzungTage/{Tag}`) auch: nur Summen über alle, nie Namen, uids oder IDs; neue Zähler
nur über `ZAEHLER_SCHEMA` in `functions/nutzungZaehler.js` (mit Versionssprung).
Nach welchem Stand der KI-Anweisung ein Ablauf entstanden ist und was ihm bis zum aktuellen fehlt, sagt nur `functions/shared/ablaufStand.js`. Den Stand (`ANWEISUNG_STAND`) nur nach Rückfrage beim Eigentümer anheben, die Kosten des Laufs vorab.
Den Plan rechnet nur `planeAblauf` (`src/utils/ablauf/`), einen fertigen ändert nur `verschieben.js`; beide gehen durch den Prüfer
(`pruefer.js`), der weder Modell noch Suche benutzt, und jede neue Regel steht auch dort. Auswege nennt nur `findeAuswege`, und nur solche, mit denen der Plan nachgerechnet aufgeht.
Wie lange ein Schritt an diesem Abend dauert, steht am Plan (`dauern`), nie im Profil. Das ändert nur `aendereDauer` (`dauer.js`); der Beginn bleibt dabei, solange dafür niemand weiter rücken muss. Geht es nicht auf, schlägt es einen späteren Gang vor; übernommen stehen Menüzeit, Plan und Hash in einem Schreibvorgang (`saveMenuAblauf`).
Was den Plan nur angenehmer macht (Ruhe vor dem Gang, Schneiden am Stück, spät anfangen), steht in `entspannen.js`: Wünsche, nie Grenzen, und nie ein früherer Beginn. Ergeben neue Regeln spürbar bessere Pläne, steigt `REGEL_STAND` (`regeln.js`).
Eigene Aufgaben hängen über `bezug` („vor“, „nach“) an einem Gang, einem Schritt oder einer Aufgabe (`bezug.js`): Die Reihenfolge ist eine Grenze, der Abstand ein Wunsch. Freie Zeiten nennt nur `aufgabe.js`,
und nur nachgerechnete; was mitwandert, legt nur `mitziehen.js` neu.
Die Mise en Place legt nur `mise.js` an, als Aufgabe nach allen Vorbereitungen (`kochbeginn` in `bezug.js`): ein Wunsch, nie eine Grenze, und gelöscht bleibt sie weg. Was Vorbereitung ist, sagt nur `vorbereitung.js`,
was bereitstehen muss, nur `miseListe.js`; die Liste steht nicht am Plan, und was sie keinem Schritt zuordnen kann, lässt sie nicht still weg.
Was jemand an ihren Zeilen ändert oder entfernt, steht am Rezept (`recipes/{id}.miseZeilen`) und gilt in jedem Menü: Aufbau nur in `miseZeilen.js`, geschrieben nur mit `saveRecipeMiseZeile`. Haken an Zeilen gelten je Menü (`ablaufHaken`).
Wie ein Teilerzeugnis heißt (`ergebnis`), fragt nur `functions/shared/ablaufNamen.js`, getrennt von der Schätzung, und zeigt nur `ergebnisText` (`ablaufprofil/anzeige.js`); am Plan steht `{gericht}` statt des Rezepttitels.
Den Plan am Menü (`menus/{id}.ablauf`) baut nur `erstellePlan` (`menuePlan.js`), ohne Rezepttitel, und was jemand im Kalender ändert, schreibt nur `aenderePlan`; ändert sich sein Aufbau, steigt `PLAN_VERSION`.
Es gibt zwei Kalender, am Rechner `AblaufKalender.js`, auf Tablet und Handy `AblaufTag.js` (Format aus `useAblaufFormat`, „Jetzt“ daneben, darunter oder im Blatt `AblaufBlatt.js`): Ziehen, Dehnen, Fenster und Meldungen stehen für beide nur in `AblaufSteuerung.js`, was in der Tagesansicht wo steht, rechnet nur `tagesansicht.js`.
Welche Uhrzeit an einem Schritt steht, sagt nur `um` aus `baueSchritte`: der Beginn, fürs Herausnehmen das Ende. So nennen „Als Nächstes“ und beide Kalender dieselbe; `von` ist, ab wann der Plan die Hände braucht.
Was erledigt ist, steht neben dem Plan (`menus/{id}.ablaufHaken`, `haken.js`): Das schreibt nur `saveMenuAblaufHaken`, und ein Haken ändert den Plan nie.
Was an den Tagen vor dem Essen liegen darf, wie sich die Arbeit dort verteilt und was davon schon getan ist, entscheidet nur `vortag.js`. Von sich aus legt der Planer nur dann etwas dorthin, wenn am Plan
Vorbereitungstage eingestellt sind (`vorbereitung.tage`, Vorgabe 0): ein Wunsch, nie eine Grenze, und kein Lebensmittel wartet deshalb länger, als seine Wartestufe erlaubt.
Welches Rezept sich aus dem Plan im Kochmodus öffnet, an welchem Schritt und mit wie vielen Portionen, sagt nur `kochmodusZiel.js`; der Weg hin und zurück (`useAblaufWeg.js`) ändert weder Plan noch Haken.

### Vorrat abziehen (Einkaufsliste, „Habe ich immer da“)
Entscheidungen, PR-Plan und offene Punkte stehen in `docs/vorhaben/vorrat.md`.
Jede Änderung daran trägt dort den Stand nach; berührt sie einen Tech-Check-Befund,
aktualisiert sie auch das Dashboard. Zutaten für die Einkaufsliste sammelt nur `src/utils/einkaufsliste.js`, auf allen
vier Wegen (Rezept, Menü, Liste, Event); jede Zeile kennt die `ingredientID` aller ihrer Quellen.
