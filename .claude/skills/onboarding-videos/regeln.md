# Regeln für die Onboarding-Videos

Was der Eigentümer für alle Videos entschieden hat. Gepflegt nach `SKILL.md`, Abschnitt „Aus Anpassungswünschen
lernen“: Ein Wunsch, der mehr als ein einzelnes Video betrifft, steht hier, sobald er geäußert ist.

So ist ein Eintrag aufgebaut:

- **Wunsch**: Datum und Wortlaut des Eigentümers, wörtlich, damit sich die Auslegung prüfen lässt.
- **Heißt**: was das für die Videos bedeutet.
- **Deutung** (nur wenn nötig): was über den Wortlaut hinaus angenommen ist – von Claude, vom Eigentümer nicht
  bestätigt. Bestätigt er sie, wandert sie nach „Heißt“; verwirft er sie, wird sie gestrichen.
- **Umgesetzt**: wo es im Code steht oder woran es hängt.
- **Prüfen**: woran man im Bild erkennt, dass die Regel eingehalten ist. „Der Lauf prüft“ heißt: Der Text oder der
  Knopf steht in `scripts/videos/regelpruefung.js`, und eine Aufnahme, in der er vorkommt, bricht ab.

Eine neue Regel bekommt die nächste freie Nummer. Die Nummer eines Eintrags bleibt, der Code verweist darauf (`R1`
in `scripts/videos/demoDaten.js`). Ändert der Eigentümer seine Meinung, wird der Eintrag geändert und bekommt
„geändert am“ samt dem früheren Wortlaut; ein zweiter Eintrag zum selben Thema entsteht nicht.

## Regeln aus AGENTS.md

Zwei Regeln für die Videos stehen in `AGENTS.md` (Abschnitt „Arbeitsweise“), weil sie auch für Mockups und Entwürfe
gelten. Der Eigentümer hat sie am 31.12.2026 in einer anderen Sitzung geäußert, von dort kamen sie nach `main`
(PR #4095, von ihm gemergt). Geändert werden sie dort, nicht hier. Sein Wortlaut steht hier so, wie jene Sitzung
ihn übermittelt hat; nachprüfen lässt er sich von hier aus nicht.

- **Echte Icons und Logos, keine Platzhalter.**
  - **Wunsch** (31.12.2026, übermittelt): „Claude Code erstellt immer wieder Onboarding Videos. Dafür sollen die
    Original Icons und Logos etc verwendet werden. Da nutzt Code gerade nur Platzhalter“ und „Ergänze im Video die
    Original Icons und Bilder (z.B. Logo)“
  - **Deutung**: Das Logo steht dort, wo die App es zeigt, in der Kopfzeile. Zusätzlich auf die Bühne über dem
    Handy gesetzt ist es nicht.
  - **Umgesetzt**: `scripts/videos/run.sh` lädt vor jeder Aufnahme den Bestand des echten Projekts
    (`scripts/ladeIcons.js`), `demoDaten.js` legt Icon-Paket und Logo in die Emulatoren (`ICONS`). Ohne Bestand wird
    nicht aufgenommen.
  - **Prüfen**: Kopfzeile mit dem Logo der App, untere Leiste und Knöpfe mit den eingerichteten Symbolen, nirgends
    ein Emoji oder ein Buchstabe im Kreis als Ersatz.
- **Kein Ton: Was zu erklären ist, steht als Text im Bild.**
  - **Wunsch** (31.12.2026, übermittelt): „Bitte ohne Ton dafür mit In-Screen-Beschreibungen“
  - **Deutung**: Die Beschreibungen sind die Einblendungen über dem Handy, also Text im Bild des Videos. Text, der
    auf dem Bildschirm der App selbst liegt (Sprechblasen, Pfeile), gibt es nicht. Die Fassung ohne Rahmen trägt
    keinen Text: Sie ist Rohmaterial, kein fertiges Video.
  - **Umgesetzt**: `schnitt.js` schreibt keine Tonspur, `dreh.js` gibt jedem Text Zeit zum Lesen (Ausgangswerte
    unten).
  - **Prüfen**: Das Video hat nur eine Bildspur; jede Szene ist an ihrer Einblendung allein zu verstehen.

## Regeln

### R1 · Die App aus Sicht der Rolle Edit

- **Wunsch** (31.12.2026): „die Sicht auf alle Pages soll in der Rolle Edit sein. Aktuell zeigst du auch bspweise
  Index und Ablauf prüfen, was nur für Admins ist“
- **Heißt**: Das Konto der Aufnahme hat die Rolle `edit`. Im Bild steht nichts, was nur Admins oder Moderatoren
  sehen: kein Rezeptindex („INDEX“), kein „Ablauf prüfen“, keine Verwaltung, keine Testmodus-Schalter. Die beiden
  genannten sind Beispiele; gemeint ist alles dieser Art.
- **Deutung**:
  - Welche Funktionen die Rolle Edit im echten Projekt hat (`rolePermissions/edit`), ist von hier aus nicht
    lesbar. Angenommen ist: Ein ist, was die FAQ der App (`public/FAQ.md`) ohne Einschränkung beschreibt – die Küche
    als Startseite samt unterer Leiste, das Sortier-Karussell im Kochbuch, Webimport, Scan, Diktieren bei der
    eigenen Version. Aus bleibt, was die FAQ „wenn für dich freigeschaltet“ nennt (Für dich entdeckt, Folgen,
    Eventplanung) oder gar nicht erwähnt (Sprachwahl, paralleles Kochen, Einstellungen). Danach gefragt, hat er am 01.01.2027 im
    Auswahl-Dialog als an gewählt: „Küche und untere Leiste“, „Sortier-Karussell“ und „Website-Import oder Scan“
    (welcher der beiden, ist offen). „Meine Auswahl im Atelier“ stand zur Wahl und ist nicht gewählt: gelesen als
    aus. Für jeden anderen Schalter gilt weiter die Probe an der FAQ.
  - „Ablauf prüfen“ zeigt die App auch dem Autor eines Rezepts, solange dessen Ablauf nicht berechnet ist
    (Entscheidung vom 21.12.2026 in `docs/vorhaben/abendplaner.md`). Im Bestand sind die Abläufe berechnet. Die
    Demo-Daten bilden das nach: Das eigene Rezept des Kontos hat einen berechneten Ablauf, die übrigen Rezepte
    gehören anderen Mitgliedern.
- **Umgesetzt**: `scripts/videos/demoDaten.js` (`ROLLE`, `SCHALTER`, `EIGENES_REZEPT`, `MITGLIEDER`).
- **Prüfen**: Der Lauf prüft „Index:“ und „Ablauf prüfen“. Am Bild: In der Rezeptansicht steht neben Dauer, Sternen
  und kcal kein „INDEX“, unter „Passenden Wein finden“ kein „Ablauf prüfen“. Kommt ein Bildschirm zum ersten Mal in
  einem Video vor, im Code nachsehen, was Rolle und Schalter dort steuern, und was nur Admins sehen, in die Prüfung
  aufnehmen.

### R2 · Der Teilen-Knopf ist das Share-Symbol

- **Wunsch** (31.12.2026): „Teilen Button soll bereits das Share Icon sein“
- **Heißt**: Rezepte und Menüs sind in den Videos schon geteilt. Die App zeigt dann statt des Textknopfs
  „↑ Teilen“ das Symbol (Icon-Schlüssel `copyLink`).
- **Deutung**:
  - Gemeint ist der Zustand im Video, nicht eine Änderung der App (dort bleibt „↑ Teilen“, solange ein Rezept
    keinen Freigabe-Link hat). Das ist auch der Alltag der App, am Code geprüft am 31.12.2026: Sie legt den Link
    selbst an, sobald ein neues Rezept gespeichert wird (`macheBekannt` in `src/app/useRezeptformular.js`) und
    sobald ein Menü entsteht (`addMenu` in `src/utils/menuFirestore.js`, Entscheidung des Eigentümers vom
    28.12.2026). Den Textknopf zeigen dort nur ältere Einträge ohne Link – und die Testdaten der Sichtprüfung.
  - Das Symbol selbst kommt wie alle Icons aus dem echten Projekt (Regel aus `AGENTS.md`, oben). Eingerichtet ist
    dort unter `copyLink` das übliche Teilen-Zeichen, ein Kasten mit Pfeil nach oben (gesehen am 31.12.2026). Ohne
    den Bestand zeigte die App ihr eingebautes Ersatzbild, ein Kettenglied (`copyLink: 'link'` in
    `src/utils/defaultButtonIcons.js`).
  - Dahinter steht vermutlich mehr als dieser eine Knopf: Die Videos sollen die App im eingelebten Zustand zeigen,
    wie Mitglieder sie täglich sehen, nicht im Zustand frischer Testdaten.
- **Umgesetzt**: `scripts/videos/demoDaten.js` (`shareId` an Rezepten und Menü; das Symbol über `ICONS`).
- **Prüfen**: Der Lauf prüft „↑ Teilen“. Am Bild: In der Rezeptansicht steht rechts in der Knopfzeile unter dem
  Foto das Symbol.

### R3 · Ein Video zeigt kurz, was auf einer Seite zu sehen ist

- **Wunsch** (31.12.2026): „Videos sollen immer nur kurz das zeigen, was auf einer Seite zu sehen ist. Beispiel: Bei
  Klick auf Kochbuch soll nur die Rezepteübersicht erklärt werden: - Suchfilter - Sortierungskarussell - Links-Swipe
  zum Hinzufügen eines Rezepts zu einer eigenen privaten Liste“, gleich darauf: „Und Erstellen eines neuen Rezepts“
  Bekräftigt am selben Tag, als er die nächsten Seiten nannte (Tracker, „Entschieden“): „jeweils einzelne Videos“
  Erweitert am 01.01.2027 um das Menü: „Erstelle als Nächstes eine Anleitung bei Klick auf das 3-Strich Menü, hier
  soll nur Kurzbefehl installieren erklärt werden“. Dazu schickte er vier Bildschirmfotos der Einrichtung am iPhone:
  die iCloud-Seite mit „Kurzbefehl erhalten“, die Kurzbefehle-App mit „Kurzbefehl konfigurieren“, die Frage „Wie
  lautet dein Kurzbefehl-Schlüssel aus deinem Chefkochprofil?“ und dieselbe Frage mit eingefügtem Schlüssel.
  Gefragt, was mit den Bildern geschehen soll, am selben Tag: „Baue die Screenshots in das Onboarding Video für
  Kurzbefehl installieren ein“ (daraus wurde R11).
  Erweitert am 01.01.2027 um zwei weitere Seiten: „Jetzt erstelle Onboarding-Videos für die Rezeptdetailansicht und
  die Menüdetailansicht. Bevor du das machst, bitte erst einmal per Select-Antwort die Bereiche, Buttons etc., die du
  erklären würdest, und ich bestätige dir dann, was davon relevant ist.“
  Gleich nach seiner Auswahl, mit einem Bildschirmfoto der Rezeptansicht an seinem iPhone (ein eigenes, nicht
  veröffentlichtes Rezept): „Bitte auch Rezept veröffentlichen und Kochtagebuch am Rezept“
  Die Ablaufpläne 3 (Rezeptansicht) und 4 (Menüansicht) hat er am 01.01.2027 im Auswahl-Dialog freigegeben, beide
  mit „Ja, so bauen“. Zur Länge der Rezeptansicht gewählt: „Zwei kurze, zwei Rezepte“; zum fremden Menü: „Nichts,
  aufs eigene warten“; zur Reihenfolge: „Rezeptansicht zuerst“.
  Ergänzt am 01.01.2027 um je einen Punkt für Kochbuch und Festtafel: „Ergänze das Onboarding Video für die
  Rezeptübersicht und Menüübersicht um einen Schritt der den Rezept erstellen/Menü erstellen Button unten rechts
  erklärt. Der Schritt soll genauso aufgebaut sein, wie der Erklärungsschritt für Rezept bearbeiten in der
  Rezeptdetailansicht“. Den Ablaufplan 5 dazu hat er am selben Tag im Auswahl-Dialog freigegeben: im Kochbuch „Vor
  der Suche, so bauen“, auf der Festtafel „Vor „Menü öffnen“, so bauen“.
  Kurz darauf, am selben Tag, um einen Punkt für die Küche, mit einem Bildschirmfoto der Seite: „Erstelle auf dieser
  Seite ebenfalls einen Schritt im bestehenden Video für den Klick auf das + im Kochideenkarussell“. Zur Stelle dort im
  Auswahl-Dialog: „Als erster Schritt, so bauen“; zum Satz: „„… für deine Inspirationssammlung““.
  Am selben Tag, während die Menüansicht entstand: „Ergänze noch, dass Longpress auf den Suchfilterbutton in
  Rezeptdetailansicht den Filter auflöst“. In der Rezeptansicht gibt es keinen solchen Knopf (Deutung unten). Den
  Ablaufplan 7 dazu hat er am selben Tag im Auswahl-Dialog freigegeben: „Zwei Schritte, so bauen“.
  Am selben Tag, im Auswahl-Dialog zur Frage, welche Lücken der bestehenden Einführungen geschlossen werden sollen
  (Tracker, „Fahrplan“), als eigene Antwort statt der vier angebotenen: „Meine Küchenstars, Mein Netzwerk, Meine
  Mise en Place auf der Seite Chefkoch & mehr“. Zur Frage, womit es weitergeht: „Lücken zuerst schließen“. Den
  Ablaufplan 8 dazu hat er am selben Tag im Auswahl-Dialog freigegeben: „Ja, so bauen“; zu „Mein Netzwerk“: „Eigene
  kurze Folge“.
  Am selben Tag zum Kochatelier: drei Wische statt einem, je Richtung einer (ganzer Wortlaut bei R12). Damit nennt er
  zum ersten Mal selbst Schritte dieser Seite; bis dahin waren sie ein Vorschlag von Claude.
  Am selben Tag, spät am Abend, mit einem Bildschirmfoto des Kochateliers an seinem iPhone (dunkel, der Stapel offen;
  unten links der runde Knopf mit der Lupe, unten rechts einer mit vier Kacheln): „Es fehlt noch der FAB Button unten
  rechts. Dieser führt zu den eigenen Kandidaten, die für 7 Tage dort angezeigt werden bevor sie wieder im Stapel
  landen“
  Gefragt, wie die Einführung den Knopf erklären soll (er steht erst da, wenn es einen gemeinsamen Kandidaten gibt;
  zur Wahl standen eine eigene Folge, sobald er dasteht, und zwei Schritte in der bestehenden), am selben Abend im
  Auswahl-Dialog als eigene Antwort: „Baue für die Folge einen 100% identischen FAB Button nach, der aber nichts
  öffnen“ (daraus wurde R14). Zur Zahl im Satz: „„Nach 7 Tagen“ fest“.
  Am 02.01.2027, gefragt, womit es nach den zwei Prüfpunkten weitergeht: „Kochmodus“. Zu den Stellen des Kochmodus am
  selben Tag im Auswahl-Dialog (Mehrfachauswahl): „Schrittkarte wischen“, „Timer „20 Min.““, „Lasche „Kochmodus““ und
  als eigene Antwort dazu: „Multikochmodus“. Zu den weiteren Stellen (die Balken oben, „Heute gekocht“, die Zutaten
  unten): „Keine weiteren“.
  Zum Ablaufplan 13 dazu (drei Schritte: Schrittkarte, Timer, Lasche; der Multikochmodus als eigene Folge mit einem
  Schritt am Knopf „Rezept dazunehmen“) am selben Tag im Auswahl-Dialog, statt der Freigabe als eigene Antwort: „Es
  fehlt noch der Multikochmodus und Wechsel zwischen zwei Rezepten im Kochmodus“. Zur Frage, wie die Einführung den
  Multikochmodus erklären soll: „Mehr zeigen“ (nicht gewählt: „Eigene Folge, ein Schritt“, „Ein Schritt in derselben
  Folge“). Zum Tipp auf den Timer: „Tipp zählt nur“ (nicht gewählt: „Echt: starten und stoppen“). Zum Rezept ohne
  Zeitangabe: „Schritt entfällt dort“ (nicht gewählt: „Eigene Folge für den Timer“).
  Zu den Stellen des Multikochmodus am selben Tag im Auswahl-Dialog (Mehrfachauswahl): „Knopf „Rezept dazunehmen““,
  „Fenster „Was kochst du dazu?““, „Leiste: Rezept wechseln“; zu den weiteren Stellen: „Keine weiteren“ (nicht
  gewählt: „Lasche bei zwei Rezepten“, „Rezept aus der Leiste wischen“, „Leiste außerhalb des Kochmodus“). Zur
  Frage, wie die Einführung den Wechsel zeigt, wenn es die Leiste erst mit einem zweiten Rezept gibt: „Übung mit
  zweitem Rezept“ (nicht gewählt: „Leiste nachbauen, Tipp zählt nur“, „Erst beim echten zweiten Rezept“). Zur Frage,
  wann die Einführung des Multikochmodus kommt: „Eigene Folge, nächstes Rezept“ (nicht gewählt: „Eigene Folge,
  gleich danach“, „In der Folge des Kochmodus“).
  Zum ergänzten Ablaufplan 13 am selben Tag im Auswahl-Dialog: „Ja, so bauen“. Woher in der Übung das zweite Rezept
  kommt, wenn das Fenster keine Vorschläge hat: „Drei Rezepte zum Antippen“ (nicht gewählt: „Mitglied sucht
  selbst“). Zur Reihenfolge: „Zwei Teile, Kochmodus zuerst“ (nicht gewählt: „Alles in einem Stück“, „Nur Kochmodus,
  Übung später“).
  Nach dem Bau von Teil 1 (Folge des Kochmodus) am selben Tag im Auswahl-Dialog: zum Pull Request „Ja, öffnen und
  mergen“ (nicht gewählt: „Erst mit Teil 2 zusammen“, „Nein, noch nicht“). Dass am ersten Rezept zwei Folgen direkt
  nacheinander laufen, die fünf Schritte der Rezeptansicht und dann im Kochmodus die drei neuen: „So lassen“ (nicht
  gewählt: „Kochmodus erst am nächsten Rezept“). Dass der Satz an der Lasche das Schieben nennt, sie sich im Schritt
  selbst aber nicht schieben lässt: „So lassen“ (nicht gewählt: „Satz ohne das Schieben“, „Im Schritt schiebbar
  machen“).
  Nach dem Bau von Teil 2 (Übung des Multikochmodus) am selben Tag im Auswahl-Dialog: zum Pull Request „Ja, öffnen
  und mergen“ (nicht gewählt: „Nein, noch nicht“). Zum Fehler der Kochsitzung, der beim Prüfen auffiel (ein
  startendes Gerät leert die Sitzung am Konto): „Als Befund eintragen“ (nicht gewählt: „Gleich beheben“, „Nichts
  tun“). Womit es danach weitergeht: „Einkaufsliste“ (nicht gewählt: „Erst am iPhone abnehmen“, „App auf den
  Home-Bildschirm“).
  Zu den Stellen der Einkaufsliste am selben Tag im Auswahl-Dialog (Mehrfachauswahl): „Zutat abhaken“, „„Habe ich
  immer da““, „Knopf „Bring!““; zu den weiteren „Keine weiteren“ (nicht gewählt: „Abfrage „Was hast du immer
  da?““, „Stift „Zutat bearbeiten““, „„Zurücksetzen““); wie die Einführung mit „Bring!“ umgeht, dessen echter Tipp
  die App verlässt: „Tipp zählt nur, ein Satz“ (nicht gewählt: „Mit deinen Fotos von Bring!“).
  Zu Ablaufplan 14 (Einführung der Einkaufsliste) am selben Tag im Auswahl-Dialog: zur Freigabe „Ja, so bauen“
  (nicht gewählt: „Erst ändern“); ob der Haken in Schritt 1 gespeichert wird: „Übung, nichts gespeichert“ (nicht
  gewählt: „Echt, der Haken bleibt“); wo die Einführung beginnt: „Nur mit allen drei Stellen“ (nicht gewählt: „An
  jeder Liste“).
  Nach dem Bau der Einführung der Einkaufsliste am selben Tag im Auswahl-Dialog: zum Pull Request „Ja, öffnen und
  mergen“ (nicht gewählt: „Nein, noch nicht“). Zum Fehler der Einkaufsliste am kleinsten Handy, der beim Prüfen
  auffiel (bei 320 px Breite verdrängt der aufgeklappte Abschnitt „Habe ich immer da“ die Liste): „Als Befund
  eintragen“ (nicht gewählt: „Gleich beheben“, „Nichts tun“). Dass in jedem Schritt das ganze Fenster hell im
  Rahmen steht und ein Ring die Stelle zum Tippen zeigt: „So lassen“ (nicht gewählt: „Nur die Stelle hell“). Womit
  es danach weitergeht: „Kochatelier: Tagesmenü“ (nicht gewählt: „Start aufräumen“, „App auf den Home-Bildschirm“,
  „Nichts, ich nehme erst ab“).
  Zu den Stellen des Tagesmenüs im Kochatelier am selben Tag im Auswahl-Dialog (Mehrfachauswahl): „Die Kacheln:
  eure Kandidaten“, „„…“ an der Kachel“, „„Zurück zum Swipestapel““; zu den weiteren: „Filter: andere Liste“ und
  „Filter: alle Listen“ (nicht gewählt: „Keine weiteren“, das war Claudes Empfehlung). Wie die Einführung mit der
  Auswahl „Erzähl, wie war es?“ umgeht: „Übung, nichts gespeichert“ (nicht gewählt: „Tipp zählt nur“). Wann sie
  beginnt: „Wenn das Tagesmenü offen ist“ (nicht gewählt: „Sobald der Knopf erscheint“).
  Ablaufplan 15 dazu (vier Schritte: die Kacheln, das Symbol an der Kachel als Übung, „Zurück zum Swipestapel“, der
  Filter) hat er am selben Tag im Auswahl-Dialog freigegeben: „Ja, so bauen“ (nicht gewählt: „Erst ändern“). Wie
  weit die Einführung in den Filter hineinführt, obwohl er beide Filter-Stellen gewählt hatte: „Ein Schritt, Filter
  öffnet sich“ (nicht gewählt: „Bis zu allen Listen“, „Hin und zurück“).
  Nach dem Bau am selben Tag im Auswahl-Dialog: zum Pull Request „Ja, öffnen und mergen“ (nicht gewählt: „Nein, noch
  nicht“). Dass der Rahmen in Schritt 1 bei mehr als zwei Reihen Kacheln nur um die ersten zwei liegt (sein Plan
  sagte „im Rahmen: die Kacheln“): „So lassen“ (nicht gewählt: „Immer alle Kacheln“, „Nur die erste Kachel“). Womit
  es danach weitergeht: „Rezept erstellen“ (nicht gewählt: „Listen (Meine Mise en Place)“, „App auf den
  Home-Bildschirm“, „Nichts, ich nehme erst ab“).
  Zu den Stellen des Rezeptformulars am selben Tag im Auswahl-Dialog (Mehrfachauswahl): „Private Liste“, „Webimport
  und Fotoscan“, „Zeile einer Zutat“, „Speichern und Abbrechen“; zu den weiteren: „„#“ in einer Zutat“ (nicht
  gewählt: „Keine weiteren“, das war Claudes Empfehlung, „Bilder hinzufügen“, „Umformulieren“). Wann die Einführung
  beginnt: „Nur beim neuen Rezept“ (nicht gewählt: „Bei jedem ersten Öffnen“). Wie sie den Swipe an der leeren Zeile
  „Zutat 1“ zeigt: „Mit einer Beispielzeile“ (nicht gewählt: „An der leeren Zeile“, das war Claudes Empfehlung,
  „Tipp zählt nur“; was daraus folgt, steht bei R14).
  Ablaufplan 16 dazu hat er am selben Tag im Auswahl-Dialog freigegeben: „Ja, so bauen“ (nicht gewählt: „Erst
  ändern“). Wie die Einführung das „#“ zeigt: „Übung mit echter Suche“ (nicht gewählt: „Beispiel in der Zeile“, das
  war Claudes Empfehlung; steht bei R12). Was Claude zusammen mit der Einführung an der App behebt (Mehrfachauswahl):
  „„Keine (öffentlich)“ wirkt nicht“ und „Alte Knopfnamen in der Hilfe“ (nicht gewählt: „Keins davon“).
- **Heißt**: Ein Video erklärt genau eine Seite der App und nur das, was dort zu sehen und zu tun ist. Es führt
  nicht über mehrere Seiten (kein Weg „vom Rezept in den Kochmodus“), und es ist kurz. Für das Kochbuch hat er die
  vier Punkte selbst genannt; sie sind der Inhalt von `kochbuch`. Nennt er für eine Seite nur einen Punkt (im Menü
  „nur Kurzbefehl installieren“), erklärt ihre Einführung nur den; was sonst dort steht, kommt nicht vor.
- **Deutung**:
  - Auch das Menü oben rechts (drei Striche) zählt als Seite, obwohl es sich über jede andere legt: Es bekommt
    eine eigene Einführung (R5), die beginnt, wenn es zum ersten Mal aufgeht. „Anleitung“ ist wie „Video“ als
    Einführung in der App gelesen.
  - Seine vier Bildschirmfotos zeigen, was nach dem Tipp außerhalb der App folgt (iCloud, Kurzbefehle-App). Dorthin
    reicht keine Einführung über echte Stellen der App (R5). Claude las die Bilder deshalb zuerst nur als Wissen für
    den Satz; er will sie in der Einführung sehen (seine Antwort oben). Angenommen: als Bildschritte, ein Foto mit
    einer markierten Stelle, auf die man tippt, um weiterzukommen; das ist eine neue Art von Schritt (R11). Wie
    genau, steht im Ablaufplan 2 (Tracker), den er am 01.01.2027 freigegeben hat („Ja, so bauen“). Das vierte Foto
    zeigt einen echten Schlüssel: Es wird nicht verwendet und kommt nicht ins Repo.
  - „Seite“ ist ein Bildschirm der App, wie er nach einem Tipp in der unteren Leiste, auf eine Kachel oder auf einen
    Knopf dasteht: Küche, Kochbuch, Rezeptansicht, Menüansicht, Kochmodus, Rezeptformular. Was sich auf der Seite
    über sie legt (die Suche mit ihren Filtern), gehört zu ihr. Seine „Rezeptdetailansicht“ ist die Rezeptansicht,
    seine „Menüdetailansicht“ das geöffnete Menü der Festtafel, seine „Rezeptübersicht“ das Kochbuch, seine
    „Menüübersicht“ die Festtafel.
  - Nennt er für eine Seite, die schon eine Einführung hat, einen weiteren Knopf, den es dort längst gibt, kommt
    dessen Schritt in die bestehende Folge („um einen Schritt“), nicht in eine eigene: Die ist für neue Funktionen
    (R8). Für die Küche hat er es am selben Tag so gesagt: „im bestehenden Video“. Wer die Seite schon kennt, sieht ihn deshalb erst nach „Intro erneut anzeigen“ (R9).
  - Das Video beginnt auf der Seite; der Weg dorthin liegt vor der Aufnahme (`vorher` im Drehbuch). Führt ein Knopf
    der Seite woandershin („neues Rezept“, „Kochmodus beenden“), ist er der letzte Handgriff, und die neue Seite
    steht nur als Schlussbild da. Erklärt wird sie in ihrem eigenen Video.
  - „Kurz“ hat er nicht beziffert. Angenommen: eine Szene je Punkt und höchstens rund 30 Sekunden; `kochbuch` hat
    mit vier Punkten 24.
  - Welche Punkte eine Seite bekommt, hat er für das Kochbuch und für das Menü vorgegeben. Für jede weitere Seite
    schlägt Claude die Punkte vor, seit dem 01.01.2027 in zwei Stufen: zuerst die Stellen als Auswahl zum Antippen,
    und er bestätigt, was davon zählt; dann der Ablaufplan aus dem Bestätigten, den er vor dem Bauen freigibt (Skill,
    „Erst der Ablaufplan, dann bauen“). Die erste Stufe hat er für Rezeptansicht und Menüansicht verlangt. Gelesen
    ist sie für jede Seite, deren Punkte er nicht selbst nennt; die andere Lesart wäre: nur für diese beiden.
  - „Rezept veröffentlichen“ ist das Schloss am Anfang der Knopfzeile: Es steht nur am eigenen Rezept, das nicht
    alle sehen, und ein Tipp fragt nach, bevor er veröffentlicht. „Kochtagebuch am Rezept“ ist der Kalender-Knopf
    („Kochdatum erfassen“): Sein Fenster heißt „Kochtagebuch“. Sein Bildschirmfoto zeigt beide; es trägt seinen
    Vornamen und kommt nicht ins Repo. Welche Stellen er für die beiden Ansichten gewählt hat, steht im Tracker
    („Stellen zur Auswahl“).
  - Hat eine Seite mehr Stellen, als eine kurze Einführung fasst, wird sie auf kurze Folgen verteilt (R8), die an
    verschiedenen Besuchen laufen. Gewählt hat er das für die Rezeptansicht; gelesen ist es für jede Seite mit so
    vielen Stellen. Eine Stelle, die es nur an manchen Rezepten oder Menüs gibt (das Schloss, die Knöpfe des eigenen
    Menüs), erklärt eine Folge, die dort beginnt, wo es sie gibt.
  - Reihenfolge in `kochbuch`: von oben nach unten auf der Seite (Karussell, Kachel, Lupe, neues Rezept), nicht die
    seiner Aufzählung. So bleibt nach dem Filtern nichts aufzuräumen.
  - „Suchfilterbutton in Rezeptdetailansicht“: gelesen als der Such-Knopf der Rezeptübersicht (Kochbuch). Nur dort und
    in einer geöffneten Liste gibt es ihn, und langes Drücken setzt dort schon heute die Filter zurück
    (`RecipeList.js`). „Ergänze noch, dass“ ist deshalb gelesen als: Die Einführung des Kochbuchs soll es erklären.
    Danach gefragt, hat er das mit Ablaufplan 7 bestätigt (01.01.2027).
  - „Meine Küchenstars, Mein Netzwerk, Meine Mise en Place auf der Seite Chefkoch & mehr“: gelesen als drei weitere
    Schritte in der Einführung dieser Seite, je Kachel einer (Tracker, „Ablaufplan 8“). Die vier Lücken, die zur
    Wahl standen (Listen anlegen und finden, Vorschau im Kochbuch, Filter des Ateliers, Menü veröffentlichen), hat
    er nicht gewählt; sie bleiben Vorschläge im Fahrplan und werden nicht erneut gefragt, solange er sie nicht nennt.
    „Mein Netzwerk“ hat nur, wem die Funktion freigeschaltet ist: Dafür hat er die eigene Folge gewählt (R8), die
    beiden anderen Kacheln stehen in der Folge der Seite.
  - „Der FAB Button unten rechts“ im Kochatelier (01.01.2027): gelesen als der runde Knopf „Zum Tagesmenü“. Sein Foto
    zeigt dort die vier Kacheln; verglichen mit den echten Symbolen der App (`scripts/ladeIcons.js`). „Meine Auswahl“
    (zwei Zahnräder), die auf dem Handy auch unten rechts steht und in der Einführung schon zwei Schritte hat, zeigt
    sein Foto nicht: Sein Konto hat die Funktion nicht. Für „Zum Tagesmenü“ gab es keinen Schritt.
    Der Knopf steht nur in einer Liste mit mehreren Mitgliedern, und erst, wenn es dort einen gemeinsamen Kandidaten
    gibt, für den man selbst gestimmt hat (`Tagesmenu.js`, `listenRezepte.js`). Ein neues Mitglied hat ihn beim ersten
    Besuch also nie, und die Übungs-Wische der Einführung legen keinen Kandidaten an. Gelesen deshalb wie das Schloss
    am Rezept: eine eigene Folge, die beginnt, sobald der Knopf dasteht (Tracker, „Ablaufplan 11“; so stand es schon
    als Vorschlag im Fahrplan). Die andere Lesart: zwei Schritte in der bestehenden Folge, die dann nur sieht, wer
    beim ersten Besuch schon Kandidaten hat. Er hat keinen der beiden Wege gewählt, sondern einen dritten: Die
    Einführung baut den Knopf nach (R14). Damit braucht es keine eigene Folge.
    Seine „7 Tage“ sind die Gültigkeit eines Kandidaten aus den Einstellungen (Kochatelier, „Status-Gültigkeitsdauer“);
    der Code hat dafür keine Vorgabe, die Zahl steht nur in den Einstellungen des echten Projekts. Sein Foto trägt
    seinen Vornamen und kommt nicht ins Repo.
  - „Multikochmodus“ (02.01.2027): gelesen als das parallele Kochen, also mehrere Rezepte zugleich im Kochmodus
    (`docs/vorhaben/parallel-kochen.md`; so heißen dort auch seine Entwürfe). Am Handy hochkant sind das die
    Titelzeile mit dem Knopf „Rezept dazunehmen“, das Fenster „Was kochst du dazu?“ und die Leiste der Rezepte im
    Hintergrund. Claude hatte es nicht vorgeschlagen, weil es nur hat, wessen Rolle der Schalter `parallelKochen`
    freigibt (Vorgabe: für alle Rollen aus). Welche Stellen davon er meint, hatte er zuerst nicht gesagt. Ein Schritt
    am Knopf allein war ihm zu wenig: Er will auch den Wechsel zwischen zwei Rezepten erklärt haben („Es fehlt noch
    der Multikochmodus und Wechsel zwischen zwei Rezepten im Kochmodus“, „Mehr zeigen“). Gelesen: Dazu gehören der
    Knopf, das Fenster „Was kochst du dazu?“ und die Leiste, auf der ein Tipp das Rezept nach vorn holt. Die Leiste
    steht erst da, wenn ein zweites Rezept kocht; wie die Einführung dorthin kommt, steht ihm zur Wahl.
  - „Links-Swipe“: In der App wischt man die Kachel nach rechts, das Symbol erscheint dann links (`RecipeCard.js`).
    Das Video zeigt, was die App tut, und die Einblendung sagt „nach rechts“.
  - Das Hinzufügen selbst zeigt `kochbuch` nicht, nur den Wisch und das Symbol: Die Wahl der Liste ist ein
    Auswahlfenster des Handys, das die Aufnahme nicht wiedergibt (`docs/setup/videos.md`, „Fallen“). Die Einblendung
    nennt, wozu das Symbol da ist. Nachgestellt oder hineinmontiert wird nichts.
- **Umgesetzt**: `scripts/videos/filme/kochbuch.js`. `filme/kochmodus.js` zeigt seit dem 31.12.2026 nur noch den
  Kochmodus; vorher führte es über vier Seiten. `dreh.js` warnt bei einem Video über 30 Sekunden (`KURZ`). Die
  Einführung am Menü: `src/components/einfuehrung/menue.js`, gebaut am 01.01.2027 nach dem Ablaufplan 2, den der
  Eigentümer am selben Tag freigegeben hat (Tracker, „Ablaufplan 2“; Plan 1 ohne die Bilder nicht), mit den Fotos
  des geänderten Kurzbefehls (R11).
  Rezeptansicht und Menüansicht: Stellen am 01.01.2027 zur Auswahl vorgelegt und von ihm gewählt, die Ablaufpläne 3
  und 4 am selben Tag freigegeben (Tracker). Die Rezeptansicht ist am 01.01.2027 nach Ablaufplan 3 gebaut, drei
  Folgen in `src/components/einfuehrung/rezeptansicht.js`; die Menüansicht ebenso nach Ablaufplan 4 (`menueansicht.js`),
  auf sein „Baue jetzt das Onboarding-Video für die Menüdetailansicht“ (01.01.2027).
  Der Knopf zum Anlegen in Kochbuch und Festtafel: `kochbuch.js` und `festtafel.js` im selben Ordner, gebaut am
  01.01.2027 nach Ablaufplan 5. Die Suche schließen und den Filter mit langem Drücken lösen: `kochbuch.js`, am selben
  Tag nach Ablaufplan 7. Die Kacheln „Meine Küchenstars“ und „Meine Mise en Place“ und die Folge für „Mein Netzwerk“:
  `chefkoch.js`, am selben Tag nach Ablaufplan 8.
- **Prüfen**: Jede Einblendung nennt etwas, das auf dieser einen Seite liegt. Die Seite wechselt höchstens mit dem
  letzten Handgriff. Der Lauf nennt die Länge und warnt über 30 Sekunden.

### R4 · Der erklärte Bereich ist hervorgehoben

- **Wunsch** (31.12.2026): „bitte mache 3 Vorschläge, wie der relevante Bereich (zum Beispiel der Button der erklärt
  werden soll) besser hervorgehoben werden kann. Ideen: Minimalistisch moderner Rahmen mit oder ohne Lupe, den Rest
  der Seite temporär abdunkeln oder blurred darstellen etc“
  Nach den Vorschlägen, am selben Tag: „Baue in die Blurred Variante den Rahmen aus Variante B ein“
  Gewählt, am selben Tag: „Ich möchte die abgedunkelte blurred Variante mit Rahmen“
- **Wunsch** (02.01.2027, mit einem Bildschirmfoto der Küche an seinem iPhone): „Während der Onboarding Videos ist das
  dunkelgraue blurred Overlay oben abgeschnitten.“
- **Heißt**: Wer zusieht oder sich durchklickt, soll sehen, welcher Bereich der Seite gemeint ist. Gewählt ist aus
  drei Vorschlägen der dritte: Der Rest der Seite ist abgedunkelt und unscharf, das Ziel bleibt hell und scharf und
  trägt einen Rahmen. Abgedunkelt ist der ganze Bildschirm, am iPhone auch der Streifen mit Uhrzeit und Akku.
- **Deutung**:
  - „Oben abgeschnitten“: Als App auf dem Home-Bildschirm beginnt die Seite erst unter der Statusleiste, den Streifen
    darüber malt iOS im Grund der Seite. Er blieb hell. Solange die Einführung zu sehen ist, trägt er jetzt den
    abgedunkelten Ton, ohne Weichzeichner: Es steht nichts darin, was weichzuzeichnen wäre. Für die Fenster der App
    gilt seit dem 02.01.2027 dasselbe, wo sie abdunkeln (im Auswahl-Dialog gewählt: „Gleich mit umsetzen“).
  - Die Wahl gilt für das Onboarding in der App (R5); ein aufgenommener Film zeigt sie, weil er die App zeigt.
  - Maße und Farbe sind die Vorgaben des Entwurfs, auf den er sich bezieht: Rahmen in der Akzentfarbe, Grund zur
    Hälfte abgedunkelt und leicht weichgezeichnet. Die Vergrößerung war dort ausgeschaltet und ist nicht gewählt.
  - Die drei Vorschläge lagen als Entwurf auf echten Bildern aus `kochbuch` vor
    (https://claude.ai/artifact/XnVCEsb4mqafSv7xsd2p31, privat beim Eigentümer):
    1 Rahmen mit weichem Schein, 2 Rahmen mit vergrößertem Ausschnitt, 3 der Rest der Seite abgedunkelt und unscharf,
    seit seinem zweiten Satz mit dem Rahmen um das Ziel. „Lupe“ ist als vergrößerter Ausschnitt verstanden, nicht als
    Bild einer Lupe.
  - „Variante B“ ist als der zweite Vorschlag verstanden. Sein Rahmen ist derselbe wie in Vorschlag 1. Eingebaut ist
    der Rahmen; die Vergrößerung ist im Entwurf nur ein Schalter (aus), weil er „Rahmen“ schrieb und nicht „Lupe“.
  - „Temporär“: Die Hervorhebung steht, bis der Anwender die Stelle bedient hat, und blendet dann zur nächsten über
    (R10).
  - Die App zeichnet den Grund hinter jedem Fenster ebenfalls weich (`src/components/DialogGrund.css`). Der Rahmen
    unterscheidet die Einführung davon; den Einwand hat Claude genannt, gewählt hat er trotzdem so.
- **Umgesetzt**: `src/components/einfuehrung/SeitenEinfuehrung.css` (Farben in `src/tokens.css`:
  `--color-einfuehrung-grund`, `--shadow-einfuehrung-schein`), der Streifen der Statusleiste in `src/index.css`
  (`--color-einfuehrung-streifen`). Die Filme `kochbuch` und `kochmodus` zeigen sie nicht.
- **Prüfen**: Vor jedem Handgriff ist zu erkennen, welche Stelle gemeint ist: Sie ist hell und scharf und trägt den
  Rahmen, alles andere ist abgedunkelt und unscharf, und der Text spricht von genau dieser Stelle. Am Bild: die
  Bildschirme `kochbuch-einfuehrung-…` der Sichtprüfung (`scripts/screenshots/capture.js`), hell und dunkel. Der
  Streifen der Statusleiste ist nur am iPhone zu sehen, in der App vom Home-Bildschirm: Er ist so dunkel wie die Seite
  darunter und nach der Einführung wieder wie vorher.

### R5 · Das Onboarding läuft in der App, und der Anwender klickt sich selbst durch

- **Wunsch** (31.12.2026): „Das Video soll starten, wenn ein Anwender das erste Mal eine Seite öffnet und das
  Onboarding Video noch nie gesehen hat. Er soll durch eigene Klickgesten selbst durch das Video navigieren, soll
  aber immer nur auf die hervorgehobenen Stellen Klicken können. Also: Video highlighted Neue Rezepte im
  Sortierkarussell, das Video sortiert die Rezepteübersicht und signalisiert als Nächstes dass der Anwender eine
  Kachel seinen soll, dann soll Anwender das freigelegte Icon tippen und eine private Liste auswählen. Als Nächstes
  wird Dach Such Icon hervorgehoben, Anwender muss wieder klicken, die Suche öffnet sich und hebt zum Beispiel
  Italienische Küche hervor, Anwender klickt die Filterpille und schließt das Video ab“
  Gleich darauf: „Beachte die bestehende Logik in den Einstellungen: Testmodus im Reiter Allgemein und Funktionen
  nach Berechtigungen“
- **Heißt**: Das Onboarding einer Seite ist eine geführte Folge von Handgriffen auf der Seite selbst. Sie beginnt,
  wenn ein Mitglied die Seite zum ersten Mal öffnet und die Einführung dieser Seite noch nicht gesehen hat. Weiter
  geht es nur durch den eigenen Tipp oder Wisch, und bedienen lässt sich nur die hervorgehobene Stelle (R4). Für
  das Kochbuch hat er die Folge genannt: „Neue Rezepte“ im Sortier-Karussell, eine Kachel wischen, das freigelegte
  Symbol antippen und eine eigene Liste wählen, die Lupe, eine Filterpille der Suche. Zu sehen ist die Einführung
  nur, wo die Einstellungen es heute schon für jedes Onboarding verlangen: Der „Onboarding-Testmodus“ ist an
  (Reiter Allgemein), und die Rolle hat die Berechtigung „Onboarding-Testmodus“ (Funktionen nach Berechtigung).
- **Deutung**:
  - „Video“ ist hier die Einführung in der App, kein abgespielter Film: Ein Film lässt sich nicht bedienen, und die
    Einstellungen der App nennen so etwas „Onboarding-Overlay“. Sie läuft auf der echten Seite mit den echten
    Daten des Mitglieds. Die Handgriffe wirken deshalb wirklich: Das Kochbuch ist danach neu sortiert, das Rezept
    liegt in der gewählten Liste, der Filter ist gesetzt. Ausnahmen seit dem 01.01.2027: Tipps, die nur
    zählen. Einer führte aus der App hinaus und beginnt deshalb erst eine Vorschau (R11), die übrigen nennt R12.
  - „seinen“ ist als „wischen“ gelesen, „Dach Such Icon“ als „das Such-Icon“.
  - „Nur auf die hervorgehobenen Stellen“: Daneben gibt es einen einzigen weiteren Knopf, „Überspringen“. Ohne ihn
    säße fest, wer die Einführung nicht will oder bei wem ein Schritt nicht gelingt.
  - „Noch nie gesehen“ gilt je Mitglied und Seite, nicht je Gerät (Feld im Profil); seit dem 01.01.2027 je Folge
    der Seite (R8). Gesehen ist sie, wenn das Mitglied sie beendet oder überspringt; bricht es mittendrin ab,
    beginnt sie beim nächsten Öffnen von vorn. Zum Testen lässt es sich für das eigene Konto zurücksetzen (R9).
  - „Funktionen nach Berechtigungen“ ist doppelt gelesen: Die Einführung erscheint nur mit der Berechtigung
    „Onboarding-Testmodus“, und einen Schritt, dessen Funktion die Rolle nicht hat (Sortier-Karussell) oder für den
    etwas fehlt (keine eigene Liste, keine Kulinarik-Filter), lässt sie aus.
  - „Neue Rezepte“ und „Italienische Küche“ sind seine Beispiele. Fehlt die Pille oder ist sie schon gewählt, nimmt
    die Einführung die nächste.
  - Vorerst nur auf dem Handy: Den Wisch auf der Kachel gibt es nur mit dem Finger, und am Rechner sieht das
    Kochbuch anders aus (Filter links statt Lupe).
  - Die aufgenommenen Filme (R1 bis R3) sind damit nicht mehr das Onboarding in der App. Ob sie für außerhalb der
    App weiterlaufen, ist offen (Tracker).
  - Die Kachel zum Wischen ist die erste, deren Rezept noch in keiner seiner Listen liegt: Bei den anderen nähme
    die Auswahl das Rezept wieder heraus. Gibt es keine, entfallen der Wisch und die Wahl der Liste.
  - Steht gerade eine Meldung der App am unteren Rand („Rückgängig“, „OK“), bleibt auch sie bedienbar.
  - Ein Fenster der App, das nicht zum Schritt gehört (eine Rückfrage), geht vor: Solange es offen ist, tritt die
    Einführung zurück.
- **Umgesetzt**: `src/components/einfuehrung/` (`SeitenEinfuehrung.js` führt durch die Schritte, `sperre.js` sperrt
  den Rest der Seite, je Seite eine Datei mit ihren Schritten: `kueche.js`, `kochbuch.js`, `festtafel.js`,
  `atelier.js`, `chefkoch.js`, `menue.js`, `rezeptansicht.js`, `menueansicht.js`), Sätze in
  `src/i18n/texte/einfuehrung.js`. Wer sie bekommt, entscheidet `src/app/useSeitenEinfuehrung.js`; „gesehen“ steht
  am Profil (`einfuehrungenGesehen`). Einstellungen › Allgemein hat „Einführungen für mich wieder zeigen“. Stand
  je Seite: Tracker, Abschnitt „Einführung in der App“.
- **Prüfen**: In der laufenden App mit eingeschaltetem Testmodus, am Handy: Die Einführung erscheint beim ersten
  Öffnen der Seite. Ein Tipp neben die hervorgehobene Stelle bewirkt nichts, auch das Menü geht nicht auf. Jeder
  Schritt geht erst weiter, wenn der Handgriff getan ist. Nach dem Ende oder nach „Überspringen“ kommt sie nicht
  wieder, auch nicht nach dem Neuladen. Am Rechner und ohne Testmodus oder Berechtigung erscheint sie nie.

### R6 · Die Erklärungstexte sind einrichtbar

- **Wunsch** (31.12.2026): „Baue die Erklärungstexte einrichtbar.“
- **Heißt**: Den Satz, der zu einem Schritt einer Einführung im Bild steht, ändert der Eigentümer selbst in der App,
  ohne dass jemand Code anfasst.
- **Deutung**:
  - „Einrichtbar“ ist als „in den Einstellungen der App“ gelesen, dort, wo auch der Onboarding-Testmodus steht, und
    nur für Admins.
  - Einrichtbar ist der Satz, nicht die Folge der Stellen: Welche Stelle hervorgehoben ist und woran die Einführung
    erkennt, dass ein Schritt getan ist, bleibt Code. Eine andere Folge ist ein Wunsch an Claude.
  - Je Sprache der App ein Satz (Deutsch, Englisch, Französisch), wie beim Header-Slogan. Ein leeres Feld heißt: Es
    gilt der Satz, den Claude vorgegeben hat.
  - Im Satz steht `{name}` für die Beschriftung der hervorgehobenen Stelle („Neue Rezepte“), weil die Einführung
    je nach Stand der Seite eine andere Pille nimmt (R5). Ersetzt wird es nur in Schritten, deren Vorgabe es
    auch nutzt; in den anderen bliebe es wörtlich stehen.
  - Ein eigener Satz ist höchstens 160 Zeichen lang (rund vier Zeilen in der Karte); empfohlen sind zwei Zeilen.
  - Geändert wird mit „Einstellungen speichern“ wie alles im Reiter, nicht sofort beim Tippen. Der neue Satz gilt
    für jede Einführung, die danach beginnt.
- **Umgesetzt**: Einstellungen › Allgemein › Onboarding, „Sätze der Einführungen“
  (`src/components/einstellungen/EinfuehrungTexte.js`): je Seite ihre Schritte, je Schritt ein Feld je Sprache. Im
  leeren Feld steht grau die Vorgabe, unter einem gefüllten bleibt sie lesbar. Gespeichert wird neben dem
  Testmodus (`appSettings/onboarding`, `src/utils/einfuehrungSaetze.js`); die Einführung lädt die eigenen Sätze,
  bevor sie beginnt (`src/components/einfuehrung/Einfuehrung.js`). Die Felder entstehen aus
  `src/components/einfuehrung/seiten.js`: Eine neue Einführung steht dort von selbst. Die Vorgaben bleiben in
  `src/i18n/texte/einfuehrung.js`.
- **Prüfen**: In Einstellungen › Allgemein einen Satz eintragen und speichern: Er steht in der Einführung der Seite
  statt der Vorgabe, für Mitglieder dieser Sprache, und `{name}` ist durch die Beschriftung der Stelle ersetzt.
  Feld leeren und speichern: Die Vorgabe gilt wieder. Jeder Schritt jeder Einführung hat dort seine drei Felder.

### R7 · Die frühere Einführung des Kochateliers ist entfernt

- **Wunsch** (01.01.2027): „Das alte Onboardingvideo für das Atelier soll entfernt werden.“
- **Heißt**: Das Kochatelier hat nur noch die Einführung nach R5. Die frühere, die im Testmodus bei jedem Tipp auf
  den Reiter „Atelier“ davor lief, gibt es nicht mehr: Der Reiter öffnet das Atelier sofort.
- **Deutung**:
  - „Das alte Onboardingvideo“ ist die ganze frühere Folge, nicht nur ihr erstes Bild: der Hinweis „Dein Atelier,
    dein Kreativraum“ an der unteren Leiste, die Seite „Wonach suchst du heute?“ mit den Speisekategorien, das
    Swipe-Training mit den vier Übungskarten und die zwei Karten „Let's Taste“ und „The Final Bite“. Er antwortet
    damit auf die Frage, ob beide Einführungen bleiben (Tracker, frühere Frage 12).
  - Die Seite der Speisekategorien geht mit: Sie war nur über diese Folge zu erreichen. Nach Speisekategorien
    filtert man im Atelier weiter über den Filter.
  - Gestrichen am 01.01.2027: „Für jede Seite gilt: eine Einführung. Bekommt eine Seite eine neue, ersetzt sie die
    frühere, statt davor oder danach zu laufen.“ Das war Claudes Verallgemeinerung, nicht sein Wortlaut. Sein
    Wunsch vom selben Tag (R8) gibt einer Seite mehrere Folgen, die nacheinander laufen.
  - Nicht gemeint sind seine Entwürfe dazu in `docs/` (`broubook-onboarding-v2.html`, `broubook-onboarding-s3.html`):
    Sie liegen nicht in der App und bleiben, bis er sie nennt.
- **Umgesetzt**: Entfernt sind `src/app/AtelierEinfuehrung.js`, die Bausteine `AtelierOnboardingOverlay`,
  `AtelierCategorySelectionPage`, `AtelierSwipeTrainerOverlay` und `AtelierTasteIntroOverlay` in `src/components/`,
  ihre Texte (`src/i18n/texte/atelier.js`) und die Ansicht `atelierCategorySelection`. `src/app/useAtelier.js` kennt
  keine Einführung mehr.
- **Prüfen**: Im Testmodus auf den Reiter „Atelier“ tippen: Das Atelier steht sofort da, und beim ersten Mal beginnt
  die Einführung nach R5 mit der obersten Karte. Kein Hinweis an der Leiste, keine Seite „Wonach suchst du heute?“,
  keine Übungskarten.

### R8 · Eine neue Funktion bekommt eine eigene Folge: Wer die Seite kennt, sieht nur sie

- **Wunsch** (01.01.2027): „Folgendes Szenario: ich führe ein neues Feature ein und möchte dazu ein Onboarding-Video
  bereitstellen. Dann sollen Anwender, die die restlichen Onboarding-Sequenz bereits gesehen haben, nur die neue
  Sequenz angezeigt bekommen. Anwender die noch kein Onboarding-Video gezeigt bekommen haben, sollen beide Sequenzen
  nacheinander angezeigt bekommen“
- **Heißt**: Die Einführung einer Seite besteht aus Folgen. Kommt eine Funktion dazu, bekommt sie eine eigene Folge;
  die bisherigen bleiben, wie sie sind. „Gesehen“ merkt sich die App je Folge: Wer die bisherigen gesehen hat,
  bekommt beim nächsten Öffnen der Seite nur die neue. Wer noch keine gesehen hat, bekommt alle in ihrer
  Reihenfolge, die der Seite zuerst.
- **Deutung**:
  - Gilt je Seite (R3, R5). Eine Funktion auf einer Seite, die schon eine Einführung hat, bekommt eine weitere Folge
    dieser Seite. Eine Funktion auf einer neuen Seite bekommt die Einführung dieser Seite: Die läuft ohnehin für
    alle, auch für die, die alles andere schon kennen.
  - „Nacheinander“: eine Folge nach der anderen, jede mit eigener Zählung („Schritt 1 von 2“). Die nächste beginnt,
    sobald die Seite wieder frei dasteht. Das ist gleich im Anschluss, wenn die Folge davor auf der Seite endet, und
    beim Zurückkommen, wenn ihr letzter Handgriff von der Seite wegführt oder ein Fenster öffnet (so enden heute
    Küche, Festtafel, Kochatelier und „Chefkoch & mehr“).
  - Geändert am 01.01.2027 für die Rezeptansicht, seine Wahl im Auswahl-Dialog: „Zwei kurze, zwei Rezepte“ (zur Wahl
    stand auch, dass die zweite Folge beginnt, sobald man aus dem Kochmodus zurück ist). Führt der letzte Handgriff
    einer Folge weg, beginnt die nächste erst, wenn die Seite das nächste Mal geöffnet wird: am Rezept beim nächsten
    geöffneten Rezept, nicht bei der Rückkehr aus dem Kochmodus.
  - Gebaut ist das am 01.01.2027 so (Deutung von Claude, aus „zwei Rezepte“): An einem geöffneten Rezept oder Menü
    läuft je Öffnen höchstens eine Folge der Seite, auch wenn sie auf der Seite endet. Die zweite Folge des Rezepts
    endet auf dem Rezept; das Schloss kommt trotzdem erst am nächsten geöffneten eigenen Rezept, das nicht
    veröffentlicht ist. Dasselbe Rezept noch einmal zu öffnen zählt als nächstes. Dass das Schloss erst dann kommt,
    hat er am 01.01.2027 im Auswahl-Dialog bestätigt („Alle vier so lassen“).
  - Seit dem 02.01.2027 ist der Kochmodus für die Einführungen eine eigene Seite (Ablaufplan 13, von ihm freigegeben:
    Beginn „beim ersten Öffnen des Kochmodus“). Am selben geöffneten Rezept folgt deshalb auf die erste Folge der
    Rezeptansicht, deren letzter Tipp den Kochmodus öffnet, gleich die des Kochmodus. „Höchstens eine Folge“ gilt je
    Seite: Zurück in der Rezeptansicht kommt an diesem Rezept keine weitere. Danach gefragt, hat er es am selben Tag
    im Auswahl-Dialog bestätigt („So lassen“).
  - Findet eine Folge am geöffneten Rezept oder Menü keine ihrer Stellen (das Schloss am veröffentlichten Rezept),
    gilt sie nicht als gesehen und versucht es am nächsten geöffneten wieder. Auf den übrigen Seiten versucht sie es
    wie bisher erst nach dem nächsten Start der App.
  - Seit dem 01.01.2027 teilen Folgen auch eine Seite auf, die für eine Einführung zu viele Stellen hat (R3), nicht
    nur später dazugekommene Funktionen.
  - „Überspringen“ gilt allem, was auf der Seite gerade ansteht, nicht nur der laufenden Folge: Sonst begänne nach
    dem Tipp sofort die nächste. Eine Folge, die später dazukommt, erscheint trotzdem.
  - „Bereits gesehen“ heißt wie in R5: beendet oder übersprungen.
  - Eine Folge, deren Funktion die Rolle nicht hat, erscheint nicht und gilt nicht als gesehen (R5, „Funktionen nach
    Berechtigungen“): Bekommt die Rolle die Funktion später, kommt die Folge dann. Das gilt auch nach „Überspringen“:
    Es erledigt, was für dieses Mitglied ansteht, und eine Folge ohne seine Funktion steht nicht an. So gebaut am
    01.01.2027 mit der ersten Folge, die an einer Berechtigung hängt („Mein Netzwerk“); vorher hätte „Überspringen“
    sie mit als gesehen vermerkt.
  - Eine Folge behält ihren Namen für immer, er steht an den Profilen. Wird sie nur geändert, sehen die, die sie
    kennen, sie nicht noch einmal; soll eine Änderung allen gezeigt werden, ist das eine neue Folge.
- **Umgesetzt**: `src/components/einfuehrung/folgen.js` nennt je Seite die Namen ihrer Folgen in der Reihenfolge, in
  der sie laufen; die Folge der Seite heißt wie die Seite. Ihre Schritte stehen bei der Seite (`folgen` in ihrer
  Datei, `seiten.js`). `src/app/useSeitenEinfuehrung.js` nimmt die erste Folge der offenen Seite, die das Mitglied
  noch nicht gesehen hat; „gesehen“ steht je Folge am Profil (`einfuehrungenGesehen`). Es kennt das geöffnete Rezept
  oder Menü (`besuch`, aus `src/app/Hauptapp.js`) und merkt sich je Öffnen, welche Seite dort schon eine Folge hatte
  und welche Folge dort nichts fand. Die Rezeptansicht ist die erste Seite mit mehreren Folgen (`rezeptansicht`,
  `rezeptansicht-danach`, `rezeptansicht-veroeffentlichen`), „Chefkoch & mehr“ seit dem 01.01.2027 die zweite
  (`chefkoch`, `chefkoch-netzwerk`), der Kochmodus seit dem 02.01.2027 die dritte (`kochmodus`, `kochmodus-mehrere`;
  die zweite hängt am Schalter `parallelKochen` der Rolle). Welche Folge an welcher Berechtigung der Rolle hängt, steht in `folgen.js`
  (`BRAUCHT`); ohne die Berechtigung nennt `folgenVon` sie für dieses Mitglied nicht. Wie eine Folge für eine neue
  Funktion entsteht:
  `SKILL.md`, „Eine Einführung bauen“.
- **Prüfen**: In der laufenden App mit eingeschaltetem Testmodus, am Handy. Mit einem Konto, das die Seite kennt:
  Beim Öffnen der Seite erscheint nur die neue Folge. Nach „Intro erneut anzeigen“ (R9; so sieht es ein neues
  Mitglied): erst die Folge der Seite, danach die neue. Nach dem Ende oder nach „Überspringen“ kommt keine
  von beiden wieder, auch nicht nach dem Neuladen. An der Rezeptansicht: Nach dem Ende einer Folge beginnt am selben
  Rezept keine weitere, auch nicht bei der Rückkehr aus dem Kochmodus; die nächste beginnt am nächsten geöffneten
  Rezept. Bei einer Folge, die an einer Berechtigung hängt: In einer Rolle ohne die Funktion die Einführung der Seite
  überspringen, dann der Rolle die Funktion geben; beim nächsten Öffnen der Seite kommt die Folge.

### R9 · Zum Testen: Der Knopf „Intro erneut anzeigen“ setzt zurück, was als gesehen gilt

- **Wunsch** (01.01.2027, geändert am selben Tag): „Korrektur: das Boolean "Einführungen immer zeigen" soll entfernt
  werden. Dafür soll ein Button "Intro erneut anzeigen" alle gesehen Flags an den einzelnen Videos zurücksetzen, so
  dass beim nächsten Öffnen einer Page die Videos wieder alle angezeigt werden.“
  Früherer Wortlaut, am Morgen desselben Tages: „Um die Onboarding Videos besser testen zu können benötige ich am
  Anwender eine Einstellung, die bewirkt, dass die Videos nie als bereits gesehen gewertet werden. Diese Einstellung
  kann für Moderatoren und Admins gerne in den persönlichen Einstellungen erfolgen“. Daraus war der Schalter
  „Einführungen immer zeigen“ geworden (PR #4099, wenige Stunden in der App); er ist wieder entfernt.
- **Heißt**: In den persönlichen Daten steht der Knopf „Intro erneut anzeigen“. Er vergisst für das eigene Konto,
  welche Einführungen schon gesehen sind: Jede erscheint beim nächsten Öffnen ihrer Seite wieder, einmal, und gilt
  danach wieder als gesehen. Einen Zustand „nie gesehen“, der bleibt, gibt es nicht mehr.
- **Deutung**:
  - Der Knopf steht, wo der Schalter stand, und für dieselben Rollen: Admins und Moderatoren. Sein Satz nennt keine
    Rollen; „Korrektur“ ist als Änderung an der Einstellung aus dem früheren Wunsch gelesen. Die andere Lesart wäre
    ein Knopf für jedes Mitglied.
  - „Alle gesehen Flags an den einzelnen Videos“: die Liste am eigenen Profil, je Folge ein Eintrag (R8). Sie wird
    ganz geleert, nicht je Seite.
  - Gilt für das eigene Konto und damit auf jedem Gerät. Niemand setzt sie für andere zurück.
  - Der Knopf ersetzt nichts aus R5: Testmodus (Einstellungen › Allgemein), Berechtigung der Rolle und „nur am
    Handy“ gelten weiter. Moderatoren haben die Berechtigung in der Vorgabe nicht; ohne sie setzt der Knopf zurück,
    aber es erscheint keine Einführung.
  - „Einführungen für mich wieder zeigen“ in Einstellungen › Allgemein (nur Admins) tut dasselbe und ist geblieben:
    Er hat es nicht genannt.
- **Umgesetzt**: Knopf in `src/components/PersonalDataPage.js` (Abschnitt „Einstellungen“). Wer ihn bekommt, sagt
  `darfEinfuehrungenTesten` in `src/utils/userManagement.js`; zurückgesetzt wird mit `vergissEinfuehrungen` am
  Profil (`einfuehrungenGesehen`). Die Bestätigung steht unter dem Knopf auf der Seite, nicht in der Meldungsleiste
  der App: Die läge sonst über der Einführung, die nach „Zurück“ gleich beginnt. Das Feld `einfuehrungenImmerZeigen`
  des Schalters gibt es in App und `firestore.rules` nicht mehr; wo es an einem Profil noch steht, bleibt es stehen
  und wirkt nicht.
- **Prüfen**: In der laufenden App am Handy, Testmodus an, als Admin oder Moderator mit der Berechtigung, mit einem
  Konto, das die Einführungen kennt: In den persönlichen Daten „Intro erneut anzeigen“ antippen, dann eine Seite mit
  Einführung öffnen: Sie erscheint. Nach ihrem Ende die Seite verlassen und wieder öffnen: Sie erscheint nicht noch
  einmal. Mit der Rolle Bearbeiten steht der Knopf nicht in den persönlichen Daten.

### R10 · Von einem Schritt zum nächsten blendet die Einführung weich über

- **Wunsch** (01.01.2027): „Der Übergang zwischen den einzelnen Schritten eines Videos ist zu hart, hier soll leicht
  gefadet werden“
- **Geändert am 02.01.2027** (mit einer Aufnahme der Menüansicht an seinem iPhone): „Die orangenen Rahmen dauern bis in
  die nächste Szene rein, das ist unsauber“
- **Heißt**: Geht eine Einführung zum nächsten Schritt, springt nichts: Rahmen und Satz gehen mit dem Handgriff, die
  hervorgehobene Stelle schließt sich weich, und an der nächsten Stelle blendet alles wieder ein. In dem, was der
  Handgriff öffnet oder zeigt, steht kein Rahmen mehr.
- **Deutung**:
  - „Video“ ist die Einführung in der App (R5), „Schritte“ sind ihre Schritte („Schritt 1 von 5“). Die aufgenommenen
    Filme sind nicht gemeint.
  - „Leicht“: kurz, und die Einführung wird dadurch nicht langsamer. Das Ausblenden liegt in der Zeit, in der die
    erledigte Stelle ohnehin noch stehen bleibt.
  - „Szene“ ist, was nach dem Handgriff dasteht. In seiner Aufnahme ging das Fenster der Portionen auf, und Rahmen und
    Satz des Einkaufslisten-Knopfs standen noch fast eine halbe Sekunde darüber. Rahmen und Satz blenden deshalb
    sofort aus, in gut einer Zehntelsekunde, in allen Einführungen und auch im letzten Schritt.
  - Die Stelle selbst bleibt weiter kurz hell, wo man in ihr sieht, was der Handgriff bewirkt hat (die Portionen, die
    Sortierung). Öffnet er ein Fenster, schließt auch sie sich sofort: Sonst stünde ein Ausschnitt davon scharf darin.
  - Wechselt die Stelle mit dem Handgriff (die nächste Schrittkarte im Kochmodus), taucht der alte Rahmen an der neuen
    gar nicht erst auf.
  - Der abgedunkelte, unscharfe Grund (R4) bleibt dabei stehen. Es blenden nur die Stelle, ihr Rahmen und die Karte
    mit dem Satz.
  - Bis dahin wanderte der Rahmen in einer Viertelsekunde von einer Stelle zur nächsten, und der Satz wechselte
    sofort. Jetzt blendet der Rahmen an der alten Stelle aus und an der neuen ein.
  - Nicht geändert sind der erste Auftritt einer Einführung und ihr Ende: Beides schneidet weiter. Das gilt auch
    für den Wechsel zwischen zwei Folgen einer Seite (R8), den es noch auf keiner Seite gibt.
  - Wer am Gerät „Bewegung reduzieren“ eingestellt hat, bekommt wie bisher den Wechsel ohne Blende.
- **Umgesetzt**: `src/components/einfuehrung/SeitenEinfuehrung.js` (`klingeAus`; Zustand `data-blende`: auf, getan, zu;
  `AUSBLENDEN_MS`, 0,2 s) und `SeitenEinfuehrung.css` (`__blende` schließt die Stelle, `__rahmen`; dort stehen auch
  die Dauer für Rahmen und Karte, 0,12 s, und die des Einblendens, gut 0,25 s).
- **Prüfen**: In der laufenden App am Handy einen Schritt tun und zusehen: Die Stelle schließt sich weich, Rahmen
  und Karte verschwinden und erscheinen an der nächsten Stelle weich. Der Grund flackert dabei nicht und wird weder
  heller noch dunkler. Am Bild: Einzelbilder eines Übergangs im Abstand von rund 50 ms. Steht das Fenster, das ein
  Handgriff öffnet, ganz da, ist vom alten Rahmen nichts mehr zu sehen.

### R11 · Was außerhalb der App folgt, zeigt die Einführung mit seinen Bildschirmfotos

- **Wunsch** (01.01.2027): „Baue die Screenshots in das Onboarding Video für Kurzbefehl installieren ein“
  Das war seine Antwort auf die Frage, was mit den vier Bildschirmfotos der Einrichtung am iPhone geschehen soll
  (R3). Den Ablaufplan 2 mit den Bildschritten hat er am selben Tag im Auswahl-Dialog freigegeben: „Ja, so bauen“.
  Dazu gewählt: „Echter Tipp am Eintrag“ (so endet die Einführung), „Deutsche Fotos“ (dieselben Fotos auch auf
  Englisch und Französisch) und „Erst Frage ändern“ (er ändert zuerst die Frage, die der Kurzbefehl beim Einrichten
  stellt). Zu den Fotos danach: „Sobald der neue Kurzbefehl in der App verfügbar ist, schicke ich dir neue Fotos“.
  Sie kamen am 01.01.2027, sechs Stück, ohne Text dazu: die App mit der Meldung „Neuer Schlüssel in der
  Zwischenablage“, die ladende iCloud-Seite, die iCloud-Seite mit „Kurzbefehl erhalten“, die Kurzbefehle-App mit
  „Kurzbefehl konfigurieren“, die Abfrage „Füge den kopierten Schlüssel ein.“ mit leerem Feld und dieselbe mit
  eingefügtem Schlüssel.
- **Heißt**: Führt ein Handgriff aus der App hinaus (hier: „Kurzbefehl installieren“ öffnet iCloud und dann die
  Kurzbefehle-App), zeigt die Einführung vorher an seinen Bildschirmfotos, was dort kommt. Die Fotos sind seine:
  ganz und unverändert bis auf die Größe.
- **Deutung**:
  - Ein Bildschritt sieht so aus: Das Foto steht scharf und etwas verkleinert über der abgedunkelten App. Der
    Knopf, auf den es ankommt, hat den Rahmen (R4), der Satz steht darüber. Bedienbar sind nur dieser Knopf im Foto
    und „Überspringen“ (R5); der Tipp auf den Knopf bringt den nächsten Schritt.
  - Damit die Fotos vor dem echten Tipp kommen, zählt der erste Tipp auf die Stelle der App nur: Er beginnt die
    Vorschau und löst nichts aus. Der Satz sagt das („Vorab siehst du, wie die Einrichtung abläuft.“; bis zum
    02.01.2027, vor R16: „sieh dir erst an, was dann kommt“). Erst der letzte Schritt lässt den Tipp durch. Das war die einzige Ausnahme von „Die Handgriffe wirken wirklich“ (R5), und sie stand
    nur dort, wo der echte Tipp die App verließe. Seit dem 01.01.2027 regelt R12, wann ein Tipp nur zählt.
  - Welche Fotos: je Bildschirm außerhalb der App eins, auf dem es etwas zu tippen gibt. Von seinen sechs Fotos
    sind das drei (iCloud-Seite, Kurzbefehle-App, Abfrage des Schlüssels mit leerem Feld), so steht es im
    freigegebenen Plan. Die Meldung in der App sieht man nach dem echten Tipp selbst, auf der ladenden Seite gibt
    es nichts zu tun; beide sind nicht im Plan. Gefragt, ob er sie trotzdem sehen will, hat er am 01.01.2027 im
    Auswahl-Dialog gewählt: „Bei drei bleiben“.
  - Kein Foto mit einem Schlüssel, einem Namen oder einer Adresse kommt ins Repo, auch nicht verkleinert oder als
    Ausschnitt. Das Foto mit dem eingefügten Schlüssel ist deshalb nicht verwendet.
  - Die Fotos zeigen ein deutsches iPhone, auch auf Englisch und Französisch (seine Wahl). Die Sätze dort nennen
    deshalb keinen Knopf beim Namen, sondern „den blauen Knopf“.
  - Die Fotos altern. Ändert er den Kurzbefehl (am 01.01.2027 die Abfrage des Schlüssels) oder Apple das Aussehen,
    braucht es neue von ihm: Claude kann sie nicht aufnehmen (kein iPhone, iCloud ist von hier nicht erreichbar).
  - Geladen werden die Fotos erst für die Einführung, und zwar alle, bevor sie beginnt. Fehlt eins (kein Netz),
    beginnt sie nicht und gilt nicht als gesehen; nach dem nächsten Start der App versucht sie es wieder.
- **Umgesetzt**: `src/components/einfuehrung/SeitenEinfuehrung.js` (Schritt mit `bild`: Foto, Stelle des Knopfs in
  den Pixeln der Aufnahme; Schritt mit `ohneWirkung`), `Einfuehrung.js` lädt die Fotos vor dem Beginn. Die Fotos
  liegen in `public/einfuehrung/` (WebP, 786 Pixel breit, zusammen rund 100 kB) und nicht im Paket der App. Erste
  Einführung damit: `menue.js`. Verkleinert und gemessen wird von Hand (Tracker, „Neue Fotos einbauen“).
- **Prüfen**: In der laufenden App am Handy, als iPhone und ohne Kurzbefehl-Schlüssel: Jedes Foto steht ganz im
  Bild und ist scharf, der Rahmen liegt genau um den Knopf, und der Satz verdeckt ihn nicht. Ein Tipp ins Foto
  neben den Knopf bewirkt nichts. Nach dem ersten Tipp auf die Stelle der App ist nichts ausgelöst (am Menü: kein
  Schlüssel erzeugt, iCloud nicht geöffnet). Jedes Foto vor dem Einbau ansehen: kein Schlüssel, kein Name, keine
  Adresse. Die Knopfnamen in den deutschen Sätzen stimmen mit den Fotos überein.

### R12 · Ein Fenster öffnet sich echt; was wegführt, veröffentlicht oder plant, zählt nur

- **Wunsch** (01.01.2027, im Auswahl-Dialog zu den Ablaufplänen 3 und 4): zu den Knöpfen, die ein Fenster öffnen
  (am Rezept Einkaufsliste, Kochtagebuch, Bewerten, am Menü die Einkaufsliste): „Fenster öffnet sich echt“. Zum
  Schloss („Rezept veröffentlichen“): „Eigene Folge, Tipp zählt nur“. Zum letzten Schritt am Menü („Ablauf planen“):
  „Tipp zählt nur“. In den beiden anderen Fällen war der echte Tipp vorgeschlagen (die Rückfrage der App, der Beginn
  der Planung). Mit den Plänen freigegeben („Ja, so bauen“): Auch an Teilen, am runden Knopf (Bearbeiten oder eigene
  Version) und an „Uhrzeiten festlegen“ zählt der Tipp nur.
  Bekräftigt am selben Tag für die runden Knöpfe „Rezept erstellen“ und „Menü erstellen“ (Kochbuch und Festtafel):
  „Der Schritt soll genauso aufgebaut sein, wie der Erklärungsschritt für Rezept bearbeiten in der
  Rezeptdetailansicht“ (ganzer Wortlaut bei R3). Kurz darauf „ebenfalls“ für das Plus an „Meine Kochideen“ (Küche).
  Geändert am 01.01.2027, nach seinem ersten Durchgang am iPhone, mit je einem Bildschirmfoto: zum Schritt, der
  das Fenster der Einkaufsliste schließt: „Zeige hier den Einkaufslistenmodal an und die Erklärung darüber oder
  darunter und nicht unscharf“; zum Kochtagebuch: „Zeige hier das Kochtagebuchmodal und darüber oder darunter die
  Erklärung“; zum Fenster der Bewertung: „Gleiches gilt hier“. Bis dahin war in diesem Schritt nur das Kreuz
  hervorgehoben, das Fenster selbst abgedunkelt und unscharf, und die Karte mit dem Satz lag mitten darauf.
  Entschieden am 01.01.2027 im Auswahl-Dialog, nach dem Umbau: zur niedrigeren Karte („Überspringen“ oben rechts
  neben „Schritt x von y“): „So lassen“. Zur Frage, ob Kochtagebuch und „Rezept bewerten“ auch ohne Einführung
  höchstens 90 % des Bildschirms hoch sein sollen: „Nur in der Einführung“ (vorgeschlagen war „So lassen“).
  Am 01.01.2027 zum Kochatelier, während die Kacheln von „Chefkoch & mehr“ entstanden: „Im Atelier sollen die Swipes
  das Ergebnis nicht speichern. Es soll 3 Swipes geben, je 1 in jede Richtung und besser erklärt werden, was das
  Ergebnis bedeutet.“ Bis dahin war der eine Wisch der Einführung eine echte Stimme.
  Ablaufplan 9 dazu hat er am selben Tag im Auswahl-Dialog freigegeben: „Vor dem Wisch, so bauen“ (jeder der drei
  Schritte sagt in seinem Satz, wohin man wischt und was das bedeutet); zur Karte nach dem Übungs-Wisch: „Dieselbe
  Karte kommt zurück“. Zur Frage, ob auch im Kochbuch der Schritt „Liste wählen“ in der Einführung nichts speichern
  soll: „Auch nicht speichern“ (vorgeschlagen war „So lassen“).
  Ablaufplan 10 dazu hat er am 01.01.2027 im Auswahl-Dialog freigegeben: zum Kochbuch „Auswahl öffnet, nichts
  gespeichert“ (nicht gewählt: „Tipp zählt nur“); zur Frage, ob auch der Schritt „Favorit“ an der Rezeptansicht
  nichts mehr speichern soll: „Tipp zählt nur“ (nicht gewählt: „So lassen“). Den Favoriten hatte er am selben Tag
  mit Ablaufplan 3 als echten Tipp freigegeben; das gilt seither nicht mehr.
  Zum Rezeptformular (02.01.2027, im Auswahl-Dialog zu Ablaufplan 16), auf die Frage, wie die Einführung das „#“ in
  einer Zutat zeigen soll: „Übung mit echter Suche“. Die Antwort war so beschrieben: „Der Tipp öffnet die echte
  Rezeptsuche, man wählt ein Rezept, danach ist es wieder weg. Ein Schritt mehr. Am iPhone geht dabei voraussichtlich
  die Tastatur auf und verdeckt einen Teil der Suche, das kann ich hier nicht prüfen.“ Nicht gewählt: „Beispiel in der
  Zeile“ (Claudes Empfehlung).
- **Heißt**:
  - Öffnet ein Knopf ein Fenster der App, öffnet es sich in der Einführung wirklich. Der nächste Schritt zeigt das
    Fenster: Es steht hell und scharf im Rahmen, und der Satz steht darüber oder darunter, nicht darauf. Antippen
    lässt sich im Fenster nur das Kreuz, das es schließt; gespeichert wird dort nichts.
  - Was die Einführung dafür am Fenster ändert (es rückt nach oben, es wird niedriger), gilt nur, solange sie das
    Fenster zeigt. Ohne Einführung bleibt jedes Fenster, wie die App es sonst zeigt.
  - Die Karte mit dem Satz hat eine Kopfzeile: links „Schritt x von y“, rechts „Überspringen“.
  - Am Schloss, an „Ablauf planen“, an „Uhrzeiten festlegen“, an Teilen und am runden Knopf zählt der Tipp nur: Er
    kommt bei der Seite nicht an, es öffnet sich nichts, und der Satz erklärt den Knopf. Seit dem 01.01.2027 auch am
    Favoriten der Rezeptansicht: Der Stern leuchtet in der Einführung nicht auf, am Konto steht kein Favorit.
  - Im Kochatelier ist der Wisch in der Einführung eine Übung: drei Schritte, je Richtung einer, und jeder Satz
    sagt vor dem Wisch, was die Richtung bedeutet. Die Karte fliegt hinaus wie immer, dann liegt dieselbe Karte
    wieder oben. Gespeichert wird nichts, und der erste Satz sagt das („Zum Üben, gespeichert wird nichts.“).
  - Im Kochbuch ist die Wahl der Liste in der Einführung eine Übung: Der Tipp auf das Symbol öffnet die Auswahl des
    Handys mit den eigenen Listen wie immer, das Mitglied wählt eine, und das Rezept liegt danach in keiner Liste.
    Der Satz sagt das („Zum Üben, gespeichert wird nichts: So legst du später ein Rezept hinein.“).
  - In der Einkaufsliste ist der Haken in der Einführung eine Übung (seine Antwort vom 02.01.2027: „Übung, nichts
    gespeichert“): Die Zeile ist durchgestrichen und zählt unten mit, am Konto wird nichts gemerkt, und nach der
    Einführung ist der Haken wieder weg; frühere eigene Haken bleiben. Der Satz sagt das („Es ist eine Übung: Nach
    der Einführung ist der Haken wieder weg.“). „Bring!“ zählt nur (seine Antwort vom selben Tag).
  - Auch die Auswahl „Erzähl, wie war es?“ an einer Kachel des Tagesmenüs ist in der Einführung eine Übung (seine
    Antwort vom 02.01.2027: „Übung, nichts gespeichert“): Die Auswahl des Handys öffnet sich, die Antwort wird nicht
    gespeichert, die Kachel bleibt.
  - Im Rezeptformular ist das „#“ in einer Zutat eine Übung (seine Antwort vom 02.01.2027): Der Tipp auf die
    Beispielzeile mit „250 ml #“ öffnet die Rezeptsuche der App, das Mitglied wählt ein Rezept, es steht kurz als
    Zutat da und ist danach wieder weg. Ins Rezept und in die gemerkten Eingaben kommt davon nichts.
  - Spielt eine ganze Einführung in einem Fenster (die der Einkaufsliste), steht in jedem ihrer Schritte das ganze
    Fenster hell und scharf im Rahmen, der Satz darunter, und ein Ring liegt um die Stelle zum Tippen (eine Zeile,
    der Kopf eines Abschnitts, ein Knopf). So hatte Claude es gebaut, obwohl Ablaufplan 14 „im Rahmen“ nur die
    Stelle nannte; er hat es am 02.01.2027 im Auswahl-Dialog bestätigt: „So lassen“ (nicht gewählt: „Nur die Stelle
    hell“).
  - Geändert am 02.01.2027 (R16): Der Hinweis auf eine Übung heißt in allen vier Übungen „Jetzt nur zum Üben.“ und
    steht einmal je Übung. Die Sätze, die die Punkte oben zitieren, sind die Fassungen bis dahin.
- **Deutung**:
  - Zum Fenster (01.01.2027): Gesagt hat er es zu drei Fenstern der Rezeptansicht. Gelesen ist es für jedes Fenster,
    das eine Einführung öffnet, also auch für die Einkaufsliste am Menü.
  - Das Kreuz trägt im scharfen Fenster einen eigenen Ring: Der Rahmen zeigt, worum es geht, der Ring, wo der Tipp
    hingehört. Den Ring hat er nicht verlangt; ohne ihn müsste man das Kreuz im Fenster suchen.
  - „Darüber oder darunter“: Die Karte mit dem Satz steht immer unter dem Fenster, 16 px unter seinem Rahmen. Dafür
    macht das Fenster ihr Platz: Es rückt nach oben und wird, wenn es sein muss, niedriger; Überschrift, Kreuz und
    Knöpfe bleiben stehen, von einer langen Liste ist dann nur der Anfang zu sehen (rollen lässt sie sich in der
    Einführung nicht: Antippen lässt sich nur das Kreuz). Es steht schon so da, wenn der Schritt erscheint (es
    nimmt den Platz ein, während es aufgeht). „Darüber“ kommt so nicht vor. Das hat Claude gewählt: Er hat „darüber
    oder darunter“ gesagt, nicht, was geschieht, wenn neben dem Fenster kein Platz ist.
  - Nur wo das nicht geht, steht die Karte am Rand des Bildschirms, der dem Kreuz gegenüberliegt, und überdeckt
    vom Fenster den untersten Streifen, nie das Kreuz: auf einem Bildschirm, der so niedrig ist, dass dem Fenster
    weniger als 256 px blieben (ein Handy im Querformat), und bei einem Fenster, das nicht in der gemeinsamen
    Hülle der App-Fenster steht (`DialogHuelle`). Auch auf dem niedrigen Bildschirm bleibt das Fenster in der
    Einführung im Bild, sonst wäre sein Kreuz nicht zu erreichen.
  - Das Kochtagebuch und das Fenster der Bewertung wachsen mit ihren Einträgen über den Bildschirm hinaus (mit
    fünf Kochtagen liegt am kleinen Handy das Kreuz außerhalb des Bildes, auch ohne Einführung). Claude hatte
    deshalb beide für die ganze App auf 90 % des Bildschirms begrenzt und ihn danach gefragt. Gewählt hat er
    „Nur in der Einführung“ (01.01.2027): Begrenzt sind die beiden Fenster seither nur, solange die Einführung sie
    zeigt. Ohne Einführung sind sie unverändert; der Fehler bleibt und steht im Tech-Check (M32, offen).
  - Daraus gelesen für alle Einführungen: Eine Einführung ändert die App außerhalb der Einführung nicht. Fällt beim
    Bauen ein Fehler der App auf, bekommt er ihn als Vorschlag (Tech-Check), mitbehoben wird er nicht. Gesagt hat
    er es nur zu diesen beiden Fenstern.
  - Damit dem Fenster mehr Platz bleibt, ist die Karte aller Schritte niedriger geworden: „Überspringen“ steht jetzt
    oben rechts neben „Schritt x von y“ statt in einer eigenen Zeile darunter. Das hatte Claude so gewählt, es
    ändert die Karte in jeder Einführung; er hat es am 01.01.2027 im Auswahl-Dialog bestätigt („So lassen“).
  - Gewählt hat er Knopf für Knopf. Gelesen ist es als Regel für jeden weiteren: Der Tipp zählt nur, wo der echte
    etwas veröffentlichte, einen Vorgang begänne (planen, ein Formular), etwas aus der App herausgäbe (Teilen) oder
    mitten in der Einführung von der Seite wegführte. Ob er es so allgemein meint, hat er nicht gesagt.
  - Zum Kochatelier (01.01.2027): gelesen als Wunsch an die Einführung des Ateliers, nicht an das Atelier selbst.
    Außerhalb der Einführung speichert jeder Wisch wie bisher. In der Einführung ist der Wisch eine Übung: Die Karte
    bewegt sich wie immer, gespeichert wird nichts (keine Stimme, nichts in „Meine Auswahl“, kein Kandidat, nichts für
    die anderen Mitglieder der Liste). Drei Schritte, je Richtung einer, und jeder Satz sagt, was diese Richtung
    bedeutet. Wie genau, steht im Ablaufplan 9 (Tracker), den er am 01.01.2027 freigegeben hat; gebaut am selben
    Tag.
  - Von Claude beim Bauen gewählt, von ihm nicht bestätigt: Es zählt nur die Richtung, die der Schritt verlangt;
    nach einem Wisch in eine andere kommt die Karte zurück, und der Schritt bleibt stehen. Die zurückkehrende Karte
    blendet kurz ein (0,25 s), damit man sieht, dass sie wieder da ist. Ob ein Wisch eine Übung ist, steht fest,
    sobald der Finger aufsetzt: Wer mitten im Wisch „Überspringen“ antippt, stimmt mit diesem Wisch nicht ab.
  - Zum Kochbuch (01.01.2027): Auch dort soll die Einführung nichts speichern; die Wahl der Liste legte das Rezept
    bis dahin wirklich hinein. Nach Ablaufplan 10 (Tracker) ist der Schritt eine Übung: Die Auswahl des Handys
    öffnet sich wie immer, das Mitglied wählt eine Liste, das Rezept landet in keiner. Gebaut am selben Tag.
  - Zum Favoriten (01.01.2027): Der Tipp zählt nur, wie an den Nachbarknöpfen; der Stern leuchtet in der Einführung
    nicht auf. Gebaut am selben Tag. Von Claude dabei beibehalten, von ihm nicht eigens bestätigt: Wer das Rezept
    schon als Favorit hat, bekommt den Schritt weiterhin nicht (so stand es im freigegebenen Ablaufplan 3; neu ist
    nur der Grund: Er kennt den Knopf).
  - Daraus gelesen, von ihm nicht so allgemein gesagt: Eine Einführung hinterlässt am Konto und an geteilten Daten
    nichts, was das Mitglied nicht wollte (eine Stimme, ein Rezept in einer Liste, ein Favorit). Gesagt hat er es
    zu diesen drei Stellen, jedes Mal gefragt. Eine weitere Stelle, an der ein Handgriff einer Einführung am Konto
    etwas hinterlässt, hat Claude nicht gefunden (nicht bis ins Letzte nachgeprüft); was ein Knopf nebenbei
    schreibt, ist nicht gemeint (die Einkaufsliste und ihre Umrechnungen, Tech-Check A25).
  - Echt bleibt, was nur die Ansicht ändert und sich mit einem Tipp zurücknehmen lässt (Portionen, sortieren,
    filtern), und der letzte Handgriff einer Folge, der woandershin führt (der Kochmodus am Ende der ersten Folge
    des Rezepts). Das stand so in den freigegebenen Plänen; der Favorit gehörte bis zum 01.01.2027 dazu.
  - Geändert am 02.01.2027 (R16): Der Satz eines Schritts, dessen Tipp nur zählt, sagt, wozu der Knopf da ist, und
    hat keine Schlussformel; im letzten Schritt einer Folge endet er mit „Viel Spaß!“. Bis dahin endete er mit
    „Tippe darauf, und es geht weiter.“, im letzten Schritt mit „Tippe darauf, und die Einführung ist zu Ende.“
    Das war Claudes Wortlaut, er hatte ihn nie eigens abgenommen.
  - Ist ein solcher Schritt je nach Rolle oder Rezept einmal der letzte und einmal nicht, hat er für beide Fälle
    einen Satz. So an der Rezeptansicht „Teilen“: Wer keinen runden Knopf hat, liest dort den Satz mit „Viel Spaß!“
    am Ende (bis zum 02.01.2027: „… und die Einführung ist zu Ende.“). Diesen vierzehnten Satz hat Claude beim Bauen
    ergänzt (01.01.2027); er hat ihn am selben Tag im Auswahl-Dialog bestätigt („Alle vier so lassen“, Tracker,
    „Ablaufplan 3“, „Anders als im Plan“).
  - „Genauso aufgebaut“ ist gelesen als: derselbe Rahmen um den runden Knopf, ein Satz, der sagt, wozu er da ist,
    und ein Tipp, der nur zählt. Anders ist nur das Satzende: Im Kochbuch und auf der Festtafel ist der Knopf nicht
    der letzte Schritt, der Satz endet deshalb ohne „Viel Spaß!“ (bis zum 02.01.2027 mit „… und es geht weiter.“).
    Die Stelle in der Folge hat er im Auswahl-Dialog gewählt (R3). Auf der leeren Festtafel gibt es nur diesen einen Schritt, und dort öffnet der Tipp
    das Formular weiterhin wirklich: Er ist der letzte Handgriff und führt zum ersten Menü.
  - Legt ein Knopf gleich in einer bestimmten Liste an, nennt der Satz die Liste, in der das Rezept wirklich landet,
    nicht die Überschrift daneben: am Plus von „Meine Kochideen“ die Inspirationssammlung. Das hat er so gewählt
    (01.01.2027). Geändert am 02.01.2027: Den Satz am Plus hat er selbst neu geschrieben, ohne die
    Inspirationssammlung zu nennen („Hier legst du Rezepte an, die du dir für später merken möchtest.“, R16). Sein
    neuerer Wortlaut gilt; für einen weiteren Knopf dieser Art steht die Frage im Ablaufplan.
  - Wo er vom Vorschlag abwich, musste der Satz mit: Die Sätze am Schloss und an „Ablauf planen“ hat Claude an
    seine Wahl angepasst (Tracker, Ablaufpläne 3 und 4); abgenommen hat er sie in dieser Fassung nicht.
- **Umgesetzt**: Schritt mit `ohneWirkung` und Schritt mit `fenster` in `src/components/einfuehrung/SeitenEinfuehrung.js`.
  Die Rezeptansicht nutzt beides seit dem 01.01.2027 (`src/components/einfuehrung/rezeptansicht.js`: `oeffnet`,
  `schliesst`, `zaehltNur`), Küche, Kochbuch und Festtafel `ohneWirkung` am Knopf zum Anlegen (`kueche.js`,
  `kochbuch.js`, `festtafel.js`), die Menüansicht beides (`menueansicht.js`), „Chefkoch & mehr“ `ohneWirkung` an den
  Kacheln „Meine Küchenstars“, „Meine Mise en Place“ und „Mein Netzwerk“ (`chefkoch.js`: `zeigtKachel`). Welche Folge
  was nutzt, steht im Tracker bei den Ablaufplänen 3 bis 8. Seit dem 01.01.2027 zählt auch der Tipp am Favoriten nur
  (`rezeptansicht.js`: `zaehltNur('rezeptFavorit', …)`, Ablaufplan 10).
  Das Fenster als Stelle: Den Schritt, der ein Fenster zeigt und schließt, baut jede Einführung mit
  `schliesstFenster` (`src/components/einfuehrung/fenster.js`), so die Rezeptansicht und die Menüansicht. Die Stelle
  ist die Karte des Fensters, bedienbar ist nur das Kreuz (`bedienbar`), und es trägt den Ring (`ring`). Ein weiteres
  Fenster nicht von Hand nachbauen: Die Menüansicht entstand neben der Korrektur noch in der früheren Form (nur das
  Kreuz im Rahmen, das Fenster unscharf) und ist am 01.01.2027 umgestellt.
  Den Platz für die Karte nimmt `macheKartePlatz` in `SeitenEinfuehrung.js` (schon beim Aufgehen: `schaueVoraus`); es
  setzt am Grund des Fensters `data-einfuehrung-platz`, den Rest macht `SeitenEinfuehrung.css`. Wo die Karte steht,
  entscheidet `verfolge` (`data-lage`). Dass die Mitte von Kochtagebuch und Bewertung dann nachgibt, statt die Knöpfe
  aus dem Fenster zu schieben, steht in `src/components/CookDateModal.css` und `RatingModal.css`, dort nur unter
  `[data-einfuehrung-platz]`: Ohne das Attribut gilt nichts davon.
  Die Übung (seit dem 01.01.2027, Kochatelier): Ein Schritt mit `uebung` lässt die Einführung an seiner Stelle
  `data-einfuehrung-uebung` setzen, nur solange er dran ist und die Einführung nicht hinter einem Fenster
  zurücktritt. Die Seite fragt beim Beginn des Handgriffs, ob er eine Übung ist (`istUebung`), speichert dann nicht
  und meldet, was geübt wurde (`meldeUebung`); der Schritt wartet auf diese Meldung (`ereignis: GEUEBT`, `trifft`).
  Beides steht in `src/components/einfuehrung/uebung.js`, die Seite im Atelier ist
  `src/components/kochatelier/Stapel.js`, die Schritte `atelier.js` (`uebt`). Ein weiterer Handgriff, der in einer
  Einführung nichts speichern soll, nutzt dasselbe; die Seite entscheidet, was „nicht speichern“ für sie heißt, die
  Einführung kennt weiter keine Daten.
  Die zweite Übung ist die Wahl der Liste im Kochbuch (Ablaufplan 10): Schritt `kochbuchListe` in `kochbuch.js`, die
  Seite ist die Kachel (`src/components/RecipeCard.js`, `handleNativeSelectChange`). Der Schritt wartet auf die
  Meldung der Kachel (`GEUEBT`), nicht auf die Wahl selbst (`change`): Sonst ginge er auch dann weiter, wenn die
  Kachel gespeichert hätte, und die Übung wäre schon beendet, wenn die Kachel danach fragt.
  Die dritte Übung läuft über mehrere Schritte (seit dem 02.01.2027, Ablaufplan 13, Teil 2: im Kochmodus ein zweites
  Rezept dazunehmen und zurückwechseln). Das Zeichen an der Stelle reicht dafür nicht, es gilt nur, solange ein
  Schritt seine Stelle zeigt. Die Schritte nennen stattdessen denselben Namen (`uebungslauf`); solange einer von ihnen
  dran ist, läuft die Übung, und sie endet mit der Einführung, auch nach „Überspringen“
  (`src/components/einfuehrung/uebungslauf.js`). Die Seite fragt danach (`useUebungslauf`) und räumt am Ende auf: Die
  Rezeptansicht schaltet den Übungszustand der Kochsitzung ein und aus
  (`src/components/rezeptansicht/useKochuebung.js`, `beginneUebung` und `beendeUebung` in
  `src/contexts/CookingSessionContext.js`). Solange er läuft, schreibt die Kochsitzung nichts auf das Gerät und
  nichts ans Konto, nimmt nichts von anderen Geräten an, zählt keinen Aufruf des dazugenommenen Rezepts und meldet
  nicht „läuft im Hintergrund“; danach steht sie wie bei Beginn, und das eigene Rezept steht wieder vorn, an seinem
  Schritt. Was eine Seite in einer Übung über mehrere Schritte verändert, muss sie am Ende selbst zurücknehmen
  können: Die Einführung kennt weiter keine Daten.
  Die vierte Übung ist der Haken der Einkaufsliste (Ablaufplan 14), ebenfalls über die ganze Einführung
  (`uebungslauf: 'einkaufsliste'`), damit der Haken bis zum Ende zu sehen ist: `src/hooks/useGemerkteListe.js`
  führt die Haken solange nur im Fenster und schreibt nichts (Option `uebung`); endet die Übung, gilt wieder, was am
  Konto gemerkt ist. Solange sie läuft, lässt sich keine Zeile bearbeiten (`ShoppingListModal.js`).
- **Prüfen**: In der laufenden App am Handy. Nach einem Tipp, der nur zählt, ist nichts geschehen: kein Fenster,
  kein Formular, kein Link, nichts veröffentlicht, kein Plan am Menü. Ein Fenster öffnet sich, im Fenster lässt sich
  nur das Kreuz antippen, und nach dem Schließen ist nichts gespeichert (kein Kochdatum, keine Bewertung, keine
  Liste). Was ein Knopf schon beim Öffnen tut, tut er auch in der Einführung: Die Einkaufsliste trägt Umrechnungen,
  die ihr fehlen, in die Tabelle der Einstellungen ein.
  Nach einer Übung ist nichts gespeichert, und das prüft man an den Daten, nicht am Bild: Im Atelier gibt es nach
  den drei Wischen keine Stimme des Kontos (`recipeSwipeFlags`), „Meine Auswahl“ ist leer, und dieselbe Karte liegt
  oben. Ein Wisch in die falsche Richtung und ein zu kurzer lassen den Schritt stehen. Nach dem Ende der Einführung
  und nach „Überspringen“ mitten in der Übung speichert derselbe Wisch wieder, und die nächste Karte rückt nach.
  Im Kochbuch liegt nach der Wahl in jeder eigenen Liste, was vorher darin lag (`recipeIds` der Listen); am
  Favoriten steht am Konto kein Favorit (`favoriteRecipes`), und der Stern zeigt weiter „kein Favorit“. Nach der
  Einführung legt dieselbe Wahl das Rezept in die Liste, und der Stern merkt es. Die Sichtprüfung räumt dafür nicht
  mehr auf, sie vergleicht: Hat eine Einführung Liste oder Favoriten geändert, scheitert ihr Bildschirm
  (`bleibtUnberuehrt` in `scripts/screenshots/capture.js`).
  Nach der Übung im Kochmodus führt die Kochsitzung am Konto (`cookingSessions/<uid>`) und auf dem Gerät
  (`cookingSession_<uid>` im Speicher des Browsers) kein zweites Rezept, für das Übungs-Rezept ist kein Aufruf
  gezählt (`recipeCalls`), und es kocht wieder nur das erste Rezept, am selben Schritt: nach dem letzten Tipp und
  nach „Überspringen“ in jedem der drei Schritte. Danach speichert dasselbe Dazunehmen wieder. Der Bildschirm
  `kochmodus-mehrere-einfuehrung-…` der Sichtprüfung scheitert, wenn am Konto ein Rezept der Übung steht.
  Am Bild (Bildschirme `…-einkauf-zu` der Rezeptansicht und der Menüansicht, `…-kochtagebuch-zu`, `…-bewerten-zu` der
  Sichtprüfung, hell und dunkel): Das Fenster steht ganz im Bild, hell und scharf, der Ring liegt um das Kreuz, und
  die Karte mit dem Satz steht darunter, nicht darauf. Die Testdaten der Sichtprüfung haben je einen Eintrag; den schweren Fall zeigt nur eine
  Probe an der laufenden App: ein Rezept mit fünf Kochtagen und vier Bewertungen, auch am kleinsten Handy
  (320 × 568). Dort außerdem: Solange das Fenster hervorgehoben ist, bewegt es sich nicht; beim Schließen springt
  es nicht; nach „Überspringen“ steht ein offenes Fenster wieder so da wie ohne Einführung; und ohne Einführung
  sind beide Fenster so hoch und stehen so wie vor der Korrektur (sie wachsen mit ihren Einträgen).

### R13 · Eine Stelle steht mittig im Bild, bevor ihr Schritt erscheint

- **Wunsch** (01.01.2027, nach seinem ersten Durchgang am iPhone, mit einem Bildschirmfoto des Schritts „Portionen“
  der Rezeptansicht: Die Zeile „Zutaten für …“ stand am unteren Rand des Bildschirms, der Rahmen war unten
  abgeschnitten, und der runde Knopf zum Bearbeiten lag auf dem Plus): „Dieser Schritt sollte erst gezeigt werden,
  wenn der Regler sich zentraler auf dem Display befindet“
- **Heißt**: Steht die Stelle eines Schritts am Rand des Bildschirms, rollt die Einführung die Seite zuerst so, dass
  die Stelle mittig steht. Rahmen und Satz erscheinen erst, wenn die Seite wieder ruht.
- **Deutung**:
  - Gesagt hat er es zu einem Schritt. Gelesen ist es als Regel für jede Stelle jeder Einführung, die mit der Seite
    rollt.
  - „Erst gezeigt werden, wenn“: Die Einführung rollt selbst dorthin. Darauf, dass der Anwender rollt, wartet sie
    nicht; das kann er während der Einführung gar nicht. Solange die Seite rollt, ist alles abgedunkelt und nichts
    hervorgehoben, auch kein Umriss der Stelle, und antippen lässt sich nur „Überspringen“. Wer am Handy „Bewegung
    reduzieren“ eingestellt hat, bekommt statt des Rollens einen Sprung.
  - „Zentraler“: Gemessen wird der Rahmen, also die Stelle samt dem, was er dazunimmt (an den Portionen die ersten
    vier Zutaten). Mittig genug ist das mittlere Feld des Bildschirms: zwischen den Leisten der App, ohne je ein
    Fünftel oben und unten. Liegt der Rahmen darin, bleibt die Seite stehen; sonst rollt sie ihn in die Mitte. Ist
    er höher als das mittlere Feld, muss er nur ganz zu sehen sein. Das Maß hat Claude gewählt.
  - Zu den Leisten zählt am Rezept der klebende Titel, auch solange er noch ausgeblendet ist: Er erscheint, sobald
    die Seite rollt. Und das Feld endet 8 px über den runden Knöpfen, die fest über der Seite stehen (Bearbeiten,
    Löschen am Rezept), soweit sie dem Rahmen im Weg stehen. Sein Foto zeigte genau das: Der runde Knopf lag auf
    dem Plus.
  - Was nicht mit der Seite rollt (die Leisten, die runden Knöpfe, ein Fenster), bleibt, wo es ist. Am Anfang und
    am Ende einer Seite rollt sie nur so weit, wie sie kann: Eine Stelle ganz oben auf der Seite steht weiter oben.
    Kann die Seite nicht weiter rollen und stünde ein runder Knopf auf dem, was der Rahmen dazunimmt, endet der
    Rahmen über dem Knopf.
  - Für eine Liste, die über der Seite liegt und selbst scrollt (das aufgeklappte Menü), gilt dasselbe im Kleinen:
    Sie scrollt nur, bis ihr Eintrag samt Rahmen ganz in ihr zu sehen ist, nicht bis in die Mitte. Scrollt sie,
    erscheint der Schritt, wenn sie ruht; kann sie nicht weiter, steht er sofort da.
- **Umgesetzt**: `holeInsBild`, `untereKante`, `festeKnoepfe` und das Warten auf die Ruhe (`ruht`) in
  `src/components/einfuehrung/SeitenEinfuehrung.js`.
- **Prüfen**: Am Bild: Im Schritt „Portionen“ stehen die Zeile „Zutaten für …“ und die Zutaten darunter in der
  Mitte des Bildschirms, der Rahmen ist an allen vier Seiten zu sehen, und kein runder Knopf liegt darauf (Bildschirm
  `rezeptansicht-einfuehrung-portionen` der Sichtprüfung). Seinen Fall, die Zeile beim Öffnen genau am unteren
  Rand, zeigt nur eine Probe an der laufenden App mit einem Rezept, dessen Titel drei Zeilen braucht; dort auch am
  kleinsten Handy (320 × 568) prüfen. In der laufenden App: Rahmen und Satz erscheinen erst, wenn die Seite steht.
  Jede andere Einführung ansehen: Ihre Stellen dürfen nicht unnötig rollen.

### R14 · Fehlt eine Stelle beim ersten Besuch, baut die Einführung sie nach, eine leere bekommt ein Beispiel; nichts davon bleibt

- **Wunsch** (01.01.2027, im Auswahl-Dialog zu Ablaufplan 11, als eigene Antwort auf die Frage, wie die Einführung
  des Kochateliers den Knopf „Zum Tagesmenü“ erklären soll, der erst mit einem gemeinsamen Kandidaten dasteht): „Baue
  für die Folge einen 100% identischen FAB Button nach, der aber nichts öffnen“
  Nach dem Bau (02.01.2027, im Auswahl-Dialog, zur Frage, was in einer Liste gelten soll, die ein Mitglied allein
  nutzt und in der es den Knopf nie gibt): „Satz nennt gemeinsame Liste“. Nicht gewählt: „Nur in gemeinsamen
  Listen“, „So lassen“.
  Zum Rezeptformular (02.01.2027, im Auswahl-Dialog zu seinen Stellen), auf die Frage, wie die Einführung den Swipe
  zum Löschen an der leeren Zeile „Zutat 1“ zeigen soll: „Mit einer Beispielzeile“. Die Antwort war so beschrieben:
  „Für den Schritt steht „200 g Mehl“ in der Zeile und verschwindet danach wieder. Anschaulicher, aber mehr Umbau:
  Auch beim Überspringen darf nichts davon im Rezept bleiben.“ Nicht gewählt: „An der leeren Zeile“ (Claudes
  Empfehlung), „Tipp zählt nur“.
- **Heißt**: Die Einführung des Kochateliers zeigt den runden Knopf „Zum Tagesmenü“ auch dann, wenn die Seite ihn
  noch nicht hat: genau so, wie er später dasteht, an seinem Platz unten rechts. Ein Tipp darauf öffnet nichts, die
  Einführung geht weiter.
  Ist die Stelle da, aber leer (die erste Zeile eines neuen Rezepts), darf für ihren Schritt ein Beispiel darin
  stehen. Danach ist es wieder weg, auch nach „Überspringen“, und im gespeicherten Rezept steht nichts davon.
- **Deutung**:
  - „Für die Folge“: gelesen als die bestehende Einführung des Kochateliers, ein Schritt gleich nach dem Wisch nach
    oben. Der Nachbau nimmt den Grund für eine eigene Folge weg (der Knopf fehlte beim ersten Besuch), und sein
    erster Satz dazu war: „Es fehlt noch der FAB Button“. Die andere Lesart: eine eigene kurze Folge mit dem
    Nachbau, die nach der Einführung der Seite beginnt.
  - „Nichts öffnen“: Der Tipp zählt nur (R12). Der zweite Schritt des Plans („Zurück zum Swipestapel“) entfällt
    damit, es gibt nichts zu schließen.
  - „100% identisch“: Es ist derselbe Knopf der Seite mit demselben Symbol an derselben Stelle, kein gezeichnetes
    Abbild in der Einführung. Die Seite zeigt ihn, solange sein Schritt läuft, und nur dann. Rückt deshalb ein
    anderer Knopf (bei „Meine Auswahl“ ist es so), rückt er für diesen Schritt genau wie später im Betrieb.
  - Wer den Knopf schon hat, weil es Kandidaten gibt, sieht im Schritt den echten. Auch dessen Tipp zählt in der
    Einführung nur: Alle sehen denselben Schritt.
  - Nach dem Schritt ist der Nachbau wieder weg. Der Satz sagt deshalb, wann es den Knopf gibt; sonst suchte ihn
    ein neues Mitglied nach der Einführung vergeblich.
  - Der Schritt kommt in jeder Liste, auch in einer, die ein Mitglied allein nutzt. Dort gibt es den Knopf nie
    (gemeinsame Kandidaten setzen ein zweites Mitglied voraus). Der Satz nennt deshalb die gemeinsame Liste, so
    stimmt er für alle (seine Antwort vom 02.01.2027; im Satz heißt sie seit R16 „gemeinsame Sammlung“). Gelesen für jede nachgebaute Stelle: Ihr Satz nennt die
    Bedingung so, dass er auch für den stimmt, der die Stelle nie bekommt.
  - Gesagt hat er es zu diesem einen Knopf. Gelesen ist es als Weg für jede Stelle, die ein neues Mitglied beim
    ersten Besuch noch nicht hat und die sich nachbauen lässt, ohne Daten zu erfinden (ein Knopf, kein Inhalt).
    Geändert am 02.01.2027: Auch ein erfundener Inhalt ist erlaubt, wenn er nur für den Schritt dasteht (die
    Beispielzeile). Gesagt hat er es zu dieser einen Zeile.
  - Zum Beispiel: Die Seite zeichnet es nur, in ihre Daten kommt es nicht. Es erst hineinzuschreiben und danach zu
    löschen, hinterließe Spuren: Das Formular merkt sich Eingaben auch ohne Speichern. Gezeigt wird es nur in einer
    leeren Zeile, nie an Stelle dessen, was das Mitglied selbst geschrieben hat.
    Bis dahin lief jede Einführung nur über Stellen, die wirklich dastehen (R5); Bildschirmfotos gab es nur für
    das, was außerhalb der App folgt (R11). Ob eine weitere Stelle so gezeigt wird, steht in ihrem Ablaufplan.
- **Umgesetzt**: `src/components/einfuehrung/nachbau.js` (welche Stelle eine Einführung gerade zeigt; die Seite
  fragt mit `useNachbau`), das Schritt-Feld `nachbau` in `SeitenEinfuehrung.js` (die Stelle steht, solange ihr
  Schritt dran ist; mit dem nächsten Schritt, mit „Überspringen“ und am Ende ist sie weg), der Schritt
  `atelierTagesmenue` in `atelier.js`, der Knopf in `src/components/Tagesmenu.js` (nur über dem Stapel; ohne
  Kandidaten ohne Wirkung). Stand und Prüfung: Tracker, „Ablaufplan 11“ („Gebaut“). Die Beispielzeile ist noch nicht
  gebaut: Tracker, „Ablaufplan 16“.
- **Prüfen**: In der laufenden App mit einem Konto ohne Kandidaten: Im Schritt steht der Knopf unten rechts, mit
  dem Symbol aus „Bilder & Icons“, so groß und an derselben Stelle wie der echte in einer Liste mit Kandidaten.
  Der Tipp öffnet das Tagesmenü nicht, der Stapel bleibt stehen. Vor dem Schritt und nach ihm gibt es den Knopf
  nicht, auch nicht nach „Überspringen“. Mit einem Konto mit Kandidaten: Der echte Knopf ist hervorgehoben, sein
  Tipp öffnet in der Einführung nichts und danach wie immer.
  Ein Beispiel in einer leeren Zeile: Nach seinem Schritt, nach dem letzten und nach „Überspringen“ ist die Zeile
  leer wie zuvor. Das Formular gilt als unverändert („Abbrechen“ meldet nicht „Eingaben verworfen“), und ein danach
  gespeichertes Rezept enthält das Beispiel nicht.

### R15 · Die Einführung stimmt auch für ein neues Mitglied: leere Ansicht, einmalige Abfrage

- **Wunsch** (02.01.2027, im Auswahl-Dialog, nachdem Claude zwei Stellen mit einem neuen Konto an der App angesehen
  hatte):
  - Zur Festtafel, wo ein Mitglied ohne Favoriten nach dem ersten Tipp vor einer leeren Seite steht: „Eigener Satz
    ohne Favorit“. Nicht gewählt: „Tipp zählt nur“, „So lassen“.
  - Zum Schritt „Einkaufsliste“ der Rezeptansicht, wo ein neues Mitglied im Fenster die Abfrage „Was hast du immer
    da?“ sieht: „Abfrage im Schritt weglassen“. Nicht gewählt: „Satz nennt die Abfrage“, „So lassen“.
- **Heißt**:
  - Festtafel: Wer keinen Favoriten hat, liest im zweiten Schritt einen eigenen Satz, der die leere Seite erklärt
    und sagt, wo ein Favorit entsteht. Schritte und Tipps bleiben; wer einen Favoriten hat, liest den Satz wie
    bisher.
  - Einkaufsliste: Solange die Einführung das Fenster zeigt, steht die Abfrage nicht darin, nur die Liste. Beim
    ersten eigenen Öffnen kommt sie unverändert; außerhalb der Einführung ändert sich nichts.
- **Deutung**:
  - Gesagt hat er es zu diesen zwei Stellen. Gelesen für jede Einführung: Sie wird für das Mitglied gebaut, das die
    Seite zum ersten Mal sieht, also ohne Favoriten, ohne Vorrat, ohne eigene Listen. Führt ein echter Handgriff so
    jemanden in eine leere Ansicht, sagt der Satz dort, warum sie leer ist und wie sie sich füllt. Ob dafür ein
    eigener Satz entsteht, steht im Ablaufplan.
  - Eine Abfrage, die die App einem Mitglied einmal stellt (der Vorrat), steht nicht in einem Fenster, das die
    Einführung zeigt: Beantworten lässt sie sich dort nicht (R12, nur das Kreuz), und sie verdrängt, worum es im
    Schritt geht. Ihre Erklärung gehört dorthin, wo sie sich beantworten lässt.
  - „Weglassen“ heißt: nur für die Dauer des Schritts, und gespeichert wird nichts. Die Abfrage gilt danach weiter
    als nicht gestellt.
- **Umgesetzt**: Festtafel: der Schritt `festtafelAlleOhne` in `src/components/einfuehrung/festtafel.js`; ob eines
  der Menüs ein Favorit ist, sagt die Seite am Favoriten-Knopf (`data-favoriten` in `src/components/MenuList.js`).
  Einkaufsliste: eine Regel in `src/components/VorratFach.css`, die nur gilt, solange eine Einführung das Fenster
  zeigt. Stand und Prüfung: Tracker, „Ablaufplan 12“ (PR #4115).
- **Prüfen**: Mit einem neuen Konto (keine Favoriten, nie nach dem Vorrat gefragt), auch bei 320 px Breite. Auf
  der Festtafel steht nach dem ersten Tipp der Satz für die leere Seite; mit einem Favoriten der bisherige. Im
  Schritt der Einkaufsliste steht im Fenster die Liste und keine Abfrage; nach der Einführung stellt das erste
  eigene Öffnen sie, und am Konto ist kein Vorrat gespeichert.

### R16 · Ein Satz beschreibt seine Stelle, statt zum Tippen aufzufordern

- **Wunsch** (02.01.2027, in einem Chat mit Claude außerhalb des Repos): „Stelle mir alle Texte der Onboarding Videos
  zusammen. Ich möchte sie mit dir überarbeiten.“ Dazu nannte er fünf Schritte: „Zusammenstellen aller Texte (du)“,
  „Beispielhafte Umschreibung von Texten in neuem Stil (ich)“, „Überarbeitung aller Texte in dem neuen Stil (du)“,
  „Freigabe oder Reworkinstruktionen (ich)“, „Überarbeitung des Skills auf dieser Basis (du)“.
  Seine acht Beispiele, von ihm in das Dokument mit allen Sätzen geschrieben
  (https://claude.ai/artifact/ErWr63qJCyYDmR4kgFy2ti, privat beim Eigentümer):
  - Küche, Plus an „Meine Kochideen“: „Hier legst du Rezepte an, die du dir für später merken möchtest. Sie sind nur
    für dich sichtbar.“
  - Küche, Karussell: „Swipe nach links für weitere Rezepte.“
  - Küche, untere Leiste: „Hier wechselst du in die anderen Appbereiche“
  - Kochbuch, Kachel: „Swipe die Kachel nach links.“
  - Kochbuch, Wahl der Liste: „Der Tipp auf eine Sammlung, fügt „{name}“ zu deiner Sammlung hinzu.“
  - Kochbuch, Suche: „Hier kannst du in allen Rezepten suchen und filtern.“
  - Kochbuch, Suche schließen: „Die Suche schließt du durch einen Tipp neben das Suchfeld.“
  - Kochbuch, Filter lösen: „Halte das Suchsymbol gedrückt, um alle Filter zu lösen.“

  Danach im Auswahl-Dialog: ob der Hinweis auf eine Übung bleibt: „Kurzer Hinweis bleibt“ (als „Jetzt nur zum
  Üben.“); was im letzten Schritt steht, dessen Tipp nichts öffnet, als eigene Antwort: „Hier änderst du das Rezept.
  Viel Spaß!“ (vorgeschlagen war „Damit endet die Einführung.“); wie die Listen der App in den Sätzen heißen:
  „Sammlung“ (empfohlen war „Liste“, wie die App sagt); zum Beginn der Überarbeitung: „Ja, starte Schritt 3“.
  Zur ersten Fassung aller Sätze: „Du verwendest zu häufig "Hier"“. Zur zweiten: „Tonalität ist gut“, und im
  Auswahl-Dialog zur Freigabe: „Freigegeben, weiter bis PR“.
  Vorab, ebenfalls im Auswahl-Dialog: Englisch und Französisch erst nach der Freigabe der deutschen Sätze („EN/FR
  nach Freigabe“); eigene Sätze in den Einstellungen der App hat er keine eingetragen („Nein, keine“).
- **Heißt**: Für die Vorgabe jedes Satzes einer Einführung, in allen drei Sprachen:
  - Der Satz sagt, wozu die Stelle da ist oder was dort geschieht. Er fordert nicht zum Tippen auf: Die Stelle ist
    hervorgehoben (R4). „Tippe auf …“, „Tippe hier“ und „Tippe darauf“ gibt es nicht mehr.
  - Eine Geste nennt er nur, wo sie sich nicht von selbst versteht: ein Swipe, langes Halten, ein zweiter Tipp auf
    dieselbe Stelle, ein Tipp neben etwas, das Kreuz eines Fensters.
  - Es heißt „Swipe“, nicht „Wische“.
  - Keine Schlussformel: „Tippe darauf, und es geht weiter.“ und „…, und die Einführung ist zu Ende.“ entfallen
    (R12, dort geändert).
  - „Viel Spaß!“ beendet den letzten Satz einer Folge, wenn ihr letzter Tipp nichts öffnet: Er zählt nur, oder er
    beendet eine Übung. Führt der letzte Tipp weiter (in den Kochmodus, in ein Menü, in einen anderen Bereich),
    steht es nicht da.
  - „Jetzt nur zum Üben.“ steht einmal je Übung (R12), nicht in jedem ihrer Schritte.
  - Die Listen der App heißen in den Sätzen „Sammlung“. Die Einkaufsliste bleibt „Liste“.
  - Die Satzanfänge wechseln. „Hier“ steht nur vereinzelt und nie am Anfang zweier Schritte hintereinander.
  - Kurz: ein Satz, höchstens zwei.
- **Deutung**:
  - „Texte der Onboarding Videos“: gelesen als die Sätze der Einführungen in der App (R5), 65 je Sprache. Nicht
    überarbeitet sind die Einblendungen der zwei aufgenommenen Filme (ob sie weiterlaufen, ist offen: Tracker,
    Frage 9), der Rahmen („Schritt x von y“, „Überspringen“) und die Texte der Fotos für Vorlesehilfen.
  - Die neun Punkte unter „Heißt“ hat Claude aus seinen Beispielen und Antworten abgeleitet und ihm im Dokument
    vorgelegt. Freigegeben hat er die Sätze, die danach entstanden sind, nicht jeden Punkt einzeln.
  - Vier seiner Beispiele stehen mit seiner Freigabe leicht anders da. Am Plus der Küche: „Bis du sie
    veröffentlichst, bleiben sie privat.“ (Rezepte einer geteilten Inspirationssammlung sehen auch deren Mitglieder;
    freigegeben war „Sie bleiben privat, bis du sie veröffentlichst.“, umgestellt, weil `src/i18n/texte.test.js`
    „Sie“ am Satzanfang nicht zulässt). An der Leiste mit Punkt. An der Kachel „nach rechts“: So wischt die App (R3).
    Bei der Wahl der Liste „… fügt das Rezept zu deiner Sammlung hinzu. Jetzt nur zum Üben.“: `{name}` liefert dort
    nicht den Titel des Rezepts.
  - Sein Satz am Plus der Küche nennt die Inspirationssammlung nicht mehr. Das ersetzt seine Wahl vom 01.01.2027
    („„… für deine Inspirationssammlung““, R3 und R12).
  - „Sammlung“ ist gelesen für die Listen der App: die Wahl im Kochbuch, die gemeinsame Liste und die Liste im
    Filter des Ateliers, „Meine Mise en Place“. Die App selbst sagt dort weiter „Liste“ (Knöpfe, Überschriften,
    FAQ); geändert sind nur die Sätze der Einführungen. Ob die App folgen soll, hat er nicht gesagt.
  - Eine Aufforderung bleibt, wo das Mitglied etwas wählen oder eine Geste ausführen muss („Wähle ein Rezept, das du
    dazunimmst.“, „Swipe die Kachel nach rechts.“, „Halte das Suchsymbol gedrückt, …“).
  - Der Stil ändert den Wortlaut, nicht, was ein Satz sagen muss: Was R11, R12, R14 und R15 von einem Satz
    verlangen, steht weiter darin (die Knopfnamen der Fotos, die Bedingung am nachgebauten Knopf, der Satz für die
    leere Ansicht, „später“ an „Meine Auswahl“, die nach den Übungs-Wischen leer ist).
  - Englisch und Französisch folgen dem deutschen Stil; übersetzt hat sie Claude („collection“; „Have fun!“ und
    „Amuse-toi bien !“; „Just practice for now.“ und „Pour l’instant, c’est juste un exercice.“). Gelesen hat er sie
    nicht.
  - Die vier Sätze der Einkaufsliste (Ablaufplan 14) kamen dazu, als die 61 übrigen schon bei ihm zur Freigabe
    lagen. Claude hat sie nach denselben Punkten umgeschrieben; gelesen hat er sie in dieser Fassung nicht (Tracker,
    „Neuer Stil der Sätze“).
  - Die sieben Sätze des Tagesmenüs im Kochatelier (Ablaufplan 15) hatte er am 02.01.2027 im alten Stil freigegeben,
    in einem anderen Chat und bevor R16 in `main` war. Claude hat sie nach denselben Punkten umgeschrieben und ihm
    mit Bildern vorgelegt. Seine Antworten am selben Tag im Auswahl-Dialog: ob sie so nach `main` sollen, „Ja, so
    mergen“ (nicht gewählt: „Erst ändern“); welches Wort für die Ziel-Liste der App im Satz steht,
    „Ziel-Sammlung“ (nicht gewählt: „Ziel-Liste“, wie das Formular der App sagt). Gelesen für jeden Begriff der
    App, in dem „Liste“ steckt: Im Satz heißt er mit „Sammlung“. Englisch und Französisch dieser sieben hat Claude
    übersetzt („target collection“, „collection cible“); vorgelegt waren ihm die deutschen.
  - Einen eigenen Satz aus den Einstellungen (R6) betrifft das nicht: Die Punkte gelten für die Vorgaben.
- **Umgesetzt**: `src/i18n/texte/einfuehrung.js`, alle 65 Sätze in Deutsch, Englisch und Französisch (02.01.2027).
  Was sich am Wortlaut prüfen lässt, prüft `src/i18n/texte/einfuehrung.test.js`. Für neue Sätze: `SKILL.md`, „Sätze“.
  R11, R12 und R14 nennen seither die neuen Wortlaute.
- **Prüfen**: Am Satz: Er stimmt auch für jemanden, der noch nicht getippt hat, und nennt keine Geste, die sich von
  selbst versteht. Der letzte Satz einer Folge endet nur dann mit „Viel Spaß!“, wenn ihr letzter Tipp nichts öffnet;
  ist ein Schritt je nach Rolle oder Rezept einmal der letzte, hat er dafür einen eigenen Satz (R12). Je Übung steht
  einmal „Jetzt nur zum Üben.“. Zwei Schritte hintereinander beginnen nicht beide mit „Hier“. Der Test scheitert an
  „Tippe“, „Wische“ und einer Schlussformel. In der App: Einstellungen › Allgemein zeigt die Vorgaben grau in den
  leeren Feldern.

## Ausgangswerte

Von Claude gewählt, vom Eigentümer weder bestätigt noch beanstandet. Äußert er sich zu einem, wird daraus eine
Regel oben.

- Bild: Hochformat 1080 × 1920, Handy im Rahmen auf hellem Grund, oben der Titel des Videos, darunter je Szene eine
  Einblendung. Dazu als Rohmaterial eine zweite Fassung ohne Rahmen und Einblendungen.
- App: Handy-Ansicht (390 × 844), hell, deutsch.
- Texte: Du-Form, kurze Sätze, höchstens zwei Zeilen (rund 65 Zeichen).
- Tempo: eine Aussage je Szene; wie viele Szenen und wie lang, regelt R3. Weil es keinen Ton gibt, liest der
  Zuschauer erst und sieht dann zu: Ein Text steht still, bevor sich etwas bewegt (die halbe Lesezeit, höchstens
  2 Sekunden), und eine Szene dauert mindestens ihre Lesezeit (1 Sekunde und 14 Zeichen je Sekunde).
- Finger: ein grauer, halb durchsichtiger Punkt mit weißem Ring, zu sehen, solange der Finger aufliegt.
- Demo-Daten: Konto „Anna Beispiel“, drei Autoren im Kochbuch (Anna, Marc, Sophie), sechs Rezepte mit
  KI-erzeugten Fotos. Ein Foto, auf dem die Rezeptansicht gezeigt wird, hat oben dunklen Grund: Dort liegen das
  Kochmodus-Symbol und das Kreuz, beide weiß. Speisekategorien und Kulinarik sind die des echten Projekts (sonst
  blieben die Filter der Suche leer), die Bewertungen der Rezepte sind erfunden.
