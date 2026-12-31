# Vorhaben: Onboarding-Videos

Tracker nach `CLAUDE.md`. Hier steht, was entschieden, was erledigt und was offen ist.
Zu Beginn jeder Arbeit daran zuerst lesen, nicht auf alte Chats verlassen. Stand: 31.12.2026 (Technik, Skill und
eine Probe stehen; die Liste der Videos ist nicht entschieden).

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
schneidet, `gemini.js` holt Stimme und Fotos, `demoDaten.js` legt die Demo-Daten an, `regelpruefung.js` bricht eine
Aufnahme ab, die eine Regel des Eigentümers verletzt, Drehbücher in `filme/`).
Technik, Aufbau eines Drehbuchs und Fallen: `docs/setup/videos.md`.

## Entschieden

| Thema | Entscheidung |
|---|---|
| Lernender Skill (31.12.2026, Eigentümer) | „Erstelle einen Skill, der für Onboarding Videos genutzt wird und der immer dazu lernt auf Basis meiner Anpassungswünsche“. Umgesetzt als Skill im Repo mit `regeln.md`: Gelernt ist, was dort steht und gemergt ist. |
| Wünsche an die Videos (31.12.2026, Eigentümer) | Sicht der Rolle Edit, Teilen-Knopf als Share-Symbol: `regeln.md`, R1 und R2. |
| Per Skript statt von Hand (31.12.2026, Claude) | Die Videos sind Aufnahmen der laufenden App mit Demo-Daten, gesteuert von einem Drehbuch je Video. Grund: Eine Änderung kostet rund zwei Minuten, und jedes Video lässt sich nach einem Umbau der Oberfläche neu aufnehmen. Vom Eigentümer nicht ausdrücklich bestätigt. |

Alles, was Claude sonst gewählt hat (Format, Stimme, Tempo, Demo-Daten), steht in `regeln.md` unter „Ausgangswerte“.

## Videos

| Name | Zeigt | Stand |
|---|---|---|
| `kochmodus` | Vom Rezept in den Kochmodus: Rezept im Kochbuch wählen, Portionen umstellen, Kochmodus starten, von Schritt zu Schritt wischen, Timer starten | Probe aufgenommen am 31.12.2026 (30 s; Rolle Edit, Share-Symbol, Küche als Startseite). Vom Eigentümer nicht abgenommen. |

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
   mit Rahmen oder nur der Bildschirm), Länge, Sprecher und Sprachen ab.
2. **Welche Videos, in welcher Reihenfolge, bis wann?** Der Vorschlag oben ist nicht entschieden.
3. **Was hat die Rolle Edit im echten Projekt?** Die Schalter (Einstellungen › Benutzer, Rechte der Rolle Edit) sind
   von hier aus nicht lesbar; angenommen ist, was `regeln.md` unter R1 nennt. Ein Bildschirmfoto der Tabelle genügt.
   Dasselbe gilt für die Icons der Knöpfe: Die Videos zeigen die Standard-Symbole der App.
4. **Stimme:** „Kore“ von Gemini ist von Claude gewählt und vom Eigentümer nicht bestätigt. Claude kann sie nicht
   hören, nur den gesprochenen Text prüfen.
5. **Fotos:** Die Rezeptfotos erzeugt eine KI, sie liegen nur im Cache der Sitzung. Für eine Reihe mit einheitlichem
   Aussehen müssten sie ins Repo (rund 1 MB) oder durch echte Fotos ersetzt werden.
6. **Sprachen:** nur Deutsch, oder auch Englisch und Französisch (die App kann alle drei)?

## Nebenbefunde

Beim Bau aufgefallen, nicht behoben, nicht im Tech-Check eingetragen:

- Portionen in der Rezeptansicht (`src/components/rezeptansicht/Portionswahl.js`): Ein Wisch, der auf dem Minus-
  oder Plus-Knopf beginnt, zählte in der Aufnahme weiter, solange der Finger auflag (6 Portionen wurden zu 1). Nur im
  gesteuerten Browser beobachtet; ein echtes Handy bricht die Berührung beim Scrollen vermutlich ab. Ungeprüft.
- Dieselben Knöpfe tragen als Namen nur „-“ und „+“, kein `aria-label`.
