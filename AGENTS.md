# AGENTS.md — Regeln für alle Agenten

Einzige Quelle für Projektregeln. `CLAUDE.md` und `.github/copilot-instructions.md`
verweisen hierher. Regeln, die sich prüfen lassen, werden per Test oder Lint
erzwungen — wo das gilt, steht die Datei dabei.

## Architektur
- Frontend: React 19, gebaut mit Vite (`vite.config.mjs`), PWA mit Service Worker
  (`src/service-worker.js`, eingebunden über `vite-plugin-pwa`). Tests mit Jest (`jest.config.js`).
- Umgebungsvariablen heißen `REACT_APP_*` und werden als `process.env.REACT_APP_*` gelesen;
  `vite.config.mjs` setzt sie beim Build ein. Kein `import.meta.env` im App-Code (Jest kennt es nicht).
- Unterstützte Browser: iOS/Safari 16.4, Chrome und Edge 111, Firefox 121 und neuer (`build.target` in `vite.config.mjs`).
  Was erst neuere können, nur mit Rückfall; für ältere keinen mehr bauen. Erzwungen durch
  `src/browserBasisPolicy.test.js` (Tech-Check B6).
- Start der App (Tech-Check P24): Was über feste Importe an `src/index.js` hängt, lädt jedes Gerät bei jedem Start.
  Ansichten und Dialoge deshalb mit `React.lazy`, große Module (Import, KI, Storage, Mitteilungen, Wörterbücher ganzer
  Bereiche) mit `import()`; ein Helfer, den der Start braucht, importiert kein Wörterbuch eines anderen Bereichs.
  Erzwungen durch `src/startBundlePolicy.test.js` (nennt die Kette der Importe) und die Grenze für die Startdateien in
  `scripts/startBudget.js`, die die CI nach dem Build prüft und die nur sinken darf.
- Hülle der App (Tech-Check A1): `src/App.js` entscheidet nur zwischen geteiltem Link, Anmeldung und App. Alles Weitere
  steht in `src/app/`, je Aufgabe ein Hook: Daten und Abos in `useAppDaten.js` (über `useAbo`, jedes Abo einmal je
  Anmeldung, geprüft durch `useAppDaten.test.js`), wo jemand gerade ist und was darüber offen ist nur in
  `useNavigation.js` (`oeffne`, `wechsle`; ein Wechsel des Bereichs schließt alles), was man tun kann in den
  `use…Aktionen.js`, welche Ansicht zu sehen ist in `Ansicht.js`. Zustand, den nur eine Ansicht braucht, bleibt in ihr.
- Kochatelier (Tech-Check A1): `src/components/Tagesmenu.js` setzt die Ansicht zusammen, die Bausteine liegen in
  `src/components/kochatelier/`: Swipes nur aus `useSwipes.js`, was offen ist nur in `useAnsicht.js`, wann der Stapel endet
  nur in `useStapel.js`. Welche Rezepte und Mitglieder zu einer Liste gehören und was gemeinsame Kandidaten sind, sagt in
  der ganzen App nur `src/utils/listenRezepte.js`.
- Rezeptansicht und Kochmodus (Tech-Check A1): `src/components/RecipeDetail.js` setzt nur zusammen, die Teile liegen in
  `src/components/rezeptansicht/`, je Bereich eine Komponente, je Aufgabe ein Hook. Was gezeigt wird (Rezept, Portionen,
  Kochmodus, Schritt, der Weg in verlinkte Rezepte und zurück), steht nur in `useRezeptStand.js`; was dauert (Speichern,
  Berechnen), ändert das Rezept über dessen `aendere` mit seiner ID, sonst landet es in dem, das inzwischen da steht. Was
  jemand an einem Rezept darf, sagt `rechte.js`. Was die App schon geladen hat (Kochdaten, Saisonmatrix), kommt als Prop,
  nicht mit einer eigenen Abfrage.
- Rezeptformular (Tech-Check A1): `src/components/RecipeForm.js` setzt nur zusammen, die Teile liegen in
  `src/components/rezeptformular/`. Was im Formular steht, ist ein Objekt (`werteAus` in `formularWerte.js`), geändert nur
  über `setze(feld, wert | fn)`; wie daraus ein Rezept wird, sagt nur `rezeptAus`. Was dauert (Hochladen, Umformulieren),
  ändert den Stand über die Funktion, nie mit einem Stand von vorher. Ein anderes Rezept ist ein neues Formular (`key` in
  `Ansicht.js`), nachgeladen wird nichts. Eine Zuordnung zur Nährwertreferenz gehört zur Zutat, nicht zur Zeile
  (`istDieselbeZutat`).
- Menüformular (Tech-Check A1): ebenso, `src/components/MenuForm.js` mit den Teilen in `src/components/menueformular/`.
  Was darin steht, liefert `werteAus` in `menueWerte.js`, das Menü daraus nur `menueAus`; das Menü der App ändert das
  Formular nie. Abschnitte erkennt es an ihrer eigenen ID, nicht an Name oder Platz. Das verknüpfte Event liest und
  schreibt nur `useVerknuepftesEvent.js`: Gäste gelten bei einem gespeicherten Menü sofort an beiden Stellen, Getränke
  mit dem Speichern.
- Was Formulare teilen: den Stand aus `src/hooks/useFormularWerte.js`, Titel und Knöpfe oben aus `FormularKopf.js`, die
  runden Knöpfe aus `FormularKnoepfe.js`, Zeilen zum Umsortieren aus `ZiehListe.js`.
- Backend: Firebase (Firestore, Auth, Storage, Cloud Functions in `functions/`).
- Zugriffsregeln: `firestore.rules`, `storage.rules`; Dokumentation in `docs/architecture/security.md`.
- Rollen: `admin`, `edit`, `comment`, `read`, `guest`. Jedes Rezept hat eine `groupId`.
- Firestore-Zugriffe liegen in `src/utils/*Firestore.js`, nicht in Komponenten.
- Rezept-Importe liefern Zwischenüberschriften als `{type: 'heading', text}` in `ingredients`/`steps`. Unterwegs
  (KI-Antwort, Zusammenführen mehrerer Fotos) ist eine Überschrift ein Text mit `### ` davor; in die Rezeptform bringt
  sie `mitUeberschriften` aus `functions/shared/rezeptUeberschriften.js` bzw. `src/utils/rezeptUeberschriften.js`
  (gleiche Ergebnisse, geprüft durch `src/utils/rezeptUeberschriften.test.js`). Ein neuer Importweg nutzt diesen Helfer.
- Von welcher Plattform ein Import-Link stammt (Instagram-Beitrag in jeder Form, TikTok, YouTube, Pinterest, Facebook,
  sonst Webseite) und die Grundform eines Instagram-Beitrags liefert nur `erkenneLink` bzw. `isInstagramUrl` aus
  `functions/shared/linkQuelle.js` und `src/utils/linkQuelle.js` (Tech-Check P42), keine eigene Prüfung auf
  `instagram.com`. Beide Dateien haben denselben Code; erzwungen durch `src/utils/linkQuelle.test.js` (eine Falltabelle
  für beide Seiten und Vergleich der Dateien). Dort steht auch, was ein Import aus Link und Text macht
  (`zerlegeEingabe`: Link mit höchstens 200 Zeichen Begleittext wird abgerufen, längerer Text geht als Text an die KI
  und der Link ist nur Quelle). Text geht als Text an die KI, nie als gemaltes Bild (Tech-Check P41, P44).
- Ein Importfehler, den die Person selbst beheben kann, trägt seine Ursache: `fehlerMitUrsache` aus
  `functions/shared/importProtokoll.js` (Ursachen dort in `URSACHEN`), der Text kommt aus
  `functions/shared/importMeldungen.js` und steht wortgleich in `DIENST_MELDUNGEN` von `src/i18n/texte/rezeptimport.js`
  (geprüft durch `src/utils/importAnzeige.test.js`). Jeder Importweg läuft durch `mitImportProtokoll`: Tageszähler
  `importTage` je Quelle, Stufe und Ursache, Fehlschläge mit Link in Grundform in `importFehlschlaege` (30 Tage),
  nie uid, Name oder Nutzer-ID (Tech-Check S41, F31).
- Notizen eines Rezepts (`notizen`, Tech-Check P39) sind eine Arbeitsnotiz: nur im Rezeptformular zu sehen und zu
  ändern, nicht in Rezeptansicht, Kochmodus oder Druck, nicht übersetzt; die Lesefassung für Claude
  (`functions/rezeptLesefassung.js`) zeigt sie weiter (Entscheidungen des Eigentümers, 21.12.2026;
  `RecipeDetail.test.js` prüft es). KI-Ergebnisse tragen sie als `notes`, ins Rezept kommen sie über
  `notizenFelder` in `functions/shared/importCore.js` bzw. `src/utils/ocrParser.js` (gleicher Code, geprüft durch
  `src/utils/ocrParser.notizen.test.js`).
- Nährwerte stehen am Rezept immer als Summe für das ganze Rezept, nie je Portion; durch die Portionen teilt erst die
  Anzeige. Summe, Werte je 100 g und Endgewicht rechnen nur `src/utils/naehrwertSumme.js` und
  `functions/shared/naehrwertSumme.js` (gleicher Code, geprüft durch `src/utils/naehrwertSumme.test.js`). Der Nachtlauf
  (`functions/shared/naehrwertNachrechnen.js`) rechnet ein Rezept nach, wenn sich eine Referenz oder ein verlinktes
  Rezept geändert hat oder die gespeicherte Summe nicht zu den Angaben je Zutat passt (Tech-Check F25, P59).

## Datenzugriff
- Nie eine ganze Collection lesen. Abfragen immer mit `where` und `limit`.
  Die Grenze steht als Konstante mit einem Satz zur Größenordnung über der Abfrage.
  Erzwungen durch `src/dataAccessPolicy.test.js` (Tech-Check K3/W3): findet Lesezugriffe
  auf eine ganze Collection und `query(...)` ohne `limit`; Ausnahmen stehen dort einzeln mit Grund.
- Rezepte, Kochschule, Themen, Symbole und Kategoriebilder nennen Küchentypen und Speisekategorien beim Namen. Umbenannte
  und gelöschte zieht nur der Server nach (`functions/listenAenderungen.js`, in der App `uebernimmListenAenderungen`,
  Tech-Check P61), und zwar bevor die Liste gespeichert wird. Speichert eine neue Stelle solche Namen, gehört sie dort dazu.
  Was ein Import nennt („Dessert“, „Deutsch“), wird vorher auf die Listen abgebildet: `functions/cuisineNormalization.js`
  und `functions/shared/speisekategorie.js` (in der App `src/utils/speisekategorie.js`, Tech-Check P67).
- Aggregierte Daten (Logs, Zähler) nicht pro Aufruf einzeln schreiben und alle lesen.
- Keine personenbezogenen Daten (E-Mail-Adressen u. Ä.) in Logs oder Protokolle. In `functions/`
  erzwungen durch `functions/logPolicy.test.js` (uid oder ID statt Adresse loggen).

## Sicherheit
- Jede Cloud Function prüft Authentifizierung und Rolle serverseitig, nicht nur im Client.
  KI-Functions erst ab Rolle `edit`; Limit-Prüfungen schlagen geschlossen fehl (fail closed).
- Neue Collections brauchen Regeln in `firestore.rules` und einen Eintrag in `docs/architecture/security.md`,
  neue Storage-Ordner ebenso (`storage.rules`). Erzwungen durch `src/securityDocsPolicy.test.js`.
  Hängt eine Collection an einem Konto, räumt `functions/accountCleanup.js` sie beim Löschen des Kontos auf
  (`accountCleanup.test.js` vergleicht mit `firestore.rules`, Tech-Check S49).
- Am eigenen Profil (`users/{uid}`) schreiben Mitglieder nur die Felder der Positivliste `aendertEigenesProfil`
  (`firestore.rules`, Tech-Check S54). Speichert die App dort ein neues Feld, gehört es in diese Liste und in
  `rules-tests/profil.test.js`, sonst scheitert das Speichern. Rechte und Freischaltungen gehören nie hinein.
- Gäste (nicht angemeldet) lesen nur per Freigabe-Link.
- HTML aus einer Function: Text durch `escapeHtml` (`functions/shared/common.js`), JSON in einem script-Block durch
  `jsonImScript` (`functions/shared/jsonImScript.js`), nie `JSON.stringify` direkt. Erzwungen durch
  `functions/jsonImScript.test.js` (Tech-Check F6, S55).
- Keine Secrets im Repo.

## UI-Regeln
- **Keine Emojis im UI-Code.** Alternativen: Text-Label, HTML-Entity, CSS-Klasse, Icon-Bibliothek.
  Erzwungen durch `src/emojiPolicy.test.js` (Baseline leer: jedes Emoji in einer Quelldatei
  lässt den Test rot werden).
- **Texte über `src/i18n`, nicht fest im JSX** (Vorhaben Mehrsprachigkeit,
  `docs/vorhaben/mehrsprachigkeit.md`). Sichtbare Texte (Textknoten, `aria-label`, `title`,
  `placeholder`, `alt`, `label`) stehen in einem Wörterbuch `src/i18n/texte/<bereich>.js` mit
  Deutsch, Englisch und Französisch und kommen über `useTexte` (Anleitung im Kopf von
  `src/i18n/texte.js`). Die App duzt immer: Deutsch „du“ (siezender Altbestand wird beim Umstellen
  angeglichen), Französisch „tu“, Englisch neutral. Datum und Zahl über `src/i18n/format.js`.
  Erzwungen durch `src/i18nPolicy.test.js` (Baseline je Datei, darf nur sinken; neue Dateien
  starten bei 0) und `src/i18n/texte.test.js` (alle Sprachen mit denselben Schlüsseln, Deutsch ohne
  Höflichkeitsform). Der
  Admin-Bereich bleibt deutsch: Seine Dateien stehen in `NUR_DEUTSCH`, neue nur mit Begründung.
- **Button-Icons kommen aus `useButtonIcons()`** (`src/hooks/useButtonIcons.js`, Tech-Check P13): `icon('shoppingList')`
  liefert das gepflegte Icon passend zu Hell und Dunkel, schon im ersten Render, sonst ein Standard-Symbol.
  Komponenten laden Icons nicht selbst und hören nicht selbst auf den Dunkelmodus (nur dafür:
  `useDarkMode()`); erzwungen durch `src/hooks/useButtonIcons.test.js`. Neue Schlüssel in
  `DEFAULT_BUTTON_ICONS` bekommen ein Symbol aus `src/utils/defaultButtonIcons.js` (`DEFAULT_ICON_NAMES`,
  dort entsteht auch die Dunkelvariante), keinen Text. Der Knopf trägt seinen Namen über `aria-label`
  oder den `alt`-Text des Bildes. Erzwungen durch `src/utils/defaultButtonIcons.test.js`.
- **Farben nur über Tokens** (Tech-Check A5, A7). Farben stehen nur in `src/tokens.css`, jede mit einem hellen und einem
  dunklen Wert. Komponenten nennen in CSS und Code nur `var(--color-…)`; durchscheinendes Schwarz oder Weiß ist allein in
  Schatten und Masken erlaubt. Passt kein Token, eines mit beiden Werten anlegen, nach Aufgabe benannt, nicht nach Farbe.
  Eigene Dunkel-Regeln (`[data-theme="dark"]`) schreibt keine Komponente: `src/darkMode.css` enthält nur die Grundfarben
  für Text und Formularfelder. Hell oder dunkel entscheidet der Schalter der App, nie `prefers-color-scheme` im CSS.
  Orange als Schrift ist `--color-accent-text`; `--color-accent` ist auf Hell zu blass dafür und bleibt Flächen, Rändern
  und Symbolen (Tech-Check A13). Erzwungen durch `src/colorTokenPolicy.test.js`, ohne Bestandsliste.
- **Maße nur über Tokens** (Tech-Check A10). Schriftgröße, Radius, Schatten und Ebene kommen aus `src/tokens.css`:
  `--font-size-…`, `--radius-…`, `--shadow-…` (nach Rolle: Karte, Dialog, schwebender Knopf) und `--z-…`. Passt keine
  Stufe genau, die nächste nehmen, nicht eine neue anlegen. Frei bleiben `em`, `%`, `clamp()`, Ringe aus `box-shadow`
  und kleine Ebenen innerhalb einer Komponente (`z-index` unter 90). Erzwungen durch `src/massTokenPolicy.test.js`
  (Baseline je Datei, darf nur sinken). Wer eine Datei ohnehin umbaut, rückt ihre eigenen Werte dabei auf die nächste Stufe.
- **Stilregeln bleiben in ihrer Ansicht** (Tech-Check D13): Klassen gelten in der ganzen App, und die Stildatei einer Ansicht
  bleibt geladen, wenn man sie verlässt. Kommt eine Klasse auch anderswo vor (`.form-group`, `.action-buttons`), beginnt der
  Selektor mit der äußersten Klasse der eigenen Ansicht: `:where(.recipe-form-container) .form-group`. Was mehrere Ansichten
  gleich gestalten, wird ein Baustein, der seine Stildatei selbst importiert. Erzwungen durch
  `src/stilGrenzenPolicy.test.js`; `node scripts/stilGrenzen.js` zeigt, welche Regel wohin reicht.
- **Druckvorschau und Ausdruck sind Papier** (Tech-Check P21): weiß mit dunkler Schrift, auch im
  Dunkelmodus, denn gedruckt wird im selben Dokument. Farben auf dem Blatt (`.ppf-sheet`, in `FlowPage.css` und
  `PrintPage.css` unter `src/components/print/`) stehen deshalb fest da, nicht als Token. Erzwungen durch
  `src/printPaperPolicy.test.js`.
- **Löschaktionen**: ausschließlich `DeleteRowButton` (kein eigenes ×, kein gefüllter Kreis,
  kein Icon im Eingabefeld). 28 × 28 px, Radius 999, transparent; Rot `#a33a26` auf 12 % Fläche
  erst bei Hover/Fokus; am rechten Zeilenrand; Tooltip und `aria-label` „<Name> entfernen".
  ESLint (`no-restricted-syntax`) lehnt die Klassen `remove-btn` / `remove-child-btn` ab.
- Löschen wirkt sofort mit Snackbar „Rückgängig" (6 s, Wiederherstellung am alten Index). Die Leiste zeichnet nur
  `src/components/UndoSnackbar.js`; laufen mehrere zugleich, stapelt sie `UndoLeisten.js`.
  Kein Bestätigungsdialog, außer beim Löschen eines ganzen Rezepts mit Inhalt sowie einer
  ganzen Liste, eines ganzen Menüs oder eines ganzen Events (Tech-Check D2 und D6: alles
  Detailansichten, die nach dem Löschen verlassen werden, ein Undo-Fenster liefe dort mit dem
  Unmount sofort ab). Inhalt eines Rezepts sind Zutaten, Schritte oder ein Bild
  (`src/utils/recipeContent.js`); ein leeres Rezept wird ohne Rückfrage gelöscht, auch beim
  Verwerfen eines Imports. Diese Rückfragen nutzen `src/components/ConfirmDialog.js`, nie
  `window.confirm`. Ebenso mit Rückfrage: ein ganzes Benutzerkonto in der Benutzerverwaltung
  (Tech-Check D10: endgültig, der Server löscht Kochtagebuch, Follow-Verbindungen und nicht
  öffentliche Rezepte mit; ein Undo-Fenster liefe beim Verlassen der Seite sofort ab). Knopf in der
  Zeile `danger-quiet`, Bestätigung `danger`.
- Keine Löschaktion ist das Entfernen eines Bildes aus einem Formularfeld, das erst mit dem
  Speichern des Formulars wirkt (Favicon, App-Logo, Screenshot eines Kochschule-Eintrags): normaler
  Knopf „Entfernen“ (`src/components/Button.js`) neben „Ändern“, kein `DeleteRowButton` und kein
  Rückgängig (Tech-Check D8).
- Bilder, die sich in einem Formular oder Import-Dialog einzeln entfernen lassen (Rezeptbilder, Getränkebild, Foto-Scan,
  Import): `src/components/BildKachel.js`. Der `DeleteRowButton` steht dort in einer Leiste unter dem Bild, nie als
  Kreis darauf.
- Die Desktop-Spezifikation gilt nur für Desktop. Mobil gilt die Linksswipe-Geste. Beides bringt
  `src/components/LoeschZeile.js` für einfache Listenzeilen fertig mit.
- Ausnahme: Die Zeilen der Mise en Place im Ablauf (`AblaufMiseZeile.js`) löschen überall nur per Linksswipe, ohne
  `DeleteRowButton` (Entscheidung vom 28.12.2026). Am Rechner geht das mit gedrückter Maustaste (`useSwipeToDelete`
  mit `mouse: true`) und auf der Tastatur mit Entf.
- **Meldungen und Rückfragen** (Tech-Check M15): nie `alert`, `confirm` oder `prompt` des Browsers, ESLint (`no-alert`)
  lehnt sie ab. Ergebnis oder Fehler einer Aktion: `zeigeHinweis(text, { art })` (`src/utils/hinweis.js`), mit
  `bleibt: true`, wenn man den Text in Ruhe lesen muss. Die Karte unten in der Mitte zeichnet nur
  `src/components/UndoSnackbar.js`, `art` bestimmt ihr Symbol: `fertig`, `fehler`, `laeuft`, sonst `hinweis`; bei
  „Rückgängig“ läuft der Ring mit der Zeit ab (`dauer`, `seit`). Neue runde Knöpfe am unteren Rand des Handys kommen in
  die Liste in `UndoSnackbar.css`, sonst liegt die Karte darauf. Fehlt etwas in einem Formular: `usePflichtfelder`, dann
  steht die Meldung am Feld. Ja oder Nein: `useRueckfrage` (`ConfirmDialog`), beim Löschen nur in den Fällen oben.
- **Dialoge** (Tech-Check A9): Mit Hintergrund und Karte `src/components/DialogHuelle.js`, Sheets und Vollbild-Fenster den
  Hook `src/hooks/useDialog.js` direkt. Beide regeln Fokus, Tab, Escape (nur der oberste Dialog schließt) und die
  Scroll-Sperre; dafür also kein eigener `keydown`-Listener und kein eigener Aufruf von `useModalScrollLock`. Verbraucht ein
  Feld Escape selbst (Bearbeiten abbrechen), ruft es `event.stopPropagation()` auf. Der Grund dahinter ist überall gleich:
  weichgezeichnet, im Dunkelmodus zusätzlich abgedunkelt (Klasse `dialog-grund` aus `src/components/DialogGrund.css`, die
  Hülle setzt sie selbst); hell hebt nur `--shadow-dialog` die Karte davon ab. Erzwungen durch `src/dialogPolicy.test.js`.
- **Neue App-Version** (Tech-Check P72): Nach einem Deploy lädt sich die Seite selbst neu, aber erst, wenn nichts offen ist:
  kein Fenster (`aria-modal`), kein „Rückgängig“, keine Eingabe in einem Feld, kein Kochmodus und kein laufender Timer
  (`src/utils/neueVersion.js`). Ginge mit einem Neuladen etwas verloren, das dort nicht auffällt, dort ergänzen. Auf ein
  Neuladen beim ersten Besuch darf sich nichts verlassen, es gibt keines mehr.
- **Fehler beim Zeichnen** (Tech-Check P74): Jede Ansicht steht in einer `src/app/Fehlergrenze.js` (gesetzt in `Hauptapp.js`,
  um alles in `src/index.js`). Stolpert sie oder kommt ihr Teil der App nicht an, steht dort eine Meldung mit einem Weg
  heraus, statt dass die ganze App weiß wird. Neue Ansichten in `Ansicht.js` sind damit abgedeckt; was jemand dort neu öffnen
  kann, gehört auch in `ort` (`useNavigation.js`), sonst verschwindet die Meldung beim Wechsel nicht.
- **Fehler auf den Geräten** (Tech-Check M29): Was sonst nur in der Konsole eines Handys stünde, meldet `src/utils/fehlerMeldung.js` an die
  Function `meldeFehler`, die Recalc-Mail zeigt es am nächsten Morgen. Es kommt von selbst an, wenn eine Ansicht abstürzt, ein Teil der App
  fehlt oder ein Fehler unbehandelt bleibt. Ein Live-Abo endet dagegen still: `onSnapshot` bekommt als letztes Argument
  `aboFehler('<Sammlung>', …)` (`src/utils/aboFehler.js`, geprüft durch `aboFehler.test.js`). Eine neue Ansicht gehört in `ANSICHTEN`
  (`functions/shared/fehlerListen.js`). In den Text eines geworfenen Fehlers gehören keine Namen, Titel oder Eingaben: Was
  `functions/shared/fehlerText.js` stehen lässt, wird gespeichert.
- **Ungespeicherte Eingaben** (Tech-Check P73): Rezept- und Menüformular schließen ohne Rückfrage. Was darin stand, holt
  „Rückgängig“ 6 Sekunden lang zurück; startet die App mittendrin neu, steht es wieder im Formular (`src/app/useUngespeicherteEingaben.js`,
  auf dem Gerät höchstens 24 Stunden und nur bis zum Abmelden: `src/utils/eingabenSpeicher.js`). Dafür meldet ein Formular über
  `eingaben` seine Werte, solange sie von dem abweichen, was gespeichert ist. Ein neues Feld gehört deshalb in seine `werte`, nicht in
  einen eigenen Zustand; ein neues großes Formular bekommt denselben Anschluss. Wer ein Rezept schließt, nimmt `ohneRezept`
  (`useNavigation.js`), sonst nimmt er ein Formular darunter mit.
- **Stelle auf der Seite** (Tech-Check P77): Was aufgeht, beginnt oben, und was darunter lag, steht beim Zurück wieder dort,
  wo es war. Für alles, was in `ort` steht (`useNavigation.js`), macht das `Hauptapp.js`. Eine Seite, die selbst zwischen
  ganzen Ansichten wechselt (Liste und Formular, Übersicht und Unterseite), ruft dafür `useSeitenstelle(<welche Ansicht>)`
  (`src/hooks/useSeitenstelle.js`): kein eigenes `window.scrollTo(0, 0)`, das meldet ESLint, und kein eigenes Merken der Stelle.
- **Knöpfe**: `src/components/Button.js` mit den Rollen `primary` (die eine abschließende Aktion,
  höchstens eine je Bildschirm oder Dialog), `secondary` (Abbrechen, Zurück, weitere Aktionen),
  `danger` (nur die Bestätigung im Lösch-Dialog), `danger-quiet` (Löschen in Werkzeugleisten) und
  `ghost` (selten Gebrauchtes). Neben-Knopf links, Haupt-Knopf rechts. Keine eigenen Knopf-Klassen
  mit Fläche und kein Kreuz als Text im Knopf; erzwungen durch `src/buttonPolicy.test.js`.
  Außerhalb des Systems: schwebende runde Knöpfe, `DeleteRowButton`, Chips, Tabs, Schalter und
  Symbol-Knöpfe ohne Text (Icons unter „Bilder & Icons“, Suche und Menü in der Kopfzeile). Symbole
  in einer Listenzeile neben dem `DeleteRowButton` (Umbenennen, Bearbeiten, Verschieben) und das
  Schließen-Kreuz im Kopf eines Dialogs (mit `CloseThinIcon`) nutzen
  `src/components/RowIconButton.js`, sein neutrales Gegenstück: gleiche Form, grau statt rot. Öffnet ein
  Symbol die Dateiauswahl: `src/components/DateiKnopf.js`, nie ein `<label>` (mit Tab nicht erreichbar). Im
  Event-Bereich ist der Haupt-Knopf grün (Token in `Button.css`), die Wichtel-Teilnehmerseite behält
  ihre Gestaltung. Auf dem Handy (bis 768 px) ist der Haupt-Knopf so breit wie sein Platz; eine Reihe,
  in der das nicht passt (Eingabezeile), stellt ihn lokal zurück. Neben-Knöpfe direkt auf dem grauen
  Seitenhintergrund statt in einer Karte sind weiß mit Rand: den Container in die Liste in `Button.css`
  aufnehmen. Vorgabe: Designvorschlag https://claude.ai/artifact/6rhAdarajgh9jkVg2HJ5zk (Tech-Check A8).
- **Scrollbalken** (Rückmeldung 16.12.2026, wie in der Fotos-App): Auf Touch-Geräten zeichnet
  `src/components/Scrollbalken.js` den Balken der Seite nur zwischen Kopfzeile und Bottom-Bar; der native,
  der über die volle Höhe liefe, ist dann aus. Eine neue feste Leiste über dem Seiteninhalt trägt
  `data-scrollbalken-leiste="oben"` bzw. `"unten"` (erscheint sie erst beim Scrollen, zusätzlich
  `data-scrollbalken-reservieren`). Ein eigener Scrollbereich, über dem eine Leiste liegt oder in dem eine
  Kopfzeile klebt, bekommt `<Scrollbalken bereichRef={ref} />` statt des nativen Balkens (Beispiele:
  Atelier-Ergebnisse, Zutaten-Sheet im Kochmodus). Kopfzeile und Bottom-Bar erzwingt
  `src/components/Scrollbalken.test.js`. In der alphabetisch sortierten Rezeptübersicht steht am selben Rand die
  Buchstabenleiste (`src/components/Buchstabenleiste.js`, Rückmeldung 18.12.2026, wie in Kontakte; ab 10 Rezepten,
  nur auf Touch-Geräten). Sie erscheint wie ein Scrollbalken erst beim Scrollen mit dem Finger und blendet 1,5 s danach
  aus; solange die Übersicht mit ihr zu sehen ist, tritt der Balken der Seite zurück (`data-buchstabenleiste` an `<html>`).
- **Gummiband** (Rückmeldung 17.12.2026): Über Anfang und Ende der Seite hinaus ziehen und zurückfedern
  macht `src/components/Gummiband.js`, nicht iOS: `overscroll-behavior-y: none` an html/body bleibt
  (sonst flackert die fixierte Bottom-Bar, 24.08.2026). Es verschiebt `.App` per `position: relative; top`;
  an `.App` deshalb nie `transform`, `filter` o. Ä. – das machte alles `position: fixed` darin relativ zum
  Inhalt. Angeheftete klebende Leisten mit `data-scrollbalken-leiste="oben"` hält es gegen. Wo eine Geste
  einem Element gehört (Ziehgriff), `touch-action` ohne `pan-y` setzen oder `preventDefault()` rufen.
- Hooks wiederverwenden, keine eigene Logik: `src/hooks/useSwipeToDelete.js`
  (Direction-Lock 6 px, Schwelle 56 px, max. 72 px Offset) und `src/hooks/useUndoableDelete.js`
  (Mutation erst nach Ablauf des Undo-Fensters oder bei Unmount/`pagehide`;
  `onConfirm` muss nach dem Unmount sicher sein).

## Versionierung
- Die Version entsteht beim Merge auf `main` als Git-Tag (`.github/workflows/version-bump.yml`),
  nicht in `package.json`. Der Sprung folgt den Commit-Titeln seit dem letzten Tag.
- Der **erste** Commit eines PR beginnt mit `feat:` (neue Funktion für Nutzer, Minor),
  `fix:` (Fehlerbehebung) oder `chore:`/`refactor:`/`docs:` (Patch). Danach der übliche deutsche Titel.
  Ohne Präfix zählt der PR als Patch. Breaking Change: `feat!:` (Major).
- Bewusster Release-Sprung ohne passende Commit-Titel: Workflow „Auto Version Bump“ manuell
  mit `bump_type` starten.

## Tests
- Vor dem Commit `npm run lint:ci` (ESLint für `src/`, bricht nur bei Fehlern ab; `npm run lint` zeigt zusätzlich die Warnungen des Altbestands).
- `npm run knip` (läuft auch in der CI) meldet Dateien, Exporte und Pakete, die niemand benutzt, auch wenn nur noch
  ihr eigener Test sie benutzt: löschen, samt Test. Liest einen Export bewusst nur ein Test, trägt er im Kommentar die
  Marke `@internal`; andere Ausnahmen stehen mit Grund in `knip.config.js`.
- Vor dem Commit `npm run test:ci` ausführen. Das ist der Lauf der CI
  (`.github/workflows/ci.yml`, jeder PR gegen `main`). `npm test` läuft zusätzlich über die
  Quarantäne.
- Quarantäne: `scripts/quarantined-tests.js`. Wer eine Suite repariert, streicht ihre Zeile.
  Neue Einträge nur mit Datum und Grund.
- Tests nicht überspringen oder abschalten, um grün zu werden.
- Die App-Tests laufen in deutscher Zeit (`jest.config.js`). „Heute“ und Tage für Datumsfelder kommen aus
  `ortsTag` (`src/utils/ortsTag.js`), nie aus `toISOString()`: Das ist der Tag in UTC, nachts also der falsche.
- Eine Meldung in der Konsole (`console.error`, `console.warn`), die niemand erwartet, lässt den Test scheitern
  (`config/jest/meldungen.js`, Tech-Check T7). Spielt er einen Fehler durch, steht sie an seinem Anfang:
  `erwarteMeldung('Error deleting guestProfile')`; bleibt sie aus, scheitert er auch. „not wrapped in act“ heißt, dass
  der Test nicht wartet: `await screen.findByText(…)`, am Ende `await act(async () => {})`.
- Kein Test erreicht das echte Firebase: `src/firebase.js` ist in allen gesperrt (`config/jest/firebaseSperre.js`). Das
  Modul ersetzen, das es benutzt, oder ein Firestore ohne Dokumente einsetzen (`config/jest/leereDatenbank.js`). In
  `jest.mock` einfache Funktionen statt `jest.fn(() => …)`: `resetMocks` nimmt denen vor jedem Test die Antwort.
- Auf das Ereignis warten (`waitFor`) oder die Uhr stellen (`jest.useFakeTimers`), nicht eine feste Zeit. Nur was
  ausbleiben soll, braucht eine kurze Frist. `findBy…` und `waitFor` warten bis zu fünf Sekunden (`src/setupTests.js`,
  geprüft durch `src/testFristen.test.js`), damit eine volle CI keinen Test scheitern lässt.
- Komponententests mit dem Helper `renderWithProviders` (`src/test-utils.js`). Standard ist
  Deutsch; `renderWithProviders(ui, { sprache: 'en' })` bzw. `'fr'` rendert in einer anderen Sprache.
- Sichtprüfung: Wer UI ändert und Java plus Playwright hat, fotografiert die Bildschirme vorher und
  nachher mit `scripts/screenshots/run.sh` (lokale Firebase-Emulatoren mit Testdaten, hell und dunkel,
  Handy und Desktop; `docs/setup/screenshots.md`) und sieht die Bilder vor dem PR an. Fehlt ein
  betroffener Bildschirm, in `scripts/screenshots/capture.js` ergänzen.
- Cloud Functions: Tests und Lint in `functions/` (`npm run lint`).
- Cloud Functions-Aufbau (Tech-Check F2): `functions/index.js` enthält nur Re-Exports (davor nur
  `initializeApp` und `applyGlobalOptions` aus `shared/runtimeOptions.js`: Region und Dienstkonto aller Functions,
  Tech-Check S15, `docs/setup/functions-dienstkonto.md`; eine Function setzt kein eigenes). Jede Function
  liegt in `functions/handlers/<gruppe>.js`; von mehreren Gruppen genutzte Helfer in
  `functions/shared/<thema>.js` (Secrets, Auth, Rate-Limit, Gemini, Import-Kern usw.). Neue Function:
  in ein Handler-Modul schreiben und den Namen in `index.exportNames.test.js` eintragen. Bibliotheksdateien
  im Wurzelordner (z. B. `follow.js`) haben Vorrang vor gleichnamigen Ordnern, deshalb heißen die Ordner
  `handlers/` und `shared/`.
  - `shared/*.js` importieren sich nicht zyklisch und nichts aus `handlers/` oder `index.js`
    (`shared.noCycles.test.js`); jeder destrukturierte Import muss im Zielmodul exportiert sein
    (`shared.imports.test.js`).
  - `sharp`, `cheerio`, `nodemailer` und `puppeteer-core` erst beim Aufruf per `require` laden, nicht am
    Dateianfang (Kaltstart).
  - Gemini fragt nur `frageGemini` (`shared/geminiAufruf.js`), mit einem `zweck` aus `KI_ZWECKE`
    (`shared/kiVerbrauch.js`), ohne Google-SDK: Dort stehen Denkstufe, Zeitlimit und Fehler, und dort zählt der
    Verbrauch für die Recalc-Mail (Tech-Check F16, F30, `geminiConfig.test.js` prüft es).
  - Function-Tests laden `index.js` mit Stubs über `testSupport.purgeFunctionsCache()`.
  - firebase-admin nur modular und destrukturiert laden, z. B.
    `const {getFirestore, FieldValue} = require('firebase-admin/firestore')` (ebenso `/app`, `/auth`,
    `/storage`, `/messaging`), nie `require('firebase-admin')`: Die Namespace-API (`admin.firestore()`
    usw.) gibt es ab v14 nicht mehr (Tech-Check F18). Module, die ohne Emulator testbar sein sollen,
    bekommen `FieldValue`, `Timestamp`, `FieldPath` bzw. die `messaging`-Instanz vom Handler
    hereingereicht. Erzwungen durch `firebaseAdminApi.test.js`, der auch prüft, dass jeder genutzte
    Name im installierten Paket existiert. In Tests baut `testSupport.firebaseAdminModule()` die
    Subpfade aus einem Fake.
  - Mit dem echten Admin SDK laufen die Functions in `rules-tests/functions.test.js` gegen die Emulatoren
    (CI-Job „Firestore Rules“, Tech-Check F15): jeder Zeitplan einmal. Ein neuer ist automatisch dabei; braucht er
    Daten, um etwas zu tun, bekommt er sie dort im Seed.

## Arbeitsweise
- Kleine, thematisch geschlossene PRs. Beschreibung nennt, wie getestet wurde.
- Neue Regeln hier eintragen und, wenn möglich, als Test oder Lint-Regel erzwingen.
- Größere Vorhaben mit mehreren Sessions haben genau einen Tracker (siehe `CLAUDE.md`).
