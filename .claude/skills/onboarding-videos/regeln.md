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
    Eventplanung) oder gar nicht erwähnt (Sprachwahl, paralleles Kochen, Einstellungen). Die echten Schalter sind
    beim Eigentümer erfragt (Tracker, offene Fragen); bis zur Antwort gilt für einen neuen Schalter dieselbe Probe an
    der FAQ.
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
- **Heißt**: Ein Video erklärt genau eine Seite der App und nur das, was dort zu sehen und zu tun ist. Es führt
  nicht über mehrere Seiten (kein Weg „vom Rezept in den Kochmodus“), und es ist kurz. Für das Kochbuch hat er die
  vier Punkte selbst genannt; sie sind der Inhalt von `kochbuch`.
- **Deutung**:
  - „Seite“ ist ein Bildschirm der App, wie er nach einem Tipp in der unteren Leiste, auf eine Kachel oder auf einen
    Knopf dasteht: Küche, Kochbuch, Rezeptansicht, Kochmodus, Rezeptformular. Was sich auf der Seite über sie legt
    (die Suche mit ihren Filtern), gehört zu ihr.
  - Das Video beginnt auf der Seite; der Weg dorthin liegt vor der Aufnahme (`vorher` im Drehbuch). Führt ein Knopf
    der Seite woandershin („neues Rezept“, „Kochmodus beenden“), ist er der letzte Handgriff, und die neue Seite
    steht nur als Schlussbild da. Erklärt wird sie in ihrem eigenen Video.
  - „Kurz“ hat er nicht beziffert. Angenommen: eine Szene je Punkt und höchstens rund 30 Sekunden; `kochbuch` hat
    mit vier Punkten 24.
  - Welche Punkte eine Seite bekommt, hat er nur für das Kochbuch vorgegeben. Für jede weitere Seite schlägt Claude
    die Punkte vor (Tracker), er entscheidet.
  - Reihenfolge in `kochbuch`: von oben nach unten auf der Seite (Karussell, Kachel, Lupe, neues Rezept), nicht die
    seiner Aufzählung. So bleibt nach dem Filtern nichts aufzuräumen.
  - „Links-Swipe“: In der App wischt man die Kachel nach rechts, das Symbol erscheint dann links (`RecipeCard.js`).
    Das Video zeigt, was die App tut, und die Einblendung sagt „nach rechts“.
  - Das Hinzufügen selbst zeigt `kochbuch` nicht, nur den Wisch und das Symbol: Die Wahl der Liste ist ein
    Auswahlfenster des Handys, das die Aufnahme nicht wiedergibt (`docs/setup/videos.md`, „Fallen“). Die Einblendung
    nennt, wozu das Symbol da ist. Nachgestellt oder hineinmontiert wird nichts.
- **Umgesetzt**: `scripts/videos/filme/kochbuch.js`. `filme/kochmodus.js` zeigt seit dem 31.12.2026 nur noch den
  Kochmodus; vorher führte es über vier Seiten. `dreh.js` warnt bei einem Video über 30 Sekunden (`KURZ`).
- **Prüfen**: Jede Einblendung nennt etwas, das auf dieser einen Seite liegt. Die Seite wechselt höchstens mit dem
  letzten Handgriff. Der Lauf nennt die Länge und warnt über 30 Sekunden.

### R4 · Der erklärte Bereich ist hervorgehoben

- **Wunsch** (31.12.2026): „bitte mache 3 Vorschläge, wie der relevante Bereich (zum Beispiel der Button der erklärt
  werden soll) besser hervorgehoben werden kann. Ideen: Minimalistisch moderner Rahmen mit oder ohne Lupe, den Rest
  der Seite temporär abdunkeln oder blurred darstellen etc“
  Nach den Vorschlägen, am selben Tag: „Baue in die Blurred Variante den Rahmen aus Variante B ein“
- **Heißt**: In jeder Szene soll der Zuschauer sehen, welcher Bereich der Seite gemeint ist, deutlicher als heute.
  Heute zeigt das nur der Fingerpunkt, und erst in dem Augenblick, in dem der Finger aufsetzt. Wie die Hervorhebung
  aussieht, hat er noch nicht entschieden: Verlangt sind drei Vorschläge, aus denen er wählt. Mit dem zweiten Satz
  will er die unscharfe Variante mit Rahmen sehen; dass sie damit schon gewählt ist, hat er nicht gesagt.
- **Deutung**:
  - Bis er gewählt hat, ändert sich an den Videos nichts; der Fingerpunkt bleibt (Ausgangswerte).
  - Die drei Vorschläge liegen als Entwurf auf echten Bildern aus `kochbuch` vor (Tracker, offene Frage 8):
    1 Rahmen mit weichem Schein, 2 Rahmen mit vergrößertem Ausschnitt, 3 der Rest der Seite abgedunkelt und unscharf,
    seit seinem zweiten Satz mit dem Rahmen um das Ziel. „Lupe“ ist als vergrößerter Ausschnitt verstanden, nicht als
    Bild einer Lupe.
  - „Variante B“ ist als der zweite Vorschlag verstanden. Sein Rahmen ist derselbe wie in Vorschlag 1. Eingebaut ist
    der Rahmen; die Vergrößerung ist im Entwurf nur ein Schalter (aus), weil er „Rahmen“ schrieb und nicht „Lupe“.
  - „Temporär“ ist für alle drei angenommen: Die Hervorhebung kommt mit der Einblendung, steht, solange der
    Zuschauer liest, und geht, wenn der Finger aufsetzt.
  - Die Hervorhebung ist eine Zutat des Videos wie der Fingerpunkt: Sie liegt über dem Bild der App und ändert
    nichts an ihr. Vorschlag 2 und 3 verdecken dabei für einen Moment einen Teil der Seite. Das ist etwas anderes
    als das Überdecken von Störendem, das `SKILL.md` ausschließt („Nichts verstecken“), gehört aber zu seiner Wahl.
- **Umgesetzt**: in den Videos noch nicht, wartet auf seine Wahl; im Entwurf trägt Vorschlag 3 seit dem 31.12.2026
  den Rahmen. Nach der Wahl braucht jede Szene ihr Ziel (aus dem Drehbuch), Aufnahme oder Schnitt zeichnen die
  Hervorhebung, und `kochbuch` und `kochmodus` werden neu aufgenommen.
- **Prüfen**: wird mit seiner Wahl festgelegt. Schon jetzt gilt als Maß: An jeder Szene ist vor dem ersten
  Handgriff zu erkennen, welcher Bereich gemeint ist, und die Hervorhebung liegt auf dem, wovon die Einblendung
  spricht.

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
