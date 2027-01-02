# Vorhaben: Onboarding-Videos

Tracker nach `CLAUDE.md`. Hier steht, was entschieden, was erledigt und was offen ist.
Zu Beginn jeder Arbeit daran zuerst lesen, nicht auf alte Chats verlassen. Stand: 02.01.2027 (Der Eigentümer hat
am 31.12.2026 entschieden, dass das Onboarding in der App läuft: Es startet beim ersten Öffnen einer Seite, und der
Anwender klickt sich selbst durch, `regeln.md`, R5. Die Hervorhebung ist gewählt, R4. Die Einführungen aller fünf
Seiten der unteren Leiste sind gebaut (Küche, Kochbuch, Festtafel, Kochatelier, Chefkoch & mehr), ihre Sätze sind in
den Einstellungen einrichtbar, R6. Genannt hat der Eigentümer nur die Schritte des Kochbuchs; die übrigen sind
Vorschläge, die er im Testmodus abnimmt, Abschnitt „Einführung in der App“ und Frage 13. Die frühere Einführung
des Kochateliers ist seit dem 01.01.2027 entfernt, R7. Seit demselben Tag kann eine Seite mehrere Folgen haben:
Eine neue Funktion bekommt eine eigene, und wer die Seite kennt, sieht nur sie, R8. Zum Testen setzen Admins und
Moderatoren in den persönlichen Daten mit „Intro erneut anzeigen“ zurück, was ihr Konto gesehen hat, R9; der Schalter
„Einführungen immer zeigen“ vom selben Tag ist wieder entfernt. Von einem Schritt zum nächsten blendet eine
Einführung weich über, R10. Seit dem 01.01.2027 beginnt jedes neue Video mit einem Ablaufplan, den der Eigentümer
freigibt (Skill, „Erst der Ablaufplan, dann bauen“), und offene Fragen und Empfehlungen bekommt er als
Auswahlfragen. Den ersten Plan, eine Einführung am Menü oben rechts mit einem Schritt, hat er nicht freigegeben:
Seine Bildschirmfotos der Einrichtung sollen hinein. Den zweiten (fünf Schritte, drei mit seinen Bildern) hat er am
01.01.2027 freigegeben. Er hat zuerst die Frage geändert, die der Kurzbefehl beim Einrichten stellt, und den neuen
Link geschickt; der ist seit dem 01.01.2027 live (PR #4101, v2.230.1). Danach kamen seine neuen Fotos, und die
Einführung am Menü ist am selben Tag gebaut, R11: Abschnitt „Einführung in der App“, „Ablaufplan 2“ und „Geprüft am
Menü“. In `main` ist sie seit PR #4102 (01.01.2027, v2.231.0), geöffnet auf sein „Ja, öffnen und mergen“ im
Auswahl-Dialog vom selben Tag; abgenommen ist sie nicht. Als Nächstes kommen Rezeptansicht und Menüansicht (sein
Auftrag vom 01.01.2027): Zuerst bestätigt er die Stellen, die Claude ihm als Auswahl vorlegt, dann folgt je
Einführung ein Ablaufplan zur Freigabe; Abschnitt „Einführung in der App“, „Stellen zur Auswahl“, und Frage 20.
Gewählt hat er am selben Tag: am Rezept neun Stellen, am Menü vier. Die Ablaufpläne 3 und 4 dazu hat er am 01.01.2027
freigegeben (Frage 21). Die Rezeptansicht ist am selben Tag gebaut, drei kurze Folgen an drei geöffneten Rezepten:
Abschnitt „Einführung in der App“, „Ablaufplan 3“ („Gebaut“, „Anders als im Plan“) und „Geprüft an der
Rezeptansicht“. Was Claude dabei anders entschieden hat als im Plan, hat er am 01.01.2027 im Auswahl-Dialog
bestätigt („Alle vier so lassen“). In `main` ist sie seit PR #4103 (01.01.2027, v2.232.0), von ihm im selben Dialog
freigegeben („Ja, öffnen und mergen“); am iPhone abgenommen ist sie nicht (Frage 22). Danach hat er die
Einführungen von Kochbuch und Festtafel um je einen Schritt ergänzen lassen, den runden Knopf zum Anlegen: Ablaufplan
5, am 01.01.2027 freigegeben und gebaut (PR #4104), am iPhone nicht abgenommen (Frage 23). Ebenso die Küche um das
Plus an „Meine Kochideen“: Ablaufplan 6, am selben Tag freigegeben und gebaut (PR #4105, Frage 24). Auf sein „Baue
jetzt das Onboarding-Video für die Menüdetailansicht“ ist am 01.01.2027 auch die Menüansicht nach Ablaufplan 4 gebaut,
am iPhone nicht abgenommen (PR #4106, Frage 25). Dazu kamen im Kochbuch zwei Schritte am Ende, die Suche schließen und den
Filter mit langem Drücken lösen: Ablaufplan 7, am selben Tag freigegeben und gebaut, nicht abgenommen (PR #4106, Frage 26).
Am selben Tag ist er die Rezeptansicht am iPhone zum ersten Mal durchgegangen und hat vier Wünsche geschickt: Der
Schritt an den Portionen soll erst erscheinen, wenn die Stelle mittiger steht (R13, neu), und in den drei Schritten,
die ein Fenster schließen, soll das Fenster scharf dastehen, die Erklärung darüber oder darunter (R12, geändert). Die
Korrektur ist gebaut und geprüft, auch am Fenster der Menüansicht: Abschnitt „Einführung in der App“, „Korrektur nach
dem ersten Durchgang am iPhone“. Was Claude dabei entschieden hatte, hat er am 01.01.2027 im Auswahl-Dialog
beantwortet (Frage 27): Die niedrigere Karte bleibt, und die Höhengrenze von Kochtagebuch und Bewertung gilt nur in
der Einführung. Den Pull Request dafür hat er im selben Dialog freigegeben („Ja, öffnen und mergen“): PR #4107
vom 01.01.2027. Am iPhone abgenommen ist die Korrektur nicht.
Auf seinen Auftrag vom 01.01.2027 gibt es einen Fahrplan: was an den bestehenden Einführungen fehlen könnte und
welche Seiten eine neue bekommen könnten, je Stelle mit Empfehlung (Abschnitt „Fahrplan“, ein Vorschlag, nichts
davon entschieden, Fragen 28 bis 31). Der Skill ist am selben Tag nachgezogen: wie eine Einführung gebaut und
geprüft wird. Danach gefragt, hat er am selben Tag im Auswahl-Dialog geantwortet: zuerst Lücken schließen, und zwar
auf „Chefkoch & mehr“ die Kacheln „Meine Küchenstars“, „Mein Netzwerk“ und „Meine Mise en Place“ (Fragen 28 und 29);
die Rolle Bearbeiten hat im echten Projekt die Küche mit der unteren Leiste, das Sortier-Karussell und Website-Import
oder Scan (Frage 3). Skill und Fahrplan sind in `main` seit PR #4109 (01.01.2027, Merge 5f215a9a), geöffnet auf
sein „Ja, öffnen und mergen“. Ablaufplan 8 dazu hat er am selben Tag freigegeben („Ja, so bauen“; „Mein Netzwerk“ als
„Eigene kurze Folge“, Frage 32), und er ist gebaut und geprüft: zwei Schritte mehr auf „Chefkoch & mehr“ und die
Folge `chefkoch-netzwerk`. In `main` seit PR #4110 (01.01.2027, Merge a80a324d), geöffnet auf sein „Ja, öffnen und
mergen“. Am iPhone abgenommen ist das nicht (Frage 33). Am selben Tag kam sein Wunsch zum Kochatelier: In der Einführung sollen die
Wische nichts speichern, es sollen drei sein, je Richtung einer, und besser erklärt. Ablaufplan 9 dazu hat er am
selben Tag freigegeben („Vor dem Wisch, so bauen“, „Dieselbe Karte kommt zurück“, Frage 34), und er ist gebaut und
geprüft: Abschnitt „Einführung in der App“, „Ablaufplan 9“ („Gebaut“, „Anders als im Plan“) und „Geprüft am
Kochatelier“. In `main` seit PR #4112 (01.01.2027, Merge 98600d8f), geöffnet auf sein „Ja, öffnen und mergen“ vom
selben Tag (Frage 37). Am iPhone abgenommen ist es nicht (Frage 36). Im selben Dialog hat er zum Kochbuch gewählt: „Auch nicht speichern“ (die Wahl
der Liste soll in der Einführung kein Rezept in eine Liste legen). Ablaufplan 10 dazu hat er am 01.01.2027
freigegeben („Auswahl öffnet, nichts gespeichert“; am Favoriten der Rezeptansicht „Tipp zählt nur“, Frage 35), und
er ist gebaut und geprüft: Abschnitt „Einführung in der App“, „Ablaufplan 10“ („Gebaut“, „Anders als im Plan“) und
„Geprüft an Kochbuch und Favorit“. In `main` seit PR #4113 (01.01.2027, Merge 75410c62), geöffnet auf sein „Ja,
öffnen und mergen“ vom selben Tag (Frage 38). Am iPhone abgenommen ist es nicht (Frage 39).
Spät am selben Abend, mit einem Bildschirmfoto des Ateliers an seinem iPhone: „Es fehlt noch der FAB Button unten
rechts. Dieser führt zu den eigenen Kandidaten, die für 7 Tage dort angezeigt werden bevor sie wieder im Stapel
landen“ (`regeln.md`, R3). Gelesen als der runde Knopf „Zum Tagesmenü“. Zu Ablaufplan 11 dazu hat er am selben Abend
im Auswahl-Dialog einen eigenen Weg genannt: „Baue für die Folge einen 100% identischen FAB Button nach, der aber
nichts öffnen“ (`regeln.md`, R14; Abschnitt „Einführung in der App“, „Ablaufplan 11“; Frage 40). Der Schritt ist
gebaut und geprüft: dort „Gebaut“ und „Anders als im Plan“, dazu „Geprüft am Knopf „Zum Tagesmenü““. Am 02.01.2027
im Auswahl-Dialog entschieden: Der Schritt kommt weiter in jeder Liste, und sein Satz nennt die gemeinsame Liste
(„Satz nennt gemeinsame Liste“, Frage 43). In `main` mit PR #4114 vom 02.01.2027, geöffnet auf sein „Ja, öffnen und
mergen“ vom selben Tag (Frage 41). Am iPhone abgenommen ist er nicht (Frage 42).
Am 02.01.2027 hat er gewählt, zuerst die zwei Prüfpunkte des Fahrplans an der App ansehen zu lassen (Frage 44):
Beide sind bestätigt, der Befund steht im „Fahrplan“, „Die zwei Prüfpunkte, an der App angesehen“. Was daraus folgt,
hat er am selben Tag gewählt (Fragen 45 bis 48; `regeln.md`, R15; „Einführung in der App“, „Ablaufplan 12“).
Ablaufplan 12 ist am 02.01.2027 gebaut und an der laufenden App geprüft (PR #4115).
Ablaufplan 13 (Kochmodus, dazu der Multikochmodus als Übung mit zweitem Rezept) ist am 02.01.2027 freigegeben, in zwei
Teilen: zuerst die Folge des Kochmodus, dann die Übung. Teil 1, die Folge des Kochmodus mit drei Schritten, ist am
selben Tag gebaut und an der laufenden App geprüft: Abschnitt „Einführung in der App“, „Ablaufplan 13, ergänzt“
(„Gebaut, Teil 1“, „Geprüft, Teil 1“). In `main` mit PR #4116 vom 02.01.2027, geöffnet auf sein „Ja, öffnen und
mergen“ vom selben Tag (Frage 54); am iPhone nicht abgenommen (Frage 55). Teil 2, die Übung des Multikochmodus
(eigene Folge mit drei Schritten, nur mit dem Schalter „parallel kochen“ der Rolle), ist am selben Tag gebaut und an
der laufenden App geprüft („Gebaut, Teil 2“, „Geprüft, Teil 2“). In `main` mit PR #4117 vom 02.01.2027, geöffnet
auf sein „Ja, öffnen und mergen“ vom selben Tag (Frage 57); am iPhone nicht abgenommen (Frage 58).
Beim Prüfen fiel ein Fehler der Kochsitzung auf, der mit der Einführung nichts zu tun hat: Er steht auf seinen Wunsch
als Befund P89 im Tech-Check-Dashboard (Frage 59, „Nebenbefunde“), behoben ist er nicht.
Als Nächstes hat er die Einkaufsliste gewählt (Frage 60) und am 02.01.2027 ihre Stellen (Frage 61): abhaken, „Habe
ich immer da“, „Bring!“. Ablaufplan 14 dazu hat er am 02.01.2027 freigegeben (Frage 62). Gebaut und an der laufenden
App geprüft ist er am selben Tag („Ablaufplan 14“, „Gebaut“, „Geprüft“). In `main` mit PR #4118 vom 02.01.2027
(Merge 94d75466), geöffnet auf sein „Ja, öffnen und mergen“ vom selben Tag (Frage 63); am iPhone nicht abgenommen
(Frage 65).
Beim Prüfen fiel auf, dass am kleinsten Handy (320 px breit) der aufgeklappte Abschnitt „Habe ich immer da“ die
Liste verdrängt, auch ohne Einführung: Er steht auf seinen Wunsch als Befund M33 im Tech-Check-Dashboard (Frage 64,
„Nebenbefunde“), behoben ist er nicht.
Als Nächstes hat er „Kochatelier: Tagesmenü“ gewählt (Frage 67) und am 02.01.2027 fünf Stellen dazu („Die Stellen
des Tagesmenüs“, Frage 72): die Kacheln, „…“ an der Kachel, „Zurück zum Swipestapel“ und den Filter für eine andere
Liste und für alle Listen. Ablaufplan 15 dazu hat er am 02.01.2027 freigegeben (Frage 73), mit einem Schritt am
Filter. Gebaut und an der laufenden App geprüft ist er am selben Tag („Ablaufplan 15“, „Gebaut“, „Geprüft“). Seine
sieben Sätze stehen im neuen Stil (nächster Absatz; „Ablaufplan 15“, „Die Sätze im neuen Stil“), von ihm so bestätigt
(Fragen 78 und 79). In `main` mit PR #4120 vom 02.01.2027 (Merge 39dd4cec, v2.245.0), geöffnet auf sein „Ja, öffnen
und mergen“ vom selben Tag (Frage 74); am iPhone nicht abgenommen (Frage 75).
Als Nächstes hat er „Rezept erstellen“ gewählt (Frage 77) und am 02.01.2027 fünf Stellen dazu („Die Stellen des
Rezeptformulars“, Frage 84): „Private Liste“, „Webimport“ und „Fotoscan“, die Zeile einer Zutat, „#“ in einer Zutat
und den runden Knopf „Speichern“. Ablaufplan 16 dazu hat er am selben Tag freigegeben (Frage 85), das „#“ als Übung
mit der echten Rezeptsuche; der Bau ist begonnen, ohne Pull Request. Mit ihm behebt Claude zwei Dinge an der App, die
dabei auffielen: die Wahl „Keine (öffentlich)“ ohne Wirkung und die alten Knopfnamen in der Hilfe.
Daneben stehen Technik und Skill für aufgenommene Filme, es gibt zwei, Kochbuch und Kochmodus, beide nicht
abgenommen; ob sie weiterlaufen, ist offen, Frage 9).

Ebenfalls am 02.01.2027, in einem Chat mit Claude außerhalb des Repos, hat er alle Sätze der Einführungen
überarbeiten lassen: Ein Satz beschreibt seine Stelle jetzt, statt zum Tippen aufzufordern (`regeln.md`, R16;
Abschnitt „Einführung in der App“, „Neuer Stil der Sätze“; Fragen 68 bis 71). Die 61 Sätze, die ihm vorlagen, hat
er am selben Tag freigegeben; umgesetzt sind sie in Deutsch, Englisch und Französisch, dazu die vier Sätze der
Einkaufsliste, die er in der neuen Fassung noch nicht gelesen hat (Frage 70). In `main` mit PR #4119 vom 02.01.2027,
geöffnet auf sein „Freigegeben, weiter bis PR“ und gemergt erst nach seinem Ja dazu (Frage 69). Am iPhone abgenommen
ist nichts davon (Frage 71).

Am Nachmittag desselben Tages kamen nach einem Durchgang am iPhone drei Wünsche, mit einem Bildschirmfoto der Küche und
zwei Aufnahmen der Menüansicht: Das Abdunkeln ist oben abgeschnitten, die Rahmen stehen noch in der nächsten Szene, und
die Knöpfe der Menüansicht blitzen beim Tippen grau auf (`regeln.md`, R4 und R10). Die Korrektur ist gebaut und geprüft:
Abschnitt „Einführung in der App“, „Korrektur nach seinen Aufnahmen vom 02.01.2027“. Auf seine Antworten im
Auswahl-Dialog hin ist der Streifen oben auch bei den Fenstern der App abgedunkelt, und die Übung des Multikochmodus geht
nach der Wahl des Rezepts sofort weiter (Fragen 81 bis 83). In `main` mit PR #4121 vom 02.01.2027; am iPhone nicht
abgenommen (Frage 80).

**Ziel:** Mitglieder lernen die App kennen, je Seite eine kurze Einführung (`regeln.md`, R3 und R5): in der App
selbst, beim ersten Öffnen der Seite, zum Selbst-Durchklicken. Aufgenommene Filme derselben Seiten entstehen per
Skript aus der laufenden App und lassen sich nach jeder Änderung der Oberfläche mit einem Befehl neu aufnehmen.

**Fertig, wenn:** offen. Hängt an der Liste der Seiten (offene Frage 2).

**Grenzen:** Aufgenommen und geprüft wird die App im Browser gegen die Emulatoren, kein iPhone: keine Systemdialoge
(Teilen-Menü, „Zum Home-Bildschirm“, Kurzbefehle, das Auswahlfenster einer Liste). Was nur ein iPhone zeigt, prüft
der Eigentümer im Onboarding-Testmodus.

**Arbeitsweise:** Skill `.claude/skills/onboarding-videos/`. Er beschreibt den Ablauf, die Selbstprüfung vor der
Abgabe und wie aus jedem Anpassungswunsch des Eigentümers eine Regel wird. Die Regeln für alle Videos stehen dort in
`regeln.md` und nur dort; dieser Tracker wiederholt sie nicht.

**Code:** `scripts/videos/` (`run.sh` startet alles, `dreh.js` führt Regie, `aufnahme.js` nimmt auf, `schnitt.js`
schneidet, `gemini.js` holt die Fotos, `demoDaten.js` legt die Demo-Daten samt den echten Icons und Listen an,
`regelpruefung.js` bricht eine Aufnahme ab, die eine Regel des Eigentümers verletzt, Drehbücher in `filme/`).
Die Icons und Logos lädt `scripts/ladeIcons.js`.
Technik, Aufbau eines Drehbuchs und Fallen: `docs/setup/videos.md`.

## Entschieden

| Thema | Entscheidung |
|---|---|
| Lernender Skill (31.12.2026, Eigentümer) | „Erstelle einen Skill, der für Onboarding Videos genutzt wird und der immer dazu lernt auf Basis meiner Anpassungswünsche“. Umgesetzt als Skill im Repo mit `regeln.md`: Gelernt ist, was dort steht und gemergt ist. |
| Wünsche an die Videos (31.12.2026, Eigentümer) | Sicht der Rolle Edit, Teilen-Knopf als Share-Symbol: `regeln.md`, R1 und R2. |
| Ein Video je Seite, kurz (31.12.2026, Eigentümer) | „Videos sollen immer nur kurz das zeigen, was auf einer Seite zu sehen ist“, mit dem Kochbuch als Beispiel und vier Punkten dafür: `regeln.md`, R3. Die Probe „Vom Rezept in den Kochmodus“ führte über vier Seiten; an ihre Stelle tritt ein Video nur zum Kochmodus. Die Reihe ist damit eine Liste von Seiten, nicht von Funktionen (unten). |
| Erklärten Bereich hervorheben (31.12.2026, Eigentümer) | Er wollte den erklärten Bereich „besser hervorgehoben“ sehen, ließ sich drei Vorschläge machen und wählte: „Ich möchte die abgedunkelte blurred Variante mit Rahmen“. `regeln.md`, R4. |
| Onboarding in der App, selbst durchklicken (31.12.2026, Eigentümer) | „Das Video soll starten, wenn ein Anwender das erste Mal eine Seite öffnet und das Onboarding Video noch nie gesehen hat. Er soll durch eigene Klickgesten selbst durch das Video navigieren, soll aber immer nur auf die hervorgehobenen Stellen Klicken können.“ Dazu die Folge für das Kochbuch und: „Beachte die bestehende Logik in den Einstellungen: Testmodus im Reiter Allgemein und Funktionen nach Berechtigungen“. Voller Wortlaut und Deutung: `regeln.md`, R5. Damit ist offene Frage 1 beantwortet. |
| Erklärungstexte einrichtbar (31.12.2026, Eigentümer) | „Baue die Erklärungstexte einrichtbar.“ `regeln.md`, R6. |
| Neuer Stil der Sätze (02.01.2027, Eigentümer) | „Stelle mir alle Texte der Onboarding Videos zusammen. Ich möchte sie mit dir überarbeiten.“ In fünf Schritten, die er vorgab: zusammenstellen, seine Beispiele im neuen Stil, alle Sätze danach überarbeiten, seine Freigabe, zuletzt der Skill. Gelesen: die Sätze der Einführungen in der App, nicht die Einblendungen der zwei Filme. Sein Stil, an acht eigenen Beispielen: Ein Satz beschreibt seine Stelle, statt zum Tippen aufzufordern; dazu „Swipe“ statt „Wische“, „Sammlung“ statt „Liste“, „Viel Spaß!“ am Ende einer Folge und „Jetzt nur zum Üben.“ in einer Übung. Zur ersten Fassung: „Du verwendest zu häufig "Hier"“; zur zweiten: „Tonalität ist gut“ und im Auswahl-Dialog „Freigegeben, weiter bis PR“. Voller Wortlaut und Deutung: `regeln.md`, R16. Umgesetzt am selben Tag (Abschnitt „Einführung in der App“, „Neuer Stil der Sätze“). |
| Die nächsten Seiten (31.12.2026, Eigentümer) | „Mache danach mit der Startseite weiter, dann das Atelier, dann die Festtafel, dann die Chefkochseite, jeweils einzelne Videos“. Gelesen: Nach dem Kochbuch bekommen die Küche (Startseite), das Kochatelier, die Festtafel und „Chefkoch & mehr“ je eine eigene Einführung in der App (R5; „Video“ nennt er sie weiterhin), gebaut in dieser Reihenfolge. Welche Handgriffe jede zeigt, hat er nicht gesagt: Vorschlag von Claude (Abschnitt „Einführung in der App“). Damit ist offene Frage 2 für diese fünf Seiten beantwortet. |
| Frühere Einführung des Ateliers entfernen (01.01.2027, Eigentümer) | „Das alte Onboardingvideo für das Atelier soll entfernt werden.“ Gelesen: die ganze frühere Folge hinter dem Testmodus (Hinweis an der Leiste, Seite der Speisekategorien, Swipe-Training, „Nach dem Kochen“), nicht nur ihr erstes Bild. Das Atelier hat nur noch die Einführung nach R5. `regeln.md`, R7. |
| Neue Funktion: eigene Folge (01.01.2027, Eigentümer) | „Folgendes Szenario: ich führe ein neues Feature ein und möchte dazu ein Onboarding-Video bereitstellen. Dann sollen Anwender, die die restlichen Onboarding-Sequenz bereits gesehen haben, nur die neue Sequenz angezeigt bekommen. Anwender die noch kein Onboarding-Video gezeigt bekommen haben, sollen beide Sequenzen nacheinander angezeigt bekommen“. Gelesen: je Seite mehrere Folgen, „gesehen“ je Folge. `regeln.md`, R8; gebaut am 01.01.2027 (Abschnitt „Einführung in der App“, „Folgen je Seite“). |
| Zum Testen: „Intro erneut anzeigen“ (01.01.2027, Eigentümer) | „Korrektur: das Boolean "Einführungen immer zeigen" soll entfernt werden. Dafür soll ein Button "Intro erneut anzeigen" alle gesehen Flags an den einzelnen Videos zurücksetzen, so dass beim nächsten Öffnen einer Page die Videos wieder alle angezeigt werden.“ Das ändert seinen Wunsch vom Morgen desselben Tages („Um die Onboarding Videos besser testen zu können benötige ich am Anwender eine Einstellung, die bewirkt, dass die Videos nie als bereits gesehen gewertet werden. Diese Einstellung kann für Moderatoren und Admins gerne in den persönlichen Einstellungen erfolgen“), aus dem der Schalter „Einführungen immer zeigen“ geworden war (PR #4099). Gelesen: Der Knopf steht, wo der Schalter stand, für Admins und Moderatoren, und leert die Liste der gesehenen Folgen am eigenen Profil; jede Einführung erscheint danach einmal wieder. `regeln.md`, R9. |
| Weicher Übergang zwischen den Schritten (01.01.2027, Eigentümer) | „Der Übergang zwischen den einzelnen Schritten eines Videos ist zu hart, hier soll leicht gefadet werden“. Gelesen: Die erledigte Stelle schließt sich, Rahmen und Satz blenden aus und an der nächsten Stelle wieder ein; der abgedunkelte Grund bleibt dabei stehen, und die Einführung wird nicht langsamer. `regeln.md`, R10. |
| Einführung am Menü: nur „Kurzbefehl installieren“, mit seinen Bildschirmfotos (01.01.2027, Eigentümer) | „Erstelle als Nächstes eine Anleitung bei Klick auf das 3-Strich Menü, hier soll nur Kurzbefehl installieren erklärt werden“, dazu vier Bildschirmfotos der Einrichtung am iPhone (iCloud-Seite „Kurzbefehl erhalten“, Kurzbefehle-App „Kurzbefehl konfigurieren“, die Frage nach dem Kurzbefehl-Schlüssel, der eingefügte Schlüssel). Claude las die Bilder zuerst nur als Wissen für den Satz (Plan 1, ein Schritt). Seine Antworten im Auswahl-Dialog am selben Tag: zum Plan „Erst ändern“; zu den Bildern „Baue die Screenshots in das Onboarding Video für Kurzbefehl installieren ein“; wer schon einen Schlüssel hat, bekommt die Einführung nicht („Nur ohne Schlüssel“); der lange Satz. Ablaufplan 2 hat er am selben Tag im Auswahl-Dialog freigegeben: „Ja, so bauen“; Ende: „Echter Tipp am Eintrag“; Englisch und Französisch: „Deutsche Fotos“; die Frage im Kurzbefehl: „Erst Frage ändern“, gebaut wird also erst mit seinem neuen Foto und dem Link. Kurz darauf schickte er den Link des neu geteilten Kurzbefehls und schrieb: „Sobald der neue Kurzbefehl in der App verfügbar ist, schicke ich dir neue Fotos“. Der Link ging deshalb vor der Einführung in die App und ist seit dem 01.01.2027 live (PR #4101, v2.230.1). Am selben Tag schickte er sechs neue Bildschirmfotos, ohne Text dazu: die App mit der Meldung zum kopierten Schlüssel, die iCloud-Seite beim Laden, die iCloud-Seite mit „Kurzbefehl erhalten“, die Kurzbefehle-App mit „Kurzbefehl konfigurieren“, die Aufforderung „Füge den kopierten Schlüssel ein.“ mit leerem Feld und dieselbe mit eingefügtem Schlüssel. Gelesen: Die drei, die zu den Bildschritten des freigegebenen Plans gehören (das dritte, vierte und fünfte), ersetzen die alten; das sechste zeigt einen echten Schlüssel und kommt nicht ins Repo; die ersten beiden stehen in keinem Schritt des Plans. Seine Antworten im Auswahl-Dialog nach dem Bau (01.01.2027): zum Pull Request „Ja, öffnen und mergen“; zu den übrigen Fotos „Bei drei bleiben“ (Frage 18); zum Schlüssel auf dem sechsten Foto „Neuen erzeugen“. `regeln.md`, R3 (erweitert) und R11; Ablaufplan 2 im Abschnitt „Einführung in der App“; gebaut am 01.01.2027, PR #4102. |
| Rezeptansicht und Menüansicht: erst die Stellen zur Auswahl (01.01.2027, Eigentümer) | „Jetzt erstelle Onboarding-Videos für die Rezeptdetailansicht und die Menüdetailansicht. Bevor du das machst, bitte erst einmal per Select-Antwort die Bereiche, Buttons etc., die du erklären würdest, und ich bestätige dir dann, was davon relevant ist.“ Gelesen: zwei neue Einführungen in der App (R5), eine für die Rezeptansicht, eine für das geöffnete Menü der Festtafel. Vor dem Ablaufplan legt Claude ihm die Stellen als Mehrfachauswahl vor, er bestätigt, was zählt; der Plan entsteht aus dem Bestätigten und braucht wie immer seine Freigabe. Gelesen auch als Arbeitsweise für jede weitere Seite, deren Punkte er nicht selbst nennt (Skill, „Erst der Ablaufplan, dann bauen“; `regeln.md`, R3); die andere Lesart wäre: nur für diese beiden. Vorgelegt am 01.01.2027, und er hat am selben Tag gewählt; gleich danach, mit einem Bildschirmfoto seiner Rezeptansicht: „Bitte auch Rezept veröffentlichen und Kochtagebuch am Rezept“. Alles im Abschnitt „Einführung in der App“, „Stellen zur Auswahl“. |
| Kochbuch und Festtafel: der Knopf zum Anlegen (01.01.2027, Eigentümer) | „Ergänze das Onboarding Video für die Rezeptübersicht und Menüübersicht um einen Schritt der den Rezept erstellen/Menü erstellen Button unten rechts erklärt. Der Schritt soll genauso aufgebaut sein, wie der Erklärungsschritt für Rezept bearbeiten in der Rezeptdetailansicht“. Gelesen: „Rezeptübersicht“ ist das Kochbuch, „Menüübersicht“ die Festtafel; je ein Schritt am runden Knopf mit dem Plus, der Tipp zählt nur (`regeln.md`, R12). Der Schritt kommt in die bestehende Folge der Seite, nicht in eine eigene (R8): Er schreibt „um einen Schritt“, und der Knopf ist keine neue Funktion. Ablaufplan 5 (Abschnitt „Einführung in der App“) hat er am selben Tag im Auswahl-Dialog freigegeben: im Kochbuch „Vor der Suche, so bauen“, auf der Festtafel „Vor „Menü öffnen“, so bauen“, zum Pull Request „Ja, öffnen und mergen“. |
| Küche: das Plus an „Meine Kochideen“ (01.01.2027, Eigentümer) | Mit einem Bildschirmfoto seiner Küche: „Erstelle auf dieser Seite ebenfalls einen Schritt im bestehenden Video für den Klick auf das + im Kochideenkarussell“. Gelesen: „ebenfalls“ wie am selben Tag in Kochbuch und Festtafel, also ein Schritt am Plus neben der Überschrift, der Tipp zählt nur (`regeln.md`, R12). „Im bestehenden Video“: in die Folge der Küche, keine eigene. Das gleiche Plus an „Meine Alltagsklassiker“ hat er nicht genannt, es bekommt keinen Schritt. Ablaufplan 6 im Abschnitt „Einführung in der App“. |
| Kochbuch: langes Drücken löst den Filter (01.01.2027, Eigentümer) | „Ergänze noch, dass Longpress auf den Suchfilterbutton in Rezeptdetailansicht den Filter auflöst“. Gelesen: Die Rezeptansicht hat keinen solchen Knopf, gemeint ist der Such-Knopf der Rezeptübersicht (Kochbuch). Langes Drücken setzt dort die Filter schon heute zurück, es fehlte in der Einführung. Ablaufplan 7 (Abschnitt „Einführung in der App“) hat er am selben Tag im Auswahl-Dialog freigegeben: „Zwei Schritte, so bauen“. |
| Filter lösen heißt alle Filter (01.01.2027, Eigentümer) | Abgeschaltete „Rezepte“ oder „Tutorials“ blieben beim langen Drücken und bei „Filter zurücksetzen“ am Rechner abgeschaltet, der Knopf zeigte weiter „Filter aktiv“. Gefragt, ob das mit behoben wird: „Ja, mit beheben“. |
| Erst der Ablaufplan, dann bauen (01.01.2027, Eigentümer) | „Baue immer zuerst einen Ablaufplan für das Video, welchen du dir freigeben lässt.“ Gesagt, als Claude die Einführung am Menü schon vorbereitete, ohne ihm den Ablauf gezeigt zu haben. Gelesen: Vor jedem neuen Video, jeder neuen Einführung oder Folge und vor jeder Änderung an ihrem Ablauf bekommt er den Plan (Beginn, Schritte mit Stelle, Satz und Wirkung, Ende, was zu entscheiden ist); gebaut wird nach seinem Ja. Was den Ablauf nicht berührt (Aussehen, Tempo, ein Fehler), geht wie bisher gleich. Steht im Skill, „Erst der Ablaufplan, dann bauen“. |
| Fragen und Empfehlungen als Auswahl (01.01.2027, Eigentümer) | „Offene Fragen oder Empfehlungen immer als Select Antwort“. Gesagt, nachdem Claude ihm Plan 1 mit drei Punkten zur Entscheidung als Text vorgelegt hatte. Gelesen: Was Claude von ihm wissen will oder ihm empfiehlt, kommt als Auswahlfrage zum Antippen, die Empfehlung zuerst; der Plan selbst steht weiter im Text. Steht im Skill („Erst der Ablaufplan, dann bauen“, „Abschluss der Arbeit“). |
| PRs betreuen und mergen (31.12.2026, Eigentümer) | „Schaue auch immer nach den PRs und merge sie“. Gelesen: Den PR aus dieser Arbeit verfolgt Claude selbst, behebt eine rote CI und mergt bei grüner. Steht im Skill unter „Abschluss der Arbeit“. Ob Claude ohne Auftrag einen neuen PR öffnen darf, hat er damit nicht gesagt. |
| Kein Ton, echte Icons und Logos (31.12.2026, Eigentümer in einer anderen Sitzung; `AGENTS.md`, PR #4095) | Die Regeln kamen nach `main`, während hier noch mit Sprecherstimme und einem gezeichneten Teilen-Symbol aufgenommen wurde. Umgesetzt am selben Tag: Stimme samt Code entfernt, Takt nach der Lesezeit der Texte, der Lauf lädt den Bestand des echten Projekts und legt ihn in die Emulatoren. Sein Wortlaut, wie die andere Sitzung ihn übermittelt hat, und die Deutung stehen in `regeln.md`. |
| Skill erprobt (31.12.2026, Claude) | Drei frische Agenten bekamen je einen erfundenen Wunsch (Tempo und Fingerpunkt; fehlende Szene und verdeckter Inhalt; Umkehr von R2). Alle trugen Wortlaut und Deutung getrennt ein, änderten die Regel an Ort und Stelle, versteckten nichts und sagten, was sie nicht prüfen konnten. Alle brauchten aber 33 bis 50 Minuten und bauten mehr als verlangt. Daraufhin ergänzt: im Skill die Tabelle „Wo was liegt“, „Klein halten“ und der Fall ohne Aufnahme; in den Skripten `finger.png`, die Zeiten je Szene, `--nur-schnitt` und die Prüfung eines Knopfs ohne Text. Die erfundenen Wünsche selbst sind verworfen und stehen nirgends. Nach der Ergänzung nicht erneut erprobt. |
| Per Skript statt von Hand (31.12.2026, Claude) | Die Videos sind Aufnahmen der laufenden App mit Demo-Daten, gesteuert von einem Drehbuch je Video. Grund: Eine Änderung kostet rund zwei Minuten, und jedes Video lässt sich nach einem Umbau der Oberfläche neu aufnehmen. Vom Eigentümer nicht ausdrücklich bestätigt. |

Alles, was Claude sonst gewählt hat (Format, Texte, Tempo, Demo-Daten), steht in `regeln.md` unter „Ausgangswerte“.

## Einführung in der App

Seit R5 ist das Onboarding eine geführte Einführung je Seite, in der App selbst (der Eigentümer nennt auch sie
„Video“). Zu sehen ist sie nur, solange der Onboarding-Testmodus an ist (Einstellungen › Allgemein) und die Rolle
die Berechtigung „Onboarding-Testmodus“ hat (Benutzerverwaltung, Funktionen nach Berechtigung; Admins haben sie
ohne Eintrag), und nur am Handy. Jedes Mitglied sieht jede Folge einer Einführung einmal (R8). Zum Testen setzen
Admins und Moderatoren das für ihr eigenes Konto zurück: mit „Intro erneut anzeigen“ in den persönlichen Daten (R9).
Admins haben denselben Knopf auch als „Einführungen für mich wieder zeigen“ in Einstellungen › Allgemein.

**Code:** `src/components/einfuehrung/`: `SeitenEinfuehrung.js` führt durch die Schritte und zeichnet die
Hervorhebung, `sperre.js` sperrt den Rest der Seite, je Seite eine Datei mit ihren Schritten, `seiten.js` zählt die
Seiten und die Schritte ihrer Folgen auf, `folgen.js` nennt die Folgen je Seite (R8), `Einfuehrung.js` lädt die
eigenen Sätze und beginnt. Vorgaben der Sätze in
`src/i18n/texte/einfuehrung.js`. Wer sie bekommt: `src/app/useSeitenEinfuehrung.js`. „Gesehen“
steht je Folge am Profil (`einfuehrungenGesehen`, eigenes Profil in `firestore.rules`). Die Einführung bedient nichts selbst
und kennt keine Daten: Sie findet ihre Stellen über Attribute, die die Seite setzt (`data-einfuehrung` u. a.), und
liest an der Seite ab, dass ein Handgriff getan ist. Welche Schritte es für jemanden gibt, steht beim Öffnen fest
(`wenn`: nach Rolle, eigenen Listen und Menüs der Festtafel). Eine neue Seite braucht also ihre Schritte-Datei, einen Eintrag
in `seiten.js`, die Sätze, in `src/app/Hauptapp.js` die Angabe, wann die Seite offen dasteht, und Bildschirme in
der Sichtprüfung (`scripts/screenshots/capture.js`: `SEITEN_EINFUEHRUNGEN` und `EINFUEHRUNG_SEITEN`; hinterlässt
ein Handgriff etwas in den Testdaten, räumt `danach` es weg; das Kochbuch geht mit `mitEinfuehrung` einen eigenen
Weg, weil es Testdaten umstellt). Was ein Schritt angeben kann, steht am Kopf von `SeitenEinfuehrung.js`. Ist die
Stelle ein Karussell, lässt sie sich wischen, obwohl die Seite sonst feststeht: Die Scroll-Sperre der Dialoge nimmt
die hervorgehobene Stelle aus (`src/hooks/useModalScrollLock.js`). Die Karte mit dem Satz steht über oder unter der
Stelle; füllt die Stelle den Bildschirm (die Karte im Kochatelier), steht sie unten in ihr. Mit `bis` reicht der
Rahmen bis zu einem zweiten Element, das der Handgriff davor geöffnet hat (die Zeitleiste unter „Mein Kochbuch“),
aber nie hinter die untere Leiste; bedienen lässt sich weiter nur die Stelle selbst. Seit der Einführung am Menü
(01.01.2027) kann ein Schritt statt einer Stelle der Seite ein Bildschirmfoto zeigen (`bild`, R11), einen Tipp
zählen, ohne dass er bei der Seite ankommt (`ohneWirkung`), und die Liste nennen, in der seine Stelle steht
(`innerhalb`): unten, „Ablaufplan 2“, „Gebaut“. Das Menü oben rechts ist keine Seite der unteren Leiste, zählt in
`seiten.js` aber wie eine: Ist es offen, ist seine Einführung dran. Seit den Wischen im Kochatelier (01.01.2027)
kann ein Schritt eine Übung sein (`uebung`): Die Einführung kennzeichnet seine Stelle, die Seite speichert dann
nicht und meldet, was geübt wurde (`uebung.js`; unten, „Ablaufplan 9“, „Gebaut“). Seit dem Knopf „Zum Tagesmenü“
(01.01.2027) kann ein Schritt eine Stelle zeigen, die die Seite noch nicht hat (`nachbau`, R14): Die Seite zeichnet
sie selbst, solange der Schritt dran ist (`nachbau.js`; unten, „Ablaufplan 11“, „Gebaut“). Seit der Übung des
Multikochmodus (02.01.2027) kann eine Übung über mehrere Schritte laufen (`uebungslauf`): Die Seite fragt, ob sie
läuft, und nimmt am Ende selbst zurück, was sie dabei verändert hat (`uebungslauf.js`; unten, „Ablaufplan 13,
ergänzt“, „Gebaut, Teil 2“). Das sind die drei Stellen, an denen eine Seite von der Einführung weiß. Seit der Folge des Kochmodus (02.01.2027) ist auch er eine
Seite in `seiten.js`: Er steht da, solange die Rezeptansicht die Kopfzeile der App ausblendet. Rollt eine Stelle
beim Wischen in einer Spur (die Schrittkarte), nennt der Schritt die Spur als `bedienbar`, sonst hält die
Scroll-Sperre den Wisch an; und mit `danach` liegt der Rahmen nach dem Handgriff um eine andere Stelle (unten,
„Ablaufplan 13, ergänzt“, „Gebaut, Teil 1“). Seit der Einführung der Einkaufsliste (02.01.2027) kann auch ein
Fenster eine Seite sein, das an mehreren Stellen der App aufgeht: Es meldet selbst, wann es mit allen seinen Stellen
dasteht (`gemeldet.js`; im Schritt einer anderen Einführung meldet es nichts), und `Hauptapp.js` nennt es
vor den Seiten, über denen es liegt. Jeder Schritt zeigt dann das ganze Fenster und legt einen Ring um die Stelle
zum Tippen (unten, „Ablaufplan 14“, „Gebaut“). Seit der Einführung des Tagesmenüs (02.01.2027) meldet auf demselben
Weg auch eine Seite einen ihrer Zustände: Das Kochatelier meldet, wann das Tagesmenü einer gemeinsamen Liste dasteht
(`useMelde` in `gemeldet.js`), und `Hauptapp.js` nennt `tagesmenue` vor `atelier`. Eine Seite, die sich so meldet,
bleibt gemeldet, solange darüber liegt, was ihre Einführung am Ende öffnet: Sonst wäre in dem Augenblick die nächste
Seite der Reihe dran, und deren Einführung begänne darüber (unten, „Ablaufplan 15“, „Geklärt“).

**Sätze einrichten (R6, gebaut am 31.12.2026):** Einstellungen › Allgemein › Onboarding, „Sätze der Einführungen“
(`src/components/einstellungen/EinfuehrungTexte.js`), je Seite, Schritt und Sprache ein Feld; leer heißt Vorgabe.
Gespeichert in `appSettings/onboarding` neben dem Testmodus (`src/utils/einfuehrungSaetze.js`; lesen darf jedes
Mitglied, schreiben nur ein Admin, `firestore.rules` unverändert). Geschrieben werden nur geänderte Schritte.
Geprüft gegen die Emulatoren: Ein gespeicherter Satz steht in der Einführung, `{name}` ist ersetzt; eine geleerte
Sprache und ein geleerter Schritt verschwinden aus dem Speicher, der Testmodus bleibt. Am Bild:
`einstellungen-einfuehrung-saetze`.

**Neuer Stil der Sätze (R16, freigegeben und umgesetzt am 02.01.2027).** Der Eigentümer hat alle Sätze der
Einführungen überarbeiten lassen, in einem Chat mit Claude außerhalb des Repos und in fünf Schritten, die er selbst
vorgab: Claude stellt alle Sätze zusammen, er schreibt Beispiele im neuen Stil, Claude überarbeitet alle danach, er
gibt frei oder schickt zurück, zuletzt folgt der Skill. Zusammengestellt sind sie in einem Dokument mit einem Feld
je Satz (https://claude.ai/artifact/ErWr63qJCyYDmR4kgFy2ti, privat beim Eigentümer): die frühere und die neue
Fassung untereinander, dazu Englisch und Französisch.

- **Sein Stil**, an acht eigenen Beispielen aus Küche und Kochbuch: Ein Satz beschreibt, wozu die Stelle da ist,
  statt zum Tippen aufzufordern. Sein Wortlaut und die neun Punkte, die Claude daraus abgeleitet hat, stehen in
  `regeln.md`, R16; was für einen neuen Satz gilt, im Skill, „Sätze“.
- **Seine Entscheidungen** (02.01.2027, Auswahl-Dialog): Der Hinweis auf eine Übung bleibt, kurz („Jetzt nur zum
  Üben.“). Der letzte Satz einer Folge, deren letzter Tipp nichts öffnet, endet mit „Viel Spaß!“ (seine eigene
  Antwort). Die Listen der App heißen in den Sätzen „Sammlung“ (empfohlen war „Liste“, wie die App sagt). Englisch
  und Französisch folgen erst nach der Freigabe der deutschen Sätze. Zur ersten Fassung schrieb er: „Du verwendest
  zu häufig "Hier"“; 28 Sätze bekamen daraufhin andere Anfänge. Zur zweiten: „Tonalität ist gut“, und zur Freigabe:
  „Freigegeben, weiter bis PR“.
- **Umgesetzt** (PR #4119): alle 65 Sätze in `src/i18n/texte/einfuehrung.js`, in drei Sprachen. Deutsch sind sie im Schnitt 72
  statt 93 Zeichen lang, der längste 136 statt 162; jeder bleibt unter den 160 Zeichen, die die Karte auch für einen
  eigenen Satz fasst (R6). Schritte, Stellen, Mechanik und die Namen der Folgen sind unverändert: Wer eine
  Einführung gesehen hat, sieht sie wegen der neuen Sätze nicht noch einmal (R8). Eigene Sätze in den Einstellungen
  hat er keine („Nein, keine“); gäbe es welche, gingen sie den neuen Vorgaben weiter vor.
- **Anders als freigegeben**, beides ist ihm gesagt:
  - Am Plus der Küche war freigegeben: „Sie bleiben privat, bis du sie veröffentlichst.“ `src/i18n/texte.test.js`
    lässt „Sie“ am Satzanfang nicht zu, es steht: „Bis du sie veröffentlichst, bleiben sie privat.“
  - An „Meine Auswahl“ im Kochatelier fehlte in der freigegebenen Fassung das Wort „später“. Es steht wieder da
    („Unter „{name}“ findest du später, was du geparkt, archiviert oder zum Kochen gewählt hast.“): Nach den
    Übungs-Wischen ist die Auswahl leer (Ablaufplan 9; `regeln.md`, R15).
- **Von ihm nicht gelesen** (Frage 70): die Übersetzungen und die vier Sätze der Einkaufsliste. Ablaufplan 14 kam
  am selben Tag nach `main`, als die 61 übrigen schon zur Freigabe bei ihm lagen; Claude hat die vier nach denselben
  Punkten umgeschrieben:
  - Haken: „Mit einem Haken streichst du, was du schon hast oder was im Einkaufswagen liegt. Jetzt nur zum Üben.“
  - „Habe ich immer da“: „Was du immer da hast, steht in diesem Abschnitt statt auf der Liste. Fehlt doch etwas,
    holst du es mit einem Tipp für dieses Mal zurück.“
  - „Habe ich immer da“, noch nichts gewählt: „Noch leer: Über „Auswahl ändern“ wählst du später, was du immer da
    hast. Es steht dann nicht mehr auf der Liste.“
  - „Bring!“: „Für unterwegs übergibst du die Liste an Bring!: alles, was nicht abgehakt ist, ohne das, was du immer
    da hast. Viel Spaß!“
- **Dazugekommen am selben Tag:** die sieben Sätze des Tagesmenüs im Kochatelier (Ablaufplan 15). Er hatte sie im
  alten Stil freigegeben, während PR #4119 offen war; Claude hat sie nach denselben Punkten umgeschrieben, bevor sie
  nach `main` kamen, und er hat sie am selben Tag so bestätigt (Fragen 78 und 79). Ihr Wortlaut steht unten bei
  „Ablaufplan 15“, „Die Sätze im neuen Stil“. Damit sind es 72 Sätze
  je Sprache.
- **Die Ablaufpläne unten** nennen jeden Satz im Wortlaut vom Tag ihrer Freigabe. Es gilt, was in `einfuehrung.js`
  steht.
- **Geprüft:** `npm run test:ci`, Lint und knip. Die Tests der Einführungen zeigen die neuen Sätze in der Karte, mit
  gefülltem `{name}`, in drei Sprachen; `src/i18n/texte/einfuehrung.test.js` lässt die CI scheitern, wenn ein
  deutscher Satz „Tippe“ oder „Wische“ sagt oder ein Satz mit einer Schlussformel endet.
- **Nicht geprüft:** an der laufenden App und am Bild (geändert ist nur der Wortlaut) und am iPhone (Frage 71).

**Folgen je Seite (R8, gebaut am 01.01.2027):** Die Einführung einer Seite besteht aus Folgen: der der Seite selbst,
sie heißt wie die Seite, und je später dazugekommener Funktion einer weiteren. „Gesehen“ steht je Folge am Profil.
`src/app/useSeitenEinfuehrung.js` nimmt die erste Folge der offenen Seite, die das Mitglied noch nicht gesehen hat;
ist sie zu Ende und steht die Seite noch offen da, folgt die nächste, jede mit eigener Zählung. Wer die Seite kennt,
bekommt so nur, was dazugekommen ist, und wer neu ist, alles nacheinander. „Überspringen“ erledigt alles, was auf der
Seite gerade ansteht. Eine Folge, deren Funktion die Rolle nicht hat, steht nicht an (`BRAUCHT` in `folgen.js`, seit
dem 01.01.2027): Sie wird nicht geladen, gilt auch nach „Überspringen“ nicht als gesehen und kommt, sobald die Rolle
die Funktion hat. Eine Folge, die keine ihrer Stellen findet, gilt nicht als gesehen und ist beim nächsten Start der
App wieder dran; bis dahin kommt die nächste Folge der Seite an die Reihe. Seit dem 01.01.2027 hat die Rezeptansicht
als erste Seite mehrere Folgen (unten, „Ablaufplan 3“), und „Chefkoch & mehr“ eine zweite für „Mein Netzwerk“
(„Ablaufplan 8“); die anderen Seiten haben nur ihre eigene.

Eine weitere Folge braucht: ihre Schritte in der Datei der Seite unter `folgen` (Name `<seite>-<funktion>`),
denselben Namen in `src/components/einfuehrung/folgen.js` (dort entscheidet sich die Reihenfolge; ein Test hält beide
Stellen gleich), ihre Sätze und ihren Namen in `EINFUEHRUNG_SEITEN` der Sichtprüfung. Hängt sie an einer Berechtigung
der Rolle, steht diese in `BRAUCHT` in `folgen.js`. Die Felder in den Einstellungen
entstehen von selbst (R6). Ein Name bleibt für immer und wird nie neu vergeben, er steht an den Profilen; dort
passen höchstens 50 (`firestore.rules`), und die Namen entfernter Folgen bleiben stehen.

Was daraus folgt: Vier der fünf Seiten enden mit einem Handgriff, der von der Seite wegführt oder ein Fenster öffnet
(Küche, Festtafel, Kochatelier, „Chefkoch & mehr“). Dort beginnt eine weitere Folge für ein neues Mitglied nicht
gleich im Anschluss, sondern sobald die Seite wieder frei dasteht; im Kochbuch, sobald die Suche zu ist. Eine
Folge, die auf der Seite endet, lässt die nächste sofort folgen. Hat eine Rolle die Funktion einer Folge nicht,
steht die Folge für sie nicht an, und die App lädt dafür nichts nach (`BRAUCHT`).

An einem geöffneten Rezept oder Menü gilt das seit dem 01.01.2027 je Öffnen (`besuch` in
`src/app/useSeitenEinfuehrung.js`; `regeln.md`, R8): Ist dort eine Folge der Seite gelaufen, folgt am selben Rezept
keine weitere von ihr, auch wenn sie auf der Seite endet; die nächste beginnt am nächsten geöffneten (dasselbe noch
einmal zu öffnen zählt). Und eine Folge, die an diesem Rezept keine ihrer Stellen fand, versucht es am nächsten
wieder, nicht erst nach dem nächsten Start der App. Dafür lädt die App die Einführung dort bei jedem Öffnen nach,
solange eine Folge der Seite aussteht; die Sätze aus den Einstellungen liest sie erst, wenn eine Folge wirklich
einen Schritt hat.

**Geprüft an den Folgen** (01.01.2027, Chromium im Handyformat mit Berührung, gegen die Emulatoren, mit einer
Probe-Folge am Kochbuch, die nicht im Repo steht): Ein Konto, das das Kochbuch kennt, bekommt nur die neue Folge
(„Schritt 1 von 1“), danach steht ihr Name am Profil. Ein Konto, das es nicht kennt, geht die fünf Schritte der
Seite; danach steht `kochbuch` am Profil, und solange die Suche offen ist, steht keine Einführung im Bild. Nach dem
Schließen der Suche beginnt die neue Folge, am Ende stehen beide Namen am Profil. „Überspringen“ im ersten Schritt:
beide Namen stehen am Profil, keine Einführung mehr. Mit zwei Probe-Folgen, die beide auf der Seite enden: Die
zweite beginnt gut eine halbe Sekunde nach dem letzten Handgriff der ersten, mit eigener Zählung; nach beiden ist
die Seite frei, und nach dem Neuladen kommt keine wieder. Automatisch: `src/app/useSeitenEinfuehrung.test.js`, die Tests
in `src/components/einfuehrung/` (`Einfuehrung`, `seiten`, `folgen`), `src/App.auth.test.js`,
`src/components/einstellungen/EinfuehrungTexte.test.js` und der Regel-Test des Profils. Nicht geprüft: am iPhone.

**Zum Testen zurücksetzen (R9, gebaut am 01.01.2027, am selben Tag vom Schalter zum Knopf geändert):** In den
persönlichen Daten (Abschnitt „Einstellungen“) haben Admins und Moderatoren den Knopf „Intro erneut anzeigen“
(`darfEinfuehrungenTesten` in `src/utils/userManagement.js`). Er leert am eigenen Profil die Liste der gesehenen
Folgen (`vergissEinfuehrungen`, Feld `einfuehrungenGesehen`) und sagt es der laufenden App sofort: Jede Einführung
erscheint beim nächsten Öffnen ihrer Seite wieder, einmal, und gilt danach wieder als gesehen. Die Bestätigung steht
unter dem Knopf auf der Seite, nicht in der Meldungsleiste der App: Die läge sonst über der Einführung, die nach
„Zurück“ gleich beginnt. Der Knopf ersetzt keine der drei Bedingungen aus R5: Testmodus, Berechtigung der Rolle und
Handy. „Einführungen für mich wieder zeigen“ in Einstellungen › Allgemein (nur Admins) tut dasselbe und ist
geblieben.

Der Schalter „Einführungen immer zeigen“ vom Morgen desselben Tages (PR #4099, v2.229.0) ist entfernt, samt dem Feld
`einfuehrungenImmerZeigen` in der Positivliste des eigenen Profils (`firestore.rules`) und in
`src/app/useSeitenEinfuehrung.js`. Wo das Feld an einem Profil noch steht, bleibt es stehen und wirkt nicht.

Was daraus folgt: Moderatoren haben die Berechtigung „Onboarding-Testmodus“ in der Vorgabe nicht; ohne sie setzt der
Knopf zurück, aber es erscheint keine Einführung. Nach dem Tipp führt „Zurück“ zu „Chefkoch & mehr“ (dort liegen die
persönlichen Daten), und deren Einführung beginnt sofort. Eine Folge, die seit dem Start der App keine ihrer Stellen
fand und deshalb ausgesetzt ist, kommt auch nach dem Knopf erst nach dem nächsten Start wieder. Und die App hat
jetzt zwei Knöpfe für dasselbe (Frage 15).

**Geprüft am Knopf** (01.01.2027, Chromium im Handyformat mit Berührung, gegen die Emulatoren): Als Admin, dem alle
fünf Einführungen am Profil als gesehen stehen: Küche und Kochbuch zeigen keine. Nach dem Tipp auf „Intro erneut
anzeigen“ ist die Liste am Profil leer, die Bestätigung steht unter dem Knopf, und er lässt sich wieder bedienen.
„Zurück“ führt zu „Chefkoch & mehr“, ihre Einführung beginnt, und keine Meldung liegt über ihr. Nach „Überspringen“
steht `chefkoch` wieder am Profil; im Kochbuch beginnt die Einführung, nach „Überspringen“ steht auch `kochbuch`
dort; ebenso die Festtafel. Das Kochbuch ein zweites Mal geöffnet: keine Einführung mehr. Als Moderator: Der Knopf
steht da und leert die Liste (über die Positivliste des Profils, nicht als Admin). Mit der Rolle Bearbeiten: kein
Knopf. Den früheren Schalter zeigt keine Rolle mehr. Am Bild: `persoenliche-daten`, hell und dunkel, Handy und
Rechner. Automatisch: `src/components/PersonalDataPage.test.js`, `src/utils/userManagement.test.js`,
`src/app/useSeitenEinfuehrung.test.js` und der Regel-Test des Profils. Nicht geprüft: am iPhone.

**Weicher Übergang zwischen den Schritten (R10, gebaut am 01.01.2027):** Ist ein Schritt getan, bleibt die Stelle wie
bisher 0,45 s stehen; in den letzten 0,2 s davon schließt sie sich (seit dem 02.01.2027 gehen Rahmen und Karte schon
mit dem Handgriff, unten „Korrektur nach seinen Aufnahmen“). Dann wechseln Stelle und Satz, und alles blendet in gut
0,25 s wieder ein. Der Rahmen wandert nicht mehr von Stelle zu Stelle. In
der Stelle liegt dafür eine Blende, so dunkel und unscharf wie der Rest (`__blende` in `SeitenEinfuehrung.css`); der
Grund außen herum ändert sich nicht. Wann es zu- und aufgeht, sagt `SeitenEinfuehrung.js` mit `data-blende`: auf
erst, wenn die Karte den Satz des neuen Schritts zeigt und seine Stelle gefunden ist. Fehlt die nächste Stelle noch
(ein Fenster geht gerade auf), bleibt es zu, bis sie da ist. Der letzte Schritt schließt nicht: Das Ende einer
Einführung schneidet wie bisher, ebenso ihr erster Auftritt. Mit „Bewegung reduzieren“ am Gerät gibt es keine Blende.

**Geprüft am Übergang** (01.01.2027, ebenso, hell und dunkel): drei Übergänge des Kochbuchs (Schritt 1 nach 2, 2 nach
3, 4 nach 5) in Einzelbildern im Abstand von rund 35 ms, dazu je Bild der Zustand der Einführung. Das Ausblenden
beginnt rund 0,3 s nach dem Handgriff und dauert 0,2 s, beim Wechsel ist die Stelle ganz zu, rund 0,3 s später steht
der nächste Schritt voll da; nie blendet der Satz des alten Schritts an der neuen Stelle ein. Der Grund abseits der
Stellen ist über alle Bilder eines Übergangs gleich (fünf Punkte gemessen, Abweichung höchstens 1 von 255), und am
Rand der geschlossenen Stelle ist kein Saum zu sehen. Die Bilder der Schritte (`kochbuch-einfuehrung-…`,
`atelier-…`, `kueche-…`, `festtafel-…`, `chefkoch-…`) zeigen Rahmen, Puls, Finger und Karte wie vorher. Automatisch:
`src/components/einfuehrung/SeitenEinfuehrung.test.js`. Die Einzelbilder machte ein Probe-Bildschirm in
`scripts/screenshots/capture.js`, der nicht im Repo steht: nach dem Handgriff in einer Schleife fotografieren
(`scale: 'css'`) und `data-blende` mitschreiben. Nicht geprüft: am iPhone; offen ist dort, ob Safari die unscharfe
Blende weich ein- und ausblendet oder springen lässt.

| Seite | Schritte | Stand |
|---|---|---|
| Kochbuch | Vom Eigentümer genannt (R5): Sortier-Pille („Neue Rezepte“; kam zuletzt kein Rezept dazu, „Nach Bewertung“), eine Kachel nach rechts wischen, das freigelegte Symbol antippen und eine Liste wählen, Such-Knopf, Filter-Pille („Italienische Küche“, sonst die erste freie). Seit dem 01.01.2027 vor dem Such-Knopf, ebenfalls von ihm genannt: der runde Knopf für ein neues Rezept (Ablaufplan 5). Am Ende seit demselben Tag, auch von ihm: neben die Suche tippen (sie schließt sich) und den Such-Knopf halten (der Filter ist gelöst), Ablaufplan 7. Die Wahl der Liste ist seit dem 01.01.2027 eine Übung, in die Liste kommt nichts (Ablaufplan 10) | gebaut am 31.12.2026, zweimal ergänzt am 01.01.2027 (PR #4104, #4106), die Wahl der Liste als Übung am selben Tag; nicht abgenommen |
| Küche (Startseite) | Vorschlag von Claude: im ersten Karussell, in dem mehr Kacheln stehen, als nebeneinander passen, nach links wischen; dann die untere Leiste, ein Tipp auf einen Bereich führt dorthin und beendet die Einführung. Seit dem 01.01.2027 davor, vom Eigentümer genannt: das Plus an „Meine Kochideen“, der Tipp zählt nur (Ablaufplan 6) | gebaut am 31.12.2026, das Plus am 01.01.2027; nicht abgenommen |
| Kochatelier | Die drei Wische hat der Eigentümer am 01.01.2027 genannt (Ablaufplan 9): die oberste Karte nach rechts, nach links und nach oben wischen, als Übung, gespeichert wird nichts. Den Knopf „Zum Tagesmenü“ hat er am selben Tag genannt (Ablaufplan 11, R14): ein Schritt an dem Knopf, den die Seite für den Schritt auch ohne Kandidaten zeigt; der Tipp zählt nur. Weiter Vorschlag von Claude: „Meine Auswahl“ öffnen und mit demselben Knopf wieder schließen (nur mit der Funktion „Testmodus Tagesmenü“); den Filter öffnen, das beendet die Einführung. Die frühere Einführung hinter demselben Testmodus (Willkommen, Kategorien, Wisch-Training) ist seit dem 01.01.2027 entfernt (R7) | gebaut am 31.12.2026, die Wische neu am 01.01.2027 (PR #4112), „Zum Tagesmenü“ am 01.01.2027 (PR #4114 vom 02.01.2027); nicht abgenommen |
| Festtafel | Vorschlag von Claude: der Favoriten-Knopf (nur die Favoriten zeigen), derselbe Knopf noch einmal (wieder alle), dann ein Menü antippen; das öffnet es und beendet die Einführung. Seit dem 01.01.2027 vor dem Menü, vom Eigentümer genannt: der runde Knopf für ein neues Menü (Ablaufplan 5). Auf der leeren Festtafel ein einziger Schritt: derselbe Knopf, der Tipp öffnet dort das Formular. Seit dem 02.01.2027 liest ein Mitglied ohne Favoriten im zweiten Schritt einen eigenen Satz, der die leere Seite erklärt (Ablaufplan 12) | gebaut am 31.12.2026, ergänzt am 01.01.2027 (PR #4104) und am 02.01.2027 (Ablaufplan 12, PR #4115), nicht abgenommen |
| Chefkoch & mehr | Vorschlag von Claude: „Mein Kochbuch“ antippen (die Zeitleiste öffnet sich, der Rahmen reicht dann bis zu ihrem ersten Eintrag), noch einmal antippen (sie schließt sich), dann das eigene Profil antippen; das öffnet die persönlichen Daten und beendet die Einführung. Seit dem 01.01.2027 vor dem Profil, vom Eigentümer genannt: die Kacheln „Meine Küchenstars“ und „Meine Mise en Place“, der Tipp zählt nur; die Kachel „Mein Netzwerk“ als eigene Folge mit einem Schritt, nur mit der Funktion (Ablaufplan 8) | gebaut am 31.12.2026, erweitert am 01.01.2027 nach dem freigegebenen Ablaufplan 8, nicht abgenommen |
| Menü oben rechts (drei Striche) | Vom Eigentümer genannt (01.01.2027): nur „Kurzbefehl installieren“, mit seinen Bildschirmfotos. Fünf Schritte: der Eintrag, drei Bilder mit markiertem Knopf, der echte Tipp auf den Eintrag; siehe „Ablaufplan 2“ | gebaut am 01.01.2027 nach dem freigegebenen Ablaufplan 2, mit seinen Fotos vom selben Tag (PR #4102); nicht abgenommen |
| Rezeptansicht | Auftrag des Eigentümers vom 01.01.2027 („Rezeptdetailansicht“). Von ihm gewählt am 01.01.2027 (unten, „Stellen zur Auswahl“): Schloss (veröffentlichen), Favorit, Einkaufsliste, Kochtagebuch, Bewerten, Teilen, Portionen, runder Knopf (Bearbeiten oder eigene Version), Kochmodus. Ablaufplan 3 (unten): drei kurze Folgen, von ihm freigegeben am 01.01.2027. Am Favoriten zählt der Tipp seit demselben Tag nur (Ablaufplan 10). Seit dem 02.01.2027 steht im Fenster der Einkaufsliste, solange die Einführung es zeigt, die Abfrage „Was hast du immer da?“ nicht (Ablaufplan 12) | gebaut am 01.01.2027 nach dem freigegebenen Ablaufplan 3 (PR #4103); Abweichungen vom Plan von ihm bestätigt. Am iPhone am 01.01.2027 zum ersten Mal durchgegangen: vier Wünsche (`regeln.md`, R12 und R13); die Korrektur ist gebaut (PR #4107, von ihm am 01.01.2027 freigegeben, Frage 27); abgenommen ist sie nicht |
| Menüansicht (ein geöffnetes Menü der Festtafel) | Auftrag des Eigentümers vom 01.01.2027 („Menüdetailansicht“). Von ihm gewählt am 01.01.2027 (unten, „Stellen zur Auswahl“): Einkaufsliste, „Uhrzeiten festlegen“, „Ablauf planen“, Teilen. Ablaufplan 4 (unten): eine Folge am eigenen Menü, von ihm freigegeben am 01.01.2027 | gebaut am 01.01.2027 nach dem freigegebenen Ablaufplan 4 (PR #4106); das Fenster der Portionen steht seit der Korrektur vom selben Tag scharf da, der Satz darunter (PR #4107; `regeln.md`, R12); nicht abgenommen |
| Kochmodus | Von ihm gewählt am 02.01.2027 (unten, „Ablaufplan 13, ergänzt“): die Schrittkarte wischen (echt), der Timer und die Lasche „Kochmodus“ (der Tipp zählt nur). Der Multikochmodus als eigene Folge am nächsten Rezept, nur mit dem Schalter „parallel kochen“: „Rezept dazunehmen“, das Fenster „Was kochst du dazu?“, die Leiste zum Wechseln, als Übung, gespeichert wird nichts | gebaut am 02.01.2027 nach dem freigegebenen Ablaufplan 13 (PR #4116, #4117); nicht abgenommen |
| Einkaufsliste (ein Fenster, an Rezept und Menü) | Von ihm gewählt am 02.01.2027 (unten, „Die Stellen der Einkaufsliste“): eine Zutat abhaken (Übung, am Konto wird nichts gemerkt), „Habe ich immer da“ aufklappen (echt), „Bring!“ (der Tipp zählt nur). Ablaufplan 14 (unten), von ihm freigegeben am 02.01.2027. Sie beginnt nur an einer Liste, die das Mitglied selbst öffnet und an der alle drei Stellen stehen | gebaut am 02.01.2027 nach dem freigegebenen Ablaufplan 14 (PR #4118); das ganze Fenster im Rahmen mit einem Ring an der Stelle hat er am selben Tag bestätigt (Frage 66); nicht abgenommen |
| Kochatelier: Tagesmenü (die Kacheln einer gemeinsamen Liste) | Von ihm gewählt am 02.01.2027 (unten, „Die Stellen des Tagesmenüs“): die Kacheln (der Tipp zählt nur), „Erzähl, wie war es?“ an der Kachel (Übung, gespeichert wird nichts), „Zurück zum Swipestapel“ (der Tipp zählt nur), der Filter (öffnet sich echt, Ende). Ablaufplan 15 (unten), von ihm freigegeben am 02.01.2027. Sie beginnt, wenn das Tagesmenü einer gemeinsamen Liste mit mindestens einer Kachel dasteht; wer seine Listen allein nutzt, bekommt sie nie | gebaut am 02.01.2027 nach dem freigegebenen Ablaufplan 15 (PR #4120); die Sätze im neuen Stil und den Rahmen um höchstens zwei Reihen hat er am selben Tag bestätigt (Fragen 76, 78, 79); nicht abgenommen |

**Stellen zur Auswahl: Rezeptansicht und Menüansicht (vorgelegt und von ihm gewählt am 01.01.2027).**
Sein Auftrag: erst die Stellen per Auswahl, er bestätigt, was zählt, dann der Ablaufplan („Entschieden“). Angesehen
sind beide Ansichten am 01.01.2027 im Code und an der laufenden App (Chromium im Format des iPhone 13, gegen die
Emulatoren, Konto mit der Rolle Edit): ein eigenes und ein fremdes Rezept, dazu das eigene Menü der Testdaten ohne
Uhrzeiten, ohne Plan und ohne Freigabe-Link. Was ein Tipp bewirkt, steht so im Code; durchgetippt ist es noch nicht.

*Rezeptansicht, von oben nach unten:*

- Auf dem Foto: das Kochmodus-Symbol (öffnet den Kochmodus und verlässt damit die Ansicht) und das Kreuz zum
  Schließen.
- Knopfzeile unter dem Foto, alles Symbole ohne Text: Favorit (Stern; merkt das Rezept, ein zweiter Tipp nimmt es
  zurück), Einkaufsliste (öffnet die Einkaufsliste des Rezepts), Kochdatum (Kalender, beschriftet „Kochdatum
  erfassen“; öffnet das Fenster „Kochtagebuch“: „Wann gekocht?“, darunter die Einträge des Rezepts, Speichern),
  Drucken (öffnet den Druckdialog des Geräts), Bewerten (Herz; öffnet die Bewertung). Dazu Teilen: ohne
  Freigabe-Link der Knopf „Teilen“, der den Link anlegt, mit Link das Teilen-Symbol (R2).
- Am eigenen Rezept, das nicht alle sehen, steht am Anfang der Zeile das Schloss. Der Autor veröffentlicht mit
  einem Tipp darauf; die App fragt vorher („Möchtest du „…“ in der Liste „Öffentlich“ veröffentlichen?“) und
  veröffentlicht erst nach dem Ja. In der ersten Fassung dieser Liste fehlte es: Das eigene Rezept der Testdaten ist
  öffentlich.
- Darunter: die Nährwerte (kcal; der Tipp zeigt sie je Portion und je 100 g, fehlen sie oder sind sie veraltet,
  rechnet er sie), „Passenden Wein finden“ (ohne Weinprofil lässt ein Tipp die KI das Rezept einschätzen, ein
  KI-Aufruf je Tipp; mit Profil steht dort der Weinstil, und der Tipp öffnet „Wein dazu“), dann „Zutaten für“ mit
  Minus und Plus (rechnet alle Mengen um, gespeichert wird nichts), die Zutaten und die Zubereitungsschritte.
- Runder Knopf unten rechts: beim eigenen Rezept „Rezept bearbeiten“, beim fremden „Eigene Version erstellen“.
  Beide öffnen das Rezeptformular und verlassen die Ansicht.
- Nur mit passenden Daten: Versionen wechseln (Pfeile unter dem Titel, ab zwei Versionen), Fotos durchwischen (ab
  zwei Fotos), ein verlinktes Rezept in den Zutaten, die Quelle.
- Nicht für die Rolle (R1): Index, Entwurf, „Ablauf prüfen“, Folgen, paralleles Kochen. „Ablauf prüfen“ stand beim
  eigenen Rezept der Testdaten im Bild, weil dort kein Ablauf berechnet ist (`regeln.md`, R1, „Deutung“).

*Menüansicht, von oben nach unten (eigenes Menü):*

- Knopfzeile oben: Favorit (Stern), Einkaufsliste (öffnet zuerst „Portionen für Einkaufsliste“, dann die Liste für
  alle Gänge), „Ablauf planen“ (mit Plan heißt der Knopf „Ablauf ansehen“; ohne Uhrzeiten fragt die App zuerst nach
  ihnen), „Uhrzeiten festlegen“ (öffnet das Blatt mit einer Uhrzeit je Gang und speichert sie am Menü; mit der
  ersten Uhrzeit verschwindet der Knopf, die Uhrzeit steht dann am Gang), Teilen (wie beim Rezept; neue Menüs haben
  den Link seit dem 28.12.2026 von Anfang an).
- Titel mit Kreuz zum Schließen, Autor, Datum, Beschreibung.
- Weinbegleitung: der Knopf „Weinbegleitung erstellen“ (schätzt per KI die Rezepte ohne aktuelles Weinprofil und
  speichert die Begleitung am Menü; nur wer das Menü bearbeiten darf).
- Je Gang die Kacheln der Rezepte: Ein Tipp öffnet das Rezept und verlässt die Ansicht.
- Runder Knopf unten rechts: „Menü bearbeiten“ (öffnet das Formular).
- Bei einem fremden Menü fehlen „Uhrzeiten festlegen“, „Ablauf planen“, „Weinbegleitung erstellen“ und
  „Menü bearbeiten“. Es bleiben Favorit, Einkaufsliste, die Kacheln und ein vorhandener Plan zum Ansehen.
- Nicht für die Rolle (R1): der Abschnitt „Drinks“ mit dem Knopf zum Event (Eventplanung).

*Vorschlag von Claude* (die FAQ beschreibt jede dieser Stellen ohne Einschränkung, bis auf den Wein, den sie nicht
nennt):

| Ansicht | Empfohlen | Weitere zur Wahl | Nicht vorgeschlagen |
|---|---|---|---|
| Rezeptansicht | Favorit, Einkaufsliste, Portionen, Kochmodus (letzter Schritt, er verlässt die Ansicht) | Bewerten, Kochdatum, Teilen, runder Knopf (Bearbeiten oder eigene Version) | Nährwerte, Wein, Drucken (führt in den Druckdialog des Geräts), was nur mit passenden Daten da ist |
| Menüansicht | Einkaufsliste, „Uhrzeiten festlegen“, „Ablauf planen“, eine Rezeptkachel (letzter Schritt, sie verlässt die Ansicht) | Favorit, Teilen, Weinbegleitung, „Menü bearbeiten“ | Kreuz zum Schließen, Uhrzeit am Gang (gibt es erst mit Uhrzeiten), Drinks und Event |

*Seine Auswahl* (01.01.2027, im Auswahl-Dialog, vier Fragen mit Mehrfachauswahl):

- Rezeptansicht, empfohlen: „Favorit-Stern“, „Einkaufsliste“, „Portionen umrechnen“, „Kochmodus“, also alle vier.
- Rezeptansicht, weitere: „Bewerten (Herz)“, „Teilen“, „Bearbeiten / eigene Version“.
- Menüansicht, empfohlen: „Einkaufsliste“, „Uhrzeiten festlegen“, „Ablauf planen“, „Teilen“, also alle vier.
- Menüansicht, weitere: „Keine weiteren“.
- Gleich danach, mit einem Bildschirmfoto der Rezeptansicht an seinem iPhone (eigenes, nicht veröffentlichtes
  Rezept): „Bitte auch Rezept veröffentlichen und Kochtagebuch am Rezept“. Gelesen: das Schloss am Anfang der
  Knopfzeile und der Kalender-Knopf, dessen Fenster „Kochtagebuch“ heißt (`regeln.md`, R3). Das Foto trägt seinen
  Vornamen und liegt nicht im Repo. Es zeigt, was die Testdaten nicht zeigen: das Schloss, den gefüllten Stern
  (das Rezept ist schon Favorit), das Teilen-Symbol auch am nicht veröffentlichten Rezept, unten links einen
  zweiten runden Knopf neben „Bearbeiten“.

Damit hat die Rezeptansicht neun Stellen, die Menüansicht vier.

Zu klären im Ablaufplan: Mehr als eine gewählte Stelle je Ansicht führt woandershin (Kochmodus und Formular). Verlassen
kann eine Einführung ihre Seite nur mit dem letzten Handgriff (R3). Vier der gewählten Stellen öffnen ein Fenster
(Einkaufsliste, Kochtagebuch, Bewertung, am Menü die Portionen und das Blatt der Uhrzeiten), das Schloss fragt, ob
veröffentlicht werden soll, und Teilen gibt einen Link aus der App heraus. Drei der vier Stellen am Menü gibt es nur
am eigenen.

**Ablaufplan 3: Einführungen der Rezeptansicht (freigegeben und gebaut am 01.01.2027).**
Aus seinen neun Stellen. Vorschlag von Claude: keine einzelne Einführung, sondern drei kurze Folgen. Neun Stellen vor
dem ersten Blick ins Rezept sind nicht „kurz“ (R3), und das Schloss gibt es nur am eigenen Rezept, das nicht
veröffentlicht ist. Er hat den Plan am 01.01.2027 im Auswahl-Dialog freigegeben: „Ja, so bauen“. Was er dazu gewählt
hat, steht unter „Entschieden“; Folge 3 steht unten schon so, wie er sie gewählt hat.

- **Wer sie sieht:** wie jede Einführung nur am Handy, nur mit Onboarding-Testmodus und Berechtigung, keine Gäste,
  nicht auf der Freigabe-Seite. Nicht, wenn das Rezept aus dem Ablauf eines Menüs heraus aufgeht: Dann wird gekocht.
- **Folge 1, vor dem Kochen.** Beginn: Ein Mitglied öffnet zum ersten Mal ein Rezept, gleich welches und von wo.
  1. Favorit (der Stern in der Knopfzeile). Satz: „Tippe hier, und das Rezept gehört zu deinen Favoriten.“ Der Tipp
     ist echt: Das Rezept ist danach Favorit und bleibt es. Ist es schon einer, entfällt der Schritt, ein Tipp nähme
     es sonst heraus. (Seit Ablaufplan 10 vom selben Tag zählt der Tipp nur, mit neuem Satz.)
  2. Portionen (Minus, Zahl, Plus über den Zutaten). Satz: „Tippe auf + oder −, und alle Mengen rechnen sich um.“
     Echt: Die Mengen ändern sich. Gehört das Rezept zu einem geöffneten Menü, merkt sich das Menü die neue Zahl, wie
     sonst auch.
  3. Einkaufsliste. Satz: „Tippe hier, und aus den Zutaten wird deine Einkaufsliste.“ Echt: Das Fenster
     „Einkaufsliste“ öffnet sich, bei einem Rezept mit verlinkten Rezepten zuerst „Portionen für Einkaufsliste“.
  4. Im Fenster das Kreuz. Satz: „Hier entsteht die Einkaufsliste für dieses Rezept. Tippe auf das Kreuz, und das
     Fenster schließt sich wieder.“ Echt: Es schließt sich; sonst lässt sich im Fenster nichts antippen.
  5. Kochmodus (das Symbol oben links im Foto). Satz: „Tippe hier, und der Kochmodus führt dich Schritt für Schritt
     durch das Rezept.“ Echt: Der Kochmodus öffnet sich. Damit ist die Folge zu Ende und gilt als gesehen.
- **Folge 2, nach dem Kochen.** Beginn: wenn das Mitglied das nächste Mal ein Rezept öffnet, dasselbe oder ein
  anderes. Nicht schon bei der Rückkehr aus dem Kochmodus.
  1. Kochtagebuch (der Kalender). Satz: „Tippe hier, und du hältst fest, wann du das Rezept gekocht hast.“ Echt: Das
     Fenster „Kochtagebuch“ öffnet sich.
  2. Im Fenster das Kreuz. Satz: „Das Kochtagebuch zeigt, wann das Rezept gekocht wurde. Tippe auf das Kreuz, und es
     schließt sich wieder.“ Echt: Es schließt sich, eingetragen wird nichts.
  3. Bewerten (die Herzen). Satz: „Tippe hier, und du bewertest das Rezept.“ Echt: Das Fenster „Rezept bewerten“
     öffnet sich.
  4. Im Fenster das Kreuz. Satz: „Hier vergibst du deine Bewertung. Tippe auf das Kreuz, und das Fenster schließt
     sich wieder.“ Echt: Es schließt sich, bewertet wird nichts.
  5. Teilen (das Teilen-Symbol; ohne Freigabe-Link der Knopf „Teilen“). Satz: „Hier gibst du das Rezept als Link
     weiter, auch an Leute ohne Konto. Tippe darauf, und es geht weiter.“ Der Tipp zählt nur: Es öffnet sich nichts,
     und es entsteht kein Link. Der echte Tipp öffnete das Teilen-Menü des iPhones, das die Einführung nicht steuern
     kann, oder legte den Link erst an. Hat das Rezept keinen Teilen-Knopf, entfällt der Schritt.
  6. Der runde Knopf unten rechts. Am eigenen Rezept: „Hier änderst du dein Rezept. Tippe darauf, und die Einführung
     ist zu Ende.“ Am fremden: „Hier machst du aus dem Rezept deine eigene Version, das Original bleibt, wie es ist.
     Tippe darauf, und die Einführung ist zu Ende.“ Der Tipp zählt nur: Das Formular öffnet sich nicht. Wer den Knopf
     nicht hat, bekommt den Schritt nicht. Die Folge endet auf dem Rezept.
- **Folge 3, Rezept veröffentlichen.** Beginn: Das Mitglied öffnet zum ersten Mal ein eigenes Rezept, das nicht
  veröffentlicht ist, und darf es veröffentlichen. Nur dort steht das Schloss. Steht an dem Rezept noch eine der
  beiden anderen Folgen an, kommt die zuerst.
  1. Das Schloss. Satz: „Dieses Rezept sehen noch nicht alle. Hier veröffentlichst du es, die App fragt vorher
     nach. Tippe darauf, und die Einführung ist zu Ende.“ Der Tipp zählt nur (seine Wahl): Es öffnet sich keine
     Rückfrage, veröffentlicht wird nichts. Vorgelegt war der echte Tipp mit dem Satz „… Tippe hier, um es zu
     veröffentlichen: Die App fragt vorher nach.“; den Satz hat Claude an seine Wahl angepasst.
- **„Überspringen“** steht in jedem Schritt und gilt wie bisher allem, was an der Rezeptansicht noch ansteht (R8):
  Wer in Folge 1 überspringt, sieht auch Folge 2 und 3 nicht.
- **Die Sätze nennen kein Symbol** (Stern, Herz, Schloss), wie bei der Festtafel: Die Symbole der Knöpfe lassen sich
  einrichten.
- **Entschieden** (seine Antworten im Auswahl-Dialog am 01.01.2027):
  1. Aufteilung: „Zwei kurze, zwei Rezepte“. Zwei kurze Folgen an zwei geöffneten Rezepten (fünf und sechs
     Handgriffe), das Schloss für sich. Zur Wahl standen auch: zwei kurze direkt nacheinander (die zweite, sobald man
     aus dem Kochmodus zurück ist) und eine lange mit allen Stellen.
  2. Knöpfe, die ein Fenster öffnen (Einkaufsliste, Kochtagebuch, Bewerten; gilt auch für die Einkaufsliste am
     Menü): „Fenster öffnet sich echt“. Ein zweiter Schritt hebt das Kreuz hervor und schließt es, wie die Zeitleiste
     auf „Chefkoch & mehr“. Zur Wahl stand auch: Der Tipp zählt nur.
  3. Das Schloss: „Eigene Folge, Tipp zählt nur“. Der Vorschlag war die eigene Folge mit echter Rückfrage; zur Wahl
     stand auch ein Schritt in Folge 1.
- **Was es nach sich zieht:**
  - Die Mechanik lernt dreierlei. Sie kennt das geöffnete Rezept: Welche Schritte es dort gibt, steht wie bisher
    fest, sobald die Folge beginnt. Findet eine Folge an einem Rezept nichts, versucht sie es am nächsten wieder,
    nicht erst nach dem nächsten Start der App. Und nach einer Folge, deren letzter Tipp die Seite verlässt, beginnt
    die nächste erst beim nächsten Öffnen; bisher beginnt sie, sobald die Seite wieder frei dasteht (R8).
  - Wann ein Tipp nur zählt, steht seither als eigene Regel da (`regeln.md`, R12): wo der echte mitten in der
    Einführung von der Seite wegführte (runder Knopf), etwas aus der App herausgäbe (Teilen) oder etwas
    veröffentlichte (Schloss).
  - Einführungen hängen aneinander: Der letzte Tipp von Folge 1 öffnet den Kochmodus, der später eine eigene
    Einführung bekommen soll.
  - Es bleibt etwas zurück: Der Favorit bleibt gesetzt (seit Ablaufplan 10 nicht mehr), geänderte Portionen stehen
    in einem geöffneten Menü. Erst
    beim Prüfen gesehen: Jede geöffnete Einkaufsliste trägt Umrechnungen, die ihr fehlen, ohne Werte in die Tabelle
    der Einstellungen ein, auch in der Einführung (unten, „Geprüft an der Rezeptansicht“).
  - 14 neue Sätze in drei Sprachen, alle einrichtbar (R6); in Einstellungen › Allgemein stehen sie unter
    „Rezeptansicht“. Geplant waren 13, der vierzehnte kam beim Bauen dazu (unten, „Anders als im Plan“).
  - Startdateien: vor dem Bauen 2,0 kB unter der Grenze der CI. Die Schritte laden nach; in den Start kommt nur,
    wann die Ansicht offen dasteht. Gemessen nach dem Bauen: 350,2 kB, 1,8 kB unter der Grenze (unten,
    „Startdateien“).
- **Testen am eigenen Handy:** „Intro erneut anzeigen“, dann ein Rezept öffnen (Folge 1), danach noch eines
  (Folge 2). Folge 3 braucht ein eigenes Rezept, das nicht veröffentlicht ist. Ist das geöffnete Rezept schon
  Favorit, fehlt Schritt 1, wie auf seinem Bildschirmfoto.
- **Hier nicht prüfbar:** iPhone und Safari; seine eingerichteten Symbole (die Testdaten tragen die Vorgaben); das
  Teilen-Menü des iPhones, das die Einführung aber auch nicht öffnet.
- **Gebaut (01.01.2027):** die Seite `rezeptansicht` mit den Folgen `rezeptansicht`, `rezeptansicht-danach` und
  `rezeptansicht-veroeffentlichen` (`src/components/einfuehrung/rezeptansicht.js`, Reihenfolge in `folgen.js`). Die
  Stellen tragen `data-einfuehrung` (`rezept-…`): die Knopfzeile (`rezeptansicht/Aktionszeile.js`, `RecipeRating.js`),
  die Portionen (`Portionswahl.js`), der Kochmodus (`Rezeptbilder.js`), die runden Knöpfe (`RundeKnoepfe.js`). Die
  Mechanik kann dafür Neues:
  - `Hauptapp.js` nennt die Rezeptansicht als offene Seite. Nicht im Kochmodus (dann fehlt die Kopfzeile der App),
    nicht hinter den Einstellungen, einem Profil oder einem Formular, und nicht, wenn das Rezept aus dem Ablauf eines
    Menüs geöffnet ist. Es nennt auch das geöffnete Rezept oder Menü (`besuch`): `useSeitenEinfuehrung.js` lässt
    daran je Öffnen eine Folge der Seite laufen und merkt sich je Öffnen, welche Folge dort nichts fand (`regeln.md`,
    R8).
  - Eine Seite kann `bereit()` haben (`seiten.js`): Ihre Folgen warten, bis sie dasteht, höchstens zehn Sekunden
    (`Einfuehrung.js`). Die Rezeptansicht steht da, sobald ihre Knopfzeile zu sehen ist und die Favoriten gelesen
    sind (`rezept-aktionen`); vorher stünde ein Favorit noch als keiner da. Erst dann liest `wenn` an der Seite ab,
    welche Schritte es gibt. Hat eine Folge am Rezept keinen Schritt, meldet sie das, ohne die Sätze aus den
    Einstellungen zu laden: Sonst kostete jedes geöffnete Rezept einen Lesezugriff.
  - Ein Tipp, der nur zählt (`ohneWirkung`), kommt bei der Seite auch nicht als Berührung oder gehaltener Knopf an
    (`sperre.js`, Antwort `STUMM`): Der runde Knopf hört auf langes Drücken und hätte sonst trotzdem ausgelöst.
  - Ein Ereignis zählt auch, wenn es die Stelle selbst wegnimmt: Das Kreuz verschwindet mit seinem Fenster.
  - Bildschirme der Sichtprüfung: `rezeptansicht-einfuehrung-favorit`, `-portionen`, `-einkauf`, `-einkauf-zu`,
    `-kochmodus`; `rezeptansicht-danach-einfuehrung-kochtagebuch`, `-kochtagebuch-zu`, `-bewerten`, `-bewerten-zu`,
    `-teilen`, `-bearbeiten`; `rezeptansicht-fremd-einfuehrung-version` (Rolle Edit am fremden Rezept);
    `rezeptansicht-lesen-einfuehrung-teilen` (Rolle Read am Rezept mit Freigabe-Link);
    `rezeptansicht-veroeffentlichen-einfuehrung-schloss` (die Suppe der Testdaten, dafür nicht veröffentlicht).
- **Anders als im Plan** (beim Bauen von Claude entschieden; von ihm am 01.01.2027 im Auswahl-Dialog bestätigt:
  „Alle vier so lassen“):
  1. Am runden Knopf heißt es „Hier änderst du das Rezept. …“, nicht „dein Rezept“: Den Knopf hat, wer das Rezept
     direkt ändern darf, also auch ein Admin am Rezept eines anderen.
  2. Portionen: Im Rahmen steht die Zeile „Zutaten für“ samt den ersten vier Zutaten, damit man sieht, was der Tipp
     umrechnet. Bedienen lassen sich nur Minus und Plus; ein Tipp auf die Zahl zählt nicht. Die ganze Zutatenliste
     reichte bei einem langen Rezept und am iPhone SE bis unter die runden Knöpfe am unteren Rand, die dann scharf
     mitten im Rahmen standen.
  3. Ein vierzehnter Satz. Wer nur lesen oder kommentieren darf, hat keinen runden Knopf; an einem Rezept mit
     Freigabe-Link ist „Teilen“ (dort der Knopf, der den Link weitergibt) sein letzter Schritt. Dort endet der Satz
     mit „… Tippe darauf, und die Einführung ist zu Ende.“ statt mit „… und es geht weiter.“ (`regeln.md`, R12).
  4. Nach Folge 2 am eigenen, nicht veröffentlichten Rezept kommt das Schloss nicht gleich, sondern beim nächsten
     Öffnen eines solchen Rezepts: je geöffnetem Rezept eine Folge, auch wenn sie auf dem Rezept endet (`regeln.md`,
     R8). Der Plan sagte dazu nur, dass die beiden anderen Folgen vorgehen.
- **Nach dem Bauen entschieden** (seine Antworten im Auswahl-Dialog am 01.01.2027): zum Pull Request „Ja, öffnen
  und mergen“ (daraus PR #4103); zu den vier Punkten oben „Alle vier so lassen“; zum Nebenbefund an der
  Einkaufsliste (unten, „Geprüft an der Rezeptansicht“, „Aufgefallen“, und „Nebenbefunde“, A25) „Als Befund
  eintragen“. Behoben wird er also nicht mit diesem Pull Request.
- **Nach seinem ersten Durchgang am iPhone** (01.01.2027, vier Nachrichten mit je einem Bildschirmfoto): Zwei Dinge
  an diesen Folgen sind seither anders als oben beschrieben; die Schritte und ihre Sätze sind geblieben. Der Schritt
  an den Portionen erscheint erst, wenn die Seite seine Stelle in die Mitte gerollt hat (`regeln.md`, R13). Und in
  den drei Schritten „Im Fenster das Kreuz“ ist nicht mehr nur das Kreuz hervorgehoben: Das ganze Fenster steht hell
  und scharf im Rahmen, das Kreuz trägt einen Ring, und der Satz steht unter dem Fenster (R12). Sein Wortlaut, was
  gebaut und was geprüft ist: unten, „Korrektur nach dem ersten Durchgang am iPhone“.

**Ablaufplan 4: Einführung der Menüansicht (freigegeben und gebaut am 01.01.2027).**
Aus seinen vier Stellen, eine Folge. Er hat den Plan am 01.01.2027 im Auswahl-Dialog freigegeben: „Ja, so bauen“.
Was er dazu gewählt hat, steht unter „Entschieden“; Schritt 5 steht unten schon so, wie er ihn gewählt hat. Gebaut
wird nach der Rezeptansicht (seine Wahl: „Rezeptansicht zuerst“).

- **Beginn:** Ein Mitglied öffnet zum ersten Mal ein Menü, das es bearbeiten darf, in aller Regel ein eigenes. Drei
  der vier Stellen gibt es nur dort. An einem fremden Menü erscheint nichts, und die Einführung gilt nicht als
  gesehen.
- **Wer sie sieht:** wie jede Einführung nur am Handy, nur mit Onboarding-Testmodus und Berechtigung, keine Gäste,
  nicht auf der Freigabe-Seite.
- **Schritt 1, Einkaufsliste:** Satz: „Tippe hier, und aus allen Rezepten des Menüs wird eine Einkaufsliste.“ Echt:
  Das Fenster „Portionen für Einkaufsliste“ öffnet sich.
- **Schritt 2, im Fenster das Kreuz:** Satz: „Hier wählst du die Portionen je Rezept, daraus entsteht die Liste.
  Tippe auf das Kreuz, und das Fenster schließt sich wieder.“ Echt: Es schließt sich, eine Liste entsteht nicht.
  Gebaut war der Schritt zuerst in der früheren Form (nur das Kreuz im Rahmen, das Fenster unscharf). Seit der
  Korrektur vom 01.01.2027 steht das ganze Fenster scharf im Rahmen, das Kreuz trägt einen Ring, und der Satz steht
  darunter (`regeln.md`, R12).
- **Schritt 3, Teilen:** Satz: „Hier gibst du das Menü als Link weiter, auch an Gäste ohne Konto. Tippe darauf, und
  es geht weiter.“ Der Tipp zählt nur, wie am Rezept.
- **Schritt 4, „Uhrzeiten festlegen“:** Satz: „Hier legst du fest, wann welcher Gang kommt. Tippe darauf, und es
  geht weiter.“ Der Tipp zählt nur: Das Blatt dazu schließt am Handy nur ein Wisch am Griff oder „Speichern“, durch
  beides kann die Einführung nicht führen. Hat schon ein Gang eine Uhrzeit, gibt es den Knopf nicht mehr (die
  Uhrzeit steht dann am Gang), und der Schritt entfällt.
- **Schritt 5, „Ablauf planen“:** Satz: „Hier plant die App deinen Abend: wann du womit anfangen musst. Tippe
  darauf, und die Einführung ist zu Ende.“ Der Tipp zählt nur (seine Wahl): Es öffnet sich nichts, geplant und
  gespeichert wird nichts. Gibt es schon einen Plan, heißt der Knopf „Ablauf ansehen“, und der Satz lautet: „Hier
  siehst du den Ablauf des Abends: wann du womit anfangen musst. Tippe darauf, und die Einführung ist zu Ende.“
  Vorgelegt war der echte Tipp mit dem Satz „Tippe hier, und die App rechnet aus, wann du womit anfangen musst.
  Dafür braucht sie für jeden Gang eine Uhrzeit.“; beide Sätze hat Claude an seine Wahl angepasst.
- **Ende:** nach dem letzten Tipp, auf dem Menü; die Einführung gilt dann als gesehen. „Überspringen“ steht in
  jedem Schritt.
- **Entschieden** (seine Antworten im Auswahl-Dialog am 01.01.2027):
  1. Fremdes Menü: „Nichts, aufs eigene warten“. Zur Wahl stand auch eine zweite, kurze Folge an jedem Menü, nur
     mit der Einkaufsliste.
  2. Letzter Schritt: „Tipp zählt nur“. Der Vorschlag war der echte Tipp auf „Ablauf planen“, mit dem die Planung
     beginnt.
  3. Das Fenster der Einkaufsliste öffnet sich echt, wie am Rezept (dort Punkt 2).
  4. Reihenfolge: „Rezeptansicht zuerst“. Zur Wahl standen auch beide zusammen und die Menüansicht zuerst.
- **Was es nach sich zieht:** Die Einführung der Festtafel endet mit „Tippe auf ein Menü, um es zu öffnen.“: Ist es
  ein eigenes, beginnt danach sofort diese. Am Menü bleibt nichts zurück. Sechs neue Sätze in drei Sprachen. Die
  Mechanik kennt dafür das geöffnete Menü, wie am Rezept.
- **Gebaut (01.01.2027):** die Folge `menueansicht` (`src/components/einfuehrung/menueansicht.js`) mit den sechs Sätzen
  `menueansicht…`. Die Stellen tragen `data-einfuehrung="menueansicht-…"` (`MenuDetail.js`, `GangZeiten.js`,
  `MenueAblauf.js`). Dran ist sie, solange ein Menü offen dasteht und kein Rezept daraus (`src/app/Hauptapp.js`); ob
  das Mitglied es bearbeiten darf, liest sie an den Knöpfen ab. Sichtprüfung: `menueansicht-einfuehrung-einkauf`,
  `-einkauf-zu`, `-teilen`, `-uhrzeiten`, `-planen`.
- **Genauer als im Plan:** Sie erscheint nur, wo Teilen und der Ablauf beide dastehen. Am eigenen Menü fehlt der
  Ablauf, wenn kein Gang ein Rezept hat oder die Rolle keine Menüs bearbeitet (Lesen, Kommentieren); dort geschieht
  dasselbe wie am fremden: nichts, und sie wartet auf das nächste Menü. Sonst fehlte der letzte Schritt, der das Ende
  ansagt.
- **Testen am eigenen Handy:** „Intro erneut anzeigen“, dann ein eigenes Menü öffnen, am besten eines ohne
  Uhrzeiten: Nur dort stehen alle vier Stellen.
- **Hier nicht prüfbar:** iPhone und Safari; seine eingerichteten Symbole.

**Ablaufplan 5: der Knopf zum Anlegen in Kochbuch und Festtafel (freigegeben und gebaut am 01.01.2027).**
Sein Auftrag vom selben Tag („Entschieden“): in beiden Einführungen ein Schritt für den runden Knopf unten rechts,
aufgebaut wie „Rezept bearbeiten“ in der Rezeptansicht. Beginn und Ende der beiden Einführungen und wer sie sieht,
bleiben, wie sie sind. Er hat den Plan am selben Tag im Auswahl-Dialog so freigegeben, wie er hier steht.

- **Der Schritt:** Im Rahmen steht der runde Knopf mit dem Plus. Der Tipp zählt nur: Das Formular öffnet sich nicht,
  angelegt wird nichts (`regeln.md`, R12). Wer nichts anlegen darf (Rollen Lesen und Kommentieren), hat den Knopf
  nicht und bekommt den Schritt nicht.
- **Kochbuch,** sechs statt fünf Schritte: sortieren, Kachel wischen, Liste wählen, **neues Rezept**, Suche öffnen,
  Filter setzen. Satz: „Hier legst du ein neues Rezept an. Tippe darauf, und es geht weiter.“
- **Festtafel,** vier statt drei Schritte: nur Favoriten, wieder alle, **neues Menü**, ein Menü öffnen. Satz: „Hier
  legst du ein neues Menü an. Tippe darauf, und es geht weiter.“ Auf der leeren Festtafel bleibt der eine Schritt, den
  es dort schon gibt („Noch ist die Festtafel leer. Tippe hier und lege dein erstes Menü an.“); dort ist der Tipp
  echt.
- **Zur Entscheidung stand:** In der Rezeptansicht ist „Rezept bearbeiten“ der letzte Schritt und endet mit „… und die
  Einführung ist zu Ende.“ Hier ist das Ende schon vergeben: Im Kochbuch endet die Einführung in der offenen Suche,
  die den Knopf verdeckt, mit der Filterpille („Anwender klickt die Filterpille und schließt das Video ab“, R5), auf
  der Festtafel führt der letzte Tipp ins Menü. Vorschlag deshalb: der Schritt davor, mit „… und es geht weiter.“ Die
  andere Lesart, der Knopf als letzter Schritt, kostet im Kochbuch einen weiteren Schritt (die Suche wieder
  schließen) und auf der Festtafel das echte Öffnen des Menüs.
- **Entschieden** (seine Antworten im Auswahl-Dialog am 01.01.2027): Kochbuch „Vor der Suche, so bauen“; Festtafel
  „Vor „Menü öffnen“, so bauen“; Pull Request „Ja, öffnen und mergen“.
- **Was es nach sich zieht:** Wer eine der beiden Einführungen schon gesehen hat, sieht den neuen Schritt erst nach
  „Intro erneut anzeigen“ (R8, R9). Zwei neue Sätze in drei Sprachen, einrichtbar wie alle (R6).
- **Gebaut (01.01.2027):** die Schritte `kochbuchNeuesRezept` (`src/components/einfuehrung/kochbuch.js`) und
  `festtafelNeuesMenue` (`festtafel.js`), beide mit `ohneWirkung` wie der runde Knopf der Rezeptansicht. Der Knopf des
  Kochbuchs trägt dafür `data-einfuehrung="neues-rezept"` (`src/components/RecipeList.js`), der der Festtafel hatte
  sein Attribut schon. Wer den Schritt bekommt, fragt dieselbe Funktion wie der Knopf selbst (`canEditRecipes`). In
  einer geöffneten eigenen Liste steht ein anderer runder Knopf (er legt das Rezept gleich in dieser Liste an), ohne
  das Attribut: Dort beginnt die Einführung des Kochbuchs nicht. Sichtprüfung: `kochbuch-einfuehrung-neu` und
  `festtafel-einfuehrung-neu`. Anders als im Plan ist nichts.
- **Testen am eigenen Handy:** „Intro erneut anzeigen“, dann Kochbuch und Festtafel öffnen.

**Ablaufplan 6: das Plus an „Meine Kochideen“ in der Küche (freigegeben und gebaut am 01.01.2027).**
Sein Auftrag vom selben Tag („Entschieden“): ein Schritt in der bestehenden Einführung der Küche. Beginn, Ende und wer
sie sieht, bleiben, wie sie sind.

- **Schritt 1 von 3, neu, das Plus:** Im Rahmen steht das Plus neben der Überschrift „Meine Kochideen“. Satz: „Hier
  legst du ein neues Rezept für deine Inspirationssammlung an. Tippe darauf, und es geht weiter.“ Der Tipp zählt nur:
  Der echte öffnete das Rezeptformular mit dieser Liste vorausgewählt.
- **Schritt 2 (bisher 1), ein Karussell wischen,** und **Schritt 3 (bisher 2), die untere Leiste:** unverändert.
- **Wer ihn nicht bekommt:** wer das Plus nicht hat. Das sind die Rollen Lesen und Kommentieren und wer keine
  interaktive Liste als Inspirationssammlung hat (dort steht der Knopf „Inspirationssammlung anlegen“). Für sie bleibt
  es bei zwei Schritten. Neue Mitglieder haben die Liste seit der Registrierung, also auch das Plus.
- **Zur Entscheidung** (beantwortet, siehe unten): die Stelle in der Folge. Vorschlag: zuerst, von oben nach unten auf der Seite (`regeln.md`,
  R3); nach dem Wischen müsste die Seite zurück nach oben rollen, wenn das Karussell weiter unten steht („Im Trend“).
  Die andere Lesart, wie im Kochbuch erst ansehen, dann anlegen: als Schritt 2 von 3.
- **Zum Satz:** „für deine Kochideen“ läge näher an der Überschrift, stimmte aber nicht: Das Karussell zeigt nur,
  worauf sich die Mitglieder einer geteilten Liste im Atelier geeinigt haben. Ein eben angelegtes Rezept steht in der
  Inspirationssammlung und noch nicht dort.
- **Was es nach sich zieht:** Wer die Einführung der Küche schon gesehen hat, sieht den Schritt erst nach „Intro
  erneut anzeigen“ (R8, R9). Ein neuer Satz in drei Sprachen, einrichtbar (R6).
- **Hier nicht prüfbar:** iPhone und Safari; sein eingerichtetes Symbol.
- **Entschieden** (seine Antworten im Auswahl-Dialog am 01.01.2027): „Als erster Schritt, so bauen“; zum Satz „„… für
  deine Inspirationssammlung““; Pull Request „Ja, öffnen und mergen“.
- **Gebaut (01.01.2027):** der Schritt `kuecheNeuesRezept` (`src/components/einfuehrung/kueche.js`) mit `ohneWirkung`
  wie in Kochbuch und Festtafel. Das Plus trägt `data-einfuehrung="kochideen-neu"` (`src/components/Startseite.js`),
  das an „Meine Alltagsklassiker“ nicht. Ob es das Plus gibt, liest `wenn` an den Listen des Mitglieds ab (interaktive
  Liste als Inspirationssammlung; wer nichts anlegen darf, hat dort keine zur Wahl). Sichtprüfung:
  `kueche-einfuehrung-plus`. Anders als im Plan ist nichts.
- **Testen am eigenen Handy:** „Intro erneut anzeigen“, dann die Küche öffnen.

**Ablaufplan 7: Filter mit langem Drücken lösen, im Kochbuch (freigegeben und gebaut am 01.01.2027).**
Sein Wunsch vom selben Tag („Entschieden“ oben). Vorher endete die Einführung des Kochbuchs in der offenen Suche, das
Kochbuch blieb gefiltert. Langes Drücken gibt es in der App schon: im Kochbuch und in jeder geöffneten Liste.

- **Beginn und wer sie sieht:** unverändert.
- **Schritte 1 bis 6:** unverändert (sortieren, Kachel wischen, Liste wählen, neues Rezept, Suche öffnen, Filter
  antippen).
- **Schritt 7, neu, die Suche schließen:** Im Rahmen steht die freie Fläche über der Suche. Satz: „Tippe neben die
  Suche, und sie schließt sich. Der Filter bleibt.“ Echt: Die Suche schließt sich, das Kochbuch zeigt die gefilterten
  Rezepte. Ein Kreuz hat die Suche nicht.
- **Schritt 8, neu, der Such-Knopf:** Satz: „Halte das Suchsymbol kurz gedrückt, und alle Filter sind wieder weg.“
  Echt: Das Kochbuch zeigt wieder alle Rezepte. Ein kurzer Tipp bewirkt in diesem Schritt nichts, sonst ginge die
  Suche wieder auf.
- **Ende:** nach dem Loslassen, im ungefilterten Kochbuch.
- **Was es nach sich zieht:** acht statt sechs Schritte, damit die längste Einführung der App. Dafür räumt sie hinter
  sich auf. Zwei neue Sätze in drei Sprachen, einrichtbar (R6). Die Mechanik lernt eine dritte Geste, das Halten. Wer
  die Einführung des Kochbuchs schon gesehen hat, sieht die Schritte erst nach „Intro erneut anzeigen“ (R8, R9).
- **Zur Entscheidung** (beantwortet, siehe unten):
  1. So, oder nur ein Satz mehr am Such-Knopf (Schritt 5), ohne neue Schritte: „… Hältst du es gedrückt, sind alle
     Filter wieder weg.“ Kürzer, aber das Mitglied probiert es nicht aus.
  2. Langes Drücken löst bisher nicht alles: Sind in der Suche „Rezepte“ oder „Tutorials“ abgeschaltet, bleiben sie
     abgeschaltet, und der Knopf zeigt weiter „Filter aktiv“ (`setzeZurueck` in `src/app/useKochbuchFilter.js`;
     ebenso „Filter zurücksetzen“ am Rechner). Vorschlag: mit beheben, sonst stimmt der Satz „alle Filter“ nicht.
- **Hier nicht prüfbar:** iPhone und Safari, vor allem, ob Safari beim Halten ein eigenes Menü aufklappt.
- **Entschieden** (seine Antworten im Auswahl-Dialog am 01.01.2027): „Zwei Schritte, so bauen“; zu „Rezepte“ und
  „Tutorials“ „Ja, mit beheben“; Pull Request für Menüansicht und Filter „Ja, mit dem Filter zusammen“.
- **Gebaut (01.01.2027):** die Schritte `kochbuchSucheZu` und `kochbuchFilterLoesen` (`src/components/einfuehrung/kochbuch.js`).
  Die Geste „Halten“ (`geste: 'halten'`) zeigt einen Punkt, der aufsetzt und liegen bleibt; was kürzer als 0,6 Sekunden
  ist, sieht der Knopf als Abbruch (`NUR_GEHALTEN` in `sperre.js`), und das Menü, das manche Browser beim Halten
  aufklappen, bleibt zu. Die freie Fläche über der Suche ist jetzt ein eigenes Element (`.mobile-search-frei` in
  `src/components/MobileSearchOverlay.js`); Suche und Tastatur liegen wie vorher. `setzeZurueck` in
  `src/app/useKochbuchFilter.js` löst alle Filter. Die FAQ („Filtern“) nennt das lange Drücken; in der Kochschule
  steht es erst nach dem nächsten Import der `FAQ.md` (Einstellungen). Sichtprüfung: `kochbuch-einfuehrung-suche-zu`
  und `-filter-loesen`.
- **Genauer als im Plan:** Ohne gesetzten Filter (kein Rezept hat Kulinarik oder Speisekategorie) endet die Einführung
  wie bisher in der offenen Suche, denn der Satz „Der Filter bleibt“ stimmte nicht. Lässt die Bildschirmtastatur über
  der Suche weniger als 64 Pixel frei, entfällt Schritt 7; Schritt 8 kommt, sobald das Mitglied die Suche selbst
  geschlossen hat.
- **Testen am eigenen Handy:** „Intro erneut anzeigen“, dann das Kochbuch öffnen.

**Ablaufplan 8: drei Kacheln auf „Chefkoch & mehr“ (freigegeben und gebaut am 01.01.2027).**
Sein Wunsch vom selben Tag, als eigene Antwort im Auswahl-Dialog zu den Lücken der bestehenden Einführungen
(„Fahrplan“): „Meine Küchenstars, Mein Netzwerk, Meine Mise en Place auf der Seite Chefkoch & mehr“. Gelesen: drei
weitere Schritte in der bestehenden Einführung der Seite, je Kachel einer. Beginn und wer sie sieht, bleiben, wie sie
sind. Gelesen am Code (`src/components/Kueche.js`). Die Schritte unten stehen, wie sie vorgelegt waren; was er dazu
entschieden hat und was anders gebaut ist, steht am Ende.

- **Schritt 1 und 2, „Mein Kochbuch“** (Zeitleiste öffnen und wieder schließen): unverändert.
- **Schritt 3, neu, „Meine Küchenstars“:** Im Rahmen steht die Kachel. Satz: „„Meine Küchenstars“ zeigt, welche
  deiner Rezepte zuletzt am häufigsten aufgerufen wurden. Tippe darauf, und es geht weiter.“ Der Tipp zählt nur: Der
  echte öffnete die Seite mit den 20 eigenen Rezepten, die in den letzten 14 Tagen am häufigsten aufgerufen wurden.
- **Schritt 4, neu, „Mein Netzwerk“:** Satz: „Unter „Mein Netzwerk“ siehst du, wem du folgst und wer dir folgt, und
  beantwortest Anfragen. Tippe darauf, und es geht weiter.“ Der Tipp zählt nur: Der echte öffnete das Netzwerk. Die
  Kachel hat nur, wem „Mein Netzwerk“ freigeschaltet ist (Schalter `follow`; in der Vorgabe des Codes für die Rolle
  Bearbeiten aus, Gäste nie). Ohne Kachel entfällt der Schritt.
- **Schritt 5, neu, „Meine Mise en Place“:** Satz: „Unter „Meine Mise en Place“ liegen deine Listen: Dort legst du
  neue an und teilst sie mit anderen. Tippe darauf, und es geht weiter.“ Der Tipp zählt nur: Der echte öffnete die
  Übersicht der Listen.
- **Schritt 6 (bisher 3), das Profil:** unverändert. Der echte Tipp öffnet die persönlichen Daten und beendet die
  Einführung.
- **Reihenfolge:** wie die Kacheln auf der Seite stehen, von oben nach unten (`regeln.md`, R3). Das Profil bleibt der
  letzte Schritt, weil sein Tipp die Seite verlässt. Vor jedem Schritt rollt die Seite die Kachel in die Mitte (R13).
- **Art des Tipps:** an allen drei Kacheln „zählt nur“ (R12: Der echte Tipp führte mitten in der Einführung von der
  Seite weg), wie am Plus der Küche und am Knopf zum Anlegen.
- **Länge:** sechs Schritte statt drei, fünf ohne „Mein Netzwerk“. Zum Vergleich: Das Kochbuch hat acht.
- **Zur Entscheidung** (beantwortet, siehe unten): „Mein Netzwerk“ in derselben Folge oder als eigene. In derselben Folge sieht den Schritt nie,
  wer die Seite schon kennt und die Funktion erst später freigeschaltet bekommt. Eine eigene Folge
  (`chefkoch-netzwerk`, ein Schritt) sieht er beim nächsten Besuch der Seite (R8). Empfehlung: eigene Folge, solange
  nicht alle Mitglieder „Mein Netzwerk“ haben; haben es alle, genügt dieselbe Folge.
- **Was es nach sich zieht:** drei neue Sätze in drei Sprachen, einrichtbar (R6). Wer die Einführung der Seite schon
  gesehen hat, sieht die neuen Schritte erst nach „Intro erneut anzeigen“ (R8, R9); das sind bisher nur Konten im
  Testmodus. Mit eigener Folge ein elfter Name am Profil (50 passen).
- **Hier nicht prüfbar:** iPhone und Safari.
- **Entschieden** (seine Antworten im Auswahl-Dialog am 01.01.2027): „Ja, so bauen“; zu „Mein Netzwerk“: „Eigene kurze
  Folge“.
- **Gebaut (01.01.2027):** Die Folge der Seite hat fünf Schritte: Zeitleiste öffnen, schließen, „Meine Küchenstars“
  (`chefkochKuechenstars`), „Meine Mise en Place“ (`chefkochMiseEnPlace`), das Profil. „Mein Netzwerk“ ist die Folge
  `chefkoch-netzwerk` mit einem Schritt (`chefkochNetzwerk`). Alle drei in `src/components/einfuehrung/chefkoch.js`
  mit `ohneWirkung`; die Kacheln tragen `data-einfuehrung="chefkoch-kuechenstars"`, `-mise-en-place` und `-netzwerk`
  (`src/components/Kueche.js`). Die Sätze nennen die Kachel, wie die Seite sie gerade beschriftet (`{name}`), auch
  auf Englisch und Französisch. Sichtprüfung: `chefkoch-einfuehrung-kuechenstars`, `-mise-en-place` und
  `chefkoch-netzwerk-einfuehrung-netzwerk`.
- **Anders als im Plan:**
  - Der Satz an „Mein Netzwerk“ endet mit „… Tippe darauf, und die Einführung ist zu Ende.“ statt „…, und es geht
    weiter.“: Als eigene Folge ist er ihr einziger und letzter Schritt (`regeln.md`, R12).
  - „Meine Mise en Place“ ist dadurch Schritt 4 von 5, nicht 5 von 6.
  - Die Folge `chefkoch-netzwerk` steht nur an, wenn die Rolle „Mein Netzwerk“ hat (`BRAUCHT` in
    `src/components/einfuehrung/folgen.js`, gelesen in `src/app/useSeitenEinfuehrung.js`). Ohne das hätte
    „Überspringen“ auf der Seite sie mit als gesehen vermerkt, und wer die Funktion später bekommt, hätte sie nie
    gesehen; R8 sagt es anders („gilt nicht als gesehen“). Es ist die erste Folge, die an einer Berechtigung hängt.
    Nebenbei lädt die App die Einführung für Rollen ohne die Funktion nicht mehr umsonst nach.
  - Französisch: „Touche la vignette“ statt „Touche-le“, weil die Kacheln dort verschiedene Geschlechter haben
    („Mon réseau“, „Ma mise en place“); „vignette“ heißt die Kachel in der App schon.
- **Was daraus folgt:** Endet die Folge der Seite mit dem Tipp auf das Profil, beginnt „Mein Netzwerk“ erst, wenn das
  Mitglied aus den persönlichen Daten zurückkommt („Folgen je Seite“). Wer die Seite kennt und die Funktion hat,
  sieht beim nächsten Öffnen nur diesen einen Schritt.
- **Testen am eigenen Handy:** „Intro erneut anzeigen“, dann „Chefkoch & mehr“ öffnen. „Mein Netzwerk“ erscheint nur,
  wenn die Rolle die Funktion hat (Benutzerverwaltung, Funktionen nach Berechtigung), und erst nach der Rückkehr aus
  den persönlichen Daten.

**Ablaufplan 9: drei Übungs-Wische im Kochatelier (freigegeben und gebaut am 01.01.2027).**
Sein Wunsch vom selben Tag (`regeln.md`, R12): „Im Atelier sollen die Swipes das Ergebnis nicht speichern. Es soll 3
Swipes geben, je 1 in jede Richtung und besser erklärt werden, was das Ergebnis bedeutet.“ Gelesen: in der Einführung
des Kochateliers; außerhalb speichert jeder Wisch wie bisher. Gelesen am Code (`src/components/kochatelier/`,
`Tagesmenu.js`) und an der FAQ der App; die heutige Einführung an der laufenden App angesehen.

- **Beginn und wer sie sieht:** unverändert. Beim ersten Öffnen des Kochateliers, am Handy, hinter Testmodus und
  Berechtigung, und nur, wenn im Stapel eine Karte liegt.
- **Schritt 1, nach rechts:** Im Rahmen steht die oberste Karte, der Punkt zeigt den Wisch nach rechts. Satz: „Zum
  Üben, gespeichert wird nichts. Wische die Karte nach rechts: So parkst du ein Rezept, es kommt später wieder in
  den Stapel.“
- **Schritt 2, nach links:** dieselbe Karte. Satz: „Wische sie nach links: So archivierst du ein Rezept, das dich
  gerade nicht reizt. Gelöscht wird dabei nichts.“
- **Schritt 3, nach oben:** dieselbe Karte. Satz: „Wische sie nach oben: Das willst du kochen. Das Rezept wird ein
  Kandidat für dein Tagesmenü.“
- **Was ein Wisch in der Einführung bewirkt:** Die Karte fliegt in die Richtung hinaus, das Zeichen der Richtung
  erscheint wie immer, dann liegt dieselbe Karte wieder oben. Gespeichert wird nichts: keine Stimme, nichts in
  „Meine Auswahl“, kein Kandidat, und die anderen Mitglieder einer geteilten Liste sehen nichts. Es zählt nur die
  Richtung des Schritts; nach einem Wisch in eine andere kommt die Karte zurück, und der Schritt bleibt stehen. Ein
  Tipp auf die Karte öffnet das Rezept weiterhin nicht.
- **Schritt 4 und 5, „Meine Auswahl“ öffnen und schließen** (nur mit der Funktion; die Rolle Bearbeiten hat sie nach
  seiner Angabe vom 01.01.2027 nicht): bleiben. Der Satz in Schritt 4 ändert sich, weil die Auswahl nach der Übung
  leer ist: „Tippe auf „{name}“: Dort findest du später, was du geparkt, archiviert oder zum Kochen gewählt hast.“
  Bisher: „… Dort steht, was du gewischt hast.“
- **Schritt 6, der Filter:** unverändert. Der Tipp öffnet ihn und beendet die Einführung; danach speichert jeder
  Wisch wieder.
- **Länge:** sechs Schritte statt vier; für die Rolle Bearbeiten ohne „Meine Auswahl“ vier statt zwei.
- **Nicht im Satz:** die Fristen (wie lange geparkt, archiviert, Kandidat gilt, ist in den Einstellungen
  einstellbar) und dass in einer geteilten Liste Kandidat wird, worauf sich die Mitglieder einigen. Das steht in der
  FAQ.
- **Entschieden** (01.01.2027, im Auswahl-Dialog):
  1. Wann die Erklärung steht: „Vor dem Wisch, so bauen“, also im Satz des Schritts, wie oben (drei Schritte).
     Die andere Lesart von „was das Ergebnis bedeutet“ stand zur Wahl und ist nicht gewählt: Nach jedem Wisch
     erklärt eine eigene Karte, was jetzt geschehen wäre; das wären neun Schritte im Ganzen gewesen.
  2. Was nach einem Übungs-Wisch oben liegt: „Dieselbe Karte kommt zurück“. Das geht auch mit einer einzigen Karte
     im Stapel und zeigt, dass nichts entschieden ist. Nicht gewählt: Die nächste Karte rückt nach.
  3. Der verwandte Fall im Kochbuch (dort legt der Schritt „Liste wählen“ das Rezept wirklich in die gewählte
     Liste): „Auch nicht speichern“. Vorgeschlagen war „So lassen“. Dazu gehört ein eigener Ablaufplan 10; bis er
     ihn freigibt, bleibt das Kochbuch, wie es ist.
- **Was es nach sich zieht:**
  - Zum ersten Mal verhindert eine Einführung, dass die Seite speichert: Das Atelier muss dafür wissen, dass sie
    läuft. Bisher fing eine Einführung nur Tipps ab.
  - Die frühere Einführung mit Übungskarten hat er am 01.01.2027 entfernen lassen (R7). Das hier ist wieder eine
    Übung, aber an der echten Karte und innerhalb der Einführung nach R5; R7 bleibt, wie es ist.
  - Drei neue Sätze statt des bisherigen, einer geändert, in drei Sprachen, einrichtbar (R6). Ein eigener Satz, den
    er in den Einstellungen für den bisherigen Wisch-Schritt eingetragen hätte, gälte für keinen Schritt mehr.
  - Dieselbe Folge, kein neuer Name am Profil: Wer die Einführung des Ateliers schon gesehen hat, sieht die neue
    erst nach „Intro erneut anzeigen“ (R8, R9); das sind bisher nur Konten im Testmodus.
- **Hier nicht prüfbar:** iPhone und Safari, der Wisch mit echtem Finger.
- **Gebaut (01.01.2027):** Die Folge des Ateliers hat sechs Schritte: `atelierParken`, `atelierArchivieren`,
  `atelierKochen` (je ein Übungs-Wisch, `uebt` in `src/components/einfuehrung/atelier.js`), `atelierAuswahl`,
  `atelierZurueck`, `atelierFilter`; ohne „Meine Auswahl“ vier. Der frühere Schritt `atelierStapel` ist entfernt. Die
  Sätze stehen im Wortlaut des Plans in `src/i18n/texte/einfuehrung.js`, auch auf Englisch und Französisch.
  Die Übung: Ein Schritt mit `uebung` lässt `SeitenEinfuehrung.js` an seiner Stelle `data-einfuehrung-uebung` setzen,
  solange er dran ist. Der Stapel (`src/components/kochatelier/Stapel.js`) fragt, sobald der Finger aufsetzt, ob der
  Wisch eine Übung ist (`istUebung`); ist er es, stimmt er nicht ab, legt dieselbe Karte wieder oben hin und meldet
  die Richtung (`meldeUebung`, `src/components/einfuehrung/uebung.js`). Der Schritt wartet auf die Meldung seiner
  Richtung. Ohne Einführung fehlt das Attribut, und der Stapel tut, was er immer tat. Sichtprüfung:
  `atelier-einfuehrung-parken`, `-archivieren`, `-kochen`, `-auswahl`, `-zurueck`, `-filter`; sie räumt danach
  nichts mehr weg, weil nichts gespeichert wird.
- **Anders als im Plan:**
  - Die zurückkehrende Karte blendet kurz ein (0,25 s, nur Deckkraft; mit „Bewegung reduzieren“ steht sie sofort
    da). Ohne das sähe ein Wisch, der zählt, genauso aus wie einer, der nicht gezählt hat. Anfassen lässt sie sich
    sofort.
  - Ob ein Wisch eine Übung ist, entscheidet sich beim Aufsetzen des Fingers, nicht beim Loslassen: Wer während des
    Flugs der Karte „Überspringen“ antippt oder mit dem dritten Wisch die Übung beendet, stimmt mit diesem Wisch
    nicht ab.
  - Ist der Stapel einen Augenblick leer (zwischen zwei Übungen liegt die Karte kurz nicht da), wartet der Schritt
    auf sie (`geduld`), statt übersprungen zu werden.
  - Die Sichtprüfung setzt den Finger im oberen Viertel des Stapels auf: In seiner Mitte liegt am kleinen Handy die
    Karte mit dem Satz, und ein Wisch, der auf ihr beginnt, bewegt nichts. Das ist auch am Handy so: Gewischt wird
    über dem Satz, dort zeigt es der Punkt.

**Ablaufplan 10: „Liste wählen“ im Kochbuch als Übung, der Favorit zählt nur (freigegeben und gebaut am 01.01.2027).**
Seine Antwort vom 01.01.2027 im Auswahl-Dialog zu Ablaufplan 9, auf die Frage, ob auch im Kochbuch die Wahl der
Liste in der Einführung nichts speichern soll: „Auch nicht speichern“ (`regeln.md`, R12). Gelesen am Code
(`src/components/RecipeCard.js`, `src/components/einfuehrung/kochbuch.js`). Gebaut am selben Tag (unten, „Gebaut“).

- **Beginn und wer den Schritt sieht:** unverändert. Er ist Schritt 3 der Einführung des Kochbuchs und kommt nur
  für Mitglieder mit mindestens einer eigenen Liste. Die Kachel ist wie bisher ein Rezept, das nicht privat ist und
  in keiner eigenen Liste liegt.
- **Schritt 2, Kachel wischen:** unverändert („Wische die Kachel nach rechts.“). Der Wisch deckt nur das Symbol
  auf, gespeichert wird dabei nichts.
- **Schritt 3 heute:** Hervorgehoben ist das Symbol unter der Kachel. Der Tipp öffnet die Auswahl des Handys mit
  den eigenen Listen, und die Wahl legt das Rezept wirklich in die Liste.
- **Schritt 3 neu, Weg A (empfohlen): Die Auswahl öffnet sich, gespeichert wird nichts.** Hervorgehoben bleibt das
  Symbol. Der Tipp öffnet die Auswahl wie immer, das Mitglied wählt eine seiner Listen, und es geht weiter. Das
  Rezept liegt danach in keiner Liste. Satz: „Tippe auf das Symbol und wähle eine deiner Listen. Zum Üben,
  gespeichert wird nichts: So legst du später ein Rezept hinein.“ Das ist dieselbe Art wie die Wische im Atelier
  (eine Übung, `regeln.md`, R12).
- **Weg B: Der Tipp zählt nur.** Die Auswahl öffnet sich nicht. Satz: „Hinter diesem Symbol wählst du eine deiner
  Listen für das Rezept. Tippe darauf, und es geht weiter.“ Das Mitglied sieht seine Listen nicht und übt den
  Handgriff nicht. Ob sich die Auswahl des Handys am iPhone sicher zurückhalten lässt, ist hier nicht prüfbar.
- **Ende:** unverändert. Die Kachel bleibt nach dem Schritt verschoben stehen wie heute (Tech-Check P85), und die
  Einführung geht zum runden Knopf weiter.
- **Zur Entscheidung:**
  1. Weg A oder Weg B. Empfohlen ist A: Das Mitglied sieht seine eigenen Listen und macht den Handgriff einmal
     wirklich, und es bleibt nichts zurück.
  2. Der Favorit an der Rezeptansicht. Sein Tipp macht das Rezept in der Einführung wirklich zum Favoriten des
     Kontos; er hatte das am 01.01.2027 mit Ablaufplan 3 so freigegeben (ein Tipp nimmt es zurück). Nach seinen
     zwei Antworten zum Atelier und zum Kochbuch ist es die einzige weitere Stelle, die Claude gefunden hat, an der
     ein Handgriff einer Einführung am Konto etwas hinterlässt (Sortierung, Filter und Portionen sind nur die
     Ansicht; nicht bis ins Letzte nachgeprüft). Empfohlen: Der Tipp zählt nur, wie an den Nachbarknöpfen (Schloss,
     Teilen). Satz: „Mit diesem Knopf merkst du dir das Rezept als Favorit. Tippe darauf, und es geht weiter.“ Der
     Stern leuchtet in der Einführung dann nicht auf. Die andere Wahl: so lassen.
- **Was es nach sich zieht:**
  - Das Kochbuch muss wie das Atelier wissen, dass eine Übung läuft (dieselbe Mechanik, kein neuer Baustein).
  - Der Satz ändert sich in drei Sprachen. Ein eigener Satz, den er in den Einstellungen für diesen Schritt
    eingetragen hat, gilt weiter und sagt dann nichts vom Üben.
  - Dieselbe Folge, kein neuer Name am Profil: Wer die Einführung des Kochbuchs kennt, sieht die Änderung erst
    nach „Intro erneut anzeigen“.
  - Nicht Teil des Plans: Die Einkaufsliste trägt beim Öffnen fehlende Umrechnungen in die Einstellungen ein, auch
    in der Einführung. Das steht seit dem 01.01.2027 als Befund A25 im Tech-Check („Als Befund eintragen“).
- **Hier nicht prüfbar:** die Auswahl des Handys am iPhone. Sie gehört dem Handy und liegt über der Einführung; ob
  sie nach der Wahl sauber schließt und der nächste Schritt gleich dasteht, zeigt nur sein Durchgang.
- **Entschieden** (01.01.2027, im Auswahl-Dialog):
  1. Zum Kochbuch: „Auswahl öffnet, nichts gespeichert“ (Weg A). Nicht gewählt: „Tipp zählt nur“, „Erst ändern“.
  2. Zum Favoriten an der Rezeptansicht: „Tipp zählt nur“. Nicht gewählt: „So lassen“. Damit gilt seine Freigabe
     aus Ablaufplan 3 (der Favorit als echter Tipp) nicht mehr.
- **Gebaut** (01.01.2027):
  - Kochbuch, Schritt 3 („Liste wählen“) ist eine Übung: Der Tipp auf das Symbol öffnet die Auswahl des Handys mit
    den eigenen Listen wie immer. Nach der Wahl liegt das Rezept in keiner Liste, die Auswahl steht wieder auf „Zu
    Liste hinzufügen…“, und die Einführung geht zum runden Knopf weiter. Satz wie freigegeben. Englisch: „Tap the
    icon and choose one of your lists. Just practice, nothing is saved: this is how you add a recipe to a list
    later.“ Französisch: „Touche le symbole et choisis une de tes listes. Pour t’exercer, rien n’est enregistré :
    c’est ainsi que tu y ajouteras une recette plus tard.“
  - Rezeptansicht, Schritt 1 („Favorit“): Der Tipp zählt nur. Der Stern leuchtet nicht auf, am Konto steht kein
    Favorit. Satz wie freigegeben. Englisch: „This button saves the recipe as one of your favourites. Tap it and we
    move on.“ Französisch: „Ce bouton ajoute la recette à tes favoris. Touche-le, et on continue.“
  - Außerhalb der Einführung ist nichts geändert: Dieselbe Wahl legt das Rezept in die Liste, derselbe Knopf merkt
    es als Favorit.
  - Wo: `kochbuch.js` (`kochbuchListe` mit `uebung`), `RecipeCard.js` (die Kachel fragt bei der Wahl, ob geübt wird,
    und meldet es), `rezeptansicht.js` (`rezeptFavorit` über `zaehltNur`), Sätze in `src/i18n/texte/einfuehrung.js`.
    Die Mechanik (`SeitenEinfuehrung.js`, `uebung.js`) ist nicht angefasst.
- **Anders als im Plan, von Claude beim Bauen entschieden** (von ihm nicht bestätigt):
  - Wer das Rezept schon als Favorit hat, bekommt den Schritt am Favoriten weiterhin nicht, die Folge hat dann vier
    Schritte (so seit Ablaufplan 3; Plan 10 sagte dazu nichts). Die andere Lesart: Der Schritt kommt immer, weil sein
    Tipp nichts mehr herausnehmen kann.
  - Der Schritt im Kochbuch wartet auf die Meldung der Kachel, nicht auf die Wahl selbst: Hätte die Kachel doch
    gespeichert, bliebe die Einführung stehen, statt darüber hinwegzugehen.
  - Die Sichtprüfung räumt nach Kochbuch und Rezeptansicht nicht mehr auf, sie vergleicht: Hat eine Einführung die
    Liste oder die Favoriten geändert, scheitert ihr Bildschirm.
  - Auch am Favoriten gilt, was der Plan zum Kochbuch sagt: Ein eigener Satz, den er in den Einstellungen für
    diesen Schritt eingetragen hat, gilt weiter und passt dann nicht mehr zum Handgriff.

**Ablaufplan 11: der Knopf „Zum Tagesmenü“ im Kochatelier (vorgelegt am 01.01.2027, von ihm am selben Tag geändert, danach gebaut).**
Sein Wunsch vom 01.01.2027, mit einem Bildschirmfoto des Ateliers an seinem iPhone: „Es fehlt noch der FAB Button
unten rechts. Dieser führt zu den eigenen Kandidaten, die für 7 Tage dort angezeigt werden bevor sie wieder im Stapel
landen“ (`regeln.md`, R3). Gelesen am Code (`src/components/Tagesmenu.js`, `src/utils/listenRezepte.js`,
`src/utils/recipeSwipeFlags.js`) und an den echten Symbolen der App. Gebaut ist der Plan nach seiner Antwort (unten,
„Der Plan nach seiner Antwort“ und „Gebaut“), keiner der beiden Wege A und B.

- **Welcher Knopf:** Unten rechts auf seinem Foto stehen die vier Kacheln: Das ist „Zum Tagesmenü“. Für ihn hat die
  Einführung bisher keinen Schritt. Die zwei Schritte, die es für einen Knopf unten rechts schon gibt, gelten „Meine
  Auswahl“ (zwei Zahnräder); die zeigt sein Foto nicht, sein Konto hat die Funktion nicht.
- **Wann der Knopf dasteht:** nur in einer Liste mit mehreren Mitgliedern, und erst, wenn es dort mindestens einen
  gemeinsamen Kandidaten gibt, für den man selbst gestimmt hat, und solange der Stapel nicht zu Ende ist. Ein neues
  Mitglied hat ihn beim ersten Besuch des Ateliers also nie; die Übungs-Wische der Einführung legen keinen Kandidaten
  an (Ablaufplan 9). Wer eine Liste allein hat, sieht den Knopf dort gar nicht.
- **Was er tut:** Der Tipp zeigt statt des Stapels das Tagesmenü, die gemeinsamen Kandidaten der Liste als Kacheln.
  An derselben Stelle steht dann „Zurück zum Swipestapel“ (zwei Karten). Beide Tipps ändern nur die Ansicht,
  gespeichert wird nichts.
- **Die 7 Tage:** So lange gilt ein Kandidat (Einstellungen › Kochatelier, „Status-Gültigkeitsdauer“, Feld
  „Kandidat“); danach setzt der Nachtlauf ihn zurück, und das Rezept liegt wieder im Stapel. Im Code gibt es dafür
  keine Vorgabe, die Zahl steht nur in den Einstellungen des echten Projekts (dort nicht nachgesehen, er nennt 7).
- **Weg A (empfohlen): eine eigene kurze Folge.** Sie beginnt, wenn beim Öffnen des Ateliers der Knopf dasteht,
  sonst wie jede Einführung (Handy, Testmodus, Berechtigung). So erreicht sie auch neue Mitglieder: beim ersten
  Öffnen des Ateliers nach einem Start der App, bei dem es einen Kandidaten gibt. Wer die Einführung des Ateliers
  schon kennt, sieht nur sie (R8). So stand es als Vorschlag im Fahrplan („Kochatelier: Tagesmenü“), und so ist das
  Schloss am Rezept gebaut: eine Stelle, die es nicht immer gibt, erklärt eine Folge, die dort beginnt, wo es sie
  gibt (R3).
  1. **„Zum Tagesmenü“** (runder Knopf unten rechts). Satz: „Tippe auf „Zum Tagesmenü“: Dort stehen deine
     Kandidaten. Nach 7 Tagen landen sie wieder im Stapel.“ Das Mitglied tippt, das Tagesmenü steht da (echt, nur
     die Ansicht).
  2. **„Zurück zum Swipestapel“** (derselbe Platz). Satz: „Tippe auf „Zurück zum Swipestapel“, und deine Karten
     liegen wieder da.“ Das Mitglied tippt, der Stapel steht da (echt, nur die Ansicht). Ende.
- **Weg B: zwei Schritte in der bestehenden Folge**, nach dem Wisch nach oben, dieselben Sätze. Sie kommen nur,
  wenn der Knopf beim ersten Besuch schon dasteht. Das trifft ihn selbst nach „Intro erneut anzeigen“ und die
  heutigen Mitglieder, wenn die Einführungen freigegeben werden. Wer neu dazukommt, bekäme den Knopf nie erklärt:
  Die Folge gilt nach dem ersten Besuch als gesehen.
- **Ende:** Der Stapel liegt da wie vorher. An Konto und Liste ist nichts geändert.
- **Zur Entscheidung:**
  1. Weg A oder Weg B. Empfohlen ist A.
  2. Die Zahl im Satz. Empfohlen: „Nach 7 Tagen“ fest im Satz, wie er es gesagt hat. Ändert er die Gültigkeit in den
     Einstellungen, stimmt der Satz nicht mehr, bis er ihn dort ändert (Einstellungen › Allgemein). Die anderen
     Wege: ohne Zahl („nach einigen Tagen“), oder die Einführung liest die Zahl aus der Einstellung (mehr Umbau).
- **Was es nach sich zieht:**
  - Weg A: ein neuer Name am Profil (`atelier-tagesmenue`, der zwölfte von 50), zwei Sätze in drei Sprachen, zwei
    Felder mehr in Einstellungen › Allgemein. Das Atelier muss der Einführung sagen, wann es fertig dasteht; an der
    Seite selbst ändert sich nichts.
  - Bei ihm nach „Intro erneut anzeigen“: erst die Folge des Ateliers (drei Wische, Filter). Ihr letzter Tipp öffnet
    den Filter; schließt er ihn, folgt die neue Folge, wenn der Knopf dasteht.
  - Entsteht der erste Kandidat, während das Atelier offen ist, beginnt die Folge nicht mitten im Wischen, sondern
    beim nächsten Start der App.
  - Die Folge sieht einmal je Start der App nach, beim ersten Öffnen des Ateliers. Steht dann eine Liste ohne den
    Knopf offen (eine eigene, oder eine ohne Kandidaten), versucht sie es erst beim nächsten Start wieder. Wer
    mehrere Listen hat und die geteilte nie als erste offen hat, bekäme sie nicht.
  - Nicht im Plan: das Menü an der Kachel im Tagesmenü („Erzähl, wie war es?“). Es steht im Fahrplan zur Wahl, er
    hat es nicht genannt. „Meine Auswahl“ bleibt, wie sie ist.
- **Hier nicht prüfbar:** iPhone und Safari. Der Stand an der laufenden App mit einem gemeinsamen Kandidaten wird
  beim Bauen geprüft; bis dahin ist der Plan nur am Code gelesen.
- **Entschieden** (01.01.2027, im Auswahl-Dialog):
  1. Zum Weg, als eigene Antwort statt A oder B: „Baue für die Folge einen 100% identischen FAB Button nach, der
     aber nichts öffnen“ (`regeln.md`, R14).
  2. Zur Zahl im Satz: „„Nach 7 Tagen“ fest“. Nicht gewählt: „Ohne Zahl“, „Zahl aus der Einstellung“.
- **Der Plan nach seiner Antwort** (Deutung von Claude, `regeln.md`, R14; er hat sie nicht bestätigt):
  - Ein Schritt in der bestehenden Einführung des Kochateliers, gleich nach dem Wisch nach oben. Keine eigene
    Folge: Mit dem Nachbau fehlt der Knopf beim ersten Besuch nicht mehr. Die andere Lesart von „für die Folge“:
    eine eigene kurze Folge mit dem Nachbau.
  - Hervorgehoben ist der runde Knopf „Zum Tagesmenü“ unten rechts. Hat die Seite ihn noch nicht, zeigt sie ihn
    für die Dauer des Schritts: derselbe Knopf mit demselben Symbol am selben Platz. Wer schon Kandidaten hat, sieht
    den echten.
  - Der Tipp zählt nur: Das Tagesmenü öffnet sich nicht, der Stapel bleibt stehen, die Einführung geht weiter. Der
    zweite Schritt („Zurück zum Swipestapel“) entfällt.
  - Satz: „Dieser Knopf erscheint, sobald du Kandidaten hast: Er führt zu ihnen. Nach 7 Tagen landen sie wieder im
    Stapel. Tippe darauf, und es geht weiter.“ Der freigegebene Satz begann mit „Tippe auf „Zum Tagesmenü“: Dort
    stehen deine Kandidaten.“; das verspräche einen Tipp, der etwas öffnet. Neu ist auch der erste Halbsatz: Nach
    dem Schritt ist der Nachbau wieder weg, und ein neues Mitglied suchte den Knopf sonst vergeblich.
  - Danach wie bisher: „Meine Auswahl“ (nur mit der Funktion), der Filter. Die Einführung hat damit sieben Schritte,
    ohne „Meine Auswahl“ fünf.
  - Dieselbe Folge, kein neuer Name am Profil: Wer die Einführung des Ateliers kennt, sieht den Schritt erst nach
    „Intro erneut anzeigen“.
- **Gebaut** (01.01.2027):
  - Kochatelier, Schritt 4 von 7 (ohne „Meine Auswahl“ 4 von 5), gleich nach dem Wisch nach oben: Unten rechts steht
    der runde Knopf „Zum Tagesmenü“, auch wenn die Liste keinen Kandidaten hat. Es ist der Knopf der Seite selbst,
    mit dem Symbol aus „Bilder & Icons“, 56 × 56 an seinem Platz; die Einführung zeichnet nichts. Der Tipp zählt nur:
    Das Tagesmenü öffnet sich nicht, der Stapel bleibt stehen, es geht zum nächsten Schritt. Danach ist der Knopf
    wieder weg, ebenso nach „Überspringen“.
  - Wer schon Kandidaten hat, sieht im Schritt den echten Knopf. Auch er öffnet in der Einführung nichts, danach wie
    immer.
  - Satz, seit dem 02.01.2027 (seine Antwort „Satz nennt gemeinsame Liste“, Frage 43): „Gibt es in einer gemeinsamen
    Liste Kandidaten, führt dieser Knopf zu ihnen. Nach 7 Tagen landen sie wieder im Stapel. Tippe darauf, und es
    geht weiter.“ Englisch: „Once a shared list has candidates, this button takes you to them. After 7 days they go
    back into the stack. Tap it and we move on.“ Französisch: „Quand une liste partagée a des recettes candidates, ce
    bouton t’y emmène. Après 7 jours, elles retournent dans la pile. Touche-le, et on continue.“ Gebaut war am
    01.01.2027 zuerst der Satz aus dem Plan („Dieser Knopf erscheint, sobald du Kandidaten hast: Er führt zu ihnen.
    …“).
  - Außerhalb der Einführung ist nichts geändert: Ohne Kandidaten gibt es den Knopf nicht, mit Kandidaten öffnet er
    das Tagesmenü.
  - Wo: `nachbau.js` (neu: welche Stelle eine Einführung gerade zeigt), `SeitenEinfuehrung.js` (Feld `nachbau`: Die
    Stelle steht, solange ihr Schritt dran ist), `atelier.js` (`atelierTagesmenue`), `src/components/Tagesmenu.js`
    (der Knopf auch für die Einführung, nur über dem Stapel, ohne Kandidaten ohne Handgriff), Sätze in
    `src/i18n/texte/einfuehrung.js`, Bildschirm `atelier-einfuehrung-tagesmenue` der Sichtprüfung. Die Mechanik ist
    damit berührt.
- **Anders als im Plan, von Claude beim Bauen entschieden** (von ihm nicht bestätigt):
  - Der Schritt kommt in jeder Liste, auch in einer, die das Mitglied allein nutzt. Dort erscheint der echte Knopf
    nie (gemeinsame Kandidaten gibt es erst mit einem zweiten Mitglied), und „… sobald du Kandidaten hast“ stimmte für
    diese Liste nicht. So gebaut, weil er den Knopf für die Folge verlangt hat, ohne Einschränkung. Von ihm am
    02.01.2027 im Auswahl-Dialog entschieden: „Satz nennt gemeinsame Liste“ (nicht gewählt: „Nur in gemeinsamen
    Listen“, „So lassen“). Der Schritt bleibt für alle, der Satz nennt seither die gemeinsame Liste (oben, „Gebaut“;
    Frage 43).
  - Der Nachbau steht nur über dem Stapel. Liegt keiner da (leere Liste, Stapel zu Ende), entfällt der Schritt wie
    die drei Wische davor.
  - Ohne Kandidaten hat der Knopf keinen Handgriff: Er öffnet auch über Tastatur oder Hilfsmittel nichts. Für
    Hilfsmittel heißt er wie der echte.
  - Solange er steht, rückt „Meine Auswahl“ über ihn, wie im Betrieb mit Kandidaten. Im Schritt liegt sie
    abgedunkelt hinter der Karte mit dem Satz, danach steht sie wieder unten.
  - Der Knopf trägt, was in „Bilder & Icons“ eingerichtet ist: in den Testdaten Messer und Gabel (die Vorgabe), im
    echten Projekt die vier Kacheln.
  - Die Zahl steht fest im Satz, wie gewählt. Ändert er die Gültigkeit eines Kandidaten, ändert er den Satz in
    Einstellungen › Allgemein (ein Feld mehr je Sprache).

**Ablaufplan 12: für ein neues Mitglied – Festtafel ohne Favoriten, Einkaufsliste ohne Abfrage (freigegeben und gebaut am 02.01.2027, PR #4115).**
Anlass: die zwei Prüfpunkte des Fahrplans, am 02.01.2027 mit einem neuen Konto an der App angesehen („Fahrplan“, „Die
zwei Prüfpunkte, an der App angesehen“). Vorgelegt als Auswahlfragen mit dem Wortlaut der Sätze; seine Antworten vom
selben Tag: „Eigener Satz ohne Favorit“ und „Abfrage im Schritt weglassen“ (`regeln.md`, R15; Fragen 45 und 46).

- **Beginn, Ende und Zahl der Schritte:** bei beiden Einführungen unverändert.
- **Festtafel, Schritt 2, für Mitglieder ohne Favoriten unter den Menüs der Seite:** Hervorgehoben bleibt der
  Favoriten-Knopf, die Seite dahinter ist leer. Satz: „Noch hast du keinen Favoriten. Du vergibst ihn im geöffneten
  Menü. Tippe noch einmal, und alle Menüs sind wieder da.“ Der Tipp zeigt wie bisher wieder alle Menüs (echt, er
  ändert nur die Ansicht). Wer einen Favoriten hat, liest weiter: „Tippe noch einmal, und alle Menüs sind wieder da.“
- **Rezeptansicht, Schritt am Fenster der Einkaufsliste:** Solange die Einführung das Fenster zeigt, steht darin nur
  die Liste, die Abfrage „Was hast du immer da?“ nicht. Satz und Kreuz bleiben. Gespeichert wird nichts; beim ersten
  eigenen Öffnen stellt die App die Abfrage wie bisher. Die Folge, ihm genannt: Die Einführung zeigt die Abfrage
  nicht vorab.
- **Außerhalb der Einführung:** nichts geändert.
- **Gebaut** (02.01.2027, wie freigegeben):
  - Festtafel: ein zweiter Satz für denselben Schritt (`festtafelAlleOhne`; Englisch: „You have no favourites yet.
    You mark one inside an opened menu. Tap again to bring back all menus.“, Französisch: „Tu n’as pas encore de
    favori. Tu en choisis un dans un menu ouvert. Touche encore une fois pour revoir tous les menus.“). Welcher der
    zwei Sätze gilt, steht beim Öffnen der Festtafel fest: Die Seite sagt am Favoriten-Knopf, ob eines ihrer Menüs
    ein Favorit ist (`data-favoriten` in `src/components/MenuList.js`), und die Einführung beginnt, sobald das
    geladen ist (`bereit` in `src/components/einfuehrung/festtafel.js`).
  - Einkaufsliste: eine Regel in `src/components/VorratFach.css`, die die Abfrage ausblendet, solange eine
    Einführung dem Fenster Platz macht (dasselbe Kennzeichen wie bei R12). Am Fenster selbst und am Vorrat ist
    nichts geändert.
  - Sichtprüfung: neuer Bildschirm `festtafel-favorit-einfuehrung-alle` (der zweite Schritt mit einem Favoriten).
- **Von Claude beim Bauen entschieden** (von ihm nicht bestätigt):
  - „Ohne Favoriten“ heißt: Keines der Menüs, die die Festtafel gerade zeigt, ist ein Favorit. Ein Favorit auf
    einem Menü, das es nicht mehr gibt, zählt nicht: Auch dann wäre die Seite nach dem Tipp leer.
  - Solange die Abfrage aussteht, zeigt die App unter der Liste auch keine Fußzeile (Zähler, „Zurücksetzen“,
    Bring!). Im Schritt steht im Fenster deshalb nur Titel, Rezeptname und Liste. Wer die Abfrage schon beantwortet
    hat, sieht das Fenster wie bisher, mit dem Fach „Habe ich immer da“ und der Fußzeile.
  - In Einstellungen › Allgemein hat die Festtafel damit einen Satz mehr zum Einrichten (sechs statt fünf, je
    Sprache). Ein Mitglied sieht davon weiter vier, wer kein Menü anlegen darf drei.
  - Lädt die Festtafel ihre Favoriten nicht innerhalb von zehn Sekunden (kein Netz), beginnt die Einführung nicht
    und gilt nicht als gesehen; sie kommt beim nächsten Start der App. So hält es auch die Rezeptansicht.
- **Geprüft** (02.01.2027, an der laufenden App gegen die Emulatoren, Chromium im Handyformat, Rolle Bearbeiten,
  neues Konto):
  - Festtafel ohne Favorit, 393 × 793 und 320 × 568 px: Schritt 2 zeigt den neuen Satz (116 Zeichen), bei 320 px
    in vier Zeilen, Karte ganz im Bild und nicht über dem Knopf. Ein Tipp neben den Knopf bewirkt nichts, der Tipp
    auf den Knopf holt die Menüs zurück, danach wie bisher bis zum Ende (das Menü öffnet sich, die Einführung ist
    weg). Mit einem Favoriten: der bisherige Satz, die Kachel des Favoriten bleibt stehen. Mit einem Favoriten nur
    auf ein Menü, das es nicht gibt: der neue Satz. In der Rolle Lesen: drei Schritte, der neue Satz im zweiten.
    Englisch (98 Zeichen) und Französisch (118) bei 320 px: Satz vollständig, Karte im Bild.
  - Einkaufsliste an der Rezeptansicht, Konto nie nach dem Vorrat gefragt: Im Schritt steht die Abfrage in keinem
    Bild (gezählt je Bild vom Tipp bis zum Schritt und beim Schließen, rund 200 Bilder je Durchgang, kein
    Aufblitzen). Zu sehen sind von sechs Zeilen bei 393 × 793 px sechs, bei 375 × 667 px sechs, bei 320 × 568 px
    fünf (vorher drei, eine, keine). Ein Tipp auf einen Haken bewirkt nichts, das Kreuz schließt, `vorrat/{uid}`
    bleibt leer. Beim ersten eigenen Öffnen danach stellt die App die Abfrage, und „Nicht jetzt“ beantwortet sie
    dort wie immer. Als Admin bei 320 px gleich. Mit gewähltem Vorrat und nach „Nicht jetzt“ unverändert: Fach
    und Fußzeile stehen da, sechs Zeilen.
  - Bildschirme der Sichtprüfung hell und dunkel neu aufgenommen und angesehen: die vier Schritte der Festtafel,
    der neue mit Favorit, die Schritte „Einkaufsliste“, ihr Fenster und „Kochmodus“ der Rezeptansicht (16
    Aufnahmen).
  - `npm run test:ci` (495 Suites, 8950 Tests), Lint, knip und der Build mit dem Startbudget (350,0 kB von 352 kB)
    sind grün.
  - Nicht prüfbar: iPhone und Safari. Nicht geprüft: die Rolle Kommentieren; Englisch und Französisch am Fenster
    der Einkaufsliste (dessen Satz ist unverändert); das Fenster in der dunklen Ansicht bei 320 px.

**Ablaufplan 13: Einführung des Kochmodus, dazu der Multikochmodus (vorgelegt am 02.01.2027, von ihm am selben Tag nicht freigegeben: Der Multikochmodus mit dem Wechsel zwischen zwei Rezepten fehlte; ergänzt und erneut vorgelegt, siehe „Ablaufplan 13, ergänzt“ weiter unten).**
Seine Wahl vom selben Tag: womit weiter, „Kochmodus“; als Stellen „Schrittkarte wischen“, „Timer „20 Min.““, „Lasche
„Kochmodus““ und, als eigene Antwort, „Multikochmodus“; keine weiteren (Fragen 49 und 50). Gelesen am Code und an der
laufenden App angesehen („Fahrplan“, „1 · Kochmodus“; der Multikochmodus unten).

- **Beginn:** beim ersten Öffnen des Kochmodus am Handy im Hochformat, über den Knopf „Kochmodus“ am Rezept. Das
  ist auch der letzte Tipp der ersten Folge der Rezeptansicht: Ein neues Mitglied kommt also aus ihr gleich in
  diese. Nicht, wenn der Kochmodus aus dem Ablauf eines Menüs geöffnet ist oder durch Drehen ins Querformat aufging
  (dort fehlt die Lasche); dann beim nächsten Mal. Wer sie sieht: wie bei jeder Einführung (Handy, Testmodus und
  Berechtigung der Rolle, Gäste nie). Der Kochmodus ist dafür eine eigene Seite (`kochmodus`).
- **Schritt 1, die Schrittkarte:** Im Rahmen steht die Karte des ersten Schritts. Satz: „Jede Karte ist ein Schritt
  des Rezepts. Wische nach links, und der nächste Schritt kommt.“ Der Wisch ist echt, er ändert nur die Ansicht. Hat
  das Rezept nur einen Schritt, entfällt er.
- **Schritt 2, der Timer:** Die Einführung holt die erste Karte mit einer Zeitangabe nach vorn; Rahmen und Satz
  erscheinen, wenn sie steht (R13). Im Rahmen steht die Pille mit der Zeit („20 Min.“). Satz: „Nennt ein Schritt
  eine Zeit, startest du hier den Timer dafür. Am Ende meldet er sich mit einem Ton. Tippe darauf, und es geht
  weiter.“ Empfohlen: Der Tipp zählt nur (zur Entscheidung, unten). Hat das Rezept keinen Schritt mit Zeitangabe,
  entfällt er (zur Entscheidung, unten).
- **Schritt 3, die Lasche:** Im Rahmen steht die grüne Lasche am rechten Rand. Satz: „Über diese Lasche beendest du
  den Kochmodus. Du kannst sie hoch und runter schieben. Tippe darauf, und die Einführung ist zu Ende.“ Der Tipp
  zählt nur: Der Kochmodus bleibt offen, und das Mitglied kocht weiter. Der echte Tipp würfe es zurück in die
  Rezeptansicht, aus der es eben kam. (Im Fahrplan stand dieser Tipp noch als echt.)
- **Ende:** Nach dem Tipp auf die Lasche ist die Einführung weg, der Kochmodus steht frei da.
- **Multikochmodus, eine eigene Folge mit einem Schritt (`kochmodus-mehrere`):** nur für Mitglieder, deren Rolle der
  Schalter „parallel kochen“ freigibt (`parallelKochen`; Vorgabe des Codes: für alle Rollen aus). Im Rahmen steht der
  runde Knopf oben rechts in der Titelzeile. Satz: „Kochst du mehrere Gerichte, nimmst du hier ein weiteres Rezept
  dazu. Das bisherige läuft im Hintergrund weiter und wartet unten in einer Leiste. Tippe darauf, und die Einführung
  ist zu Ende.“ Der Tipp zählt nur: Der echte öffnete das Fenster „Was kochst du dazu?“, und ein dort gewähltes
  Rezept kommt in die Kochsitzung, die am Konto steht und auf allen Geräten gilt (R12). Eigene Folge nach R8, wie
  „Mein Netzwerk“: Wer den Kochmodus schon kennt und den Schalter später bekommt, sieht nur sie. Wer neu ist, sieht
  sie am nächsten Rezept, das er im Kochmodus öffnet (je geöffnetem Rezept läuft eine Folge).
- **Nicht im Plan** (von ihm nicht gewählt oder nicht vorgeschlagen): die Balken oben, „Heute gekocht“, die Zutaten
  unten, die Marke eines laufenden Timers. Vom Multikochmodus: das Fenster „Was kochst du dazu?“ und die Leiste
  selbst. Die Leiste steht erst da, wenn ein zweites Rezept kocht; der Satz am Knopf nennt sie.
- **Länge:** drei Schritte; zwei an einem Rezept ohne Zeitangabe oder mit nur einem Schritt. Die Folge des
  Multikochmodus hat einen.
- **Zur Entscheidung:**
  1. Der Tipp auf den Timer. Empfohlen: Er zählt nur. Der andere Weg: echt, mit einem zweiten Schritt, der ihn am
     roten Quadrat wieder stoppt. Dann fragt das Gerät beim ersten Start womöglich mitten in der Einführung, ob die
     App Mitteilungen senden darf (eine einmalige Abfrage, R15), und wer nach dem Start „Überspringen“ tippt, hat
     einen laufenden Timer, der später klingelt.
  2. Ein Rezept ohne Zeitangabe. Empfohlen: Der Schritt entfällt dort. Folge: Wer den Kochmodus zum ersten Mal an
     einem solchen Rezept öffnet, bekommt den Timer nie erklärt. Der andere Weg: eine eigene Folge für den Timer,
     die am ersten Rezept mit Zeitangabe beginnt (wie das Schloss an der Rezeptansicht). Dann sehen ihn alle, aber
     erst am zweiten Rezept, das sie im Kochmodus öffnen.
  3. Der Multikochmodus. Empfohlen: die eigene Folge mit dem einen Schritt oben. Die anderen Wege: derselbe Schritt
     in der Folge des Kochmodus, vor der Lasche (dann sieht ihn nie, wer den Kochmodus schon kennt und den Schalter
     später bekommt); oder mehr zeigen, auch das Fenster und die Leiste (dafür lege ich ihm erst die Stellen vor).
  Dazu, in der Frage nach der Freigabe: ob ein Satz das Querformat nennt. Empfohlen: nein, die Sätze bleiben kurz.
  Mit Satz hieße Schritt 1: „Jede Karte ist ein Schritt. Wische nach links, und der nächste kommt. Drehst du das
  Handy quer, stehen die Schritte untereinander.“
- **Entschieden** (seine Antworten im Auswahl-Dialog am 02.01.2027): zum Timer „Tipp zählt nur“; zum Rezept ohne
  Zeitangabe „Schritt entfällt dort“. Zur Freigabe kein Ja, sondern: „Es fehlt noch der Multikochmodus und Wechsel
  zwischen zwei Rezepten im Kochmodus“; zum Multikochmodus „Mehr zeigen“. Der eine Schritt am Knopf genügt ihm also
  nicht. Als Nächstes: die Stellen des Multikochmodus zur Auswahl (Frage 52), dann der ergänzte Plan.
- **Was es nach sich zieht:** vier neue Sätze in drei Sprachen, einrichtbar (R6); zwei neue Namen am Profil. Die
  Folge des Multikochmodus sieht niemand, solange der Schalter für keine Rolle an ist (wie er im echten Projekt
  steht, ist von hier nicht geprüft). Das Startbudget hat 2 kB Luft (Tech-Check P88); reicht es nicht, steht das vor
  dem Bau bei ihm.
- **Hier nicht prüfbar:** iPhone und Safari, und ob das Gerät nach Mitteilungen fragt.

**Der Multikochmodus, an der laufenden App angesehen** (02.01.2027, wie oben, die Rolle Bearbeiten mit dem Schalter
`parallelKochen`; 393 × 793 und 320 × 568 px): Mit dem Schalter hat der Kochmodus oben eine Titelzeile mit dem Namen
des Rezepts und rechts den runden Knopf „Weiteres Rezept dazunehmen“ (Topf mit Plus). Der Tipp öffnet von unten das
Fenster „Was kochst du dazu?“ mit „Abbrechen“, der Zeile „… läuft im Hintergrund weiter, samt Timer.“ und einer
Suche; Vorschläge gab es in den Testdaten keine. Schließen ohne Wahl hinterlässt nichts. Ein gewähltes Rezept kommt
nach vorn, das bisherige steht unten in einer Leiste („Linsensuppe … Schritt 1 / 4“), dazu kurz der Hinweis „…
läuft im Hintergrund“ mit „Zurück“; die Schrittkarte wird um die Leiste kürzer (bei 320 px noch 191 px hoch). Ein
Tipp auf die Leiste tauscht die beiden. Die Lasche beendet nur das Rezept vorn, das andere rückt nach; ein zweiter
Tipp beendet den Kochmodus. Am Konto: Schon das Öffnen des Kochmodus legt mit dem Schalter `cookingSessions/{uid}`
an (das Rezept vorn, die Kennung des Geräts); mit dem zweiten Rezept stehen dort beide mit ihrem Schritt. Nicht
angesehen: Vorschläge im Fenster („Zuletzt gekocht“, verknüpfte Rezepte), mehr als zwei Rezepte, das Wischen in der
Leiste, die Leiste außerhalb des Kochmodus.

**Die Stellen des Multikochmodus, zur Auswahl vorgelegt am 02.01.2027 (Frage 52).** Dazu am Code gelesen
(`CookingAddRecipeSheet.js`, `CookingSessionDock.js`, `CookingModeTitleBar.js`): Das Fenster schlägt vor, was zum
Rezept gehört (Rezepte der Festtafel, aus der es geöffnet ist, verknüpfte Rezepte, bis zu fünf zuletzt gekochte);
ein neues Mitglied ohne Kochtagebuch sieht nur die Suche. In der Leiste holt ein Tipp das Rezept nach vorn, ein
Wisch nach links nimmt es aus der Sitzung (mit „Rückgängig“). Außerhalb des Kochmodus steht die Leiste unter der
Kopfzeile der App. Die Chips in der Titelzeile sind die Timer anderer Schritte desselben Rezepts, nicht die anderen
Rezepte.

- Empfohlen: der Knopf „Rezept dazunehmen“, das Fenster „Was kochst du dazu?“, die Leiste (Rezept wechseln).
- Weitere, nicht empfohlen: die Lasche bei zwei Rezepten (beendet nur das Rezept vorn), ein Rezept aus der Leiste
  wischen, die Leiste außerhalb des Kochmodus (die letzten zwei nur am Code gelesen).
- Nicht vorgeschlagen: die Timer-Chips der Titelzeile (gehören zum Timer, den es auch ohne Schalter gibt), die
  Grenze von sechs Rezepten, das Karussell am Tablet und die Schiene im Querformat (Einführungen gibt es nur am
  Handy hochkant).
- Die Leiste gibt es erst mit einem zweiten Rezept. Drei Wege dorthin stehen ihm zur Wahl: eine Übung (das Mitglied
  nimmt wirklich ein Rezept dazu und wechselt, gespeichert wird nichts, am Ende kocht nur das erste; empfohlen,
  weil er den Wechsel gezeigt haben will und eine Einführung nichts am Konto hinterlässt, R12); die Leiste
  nachbauen mit einem Rezept des Kochbuchs als Beispiel, der Tipp zählt nur (R14, aber mit geliehenen Daten); oder
  eine eigene kurze Folge, sobald das Mitglied selbst ein zweites Rezept dazugenommen hat. Echt dazunehmen und
  stehen lassen steht nicht zur Wahl: Das Rezept bliebe in der Kochsitzung am Konto.
- Dazu gefragt: wann die Einführung des Multikochmodus kommt (eigene Folge beim nächsten Rezept, eigene Folge gleich
  danach, oder in der Folge des Kochmodus).
- **Gewählt** (seine Antworten im Auswahl-Dialog am 02.01.2027): die drei empfohlenen Stellen, „Keine weiteren“,
  „Übung mit zweitem Rezept“, „Eigene Folge, nächstes Rezept“.

**Ablaufplan 13, ergänzt um den Multikochmodus als Übung (erneut vorgelegt und freigegeben am 02.01.2027; beide Teile gebaut am selben Tag: Teil 1 die Folge des Kochmodus, Teil 2 die Übung des Multikochmodus).**
Die Folge des Kochmodus bleibt, wie oben vorgelegt, mit seinen zwei Entscheidungen: Der Tipp auf den Timer zählt nur,
und an einem Rezept ohne Zeitangabe entfällt der Schritt. Der Schritt am Knopf allein (oben: „Multikochmodus, eine
eigene Folge mit einem Schritt“) gilt nicht mehr; an seine Stelle tritt diese Folge.

- **Beginn:** am nächsten Rezept, das das Mitglied nach der Folge des Kochmodus öffnet und in den Kochmodus schaltet
  (Handy, hochkant, nicht aus dem Ablauf eines Menüs). Nur mit dem Schalter „parallel kochen“ der Rolle
  (`parallelKochen`; Vorgabe des Codes: für alle Rollen aus). Wer den Kochmodus schon kennt und den Schalter später
  bekommt, sieht nur sie (R8). Kochen schon mehrere Rezepte, wartet sie auf ein Rezept, das allein kocht: In eine
  echte Kochsitzung greift die Übung nicht ein.
- **Schritt 1, der Knopf „Rezept dazunehmen“:** Im Rahmen steht der runde Knopf oben rechts. Satz: „Kochst du mehrere
  Gerichte, nimmst du hier ein weiteres Rezept dazu. Tippe darauf.“ Der Tipp ist echt: Er öffnet das Fenster „Was
  kochst du dazu?“ und ändert sonst nichts.
- **Schritt 2, das Fenster „Was kochst du dazu?“:** Das ganze Fenster steht hell und scharf im Rahmen, der Satz
  darüber. Satz: „Wähle ein Rezept, das du dazunimmst. Es ist eine Übung: Nach der Einführung kocht wieder nur dein
  Rezept.“ Das Mitglied tippt ein Rezept an. Es kommt nach vorn, das bisherige wandert in die Leiste unten. Eine
  Übung (R12): Die Kochsitzung schreibt nichts, weder auf das Gerät noch ans Konto, es zählt kein Aufruf des Rezepts
  und kein Nutzungszähler. „Abbrechen“ lässt sich in dem Schritt nicht bedienen.
- **Schritt 3, die Leiste:** Im Rahmen steht die Leiste unten mit dem ersten Rezept. Satz: „Dein erstes Rezept läuft
  im Hintergrund weiter und wartet hier. Tippe darauf, und es kommt wieder nach vorn. Damit ist die Einführung zu
  Ende.“ Der Tipp tauscht die beiden, auch das in der Übung.
- **Ende:** Die Einführung ist weg, das Übungs-Rezept verschwindet aus der Leiste, und es kocht wieder nur das erste
  Rezept, am selben Schritt wie vorher. Auch nach „Überspringen“ mitten in der Übung.
- **Länge:** drei Schritte. Zusammen mit der Folge des Kochmodus sechs, auf zwei Rezepte verteilt.
- **Zur Entscheidung:**
  1. Woher das zweite Rezept kommt, wenn das Fenster keine Vorschläge hat (ein neues Mitglied ohne Kochtagebuch
     sieht dort nur die Suche). Empfohlen: Das Fenster zeigt für die Übung bis zu drei Rezepte aus dem Kochbuch zum
     Antippen, unter einer eigenen Überschrift („Zum Üben“); hat es eigene Vorschläge, bleiben die. Die Suche lässt
     sich in der Übung dann nicht bedienen. Der andere Weg: Das Mitglied sucht selbst, wie im Alltag. Dann öffnet
     die Tastatur, und ob sie am iPhone neben der Karte der Einführung Platz lässt, ist von hier nicht prüfbar.
  2. In einem Stück oder in zwei Teilen. Empfohlen: zuerst die Folge des Kochmodus (klein, sieht jedes Mitglied),
     dann die Übung (greift in die Kochsitzung ein, sieht nur, wer den Schalter hat). Der andere Weg: beides
     zusammen, oder die Übung erst, wenn der Schalter für eine Rolle an ist.
- **Was es nach sich zieht:** sechs neue Sätze in drei Sprachen (sieben mit der Überschrift), einrichtbar (R6); zwei
  neue Namen am Profil. Die Kochsitzung bekommt einen Übungszustand, den nur die Einführung benutzt: Solange er
  läuft, speichert sie nichts und nimmt nichts von anderen Geräten an; danach steht sie wie vorher. Das ist ein
  Eingriff in den Kern des Multikochmodus und braucht eigene Tests. Sätze und Schritte laden erst, wenn eine Folge
  dran ist; ins Startpaket kommen nur der Name der Seite und der Übungszustand (2 kB Luft, Tech-Check P88; gemessen
  wird beim Bau, reicht es nicht, steht das vorher bei ihm). Die Folge sieht niemand, solange der Schalter für
  keine Rolle an ist; wie er im echten Projekt steht, ist von hier nicht geprüft.
- **Hier nicht prüfbar:** iPhone und Safari; ein zweites Gerät, das während der Übung dieselbe Kochsitzung offen hat.
- **Entschieden** (seine Antworten im Auswahl-Dialog am 02.01.2027): „Ja, so bauen“; zum zweiten Rezept der Übung
  „Drei Rezepte zum Antippen“; zur Reihenfolge „Zwei Teile, Kochmodus zuerst“. Teil 1 ist die Folge des Kochmodus,
  Teil 2 die Übung des Multikochmodus.
- **Gebaut, Teil 1: die Folge des Kochmodus** (02.01.2027, wie freigegeben):
  - Der Kochmodus ist für die Einführungen eine eigene Seite mit einer Folge, `kochmodus`
    (`src/components/einfuehrung/kochmodus.js`): drei Schritte mit den Sätzen `kochmodusKarte`, `kochmodusTimer`
    und `kochmodusLasche`, Deutsch wie freigegeben. Englisch: „Each card is one step of the recipe. Swipe left and
    the next step appears.“, „When a step names a time, you start its timer here. It sounds when the time is up.
    Tap it and we move on.“, „This tab ends cooking mode. You can slide it up and down. Tap it and the introduction
    is over.“ Französisch: „Chaque carte est une étape de la recette. Balaie vers la gauche, et l’étape suivante
    arrive.“, „Quand une étape indique une durée, tu lances ici son minuteur. À la fin, il sonne. Touche-le, et on
    continue.“, „Cette languette termine le mode cuisine. Tu peux la faire glisser vers le haut ou le bas.
    Touche-la, et l’introduction est terminée.“
  - Die App erkennt den Kochmodus daran, dass die Rezeptansicht die Kopfzeile der App ausblendet
    (`src/app/Hauptapp.js`); dass er hochkant dasteht, liest die Folge an der Lasche ab. Am Kochmodus selbst ist
    nichts geändert: Die Folge findet Karte, Timer und Lasche an dem, was die Seite ohnehin zeigt.
  - Welche Schritte es gibt, steht beim Beginn fest: ohne zweite Karte kein Wisch, ohne Zeitangabe kein Timer. Die
    Folge hat so drei, zwei oder einen Schritt; der an der Lasche ist immer der letzte, sein Satz sagt das Ende an.
  - Mechanik, für alle Einführungen: Ein Schritt kann sagen, um welche Stelle der Rahmen nach dem Handgriff liegt
    (`danach`: die Karte, die nach dem Wisch vorn steht). Und ein Fingerzug, der an einer Stelle beginnt, deren Tipp
    nur zählt, rollt nichts mehr darunter weg (`sperre.js`); so hält es die Scroll-Sperre der Dialoge schon bei
    jedem echten Tipp.
  - Einstellungen › Allgemein zeigt für die Sätze einen Abschnitt „Kochmodus“ mit drei Sätzen je Sprache (R6).
  - Sichtprüfung: Bildschirme `kochmodus-einfuehrung-karte`, `-timer` und `-lasche`; `kochmodus` steht in
    `EINFUEHRUNG_SEITEN`.
- **Von Claude beim Bauen entschieden, Teil 1** (die zwei Folgen am ersten Rezept und die Lasche hat er am
  02.01.2027 im Auswahl-Dialog bestätigt, beide mit „So lassen“, Frage 56; das Übrige nicht):
  - Welcher Timer: der an der Karte vorn oder an der nächsten danach, die eine Zeit nennt; gibt es danach keine,
    der erste davor. Die Einführung holt dessen Karte nach vorn (R13).
  - Am ersten Rezept folgen damit zwei Folgen aufeinander: die fünf Schritte der Rezeptansicht, deren letzter Tipp
    den Kochmodus öffnet, und dort gleich die drei des Kochmodus. So steht es im Plan („beim ersten Öffnen des
    Kochmodus“); zusammen sind es acht Schritte.
  - Beim Wisch folgt der Rahmen der Karte, die hinausgleitet, und liegt danach um die neue. Die neue Karte kommt
    also kurz abgedunkelt ins Bild, bevor sie hell dasteht.
  - Im Schritt an der Lasche lässt sie sich nicht verschieben, obwohl der Satz es sagt: Der Tipp zählt nur, die
    Seite bekommt die Berührung nicht.
  - Im Querformat beginnt die Folge nicht (dort gibt es keine Lasche). Wer an einem kleinen Handy länger als zehn
    Sekunden quer bleibt, bekommt sie erst am nächsten geöffneten Rezept, nicht mehr an diesem.
  - Ein Tablet hochkant bis 768 px Breite zählt für die Einführungen wie bisher als Handy: Auch dort läuft die
    Folge.
- **Anders als im Plan, Teil 1:** nichts.
- **Geprüft, Teil 1** (02.01.2027, an der laufenden App gegen die Emulatoren, Chromium im Handyformat, Rolle
  Bearbeiten ohne den Schalter `parallelKochen`; Rezept mit vier Schrittkarten, die dritte mit „20 Minuten“):
  - Die ganze Folge bei 393 × 793 und 320 × 568 px. Schritt 1: Der Rahmen liegt um die Karte, der Satz steht
    darunter. Tipps auf die Lasche, die Balken der Schritte und die Karte bewirken nichts. Der Wisch nach links
    bringt die zweite Karte, der Rahmen liegt dann um sie. Schritt 2: Die dritte Karte rollt nach vorn, der Rahmen
    liegt um „20 Min.“, der Satz darunter. Ein Tipp daneben auf die Karte bewirkt nichts; der Tipp auf „20 Min.“
    startet keinen Timer und bringt Schritt 3. Schritt 3: Der Rahmen liegt um die Lasche, der Satz darunter (bei
    320 px darüber). Der Tipp beendet die Einführung, der Kochmodus bleibt offen, `kochmodus` steht am Konto unter
    den gesehenen. Danach ist alles echt: „20 Min.“ startet den Timer, die Lasche beendet den Kochmodus, und beim
    nächsten Öffnen kommt keine Einführung mehr.
  - Zwei Fehler, die erst an der laufenden App auffielen und behoben sind: Der Wisch an der Karte kam unter der
    Einführung nicht an (die Karte rollt in einer Spur, und nur was zur Stelle gehört, darf rollen; die Spur ist
    jetzt Teil der Stelle). Und ein Fingerzug, der an „20 Min.“ begann, schob die Karte weg; die Stelle war dann
    nur noch über „Überspringen“ zu verlassen. Nach der Änderung an der Sperre bleibt die Karte stehen, nach
    links wie nach rechts, und ein Tipp mit leicht verrutschtem Finger zählt weiter. Ziehen an der Lasche
    verschiebt sie im Schritt nicht.
  - Andere Rezepte: zwei Schritte ohne Zeitangabe ergeben „Schritt 1 von 2“ an der Karte und „Schritt 2 von 2“ an
    der Lasche; ein einziger Schritt ergibt nur die Lasche („Schritt 1 von 1“). Steht die Zeit nur im ersten von
    zwei Schritten, rollt nach dem Wisch die erste Karte zurück, und ein Tipp auf die Lasche bewirkt dort nichts.
  - Aus der ersten Folge der Rezeptansicht: Nach ihren fünf Schritten öffnet der letzte Tipp den Kochmodus, dort
    steht „Schritt 1 von 3“. Nach „Überspringen“ und zurück in der Rezeptansicht kommt am selben Rezept nichts mehr.
  - Querformat: bei 793 × 393 px keine Einführung; zurückgedreht und den Kochmodus geöffnet, beginnt sie. Bei
    568 × 320 px ebenso keine; nach gut zehn Sekunden quer kommt sie auch hochkant an diesem Rezept nicht mehr.
  - Mit dem Schalter `parallelKochen`: Über der Karte steht die Titelzeile, der Rahmen sitzt an Karte, „20 Min.“
    und Lasche wie sonst. In der Rolle Lesen: drei Schritte. Im Fenster 768 × 1024 px: drei Schritte, der Rahmen
    sitzt.
  - Englisch und Französisch bei 320 × 568 px: Die Sätze stehen vollständig da, die Karte mit dem Satz ganz im
    Bild und nicht über der Stelle. Die Lasche ist dort höher („Cooking mode“, „Mode cuisine“), der Rahmen auch.
  - Bildschirme der Sichtprüfung hell und dunkel aufgenommen und angesehen: die drei Schritte, der Kochmodus ohne
    Einführung und der letzte Schritt der Rezeptansicht (10 Aufnahmen).
  - `npm run test:ci` (496 Suites, 8961 Tests), Lint, knip und der Build mit dem Startbudget (350,0 kB von 352 kB,
    unverändert) sind grün.
  - Nicht prüfbar: iPhone und Safari, dort vor allem der Wisch an der Karte unter der Einführung und ein Tipp auf
    „20 Min.“, bei dem der Finger etwas verrutscht. Nicht geprüft: die Rolle Kommentieren; ein echtes Tablet; ein
    Timer, der beim Beginn der Folge schon läuft (nur im Test der Schritte).
- **Gebaut, Teil 2: die Übung des Multikochmodus** (02.01.2027, wie freigegeben bis auf den Punkt unter „Anders als
  im Plan, Teil 2“):
  - Der Kochmodus hat eine zweite Folge, `kochmodus-mehrere` (`src/components/einfuehrung/kochmodus.js`,
    `folgen.js`): drei Schritte mit den Sätzen `kochmodusDazu`, `kochmodusWaehlen` und `kochmodusWechseln`, Deutsch
    wie freigegeben. Englisch: „When you cook several dishes, this is where you add another recipe. Tap it.“, „Pick a
    recipe to add. Just practice: after the introduction, only your own recipe is cooking again.“, „Your first recipe
    keeps running in the background and waits here. Tap it and it comes back to the front. That ends the
    introduction.“ Französisch: „Quand tu cuisines plusieurs plats, tu ajoutes ici une autre recette. Touche le
    bouton.“, „Choisis une recette à ajouter. C’est pour t’exercer : après l’introduction, seule ta recette est de
    nouveau en cours.“, „Ta première recette continue en arrière-plan et attend ici. Touche-la, et elle revient au
    premier plan. L’introduction est alors terminée.“
  - Sie hängt am Schalter `parallelKochen` der Rolle (`BRAUCHT` in `folgen.js`): Ohne ihn steht sie nicht an und
    gilt nicht als gesehen. Sie beginnt nur an einem Rezept, das allein kocht: Der Knopf „Rezept dazunehmen“ ist da,
    und es gibt weder Leiste noch Karussell. Kochen schon mehrere, kommt sie an diesem Rezept nicht.
  - Mechanik, für alle Einführungen: Eine Übung kann über mehrere Schritte laufen. Die Schritte nennen denselben
    Namen (`uebungslauf`); solange einer von ihnen dran ist, läuft sie, und sie endet mit der Einführung, auch nach
    „Überspringen“ (`src/components/einfuehrung/uebungslauf.js`). Das Zeichen an der Stelle (`uebung`, Atelier und
    Kochbuch) reicht hier nicht: Es gilt nur, solange ein Schritt seine Stelle zeigt.
  - Die Kochsitzung hat einen Übungszustand (`beginneUebung`, `beendeUebung` in
    `src/contexts/CookingSessionContext.js`), den die Rezeptansicht ein- und ausschaltet
    (`src/components/rezeptansicht/useKochuebung.js`). Solange er läuft, schreibt sie nichts auf das Gerät und nichts
    ans Konto, nimmt nichts von anderen Geräten an, zählt keinen Aufruf des dazugenommenen Rezepts und meldet nicht
    „läuft im Hintergrund“. Am Ende steht sie wie bei Beginn; steht dann noch das Übungs-Rezept vorn, kommt zuerst
    das eigene zurück, an seinem Schritt und mit seinen Portionen. Ohne Einführung ist der Zustand nie an.
  - Das Fenster „Was kochst du dazu?“ (`src/components/CookingAddRecipeSheet.js`) zeigt in der Übung, wenn es keine
    eigenen Vorschläge hat, bis zu drei Rezepte des Kochbuchs unter „Zum Üben“ (Englisch „To practise“, Französisch
    „Pour t’exercer“). Ohne Einführung ist das Fenster unverändert.
  - Einstellungen › Allgemein zeigt im Abschnitt „Kochmodus“ jetzt sechs Sätze je Sprache (R6).
  - Sichtprüfung: Bildschirme `kochmodus-mehrere-einfuehrung-dazu`, `-waehlen` und `-wechseln`. Der letzte
    scheitert, wenn nach der Übung am Konto ein Rezept in der Kochsitzung steht.
  - Tests: `uebungslauf.test.js`, `CookingSessionContext.uebung.test.js`, dazu Fälle in `SeitenEinfuehrung.test.js`,
    `CookingAddRecipeSheet.test.js` und `kochmodus.test.js` (dort am echten Kochmodus mit echter Kochsitzung).
- **Von Claude beim Bauen entschieden, Teil 2** (von ihm nicht bestätigt):
  - Welche drei Rezepte unter „Zum Üben“ stehen: die ersten drei des Kochbuchs, die Schritte haben, ohne das Rezept
    vorn.
  - Das Fenster ist in der Übung niedriger, höchstens 62 % des Bildschirms statt 78 %: Sonst hätte der Satz darüber
    keinen Platz. Bei 320 × 568 px sind zwei der drei Rezepte ganz zu sehen, die Liste rollt.
  - Die Meldung „… läuft im Hintergrund“ erscheint in der Übung nicht: Sie läge unter der Einführung und böte
    „Zurück“ an.
  - Während der Übung schreibt die Kochsitzung gar nichts, auch nicht für das eigene Rezept. Dass dieses Gerät das
    Rezept im Kochmodus vorn hat, steht deshalb erst nach der Einführung am Konto: Sie beginnt, bevor die Kochsitzung
    es geschrieben hat.
  - Ein Rezept, das allein in der Kochsitzung steht (vom letzten Kochen oder von einem anderen Gerät), zählt als
    „kocht allein“: Die Folge kommt, und danach steht es wieder an seinem Schritt.
  - Im Schritt an der Leiste lässt sich ihr Rezept wie sonst nach links wischen; das Löschen dahinter lässt sich
    nicht antippen.
  - Schritt 2 wartet bis zu sechs Sekunden auf die Rezepte des Fensters. Hat das Kochbuch kein weiteres Rezept mit
    Schritten und das Mitglied keine Vorschläge, entfallen Schritt 2 und 3 nach der Wartezeit.
  - Ein Tablet hochkant bekommt die Folge nicht: Dort steht statt der Leiste ein Karussell, und die drei Sätze
    stimmten nicht.
- **Anders als im Plan, Teil 2:** Die Überschrift „Zum Üben“ ist ein Text des Fensters, in drei Sprachen, und lässt
  sich nicht in den Einstellungen einrichten; der Plan zählte sie zu den einrichtbaren Sätzen. Einrichtbar sind die
  drei Sätze der Schritte. Sonst nichts.
- **Geprüft, Teil 2** (02.01.2027, an der laufenden App gegen die Emulatoren, Chromium im Handyformat mit echter
  Berührung, Rolle Bearbeiten mit dem Schalter `parallelKochen`; Rezept mit vier Schrittkarten):
  - Die ganze Folge bei 393 × 793, 375 × 667 und 320 × 568 px. Schritt 1: Der Rahmen liegt um den runden Knopf, der
    Satz steht darunter. Tipps auf die Lasche und die Karte und ein Wisch bewirken nichts; der Tipp auf den Knopf
    öffnet das Fenster. Schritt 2: Das Fenster steht hell und scharf im Rahmen, der Satz darüber, darin „Zum Üben“
    mit drei Rezepten. Tipps auf „Abbrechen“, in die Suche (sie bekommt keinen Fokus) und über das Fenster bewirken
    nichts.
    Nach der Wahl steht das gewählte Rezept vorn, das erste in der Leiste, ohne Meldung. Schritt 3: Der Rahmen liegt
    um die Leiste, der Satz darüber. Tipps auf Knopf, Karte und Lasche bewirken nichts; der Tipp auf das Rezept der
    Leiste tauscht die beiden, und die Einführung endet. Danach kocht nur das erste Rezept, am selben Schritt, ohne
    Leiste, und `kochmodus-mehrere` steht am Konto unter den gesehenen.
  - An den Daten: Während der Übung und drei Sekunden danach führt die Kochsitzung am Konto und auf dem Gerät kein
    zweites Rezept, und für das Übungs-Rezept ist kein Aufruf gezählt. Danach ist alles echt: Dasselbe Dazunehmen
    (gesucht und angetippt) zeigt die Meldung, steht auf dem Gerät und am Konto und zählt einen Aufruf; das Fenster
    ist wieder so hoch wie sonst und zeigt nur den Hinweis auf die Suche.
  - „Überspringen“ in jedem der drei Schritte: Die Einführung ist weg, das Fenster zu, es kocht nur das erste
    Rezept, gespeichert ist nichts; der nächste Wisch an der Schrittkarte geht wie immer.
  - Ein Rezept, das schon in der Kochsitzung stand (von einem anderen Gerät, am dritten Schritt): Die Folge kommt,
    in der Leiste steht „Schritt 3 / 4“, und nach der Übung steht es wieder am dritten Schritt, am Konto wie auf dem
    Gerät.
  - Keine Folge, und dann auch nicht als gesehen vermerkt: wenn schon zwei Rezepte kochen, ohne den Schalter, und im
    Fenster 768 × 1024 px.
  - Mit eigenem Vorschlag („Zuletzt gekocht“): Das Fenster zeigt den, „Zum Üben“ fehlt.
  - Beide Folgen nacheinander: Am ersten Rezept läuft die Folge des Kochmodus; am selben Rezept kommt danach nichts
    mehr, auch nicht beim erneuten Öffnen des Kochmodus. Am nächsten Rezept beginnt die Übung.
  - Englisch und Französisch bei 320 × 568 px, Französisch auch bei 375 × 667: Die Sätze stehen vollständig da, die
    Karte mit dem Satz ganz im Bild und nicht über der Stelle.
  - Ein Fehler meiner ersten Fassung, der erst an der laufenden App auffiel: Bei 320 px Breite war im Fenster nur
    ein Rezept ganz zu sehen. Das Fenster ist seither etwas höher (62 % statt 58 %).
  - Bildschirme der Sichtprüfung hell und dunkel aufgenommen und angesehen: die drei Schritte der Übung, die drei
    des Kochmodus und der Kochmodus ohne Einführung (14 Aufnahmen).
  - `npm run test:ci` (498 Suites, 8991 Tests), Lint, knip und der Build sind grün. Startbudget: 350,3 kB von
    352 kB, vorher 350,0; es bleiben 1,7 kB Luft (Tech-Check P88).
  - Nicht prüfbar: iPhone und Safari; ein zweites Gerät, das während der Übung dieselbe Kochsitzung offen hat (nur
    im Test: Was es schreibt, nimmt dieses Gerät in der Übung nicht an). Nicht geprüft: die Rollen Lesen und
    Kommentieren; ein Timer, der während der Übung abläuft; ein echtes Tablet.

**Die Stellen der Einkaufsliste, zur Auswahl vorgelegt am 02.01.2027 (Frage 61).** Gewählt hat er die Einkaufsliste
als nächste Einführung (Frage 60). Aus seiner Auswahl ist Ablaufplan 14 entstanden (unten).

- **Am Code gelesen** (`ShoppingListModal.js`, `VorratFach.js`, `VorratAuswahl.js`, `useGemerkteListe.js`,
  `public/FAQ.md`): Die Liste ist ein Fenster und geht an vier Stellen auf: am Rezept, am Menü, an einer privaten
  Liste und am Event. Am Menü, an der Liste und bei verlinkten Rezepten steht davor das Fenster „Portionen für
  Einkaufsliste“. Ein Haken und ein zurückgeholter Eintrag werden je Person am Konto gemerkt, auf allen Geräten, bis
  alles abgehakt ist, „Zurücksetzen“ getippt wird oder sich die Liste ändert. Der Stift ändert eine Zeile nur,
  solange die Liste offen ist. „Bring!“ übergibt alles nicht Abgehakte, verlässt die App und legt beim ersten Mal
  einen Freigabe-Link für Rezept oder Menü an; an privaten Listen fehlt der Knopf. Am Event gibt es den Abschnitt
  „Habe ich immer da“ nicht.
- **An der laufenden App angesehen** (Chromium im Handyformat 393 × 793 und 320 × 568, Rolle Bearbeiten, ohne
  Einführung; am Rezept und am Menü, nicht an privater Liste und Event):
  - Beim allerersten Öffnen steht unten die Abfrage „Was hast du immer da?“. Solange sie dasteht, fehlen der
    Abschnitt „Habe ich immer da“, der Zähler, „Zurücksetzen“ und „Bring!“. Bei 393 px sind vier von fünf Zeilen zu
    sehen, bei 320 px keine: Die Abfrage füllt das Fenster (483 von 568 px). „Nicht jetzt“ speichert einen leeren
    Vorrat, „übernehmen“ den gewählten; danach steht das Fach da.
  - Ein Haken steht sofort am Konto (`users/{uid}/einkaufslisten/…`), „Zurücksetzen“ löscht ihn dort wieder. Nach
    dem Schließen und erneuten Öffnen ist der Haken noch da.
  - Das Fach klappt auf einen Tipp auf. Steht nichts aus dem Vorrat auf der Liste, zeigt es nur „Nichts davon steht
    auf dieser Liste“ oder „Noch nichts ausgewählt“ und „Auswahl ändern“.
  - In den Grunddaten der Testumgebung (`scripts/screenshots/seed.js`) trägt keine Zutat eine Kennung
    (`ingredientID`): Dort steht im Fach nie etwas, auch mit gewähltem Vorrat. Ein Eintrag im Fach, das Zurückholen
    und die Marke „diesmal kaufen“ waren deshalb an diesem Tag nur am Code gelesen. Berichtigt beim Bau am selben
    Tag: Der Satz „Für den Bau brauchen die Testdaten ein Rezept mit Kennungen“ stimmte nicht. Die Sichtprüfung
    setzt für die Bildschirme des Vorrats schon Zutaten mit Kennungen an die Linsensuppe (`ZUTATEN_MIT_ID` in
    `scripts/screenshots/capture.js`); die Einführung nutzt dieselben.
- **Empfohlen:** eine Zutat abhaken, der Abschnitt „Habe ich immer da“, der Knopf „Bring!“.
- **Weitere, nicht empfohlen:** die Abfrage „Was hast du immer da?“ (sie erklärt sich in zwei Zeilen selbst, und bei
  320 px ist neben ihr kein Platz für den Satz der Einführung; ohne eigenen Schritt begänne die Einführung, sobald
  sie beantwortet ist), der Stift „Zutat bearbeiten“, „Zurücksetzen“.
- **Nicht vorgeschlagen:** das Fenster „Portionen für Einkaufsliste“ (am Menü zeigt es schon die Einführung der
  Menüansicht), „Auswahl ändern“ im aufgeklappten Fach, die Marken „diesmal kaufen“ und „große Menge“, der Zähler
  und „Haken vom …“ (Anzeigen).
- **Dazu gefragt:** wie die Einführung mit „Bring!“ umgeht, dessen echter Tipp die App verlässt: Der Tipp zählt nur,
  mit einem Satz (empfohlen), oder mit seinen Bildschirmfotos der Bring!-App wie beim Kurzbefehl (R11). Der echte
  Tipp steht nicht zur Wahl: Er gäbe die Liste heraus und legte einen Freigabe-Link an (R12).
- **Gewählt** (seine Antworten im Auswahl-Dialog am 02.01.2027): die drei empfohlenen Stellen, „Keine weiteren“,
  zu „Bring!“: „Tipp zählt nur, ein Satz“.

**Ablaufplan 14: Einführung der Einkaufsliste (freigegeben und gebaut am 02.01.2027, Frage 62).** Aus seiner
Auswahl der Stellen. Freigegeben mit „Ja, so bauen“; zu den zwei Punkten zur Entscheidung: „Übung, nichts
gespeichert“ und „Nur mit allen drei Stellen“.

- **Beginn:** Das Mitglied öffnet eine Einkaufsliste selbst, also nicht im Schritt einer anderen Einführung
  (Rezeptansicht, Menüansicht), und an der Liste stehen alle drei Stellen: mindestens eine Zeile, der Abschnitt
  „Habe ich immer da“ und der Knopf „Bring!“. Das ist die Liste eines Rezepts oder Menüs. An einer privaten Liste
  fehlt „Bring!“, am Event „Habe ich immer da“: Dort wartet die Einführung und gilt nicht als gesehen (zur
  Entscheidung, unten). Wer die Abfrage „Was hast du immer da?“ noch vor sich hat, beantwortet sie zuerst; die
  Einführung beginnt danach im selben Fenster.
- **Wer sie sieht:** wie jede Einführung nur am Handy, nur mit Onboarding-Testmodus und Berechtigung, keine Gäste.
- **Schritt 1 von 3, eine Zutat abhaken:** Im Rahmen steht die erste Zeile, die noch keinen Haken hat. Satz: „Hake ab,
  was du schon hast oder was im Einkaufswagen liegt. Es ist eine Übung: Nach der Einführung ist der Haken wieder
  weg. Tippe auf das Kästchen.“ Das Mitglied tippt auf das Kästchen: Die Zeile ist durchgestrichen, unten zählt
  „1 / 5 erledigt“. Empfohlen als Übung (R12): Am Konto wird nichts gemerkt (zur Entscheidung, unten).
- **Schritt 2 von 3, „Habe ich immer da“:** Im Rahmen steht der eingeklappte Abschnitt unter der Liste. Satz: „Was du
  immer da hast, steht hier statt auf der Liste. Fehlt doch etwas, tippst du es an, und es steht für dieses Mal
  wieder oben. Tippe darauf, und es klappt auf.“ Der Tipp ist echt: Der Abschnitt klappt auf, gespeichert wird
  dabei nichts. Wer noch nichts gewählt hat („Nicht jetzt“), liest einen eigenen Satz (R15): „Hier stünde, was du
  immer da hast. Du hast noch nichts gewählt: Das holst du nach der Einführung über „Auswahl ändern“ nach. Tippe
  darauf, und es klappt auf.“ Einen Eintrag zurückholen und „Auswahl ändern“ lassen sich im Schritt nicht bedienen.
- **Schritt 3 von 3, „Bring!“:** Im Rahmen steht der Knopf unten rechts. Satz: „Für unterwegs übergibst du die Liste
  an Bring!: alles, was nicht abgehakt ist, ohne das, was du immer da hast. Tippe darauf, und die Einführung ist zu
  Ende.“ Der Tipp zählt nur (seine Antwort vom 02.01.2027): Die App wird nicht verlassen, nichts geht an Bring!, es
  entsteht kein Freigabe-Link.
- **Ende:** Die Einführung ist weg, die Liste steht offen da wie vorher: Der Haken der Übung ist wieder weg, frühere
  eigene Haken stehen unverändert. Der Abschnitt „Habe ich immer da“ bleibt aufgeklappt, so ist gleich zu sehen,
  was darin steht. „Überspringen“ steht in jedem Schritt und endet genauso.
- **Zur Entscheidung:**
  1. Der Haken in Schritt 1. Als Übung (empfohlen): zu sehen, aber nicht gemerkt, danach wieder weg. So hat er bei
     der Stimme im Atelier, der Liste im Kochbuch und dem Favoriten entschieden. Oder echt: Der Haken bleibt am
     Konto, auf allen Geräten, bis das Mitglied ihn wegnimmt; der Satz sagt das dann.
  2. Wo die Einführung beginnt. Nur an einer Liste mit allen drei Stellen (empfohlen): immer drei Schritte, vier
     Sätze, jeder sieht alles. Folge: Wer Listen nur aus privaten Listen oder Events öffnet, sieht sie erst an
     einem Rezept oder Menü; wer keinen Freigabe-Link anlegen darf (Rollen Lesen und Kommentieren), nur an einem
     Rezept oder Menü, das schon einen hat. Oder an jeder Liste: Was dort fehlt, entfällt, und der letzte Schritt
     sagt das Ende an. Folge: sechs statt vier Sätze, und wer an einer privaten Liste beginnt, bekommt „Bring!“ nie
     erklärt.
- **Was es nach sich zieht:**
  - Solange die Einführung läuft, ist das Fenster niedriger, damit der Satz darunter Platz hat (wie bei den anderen
    Fenstern, R12); die Liste rollt darin. Bei 320 px Breite sind dann etwa zwei Zeilen zu sehen.
  - Vier neue Sätze in Deutsch, Englisch und Französisch, einrichtbar in Einstellungen › Allgemein (R6).
  - Die Einführungen von Rezeptansicht und Menüansicht bleiben, wie sie sind; außerhalb der Einführung ändert sich
    an der Einkaufsliste nichts.
  - Die Testdaten der Sichtprüfung bekommen ein Rezept, dessen Zutaten Kennungen tragen: Sonst steht im Abschnitt
    nie etwas. (Beim Bau berichtigt: Das Rezept gab es schon, oben, „Die Stellen der Einkaufsliste“.)
  - Startbudget: 1,7 kB Luft (Tech-Check P88). Die neue Einführung braucht eine Zeile im Startcode; gemessen wird
    beim Bauen. Reicht die Luft nicht, erfährt er es, bevor am Budget etwas geändert wird. (Beim Bau berichtigt:
    Es waren 1,1 kB, unten, „Geprüft“. Gereicht hat es.)
- **Hier nicht prüfbar:** iPhone und Safari; das echte Symbol des Knopfs „Bring!“ (die Testdaten zeigen eine
  Tasche); ob die Kennungen der Zutaten im echten Bestand so vollständig sind wie in den Testdaten.
- **Gebaut (02.01.2027, Commit 12d5cd96, PR #4118):**
  - Schritte in `src/components/einfuehrung/einkaufsliste.js`, als Seite `einkaufsliste` in `seiten.js`. Vier Sätze
    in Deutsch, Englisch und Französisch (`einkaufslisteHaken`, `einkaufslisteVorrat`, `einkaufslisteVorratLeer`,
    `einkaufslisteBring`), einrichtbar unter dem Bereich „Einkaufsliste“ (R6).
  - Das Fenster als Seite: `ShoppingListModal.js` meldet über `gemeldet.js` (bis Ablaufplan 15
    `einkaufslisteOffen.js`), dass es dasteht, sobald der
    Vorrat beantwortet und die Abfrage zu ist, „Bring!“ im Fuß steht und mindestens eine Zeile offen ist. Steht
    beim Öffnen schon eine Einführung im Bild (der Schritt der Rezeptansicht), meldet es nichts. `Hauptapp.js`
    nennt die Einkaufsliste als erste der offenen Seiten, sie liegt über Rezept und Menü. Ob der Abschnitt
    „Habe ich immer da“ dasteht, liest die Einführung am Fenster ab (am Event fehlt er: Dort wartet sie).
  - Schritt 1 ist eine Übung über die ganze Einführung (`uebungslauf: 'einkaufsliste'`): `useGemerkteListe` führt
    die Haken solange nur im Fenster und schreibt nichts; danach gilt wieder, was am Konto gemerkt ist.
  - Schritt 2 liest am Kopf des Abschnitts ab, dass er aufgeklappt ist. Ob noch nichts gewählt ist, sagt der
    Abschnitt selbst (`data-leer` in `VorratFach.js`); danach richtet sich der Satz.
  - Schritt 3: Der Tipp kommt beim Knopf nicht an (`ohneWirkung`).
  - Platz: Solange die Einführung das Fenster zeigt, gibt bei wenig Höhe zuerst die Liste nach und erst dann der
    Abschnitt, der dann in sich rollt (zwei Regeln in `ShoppingListModal.css` unter `[data-einfuehrung-platz]`).
    Für alle Einführungen: Ist das Fenster niedriger geworden, rollt die Mechanik die Stelle mit dem Ring wieder
    ins Bild, wenn sie in einer Liste steht, die rollt (`SeitenEinfuehrung.js`).
  - Sichtprüfung: `einkaufsliste-einfuehrung-haken`, `-vorrat`, `-bring` und `einkaufsliste-leer-einfuehrung-vorrat`;
    ihr Aufräumen bricht ab, wenn danach eine Liste am Konto gemerkt ist oder das Rezept einen Freigabe-Link hat.
  - Tests: `src/components/einfuehrung/einkaufsliste.test.js` (15, an der echten Liste), zwei weitere in
    `SeitenEinfuehrung.test.js`.
- **Von Claude beim Bauen entschieden** (bei der Abgabe gesagt; Punkt 1 hat er bestätigt, die anderen nicht):
  1. Der Rahmen liegt um das ganze Fenster, hell und scharf wie bei den anderen Fenstern (R12); um die Stelle zum
     Tippen liegt ein Ring (die erste offene Zeile, der Kopf des Abschnitts, der Knopf). Der Plan nannte „Im
     Rahmen steht die erste Zeile“: Allein im Rahmen stünde sie in einem sonst unscharfen Fenster. Von ihm am
     02.01.2027 bestätigt: „So lassen“ (Frage 66).
  2. Durchgelassen wird in Schritt 1 ein Tipp in der ganzen Zeile mit dem Ring, weil das Kästchen nur 18 px misst.
     Einen Haken setzt weiter nur das Kästchen.
  3. Solange die Übung läuft, lässt sich keine Zeile bearbeiten (Stift, Doppeltipp): Sonst stünde mitten in der
     Einführung ein Eingabefeld da.
  4. Steht am Vorrat etwas, aber nichts davon auf dieser Liste („Habe ich immer da (0)“, „Nichts davon steht auf
     dieser Liste“; an der Menüliste der Testdaten so gesehen), liest das Mitglied den normalen Satz von Schritt 2.
     Der eigene Satz gilt nur, wenn noch nichts gewählt ist.
  5. Bei 320 px Breite ist weniger zu sehen, als der Plan sagte („etwa zwei Zeilen“): in Schritt 1 die Zeile mit
     dem Ring und je nach Sprache eine weitere, in Schritt 2 höchstens eine, in Schritt 3 keine (dort stehen der
     aufgeklappte Abschnitt, gekürzt und in sich rollend, und der Knopf). Die Stelle des Schritts ist immer ganz
     zu sehen.
- **Geprüft (02.01.2027)** an der laufenden App, Chromium mit echten Fingertipps, gegen die Emulatoren, Rolle
  Bearbeiten; der letzte Durchgang aller Fälle lief mit dem Stand von Commit 12d5cd96:
  - Neues Konto, nie nach dem Vorrat gefragt (393 × 793, 375 × 667, 320 × 568): Erst steht die Abfrage da, ohne
    Einführung. Nach „übernehmen“ beginnt die Einführung im selben Fenster. Mit „Nicht jetzt“ (393 und 320 px)
    ebenso, in Schritt 2 mit dem Satz für den leeren Vorrat. Mit schon gewähltem Vorrat beginnt sie sofort.
  - Je Schritt: Das Fenster steht hell im Rahmen, die Karte mit dem Satz darunter und ganz im Bild, der Ring an
    der Stelle und im Fenster. Maße bei 393 px: Fenster von 16 bis 617, Karte von 637 bis 777, sieben Zeilen ganz
    zu sehen (in Schritt 3 drei). Bei 375 px vier Zeilen (in Schritt 3 keine). Bei 320 px: Fenster von 16 bis 369,
    Karte von 389 bis 552, eine Zeile; in Schritt 3 ist der Abschnitt 96 px hoch und rollt, „Bring!“ steht im Ring.
  - Tipps daneben bewirken nichts. Schritt 1: Kopf des Abschnitts, „Bring!“, Kreuz, Stift, eine andere Zeile,
    Doppeltipp auf den Text der Zeile (kein Haken, kein Eingabefeld, nichts am Konto). Schritt 2: eine Zeile,
    „Bring!“. Schritt 3: ein Eintrag des Abschnitts, „Auswahl ändern“, der Kopf des Abschnitts (er bleibt offen,
    keine Abfrage). Bei 320 px liegt die zweite Zeile in Schritt 2 verdeckt unter dem Abschnitt; der Probe-Tipp
    auf ihre Stelle trifft dort den Kopf des Abschnitts, und der klappt auf, wie es der Schritt will.
  - An den Daten, nach dem Tipp auf „Bring!“: Der Haken ist weg („0 / 9 erledigt“), der Abschnitt offen; unter
    `users/{uid}/einkaufslisten/` steht kein Dokument, am Rezept kein Freigabe-Link, an Bring! ging keine Anfrage
    (mitgeschnitten), und `einkaufsliste` steht am Konto unter den gesehenen. Danach ist alles echt: Ein Haken steht
    am Konto und ist nach dem Schließen und Öffnen noch da; die Einführung kommt nicht wieder.
  - Mit vier eigenen Haken von früher (320 px): Der Ring liegt an der ersten offenen Zeile, sie ist ins Bild
    gerollt. Am Konto stehen während und nach der Einführung dieselben vier Haken.
  - „Überspringen“ in Schritt 2: Die Einführung ist weg, der Haken auch, nichts am Konto, gilt als gesehen.
  - Die Folge der Rezeptansicht wird nicht gestört: Ihr vierter Schritt zeigt das Fenster, die Einführung der
    Einkaufsliste beginnt dort nicht und gilt danach nicht als gesehen; es folgt ihr fünfter Schritt.
  - Keine Einführung, und dann auch nicht als gesehen vermerkt: Rolle Lesen an einem Rezept ohne Freigabe-Link und
    die Einkaufsliste einer privaten Liste (beide ohne „Bring!“). Am Event nur im Test (kein Abschnitt).
  - Am Menü: Die Einführung läuft; am Ende steht keine Liste am Konto und kein Freigabe-Link am Menü.
  - Englisch (393 px) und Französisch (320 px, mit leerem Vorrat): Die Sätze stehen vollständig da, die Karte ganz
    im Bild. Dunkle Ansicht: wie hell.
  - Ein Fehler meiner ersten Fassung, der erst bei 320 px auffiel: In Schritt 3 schob der aufgeklappte Abschnitt
    den Fuß mit „Bring!“ aus dem niedrigen Fenster, der Tipp ging ins Leere. Daher die zwei Regeln zum Platz.
  - Bildschirme der Sichtprüfung hell und dunkel aufgenommen und angesehen: die vier neuen und zwei der
    Einkaufsliste ohne Einführung (`einkaufsliste-vorrat-offen`, `einkaufsliste-haken`), zwölf Aufnahmen.
  - `npm run test:ci` (499 Suites, 9008 Tests), Lint, knip und der Build sind grün. Startbudget: 351,1 kB von
    352 kB, vorher 350,9; es bleiben 0,9 kB Luft (Tech-Check P88). Die Grenze ist nicht geändert. Die früher hier
    notierten Werte (350,3 und 350,0 kB, „1,7 kB Luft“) waren ohne die Platzhalter gemessen, mit denen die CI baut;
    mit ihnen ist der Startcode rund 0,6 kB größer. Verglichen sind hier zwei Builds mit Platzhaltern.
  - Nicht prüfbar: iPhone und Safari; das echte Symbol des Knopfs „Bring!“; die Kennungen im echten Bestand.
    Nicht geprüft: die Rolle Kommentieren, ein Tablet, ein zweites Gerät, das während der Übung Haken setzt (am
    Code gelesen: Die Übung zeigt ihren eigenen Stand, bis sie endet).
  - Aufgefallen, ohne Einführung und nicht behoben: Bei 320 px Breite verdrängt der aufgeklappte Abschnitt die
    Liste ganz („Nebenbefunde“). Die Einführung lässt den Abschnitt am Ende offen, wie freigegeben; an einem so
    kleinen Handy steht das Mitglied danach also vor diesem Bild und muss den Abschnitt selbst zuklappen.


**Die Stellen des Tagesmenüs im Kochatelier, zur Auswahl vorgelegt am 02.01.2027 (Frage 72).** Gewählt hat er das
Tagesmenü als nächste Einführung (Frage 67). Gewählt hat er am selben Tag alle drei empfohlenen Stellen und beide
weiteren (den Filter für eine andere Liste und für alle Listen), „Erzähl, wie war es?“ als Übung und den Beginn beim
offenen Tagesmenü (Frage 72). Gebaut ist nichts.

- **Am Code gelesen** (`Tagesmenu.js`, `kochatelier/Kachel.js`, `kochatelier/kachelMenue.js`,
  `kochatelier/useAnsicht.js`, `utils/listenRezepte.js`, `public/FAQ.md`): Das Tagesmenü ist keine eigene Seite,
  sondern eine Ansicht des Ateliers: statt des Stapels stehen unter dem Titel „Kochatelier“ die gemeinsamen
  Kandidaten der Liste als Kacheln. Es steht da nach einem Tipp auf „Zum Tagesmenü“ und von selbst, wenn der Stapel
  zu Ende ist (keine Karte mehr, oder der Kandidaten-Wert aus Einstellungen › Kochatelier ist erreicht). Gemeinsame
  Kandidaten gibt es nur in einer Liste mit mehreren Mitgliedern und nur unter den Rezepten, für die man selbst
  gestimmt hat; in „Für dich entdeckt“ stehen an ihrer Stelle die eigenen Kandidaten.
  - Kachel: Ein Tipp öffnet das Rezept; nach dem Schließen steht wieder das Tagesmenü da.
  - Symbol „…“ an der Kachel: Darüber liegt unsichtbar ein Auswahlfeld, ein Tipp öffnet die Auswahl des Handys mit
    der Überschrift „Erzähl, wie war es?“. „Ich bin enttäuscht“ legt das Rezept für alle Mitglieder der Liste ins
    Archiv, „Zweite Chance, bitte“ parkt es für alle. „Koche ich mal wieder“ zieht es in die Zielliste der Liste um
    (es verlässt die Liste, die Stimmen werden gelöscht), „Koche ich regelmäßig“ ebenso und setzt es als Favorit.
    Alles gilt sofort, ohne Rückfrage und ohne „Rückgängig“; die Kachel verschwindet. Die zwei Antworten mit Umzug
    gibt es nur, wenn die Liste eine Zielliste hat und die Rolle Rezepte bearbeiten darf. Liegt das Rezept schon in
    der Zielliste, fehlt das Symbol.
  - „Zurück zum Swipestapel“ unten rechts: nur solange der Stapel nicht zu Ende ist. Ändert nur die Ansicht.
  - Filter unten links: eine andere Liste wählen; ein Tipp auf die aktive Liste zeigt die Kandidaten aller Listen
    (nur aus dem Tagesmenü einer Liste mit mehreren Mitgliedern).
  - „Meine Auswahl“ über „Zurück zum Swipestapel“: nur mit der Berechtigung „Testmodus Tagesmenü“.
- **An der laufenden App angesehen** (Chromium im Handyformat 390 × 664, ohne Einführung, mit den Testdaten der
  Sichtprüfung: Liste zu zweit, zwei gemeinsame Kandidaten; Bildschirme `kochatelier-ergebnisse`, `-auswahl` und
  `-alle-listen`, dazu ausgelesen, welche Knöpfe und Antworten dastehen): zwei Kacheln, an jeder das Symbol; die
  Auswahl bietet dort zwei Antworten („Ich bin enttäuscht“, „Zweite Chance, bitte“), die Liste der Testdaten hat
  keine Zielliste. Unten links der Filter, unten rechts „Zurück zum Swipestapel“, darüber „Meine Auswahl“; in der
  Ansicht aller Listen steht nur der Filter.
- **Nach seiner Auswahl angesehen** (02.01.2027, ebenso, Rolle Bearbeiten ohne „Meine Auswahl“, so ist sein Konto;
  393 × 793 und 320 × 568):
  - Im Tagesmenü stehen unten links der Filter und unten rechts „Zurück zum Swipestapel“, sonst kein Knopf. Bei
    320 px passt alles (zwei Kacheln nebeneinander, je 139 px breit).
  - Der Filter ist ein Feld am unteren Rand (210 px hoch): oben die Speisekategorien, darunter die Listen als
    Pillen, die aktive zuerst, ganz unten ein Suchfeld. Das Suchfeld bekommt beim Öffnen sofort die Eingabe: Am
    Handy geht damit die Tastatur auf (hier nicht zu sehen, Chromium hat keine).
  - Ein Tipp auf die aktive Liste schließt den Filter und zeigt die Kandidaten aller Listen; dort steht nur noch
    der Filter, „Zurück zum Swipestapel“ fehlt. Zurück geht es über den Filter und einen Tipp auf eine Liste.
  - Ein Tipp auf eine andere Liste zeigt ihr Tagesmenü nur, wenn sie gemeinsame Kandidaten hat; sonst liegt dort
    ihr Stapel.
  - Mit Zielliste bietet die Auswahl vier Antworten; an einem Rezept, das schon in der Zielliste liegt, fehlt das
    Symbol.
  - Ist der Stapel zu Ende, steht das Tagesmenü von selbst da, ohne „Zurück zum Swipestapel“. Hat das Mitglied nur
    eine Liste im Atelier, fehlt dann auch der Filter: Es gibt keinen runden Knopf.
  - Die geöffnete Auswahl ist ein Fenster des Handys und am iPhone anders als im Chromium; sie lässt sich hier
    nicht prüfen.
- **Empfohlen:** die Kacheln (ein Satz sagt, was hier steht), das Symbol „…“ mit „Erzähl, wie war es?“, „Zurück zum
  Swipestapel“.
- **Weitere, nicht empfohlen:** der Filter im Tagesmenü für eine andere Liste (der Filter hat schon einen Schritt in
  der Einführung des Ateliers), die Kandidaten aller Listen (versteckt hinter einem Tipp auf die aktive Liste).
- **Nicht vorgeschlagen:** „Zum Tagesmenü“ (hat seit Ablaufplan 11 seinen Schritt am nachgebauten Knopf), „Meine
  Auswahl“ (zwei Schritte in der Einführung des Ateliers), ein eigener Schritt für „Kachel öffnet das Rezept“ (führt
  weg; gehört in den Satz der Kacheln).
- **Dazu gefragt:** wie die Einführung mit „Erzähl, wie war es?“ umgeht, dessen Antworten für alle in der Liste
  gelten (R12: an geteilten Daten bleibt nichts hängen): als Übung (die Auswahl des Handys öffnet sich, die Antwort
  wird nicht gespeichert; empfohlen) oder „Tipp zählt nur“. Und wann die Einführung beginnt: wenn das Tagesmenü zum
  ersten Mal mit mindestens einer Kachel dasteht (empfohlen), oder schon am Stapel, sobald „Zum Tagesmenü“
  erscheint, mit dem echten Tipp darauf als erstem Schritt.
- **Startbudget:** Die letzten Einführungen haben den Start um je 0,1 bis 0,2 kB vergrößert („Startdateien“); bei
  0,9 kB Luft passt eine weitere voraussichtlich noch, gemessen wird beim Bau. Berichtigt: In der Auswahlfrage 67
  stand, die nächste Einführung reiße die Grenze voraussichtlich. Das war zu hoch gegriffen; knapp wird es mit den
  übernächsten.


**Ablaufplan 15: Einführung des Tagesmenüs im Kochatelier (vorgelegt und freigegeben am 02.01.2027, Frage 73).** Aus
seiner Auswahl der Stellen (Frage 72). Freigegeben mit „Ja, so bauen“; zum Filter hat er „Ein Schritt, Filter
öffnet sich“ gewählt (Fassung 1 unter „Zur Entscheidung“).

- **Beginn:** wenn im Kochatelier das Tagesmenü einer gemeinsamen Liste zum ersten Mal mit mindestens einer Kachel
  dasteht: nach dem Tipp auf „Zum Tagesmenü“, oder von selbst, wenn der Stapel zu Ende ist (seine Antwort: „Wenn das
  Tagesmenü offen ist“). Wie jede Einführung nur am Handy, mit Onboarding-Testmodus und Berechtigung. Eine eigene
  Folge (R8): Wer die Einführung des Ateliers kennt, sieht nur sie. Nicht in „Für dich entdeckt“ (dort stehen die
  eigenen Kandidaten, der erste Satz stimmte nicht), nicht in der Ansicht aller Listen und nicht in „Meine Auswahl“.
  Wer seine Listen allein nutzt, bekommt sie nie: Dort gibt es kein Tagesmenü.
- **Schritt 1 · Die Kacheln.** Im Rahmen: die Kacheln. Satz: „Das ist euer Tagesmenü: die Rezepte, auf die ihr euch
  in dieser Liste geeinigt habt. Nach 7 Tagen landen sie wieder im Stapel. Ein Tipp auf eine Kachel öffnet später ihr
  Rezept: Tippe auf eine, und es geht weiter.“ Das Mitglied tippt auf eine Kachel. Der Tipp zählt nur, das Rezept
  öffnet sich nicht (es führte mitten in der Einführung weg, R12).
- **Schritt 2 · Das Symbol an der Kachel („Erzähl, wie war es?“).** Im Rahmen: die erste Kachel, die das Symbol hat,
  ein Ring um das Symbol. Satz: „Gekocht? Dann sag hier, wie es war: Je nach Antwort kommt das Rezept für alle in der
  Liste ins Archiv, später wieder in den Stapel oder in eure Zielliste. Zum Üben, gespeichert wird nichts: Tippe auf
  das Symbol und wähle eine Antwort.“ Das Mitglied tippt, die Auswahl des Handys öffnet sich echt, es wählt eine
  Antwort. Eine Übung (seine Antwort: „Übung, nichts gespeichert“): Die Antwort wird nicht gespeichert, keine Stimme
  ändert sich, das Rezept bleibt in der Liste, die Kachel bleibt stehen. Schließt es die Auswahl ohne Antwort,
  bleibt der Schritt stehen. Der Satz nennt das Symbol nicht beim Aussehen: Es lässt sich in „Bilder & Icons“
  einrichten. Gebaut wie die Wahl der Liste im Kochbuch (Ablaufplan 10).
- **Schritt 3 · „Zurück zum Swipestapel“.** Im Rahmen: der runde Knopf unten rechts. Satz: „Hier kommst du zurück zum
  Stapel und wischst weiter. Tippe darauf, und es geht weiter.“ Der Tipp zählt nur: Er führte mitten in der
  Einführung weg (R12). Das Tagesmenü bleibt stehen.
- **Schritt 4 · Der Filter.** Im Rahmen: der runde Knopf unten links. Satz: „Tippe auf den Filter: Dort wechselst du
  zum Tagesmenü einer anderen Liste. Ein Tipp auf die aktive Liste zeigt die Kandidaten aller Listen.“ Der Tipp ist
  echt: Der Filter öffnet sich, und die Einführung ist zu Ende, wie beim Filter in der Einführung des Ateliers. Das
  Mitglied kann beides gleich ausprobieren. Gespeichert wird dabei nichts, der Filter ändert nur die Ansicht.
- **Fehlt eine Stelle,** entfällt ihr Schritt: Schritt 2, wenn keine Kachel das Symbol hat (alle Rezepte liegen schon
  in der Zielliste); Schritt 3, wenn der Stapel zu Ende ist; Schritt 4, wenn es keinen Filter gibt (nur eine Liste im
  Atelier und der Stapel zu Ende). Der dann letzte Schritt sagt das Ende an („…, und die Einführung ist zu Ende.“):
  dafür je eine eigene Fassung der Sätze 1 bis 3. Zusammen sieben Sätze in drei Sprachen, einrichtbar wie alle.
- **Ende:** Der Filter ist offen, die Einführung vorbei. Im Tagesmenü ist nichts verändert. „Überspringen“ endet
  ebenso, ohne offenen Filter.
- **Zur Entscheidung:** wie weit die Einführung in den Filter hineinführt. Gewählt hat er beide Stellen („Filter:
  andere Liste“, „Filter: alle Listen“).
  1. Ein Schritt, der Filter öffnet sich (oben, empfohlen): vier Schritte. Der Satz nennt beides, ausprobiert wird
     nach der Einführung. Kein Schritt spielt im offenen Filter, in dem am iPhone die Tastatur aufgeht; das lässt
     sich hier nicht prüfen.
  2. Bis zu allen Listen: fünf Schritte. Nach dem Filter folgt ein Schritt im offenen Filter, ein echter Tipp auf
     die aktive Liste zeigt die Kandidaten aller Listen. Die Einführung endet in dieser Ansicht; dort fehlt „Zurück
     zum Swipestapel“, zurück geht es nur über den Filter (der Satz sagt es). Der Filter holt in der Einführung die
     Tastatur nicht.
  3. Hin und zurück: sieben Schritte. Wie 2, danach wieder Filter und ein Tipp auf die eigene Liste; die Einführung
     endet im Tagesmenü der Liste. Die längste Folge, vier ihrer Schritte sind Tipps im Filter.
  In keiner Fassung wechselt die Einführung wirklich in eine andere Liste: Hat die keine gemeinsamen Kandidaten,
  liegt dort ihr Stapel, und die Einführung stünde nicht mehr im Tagesmenü.
- **Was es nach sich zieht:** Das Tagesmenü meldet der App, wann es dasteht (wie die Einkaufsliste); am Start kommt
  damit voraussichtlich 0,1 bis 0,2 kB dazu, bei 0,9 kB Luft (P88). Gemessen wird beim Bau; reicht es nicht, erfährt
  er es, bevor an der Grenze etwas geändert wird. Solange die Einführung läuft, speichert die Seite die Antwort aus
  „Erzähl, wie war es?“ nicht; außerhalb ändert sich am Kochatelier nichts. Die Sichtprüfung bekommt die Bildschirme
  der Schritte.
- **Hier nicht prüfbar:** iPhone und Safari, vor allem das Auswahlfenster des iPhones in Schritt 2. Zum Abnehmen
  braucht er eine gemeinsame Liste mit mindestens einem Kandidaten und „Intro erneut anzeigen“.
- **Beim Bau zu klären:** dass die Einführung des Ateliers (die Wische am Stapel) nicht dazwischenkommt, wenn ein
  Mitglied das Atelier zum ersten Mal öffnet und gleich im Tagesmenü steht (Stapel zu Ende).
- **Gebaut (02.01.2027, PR #4120):**
  - Schritte in `src/components/einfuehrung/tagesmenue.js`, als eigene Seite `tagesmenue` in `seiten.js`. Keine
    weitere Folge von `atelier`: Eine Folge, deren Seite nach zehn Sekunden nicht bereitsteht, setzt für die Sitzung
    aus, und das Tagesmenü steht oft erst viel später da. Sieben Sätze in Deutsch, Englisch und Französisch
    (`tagesmenueKacheln`, `tagesmenueKachelnEnde`, `tagesmenueWieWarEs`, `tagesmenueWieWarEsEnde`,
    `tagesmenueZurueck`, `tagesmenueZurueckEnde`, `tagesmenueFilter`), einrichtbar unter dem Bereich „Tagesmenü im
    Kochatelier“ (R6).
  - Die Seite meldet sich selbst: `Tagesmenu.js` meldet über `gemeldet.js` (`useMelde`), wann das Tagesmenü einer
    gemeinsamen Liste mit mindestens einer Kachel dasteht; `Hauptapp.js` nennt `tagesmenue` vor `atelier`. Der
    Speicher ist die verallgemeinerte Meldung der Einkaufsliste (vorher `einkaufslisteOffen.js`).
  - Die Übung: `Kachel.js` meldet die Antwort, statt sie zu speichern, solange die Auswahl oder die Kacheln die
    Stelle der Einführung sind (`uebung.js`). In Schritt 1 nimmt die Auswahl an einer Kachel keinen Tipp
    (`Tagesmenu.css`): Das Auswahlfenster des Handys ginge sonst auf, obwohl der Tipp nur zählt.
  - „Zurück zum Swipestapel“ trägt `data-einfuehrung="atelier-zurueck"`; die Kacheln und ihre Auswahl erkennt die
    Einführung an der Seite selbst.
  - Tests: `tagesmenue.test.js`, `gemeldet.test.js`, ein Block in `Tagesmenu.test.js`. Sichtprüfung: die Bildschirme
    `tagesmenue-einfuehrung-kacheln`, `-wie-war-es`, `-zurueck` und `-filter`; sie scheitern, wenn die Übung eine
    Stimme ändert (R12).
- **Geklärt („Beim Bau zu klären“):** Solange das Tagesmenü einer gemeinsamen Liste dasteht, ist die Einführung des
  Ateliers nicht dran. Wer das Atelier zum ersten Mal öffnet und gleich im Tagesmenü steht, bekommt zuerst diese
  Einführung; die des Ateliers beginnt, sobald ein Stapel dasteht. Wer die des Ateliers am Stapel überspringt, hat
  nur sie gesehen: Die des Tagesmenüs kommt im Tagesmenü trotzdem. Beim Prüfen gefunden und behoben: Das Tagesmenü
  bleibt auch unter dem offenen Filter gemeldet. Mit dem Filter endet diese Einführung, und die des Ateliers wäre
  sonst in dem Augenblick über dem offenen Filter gestartet.
- **Die Sätze im neuen Stil (02.01.2027, `regeln.md`, R16).** Freigegeben hat er Ablaufplan 15 mit den Sätzen oben.
  Am selben Tag hat er in einem anderen Chat den Stil aller Sätze geändert (oben, „Neuer Stil der Sätze“, PR #4119):
  kein „Tippe …“, keine Schlussformel, „Sammlung“ statt „Liste“, „Viel Spaß!“ am Ende, „Jetzt nur zum Üben.“ in der
  Übung. PR #4119 kam nach `main`, bevor diese Einführung dort war, und sein Test lässt die CI an den alten Sätzen
  scheitern. Claude hat die sieben Sätze deshalb nach denselben Punkten umgeschrieben. Schritte, Stellen und Mechanik
  sind unverändert. Es gilt:
  - Schritt 1: „Das Tagesmenü eurer Sammlung: Auf diese Rezepte habt ihr euch geeinigt, nach 7 Tagen landen sie
    wieder im Stapel. Ein Tipp öffnet das Rezept.“
  - Schritt 2: „Gekocht? Mit deiner Antwort kommt das Rezept für alle ins Archiv, später zurück in den Stapel oder in
    eure Ziel-Sammlung. Jetzt nur zum Üben.“
  - Schritt 3: „Dieser Knopf führt zurück zum Stapel.“
  - Schritt 4: „Im Filter wechselst du zum Tagesmenü einer anderen Sammlung. Ein Tipp auf die aktive Sammlung zeigt
    die Kandidaten aller Sammlungen.“
  - Ist einer der Schritte 1 bis 3 der letzte, endet sein Satz mit „Viel Spaß!“. Der Satz am Filter endet ohne: Sein
    Tipp öffnet den Filter.
  - Was der Stil hier nach sich zieht: Kein Satz sagt mehr, dass der Tipp auf eine Kachel oder auf den Knopf zurück
    zum Stapel in der Einführung nur zählt; wer tippt, sieht den nächsten Schritt. Die Ziel-Liste der App heißt im
    Satz „Ziel-Sammlung“ (Englisch „target collection“, Französisch „collection cible“), weil die Listen in den
    Sätzen seit R16 „Sammlung“ heißen; im Formular der App steht weiter „Ziel-Liste“. Jeder der sieben Sätze bleibt
    unter 160 Zeichen wie die übrigen.
  - Von ihm am 02.01.2027 im Auswahl-Dialog bestätigt, mit den Bildern der Schritte: „Ja, so mergen“ (Frage 78) und
    „Ziel-Sammlung“ (Frage 79). Englisch und Französisch hat Claude übersetzt; vorgelegt waren ihm die deutschen.
  - Neu geprüft mit diesen Sätzen (02.01.2027): `npm run test:ci` (502 Suites, 9053 Tests), Lint, knip, Build;
    Startbudget unverändert 351,2 von 352 kB. Die vier Bildschirme der Schritte hell und dunkel; an der laufenden
    App fünf Fälle wiederholt (320 px mit zwei und mit fünf Kacheln, Französisch bei 320 px, Englisch, Ende des
    Stapels mit „Viel Spaß!“ im zweiten Schritt): Karte und Rahmen im Bild, an den Daten nichts verändert.
- **Von Claude beim Bau entschieden, von ihm nicht bestätigt:**
  1. (Überholt durch die Sätze im neuen Stil, oben: „Ziel-Sammlung“.) „Ziel-Liste“ statt „Zielliste“ im Satz von
     Schritt 2: So schreibt die App das Wort im Formular der Liste (Englisch „target list“, Französisch „liste
     cible“).
  2. Der Rahmen in Schritt 1 liegt um alle Kacheln, bei mehr als zwei Reihen um die ersten zwei: Darunter hat der
     Satz Platz, am kleinen Handy läge er sonst auf der ersten Reihe. Ein Tipp auf eine Kachel darunter zählt
     ebenfalls. Der Plan sagte „im Rahmen: die Kacheln“; von ihm am 02.01.2027 bestätigt: „So lassen“ (Frage 76).
  3. Ein Tipp auf das Symbol zählt in Schritt 1 als Tipp auf die Kachel.
  4. Liegt der Filter schon über dem Tagesmenü, wenn es zum ersten Mal dasteht (Wechsel der Liste im Filter), wartet
     die Einführung, bis er zu ist; bleibt er länger als zehn Sekunden offen, kommt sie erst nach dem nächsten Start
     der App.
  5. Der Bereich heißt in den Einstellungen „Tagesmenü im Kochatelier“.
  6. Bekannte Unschärfe: An einer Liste ohne Ziel-Liste (das Formular verlangt eine, ältere Listen können ohne
     sein) nennt Satz 2 die Ziel-Liste trotzdem.
- **Geprüft (02.01.2027, an der laufenden App gegen die Emulatoren, im Handyformat, mit echten Berührungen):**
  - Rolle Bearbeiten (ohne „Meine Auswahl“) bei 393 × 793, 375 × 667 und 320 × 568: vier Schritte, Rahmen und Karte
    ganz im Bild, die Karte nie auf der Stelle (bei zwei Kacheln). Admin: dieselben vier Schritte.
  - Ein Tipp neben die Stelle bewirkt in keinem Schritt etwas. In Schritt 1 zählt der Tipp auf das Symbol, die
    Auswahl geht nicht auf. In Schritt 2 bewirkt ein Tipp auf die Kachel neben dem Symbol nichts; die Auswahl
    geöffnet und ohne Antwort geschlossen: Der Schritt bleibt stehen.
  - An den Daten, nach jeder Folge: die Stimmen beider Mitglieder, die Rezepte der Liste und der Ziel-Liste und das
    Konto (außer „gesehen“) unverändert, auch nach der Antwort „Koche ich regelmäßig“ an einer Liste mit Ziel-Liste.
  - Am Ende des Stapels mit einer Liste: zwei Schritte, der zweite sagt das Ende an. Mit zwei Listen: drei Schritte,
    der Filter als letzter. Liegt das erste Rezept schon in der Ziel-Liste, steht Schritt 2 an der zweiten Kachel.
  - Drei und fünf Kacheln bei 393, 375 und 320 px: Der Rahmen liegt um beide Spalten. Der erste Bau legte ihn bei
    ungerader Zahl nur um die linke Spalte (von der ersten bis zur letzten Kachel); behoben. Bei 320 px, und bei
    fünf Kacheln auch bei 375 px, liegt die Karte auf der zweiten Reihe, die erste ist frei.
  - Konto, das noch keine Einführung kennt: Am Stapel beginnt die des Ateliers, im Tagesmenü die neue. Direkt im
    Tagesmenü (Stapel zu Ende) beginnt die neue; die des Ateliers kommt weder über dem offenen Filter noch danach
    im Tagesmenü, und sie gilt nicht als gesehen.
  - Eine Liste, die jemand allein nutzt: keine Einführung. Englisch (393 px) und Französisch (320 px): Die Sätze
    passen auf die Karte. Hell und dunkel fotografiert. Die Einführungen des Ateliers und der Einkaufsliste stehen
    da wie zuvor.
  - `npm run test:ci` (501 Suites, 9048 Tests), Lint, knip und Build grün. Startbudget, mit den Platzhaltern der CI
    gemessen: 351,2 von 352 kB (davor 351,1), es bleiben 0,8 kB (Tech-Check P88). An der Grenze ist nichts geändert.
  - Nicht geprüft: iPhone und Safari, das Auswahlfenster des iPhones in Schritt 2, die Tastatur im Filter. Mehr als
    sechs Kandidaten (drei Kacheln je Reihe) nur im Test, nicht an der App. Wie die Einführung des Ateliers beginnt,
    wenn jemand, der sie noch nicht kennt, aus dem Tagesmenü „Meine Auswahl“ öffnet (nur Rollen mit dieser Funktion).


**Die Stellen des Rezeptformulars, zur Auswahl vorgelegt am 02.01.2027 (Frage 84).** Gewählt hat er „Rezept
erstellen“ als nächste Einführung (Frage 77). Gewählt hat er am selben Tag alle vier empfohlenen Stellen und dazu
„#“ in einer Zutat, den Beginn nur beim neuen Rezept und den Swipe an einer Beispielzeile (Frage 84). Gebaut ist
nichts.

- **Am Code gelesen** (`RecipeForm.js`, `rezeptformular/`, `app/useRezeptformular.js`, `utils/recipeGroupContext.js`,
  `public/FAQ.md`): Dasselbe Formular steht an vier Stellen: „Neues Rezept hinzufügen“, „Rezept bearbeiten“, „Eigene
  Version erstellen“ und die Prüfung eines Imports.
  - „Private Liste“: nur beim neuen Rezept und beim Import. Sie entscheidet, wer das Rezept sieht. Ohne Wahl („– Keine
    (öffentlich) –“) ist es mit dem Speichern für alle im Kochbuch veröffentlicht, ohne Rückfrage; mit Wahl sehen es
    nur die Mitglieder der Liste (und Admins), und die Mitglieder bekommen eine Mitteilung. Aus dem Kochbuch steht
    „Keine“ da, vom Plus in der Küche und aus einer Liste deren Name. Jedes Mitglied hat ab der Registrierung zwei
    Listen, das Feld steht also von Anfang an da.
  - „Webimport“ und „Fotoscan“: nur beim neuen Rezept und nur mit der Berechtigung der Rolle. Der Webimport öffnet
    ein Fenster für die Adresse, „Fotoscan“ die Fotoauswahl des Handys; danach liest eine KI das Rezept im
    Hintergrund. Beide zählen auf ein Tageslimit; ist es erreicht, sind die Knöpfe aus.
  - Zeile einer Zutat oder eines Schritts: Ein Swipe nach links legt den Papierkorb frei, erst der Tipp darauf
    löscht, „Rückgängig“ holt die Zeile zurück. Am Griff rechts lässt sie sich verschieben. Langes Drücken bietet
    „Als Überschrift formatieren“ an. „#“ in einer Zutat öffnet die Suche nach einem Rezept, das sie verlinkt.
  - Runder Knopf rechts, „Rezept speichern“: Fehlen Titel, Speisekategorie, eine Zutat oder ein Schritt, springt das
    Formular zum ersten fehlenden Feld und sagt es dort. Runder Knopf links, „Rezeptbearbeitung abbrechen“: schließt
    ohne Rückfrage, „Eingaben verworfen“ lässt sich sechs Sekunden zurückholen.
  - „Umformulieren“ steht erst da, wenn ein Schritt Text hat, am neuen Rezept also nie zu Beginn.
- **An der laufenden App angesehen** (Chromium im Handyformat 393 × 793 und 320 × 568, ohne Einführung, Rolle
  Bearbeiten, mit echten Berührungen): neues Rezept aus dem Kochbuch und aus der Küche, mit und ohne die beiden
  Importe, eigenes Rezept bearbeiten, eigene Version eines fremden.
  - Das neue Rezept beginnt mit einer leeren Zutat und einem leeren Schritt. Der Swipe geht auch an der leeren Zeile
    und legt den Papierkorb frei; der Tipp darauf ließe wieder eine leere Zeile stehen, ohne „Rückgängig“ (so am
    Code, an der leeren Zeile nicht getippt).
  - Die erste Zutat liegt weit unten (gut 1000 px, bei 320 px gut 1200 px). Eine Einführung rollt dorthin (R13).
  - Bei 320 px stehen „Webimport“ und „Fotoscan“ untereinander, sonst nebeneinander.
  - Im echten Projekt trägt der Knopf unter Zutaten und Schritten ein Plus, „Speichern“ einen Haken, „Abbrechen“ ein
    Kreuz (`scripts/ladeIcons.js`); in den Testdaten stehen dort Ersatzbilder.
  - Nicht zu prüfen von hier: das lange Drücken in einem Eingabefeld am iPhone (Safari zeigt dort eigene Werkzeuge
    zum Markieren) und die Tastatur.
- **Empfohlen:** „Private Liste“, „Webimport“ und „Fotoscan“ als ein gemeinsamer Schritt, die Zeile einer Zutat, der
  runde Knopf „Speichern“ (sein Satz nennt auch „Abbrechen“). „Private Liste“ war im Fahrplan nur „zur Wahl“; seit
  feststeht, dass ein Rezept ohne Liste sofort für alle im Kochbuch steht, ist sie empfohlen.
- **Weitere, nicht empfohlen:** „#“ in einer Zutat (Sonderfall, steht in der FAQ), „Umformulieren“ (am neuen Rezept
  nicht da), „Bilder hinzufügen“ am Titel.
- **Nicht vorgeschlagen:** Titel, Portionen, Kochdauer, Speisekategorie, Kulinarik, Schwierigkeit und Notizen (alle
  beschriftet), das Plus unter den Zeilen (erklärt sich selbst), „Autor“, „Entwurf“ und „Import“ (nur Admin, R1),
  „Änderungen beschreiben“ und die Wahl „Version oder neues Rezept?“ (nur bei der eigenen Version).
- **Dazu gefragt:** wann die Einführung beginnt (nur beim neuen Rezept, empfohlen, weil es „Private Liste“ und die
  Importe nur dort gibt; oder bei jedem ersten Öffnen), und wie sie den Swipe an der Zeile zeigt (echt an der leeren
  Zeile, empfohlen; an einer Beispielzeile, die danach wieder verschwindet; oder „Tipp zählt nur“).
- **Startbudget:** Das Formular lädt erst beim Öffnen, am Start käme nur dazu, wann die Einführung dran ist. Gemessen
  wird beim Bau; Luft sind 0,8 kB (Tech-Check P88).
- **Nachgetragen am 02.01.2027, beim Schreiben des Ablaufplans an der laufenden App geprüft** (vier neue Rezepte
  gespeichert, Rolle Bearbeiten, danach in der Testdatenbank nachgesehen):
  - Aus dem Kochbuch ohne Liste: für alle veröffentlicht. Aus dem Kochbuch mit Liste und vom Plus in der Küche mit
    der vorgewählten: nur in der privaten Liste. So steht es oben.
  - Vom Plus in der Küche, „Private Liste“ auf „– Keine (öffentlich) –“ gestellt: Das Rezept landet trotzdem in der
    privaten Liste, veröffentlicht ist es nicht. Ein Fehler der App, ohne Einführung, am Code derselbe für
    „Privates Rezept hinzufügen“ aus einer Liste (dort nicht ausprobiert): Die leere Wahl gilt beim Speichern als
    „nichts gewählt“, dann zählt die Liste, aus der das Formular kam (`utils/recipeGroupContext.js`). Im Tech-Check
    gab es ihn bis dahin nicht.
  - Die Hilfe (`public/FAQ.md`, „Website importieren“ und „Rezept scannen“) nennt die beiden Knöpfe noch „Rezept von
    Website importieren“ und „Rezept mit Kamera scannen“. Auf dem Formular stehen seit dem 01.01.2027 „Webimport“
    und „Fotoscan“.
  Beides behebt Claude zusammen mit der Einführung (seine Antwort auf Frage 85).


**Ablaufplan 16: Einführung des Rezeptformulars (vorgelegt und freigegeben am 02.01.2027, Frage 85).** Aus seiner
Auswahl der Stellen (Frage 84). Freigegeben mit „Ja, so bauen“, das „#“ als „Übung mit echter Suche“: sechs Schritte
statt der fünf, die Claude empfohlen hatte.

- **Beginn:** wenn ein Mitglied zum ersten Mal ein neues Rezept anlegt und das leere Formular frei dasteht: vom
  runden Knopf im Kochbuch, vom Plus in der Küche oder aus einer Liste. Nicht beim Bearbeiten, nicht bei der eigenen
  Version und nicht beim Prüfen eines Imports (seine Antwort: „Nur beim neuen Rezept“). Wie jede Einführung nur am
  Handy, mit Onboarding-Testmodus und Berechtigung. Eine eigene Seite: Wer Kochbuch oder Küche kennt, sieht nur sie.
  Steht im Formular schon etwas (Eingaben von vorhin, eine geteilte Website mit offenem Fenster „Webimport“), wartet
  sie auf das nächste neue Rezept.
- **Schritt 1 · „Private Liste“.** Im Rahmen: das Feld mit seiner Auswahl. Satz: „Hier entscheidest du, wer das
  Rezept sieht. Ohne private Sammlung steht es nach dem Speichern für alle im Kochbuch.“ Der Tipp zählt nur, die
  Auswahl des Handys öffnet sich nicht.
- **Schritt 2 · „Webimport“ und „Fotoscan“.** Im Rahmen: beide Knöpfe. Satz: „Der Webimport liest ein Rezept von einer
  Website, der Fotoscan von einem Foto. Vor dem Speichern prüfst du das Ergebnis.“ Der Tipp zählt nur, kein Fenster,
  keine KI. Hat die Rolle nur eine der beiden Funktionen, steht nur sie im Rahmen und im Satz; hat sie keine oder ist
  das Tageslimit erreicht (beide Knöpfe aus), entfällt der Schritt.
- **Schritt 3 · Die Zeile einer Zutat.** Die Seite rollt zu den Zutaten. In der ersten Zeile steht für diesen Schritt
  „200 g Mehl“ (seine Antwort: „Mit einer Beispielzeile“). Im Rahmen: die Zeile. Satz: „Swipe die Zeile nach links:
  Der rote Knopf löscht sie. Am Griff verschiebst du sie, langes Drücken macht daraus eine Überschrift. Jetzt nur zum
  Üben.“ Das Mitglied swipt, der rote Knopf zum Löschen kommt zum Vorschein, und der Schritt ist erledigt; danach
  liegt die Zeile wieder zu. Der Satz nennt den Papierkorb nicht: Sein Symbol lässt sich in „Bilder & Icons“
  einrichten.
- **Schritt 4 · „#“ in einer Zutat.** In derselben Zeile steht jetzt „250 ml #“. Im Rahmen: die Zeile. Satz: „Ein # in
  der Zeile öffnet die Rezeptsuche. Damit verlinkst du ein anderes Rezept als Zutat, zum Beispiel eine Soße.“ Der
  Tipp auf die Zeile öffnet die Rezeptsuche der App. Mehr als das „#“ zeigt das Beispiel nicht, weil es mehr in der
  App nicht gibt: Mit dem „#“ geht die Suche auf, was man danach tippt, steht im Suchfeld, und nach der Wahl steht der
  Name des Rezepts ohne „#“ da (an der laufenden App ausprobiert).
- **Schritt 5 · Die Rezeptsuche.** Im Rahmen: das Fenster mit den Rezepten des Kochbuchs, hell und scharf, der Satz
  darunter. Das Mitglied tippt ein Rezept an, es steht kurz als Zutat in der Zeile und ist danach wieder weg. Den Satz
  hat er im Plan nicht gelesen, nur, was hier geschieht; er bekommt ihn mit den Bildern.
- **Schritt 6 · „Speichern“.** Im Rahmen: der runde Knopf unten rechts. Satz: „Dieser Knopf speichert dein Rezept, der
  linke bricht ab. Viel Spaß!“ Der Tipp zählt nur, gespeichert wird nichts.
- **Ende:** Das Formular ist leer wie zu Beginn und steht wieder oben, damit es mit dem Titel losgeht: Die Zutaten
  liegen gut 1000 px tiefer, dort bliebe das Mitglied sonst stehen. „Überspringen“ endet ebenso. Von den Beispielen
  ist nichts im Rezept und nichts in den gemerkten Eingaben (`regeln.md`, R14).
- **Entschieden (Frage 85):** wie die Einführung „#“ zeigt: „Übung mit echter Suche“. Empfohlen war „Beispiel in der
  Zeile“ (der Tipp zählt nur, nichts öffnet sich). Dazu gesagt war ihm: ein Schritt mehr, und am iPhone geht
  voraussichtlich die Tastatur auf und verdeckt einen Teil der Suche, weil die Schreibmarke von selbst in das Suchfeld
  springt.
- **Was es nach sich zieht:** Das Formular meldet der App, wann es leer dasteht (wie Einkaufsliste und Tagesmenü); am
  Start kommt damit voraussichtlich 0,1 bis 0,2 kB dazu, bei 0,8 kB Luft (P88). Gemessen wird beim Bau; reicht es
  nicht, erfährt er es, bevor an der Grenze etwas geändert wird. Das Formular zeichnet die Beispiele nur, solange ihr
  Schritt läuft; außerhalb der Einführung ändert sich nichts. Acht Sätze in drei Sprachen (die zwei zusätzlichen
  für Rollen mit nur einem Import), einrichtbar wie alle. Die Sichtprüfung bekommt die Bildschirme der Schritte.
- **Mit behoben (Frage 85):** die Wahl „Keine (öffentlich)“, die vom Plus in der Küche und aus einer Liste ohne Wirkung
  blieb („Nachgetragen“ oben; sonst stimmte Satz 1 auf diesem Weg nicht), und die alten Knopfnamen in der Hilfe.
- **Hier nicht prüfbar:** iPhone und Safari, vor allem der Swipe in einem Eingabefeld (ob Safari dabei Text markiert
  oder die Tastatur öffnet).
- **Beim Bau zu klären:** dass ein kurzer Tipp auf die Beispielzeile in Schritt 3 die Tastatur nicht holt, und dass
  „Abbrechen“ nach der Einführung nichts von verworfenen Eingaben meldet.


**Ablaufplan 2: Einführung am Menü mit seinen Bildschirmfotos (freigegeben und gebaut am 01.01.2027).**
Plan 1 vom selben Tag (ein Schritt auf dem Eintrag, die Bilder nur als Wissen für den Satz) hat er nicht freigegeben:
„Erst ändern“, und zu den Bildern: „Baue die Screenshots in das Onboarding Video für Kurzbefehl installieren ein“. Aus
seinen Antworten gilt außerdem: Wer schon einen Kurzbefehl-Schlüssel hat, bekommt die Einführung nicht; und der lange
Satz, dessen Inhalt sich jetzt auf die Schritte 1 und 4 verteilt. Plan 2 hat er im Auswahl-Dialog freigegeben: „Ja,
so bauen“. Gebaut ist genau dieser Ablauf, mit den Fotos des geänderten Kurzbefehls (unten, „Entschieden“ und „Gebaut“).

- **Beginn:** Ein Mitglied öffnet das Menü oben rechts (drei Striche) zum ersten Mal, auf welcher Seite auch immer.
  Das Menü klappt auf, die Einführung legt sich darüber.
- **Wer sie sieht:** wie jede Einführung nur am Handy, nur mit Onboarding-Testmodus und Berechtigung, keine Gäste.
  Dazu nur, wer den Eintrag „Kurzbefehl installieren“ im Menü hat (Apple-Gerät, ab der Rolle Edit oder als
  Kurzbefehl-Nutzer markiert) und noch keinen Kurzbefehl-Schlüssel. Bei allen anderen erscheint nichts, und die
  Einführung gilt nicht als gesehen.
- **Schritt 1 von 5, der Eintrag:** Hervorgehoben ist „Kurzbefehl installieren“ im Menü. Satz: „Mit „Kurzbefehl
  installieren“ schickst du Rezepte aus anderen Apps ins Kochbuch. Tippe darauf und sieh dir erst an, was dann
  kommt.“ Der Tipp installiert noch nichts: Er beginnt die Vorschau.
- **Schritt 2 von 5, Bild 1:** die iCloud-Seite „Rezept hinzufügen“, im Rahmen der Knopf „Kurzbefehl erhalten“. Satz:
  „Zuerst öffnet sich diese Seite. Tippe dort auf „Kurzbefehl erhalten“.“ Ein Tipp auf den Knopf im Bild bringt das
  nächste Bild.
- **Schritt 3 von 5, Bild 2:** die Kurzbefehle-App, im Rahmen der Knopf „Kurzbefehl konfigurieren“. Satz: „Dann öffnet
  sich die Kurzbefehle-App. Tippe dort auf „Kurzbefehl konfigurieren“.“
- **Schritt 4 von 5, Bild 3:** die Frage nach dem Schlüssel mit leerem Feld, im Rahmen der Knopf „Kurzbefehl
  hinzufügen“. Satz: „Der Kurzbefehl fragt nach deinem Schlüssel. Er ist dann schon kopiert: Füge ihn ein und tippe
  auf „Kurzbefehl hinzufügen“.“ Der Tipp führt zurück zum Menü.
- **Schritt 5 von 5, wieder der Eintrag:** Satz: „Jetzt in echt: Tippe auf „Kurzbefehl installieren“. Dein Schlüssel
  wird kopiert, und die Seite von eben öffnet sich.“ Dieser Tipp ist echt: Die App erzeugt den persönlichen
  Kurzbefehl-Schlüssel, kopiert ihn und öffnet die iCloud-Seite.
- **Ende:** Mit dem echten Tipp ist die Einführung vorbei und gilt als gesehen. „Überspringen“ steht in jedem Schritt,
  beendet sie ebenso und lässt das Menü offen; installiert ist dann nichts.
- **Die Bilder:** seine Bildschirmfotos der drei Seiten, ganz und unverändert bis auf die Größe. Verwendet sind die
  vom 01.01.2027, aufgenommen mit dem geänderten Kurzbefehl (angesehen: Uhrzeit, Akku, „◀ brouBook“ und „Am
  1. Januar 2027 geteilt“, sonst nichts Persönliches; das Feld für den Schlüssel ist leer). Ein Bildschritt sieht so
  aus (Annahme von Claude): Das Foto steht scharf und etwas verkleinert über der abgedunkelten App, damit man die
  Seite wiedererkennt; der Rahmen liegt um den Knopf, der Satz steht darüber. Bedienbar ist nur die markierte Stelle
  im Bild. Das Foto mit eingefügtem Schlüssel (das vierte der ersten Reihe, das sechste der zweiten) wird nicht
  verwendet und kommt nicht ins Repo: Es zeigt einen echten Schlüssel; das Bild mit dem leeren Feld genügt. Geladen
  werden die Bilder erst, wenn die Einführung läuft.
- **Entschieden** (seine Antworten im Auswahl-Dialog am 01.01.2027):
  1. Ende: „Echter Tipp am Eintrag“. Es bleibt bei fünf Schritten; nur eine echte Stelle der App löst etwas aus.
  2. Englisch und Französisch: „Deutsche Fotos“. Dieselben drei Fotos; die übersetzten Sätze nennen keinen
     Knopfnamen, sondern „der blaue Knopf“, weil sich die englischen und französischen Namen hier nicht prüfen
     lassen.
  3. Die Frage im Kurzbefehl („… aus deinem Chefkochprofil?“; im Profil ist der Schlüssel nach dem Erzeugen nicht
     mehr zu lesen): „Erst Frage ändern“. Er ändert die Frage im Kurzbefehl, teilt ihn neu und schickt Fotos und
     Link; die Einführung wird erst danach gebaut. Der Link kam am selben Tag und ersetzt den alten in der App
     (Menü, Test, `docs/setup/apple-shortcut.md`); von hier ließ er sich nicht öffnen, das Netz dieser Umgebung
     lässt iCloud nicht zu. Die Fotos: „Sobald der neue Kurzbefehl in der App verfügbar ist, schicke ich dir neue
     Fotos“. Der Link musste also zuerst live sein (PR #4101, 01.01.2027, v2.230.1); die Fotos kamen am selben
     Tag. Foto 2 zeigt das Datum des Teilens, deshalb sind alle drei neu. Der Kurzbefehl fragt jetzt nicht mehr
     („Wie lautet dein Kurzbefehl-Schlüssel aus deinem Chefkochprofil?“), er fordert auf: „Füge den kopierten
     Schlüssel ein.“ Satz 4 („Der Kurzbefehl fragt nach deinem Schlüssel …“) ist geblieben, wie freigegeben.
- **Was es nach sich zieht:** Fünf Schritte statt einem. Die Mechanik bekommt zwei neue Arten von Schritt: ein Bild
  mit markierter Stelle, und einen Tipp, der zählt, aber nichts auslöst (Schritt 1); bisher führt jeder Handgriff
  über eine echte Stelle der App und wirkt auch (R5). Die Bilder altern: Ändert Apple die Seiten oder er den
  Kurzbefehl (Name, Frage), braucht es neue Fotos. Wer das Menü zum ersten Mal öffnet, um woandershin zu gehen, muss
  erst überspringen; wer übersprungen hat, sieht sie nicht wieder. Läuft auf einer Seite gerade deren Einführung,
  lässt sich das Menü nicht öffnen; die des Menüs kommt danach.
- **Testen am eigenen Handy:** Der Eigentümer hat einen Schlüssel (zuletzt für die Fotos am 01.01.2027 erzeugt), mit
  seinem Konto erscheint die Einführung also nicht, auch nicht nach „Intro erneut anzeigen“. Er entfernt zuerst
  seinen Schlüssel (Persönliche Daten, „Kurzbefehl-Schlüssel“) und öffnet dann das Menü. Der echte Tipp am Ende
  erzeugt einen neuen Schlüssel; den alten im installierten Kurzbefehl ersetzt er durch diesen. Das sechste Foto
  vom 01.01.2027 zeigt den Schlüssel, der an dem Tag galt; dazu hat er am selben Tag im Auswahl-Dialog entschieden:
  „Neuen erzeugen“. Schon das Entfernen macht den alten ungültig, und ein neuer ersetzt ihn
  (`functions/shortcutToken.js`). Ob er es getan hat, ist von hier nicht zu sehen.
- **Hier nicht prüfbar:** iPhone und Safari, die Übergabe an iCloud und die Kurzbefehle-App; wie die Knöpfe auf einem
  englischen oder französischen iPhone heißen.
- **Gebaut (01.01.2027):** die Seite `menue` mit fünf Schritten (`src/components/einfuehrung/menue.js`).
  `SeitenEinfuehrung.js` kennt dafür drei neue Angaben eines Schritts: `bild` (der Bildschritt: das Foto in einer
  eigenen Ebene, die Stelle in Anteilen des Fotos, weiter mit einem Tipp darauf), `ohneWirkung` (der Tipp zählt,
  kommt bei der Seite aber nicht an) und `innerhalb` (die Stelle steht in einer Liste, die über der Seite liegt und
  selbst scrollt; unten, „Der Eintrag im Menü“). Der Eintrag in `Header.js` trägt `data-einfuehrung`, der Header
  meldet, ob das Menü offen ist, und `Hauptapp.js` setzt `menue` vor die Seiten: Solange das Menü offen ist, ist
  seine Einführung dran, die der Seite darunter wartet. Ein Tipp in die laufende Einführung schließt das Menü nicht
  („Überspringen“, die Tipps in die Fotos). `wenn` für Recht und Schlüssel steht an jedem Schritt. In den
  Einstellungen heißt die Seite „Menü oben rechts“ („Menü“ heißen die Menüs der Festtafel). Die Fotos liegen in
  `public/einfuehrung/` und nicht neben `menue.js`: So gehören sie weder zu den Startdateien noch zum Paket der App,
  und der Service Worker lädt sie nicht vorab. `Einfuehrung.js` lädt sie, bevor die Folge beginnt; lädt eines
  nicht (kein Netz), beginnt sie nicht und gilt nicht als gesehen. Bildschirme der Sichtprüfung:
  `menue-einfuehrung-eintrag`, `-seite`, `-app`, `-schluessel`, `-installieren`. Die Regel für Bildschritte ist
  `regeln.md`, R11.
- **Der Eintrag im Menü:** Das aufgeklappte Menü liegt über der Seite und scrollt, wenn es lang ist. In der ersten
  Fassung ragte der Rahmen links und rechts 8 px über das Menü hinaus (dort stand ein Streifen der Seite darunter
  scharf im Rahmen), und auf einem kleinen Handy schnitt das Menü den Eintrag an. Deshalb nennt ein Schritt mit
  `innerhalb` seine Liste (das Menü trägt `data-einfuehrung="menue"`): Die Einführung scrollt den Eintrag darin ganz
  ins Bild, und der Rahmen endet an den Kanten des Menüs. Mit dem Finger lässt sich das Menü unter der Einführung
  nicht verschieben: Die Scroll-Sperre der Dialoge lässt an der hervorgehobenen Stelle nur scrollen, was in ihr
  selbst scrollt (`src/hooks/useModalScrollLock.js`; am Code gelesen, nicht eigens geprüft).
- **Neue Fotos einbauen:** Jedes Foto zuerst ansehen (Feld für den Schlüssel leer, nichts Persönliches), nie eines
  mit eingefügtem Schlüssel öffnen oder ablegen. Dann auf 786 Pixel Breite verkleinern und als WebP (Qualität 85)
  nach `public/einfuehrung/kurzbefehl-1.webp` bis `-3.webp` legen; zusammen sind es rund 100 kB. Den blauen Knopf im
  Foto in den Pixeln der Aufnahme messen und als `stelle` in `menue.js` eintragen. Das geht von Hand, ein Skript
  im Repo gibt es dafür nicht. Stand der Fotos vom 01.01.2027 (1179 × 2556): „Kurzbefehl erhalten“ 261–918 ×
  2034–2153, „Kurzbefehl konfigurieren“ 72–1106 × 2303–2453, „Kurzbefehl hinzufügen“ 66–1112 × 2092–2242. Danach
  die Bildschirme `menue-einfuehrung-…` fotografieren und ansehen: Der Rahmen muss um den Knopf liegen.

**Geprüft am Kochbuch** (31.12.2026, Chromium im Handyformat mit Berührung, gegen die Emulatoren): der ganze
Durchgang mit und ohne neue Rezepte; ein Tipp neben die Stelle, auf das Menü oder (im Wisch-Schritt) auf die Kachel
bewirkt nichts; die Wahl der Liste legt das Rezept wirklich hinein (seit Ablaufplan 10 nicht mehr: unten, „Geprüft
an Kochbuch und Favorit“); „Überspringen“; nach dem Neuladen kommt sie
nicht wieder; „Einführungen für mich wieder zeigen“ bringt sie ohne Neuladen zurück; hell und dunkel am Bild
(`kochbuch-einfuehrung-…`). Automatisch: die Tests in `src/components/einfuehrung/`, `src/app/`, `src/App.auth.test.js`
und die Regel-Tests des Profils.

**Geprüft an der Küche** (31.12.2026, ebenso): Der Wisch im Karussell „Im Trend“ bewegt es und bringt Schritt 2;
ein Tipp auf eine Kachel öffnet kein Rezept, ein Tipp aufs Menü oder (in Schritt 1) auf die Leiste bewirkt nichts;
der Tipp auf „Kochbuch“ in der Leiste führt hin, die Küche gilt als gesehen, und die Einführung des Kochbuchs
beginnt. Am Bild: `kueche-einfuehrung-karussell`, `kueche-einfuehrung-leiste`, hell und dunkel.

**Geprüft am Kochatelier** (31.12.2026, ebenso; am 01.01.2027 erneut, seit die frühere Einführung entfernt ist): Der
Tipp auf den Reiter „Atelier“ der unteren Leiste öffnet das Atelier sofort, und die Einführung beginnt mit der
obersten Karte; davor kommt nichts mehr, auch im Testmodus nicht. Ein Tipp auf die Leiste wechselt nicht; in
„Meine Auswahl“ lässt sich eine Kachel nicht antippen.

Seit den Übungs-Wischen (Ablaufplan 9, 01.01.2027) an der laufenden App gegen die Emulatoren, 466 Prüfungen ohne
Fehler: als Admin (sechs Schritte) und in der Rolle Bearbeiten mit den Schaltern, die er genannt hat, ohne „Meine
Auswahl“ (vier Schritte); in 393 × 793 und 320 × 568, hell und dunkel; auf Englisch und Französisch (nur hell).
- Schritt 1 steht mit dem Satz „Zum Üben, gespeichert wird nichts. …“, der Punkt zeigt nach rechts; Rahmen und
  Karte mit dem Satz stehen in jedem Schritt ganz im Bild, auch mit den längeren Sätzen bei 320 px.
- Ein Tipp auf die Karte öffnet kein Rezept, ein Tipp in die Kopfzeile bewirkt nichts, ein Wisch, der auf der Karte
  mit dem Satz beginnt, bewegt nichts.
- Ein Wisch in eine andere Richtung als die verlangte (je Schritt probiert) und ein zu kurzer lassen den Schritt
  stehen, dieselbe Karte liegt wieder oben. Der verlangte bringt den nächsten Schritt, dieselbe Karte blendet ein.
- Nach den drei Übungen hat das Konto keine Stimme (`recipeSwipeFlags`, an den Daten des Emulators gelesen),
  dieselbe Karte liegt oben, „Meine Auswahl“ ist leer und schließt mit demselben Knopf.
- Der Tipp auf den Filter öffnet ihn, die Einführung ist zu Ende, das Atelier gilt als gesehen. Derselbe Wisch
  nach rechts speichert danach („geparkt“), und die nächste Karte rückt nach.
- „Überspringen“ nach der ersten Übung: nichts gespeichert; der nächste Wisch nach links speichert („archiviert“).

Am Bild: `atelier-einfuehrung-parken`, `-archivieren`, `-kochen`, `-auswahl`, `-zurueck`, `-filter`, hell und
dunkel. Weil der Umbau die gemeinsame Mechanik berührt (`SeitenEinfuehrung.js`), sind am selben Tag alle 52
Bildschirme der Einführungen neu aufgenommen und angesehen, hell und dunkel: Die übrigen stehen da wie vorher.
`npm run test:ci` (494 Suites, 8920 Tests), Lint, knip und der Build mit dem Startbudget (350,4 kB von 352 kB) sind
grün. Nur per Test, nicht an der laufenden App: „Bewegung reduzieren“ und ein Stapel mit einer einzigen Karte.
Nicht prüfbar: iPhone und Safari, der Wisch mit echtem Finger.

**Geprüft an der Festtafel** (31.12.2026, ebenso): In Schritt 1 und 2 öffnet ein Tipp auf eine Kachel kein Menü
und ein Tipp auf den Knopf für ein neues Menü kein Formular; der Favoriten-Knopf zeigt „Meine Festtafel“ (das
Testkonto hat keine Favoriten, die Seite steht dann leer da) und beim zweiten Tipp wieder alle; in Schritt 3 bewirkt
der Favoriten-Knopf nichts; der Tipp auf die Kachel öffnet das Menü, und die Festtafel gilt als gesehen. Leere
Festtafel: ein Schritt, der Tipp öffnet „Neues Menü erstellen“. „Zurück“ des Browsers aus dem geöffneten Menü
reagiert mit und ohne Einführung gleich. Am Bild: `festtafel-einfuehrung-favoriten`, `-alle`, `-menue`, hell und
dunkel.

**Geprüft an „Chefkoch & mehr“** (31.12.2026, ebenso): In Schritt 1 bewirken Tipps auf das Profil, das Menü oben
rechts und die untere Leiste nichts; der Tipp auf „Mein Kochbuch“ öffnet die Zeitleiste, der Rahmen reicht bis zu
ihrem ersten Eintrag, und ein Tipp auf diesen Eintrag öffnet kein Rezept; der zweite Tipp schließt sie; der Tipp auf
das Profil öffnet die persönlichen Daten, und die Seite gilt als gesehen; nach „Zurück“ kommt keine Einführung
mehr, und die Kacheln lassen sich wieder bedienen. Ohne eigene Rezepte und Menüs (so sieht es ein neues Mitglied):
dieselben drei Schritte, im Rahmen steht der Hinweis „Keine Rezepte vorhanden“. Am Bild:
`chefkoch-einfuehrung-zeitleiste`, `-zu`, `-profil`, hell und dunkel.

**Geprüft am Menü** (01.01.2027, ebenso; die Cloud Function für den Schlüssel und die iCloud-Seite waren dabei
nachgestellt: Hier läuft kein Functions-Emulator, und das Netz dieser Umgebung lässt iCloud nicht zu): 102 Prüfungen
in acht Läufen, alle bestanden. Der ganze Ablauf im Format des iPhone 13: Beim ersten Öffnen des Menüs steht Schritt 1
am Eintrag; ein Tipp daneben bewirkt nichts, und der Tipp auf den Eintrag erzeugt keinen Schlüssel und öffnet
nichts. Die drei Fotos laden (786 × 1704) und stehen ganz im Bild, die Stelle liegt auf dem blauen Knopf, der Rahmen
6 px darum, die Karte darüber; ein Tipp ins Foto neben den Knopf bewirkt nichts, und das Menü bleibt unter den Fotos
offen. In Schritt 5 erzeugt der echte Tipp genau einen Schlüssel und öffnet den Link des Kurzbefehls; die Einführung
gilt als gesehen und kommt beim nächsten Öffnen des Menüs nicht wieder. „Überspringen“ in einem Bildschritt: Das
Menü bleibt offen und bedienbar, nichts ist installiert, die Einführung gilt als gesehen. Mit Kurzbefehl-Schlüssel
und auf einem Android-Handy (dort fehlt der Eintrag): keine Einführung, und sie gilt nicht als gesehen. Läuft die
Einführung der Küche, lässt sich das Menü nicht öffnen; nach ihr beginnt am offenen Menü dessen Einführung. Englisch
und Französisch: alle fünf Sätze. iPhone SE mit „weniger Bewegung“: Das Menü scrollt, bis der Eintrag ganz in ihm
steht, und der Rahmen endet an seinen Kanten. Ungünstigster Fall (die nachgestellte Function antwortet sofort, die
Seite wechselt im selben Augenblick, zurück mit dem Zurück-Knopf): „gesehen“ war dann nicht gespeichert; die
Einführung kam trotzdem nicht wieder, weil das Mitglied nun einen Schlüssel hat. Antwortete die Function nach einer
halben Sekunde, war „gesehen“ gespeichert; wie lange die echte braucht, ist hier nicht gemessen. Am Bild:
`menue-einfuehrung-eintrag`, `-seite`, `-app`, `-schluessel`, `-installieren`, hell und dunkel, dazu je ein Bild der
fünf anderen Einführungen (unverändert). Aufgefallen: Die Karte mit dem Satz ist breiter als das Foto und verdeckt
dessen Mitte; in Schritt 3 liegen die Zeilen „Über diesen Kurzbefehl“ dahinter, Kopf und Knopf der Seite bleiben
frei. Im dunklen Design steht das helle Foto hell über der dunklen App.

**Geprüft an der Rezeptansicht** (01.01.2027, ebenso): 237 Prüfungen in zwei Läufen, alle bestanden. Der erste Lauf
(120) geht als Admin am eigenen Rezept alle drei Folgen im Format des iPhone 13 und die ersten beiden am iPhone SE
mit 16 Zutaten. Folge 1 beginnt am geöffneten Rezept mit dem Favoriten; ein Tipp auf den Knopf daneben bewirkt
nichts, der Tipp auf den Favoriten ist echt. Portionen: Der Rahmen reicht von der Zeile „Zutaten für“ bis zur
vierten Zutat und endet über den runden Knöpfen, auch am iPhone SE, wo die Zeile umbricht; ein Tipp auf die Zahl
zählt nicht, der auf + rechnet um (aus 250 g werden 312 1/2 g). Die Einkaufsliste öffnet sich echt; Tipps auf die
anderen Knöpfe des Fensters (21 versucht) bewirken nichts, und nach dem Kreuz ist keine Liste gespeichert. Der Tipp
auf den Kochmodus startet ihn und beendet die Folge; zurück aus dem Kochmodus beginnt am selben Rezept keine weitere.
Folge 2 beginnt am nächsten geöffneten Rezept: Kochtagebuch und Bewertung öffnen sich echt, „Speichern“ lässt sich
nicht bedienen, nach dem Kreuz ist nichts eingetragen; der Tipp auf „Teilen“ legt keinen Link an, und am runden
Knopf öffnet weder der Tipp noch langes Drücken etwas (auch das lange Drücken zählt als der Tipp). In der Probe war
das „nächste“ Rezept dasselbe, noch einmal geöffnet. Folge 3 beginnt nicht am öffentlichen Rezept, sondern am
eigenen, das nicht alle sehen; der Tipp aufs Schloss fragt nicht nach und veröffentlicht nichts,
nach der Einführung fragt das Schloss wie immer. Ist das Rezept schon Favorit, beginnt Folge 1 mit den Portionen
(vier Schritte). „Überspringen“ erledigt alle drei Folgen und lässt den Favoriten stehen.

Der zweite Lauf (117) geht, was ein Mitglied ohne Admin-Rechte sieht. Rolle „Bearbeiten“ am fremden Rezept mit
Freigabe-Link: „Teilen“ ist der Knopf zum Link, der Tipp gibt ihn nicht weiter (nach der Einführung schon), am Ende
steht „eigene Version“, und der Tipp legt kein Rezept an. Rolle „Lesen“: Alle fünf Handgriffe der ersten Folge
gelingen; die zweite endet an „Teilen“ mit dem Satz für das Ende, ohne Freigabe-Link nach dem Kreuz der Bewertung
(vier Schritte). Am iPhone SE: das Schloss, und auf Englisch und Französisch alle Sätze der drei Folgen am eigenen
Rezept (je zwölf), die Karte jedes Mal ganz im Bild und nicht über dem Rahmen. Nur im Test, nicht an der laufenden
App: ein Rezept, das ein anderes verlinkt (die Einkaufsliste fragt dort zuerst nach den Portionen). Am Bild: die 14
Bildschirme aus „Gebaut“ und je ein Bild der sechs anderen Einführungen (unauffällig), hell und dunkel.

Aufgefallen: Jede geöffnete Einkaufsliste trägt Umrechnungen, die ihr fehlen, ohne Werte in die Tabelle der
Einstellungen ein (`src/components/rezeptansicht/EinkaufsDialoge.js`; beim Prüfen eine Zeile), auch in der
Einführung. Wer die Tabelle nicht ändern darf (Rolle „Lesen“), löst stattdessen eine abgewiesene Schreibanfrage aus,
die nur in der Konsole steht, mit und ohne Einführung gleich (seit dem 01.01.2027 Tech-Check A25, unten
„Nebenbefunde“). Und die Probe verlor „gesehen“, als sie die App im
selben Augenblick neu lud, in dem der letzte Schritt getippt war: Das Speichern braucht den Augenblick danach (wie
oben beim Menü); eine Probe wartet deshalb nach dem letzten Handgriff, bevor sie neu lädt.

**Geprüft am Knopf zum Anlegen** (Ablaufplan 5, 01.01.2027, ebenso, mit den Emulatoren): 83 Prüfungen, am
Ende alle bestanden; zwei Läufe davor brachen im Kochbuch an Fehlern der Probe selbst ab (fehlende Testdaten, der
Wisch am iPhone SE). Als Admin am iPhone 13 beide Einführungen ganz: Im neuen Schritt bewirken Tipps auf Such-Knopf,
Favoriten, untere Leiste und Kachel nichts; der Tipp auf den runden Knopf bringt den nächsten Schritt und öffnet kein
Formular, im Kochbuch auch langes Drücken nicht (es öffnet bei Admins sonst das Tutorial-Formular). Danach gelten
beide als gesehen und kommen nicht wieder, und der Knopf öffnet sein Formular wie immer. Rolle „Bearbeiten“ am iPhone
SE auf Deutsch, Englisch und Französisch: Der Rahmen liegt um den Knopf, die Karte steht ganz im Bild und nicht über
ihm. Rolle „Lesen“: kein Knopf, kein Schritt, es bleiben je drei. Die leere Festtafel ist unverändert: ein Schritt,
der Tipp öffnet das Formular. Am Bild: der neue Schritt und die Schritte davor und danach
(`kochbuch-einfuehrung-liste`, `-neu`, `-suche`, `-filter`, `festtafel-einfuehrung-alle`, `-neu`, `-menue`), hell und
dunkel. Aufgefallen: Am iPhone SE liegt
im Wisch-Schritt des Kochbuchs die Karte mit dem Satz unten auf der Kachel; gewischt werden muss darüber. Das war vor
dieser Änderung schon so.

**Geprüft am Plus der Küche** (Ablaufplan 6, 01.01.2027, ebenso, mit den Emulatoren): 43 Prüfungen, alle bestanden,
die Seite wie auf seinem Bildschirmfoto mit der Kachel „Für dich entdeckt“ oben. Als Admin und in der Rolle
„Bearbeiten“ am iPhone 13 die ganze Einführung: Im neuen Schritt bewirken Tipps auf untere Leiste, das Plus an „Meine
Alltagsklassiker“, „mehr“ und das Menü nichts; der Tipp auf das Plus bringt den nächsten Schritt und öffnet kein
Formular. Danach gilt die Küche als gesehen, sie kommt nicht wieder, und das Plus öffnet das Formular mit der
Inspirationssammlung wie immer. Rolle „Bearbeiten“ am iPhone SE auf Deutsch, Englisch und Französisch: Der Rahmen
liegt um das Plus, die Karte steht ganz im Bild und nicht über ihm. Ohne Inspirationssammlung und in der Rolle „Lesen“
gibt es kein Plus und keinen Schritt, es bleiben zwei. Am Bild: alle drei Schritte, hell und dunkel.

**Geprüft an der Menüansicht** (Ablaufplan 4, 01.01.2027, ebenso, mit den Emulatoren): 186 Prüfungen, alle bestanden.
In der Rolle „Bearbeiten“ am iPhone 13 die ganze Einführung: Tipps neben die Stelle (Favorit, Teilen, Ablauf, im
Fenster „Einkaufsliste erstellen“) bewirken nichts; das Fenster der Portionen öffnet sich und schließt über das Kreuz,
eine Liste entsteht nicht; nach Teilen, Uhrzeiten und Ablauf ist nichts offen, und das Menü in der Datenbank ist
Zeichen für Zeichen wie vorher. Danach gilt sie als gesehen, kommt nicht wieder, und „Uhrzeiten festlegen“ öffnet sein
Blatt wie immer. Mit Uhrzeit und Freigabe-Link vier Schritte, mit Plan der Satz zu „Ablauf ansehen“. Am fremden Menü
und in der Rolle „Lesen“ erscheint nichts und gilt nichts als gesehen; am eigenen danach beginnt sie. Privates Menü am
iPhone SE auf Deutsch, Englisch und Französisch: Rahmen um die Stelle, Karte ganz im Bild und nicht darüber. Am Bild
angesehen: alle Schritte hell, zwei auch dunkel. Am selben Tag nachgeholt: Der letzte Tipp der Festtafel öffnet das
eigene Menü, und dort schließt die Menüansicht an. Seit der Korrektur vom selben Tag (PR #4107) zeigt der zweite
Schritt das ganze Fenster statt nur des Kreuzes; geprüft ist das unten, „Korrektur nach dem ersten Durchgang am
iPhone“.

**Geprüft am gelösten Filter** (Ablaufplan 7, 01.01.2027, ebenso, mit den Emulatoren): 93 Prüfungen mit dem Übergang von
der Festtafel, am Ende alle bestanden; der erste Lauf brach am iPhone SE an Fehlern der Probe selbst ab. In der Rolle
„Bearbeiten“ am iPhone 13 alle acht Schritte: Ein Tipp in die Suche bewirkt in Schritt 7 nichts, einer daneben schließt
sie, und das Kochbuch ist gefiltert. In Schritt 8 bewirken Tipps von 0 bis 0,55 Sekunden nichts, der Knopf bleibt nicht
gedrückt; gehalten ist der Filter weg, die Suche bleibt zu, alle Rezepte stehen wieder da. Am iPhone SE alle acht
Schritte auf Deutsch, Englisch und Französisch, die Karte ganz im Bild und nicht über dem Rahmen. Rolle „Lesen“: fünf
Schritte. Ohne Kulinarik und Speisekategorie endet sie in der offenen Suche. Ohne Einführung: Der Tipp neben die Suche
schließt sie wie vorher, und langes Drücken schaltet auch „Rezepte“ und „Tutorials“ wieder ein. Die Suche selbst ist
Bildpunkt für Bildpunkt gleich wie mit der früheren Anordnung, ohne und mit nachgestellter Tastatur, iPhone 13 und SE (12
weitere Prüfungen). Am Bild: die Schritte 6 bis 8 hell und dunkel. Sein eingerichtetes Symbol ist auch mit gesetztem Filter eine Lupe,
der Satz („Suchsymbol“) passt; die Vorgabe der App ist dort ein Trichter.

**Geprüft an den Kacheln von „Chefkoch & mehr“** (Ablaufplan 8, 01.01.2027, ebenso, mit den Emulatoren): 240
Prüfungen, alle bestanden. In der Rolle „Bearbeiten“ mit den Schaltern, die er für das echte Projekt genannt hat
(Küche mit unterer Leiste, Sortier-Karussell, Website-Import), bei 393 × 793 und 320 × 568, hell und dunkel, je
dreimal: ohne „Mein Netzwerk“, mit, und mit „Überspringen“ im ersten Schritt. Alle fünf Schritte gegangen: Ein Tipp auf
die Kachel daneben bewirkt nichts; der Tipp auf „Meine Küchenstars“ und der auf „Meine Mise en Place“ bringen den
nächsten Schritt, die Seite bleibt stehen; der Tipp auf das Profil öffnet die persönlichen Daten, danach gilt
`chefkoch` als gesehen und `chefkoch-netzwerk` nicht. Mit der Funktion beginnt nach „Zurück“ die Folge „Mein
Netzwerk“ („Schritt 1 von 1“); ihr Tipp beendet sie und öffnet das Netzwerk nicht. Ohne die Funktion beginnt nach
„Zurück“ nichts; bekommt die Rolle sie danach, kommt beim nächsten Öffnen der Seite nur dieser eine Schritt, auch
wenn die Einführung der Seite vorher übersprungen wurde. Jede Kachel steht ganz im Bild, die Karte mit dem Satz ganz
im Bild und nicht auf der Kachel; mit „Mein Netzwerk“ rückt „Meine Mise en Place“ in die nächste Reihe, die Karte
steht dann darüber. Auf Englisch und Französisch bei beiden Größen dasselbe, der Satz nennt die Kachel in der Sprache
(„My network“, „Ma mise en place“). Am Bild: die drei neuen Schritte hell und dunkel. Nicht geprüft: iPhone und
Safari; als Gast; die Rollen Lesen und Kommentieren (die Kacheln hängen nicht an der Rolle, nur „Mein Netzwerk“ am
Schalter). Nebenbei gesehen, nicht geändert: Bei 320 Punkten Breite ist in der Kachel „Mein Netzwerk“ „offene
Anfragen“ abgeschnitten, auch ohne Einführung.

**Geprüft an Kochbuch und Favorit** (Ablaufplan 10, 01.01.2027, ebenso, mit den Emulatoren): 319 Prüfungen,
alle bestanden. Als Admin und in der Rolle „Bearbeiten“ mit den Schaltern, die er für das echte Projekt genannt hat,
bei 393 × 793 und 320 × 568, hell und dunkel; auf Englisch und Französisch (nur hell).
- Kochbuch, Schritt 3 von 8: Der Satz sagt, dass nichts gespeichert wird; Rahmen und Karte mit dem Satz stehen ganz
  im Bild, auch mit dem längeren Satz bei 320 px; die Auswahl nennt beide eigenen Listen. Ein Tipp neben die Stelle
  bewirkt nichts. Ein Finger-Tipp auf das Symbol trifft die Auswahl (sie hat danach den Fokus); ohne Wahl geschlossen,
  bleibt der Schritt stehen.
- Nach der Wahl von „Familienrezepte“ liegt in beiden Listen des Kontos, was vorher darin lag (`recipeIds`, an den
  Daten des Emulators gelesen), die Auswahl steht wieder auf ihrem Platzhalter, und Schritt 4 (der runde Knopf)
  steht da.
- Nach „Überspringen“ ist die Kachel noch verschoben (P85, wie vorher), und dieselbe Wahl legt das Rezept jetzt in
  die Liste.
- Rezeptansicht, Schritt 1 von 5: Der Satz sagt, was der Knopf tut, und „… es geht weiter“. Ein Tipp neben die Stelle
  bewirkt nichts. Nach dem Finger-Tipp auf den Stern steht der nächste Schritt da, der Stern zeigt weiter „kein
  Favorit“, und am Konto ist keiner gespeichert (`favoriteRecipes`). Nach „Überspringen“ merkt derselbe Knopf das
  Rezept wie immer.
- Ist das Rezept schon Favorit, fehlt der Schritt (vier Schritte), und am Konto ändert sich nichts.

Am Bild: die Bildschirme `kochbuch-einfuehrung-…` und `rezeptansicht-einfuehrung-…` der Sichtprüfung, hell und
dunkel; sie scheitern seither, wenn eine Einführung Liste oder Favoriten ändert. Die Mechanik ist nicht berührt, die
übrigen Einführungen sind deshalb nicht neu aufgenommen. `npm run test:ci` (494 Suites, 8925 Tests), Lint, knip und der Build mit
dem Startbudget (350,5 kB von 352 kB) sind grün. Nicht prüfbar: iPhone und Safari, vor allem die Auswahl des iPhones (ob sie nach
der Wahl sauber schließt und der nächste Schritt gleich dasteht); in Chromium ist die Wahl selbst über das Skript
ausgelöst, nicht mit dem Finger. Nicht geprüft: die Rollen Lesen und Kommentieren.

**Geprüft am Knopf „Zum Tagesmenü“** (Ablaufplan 11, 01.01.2027, ebenso, mit den Emulatoren): 312 Prüfungen, 309
bestanden; die drei übrigen sind der Pixelvergleich (letzter Punkt). Als Admin (mit „Meine Auswahl“, sieben Schritte)
und in der Rolle „Bearbeiten“ (ohne, fünf Schritte), bei 393 × 793 und 320 × 568, hell und dunkel; auf Englisch und
Französisch (nur hell).
- Ohne Kandidaten: In den Schritten 1 bis 3 gibt es den Knopf nicht. In Schritt 4 steht genau einer da, 56 × 56, je
  20 px vom rechten und vom unteren Rand. Der Rahmen liegt um ihn; Rahmen und Karte mit dem Satz stehen ganz im Bild,
  auch bei 320 px und mit dem französischen Satz (146 Zeichen), und die Karte verdeckt ihn nicht. „Meine Auswahl“
  rückt 68 px nach oben. Ein Tipp neben die Stelle und ein Tipp auf den Filter-Knopf bewirken nichts.
- Nach dem Finger-Tipp auf den Knopf steht der nächste Schritt da. Das Tagesmenü ist nicht offen, kein Fenster, es
  liegt derselbe Stapel mit derselben Karte oben; der Knopf ist weg, „Meine Auswahl“ steht wieder unten. Nach
  „Überspringen“ mitten im Schritt: Einführung weg, Knopf weg, der Stapel steht.
- Mit einem gemeinsamen Kandidaten (ein zweites Mitglied, zwei Rezepte, für die beide gestimmt haben): Der echte
  Knopf steht von Anfang an da, in Schritt 1 bewirkt ein Tipp darauf nichts. In Schritt 4 ist er hervorgehoben, sein
  Tipp zählt nur. Nach der Einführung öffnet er das Tagesmenü mit den zwei Kandidaten.
- Nachbau gegen echten Knopf, je Größe und Farbe: dasselbe Element (Klassen, Beschriftung für Hilfsmittel), dieselbe
  Lage und Größe, dieselben berechneten Stile (Farbe, Rand, Schatten, Deckkraft 0,85), dasselbe Symbol an derselben
  Stelle. Im Bild sind beide bei 393 px dunkel Pixel für Pixel gleich. In den drei anderen Fällen weichen 1 bis 13 %
  der Pixel im Kreis um höchstens 2 von 255 Stufen ab. Der Knopf scheint zu 15 % durch, und hinter ihm liegt mit
  Kandidaten ein anderer Stapel (drei Karten statt zwei); dass die Abweichung daher kommt, liegt nahe, ist aber nicht
  getrennt nachgewiesen.

Am Bild: alle 53 Bildschirme der Einführungen in der Sichtprüfung, hell und dunkel (106 Aufnahmen, alle angesehen),
weil die Mechanik berührt ist; neu darunter `atelier-einfuehrung-tagesmenue`. `npm run test:ci` (495 Suites, 8944
Tests), Lint, knip und der Build mit dem Startbudget (350,6 kB von 352 kB) sind grün. Nicht prüfbar: iPhone und
Safari. Nicht geprüft: die Rollen Lesen und Kommentieren; eine Liste, deren Stapel zu Ende ist (der Schritt entfällt
dort, belegt ist es nur im Test der Seite für die leere Liste); der Knopf mit dem Symbol des echten Projekts (in den
Testdaten trägt er die Vorgabe, Messer und Gabel).

**Nach dem geänderten Satz** (02.01.2027, „Gibt es in einer gemeinsamen Liste Kandidaten, führt dieser Knopf zu
ihnen. …“): dieselbe Probe noch einmal ganz, 312 Prüfungen, 309 bestanden; die drei übrigen sind wieder der
Pixelvergleich, mit denselben Zahlen. Der Satz hat 151 Zeichen (Englisch 130, Französisch 146). Bei 320 px steht er
in allen drei Sprachen in fünf Zeilen, Karte und Rahmen ganz im Bild, die Karte verdeckt den Knopf nicht. Der
Bildschirm `atelier-einfuehrung-tagesmenue` ist hell und dunkel neu aufgenommen und angesehen. Die Tests der
Einführungen, der Seite und der Sätze (34 Suites, 850 Tests) und Lint sind grün; den vollen Lauf mit Build und
Startbudget hat die CI von PR #4114 gemacht.

**Korrektur nach dem ersten Durchgang am iPhone** (01.01.2027, Rezeptansicht; PR #4107). Seine vier Wünsche stehen im Wortlaut
in `regeln.md` (R13 neu, R12 geändert). Sie ändern keinen Schritt und keinen Satz, nur wo und wie ein Schritt
dasteht; einen neuen Ablaufplan gab es dafür deshalb nicht.

- **Stelle mittig (R13), in allen Einführungen:** Vor einem Schritt rollt die Seite seine Stelle in das mittlere Feld
  des Bildschirms. Solange sie rollt, ist alles gleichmäßig abgedunkelt, nichts ist hervorgehoben, und antippen lässt
  sich nur „Überspringen“; Rahmen und Satz erscheinen, wenn sie steht. Sein Fall war der Schritt an den Portionen:
  Bei einem Rezept, dessen Titel drei Zeilen braucht, stand die Zeile „Zutaten für“ beim Öffnen am unteren Rand, und
  der runde Knopf zum Bearbeiten lag auf dem Plus.
- **Fenster scharf, Satz darunter (R12), in jedem Schritt, der ein Fenster über sein Kreuz schließt:** Das ganze
  Fenster ist die Stelle, das Kreuz trägt einen Ring, und die Karte mit dem Satz steht 16 px unter dem Fenster. Dafür
  macht das Fenster ihr Platz: Es rückt nach oben und wird, wenn es sein muss, niedriger.
- **Dabei von Claude entschieden, von ihm am 01.01.2027 im Auswahl-Dialog beantwortet** (Frage 27): Die Karte aller
  Einführungen ist niedriger, „Überspringen“ steht oben rechts neben „Schritt x von y“ (mit zwei Zeilen Satz ist sie
  96 statt rund 130 px hoch): „So lassen“. Kochtagebuch und „Rezept bewerten“ hatte Claude für die ganze App auf 90 %
  des Bildschirms begrenzt, weil beide mit ihren Einträgen über den Bildschirm hinauswachsen: „Nur in der Einführung“
  (vorgeschlagen war „So lassen“). Die Grenze ist seither zurückgenommen und gilt nur, solange eine Einführung das
  Fenster zeigt. Ohne Einführung sind beide Fenster wie vorher; der Fehler steht im Tech-Check (M32, offen; unten
  „Nebenbefunde“).
- **Auch die Menüansicht:** Ihre Einführung entstand am selben Tag in einer anderen Sitzung (PR #4106) und schloss
  das Fenster der Portionen noch in der früheren Form: nur das Kreuz im Rahmen, das Fenster unscharf, die Karte
  mitten darauf. Sie baut den Schritt jetzt mit demselben Baustein wie die Rezeptansicht
  (`src/components/einfuehrung/fenster.js`); Ablauf und Satz sind geblieben.

Geprüft (Chromium im Handyformat mit Berührung, gegen die Emulatoren, auf dem Stand von `main` nach PR #4106 und mit
dem umgestellten Fenster der Menüansicht): 271 Prüfungen an der laufenden Rezeptansicht, 139 an Menüansicht und
Kochbuch, alle bestanden. Das Rezept der Probe ist gebaut wie seins: ein Titel über drei Zeilen, ein verlinktes
Rezept (die Einkaufsliste fragt dort zuerst nach den Portionen), fünf Kochtage und vier Bewertungen. Der Bildschirm
misst 393 × 793 (aus seinen Bildschirmfotos abgeleitet), hell und dunkel, dazu 320 × 568.

- Portionen: Die Seite rollt sichtbar (rund 20 Zwischenstände, keiner mit einer Stelle oder ihrem Umriss), dann
  steht der Rahmen bei 321 bis 532 im mittleren Feld (260 bis 594), an allen vier Seiten zu sehen; die runden Knöpfe
  (ab 713) liegen darunter, die Karte steht unter dem Rahmen, der Tipp auf + rechnet um. Am kleinen Handy ist der
  Rahmen höher als das mittlere Feld und steht ganz zwischen dem klebenden Titel und den runden Knöpfen (158 bis 468
  von 146 bis 480), die Karte darüber.
- Die drei Fenster der Rezeptansicht: Der Rahmen liegt 4 px um das Fenster, der Ring 4 px um das Kreuz, nichts
  Weiches liegt darüber, und die Karte steht 16 px darunter, nie auf dem Fenster oder dem Kreuz. Die Frage nach den
  Portionen der Einkaufsliste steht samt Karte mittig (oben und unten je 191 px frei). Kochtagebuch und Bewertung
  reichen mit ihren Einträgen von 16 bis 639, die Karte von 659 bis 777; am kleinen Handy von 16 bis 392, die Karte
  darunter, 16 px über dem Rand. Kopf und Knöpfe stehen dabei im Fenster, von der Liste ist der Anfang zu sehen. Mit
  je einem Eintrag bleiben sie niedriger und stehen samt Karte mittig. Solange ein Fenster hervorgehoben ist, bewegt
  es sich nicht; beim Schließen springt es nicht. Tipps auf andere Knöpfe und Felder des Fensters bewirken nichts
  (13 versucht), nach dem Kreuz ist nichts gespeichert.
- Das Fenster der Menüansicht (Portionen für die Einkaufsliste): wie die drei am Rezept. Rahmen 4 px um das Fenster,
  Ring 4 px um das Kreuz, die Karte 16 px darunter, beides zusammen mittig (oben und unten je 142 px frei). Andere
  Knöpfe des Fensters und ein Tipp daneben bewirken nichts; das Kreuz schließt, eine Liste entsteht nicht, und das
  Menü in der Datenbank ist danach Zeichen für Zeichen wie vorher. Am kleinen Handy, mit sechs Rezepten im Menü,
  reicht das Fenster von 16 bis 392: Kopf und „Einkaufsliste erstellen“ stehen darin, die Liste gibt nach, die Karte
  steht darunter. Ohne Einführung steht es mittig und schließt über sein Kreuz wie vorher.
- „Überspringen“ an einem offenen Fenster: Die Einführung ist weg, das Fenster bleibt offen und steht wieder da wie
  ohne Einführung (das Kochtagebuch mit fünf Kochtagen von −15 bis 808, also über den Bildschirm hinaus: M32); es
  schließt über sein Kreuz wie sonst. Die Fläche zum Tippen misst 121 × 47 px; versucht in neun Folgen.
- Ohne Einführung sind Kochtagebuch und Bewertung so hoch und stehen so wie in `main` vor der Korrektur: nichts
  begrenzt, die Mitte rollt nicht. Mit fünf Kochtagen ist das Kochtagebuch 823 px hoch (Bildschirm 793) und am
  kleinen Handy 842 (von 568); mit vier Bewertungen misst das Fenster der Bewertung 772 px. Ab wie vielen Einträgen
  Kreuz und Knöpfe außerhalb liegen, steht unten bei M32 („Nebenbefunde“).
- Sehr niedriger Bildschirm (393 × 380 und 320 × 400): Fenster und Karte passen nicht untereinander. Das Fenster
  bleibt ganz im Bild, die Karte liegt auf seinem unteren Teil und nie auf dem Kreuz; das Kreuz schließt, es geht
  weiter. Im Querformat kommt das an der Rezeptansicht nicht vor: Sie öffnet dort den Kochmodus.
- Mit „Bewegung reduzieren“: Die Seite springt, statt zu rollen; Rahmen und Karte stehen wie sonst.
- Kochbuch, alle acht Schritte mit dem Finger (groß, klein, dunkel): Rahmen und Karte stehen im Bild. In Schritt 7
  bewirkt ein Tipp in die Suche nichts, einer daneben schließt sie. In Schritt 8 bewirken kurze Berührungen (bis
  0,5 s) nichts; 0,8 s gehalten, ist der Filter gelöst und die Einführung zu Ende.
- Konsole: an Rezeptansicht und Menüansicht in keinem Lauf ein Fehler. Im Kochbuch zwei Meldungen aus Code der App,
  der älter ist als die Einführungen: vom Wisch an einer Kachel (`RecipeCard.js`, Tech-Check M30) und von den Pillen
  der Suche (`MobileSearchOverlay.js`, Tech-Check A24). Beide stehen dort schon als offen.
- Tests der Mechanik, gegengeprüft mit absichtlich eingebauten Fehlern: 41 nacheinander (30 in
  `SeitenEinfuehrung.js`, 9 im Baustein der Fenster, 2 am Fenster der Menüansicht), alle 41 fallen in den Tests auf.
  Der erste Durchgang hatte 39, zwei blieben unbemerkt: Ein Fenster, das in der Seite steht, aber nicht zu sehen
  ist, hätte als Stelle gezählt (seither `fenster.test.js`); der andere war kein Fehler, die geänderte Suche fand
  dasselbe Kreuz, und ist durch einen echten ersetzt.
- Alle Tests der App auf dem Endstand (`npm run test:ci`): 493 Suites, 8889 Tests, alle grün; Lint und knip ohne
  Befund. Der Endstand enthält `main` nach PR #4108 vom selben Tag, der die Einführungen nicht berührt; die Proben
  an der laufenden App und die Bilder entstanden davor.
- Am Bild (`scripts/screenshots/run.sh`, Handy hell und dunkel): alle 46 Bildschirme der Einführungen fotografiert
  und jedes der 92 Bilder angesehen. Die vier Fenster (`…-einkauf-zu` an Rezept und Menü, `…-kochtagebuch-zu`,
  `…-bewerten-zu`) stehen scharf im Rahmen, der Ring liegt am Kreuz, die Karte steht darunter. An den übrigen 42
  liegt der Rahmen um die Stelle, von der der Satz spricht, und die Karte ist ganz zu lesen.
- Die Einführung am Menü („Kurzbefehl installieren“) an der laufenden App, weil ihre Stelle in einer Liste steht,
  die selbst scrollt: 102 Prüfungen (Eintrag und Rahmen ganz im Menü, auch am kleinen Handy und mit „Bewegung
  reduzieren“; der erste Tipp zählt nur, der letzte installiert; Englisch und Französisch). 101 bestanden sofort;
  die eine rote erwartete in der Küche noch zwei Schritte statt drei (PR #4105) und besteht, seit die Probe das
  weiß. Gelaufen auf dem Stand nach PR #4105, seither nicht wiederholt.

Aufgefallen: Wer „Bewegung reduzieren“ eingestellt hat, sieht ein Fenster im ersten Augenblick noch um 11 px (am
kleinen Handy 22 px) an seinen Platz rücken. Ohne Blende steht es schon da, bevor die Karte gemessen ist; mit Blende
geschieht dasselbe, bevor die Stelle aufgeht. An der Menüansicht sind es am großen Handy 22 px, und dort fällt es in
den Anfang des Einblendens. Nicht behoben.

Im vollen Testlauf aufgefallen und behoben: Am aufgeklappten Menü („Kurzbefehl installieren“) wartete der Schritt
0,2 s auf eine Bewegung, auch wenn das Menü gar nicht weiter scrollen konnte, und ein Tipp in dieser Zeit zählte
nicht (`Header.test.js` fiel darauf). Jetzt wartet er nur, wenn das Menü wirklich scrollt. Die Tests der Einführungen
allein hatten das nicht gezeigt; gefunden hat es erst der Lauf aller Tests.

**Korrektur nach seinen Aufnahmen vom 02.01.2027** (gebaut am selben Tag). Kein Schritt und kein Satz ist anders, deshalb
ohne neuen Ablaufplan. Seine Wünsche im Wortlaut stehen in `regeln.md`, R4 und R10; der dritte betrifft die App selbst:
„Die Button der Menüdetailansicht haben ein kurzes dunkelgraues Flackern, das haben die Button der Rezeptdetailansicht
nicht“.

- **Streifen oben.** Als App vom Home-Bildschirm beginnt die Seite am iPhone erst unter der Statusleiste, weil
  `viewport-fit=cover` nicht gesetzt ist (PR #3594, zurückgenommen; `src/hooks/useViewportFitCover.js`). Den Streifen
  darüber malt iOS im Grund von `body`, keine Fläche der Einführung reicht hinein. Solange sie zu sehen ist, trägt
  `body` jetzt den abgedunkelten Ton (`--color-einfuehrung-streifen`), und der eigentliche Grund der Seite liegt als
  Fläche darüber (`src/index.css`).
- **Derselbe Streifen bei den Fenstern der App** (Frage 83, „Gleich mit umsetzen“). Ein Fenster dunkelt nur im
  Dunkelmodus ab, hell zeichnet es die Seite nur weich (`DialogGrund.css`, Entscheidung vom 28.12.2026, Tech-Check A9):
  Zu sehen ist der Streifen hell deshalb nur an der Rezept-Vorschau nach langem Drücken, dunkel an jedem Fenster. Die
  Frage an ihn hatte das nicht gesagt, sondern von „abgedunkelt“ für alle Fenster gesprochen; gesagt ist es ihm bei der
  Abgabe. Hell ist an den Fenstern nichts geändert. Alle drei Fälle stehen an einer Stelle (`src/index.css`).
- **Rahmen.** Rahmen, Ring, Finger und Karte gehen mit dem Handgriff. Vorher standen sie 0,25 s voll da und blendeten
  dann 0,2 s aus, während das Fenster schon aufging. Öffnet der Handgriff ein Fenster, schließt sich auch die Stelle
  sofort; ist sie ganz zu, nimmt die Einführung sie weg, sonst bliebe ihr Rand als feiner Umriss stehen. Die Zeit bis
  zum nächsten Schritt ist gleich geblieben.
- **Flackern.** iOS legt beim Tippen eine graue Markierung über jeden Knopf, der sie nicht abschaltet. Die Knopfleiste der
  Rezeptansicht tut das, die der Menüansicht tat es nicht; jetzt gilt es für alle Knöpfe der Menüansicht
  (`src/components/MenuDetail.css`).

**Geprüft an der Korrektur** (02.01.2027, Chromium im Handyformat mit Berührung, gegen die Emulatoren): alle Einführungen mit
mehr als einem Schritt durchgegangen, jeden Übergang je Bild gemessen. Der Rahmen ist 70 bis 120 ms nach dem Handgriff nicht mehr
zu sehen (vorher gut 500 ms), am Kochmodus sofort, und die Stelle ist geschlossen, bevor der nächste Satz kommt. Beim
Tipp auf die Einkaufsliste der Menüansicht ist das Fenster der Portionen da erst zur Hälfte eingeblendet. Die Seite
unter der Einführung ist mit dem neuen Grund Bildpunkt für Bildpunkt gleich (Küche, Kochbuch, Festtafel, Menüansicht, hell
und dunkel; verschieden ist nur der pulsierende Rahmen), und nach „Überspringen“ trägt `body` wieder seinen
Grund. Automatisch: `SeitenEinfuehrung.test.js`, `SeitenEinfuehrung.css.test.js`, `statusStreifen.test.js`,
`MenuDetail.css.test.js`. **Nicht geprüft:** das iPhone. Streifen und graue Markierung gibt es nur dort; offen ist auch, wie schnell iOS den Streifen neu
malt (laut `index.html` tut es das beim Start der App spät). Startbudget, mit den Platzhaltern der CI gemessen:
351,2 von 352 kB, unverändert.

Beim Messen aufgefallen und auf sein Ja mit behoben (Frage 81): In der Übung des Multikochmodus blieb der Bildschirm
nach der Wahl des Rezepts sechs Sekunden lang dunkel, bevor Schritt 3 erschien. Das Fenster verschwindet im selben
Augenblick, in dem die Leiste erscheint; der Schritt las „erledigt“ nur an einer Stelle ab, die noch dasteht, und wartete
deshalb seine ganze Geduld ab (`geduld: 6000` in `kochmodus.js`). Jetzt sagt der Schritt, dass der Handgriff die Stelle
selbst wegnimmt (`nimmtStelleWeg`). An der laufenden App gemessen: Schritt 3 steht 0,2 s nach der Wahl da. Ob sich die
Leiste mit seinen echten Rezepten ebenso verhält, zeigt erst sein Gerät.

**Geprüft an den Fenstern** (02.01.2027, ebenso): Portionen für die Einkaufsliste am Menü, Suche des Kochbuchs und
Rezept-Vorschau, hell und dunkel, ohne Einführung: `body` trägt den richtigen Ton, solange etwas offen ist, und danach
wieder seinen; die Seite im Bild ist gleich (an der Vorschau hell weichen Farbwerte um höchstens 3 von 255 ab).
Automatisch: `src/statusStreifen.test.js`.

**Vorher und nachher** (31.12.2026, `scripts/screenshots/run.sh`, Handy hell, Handy dunkel, Desktop hell): `kochbuch`,
`kochbuch-karte-aufgedeckt`, `startseite`, `kochatelier-stapel`, `festtafel`, `chefkoch` und `chefkoch-zeitleiste`
sind Bildpunkt für Bildpunkt gleich wie vor den Einführungen (Commit `cb9845e`): Ohne Einführung sehen die Seiten
aus wie bisher. `einstellungen-allgemein` ist um den Abschnitt Onboarding gewachsen (Hinweis, „Einführungen für mich
wieder zeigen“, „Sätze der Einführungen“ mit den fünf Seiten).

**Startdateien** (31.12.2026): Was beim Start der App lädt, prüft die CI nach dem Build (`scripts/startBudget.js`,
Grenze 352 kB gezippt). `main` lag vor den Einführungen bei 352,0 kB, mit ihnen bei 352,8 kB: Die CI war rot.
Am Start bleibt von den Einführungen nur die Frage, ob eine dran ist (`src/app/useSeitenEinfuehrung.js`); alles
andere lädt nach, auch die eigenen Sätze (`src/utils/einfuehrungSaetze.js`). Dazu lädt `src/utils/imageUtils.js`
nicht mehr mit dem Start: Kacheln und Leisten brauchten daraus nur die Frage, ob ein Bild eine Data-URL ist
(`src/utils/bildArt.js`), und der Import verkleinert Fotos erst, wenn einer läuft. Stand danach: 350,2 kB, also
1,8 kB weniger als vor den Einführungen. `src/startBundlePolicy.test.js` hält `imageUtils.js` vom Start fern. Nach
dem Umbau erneut fotografiert: die Seiten oben bildgleich, bei den Einführungen weicht nur die Animation des
Rahmens ab; die gebaute App startet (`scripts/startProbe.js`). Dass der Start damit nur 1,8 kB unter der Grenze
lag, steht als P88 im Tech-Check. Seit die frühere Einführung des Ateliers entfernt ist (01.01.2027), sind es
349,6 kB, mit den Folgen je Seite (R8) 349,7 kB und mit dem Test-Schalter (R9) 349,8 kB. Zusammen mit dem Stand von
`main` vom selben Tag (PR #4098, die App meldet Verstöße gegen die Inhaltsrichtlinie) waren es 349,9 kB. Seit der
Test-Schalter dem Knopf gewichen ist und die Schritte weich überblenden (R9, R10), sind es 349,8 kB, also 2,2 kB
unter der Grenze. Mit der Einführung am Menü (01.01.2027) sind es 350,0 kB, 2,0 kB unter der Grenze: Am Start kam
wenig dazu (der Header meldet, ob das Menü offen ist, und `Hauptapp.js` fragt danach); die Schritte, die neuen Arten
von Schritt und die Fotos laden erst mit der Einführung. Mit den Einführungen der Rezeptansicht (01.01.2027) sind es
350,2 kB, 1,8 kB unter der Grenze: Am Start kam dazu, wann die Rezeptansicht offen dasteht, welches Rezept oder Menü
geöffnet ist und was die Einführung sich je Öffnen merkt (`Hauptapp.js`, `useSeitenEinfuehrung.js`, `folgen.js`);
Schritte und Sätze laden erst mit der Einführung. Die Schritte aus den Ablaufplänen 4 bis 7 ändern daran nichts (350,3 kB),
die Korrektur vom 01.01.2027 auch nicht (mit ihr gemessen: 350,3 kB, 1,7 kB unter der Grenze): Die Mechanik lädt erst
mit der Einführung.
Vergleichbar mit der Grenze ist nur
ein Build mit den Platzhaltern der CI (`.github/workflows/ci.yml`, Schritt „Build“): Ohne sie fällt er 0,6 kB
kleiner aus. So kam am 01.01.2027 zuerst die falsche Zahl 349,0 kB in diesen Tracker und in die Nachricht des
Commits 020d4f98e.
Stand 02.01.2027, mit der Einführung der Einkaufsliste (Ablaufplan 14): 351,1 kB, 0,9 kB unter der Grenze; der
Stand von `main` davor (Merge 4f75d7c9), genauso gemessen: 350,9 kB. Am Start kam dazu, wann das Fenster der
Einkaufsliste offen dasteht (heute `gemeldet.js`, eine Zeile in `Hauptapp.js`). Derselbe Fehler noch einmal:
Die Zahlen 350,0 und 350,3 kB bei den Ablaufplänen 12 und 13 sind ohne die Platzhalter gemessen, mit ihnen lag
`main` schon bei 350,9 kB. Gemessen wird so: bauen mit den sechs `REACT_APP_FIREBASE_…`-Platzhaltern aus
`.github/workflows/ci.yml`, dann `node scripts/startBudget.js`. Die nächste Einführung, die am Start auch nur eine
Zeile braucht, kann die Grenze reißen (Tech-Check P88).

**Nicht geprüft, weil hier kein iPhone läuft:** Safari (der Weichzeichner, die Blende zwischen zwei Schritten, die
Berührungen, das Wischen im Karussell und der Karte des Ateliers), die Bildschirmtastatur im Suchfenster (die Karte soll über der Pille stehen),
ob Safari beim Halten des Such-Knopfs etwas Eigenes tut (Ablaufplan 7), das Auswahlfenster der Listen, das dem Handy gehört, und der untere Rand auf Geräten mit Balken (der Rahmen um die
Karte des Ateliers soll über der unteren Leiste enden). Für die Einführung am Menü außerdem: der echte Tipp am
iPhone (der Schlüssel in der Zwischenablage, der Wechsel zu iCloud und in die Kurzbefehle-App, die Rückkehr in die
App), ob die Fotos dort scharf und ganz im Bild stehen, und wie die Knöpfe auf einem englischen oder französischen
iPhone heißen. Für die Rezeptansicht außerdem: die Knopfzeile mit seinen eingerichteten Symbolen (die Testdaten
tragen die Vorgaben), ein Rezept mit hellem Foto oder nur mit Kategoriebild (der Knopf des Kochmodus trägt dort ein
anderes Symbol; geprüft ist das dunkle Foto der Testdaten) und das Teilen-Menü des iPhones, das die Einführung aber
nicht öffnet. Für die Korrektur vom 01.01.2027 außerdem: wie Safari vor einem Schritt rollt und wann die Seite dort
als ruhend gilt (am iPhone federt sie nach), und ein Fenster, das der Karte Platz macht (wie hoch sein Grund im
Safari-Tab ist, solange Safaris Leisten eingeblendet sind). Das prüft der Eigentümer im Testmodus.

**Was die Einführungen nach sich ziehen:**

- Nach der Einführung des Kochbuchs ist es so sortiert, wie das Mitglied es getan hat. Die Wahl der Liste ist seit
  dem 01.01.2027 eine Übung (Ablaufplan 10): Das Rezept liegt in keiner Liste; wer es wirklich hineinlegen will,
  wählt nach der Einführung noch einmal. Die Kachel bleibt verschoben (Tech-Check P85). Die Suche ist zu und der Filter gelöst
  (Ablaufplan 7), mit ihm jeder andere, den das Mitglied vorher gesetzt hatte.
- Kochbuch: Wer keine eigene Liste hat, bekommt sechs statt acht Schritte; wer keine Rezepte anlegen darf (Rollen
  Lesen und Kommentieren), hat den runden Knopf nicht und bekommt dessen Schritt nicht; ohne die Funktion
  „Sortier-Karussell“ fehlt der erste; hat das Kochbuch weder Kulinarik noch Speisekategorie, endet sie nach dem
  Öffnen der Suche.
- Küche: Wer keine Rezepte anlegen darf oder keine interaktive Liste als Inspirationssammlung hat, hat kein Plus an
  „Meine Kochideen“ und bekommt zwei statt drei Schritte. Passen in jedem Karussell alle Kacheln nebeneinander, gibt es nichts zu wischen, und nach kurzem Warten
  kommt gleich die Leiste. Der Tipp auf die Leiste führt in einen anderen Bereich; hat das Mitglied dessen
  Einführung noch nicht gesehen, beginnt sie dort sofort (eine neue Person sieht also Küche und Kochbuch
  hintereinander, zusammen elf Schritte).
- Kochatelier: Die drei Wische sind seit dem 01.01.2027 eine Übung (Ablaufplan 9): Gespeichert wird nichts, „Meine
  Auswahl“ ist danach leer, und der Satz in Schritt 4 sagt deshalb „später“. Wessen Rolle die Funktion „Testmodus
  Tagesmenü“ nicht hat, bekommt vier statt sechs Schritte (die drei Wische und den Filter). Ist das Atelier leer,
  kommt die Einführung nicht und gilt nicht als gesehen; sie kommt, sobald Karten da sind. Jede Richtung hat jetzt
  ihren eigenen Satz; die FAQ erklärt sie weiter (`public/FAQ.md`, `faq-kochatelier`). Nirgends mehr steht, was die Übungskarten dazu
  an Zahlen nannten: Geparktes kommt nach 30 Tagen wieder, ein Match gilt 7 Tage, das Tagesmenü zeigt höchstens
  6 Rezepte. Soll das bleiben, gehört es in die Sätze der Einführung (einrichtbar, R6) oder in die FAQ.
- Kochbuch und Festtafel: Der Tipp auf den runden Knopf zählt nur. Wer wirklich ein Rezept oder Menü anlegen will,
  tippt nach der Einführung noch einmal.
- Festtafel: Wer keine Menüs sieht und keins anlegen darf,
  bekommt die Einführung erst, wenn es ein Menü gibt. Die Sätze nennen kein Symbol („Dieser Knopf …“), weil sich
  die Symbole der Knöpfe einrichten lassen.
- Chefkoch & mehr: Erklärt werden „Mein Kochbuch“ und das Profil. Küchenstars, Netzwerk, Mise en Place,
  Weinbegleitung und die Verwaltung kommen nicht vor: Jede dieser Kacheln führt von der Seite weg, und nur der
  letzte Schritt kann das. Die andere Lesart wäre, mit „Meine Mise en Place“ zu enden (dort liegen die Listen aus
  der Einführung des Kochbuchs) statt mit dem Profil. Ein neues Mitglied hat noch keine eigenen Rezepte: Seine
  Zeitleiste ist leer. Ist sie offen, stehen ihre Reiter und der erste Eintrag im Rahmen, bedienen lässt sich dort
  aber nur „Mein Kochbuch“.
- Menü oben rechts: Die Einführung kommt beim ersten Öffnen des Menüs, auf welcher Seite auch immer. Wer das Menü
  öffnet, um woandershin zu gehen, muss erst überspringen, und wer übersprungen hat, sieht sie nicht wieder. Sie
  kommt nur, solange das Mitglied keinen Kurzbefehl-Schlüssel hat; entfernt es ihn später und hat sie noch nicht
  gesehen, kommt sie dann. Die Fotos altern: Ändert Apple die Seiten oder der Eigentümer den Kurzbefehl (Name,
  Aufforderung), braucht es neue (oben, „Neue Fotos einbauen“). Ohne Netz für die Fotos beginnt sie nicht und kommt
  nach dem nächsten Start der App wieder. Der erste Tipp auf den Eintrag löst nichts aus
  (`regeln.md`, R5 und R11).
- Rezeptansicht: Die drei Folgen kommen an drei geöffneten Rezepten (dasselbe noch einmal zu öffnen zählt). Ein neues
  Mitglied steht also an seinen ersten Rezepten jedes Mal in einer Einführung und muss sie gehen oder überspringen,
  bevor es das Rezept liest; „Überspringen“ erledigt alle drei auf einmal. Echt sind die Portionen und der Kochmodus
  (das Mitglied steht danach im Kochmodus). Am Favoriten zählt der Tipp seit dem 01.01.2027 nur (Ablaufplan 10):
  Wer das Rezept merken will, tippt nach der Einführung noch einmal. Einkaufsliste, Kochtagebuch
  und Bewertung öffnen sich echt, bedienen lässt sich dort nur das Kreuz. „Teilen“, der runde Knopf und das Schloss
  lösen nichts aus: Wer dort wirklich teilen, ändern oder veröffentlichen will, tippt nach der Einführung noch
  einmal. Die zweite Folge endet je nach Rolle und Rezept anders: am runden Knopf (Bearbeiten oder eigene Version),
  an „Teilen“ oder mit dem Kreuz der Bewertung. Das Schloss kommt erst am nächsten eigenen Rezept, das nicht alle
  sehen, wenn die beiden anderen Folgen gelaufen sind; wer nie ein solches Rezept hat, sieht die Folge nie. Aus dem
  Ablauf eines Menüs geöffnet, bekommt ein Rezept keine Einführung.
- Menüansicht: Die Einführung der Festtafel endet mit dem Öffnen eines Menüs; ist es ein eigenes, beginnt danach sofort
  diese. Sie ändert nichts am Menü: Echt ist nur das Fenster der Portionen, Teilen, Uhrzeiten und Ablauf lösen nichts
  aus. Wer nie ein eigenes Menü öffnet, sieht sie nie.
- „Überspringen“ steht auf jeder Karte, seit dem 01.01.2027 oben rechts in ihrer Kopfzeile. Ein Tipp knapp daneben
  löst es auch aus (im Versuch 9 px darunter): Der Browser zieht einen Finger-Tipp auf den nächsten Knopf, und die
  Fläche zum Tippen reicht mit Absicht über das Wort hinaus (121 × 47 px). Wer danebentippt, kann eine Einführung
  also ungewollt beenden; sie gilt dann als gesehen. Steht die Karte unter ihrer Stelle, liegt „Überspringen“ seither
  näher an der Stelle als vorher, 16 px unter dem Rahmen.
- Seit dem 01.01.2027 rollt eine Seite von selbst, bevor ein Schritt erscheint, wenn dessen Stelle am Rand steht
  (R13). Und ein Fenster, das eine Einführung zeigt, steht höher als sonst und ist bei vielen Einträgen niedriger;
  nach der Einführung oder nach „Überspringen“ steht es wieder wie immer.
- Seit dem neuen Stil der Sätze (R16, 02.01.2027) sagt kein Satz mehr, dass ein Tipp in der Einführung nur zählt
  oder dass es danach weitergeht. Wer an „Neue Rezepte legst du über diesen Knopf an.“ tippt, sieht den nächsten
  Schritt und kein Formular; das Ende einer Folge zeigt „Viel Spaß!“ an, wo ihr letzter Tipp nichts öffnet. Die
  Sätze sagen „Sammlung“, die App an denselben Stellen „Liste“ (Knöpfe, Überschriften, FAQ). Und der Satz am Plus
  der Küche nennt die Inspirationssammlung nicht mehr.
- Sobald die Einführungen über den Testmodus hinaus freigegeben werden, sehen sie auch alle bestehenden Mitglieder
  einmal je Seite. Dafür gibt es noch keinen Schalter; er wäre eine eigene Entscheidung.

## Fahrplan

Vorschlag von Claude vom 01.01.2027, auf Auftrag des Eigentümers vom selben Tag: „Baue einen Fahrplan für weitere
Onboarding Videos inklusive aller Schritte die man zeigen kann und einer Empfehlung, ob du sie zeigen würdest. Prüfe
auch, was bei bestehenden Onboarding Videos noch fehlen könnte“. Entschieden ist davon nichts. Welche Seite wann
drankommt, wählt er; für jede Seite folgen danach wie immer die Stellen zur Auswahl und ein Ablaufplan zur Freigabe
(Skill, „Erst der Ablaufplan, dann bauen“).

**Seine Antworten (01.01.2027, Auswahl-Dialog).**

- Womit weiter: „Lücken zuerst schließen“. Empfohlen war „Erst abnehmen“; nicht neu aufrollen.
- Welche Lücken: keine der vier angebotenen („Listen anlegen und finden“, „Kochbuch: Vorschau“, „Atelier: Filter
  zeigen“, „Menü: veröffentlichen“), sondern als eigene Antwort: „Meine Küchenstars, Mein Netzwerk, Meine Mise en
  Place auf der Seite Chefkoch & mehr“. Gelesen: Die Einführung von „Chefkoch & mehr“ erklärt diese drei Kacheln
  („Einführung in der App“, „Ablaufplan 8“). Die nicht gewählten bleiben unten als Vorschlag stehen und werden nicht
  erneut gefragt, solange er sie nicht nennt.
- Rechte der Rolle Bearbeiten im echten Projekt: an sind „Küche und untere Leiste“, „Sortier-Karussell“ und
  „Website-Import oder Scan“ (welcher der beiden, ist offen). „Meine Auswahl im Atelier“ hat er nicht gewählt:
  gelesen als aus.
- Pull Request für Skill und Fahrplan: „Ja, öffnen und mergen“. PR #4109, gemergt am 01.01.2027 (Merge 5f215a9a).
- Ablaufplan 8 (zweiter Dialog am selben Tag): „Ja, so bauen“; „Mein Netzwerk“: „Eigene kurze Folge“. Gebaut am
  01.01.2027 („Einführung in der App“, „Ablaufplan 8“).

**Seine Antworten (02.01.2027).**

- Womit weiter, im Auswahl-Dialog: „Erst die zwei Prüfpunkte“ (nicht gewählt: „Kochmodus“, „Einkaufsliste“,
  „Nichts, ich nehme erst ab“). Der Befund steht unten („Die zwei Prüfpunkte, an der App angesehen“).
- Seine Frage vom selben Tag, wörtlich: „Sieht ein Anwender mit Bearbeiten-Berechtigung auch das Erklärungsvideo
  für "Meine Auswahl"?“ Antwort: in der Vorgabe nicht. Die zwei Schritte an „Meine Auswahl“ kommen nur, wenn die
  Rolle die Berechtigung „Testmodus Tagesmenü“ hat (`mitAuswahl` in `src/components/einfuehrung/atelier.js`); in
  der Vorgabe hat sie nur der Admin. Ohne sie steht der Knopf im Atelier nicht da, und die Einführung hat fünf
  statt sieben Schritte (so an der App gesehen, „Geprüft am Knopf „Zum Tagesmenü““). Mit der Berechtigung kommen
  Knopf und beide Schritte von selbst. Eine Frage, kein Wunsch: geändert ist nichts.

**Grundlage und Grenzen.** Gelesen am Code auf dem Stand von `main` nach PR #4107 (Handy-Ansicht, Rolle Bearbeiten),
nicht an der laufenden App angesehen und nicht durchgetippt; abgeglichen mit `public/FAQ.md`. Die Stellen der
Rezeptansicht und der Menüansicht waren schon am 01.01.2027 an der App angesehen (oben, „Stellen zur Auswahl“). Vor
jedem Ablaufplan wird die Seite an der App angesehen; was dort anders ist, wird hier nachgetragen.

**Wonach empfohlen ist.**

- **ja**: was ein Mitglied ohne Erklärung kaum findet (Wischen, langes Drücken, ein Knopf nur mit Symbol) und im
  Alltag braucht; und wohin eine bestehende Einführung schon führt, ohne dort etwas zu erklären.
- **eher nicht**: was beschriftet ist und sich selbst erklärt, was nur mit bestimmten Daten dasteht, und was dieselbe
  Bedienung hat wie eine schon gezeigte Stelle.
- **nein**: reine Anzeige, und was die Rolle Bearbeiten nicht hat (`regeln.md`, R1).
- **bei Freigabe**: Funktionen hinter einem Schalter, den die Rolle in der Vorgabe nicht hat. Sie bekommen ihre
  Folge, wenn er die Funktion freigibt (R8).
- Art des Tipps nach R12: **echt**, **Fenster** (öffnet sich echt, ein zweiter Schritt schließt es) oder **zählt
  nur**. Wo ein Tipp eine KI ruft, etwas verschickt oder endgültig ist, ist „zählt nur“ gesetzt; alles andere ist
  ein Vorschlag, den er im Ablaufplan wählt.

**Was vor jeder weiteren Seite steht** (Empfehlung):

1. **Erst abnehmen.** Acht Einführungen mit elf Folgen und zusammen bis zu 47 Schritten sind gebaut (Stand nach
   Ablaufplan 8); am iPhone abgenommen ist keine (Fragen 19, 22 bis 27 und 33). Sein einziger Durchgang bisher, an der Rezeptansicht, hat die Mechanik aller
   Einführungen geändert (R12, R13). Jede Seite, die vorher dazukommt, wird bei der nächsten Rückmeldung mit
   umgebaut.
2. **Rechte der Rolle Bearbeiten klären** (Frage 3, offen seit dem 31.12.2026). In der Vorgabe des Codes
   (`ROLE_PERMISSIONS_DEFAULT`) hat die Rolle von den Funktions-Schaltern nur „Drucken“. Aus sind dort auch die Küche
   samt unterer Leiste (`startseite`), das Sortier-Karussell, „Meine Auswahl“ im Atelier, „Website importieren“ und
   „Rezept scannen“. Gilt das im echten Projekt so, beginnt die Einführung der Küche für diese Rolle nie, dem
   Kochbuch fehlt der erste Schritt, und im Rezeptformular gäbe es die beiden Import-Knöpfe nicht. Die echten Werte
   stehen in der Benutzerverwaltung und sind von hier nicht lesbar. Beantwortet am 01.01.2027 (oben): Die Rolle hat
   die Küche mit der unteren Leiste, das Sortier-Karussell und Website-Import oder Scan. Küche und Kochbuch laufen
   für sie also wie gebaut; im Atelier entfallen ihr die zwei Schritte an „Meine Auswahl“.
3. **Die Last im Blick behalten.** Ein neues Mitglied geht heute schon Küche und Kochbuch hintereinander (elf
   Schritte) und steht an seinen ersten drei Rezepten jedes Mal in einer Folge. Mit allem, was unten „ja“ trägt,
   kämen rund 40 Schritte in etwa 14 Folgen dazu. „Überspringen“ erledigt alles, was auf einer Seite ansteht: Wer
   genervt wegtippt, lernt nichts. Ob eine Einführung beendet oder übersprungen wird, hält die App heute nicht fest
   (am Profil steht nur „gesehen“). Das zu zählen wäre eine kleine Änderung an der App und würde zeigen, welche
   Einführung trägt, bevor zehn weitere entstehen.
4. **Freigabe** (Frage 11): Alle Einführungen liegen hinter Testmodus und Berechtigung, kein Mitglied sieht sie.

Am Profil passen 50 Namen von Folgen (`firestore.rules`), vergeben sind elf (seit Ablaufplan 8). Der ganze Fahrplan
brauchte rund 15 weitere.

### Was bei den bestehenden Einführungen fehlen könnte

Die Schritte von Küche, Kochatelier, Festtafel und „Chefkoch & mehr“ sind weiterhin Vorschläge von Claude vom
31.12.2026; ihre Stellen hat er nie per Auswahl bestätigt (Frage 13). Statt einzeln nachzubessern, ließe sich die
Auswahl der Stellen für diese vier Seiten nachholen, wie bei Rezeptansicht und Menüansicht.

| Seite (heute) | Was fehlt | Was der Handgriff tut | Art | Empfehlung |
|---|---|---|---|---|
| Küche (3 Schritte) | Knopf „Inspirationssammlung anlegen“, daneben „Alltagsklassiker zuordnen“ | Steht nur da, solange dem Mitglied die Liste fehlt, also bei jedem neuen. Legt sofort eine Liste an und speichert | zählt nur | **ja**: Ein neues Mitglied hat das Plus aus Schritt 1 nicht und sieht stattdessen diesen Knopf |
| | „mehr“ unter einem Karussell | Öffnet die ganze Liste im Kochbuch oder im Atelier und merkt sich die Sortierung | führt weg | eher nicht: beschriftet |
| | Knopf „Meine Rezeptsammlungen“ | Führt zur Übersicht der Listen | führt weg | eher nicht: beschriftet; die Listen bekämen ihre eigene Einführung |
| | Plus an „Meine Alltagsklassiker“ | Rezeptformular für diese Liste | zählt nur | nein: Er hat am 01.01.2027 nur das Plus an „Meine Kochideen“ genannt |
| | Kachel „Für dich entdeckt“, Leiste der Kochsitzung | Schalter `fuerDichEntdeckt`, `parallelKochen` | | bei Freigabe, je eine eigene Folge |
| | Tipp auf eine Kachel; Logo führt zur Küche; Tipp auf den aktiven Reiter rollt nach oben | | | nein |
| Kochbuch (8 Schritte) | Kachel lange drücken | Öffnet eine Vorschau: Bild, Eckdaten, bis zu acht Zutaten, „Rezept öffnen“; ein Tipp daneben schließt | echt, zwei Schritte | **ja**: versteckt und nützlich. Mit zehn Schritten wäre das Kochbuch zu lang: als zweite Folge beim nächsten Besuch |
| | Buchstabenleiste am rechten Rand | Springt zum Buchstaben; nur bei „Alphabetisch“, ab zehn Rezepten, und erst beim Rollen zu sehen | echt | eher nicht: In einer Einführung rollt die Seite nicht, die Leiste stünde nicht da |
| | Pillen „Favoriten“, „Saisonal“, „Rezepte“, „Tutorials“, Autoren, private Listen in der Suche | Filtern wie die gezeigte Pille | echt | nein: dieselbe Bedienung |
| | Suchfeld | Treffer beim Tippen; Enter übernimmt den Begriff ins Kochbuch | echt | eher nicht: erklärt sich; die Bildschirmtastatur ist hier nicht prüfbar |
| | Tutorial-Karte | Spielt das Video im Fenster, andere Quellen verlassen die App | Fenster | eher nicht |
| | Rezept wieder aus einer Liste nehmen | Dieselbe Auswahl noch einmal | echt | nein, solange die App dort nichts meldet (Tech-Check P85) |
| Festtafel (4 Schritte) | nichts Wesentliches | Marken „Privates Menü“ und Favorit sind Anzeige | | nein |
| | geprüft am 02.01.2027 | Schritt 1 filtert auf Favoriten. Ein neues Mitglied hat keinen: In Schritt 2 steht es vor einer leeren Seite, deren Hinweis unscharf hinter der Blende liegt; der zweite Tipp holt die Menüs zurück. Wie ein Menü Favorit wird, zeigt keine Einführung | | bestätigt („Die zwei Prüfpunkte“, unten); seit dem 02.01.2027 erklärt ein eigener Satz die leere Seite (Frage 45, Ablaufplan 12) |
| Kochatelier (7 Schritte) | Fenster des Filters | Der letzte Schritt öffnet den Filter und endet; das Mitglied steht allein im Fenster. Nach R12 (neuer als diese Einführung) zeigte ein weiterer Schritt das Fenster, der Satz darunter | Fenster | **ja**: an R12 angleichen; vorher ansehen, ob das Fenster ein Kreuz hat |
| | Knopf „Zum Tagesmenü“ | Zeigt die gemeinsamen Kandidaten; steht erst da, wenn es einen gibt | echt | **ja**, als eigene Folge (unten, „Kochatelier: Tagesmenü“). Von ihm am 01.01.2027 genannt und anders entschieden: ein Schritt in der Folge der Seite an einem nachgebauten Knopf, der nichts öffnet (Ablaufplan 11, R14); gebaut am 01.01.2027 |
| | Tipp auf die Karte | Öffnet das Rezept, „Zurück“ führt in den Stapel | führt weg | eher nicht als Schritt (dieselbe Stelle wie das Wischen); gehört in den Satz des ersten Schritts |
| | Im Filter: die aktive Liste noch einmal antippen | Zeigt die Kandidaten aller Listen | echt | nein: Sonderfall |
| | die Zahlen der früheren Übungskarten | 30 Tage geparkt, ein Match gilt 7 Tage, höchstens 6 Rezepte im Tagesmenü: steht seit R7 nirgends mehr | | in die FAQ, nicht in die Einführung |
| Chefkoch & mehr (5 Schritte und die Folge „Mein Netzwerk“; bis zum 01.01.2027 drei Schritte) | Kachel „Meine Mise en Place“ | Führt zu den Listen, in die die Einführung des Kochbuchs ein Rezept legt | zählt nur | **ja**: ein Schritt vor dem Profil; sonst erfährt niemand, wo die Liste liegt. Von ihm gewählt und gebaut am 01.01.2027 (Ablaufplan 8) |
| | Filter der Zeitleiste (Alle, Rezepte, Menüs, Gekocht) | Filtert; steht nur da, wenn es mehr als eine Art gibt | echt | nein: Die Zeitleiste eines neuen Mitglieds ist leer |
| | Kachel „Meine Küchenstars“ | Führt auf die Seite mit den 20 eigenen Rezepten, die in den letzten 14 Tagen am häufigsten aufgerufen wurden | zählt nur | empfohlen war „eher nicht“ (beschriftet, nur zum Lesen). Von ihm gewählt und gebaut am 01.01.2027 (Ablaufplan 8) |
| | Kachel „Weinbegleitung“ | Führt auf eine Seite nur zum Lesen | führt weg | eher nicht: beschriftet |
| | Kachel „Mein Netzwerk“ | Nur mit dem Schalter `follow`: Anfragen, wem man folgt, wer einem folgt | zählt nur | empfohlen war „bei Freigabe“. Von ihm gewählt und gebaut am 01.01.2027, als eigene Folge (Ablaufplan 8) |
| Menü oben rechts (5 Schritte) | Events, Kochschule, Abmelden | | | nein: Er hat am 01.01.2027 gesagt, hier werde nur „Kurzbefehl installieren“ erklärt |
| Rezeptansicht (3 Folgen, 12 Schritte) | „Passenden Wein finden“, mit Einschätzung der Chip „Wein: …“ | Der Tipp ruft sofort eine KI, ohne Rückfrage; der Chip öffnet „Wein dazu“ | zählt nur | **ja**, als eigene kleine Folge (unten, „Wein“) |
| | Nährwerte (kcal) | Mit Werten ein Fenster (je Portion, je 100 g); ohne Werte rechnet der erste Tipp per KI | Fenster oder zählt nur | eher nicht: beschriftet, die FAQ erklärt es |
| | „Rezept bearbeiten“ lange drücken | Am eigenen Rezept: eine eigene Version statt einer Änderung | | eher nicht als Schritt; gehört in den Satz am runden Knopf |
| | Fotos wischen, Versionen wechseln, verlinktes Rezept, Quelle | Nur mit passenden Daten | echt | eher nicht |
| | Drucken; Löschen | Druckdialog des Handys; endgültig | | nein |
| | Handy quer drehen | Öffnet den Kochmodus | | kein Schritt möglich; gehört in den Satz am Kochmodus-Knopf |
| | geprüft am 02.01.2027 | Ein neues Mitglied sieht im Fenster der Einkaufsliste die Abfrage „Was hast du immer da?“. Der Satz nennt sie nicht, beantworten lässt sie sich im Schritt nicht, und bei 320 px Breite ist von der Liste keine Zeile zu sehen | | bestätigt („Die zwei Prüfpunkte“, unten); seit dem 02.01.2027 steht die Abfrage im Schritt nicht mehr im Fenster (Frage 46, Ablaufplan 12). Am Menü gilt es nicht: Dort zeigt die Einführung nur das Fenster der Portionen |
| Menüansicht (5 Schritte) | Schloss „Menü veröffentlichen“ | Steht am eigenen privaten Menü; veröffentlicht | zählt nur | **ja**: dieselbe Stelle, die er am Rezept nachgetragen hat; als eigene Folge am privaten Menü wie dort. In der Auswahl vom 01.01.2027 fehlte sie |
| | „Weinbegleitung erstellen“ | Schätzt per KI und speichert am Menü | zählt nur | **ja**, zusammen mit dem Wein am Rezept (unten) |
| | Favorit (Stern) | Merkt das Menü, ein zweiter Tipp nimmt es zurück | zählt nur (wie seit Ablaufplan 10 am Rezept) | zur Wahl: am 01.01.2027 nicht gewählt; neu ist nur der Grund (Festtafel, oben) |
| | Rezeptkachel lange drücken | Vorschau wie im Kochbuch | echt | eher nicht: wird im Kochbuch gezeigt |
| | „Menü bearbeiten“, Rezeptkachel öffnen | | | nein: am 01.01.2027 nicht gewählt |

### Die zwei Prüfpunkte, an der App angesehen (02.01.2027)

Auf seine Antwort vom 02.01.2027 („Erst die zwei Prüfpunkte“, Frage 44). Angesehen an der laufenden App gegen die
Emulatoren, im Handyformat, mit einem Konto ohne Favoriten und ohne Vorrat in der Rolle Bearbeiten (R1), die
Einkaufsliste auch als Admin; dazu je ein Vergleichskonto. Das ist der Stand vor Ablaufplan 12; für die Prüfung
selbst wurde nichts geändert. Nicht geprüft: iPhone und Safari, die dunkle Ansicht, Englisch und Französisch, die Rollen Lesen und
Kommentieren.

**Festtafel, Schritte 1 und 2 (Favoriten).** Bestätigt.

- Ein neues Mitglied hat keinen Favoriten. Nach dem Tipp in Schritt 1 („Tippe hier, und du siehst nur deine
  Favoriten.“) ist die Seite leer: Überschrift „Meine Festtafel“, darunter „Keine favorisierten Menüs!“ und „Markiere
  Menüs als Favorit, so findest du sie schneller.“ Beides liegt hinter der Blende und ist unscharf, scharf ist nur
  der Knopf. Bei 393 und bei 320 px Breite gleich.
- Schritt 2 („Tippe noch einmal, und alle Menüs sind wieder da.“) löst es auf: Der Knopf bleibt, der zweite Tipp
  zeigt wieder alle Menüs. Die Einführung bleibt nirgends hängen.
- Mit einem Favoriten bleibt in Schritt 2 dessen Kachel stehen.
- Wie ein Menü Favorit wird (der Favoriten-Knopf in der Menüansicht), sagt keine Einführung, und der Hinweis der
  Seite sagt es auch nicht.
- Dabei aufgefallen, an der App und nicht an der Einführung: Im gewählten Zustand trägt der Favoriten-Knopf der
  Festtafel kein Symbol, solange in Einstellungen › Bilder & Icons keines für „Menü-Favoriten (aktiv)“ hinterlegt
  ist (Vorgabe leer, `src/utils/buttonIconDefaults.js`): ein oranger Kreis. Die Menüansicht zeigt in dem Fall
  ersatzweise einen Stern, die Festtafel nicht (`src/components/MenuList.js`). Das ist der Tech-Check-Befund P86
  vom 31.12.2026 („Nebenbefunde“, unten), kein neuer Fund. Der Satz, der hier zuerst stand („Ob im echten Projekt
  ein Symbol hinterlegt ist, ist von hier nicht zu sehen“), war falsch: Die Symbole des echten Projekts lassen sich
  abrufen (`scripts/ladeIcons.js`), und dort sind alle vier für die Menü-Favoriten eingerichtet (abgerufen am
  31.12.2026 und wieder am 02.01.2027). Der leere Kreis betrifft also die Testdaten und ein zurückgesetztes Symbol,
  nicht sein iPhone (Frage 47).

**Rezeptansicht, Schritt 4 (Fenster der Einkaufsliste).** Bestätigt, am kleinen Handy deutlicher als angenommen.

- Wer nie nach seinem Vorrat gefragt wurde, sieht im Fenster die Abfrage „Was hast du immer da?“ mit 15 Pillen,
  „Nicht jetzt“ und „15 übernehmen“. Der Satz sagt dazu nichts: „Hier entsteht die Einkaufsliste für dieses Rezept.
  Tippe auf das Kreuz, und das Fenster schließt sich wieder.“ Als Admin und in der Rolle Bearbeiten gleich.
- Von den sechs Zeilen der Liste sind im Schritt zu sehen: bei 393 × 793 px drei (die Abfrage nimmt 344 von 623 px
  des Fensters), bei 375 × 667 px eine, bei 320 × 568 px keine. Dort ist auch die Abfrage unten abgeschnitten, ihre
  zwei Knöpfe stehen nicht im Bild.
- Pillen, „Nicht jetzt“, „übernehmen“ und die Haken der Liste reagieren im Schritt nicht, nur das Kreuz (so gebaut,
  R12). Das Mitglied sieht also eine Frage mit einem großen Knopf, die es nicht beantworten kann.
- Gespeichert wird nichts (`vorrat/{uid}` bleibt leer). Beim ersten eigenen Öffnen nach der Einführung fragt die App
  wieder, wie in `docs/vorhaben/vorrat.md` entschieden („Nur Schließen ohne Antwort fragt beim nächsten Mal wieder“).
- Mit gewähltem Vorrat und nach „Nicht jetzt“ steht statt der Abfrage das eingeklappte Fach „Habe ich immer da“:
  Bei 393 px sind dann alle sechs Zeilen zu sehen, bei 320 px zwei.
- Am Menü gilt es nicht: Dort zeigt die Einführung das Fenster „Portionen für Einkaufsliste“; die Liste und damit
  die Abfrage öffnet sich in der Einführung nie. Die Annahme „gilt ebenso am Menü“ war falsch.
- Ohne Einführung, zum Vergleich: Bei 320 px zeigt auch das erste eigene Öffnen keine Zeile der Liste, die Abfrage
  füllt das Fenster; ihre Knöpfe sind dort zu erreichen. Bei 375 px sind es zwei Zeilen, bei 393 px vier.

**Was daraus folgt.** Vorschläge von Claude, ihm am 02.01.2027 als Auswahlfragen gestellt (Fragen 45 bis 47). Gewählt
hat er jeweils den ersten Weg: „Eigener Satz ohne Favorit“, „Abfrage im Schritt weglassen“, „Als Befund eintragen“
(`regeln.md`, R15; „Einführung in der App“, „Ablaufplan 12“).

- Festtafel: für Mitglieder ohne Favoriten ein eigener Satz in Schritt 2, der die leere Seite erklärt (empfohlen);
  oder der Tipp auf den Favoriten-Knopf zählt nur, ein Schritt statt zwei; oder so lassen.
- Einkaufsliste: Solange die Einführung das Fenster zeigt, steht die Abfrage nicht darin (empfohlen; erklärt würde
  sie in der Einführung der Einkaufsliste, Rang 3 unten); oder der Satz nennt die Abfrage; oder so lassen.
- Favoriten-Knopf ohne Symbol: als Befund in den Tech-Check (dort schon P86, Frage 47).

### Neue Einführungen, in der empfohlenen Reihenfolge

| Rang | Einführung | Schritte | Warum hier |
|---|---|---|---|
| 1 | Kochmodus (gebaut am 02.01.2027 in zwei Teilen: die Folge des Kochmodus mit drei Schritten und die Übung des Multikochmodus als eigene Folge mit drei Schritten; „Ablaufplan 13, ergänzt“) | 3 und 3 | Die erste Folge der Rezeptansicht endet mit dem Tipp in den Kochmodus und lässt das Mitglied dort allein |
| 2 | Nachzug an den bestehenden (Tabelle oben, was „ja“ trägt) | rund 8 | kleine Schritte an Seiten, die jeder sieht |
| 3 | Einkaufsliste (gebaut am 02.01.2027, „Ablaufplan 14“) | 3 | täglicher Gebrauch; „Habe ich immer da“ und Bring! erklärt nichts |
| 4 | App auf den Home-Bildschirm (iPhone) | 4 | ohne das gibt es am iPhone keine Mitteilungen; braucht seine Fotos |
| 5 | Kochatelier: Tagesmenü (gebaut am 02.01.2027, „Ablaufplan 15“) | 4 | der Zweck des Ateliers; heute unerklärt |
| 6 | Rezept erstellen (Formular) | 3 bis 4 | Kern der App, aber ein Formular erklärt sich weitgehend selbst |
| 7 | Listen („Meine Mise en Place“) | 2 und 3 | zwei kleine Seiten |
| 8 | Ablauf eines Menüs | 4 bis 5 | viel versteckte Bedienung, aber nur für Gastgeber, und der Kalender erklärt sich schon selbst |
| 9 | Wein (am Rezept, am Menü) | 1 und 1 | neue Funktion, die FAQ nennt sie nicht |
| 10 | Menü erstellen (Formular) | 3 | seltener als das Rezeptformular |

Später oder nur auf seinen Wunsch: persönliche Daten, Events. Bei Freigabe der Funktion: Mein Netzwerk, „Für dich
entdeckt“. Das parallele Kochen ist gebaut (Rang 1) und erscheint, sobald eine Rolle den Schalter hat. Keine Einführung: unten, „Ohne Einführung“.

**1 · Kochmodus.** Beginnt beim ersten Öffnen des Kochmodus im Hochformat; nicht, wenn er aus dem Ablauf eines Menüs
geöffnet ist.

| Stelle | Was der Handgriff tut | Art | Empfehlung |
|---|---|---|---|
| Schrittkarten | Nach links wischen bringt den nächsten Schritt | echt (wischen) | **ja** |
| „Timer starten“ an einem Schritt mit Zeitangabe | Startet den Timer, der Balken läuft; „stoppen“ hält ihn an | echt, zwei Schritte | **ja**, wo das Rezept einen solchen Schritt hat; sonst entfällt es |
| Lasche „Kochmodus beenden“ | Beendet und führt zur Rezeptansicht zurück; sie lässt sich senkrecht verschieben | echt, letzter Schritt | **ja** |
| Punkte „Gehe zu Schritt n“ | Springt zum Schritt | echt | eher nicht: dasselbe wie das Wischen |
| „Heute gekocht“ auf der letzten Karte | Öffnet das Kochtagebuch mit dem heutigen Datum | Fenster | eher nicht als Schritt: Sie steht erst am Ende des Rezepts. In den Satz der Lasche |
| „Zutaten für …“ mit − und + | Rechnet um | echt | nein: in der Rezeptansicht gezeigt |
| Zutatenliste, verlinkte Zutat | Rollt für sich; öffnet das Unterrezept im Kochmodus | echt | eher nicht |
| Chip eines laufenden Timers | Springt zu seinem Schritt | echt | eher nicht: nur mit laufendem Timer |
| Handy quer drehen | Öffnet und beendet den Kochmodus, die Schritte stehen dann untereinander | | kein Schritt möglich; in einen Satz |
| „Weiteres Rezept dazunehmen“, Leiste der Rezepte | Schalter `parallelKochen` | | bei Freigabe, eigene Folge |

**An der laufenden App angesehen** (02.01.2027, Emulatoren, Chromium im Handyformat, Rolle Bearbeiten ohne den
Schalter `parallelKochen`, Rezept mit vier Schritten, einer davon mit Zeitangabe; 393 × 793 und 320 × 568 px):

- Hochkant von oben nach unten: die Balken der Schritte (in der Tabelle „Punkte“; ein Tipp springt zum Schritt),
  die Schrittkarte mit „Schritt 1 von 4“, darunter das Blatt der Zutaten mit „Zutaten für − 4 Portionen +“. Am
  rechten Rand steht die grüne Lasche „Kochmodus“ mit dem Symbol zum Beenden. Eine Titelzeile gibt es ohne den
  Schalter nicht. Bei 320 px steht dasselbe da, die Karte ist 330 px hoch.
- Wischen nach links bringt den nächsten Schritt. Hat das Rezept nur einen Schritt, gibt es nichts zu wischen.
- Am Schritt mit Zeitangabe steht oben rechts die Pille „20 Min.“. Der Tipp startet den Timer wirklich: Die Pille
  zeigt die Restzeit und ein rotes Quadrat zum Stoppen, unten an der Karte läuft ein Balken. Steht ein anderer
  Schritt vorn, steht die Restzeit als Marke über den Balken („Schritt 3 19:58“). Am Ende gibt die App Alarm (Ton
  und Fenster). Am Code gelesen: Der erste Start fragt das Gerät, ob die App Mitteilungen senden darf, wo der
  Browser das kennt (in der Probe war es abgelehnt, die Frage kam nicht). Ohne den Schalter `parallelKochen` merkt
  sich das Gerät den Timer nicht über einen Neustart; gespeichert wird am Konto nichts.
- Die letzte Karte trägt „Heute gekocht“. Der Tipp öffnet das Fenster „Kochtagebuch“ mit dem heutigen Datum;
  gespeichert wird erst mit „Speichern“.
- Der Tipp auf das Symbol der Lasche beendet den Kochmodus, die Rezeptansicht steht wieder da.
- Quer gedreht öffnet sich der Kochmodus von selbst (Zutaten links, Schritte rechts, keine Lasche), zurückgedreht
  endet er.
- Nicht angesehen: ein Rezept ohne Zeitangabe, eines mit nur einem Schritt, ein langer Schritt, der in der Karte
  rollt, das Ende eines Timers (Alarm), die Rolle Lesen.

Die Stellen sind ihm am 02.01.2027 als Mehrfachauswahl vorgelegt (Frage 50); gewählt hat er die drei empfohlenen
und dazu, als eigene Antwort, den „Multikochmodus“. Empfohlen: die Schrittkarte (wischen),
der Timer, die Lasche. Zur Wahl gestellt: die Balken oben, „Heute gekocht“, die Zutaten unten. Nicht vorgeschlagen:
die Marke eines laufenden Timers (sie steht nur da, während ein Timer läuft und ein anderer Schritt vorn ist), das
Drehen ins Querformat (keine Stelle zum Antippen; ob ein Satz es nennt, steht im Ablaufplan zur Wahl) und
„Weiteres Rezept dazunehmen“ (nur mit dem Schalter; später eine eigene Folge).

**3 · Einkaufsliste.** Gebaut am 02.01.2027 nach Ablaufplan 14 (oben); die Tabelle ist der Stand davor.
Ein Fenster, keine Seite: Die Einführung begänne wie die am Menü oben rechts, wenn das
Fenster zum ersten Mal außerhalb einer anderen Einführung offen ist. Die Folgen von Rezeptansicht und Menüansicht
öffnen es schon, erklären darin aber nichts.

| Stelle | Was der Handgriff tut | Art | Empfehlung |
|---|---|---|---|
| Zeile abhaken | Hakt ab, gespeichert je Person auf allen Geräten; ein zweiter Tipp nimmt es zurück | echt | **ja** |
| „Habe ich immer da (n)“ | Klappt den Vorrat auf; ein Tipp auf einen Eintrag holt ihn auf die Liste | echt | **ja**, wenn das Mitglied einen Vorrat gewählt hat |
| „Bring!“ | Übergibt die Liste an Bring! und verlässt die App; legt wenn nötig einen Freigabe-Link an | zählt nur | **ja**, als letzter Schritt. Zu klären: nach R11 mit seinen Fotos oder nur mit einem Satz |
| Abfrage „Was hast du immer da?“ | Nur beim ersten Mal; speichert auch bei „Nicht jetzt“ | echt | kein Schritt: Die Einführung begänne erst, wenn die Liste selbst dasteht |
| Stift „Zutat bearbeiten“, auch per Doppeltipp | Gilt nur, solange die Liste offen ist | echt | eher nicht: Der Stift ist zu sehen |
| „Zurücksetzen“ | Löscht alle Haken | echt | eher nicht: beschriftet |
| Portionen davor (Menü, Liste, verlinkte Rezepte) | − und + je Rezept; − halten setzt auf 0 | echt | eher nicht |
| Marken „diesmal kaufen“, „große Menge“ | Anzeige | | nein |

**4 · App auf den Home-Bildschirm (iPhone).** Keine Seite der App. Vorschlag: eine Folge mit Bildschritten nach R11
(Teilen-Knopf in Safari, „Zum Home-Bildschirm“, „Hinzufügen“), nur am iPhone und iPad im Browser, nicht in der
schon installierten App. Die persönlichen Daten erklären es heute nur in einem Satz. Braucht drei Bildschirmfotos von
ihm und eine Entscheidung, wo sie beginnt (beim ersten Öffnen der App oder in den persönlichen Daten bei
„Mitteilungen“). Ob sie installiert läuft, fragt die App bisher nur beim Drucken ab (Suche im Code nach
`standalone`); für den Beginn der Folge käme das dazu.

**5 · Kochatelier: Tagesmenü.** Eigene Folge des Ateliers; beginnt, sobald es einen gemeinsamen Kandidaten gibt.
Den Knopf „Zum Tagesmenü“ hat er am 01.01.2027 selbst genannt („der FAB Button unten rechts“) und dazu entschieden:
keine eigene Folge, sondern ein Schritt in der Einführung der Seite an einem nachgebauten Knopf, der nichts öffnet
(Ablaufplan 11 oben, „Einführung in der App“; R14). Von dieser Folge bleiben das Tagesmenü selbst und das Menü an
der Kachel als Vorschlag. Gebaut am 02.01.2027 nach seiner Auswahl der Stellen und dem freigegebenen Ablaufplan 15
(oben, „Einführung in der App“): vier Schritte als eigene Einführung des Tagesmenüs; die Tabelle darunter ist der
Vorschlag von davor. Als Nächstes hat er am 02.01.2027 „Rezept erstellen“ gewählt (Frage 77).

| Stelle | Was der Handgriff tut | Art | Empfehlung |
|---|---|---|---|
| „Zum Tagesmenü“ | Zeigt die gemeinsamen Kandidaten als Kacheln | echt | **ja** |
| „Zurück zum Swipestapel“ | Zurück zum Stapel | echt | **ja**, letzter Schritt |
| Symbol an der Kachel, „Erzähl, wie war es?“ | Auswahlfenster des Handys: „Ich bin enttäuscht“, „Zweite Chance, bitte“, „Koche ich mal wieder“, „Koche ich regelmäßig“. Gilt für alle, die abgestimmt haben, ohne Rückfrage | zählt nur | zur Wahl: versteckt und folgenreich; ob sich ein Auswahlfenster des Handys so zeigen lässt, ist offen |
| Kachel | Öffnet das Rezept | führt weg | nein |

**6 · Rezept erstellen (Formular).** Beginnt beim ersten Öffnen des Formulars (neu, bearbeiten oder eigene Version).
Wer es öffnet, will schreiben: kurz halten. An der App angesehen und ihm zur Auswahl vorgelegt am 02.01.2027 (oben,
„Die Stellen des Rezeptformulars“, Frage 84). Gewählt hat er fünf Stellen und den Beginn nur beim neuen Rezept;
Ablaufplan 16 hat er am selben Tag freigegeben (Frage 85). Die Tabelle darunter ist der Vorschlag von davor, am Code
gelesen. Die beiden Import-Knöpfe heißen auf dem Formular „Webimport“ und „Fotoscan“.

| Stelle | Was der Handgriff tut | Art | Empfehlung |
|---|---|---|---|
| „Rezept von Website importieren“ | Fenster, dann liest eine KI die Seite im Hintergrund | zählt nur | **ja**, wenn die Rolle `webimport` hat (Vorgabe: aus) |
| „Rezept mit Kamera scannen“ | Kamera oder Fotos, dann KI | zählt nur | **ja**, wenn die Rolle `fotoscan` hat (Vorgabe: aus) |
| Zeile einer Zutat oder eines Schritts | Nach links wischen löscht (mit „Rückgängig“); am Griff ziehen ordnet um; lange drücken macht eine Überschrift daraus | echt (wischen) | **ja**: ein Schritt mit dem Wisch, die beiden anderen im Satz |
| „Speichern“ (rund, rechts), „Abbrechen“ (rund, links) | Speichert; Abbrechen schließt ohne Rückfrage und lässt sich sechs Sekunden zurückholen | zählt nur | **ja**, ein Schritt am Ende |
| „Private Liste:“ | Bestimmt, wer das Rezept sieht; nur bei einem neuen Rezept und mit privaten Listen | echt | zur Wahl |
| „#“ in einer Zutat | Sucht ein Rezept und verlinkt es | echt | eher nicht: Sonderfall, steht in der FAQ |
| „Bilder hinzufügen“, Stern „Als Standardbild“ | Fotoauswahl des Handys, lädt sofort hoch | zählt nur | eher nicht: beschriftet |
| Titel, Portionen, Kochdauer, Schwierigkeit, Notizen, Speisekategorie, Kulinarik | Felder und Pillen | | nein |
| „Umformulieren“ | KI schreibt die Schritte um | zählt nur | eher nicht: steht erst da, wenn ein Schritt Text hat |
| „Version oder neues Rezept?“, „Änderungen beschreiben“ | Nur bei der eigenen Version; das Zweite hinter `versionDictation` | | eher nicht |

**7 · Listen („Meine Mise en Place“).** Zwei Seiten: die Übersicht und die geöffnete Liste.

| Stelle | Was der Handgriff tut | Art | Empfehlung |
|---|---|---|---|
| Übersicht: runder Knopf „Liste erstellen“ | Fenster: Name, Art (interaktiv oder klassisch), Ziel-Liste, Mitglieder | zählt nur | **ja** |
| Übersicht: Karte einer Liste | Öffnet die Liste | echt, letzter Schritt | **ja** |
| Liste: Einkaufsliste | Fragt nach den Portionen je Rezept, dann die Liste für alle (ohne Bring!) | Fenster | **ja** |
| Liste: Zahnrad | Wechselt zu den Einstellungen: Mitglieder, bearbeiten, löschen | echt | **ja** |
| Liste: „Privates Rezept hinzufügen“ | Rezeptformular für diese Liste | zählt nur | eher nicht: wie im Kochbuch |
| Liste: Such-Knopf, Kachel wischen | Wie im Kochbuch | | nein |
| Einstellungen: Mitglied hinzufügen | Auch per E-Mail-Einladung, die wirklich verschickt wird | zählt nur | eher nicht |
| Einstellungen: Mitglied nach links wischen, austreten, Liste löschen | Entfernt; Löschen ist endgültig | | nein |

**8 · Ablauf eines Menüs.** Nur wer das Menü bearbeiten darf und einen Plan hat; die Einführung der Menüansicht
zählt den Tipp auf „Ablauf planen“ nur, hierher führt also erst der eigene zweite Tipp. Vor jeder Änderung an den
Ansichten des Ablaufs gilt `docs/vorhaben/abendplaner.md`, „Regeln für den Code“.

| Stelle | Was der Handgriff tut | Art | Empfehlung |
|---|---|---|---|
| „Als Nächstes“ und „Kalender“ | Wechselt die Ansicht | echt | **ja** |
| Karte „Jetzt“ mit „Erledigt“ | Hakt den Schritt ab (mit „Rückgängig“) | zählt nur | **ja** |
| Topf „Im Kochmodus öffnen“ | Öffnet das Rezept im Kochmodus am passenden Schritt | zählt nur | **ja** |
| „+ Aufgabe“ | Eigene Aufgabe, etwa „Tisch decken“ | zählt nur | **ja** |
| „Auf Vortage verteilen“ | Verteilt die Vorbereitung auf bis zu drei Tage | zählt nur | zur Wahl |
| „Allein / Zu zweit“ | Rechnet neu und speichert | zählt nur | eher nicht: beschriftet |
| Dauer-Pille „bis …“, Mise-en-Place-Zeilen | Dauer ändern; abhaken, Stift, nach links wischen | | eher nicht |
| Kalender: Block halten und ziehen | Verschiebt, am unteren Rand ändert es die Dauer | | nein: Der Kalender hat dafür schon einen eigenen Hinweis mit „Verstanden“, eine Einführung käme doppelt |
| Kalender: Tage, Maßstab, „Rückgängig“, „+“; Blatt „Jetzt“ hochziehen | | | eher nicht |
| „Ablauf schätzen“ | KI | | nein |

**9 · Wein.** Zwei kleine Folgen, weil die Funktion neu ist (R8): am Rezept ein Schritt an „Passenden Wein finden“
(der Tipp zählt nur, er riefe sofort eine KI; nicht bei Drinks und Gebäck), am eigenen Menü ein Schritt an
„Weinbegleitung erstellen“ (zählt nur). Das Fenster „Wein dazu“ hat kein Kreuz, am Handy schließt es über den Griff
oben (nach unten wischen): Als Fenster-Schritt nach R12 ließe es sich so nicht zeigen.

**10 · Menü erstellen (Formular).** „+“ für einen Abschnitt (zählt nur), „Rezept suchen und hinzufügen“ (zählt nur;
lange drücken zeigt dort eine Vorschau), „Speichern“ (zählt nur): je **ja**. Einträge ziehen und nach links wischen
wie im Rezeptformular: in einen Satz. Datum, Foto, Gäste, Mengenkalkulation: nein.

**Später oder nur auf Wunsch.**

- Persönliche Daten: ein beschriftetes Formular. Zur Wahl stünden „Inspirationssammlung“ und „Alltagsklassiker“
  (steuern die Karussells der Küche), „Mitteilungen“ (fragt das Handy um Erlaubnis) und „Erscheinungsbild“. Die
  Einführung von „Chefkoch & mehr“ endet mit dem Tipp auf das Profil und führt hierher.
- Events: Der Eintrag „Events“ steht im Menü oben rechts, im Code ohne Freischaltung. Die FAQ beschreibt Events
  unter „Chefkoch → Eventplanung“ und nur nach Freischaltung; hinter diesem Schalter liegt im Code aber die
  Auswertung, nicht das Anlegen. Am Menü führt dieser Tracker den Knopf zum Event als nicht für die Rolle (oben,
  „Stellen zur Auswahl“). Erst klären, wer Events sehen soll. Dann höchstens die Seite selbst: vier runde Knöpfe (Event, Getränke, Gäste, Wichteln), Tipp
  zählt nur. Die Unterseiten nicht.

**Ohne Einführung** (Empfehlung: nein).

- Meine Küchenstars, die Seite „Weinbegleitung“, die Kochschule (das ist die FAQ der App): nur zum Lesen.
- Zeitleiste, saisonale Rezepte, „Im Trend“, „Neue Rezepte“: gezeigt oder wie das Kochbuch.
- Geteilte Rezepte und Menüs ohne Konto, Wichtel-Teilnahme, Anmeldung und Registrierung: kein Mitglied, also kein
  Profil, an dem „gesehen“ stünde.
- Einstellungen, Küchenbetrieb, Eventplanung (die Auswertung), Tutorial anlegen: nicht für die Rolle (R1).

**Beim Inventar aufgefallen** (am Code gelesen, nicht nachgeprüft, nicht behoben; ob etwas davon in den Tech-Check
soll, entscheidet er):

- Die FAQ weicht vom Code ab: Events (FAQ: unter „Chefkoch → Eventplanung“ nach Freischaltung; Code: im Menü oben
  rechts für alle) und das Atelier („beim ersten Besuch erklärt dir eine kurze Einführung die Gesten“ gilt erst
  wieder nach der Freigabe, Frage 11; „Meine Auswahl“ gibt es nur mit dem Schalter `tagesmenuTestmode`).
- In der FAQ fehlen: Weinbegleitung, im Ablauf Kalender, eigene Aufgaben und Vortage, die Vorschau per langem
  Drücken, die Buchstabenleiste.
- Ein Tipp auf das Logo ruft die Küche auf; ob die Rolle die Küche hat, prüft der Kopf der Seite dabei nicht
  (`Header.js`). Ob die App es dahinter abfängt, ist nicht nachgesehen.
- „mehr“ in der Küche merkt sich eine Sortierung, die sich ohne Sortier-Karussell im Kochbuch nicht zurückstellen
  lässt (aus dem Code abgeleitet).

## Videos

| Name | Zeigt | Stand |
|---|---|---|
| `kochbuch` | Die Rezeptübersicht mit den vier Punkten des Eigentümers: sortieren im Karussell („Nach Bewertung“), eine Kachel nach rechts wischen (Symbol für die eigenen Listen), Lupe mit Suche und Filtern („Hauptspeisen“), neues Rezept (das Formular als Schlussbild) | Fassung 1 vom 31.12.2026: 24 s, vier Szenen. Beim Eigentümer, nicht abgenommen. Das Hinzufügen zur Liste selbst zeigt es nicht (offene Frage 7). Zeigt die Hervorhebung nicht; ob neu aufgenommen wird, hängt an Frage 9. |
| `kochmodus` | Der Kochmodus: von Schritt zu Schritt wischen, Timer starten, über die Lasche beenden (die Rezeptansicht als Schlussbild) | Fassung 6 vom 31.12.2026: 17 s, drei Szenen, nach R3 neu gebaut; die Punkte sind ein Vorschlag von Claude. Beim Eigentümer, nicht abgenommen. Überholt ist Fassung 5 (35 s, „Vom Rezept in den Kochmodus“, über vier Seiten); Portionen und der Start des Kochmodus gehören jetzt zur Rezeptansicht. Zeigt die Hervorhebung nicht; ob neu aufgenommen wird, hängt an Frage 9. |

### Vorschlag für die Reihe

Überholt am 01.01.2027: Der Vorschlag vom 31.12.2026 nannte je Seite drei bis vier Punkte aus der FAQ, gedacht für
Filme. Seit R5 ist das Onboarding die Einführung in der App; welche Seiten und Stellen dafür infrage kommen, steht
im Abschnitt „Fahrplan“. Ein Film entsteht nur noch, wenn er ihn ausdrücklich verlangt (Frage 9); seine Punkte
kämen dann aus dem Fahrplan.

## Offene Fragen an den Eigentümer

1. **Wofür und wo?** Beantwortet am 31.12.2026: in der App, beim ersten Öffnen einer Seite (`regeln.md`, R5).
2. **Welche Seiten, mit welchen Punkten, in welcher Reihenfolge, bis wann?** Der Vorschlag dazu ist seit dem
   01.01.2027 der Abschnitt „Fahrplan“; entschieden ist er nicht (Fragen 28 bis 30). Dazu: „Erstellen eines neuen Rezepts“ ist in `kochbuch` der Einstieg (Knopf unten rechts, das
   Formular als Schlussbild). Ob er damit zufrieden ist oder das Formular in diesem Video sehen will, ist offen;
   nach R3 wäre es ein eigenes Video.
3. **Was hat die Rolle Edit im echten Projekt?** Die Schalter (Einstellungen › Benutzer, Rechte der Rolle Edit) sind
   von hier aus nicht lesbar; angenommen ist, was `regeln.md` unter R1 nennt. Ein Bildschirmfoto der Tabelle genügt.
   (Die Icons sind seit dem 31.12.2026 die echten, die Frage danach ist erledigt.) Seit dem Fahrplan vom 01.01.2027
   hängt daran, ob die Einführung der Küche für die Rolle überhaupt beginnt und was im Rezeptformular zu zeigen
   ist: In der Vorgabe des Codes hat die Rolle weder die Küche noch das Sortier-Karussell, „Website importieren“
   oder „Rezept scannen“ („Fahrplan“, „Was vor jeder weiteren Seite steht“). Beantwortet am 01.01.2027 im
   Auswahl-Dialog: an sind „Küche und untere Leiste“, „Sortier-Karussell“ und „Website-Import oder Scan“ (welcher der
   beiden, ist offen); „Meine Auswahl im Atelier“ hat er nicht gewählt, gelesen als aus. Nach den übrigen Schaltern
   (Mein Netzwerk, Für dich entdeckt, paralleles Kochen) ist nicht gefragt.
4. **Fotos:** Die Rezeptfotos erzeugt eine KI, sie liegen nur im Cache der Sitzung. Für eine Reihe mit einheitlichem
   Aussehen müssten sie ins Repo (rund 1 MB) oder durch echte Fotos ersetzt werden.
5. **Sprachen:** nur Deutsch, oder auch Englisch und Französisch (die App kann alle drei)?
6. **Stil an `kochbuch` abnehmen:** Tempo (ein Text steht bis zu 2 s still, bevor der Finger aufsetzt), Länge
   (24 s für vier Punkte; „kurz“ hat er nicht beziffert, angenommen sind höchstens rund 30 s), Texte, Fingerpunkt,
   Rahmen. Was er dazu sagt, wird Regel für die Reihe.
   Dabei zwei Deutungen bestätigen lassen (`regeln.md`, „Regeln aus AGENTS.md“): Stehen die Beschreibungen richtig
   über dem Handy, oder sollen sie auf dem Bildschirm der App liegen? Reicht das Logo in der Kopfzeile der App, oder
   soll es auch auf die Bühne?
7. **Wisch zur Liste:** Das Video zeigt den Wisch und das Symbol, nicht das Hinzufügen. Hinter dem Symbol liegt ein
   Auswahlfenster des Handys, das die Aufnahme nicht wiedergibt, und nach der Wahl meldet die App nichts
   (Tech-Check P85, dort mit Vorschlag und Anleitung). Reicht ihm das, oder soll die App dort eine eigene Auswahl samt Rückmeldung bekommen? Das wäre
   eine Änderung an der App, kein Wunsch ans Video; danach ließe sich das Hinzufügen zeigen.
8. **Hervorhebung wählen (R4):** Gewählt am 31.12.2026: der Rest der Seite abgedunkelt und unscharf, das Ziel
   im Rahmen (`regeln.md`, R4). Der Entwurf mit den drei Vorschlägen:
   https://claude.ai/artifact/XnVCEsb4mqafSv7xsd2p31 (privat beim Eigentümer).
9. **Was wird aus den aufgenommenen Filmen?** Seit R5 ist das Onboarding die Einführung in der App. Die Filme
   (`kochbuch`, `kochmodus`) könnten für außerhalb der App weiterlaufen (Link für neue Mitglieder, soziale Medien)
   oder entfallen. Bis er sich äußert, bleiben Technik und Skill stehen, neue Filme entstehen nicht.
10. **Annahmen zur Einführung bestätigen** (`regeln.md`, R5, „Deutung“): der Knopf „Überspringen“; dass die
    Handgriffe wirklich wirken (das Rezept liegt danach in der gewählten Liste; dazu hat er am 01.01.2027 anders
    entschieden, Fragen 34 und 35); vorerst nur auf dem Handy;
    „gesehen“ je Mitglied und Seite (seit R8 je Folge der Seite).
11. **Freigabe über den Testmodus hinaus:** Wann sehen alle Mitglieder die Einführungen, und sollen bestehende
    Mitglieder sie dann auch bekommen? Bis dahin bleibt alles hinter Testmodus und Berechtigung. Nach R8 bekäme
    jedes bestehende Mitglied am Tag der Freigabe alle Einführungen, Seite für Seite beim Öffnen: Gesehen hat bis
    dahin nur, wer im Testmodus war. Bestätigt hat er das so nicht.
12. **Kochatelier: zwei Einführungen.** Beantwortet am 01.01.2027: „Das alte Onboardingvideo für das Atelier soll
    entfernt werden.“ Die frühere (Willkommen, Kategorien wählen, Wisch-Training mit Übungskarten, „Nach dem
    Kochen“) ist aus der App entfernt, `regeln.md` R7. Geblieben sind seine Entwürfe dazu
    (`docs/broubook-onboarding-v2.html`, `docs/broubook-onboarding-s3.html`) und der Name der Kategorien-Seite in
    der Liste der Ansichten für Fehlermeldungen (`functions/shared/fehlerListen.js`, `atelierCategorySelection`):
    Ältere Fassungen der App können ihn noch melden, und die Zeile zu streichen hieße, alle Functions neu
    auszuliefern. Sie kann mit der nächsten Änderung an `functions/` gehen.
13. **Schritte der Seiten abnehmen:** Nur die des Kochbuchs hat er genannt. Die der übrigen Seiten sind Vorschläge
    (Tabelle im Abschnitt „Einführung in der App“); er sieht sie im Testmodus und sagt, was anders sein soll.
14. **Annahmen zu den Folgen bestätigen** (`regeln.md`, R8, „Deutung“): „Überspringen“ erledigt alles, was auf der
    Seite ansteht; jede Folge zählt ihre Schritte für sich; die nächste beginnt erst, wenn die Seite wieder frei
    dasteht; wer eine Folge kennt, sieht eine spätere Änderung an ihr nicht noch einmal.
15. **Annahmen zum Knopf „Intro erneut anzeigen“ bestätigen** (`regeln.md`, R9, „Deutung“): Er steht nur bei Admins
    und Moderatoren; die andere Lesart wäre ein Knopf für jedes Mitglied (solange die Einführungen hinter Testmodus
    und Berechtigung liegen, bewirkte er bei den übrigen nichts). Und: „Einführungen für mich wieder zeigen“ in
    Einstellungen › Allgemein tut dasselbe und ist geblieben, weil er ihn nicht genannt hat. Soll er weg?
16. **Übergang abnehmen** (`regeln.md`, R10): am eigenen Handy ansehen, ob die Blende so passt (0,2 s aus, gut
    0,25 s ein) und ob auch der erste Auftritt und das Ende einer Einführung weich werden sollen; beides schneidet
    weiterhin.
17. **Neue Fotos des Kurzbefehls.** Erledigt am 01.01.2027: Der neue Link ist live (PR #4101), die Fotos kamen am
    selben Tag und stehen in der Einführung (Abschnitt „Einführung in der App“, „Ablaufplan 2“).
18. **Die übrigen Fotos vom 01.01.2027.** Entschieden am 01.01.2027 im Auswahl-Dialog: „Bei drei bleiben“.
    Geschickt hatte er sechs, der freigegebene Plan hat drei Bildschritte. Nicht verwendet sind: die App mit der
    Meldung „Neuer Schlüssel in der Zwischenablage …“, die iCloud-Seite beim Laden und die Aufforderung mit
    eingefügtem Schlüssel. Will er später doch eins davon zeigen, ist das eine Änderung am Ablauf und braucht einen
    neuen Plan; für den eingefügten Zustand bräuchte es ein neues Foto mit einem erfundenen Schlüssel.
19. **Menü abnehmen:** am eigenen iPhone durchgehen, was hier nicht prüfbar ist (Abschnitt „Einführung in der App“,
    „Nicht geprüft“). Dafür muss er zuerst seinen Kurzbefehl-Schlüssel entfernen, sonst erscheint die Einführung
    nicht; der echte Tipp am Ende erzeugt einen neuen.
20. **Stellen für Rezeptansicht und Menüansicht bestätigen.** Beantwortet am 01.01.2027 im Auswahl-Dialog, mit
    einem Nachtrag (Abschnitt „Einführung in der App“, „Stellen zur Auswahl“, „Seine Auswahl“). Daraus entsteht je
    Einführung ein Ablaufplan, den er freigibt; gebaut ist bis dahin nichts.
21. **Ablaufpläne 3 (Rezeptansicht) und 4 (Menüansicht) freigeben.** Beantwortet am 01.01.2027 im Auswahl-Dialog:
    beide „Ja, so bauen“. Anders als vorgeschlagen zählt der Tipp am Schloss und an „Ablauf planen“ nur (Abschnitt
    „Einführung in der App“, je „Entschieden“; `regeln.md`, R12).
22. **Rezeptansicht abnehmen** (gebaut am 01.01.2027): am eigenen iPhone durchgehen, was hier nicht prüfbar ist
    (Abschnitt „Einführung in der App“, „Nicht geprüft“). Dazu drei Rezepte nacheinander öffnen, als drittes ein
    eigenes, das nicht veröffentlicht ist; nach „Intro erneut anzeigen“ kommen auf dem Weg dorthin zuerst die
    Einführungen der Küche und des Kochbuchs. Was Claude beim Bauen anders entschieden hat als im Plan
    („Ablaufplan 3“, „Anders als im Plan“), hat er am 01.01.2027 im Auswahl-Dialog bestätigt: „Alle vier so lassen“.
    Offen ist der Gang am iPhone. Der Satz am Schloss ist dabei noch Claudes Fassung (`regeln.md`, R12).
    Erster Durchgang am 01.01.2027: vier Wünsche zu den Portionen und zu den drei Fenstern (Abschnitt „Einführung in
    der App“, „Korrektur nach dem ersten Durchgang am iPhone“). Zu den übrigen Schritten und zum Schloss hat er
    nichts gesagt; ob er sie gesehen hat, ist nicht bekannt. Nach dem Einspielen der Korrektur noch einmal durchgehen.
23. **Knopf zum Anlegen in Kochbuch und Festtafel abnehmen** (Ablaufplan 5, gebaut am 01.01.2027): nach „Intro erneut
    anzeigen“ beide Seiten am eigenen iPhone durchgehen. Hier nicht prüfbar sind Safari und der runde Knopf mit
    seinem eingerichteten Symbol.
24. **Plus an „Meine Kochideen“ in der Küche abnehmen** (Ablaufplan 6, gebaut am 01.01.2027): nach „Intro erneut
    anzeigen“ die Küche am eigenen iPhone durchgehen. Hier nicht prüfbar sind Safari und sein eingerichtetes Symbol.
25. **Einführung der Menüansicht abnehmen** (Ablaufplan 4, gebaut am 01.01.2027): nach „Intro erneut anzeigen“ ein
    eigenes Menü ohne Uhrzeiten öffnen. Hier nicht prüfbar sind Safari und seine eingerichteten Symbole. Das
    Fenster der Portionen steht seit PR #4107 scharf da, der Satz darunter (wie an der Rezeptansicht).
26. **Die zwei neuen Schritte im Kochbuch abnehmen** (Ablaufplan 7, gebaut am 01.01.2027): nach „Intro erneut
    anzeigen“ das Kochbuch am eigenen iPhone durchgehen, vor allem das lange Drücken am Such-Knopf. Hier nicht
    prüfbar ist Safari.
27. **Korrektur der Rezeptansicht einspielen** (gebaut am 01.01.2027). Beantwortet am 01.01.2027 im Auswahl-Dialog:
    zum Pull Request „Ja, öffnen und mergen“ (PR #4107); zur niedrigeren Karte („Überspringen“ oben rechts neben „Schritt x von
    y“, in allen Einführungen) „So lassen“; zur Frage, ob Kochtagebuch und Bewertung auch ohne Einführung höchstens
    90 % des Bildschirms hoch sein sollen, „Nur in der Einführung“ (vorgeschlagen war „So lassen“). Die Grenze für
    die ganze App ist zurückgenommen, der Fehler der beiden Fenster bleibt und steht im Tech-Check (M32, offen).
    Offen ist der Gang am iPhone: nach „Intro erneut anzeigen“ drei Rezepte nacheinander öffnen und ein eigenes Menü
    (`regeln.md`, R12 und R13, je „Prüfen“).
28. **Fahrplan: womit weiter?** Beantwortet am 01.01.2027 im Auswahl-Dialog: „Lücken zuerst schließen“. Empfohlen war, zuerst die acht gebauten
    Einführungen am iPhone abzunehmen (Fragen 19 und 22 bis 27) und erst dann die nächste Seite zu beginnen; als
    nächste Seite der Kochmodus („Fahrplan“). Die Abnahme der acht gebauten bleibt offen.
29. **Fahrplan: welche Lücken der bestehenden Einführungen schließen?** Beantwortet am 01.01.2027 mit eigenem
    Text: „Meine Küchenstars, Mein Netzwerk, Meine Mise en Place auf der Seite Chefkoch & mehr“ (Ablaufplan 8).
    Empfohlen waren: die Knöpfe zum Anlegen der Listen in der Küche, die Vorschau per langem Drücken im Kochbuch,
    der Filter des Ateliers nach R12, „Meine Mise en Place“ unter „Chefkoch & mehr“ und das Schloss am Menü. Bis auf
    „Meine Mise en Place“ hat er sie nicht gewählt.
30. **Fahrplan: zählen, wer eine Einführung beendet und wer sie überspringt?** Heute steht am Profil nur
    „gesehen“. Es wäre eine Änderung an der App, keine an den Einführungen; vorgeschlagen, nicht gebaut.
31. **Fahrplan: was beim Inventar aufgefallen ist** („Fahrplan“, „Beim Inventar aufgefallen“): ob die
    Abweichungen der FAQ behoben werden und ob etwas davon in den Tech-Check soll. Nicht nachgeprüft.
32. **Ablaufplan 8 freigeben** (drei Kacheln auf „Chefkoch & mehr“). Beantwortet am 01.01.2027 im Auswahl-Dialog:
    „Ja, so bauen“; „Mein Netzwerk“ bekommt eine „Eigene kurze Folge“.
33. **Kacheln auf „Chefkoch & mehr“ abnehmen** (Ablaufplan 8, gebaut am 01.01.2027): nach „Intro erneut anzeigen“
    die Seite öffnen und die fünf Schritte gehen; aus den persönlichen Daten zurück, dann folgt „Mein Netzwerk“,
    wenn die Rolle die Funktion hat. Was beim Bauen anders wurde als im Plan, steht dort („Anders als im Plan“).
34. **Ablaufplan 9 freigeben** (drei Übungs-Wische im Kochatelier, nichts gespeichert). Beantwortet am 01.01.2027
    im Auswahl-Dialog: „Vor dem Wisch, so bauen“; „Dieselbe Karte kommt zurück“; zum Kochbuch „Auch nicht
    speichern“. Gebaut am selben Tag.
35. **Ablaufplan 10 freigeben** (Kochbuch: Die Wahl der Liste legt in der Einführung kein Rezept in eine Liste;
    dazu die Frage, ob auch der Favorit an der Rezeptansicht nichts speichern soll). Beantwortet am 01.01.2027 im
    Auswahl-Dialog: zum Kochbuch „Auswahl öffnet, nichts gespeichert“; zum Favoriten „Tipp zählt nur“. Gebaut am
    selben Tag.
36. **Übungs-Wische im Kochatelier abnehmen** (Ablaufplan 9, gebaut am 01.01.2027): nach „Intro erneut anzeigen“
    das Atelier öffnen und die drei Wische gehen; danach in „Meine Auswahl“ nachsehen, dass dort nichts steht. Was
    beim Bauen dazukam, steht dort („Anders als im Plan“). Erst nach Merge und Deploy am Handy zu sehen.
37. **Pull Request für die Übungs-Wische?** Beantwortet am 01.01.2027 im Auswahl-Dialog: „Ja, öffnen und mergen“.
    PR #4112 vom selben Tag, gemergt (Merge 98600d8f).
38. **Pull Request für Kochbuch und Favorit (Ablaufplan 10)?** Beantwortet am 01.01.2027 im Auswahl-Dialog: „Ja,
    öffnen und mergen“. PR #4113 vom selben Tag, gemergt (Merge 75410c62).
39. **Kochbuch und Favorit abnehmen** (Ablaufplan 10, gebaut am 01.01.2027): nach „Intro erneut anzeigen“ im
    Kochbuch die Kachel wischen, das Symbol antippen und eine Liste wählen; danach in der Liste nachsehen, dass das
    Rezept nicht darin liegt. An einem Rezept, das kein Favorit ist: den Stern antippen, er leuchtet nicht auf. Nur
    an seinem iPhone zu sehen: ob die Auswahl des iPhones nach der Wahl sauber schließt. Erst nach Merge und Deploy
    am Handy zu sehen. Was beim Bauen dazukam, steht dort („Anders als im Plan“).
40. **Ablaufplan 11 freigeben** (Kochatelier: der Knopf „Zum Tagesmenü“). Beantwortet am 01.01.2027 im
    Auswahl-Dialog: statt „Eigene kurze Folge“ oder „In der bestehenden Folge“ als eigene Antwort „Baue für die
    Folge einen 100% identischen FAB Button nach, der aber nichts öffnen“; zur Zahl „„Nach 7 Tagen“ fest“. Gebaut
    am selben Abend.
41. **Pull Request für den Knopf „Zum Tagesmenü“ (Ablaufplan 11)?** Beantwortet am 02.01.2027 im Auswahl-Dialog:
    „Ja, öffnen und mergen“. PR #4114 vom 02.01.2027.
42. **Knopf „Zum Tagesmenü“ abnehmen** (Ablaufplan 11, gebaut am 01.01.2027): nach „Intro erneut anzeigen“ das
    Atelier öffnen und die drei Wische gehen. Im vierten Schritt steht unten rechts der Knopf, der Tipp führt zum
    nächsten Schritt, das Tagesmenü öffnet sich nicht. In einer Liste mit Kandidaten sieht er dabei den echten Knopf;
    den Nachbau nur in einer Liste ohne Kandidaten (danach ist der Knopf dort wieder weg). Erst nach Merge und Deploy
    am Handy zu sehen. Was beim Bauen dazukam, steht dort („Anders als im Plan“).
43. **Der Schritt in einer Liste, die ein Mitglied allein nutzt?** Dort erscheint „Zum Tagesmenü“ nie, der erste Satz
    versprach ihn aber („… sobald du Kandidaten hast“). Beantwortet am 02.01.2027 im Auswahl-Dialog: „Satz nennt
    gemeinsame Liste“ (nicht gewählt: „Nur in gemeinsamen Listen“, „So lassen“). Der Schritt kommt weiter in jeder
    Liste; der Satz beginnt seither mit „Gibt es in einer gemeinsamen Liste Kandidaten, führt dieser Knopf zu ihnen.“
44. **Womit weiter bei den Einführungen?** Beantwortet am 02.01.2027 im Auswahl-Dialog: „Erst die zwei Prüfpunkte“
    (nicht gewählt: „Kochmodus“, „Einkaufsliste“, „Nichts, ich nehme erst ab“). Der Befund steht im „Fahrplan“, „Die
    zwei Prüfpunkte, an der App angesehen“.
45. **Festtafel: die leere Seite im Favoriten-Schritt?** Ein neues Mitglied hat keinen Favoriten und steht nach dem
    ersten Tipp vor einer leeren Seite. Gestellt am 02.01.2027 als Auswahlfrage: ein eigener Satz in Schritt 2 für
    Mitglieder ohne Favoriten (empfohlen; Vorschlag: „Noch hast du keinen Favoriten. Du vergibst ihn im geöffneten
    Menü. Tippe noch einmal, und alle Menüs sind wieder da.“), der Tipp zählt nur (ein Schritt statt zwei, Vorschlag:
    „Hier zeigst du nur deine Favoriten. Tippe darauf, und es geht weiter.“), oder so lassen. Beantwortet am
    02.01.2027 im Auswahl-Dialog: „Eigener Satz ohne Favorit“ (`regeln.md`, R15; „Ablaufplan 12“).
46. **Rezeptansicht: die Abfrage „Was hast du immer da?“ im Schritt der Einkaufsliste?** Ein neues Mitglied sieht sie
    im Fenster, kann sie dort nicht beantworten, und am kleinen Handy verdeckt sie die Liste. Gestellt am 02.01.2027
    als Auswahlfrage: im Schritt nicht zeigen (empfohlen), der Satz nennt sie (Vorschlag: „Beim ersten Mal fragt die
    Einkaufsliste, was du immer da hast. Das beantwortest du später. Tippe auf das Kreuz, und das Fenster schließt
    sich wieder.“), oder so lassen. Beantwortet am 02.01.2027 im Auswahl-Dialog: „Abfrage im Schritt weglassen“
    (`regeln.md`, R15; „Ablaufplan 12“).
47. **Favoriten-Knopf der Festtafel ohne Symbol im gewählten Zustand** (an der App, nicht an der Einführung; „Die
    zwei Prüfpunkte“): als Befund in den Tech-Check? Beantwortet am 02.01.2027 im Auswahl-Dialog: „Als Befund
    eintragen“ (nicht gewählt: „Gleich beheben“, „Nichts tun“). Beim Eintragen gesehen: Der Befund steht dort seit
    dem 31.12.2026 als P86 (klein, „wartet“, für Claude). Ein zweiter Eintrag ist nicht entstanden; an P86 ist
    seine Antwort vermerkt. Die Frage hätte Claude ihm nicht stellen müssen, und im echten Projekt ist das Symbol
    eingerichtet (oben, „Die zwei Prüfpunkte“).
48. **Pull Request für den Befund der zwei Prüfpunkte?** Beantwortet am 02.01.2027 im Auswahl-Dialog: „Ja, mit dem
    Umbau zusammen“ (nicht gewählt: „Ja, sofort nur der Tracker“, „Nein, noch nicht“).
49. **Womit geht es nach Ablaufplan 12 weiter?** Beantwortet am 02.01.2027 im Auswahl-Dialog: „Kochmodus“ (nicht
    gewählt: „Einkaufsliste“, „Nichts, ich nehme erst ab“). Das ist Rang 1 des Fahrplans („Neue Einführungen“).
    Als Nächstes: die Stellen des Kochmodus zur Auswahl, danach der Ablaufplan zur Freigabe.
50. **Welche Stellen des Kochmodus soll die Einführung erklären?** Vorgelegt am 02.01.2027 als Mehrfachauswahl
    (Fahrplan, „1 · Kochmodus“). Beantwortet am selben Tag: „Schrittkarte wischen“, „Timer „20 Min.““, „Lasche
    „Kochmodus““ und als eigene Antwort „Multikochmodus“; zu den weiteren Stellen „Keine weiteren“ (nicht gewählt:
    „Balken oben“, „„Heute gekocht““, „Zutaten unten“). „Multikochmodus“ ist gelesen als das parallele Kochen
    (`regeln.md`, R3, Deutung).
51. **Ablaufplan 13 (Kochmodus, dazu der Multikochmodus) freigeben?** Vorgelegt am 02.01.2027 als Auswahlfragen:
    die Freigabe (mit oder ohne Satz zum Querformat), der Tipp auf den Timer (zählt nur oder echt), das Rezept ohne
    Zeitangabe (Schritt entfällt oder eigene Folge) und der Multikochmodus (eigene Folge mit einem Schritt, derselbe
    Schritt in der Folge des Kochmodus, oder mehr zeigen). Beantwortet am selben Tag: statt der Freigabe die eigene
    Antwort „Es fehlt noch der Multikochmodus und Wechsel zwischen zwei Rezepten im Kochmodus“; zum Timer „Tipp
    zählt nur“; zum Rezept ohne Zeitangabe „Schritt entfällt dort“; zum Multikochmodus „Mehr zeigen“. Der Plan ist
    damit nicht freigegeben: Er wird um den Multikochmodus mit dem Wechsel ergänzt und neu vorgelegt.
52. **Welche Stellen des Multikochmodus soll die Einführung erklären, und wie kommt sie an das zweite Rezept?**
    Vorgelegt am 02.01.2027 als Auswahlfragen: die drei empfohlenen Stellen, die weiteren, der Weg zum zweiten
    Rezept (Übung, Nachbau der Leiste oder eigene Folge beim echten zweiten Rezept) und wann die Einführung kommt.
    Beantwortet am selben Tag: die drei empfohlenen Stellen (Knopf, Fenster, Leiste), „Keine weiteren“, „Übung mit
    zweitem Rezept“, „Eigene Folge, nächstes Rezept“.
53. **Ablaufplan 13, ergänzt um den Multikochmodus als Übung, freigeben?** Vorgelegt am 02.01.2027 als
    Auswahlfragen: die Freigabe, woher in der Übung das zweite Rezept kommt (drei Rezepte zum Antippen oder selbst
    suchen) und ob in zwei Teilen gebaut wird. Beantwortet am selben Tag: „Ja, so bauen“, „Drei Rezepte zum
    Antippen“, „Zwei Teile, Kochmodus zuerst“.
54. **Pull Request für Teil 1 von Ablaufplan 13 (die Folge des Kochmodus)?** Vorgelegt am 02.01.2027 als
    Auswahlfrage, mit den Bildern der drei Schritte. Beantwortet am selben Tag: „Ja, öffnen und mergen“ (nicht
    gewählt: „Erst mit Teil 2 zusammen“, „Nein, noch nicht“). PR #4116.
55. **Abnahme am iPhone: die Folge des Kochmodus.** Offen, wie bei allen gebauten Einführungen. Zu achten ist auf
    den Wisch an der Schrittkarte und auf den Tipp auf „20 Min.“ (beides hier nur in Chromium geprüft).
56. **Folge des Kochmodus: zwei Folgen am ersten Rezept, und die Lasche im Schritt?** Vorgelegt am 02.01.2027 als
    Auswahlfragen. Dass am ersten Rezept die fünf Schritte der Rezeptansicht und gleich danach im Kochmodus die drei
    neuen laufen: „So lassen“ (nicht gewählt: „Kochmodus erst am nächsten Rezept“). Dass der Satz an der Lasche das
    Schieben nennt, sie sich im Schritt aber nicht schieben lässt: „So lassen“ (nicht gewählt: „Satz ohne das
    Schieben“, „Im Schritt schiebbar machen“).
57. **Pull Request für Teil 2 von Ablaufplan 13 (die Übung des Multikochmodus)?** Vorgelegt am 02.01.2027 als
    Auswahlfrage, mit den Bildern der drei Schritte. Beantwortet am selben Tag: „Ja, öffnen und mergen“ (nicht
    gewählt: „Nein, noch nicht“). PR #4117.
58. **Abnahme am iPhone: die Übung des Multikochmodus.** Offen. Sie erscheint nur, wenn seine Rolle den Schalter
    „parallel kochen“ hat (Benutzerverwaltung, Funktionen nach Berechtigung), und erst am nächsten Rezept nach der
    Folge des Kochmodus. Zu achten ist auf das Fenster unter dem Satz, den Tipp auf die Leiste und darauf, dass
    danach nur sein Rezept kocht.
59. **Kochsitzung: Ein startendes Gerät leert die Sitzung am Konto. Was soll damit geschehen?** Vorgelegt am
    02.01.2027 als Auswahlfrage; der Fund steht unter „Nebenbefunde“. Beantwortet am selben Tag: „Als Befund
    eintragen“ (nicht gewählt: „Gleich beheben“, „Nichts tun“). Tech-Check P89.
60. **Womit geht es nach der Übung des Multikochmodus weiter?** Vorgelegt am 02.01.2027 als Auswahlfrage, mit der
    Empfehlung, erst am iPhone abzunehmen (13 Folgen gebaut, keine abgenommen). Beantwortet am selben Tag:
    „Einkaufsliste“ (nicht gewählt: „Erst am iPhone abnehmen“, „App auf den Home-Bildschirm“). Als Nächstes
    bekommt er die Stellen der Einkaufsliste zur Auswahl.
61. **Welche Stellen der Einkaufsliste soll die Einführung erklären, und wie geht sie mit „Bring!“ um?** Vorgelegt
    am 02.01.2027 als Mehrfachauswahl („Einführung in der App“, „Die Stellen der Einkaufsliste“). Beantwortet am
    selben Tag: „Zutat abhaken“, „„Habe ich immer da““, „Knopf „Bring!““; „Keine weiteren“ (nicht gewählt: „Abfrage
    „Was hast du immer da?““, „Stift „Zutat bearbeiten““, „„Zurücksetzen““); zu „Bring!“: „Tipp zählt nur, ein
    Satz“ (nicht gewählt: „Mit deinen Fotos von Bring!“).
62. **Ablaufplan 14 (Einführung der Einkaufsliste) freigeben?** Vorgelegt am 02.01.2027 als Auswahlfrage
    („Einführung in der App“, „Ablaufplan 14“), dazu zwei Punkte zur Entscheidung: ob der Haken in Schritt 1 eine
    Übung ist oder echt, und ob die Einführung nur an einer Liste mit allen drei Stellen beginnt oder an jeder.
    Beantwortet am selben Tag: „Ja, so bauen“ (nicht gewählt: „Erst ändern“); „Übung, nichts gespeichert“ (nicht
    gewählt: „Echt, der Haken bleibt“); „Nur mit allen drei Stellen“ (nicht gewählt: „An jeder Liste“).
63. **Pull Request für Ablaufplan 14 (die Einführung der Einkaufsliste)?** Vorgelegt am 02.01.2027 als
    Auswahlfrage, mit den Bildern der Schritte. Beantwortet am selben Tag: „Ja, öffnen und mergen“ (nicht gewählt:
    „Nein, noch nicht“). PR #4118.
64. **Einkaufsliste am kleinsten Handy: Der aufgeklappte Abschnitt „Habe ich immer da“ verdrängt die Liste. Was
    soll damit geschehen?** Vorgelegt am 02.01.2027 als Auswahlfrage; der Fund steht unter „Nebenbefunde“.
    Beantwortet am selben Tag: „Als Befund eintragen“ (nicht gewählt: „Gleich beheben“, „Nichts tun“). Tech-Check
    M33.
65. **Abnahme am iPhone: die Einführung der Einkaufsliste.** Offen. Sie beginnt an der Einkaufsliste eines Rezepts
    oder Menüs, die er selbst öffnet (nicht im Schritt der Rezeptansicht), nach „Intro erneut anzeigen“. Zu achten
    ist auf den Tipp auf das Kästchen, darauf, dass der Haken danach wieder weg ist, und auf das echte Symbol des
    Knopfs „Bring!“.
66. **Einführung der Einkaufsliste: das ganze Fenster hell im Rahmen, ein Ring an der Stelle zum Tippen?** Der Plan
    nannte „im Rahmen steht die erste Zeile“. Vorgelegt am 02.01.2027 als Auswahlfrage, mit den Bildern.
    Beantwortet am selben Tag: „So lassen“ (nicht gewählt: „Nur die Stelle hell“). Steht bei R12 in `regeln.md`.
67. **Womit geht es nach der Einkaufsliste weiter?** Vorgelegt am 02.01.2027 als Auswahlfrage, mit der Empfehlung,
    erst den Start aufzuräumen (Tech-Check P88: noch 0,9 kB unter der Grenze der CI). Beantwortet am selben Tag:
    „Kochatelier: Tagesmenü“ (nicht gewählt: „Start aufräumen“, „App auf den Home-Bildschirm“, „Nichts, ich nehme
    erst ab“). Als Nächstes bekommt er die Stellen des Tagesmenüs zur Auswahl. Reicht das Startbudget für die neue
    Einführung nicht, erfährt er es, bevor an der Grenze etwas geändert wird.
68. **Alle Sätze der Einführungen in neuem Stil?** Sein Auftrag vom 02.01.2027, in einem Chat außerhalb des Repos
    („Einführung in der App“, „Neuer Stil der Sätze“). Beantwortet am selben Tag, im Auswahl-Dialog: zum Hinweis
    auf eine Übung „Kurzer Hinweis bleibt“; zum letzten Satz einer Folge als eigene Antwort „Hier änderst du das
    Rezept. Viel Spaß!“ (vorgeschlagen war „Damit endet die Einführung.“); zum Wort für die Listen „Sammlung“
    (empfohlen war „Liste“); zu Englisch und Französisch „EN/FR nach Freigabe“; zur Freigabe „Freigegeben, weiter
    bis PR“. `regeln.md`, R16.
69. **Pull Request für die neuen Sätze und den Skill?** Beantwortet am 02.01.2027 im Auswahl-Dialog: vorab „Du
    öffnest die PRs“, nach der Freigabe „Freigegeben, weiter bis PR“. Gemergt wird in diesem Fall erst nach seinem
    Ja: So stand es bei beiden Antworten dabei. PR #4119.
70. **Die vier Sätze der Einkaufsliste und die Übersetzungen im neuen Stil.** Offen. Die vier kamen dazu, als die 61
    übrigen schon zur Freigabe bei ihm lagen; sie stehen mit ihrem Wortlaut unter „Neuer Stil der Sätze“ und im
    Dokument. Englisch und Französisch hat Claude übersetzt; gelesen hat er sie nicht.
71. **Abnahme am iPhone: die neuen Sätze.** Offen. Nach „Intro erneut anzeigen“ jede Einführung einmal durchgehen.
    Zu achten ist darauf, ob an den Schritten, deren Tipp nur zählt, klar bleibt, dass es weitergeht, und ob ein
    Satz in der Karte mehr als zwei Zeilen braucht.
72. **Welche Stellen des Tagesmenüs im Kochatelier soll die Einführung erklären?** Vorgelegt am 02.01.2027 als
    Mehrfachauswahl („Die Stellen des Tagesmenüs“), dazu: wie sie mit „Erzähl, wie war es?“ umgeht und wann sie
    beginnt. Beantwortet am selben Tag: „Die Kacheln: eure Kandidaten“, „„…“ an der Kachel“, „„Zurück zum
    Swipestapel““; zu den weiteren „Filter: andere Liste“ und „Filter: alle Listen“ (nicht gewählt: „Keine
    weiteren“); zu „Erzähl, wie war es?“: „Übung, nichts gespeichert“ (nicht gewählt: „Tipp zählt nur“); zum Beginn:
    „Wenn das Tagesmenü offen ist“ (nicht gewählt: „Sobald der Knopf erscheint“). Daraus entsteht Ablaufplan 15.
73. **Ablaufplan 15 freigeben** (Einführung des Tagesmenüs im Kochatelier: die Kacheln, das Symbol an der Kachel als
    Übung, „Zurück zum Swipestapel“, der Filter). Vorgelegt am 02.01.2027 als Auswahlfrage, dazu: wie weit die
    Einführung in den Filter hineinführt (ein Schritt, bis zu allen Listen, hin und zurück). Beantwortet am selben
    Tag: „Ja, so bauen“ (nicht gewählt: „Erst ändern“); zum Filter: „Ein Schritt, Filter öffnet sich“ (nicht
    gewählt: „Bis zu allen Listen“, „Hin und zurück“).
74. **Pull Request für die Einführung des Tagesmenüs öffnen und mergen?** Vorgelegt am 02.01.2027 als Auswahlfrage,
    mit den Bildern der Schritte. Beantwortet am selben Tag: „Ja, öffnen und mergen“ (nicht gewählt: „Nein, noch
    nicht“). PR #4120.
75. **Abnahme am iPhone: die Einführung des Tagesmenüs.** Offen. Er braucht dafür eine gemeinsame Liste mit
    mindestens einem gemeinsamen Kandidaten und „Intro erneut anzeigen“. Zu achten ist auf das Auswahlfenster des
    iPhones in Schritt 2 (geht es auf, bleibt die Kachel nach der Antwort stehen?) und auf den Filter am Ende.
76. **Schritt 1 des Tagesmenüs: bei mehr als zwei Reihen Kacheln nur die ersten zwei im Rahmen?** Der Plan sagte
    „im Rahmen: die Kacheln“. Vorgelegt am 02.01.2027 als Auswahlfrage, mit dem Bild. Beantwortet am selben Tag:
    „So lassen“ (nicht gewählt: „Immer alle Kacheln“, „Nur die erste Kachel“).
77. **Womit geht es nach dem Tagesmenü weiter?** Vorgelegt am 02.01.2027 als Auswahlfrage, mit dem Hinweis auf das
    Startbudget (noch 0,8 kB). Beantwortet am selben Tag: „Rezept erstellen“ (nicht gewählt: „Listen (Meine Mise en
    Place)“, „App auf den Home-Bildschirm“, „Nichts, ich nehme erst ab“). Als Nächstes bekommt er die Stellen des
    Formulars zur Auswahl.
78. **Die sieben Sätze des Tagesmenüs im neuen Stil (R16): so nach `main`?** Er hatte sie im alten Stil freigegeben,
    bevor PR #4119 in `main` war. Vorgelegt am 02.01.2027 als Auswahlfrage, mit dem Wortlaut und den Bildern.
    Beantwortet am selben Tag: „Ja, so mergen“ (nicht gewählt: „Erst ändern“). `regeln.md`, R16.
79. **„Ziel-Sammlung“ oder „Ziel-Liste“ im Satz an der Kachel des Tagesmenüs?** Das Formular der App sagt
    „Ziel-Liste“, die Sätze sagen seit R16 „Sammlung“. Vorgelegt am 02.01.2027 als Auswahlfrage. Beantwortet am
    selben Tag: „Ziel-Sammlung“ (nicht gewählt: „Ziel-Liste“). `regeln.md`, R16.
80. **Abnahme am iPhone: die Korrektur vom 02.01.2027.** Offen. Zu achten ist auf den Streifen mit Uhrzeit und Akku (dunkel,
    solange eine Einführung läuft, danach wieder wie vorher), auf den Rahmen beim Tipp auf die Einkaufsliste der
    Menüansicht und auf die Knöpfe dort (kein graues Aufblitzen). Ohne Einführung: der Streifen, wenn die Vorschau eines
    Rezepts offen ist (langes Drücken auf eine Kachel des Kochbuchs), und im Dunkelmodus bei jedem Fenster. Die
    Einführungen kommen mit „Intro erneut anzeigen“ wieder.
81. ~~Sechs Sekunden Dunkel in der Übung des Multikochmodus: gleich mit beheben?~~ Beantwortet am 02.01.2027 im
    Auswahl-Dialog: „Gleich mit beheben“ (nicht gewählt: „Als Befund eintragen“, „Nichts tun“). Behoben am selben Tag:
    „Korrektur nach seinen Aufnahmen vom 02.01.2027“.
82. ~~Pull Request für die Korrektur vom 02.01.2027?~~ Beantwortet am 02.01.2027 im Auswahl-Dialog: „Ja, öffnen und
    mergen“ (nicht gewählt: „Nein, noch nicht“): PR #4121.
83. ~~Streifen der Statusleiste auch bei den Fenstern der App abdunkeln?~~ Beantwortet am 02.01.2027 im Auswahl-Dialog:
    „Gleich mit umsetzen“ (nicht gewählt: „Erst am iPhone ansehen“, das war Claudes Empfehlung, und „So lassen“).
    Umgesetzt am selben Tag; hell betrifft es nur die Rezept-Vorschau.
84. **Welche Stellen soll die Einführung des Rezeptformulars erklären?** Vorgelegt am 02.01.2027 als Mehrfachauswahl
    („Die Stellen des Rezeptformulars“), dazu: wann sie beginnt und wie sie den Swipe an einer Zeile zeigt.
    Beantwortet am selben Tag: „Private Liste“, „Webimport und Fotoscan“, „Zeile einer Zutat“, „Speichern und
    Abbrechen“; zu den weiteren „„#“ in einer Zutat“ (nicht gewählt: „Keine weiteren“, „Bilder hinzufügen“,
    „Umformulieren“); zum Beginn: „Nur beim neuen Rezept“ (nicht gewählt: „Bei jedem ersten Öffnen“); zum Swipe:
    „Mit einer Beispielzeile“ (nicht gewählt: „An der leeren Zeile“, „Tipp zählt nur“). Daraus ist Ablaufplan 16
    entstanden.
85. **Ablaufplan 16 freigeben** (Einführung des Rezeptformulars: „Private Liste“, „Webimport“ und „Fotoscan“, die Zeile
    einer Zutat mit Beispiel, „#“, „Speichern“). Vorgelegt am 02.01.2027 als Auswahlfrage, dazu: wie sie „#“ zeigt
    (Beispiel in der Zeile oder Übung mit der echten Suche), ob der Fehler „„Keine (öffentlich)“ bleibt ohne Wirkung“
    mit behoben wird, und ob die Hilfe die Import-Knöpfe beim heutigen Namen nennen soll. Beantwortet am selben Tag:
    „Ja, so bauen“ (nicht gewählt: „Erst ändern“); zum „#“: „Übung mit echter Suche“ (nicht gewählt: „Beispiel in der
    Zeile“); mit behoben werden „„Keine (öffentlich)“ wirkt nicht“ und „Alte Knopfnamen in der Hilfe“ (nicht gewählt:
    „Keins davon“).

## Nebenbefunde

Beim Bau aufgefallen, nicht behoben. Seit dem 31.12.2026 stehen sie im Tech-Check-Dashboard, am Code geprüft und
eingestuft; gepflegt werden sie nur noch dort. Was die Prüfung gegenüber der ersten Beobachtung geändert hat, steht
dabei:

- **P85** Rezept in eine Liste legen (`src/components/RecipeCard.js`): Nach der Wahl einer Liste meldet die App
  nichts, und die Kachel bleibt verschoben stehen. Dazugekommen: Noch einmal wählen nimmt das Rezept ohne
  „Rückgängig“ heraus, und mit der Maus gibt es den Weg nicht. Die Rückfrage aus S40 greift auch hier.
- **DOC9** Die FAQ der App (`public/FAQ.md`) sagt nicht, wie ein Rezept in eine Liste kommt.
- **M30** Der Wisch auf der Kachel hält die Seite nicht fest („Unable to preventDefault inside passive event
  listener“), ein Geschwister von M20.
- **M31** „Zurück“ des Browsers führt aus der App hinaus. Beobachtet war es am geöffneten Menü; es gilt für jede
  Ansicht: Die App legt keinen Eintrag im Verlauf an und hört nirgends auf `popstate`.
- **P86** Favoriten-Knopf der Festtafel: Die Vorgabe für „Menü-Favoriten (aktiv)“ ist leer
  (`src/utils/buttonIconDefaults.js`). Im echten Projekt ist das Symbol eingerichtet (geprüft am 31.12.2026); es
  trifft also nur Testdaten und ein zurückgesetztes Symbol.
- **A24** Suche des Kochbuchs, Meldung „Cannot update a component while rendering a different component“: Die
  Ursache ist gefunden. Die vier Pillen-Handler in `src/components/MobileSearchOverlay.js` rufen die übergeordnete
  Ansicht innerhalb der Zustandsberechnung auf.
- **P87** Portionen in der Rezeptansicht: Ein Wisch, der auf Minus oder Plus beginnt, zählt weiter (6 wurden zu 1),
  und die Knöpfe tragen kein `aria-label`. Die Vermutung von hier, ein echtes Handy breche die Berührung beim
  Scrollen ab, ist gestrichen: Der Knopf endet nur bei `touchend` und `touchcancel`, und Handy-Browser brechen die
  Berührung beim Scrollen soweit bekannt nicht ab. Am Gerät weiter ungeprüft.
- **P88** Die Startdateien lagen am 31.12.2026 nur 1,8 kB unter der Grenze der CI (oben, „Startdateien“).
- **A25** (neu am 01.01.2027, beim Prüfen der Rezeptansicht) Die Einkaufsliste versucht beim Öffnen, Umrechnungen,
  die ihr fehlen, in die Tabelle der Einstellungen zu schreiben, auch für die Rollen Lesen und Kommentieren, die das
  nicht dürfen; der abgewiesene Versuch steht nur in der Konsole. Er hat am 01.01.2027 gewählt: „Als Befund
  eintragen“.
- **M32** (neu am 01.01.2027, beim Prüfen der Korrektur; offen) Das Kochtagebuch und das Fenster „Rezept bewerten“
  wachsen mit ihren Einträgen über den Bildschirm hinaus: Sie haben keine Höhengrenze, ihre Liste rollt nicht, und
  das Fenster lässt sich dort auch nicht scrollen. Gemessen ohne Einführung, je ein bis acht Einträge: Auf 393 × 793
  passen beide bis vier Einträge; mit fünf ragen sie oben und unten hinaus (Kreuz und Knöpfe sind noch zu
  erreichen), ab sechs liegen das Kreuz und der Fuß mit den Knöpfen außerhalb des Bildes. Auf 320 × 568 passt das
  Kochtagebuch bis zwei Kochtage, die Bewertung mit einer; ab vier Einträgen liegen Kreuz und Knöpfe außerhalb.
  Schließen lässt sich das Fenster dann nur über den schmalen Streifen daneben, ein weiterer Eintrag lässt sich auf
  diesem Bildschirm nicht speichern. Claude hatte beide für die ganze App auf 90 % des Bildschirms begrenzt (Commit
  `1f491874`); er hat am 01.01.2027 gewählt: „Nur in der Einführung“. Die Grenze ist zurückgenommen (Commit
  `9bb957ff`) und gilt nur, solange eine Einführung das Fenster zeigt (`src/components/CookDateModal.css`,
  `RatingModal.css`, je unter `[data-einfuehrung-platz]`).

- **P89** (neu am 02.01.2027, beim Prüfen der Übung des Multikochmodus; offen. Er hat am selben Tag gewählt: „Als
  Befund eintragen“, Frage 59) Kochsitzung, Abgleich zwischen Geräten, nur mit dem Schalter „parallel kochen“: Steht am Konto
  die Kochsitzung eines anderen Geräts (ein Rezept am dritten Schritt) und startet dann dieses Gerät die App, steht
  am Konto eine Sekunde später eine leere Sitzung. Dieses Gerät selbst hat das Rezept übernommen; am Konto steht es
  erst wieder, wenn sich hier etwas ändert (das Rezept wird geöffnet). Ein Gerät, das in der Zwischenzeit mitliest,
  bekommt die leere Sitzung. Gesehen an der laufenden App gegen die Emulatoren, ohne jede Einführung, in drei von
  drei Läufen; an echten Geräten nicht geprüft, und er hat den Abgleich mit zwei Geräten am 07.11.2026 als
  erfolgreich getestet gemeldet. Die Ursache ist nicht gefunden. Vermutung: Die erste Antwort des Abos kommt aus dem
  Zwischenspeicher des Geräts, das sich damit für abgeglichen hält und 0,6 s später seinen eigenen leeren Stand
  schreibt (`src/contexts/CookingSessionContext.js`, Abo und Schreiben von `cookingSessions`).

- **M33** (neu am 02.01.2027, beim Prüfen der Einführung der Einkaufsliste; offen. Er hat am selben Tag gewählt:
  „Als Befund eintragen“, Frage 64) Einkaufsliste am
  kleinsten Handy (320 × 568 px), ohne jede Einführung: Ist „Habe ich immer da“ aufgeklappt (sieben Einträge), ist
  von der Liste keine Zeile mehr zu sehen, und abhaken lässt sich nichts, bis der Abschnitt wieder zu ist. Der Fuß
  braucht bei dieser Breite zwei Zeilen, die zweite mit dem Knopf „Bring!“ ist unten abgeschnitten. Bei 375 × 667
  und 393 × 793 px ist es in Ordnung (zweieinhalb Zeilen und mehr, der Fuß in einer Zeile). Ursache am Code
  gelesen: Der Abschnitt gibt nie Höhe ab (`.vorrat-fach`, `flex-shrink: 0`), seine Einträge dürfen bis 30 % der
  Bildschirmhöhe einnehmen (höchstens 204 px), der Fuß bricht um, und das Fenster schneidet ab, was nicht passt
  (`src/components/VorratFach.css`, `ShoppingListModal.css`). Am echten Gerät nicht geprüft.

Nicht eingetragen ist das Kochmodus-Symbol auf hellem Foto: Die App wählt dunkle Symbole, wenn am Foto „hell“
vermerkt ist (`useSymbole` in `src/components/rezeptansicht/Rezeptbilder.js`; die Angabe entsteht beim Hochladen im
Rezeptformular). Im echten Bestand tragen 118 von 120 Fotos die Angabe (Abfrage am 31.12.2026); das Demo-Foto der
Testdaten trug sie nicht, daher die Beobachtung. Offen und nicht gemessen: Fotos ohne die Angabe (2 von 120, dazu 2
Rezepte mit dem alten Bildfeld) und dass sie grob misst (ein Wert für beide oberen Ecken).
