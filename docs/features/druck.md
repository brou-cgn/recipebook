# Druck

_Stand: 29.12.2026 (Vorhaben Drucklayout, Stufen 1 bis 7 umgesetzt; Tracker `docs/vorhaben/drucklayout.md`).
Was vor dem Umbau galt und was aus der Analyse vom 04.10.2026 noch offen ist, steht am Ende unter „Verlauf“._


Rezepte werden über **Druckformate** gedruckt. Die Formate liegen zentral in Firestore
(`settings/app.printFormats`) und gelten für alle Nutzer. Bearbeitet werden sie in den Einstellungen
im Tab **Drucklayout**.

## Ein Layouttyp: Vorlagen

Jedes Format ist eine **Vorlage (Fließlayout)**, `layoutType: 'flow'`: Der Inhalt fließt von oben nach
unten wie in Word und läuft bei langen Rezepten auf die nächste Seite. Bedienung im Editor: Vorlage wählen,
die vier Formatvorlagen im Menüband formatieren, Elemente im Blatt anklicken, ein- und ausblenden und
verschieben (siehe „Einstellungen: Übersicht und Editor im Vollfenster“).

Das frühere **freie Layout** (Elemente von Hand in cm platziert, Formate ohne `layoutType`, Text wurde
bei zu langem Inhalt abgeschnitten) ist seit dem 25.11.2026 entfernt. Gespeicherte freie Formate werden
beim Lesen auf eine Vorlage umgestellt, siehe „Umstellung freier Formate“.

## Einstellungen: Übersicht und Editor im Vollfenster

Seit Stufe 3 (Entwurf C des Vorhabens) besteht der Reiter aus zwei Ansichten:

- **Übersicht** (`PrintFormatsOverview`, `PrintFormatCard`): je Format eine Karte mit Miniatur, Name, Regel in
  Klartext, Vorlage und Papier, dazu „Bearbeiten“, Duplizieren und Entfernen (`DeleteRowButton`, am Handy
  Linksswipe). Darunter die Leiste „So wählt die App beim Drucken“ und „Prüfen mit Rezept“. Gibt es nur ein
  Format, entfallen Regel und Leiste.
- **Editor im Vollfenster** (`PrintFormatScreen`, Portal in `document.body`, `role="dialog"`): ein Format zur
  Zeit. Oben die Leiste mit „Zurück“, Name, Regel und „Speichern“, darunter der `TemplateFormatEditor`, der das
  Fenster füllt. Am Desktop stehen Leiste und Fußzeile, der Tisch mit dem Blatt scrollt; am Handy bleiben nur
  „Zurück“ und „Speichern“ oben stehen, alles andere scrollt mit. Escape hebt die Auswahl im Blatt auf und
  schließt das Fenster nicht, die Zurück-Taste des Browsers ist nicht eingebunden.
- **Vorlagen-Editor mit Menüband** (`TemplateFormatEditor`, Vorhaben Drucklayout Stufe 4, Entwurf C): oben das
  Menüband (`templateEditor/Ribbon.js`) mit den Reitern Schrift, Seite, Inhalt und Vorlage, dazu „Foto“, solange
  das Foto gewählt ist (`FontTab`, `PageTab`, `ContentTab`, `TemplateTab`, `PhotoTab`); in der Mitte das Blatt auf
  dem Tisch (`SheetDesk`: Zoom 25 bis 200 %, „Ganze Seite“, am Handy so breit wie der Platz); rechts die
  Seitenleiste der Formatvorlagen (`StyleAside`: Karte je Formatvorlage mit Beispielzeile und Formatierung in
  Worten, antippen wählt sie, darunter „Ausgeblendet“ mit „Einblenden“); unten „Seite x von y“, „Vorschau mit“
  (`footerStart` aus `PrintFormatScreen`) und der Zoom. Anklicken im Blatt wählt ein Element und damit seine
  Formatvorlage; der Reiter „Schrift“ formatiert die Formatvorlage, beim Foto formatiert „Foto“ das Foto; ist
  „Inhalt“ offen, bleibt es offen.
- **Formatvorlagen** (Stufe 5): Schrift, Größe, Auszeichnung, Farbe und Ausrichtung stehen an vier Formatvorlagen
  Titel, Überschrift, Text (Zutaten und Zubereitung) und Infos (Autor & Datum, Infos-Zeile), nie an einem Element.
  Der Reiter „Schrift“ zeigt vorn die vier Schalter, dann Schriftart der Vorlage („Wie das Blatt“ erbt die des
  Blatts aus dem Reiter „Seite“), Größe in Prozent, Fett/Kursiv/Unterstrichen, Farbe mit „Auto“ und „Formatvorlage …
  zurücksetzen“ (holt die Druckvorlage zurück). Eine Vorlage zu wählen markiert im Blatt ein Element, das sie trägt.
- **Elemente verschieben** (Stufe 6): Am gewählten Element steht links ein Griff; ziehen zeigt die blaue
  Ablagelinie „Hier ablegen“, beim Foto zwei Ablageflächen neben dem Titel, bei Zutaten und Zubereitung
  „Seiten tauschen“ auf dem Partner (`templateEditor/useSheetDrag.js`). Ohne Maus: Gruppe „Anordnung“ mit „Nach
  oben“, „Nach unten“ und „Seiten tauschen“ in den Reitern Schrift, Inhalt und Foto (`templateEditor/ArrangeGroup.js`)
  oder Alt+Pfeil im Blatt. Die Reihenfolge steht am Format (`order`, `src/utils/print/printOrder.js`).

**Regel in Klartext** (`src/utils/print/printFormatRules.js`): Gespeichert bleibt je Format das Fotolimit
`maxPhotos` (oder `null` für „alle übrigen“), gewählt wird wie bisher mit `selectPrintFormat`.
`describeFormatRules(formats)` macht daraus je Format einen Bereich (`range` von/bis, `rest` ab, `all`) oder
`unused`, wenn das Format nie gewählt würde (zweites Format ohne Limit, das erste der Liste gewinnt). Ein
Test hält die Beschreibung mit `selectPrintFormat` gleich. Im Editor stellt man „Rezepte mit höchstens N
Fotos“ oder „alle übrigen Rezepte“ ein; die Zeile darunter nennt den Bereich, der sich mit den anderen
Formaten ergibt, und welches Format dadurch verdrängt würde. Das einzige Format für den Rest kann seine
Regel nicht wechseln und nicht entfernt werden.

**Speichern** (`PrintFormatsSettings`, Funktion `commit`): Gespeichert wird je Handlung, nicht mehr gesammelt.
Die Formate liegen als ein Feld in `settings/app`, jedes Speichern schreibt deshalb die ganze Liste. `commit`
zeigt die neue Liste sofort, speichert der Reihe nach (ein zweites Speichern wartet auf das erste), lädt
danach den gespeicherten Stand und nimmt die Anzeige zurück, wenn das Speichern scheitert.
- „Speichern“ im Editor schreibt das eine Format an seinem Platz, ein neues ans Ende. „Neues Format“ und
  „Duplizieren“ öffnen nur einen Entwurf mit der nächsten freien Fotoanzahl (`newFormatMaxPhotos`).
- Entfernen speichert sofort; `useUndoableDelete` zeigt sechs Sekunden „Rückgängig“, das das Format am alten
  Platz wieder einfügt und erneut speichert. Hat inzwischen ein anderes Format dieselbe Fotoanzahl, kommt es
  ohne Regel zurück.
- Mit ungespeicherten Änderungen fragt „Zurück“ nach (`ConfirmDialog`), der Browser warnt vor dem Schließen.

**Listen, die sich nicht speichern lassen:** `repairPrintFormats` korrigiert beim Laden Namen und Regeln, die
die Prüfung beim Speichern ablehnen würde (leerer Name, ungültige oder doppelte Fotoanzahl, kein Format für
den Rest). Weil jedes Format einzeln bearbeitet wird, ließe sich eine solche Liste sonst nie wieder speichern.
Die Übersicht nennt jede Korrektur und bietet „Jetzt speichern“ an; bis dahin ist nichts geschrieben.

## Bausteine

Seit Stufe 2 liegt das Modul in zwei eigenen Ordnern, dazu ein Firestore-Modul und ein Wörterbuch.

| Datei | Aufgabe |
|---|---|
| `src/utils/print/printTemplates.js` | Vorlagen, Stiloptionen, Formatvorlagen (`styles`, `getTemplateStyles`, `normalizeFlowStyles`, Übergang alter `overrides` mit `stylesFromLegacy`), Papierformate (`findPaperPreset`, `describePaper`) |
| `src/utils/print/printFormats.js` | Formatwahl, Umstellung und Normalisierung beim Lesen (`migrateFormat`), Validierung, Erzeugen/Duplizieren |
| `src/utils/print/printOrder.js` | Reihenfolge der Elemente auf dem Blatt (`order`): Normalisierung, Einheiten (Zutaten und Zubereitung als Paar), Tauschen, Verschieben um einen Platz oder vor ein anderes Element |
| `src/utils/print/printFormatRules.js` | die Regel je Format in Worten (`describeFormatRules`, Sätze und Kurzformen), Fotoanzahl eines neuen Formats, Korrektur nicht speicherbarer Listen (`repairPrintFormats`) |
| `src/utils/print/printLayout.js` | Seitenmaß A4 und Schriftarten (`fontShortName`), Seitengröße eines Formats, CSS der Formatvorlagen (`textStyleCss` für Karten und Schalter, `textStyleVars` für das Blatt) |
| `src/utils/print/printRecipe.js` | Rezeptdaten und Formulierungen für den Druck (eine Quelle); `druckTexte(sprache)` liefert die Texte aus dem Wörterbuch |
| `src/utils/print/printSampleRecipe.js` | Beispielrezept für Miniaturen und die Vorschau ohne gewähltes Rezept |
| `src/utils/printFormatsFirestore.js` | Laden und Speichern in `settings/app` (`getPrintFormats`, `loadPrintFormatsForEditing`, `savePrintFormats`), Sicherungen |
| `src/i18n/texte/druck.js` | die festen Texte des Blatts auf Deutsch, Englisch und Französisch |
| `src/components/print/PrintPage.js` | Einstieg des Renderers für Vorschau und Druck: reicht an `FlowPage` weiter und lädt `PrintPage.css` |
| `src/components/print/FlowPage.js` | **der** Renderer: Fließlayout in der Reihenfolge des Formats, Auswahl in der Vorschau, Griff, Ablagelinie und Ablageflächen beim Verschieben, Seitenumbruch-Markierung |
| `src/components/print/printElementRenderers.js` | ein Renderer je Teil des Rezepts (Titel, Autor & Datum, Infos, Zutaten, Zubereitung, Foto 1–4) |
| `src/components/print/printRunner.js` | Druckablauf (`#print-root`, `@page`, `window.print()`, Aufräumen) |
| `src/components/print/usePreviewScale.js` | Maßstab, mit dem das Blatt in die Vorschau passt |
| `src/components/print/TemplateFormatEditor.js` + `templateEditor/` | Vorlagen-Editor mit Menüband (`Ribbon`, ein Reiter je Datei), Tisch mit Blatt und Zoom (`SheetDesk`), Seitenleiste der Formatvorlagen (`StyleAside`), Segmente (`Segmented`); `TemplateFormatEditor.css` enthält auch die gemeinsamen Bedienelemente (`pfe-select`, `pfe-hint`, `pfe-props-number`) |
| `src/components/print/PrintFormatsSettings.js` | Reiter „Drucklayout“: Laden, Speichern der Reihe nach (`commit`), Entfernen mit Rückgängig, welches Format gerade im Editor ist |
| `src/components/print/PrintFormatsOverview.js`, `PrintFormatCard.js` + `PrintFormatsSettings.css` | Übersicht: Karten, Leiste „So wählt die App beim Drucken“, „Prüfen mit Rezept“, Hinweise zu umgestellten und korrigierten Formaten |
| `src/components/print/PrintFormatScreen.js` + `.css` | Editor im Vollfenster: Leiste mit Name, Regel und Speichern, Rückfrage beim Verwerfen, Rezept der Vorschau (in der Fußzeile des Editors) |

Von außen greifen nur drei Stellen zu: `Settings.js` bindet `PrintFormatsSettings` ein, `RecipeDetail.js`
wählt das Format (`selectPrintFormat`, `getPrintFormats`) und druckt (`printRecipe`), `printFormatsFirestore.js`
liest und schreibt über `getSetting` und `saveSettings` (`src/utils/settingsFirestore.js`). Der Cache der
Einstellungen gehört diesem Modul: Jedes Speichern führt Speicher und localStorage nach, sonst gälte nach
einem Neuladen bis zu einer Stunde der alte Stand.

## Sprache

Gedruckt wird immer deutsch. Die festen Texte (Überschriften, „Von … erstellt am …“, Minuten, Schwierigkeit,
Platzhalter der Vorschau) stehen in `src/i18n/texte/druck.js` in drei Sprachen. Weil das Blatt außerhalb des
React-Baums der App entsteht, holt es sie nicht über `useTexte`, sondern über `druckTexte(sprache)`; ohne
Sprache gilt Deutsch. `printRecipe`, `PrintPage` und `FlowPage` nehmen `sprache` schon entgegen, kein Aufrufer
gibt sie mit. Phase B des Vorhabens Mehrsprachigkeit muss dort nur die Sprache der App durchreichen und die
Rezeptinhalte übersetzt übergeben. Der Wortlaut folgt der Rezeptansicht (`rezeptansicht.js`). Das Datum kommt
aus `formatiereDatum` (`src/i18n/format.js`).

## Datenmodell (layoutVersion 3)

```js
{
  id, name,
  maxPhotos,            // null = gilt für alle; sonst Format gilt bei Fotoanzahl <= maxPhotos
  layoutType: 'flow',
  template: 'classic',  // Vorlage, von der der Stil ausging
  orientation,          // 'portrait' | 'landscape' (aus Seitenmaßen abgeleitet)
  pageWidthCm, pageHeightCm,   // immer explizit, 5..200
  fontFamily,           // gleich style.fontFamily
  layoutVersion: 3,
  style: { fontFamily, baseSize, accent, spacing, headingStyle, metadataStyle,
           photoPosition, photoSize, photoAspect, photoCount, columns, tintIngredients,
           marginCm, show: { title, authorDate, metadata, photos, ingredients, steps } },
  styles: { title, heading, text, info },  // je { fontFamily, fontSizeScale, fontBold, fontItalic, fontUnderline, fontColor, align }
  order: ['title', 'photos', 'authorDate', 'metadata', 'ingredients', 'steps']   // Reihenfolge auf dem Blatt (Stufe 6)
}
```

* `style` und `styles` sind immer vollständig (beim Anwenden einer Vorlage werden alle Werte geschrieben). In
  `styles` heißt `fontFamily: ''` „Schriftart des Blatts“ (`style.fontFamily`) und `fontColor: ''` „die Farbe, die das
  Element ohne Vorlage hat“ (Autor & Datum grau, Überschriften schwarz bzw. Akzentfarbe bei „Schlicht“);
  `fontSizeScale` ist ein Faktor zur Blattgröße (`baseSize`). Eine Vorlage anzuwenden setzt beides und `order`
  zurück (mit Rückfrage im `ConfirmDialog`, wenn es Änderungen gibt).
* Formate von vor Stufe 5 trugen `overrides` (Formatierung je Element) und `style.titleAlign`; `migrateFormat`
  überführt beides beim Lesen in `styles` (`stylesFromLegacy`: Titel → Titel, Autor & Datum und Infos → Infos,
  Zutaten und Zubereitung → Text, die erste gewinnt, Überschriften bleiben; die Titelausrichtung gilt für Titel und
  Infos) und streicht die alten Felder. Das Blatt bekommt die Vorlagen als Variablen `--ppf-<vorlage>-*`
  (`textStyleVars`), `FlowPage.css` ordnet sie den Elementen zu; an den Elementen steht kein Inline-Stil.
* `order` nennt jede Element-ID einmal; Zutaten und Zubereitung stehen immer nebeneinander (sie tauschen höchstens die
  Seiten). Liegt das Foto links oder rechts (`photoPosition`), teilt sich die erste Folge aus Titel, Autor & Datum und
  Infos das Raster mit ihm; sein Eintrag in `order` bleibt für den Rückweg nach oben. Formate ohne `order` bekommen beim
  Lesen die Startreihenfolge.
* Die Normalisierung (`normalizeFlowStyle`, `normalizeFlowStyles`, `normalizeFlowOrder`) korrigiert unbekannte oder ungültige Werte beim Lesen.
* Der **Seitenrand** wird im Druck als `@page margin` gesetzt (`printRunner`), die Inhaltsbreite ist Seitenbreite minus Ränder.
  Der Browser bricht die Seiten um; Listeneinträge und Überschriften werden nicht getrennt.
* Die Vorschau markiert die Seitenumbrüche nur **ungefähr** (sie rechnet mit der Inhaltshöhe, der Browser entscheidet beim Druck).
* **Klick in der Vorschau:** `FlowPage` zeichnet jedes Element mit `data-flow-el` und meldet die Auswahl über `onSelectElement`;
  `TemplateFormatEditor` hält sie und zeigt im Menüband den Reiter dazu („Schrift“, beim Foto „Foto“). Die Seitenzahl der
  Vorschau meldet `FlowPage` über `onPageCount` an die Fußzeile des Editors.
* **Ziehen in der Vorschau:** Jede Einheit des Blatts trägt `data-flow-unit` (Index) und `data-flow-first` (erste Element-ID),
  die Ablageflächen `data-drop-side`. `useSheetDrag` misst sie beim ersten Bewegen einmal und meldet beim Loslassen
  `{ kind: 'gap', index, beforeId }`, `{ kind: 'side', side }` oder `{ kind: 'swap' }`; `TemplateFormatEditor` macht daraus
  `moveBefore`, `photoPosition` oder `swapBody`. `FlowPage` zeigt den Zustand über `dragging` und `dropTarget`.

**Formatwahl:** `selectPrintFormat(formats, fotoanzahl)` nimmt unter den Formaten mit
`maxPhotos >= fotoanzahl` das mit dem kleinsten Wert (bei Gleichstand das zuerst gelistete).
Gibt es keins, gilt das Format ohne `maxPhotos`. Ist nichts gespeichert, gilt `DEFAULT_PRINT_FORMATS`:
die Vorlage „Klassisch“ auf A4 hoch.

**Validierung** (`validatePrintFormats`, blockiert das Speichern): mindestens ein Format
ohne `maxPhotos`, Name nicht leer, `maxPhotos` eindeutig und ganzzahlig ≥ 0, Seitenmaße
5–200 cm, Seitenrand 0–5 cm, Format ≤ 8 KB.

**Neue Vorlage:** Eintrag in `PRINT_TEMPLATES` (`printTemplates.js`) mit den abweichenden Stilwerten. Ein Test prüft, dass jede
Vorlage gültig ist und sich von den anderen unterscheidet.

**Neuer Teil des Rezepts auf dem Blatt:** Eintrag in `FLOW_ELEMENTS` (`printTemplates.js`), Renderer in
`PRINT_ELEMENT_RENDERERS` (`printElementRenderers.js`) und sein Platz in `FlowPage.js`. Achtung:
`normalizeFlowStyle` zeigt jeden Teil an, den ein gespeichertes Format nicht ausdrücklich ausblendet. Soll ein
neuer Teil in bestehenden Formaten zunächst fehlen, braucht er dort einen eigenen Standard.

## Umstellung freier Formate

`migrateFormat` (`printFormats.js`) ist rein und idempotent und läuft bei **jedem Lesen** (`getPrintFormats`
für den Druck, `loadPrintFormatsForEditing` für die Einstellungen). Vorlagen-Formate werden dabei nur
normalisiert. Alles ohne `layoutType: 'flow'` wird zur Vorlage „Klassisch“: das freie Layout jeder
`layoutVersion`, das noch ältere Flex-Layout (`elementOrder`, `imageWidth`, `imageAlign`, `imageColumns`) und
defekte Daten.

| | |
|---|---|
| Übernommen | `id`, `name`, `maxPhotos`, Seitengröße und Ausrichtung (geklemmt auf 5–200 cm), Schriftart |
| Sichtbarkeit | Titel, Autor & Datum, Infos, Zutaten und Zubereitung sind zu sehen, wenn ihr Kasten nicht ausgeblendet war |
| Fotos | Die Zahl der sichtbaren Fotokästen (Foto 1–4) wird zur Fotoanzahl; war keiner sichtbar: „Ohne Foto“ |
| Fehlende Kästen | zählen so, wie das freie Layout sie ergänzte: sichtbar, außer Foto 2–4 |
| Nicht übernommen | Positionen, Größen, Drehung, Rahmen und die Formatierung einzelner Kästen, ebenso die eigenen Kästen „Überschrift Zutaten/Zubereitung“ (die Vorlage setzt die Überschriften selbst) |

Umgestellte Formate tragen beim Lesen `migrationNotes: ['free-layout-converted']` (`isConvertedFreeFormat`).
Daran hängt der Hinweis im Reiter Drucklayout (oben in der Übersicht und an der Karte); dort lässt sich dann
auch ohne weitere Änderung speichern („Jetzt speichern“ in der Übersicht, „Speichern“ im Editor).

**Schreiben:** Es wird nie automatisch zurückgeschrieben. Erst ein Speichern in den Einstellungen legt die
Vorlagen in Firestore ab. Seit Stufe 3 ist das jedes Speichern dort: Weil immer die ganze Liste geschrieben
wird, übernimmt auch das Speichern oder Entfernen eines anderen Formats die Umstellung (der Hinweis in der
Übersicht sagt das). `savePrintFormats` speichert `migrationNotes` nicht mit, der Hinweis ist danach weg.

**Sicherungen** in `settings/app`, je einmalig und nie überschrieben:

| Feld | Inhalt |
|---|---|
| `printFormatsBackup` | Stand vor dem ersten Speichern einer Konfiguration mit `layoutVersion` < 3 (Umbau vom 04.10.2026) |
| `printFormatsBackupFreiesLayout` | Stand vor dem ersten Speichern, das Formate des freien Layouts ersetzt (25.11.2026) |

Rollback: Inhalt des Feldes zurück nach `printFormats` kopieren. Frei drucken und bearbeiten lassen sich die
Formate dann nur mit einer App-Version vor dem 25.11.2026; die aktuelle stellt sie beim Lesen wieder um.
Als „gespeicherter Stand“ gilt, was der Einstellungs-Cache (`getSettings`) liefert; seit Stufe 2 führt jedes
Speichern und jedes Laden für die Einstellungen ihn nach.

**Ältere App-Versionen** (PWA-Cache): Solange niemand gespeichert hat, lesen sie weiter die freien Formate und
drucken wie bisher. Nach dem Speichern liegen Vorlagen in Firestore, die jede Version seit Einführung der
Vorlagen druckt.

## Druckablauf

1. `RecipeDetail.handlePrint` wählt das Format und ruft `printRecipe(...)`.
2. `printRunner` rendert `<PrintPage mode="print">` in `#print-root` (am Bildschirm
   `display: none`), setzt `@page { size: B cm H cm; margin: R cm }` (R = Seitenrand der Vorlage), wartet
   auf Schriften und Bilder und ruft `window.print()`.
3. Nach `afterprint` (Fallback 30 s) wird alles entfernt. Das Bildschirm-DOM wird nie verändert.
4. `PrintPage.css` blendet im Druck alles außer `#print-root` aus.

**iPhone und installierte App auf dem iPad:** Dort kann eine Webseite nicht drucken. In der App vom Home-Bildschirm tut
`window.print()` nichts, auch nicht in einem eigenen Fenster und nach einem Tipp darin (iPhone des Eigentümers,
30.12.2026). `printRunner` macht deshalb aus demselben Blatt ein PDF und öffnet damit das Teilen-Menü
(`navigator.share`), in dem „Drucken“ und „In Dateien sichern“ stehen. Kann ein Gerät keine Dateien teilen, bleibt es bei
`window.print()`.

- `druckPdf.js` zeichnet das Blatt je Seite mit 300 dpi auf ein Canvas: Text und Kästen als SVG mit `foreignObject` (als
  `data:`-Adresse, mit `blob:` sperrt Safari das Canvas), die Fotos einzeln darüber (mit CORS, `storage-cors.json`). Der
  Text ist Teil des Bilds, also nicht markierbar. Ein Foto, das sich nicht laden lässt, fehlt.
- `seitenumbruch.js` rückt vorher auf die nächste Seite, was auf der Grenze läge, jede Spalte für sich.
- `utils/print/bildPdf.js` schreibt die PDF-Datei, ohne Bibliothek.
- Zählt der Tipp nicht mehr, weil das PDF zu lange gebraucht hat, bietet ein Hinweis „Drucken“ für einen neuen an.

Das Blatt wird in echter Breite (cm) gelayoutet. Die Vorschau skaliert es nur per `transform`, deshalb
stimmen die Zeilenumbrüche mit dem Druck überein. Abgeschnitten wird nichts: Ist der Inhalt länger als
eine Seite, druckt der Browser weitere Seiten.

## Verlauf

**Analyse vom 04.10.2026.** Der Druck hing an der Bildschirmansicht: `RecipeDetail` spritzte beim Drucken
CSS in den Kopf des Dokuments, Editor, Vorschau und Druck waren drei getrennte Renderer, die Formate waren ein
freies WYSIWYG-Layout mit Kästen in cm, zu langer Inhalt wurde abgeschnitten. Die Analyse hielt ein
Feature-Inventar (F-01 bis F-45), sechzehn Lücken (L-01 bis L-16), elf Anforderungen (REQ-01 bis REQ-11) und
die Akzeptanzkriterien für das Refactoring (AK-1.1 bis AK-10.4) fest. Der Volltext steht in der Fassung
dieser Datei vor dem 29.12.2026: `git show 4bba6a06:docs/features/druck.md`.

**Umbau danach.** `layoutVersion` 3 mit einem Renderer (`PrintPage`) für Vorschau und Druck, Druck über
`#print-root` statt CSS-Injektion, Sicherung `printFormatsBackup`; dann die Vorlagen (Fließlayout, Inhalt
läuft auf Folgeseiten) neben dem freien Layout.

**Vorhaben Drucklayout, 25.11.2026 bis 29.12.2026** (`docs/vorhaben/drucklayout.md`, Aufbau C): Stufe 1
entfernt das freie Layout (PR #3794), Stufe 2 ordnet das Modul in `src/utils/print/` und `src/components/print/`
(PR #3795), Stufe 3 bringt Übersicht und Editor im Vollfenster mit der Regel in Klartext (PR #3796), Stufe 4
das Menüband mit dem Blatt auf dem Tisch (PR #4072), Stufe 6 das Verschieben der Elemente (PR #4074), Stufe 5
die Formatvorlagen (PR #4075), Stufe 7 diese Doku, den Abschluss im Tech-Check und den Machbarkeitstest
„Word als Stil-Editor“ (Ergebnis im Tracker).

Damit erledigt aus der Analyse: REQ-01 (ein Renderer), REQ-02 (kein Abschneiden mehr, der Browser bricht
die Seiten um), REQ-03 (Tests in `npm run test:ci`), die Muss-Teile von REQ-08 (Entfernen mit Rückgängig,
Duplizieren, Validierung, Regel-Übersicht, Warnung vor dem Verwerfen) und REQ-11 (tote Einstellungen weg,
Doku), die Lücken L-01 bis L-06, L-08, L-09, L-12 und L-16; Kulinarik steht in der Infos-Zeile (L-02).

### Noch offen aus der Analyse vom 04.10.2026

Kein Plan, nur der Rest; gebaut wird davon nichts, solange es niemand wünscht.

| Anforderung | Stand |
|---|---|
| REQ-04 Druckdialog mit Vorschau, Formatwahl und Portionen | offen; der Druck wählt das Format still nach der Fotozahl, „Prüfen mit Rezept“ in den Einstellungen zeigt nur, welches greift |
| REQ-05 weitere Teile auf dem Blatt (Notizen, Nährwerte, QR-Code, Quelle, Freitext, Logo, mehr als vier Fotos) | offen |
| REQ-06 PDF-Export und Teilen | offen; es gibt nur den Druckdialog des Browsers |
| REQ-07 Editor-Komfort (Rückgängig, Touch, Tastatur) | überholt: Der Vorlagen-Editor arbeitet mit Pointer-Events und Tastatur; Rückgängig/Wiederholen gibt es nicht, Änderungen lassen sich bis „Speichern“ verwerfen |
| REQ-08 Soll-Teile: weitere Auswahlkriterien, Format je Rezept, Export und Import | offen |
| REQ-09 Sammeldruck (Menü, Einkaufsliste, Auswahl, Kochbuch) | offen |
| REQ-10 Schwarz-Weiß-Modus, eingebettete Webfonts, Zeilenhöhe, Aufzählungsstil | offen; Formatvorlagen und Überschrift-Stil (`headingStyle`) sind da |
| REQ-11 eigenes Recht für den Editor (`printLayoutEdit`) | offen |
