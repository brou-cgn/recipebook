---
name: onboarding-videos
description: Erstellt, ändert und prüft die Onboarding- und Erklärvideos von brouBook (Bildschirmaufnahmen der App im Handyformat mit Einblendungen und Sprecherstimme, Skripte in `scripts/videos/`) und lernt aus jedem Anpassungswunsch des Eigentümers – was er an einem Video ändern will, wird sofort zur Regel für alle weiteren. Nutze diesen Skill IMMER, sobald es um ein Video der App geht – „Onboarding-Video“, „Erklärvideo“, „Clip“, „nimm … auf“, „dreh das neu“, „Drehbuch“, „Sprecher“, „Einblendung“, ein neues Video zu einer Funktion, Neuaufnahmen nach einer Änderung der Oberfläche – und auch bei jeder knappen Rückmeldung zu einem gelieferten Video („der Teilen-Knopf soll …“, „zu schnell“, „das sieht nur ein Admin“, „andere Stimme“), selbst wenn das Wort Video nicht fällt. Nicht für die Kochschule der App (verlinkte Technik-Videos, `tutorials`) als Programmieraufgabe.
---

# Onboarding-Videos

## Worum es geht

Die Videos entstehen per Skript, nicht von Hand: Die echte App läuft lokal gegen die Firebase-Emulatoren, ein
Drehbuch je Video steuert Finger, Einblendungen und Sprecher, ein Befehl nimmt auf und schneidet. Eine Änderung
kostet deshalb rund zwei Minuten je Video. Daraus folgt die Arbeitsweise: einen Wunsch umsetzen und das Ergebnis
zeigen, statt ihn lange zu besprechen.

Der Eigentümer ist kein Entwickler. Er sieht ein Video an und sagt knapp, was ihn stört. **Jeder Wunsch soll nur
einmal nötig sein.** Dafür gibt es `regeln.md` neben dieser Datei: Dort steht, was er für alle Videos entschieden
hat. Der Skill ist so gut, wie diese Datei gepflegt ist – das Lernen (unten) ist deshalb kein Nachgang, sondern der
wichtigste Teil der Arbeit.

## Bevor du etwas aufnimmst

1. `regeln.md` ganz lesen. Sie gilt für jedes Video, auch für eins, das nur neu aufgenommen wird.
2. Den Tracker `docs/vorhaben/onboarding-videos.md` lesen: welche Videos es gibt, wie weit sie sind, welche Fragen
   an den Eigentümer offen sind.
3. Bei Bedarf die Technik: `docs/setup/videos.md` (Voraussetzungen, Befehl, Aufbau eines Drehbuchs, Fallen).

## Ein Video erstellen oder ändern

Welche Videos es gibt, entscheidet der Eigentümer; die Liste steht im Tracker. Fehlt dort ein Video, das du für
sinnvoll hältst, schlag es vor und trag es als Vorschlag ein, statt ungefragt eine ganze Reihe aufzunehmen.

1. **Drehbuch** schreiben oder ändern: `scripts/videos/filme/<name>.js`. Eine Szene ist eine Einblendung, der
   gesprochene Satz dazu und die Handlung am Bildschirm. Eine Aussage je Szene, und die Handlung zeigt genau das,
   was der Satz sagt – sonst liest der Zuschauer das eine und sieht das andere.
2. **Aufnehmen**: `scripts/videos/run.sh <name>`. Der Befehl startet Emulatoren und App, legt die Demo-Daten an,
   spielt das Drehbuch erst zur Probe durch und nimmt dann auf. Scheitert die Probe, liegt das letzte Bild in
   `videos-out/<name>/fehler.png`. In einer frischen Sitzung zuerst die Voraussetzungen aus `docs/setup/videos.md`
   herstellen (Java 25, `npm ci` im Repo und in `rules-tests/`), sonst bricht der Befehl ab.
3. **Selbst prüfen** (nächster Abschnitt). Erst danach geht das Video an den Eigentümer.
4. **Abgeben**: `videos-out/<name>.mp4` an den Eigentümer senden. Dazu in wenigen Zeilen: was das Video zeigt, was
   sich seit der letzten Fassung geändert hat, was du annehmen musstest und was du nicht prüfen konntest.
5. **Tracker nachführen**: Stand des Videos, neue Entscheidungen, erledigte und neue offene Fragen.

## Selbst prüfen, bevor der Eigentümer es sieht

Was du selbst hättest sehen können, soll er nicht finden müssen. Der Lauf legt dafür je Szene einen Streifen mit
Einzelbildern ab: `videos-out/<name>/kontakt-1.png` und folgende. Sieh dir jeden an.

Einen Teil prüft der Lauf selbst: Regeln, die sich an einem Text auf dem Bildschirm festmachen lassen, stehen in
`scripts/videos/regelpruefung.js`, und ein Verstoß bricht die Aufnahme ab („Regel R1 verletzt: … steht im Bild“).
Das fängt nur, was schon einmal aufgefallen ist. Den Blick auf die Bilder ersetzt es nicht.

- **Jede Regel aus `regeln.md` einzeln durchgehen**, jeweils an ihrer Zeile „Prüfen“. Am Bild, nicht am Code: Dass
  die Demo-Daten die Rolle setzen, heißt nicht, dass im Bild nichts mehr steht, was nur ein Admin sieht.
- **Passt jede Szene zu ihrem Satz?** Zeigt das Bild, was die Einblendung sagt, und ist der Zustand richtig
  (Zähler, Portionen, geöffnete Ansicht)?
- **Meldungen des Laufs lesen**: „gesprochen wird … statt …“ (die Stimme sagt etwas anderes als den Text),
  „Einblendung … ist zu lang“, „Seitenfehler“, „Die App wollte fremde Adressen laden“.
- **Neuer Bildschirm im Video?** Dann im Code nachsehen, was Rolle und Schalter dort steuern (`rechteAm` in
  `src/components/rezeptansicht/rechte.js`, die `can…`-Funktionen und `ROLE_PERMISSIONS_DEFAULT` in
  `src/utils/userManagement.js`). Im Emulator kann etwas sichtbar sein, das ein Mitglied im echten Betrieb nie sieht,
  weil dort Daten fehlen, die es live immer gibt. Beispiel: „Ablauf prüfen“ erscheint dem Autor, solange kein Ablauf
  berechnet ist – live ist er das fast immer, in frischen Testdaten nie.
- **Ladezustände und Leerbilder**: Steht „Wird geladen …“ länger als einen Augenblick, fehlt ein Foto, ist ein Text
  abgeschnitten?

Den Klang der Stimme kannst du nicht beurteilen, nur den gesprochenen Text (der Lauf wandelt jede Sprachdatei zurück
in Text und vergleicht). Sag das bei der Abgabe, solange der Eigentümer die Stimme nicht ausdrücklich bestätigt hat.

**Nichts verstecken.** Die Videos zeigen die echte App. Stört etwas im Bild, wird die Ursache behoben (Rolle,
Demo-Daten, Drehbuch) – nie per CSS ausgeblendet, überdeckt oder weggeschnitten. Sonst sieht der Zuschauer später
in der App etwas anderes als im Video.

## Aus Anpassungswünschen lernen

Jede Rückmeldung des Eigentümers zu einem Video ist ein Wunsch: „soll … sein“, „zeigst du auch …“, „zu schnell“,
„gefällt mir nicht“, aber auch „passt so“. Eine Nachricht enthält oft mehrere; gehe mit jedem einzeln so um:

1. **Wortlaut festhalten.** Du brauchst ihn für den Eintrag; an ihm lässt sich später prüfen, ob die Auslegung
   stimmt.
2. **Einordnen.** Geht es darum, *wie* die Videos aussehen, klingen oder aufgebaut sind, oder darum, *was* in
   ihnen zu sehen sein darf (Rolle, Daten, Zustand der App)? Dann gilt es für alle Videos und wird eine Regel. Geht
   es darum, was *dieses eine* Video zeigt (Reihenfolge, welches Rezept, welcher Satz)? Dann gehört es nur ins
   Drehbuch. Im Zweifel als Regel aufnehmen und dem Eigentümer sagen, dass du es so verstanden hast: Eine Regel zu
   viel korrigiert er mit einem Satz, eine vergessene muss er wiederholen.
3. **Die Ursache beheben, nicht die Stelle.** Warum zeigte das Video das? Liegt es an Demo-Daten, Rolle, Aufnahme
   oder Schnitt, dann dort ändern (`scripts/videos/`), damit es für jedes Video gilt. Suche dabei nach Geschwistern
   des Fehlers: Wer „Index“ und „Ablauf prüfen“ als Admin-Elemente nennt, meint alle Admin-Elemente.
4. **Die Regel eintragen – sofort, vor der Neuaufnahme.** In `regeln.md`, in der Form, die dort am Anfang steht.
   Nicht am Ende der Sitzung und nicht erst auf Nachfrage: Bricht die Sitzung vorher ab, wäre der Wunsch verloren,
   und er müsste ihn wiederholen. Widerspricht der Wunsch einer bestehenden Regel, wird diese geändert (mit Datum),
   nicht eine zweite danebengestellt – der neueste Wunsch gilt.

   Lässt sich die Regel an einem Text festmachen, der nie im Bild stehen darf, trag ihn zusätzlich in
   `scripts/videos/regelpruefung.js` ein. Eine Regel in `regeln.md` hängt daran, dass jemand sie liest und beachtet;
   eine in der Prüfung lässt den Lauf scheitern, auch bei einem Video, an das heute niemand denkt.
5. **Neu aufnehmen und am Bild prüfen**, dass der Wunsch erfüllt ist. Eine neue Regel betrifft auch die schon
   gedrehten Videos: gleich mit aufnehmen oder im Tracker als „neu aufnehmen“ vermerken.
6. **Dem Eigentümer in einem Satz sagen, was du dir gemerkt hast** – und wo du anders ausgelegt hast, als es
   wörtlich dastand. Beispiel: „Gemerkt für alle Videos: Sicht der Rolle Edit. ‚Ablauf prüfen‘ hing nicht an der
   Rolle, sondern an fehlenden Daten; die Demo-Daten haben jetzt einen berechneten Ablauf.“

Was dabei zählt:

- **Wunsch und Deutung trennen.** Der Wortlaut ist seine Entscheidung, dein Schluss daraus ist eine Annahme. Steht
  im Eintrag unter „Deutung“, kann er sie bestätigen oder verwerfen. Ist ein Wunsch auf zwei Arten lesbar und führen
  beide zu sichtbar anderen Videos, setze die naheliegende um und nenne die andere – eine Neuaufnahme ist billiger
  als eine Rückfrage, auf die er warten muss.
- **Auch Zustimmung ist ein Wunsch.** Sagt er ausdrücklich, dass etwas passt (Stimme, Tempo, Aussehen), wandert es
  in `regeln.md` von den Ausgangswerten zu den Regeln. So ändert ein späterer Lauf es nicht ohne Not.
- **Ein Wunsch an die App ist kein Wunsch ans Video.** „Der Knopf soll anders aussehen“ kann heißen: im Video einen
  anderen Zustand zeigen – oder die App ändern. Das Zweite ist eine eigene Aufgabe nach den Projektregeln
  (`AGENTS.md`). Sag, wie du es verstanden hast.
- **Eine Ausnahme braucht seinen Auftrag.** Soll ein einzelnes Video eine Regel brechen (ein Video über das Teilen
  muss den Knopf „↑ Teilen“ zeigen), setzt das Drehbuch sie mit `ausnahmen: { R2: 'Grund' }` aus. Das ist seine
  Entscheidung, nicht deine: vorschlagen und erst nach seinem Ja eintragen.
- **Ein Wunsch an die Arbeitsweise ändert diese Datei.** „Zeig mir erst das Drehbuch“ oder „schick immer auch die
  Fassung ohne Rahmen“ betrifft nicht die Videos, sondern den Ablauf oben: dort ändern.
- **Technische Lehren gehören woandershin.** Was du über die Aufnahme lernst (ein Selektor, eine Falle des
  Emulators), steht in `docs/setup/videos.md` oder als Kommentar im Skript. `regeln.md` enthält nur, was der
  Eigentümer will.

## Abschluss der Arbeit

- `regeln.md`, Drehbücher, Skripte und Tracker committen und pushen (Projektregeln in `AGENTS.md`: Lint, knip,
  Tests). Eine Regel, die nur in der Sitzung steht, ist beim nächsten Mal weg.
- Neue Sitzungen starten vom Stand in `main`. Gelernte Regeln wirken dort erst nach dem Merge. Sag das dem
  Eigentümer und frag, ob du den PR öffnen sollst; ohne Auftrag öffnest du keinen.
- Die Videos selbst (`videos-out/`) liegen nicht im Repo. Was der Eigentümer behalten soll, bekommt er als Datei.
