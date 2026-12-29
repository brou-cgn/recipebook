# Screenshots und Sichtprüfung

Ein Befehl fotografiert eine feste Liste von Bildschirmen der App: hell und dunkel, auf
Desktop-Breite (1280 px) und Handy-Breite (iPhone 13), immer mit deutschem Browser (`locale: 'de-DE'`;
Seiten ohne Anmeldung folgen sonst der Browsersprache). Die App läuft dafür lokal gegen die
Firebase-Emulatoren mit erfundenen Testdaten, nicht gegen das echte Projekt. Zweck: UI-Änderungen
vor dem PR ansehen, statt sie über mehrere PRs auszuprobieren (Tech-Check W2, Roadmap-Phase 7
„UI-System“).

## Voraussetzungen

- Node 24 wie in der CI (`firebase-tools` 16 unterstützt Node 20 nicht mehr), `npm ci` im Repo-Wurzelordner (für Vite).
- Java 25 oder neuer für die Emulatoren; mit älterem Java bricht `firebase-tools` 16 ab. Die Claude-Cloud-Sessions
  bringen nur Java 21 mit, dort zuerst `apt-get update && apt-get install -y openjdk-25-jre-headless`
  (ausprobiert am 29.12.2026, auch für die Regel-Tests).
- Einmal `cd rules-tests && npm ci` (bringt `firebase-tools` mit, dieselben Emulatoren wie die Regel-Tests).
- Playwright mit Chromium. In den Claude-Cloud-Sessions ist es vorinstalliert; lokal
  `npm i -g playwright && npx playwright install chromium`.

## Aufruf

```bash
scripts/screenshots/run.sh                       # alle Bildschirme nach screenshots-out/
scripts/screenshots/run.sh vorher                # in einen eigenen Ordner (relativ zum Repo)
scripts/screenshots/run.sh nachher --only rezept,kochbuch
scripts/screenshots/run.sh entwurf --css entwurf.css --variants desktop-hell,handy-dunkel
```

`--css` legt ein Stylesheet über die laufende App, etwa einen Gestaltungsentwurf, ohne App-Code
zu ändern; `--variants` beschränkt auf einzelne Varianten. Läuft auf dem Port des Dev-Servers
(5174) schon ein Server, bricht der Lauf ab, damit die Bilder nicht dessen Stand zeigen.

Ein voller Lauf macht 784 Bilder (Stand 29.12.2026): rund 190 je Variante am Rechner und auf dem Handy, dazu 24 auf
dem Tablet. Jedes Bild meldet sich neu an und braucht in der Cloud-Session gut fünf Sekunden (gemessen am 22.11.2026),
der volle Lauf also über eine Stunde. Für einen Rundgang reichen meist zwei Varianten, etwa `desktop-hell` und
`handy-dunkel`; am 29.12.2026 liefen beide gleichzeitig in 24 Minuten durch. Weil die Ports fest sind, braucht jeder
gleichzeitige Lauf einen eigenen Worktree und einen eigenen Netz-Namensraum (`unshare -n`, darin `lo` einschalten).
Für Vorher-nachher-Vergleiche einzelner Bildschirme reichen `--only` und `--variants`. Ergebnis:
je Variante ein Ordner mit PNG-Dateien und eine `index.html` mit allen Bildern als Raster.
`screenshots-out/` steht in `.gitignore`.

Dazu kommen `tablet-hell` und `tablet-dunkel` (iPad Pro 11 quer) sowie `tablet-hoch-hell` und `tablet-hoch-dunkel` (hochkant).
Sie laufen nur bei Bildschirmen, die sie in `variants` nennen, damit ein voller Lauf nicht doppelt so lange dauert.

Jeder Lauf prüft außerdem, ob ein Bildschirm seitlich scrollbar ist, also breiter als das Fenster
(etwa eine Knopfreihe auf dem Handy). Betroffene Bilder stehen in der Ausgabe und oben in der
`index.html`.

Vorher-nachher: einmal auf `main` (Ordner `vorher`), einmal auf dem Branch (Ordner `nachher`),
dann beide `index.html` nebeneinander ansehen.

## Was passiert

1. `run.sh` startet Auth-, Firestore- und Storage-Emulator (`firebase emulators:exec`, Ports aus
   `firebase.json`, Projekt `demo-recipebook`) und beendet sie am Ende wieder.
2. `seed.js` leert die Emulatoren und legt die Testdaten an: Admin-Konto `testkoch@example.com`
   (Passwort `screenshots-only`, gilt nur im Emulator), sechs Rezepte mit Platzhalterbildern, die
   öffentliche und zwei private Listen (eine als Inspirationssammlung), ein Menü, ein Event, ein
   eigenes Getränk mit Flaschenfoto im Hochformat, ein Kochtagebuch-Eintrag und eine Bewertung der Linsensuppe, ein Eintrag der Saisonmatrix, zwei Einträge
   der Kochschule, zwei Themen für „Für dich entdeckt“ (mit und ohne Kachelbild) sowie Weinprofile für die drei Gerichte des Menüs und eigene Test-Icons der Weinbegleitung
   (Kreise mit R, W, S und B für Rot-, Weiß- und Süßwein und „Bier oder Wasser“). Für Admins ist die Startseite („Küche“)
   freigeschaltet, sie ist daher der erste Bildschirm nach der Anmeldung. Geschrieben wird über die REST-Schnittstelle des Emulators an den Regeln vorbei; die
   App selbst läuft mit den echten `firestore.rules`.
3. `capture.js` startet Vite mit `REACT_APP_USE_EMULATORS=true`, meldet sich an und fotografiert
   die Bildschirme aus der Liste `SCREENS`. Nur mit diesem Schalter verbindet sich die App mit den
   Emulatoren (`src/firebase.js`, `src/firebaseStorage.js`). Der Produktions-Build setzt ihn nicht, dort läuft der Block nie;
   im gebauten Code bleibt er stehen (rund 80 Byte gezippt).

## Bildschirme ergänzen

Neue Einträge in `SCREENS` in `scripts/screenshots/capture.js`: ein Name und eine Funktion, die
vom Kochbuch aus dorthin navigiert und `shot()` aufruft. `fullPage: true` fotografiert die ganze
Seite statt nur den sichtbaren Ausschnitt, `variants` beschränkt einen Bildschirm auf einzelne
Varianten (etwa Formulare, die es nur auf Desktop gibt). Braucht ein Bildschirm einen anderen Stand
des Testkontos, etwa ein neues Konto ohne Sammlungen, ändert er ihn mit `patchAccount` aus `seed.js`
und setzt ihn danach zurück (Beispiel `startseite-einrichtung`). Rezepte ohne eigenes Bild zeigen die
Bildschirme `kategoriebild-…` (Liste, Rezept, Menü, Kochatelier, Druck): `mitRezeptenOhneBild` nimmt drei
Rezepten `image` und `images`, legt Kategoriebilder für Dessert und Hauptgericht an und stellt danach alles
wieder her (Tech-Check P34). Ein noch im Rezept gespeichertes Kategoriebild (Altdaten vor Migration B)
zeigen `kategoriebild-formular` und `kategoriebild-formular-gespeichert` (`mitGespeichertemKategoriebild`):
das Formular kennzeichnet es, nach dem Speichern schreibt die Ausgabe, was in `image` und `images` steht
(gelesen mit `getDoc` aus `seed.js`). Die Menü-Collage in hell und dunkel zeigen `festtafel-collage` und
`festtafel-collage-umschalten` (`mitMenueCollage`, Tech-Check P38): Das Menü bekommt zwei erfundene
Storage-Adressen, deren Bilder `page.route` liefert, das dunkle erst nach 2,5 s. Der zweite Bildschirm
stellt das Erscheinungsbild auf „Automatisch“, öffnet die Festtafel hell, schaltet das System mit
`emulateMedia` auf dunkel und fotografiert 300 ms danach: Die Kachel muss dann schon dunkel sein. Die Einkaufsliste mit Vorrat zeigen
die Bildschirme `einkaufsliste-vorrat-…` (`mitEinkaufsliste`): Die Linsensuppe bekommt dafür Zutaten mit IDs, der Vorrat des
Testkontos wird vorher und nachher gelöscht. `einkaufsliste-haken` hakt zwei Zeilen ab, schließt das Fenster, datiert die
gemerkten Haken drei Tage zurück und öffnet die Liste erneut. `einkaufsliste-portionen` stellt 6 statt 4 Portionen ein,
hakt ab, lädt die App neu und erwartet dieselbe Liste mit beiden Haken. Fehlt ein Bild, steht der Grund in der
Ausgabe und oben in der `index.html`; die übrigen Bilder entstehen trotzdem.
`einkaufsliste-verlinkt-…` (`mitVerlinktenRezepten`) zeigt Portionsfenster und Liste mit verlinkten Rezepten, aus der
Familienliste und aus dem Sommerfest, samt einem Verweis auf ein Rezept, das es nicht gibt.

## Grenzen

- Cloud Functions laufen nicht mit: KI-Import, Nährwertberechnung, Einladungen, Push, Freigabe-Links und
  Gastansicht gehen hier nicht. Den Functions-Emulator mit allen Functions bricht die Cloud-Session ab
  (die Firestore-Trigger brauchen beim Start einen gesperrten Host). Für Freigabe-Link und Gastansicht
  (PR 2a, Dezember 2026) ging ein einmaliger Lauf mit einem eigenen Einstieg, der nur
  `functions/handlers/sharing.js` lädt, außerhalb des Repos. So entstanden am 17.12.2026 auch die Bilder
  `menue-freigabe-weine-gast`, `-mitglied` und `-besitzer`: ein Ordner mit `firebase.json` (wie die des Repos,
  dazu der Functions-Emulator auf Port 5001 und `functions.source` auf einen Unterordner), den kopierten Rules,
  im Unterordner `package.json`, ein `index.js` mit `initializeApp()` und
  `module.exports = require('<Repo>/functions/handlers/sharing.js')` sowie ein Link auf `functions/node_modules`;
  dann `npx firebase emulators:exec --config <Ordner>/firebase.json --only auth,firestore,storage,functions …` aus
  `rules-tests` wie in `run.sh`. Mit `run.sh` allein öffnet der Gast die Freigabe-Seite nicht, und das Mitglied
  sieht die Weinstile.
- Es gibt keine gepflegten Button-Icons. Knöpfe zeigen deshalb die Standard-Symbole aus
  `DEFAULT_BUTTON_ICONS`, nicht die Icons des Live-Projekts.
- Bilder sind SVG-Platzhalter statt Fotos aus Storage.
- Die Bilder zeigen den Zustand nach dem Laden, keine Hover- oder Ladezustände.
