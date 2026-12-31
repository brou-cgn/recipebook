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
  - Als Symbol dient das übliche Teilen-Zeichen (Kasten mit Pfeil nach oben), für die Videos gezeichnet im Stil der
    Standard-Symbole der App. Die App selbst bringt an dieser Stelle ein Kettenglied mit (`copyLink: 'link'` in
    `src/utils/defaultButtonIcons.js`); welches Symbol im echten Projekt eingerichtet ist, ist von hier aus nicht
    lesbar und beim Eigentümer erfragt (Tracker, offene Frage 3). Nennt er es, wird das gezeichnete ersetzt.
  - Dahinter steht vermutlich mehr als dieser eine Knopf: Die Videos sollen die App im eingelebten Zustand zeigen,
    wie Mitglieder sie täglich sehen, nicht im Zustand frischer Testdaten.
- **Umgesetzt**: `scripts/videos/demoDaten.js` (`shareId` an Rezepten und Menü, `buttonIcons/copyLink`).
- **Prüfen**: Der Lauf prüft „↑ Teilen“. Am Bild: In der Rezeptansicht steht rechts in der Knopfzeile unter dem
  Foto das Symbol.

## Ausgangswerte

Von Claude gewählt, vom Eigentümer weder bestätigt noch beanstandet. Äußert er sich zu einem, wird daraus eine
Regel oben.

- Bild: Hochformat 1080 × 1920, Handy im Rahmen auf hellem Grund, oben der Titel des Videos, darunter je Szene eine
  Einblendung. Dazu eine zweite Fassung ohne Rahmen, Einblendungen und Ton.
- App: Handy-Ansicht (390 × 844), hell, deutsch.
- Sprecher: Stimme „Kore“ von Gemini, Du-Form, kurze Sätze. Gesprochen wird die Einblendung, außer der Satz liest
  sich gesprochen holprig.
- Tempo und Länge: fünf bis sechs Szenen, 20 bis 40 Sekunden, eine Aussage je Szene. Einblendung, Stimme und
  Handlung beginnen zusammen: Der Finger setzt 0,5 bis 1,5 Sekunden nach der Einblendung auf.
- Finger: ein grauer, halb durchsichtiger Punkt mit weißem Ring, zu sehen, solange der Finger aufliegt.
- Demo-Daten: Konto „Anna Beispiel“, drei Autoren im Kochbuch (Anna, Marc, Sophie), sechs Rezepte mit
  KI-erzeugten Fotos.
