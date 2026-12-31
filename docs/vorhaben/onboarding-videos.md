# Vorhaben: Onboarding-Videos

Tracker nach `CLAUDE.md`. Hier steht, was entschieden, was erledigt und was offen ist.
Zu Beginn jeder Arbeit daran zuerst lesen, nicht auf alte Chats verlassen. Stand: 31.12.2026 (Technik, Skill und
eine Probe stehen, der Skill ist an drei erfundenen Wünschen erprobt, die Videos sind ohne Ton und zeigen die echten
Icons; die Liste der Videos ist nicht entschieden).

**Ziel:** Kurze Videos, die Mitgliedern die App erklären, je eine Funktion. Sie entstehen per Skript aus der
laufenden App und lassen sich nach jeder Änderung der Oberfläche mit einem Befehl neu aufnehmen.

**Fertig, wenn:** offen. Hängt an der Liste der Videos und daran, wo sie erscheinen (offene Fragen 1 und 2).

**Grenzen:** Aufgenommen wird die App im Browser gegen die Emulatoren, kein iPhone: keine Systemdialoge
(Teilen-Menü, „Zum Home-Bildschirm“, Kurzbefehle). Veröffentlichen und Einbauen in die App gehören nicht dazu; das
wäre eine eigene Aufgabe.

**Arbeitsweise:** Skill `.claude/skills/onboarding-videos/`. Er beschreibt den Ablauf, die Selbstprüfung vor der
Abgabe und wie aus jedem Anpassungswunsch des Eigentümers eine Regel wird. Die Regeln für alle Videos stehen dort in
`regeln.md` und nur dort; dieser Tracker wiederholt sie nicht.

**Code:** `scripts/videos/` (`run.sh` startet alles, `dreh.js` führt Regie, `aufnahme.js` nimmt auf, `schnitt.js`
schneidet, `gemini.js` holt die Fotos, `demoDaten.js` legt die Demo-Daten samt den echten Icons an,
`regelpruefung.js` bricht eine Aufnahme ab, die eine Regel des Eigentümers verletzt, Drehbücher in `filme/`).
Die Icons und Logos lädt `scripts/ladeIcons.js`.
Technik, Aufbau eines Drehbuchs und Fallen: `docs/setup/videos.md`.

## Entschieden

| Thema | Entscheidung |
|---|---|
| Lernender Skill (31.12.2026, Eigentümer) | „Erstelle einen Skill, der für Onboarding Videos genutzt wird und der immer dazu lernt auf Basis meiner Anpassungswünsche“. Umgesetzt als Skill im Repo mit `regeln.md`: Gelernt ist, was dort steht und gemergt ist. |
| Wünsche an die Videos (31.12.2026, Eigentümer) | Sicht der Rolle Edit, Teilen-Knopf als Share-Symbol: `regeln.md`, R1 und R2. |
| Kein Ton, echte Icons und Logos (31.12.2026, Eigentümer in einer anderen Sitzung; `AGENTS.md`, PR #4095) | Die Regeln kamen nach `main`, während hier noch mit Sprecherstimme und einem gezeichneten Teilen-Symbol aufgenommen wurde. Umgesetzt am selben Tag: Stimme samt Code entfernt, Takt nach der Lesezeit der Texte, der Lauf lädt den Bestand des echten Projekts und legt ihn in die Emulatoren. Sein Wortlaut, wie die andere Sitzung ihn übermittelt hat, und die Deutung stehen in `regeln.md`. |
| Skill erprobt (31.12.2026, Claude) | Drei frische Agenten bekamen je einen erfundenen Wunsch (Tempo und Fingerpunkt; fehlende Szene und verdeckter Inhalt; Umkehr von R2). Alle trugen Wortlaut und Deutung getrennt ein, änderten die Regel an Ort und Stelle, versteckten nichts und sagten, was sie nicht prüfen konnten. Alle brauchten aber 33 bis 50 Minuten und bauten mehr als verlangt. Daraufhin ergänzt: im Skill die Tabelle „Wo was liegt“, „Klein halten“ und der Fall ohne Aufnahme; in den Skripten `finger.png`, die Zeiten je Szene, `--nur-schnitt` und die Prüfung eines Knopfs ohne Text. Die erfundenen Wünsche selbst sind verworfen und stehen nirgends. Nach der Ergänzung nicht erneut erprobt. |
| Per Skript statt von Hand (31.12.2026, Claude) | Die Videos sind Aufnahmen der laufenden App mit Demo-Daten, gesteuert von einem Drehbuch je Video. Grund: Eine Änderung kostet rund zwei Minuten, und jedes Video lässt sich nach einem Umbau der Oberfläche neu aufnehmen. Vom Eigentümer nicht ausdrücklich bestätigt. |

Alles, was Claude sonst gewählt hat (Format, Texte, Tempo, Demo-Daten), steht in `regeln.md` unter „Ausgangswerte“.

## Videos

| Name | Zeigt | Stand |
|---|---|---|
| `kochmodus` | Vom Rezept in den Kochmodus: Rezept im Kochbuch wählen, Portionen umstellen, Kochmodus starten, von Schritt zu Schritt wischen, Timer starten | Probe aufgenommen am 31.12.2026, Fassung 5: 35 s, ohne Ton, echte Icons und Logo, Rolle Edit, Share-Symbol, Küche als Startseite, erste Einblendung ab dem ersten Bild. Vom Eigentümer nicht abgenommen (er kennt die Fassungen 2 und 3, beide noch mit Stimme und Ersatz-Icons). |

### Vorschlag für die Reihe

Von Claude, nicht entschieden. Grundlage sind die Kapitel der FAQ (`public/FAQ.md`). „Läuft lokal“ heißt: Die
Sichtprüfung (`scripts/screenshots/capture.js`) erreicht die Bildschirme schon auf den Emulatoren; ein Drehbuch dafür
gibt es noch nicht.

Zuerst, weil sie den Weg eines neuen Mitglieds abdecken:

| Video | Läuft lokal | Anmerkung |
|---|---|---|
| Die Küche, deine Startseite | ja | Karussells, „mehr“ |
| Kochbuch: suchen, sortieren, filtern | ja | |
| Kochatelier: mit einem Wisch entscheiden | ja | Kern der App; Stapel, Kandidaten, Tagesmenü |
| Vom Rezept in den Kochmodus | ja | Probe liegt vor |
| Einkaufsliste | ja | aus Rezept oder Menü, „Habe ich immer da“; die Übergabe an Bring! endet am Systemdialog |
| Rezept erstellen und Website importieren | teils | Der Import ruft eine KI in der Cloud; lokal nur mit vorbereiteter Antwort |
| Festtafel: ein Menü zusammenstellen | ja | |
| Heute gekocht und bewerten | ja | Kochtagebuch |

Danach: Favoriten und Listen, eigene Version, Rezepte und Menüs teilen (bis zum Link), Nährwerte, Weinbegleitung,
Ablauf eines Menüs, Chefkoch. Nur wenn die Rolle Edit sie im echten Projekt hat (offene Frage 3): Mein Netzwerk,
Events, Für dich entdeckt. Hier nicht aufnehmbar: Kurzbefehl einrichten, App auf den Home-Bildschirm legen.

## Offene Fragen an den Eigentümer

1. **Wofür und wo?** In der App, als Link für neue Mitglieder, für soziale Medien? Davon hängen Format (Hochformat
   mit Rahmen oder nur der Bildschirm), Länge und Sprachen ab.
2. **Welche Videos, in welcher Reihenfolge, bis wann?** Der Vorschlag oben ist nicht entschieden.
3. **Was hat die Rolle Edit im echten Projekt?** Die Schalter (Einstellungen › Benutzer, Rechte der Rolle Edit) sind
   von hier aus nicht lesbar; angenommen ist, was `regeln.md` unter R1 nennt. Ein Bildschirmfoto der Tabelle genügt.
   (Die Icons sind seit dem 31.12.2026 die echten, die Frage danach ist erledigt.)
4. **Fotos:** Die Rezeptfotos erzeugt eine KI, sie liegen nur im Cache der Sitzung. Für eine Reihe mit einheitlichem
   Aussehen müssten sie ins Repo (rund 1 MB) oder durch echte Fotos ersetzt werden.
5. **Sprachen:** nur Deutsch, oder auch Englisch und Französisch (die App kann alle drei)?
6. **Stil am ersten Video abnehmen:** Tempo (ein Text steht bis zu 2 s still, bevor der Finger aufsetzt; das Video
   wurde dadurch 35 statt 30 s lang), Texte, Fingerpunkt, Rahmen. Was er dazu sagt, wird Regel für die Reihe.
   Dabei zwei Deutungen bestätigen lassen (`regeln.md`, „Regeln aus AGENTS.md“): Stehen die Beschreibungen richtig
   über dem Handy, oder sollen sie auf dem Bildschirm der App liegen? Reicht das Logo in der Kopfzeile der App, oder
   soll es auch auf die Bühne?

## Nebenbefunde

Beim Bau aufgefallen, nicht behoben, nicht im Tech-Check eingetragen:

- Portionen in der Rezeptansicht (`src/components/rezeptansicht/Portionswahl.js`): Ein Wisch, der auf dem Minus-
  oder Plus-Knopf beginnt, zählte in der Aufnahme weiter, solange der Finger auflag (6 Portionen wurden zu 1). Nur im
  gesteuerten Browser beobachtet; ein echtes Handy bricht die Berührung beim Scrollen vermutlich ab. Ungeprüft.
- Dieselben Knöpfe tragen als Namen nur „-“ und „+“, kein `aria-label`.
- Rezeptansicht: Das Kochmodus-Symbol und das Kreuz liegen weiß und ohne Fläche oder Schatten dahinter oben auf dem
  Foto (`.overlay-cooking-mode-icon-img` in `src/components/RecipeDetail.css`). Auf einem Foto mit hellem oberem Rand
  war das Symbol in der Aufnahme kaum zu erkennen; das dürfte echte Rezeptfotos genauso treffen. Für das Video ist
  das Demo-Foto getauscht, die App ist unverändert.
