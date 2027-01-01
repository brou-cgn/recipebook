---
name: onboarding-videos
description: Erstellt, ändert und prüft die Onboarding- und Erklärvideos von brouBook (Bildschirmaufnahmen der App im Handyformat, ohne Ton, mit Text im Bild, Skripte in `scripts/videos/`) und die geführten Einführungen in der App selbst (Onboarding beim ersten Öffnen einer Seite, `src/components/einfuehrung/`; der Eigentümer nennt auch sie „Video“) und lernt aus jedem Anpassungswunsch des Eigentümers – was er an einem Video ändern will, wird sofort zur Regel für alle weiteren. Nutze diesen Skill IMMER, sobald es um ein Video der App geht – „Onboarding-Video“, „Erklärvideo“, „Clip“, „nimm … auf“, „dreh das neu“, „Drehbuch“, „Einblendung“, „Text im Bild“, ein neues Video zu einer Seite oder Funktion, Neuaufnahmen nach einer Änderung der Oberfläche – und auch bei jeder knappen Rückmeldung zu einem gelieferten Video („der Teilen-Knopf soll …“, „zu schnell“, „das sieht nur ein Admin“, „doch mit Ton“), selbst wenn das Wort Video nicht fällt. Nicht für die Kochschule der App (verlinkte Technik-Videos, `tutorials`) als Programmieraufgabe.
---

# Onboarding-Videos

## Worum es geht

Die Videos entstehen per Skript, nicht von Hand: Die echte App läuft lokal gegen die Firebase-Emulatoren, ein
Drehbuch je Video steuert Finger und Einblendungen, ein Befehl nimmt auf und schneidet. Eine Aufnahme kostet
deshalb rund zwei Minuten je Video. Daraus folgt die Arbeitsweise bei Anpassungen: einen Wunsch umsetzen und das
Ergebnis zeigen, statt ihn lange zu besprechen. Ein neuer Ablauf beginnt dagegen mit einem Plan, den der Eigentümer
freigibt („Erst der Ablaufplan, dann bauen“).

Die Videos haben keinen Ton, und sie zeigen die echten Icons und Logos der App. Beides steht in `AGENTS.md`
(Abschnitt „Arbeitsweise“), weil es auch für Mockups und Entwürfe gilt; die Skripte halten es ein. Der Text im Bild
muss also allein erklären, was zu sehen ist.

Der Eigentümer ist kein Entwickler. Er sieht ein Video an und sagt knapp, was ihn stört. **Jeder Wunsch soll nur
einmal nötig sein.** Dafür gibt es `regeln.md` neben dieser Datei: Dort steht, was er für alle Videos entschieden
hat. Der Skill ist so gut, wie diese Datei gepflegt ist – das Lernen (unten) ist deshalb kein Nachgang, sondern der
wichtigste Teil der Arbeit.

## Zwei Arten von „Video“

Seit dem 31.12.2026 (`regeln.md`, R5) ist das Onboarding eine **Einführung in der App selbst**: Öffnet ein Mitglied
eine Seite zum ersten Mal, führt sie es Schritt für Schritt durch die echte Seite, und es tippt und wischt selbst.
Der Eigentümer nennt auch sie „Video“. Sagt er „das Video der Festtafel“, meint er im Zweifel die Einführung.
Aufgenommene Filme (der Rest dieser Datei) entstehen nur noch, wenn er sie ausdrücklich verlangt (Tracker, Frage 9).

Für die Einführungen gilt dasselbe Lernen wie für die Filme („Aus Anpassungswünschen lernen“): Wortlaut und Deutung
nach `regeln.md`, die kleinste Änderung, dann zeigen. Anders ist:

- **Wo**: `src/components/einfuehrung/`, je Seite eine Datei mit ihren Schritten, Vorgaben der Sätze in
  `src/i18n/texte/einfuehrung.js` (Deutsch, Englisch, Französisch). Was ein Schritt angeben kann, steht am Kopf von
  `SeitenEinfuehrung.js`. Welche Schritte jede Seite hat, wer sie genannt hat und was eine neue Seite braucht, steht
  im Tracker, Abschnitt „Einführung in der App“.
- **Sätze** ändert der Eigentümer selbst (Einstellungen › Allgemein, R6). Eine andere Vorgabe oder eine andere Folge
  von Stellen ist eine Änderung am Code.
- **Neue Funktion auf einer Seite, die schon eine Einführung hat** (R8): Sie bekommt eine eigene Folge, ihre
  Schritte kommen nicht in die bestehende. Dort sähe sie nie, wer die Seite schon kennt; mit einer eigenen Folge
  sieht er nur sie, und wer neu ist, beide nacheinander. Die Schritte stehen in der Datei der Seite unter `folgen`
  (Name `<seite>-<funktion>`), derselbe Name in `folgen.js`, dazu die Sätze und der Name in `EINFUEHRUNG_SEITEN` der
  Sichtprüfung. Hängt die Funktion an einer Berechtigung, trägt jeder ihrer Schritte `wenn`. Lass die Folge auf der
  Seite enden: Führt ihr letzter Handgriff weg, beginnt eine spätere Folge erst beim Zurückkommen. Ein Name bleibt
  für immer und wird nie neu vergeben, er steht an den Profilen. Eine Funktion auf einer neuen Seite bekommt die
  Einführung dieser Seite. Mehr dazu im Tracker, „Folgen je Seite“.
- **Führt ein Handgriff aus der App hinaus** (R11), zeigt die Einführung vorher an Bildschirmfotos des Eigentümers,
  was dort kommt: Schritte mit `bild`, erste Einführung damit ist die am Menü oben rechts (`menue.js`). Die Fotos
  kommen von ihm; du kannst sie nicht aufnehmen. Sieh jedes an, bevor es ins Repo geht, und öffne oder lege keines
  ab, das einen Schlüssel, einen Namen oder eine Adresse zeigt. Wie ein Foto eingebaut wird, steht im Tracker
  („Neue Fotos einbauen“).
- **Es ist Code der App**: Es gelten die Projektregeln aus `AGENTS.md` (Texte über `src/i18n`, Tokens, Tests, Lint,
  knip), und es wirkt erst nach Merge und Deploy. Bis er sie freigibt, bleibt jede Einführung hinter
  Onboarding-Testmodus und Berechtigung.
- **Prüfen**: an der laufenden App im Handyformat gegen die Emulatoren, nicht am Film. Jeden Schritt selbst gehen,
  auch: Ein Tipp neben die Stelle bewirkt nichts. Dazu die Bildschirme `<seite>-einfuehrung-<schritt>` mit
  `scripts/screenshots/run.sh` fotografieren und ansehen (`SEITEN_EINFUEHRUNGEN` in
  `scripts/screenshots/capture.js`). Ein Probe-Tipp gehört nicht knapp neben „Überspringen“: Der Browser zieht einen
  Finger-Tipp auf den nächsten Knopf. Geh die Schritte auch im Format eines kleinen Handys (iPhone SE): Steht die
  Stelle in einem Menü oder einer Liste, die über der Seite liegt, ragt der Rahmen sonst über deren Kanten, oder
  die Liste schneidet die Stelle an (dafür nennt der Schritt sie mit `innerhalb`). Geh sie auch in den Rollen, die
  Mitglieder wirklich haben, und an einem fremden Rezept oder Menü, nicht nur als Admin am eigenen der Testdaten:
  Dort fehlen Knöpfe, eine Folge endet an einem anderen Schritt (dessen Satz dann das Ende ansagen muss, R12), und
  ein echter Handgriff kann an den Rechten scheitern. An der Rezeptansicht fiel so erst beim Prüfen auf, dass für
  die Rolle „Lesen“ der Schritt „Teilen“ der letzte ist.
- **Abgeben**: Bilder der Schritte. Dazu in wenigen Zeilen, welche Handgriffe wirklich etwas ändern (eine Stimme
  im Atelier, ein Rezept in einer Liste) und was nicht geprüft ist (iPhone, Safari).
- **Der Eigentümer prüft am eigenen Handy.** Damit eine Einführung dabei wiederkommt, tippt er (oder ein
  Moderator) in den persönlichen Daten auf „Intro erneut anzeigen“ (R9): Sein Konto vergisst, was es gesehen hat,
  und jede Einführung erscheint beim nächsten Öffnen ihrer Seite noch einmal. Sag es ihm bei der Abgabe dazu, und
  auch, dass das Konto sich danach wie ein neues Mitglied verhält: Ob jemand, der die Seite kennt, nur die neue
  Folge sieht (R8), zeigt sich erst, wenn er die Einführung der Seite nach dem Tipp einmal durchgegangen ist.
  Hängt eine Einführung an seinem Konto (die am Menü erscheint nur ohne Kurzbefehl-Schlüssel), sag ihm auch, was
  er dafür vorher tun muss.

## Erst der Ablaufplan, dann bauen

Der Eigentümer am 01.01.2027: „Baue immer zuerst einen Ablaufplan für das Video, welchen du dir freigeben lässt.“
Gesagt hat er es, als Claude eine Einführung schon vorbereitete, deren Ablauf er nicht kannte. Am Plan kostet ihn
eine Änderung einen Satz, am fertigen Video einen Umbau, den er erst ansehen und dann zurückgeben muss.

Das gilt für Filme wie für Einführungen: Bevor du ein neues Video, eine neue Einführung oder eine neue Folge baust
oder an einer bestehenden den Ablauf änderst (welche Schritte, in welcher Reihenfolge, an welchen Stellen), legst
du ihm den Ablaufplan vor und wartest auf sein Ja. Bis dahin entsteht kein Drehbuch, kein Code der App und keine
Aufnahme. Vor dem Plan liegt nur, was ihn richtig macht: `regeln.md` und Tracker lesen, den Wunsch dort festhalten,
an Code und FAQ nachsehen, was die Stellen wirklich tun.

**Vor dem Plan: die Stellen zur Auswahl.** Nennt er die Punkte einer Seite nicht selbst, legst du ihm zuerst die
Stellen vor, die du erklären würdest, und er bestätigt, was davon zählt. Der Eigentümer am 01.01.2027, zu
Rezeptansicht und Menüansicht: „Bevor du das machst, bitte erst einmal per Select-Antwort die Bereiche, Buttons
etc., die du erklären würdest, und ich bestätige dir dann, was davon relevant ist.“ Der Plan entsteht danach nur aus
dem Bestätigten. Eine Stelle, die er im fertigen Plan streicht, hat dich einen Satz gekostet; eine, die er im Plan
vermisst, einen zweiten Plan.

- Sieh dir die Seite vorher an, im Code und an der laufenden App im Handyformat, in der Rolle Edit (`regeln.md`,
  R1): was dort steht, was ein Tipp wirklich bewirkt (speichert er etwas, kostet er einen KI-Aufruf, verlässt er die
  Seite; auch was er nebenbei schreibt: Jede geöffnete Einkaufsliste trägt fehlende Umrechnungen in die
  Einstellungen ein) und was es nur mit bestimmten Daten gibt (zweites Foto, mehrere Versionen, eigenes oder fremdes
  Rezept).
  Sieh sie in den Zuständen an, die ein Mitglied wirklich hat, nicht nur in dem der Testdaten: am eigenen Rezept,
  das nicht veröffentlicht ist, am veröffentlichten, am fremden, am schon gemerkten. Am 01.01.2027 fehlte so das
  Schloss („Rezept veröffentlichen“) in der Auswahl, und er musste es nachtragen: Das eigene Rezept der Testdaten
  ist öffentlich.
- Frag als Mehrfachauswahl (AskUserQuestion mit `multiSelect`), je Seite zuerst die Stellen, die du empfiehlst, und
  so markiert, dann die weiteren. Jede Antwort nennt die Stelle, wie sie in der App heißt, und was ihr Tipp bewirkt.
  Ein Aufruf fasst vier Fragen mit je vier Antworten.
- Sag dazu, was du nicht vorschlägst und warum. Eine Einführung bleibt kurz (R3): Wählt er viele Stellen, nennst du
  ihm im Plan, wie lang sie damit wird.
- Stellen und seine Auswahl stehen im Tracker, mit Datum.

Der Plan steht in deiner Antwort und im Tracker, dort mit dem Stand „zur Freigabe vorgelegt am …“, später
„freigegeben am …“ mit seinem Wortlaut. Er ist kurz und in der Sprache der App, ohne Dateinamen:

- **Beginn**: wodurch es startet und wer es sieht (Gerät, Rolle, was sonst erfüllt sein muss).
- **Je Schritt**: was hervorgehoben ist, der Satz im Wortlaut, was das Mitglied tut, und was sein Handgriff
  wirklich bewirkt (was gespeichert wird, ob er die Seite oder die App verlässt).
- **Ende**: wodurch es endet und was dann dasteht.
- **Zur Entscheidung**: wo sein Wunsch zwei Lesarten hat oder du etwas annehmen musstest, beide Wege mit ihrer
  Folge und deiner Empfehlung. Höchstens drei Punkte.
- **Was es nach sich zieht**, und was sich hier nicht prüfen lässt.

Die Freigabe und die Punkte zur Entscheidung stellst du als Auswahlfragen zum Antippen (Werkzeug AskUserQuestion),
deine Empfehlung jeweils als erste Antwort. Der Eigentümer am 01.01.2027: „Offene Fragen oder Empfehlungen immer als
Select Antwort“. Jede Frage muss für sich verständlich sein, er sieht dabei oft nur den Dialog. Das gilt für jede
offene Frage und jede Empfehlung an ihn, auch am Ende der Arbeit. Schreibt er im Dialog eine eigene Antwort, ist sie
ein Wunsch wie jeder andere: Wortlaut festhalten, dann danach handeln.

Gebaut wird, was er freigegeben hat. Zeigt sich beim Bauen, dass der Ablauf so nicht geht (eine Stelle gibt es
nicht, ein Handgriff tut etwas anderes), sagst du es ihm, bevor du abweichst.

Deutung (Claude, 01.01.2027; er hat sie nicht bestätigt): Keinen Plan braucht, was den Ablauf nicht berührt oder was
er selbst schon festgelegt hat, etwa ein Satz, den er vorgibt, Aussehen, Tempo, ein Fehler. Das setzt du wie bisher
gleich um („Aus Anpassungswünschen lernen“). Die andere Lesart wäre ein Plan vor jeder Änderung an einem Video.

## Bevor du etwas aufnimmst

1. `regeln.md` ganz lesen. Sie gilt für jedes Video, auch für eins, das nur neu aufgenommen wird. Am Anfang nennt
   sie die beiden Regeln aus `AGENTS.md`.
2. Den Tracker `docs/vorhaben/onboarding-videos.md` lesen: welche Videos es gibt, wie weit sie sind, welche Fragen
   an den Eigentümer offen sind.
3. Bei Bedarf die Technik: `docs/setup/videos.md` (Voraussetzungen, Befehl, Aufbau eines Drehbuchs, Fallen).

## Wo was liegt

Alles unter `scripts/videos/`. Die Tabelle erspart die Suche: Fast jeder Wunsch trifft genau eine dieser Stellen.

| Der Wunsch betrifft … | … dann hier ändern |
|---|---|
| was die App zeigt: Rolle, freigeschaltete Funktionen, Rezepte, Fotos, Zustand (geteilt, berechnet) | `demoDaten.js` |
| was ein Video zeigt: Reihenfolge, Sätze, Handlung, Pausen einer Szene | `filme/<name>.js` |
| Tempo aller Videos: Lesezeit eines Textes, wie lange er steht, bevor sich etwas bewegt | `dreh.js` (`LESEN`, `VORLAUF`, `OHNE_TEXT`) |
| den Finger: Aussehen der Tipp-Anzeige, Art von Tipp, Wisch und Scrollen | `aufnahme.js` (`seitenSkript`, `tippe`, `wische`, `scrolle`) |
| die Bühne: Format, Rahmen, Farben, Titel, Schrift und Lage der Einblendungen | `schnitt.js` (`B`, `SCHIRM`, `FARBEN`, `buehneHtml`, `textHtml`) |
| ein Icon oder das Logo der App | nicht hier: Sie kommen aus dem echten Projekt (`scripts/ladeIcons.js` lädt sie, `demoDaten.js` legt sie in die Emulatoren). Ein falsches Icon ändert der Eigentümer in der App (Einstellungen › Bilder & Icons) |
| was nie im Bild stehen darf | `regelpruefung.js` |

## Ein Video erstellen oder ändern

Ein Video erklärt eine Seite der App, nicht einen Weg durch mehrere (`regeln.md`, R3): Der Weg zur Seite gehört in
`vorher`, nicht ins Bild. Welche Punkte der Seite es zeigt, entscheidet der Eigentümer; hat er sie nicht genannt,
stehen deine Vorschläge im Ablaufplan, und du nimmst erst auf, wenn er ihn freigegeben hat („Erst der Ablaufplan,
dann bauen“).

Welche Videos es gibt, entscheidet der Eigentümer; die Liste steht im Tracker. Fehlt dort ein Video, das du für
sinnvoll hältst, schlag es vor und trag es als Vorschlag ein, statt ungefragt eine ganze Reihe aufzunehmen.

1. **Drehbuch** schreiben oder ändern: `scripts/videos/filme/<name>.js`. Eine Szene ist eine Einblendung und die
   Handlung am Bildschirm. Eine Aussage je Szene, und die Handlung zeigt genau das, was der Satz sagt – sonst liest
   der Zuschauer das eine und sieht das andere. Ohne Ton trägt der Satz allein: kurz (höchstens zwei Zeilen, rund
   65 Zeichen), und er nennt, was gleich geschieht. Der Lauf lässt ihn erst stehen und beginnt dann die Handlung;
   eine Szene braucht am Anfang keine eigene Pause.
2. **Aufnehmen**: `scripts/videos/run.sh <name>`. Der Befehl lädt die echten Icons, startet Emulatoren und App, legt
   die Demo-Daten an, spielt das Drehbuch erst zur Probe durch und nimmt dann auf. Scheitert die Probe, liegt das
   letzte Bild in `videos-out/<name>/fehler.png`. In einer frischen Sitzung zuerst die Voraussetzungen aus
   `docs/setup/videos.md` herstellen (Java 25, `npm ci` im Repo und in `rules-tests/`), sonst bricht der Befehl ab.

   Hat sich nur die Bühne geändert (`schnitt.js`: Rahmen, Farben, Titel, Aussehen der Einblendungen), reicht
   `scripts/videos/run.sh <name> --nur-schnitt`: Es schneidet die letzte Aufnahme in rund einer halben Minute neu,
   ohne die App zu starten. Geänderte Sätze, Daten oder Handlungen brauchen eine neue Aufnahme.
3. **Selbst prüfen** (nächster Abschnitt). Erst danach geht das Video an den Eigentümer.
4. **Abgeben**: `videos-out/<name>.mp4` an den Eigentümer senden. Dazu in wenigen Zeilen: was das Video zeigt, was
   sich seit der letzten Fassung geändert hat, was du annehmen musstest und was du nicht prüfen konntest.
5. **Tracker nachführen**: Stand des Videos, erledigte und neue offene Fragen. Regeln stehen nur in `regeln.md`;
   der Tracker und `docs/setup/videos.md` wiederholen sie nicht, sonst gibt es bald zwei Fassungen.

## Selbst prüfen, bevor der Eigentümer es sieht

Was du selbst hättest sehen können, soll er nicht finden müssen. Der Lauf legt dafür Prüfbilder ab, sieh dir jedes
an:

- `videos-out/<name>/kontakt-1.png` und folgende: je Szene ein Streifen mit sechs Einzelbildern.
- `videos-out/<name>/finger.png`: jede Berührung im Ausschnitt. Trifft der Finger, wovon der Satz spricht, ist er
  auf seinem Untergrund zu sehen, und erkennt man das Symbol, das er antippt? Die Streifen treffen einen Tipp nur
  zufällig, er dauert eine Zehntelsekunde.

Einen Teil prüft der Lauf selbst: Was nach einer Regel nie im Bild stehen darf (ein Text, oder ein Knopf, der nur
ein Symbol trägt), steht in `scripts/videos/regelpruefung.js`, und ein Verstoß bricht die Aufnahme ab („Regel R1
verletzt: … steht im Bild“). Das fängt nur, was schon einmal aufgefallen ist. Den Blick auf die Bilder ersetzt es
nicht.

- **Jede Regel aus `regeln.md` einzeln durchgehen**, jeweils an ihrer Zeile „Prüfen“. Am Bild, nicht am Code: Dass
  die Demo-Daten die Rolle setzen, heißt nicht, dass im Bild nichts mehr steht, was nur ein Admin sieht.
- **Passt jede Szene zu ihrem Satz?** Zeigt das Bild, was die Einblendung sagt, und ist der Zustand richtig
  (Zähler, Portionen, geöffnete Ansicht)?
- **Meldungen des Laufs lesen**: „Icons nicht neu geladen“, „Einblendung … ist zu lang“, „Seitenfehler“, „Die App
  wollte fremde Adressen laden“. Je Szene nennt der Lauf außerdem, wie lange die Einblendung steht, wie lang ihre
  Lesezeit ist und wann der Finger zum ersten Mal aufsetzt.
- **Echte Icons und Logo im Bild?** Kopfzeile mit dem Logo der App, untere Leiste und Knöpfe mit den eingerichteten
  Symbolen. Ein Ersatzbild (Emoji, Buchstabe im Kreis, graue Fläche) heißt: Der Bestand ist nicht angekommen.
- **Neuer Bildschirm im Video?** Dann im Code nachsehen, was Rolle und Schalter dort steuern (`rechteAm` in
  `src/components/rezeptansicht/rechte.js`, die `can…`-Funktionen und `ROLE_PERMISSIONS_DEFAULT` in
  `src/utils/userManagement.js`). Im Emulator kann etwas sichtbar sein, das ein Mitglied im echten Betrieb nie sieht,
  weil dort Daten fehlen, die es live immer gibt. Beispiel: „Ablauf prüfen“ erscheint dem Autor, solange kein Ablauf
  berechnet ist – live ist er das fast immer, in frischen Testdaten nie. Umgekehrt fehlt im Emulator, was live
  immer da ist: Die Suche zeigte keine Kategorien und die Karten keine Bewertungen, bis die Demo-Daten sie
  bekamen. Vergleiche die Seite deshalb mit dem, was die FAQ der App (`public/FAQ.md`) über sie sagt.
- **Ladezustände und Leerbilder**: Steht „Wird geladen …“ länger als einen Augenblick, fehlt ein Foto, ist ein Text
  abgeschnitten?

**Nichts verstecken.** Die Videos zeigen die echte App. Stört etwas im Bild, wird die Ursache behoben (Rolle,
Demo-Daten, Drehbuch) – nie per CSS ausgeblendet, überdeckt oder weggeschnitten. Sonst sieht der Zuschauer später
in der App etwas anderes als im Video.

## Aus Anpassungswünschen lernen

Jede Rückmeldung des Eigentümers zu einem Video ist ein Wunsch: „soll … sein“, „zeigst du auch …“, „zu schnell“,
„gefällt mir nicht“, aber auch „passt so“. Eine Nachricht enthält oft mehrere; gehe mit jedem einzeln so um:

1. **Wortlaut festhalten.** Du brauchst ihn für den Eintrag; an ihm lässt sich später prüfen, ob die Auslegung
   stimmt.
2. **Einordnen.** Geht es darum, *wie* die Videos aussehen oder aufgebaut sind, oder darum, *was* in
   ihnen zu sehen sein darf (Rolle, Daten, Zustand der App)? Dann gilt es für alle Videos und wird eine Regel. Geht
   es darum, was *dieses eine* Video zeigt (Reihenfolge, welches Rezept, welcher Satz)? Dann gehört es nur ins
   Drehbuch. Im Zweifel als Regel aufnehmen und dem Eigentümer sagen, dass du es so verstanden hast: Eine Regel zu
   viel korrigiert er mit einem Satz, eine vergessene muss er wiederholen.
3. **Erst nachsehen, dann die Ursache beheben, nicht die Stelle.** Was tut die letzte Aufnahme wirklich? Bei „zu
   schnell“, „zu kurz“, „sieht man schlecht“ stehen die Zeiten je Szene in der Ausgabe des Laufs
   (`scripts/videos/run.sh <name> --nur-schnitt` zeigt sie für die letzte Aufnahme noch einmal), die Bilder in
   `videos-out/<name>/`. Dann: Warum zeigte das Video das? Liegt es an Demo-Daten, Rolle, Aufnahme oder Schnitt,
   dort ändern („Wo was liegt“), damit es für jedes Video gilt. Suche dabei nach Geschwistern des Fehlers: Wer
   „Index“ und „Ablauf prüfen“ als Admin-Elemente nennt, meint alle Admin-Elemente.
4. **Die Regel eintragen – sofort, vor der Neuaufnahme.** In `regeln.md`, in der Form, die dort am Anfang steht.
   Nicht am Ende der Sitzung und nicht erst auf Nachfrage: Bricht die Sitzung vorher ab, wäre der Wunsch verloren,
   und er müsste ihn wiederholen. Widerspricht der Wunsch einer bestehenden Regel, wird diese geändert (mit Datum),
   nicht eine zweite danebengestellt – der neueste Wunsch gilt.

   Lässt sich die Regel an etwas festmachen, das nie im Bild stehen darf, trag es zusätzlich in
   `scripts/videos/regelpruefung.js` ein: einen Text als `muster`, einen Knopf ohne Text als `element`. Eine Regel
   in `regeln.md` hängt daran, dass jemand sie liest und beachtet; eine in der Prüfung lässt den Lauf scheitern,
   auch bei einem Video, an das heute niemand denkt. Ändert er eine Regel, ändert sich ihr Eintrag in der Prüfung
   mit – sonst bricht jede Aufnahme an dem ab, was er jetzt sehen will.
5. **Neu aufnehmen und am Bild prüfen**, dass der Wunsch erfüllt ist. Eine neue Regel betrifft auch die schon
   gedrehten Videos: gleich mit aufnehmen oder im Tracker als „neu aufnehmen“ vermerken.
6. **Dem Eigentümer in einem Satz sagen, was du dir gemerkt hast** – und wo du anders ausgelegt hast, als es
   wörtlich dastand. Beispiel: „Gemerkt für alle Videos: Sicht der Rolle Edit. ‚Ablauf prüfen‘ hing nicht an der
   Rolle, sondern an fehlenden Daten; die Demo-Daten haben jetzt einen berechneten Ablauf.“

Was dabei zählt:

- **Klein halten.** Er hat einen oder zwei Sätze geschrieben und wartet auf das Video. Bau, was der Wunsch
  verlangt, und nicht mehr: eine Regel je Wunsch, die kleinste Änderung, die ihn für alle Videos erfüllt, keine
  neue Prüfmechanik, wo ein Eintrag in `regelpruefung.js` oder die Zeile „Prüfen“ genügt. Was dir dabei sonst
  auffällt (ein zweites Symbol, eine Umstellung, eine Schwäche der App), nennst du ihm als Vorschlag, statt es
  mitzubauen: Was er nicht verlangt hat, muss er sonst trotzdem ansehen und vielleicht zurücknehmen. Richtwert:
  Die neue Fassung ist nach einer Viertel- bis halben Stunde bei ihm. Dauert es deutlich länger, baust du
  vermutlich mehr, als er wollte.
- **Wunsch und Deutung trennen.** Der Wortlaut ist seine Entscheidung, dein Schluss daraus ist eine Annahme. Steht
  im Eintrag unter „Deutung“, kann er sie bestätigen oder verwerfen. Ist ein Wunsch auf zwei Arten lesbar und führen
  beide zu sichtbar anderen Videos, setze die naheliegende um und nenne die andere – eine Neuaufnahme ist billiger
  als eine Rückfrage, auf die er warten muss. Das gilt für Anpassungen an einem Video, das es gibt. Geht es um den
  Ablauf eines neuen, stehen beide Lesarten im Ablaufplan, und er wählt.
- **Sag ihm, was sein Wunsch nach sich zieht.** Wird das Video dadurch doppelt so lang, zeigt es danach etwas, das
  die App im Alltag selten zeigt, oder widerspricht der Wunsch einer seiner früheren Entscheidungen, dann setz ihn
  um und sag es in einem Satz dazu. Er entscheidet, du lieferst die Folge mit.
- **Auch Zustimmung ist ein Wunsch.** Sagt er ausdrücklich, dass etwas passt (Tempo, Aussehen, Texte), wandert es
  in `regeln.md` von den Ausgangswerten zu den Regeln. So ändert ein späterer Lauf es nicht ohne Not.
- **Ein Wunsch an die App ist kein Wunsch ans Video.** „Der Knopf soll anders aussehen“ kann heißen: im Video einen
  anderen Zustand zeigen – oder die App ändern. Das Zweite ist eine eigene Aufgabe nach den Projektregeln
  (`AGENTS.md`). Sag, wie du es verstanden hast.
- **Ein Wunsch gegen `AGENTS.md` wird dort entschieden.** Will er doch Ton oder ein eigens gezeichnetes Symbol,
  widerspricht das einer Regel, die für alle Agenten gilt. Sag ihm das in einem Satz und ändere sie dort erst mit
  seinem ausdrücklichen Ja; danach folgen Skripte und `regeln.md`.
- **Eine Ausnahme braucht seinen Auftrag.** Soll ein einzelnes Video genau das zeigen, was eine Regel sonst
  ausschließt, setzt das Drehbuch sie mit `ausnahmen: { R2: 'Grund' }` aus. Das ist seine Entscheidung, nicht deine:
  vorschlagen und erst nach seinem Ja eintragen.
- **Ein Wunsch an die Arbeitsweise ändert diese Datei.** „Baue immer zuerst einen Ablaufplan“ (so kam der Abschnitt
  dazu oben hierher) oder „schick immer auch die Fassung ohne Rahmen“ betrifft nicht die Videos, sondern den Ablauf
  oben: dort ändern, mit Wortlaut und Datum.
- **Technische Lehren gehören woandershin.** Was du über die Aufnahme lernst (ein Selektor, eine Falle des
  Emulators), steht in `docs/setup/videos.md` oder als Kommentar im Skript. `regeln.md` enthält nur, was der
  Eigentümer will.

**Wenn sich nicht aufnehmen lässt** (die App startet nicht, ein Werkzeug fehlt): Regel eintragen, Skripte ändern,
das Video im Tracker auf „neu aufnehmen“ setzen und ihm genau das sagen – umgesetzt, aber nicht am Bild geprüft.
Bau keinen Ersatz, um die Aufnahme nachzustellen: Er kostet mehr als die Aufnahme und beweist nichts über die App.

## Abschluss der Arbeit

- `regeln.md`, Drehbücher, Skripte und Tracker committen und pushen (Projektregeln in `AGENTS.md`: Lint, knip,
  Tests). Eine Regel, die nur in der Sitzung steht, ist beim nächsten Mal weg.
- Neue Sitzungen starten vom Stand in `main`. Gelernte Regeln wirken dort erst nach dem Merge. Sag das dem
  Eigentümer und frag als Auswahlfrage, ob du den PR öffnen sollst; ohne Auftrag öffnest du keinen.
- Einen offenen PR aus dieser Arbeit betreust du selbst (Eigentümer am 31.12.2026: „Schaue auch immer nach den PRs
  und merge sie“): CI verfolgen, Rotes an der Ursache beheben, bei grüner CI mergen und ihm das Ergebnis sagen.
  Vor dem Merge steht im Tracker nichts mehr, was danach falsch wäre („PR offen“).
- Die Videos selbst (`videos-out/`) liegen nicht im Repo. Was der Eigentümer behalten soll, bekommt er als Datei.
