# Vorhaben: Onboarding-Videos

Tracker nach `CLAUDE.md`. Hier steht, was entschieden, was erledigt und was offen ist.
Zu Beginn jeder Arbeit daran zuerst lesen, nicht auf alte Chats verlassen. Stand: 31.12.2026 (Technik und Skill
stehen, der Skill ist an drei erfundenen Wünschen erprobt, die Videos sind ohne Ton und zeigen die echten Icons.
Seit der Regel „ein Video je Seite“ gibt es zwei Videos, Kochbuch und Kochmodus, beide nicht abgenommen; welche
Seiten sonst ein Video bekommen und mit welchen Punkten, ist nicht entschieden. Wie der erklärte Bereich
hervorgehoben wird, ist offen: Drei Vorschläge liegen als Entwurf beim Eigentümer, offene Frage 8).

**Ziel:** Kurze Videos, die Mitgliedern die App erklären, je eine Seite der App (`regeln.md`, R3). Sie entstehen
per Skript aus der laufenden App und lassen sich nach jeder Änderung der Oberfläche mit einem Befehl neu aufnehmen.

**Fertig, wenn:** offen. Hängt an der Liste der Videos und daran, wo sie erscheinen (offene Fragen 1 und 2).

**Grenzen:** Aufgenommen wird die App im Browser gegen die Emulatoren, kein iPhone: keine Systemdialoge
(Teilen-Menü, „Zum Home-Bildschirm“, Kurzbefehle). Veröffentlichen und Einbauen in die App gehören nicht dazu; das
wäre eine eigene Aufgabe.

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
| Erklärten Bereich hervorheben (31.12.2026, Eigentümer) | Er will den Bereich, den eine Szene erklärt, „besser hervorgehoben“ sehen und hat dafür drei Vorschläge verlangt: `regeln.md`, R4. Dass hervorgehoben wird, ist damit gesetzt; wie, entscheidet er an den Vorschlägen (offene Frage 8). Bis dahin bleiben die Videos, wie sie sind. |
| Kein Ton, echte Icons und Logos (31.12.2026, Eigentümer in einer anderen Sitzung; `AGENTS.md`, PR #4095) | Die Regeln kamen nach `main`, während hier noch mit Sprecherstimme und einem gezeichneten Teilen-Symbol aufgenommen wurde. Umgesetzt am selben Tag: Stimme samt Code entfernt, Takt nach der Lesezeit der Texte, der Lauf lädt den Bestand des echten Projekts und legt ihn in die Emulatoren. Sein Wortlaut, wie die andere Sitzung ihn übermittelt hat, und die Deutung stehen in `regeln.md`. |
| Skill erprobt (31.12.2026, Claude) | Drei frische Agenten bekamen je einen erfundenen Wunsch (Tempo und Fingerpunkt; fehlende Szene und verdeckter Inhalt; Umkehr von R2). Alle trugen Wortlaut und Deutung getrennt ein, änderten die Regel an Ort und Stelle, versteckten nichts und sagten, was sie nicht prüfen konnten. Alle brauchten aber 33 bis 50 Minuten und bauten mehr als verlangt. Daraufhin ergänzt: im Skill die Tabelle „Wo was liegt“, „Klein halten“ und der Fall ohne Aufnahme; in den Skripten `finger.png`, die Zeiten je Szene, `--nur-schnitt` und die Prüfung eines Knopfs ohne Text. Die erfundenen Wünsche selbst sind verworfen und stehen nirgends. Nach der Ergänzung nicht erneut erprobt. |
| Per Skript statt von Hand (31.12.2026, Claude) | Die Videos sind Aufnahmen der laufenden App mit Demo-Daten, gesteuert von einem Drehbuch je Video. Grund: Eine Änderung kostet rund zwei Minuten, und jedes Video lässt sich nach einem Umbau der Oberfläche neu aufnehmen. Vom Eigentümer nicht ausdrücklich bestätigt. |

Alles, was Claude sonst gewählt hat (Format, Texte, Tempo, Demo-Daten), steht in `regeln.md` unter „Ausgangswerte“.

## Videos

| Name | Zeigt | Stand |
|---|---|---|
| `kochbuch` | Die Rezeptübersicht mit den vier Punkten des Eigentümers: sortieren im Karussell („Nach Bewertung“), eine Kachel nach rechts wischen (Symbol für die eigenen Listen), Lupe mit Suche und Filtern („Hauptspeisen“), neues Rezept (das Formular als Schlussbild) | Fassung 1 vom 31.12.2026: 24 s, vier Szenen. Beim Eigentümer, nicht abgenommen. Das Hinzufügen zur Liste selbst zeigt es nicht (offene Frage 7). Neu aufnehmen, sobald die Hervorhebung gewählt ist (R4). |
| `kochmodus` | Der Kochmodus: von Schritt zu Schritt wischen, Timer starten, über die Lasche beenden (die Rezeptansicht als Schlussbild) | Fassung 6 vom 31.12.2026: 17 s, drei Szenen, nach R3 neu gebaut; die Punkte sind ein Vorschlag von Claude. Beim Eigentümer, nicht abgenommen. Überholt ist Fassung 5 (35 s, „Vom Rezept in den Kochmodus“, über vier Seiten); Portionen und der Start des Kochmodus gehören jetzt zur Rezeptansicht. Neu aufnehmen, sobald die Hervorhebung gewählt ist (R4). |

### Vorschlag für die Reihe

Von Claude, nicht entschieden. Seit R3 ist die Reihe eine Liste von Seiten, und zu jeder Seite gehören drei bis
vier Punkte. Die Punkte stammen aus den Kapiteln der FAQ (`public/FAQ.md`) und sind außer bei Kochbuch und Kochmodus
nicht am Bild geprüft. „Läuft lokal“ heißt: Die Sichtprüfung (`scripts/screenshots/capture.js`) erreicht die Seite
schon auf den Emulatoren.

Zuerst, weil sie den Weg eines neuen Mitglieds abdecken:

| Seite | Punkte | Läuft lokal | Stand |
|---|---|---|---|
| Küche (Startseite) | Karussells, „mehr“ öffnet die ganze Liste, untere Leiste | ja | offen |
| Kochbuch | sortieren, Wisch zur Liste, Suche und Filter, neues Rezept (vom Eigentümer genannt) | ja | aufgenommen |
| Rezeptansicht | Portionen umrechnen, Knopfzeile unter dem Foto (Favorit, Einkaufsliste, Teilen), Kochmodus starten | ja | offen; die Handgriffe stammen aus der überholten Probe |
| Kochmodus | Schritte wischen, Timer, beenden | ja | aufgenommen |
| Rezept erstellen | Website importieren und Scannen als Einstieg, Zutaten und Schritte eintragen, speichern | teils | offen; Import und Scan rufen eine KI in der Cloud, lokal nur mit vorbereiteter Antwort |
| Kochatelier | Stapel wischen, Kandidaten, Tagesmenü | ja | offen |
| Einkaufsliste | abhaken, „Habe ich immer da“ | ja | offen; die Übergabe an Bring! endet am Systemdialog |
| Festtafel | ein Menü zusammenstellen | ja | offen |

Danach: Chefkoch mit den Listen, Kochtagebuch („Heute gekocht“), eigene Version, Nährwerte, Weinbegleitung, Ablauf
eines Menüs. Nur wenn die Rolle Edit sie im echten Projekt hat (offene Frage 3): Mein Netzwerk, Events, Für dich
entdeckt. Hier nicht aufnehmbar: Kurzbefehl einrichten, App auf den Home-Bildschirm legen.

## Offene Fragen an den Eigentümer

1. **Wofür und wo?** In der App, als Link für neue Mitglieder, für soziale Medien? Davon hängen Format (Hochformat
   mit Rahmen oder nur der Bildschirm), Länge und Sprachen ab. Sein Satz „Bei Klick auf Kochbuch soll nur die
   Rezepteübersicht erklärt werden“ (31.12.2026) lässt sich auch so lesen, dass die Videos in der App erscheinen,
   als Hilfe zu der Seite, die man gerade öffnet. Nachgefragt, nicht beantwortet. Wenn ja, ist der Einbau in die
   App eine eigene Aufgabe (Grenzen oben).
2. **Welche Seiten, mit welchen Punkten, in welcher Reihenfolge, bis wann?** Der Vorschlag oben ist nicht
   entschieden. Dazu: „Erstellen eines neuen Rezepts“ ist in `kochbuch` der Einstieg (Knopf unten rechts, das
   Formular als Schlussbild). Ob er damit zufrieden ist oder das Formular in diesem Video sehen will, ist offen;
   nach R3 wäre es ein eigenes Video.
3. **Was hat die Rolle Edit im echten Projekt?** Die Schalter (Einstellungen › Benutzer, Rechte der Rolle Edit) sind
   von hier aus nicht lesbar; angenommen ist, was `regeln.md` unter R1 nennt. Ein Bildschirmfoto der Tabelle genügt.
   (Die Icons sind seit dem 31.12.2026 die echten, die Frage danach ist erledigt.)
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
   (Nebenbefunde). Reicht ihm das, oder soll die App dort eine eigene Auswahl samt Rückmeldung bekommen? Das wäre
   eine Änderung an der App, kein Wunsch ans Video; danach ließe sich das Hinzufügen zeigen.
8. **Hervorhebung wählen (R4):** Drei Vorschläge als Entwurf vom 31.12.2026, auf echten Bildern aus `kochbuch`, je
   an einem kleinen Ziel (Such-Knopf) und einem breiten (Sortierleiste), daneben der heutige Stand:
   https://claude.ai/artifact/XnVCEsb4mqafSv7xsd2p31 (privat beim Eigentümer). Es sind Standbilder; in den Videos
   ist noch nichts davon.
   - 1 · Rahmen: eine dünne Linie mit weichem Schein um das Ziel. Verdeckt nichts, passt auf kleine wie breite Ziele.
   - 2 · Rahmen mit Vergrößerung: dazu ein vergrößerter Ausschnitt des Ziels. Macht ein kleines Symbol erkennbar,
     verdeckt aber ein Stück der Seite und bringt bei breiten Zielen wenig.
   - 3 · Rest abgedunkelt und unscharf, mit Rahmen: nur das Ziel bleibt hell und scharf. Lenkt am stärksten, nimmt
     der Seite aber für die Dauer der Hervorhebung die Lesbarkeit. Den Rahmen um das Ziel trägt 3 seit dem
     31.12.2026 auf Wunsch des Eigentümers („Baue in die Blurred Variante den Rahmen aus Variante B ein“); die
     Vergrößerung aus 2 lässt sich im Entwurf dazuschalten (Regler „lupe“, Vorgabe aus).

   Empfehlung von Claude: 1. Gegen 3 spricht außer der Unruhe (die Seite würde in `kochbuch` viermal dunkel und
   wieder hell), dass die App selbst den Grund hinter jedem Dialog und Blatt weichzeichnet
   (`src/components/DialogGrund.css`, Entscheidung vom 28.12.2026; in `kochbuch` zu sehen, sobald die Suche
   aufgeht): „Rest unscharf“ heißt in der App „hier ist ein Fenster offen“, der Zuschauer könnte Video und App nicht
   auseinanderhalten. 2 lohnt erst, wenn sich ein Symbol in einem fertigen Video als zu klein erweist. Nach seiner
   Wahl: einbauen, `kochbuch` und `kochmodus` neu aufnehmen, die Zeile „Prüfen“ von R4 festlegen.

   Stand nach seinem zweiten Wunsch (31.12.2026): Er lässt 3 mit Rahmen ausarbeiten; dass es damit gewählt ist,
   hat er nicht gesagt. Der Rahmen macht das Ziel selbst als Zutat des Videos erkennbar, der unscharfe Grund bleibt
   das Zeichen der App für ein offenes Fenster. Ein Mittelweg ohne diesen Einwand: abdunkeln ohne Unschärfe (im
   Entwurf der Regler „unscharf“ auf 0).

## Nebenbefunde

Beim Bau aufgefallen, nicht behoben, nicht im Tech-Check eingetragen:

- Rezeptkachel im Kochbuch (`src/components/RecipeCard.js`, `legeInListe` in `src/app/useRezeptAktionen.js`): Nach
  der Wahl einer Liste meldet die App nichts, und die Kachel bleibt verschoben stehen. Ob das Rezept in der Liste
  liegt, sieht man erst am Haken, wenn man die Auswahl noch einmal öffnet. Am Code gelesen (31.12.2026), am Bild
  nicht geprüft: Im gesteuerten Browser ist die Auswahl kein Fenster des Handys.
- Die FAQ der App (`public/FAQ.md`) sagt nicht, wie ein Rezept in eine Liste kommt: Unter „Listen“ steht, wo die
  Listen liegen und wie man Mitglieder einlädt. Der Wisch auf der Kachel kommt nicht vor.
- Dieselbe Kachel: Beim Wischen meldete der Browser „Unable to preventDefault inside passive event listener“. Der
  Aufruf, mit dem die Kachel die Seite beim Wischen festhalten will (`handleTouchMove`), bleibt also ohne Wirkung.
  Ob die Seite auf einem Handy deshalb mitscrollt, ist nicht geprüft; die Löschzeilen halten sie über
  `useSwipeToDelete` fest.
- Suche des Kochbuchs: Beim Antippen eines Filters meldete React „Cannot update a component while rendering a
  different component“. Die Ursache ist nicht gesucht; im Bild war nichts davon zu sehen.
- Portionen in der Rezeptansicht (`src/components/rezeptansicht/Portionswahl.js`): Ein Wisch, der auf dem Minus-
  oder Plus-Knopf beginnt, zählte in der Aufnahme weiter, solange der Finger auflag (6 Portionen wurden zu 1). Nur im
  gesteuerten Browser beobachtet; ein echtes Handy bricht die Berührung beim Scrollen vermutlich ab. Ungeprüft.
- Dieselben Knöpfe tragen als Namen nur „-“ und „+“, kein `aria-label`.
- Rezeptansicht: Das Kochmodus-Symbol und das Kreuz liegen weiß und ohne Fläche oder Schatten dahinter oben auf dem
  Foto (`.overlay-cooking-mode-icon-img` in `src/components/RecipeDetail.css`). Auf einem Foto mit hellem oberem Rand
  war das Symbol in der Aufnahme kaum zu erkennen; das dürfte echte Rezeptfotos genauso treffen. Für das Video ist
  das Demo-Foto getauscht, die App ist unverändert.
