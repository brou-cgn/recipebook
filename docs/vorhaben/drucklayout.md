# Vorhaben: Drucklayout (Vorlagen konfigurieren mit Word-Gefühl)

Tracker nach `CLAUDE.md`. Hier steht, was entschieden, was erledigt und was offen ist.
Zu Beginn jeder Arbeit daran zuerst lesen, nicht auf alte Chats verlassen. Stand: 29.12.2026.
**Umgesetzt** (Auftrag des Eigentümers vom 29.12.2026: „Druckdesign vollständig umsetzen“, Reihenfolge 4 → 6 → 5 → 7,
ein PR je Stufe; die Pause vom selben Tag ist damit aufgehoben). Alle sieben Stufen sind gemergt und ausgeliefert
(Stufe 7, der Abschluss, am 29.12.2026 mit PR #4077). Aufbau C ist gewählt, die Fragen unter
„Offen“ (Anordnung ändern, Umfang der Optionen) sind entschieden; was noch aussteht, sind die Prüfungen am Gerät.

**Ziel:** Die Konfiguration der Druckvorlagen unter Einstellungen › Drucklayout ist bedienbar und fühlt
sich an wie Word: Menüband oben, das Blatt im Mittelpunkt, Formatvorlagen, Elemente verschiebbar. Dafür
wird das Druckmodul vollständig umgebaut: nur noch ein Layoutsystem (Vorlagen), aufgeräumte Struktur.
Der Druckablauf selbst (`printRunner`, `@page`, iOS-Weg) bleibt, wie er ist (Ausnahme: das iPhone, siehe „Drucken am iPhone, 30.12.2026“ unten).

**Auslöser (Eigentümer, 25.11.2026):** „Die Konfiguration der Layouttemplates ist von der Bedienbarkeit
katastrophal“, dazu „Ich hätte lieber ein Word-Gefühl in der Einstellung der Templates“.

**Entwürfe:** https://claude.ai/artifact/Nj9Mjg1zEzkXEywPGb5Kys (Leinwand „Drucklayout mit Word-Gefühl“,
25.11.2026). Drei Varianten des Aufbaus: A Formatliste links, Menüband mit Reitern (voller Umfang) · B Formate
als Reiter, schlankes Band (weniger Regler, nur Formatvorlagen) · C Übersicht der Formate plus Editor im
Vollbild. Dazu drei Detailblätter: Menüband im vollen und im schlanken Umfang samt Regel in Klartext, Elemente
verschieben, Handy. Aufbau und Umfang lassen sich kombinieren. **Gewählt am 25.11.2026: Aufbau C** (Eigentümer:
„Mache Stufe 3 mit C“); der Umfang (voll oder schlank) ist offen. Die Zeichenblätter sind in der Session nicht
gerendert und angesehen worden (die Leinwand sieht das nicht vor); beim ersten Öffnen auf Darstellungsfehler
achten. Keine Mockups im Repo.

Das Aussehen ist das von brouBook (Farben und Knöpfe aus `tokens.css`), kein Nachbau von Word: übernommen ist
die Bedienidee (Reiter über dem Blatt, Blatt in der Mitte, Formatvorlagen), nicht dessen Gestaltung.

**Technische Doku des Moduls:** `docs/features/druck.md` (Abschnitt „Druck-Layouts (Entwicklerdoku)“).

## Ist-Zustand (Messung 25.11.2026, main 3ce1c7c)

Reiter „Drucklayout“ gegen die lokalen Emulatoren fotografiert und vermessen (Desktop 1280 × 860, Handy
iPhone 13):

| Zustand | Desktop | Handy | Bedienelemente |
|---|---|---|---|
| ein Format, freies Layout | 2.298 px (2,7 Bildschirme) | 2.270 px (3,4) | 25 |
| ein Format, Vorlage | 1.851 px (2,2) | 2.644 px (4,0) | 53 |
| ein Format, alle Klappbereiche offen | 2.064 px (2,4) | 3.146 px (4,7) | 53 |
| drei Formate, Vorlage | 4.855 px (5,6) | 6.418 px (9,7) | 153 |

Beobachtet:
- Jedes Format ist komplett aufgeklappt, eines unter dem anderen, je mit eigener Galerie aus fünf
  Live-Miniaturen und eigener großer Vorschau. Ein einziger Speichern-Knopf ganz unten.
- Das Bedienfeld scrollt von der Vorschau weg; auf dem Handy liegen die Regler komplett über der Vorschau.
- Rund 20 Einstellungen je Format in vier Klappbereichen; Foto-Optionen doppelt (Bedienfeld und schwebende
  Formatleiste); die Formatleiste nutzt Symbole ohne Beschriftung und verdeckt auf dem Handy das Foto;
  ausgeblendete Elemente lassen sich nur über den (zugeklappten) Bereich „Aufbau“ zurückholen.
- Die Regel „Maximale Fotoanzahl“ ist ein Schwellenwertfeld ohne Übersicht, welches Rezept mit welchem
  Format gedruckt wird; der Platzhalter ist abgeschnitten („Unbegren“).
- Der Einleitungstext beschreibt Drag & Drop (freies Layout) und siezt.
- Auf dem Handy ist „Duplizieren“ in der Kopfzeile abgeschnitten.
- Die schwebende Formatleiste legt sich über Nachbarelemente und fängt deren Klicks ab: In der Vorlage „Karte“
  (Foto links neben dem Titel) lässt sich das Foto nicht anklicken, solange die Leiste des Titels offen ist
  (aufgefallen am 25.11.2026 beim Prüfskript zu Stufe 2).

Umfang des Moduls vor dem Umbau: rund 3.100 Zeilen JS ohne Tests, 1.200 Zeilen CSS, 13 Testsuites
(285 Tests, alle grün).

## Entschieden

Alle Entscheidungen vom Eigentümer am 25.11.2026 per Auswahl, soweit nicht anders vermerkt.

| Thema | Entscheidung |
|---|---|
| Layoutsystem | Nur noch Vorlagen (Fließlayout). Das freie Layout samt Drag-&-Drop-Editor entfällt (Tech-Check P5). Gespeicherte freie Formate und das eingebaute Standardformat werden auf eine Vorlage umgestellt und sehen danach anders aus; der alte Stand wird gesichert. |
| Neue Druckfunktionen | Keine: kein Druckdialog, keine zusätzlichen Inhalte auf dem Blatt, kein PDF, kein Sammeldruck. Ausnahme, bewusst gewählt: „Elemente verschieben“ (siehe Word-Gefühl). |
| Word-Gefühl | Gewählt wurden alle vier Bausteine: (1) Menüband oben mit Reitern statt Seitenleiste und schwebender Leiste, (2) Blatt groß in der Mitte auf grauem Grund mit Zoom und Seitenzahl, Anklicken wählt aus, das Menüband formatiert das Angeklickte, (3) Formatvorlagen wie in Word (Titel, Überschrift, Fließtext einmal einstellen, wirkt überall), (4) Elemente verschieben (Blöcke umsortieren, Fotos umsetzen). Baustein 4 ist eine neue Funktion über den reinen Umbau hinaus; beim Fragen so benannt und trotzdem gewählt. |
| Schmerzpunkte | Bestätigt wurden alle vier gemessenen: alles untereinander, Regler fern der Vorschau, zu viele und unklare Regler, unklar, welches Format gilt. |
| Aufbau | Entwurf C: Übersicht der Formate plus Editor im Vollbild („Mache Stufe 3 mit C“). |
| Umfang der Optionen | **Voll, ohne Einzelabweichung** (29.12.2026): alle heutigen Optionen bleiben, neu geordnet in den Reitern Schrift, Seite, Inhalt, Vorlage und Foto. Formatiert wird über Formatvorlagen (Stufe 5); die Wahl „nur dieses Element“ aus dem Detailblatt entfällt. Bis Stufe 5 formatiert der Reiter „Schrift“ das gewählte Element für sich (heutiges Datenmodell). |
| Stufe 3 | So lassen (29.12.2026): Speichern je Handlung und die Abweichungen vom Entwurf bleiben. |
| Seitenleiste | Ja, wie gezeichnet (29.12.2026): rechts neben dem Blatt die Karten der Formatvorlagen, darunter „Ausgeblendet“ mit „Einblenden“. Bis Stufe 5 zeigt sie die Elemente des Blatts (Auswahl und Einblenden), mit Stufe 5 die vier Formatvorlagen. |
| Elemente verschieben | Umsortieren wie im Detailblatt (29.12.2026): Reihenfolge je Format, Zutaten und Zubereitung tauschen die Seiten, das Foto an jede Stelle oder neben den Titel, auch per „Nach oben“/„Nach unten“ und Tastatur. Kein freies Platzieren. |
| Neue Bausteine auf dem Blatt | Keine (29.12.2026): kein Logo, Stempel, Freitext oder Kopf-/Fußzeile; der Baukasten-Entwurf („Druckblatt-Baukasten“) wird nicht weiterverfolgt. |
| Formatvorlagen und `overrides` | Vier Vorlagen Titel, Überschrift, Text, Infos; Schriftart je Vorlage wählbar (erbt die des Formats). Übergang gespeicherter Einzelformatierungen: Titel → Titel, Autor & Datum und Infos → Infos, Zutaten und Zubereitung → Text (die erste gewinnt); Überschriften behalten den Stil der Vorlage. Laut Eigentümer gibt es in der Produktion keine Einzelformatierungen (29.12.2026), die Regel ist also nur Sicherheitsnetz. |
| Word-Weg | Machbarkeitstest in Stufe 7, Lesart 2 „Word als Stil-Editor“ (29.12.2026): eine docx mit dem Beispielrezept herunterladen, Papier, Ränder, Schrift, Größen und Farben zurücklesen; Bibliotheken `docx`, `docx-templates`, `docxtemplater` bewerten. Ergebnis hier im Tracker, kein Produktivcode. |
| Formatwahl | Die Automatik nach Fotoanzahl bleibt, aber in Klartext: lesbare Liste („bis 1 Foto“, „2 bis 3 Fotos“, „alle übrigen“) statt Schwellenwertfeld. Gibt es nur ein Format, erscheint die Regel nicht. Am Druck ändert sich dadurch nichts. |
| Geräte | Für Desktop und Laptop optimiert. Auf dem Handy funktioniert alles und nichts läuft über, aber ohne eigene Handy-Bedienführung. |
| Mehrsprachigkeit | Nur vorbereiten: Die festen Drucktexte wandern in ein Wörterbuch (de/en/fr), gedruckt wird weiter deutsch. Der Druck in der Sprache der App bleibt Phase B im Vorhaben Mehrsprachigkeit. |
| Lieferung | Gestufte PRs, die die Session öffnet: je Stufe ein kleiner PR gegen `main` mit Vorher-nachher-Screenshots. Gemergt wird vom Eigentümer oder auf Zuruf; die nächste Stufe beginnt nach dem Merge der vorigen. |
| Priorität | Kein Termin, in Stufen über mehrere Sessions; andere Vorhaben dürfen dazwischenkommen. |
| Erste Session | Tracker, Entwürfe als Entscheidungsseite und parallel Stufe 1. |

## Stufen

| Nr | Inhalt | Stand |
|---|---|---|
| 1 | **Freies Layout entfernen** (Tech-Check P5, Teil Druck). Freie Formate werden beim Lesen auf die Vorlage „Klassisch“ umgestellt (Regel unten), Editor, positionierter Renderer, Geometrie und Element-Registry entfallen. Sichtbar anders: siehe „Bewusste Verhaltensänderungen“. | gemergt 25.11.2026 (PR #3794, Merge c3ee8ae, Deploy-Lauf 2161 erfolgreich); Einzelheiten unter „Stufe 1: Umsetzung und Prüfung“ |
| E | **Entwürfe** der neuen Konfiguration als Entscheidungsseite: drei Varianten, zeigen auch „gleicher Umfang“ gegen „weniger Regler“. | veröffentlicht 25.11.2026 (Link oben); Aufbau C gewählt, Umfang offen |
| 2 | **Struktur**, verhaltensgleich: Druck-Dateien in eigene Ordner (`src/components/print/`, `src/utils/print/`), Persistenz aus `customLists.js` nach `src/utils/printFormatsFirestore.js` (AGENTS.md: Firestore-Zugriffe in `*Firestore.js`), Re-Exporte aus `customLists.js` entfernen, Druck-Abschnitt von `Settings.css` in den Druck-Ordner, `window.confirm` durch `ConfirmDialog` ersetzen, feste Drucktexte ins Wörterbuch (de/en/fr, gedruckt wird deutsch). | gemergt 25.11.2026 (PR #3795, Merge 6c476a9, Deploy-Lauf 2162 erfolgreich); Einzelheiten unter „Stufe 2: Umsetzung und Prüfung“ |
| 3 | **Formatliste** nach Entwurf C: Übersicht mit einer Karte je Format und der Regel in Klartext, ein Format zur Zeit im Editor im Vollfenster, Speichern immer erreichbar, Einleitungstext neu (du). Der Vorlagen-Editor selbst (Galerie, Bedienfeld, schwebende Leiste) bleibt bis Stufe 4, wie er ist. | gemergt 25.11.2026 (PR #3796, Merge e7f1c3c, Deploy-Lauf 2163 erfolgreich); Einzelheiten unter „Stufe 3: Umsetzung und Prüfung“ |
| 4 | **Editor nach Entwurf C**: Menüband oben, Blatt im Mittelpunkt (Zoom, Seitenzahl), Auswahl im Blatt, das Menüband formatiert das Angeklickte. Löst Seitenleiste und schwebende Leiste ab. | gemergt 29.12.2026 (PR #4072, Merge 7f90340; Deploy-Lauf 2435 übersprang den Deploy nach einem Netzfehler im Version Bump, Issue #4073, ausgeliefert dann mit Deploy-Lauf 2436 nach dem Merge von Stufe 6); Einzelheiten unter „Stufe 4: Umsetzung und Prüfung“ |
| 5 | **Formatvorlagen**: Stile (Titel, Überschrift, Fließtext, Infos) statt Einzelformatierung je Element, Schriftart je Vorlage wählbar. Braucht eine Erweiterung des Datenmodells und eine Regel, wie gespeicherte Einzelformatierungen (`overrides`) übergehen (entschieden am 29.12.2026, siehe „Entschieden“). | gemergt 29.12.2026 (PR #4075, Merge 0c2fe81, Deploy-Lauf 2438 erfolgreich); Einzelheiten unter „Stufe 5: Umsetzung und Prüfung“ |
| 6 | **Elemente verschieben**: Blöcke im Blatt umsortieren, Fotos umsetzen, wie im Detailblatt gezeichnet. Neue Funktion; braucht eine Reihenfolge im Datenmodell. | gemergt 29.12.2026 (PR #4074, Merge 4bba6a0, Deploy-Lauf 2436 erfolgreich); Einzelheiten unter „Stufe 6: Umsetzung und Prüfung“ |
| 7 | **Abschluss**: `docs/features/druck.md` neu schreiben (Altabschnitte vom 04.10.2026 straffen), Kochschule-Eintrag zum Drucken prüfen, Tech-Check abschließen, Machbarkeitstest „Word als Stil-Editor“ (Lesart 2, ohne Produktivcode). | gemergt 29.12.2026 (PR #4077, Merge 3db7661, Deploy-Lauf 2439 erfolgreich); Einzelheiten unter „Stufe 7: Abschluss“ |

Reihenfolge 2 vor 3 bis 6, damit die neue Oberfläche in der bereinigten Struktur entsteht. Für die offenen Stufen
gilt seit dem 29.12.2026 die Reihenfolge 4 → 6 → 5 → 7: Das Verschieben kommt vor den Formatvorlagen, weil die
Anordnung der dringendere Wunsch ist („Offen“ vom 25.11.2026). Jede Stufe ist ein eigener PR, gestapelt auf dem
vorigen (Branch 2 auf Branch 1 usw.), damit keine auf den Merge der vorigen warten muss.

## Stufe 1: Umstellregel für freie Formate

Ein gespeichertes Format ohne `layoutType: 'flow'` (freies Layout, jede `layoutVersion`, auch Altformate
ohne `elements`) wird beim Lesen (`migrateFormat`) so zu einer Vorlage:

- Basis ist die Vorlage „Klassisch“.
- Übernommen werden: `id`, `name`, `maxPhotos`, Seitengröße und Ausrichtung, Schriftart.
- Sichtbarkeit: Titel, Autor & Datum, Infos, Zutaten und Zubereitung folgen dem, was im freien Layout
  sichtbar war. Fotos: Anzahl der sichtbaren Fotokästen (1 bis 4); war keiner sichtbar, „Ohne Foto“.
  Führt ein gespeichertes Format einen Kasten gar nicht auf, gilt, was das freie Layout dafür angenommen
  hat: sichtbar, außer Foto 2 bis 4.
- Nicht übernommen: Positionen, Größen, Drehung, Rahmen und Formatierung einzelner Elemente.
- Die Umstellung ist rein und idempotent und läuft nur beim Lesen. Zurückgeschrieben wird erst mit einem
  Speichern im Reiter (bis Stufe 2 der Knopf „Druckformate speichern“, seit Stufe 3 jedes Speichern dort, auch
  „Jetzt speichern“ am Hinweis); vor dem ersten solchen Speichern wandert der bisherige Stand einmalig nach
  `settings/app.printFormatsBackupFreiesLayout` (Rollback: Inhalt zurück nach `printFormats` kopieren und
  eine App-Version vor Stufe 1 verwenden).
- Bis dahin zeigt der Reiter am umgestellten Format einen Hinweis; er verschwindet mit dem Speichern.

## Stufe 1: Umsetzung und Prüfung (25.11.2026)

**Entfernt:** `PrintFormatEditor.js`, der Ordner `printEditor/`, der positionierte Renderer in `PrintPage.js`
(reicht nur noch an `FlowPage` weiter), die Geometrie in `printLayout.js` (übrig: `getPageSize`,
`elementTextStyle`), die Element-Registry in `printElements.js` (übrig: Seitenmaße und Schriftarten),
in `printFormats.js` die Koordinaten-Migration und `createPrintFormat`, `convertToFlowFormat`, der Knopf „Auf
Vorlage umstellen“ samt `window.confirm`, die CSS-Regeln des freien Layouts, elf verwaiste Klassen im
Druck-Abschnitt von `Settings.css` und drei ungenutzte Tokens (`--color-print-panel-strong`,
`--color-print-active-border`, `--color-print-on-element`).

**Umfang danach:** Druck-JS ohne Tests 1.928 Zeilen (vorher 3.136), die vier Druck-Stylesheets 634 Zeilen
(vorher 1.195), 12 Testsuites mit 249 Tests (vorher 13 mit 285). Diff: 43 Dateien, +790 / −3.230 Zeilen.

**Entscheidungen bei der Umsetzung (Session, nicht einzeln bestätigt):**
- „Druckformate speichern“ ist aktiv, sobald ein umgestelltes Format vorliegt, auch ohne Bearbeitung; sonst
  ließe sich die Umstellung nicht übernehmen. Die Warnung beim Verlassen gilt weiter nur für echte Änderungen.
- Der Seitenrand im Druck (`@page`) kommt immer aus dem Stil des Formats (vorher 0 für freie Formate).
- Der Platzhalter „Kein Foto N“ im Foto-Renderer entfiel als toter Code; die i18n-Baseline des Drucks sank
  von 8 auf 5 Textstellen (im Tracker Mehrsprachigkeit nachgezogen).
- Screenshot-Werkzeug: Bildschirm `einstellungen-druck-vorlage` (klickte „Auf Vorlage umstellen“) ersetzt durch
  `einstellungen-druck-formatleiste` (Element in der Vorschau angeklickt).
- `firestore.rules` und `docs/architecture/security.md` unverändert: Admins schreiben `settings/app` ohnehin
  ganz, die Doku führt keine einzelnen Felder.

**Geprüft:**
- `npm run lint:ci` ohne Fehler, `npm run test:ci` grün (292 Suites, 5.436 Tests). Jest meldet am Ende einmal
  „A worker process has failed to exit gracefully“; ob das auf `main` auch so ist, wurde nicht gegengeprüft.
- Im Browser gegen die lokalen Emulatoren (Chromium, Desktop hell und dunkel, Handy hell): Reiter mit dem
  eingebauten Standardformat (jetzt Vorlage) sieht aus wie vorher der Vorlagen-Editor, kein seitliches Scrollen.
- Umstellung Ende zu Ende: zwei freie Formate in `settings/app` geschrieben (eines mit ausgeblendetem Autor und
  Arial, eines quer mit zwei sichtbaren Fotokästen), Reiter geöffnet (beide mit Hinweis, Speichern aktiv),
  gespeichert, Firestore gelesen: beide sind Vorlagen mit übernommener Schrift, Sichtbarkeit, Fotoanzahl und
  Seitengröße, ohne `elements` und ohne `migrationNotes`; `printFormatsBackupFreiesLayout` enthält den alten Stand.
- Druck Ende zu Ende: Rezept gedruckt, `@page { size: 21cm 29.7cm; margin: 1.5cm }`, `#print-root` ohne Knöpfe
  und Eingabefelder, als PDF angesehen (eine Seite, Schrift und ausgeblendeter Autor wie im umgestellten Format).
- `scripts/screenshots/run.sh` mit den beiden Druck-Bildschirmen (Desktop hell, Handy dunkel): 4 von 4 Bildern.

**Nicht geprüft:** Druck auf iPhone und iPad, Safari und Firefox, die Formate des Live-Projekts.

**Bleibt für Stufe 2:** `PrintFormatEditor.css` (nur noch vier gemeinsame Regeln, Name passt nicht mehr),
die kleinen Dateien `printElements.js` und `printLayout.js`, die Re-Exporte in `customLists.js`.

## Stufe 2: Umsetzung und Prüfung (25.11.2026)

**Struktur danach** (Einzelheiten je Datei: `docs/features/druck.md`, „Bausteine“):
- `src/components/print/`: `PrintPage`, `FlowPage`, `printRunner`, `printElementRenderers`, `usePreviewScale`,
  `PrintFormatsSettings` (jetzt mit eigener `PrintFormatsSettings.css`, vorher letzter Abschnitt von
  `Settings.css`), `TemplateFormatEditor` und `templateEditor/`.
- `src/utils/print/`: `printFormats`, `printTemplates`, `printRecipe`, `printSampleRecipe`, `printLayout`
  (`printElements.js` ist darin aufgegangen).
- `src/utils/printFormatsFirestore.js`: `getPrintFormats`, `loadPrintFormatsForEditing`, `savePrintFormats`, vorher
  in `customLists.js`. Der Settings-Cache bleibt dort; neu ist der Export `updateSettingsCache(fields)`.
- `customLists.js` re-exportiert nichts mehr aus dem Druckmodul (2.638 auf 2.549 Zeilen, 124 auf 119 Exporte) und
  nimmt nur noch `DEFAULT_PRINT_FORMATS` als Standardwert der Settings.
- `PrintFormatEditor.css` ist aufgelöst: Die vier gemeinsamen Regeln stehen am Ende von
  `TemplateFormatEditor.css` (gleiche Reihenfolge in der Kaskade wie vorher). Die Klassen heißen weiter `pfe-*`;
  umbenannt wird mit dem neuen Editor (Stufe 4).
- Von außen greifen nur `Settings.js`, `RecipeDetail.js` (Drucken) und `rezeptansicht/useRezeptStammdaten.js` (Formate) auf das
  Modul zu.

**Rückfrage:** Beim Anwenden einer Vorlage über eigene Anpassungen fragt jetzt `ConfirmDialog` („Vorlage
„…“ anwenden?“, Knöpfe „Abbrechen“ und „Vorlage anwenden“ als Haupt-Knopf). Im Druckmodul gibt es kein
`window.confirm` mehr.

**Drucktexte:** Wörterbuch `src/i18n/texte/druck.js` (de/en/fr, Wortlaut wie in der Rezeptansicht). Das Blatt
holt die Texte über `druckTexte(sprache)`, weil es außerhalb des React-Baums der App entsteht; `printRecipe`,
`PrintPage` und `FlowPage` nehmen `sprache` entgegen, kein Aufrufer gibt sie mit, gedruckt wird also deutsch.
Die i18n-Baseline des Drucks ist damit 0 (insgesamt 82 auf 77, nur noch Wichteln). Was Phase B noch tun muss,
steht im Tracker Mehrsprachigkeit.

**Geprüft:**
- Verhaltensgleichheit per Vorher-nachher-Aufnahme gegen die Emulatoren (Chromium), vorher auf `main` c3ee8ae,
  nachher auf dem Branch, mit drei gespeicherten Vorlagen-Formaten unterschiedlicher Optionen (Karte A5 mit
  Einzelformatierungen, Klassisch quer mit zwei Fotos, Schlicht ohne Foto). Bytegleich sind: der Reiter als HTML
  (leer, mit Vorschau-Rezept, mit Formatleiste), neun Bilder (Reiter Desktop hell und dunkel und Handy, mit
  Vorschau-Rezept, Formatleiste an Titel und Foto, Bedienfeld mit allen Klappbereichen) und je Format der Druck:
  HTML von `#print-root`, `@page`-Regel, Bild im Druckmodus. Die PDFs sind gleich groß und unterscheiden sich nur
  in ihren Metadaten.
- Neue Tests: Sprache der festen Texte (Hilfsfunktionen, Blatt, Druckablauf; Deutsch ohne Angabe, Englisch und
  Französisch mit `sprache`), Rückfrage im Dialog, Settings-Cache nach dem Speichern. Gegenprobe: Ohne das
  Schreiben in den localStorage werden zwei der Cache-Tests rot.

- Der neue Dialog im Browser (Desktop hell und dunkel, Handy): keine Meldung des Browsers mehr, Dialog im
  sichtbaren Bereich, Fokus auf „Vorlage anwenden“, „Abbrechen“ lässt die Vorlage, Bestätigen wendet sie an.
- `npm run lint:ci` ohne Fehler, `npm run test:ci` grün (291 Suites, 5.454 Tests; eine Suite weniger, weil
  `printElements.test.js` in `printLayout.test.js` aufgegangen ist).

**Nicht geprüft:** iOS, Safari, Firefox.

**Aufgefallen und in Stufe 2 behoben** (Tech-Check: eigener Befund): `savePrintFormats` führte nur den Cache
im Speicher nach, nicht den im localStorage (eine Stunde gültig). Nach einem Neuladen druckte die App deshalb bis
zu einer Stunde mit dem alten Stand, und die Sicherung `printFormatsBackupFreiesLayout` galt dann als nicht
vorhanden. Dasselbe Muster haben neun weitere Schreibwege in `customLists.js` (Slogan, Favicon-Text,
Umrechnungstabelle, KI-Prompt, Texte der Startseite, Einstellungen der Inspirationsliste); die sind **nicht**
Teil dieses Vorhabens und stehen im Tech-Check als Befund A15. Seit 28.12.2026 behoben: Es gibt nur noch einen
Schreibweg für `settings/app` (`saveSettings` in `src/utils/settingsFirestore.js`), er führt beide Caches nach.

## Stufe 3: Umsetzung und Prüfung (25.11.2026)

**Aufbau** (Einzelheiten: `docs/features/druck.md`, „Einstellungen: Übersicht und Editor im Vollfenster“):
- **Übersicht** (`PrintFormatsOverview`, `PrintFormatCard`): je Format eine Karte mit Miniatur (Beispielrezept),
  Name, Regel als Satz, Vorlage und Papier; „Bearbeiten“, Duplizieren (Symbol), Entfernen (`DeleteRowButton`, am
  Handy Linksswipe auf der Karte); Kachel „Neues Format“. Darunter „So wählt die App beim Drucken“ (ein Feld je
  Bereich) und „Prüfen mit Rezept“ (nennt das Format und hebt dessen Karte hervor). Bei nur einem Format
  entfallen Regel und Leiste.
- **Editor im Vollfenster** (`PrintFormatScreen`): Leiste mit „Zurück“, Name, Regel und „Speichern“, darunter der
  unveränderte `TemplateFormatEditor`, unten „Vorschau mit“ samt Hinweis, mit welchem Format das Rezept druckt.
- **Regel in Klartext** (`src/utils/print/printFormatRules.js`): aus den Fotolimits werden Bereiche („höchstens
  1 Foto“, „2 bis 3 Fotos“, „alle übrigen“). Am Datenmodell und an `selectPrintFormat` ändert sich nichts; ein
  Test hält beides gleich. Im Editor: „Rezepte mit höchstens N Fotos“ oder „alle übrigen Rezepte“, darunter der
  Bereich, der sich ergibt.

**Entscheidungen bei der Umsetzung (Session, nicht einzeln bestätigt; siehe auch „Offen“):**
- **Gespeichert wird je Handlung**, nicht mehr gesammelt: „Speichern“ im Editor schreibt das eine Format,
  Entfernen schreibt sofort, „Rückgängig“ schreibt erneut. Technisch ist es weiter die ganze Liste (ein Feld in
  `settings/app`), der Reihe nach; scheitert ein Speichern, gilt wieder der letzte gespeicherte Stand.
- **„Neues Format“ und „Duplizieren“ öffnen einen Entwurf**, der erst mit „Speichern“ angelegt wird, mit der
  kleinsten freien Fotoanzahl als Regel. Vorher entstand sofort ein Format ohne Fotolimit, das nie gewählt wurde.
- **Zurück mit ungespeicherten Änderungen fragt nach** („Änderungen verwerfen?“); ein eigener „Abbrechen“-Knopf
  wie im Entwurf entfällt dadurch.
- **Das einzige Format für alle übrigen Rezepte** kann weder entfernt noch auf eine Fotoanzahl umgestellt werden;
  der Editor sagt, warum. Wer die Rollen tauschen will, stellt erst ein anderes Format auf „alle übrigen“.
- **Listen, die sich nicht speichern lassen** (leerer Name, ungültige oder doppelte Fotoanzahl, kein Format für
  den Rest), werden beim Laden korrigiert und mit Hinweis angezeigt (`repairPrintFormats`); geschrieben wird erst
  mit „Jetzt speichern“ oder dem nächsten Speichern. Ohne das ließe sich eine solche Liste nicht mehr speichern,
  weil nur noch ein Format zur Zeit bearbeitet wird.
- **Hinter dem Editor ist die App abgeschaltet** (`inert` auf `#root`), der Fokus kehrt beim Schließen zum
  auslösenden Knopf zurück.
- **Handy:** Die Karten stehen untereinander; im Editor bleiben nur „Zurück“ und „Speichern“ oben stehen, Name
  und Regel scrollen mit dem Inhalt (eine feste Leiste nahm 207 von 664 px).
- Screenshot-Werkzeug: `einstellungen-druck` (ohne gespeicherte Formate), neu `einstellungen-druck-formate`
  (drei Formate) und `einstellungen-druck-editor` (Editor mit Formatleiste, ersetzt
  `einstellungen-druck-formatleiste`); ein voller Lauf macht 286 statt 282 Bilder.

**Abweichungen vom gezeichneten Entwurf C** (zur Bestätigung oder Korrektur):
- Die Regel steht als Auswahlfeld mit Zahlenfeld in der Leiste statt hinter einem Knopf „Gilt für …“, der ein
  Feld aufklappt (ein Klick weniger, kein schwebendes Feld).
- „So wählt die App beim Drucken“ zeigt ein Feld je Bereich („Bis 1 Foto“, „2 bis 3 Fotos“, „Ab 4 Fotos“), nicht
  eines je Fotoanzahl; bei hohen Limits würde die Leiste sonst lang.
- Kein „Abbrechen“ in der Leiste (siehe oben). Am Format für alle übrigen Rezepte ist Entfernen gesperrt und
  erklärt sich per Tooltip, statt zu fehlen.
- Menüband, Zoom, Seitenzahl und Formatvorlagen aus dem Entwurf des Editors sind Stufen 4 und 5.

**Gemessen** (wie im Ist-Zustand: Chromium gegen die Emulatoren, Desktop 1280 × 860, Handy iPhone 13; Höhe der
Seite und Zahl der Bedienelemente im Reiter):

| Zustand | Desktop | Handy | Bedienelemente |
|---|---|---|---|
| Übersicht, ein Format | 860 px (passt auf den Bildschirm) | 1.397 px (2,1 Bildschirme) | 4 |
| Übersicht, drei Formate | 1.132 px (1,3) | 2.386 px (3,6) | 11 |
| Editor, ein Format zur Zeit | 1.504 px Inhalt bei 735 px sichtbarer Höhe (2,0) | 1.671 px bei 619 px (2,7) | 52 |

Zum Vergleich vorher mit drei Formaten: 4.855 px (5,6) am Desktop, 6.418 px (9,7) am Handy, 153 Bedienelemente
auf einer Seite. Unverändert, weil der Vorlagen-Editor erst mit Stufe 4 umgebaut wird: rund 50 Bedienelemente je
Format, und am Handy beginnt die Vorschau erst 1.105 px unter dem oberen Rand, unter allen Reglern.

**Geprüft:**
- Im Browser gegen die Emulatoren (Chromium; Desktop hell und dunkel, Handy hell und dunkel, alle Bilder
  angesehen): Übersicht mit drei Formaten und mit einem, Editor, Rückfrage, kein seitliches Scrollen.
- Abläufe Ende zu Ende mit Blick in Firestore: Name ändern und speichern; doppelte, leere und gültige
  Fotoanzahl; Zurück mit Rückfrage („Abbrechen“ bleibt, „Verwerfen“ schließt, nichts gespeichert); neues Format
  unverändert zurück legt nichts an; neues Format mit Vorlage „Schlicht“ anlegen; duplizieren; entfernen,
  „Rückgängig“, erneut entfernen und sechs Sekunden warten; neu laden. Keine Meldung des Browsers.
- Druck danach: Rezept mit einem Foto druckt mit dem Format „höchstens 1 Foto“ (`@page { size: 14.8cm 21cm }`).
- Handy: Linksswipe auf der Karte zeigt Entfernen, der Hinweis mit „Rückgängig“ liegt über der Navigation und
  stellt das Format am alten Platz wieder her.
- Tests: Regeln (21), Übersicht und Speichern (39), Editor-Fenster (39), Papierformate (2), Lage des
  Rückgängig-Hinweises (2). `npm run lint:ci` ohne Fehler, `npm run test:ci` grün (294 Suites, 5.526 Tests),
  `npx vite build` läuft durch. Gegenprobe: Ohne Warteschlange beim Speichern, ohne Zurücknehmen nach einem
  gescheiterten Speichern, ohne die Prüfung auf doppelte Fotoanzahl, ohne das Ausweichen beim „Rückgängig“ und
  mit vertauschter Reihenfolge der Regel werden jeweils die passenden Tests rot.

**Nicht geprüft:** iOS, Safari, Firefox; Bedienung nur mit Tastatur über den Fokus beim Öffnen und Schließen
hinaus; zwei Admins gleichzeitig (wie bisher gewinnt das letzte Speichern).

**Bekannte Grenzen:** Escape schließt den Editor nicht (die schwebende Formatleiste hört auf dieselbe Taste;
mit Stufe 4 lösbar). Die Zurück-Taste des Browsers ist nicht eingebunden (die App hat dafür keinen gemeinsamen
Baustein); vor dem Schließen des Fensters warnt der Browser. Die Miniaturen zeigen immer das Beispielrezept.

**Aufgefallen und in Stufe 3 behoben** (Tech-Check D12): Der Hinweis „… entfernt · Rückgängig“
(`UndoSnackbar`) lag am Handy hinter der unteren Navigation (beide `z-index` 1200, der Hinweis 24 px über dem
unteren Rand, die Navigation 85 px hoch) und war dort weder zu lesen noch anzutippen. Das betraf alle Bereiche
mit unterer Navigation, nicht nur das Drucklayout (gemessen im Reiter Drucklayout, für die übrigen Stellen aus
dem gemeinsamen Stylesheet abgeleitet). Jetzt steht er um `--bottom-nav-offset` höher.

**Aufgefallen, nicht behoben** (Tech-Check M20, offen): `useSwipeToDelete` ruft `preventDefault` in einem
passiven Touch-Listener auf (Meldung in der Konsole, betrifft alle Listen mit Linksswipe); die Geste
funktioniert trotzdem.

## Stufe 4: Umsetzung und Prüfung (29.12.2026)

**Aufbau** (`TemplateFormatEditor` und `templateEditor/`; Einzelheiten in `docs/features/druck.md`):
- **Menüband** (`Ribbon`, `FontTab`, `PageTab`, `ContentTab`, `TemplateTab`, `PhotoTab`): Reiter wie in Word, mit
  Pfeiltasten wechselbar. *Schrift*: Schriftart des Blatts; Größe (A−/A+), Fett/Kursiv/Unterstrichen, Farbe und
  Ausrichtung des gewählten Elements. *Seite*: Papierformat (mit eigener Größe), Hoch/Quer, Seitenrand, Schriftgröße
  gesamt, Abstände, Zutaten und Zubereitung neben- oder untereinander. *Inhalt*: Häkchen je Element, Infos-Zeile,
  Zutaten farbig hinterlegen, gewähltes Element ausblenden. *Vorlage*: die fünf Vorlagen mit Miniatur, Akzentfarbe,
  Stil der Überschriften. *Foto* (nur solange das Foto gewählt ist, in der Auswahlfarbe): Position, Größe,
  Seitenverhältnis, Anzahl, Ausblenden. Jede Option der bisherigen Seitenleiste hat genau einen Platz.
- **Tisch und Blatt** (`SheetDesk`): das Blatt auf grauem Grund (`--color-print-desk`), am Rechner scrollbar und
  gezoomt (−/+ in Stufen von 25 bis 200 %, „Ganze Seite“ als Start), am Handy so breit wie der Platz. Anklicken
  wählt ein Element (blauer Rahmen wie bisher), Escape oder ein Klick neben das Blatt hebt die Auswahl auf.
- **Seitenleiste** (`ElementAside`): eine Karte je Element mit Beispielzeile in dessen Formatierung und der
  Formatierung in Worten („fett · 120 % · zentriert“), antippen wählt aus; darunter „Ausgeblendet“ mit
  „Einblenden“. Mit Stufe 5 zeigt sie die Formatvorlagen.
- **Fußzeile**: „Seite x von y“ (die Seite in der Mitte des Ausschnitts), „Vorschau mit“ (aus `PrintFormatScreen`
  über `footerStart`), Zoom. Die Zeile „3 Seiten“ der Vorschau entfällt im Editor (`FlowPage` meldet die Seitenzahl
  über `onPageCount`).
- Der Editor füllt das Fenster: `PrintFormatScreen` hat keine Karte und keine eigene Fußzeile mehr.

**Entscheidungen bei der Umsetzung (Session; siehe auch „Entschieden“):**
- Beim Anklicken eines Textelements öffnet sich „Schrift“, beim Foto „Foto“; ist „Inhalt“ offen, bleibt es offen
  (dort wirkt „Ausblenden“ auf die Auswahl). Verschwindet das Foto, fällt der Reiter „Foto“ weg und „Schrift“ gilt.
- Die Ausrichtung des Titels im Reiter „Schrift“ ist die Titelausrichtung des Formats (`style.titleAlign`, bisher
  „Titel ausrichten“ in der Seitenleiste), der Autor & Datum und Infos ohne eigene Ausrichtung folgen; eine eigene
  Ausrichtung am Titel fällt dabei weg. Die übrigen Elemente bekommen wie bisher eine eigene (`overrides`).
- „Ohne Foto“ (Position) und „Ausblenden“ führen beide zu einem Blatt ohne Foto; „Fotos“ im Reiter „Inhalt“ und
  „Einblenden“ in der Seitenleiste holen es zurück (Position „oben“, wenn sie „ohne“ war). Ohne diesen Weg wäre
  ein Foto an Position „ohne“ nicht mehr wählbar und der Reiter „Foto“ unerreichbar.
- „Nach oben“ und „Nach unten“ aus dem Detailblatt kommen mit Stufe 6; „nur dieses Element“ aus dem Detailblatt
  entfällt (Entscheidung Umfang).
- Bezeichnungen wie im Entwurf: „Infos“ statt „Kulinarik / Zeit / Infos“ (auch als Zugänglichkeitsname der Blöcke),
  „Hoch“/„Quer“, „Nebeneinander“/„Untereinander“, F/K/U.
- Neues Farbtoken `--color-print-desk` (der Tisch), sonst nur vorhandene Tokens; `TemplateFormatEditor.css` und
  `PrintFormatScreen.css` kommen ohne eigene Maße aus (Baseline in `massTokenPolicy.test.js` gestrichen).

**Geprüft:**
- Tests: Vorlagen-Editor (36, neu geschrieben: Menüband, Auswahl, alle fünf Reiter, Seitenleiste,
  Zoom und Seitenzahl, Beispielrezept), Druckblatt (Seitenzahl nach außen), `isElementShown`; die Tests des
  Editor-Fensters und der Übersicht laufen mit angepasstem Ersatz-Editor (Fußzeile). `npm run lint:ci` ohne Fehler,
  `npm run test:ci` grün (466 Suites, 8.367 Tests), `npm run knip` ohne Fund, `npx vite build`
  läuft durch.
- Richtlinien: Farben nur über Tokens, Maße aus der Skala, Papier bleibt Papier, Stilgrenzen, Knöpfe (die
  Werkzeug-Schalter des Bands bleiben die Ausnahme des Vorlagen-Editors), deutsche Texte des Admin-Bereichs.
- Im Browser gegen die Emulatoren (Chromium, `scripts/screenshots/run.sh`; Desktop hell und dunkel, Handy hell und
  dunkel, alle Bilder angesehen): Reiter „Schrift“ mit gewähltem Titel, „Seite“, „Inhalt“ mit gewählter Zubereitung,
  „Vorlage“ mit Miniaturen, „Foto“ mit gewähltem Foto, Zoom 90 % mit gescrolltem Tisch; „Ganze Seite“ ergibt am
  Rechner 74 % (64 % bei offenem Reiter „Vorlage“, dessen Miniaturen das Band höher machen). Kein seitliches Scrollen.
  Am Handy brechen Band und Vorlagen-Reihe um, das Blatt füllt die Breite.
- CI zu PR #4072 grün (Tests & Build, Firestore Rules, Functions); gemergt am 29.12.2026. Der Version Bump (Lauf 2985)
  brach mit einem Netzfehler bei GitHub ab, Deploy-Lauf 2435 übersprang deshalb den Deploy (Issue #4073); ausgeliefert
  wurde Stufe 4 mit Deploy-Lauf 2436 nach dem Merge von Stufe 6 (PR #4074).

**Nicht geprüft:** iOS, Safari, Firefox; Bedienung nur mit Tastatur über Reiter, Auswahl und Escape hinaus; zwei
Admins gleichzeitig.

**Bekannte Grenzen:** „Seite x von y“ folgt am Handy nicht dem Scrollen (dort scrollt die ganze Seite, nicht der
Tisch) und zeigt Seite 1. Die Reiter wechseln nicht von selbst, wenn man in der Seitenleiste ein Element wählt und
„Seite“ oder „Vorlage“ offen ist; sie wechseln zu „Schrift“ wie beim Klick ins Blatt. Escape schließt weiter nicht
das Fenster, sondern nur die Auswahl.

## Stufe 5: Umsetzung und Prüfung (29.12.2026)

PR #4075 (Branch `claude/drucklayout-stufe-5-formatvorlagen`, Commit f31ee702), begonnen auf Stufe 6; da PR #4074 noch in
derselben Session gemergt wurde, geht der PR gegen `main`. CI grün (Lauf 1158, nach dem Merge von `main` durch den
Eigentümer); gemergt am 29.12.2026 (Merge 0c2fe815), Version Bump 2988 und Deploy-Lauf 2438 erfolgreich.

**Datenmodell** (`src/utils/print/printTemplates.js`): Jedes Format trägt in `styles` die vier Formatvorlagen
`title`, `heading`, `text`, `info`, jede vollständig: `fontFamily` (`''` = Schriftart des Blatts), `fontSizeScale`
(0,6 bis 2, Faktor zur Blattgröße), `fontBold`, `fontItalic`, `fontUnderline`, `fontColor` (`''` = die Farbe, die das
Element bisher hatte) und `align`. Die fünf Druckvorlagen bringen ihre Abweichungen davon mit (`getTemplateStyles`:
„Foto groß“, „Karte“, „Kompakt“ und „Schlicht“ setzen Titel und Infos linksbündig); `style.titleAlign` entfällt.
`normalizeFlowStyles` ergänzt fehlende Vorlagen aus der Druckvorlage und klemmt Werte. Formate von vor Stufe 5
überführt `stylesFromLegacy` beim Lesen nach der Regel unter „Entschieden“ (Titel → Titel, Autor & Datum und Infos →
Infos, Zutaten und Zubereitung → Text, die erste gewinnt, Überschriften bleiben; die Titelausrichtung des Formats
gilt für Titel und Infos, solange das Element keine eigene hatte). `migrateFormat` schreibt `styles` und streicht
`overrides`; nichts wird zurückgeschrieben, bis jemand speichert. Eine Vorlage anzuwenden setzt auch `styles` zurück,
abweichende Vorlagen zählen als eigene Anpassung (`hasFlowCustomisations`).

**Blatt** (`FlowPage`, `FlowPage.css`): keine Inline-Stile mehr an den Elementen. `textStyleVars` (`printLayout.js`)
setzt je Vorlage die Variablen `--ppf-<vorlage>-font`, `-scale`, `-weight`, `-style`, `-deco`, `-color` und `-align`
ans Blatt, `-font` und `-color` nur mit eigenem Wert; das CSS ordnet sie zu: Titel auf den Titelblock und sein `h1`,
Infos auf Autor & Datum und die Infos-Zeile (Autor & Datum ohne eigene Farbe weiter grau wie bisher), Text auf die
Listen von Zutaten und Zubereitung, Überschrift auf deren `h2` (ohne eigene Farbe schwarz bzw. die Akzentfarbe bei
„Schlicht“). Weil Text an den Listen und Überschrift am `h2` hängt, sind beide Größen unabhängig voneinander.

**Editor:**
- **Reiter Schrift** (`FontTab`): vorn die vier Schalter der Formatvorlagen („Aa“ in der jeweiligen Schrift, Name
  darunter), dann Schriftart der Vorlage (erste Option „Wie das Blatt (Georgia)“), A−/A+ mit Prozent, Fett, Kursiv,
  Unterstrichen, Farbe mit „Auto“ (Standardfarbe zurück), „Formatvorlage … zurücksetzen“ (nur solange sie von der
  Druckvorlage abweicht), Ausrichtung, Anordnung (Stufe 6). Es ist immer eine Vorlage gewählt (zu Beginn Titel):
  Ein Element im Blatt anzuklicken wählt seine Vorlage; eine Vorlage zu wählen (Schalter oder Karte) markiert im Blatt
  ein sichtbares Element, das sie trägt, bei „Überschrift“ Zutaten oder Zubereitung.
- **Seitenleiste** (`StyleAside`, vorher `ElementAside`): wie gezeichnet eine Karte je Formatvorlage mit Beispielzeile
  in ihrer Formatierung (die Überschrift mit Linie, Farbbalken oder in der Akzentfarbe wie auf dem Blatt) und der
  Formatierung in Worten („fett · 120 % · Arial · zentriert“), darunter „Ausgeblendet“ mit „Einblenden“.
- **Schriftart des Blatts** steht jetzt im Reiter Seite („Schriftart gesamt“ neben „Schriftgröße gesamt“); alle
  Vorlagen ohne eigene Schrift folgen ihr.
- Jede Änderung schreibt `styles` mit; ein Format von vor Stufe 5 verliert dabei `overrides` und `style.titleAlign`.

**Entscheidungen bei der Umsetzung:**
- Kein „Klicke ein Element an“ mehr und keine ausgegrauten Werkzeuge: Der Reiter Schrift formatiert immer die
  gewählte Formatvorlage, auch ohne Auswahl im Blatt (Word hat ebenfalls immer eine Formatvorlage „am Cursor“).
- Die Schriftart des ganzen Blatts gehört zu den Blatt-Einstellungen (Seite), nicht in den Reiter Schrift: Dort
  stünden sonst zwei Schriftart-Felder nebeneinander. Die Option „Wie das Blatt (…)“ nennt, was geerbt wird.
- Infos ohne eigene Farbe: Autor & Datum bleibt grau (`#555`), die Infos-Zeile schwarz, wie vor Stufe 5; eine eigene
  Farbe gilt für beide. Die Schwierigkeit in der Infos-Zeile behält ihre Farbe.
- Die vier Formatvorlagen-Schalter im Band sind `role="radio"` wie die Vorlagen im Reiter Vorlage, gestaltet als
  Werkzeug-Schalter (`tfe-tb-btn--style`, Ausnahme der Knopf-Richtlinie wie bisher).
- Die Screenshot-Fixtures (`scripts/screenshots/capture.js`) schreiben kein `overrides: {}` mehr; ihre
  `titleAlign`-Werte laufen über die Überführung und prüfen sie damit mit.

**Geprüft:**
- Tests: `printTemplates` (Vorlagen vollständig, `normalizeTextStyle`, `normalizeFlowStyles`, `stylesFromLegacy`
  mit „erste gewinnt“ und Titelausrichtung, `resolveFlowStyles`, eigene Anpassung, Vorlage setzt zurück),
  `printFormats` (Umstellung schreibt `styles`, streicht `overrides` und `titleAlign`, idempotent), `printLayout`
  (`textStyleCss`, `textStyleVars`, `fontShortName`), Druckblatt (Variablen am Blatt, keine Inline-Stile, Format von
  vor Stufe 5), Vorlagen-Editor (7 neue im Reiter Schrift: Vorlage folgt der Auswahl und umgekehrt, Schriftart je
  Vorlage und „Wie das Blatt“, Größe, Auszeichnung mit fettem Titel, Farbe und Ausrichtung der Infos mit „Auto“,
  Format von vor Stufe 5 wird beim ersten Ändern überführt, Zurücksetzen; Seitenleiste: vier Karten in Worten,
  Beispielzeile, Markierung). `npm run lint:ci` ohne Fehler, `npm run test:ci` grün (467 Suites, 8.407 Tests),
  `npm run knip` ohne Fund, `npx vite build` läuft durch.
- Richtlinien wie in Stufe 4 (Farben, Maße, Papier, Stilgrenzen, Knöpfe, deutsche Texte; `StyleAside.js` statt
  `ElementAside.js` in `NUR_DEUTSCH`).
- Im Browser gegen die Emulatoren (Chromium, `scripts/screenshots/run.sh`, Bildschirm `einstellungen-druck-editor`;
  Desktop hell und dunkel, Handy hell, alle Bilder angesehen): Reiter Schrift mit den vier Schaltern („Aa“ in Georgia,
  Titel und Überschrift fett), „Wie das Blatt (Georgia)“, 100 %, Fett gedrückt beim gewählten Titel, Mitte, Anordnung;
  Seitenleiste mit den vier Karten (Apfelkuchen zentriert, Zutaten mit Linie, 300 g Mehl, Infos klein zentriert) und
  ihren Worten; am Handy bricht das Band in vier Zeilen um, die Schalter bleiben fingergroß.

**Nicht geprüft:** gespeicherte Formate mit `overrides` aus der Produktion (laut Eigentümer gibt es keine; die Regel
ist durch Tests abgedeckt); Safari, Firefox; iPhone und iPad.

**Bekannte Grenzen:** Die Größe einer Formatvorlage ist ein Faktor zur Blattgröße, keine Punktgröße; das Blatt
bleibt die eine Stellschraube für „alles größer“. Eine Formatvorlage gilt für alle Elemente, die sie tragen; eine
Abweichung einzelner Elemente gibt es nicht mehr (entschieden: „Voll, ohne Einzelabweichung“).

## Stufe 6: Umsetzung und Prüfung (29.12.2026)

PR #4074 (Branch `claude/drucklayout-stufe-6-verschieben`, Commit 37a9df0d), begonnen auf Stufe 4; da PR #4072 noch in derselben Session gemergt wurde, geht der PR gegen `main`.
Gemergt am 29.12.2026 (Merge 4bba6a0), Version Bump 2986 und Deploy-Lauf 2436 erfolgreich; damit ist auch Stufe 4 live.

**Datenmodell** (`src/utils/print/printOrder.js`): Jedes Format speichert in `order` die Element-IDs von oben nach
unten; die fünf Vorlagen liefern nur noch die Startreihenfolge (`FLOW_ORDER_DEFAULT`: Titel, Fotos, Autor & Datum,
Infos, Zutaten, Zubereitung). `migrateFormat` ergänzt und repariert die Liste beim Lesen (unbekannte IDs weg,
fehlende hinten, jede einmal), Formate von vor Stufe 6 bekommen die Startreihenfolge; nichts wird zurückgeschrieben,
bis jemand speichert. Zutaten und Zubereitung bleiben ein Paar (`orderUnits`): nebeneinander oder untereinander
laut „Zutaten und Zubereitung“, höchstens die Seiten tauschen. Eine geänderte Reihenfolge zählt als eigene
Anpassung (`hasFlowCustomisations`), eine Vorlage setzt sie zurück (`applyTemplate`).

**Blatt** (`FlowPage`): zeichnet die Einheiten in der Reihenfolge des Formats, jede mit `data-flow-unit` (Index) und
`data-flow-first` (erste Element-ID). Liegt das Foto links oder rechts, teilt sich die erste zusammenhängende Folge
aus Titel, Autor & Datum und Infos das Raster mit dem Foto (`.ppf-header`), alles andere behält seinen Platz; sind
alle drei ausgeblendet, steht das Foto im Fluss. Druck und Vorschau nutzen denselben Weg.

**Verschieben im Editor:**
- **Griff** (`.ppf-grip`, sechs Punkte) am linken Rand des gewählten Elements, nur im Editor (`onGrip`). Ziehen
  (`templateEditor/useSheetDrag.js`, Pointer Events am Dokument, also Maus, Finger und Stift; `touch-action: none`
  am Griff) blendet das Element ab und zeigt die blaue **Ablagelinie** „Hier ablegen“ in der Lücke, in die es fiele;
  die Lücken direkt um das Element selbst sind kein Ziel. Beim Foto erscheinen zwei gestrichelte **Ablageflächen**
  „Foto links/rechts neben den Titel“ (setzen `photoPosition`); aus dem Kopf zurück in den Fluss gezogen, bekommt
  es Position „oben“ und den Platz der Ablage. Fällt eine Hälfte des Paars auf die andere, steht dort
  „Seiten tauschen“ und die Seiten wechseln. Escape bricht das Ziehen ab, die Auswahl bleibt; der Klick, der auf das
  Loslassen folgt, hebt sie nicht auf. Die Maße werden beim ersten Bewegen einmal gemessen, damit die
  eingeblendete Linie das Ziel nicht verschiebt.
- **Ohne Maus** (`templateEditor/ArrangeGroup.js`, Gruppe „Anordnung“ in den Reitern Schrift, Inhalt und Foto):
  „Nach oben“ und „Nach unten“ rücken das gewählte Element um einen Platz, gemessen an den sichtbaren Elementen;
  bei Zutaten und Zubereitung tauscht der erste Schritt die Seiten, danach wandert das Paar; dazu „Seiten
  tauschen“, solange beide nebeneinander sichtbar sind. Im Blatt dasselbe mit Alt+Pfeil hoch/runter am fokussierten
  Element. Das Foto neben dem Titel hat keinen Platz im Fluss: Dort sind die Pfeile aus, die Position entscheidet.
- Die Seitenleiste folgt der Reihenfolge des Formats.

**Entscheidungen bei der Umsetzung:**
- Das Paar Zutaten/Zubereitung bleibt eine Einheit, auch untereinander (Spalten „Untereinander“): Die Reihenfolge
  der beiden wechselt dann über „Nach oben“/„Nach unten“ oder Ziehen aufeinander; ein Element dazwischen gibt es
  nicht (Entwurf: „tauschen die Seiten“).
- Beim Foto neben dem Titel bleibt sein Eintrag in `order` stehen (für den Rückweg); gezeichnet wird er dort nicht.
- Texte des Blatts im Wörterbuch `druck.js` (de/en/fr) wie die übrigen Drucktexte; die Knöpfe des Bands sind
  deutsch (Admin-Bereich, `ArrangeGroup.js` in `NUR_DEUTSCH`). Der Griff ist eine Ausnahme der Knopf-Richtlinie
  (`buttonPolicy`, wie die Werkzeug-Schalter), seine Farben stehen fest wie die Auswahl (Papier-Richtlinie).

**Geprüft:**
- Tests: `printOrder` (Normalisierung, Einheiten, Tauschen, Verschieben, `canMove`), `printTemplates`
  (Startreihenfolge, eigene Anpassung, Vorlage setzt zurück), `printFormats` (`migrateFormat` ergänzt und repariert
  `order`), Druckblatt (gespeicherte Reihenfolge, Paar, Kopf mit Foto an der Seite, Griff, Alt+Pfeil, Ablagelinie,
  Ablageflächen, Seiten tauschen), Vorlagen-Editor (11 neue: Knöpfe in allen Reitern mit Enden, ausgeblendete
  Elemente, Paar und „Seiten tauschen“, Foto an der Seite, Alt+Pfeil, Ziehen in eine Lücke, ans Ende, Foto neben
  den Titel und zurück, Tauschen durch Ziehen, Escape und Loslassen ohne Ziel, Vorlage fragt bei geänderter
  Reihenfolge). `npm run lint:ci` ohne Fehler, `npm run test:ci` grün (467 Suites, 8.402 Tests), `npm run knip` ohne Fund,
  `npx vite build` läuft durch.
- Richtlinien wie in Stufe 4 (Farben, Maße, Papier, Stilgrenzen, Knöpfe, deutsche Texte).
- Im Browser gegen die Emulatoren (Chromium, `scripts/screenshots/run.sh`; Desktop hell und dunkel, Handy hell, alle
  Bilder angesehen): Griff am gewählten Titel mit Gruppe „Anordnung“ (Pfeil hoch aus, da oben), Ziehen der Infos mit
  Ablagelinie zwischen Titel und Fotos, Foto mit beiden Ablageflächen (rechte aktiv), Zutaten auf Zubereitung mit
  „Seiten tauschen“; am Handy Griff in Fingergröße und Ablageflächen im Blatt.

**Nicht geprüft:** Ziehen mit dem Finger auf iPhone und iPad (jsdom und Chromium am Rechner kennen nur die Maus);
Safari, Firefox; Bildschirmleser am Griff.

**Bekannte Grenzen:** Beim Ziehen scrollt der Tisch nicht von selbst mit; ein Ziel außerhalb des Ausschnitts
erreicht man mit „Nach oben“/„Nach unten“ oder kleinerem Zoom. Die Ablagelinie steht zwischen den Einheiten der
ersten Seite wie der Vorschau; die Seitenumbruch-Markierung bleibt ungefähr.

## Stufe 7: Abschluss (29.12.2026)

PR #4077 (Branch `claude/drucklayout-stufe-7-abschluss`, Commit fbcb3328), begonnen auf Stufe 5 und zunächst als
PR #4076 auf deren Branch gestapelt. Der Eigentümer mergte #4076 am 29.12.2026 kurz nach #4075 (Merge 52ed8821), also
in den Branch von Stufe 5, der da schon in `main` war; `main` bekam die Doku dadurch nicht. Deshalb derselbe Branch
noch einmal als PR #4077 gegen `main`. Kein Produktivcode: nur
Doku, Tracker und der Machbarkeitstest. CI grün (Lauf 1161); gemergt am 29.12.2026 auf Wunsch des Eigentümers
(Merge 3db7661c), Version Bump 2989 und Deploy-Lauf 2439 erfolgreich.

**Doku:** `docs/features/druck.md` von 759 auf 278 Zeilen. Die Entwicklerdoku (Vorlagen, Einstellungen, Bausteine,
Sprache, Datenmodell, Umstellung freier Formate, Druckablauf) ist jetzt der Inhalt der Datei, Stand Stufe 7. Die
beiden Altabschnitte vom 04.10.2026 (Feature-Inventar mit Lücken und Anforderungen, Akzeptanzkriterien des
Refactorings) sind zu einem Abschnitt „Verlauf“ gestrafft: was die Analyse fand, was der Umbau und die Stufen 1 bis 7
davon erledigt haben, und eine Tabelle „Noch offen aus der Analyse“ (REQ-04 Druckdialog, REQ-05 weitere Teile,
REQ-06 PDF, REQ-09 Sammeldruck, REQ-10 Schwarz-Weiß und Webfonts, REQ-11 eigenes Recht; REQ-07 überholt). Der
Volltext bleibt über `git show 4bba6a06:docs/features/druck.md` erreichbar. `README.md` (Abschnitt Druck-Layouts)
nennt den Umbau als abgeschlossen.

**Kochschule:** Die Kochschule (Einstellungen › Kochschule, Sammlung `tutorials` in Firestore) hält nur Videos mit
Titel, Kategorie und Link; im Repo gibt es keinen Eintrag zum Drucken. Ob im Live-Projekt ein Video den alten Editor
(Bedienfeld neben der Vorschau, schwebende Leiste) zeigt, ist von der Session aus nicht zu sehen; siehe „Offen“.

**Tech-Check:** P5 ist seit dem 28.12.2026 abgeschlossen (Druck-Teil mit Stufe 1 erledigt, der Icon-Admin bleibt
nach Entscheidung des Betreibers), M20 seit PR #4001 behoben, D12 behoben. P27 ist mit dem Deploy von Stufe 5
(Lauf 2438) behoben: alle vier bestätigten Schmerzpunkte erledigt; das Dashboard trägt je Stufe den PR mit
Merge, Deploy-Lauf und Prüfstand, Stufe 7 als Doku-PR.

**Machbarkeitstest „Word als Stil-Editor“ (Lesart 2):** im Scratchpad der Session, kein Produktivcode, Node
22.24; Bibliotheken `docx` 9.22, `docx-templates` 4.15, `docxtemplater` 3.72 mit `pizzip`, `jszip` 3.10,
`fast-xml-parser` 5.12.
- *Hinweg:* Aus dem App-Format (A4 quer, Rand 1,5 cm, Blattschrift Georgia 11 pt, die vier Formatvorlagen mit
  Schrift, Größenfaktor, fett/kursiv/unterstrichen, Farbe, Ausrichtung) erzeugt `docx` eine Datei mit vier
  Absatz-Formatvorlagen (`BrouTitel`, `BrouUeberschrift`, `BrouText`, `BrouInfos`) und dem Beispielrezept als
  Absätzen, 9,9 KB.
- *Rückweg:* `word/styles.xml` und der Seitenabschnitt in `word/document.xml` werden mit `jszip` und
  `fast-xml-parser` gelesen (rund 60 Zeilen): Schrift (`w:rFonts`), Größe (`w:sz` in halben Punkten, als Faktor
  zur Blattgröße), fett/kursiv/unterstrichen (`w:b`, `w:i`, `w:u`; Word schreibt `w:val="0"` für „aus“), Farbe
  (`w:color`), Ausrichtung (`w:jc`), Seite (`w:pgSz` in Twips, bei `orient="landscape"` ist `w:w` die lange Seite),
  Ränder (`w:pgMar`). Direkte Formatierung an Textläufen (`w:rPr` im Absatz) wird erkannt und gemeldet, statt sie
  in eine Vorlage zu übernehmen.
- *Ergebnis:* Die Rundreise ohne Änderung liefert dasselbe Modell bis auf die Rundung auf halbe Punkte (Faktor
  2,2 → 2,18; 1,26 → 1,27; 0,9 → 0,91). Änderungen, wie Word sie bei „Formatvorlage ändern“ schreibt (Titel: Arial,
  28 pt, nicht fett, dunkelrot, linksbündig; Infos kursiv; Ränder 2 cm), kommen vollständig zurück; eine von Hand fett
  gesetzte Zutat wird als direkte Formatierung gemeldet. `docx-templates` (`+++INS title+++`) und `docxtemplater`
  (`{title}`) füllen beide eine Word-Vorlage mit Platzhaltern fehlerfrei.
- *Bibliotheken:* `docx` erzeugt, liest nicht: 1,13 MB ESM, 258 KB gzip, müsste nachgeladen werden. `docx-templates`
  (195 KB, 58 KB gzip) und `docxtemplater` mit `pizzip` (190 KB, 52 KB gzip) füllen Vorlagen, lesen aber ebenfalls
  keine Formatvorlagen zurück; für den Rückweg reichen `jszip` und `fast-xml-parser` (zusammen rund 55 KB gzip).
  Alle MIT-lizenziert.
- *Nicht geprüft:* echtes Word (nicht in der Session; die Änderungen wurden so ins XML geschrieben, wie die
  OOXML-Spezifikation sie für „Formatvorlage ändern“ vorsieht, nicht in Word beobachtet), Pages und LibreOffice
  (Pages flacht Formatvorlagen beim Speichern als docx häufig zu direkter Formatierung ab), der Rundweg am iPhone
  (Download, Word, Teilen, Datei-Upload in der PWA), Schriften, die Word kennt und der Browser nicht.
- *Bewertung:* technisch machbar, Aufwand mittel (geschätzt zwei Tage: Export, Upload, Zuordnung der Vorlagen,
  Meldungen für direkte Formatierung und unbekannte Vorlagen, Tests). Der Nutzen ist seit Stufe 5 gering: Der
  Editor stellt dieselben vier Formatvorlagen direkt am Blatt ein, der Word-Weg brächte nur die gewohnte
  Word-Oberfläche und drei Fallen (direkte Formatierung statt Vorlage, Schriften und Umbruch in Word anders als im
  Browser, Pages und LibreOffice). **Empfehlung: nicht bauen, solange der Editor reicht.** Wenn doch, dann als Import
  „Formatvorlagen aus Word übernehmen“ (nur Formatvorlagen und Seite, Fotos und Anordnung bleiben in der App), mit
  `docx` für den Export und eigenem Rücklesen; eine Vorlagen-Bibliothek braucht es dafür nicht.

**Geprüft:** `npm run lint:ci` ohne Fehler, `src/i18nPolicy.test.js` und `src/browserBasisPolicy.test.js` (lesen
die Doku) grün; Links und Pfade in `druck.md` gegen das Repo geprüft. Kein Test- oder Buildlauf nötig, weil sich
kein Code ändert.

## Bewusste Verhaltensänderungen

| # | Vorher | Nachher | Stufe |
|---|---|---|---|
| V-1 | Freie Formate drucken mit von Hand platzierten Kästen; zu langer Text wird abgeschnitten | Sie drucken als Vorlage „Klassisch“ (Fließlayout, mehrseitig) mit übernommener Schrift, Sichtbarkeit und Fotoanzahl | 1 |
| V-2 | Ohne gespeicherte Formate gilt ein eingebautes freies Standardformat | Ohne gespeicherte Formate gilt die Vorlage „Klassisch“ | 1 |
| V-3 | Einstellungen › Drucklayout bietet den Drag-&-Drop-Editor und „Auf Vorlage umstellen“ | Beides entfällt; jedes Format ist eine Vorlage | 1 |
| V-4 | Freie Formate drucken randlos (`@page margin: 0`), der Abstand steckt in den Kästen | Sie drucken mit dem Seitenrand der Vorlage (1,5 cm) | 1 |
| V-5 | Einleitungstext des Reiters siezt und beschreibt Drag & Drop | Neuer Text in Du-Form ohne Drag & Drop | 1 |
| V-6 | Rückfrage beim Anwenden einer Vorlage als Meldung des Browsers (`window.confirm`) | Dialog der App (`ConfirmDialog`) | 2 |
| V-7 | Nach dem Speichern und einem Neuladen druckt die App bis zu einer Stunde mit den alten Formaten | Gespeicherte Formate gelten sofort | 2 |
| V-8 | Alle Formate stehen aufgeklappt untereinander, jedes mit Galerie, Bedienfeld und Vorschau | Übersicht mit einer Karte je Format; ein Format zur Zeit im Editor im Vollfenster | 3 |
| V-9 | Ein Knopf „Druckformate speichern“ ganz unten speichert alles; bis dahin ist nichts gespeichert, auch kein Entfernen | Gespeichert wird je Handlung: „Speichern“ im Editor, Entfernen sofort (sechs Sekunden „Rückgängig“) | 3 |
| V-10 | Zahlenfeld „Maximale Fotoanzahl“ je Format mit Erklärtext | Regel in Klartext auf der Karte und in der Leiste „So wählt die App beim Drucken“; im Editor „höchstens N Fotos“ oder „alle übrigen Rezepte“ mit dem Bereich, der sich ergibt | 3 |
| V-11 | „Neues Format“ und „Duplizieren“ legen sofort ein Format ohne Fotolimit an (wird nie gewählt, solange ein anderes ohne Limit davor steht) | Beide öffnen einen Entwurf mit der kleinsten freien Fotoanzahl; angelegt wird erst mit „Speichern“ | 3 |
| V-12 | Fehler in der Liste (doppelte Fotoanzahl, kein Format ohne Limit, leerer Name) werden angezeigt und sperren das Speichern, bis sie von Hand behoben sind | Eine solche gespeicherte Liste wird beim Laden korrigiert und mit Hinweis angezeigt; im Editor verhindern die Prüfungen, dass sie neu entsteht | 3 |
| V-13 | Vorschau-Rezept oben im Reiter, je Format „Aktives Format für dieses Rezept“ oder „Nicht aktiv“ | „Prüfen mit Rezept“ in der Übersicht (nennt das Format, hebt die Karte hervor), „Vorschau mit“ im Editor | 3 |
| V-14 | Hinweis „… entfernt · Rückgängig“ liegt am Handy hinter der unteren Navigation (app-weit) | Er steht darüber und lässt sich antippen | 3 |

Außerhalb der Stufen (Auftrag des Eigentümers vom 27.12.2026): Hat ein Rezept mehr als eine Zwischenüberschrift in der
Zubereitung, druckt das Blatt die Schritte wie die Rezeptansicht als 1.1, 1.2, 2.1 statt durchlaufend
(`src/utils/schrittNummern.js`, `buildStepLines`); die Liste rückt dafür um 1 em weiter ein. In der Session in der
Druckvorschau in Chromium geprüft, nicht auf Papier und nicht auf iPhone oder iPad.

Alles Übrige bleibt gleich: Vorlagen-Formate sehen in Vorschau und Druck aus wie vorher, und die App wählt das
Format wie vorher.

**Drucken am iPhone, 30.12.2026** (Meldung des Eigentümers mit Video), in zwei Schritten:

1. PR #4088 (gemergt, Merge 39e11d9, Deploy-Lauf 2450 erfolgreich): `printRunner` schloss sein Druckfenster direkt nach
   `print()`, es blitzte nur auf. Seitdem blieb es offen, mit einem Knopf „Drucken“. Am Gerät: Weder von selbst noch nach
   dem Tipp kam ein Druckdialog, iOS ignoriert `print()` dort.
2. PR #4089 (offen, Branch `claude/magical-lovelace-cc4vvl`): Das Fenster ist wieder weg. Das iPhone, und das iPad als
   installierte App, machen aus dem Blatt ein PDF und öffnen das Teilen-Menü, dort steht „Drucken“
   (`docs/features/druck.md`, „Druckablauf“). Dabei behoben: Viele Küchentypen liefen neben einem Foto ins Bild, jetzt
   brechen sie um. Geprüft mit dem Produktions-Build in Chromium und in WebKit 2.52 (WebKitGTK, dieselbe Engine wie
   Safari) mit A4 zweispaltig und A6 einspaltig über mehrere Seiten; das Teilen-Menü selbst nur nachgestellt.

## Offen

- **Nach dem Deploy am iPhone drucken,** in der App vom Home-Bildschirm: Geht das Teilen-Menü auf, steht „Drucken“ darin,
  und stimmt das Blatt auf Papier? Dasselbe einmal am iPad als installierte App.
- **Nach dem Deploy von Stufe 3 am Gerät ansehen:** Übersicht und Editor am iPhone (in der Session nur in
  Chromium geprüft), dort auch einmal ein Format per Linksswipe entfernen und „Rückgängig“ antippen (D12).
- **Nach dem Deploy von Stufe 4 am Gerät ansehen:** das Menüband am iPhone (Reiter scrollen seitlich), das Blatt in
  voller Breite, die Seitenleiste darunter; am Rechner Zoom und „Ganze Seite“ mit Maus und Tastatur.
- **Nach dem Deploy von Stufe 5 am Gerät ansehen:** den Reiter Schrift mit den vier Schaltern am iPhone (das Band
  bricht in mehrere Zeilen um), die Karten der Formatvorlagen unter dem Blatt; am Rechner einmal eine Vorlage mit eigener
  Schriftart drucken.
- **Nach dem Deploy von Stufe 6 am Gerät ansehen:** den Griff mit dem Finger ziehen (iPhone, iPad mit Stift), ob
  die Seite dabei stillhält (`touch-action: none` am Griff) und die Ablagelinie dem Finger folgt; „Nach oben“ und
  „Nach unten“ als Ausweg.
- **Produktivdaten:** Welche Formate im Live-Projekt gespeichert sind, ist von der Session aus nicht zu sehen.
  Nach dem Deploy von Stufe 1 einmal Einstellungen › Drucklayout öffnen, die umgestellten Formate prüfen und
  speichern.
- **Tech-Check:** nichts mehr offen; P27 (Bedienbarkeit der Vorlagen-Konfiguration) ist mit dem Deploy von
  Stufe 5 behoben, P5 seit dem 28.12.2026 abgeschlossen, M20 und D12 behoben; das Dashboard führt PR #4077 als
  gemergt.
- **Kochschule:** Nach dem Deploy in Einstellungen › Kochschule nachsehen, ob ein Video den alten Editor zeigt
  (Bedienfeld neben der Vorschau, schwebende Leiste, Vorlagen-Reihe); wenn ja, neu aufnehmen oder entfernen. Im
  Repo gibt es keinen Eintrag, die Videos liegen nur im Live-Projekt.
- **Word als Stil-Editor:** laut Machbarkeitstest (Stufe 7) machbar, aber nicht empfohlen; kein Plan, solange der
  Editor reicht.

Erledigt am 29.12.2026 (per Auswahl des Eigentümers, siehe „Entschieden“): Anordnung ändern (Umsortieren, Stufe 6),
Word-Weg (Machbarkeitstest in Stufe 7), Umfang (voll, ohne Einzelabweichung), Stufe 3 bestätigt, Übergang der
`overrides` in Formatvorlagen, verschiebbare Blöcke.

## Annahmen der Session (nicht ausdrücklich bestätigt)

- Datenmodell und Speicherort bleiben: Formate als Feld `printFormats` in `settings/app`, `layoutVersion` 3.
  Neue Felder kommen nur additiv dazu (Stufen 5 und 6).
- Dateien werden in Stufe 2 verschoben, nicht in Stufe 1, damit Stufe 1 als reine Entfernung lesbar bleibt.
- Der erste Commit von Stufe 1 trägt `refactor:` (Patch), obwohl der Editor für Admins sichtbar entfällt.
- Der erste Commit von Stufe 3 trägt `feat:` (Minor): Die Übersicht und der Editor im Vollfenster sind für
  Admins eine neue Oberfläche.
- Die Korrektur des Rückgängig-Hinweises (`UndoSnackbar.css`, eine Zeile, app-weit) läuft in Stufe 3 mit, weil
  das Entfernen eines Formats am Handy sonst nicht rückgängig zu machen wäre.
