---
name: onboarding-videos
description: Erstellt, ändert und prüft die Onboarding- und Erklärvideos von brouBook (Bildschirmaufnahmen der App im Handyformat, ohne Ton, mit Text im Bild, Skripte in `scripts/videos/`) und die geführten Einführungen in der App selbst (Onboarding beim ersten Öffnen einer Seite, `src/components/einfuehrung/`; der Eigentümer nennt auch sie „Video“) und lernt aus jedem Anpassungswunsch des Eigentümers – was er an einem Video ändern will, wird sofort zur Regel für alle weiteren. Nutze diesen Skill IMMER, sobald es um ein Video oder eine Einführung der App geht – „Onboarding-Video“, „Onboarding“, „Einführung“, „Intro“, „Anleitung“, „Sequenz“, „Erklärvideo“, „Clip“, „nimm … auf“, „dreh das neu“, „Drehbuch“, „Ablaufplan“, „Einblendung“, „Text im Bild“, ein neues Video zu einer Seite oder Funktion, ein weiterer Schritt in einem bestehenden, ein Fahrplan weiterer Videos, Neuaufnahmen nach einer Änderung der Oberfläche – und auch bei jeder knappen Rückmeldung zu einem gelieferten Video, oft nur ein Bildschirmfoto vom iPhone mit einem Satz („der Teilen-Knopf soll …“, „zu schnell“, „das sieht nur ein Admin“, „zeige hier das Modal“, „doch mit Ton“), selbst wenn das Wort Video nicht fällt. Nicht für die Kochschule der App (verlinkte Technik-Videos, `tutorials`) als Programmieraufgabe.
---

# Onboarding-Videos

## Worum es geht

„Video“ heißt beim Eigentümer heute fast immer: eine geführte Einführung in der App selbst (nächster Abschnitt).
Daneben gibt es aufgenommene Filme. Für beide gelten dieselben Regeln (`regeln.md`) und dasselbe Lernen.

Die Filme entstehen per Skript, nicht von Hand: Die echte App läuft lokal gegen die Firebase-Emulatoren, ein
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
Aufgenommene Filme (unten, ab „Filme: wo was liegt“) entstehen nur noch, wenn er sie ausdrücklich verlangt (Tracker,
Frage 9).

Für die Einführungen gilt dasselbe Lernen wie für die Filme („Aus Anpassungswünschen lernen“): Wortlaut und Deutung
nach `regeln.md`, die kleinste Änderung, dann zeigen. Wie eine Einführung entsteht, wo ihr Code liegt und woran du
sie prüfst, steht in „Eine Einführung bauen“.

**Seine Wörter.** Er benennt Seiten und Dinge anders als die App. Was bisher vorkam (Wortlaute in `regeln.md`):

| Er sagt | Gemeint ist |
|---|---|
| Video, Onboarding-Video, Anleitung, Intro, Sequenz | die Einführung in der App, genauer eine ihrer Folgen (R5, R8) |
| „im bestehenden Video“, „um einen Schritt ergänzen“ | ein weiterer Schritt in der Folge, die die Seite schon hat |
| Startseite | die Küche |
| Rezeptübersicht | das Kochbuch |
| Rezeptdetailansicht | die Rezeptansicht |
| Menüübersicht | die Festtafel |
| Menüdetailansicht | das geöffnete Menü der Festtafel (Menüansicht) |
| Chefkochseite | „Chefkoch & mehr“ |
| 3-Strich-Menü | das Menü oben rechts |
| Kochideenkarussell | das Karussell „Meine Kochideen“ der Küche |
| Page | eine Seite der App |
| Modal | ein Fenster der App |
| Longpress | langes Drücken |
| Select-Antwort | eine Auswahlfrage zum Antippen (Werkzeug AskUserQuestion) |
| Texte der Onboarding-Videos | die Sätze der Einführungen (`src/i18n/texte/einfuehrung.js`) |
| Swipe | ein Wisch; in den Sätzen heißt er so (R16) |
| Sammlung | eine Liste der App; in den Sätzen heißt sie so, die App selbst sagt „Liste“ (R16) |
| Appbereiche | die Bereiche der unteren Leiste |

Nennt er eine Stelle an einer Seite, die sie nicht hat, such, wo es sie gibt, und lies seinen Satz dafür. Am
01.01.2027 schrieb er „Suchfilterbutton in Rezeptdetailansicht“; einen Such-Knopf hat nur das Kochbuch. Im
Ablaufplan steht dann, wie du es gelesen hast, und er bestätigt es mit der Freigabe.

## Bevor du anfängst

1. `regeln.md` ganz lesen. Sie gilt für jede Einführung und jedes Video, auch für eins, das nur neu aufgenommen
   wird. Am Anfang nennt sie die beiden Regeln aus `AGENTS.md`.
2. Den Tracker `docs/vorhaben/onboarding-videos.md` lesen. Er ist lang und öffnet sich nicht in einem Zug;
   `grep -n '^#\|^\*\*' docs/vorhaben/onboarding-videos.md` zeigt seine Gliederung. Immer lesen: den Stand am Kopf,
   „Entschieden“, im Abschnitt „Einführung in der App“ die Tabelle der Seiten und „Was die Einführungen nach sich
   ziehen“, den „Fahrplan“ und die offenen Fragen. Die Ablaufpläne und „Geprüft an …“ nur für die Seite, an der du
   arbeitest.
3. Den Stand von `main` holen und den eigenen Zweig daraufsetzen, bevor du baust. An den Einführungen arbeiten oft
   mehrere Sitzungen am selben Tag, und Regeln wie Bausteine der einen fehlen der anderen, bis sie gemergt sind. Am
   01.01.2027 entstand die Menüansicht so noch mit der früheren Form des Fensters, während eine andere Sitzung
   diese Form nach seinem Wunsch umbaute (R12); es brauchte einen Nachzug.
4. Bei Bedarf die Technik: `docs/setup/screenshots.md` (Sichtprüfung: die Bilder der Schritte) und
   `docs/setup/videos.md` (Filme: Voraussetzungen, Befehl, Aufbau eines Drehbuchs, Fallen).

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

- Der Fahrplan im Tracker (Abschnitt „Fahrplan“) nennt je Seite die Stellen, die am Code gefunden sind, und Claudes
  Empfehlung dazu. Er ist der Ausgangspunkt der Auswahl, nicht die Auswahl: Gelesen ist er am Code, nicht an der
  laufenden App, und er altert mit jeder Änderung der Oberfläche. Was du an der Seite anders findest, trägst du
  dort nach.
- Sieh dir die Seite vorher an, im Code und an der laufenden App im Handyformat, in der Rolle Edit (`regeln.md`,
  R1): was dort steht, was ein Tipp wirklich bewirkt (speichert er etwas, kostet er einen KI-Aufruf, verlässt er die
  Seite; auch was er nebenbei schreibt: Jede geöffnete Einkaufsliste trägt fehlende Umrechnungen in die
  Einstellungen ein) und was es nur mit bestimmten Daten gibt (zweites Foto, mehrere Versionen, eigenes oder fremdes
  Rezept).
  Sieh sie in den Zuständen an, die ein Mitglied wirklich hat, nicht nur in dem der Testdaten: am eigenen Rezept,
  das nicht veröffentlicht ist, am veröffentlichten, am fremden, am schon gemerkten. Am 01.01.2027 fehlte so das
  Schloss („Rezept veröffentlichen“) in der Auswahl, und er musste es nachtragen: Das eigene Rezept der Testdaten
  ist öffentlich.
  Frag dich bei jeder Stelle auch, ob ein neues Mitglied sie beim ersten Besuch überhaupt hat. Der Knopf „Zum
  Tagesmenü“ im Atelier steht erst da, wenn es einen gemeinsamen Kandidaten gibt, und fehlte deshalb am 01.01.2027
  in der Einführung. Für eine solche Stelle gibt es zwei Wege: eine eigene Folge, die beginnt, wo es sie gibt
  (`regeln.md`, R3), oder die Einführung baut die Stelle nach (R14; unten „Fehlt die Stelle beim ersten Besuch“).
  Für diesen Knopf hat er den Nachbau gewählt, vorgeschlagen war die Folge. Stell im Plan beide zur Wahl und sag
  ihm, wer die Stelle sonst nie erklärt bekäme.
- Nennt er eine Stelle nur nach ihrer Lage („der Knopf unten rechts“), bestimme sie an seinem Foto und an den echten
  Symbolen der App (`node scripts/ladeIcons.js <Ordner>`), nicht an der Lage: Unten rechts im Atelier stehen je nach
  Rolle und Daten drei verschiedene Knöpfe.
- Frag als Mehrfachauswahl (AskUserQuestion mit `multiSelect`), je Seite zuerst die Stellen, die du empfiehlst, und
  so markiert, dann die weiteren. Jede Antwort nennt die Stelle, wie sie in der App heißt, und was ihr Tipp bewirkt.
  Ein Aufruf fasst vier Fragen mit je vier Antworten.
- Sag dazu, was du nicht vorschlägst und warum. Eine Einführung bleibt kurz (R3): Wählt er viele Stellen, nennst du
  ihm im Plan, wie lang sie damit wird (ein Knopf, der ein Fenster öffnet, braucht zwei Schritte) und ob die Seite
  damit mehr als eine Folge braucht („Eine Einführung bauen“, „Ein Schritt mehr oder eine eigene Folge“).
- Stellen und seine Auswahl stehen im Tracker, mit Datum.

Der Plan steht in deiner Antwort und im Tracker, dort mit dem Stand „zur Freigabe vorgelegt am …“, später
„freigegeben am …“ mit seinem Wortlaut. Er ist kurz und in der Sprache der App, ohne Dateinamen:

- **Beginn**: wodurch es startet und wer es sieht (Gerät, Rolle, was sonst erfüllt sein muss).
- **Je Schritt**: was hervorgehoben ist, der Satz im Wortlaut, was das Mitglied tut, und was sein Handgriff
  wirklich bewirkt (was gespeichert wird, ob er die Seite oder die App verlässt). Bei einer Einführung dazu die Art
  des Tipps: echt, das Fenster öffnet sich echt, oder der Tipp zählt nur („Eine Einführung bauen“, „Welcher Tipp
  ist echt“).
- **Wer was sieht**: welche Schritte je nach Rolle, Funktions-Schalter oder Daten fehlen und an welchem Schritt die
  Folge dann endet.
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

## Eine Einführung bauen

Gebaut wird nach dem freigegebenen Ablaufplan, auf dem Stand von `main`. Eine Einführung bedient nichts selbst und
kennt keine Daten: Sie findet ihre Stellen über Attribute, die die Seite setzt (`data-einfuehrung`), und liest an
der Seite ab, dass ein Handgriff getan ist. Was ein Schritt angeben kann, steht am Kopf von `SeitenEinfuehrung.js`.
Welche Schritte jede Seite hat, wer sie genannt hat und was eine neue Seite braucht, steht im Tracker, Abschnitt
„Einführung in der App“.

### Wo was liegt

Alles unter `src/components/einfuehrung/`, wo kein anderer Ordner dasteht.

| Der Wunsch betrifft … | … dann hier ändern |
|---|---|
| welche Stellen eine Seite erklärt, in welcher Reihenfolge, für wen (`wenn`) | `<seite>.js`; die Seite selbst markiert die Stelle mit `data-einfuehrung` |
| die Vorgabe eines Satzes (Deutsch, Englisch, Französisch) | `src/i18n/texte/einfuehrung.js`. Einen eigenen Satz trägt der Eigentümer selbst ein (Einstellungen › Allgemein, R6) |
| eine weitere Folge einer Seite und wann sie läuft | `folgen` in `<seite>.js`, derselbe Name in `folgen.js`; dort auch, an welcher Berechtigung der Rolle sie hängt (`BRAUCHT`) |
| eine neue Seite | `seiten.js`, ihre Sätze, und in `src/app/Hauptapp.js`, wann sie offen dasteht. Weiß das nur die Seite selbst (ein Fenster, ein Zustand wie das Tagesmenü im Kochatelier), meldet sie es mit `useMelde` aus `gemeldet.js` |
| wer eine Einführung bekommt und wann sie als gesehen gilt | `src/app/useSeitenEinfuehrung.js` |
| Aussehen: Abdunkeln, Rahmen, Ring, Karte mit dem Satz, Blende | `SeitenEinfuehrung.css`, Farben in `src/tokens.css` |
| Mechanik: wann ein Schritt erscheint, die Stelle mittig holen, Platz für die Karte, Gesten | `SeitenEinfuehrung.js`; was gesperrt ist, `sperre.js` |
| ein Fenster zeigen und über sein Kreuz schließen | `fenster.js` (`schliesstFenster`) |
| ein Bildschirmfoto als Schritt | `bild` am Schritt, das Foto in `public/einfuehrung/` (Tracker, „Neue Fotos einbauen“) |
| die Felder der Sätze in den Einstellungen | entstehen aus `seiten.js` (`src/components/einstellungen/EinfuehrungTexte.js`) |
| „Intro erneut anzeigen“ | `src/components/PersonalDataPage.js`, `darfEinfuehrungenTesten` in `src/utils/userManagement.js` |
| die Bilder der Schritte | `scripts/screenshots/capture.js` (`SEITEN_EINFUEHRUNGEN`, `EINFUEHRUNG_SEITEN`) |

### Ein Schritt mehr oder eine eigene Folge

- **Neue Funktion auf einer Seite, die schon eine Einführung hat** (R8): Sie bekommt eine eigene Folge, ihre
  Schritte kommen nicht in die bestehende. Dort sähe sie nie, wer die Seite schon kennt; mit einer eigenen Folge
  sieht er nur sie, und wer neu ist, beide nacheinander. Die Schritte stehen in der Datei der Seite unter `folgen`
  (Name `<seite>-<funktion>`), derselbe Name in `folgen.js`, dazu die Sätze und der Name in `EINFUEHRUNG_SEITEN` der
  Sichtprüfung. Hängt die ganze Folge an einer Berechtigung der Rolle, steht diese in `BRAUCHT` in `folgen.js`: Die
  Folge steht dann nur für Mitglieder mit der Funktion an und gilt für die anderen auch nach „Überspringen“ nicht als
  gesehen (Beispiel `chefkoch-netzwerk`). Ein einzelner Schritt, den nur manche haben, trägt `wenn`. Lass die Folge auf der
  Seite enden: Führt ihr letzter Handgriff weg, beginnt eine spätere Folge erst beim Zurückkommen. Ein Name bleibt
  für immer und wird nie neu vergeben, er steht an den Profilen; dort passen höchstens 50 (`firestore.rules`). Eine
  Funktion auf einer neuen Seite bekommt die Einführung dieser Seite. Mehr dazu im Tracker, „Folgen je Seite“.
- **Ein Knopf, den es auf der Seite längst gibt und den er nachträglich nennt** (R3): Sein Schritt kommt in die
  bestehende Folge, an die Stelle, die er im Plan wählt. So hat er es am 01.01.2027 dreimal gesagt („um einen
  Schritt“, „im bestehenden Video“): für den runden Knopf zum Anlegen in Kochbuch und Festtafel, für das Plus an
  „Meine Kochideen“ und für das lange Drücken am Such-Knopf. Nenn ihm im Plan, was daraus folgt: Wer die Seite
  schon kennt, sieht den Schritt nicht mehr; er selbst erst nach „Intro erneut anzeigen“ (R9). Soll ihn jeder
  sehen, wäre es eine eigene Folge; das ist dann seine Wahl, nicht deine.
- **Mehr Stellen, als eine kurze Einführung fasst** (R3, R8): auf kurze Folgen verteilen, die an verschiedenen
  Besuchen laufen. Gewählt hat er das für die Rezeptansicht (neun Stellen, drei Folgen). Eine Stelle, die es nur an
  manchen Rezepten oder Menüs gibt (das Schloss), bekommt eine Folge, die dort beginnt, wo es sie gibt. Beziffert
  hat er „kurz“ nicht; gebaut sind Folgen mit einem bis acht Schritten, die meisten mit drei bis sechs.

### Welcher Tipp ist echt (R12)

Für jede Stelle steht im Plan, was ihr Tipp in der Einführung tut. Es gibt vier Arten:

- **Echt**: was nur die Ansicht ändert und sich mit einem Tipp zurücknehmen lässt (Portionen, sortieren, filtern),
  und der letzte Handgriff einer Folge, der woandershin führt (der Kochmodus, eine Kachel). Was am Konto oder an
  geteilten Daten hängen bliebe, ist nicht echt: Am 01.01.2027 hat er dreimal so entschieden (die Stimme im
  Atelier, das Rezept in einer Liste, der Favorit), zweimal gegen den Vorschlag, es echt zu lassen.
- **Das Fenster öffnet sich echt**: Der Knopf öffnet sein Fenster wirklich, der nächste Schritt zeigt es und
  schließt es über sein Kreuz; gespeichert wird dort nichts. Das sind zwei Schritte für eine Stelle. Den zweiten
  baust du mit `schliesstFenster` (`fenster.js`), nie von Hand: Nur so steht jedes Fenster gleich da, hell und
  scharf im Rahmen, der Ring am Kreuz, der Satz darunter.
- **Der Tipp zählt nur** (`ohneWirkung`): wo der echte Tipp etwas veröffentlichte, einen Vorgang begänne (planen,
  ein Formular), etwas aus der App herausgäbe (Teilen) oder mitten in der Folge von der Seite wegführte. Der Satz
  sagt, was der Knopf sonst tut, ohne Schlussformel; im letzten Schritt einer Folge endet er mit „Viel Spaß!“
  („Sätze“, R16). Führt der Tipp aus der App hinaus, zeigt die Einführung davor an seinen
  Bildschirmfotos, was dort kommt (R11, unten).
- **Eine Übung** (`uebung`): Der Handgriff läuft wie immer, die Seite speichert aber nichts. So die drei Wische im
  Kochatelier (01.01.2027: „Im Atelier sollen die Swipes das Ergebnis nicht speichern“): Die Karte fliegt hinaus
  und liegt danach wieder oben. Das ist die Art für einen Handgriff, den man üben muss, um ihn zu verstehen, und
  dessen Ergebnis am Konto oder an geteilten Daten hängen bliebe (eine Stimme, ein Rezept in einer Liste; ein
  einfacher Knopf wie der Favorit braucht keine Übung, dort zählt der Tipp nur). Der Satz
  sagt, was der Handgriff sonst bedeutet, und einmal je Übung „Jetzt nur zum Üben.“ („Sätze“, R16). Nicht zu
  speichern ist Sache der Seite:
  Sie fragt beim Beginn des Handgriffs `istUebung` und meldet mit `meldeUebung`, was geübt wurde
  (`src/components/einfuehrung/uebung.js`; Vorbilder `src/components/kochatelier/Stapel.js` und die Wahl der Liste
  in `src/components/RecipeCard.js`). Der Schritt wartet auf diese Meldung (`ereignis: GEUEBT`), nie auf das
  Ereignis des Handgriffs selbst (`change`, `click`): Sonst ginge er auch weiter, wenn die Seite gespeichert hat.
  Braucht das Üben mehrere Schritte (im Kochmodus ein zweites Rezept dazunehmen und zurückwechseln, 02.01.2027),
  nennen sie denselben Namen (`uebungslauf: '<name>'`): Die Übung läuft, solange einer von ihnen dran ist, und endet
  mit der Einführung, auch nach „Überspringen“. Die Seite fragt mit `useUebungslauf('<name>')` danach
  (`src/components/einfuehrung/uebungslauf.js`) und nimmt am Ende selbst zurück, was sie verändert hat; Vorbild
  `src/components/rezeptansicht/useKochuebung.js` mit dem Übungszustand der Kochsitzung. Plane so etwas nur, wenn
  die Seite ihren Stand vom Beginn wiederherstellen kann, und sag im Plan, was in der Übung sonst noch ausbleibt
  (Meldungen, Zähler, der Abgleich mit anderen Geräten). Geprüft wird an den Daten, in jedem Schritt auch mit
  „Überspringen“, und mit einem Stand, den es vorher schon gab (ein Rezept, das von einem anderen Gerät kam).

**Fehlt die Stelle beim ersten Besuch (R14).** Eine Stelle, die eine Seite erst mit Daten hat, kann die Einführung
für ihren Schritt nachbauen. Der Eigentümer am 01.01.2027, zum Knopf „Zum Tagesmenü“ im Kochatelier: „Baue für die
Folge einen 100% identischen FAB Button nach, der aber nichts öffnen“.

- Die Einführung zeichnet nichts selbst. Der Schritt nennt die Stelle mit `nachbau: '<name>'`, die Seite fragt mit
  `useNachbau('<name>')` danach (`src/components/einfuehrung/nachbau.js`) und zeigt dann ihr eigenes Element an
  seinem Platz, ohne Wirkung. Nur so ist es dasselbe wie später, und was sich nach ihm richtet, rückt wie im Betrieb
  („Meine Auswahl“ über dem Knopf). Vorbild: `src/components/Tagesmenu.js`.
- Der Tipp zählt nur (`ohneWirkung`), auch für den, der die Stelle schon hat: Alle sehen denselben Schritt.
- Nach dem Schritt ist der Nachbau wieder weg. Der Satz sagt deshalb, wann die Stelle erscheint.
- Nachbauen lässt sich ein Knopf, kein Inhalt: Rezepte, Namen oder Zahlen erfindet eine Einführung nicht.
- Sieh am Code nach, für wen die Stelle auch später nie erscheint (wer eine Liste allein hat, bekommt „Zum
  Tagesmenü“ dort nie), und stell es ihm im Plan zur Wahl: Der Nachbau zeigt sie auch ihm. Für diesen Knopf wählte
  er am 02.01.2027 „Satz nennt gemeinsame Liste“: Der Schritt kommt für alle, und der Satz nennt die Bedingung so,
  dass er auch für den stimmt, der die Stelle nie bekommt.
- Prüfen: Nachbau und echte Stelle mit denselben Maßen an derselben Stelle (an der laufenden App gemessen, einmal
  ohne und einmal mit den Daten); vor und nach dem Schritt keine Stelle, auch nach „Überspringen“.

Gewählt hat er Knopf für Knopf, und zweimal anders als vorgeschlagen: Am Schloss und an „Ablauf planen“ zählt der
Tipp nur. Wo zwei Arten möglich sind, stellst du sie deshalb im Plan zur Wahl, statt eine zu setzen. Sieh vorher am
Code nach, was der Tipp nebenbei tut: Ruft er eine KI (am Rezept starten „Passenden Wein finden“ und „Nährwerte
berechnen“ schon beim ersten Tipp, ohne Rückfrage), schreibt er etwas, verschickt er eine Mail oder Mitteilung,
öffnet er einen Dialog des Handys? Ein Fenster, das dem Handy gehört (das Auswahlfenster einer Liste, Teilen,
Drucken, die Kamera), liegt über der Einführung: Sie kann dort nichts hervorheben und nichts sperren, und hier lässt
es sich nicht prüfen.

### Sätze

Den Stil hat der Eigentümer am 02.01.2027 an acht eigenen Beispielen vorgegeben und danach alle Sätze freigegeben
(`regeln.md`, R16). Ein neuer Satz klingt wie die bestehenden: Lies in `src/i18n/texte/einfuehrung.js` die Sätze der
Seite, bevor du einen schreibst, und lies die Sätze einer Folge hintereinander, bevor du sie vorlegst.

- **Beschreiben, nicht auffordern.** Der Satz sagt in der Du-Form, wozu die Stelle da ist oder was dort geschieht.
  Die Stelle ist hervorgehoben, das genügt: kein „Tippe auf …“, kein „Tippe hier“. Statt „Tippe hier, und du siehst
  nur deine Favoriten.“ heißt es „Dieser Knopf zeigt nur deine Favoriten.“
- **Die Geste nur, wo sie sich nicht von selbst versteht:** ein Swipe („Swipe“, nicht „Wische“), langes Halten, ein
  zweiter Tipp auf dieselbe Stelle („Ein zweiter Tipp zeigt wieder alle Menüs.“), ein Tipp neben etwas, das Kreuz
  eines Fensters („Du schließt es über das Kreuz.“). Muss das Mitglied etwas wählen, bleibt die Aufforderung („Wähle
  ein Rezept, das du dazunimmst.“).
- **Keine Schlussformel**, auch wo der Tipp nur zählt: Der Satz endet mit dem, was der Knopf tut.
- **„Viel Spaß!“** beendet den letzten Satz einer Folge, wenn ihr letzter Tipp nichts öffnet (er zählt nur oder
  beendet eine Übung). Führt der letzte Tipp weiter, in den Kochmodus oder in ein Menü, steht es nicht da. Ist ein
  Schritt je nach Rolle oder Rezept einmal der letzte und einmal nicht, hat er für beide Fälle einen Satz, einen mit
  „Viel Spaß!“ und einen ohne (R12; so „Teilen“ an der Rezeptansicht).
- **„Jetzt nur zum Üben.“** steht einmal je Übung, nicht in jedem ihrer Schritte.
- **„Sammlung“** heißen in den Sätzen die Listen der App, die selbst „Liste“ sagt. Die Einkaufsliste bleibt „Liste“.
- **Satzanfänge wechseln.** „Hier“ nur vereinzelt und nie am Anfang zweier Schritte hintereinander: An der ersten
  Fassung hat er genau das bemängelt („Du verwendest zu häufig "Hier"“).
- **Kurz:** ein Satz, höchstens zwei.
- Er nennt kein Symbol, wo sich die Symbole der Knöpfe einrichten lassen („Dieser Knopf …“, „So …“), und nutzt
  `{name}`, wo die Beschriftung der Stelle wechselt. Gefüllt wird `{name}` nur, wo es in der deutschen Vorgabe steht.
- „Sie“ am Satzanfang lässt `src/i18n/texte.test.js` nicht zu, auch nicht als Mehrzahl: umstellen („Bis du sie
  veröffentlichst, bleiben sie privat.“).
- Jede Vorgabe steht in allen drei Sprachen, im selben Stil: Englisch „Have fun!“, „Just practice for now.“ und
  „collection“, Französisch „Amuse-toi bien !“, „Pour l’instant, c’est juste un exercice.“ und „collection“. Einen
  eigenen Satz trägt er selbst ein (R6); eine andere Vorgabe oder eine andere Folge von Stellen ist eine Änderung
  am Code.
- Was sich am Wortlaut festmachen lässt, prüft `src/i18n/texte/einfuehrung.test.js`: Ein Satz mit „Tippe“, „Wische“
  oder einer Schlussformel lässt die CI scheitern.
- Sag ihm im Ablaufplan, was der Stil nach sich zieht, wo es zählt: Kein Satz sagt mehr, dass ein Tipp in der
  Einführung nur zählt. Wer dort tippt, sieht den nächsten Schritt und nicht, was der Satz beschreibt.

### Was sonst gilt

- **Führt ein Handgriff aus der App hinaus** (R11), zeigt die Einführung vorher an Bildschirmfotos des Eigentümers,
  was dort kommt: Schritte mit `bild`, erste Einführung damit ist die am Menü oben rechts (`menue.js`). Die Fotos
  kommen von ihm; du kannst sie nicht aufnehmen. Sieh jedes an, bevor es ins Repo geht, und öffne oder lege keines
  ab, das einen Schlüssel, einen Namen oder eine Adresse zeigt. Wie ein Foto eingebaut wird, steht im Tracker
  („Neue Fotos einbauen“).
- **Eine Einführung ändert die App nicht.** Was sie an einer Seite oder einem Fenster braucht, gilt nur, solange
  sie läuft: ein Attribut `data-einfuehrung` zum Finden, und Regeln für ein Fenster nur unter
  `[data-einfuehrung-platz]`. Fällt beim Bauen ein Fehler der App auf (ein Fenster, das über den Bildschirm
  hinauswächst; ein Filter, der nicht alles löst), behebst du ihn nicht nebenbei. Du fragst ihn als Auswahl: mit
  beheben oder als Befund in den Tech-Check. Am 01.01.2027 hat er dreimal so entschieden: „Ja, mit beheben“ (der
  Filter), „Als Befund eintragen“ (A25) und „Nur in der Einführung“ (M32; dort hatte Claude zwei Fenster schon für
  die ganze App begrenzt und nahm es zurück). Die allgemeine Fassung ist Claudes Deutung (`regeln.md`, R12).
- **Es ist Code der App**: Es gelten die Projektregeln aus `AGENTS.md` (Texte über `src/i18n`, Tokens, Tests, Lint,
  knip), und es wirkt erst nach Merge und Deploy. Bis er sie freigibt, bleibt jede Einführung hinter
  Onboarding-Testmodus und Berechtigung. Die CI prüft auch, wie viel beim Start der App lädt
  (`scripts/startBudget.js`; am 01.01.2027 lag `main` 1,7 kB unter der Grenze, und die ersten Einführungen hatten
  sie gerissen). Von einer neuen Seite lädt am Start deshalb nur, wann sie offen dasteht; Schritte, Sätze und Fotos
  laden erst mit der Einführung.

### Prüfen

An der laufenden App im Handyformat gegen die Emulatoren, nicht am Film.

- Jeden Schritt selbst gehen, auch: Ein Tipp neben die Stelle bewirkt nichts. Dass eine Übung nichts speichert,
  prüfst du an den Daten der Emulatoren, nicht am Bild (`regeln.md`, R12, „Prüfen“). Dazu die Bildschirme
  `<seite>-einfuehrung-<schritt>` mit `scripts/screenshots/run.sh` fotografieren und ansehen
  (`SEITEN_EINFUEHRUNGEN` in `scripts/screenshots/capture.js`). Ein Probe-Tipp gehört nicht knapp neben
  „Überspringen“: Der Browser zieht einen Finger-Tipp auf den nächsten Knopf.
- Gesten gehst du mit einer echten Berührung (`Input.dispatchTouchEvent`), der Test der Schritte genügt dafür nicht.
  Unter der Einführung hält die Scroll-Sperre der Dialoge jeden Wisch an, der nicht zur Stelle gehört: Rollt die
  Stelle in einer Spur, nennt der Schritt die Spur als `bedienbar`. Zieh auch an jeder Stelle, deren Tipp nur zählt,
  mit dem Finger: Darunter darf nichts wegrollen, sonst steht die Stelle danach nicht mehr im Bild. Am Kochmodus
  fiel beides erst an der laufenden App auf (02.01.2027).
- Am Bild jedes Schritts (R12, R13): Die Stelle steht im mittleren Feld des Bildschirms, der Rahmen ist an allen
  vier Seiten zu sehen, kein runder Knopf liegt darauf, und die Karte mit dem Satz verdeckt weder die Stelle noch
  das Kreuz eines Fensters.
- Geh die Schritte auch im Format eines kleinen Handys (320 × 568): Steht die Stelle in einem Menü oder einer Liste,
  die über der Seite liegt, ragt der Rahmen sonst über deren Kanten, oder die Liste schneidet die Stelle an (dafür
  nennt der Schritt sie mit `innerhalb`). Spielt die Einführung in einem Fenster und verändert ein Handgriff dessen
  Inhalt (ein Abschnitt klappt auf), geh dort auch den Schritt danach: In der Einkaufsliste schob der aufgeklappte
  Abschnitt den Knopf des letzten Schritts aus dem niedrigen Fenster.
- Die Testdaten der Sichtprüfung sind der leichte Fall: kurze Titel, je Fenster ein Eintrag. Den schweren baust du
  für die Probe selbst: ein Rezept, dessen Titel drei Zeilen braucht (dann steht eine Stelle beim Öffnen am unteren
  Rand, R13), mit fünf Kochtagen und vier Bewertungen (dann wächst ein Fenster über den Bildschirm, R12) und einem
  verlinkten Rezept (die Einkaufsliste fragt dann zuerst nach den Portionen). Geh ihn in 393 × 793 (sein iPhone, aus
  seinen Bildschirmfotos abgeleitet), hell und dunkel, und einmal mit „Bewegung reduzieren“. Besteht eine Stelle aus
  mehreren Elementen (Kacheln, Zeilen), geh sie mit einer ungeraden und mit einer großen Zahl: Ein Rahmen „von …
  bis“ (`bis`) liegt nur um das erste und das zweite Element, nicht um das, was daneben steht. Am Tagesmenü lag er
  bei drei Kacheln nur um die linke Spalte, und bei fünf am kleinen Handy die Karte auf der ersten Reihe
  (02.01.2027).
- Sieh nach, was nach dem Ende kommt. Endet eine Einführung mit einem echten Handgriff, der etwas öffnet, warte
  danach an der laufenden App einige Sekunden, auch mit einem Konto, das noch keine Einführung kennt. `Hauptapp.js`
  nimmt die erste Seite seiner Reihe, die offen dasteht: Steht die eigene Seite nach dem Handgriff nicht mehr so
  da, ist die nächste dran, und deren Einführung beginnt über dem, was gerade aufging. Am Tagesmenü wäre so die
  Einführung des Ateliers über dem offenen Filter gestartet (02.01.2027).
- Geh sie auch in den Rollen, die Mitglieder wirklich haben, und an einem fremden Rezept oder Menü, nicht nur als
  Admin am eigenen der Testdaten: Dort fehlen Knöpfe, eine Folge endet an einem anderen Schritt (dessen Satz dann
  mit „Viel Spaß!“ enden muss, R12 und R16), und ein echter Handgriff kann an den Rechten scheitern. An der Rezeptansicht fiel so
  erst beim Prüfen auf, dass für die Rolle „Lesen“ der Schritt „Teilen“ der letzte ist.
- Geh sie auch mit einem Konto, das so neu ist wie das Mitglied: ohne Favoriten, ohne Vorrat, ohne eigene Listen.
  Das Testkonto hat manches schon, und eine Seite zeigt beim ersten Mal anderes: Das Fenster der Einkaufsliste
  stellt dann die einmalige Abfrage „Was hast du immer da?“, und die Festtafel ist nach dem Tipp auf die Favoriten
  leer. Beides fiel erst am 02.01.2027 bei einer Nachprüfung auf. Sieh ein Fenster dabei auch bei 320 px Breite an:
  Dort bleibt von seinem Inhalt am wenigsten. Was daraus folgt, steht in `regeln.md`, R15: Eine leere Ansicht
  bekommt einen Satz, der sie erklärt, und eine einmalige Abfrage steht nicht in einem Fenster, das die Einführung
  zeigt. Leg ihm beides schon im Ablaufplan zur Wahl vor.
  Fällt dir beim Prüfen etwas an der App auf, sieh im Tracker („Nebenbefunde“) und im Tech-Check-Dashboard nach, ob
  es den Befund schon gibt, bevor du ihn als neu vorlegst: Der leere Favoriten-Knopf der Festtafel stand dort am
  02.01.2027 längst als P86, und die Frage dazu war unnötig. Was im echten Projekt an Symbolen eingerichtet ist,
  zeigt `scripts/ladeIcons.js`; in den Testdaten fehlen sie.
- Nach einer Änderung an der Mechanik (`SeitenEinfuehrung.js`, `SeitenEinfuehrung.css`, `sperre.js`, `fenster.js`)
  jede Einführung ansehen, nicht nur die, um die es ging, und `npm run test:ci` ganz laufen lassen. Am 01.01.2027
  fiel ein Fehler am Menü erst in `Header.test.js` auf; die Tests der Einführungen zeigten ihn nicht. Ein neuer
  Test der Mechanik taugt erst, wenn er an einem absichtlich eingebauten Fehler scheitert: So fiel auf, dass ein
  Fenster als Stelle gezählt hätte, das auf der Seite steht, aber nicht zu sehen ist.

### Abgeben

- Bilder der Schritte. Dazu in wenigen Zeilen, welche Handgriffe wirklich etwas ändern, welche nur üben oder nur
  zählen, und was nicht geprüft ist (iPhone, Safari).
- **Der Eigentümer prüft am eigenen Handy.** Damit eine Einführung dabei wiederkommt, tippt er (oder ein
  Moderator) in den persönlichen Daten auf „Intro erneut anzeigen“ (R9): Sein Konto vergisst, was es gesehen hat,
  und jede Einführung erscheint beim nächsten Öffnen ihrer Seite noch einmal. Sag es ihm bei der Abgabe dazu, und
  auch, dass das Konto sich danach wie ein neues Mitglied verhält: Ob jemand, der die Seite kennt, nur die neue
  Folge sieht (R8), zeigt sich erst, wenn er die Einführung der Seite nach dem Tipp einmal durchgegangen ist.
  Hängt eine Einführung an seinem Konto (die am Menü erscheint nur ohne Kurzbefehl-Schlüssel), sag ihm auch, was
  er dafür vorher tun muss.
- **Seine Rückmeldung kommt meist als Bildschirmfoto mit einem Satz.** Das Foto ist der Prüffall: Lies daran ab,
  was die Testdaten nicht zeigen (wie lang der Titel ist, wo die Stelle steht, was sonst auf dem Bildschirm liegt,
  wie groß er ist), bau die Probe so nach und prüfe die Korrektur dort. Das Foto trägt seinen Namen und kommt nicht
  ins Repo. Ändert der Wunsch keinen Schritt und keinen Satz, nur wo und wie ein Schritt dasteht, braucht er keinen
  neuen Ablaufplan; was du dabei selbst entscheiden musstest, legst du ihm danach als Auswahl vor.

## Filme: wo was liegt

Alles unter `scripts/videos/`. Für eine Einführung gilt die Tabelle in „Eine Einführung bauen“. Die Tabelle erspart die Suche: Fast jeder Wunsch trifft genau eine dieser Stellen.

| Der Wunsch betrifft … | … dann hier ändern |
|---|---|
| was die App zeigt: Rolle, freigeschaltete Funktionen, Rezepte, Fotos, Zustand (geteilt, berechnet) | `demoDaten.js` |
| was ein Video zeigt: Reihenfolge, Sätze, Handlung, Pausen einer Szene | `filme/<name>.js` |
| Tempo aller Videos: Lesezeit eines Textes, wie lange er steht, bevor sich etwas bewegt | `dreh.js` (`LESEN`, `VORLAUF`, `OHNE_TEXT`) |
| den Finger: Aussehen der Tipp-Anzeige, Art von Tipp, Wisch und Scrollen | `aufnahme.js` (`seitenSkript`, `tippe`, `wische`, `scrolle`) |
| die Bühne: Format, Rahmen, Farben, Titel, Schrift und Lage der Einblendungen | `schnitt.js` (`B`, `SCHIRM`, `FARBEN`, `buehneHtml`, `textHtml`) |
| ein Icon oder das Logo der App | nicht hier: Sie kommen aus dem echten Projekt (`scripts/ladeIcons.js` lädt sie, `demoDaten.js` legt sie in die Emulatoren). Ein falsches Icon ändert der Eigentümer in der App (Einstellungen › Bilder & Icons) |
| was nie im Bild stehen darf | `regelpruefung.js` |

## Einen Film aufnehmen oder ändern

Ein Video erklärt eine Seite der App, nicht einen Weg durch mehrere (`regeln.md`, R3): Der Weg zur Seite gehört in
`vorher`, nicht ins Bild. Welche Punkte der Seite es zeigt, entscheidet der Eigentümer; hat er sie nicht genannt,
stehen deine Vorschläge im Ablaufplan, und du nimmst erst auf, wenn er ihn freigegeben hat („Erst der Ablaufplan,
dann bauen“).

Welche Videos es gibt, entscheidet der Eigentümer; die Liste steht im Tracker, und welche Seiten als Nächstes eine
Einführung bekommen könnten, im „Fahrplan“ dort. Fehlt eine Seite, die du für sinnvoll hältst, schlag sie vor und
trag sie als Vorschlag ein, statt ungefragt eine ganze Reihe zu bauen oder aufzunehmen.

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

## Einen Film selbst prüfen, bevor der Eigentümer ihn sieht

Was du selbst hättest sehen können, soll er nicht finden müssen (für eine Einführung: „Eine Einführung bauen“,
„Prüfen“). Der Lauf legt dafür Prüfbilder ab, sieh dir jedes an:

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
   dort ändern („Filme: wo was liegt“; bei einer Einführung die Tabelle in „Eine Einführung bauen“), damit es für
   jedes Video gilt. Suche dabei nach Geschwistern des Fehlers: Wer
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
  (`AGENTS.md`). Sag, wie du es verstanden hast. Dasselbe gilt für einen Fehler der App, der dir beim Bauen auffällt:
  Er bekommt ihn als Auswahl, mit beheben oder als Befund („Eine Einführung bauen“, „Was sonst gilt“).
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
- Er arbeitet an den Einführungen auch in anderen Chats, am selben Tag. Bevor du einen PR öffnest, sieh nach, ob
  ein anderer offener PR dieselben Dateien ändert (`gh api "repos/<owner>/<repo>/pulls?state=open"`): die Sätze,
  `regeln.md`, diese Datei, den Tracker. Der spätere PR führt zusammen: den anderen Stand holen, neue Regeln daraus
  auf die eigene Arbeit anwenden (am 02.01.2027 R16 auf die sieben Sätze des Tagesmenüs), die eigenen Fragen im
  Tracker hinter seine nummerieren. Den PR einer anderen Sitzung mergst du nicht.
- Einen offenen PR aus dieser Arbeit betreust du selbst (Eigentümer am 31.12.2026: „Schaue auch immer nach den PRs
  und merge sie“): CI verfolgen, Rotes an der Ursache beheben, bei grüner CI mergen und ihm das Ergebnis sagen.
  Vor dem Merge steht im Tracker nichts mehr, was danach falsch wäre („PR offen“).
- Den Fahrplan im Tracker nachführen: Eine gebaute Seite wandert dort zu den bestehenden, und was sich an den
  Stellen einer Seite geändert hat, steht danach dort.
- Die Videos selbst (`videos-out/`) liegen nicht im Repo. Was der Eigentümer behalten soll, bekommt er als Datei.
