# Vorhaben: Parallel kochen (mehrere Rezepte im Hintergrund, Mobile)

Tracker nach `CLAUDE.md`. Hier steht, was entschieden, was erledigt und was offen ist.
Zu Beginn jeder Arbeit daran zuerst lesen, nicht auf alte Chats verlassen. Stand: 15.12.2026 (Fix außerhalb des PR-Plans: eigener Scrollbalken der Schrittkarte am rechten Kartenrand, hell wie dunkel sichtbar, siehe „Lange Schritte (PR 24)“; PR #3839 gemergt, Merge 3ecdc08). Davor 14.12.2026 (Fix außerhalb des PR-Plans: Bei langem Schritt scrollt nur der Text, Zähler und Timer-Balken bleiben stehen; PR #3834 gemergt, Merge c8ef7f7). Davor 23.11.2026 (26: Timer anderer Schritte auch ohne Flag, Tech-Check P9, PR #3777 offen). Davor 14.11.2026 (Feinschliff Tablet: PR 22 mit den Punkten 1, 4 und 5 gemergt, v2.64.0; PR 23 Titelzeile und Timer-Chips (Punkte 2 und 3) gemergt, v2.65.0; PR 24 Schriftstufen (Punkt 6) gemergt, v2.66.0; PR 25 ein Rezept quer und Sheet (Punkte 7 und 8) gemergt, v2.73.0; damit alle acht Punkte live, offen bleibt der Test am Gerät; Auftrag „gehe alle weiteren PRs an“; PR 1 bis 25 gemergt; Tests am Gerät laut Rückmeldung vom 07.11.2026 erfolgreich, siehe „Offen“).

**Ziel:** Wer mehrere Gerichte gleichzeitig kocht (Beispiel im Entwurf: Rouladen, Rotkohl, Klöße), hält im
Kochmodus auf dem Handy mehrere Rezepte offen. Rezepte im Hintergrund laufen weiter, samt Timer, und sind mit
einem Tipp wieder vorn.

**Designentwürfe:** https://claude.ai/artifact/8wmH6AYfgzmnd68G6MB8AS (Leinwand „Rezepte im Hintergrund“:
V1–V3 Verschieben, H1–H3 Hervorholen). Gewählt: V3 und H1. Querformat:
https://claude.ai/artifact/RCFKcbQusTJ5XK1HNQrxb7 (Leinwand „Multikochmodus Querformat“: Q1 Leiste in der
Zutatenspalte, Q2 Rezept-Schiene, Q3 Fokus plus Übersicht „Am Herd“). Gewählt: Q2. iPad: https://claude.ai/artifact/BUW6R4mVkVbRZGYXfq8xwf (Leinwand
„Multikochmodus iPad“: I1 Schiene mit Namen, I2 zwei Rezepte nebeneinander, I3 Reiter oben, I4 Karussell links).
Gewählt: I4 für das Querformat. iPad hochkant: https://claude.ai/artifact/X7AEiA9BiMvJX7KUSChSGE (Leinwand
„Multikochmodus Tablet hochkant“: T1 Karussell links wie quer, T2 Karten oben, T3 Leiste unten wie iPhone, je mit vier und
sechs Rezepten). Gewählt: T1. Feinschliff Tablet: https://claude.ai/artifact/P5ksq55oUYVupSYVE4u88E (Leinwand
„Multikochmodus Tablet – Feinschliff“, 13.11.2026: heute quer mit Befunden, Feinschliff quer und hochkant, ein Rezept quer,
Sheet zentriert, Bausteine; Punkte 1 bis 8 unter „Offen“). Gewählt: Punkte 1, 4 und 5 (Auftrag „PR 22 bitte, mit 1, 4 und 5“,
14.11.2026), danach alle übrigen (Auftrag „Merge und deploye dann direkt und gehe alle weiteren PRs an“, 14.11.2026). Keine Mockups im Repo.

## Entschieden

| Thema | Entscheidung |
|---|---|
| Verschieben | V3 „Rezept dazunehmen“ (31.10.2026): „+ Rezept“ in der Titelzeile des Kochmodus (seit den Nacharbeiten nach dem Test am Gerät ein Icon-Knopf ohne Text, siehe unten) öffnet ein Bottom-Sheet „Was kochst du dazu?“ mit Suche und Vorschlägen. Das gewählte Rezept kommt im Kochmodus nach vorn, das bisherige parkt von selbst. Snackbar „<Rezept> läuft im Hintergrund weiter“ mit „Zurück“. |
| Hervorholen | H1 „Rezept-Leiste unten“ (31.10.2026): ein Chip je geparktem Rezept (Bild, Name, laufender Timer, sonst Schritt „4 / 5“), sortiert nach dem nächsten fälligen Timer, bald fällige hervorgehoben. Tippen tauscht mit dem Rezept vorn. Im Kochmodus unter dem Zutaten-Sheet (bis PR 4 wurde das Sheet um die Leistenhöhe kürzer, nach den Nacharbeiten gibt das Schritt-Karussell sie ab, siehe unten), außerhalb des Kochmodus direkt unter dem Header (seit PR 8; zuvor über der Bottom-Navigation, Entwurf V1, Bild 2). |
| Titelzeile | Der Kochmodus im Hochformat bekommt eine Zeile mit dem Rezeptnamen. Heute fehlt sie; mit mehreren Rezepten wäre sonst unklar, welches vorn ist. |
| Umfang | Handy im Hochformat, seit 01.11.2026 (PR 9) auch im Querformat, seit PR 10 das iPad im Querformat (Entwurf I4), seit PR 18 (02.11.2026) das iPad hochkant (Entwurf T1). Der Desktop bleibt, wie er ist. |
| Obergrenze | Sechs Rezepte je Sitzung (`MAX_SESSION_RECIPES`). Bei sechs Rezepten zeigt das Sheet einen Hinweis statt der Liste. Ursprünglich vier (31.10.2026: Vorschlag mit dem Auftrag „PR 2 bitte“ übernommen, nicht ausdrücklich bestätigt); am 31.10.2026 auf ausdrücklichen Wunsch auf sechs erhöht. Die Bild-Stufe der Leiste (ab 4 Chips, 52-px-Kreise) bricht jetzt bei Platzmangel in eine zweite Zeile um (`flex-wrap`); am Gerät nicht geprüft. |
| Kochmodus beenden | Nimmt nur das Rezept vorn aus der Sitzung. Gibt es weitere, rückt das nächste fällige nach: abgelaufener Timer zuerst, dann der früheste laufende, sonst das zuletzt dazugenommene. Das letzte Rezept endet wie bisher (31.10.2026, übernommen wie die Obergrenze). |
| Flag | `parallelKochen` in `src/utils/userManagement.js` und in der Benutzerverwaltung, für alle Rollen aus (31.10.2026). Bleibt auch für Admins aus; freigeschaltet wird über Benutzerverwaltung → Rollenrechte, danach die App neu laden (Entscheidung 31.10.2026). |
| Wischen in der Leiste | Tippen holt ein Rezept nach vorn, Linksswipe nimmt es aus der Sitzung (mit „Rückgängig“). Kein Blättern per Wischen (31.10.2026, bestätigt). |
| Bald fällig | Ab fünf Minuten Restzeit wird der Chip orange, ein abgelaufener Timer zeigt „Fertig“, ebenfalls orange (31.10.2026: Vorschlag umgesetzt, nicht ausdrücklich bestätigt). |
| Leiste außerhalb des Kochmodus | Direkt unter dem Header der Hauptansicht (31.10.2026, nach dem Test am Gerät, PR 8), im Fluss: die Seite darunter rückt nach unten, scrollt aber mit dem Inhalt weg. Vorher (PR 3 bis 7) über der Bottom-Navigation (volle Leiste bzw. Pille), mit `--cooking-dock-space` als Platzhalter für Listen und Knöpfe; beides entfällt. Sichtbar bleibt sie dort, wo die Bottom-Navigation sichtbar ist; im Rezeptdetail ohne Kochmodus und in der Festtafel-Detailansicht gibt es sie weiter nicht. |
| Automatisch parken | Wer ein Rezept mit laufendem Timer verlässt (schließen, zurück, anderes Rezept), parkt es in der Sitzung, mit Snackbar „… läuft im Hintergrund“ und „Zurück“. Nicht, wenn man es vorher ausdrücklich herausgenommen hat (Kochmodus beenden, aus der Leiste gewischt) (31.10.2026, bestätigt). |
| Neustart | Die Sitzung übersteht einen Neustart der App: je Nutzer in `localStorage` (Rezept-IDs mit Schritt und Portionen, Timer mit Endzeitpunkt). Abgelaufene Timer melden sich beim Start. Bestätigt am 31.10.2026; meine Annahmen dabei: höchstens 12 Stunden alt, nur mit dem Flag. |
| „Fertig“ antippen | Öffnet das Rezept an dem Schritt mit dem abgelaufenen Timer statt am zuletzt offenen (31.10.2026). |
| Zuletzt gekocht | Erst nicht im Sheet (31.10.2026), weil `getAllCookDatesForUser` alle Kochdaten ohne `limit` liest (Tech-Check K3). Mit PR 5 eigene Abfrage `getRecentlyCookedRecipeIds` (`where` userId, `orderBy` date absteigend, `limit` 20) und Index in `firestore.indexes.json`. Das Sheet zeigt höchstens fünf, ohne das Rezept vorn, die Rezepte der Sitzung und was schon als Festtafel- oder verknüpfter Vorschlag dasteht. |
| Leiste ab 3 / 4 Rezepten | Container vollständig transparent, ohne Rahmen und Schatten (31.10.2026, nach dem Test am Gerät). Ab 3 Rezepten in der Leiste nur noch „x / y“ (kein Titel, kein „Schritt“; Timer und „Fertig“ bleiben sichtbar), ab 4 nur noch der Bild-Kreis (urgent bleibt orange). Meine Annahme: Timer-Anzeige bei 3 bleibt, weil sie wichtiger ist als der Schritt. Im Kochmodus erreicht die Leiste höchstens 3 Chips (das vordere Rezept zählt nicht), die Bild-Stufe also nur außerhalb. |
| Farben der Leiste | Im App-Hintergrund statt Braun, in Light und Dark (31.10.2026, nach dem Test am Gerät): Leiste `--color-bg`, Chips ohne eigene Fläche und ohne Rahmen, nur Bild und Text auf dem App-Hintergrund (31.10.2026, nach dem Test am Gerät; vorher Karten mit `--color-surface-card` und Rand, kurz `--color-surface`, was falsch verstanden war); nur „bald fällig“ behält die orange Fläche, Text `--color-text-strong` bzw. `--color-text-muted`; bald fällig bleibt orange (`--color-accent`). Die braunen Leisten-Tokens sind entfernt. |
| Höhen im Kochmodus mit Leiste | Die Leiste geht vom Schritt-Karussell ab, nicht von den Zutaten (31.10.2026, nach dem Test am Gerät): Das Zutaten-Sheet behält dieselbe Listenhöhe wie ohne Leiste, das Karussell wird um die Leistenhöhe kürzer, die Schrift der Schrittkarten dafür kleiner (`clamp(1.25rem, 3.1dvh, 1.6rem)` statt `clamp(1.4rem, 3.6dvh, 1.9rem)`). Gilt nur, solange die Leiste sichtbar ist. Meine Annahme: die ganze Leistenhöhe vom Karussell, nicht nur ein Teil. |
| Knopf „Rezept dazunehmen“ | Ohne Text, mit eigenem einrichtbarem Icon (31.10.2026): Button-Icon `cookingAddRecipe` mit Dunkelmodus-Variante (Verwaltung: Button-Icons, Gruppe Kochmodus, „Kochmodus: Rezept dazunehmen“). Standard-Symbol: dampfender Topf mit Plus-Badge im Stil des Folgen-Icons. `aria-label` und Tooltip „Weiteres Rezept dazunehmen“. Formatierung und Animation wie die FAB-Buttons (31.10.2026, nach dem Test am Gerät; PR 7): rund, Fläche, Rand und Schatten wie `.edit-fab-button`, mobil 56 × 56 px und leicht durchscheinend (Opazität 0,85), 44 × 44 px darüber; beim Drücken wächst er um 15 % mit größerem Schatten und federndem Übergang. Wie die FABs bleibt er unsichtbar, bis die Button-Icons geladen sind. Bis PR 6 war es ein 44-px-Knopf mit getönter Fläche und braunem Rand. |
| Overlay-Verhalten | Das Sheet „Was kochst du dazu?“ verhält sich wie das Einkaufslisten-Overlay (31.10.2026, auf Wunsch): Hintergrund mit `blur(8px)` statt Abdunklung, Ein- und Ausblenden über `useFadeOutClose`, Seite dahinter gesperrt über `useModalScrollLock` (nur der Listenbereich im Dialog scrollt). Gilt ebenso für die Portionsauswahl „Portionen für Einkaufsliste“ (Rezept, Festtafel, Gruppe, Event-Verbrauch). |
| Querformat | Q2 „Rezept-Schiene“ (01.11.2026, Auftrag „Setze Q2 um“): Statt Leiste und Titelzeile eine 76 px schmale Spalte am Rand (bis PR 12 fest links, seit PR 13 gegenüber der Kamera, siehe unten) mit allen Rezepten der Sitzung (Bild, darunter Timer, „Fertig“ oder Schritt „4 / 7“), unten „+“ für das Sheet. Der Rezeptname steht über den Zutaten. Tippen tauscht wie in der Leiste, Linksswipe nimmt ein geparktes Rezept heraus (mit „Rückgängig“). Die Zutatenspalte wird schmaler (34 %, höchstens 300 px), die Schrittspalte gibt den Rest ab. |
| Schiene: Abweichungen von der Leiste | Das Rezept vorn steht mit in der Schiene, als Lasche in der Farbe der Zutatenspalte und ohne Swipe. Die Reihenfolge bleibt fest, wie die Sitzung sie führt, statt nach dem nächsten Timer zu sortieren; sonst sprängen die Kreise, sobald ein Timer startet. Ein Rezept vorn, das noch nicht in der Sitzung ist, steht am Ende; dort parkt es beim Tauschen. Im Entwurf vorgeschlagen, mit dem Auftrag übernommen, nicht ausdrücklich bestätigt. |
| iPad quer | I4 „Karussell links“ (01.11.2026, Auftrag „Setze I4 um“): zwei Spalten über den ganzen Bildschirm. Rechts der Kochmodus wie im Hochformat auf dem iPhone (Titelzeile mit „+“, Fortschritt, Schritt-Karussell, Zutaten-Sheet, Lasche „Kochmodus“), links ein senkrechtes Karussell mit den weiteren Rezepten der Sitzung. Jede Karte zeigt Bild, Name, „Schritt x von y“, Timer und den Text des Schritts, an dem das Rezept steht. Die Leiste entfällt dort, der App-Header blendet aus. Tippen holt ein Rezept nach rechts, Linksswipe nimmt es heraus (mit „Rückgängig“). |
| Karussell: Details | Im Entwurf vorgeschlagen, mit dem Auftrag übernommen, nicht ausdrücklich bestätigt (01.11.2026): Tausch an Ort und Stelle (das Rezept vorn übernimmt den Platz der angetippten Karte, die übrigen bleiben stehen; `swapWith` mit `inPlace`), sonst feste Reihenfolge wie in der Schiene. Bis zu zwei Karten teilen sich die Höhe (Schritt bis sechs Zeilen), ab drei werden sie kompakt (drei Zeilen; drei Karten ganz, die vierte schaut heraus). Liegt ein bald fälliges oder fertiges Rezept außerhalb des sichtbaren Bereichs, zeigt eine orange Pille am Rand, wo es liegt; Tippen scrollt hin. Zutaten im Sheet zweispaltig. Breite der linken Spalte `clamp(360px, 43vw, 560px)` (im Entwurf 520 von 1194 px). |
| iPad quer mit nur einem Rezept | Seit PR 25 (14.11.2026, Feinschliff Tablet Punkt 7) überholt: volle Breite wie hochkant, siehe „Ein Rezept quer und Sheet (PR 25)“. Bis dahin: Zwei Spalten schon ab dem ersten Rezept; links steht dann „Noch kein weiteres Rezept am Herd“ mit „Rezept dazunehmen“ (01.11.2026, nicht bestätigt). Abweichung von meiner Empfehlung im Entwurfsgespräch (bis zum zweiten Rezept „das normale Querformat“): Beim Umsetzen gesehen, dass das iPad gar kein eigenes Querformat-Layout hat (`cooking-mode-landscape` greift nur bis 480 px Höhe) und dort bisher auch keinen Kochmodus-Knopf. Nebeneffekt: Nichts springt, wenn das zweite Rezept dazukommt oder das letzte geht. |
| Einstieg auf dem iPad quer | Mit dem Flag zeigt das Rezeptbild auf dem iPad quer den Kochmodus-Knopf (bisher nur bis 768 px Breite); ohne den Zurück-Knopf auf dem Bild, Schließen steht dort in der Kopfzeile (01.11.2026). Ohne Einstieg wäre I4 nicht erreichbar. Seit PR 18 ebenso hochkant (ab 769 px Breite bisher ohne Einstieg). Seit PR 19 auch ohne Flag (siehe „Tablet ohne Flag“). |
| Tablet ohne Flag | Entscheidung 07.11.2026 (Variante A, auf Empfehlung): Einstieg über das Rezeptbild, Kochmodus über den ganzen Bildschirm und ausgeblendeter App-Header gelten auf dem Tablet für alle, quer wie hochkant. Ohne Flag immer volle Breite (`cooking-mode-tablet-full`), auch quer; Karussell, Titelzeile und „+“ bleiben hinter dem Flag. Begründung: Ohne das hatte das iPad ab 769 px Breite gar keinen brauchbaren Kochmodus; das ist ein Fehler unabhängig vom Parallelkochen. Der Desktop bleibt ohne Kochmodus (mit der Empfehlung so vorgeschlagen, nicht ausdrücklich bestätigt). Tech-Check M12 damit behoben. |
| Erkennung iPad quer | `src/hooks/useTabletLandscape.js` (seit PR 18 `useTabletOrientation.js`, siehe „Erkennung Tablet hochkant“): Touch-Bildschirm (`pointer: coarse`, ohne `matchMedia` `maxTouchPoints` > 1), breiter als hoch, mindestens 900 × 481 px; folgt dem Drehen. Desktop-Browser zählen nicht, auch nicht in einem breiten Fenster (Maus oder Trackpad). Meine Annahme: Ein iPad mit Magic Keyboard meldet weiter `pointer: coarse`; nicht geprüft. |
| iPad hochkant | T1 „Karussell links“ (02.11.2026, Auftrag „Setze T1 um“): dasselbe Layout wie quer (I4), nur schmaler. Links das Karussell (360 px; `clamp(360px, 43vw, 560px)` liegt hochkant an der Untergrenze), rechts der Kochmodus wie auf dem iPhone (474 px auf dem iPad 11"). Beim Drehen bleiben Karten, Reihenfolge und Tausch an Ort und Stelle; Kochmodus-Knopf auf dem Rezeptbild und ausgeblendeter App-Header wie quer. Bis zu zwei Karten je halbe Höhe wie quer; ab drei teilen sie sich die ganze Höhe (`cooking-carousel--fill`), kompakt erst ab vier. Damit passen alle weiteren Rezepte (höchstens fünf) ohne Scrollen, die Pille für fällige Rezepte außer Sicht kommt hochkant nicht vor. Die Leiste entfällt auch hochkant. |
| iPad hochkant mit nur einem Rezept | Volle Breite statt leerer linker Spalte (02.11.2026; im Entwurfsgespräch vorgeschlagen, mit dem Auftrag übernommen, nicht ausdrücklich bestätigt): Der Kochmodus liegt fixiert über dem Bildschirm, Schrittkarte über die volle Breite, Zutaten zweispaltig (`cooking-mode-tablet-full`). Mit dem zweiten Rezept kommt das Karussell dazu; dabei wechselt ohnehin das Rezept vorn. Abweichung zu quer (dort zwei Spalten ab dem ersten Rezept), weil die leere Spalte hochkant 43 % der Breite kostete. Folge: Wird die letzte Karte per Linksswipe entfernt, steht während der 6 s für „Rückgängig“ links „Noch kein weiteres Rezept am Herd“, danach springt der Kochmodus auf die volle Breite. Dreht man ein iPad mit nur einem Rezept, wechselt es zwischen zwei Spalten (quer) und voller Breite (hochkant). |
| Erkennung Tablet hochkant | `src/hooks/useTabletOrientation.js` (PR 18, vorher `useTabletLandscape.js`) liefert `'landscape'`, `'portrait'` oder `null`. Hochkant: Touch-Bildschirm, höher als breit, ab 744 px Breite (iPad mini); Handys (höchstens 440 px) und iPad-Fenster in Split View bleiben darunter und behalten das Handy-Layout. Das iPad mini hochkant bekommt damit ebenfalls das Karussell statt der Leiste (im Entwurfsgespräch gefragt, mit dem Auftrag übernommen, nicht bestätigt); in seiner rechten Spalte (384 px, so breit wie ein iPhone) stehen die Zutaten einspaltig. |
| Höhen im Kochmodus auf dem Tablet | Auftrag 08.11.2026: Zutatenbereich hochkant wie quer größer, Schritte zu Zutaten 2 : 1. Umgesetzt für `cooking-mode-tablet-full` und `cooking-mode-split`: Schritt-Karussell und Zutaten-Sheet teilen sich die Höhe nach Titelzeile, Fortschritt und ggf. Leiste 2 : 1 (Flexbox bzw. Rasterzeilen `minmax(0, 2fr) minmax(auto, 1fr)`); vorher hatte das Sheet die Handy-Höhe `min(34dvh, 280px)`. Die alte Höhe bleibt Untergrenze (meine Entscheidung, Rückfrage dazu abgelehnt): Auf dem iPad 11" quer (834 px hoch) hatte das Sheet schon mehr als ein Drittel, striktes 2 : 1 hätte es verkleinert (296 → 263 px). Dort bleibt es deshalb gleich; größer wird es quer erst ab iPad 13" (1024 px hoch: 296 → 327 px). Nebeneinander (Schritte links, Zutaten rechts) als Alternative für quer nicht umgesetzt; Rückmeldung 08.11.2026 (Screenshot iPad 13" hochkant, Split, noch Stand `main` mit 280 px): übereinander bleiben, nur mehr Höhe für die Zutaten – bestätigt die Umsetzung. Mit PR 20 dort 280 → 422 px Liste bzw. Sheet. Zweite Rückmeldung 08.11.2026 (Screenshot iPad 13" quer, Split, noch `main`): „Hier könnte sogar 1 : 1 funktionieren“ → quer jetzt 1 : 1 (`@media (orientation: landscape)`; `cooking-mode-split`/`-tablet-full` gibt es nur auf dem Tablet). Damit wird das Sheet quer auch auf dem iPad 11" größer (296 → ~380 px) und die Untergrenze greift dort nicht mehr. Risiko: Lange Schritte passen quer nicht mehr ganz in die Karte (Schrift bis 1.9rem), die Karte scrollt dann; am Gerät prüfen. Handy unverändert. |
| Zeilenlänge im Kochmodus auf dem Tablet | Auftrag 12.11.2026 (Tablet-Analyse, „Höchstbreite für den Schritttext“). Gemessen in Chromium mit dem echten CSS und einem Schritt von rund 480 Zeichen (Schrift Inter als Ersatz für SF Pro, Gegenprobe Liberation Sans mit fast gleichen Werten): ohne Flag (volle Breite) quer iPad mini 75 Zeichen pro Zeile, 11" 71–72, 13" 82–84; hochkant 39–60. Meine Schätzung vorher (75–90) lag beim 11" zu hoch. Entscheidung (meine, nicht bestätigt): Begrenzung nur ab 1300 px Breite, praktisch nur das iPad 13" quer, auf `max-width: 36em` (rund 69 Zeichen), Text mittig in der Karte. Begründung: Jede Zeile mehr kostet Höhe, und quer hat die Karte nur die Hälfte (1 : 1). Mit 32em (62 Zeichen) auf allen Tablets hätte der Schritt von 480 Zeichen auf dem 11" und mini quer gescrollt, heute passt er dort. Auf dem 13" passt er auch mit 36em; ein Schritt von rund 600 Zeichen passt in der installierten App weiter, im Safari-Tab (rund 940 px hoch) fehlen 6 px. Split (mit Flag) unverändert. |
| Feinschliff Tablet (PR 22) | Auftrag 14.11.2026 „PR 22 bitte, mit 1, 4 und 5“ (Entwurf vom 13.11.2026, Leinwand oben). (1) Karussell `clamp(360px, 31vw, 440px)` statt `clamp(360px, 43vw, 560px)`: iPad 11" quer 370 \| 824 px statt 513 \| 681, hochkant überall 360 px. Gemessen (Chromium, gebautes CSS, mit Titelzeile und 24 px oben): vorn 48 statt 37 Zeichen pro Zeile, die Schrittkarte scrollt ab 286 statt 217 Zeichen (mit Timer-Knopf 259 statt 205); 13" quer 53 statt 44, ab 492 statt 422. (5) Restzeit im Karussell 28 px in einem 44-px-Feld (vorher 16 bzw. 18 px), quer teilen sich bis vier Karten die Höhe (vorher ab drei gescrollt, unten 65 px leer). (4) Timer-Knopf in der Schrittkarte 48 px hoch mit der Dauer aus dem Schritt (Zahl wie im Rezept, Einheit kurz: „90 Min.“, „1,5 Std.“), Stoppen 44 × 44 px; überall, auch ohne Flag und auf dem Handy. Abweichungen vom Entwurf, beim Messen entschieden (meine, nicht bestätigt): Die Restzeit steht in der zweiten Zeile neben „Schritt x von y“, nicht neben dem Namen, sonst blieben dem Namen bei 370 px rund 90 px; wird es zu eng, rutscht sie darunter (hochkant auf dem 11" der Normalfall). Mit Stunden 20 statt 28 px, sonst bricht sie auf dem iPad mini quer mit vier Karten um. Quer ab vier Karten ohne Fortschrittsbalken (`cooking-carousel--dense`), sonst bliebe auf dem mini (151 px je Karte) keine ganze Zeile Schritttext. Der Schritttext hat keine feste Zeilenzahl mehr (vorher 6, kompakt 3): Er füllt die Karte und blendet unten aus (0,8em), weil die Kopfzeile je nach Restzeit verschieden hoch ist. Der Timer-Knopf fließt nur auf breiten Karten in den Text (Tablet, Handy quer); auf dem Handy hochkant und in der schmalen Spalte des iPad mini hochkant behält er seine Zeile, daneben blieben dort rund elf Zeichen. Das Häkchen bleibt „✓“ ohne „Fertig“, jetzt dunkler grün (#2e7d32, 4,5 : 1 statt 2,5 : 1). Farben des Timers als Tokens `--color-timer-*` mit den bisherigen Werten; die Farbregeln brauchen zwei Klassen, sonst gewinnt `[data-theme="dark"] span` (Tech-Check A7). |
| Titelzeile und Timer-Chips (PR 23) | Feinschliff Tablet, Punkte 2 und 3. (2) Auf dem Tablet (`tabletCookingLayout`, mit Flag) ist die Titelzeile wie eine Karte im Karussell: Bild 52 px, Name 24 px, „Schritt x von y“, „+“ 56 px statt 44; die Überschrift „Am Herd“ links 56 statt 44 px, damit beide auf einer Höhe stehen. Auf dem Handy bleibt sie, wie sie war. (3) Timer anderer Schritte des Rezepts vorn als Chips in der Titelzeile, laufende und abgelaufene; Tippen springt zum Schritt. Höchstens zwei, fällige zuerst, der Rest als „+n“. Tablet quer neben dem Namen, hochkant und auf dem Handy in einer eigenen Zeile (Raster mit `grid-template-areas`, quer per `@media (orientation: landscape)`). Meine Entscheidungen, nicht bestätigt: Chips auch auf dem Handy hochkant mit Flag (Tech-Check P9 betrifft es dort genauso; im Entwurf nur Tablet), dort kompakt (Zeit 18 statt 22 px, 16er-Icon), sonst brechen zwei Chips auf dem iPhone in zwei Zeilen um und kosten die Schrittkarte über 100 px. Ein abgelaufener Timer bleibt als orange „Fertig“ stehen, bis man ihn zurücksetzt, wie im Karussell. Höhe: Titelzeile auf dem Tablet 56 → 68 px (quer verliert die Schrittkarte 6 px); hochkant und auf dem Handy +52 px, nur solange ein Chip da ist. Ohne Flag gibt es keine Titelzeile und damit keine Chips (P9 dort offen). Baustein `CookingModeTitleBar` statt Markup in `RecipeDetail` (A1), Chips aus `stepTimerChips` (`cookingSessionStatus.js`). |
| Lange Schritte (PR 24) | Feinschliff Tablet, Punkt 6. Mit Titelzeile (Flag, Tablet) entfällt „Schritt x von y“ unten in der Schrittkarte; „Heute gekocht“ bleibt auf dem letzten Schritt, die übrigen Karten geben die 4rem Innenabstand frei (Klassen `cooking-mode-step-in-titlebar`, `step-card--no-counter`). Ohne Flag bleibt der Zähler, dort gibt es keine Titelzeile. Passt ein Schritt nicht, wird die Schrift eine Stufe kleiner, dann noch eine (`useStepCardFit` setzt `data-fit` 1 bzw. 2 am DOM, kein State): `clamp(1.5rem, 3.25dvh, 1.7rem)` (rund 27 px), dann 1.5rem (24 px); kleiner nicht, darüber scrollt die Karte (seit 14.12.2026 nur ihr Textbereich, siehe unten). Gemessen wird nach dem Rendern, bei Größenänderung des Schritt-Karussells (ResizeObserver) und nach dem Laden der Schriften. Meine Entscheidungen, nicht bestätigt: Die Stufen gelten in beiden Tablet-Layouts auch ohne Flag (sie hängen nicht an der Titelzeile), auf dem Handy nicht (dort ist die Karte schmal und die Grundschrift ohnehin kleiner, im Entwurf nur Tablet). Auf dem iPad mini quer ist die Grundschrift schon 26,8 px; die zweite Stufe bringt dort nichts mehr. Gemessen (Chromium, gebautes CSS, mit Titelzeile und Timer-Knopf, bis zu so vielen Zeichen ohne Scrollen, je Stufe 30 / 27 / 24 px): 11" quer 303 / 399 / 521 (vorher 259), 13" quer 534 / 642 / 832, 11" hochkant 324 / 418 / 606, 11" quer ohne Flag 485 / 557 / 709; mini quer 324 / 411. Rückmeldung 14.12.2026 (Handy): Ist der Text länger als die Karte, scrollen Timer-Balken und „Schritt x von y“ mit nach oben weg. Ursache: Die Karte selbst war der Scroll-Container, Zähler und Balken stehen darin absolut. Seitdem scrollen nur Timer-Knopf und Text (`.step-card-scroll`), die Karte hat `overflow: hidden`; ihr oberer Innenabstand liegt im Scrollbereich (`--step-card-pad-top`), damit der Text an der Kartenkante verschwindet. Nebenbei behoben: Ungescrollt lief langer Text vorher unter Zähler und Balken durch. `useStepCardFit` misst seitdem den Scrollbereich statt der Karte. Gilt in allen Layouts (Handy hoch und quer, Tablet, mit und ohne Flag). Geprüft im Browser (Chromium, echtes CSS, nachgebaute Karte mit rund 480 Zeichen: 390 × 844, 844 × 390, 1024 × 1366), am Gerät nicht. Rückmeldung 15.12.2026 (iPhone, Screenshot): Der Scrollbalken steht weit vom rechten Kartenrand weg und ist im hellen Modus nicht zu sehen. Ursache: Es war der native Balken von iOS; er steht am Rand des Scrollbereichs, und der liegt um den Innenabstand der Karte eingerückt (hochkant rund 20 px); seine Farbe wählt das System. Seitdem eigener Balken (`StepCardScroll`, `useScrollIndicator`): Spur und Daumen liegen neben dem Scrollbereich direkt in der Karte, 4 px vom Innenrand (5 px mit Rahmen), 4 px breit, oben 10 px Abstand wegen der runden Ecke; Farbe `--color-step-scroll-thumb` (hell #9a8f85, auf Weiß 3,1 : 1; dunkel #7a7a7a, auf #1e1e1e 3,9 : 1); der native Balken ist aus. Meine Entscheidungen, nicht bestätigt: Der Balken steht, solange der Text überläuft, dauerhaft da (der native blendet nach dem Scrollen aus), als Hinweis auf weiteren Text; passt der Text, gibt es keinen. Er ist nur Anzeige, kein Griff: Auf dem Desktop lässt er sich nicht mit der Maus ziehen, Mausrad und Trackpad scrollen weiter. Gilt in allen Layouts. Geprüft im Browser (Chromium, echtes CSS, echte Komponente, 430 × 932 hell und dunkel: Abstand zum Kartenrand 5 px, kurze Schritte ohne Balken), am Gerät nicht. PR #3839 gemergt (Merge 3ecdc08). |
| Ein Rezept quer und Sheet (PR 25) | Feinschliff Tablet, Punkte 7 und 8 (Auftrag „gehe alle weiteren PRs an“, 14.11.2026, nimmt damit die Umkehr der Entscheidung vom 01.11.2026 an). (7) Das Karussell kommt quer wie hochkant erst mit dem zweiten Rezept (`showCookingCarousel` verlangt `hasParkedRecipes`); bis dahin `cooking-mode-tablet-full` mit Titelzeile. Quer kostete die leere Spalte vorher 31 bis 43 % der Breite. Das Layout wechselt nur, wenn man selbst ein Rezept dazunimmt oder das letzte herausnimmt (dann nach den 6 s für „Rückgängig“, so lange steht links der Hinweis). Der Hinweis „Noch kein weiteres Rezept am Herd“ mit „Rezept dazunehmen“ ist damit nur noch während dieser 6 s zu sehen; dazunehmen geht über das „+“ in der Titelzeile. (8) „Was kochst du dazu?“ auf dem Tablet zentriert statt als Bottom-Sheet über die ganze Breite: `@media (min-width: 744px) and (min-height: 600px)`, 560 px breit, oben 96 px Abstand, ohne Griff; gemessen auf dem 11" quer 560 × 389 px ab y = 96, das Suchfeld bei y = 195, über jeder Tastatur. Handys bleiben beim Bottom-Sheet, auch quer (höchstens 430 px hoch). Inhalt, Weichzeichner und Ein- und Ausblenden wie bisher. |
| Abgleich zwischen Geräten | Auftrag 01.11.2026: Rezepte der Sitzung, aktives Rezept und Schritt je Rezept gleich auf allen Geräten des Nutzers. Umsetzung (meine Annahmen, nicht bestätigt): ein Firestore-Dokument `cookingSessions/{uid}` (`recipes` mit ID und Schritt, `activeRecipeId`, `deviceId`, `updatedAt`), Live-Abo, Schreiben gebündelt nach 600 ms und erst nach dem ersten Abruf. Zuletzt geschrieben gewinnt, das Dokument gilt als Ganzes; eigenes Echo wird über die Geräte-Kennung ignoriert. Nur mit dem Flag und für Mitglieder. `localStorage` bleibt als Zwischenspeicher für Timer und für den Start ohne Netz. |
| Abgleich: was nicht | Timer und Portionen bleiben je Gerät (Timer laufen dort, wo sie gestartet wurden, der Alarm kommt per Push auf dieses Gerät; Portionen waren nicht verlangt). Rezept dort entfernt heißt hier entfernt, die Timer laufen weiter. |
| Abgleich: Rezept vorn | Wechselt auf Gerät A das Rezept vorn, wechselt Gerät B mit, aber nur, wenn B gerade selbst ein Rezept im Kochmodus vorn hat. Ein Gerät ohne offenes Rezept (z. B. Handy in der Tasche) wird nicht in den Kochmodus gezogen, merkt sich das aktive Rezept aber. Schaltet A den Schritt weiter, zieht B den Schritt des offenen Rezepts nach. Entscheidung 01.11.2026, Vorschlag mit dem Auftrag übernommen, nicht ausdrücklich bestätigt. |
| Schiene: Details | Meine Annahmen (01.11.2026): Mit dem Flag ist die Schiene im Querformat immer da, auch mit nur einem Rezept, sonst gäbe es dort kein „+“. Ohne Rezeptbild zeigt der Kreis den Anfangsbuchstaben. Bald fällig und „Fertig“ orange wie in der Leiste. Bis PR 12: 44-px-Kreise, ab vier Rezepten 30 px, „+“ 44 px; seit PR 13 überholt (Kreise und „+“ 56 px, Karussell, siehe unten). iOS lässt quer ohne `viewport-fit=cover` links und rechts je 59 px frei (im Screenshot vom Gerät zu sehen; die Seite ist dann 734 px breit). |
| Schiene gegenüber der Kamera | Auftrag 01.11.2026: Die Schiene steht immer auf der Seite gegenüber der Kamera-Pille (Dynamic Island), je nach Drehrichtung, und dafür enger am Displayrand. Erkennung `useLandscapeCameraSide`: `window.orientation` 90 heißt nach links gedreht (Home-Taste rechts, Apple-Beispielcode), die Kamera ist dann links und die Schiene rechts; -90 umgekehrt. Ohne `window.orientation` der Winkel aus `screen.orientation` wie auf Android (Safari zählt ihn laut WebKit-Bug 254863 andersherum, deshalb nachrangig). Folgt auch der halben Drehung von quer nach quer. Meine Annahmen: Ist die Richtung unbekannt (Desktop), bleibt die Schiene links und innerhalb der Abstände. Nur die Schiene wandert, Zutaten bleiben links, Schritte rechts (nicht gespiegelt). Bis PR 15 war die Lasche des Rezepts vorn rechts gespiegelt (zur Schrittspalte hin gerade); seit PR 16 überholt, siehe „Schiene rechts: Fläche und Lasche“. Am Gerät nicht geprüft. |
| Bis an den Displayrand | Auftrag 01.11.2026 (mehrfach, nach dem Test am Gerät): Schiene ohne Abstand zum Displayrand, nur lokal im Kochmodus quer. Verlauf: (1) PR 13 schaltete `viewport-fit=cover` 150 ms nach dem Drehen um (solange die Schiene da war). Nachgemessen im Screenshot vom Gerät: Die fixierte Kochmodus-Fläche lag korrekt über den ganzen Bildschirm (Zutatenspalte bis 349 pt, Schiene 776–852 pt), der übrige Seiteninhalt (Header) begann aber erst bei 59 pt; iOS rechnete Tipps also mit einem Versatz von 59 pt um, Tipps auf die Schiene landeten in der Schrittspalte (Wechseln und „+“ ohne Wirkung). Meine erste Deutung „nur halb übernommen“ war insofern falsch, als das Layout selbst stimmte. (2) #3593 nahm es zurück. (3) #3594 setzte `cover` global in `index.html`: verschob die ganze App, mit #3595 zurückgenommen. (4) PR 14 (Auftrag „Weg 2“): `cover` nur im Rezeptdetail mit Flag auf dem Handy und nur synchron im `orientationchange` (quer an, hochkant aus), wenn iOS die Geometrie ohnehin neu berechnet; kein Umschalten zwischendurch. Folgen (meine Entscheidungen, nicht bestätigt): Wird ein Rezept erst quer geöffnet, bleibt die Schiene bis zum nächsten Drehen innerhalb der Abstände. Wird es quer verlassen, bleibt `cover` bis zum Drehen; `.App` und Bottom-Navigation halten dann links und rechts die Abstände. Rückfall: hochkant mit `cover` (etwa im Hintergrund gedreht) wird beim nächsten `resize` oder Zurückkehren entfernt. Dazu vorübergehend eine Diagnose-Zeile im Kochmodus quer (nur mit `cover`, für Tipps durchlässig): letzter Tipp mit Ziel, Seitenbreite, Kochmodus-Fläche, visualViewport, Abstände. Wirkt die Lösung am Gerät, fliegt die Diagnose raus; wenn nicht, zeigt ein Screenshot nach einem Tipp auf einen Kreis den Versatz. Der Header im Kochmodus quer wird auch ab 769 px per `display: none` ausgeblendet. (5) Befund am Gerät mit PR 14 (Screenshot der Diagnose-Zeile, iPhone quer, Drehung 90): Seite 852 breit, Abstände L59 R59 U20 richtig, aber `scroll -59` und visualViewport `-59+852`; die Kochmodus-Fläche lag intern bei 59–911, die Schiene bei 835–911, sichtbar aber bei 776–852. Ein Tipp auf den Kreis (sichtbar ~802) kam als 802 an und landete in den Schritten. Es liegt also nicht am Zeitpunkt des Umschaltens, sondern an einem horizontalen Scroll-Versatz, den iOS mit `cover` stehen lässt. Vermutung (nicht belegt): Derselbe Versatz war der Grund, warum #3594 „die ganze App verschob“. (6) PR 15 (Auftrag: Mechanismus aus PR 14 lassen, Versatz auf 0): Solange `cover` an ist, setzt `useViewportFitCover` `scrollX` auf 0 – beim Umschalten, 50/300/800/1200 ms danach (auch nach dem Zoom-Reset aus `index.html`) und bei jedem `scroll`/`resize` von Fenster und visualViewport. Am Gerät bestätigt (Screenshot, Drehung 90): `scroll 0`, Kochmodus `0+852`, Schiene 776–852, Tipp 803 → Rezept (Schiene), das Rezept kam nach vorn. Die Diagnose-Zeile ist daraufhin entfernt. `cover` global ist damit wieder denkbar, aber nicht nötig. |
| Schiene rechts: Fläche und Lasche | Auftrag 01.11.2026 nach dem Test am Gerät (Entwurf A auf der Leinwand „Rezeptleiste rechts – Feinschliff“, https://claude.ai/artifact/CMs3GYmMb5MtB8HJ9xdf1L): Rechts war die Schiene eine Spur dunkler als die Schrittspalte (`--color-bg` #f5f5f5 neben fest gesetztem #f9f9f9), und die gespiegelte Lasche wirkte zur Schrittspalte hin abgeschnitten, weil sie dort in keine weiße Fläche übergeht. Jetzt: neues Token `--color-surface-subtle` (Light #f9f9f9, Dark #121212) für die Schrittspalte hoch und quer, die zwei Dark-Regeln dafür in `darkMode.css` entfallen; die Schiene rechts liegt in dieser Fläche (`--cooking-rail-bg`, auch für die deckenden Knöpfe). Die Lasche ist nicht mehr gespiegelt: rund zur Schrittspalte, gerade am Displayrand, 6 px Abstand zur Schrittspalte. Links bleibt alles, wie es war. Offen: ob die gerade Kante an der runden Displayecke stört, wenn das Rezept vorn ganz oben oder unten steht; am Gerät nicht geprüft. |
| Schritte nur per Wischen | Auftrag 01.11.2026: Im Querformat keine Buttons „Nächster Schritt“ und „Zurück“ mehr; die Schritte wechseln per Wischen (senkrechtes Karussell mit Einrasten, Pfeiltasten gelten weiter). Das Raster der Schrittspalte hat nur noch Fortschritt und Schritt. |
| Kreise wie FABs, Karussell | Auftrag 01.11.2026: Kreise so groß wie die FAB-Buttons (56 px), passen nicht alle in die Höhe, Karussell. Umsetzung: Kreise und „+“ 56 px (FAB-Größe mobil, „+“ deckend), keine kleinere Stufe mehr. Die Liste scrollt senkrecht und rastet je Rezept ein, „+“ bleibt darunter stehen; iPhone 15 quer: drei Rezepte ganz, das vierte schaut heraus, bis drei ohne Scrollen. Meine Ergänzungen, nicht verlangt: Das Rezept vorn bleibt im Blick (beim Einblenden und wenn ein anderes nach vorn kommt, ein dazugenommenes steht am Ende). Liegt ein fälliges Rezept außer Sicht, zeigt ein oranger Hinweis am Rand der Liste, wo es liegt (Pfeil und „Fertig“ bzw. Restzeit), Tippen scrollt hin; wie die Pille im Karussell auf dem iPad, dieselbe Logik (`useOffscreenItems`, `pickJumpTarget`). Nur die Größe wie die FABs, nicht deren Schatten und Druck-Animation. |

Vorgaben aus `AGENTS.md`, die hier greifen: Entfernen eines Rezepts aus der Leiste per Linksswipe
(`useSwipeToDelete`) mit „Rückgängig“ (`useUndoableDelete`), kein ×. Farben nur über Tokens: Leiste und Chips
nutzen die App-Tokens aus `src/tokens.css` (seit den Nacharbeiten, vorher eigene braune Tokens), „bald fällig“ `--color-accent`. Die Suche im
Sheet arbeitet auf dem schon geladenen `recipes`-Array, „zuletzt gekocht“ nur mit `where` und `limit`.

## Technische Grundlage (Code gelesen am 31.10.2026, nicht am Gerät geprüft)

Stand nach PR 1: Timer, Alarm und der Wake-Lock für laufende Timer liegen in der Sitzung. Kochmodus, Schritt,
Portionen und der Wake-Lock des Kochmodus liegen noch in `RecipeDetail`.

- Kochmodus, aktueller Schritt, Portionen und Timer sind lokaler State in `RecipeDetail` (`cookingMode`,
  `currentStepIndex`, `activeTimers`, `timerIntervalsRef`). `App.js` rendert `RecipeDetail` nur, solange
  `selectedRecipe` gesetzt ist. Beim Verlassen räumt der Unmount-Effekt Intervalle und Alarm-`AudioContext` ab:
  Ein laufender Timer geht verloren, sobald man das Rezept verlässt. Im Tech-Check seit 31.10.2026 Befund **P7**.
- Timer kennen schon ihren Endzeitpunkt (`endTime`, auch beim Abgleich nach `visibilitychange` genutzt). Es fehlt
  nur ein Ort, an dem sie das Rezept überleben.
- Timer-Schlüssel sind `step_<Index>` ohne Rezept-ID. Mit mehreren Rezepten braucht es Rezept-ID und Schritt.
- Der Alarm-`AudioContext` entsteht beim Start eines Timers (iOS spielt Ton nur nach einer Geste) und wird beim
  Unmount geschlossen. Für Timer geparkter Rezepte muss er in der Sitzung liegen.
- Der Wake-Lock hängt am `cookingMode` des sichtbaren Rezepts. Künftig hängt er an der Sitzung: aktiv, solange
  ein Rezept kocht.
- Tech-Check **A1** (Gottkomponenten; `RecipeDetail.js` 3.104 Zeilen, 79 `useState` am 30.10.2026): Neuer State
  kommt nicht in `App.js` oder `RecipeDetail.js`, sondern in einen eigenen Context mit Hooks. PR 1 setzt A1 damit
  teilweise um.
- Tech-Check **W2** (Design per Trial-and-Error-PR): Abweichungen vom Entwurf hier entscheiden und festhalten,
  nicht in Folge-PRs ausprobieren.

## Stand der Umsetzung

| PR | Inhalt | Stand |
|---|---|---|
| 1 | Kochsitzung `src/contexts/CookingSessionContext.js` über der Hauptansicht: Timer je Rezept (Schlüssel Rezept-ID + Schritt), ein gemeinsamer Alarm-`AudioContext`, Wake-Lock, solange ein Timer läuft. Alarm-Dialog als eigener Baustein `CookingAlarmModal` (erscheint auch ohne offenes Rezept, nennt den Rezeptnamen, listet alle abgelaufenen Timer). Kochmodus, Schritt und Portionen bleiben vorerst in `RecipeDetail` (Abweichung vom Plan, ziehen mit PR 2 um). Ohne Flag. Tests +8. Dashboard: A1 teilweise, P7 behoben | PR #3566 gemergt (31.10.2026, v2.26.18), Deploy-Lauf 1941 erfolgreich; am Gerät nicht geprüft |
| 2 | Hinter dem Rollen-Flag `parallelKochen`: Titelzeile mit Rezeptname und „+ Rezept“, Sheet `CookingAddRecipeSheet` (Suche, Vorschläge aus der Festtafel und aus verknüpften Rezepten), Sitzung führt die Rezepte samt Schritt und Portionen, Snackbar „… läuft im Hintergrund“ mit „Zurück“, „Kochmodus beenden“ lässt das nächste nachrücken. Erster Commit `feat:`. Tests +16 | PR #3567 gemergt (31.10.2026, v2.27.0), Deploy-Lauf 1942 erfolgreich; am Gerät nicht geprüft |
| 3 | Rezept-Leiste `CookingSessionDock` (H1): im Kochmodus unter dem Zutaten-Sheet, außerhalb über der Bottom-Navigation (volle Leiste und Pille). Chips nach Dringlichkeit; bald fällige und abgelaufene („Fertig“) orange; Tippen tauscht (das Rezept vorn parkt), Linksswipe entfernt mit „Rückgängig“. Farben als Tokens. Weiter hinter dem Flag. Erster Commit `feat:`. Tests +12; `test:ci` 189 Suites, 3.912 Tests | PR #3569 gemergt (31.10.2026, v2.28.0), Deploy-Lauf 1944 erfolgreich; am Gerät nicht geprüft |
| 4 | Sitzung übersteht einen Neustart (`localStorage` je Nutzer, höchstens 12 Stunden, nur mit Flag; abgelaufene Timer melden sich beim Start; beim ersten Tippen danach wird der Ton wieder freigeschaltet). Rezept mit laufendem Timer parkt beim Verlassen automatisch. Tippen auf „Fertig“ öffnet den Schritt mit dem abgelaufenen Timer. Erster Commit `feat:`. Tests +11; `test:ci` 189 Suites, 3.923 Tests | PR #3570 gemergt (31.10.2026, v2.29.0), Deploy-Lauf 1945 erfolgreich; am Gerät nicht geprüft |
| 5 | „Zuletzt gekocht“ im Sheet: begrenzte Abfrage `getRecentlyCookedRecipeIds` samt Index, Abschnitt unter Festtafel und verknüpften Rezepten. Erster Commit `feat:`. Tests +6; `test:ci` 191 Suites, 3.929 Tests | PR #3571 gemergt (31.10.2026, v2.31.0), Deploy-Lauf 1947 erfolgreich; am Gerät nicht geprüft |
| 6 | Nacharbeiten nach dem Test am Gerät: Leiste im App-Hintergrund statt Braun (Light und Dark), mit Leiste behält das Zutaten-Sheet seine Höhe und das Schritt-Karussell gibt sie ab (Schrift dort kleiner), Knopf „Rezept dazunehmen“ ohne Text mit eigenem einrichtbarem Button-Icon `cookingAddRecipe`. Weiter hinter dem Flag. Tests +9 (eine Suite neu); `test:ci` 190 Suites, 3.932 Tests | PR #3572 gemergt (31.10.2026, v2.30.0), Deploy-Lauf 1946 erfolgreich; im Browser (Chromium, 390 × 844) geprüft, am Gerät nicht |
| 7 | Nacharbeit zu PR 6: Knopf „Rezept dazunehmen“ in Formatierung und Animation wie die FAB-Buttons (rund mit Rand und Schatten, mobil 56 px, federndes Wachsen beim Drücken), als eigener Baustein `CookingAddRecipeButton`. Weiter hinter dem Flag. Erster Commit `fix:`. Tests +13 (zwei Suiten neu); `test:ci` 194 Suites, 3.951 Tests | PR #3573 gemergt (31.10.2026); im Browser (Chromium, 390 × 844) geprüft, am Gerät nicht |
| 8 | Leiste außerhalb des Kochmodus nach oben: `placement="top"` direkt unter dem Header statt fest über der Bottom-Navigation; `--cooking-dock-space` samt Anteilen in `App.css` entfällt. Weiter hinter dem Flag. Tests: zwei in `CookingSessionDock.test.js` angepasst | PR #3575 gemergt (31.10.2026); am Gerät nicht geprüft |
| – | Nacharbeiten nach dem Test am Gerät, je ein kleiner PR: Sheet ohne Fokusrahmen (#3574); Leiste ab 3 Rezepten nur „x / y“, ab 4 nur der Bild-Kreis (#3576); Chips erst heller, dann ohne Fläche (#3577, #3578); dünnerer orange Ring in der Bild-Stufe (#3579); Obergrenze sechs (#3580); Overlay wie die Einkaufsliste (#3581). Entscheidungen siehe oben | gemergt (31.10.2026) |
| 9 | Querformat (Entwurf Q2): Rezept-Schiene `CookingSessionRail` am linken Rand statt Leiste und Titelzeile, Rezeptname über den Zutaten; die Status-Anzeige von Leiste und Schiene liegt gemeinsam in `src/utils/cookingSessionStatus.js`. Dazu ein Fehler der Leiste behoben: Nach dem Linksswipe blieb die Fläche zum Entfernen unsichtbar und ließ Tipps durch. Weiter hinter dem Flag. Erster Commit `feat:`. Tests +20 (zwei Suiten neu); `test:ci` 197 Suites, 3.976 Tests | PR #3582 gemergt (01.11.2026); im Browser (Chromium mit dem echten CSS, 734 × 393 und 667 × 375, Light und Dark) geprüft, am Gerät nicht |
| 10 | iPad im Querformat (Entwurf I4): Karussell `CookingSessionCarousel` in der linken Spalte, rechts der Kochmodus wie im Hochformat; Tausch an Ort und Stelle (`swapWith` mit `inPlace`); Erkennung `useTabletLandscape`; Kochmodus-Knopf auf dem Rezeptbild auch auf dem iPad quer. Weiter hinter dem Flag. Erster Commit `feat:`. Tests +31 (drei Suiten neu); `test:ci` 202 Suites, 4.071 Tests. Dashboard: M12 neu (teilweise) | PR #3587 gemergt (01.11.2026); im Browser (Chromium mit dem echten CSS, 1194 × 834, 1133 × 744 und 1376 × 1032, Light und Dark) geprüft, am Gerät nicht |
| 11 | Leiste oben nur noch auf der Startseite (`currentView === 'startseite'` in `App.js`); in Kochbuch, Festtafel, Atelier und Chefkoch entfällt sie. Weiter hinter dem Flag | PR #3589 gemergt (01.11.2026); nicht im Browser geprüft. Davor als eigene Nacharbeit #3588: Hinweis „läuft im Hintergrund“ oberhalb der Leiste |

| 12 | Abgleich zwischen Geräten: `src/utils/cookingSessionFirestore.js`, Abo und Schreiben in `CookingSessionContext` (`syncForUserId`, `setActiveRecipe`/`clearActiveRecipe`), Schritt-Nachzug und aktives Rezept in `RecipeDetail`, Regeln und `security.md` für `cookingSessions`. Weiter hinter dem Flag. Erster Commit `feat:`. Tests +13 (zwei Suiten neu); `test:ci` 204 Suites, 4.085 Tests | PR #3590 gemergt (01.11.2026); Regeln nicht im Emulator geprüft, nicht am Gerät geprüft |
| 13 | Schiene im Querformat gegenüber der Kamera (Auftrag nach dem Test am Gerät): Seite aus `useLandscapeCameraSide`, Kreise und „+“ 56 px wie die FABs, Karussell statt kleinerer Kreise, Hinweis auf fällige Rezepte außer Sicht. Logik dafür mit dem iPad-Karussell geteilt (`useOffscreenItems`, `pickJumpTarget`, `ArrowVerticalIcon`). Header im Kochmodus quer auch ab 769 px weg. Weiter hinter dem Flag. Erster Commit `feat:`. Tests +26 (zwei Suiten neu) | PR #3591/#3592 gemergt (01.11.2026); im Browser geprüft, am Gerät: Seite stimmte, Tipps auf die Schiene kamen mit `cover` nicht an (siehe „Bis an den Displayrand“) |
| – | Nacharbeiten zu PR 13: #3593 keine Schritt-Buttons mehr im Querformat (nur Wischen), `cover` zur Laufzeit zurückgenommen; #3594 `cover` global in `index.html`, verschob die ganze App, mit #3595 zurückgenommen | gemergt (01.11.2026) |
| 14 | Schiene ohne Abstand zum Displayrand, nur lokal: `useViewportFitCover` schaltet `viewport-fit=cover` nur synchron im `orientationchange` (Rezeptdetail mit Flag auf dem Handy; quer an, hochkant aus, Rückfall bei `resize`/Zurückkehren hochkant); `env()`-Abstände für Zutaten, Schritte, Sheet, Schiene unten, `.App` und Bottom-Navigation (ohne `cover` 0); Zoom-Reset in `index.html` nimmt nur seinen Zusatz zurück; vorübergehende Diagnose `CookingCoverDiagnostics`. Weiter hinter dem Flag. Tests +21 (zwei Suiten neu); `test:ci` 208 Suites, 4.127 Tests | #3596 gemergt (01.11.2026); im Browser (Chromium, echtes CSS, Abstände des iPhone 15 Pro per CDP, 852 × 393) Layout und Hit-Test geprüft; ob iOS beim Umschalten im `orientationchange` die Tipps richtig zuordnet, nur am Gerät prüfbar |
| 15 | Scroll-Versatz mit `cover` auf 0 (Befund am Gerät: `scroll -59`, Tipps 59 pt daneben): `resetHorizontalScroll` in `useViewportFitCover` beim Umschalten, zeitversetzt danach und bei `scroll`/`resize`. Tests +4, Diagnose-Tests entfernt; `test:ci` 207 Suites, 4.127 Tests | PR #3598 gemergt (01.11.2026); am Gerät bestätigt (Drehung 90) |
| 16 | Schiene rechts im Grau der Schrittspalte, Lasche dort nicht mehr gespiegelt (Entwurf A): Token `--color-surface-subtle` für die Schrittspalte (Light #f9f9f9, Dark #121212), zwei Dark-Regeln weniger in `darkMode.css` (Baseline 1.015 → 1.013), Hex-Baseline `RecipeDetail.css` 150 → 148. Erster Commit `fix:`. Tests: `CookingSessionRail.css.test.js` +1, einer angepasst; `test:ci` 208 Suites, 4.132 Tests | PR #3599 gemergt (01.11.2026); am Gerät nicht geprüft |
| 17 | Nacharbeiten nach dem Test am iPad quer (Screenshot 01.11.2026): (1) Abschnittsüberschriften im Zutaten-Sheet (z. B. „Der Vorteig“) ragten beim Durchscrollen links 0,4 rem über die fixierte Zeile „Zutaten für“ hinaus, weil `.ingredient-heading` allgemein `margin-left: -1.5rem` hat, die Liste im Kochmodus aber nur 1.1rem eingerückt ist; jetzt im Kochmodus -1.1rem (hoch und quer, also auch Handy). (2) Karussell links im Grau der Schrittspalte (`--color-surface-subtle`) statt `--color-bg`; vorher stießen #f5f5f5 und #f9f9f9 aneinander (Dark beide #121212); damit hat auch der Streifen unter der Statusleiste (Abstand `safe-area-inset-top`, Fläche des Kochmodus #f9f9f9) dasselbe Grau wie die Spalte darunter. (3) Keine Trennlinie mehr zwischen Karussell und Rezept vorn (`border-right` entfernt, Auftrag nach dem Test am Gerät). Erster Commit `fix:`. Tests +2 (`RecipeDetail.css.test.js`, `CookingSessionCarousel.css.test.js`, beide ohne den Fix rot); `test:ci` 207 Suites, 4.130 Tests | PR #3600 und #3601 gemergt (01.11.2026); im Browser (Chromium, gebautes CSS, 1080 × 810, Abstand oben 24 px per CDP, DOM aus den Tests) vorher/nachher geprüft, am Gerät nicht |
| 18 | iPad hochkant (Entwurf T1): Erkennung `useTabletOrientation` (quer und hochkant, hochkant ab 744 px Breite, also mit iPad mini), Karussell links ab dem zweiten Rezept (`cooking-mode-split` wie quer), mit nur einem Rezept volle Breite (`cooking-mode-tablet-full`), Karussell hochkant mit `portrait` (ab drei Karten volle Höhe geteilt, kompakt ab vier), Kochmodus-Knopf auf dem Rezeptbild und ausgeblendeter Header auch hochkant, Schrittkarte nach dem Drehen wieder mittig, Zutaten auf dem iPad mini einspaltig. Weiter hinter dem Flag. Erster Commit `feat:`. Tests +14 (`useTabletOrientation.test.js` +2, `CookingSessionCarousel.test.js` +2, `CookingSessionCarousel.css.test.js` +4, `RecipeDetail.parallelCooking.test.js` +6, einer dort umgeschrieben); `test:ci` 207 Suites, 4.144 Tests | PR #3607 gemergt (02.11.2026); am Gerät laut Rückmeldung vom 07.11.2026 erfolgreich getestet; vorher im Browser (Chromium, gebautes CSS, 834 × 1194 und 744 × 1133 mit Abstand oben 24 px per CDP, 1194 × 834 als Gegenprobe quer, DOM aus den Tests, Light und Dark) geprüft |
| 19 | Tablet-Kochmodus ohne Flag (Tech-Check M12): `tabletCookingLayout` hängt nicht mehr am Flag, nur noch an `useTabletOrientation` (und nicht Handy quer); `showCookingCarousel` verlangt das Flag jetzt selbst. Ohne Flag also Kochmodus-Knopf auf dem Rezeptbild, Kochmodus fixiert über den ganzen Bildschirm mit voller Breite (quer wie hochkant), App-Header aus; kein Karussell, keine Titelzeile, kein „+“. Erster Commit `fix:`. Tests: in `RecipeDetail.parallelCooking.test.js` die beiden Gegentests „without the flag … no cooking mode button“ (quer, hochkant) durch zwei Tests für das neue Verhalten ersetzt; `test:ci` 207 Suites, 4.146 Tests | PR #3618 gemergt (07.11.2026); nicht im Browser und nicht am Gerät geprüft. Offen am Gerät: iPad quer ohne Flag, Schrittkarte dann über die ganze Breite (bis 1194 px; mit Flag ist sie quer nur die rechte Spalte breit) |
| 20 | Zutaten-Sheet auf dem Tablet größer, Schritte zu Zutaten hochkant 2 : 1, quer 1 : 1 (siehe „Höhen im Kochmodus auf dem Tablet“), nur CSS in `RecipeDetail.css`. Hochkant 2 : 1, quer 1 : 1. Gemessen in Chromium mit dem echten CSS (Höhe Zutaten-Sheet vorher → nachher): 834 × 1194 296 → 383 px (Split 365), 744 × 1133 296 → 363, 1024 × 1366 296 → 441 (Split 422), 1366 × 1024 296 → 482 (Split 468), 1194 × 834 296 → 387 (Split 373). Erster Commit `feat:`. Tests +4 (`CookingSessionCarousel.css.test.js`); `test:ci` 208 Suites, 4.156 Tests | PR #3621 gemergt (08.11.2026, Merge 328e7be); am Gerät nicht geprüft |
| 21 | Zeilenlänge bei voller Breite (siehe „Zeilenlänge im Kochmodus auf dem Tablet“): ab 1300 px Breite `max-width: 36em` für den Schritttext in `cooking-mode-tablet-full`, mittig in der Karte. Dazu, außerhalb des Vorhabens, aber mit Folgen für jedes Querformat: `public/manifest.json` hielt mit `"orientation": "portrait-primary"` die installierte App auf Android im Hochformat (Tech-Check M13), jetzt `"any"`. Erster Commit `fix:`. Tests +3 (`CookingSessionCarousel.css.test.js` +2, `hostingPolicy.test.js` +1; zwei davon ohne die Änderung rot); `test:ci` 217 Suites, 4.313 Tests | PR #3654 gemergt (12.11.2026); im Browser gemessen (Chromium, echtes CSS, acht iPad-Größen quer und hochkant, mit und ohne Flag), am Gerät nicht geprüft, Android nicht geprüft |
| 22 | Feinschliff Tablet, Punkte 1, 4 und 5 (siehe „Feinschliff Tablet (PR 22)“): Karussell 31vw; Restzeit groß in der zweiten Zeile, quer bis vier Karten geteilt, ab vier ohne Balken, Schritttext blendet aus; Timer-Knopf 48 px mit Dauer (`shortTimerLabel`), Stoppen 44 px, Float auf breiten Karten; Tokens `--color-timer-*`, zwei Regeln in `darkMode.css` weniger. Baselines `RecipeDetail.css` 148 → 141 Hex-Farben, `darkMode.css` 1.013 → 1.011. `RecipeDetail.js` 3.012 → 3.022 Zeilen, `useState` unverändert (A1 nicht berührt). Erster Commit des PR ist `docs:` (der Entwurf im Tracker), danach `feat:`. Tests +12 (`CookingSessionCarousel.test.js` +2, `CookingSessionCarousel.css.test.js` +5, `RecipeDetail.css.test.js` +5, Prüfungen in `RecipeDetail.timer.test.js`); `test:ci` 217 Suites, 4.325 Tests. Dashboard: M14 neu (mit diesem PR behoben), P9 neu (offen) | PR #3655 gemergt (14.11.2026, Merge f7fd3d4, v2.64.0), Deploy-Lauf 2029 erfolgreich; im Browser gemessen (Chromium, gebautes CSS, DOM aus der echten Komponente über einen vorübergehenden Test; iPad 11" quer mit drei und vier Karten und hochkant, mini quer mit vier, 13" quer, Handy hochkant; Light und Dark), am Gerät nicht geprüft |
| 23 | Titelzeile und Timer-Chips, Feinschliff Tablet Punkte 2 und 3 (siehe „Titelzeile und Timer-Chips (PR 23)“): Baustein `CookingModeTitleBar` mit `.css`, `stepTimerChips` in `cookingSessionStatus.js`, Überschrift „Am Herd“ 56 px. `RecipeDetail.js` 3.022 → 3.027 Zeilen, `useState` unverändert. Erster Commit `feat:`. Tests +19 (drei Suiten neu: `CookingModeTitleBar.test.js`, `CookingModeTitleBar.css.test.js`, `cookingSessionStatus.test.js`; +3 in `RecipeDetail.parallelCooking.test.js`); `test:ci` 220 Suites, 4.344 Tests. Dashboard: P9 teilweise (ohne Flag offen), M14 gemergt | PR #3656 gemergt (14.11.2026, Merge 506e438, v2.65.0), Deploy-Lauf 2030 erfolgreich; im Browser gemessen (Chromium, gebautes CSS, DOM aus der echten Komponente: iPad 11" quer und hochkant, hochkant mit nur einem Rezept, mini quer, iPhone hochkant), am Gerät nicht geprüft |
| 24 | Lange Schritte, Feinschliff Tablet Punkt 6 (siehe „Lange Schritte (PR 24)“): Zähler unten nur noch ohne Titelzeile, Schrift in Stufen per `src/hooks/useStepCardFit.js`. `RecipeDetail.js` 3.027 → 3.047 Zeilen, `useState` unverändert. Erster Commit `feat:`. Tests +8 (`useStepCardFit.test.js` neu +4, `RecipeDetail.css.test.js` +2, `RecipeDetail.parallelCooking.test.js` +2); `test:ci` 221 Suites, 4.352 Tests. Kein Tech-Check-Befund berührt | PR #3657 gemergt (14.11.2026, Merge 64713c4, v2.66.0), Deploy-Lauf 2031 erfolgreich; im Browser gemessen (Chromium, gebautes CSS, DOM aus der echten Komponente: iPad 11" quer und hochkant, 13" quer, mini quer, 11" quer ohne Flag), am Gerät nicht geprüft |
| 25 | Ein Rezept quer und Sheet, Feinschliff Tablet Punkte 7 und 8 (siehe „Ein Rezept quer und Sheet (PR 25)“): `showCookingCarousel` nur mit weiteren Rezepten, Sheet auf dem Tablet zentriert (`CookingAddRecipeSheet.css`). Kommentare in `RecipeDetail.js`, `RecipeDetail.css` und `CookingSessionCarousel.js` angepasst. Erster Commit `feat:`. Tests: in `RecipeDetail.parallelCooking.test.js` drei Tests für das neue Verhalten umgeschrieben (quer mit einem Rezept volle Breite; „+“ in der Titelzeile statt der leeren Spalte; Drehen mit einem Rezept), `CookingAddRecipeSheet.css.test.js` neu (+3); `test:ci` 222 Suites, 4.355 Tests (nach dem Zusammenführen mit main, Weinbegleitung PR 1 bis 4: 232 Suites, 4.556 Tests). Kein Tech-Check-Befund berührt | PR #3658 gemergt (14.11.2026, Merge ad73287, v2.73.0), Deploy-Lauf 2038 erfolgreich; im Browser gemessen (Chromium, gebautes CSS, DOM aus der echten Komponente: iPad 11" quer mit einem Rezept, Sheet auf dem 11" quer und hochkant und auf dem iPhone), am Gerät nicht geprüft |
| 26 | Timer anderer Schritte ohne Flag (Tech-Check P9, Rest): Ohne Rollen-Flag gibt es keine Titelzeile; die Chip-Zeile (`CookingTimerChips`, aus `CookingModeTitleBar` herausgelöst, Aussehen unverändert) steht dann allein über dem Fortschritt, sobald ein Timer auf einem anderen Schritt läuft oder abgelaufen ist: Handy hochkant und Tablet als eigenes Flex-Kind (order 0), Handy quer als oberste Zeile der Schritt-Spalte (`cooking-mode-has-timer-chips` schiebt Fortschritt und Karussell eine Zeile tiefer). Mit Flag unverändert (Titelzeile bzw. Schiene). `RecipeDetail.js` 3.128 → 3.135 Zeilen, `useState` unverändert. Erster Commit `feat:`. Tests +4 in `RecipeDetail.parallelCooking.test.js` (drei Layouts ohne Flag, mit Flag keine doppelten Chips); neuer Bildschirm `kochmodus-timer-anderer-schritt` in `scripts/screenshots/capture.js`. Dashboard: P9 | PR #3777 (offen, Branch claude/eager-tesla-l4jo4l, Commit 139b0a2); test:ci 287 Suites, 5.346 Tests; Screenshots vorher und nachher (Handy hell und dunkel), quer und Tablet hochkant einmal gezielt im Browser geprüft (Chromium, Emulator-Testdaten), am Gerät nicht geprüft |

Nach jedem PR: Tabelle hier nachziehen. Berührt ein PR einen Tech-Check-Befund (mindestens PR 1: A1),
das Dashboard nach `CLAUDE.md` aktualisieren.

Umsetzungsnotizen PR 1: Der Provider sitzt in `App.js` innerhalb von `FollowProvider`. Ein Takt (1 s) rechnet
die Restzeit aller laufenden Timer aus `endTime`, `visibilitychange` gleicht nach Bildschirmsperre ab.
`RecipeDetail` holt die Timer über `useCookingSession()`; ohne Provider (Tests, Einbettungen) legt der Hook einen
lokalen Speicher an, der wie früher mit der Komponente endet, und `RecipeDetail` rendert den Alarm-Dialog dann
selbst. Neu im Verhalten: Ein Timer läuft nach dem Verlassen des Rezepts weiter, der Alarm kommt auf jeder
Seite, die Benachrichtigung nennt den Rezeptnamen, mehrere abgelaufene Timer stehen gemeinsam im Dialog (bisher
ging jeder weitere verloren), und der Bildschirm bleibt wach, solange ein Timer läuft, auch außerhalb des
Kochmodus. Ein abgelaufener Timer zeigt sein Häkchen am Schritt, bis man ihn zurücksetzt oder die App neu lädt.
Der Dialog hat ein eigenes Stylesheet (`CookingAlarmModal.css`, Tokens `--color-alarm`, `--color-alarm-strong`,
`--color-on-alarm`); dadurch minimal anders: Titel `#e53935` statt `#d32f2f`, Beschriftung im hellen Modus `#666`
statt `#555`. Baselines in `colorTokenPolicy.test.js` gesenkt (`RecipeDetail.css` 162 → 156, `darkMode.css`
1.019 → 1.017). `RecipeDetail.js` 3.104 → 2.850 Zeilen, `useState` 79 → 76. Tests: +4 in
`RecipeDetail.timer.test.js` (die zwei zum Weiterlaufen und zum Alarm ohne offenes Rezept schlagen mit dem alten
`RecipeDetail` fehl), +4 in `src/contexts/CookingSessionContext.test.js`. Nicht am Gerät geprüft, vor allem nicht
Ton und Benachrichtigung bei gesperrtem iPhone (iOS-PWA).

Umsetzungsnotizen PR 2: Kochmodus, Schritt und Portionen bleiben State in `RecipeDetail` (sie stecken in vielen
Effekten). Die Sitzung spiegelt sie stattdessen: Sie führt je Rezept `stepIndex` und `servingMultiplier`
(`sessionRecipes`), `RecipeDetail` schreibt Änderungen mit und stellt sie beim Öffnen eines Rezepts der Sitzung
wieder her (dann direkt im Kochmodus). Das gilt auch, wenn man ein geparktes Rezept über das Kochbuch neu öffnet.
Geöffnet wird über `onOpenRecipe` des Providers: `App.js` setzt `selectedRecipe` auf die aktuelle Fassung aus
`recipes`, ohne Kartenübergang; als Aufruf gezählt (`logRecipeCall`) wird nur ein neu dazugenommenes Rezept,
nicht das Hin- und Herwechseln. Die Snackbar ist `UndoSnackbar` mit eigenem Text und „Zurück“ (6 s). `RecipeDetail`
bekommt die offene Festtafel als Prop `menu` (`selectedMenu`). Daran hängt eine Verhaltensänderung: Portionen
schreibt nur noch ein Rezept der offenen Festtafel ins Menü. Bisher tat das jedes angezeigte Rezept, auch ein
verknüpftes; neu dazugenommene sollen dort keine Spuren hinterlassen (`getMenuRecipeIds` in
`src/utils/menuSections.js`). Ohne Rezept-Leiste (PR 3) kommt man zu einem geparkten Rezept über „Zurück“, über
„Kochmodus beenden“ beim Rezept vorn (das nächste rückt nach) oder indem man es im Kochbuch neu öffnet; deshalb
bleibt das Flag bis PR 3 aus. `RecipeDetail.js` 2.850 → 2.917 Zeilen, `useState` 76 → 77 (Tech-Check A1: Sheet und
Sitzungslogik liegen außerhalb, in `RecipeDetail` nur die Anbindung). Tests: +9 in
`src/contexts/CookingSessionContext.test.js`, +7 in `src/components/RecipeDetail.parallelCooking.test.js`; `test:ci`
188 Suites, 3.900 Tests. Nicht am Gerät geprüft.

Umsetzungsnotizen PR 3: Die Leiste (`src/components/CookingSessionDock.js`) liest die Sitzung und sortiert mit
`sortByNextDue`. Im Kochmodus rendert `RecipeDetail` sie als letzte Zeile (`placement="inline"`, ohne das Rezept vorn);
dann trägt der Inhalt die Klasse `cooking-mode-has-dock`, und das Zutaten-Sheet wird 72 px kürzer. Tippen ruft
`swapWith` der Sitzung: Das Rezept vorn parkt mit Schritt und Portionen, auch wenn es vorher nicht in der Sitzung
war (sofern Platz ist). Außerhalb rendert `App.js` sie fest über der Bottom-Navigation (`placement` `bar` bzw.
`pill`, je nach `PILL_TAB_KEYS` aus `BottomNavigation.js`); solange sie sichtbar ist, setzt sie
`--cooking-dock-space` (76 px) am Root, das `App.css` beim Innenabstand unten der Listen und bei den schwebenden
Knöpfen der vollen Leiste einrechnet. Die Eckknöpfe neben der Pille liegen unterhalb der Leiste und bleiben, wo sie
sind. Entfernen nutzt `useSwipeToDelete` und `useUndoableDelete` wie die Netzwerk-Seite: Der Chip verschwindet
sofort, `removeFromSession` läuft nach 6 s oder beim Verlassen der Ansicht; Timer des Rezepts laufen weiter. Neue
Tokens: `--color-cooking-dock`, `--color-cooking-dock-chip`, `--color-on-cooking-dock`,
`--color-cooking-dock-muted`, `--color-on-accent`. Das Vorschaubild kommt aus `src/utils/recipeThumbnail.js`
(auch im Sheet). `RecipeDetail.js` 2.917 → 2.934 Zeilen, `useState` unverändert 77. Tests: +8 in
`src/components/CookingSessionDock.test.js`, +3 in `src/contexts/CookingSessionContext.test.js`, +1 in
`src/components/RecipeDetail.parallelCooking.test.js`. Nicht am Gerät geprüft, vor allem nicht die Lage über der
Pille und den Eckknöpfen.

Umsetzungsnotizen PR 4: `App.js` gibt dem Provider `persistForUserId` (nur mit Flag, nicht für Gäste) und die
sichtbaren `recipes`. Gespeichert wird unter `cookingSession_<uid>`: die Rezepte als ID mit Schritt und Portionen,
die Timer ohne Restzeit (die folgt aus `endTime`), dazu `savedAt`. Geschrieben wird nur, wenn sich Rezepte,
Schritte oder Timer ändern, nicht bei jeder Sekunde. Beim Start werden die Timer sofort eingesetzt und abgeglichen
(abgelaufene klingeln), die Rezepte erst, sobald die Rezeptliste sie kennt; bis dahin bleiben sie gespeichert.
Älter als 12 Stunden: verworfen. Ein anderer Nutzer auf demselben Gerät beginnt mit leerer Sitzung, die des
vorigen bleibt in dessen Speicher. iOS lässt Ton nur nach einer Geste zu: Nach dem Start legt das erste Tippen
(`touchend`/`click`) den `AudioContext` an, solange ein Timer läuft; vorher bleibt ein Alarm stumm, der Dialog
kommt trotzdem. Automatisch parken: `RecipeDetail` merkt sich je Rezept den letzten Zustand und ruft beim
Verlassen (Cleanup bei Rezeptwechsel oder Unmount) `parkIfTimerRunning`. Die Sitzung merkt sich, welche Rezepte
ausdrücklich herausgenommen wurden (`leaveSession`, `removeFromSession`); diese parken nicht wieder von selbst,
bis man sie erneut dazunimmt. „Fertig“: `switchTo` und `swapWith` setzen den Schritt auf den frühesten mit
abgelaufenem Timer, bevor das Rezept öffnet. `RecipeDetail.js` 2.934 → 2.948 Zeilen, `useState` unverändert 77.
Tests: +9 in `src/contexts/CookingSessionContext.test.js`, +2 in
`src/components/RecipeDetail.parallelCooking.test.js`. Nicht am Gerät geprüft, vor allem nicht das Verhalten der
iOS-PWA nach einem Neustart.

Umsetzungsnotizen PR 5: `getRecentlyCookedRecipeIds` in `src/utils/recipeCookDates.js` liest höchstens 20
Kochdaten des Nutzers, neueste zuerst, und gibt jede Rezept-ID einmal zurück. Dafür gibt es einen neuen Index auf
`cookDates` (userId aufsteigend, date absteigend); er wird beim Deploy angelegt und braucht danach einige
Minuten, bis er aufgebaut ist. Bis dahin schlägt die Abfrage fehl, das Sheet zeigt den Abschnitt dann einfach
nicht. Geladen wird erst, wenn das Sheet aufgeht. Die Regeln erlauben das Lesen der Kochdaten schon (Mitglieder),
es gibt keine neue Collection. Am Tech-Check K3 ändert das nichts: `getAllCookDatesForUser` liest weiter ohne
`limit`. Tests: +3 in `src/utils/recipeCookDates.test.js`, +3 in
`src/components/CookingAddRecipeSheet.test.js`. Nicht am Gerät geprüft.
Umsetzungsnotizen zu den Nacharbeiten (PR #3572): Die Leiste (`CookingSessionDock.css`) nutzt nur noch allgemeine Tokens; `--color-cooking-dock`,
`--color-cooking-dock-chip`, `--color-on-cooking-dock` und `--color-cooking-dock-muted` sind aus `tokens.css` entfernt
(`--color-on-accent` bleibt für die orangen Chips). Im Kochmodus trennt eine feine Linie (`--color-border-subtle`) die Leiste
vom Zutaten-Sheet; außerhalb hebt sie sich mit Rand und weicherem Schatten von der Seite ab, weil sie jetzt dieselbe Farbe
wie der Seitenhintergrund hat. Der weiße Ring um die Vorschaubilder entfällt. Höhen: Mit Leiste ist das Sheet
`calc(min(34dvh, 280px) - env(safe-area-inset-bottom))` hoch, Innenabstand unten 1rem: genau die Listenhöhe ohne Leiste,
denn den Abstand zur Home-Leiste übernimmt die Leiste. Das Karussell (`flex: 1`) wird damit um die Leistenhöhe (73 px) kürzer.
Gemessen in Chromium bei 390 × 844 (ohne safe-area): Karussell 464 → 391 px, Zutaten-Sheet 208 → 280 px, Schrift 30,4 → 25,6 px;
ein langer erster Schritt (rund 160 Zeichen) passte vorher nicht in die Karte, jetzt schon. Icon: neuer Schlüssel in
`DARK_MODE_ICON_ROWS` und in der Standardgruppe Kochmodus (`src/utils/buttonIconRows.js`), Standard `defaultIcon('potPlus')` in
`DEFAULT_BUTTON_ICONS` (Dunkelmodus-Variante über `DEFAULT_ICON_NAMES`). Wer die Gruppen der Button-Icons schon gespeichert
hat, findet die neue Zeile unter „Sonstiges“ (`reconcileButtonIconGroups`) und kann sie in die Gruppe Kochmodus ziehen.
`RecipeDetail` leitet das Icon aus den geladenen Button-Icons ab, ohne eigenen State, und blendet es bis zum Laden aus wie die
anderen einrichtbaren Icons. `RecipeDetail.js` 2.948 → 2.955 Zeilen, `useState` unverändert 77. Tests: +2 in
`src/components/RecipeDetail.parallelCooking.test.js` (Knopf ohne Text mit Standard-Icon; eingerichtetes Icon), +3 in
`src/utils/defaultButtonIcons.test.js` (Symbol in Light und Dark, Standardwerte, Zeile in der Gruppe Kochmodus), +2 in
`src/components/RecipeDetail.css.test.js` (Sheet-Höhe und kleinere Schrift mit Leiste), +2 in der neuen
`src/components/CookingSessionDock.css.test.js` (App-Hintergrund; nur Tokens, die es in Light und Dark gibt). Geprüft per
Screenshot des echten DOM mit dem echten CSS (Chromium, Light und Dark, vorher und nachher), nicht am Gerät.

Umsetzungsnotizen PR 7 (Knopf im FAB-Look): Der Wunsch kam nach dem Merge von PR #3572, der Commit dazu lag erst danach auf
dem Branch und kam deshalb nicht in `main`; er läuft als eigener PR auf der aktuellen `main`. Der Knopf ist ein eigener Baustein
(`src/components/CookingAddRecipeButton.js` mit `CookingAddRecipeButton.css`); `RecipeDetail` rendert nur noch
`<CookingAddRecipeButton icon loaded onClick />`. Der Druckzustand (Klasse `pressed` über Touch- und Maus-Ereignisse wie bei den
FABs) liegt im Baustein, nicht in `RecipeDetail` (Tech-Check A1): `useState` in `RecipeDetail.js` unverändert 77. Die Werte der
FABs sind nicht geteilt, sondern nachgebaut: `.edit-fab-button` und die anderen FABs in `RecipeDetail.css` bzw.
`DeleteFabButton.css` wiederholen jeweils den ganzen Block. Der Knopf nutzt dafür die Tokens, die den FAB-Werten entsprechen
(`--color-surface`, `--color-text`, `--color-border`, wie `.kueche-fab-button`); `CookingAddRecipeButton.css.test.js` hält Form,
Schatten, Übergang, Druck-Animation, mobile Größe und die Farben in Light und Dark gegen `.edit-fab-button` und `darkMode.css`
gleich (Gegenprobe: vier absichtliche Abweichungen schlagen fehl). Im Browser gemessen (Chromium, 390 × 844, Light und Dark):
Größe, Fläche, Rand, Schatten, Opazität, Übergang und der gedrückte Zustand (64 × 64 px, `scale(1.15)`, größerer Schatten)
stimmen mit dem echten Edit-FAB überein. Folge: Die Titelzeile ist mobil 12 px höher als mit dem 44-px-Knopf, das
Schritt-Karussell entsprechend kürzer. Der Knopf ist erst sichtbar, wenn die Button-Icons geladen sind; die Tests in
`RecipeDetail.parallelCooking.test.js` warten dafür in `enterCookingMode()`. Tests: +6 in
`src/components/CookingAddRecipeButton.test.js` (Icon ohne Text, Text-Icon, unsichtbar bis geladen, Klick, Druck-Animation mit
Maus und Touch), +7 in `src/components/CookingAddRecipeButton.css.test.js`. Nicht am Gerät geprüft.

Umsetzungsnotizen PR 9 (Querformat, Q2): Die Schiene (`src/components/CookingSessionRail.js` mit `.css`) liest die Sitzung
wie die Leiste und zeigt die Rezepte in der Reihenfolge von `sessionRecipes`; die bleibt beim Tauschen schon stabil, weil
`swapWith` das Rezept vorn an seinem Platz ersetzt. Für das Rezept vorn nimmt sie Rezept und Schritt live aus `RecipeDetail`.
`RecipeDetail` rendert sie im Querformat mit dem Flag als erste Spalte; die Klasse `cooking-mode-has-rail` macht die
Zutatenspalte schmaler, der Tausch-Handler ist für Leiste und Schiene derselbe. `chipStatus` aus der Leiste liegt jetzt als
`cookingStatus` in `src/utils/cookingSessionStatus.js`. Gemessen in Chromium mit dem echten CSS bei 734 × 393 (iPhone 15 quer
ohne die seitlichen Ränder): Schiene 76 px, Zutaten 250 px (vorher 279), Schritte 408 px (vorher 455); die Lasche hat in
Light und Dark genau die Farbe der Zutatenspalte (`--color-surface-card`). Sechs Rezepte: je 51 px hoch, ohne Scrollen bei
393 und 375 px Höhe. Linksswipe mit `maxOffset` 70: Das Rezept gleitet ganz hinaus, der Papierkorb steht mittig.
Beim Messen aufgefallen: In der Leiste blieb die Fläche zum Entfernen nach dem Linksswipe unsichtbar und nicht antippbar
(`opacity: 0` und `pointer-events: none` aus der Grundregel in `DeleteRowButton.css`; die anderen Listen schalten sie über
`.swipe-delete-active` frei, die Leiste tat es nicht). Die Tests waren trotzdem grün, weil jsdom kein CSS anwendet. Behoben in
`CookingSessionDock.css`; solange die Fläche offen ist, bekommt der Chip den App-Hintergrund, damit Name und Status nicht auf
Rot stehen. In Ruhe bleiben die Chips ohne Fläche. `RecipeDetail.js` 2.950 → 2.967 Zeilen, `useState` unverändert 77 (am
Dashboard nichts zu ändern, wie bei PR 2 bis 8). Tests: +11 in der neuen `src/components/CookingSessionRail.test.js`, +5 in der
neuen `src/components/CookingSessionRail.css.test.js`, +3 in `src/components/RecipeDetail.parallelCooking.test.js`
(Querformat), +1 in `src/components/CookingSessionDock.css.test.js`. Nicht am Gerät geprüft.

Umsetzungsnotizen PR 10 (iPad quer, I4): `RecipeDetail` rendert auf dem iPad quer mit dem Flag statt der Leiste das Karussell
(`src/components/CookingSessionCarousel.js` mit `.css`); der Inhalt bekommt die Klasse `cooking-mode-split`, die ihn in
`RecipeDetail.css` fest über den ganzen Bildschirm legt (Raster: links das Karussell über alle Zeilen, rechts Titelzeile,
Fortschritt, Schritt-Karussell und Zutaten-Sheet; die Hochformat-Regeln gelten weiter). Die Schrittkarte richtet sich dort nach
der Spalte statt nach `100vw` und ihrer Grenze von 398 px. Das Karussell liest die Sitzung wie Leiste und Schiene, Status und
Timer aus `cookingStatus` (jetzt mit dem Timer selbst, für den Restzeit-Balken), den Schritt aus dem neuen `currentStep`
(beides `src/utils/cookingSessionStatus.js`). Sichtbarkeit der Karten über `IntersectionObserver` (ohne ihn keine Pille).
`swapWith` hat die Option `inPlace`: Das Rezept vorn tauscht mit dem gewählten den Platz in `sessionRecipes`; Leiste und Schiene
rufen es weiter ohne, ihre Reihenfolge bleibt. Gemessen in Chromium mit dem echten CSS (DOM aus den Tests, 1194 × 834): Spalten
513 und 681 px, zwei Karten je 371 px, kompakt 221 px (die vierte schaut 55 px heraus), Schrittkarte 649 px breit, Schrift 30 px,
Karten-Schritt 26 bzw. 21 px; bei 1133 × 744 (iPad mini) 487 | 646 px; bei 1376 × 1032 Karten 282 px. `RecipeDetail.js` 2.967 →
2.996 Zeilen, `useState` unverändert 77 (am Dashboard für A1 nichts zu ändern, wie bei PR 2 bis 9). Tests: +10 in der neuen
`src/components/CookingSessionCarousel.test.js`, +8 in der neuen `src/components/CookingSessionCarousel.css.test.js`, +5 in der
neuen `src/hooks/useTabletLandscape.test.js`, +3 in `src/contexts/CookingSessionContext.test.js`, +5 in
`src/components/RecipeDetail.parallelCooking.test.js` (iPad quer). Nicht am Gerät geprüft.

Umsetzungsnotizen PR 13 (Schiene gegenüber der Kamera): `RecipeDetail` liest die Kameraseite (`src/hooks/useLandscapeCameraSide.js`),
gibt der Schiene `side` und dem Inhalt mit der Schiene rechts die Klasse `cooking-mode-rail-right` (`viewport-fit=cover` wurde nach dem Test am Gerät wieder entfernt, siehe Entscheidungen; die folgenden Maße und Tests dazu sind überholt). Die Schiene
rechts steht per `order: 1` hinter den Spalten, im DOM weiter vorn (Vorlesereihenfolge: erst die Rezepte am Herd). Die Abstände
kommen aus `env(safe-area-inset-*)`: ohne `cover` 0, alles wie vorher. Gemessen in Chromium mit dem echten CSS, DOM aus den Tests
und den Abständen des iPhone 15 Pro quer per CDP (`Emulation.setSafeAreaInsetsOverride`: links und rechts 59, unten 21) bei
852 × 393: Schiene 76 px am Rand, Kreise 56 px, 13 px vom Displayrand (vorher 59 + 19 = 78 px); Zutaten innen 254 px (vorher 214),
Schritte innen 383 px (vorher 364), auf beiden Seiten gleich; „Nächster Schritt“ und „+“ 33 bzw. 21 px über der Unterkante.
Fünf Rezepte: Liste 298 px hoch, drei ganz zu sehen, das vierte schaut heraus; drei passen ohne Scrollen. Ohne Abstände
(734 × 372, wie heute ohne `cover`) dieselben Maße wie in PR 9 (Schiene 76, Zutaten 250, Schritte 408 px). Die Rundungen der
Displayecken (55 pt, als Kreisbogen angenommen) schneiden weder Kreise noch „+“; der Hinweis oben sitzt deshalb 10 px tiefer.
Das iPad-Karussell nutzt jetzt denselben Hook für die Sichtbarkeit (`src/hooks/useOffscreenItems.js`), `pickJumpTarget` liegt in
`src/utils/cookingSessionStatus.js`, der Pfeil in `src/components/icons/ArrowVerticalIcon.js`; sein Verhalten ist unverändert
(seine Tests unverändert grün). `RecipeDetail.js` 3.013 → 3.022 Zeilen, `useState` unverändert 77 (am Dashboard für A1 nichts zu
ändern, wie bei PR 2 bis 12; kein Tech-Check-Befund berührt). Tests: +7 in der neuen `src/hooks/useLandscapeCameraSide.test.js`,
+5 in der neuen `src/hooks/useViewportFitCover.test.js` (einer davon führt das Skript aus `index.html` aus; mit dem alten Skript
rot), in `CookingSessionRail.test.js` +4/-1, in `CookingSessionRail.css.test.js` +5/-2, +5 in
`RecipeDetail.parallelCooking.test.js`, +3 in `RecipeDetail.css.test.js`; `test:ci` 206 Suites, 4.111 Tests. Nicht am Gerät geprüft.

Umsetzungsnotizen PR 18 (iPad hochkant, T1): `RecipeDetail` liest die Lage aus `useTabletOrientation` und leitet drei Werte ab:
`tabletCookingLayout` (Tablet mit Flag, quer oder hochkant: Kochmodus-Knopf auf dem Rezeptbild, App-Header im Kochmodus aus),
`showCookingCarousel` (quer immer, hochkant nur mit einem weiteren Rezept der Sitzung) und `showTabletFullWidth` (hochkant ohne
weitere Rezepte). Die Breite der linken Spalte bleibt die Regel aus PR 10; hochkant ergibt sie 360 px. `CookingSessionCarousel`
bekommt `portrait`: hochkant ab drei Karten `cooking-carousel--fill` (alle teilen sich die ganze Höhe, auch kompakt), kompakt
erst ab vier. Bis zwei Karten bleibt es wie quer bei der halben Höhe. Die Schrittkarte wird nach einem Wechsel der Spaltenbreite
(gedreht, Karussell kommt oder geht) wieder mittig ausgerichtet: Der Effekt dafür hängt jetzt auch an `tabletOrientation` und
`showCookingCarousel`. Ob Safari nach dem Drehen ohnehin neu einrastet, ist nicht geprüft; die Ausrichtung schadet dann nicht.
Gemessen in Chromium mit dem gebauten CSS, DOM aus einem vorübergehenden Test mit dem echten `RecipeDetail` und Abstand oben
24 px per CDP: 834 × 1194 mit drei weiteren Rezepten Spalten 360 | 474 px, Karten je 355 px (Schritt 26 px), Schrittkarte 442 px
(Schrift 30,4 px), Zutaten zweispaltig; mit fünf weiteren je 208 px, kompakt (21 px), Liste ohne Scrollen, keine Pille; mit
nur einem Rezept fixiert über den Bildschirm, Schrittkarte 802 px, Zutaten zweispaltig. 744 × 1133 (iPad mini): 360 | 384 px,
eine Karte 509 px (halbe Höhe), Zutaten einspaltig, „+“ 56 px wie auf dem Handy. 1194 × 834 als Gegenprobe: wie in PR 10
(513 | 681 px, kompakt 214 px). Der bisherige Test „turned upright, the iPad shows the dock again instead of the carousel“
beschrieb das alte Verhalten (hochkant die Leiste) und ist absichtlich umgeschrieben: Hochkant bleibt das Karussell.
`RecipeDetail.js` 3.003 → 3.010 Zeilen, `useState` unverändert 77 (am Dashboard für A1 nichts zu ändern). Tech-Check M12 weiter
teilweise: Einstieg jetzt auf dem iPad quer und hochkant mit Flag, ohne Flag und am Desktop weiter nicht. Nicht am Gerät geprüft.

## Offen

Am Gerät getestet laut Rückmeldung vom 07.11.2026 („Tests waren erfolgreich“, ohne Einzelaufstellung): iPad hochkant
(PR 18: Drehen, Wechsel volle Breite/zwei Spalten, Lasche, iPad mini), Schiene am Rand (-90, „+“, Einrasten, Hinweis auf fällige
Rezepte, Linksswipe, Schritte per Wischen, quer verlassen), Karussell iPad quer (Linksswipe, Einrasten, Pille, Magic Keyboard),
Schiene PR 9, Aufteilung der Höhe mit Leiste (56-px-Knopf bleibt), Abgleich mit zwei Geräten, Timer-Push bei gesperrtem iPhone
(Tech-Check P8). Falls einer dieser Punkte doch nicht dabei war, hier wieder aufnehmen.

- **Feinschliff Tablet** (Entwurf 13.11.2026, Leinwand siehe oben; Auftrag „perfektioniere das Multicook-Layout auf dem
  Tablet“): acht Punkte, einzeln zu entscheiden; alle nur Tablet mit Flag, sofern nicht anders gesagt. **Stand 14.11.2026:
  (1), (4) und (5) mit PR 22 umgesetzt (v2.64.0), (2) und (3) mit PR 23 (v2.65.0), (6) mit PR 24 (v2.66.0), (7) und (8) mit
  PR 25 (siehe „Entschieden“, dort auch die Abweichungen); alle live seit v2.73.0. Am Gerät zu prüfen: alles davon, vor allem
  die Schriftstufen (24 px vom Herd aus lesbar?), die Timer-Chips auf dem iPhone und das zentrierte Sheet mit Tastatur.**
  (1) Karussell `clamp(360px, 31vw, 440px)` statt `clamp(360px, 43vw, 560px)`: 11" quer 370 | 824 px statt 513 | 681, die
  Schrittkarte vorn fasst rund 46 statt 38 Zeichen pro Zeile; hochkant auf dem 11" unverändert 360, auf dem 13" hochkant 360
  statt 440.
  (2) Titelzeile wie eine Karussell-Karte: Bild 52 px, Name 24 px, „Schritt x von y“, „+“ 56 px (heute 17 px, ohne Bild und
  Schritt, „+“ 44 px).
  (3) Timer anderer Schritte des Rezepts vorn als Chip in der Titelzeile, Tippen springt zum Schritt; hochkant in einer eigenen
  Zeile darunter. Höchstens zwei, fällige zuerst. Logik wie `cookingStatus`, nur je Schritt und ohne den aktuellen.
  (4) Timer-Knopf in der Schrittkarte 48 px hoch mit Dauer („▶ 5 Min.“), Stopp 44 px, rechts oben, der Text fließt darum
  herum; Häkchen in dunklerem Grün (#2e7d32, 4,5 : 1).
  (5) Restzeit im Karussell 28 px statt 16; quer teilen sich bis vier Karten die Höhe wie hochkant (heute bei drei Karten unten
  65 px leer).
  (6) Zähler „Schritt x von y“ unten in der Schrittkarte entfällt (steht in der Titelzeile, 4rem Innenabstand unten weniger),
  Schrift in drei Stufen 30 / 27 / 24 px, gemessen nach dem Rendern. Kapazität 11" quer mit Timer-Knopf geschätzt: rund
  300 / 390 / 510 Zeichen; vor der Umsetzung im Browser mit dem echten CSS nachmessen.
  (7) Ein Rezept quer: volle Breite wie hochkant (`cooking-mode-tablet-full`); kehrt „iPad quer mit nur einem Rezept“ um.
  (8) „Was kochst du dazu?“ auf dem Tablet zentriert statt als Bottom-Sheet über die ganze Breite: 560 px, oben verankert,
  Inhalt und Weichzeichner wie bisher.
  Beim Entwurf neu entdeckt, nicht nur auf dem Tablet: zu (3) Ein laufender Timer des Rezepts vorn ist nach dem Weiterblättern
  nirgends zu sehen (`activeTimers` nur in seiner Schrittkarte; Leiste und Karussell zeigen das Rezept vorn nicht, nur die
  Schiene im Handy-Querformat). Zu (4) Start 27 × 27 px, Stopp 24 × 24 px (unter 44 px), Häkchen #4caf50 auf #f5f0eb 2,5 : 1,
  auch auf dem Handy. Im Tech-Check als M14 (mit PR 22 behoben) und P9 (mit PR 23 teilweise: für alle mit dem Flag; ohne Flag
  gibt es keine Titelzeile, dort fehlte die Anzeige weiter; mit 26 auch ohne Flag, PR #3777 offen).
- **iPad quer ohne Flag am Gerät** (PR 19, PR 21): Kochmodus über die volle Breite. Seit PR 21 auf dem 13" quer höchstens rund
  69 Zeichen pro Zeile, auf dem 11" und mini quer volle Breite (71–75). Am Gerät offen: Liest sich das so? Scrollen auf dem 13"
  im Safari-Tab Schritte um 600 Zeichen (gemessen fehlen 6 px)?
- **Lange Schritte im Split quer** (mit Flag; gemessen 12.11.2026 in Chromium mit dem echten CSS, Testaufbau ohne Titelzeile,
  mit ihr also eher früher): Die rechte Spalte fasst 38 Zeichen pro Zeile (11") bzw. 45 (13"); ab rund 290 Zeichen (11") bzw.
  450 (13") scrollt die Schrittkarte. Belegt das Risiko aus PR 20 mit Zahlen. Denkbar: kleinere Schrift für lange Schritte,
  schmaleres Karussell quer oder quer wieder 2 : 1. Am Gerät prüfen, wie oft das bei echten Rezepten vorkommt. Vorschlag dazu im
  Entwurf „Feinschliff Tablet“, Punkte 1 und 6. Punkt 1 mit PR 22 umgesetzt: Die Schrittkarte scrollt auf dem 11" quer ab 286 statt
  217 Zeichen, auf dem 13" ab 492 statt 422 (gemessen mit Titelzeile, deshalb unter den Werten oben). Punkt 6 mit PR 24: mit
  Schriftstufen ab rund 525 (11") bzw. 835 Zeichen (13"). Am Gerät prüfen, ob 24 px am Herd noch gut lesbar sind.
- **Querformat auf Android** (PR 21, Tech-Check M13): Bis PR 21 hielt das Manifest die installierte App auf Android im
  Hochformat, Schiene, Karussell und Tablet-Kochmodus quer waren dort nicht erreichbar. Installierte Apps übernehmen die
  Änderung erst, wenn Chrome sie aktualisiert. Nicht am Gerät geprüft.
- **Abgleich zwischen Geräten** (PR 12): `firestore.rules` für `cookingSessions` nicht im Emulator geprüft (nur durch
  `securityDocsPolicy.test.js` gedeckt). Offen, ob Portionen und Timer mit synchronisiert werden sollen. Bei gleichzeitiger
  Änderung auf zwei Geräten gewinnt der spätere Schreibvorgang ganz (kein Zusammenführen je Rezept).
- **Freigabe für andere Rollen:** wann und für wen, offen (der Schalter bleibt bis dahin aus). Nach den erfolgreichen Tests am
  Gerät der größte verbleibende Punkt.
- **Zurückdrehen beendet den Kochmodus:** gewollt und per Test festgeschrieben (`RecipeDetail.cooking-mode-layout.test.js`,
  „deactivates cooking mode after rotating back to portrait“), auch wenn der Kochmodus vorher im Hochformat an war. Mit
  mehreren Rezepten landet man danach im Rezeptdetail ohne Leiste; die Sitzung bleibt. Ob das mit Sitzung so bleiben soll, offen.
- **Priorität** gegenüber dem Follow-Feature: offen.

Zurückgestellt (kein Handlungsbedarf, solange niemand danach fragt):

- **Leiste unter dem Header scrollt weg** (PR 8): Sie sitzt im Fluss, nicht sticky. Bei langen Listen ist ein ablaufender Timer
  dann erst nach dem Hochscrollen sichtbar (der Alarm-Dialog kommt trotzdem). Sticky unter dem Header wäre die Alternative; Höhe
  des Headers und sein Ausblenden beim Scrollen (`headerVisible`) müssten dann zusammenpassen.
- **Parken ohne neues Rezept** (V2, Parken-Knopf in der Lasche): nicht gewählt. Wird nötig, wenn man ein Rezept
  parken will, ohne gleich ein anderes zu öffnen.
- **Leiste im Rezeptdetail ohne Kochmodus und in der Festtafel-Detailansicht:** dort fehlt sie, weil es keine
  Bottom-Navigation gibt.
- **Sheet „Was kochst du dazu?“ im Querformat:** Bottom-Sheet wie im Hochformat, für 393 px Höhe nicht eigens gestaltet.
- **FAB-Formatierung ist mehrfach kopiert:** Jeder FAB wiederholt den ganzen Block (`RecipeDetail.css` dreimal,
  `DeleteFabButton.css`, `Kueche.css` und weitere); der Knopf in der Titelzeile ist nur ein weiterer Nachbau, durch einen
  Test gegen `.edit-fab-button` abgesichert. Ein gemeinsamer Baustein wäre eine eigene Aufräumarbeit, nicht Teil dieses Vorhabens.
- **Alte Branches:** gut 20 `claude/parallel-kochen-*`-Branches auf dem Remote, alle gemergt oder überholt; aufräumen bei Gelegenheit.

## Wichtige Stellen im Code

- Kochmodus, Timer, Wake-Lock, Alarm: `src/components/RecipeDetail.js` (`cookingMode`, `startTimer`,
  `activeTimers`, Unmount-Effekt mit `clearInterval`), Layout `src/components/RecipeDetail.css`
  (Hochformat: `.cooking-mode-active:not(.cooking-mode-landscape)`); Timer-Knopf der Schrittkarte: Dauer per `shortTimerLabel`
  in `RecipeDetail.js`, Farben `--color-timer-*` in `src/tokens.css`, Float auf breiten Karten in `RecipeDetail.css`
- Kochsitzung (Timer, Alarm, Rezepte der Sitzung, Wechsel): `src/contexts/CookingSessionContext.js`; Sheet:
  `src/components/CookingAddRecipeSheet.js`; Leiste: `src/components/CookingSessionDock.js`; Alarm-Dialog:
  `src/components/CookingAlarmModal.js`
- Kochmodus-Lasche: `src/hooks/useCookingModeTabPosition.js`
- Rezeptdetail ein und aus: `src/App.js` (`selectedRecipe`, `handleSelectRecipe`)
- Bottom-Navigation: `src/components/BottomNavigation.js`
- Swipe und Rückgängig: `src/hooks/useSwipeToDelete.js`, `src/hooks/useUndoableDelete.js`,
  `src/components/UndoSnackbar.js`
- Rollen-Flags: `src/utils/userManagement.js`
- Titelzeile im Kochmodus (Name, auf dem Tablet Bild und Schritt, Timer-Chips): `src/components/CookingModeTitleBar.js` und `.css`,
  Chips aus `stepTimerChips` in `src/utils/cookingSessionStatus.js`
- Knopf „Rezept dazunehmen“ (Titelzeile im Kochmodus, FAB-Look): `src/components/CookingAddRecipeButton.js` und `.css`
- Karussell auf dem iPad quer (I4): `src/components/CookingSessionCarousel.js` und `.css`, Erkennung
  `src/hooks/useTabletLandscape.js`, Layout `src/components/RecipeDetail.css` (`.cooking-mode-split`), Tausch an Ort und Stelle
  `swapWith(…, { inPlace: true })` in `src/contexts/CookingSessionContext.js`
- Rezept-Schiene im Querformat: `src/components/CookingSessionRail.js` und `.css`; Status-Anzeige von Leiste und Schiene:
  `src/utils/cookingSessionStatus.js`; Layout im Querformat: `src/components/RecipeDetail.css` (`.cooking-mode-landscape`,
  `.cooking-mode-has-rail`, `.cooking-mode-rail-right`); Seite der Kamera `src/hooks/useLandscapeCameraSide.js`; ohne Abstand zum Displayrand `src/hooks/useViewportFitCover.js`
  (nur beim Drehen, mit Scroll-Versatz auf 0); fällige Rezepte außer
  Sicht (Schiene und iPad-Karussell): `src/hooks/useOffscreenItems.js`, `pickJumpTarget` in `src/utils/cookingSessionStatus.js`
- Einrichtbare Icons (Knopf „Rezept dazunehmen“, `cookingAddRecipe`): `src/utils/buttonIconRows.js` (Zeile und Gruppe),
  `src/utils/defaultButtonIcons.js` (Standard-Symbol), `src/utils/customLists.js` (`DEFAULT_BUTTON_ICONS`)
- Abgleich zwischen Geräten: `src/utils/cookingSessionFirestore.js` (Dokument `cookingSessions/{uid}`), Abo und Schreiben im
  Store von `src/contexts/CookingSessionContext.js`, Tests `CookingSessionContext.sync.test.js`, `cookingSessionFirestore.test.js`
- Festtafel: `src/components/MenuDetail.js` (`onSelectRecipe`); Kochdaten: `src/utils/recipeCookDates.js`
  (`getRecentlyCookedRecipeIds`, Index in `firestore.indexes.json`)
- Tests: `src/components/RecipeDetail.timer.test.js`, `src/components/RecipeDetail.cooking-mode-layout.test.js`,
  `src/components/RecipeDetail.parallelCooking.test.js`, `src/contexts/CookingSessionContext.test.js`,
  `src/components/CookingSessionDock.test.js`, `src/components/CookingAddRecipeSheet.test.js`,
  `src/components/CookingSessionDock.css.test.js`, `src/components/RecipeDetail.css.test.js`,
  `src/utils/recipeCookDates.test.js`, `src/components/CookingAddRecipeButton.test.js`,
  `src/components/CookingAddRecipeButton.css.test.js`, `src/components/CookingSessionRail.test.js`,
  `src/components/CookingSessionRail.css.test.js`, `src/components/CookingSessionCarousel.test.js`,
  `src/components/CookingSessionCarousel.css.test.js`, `src/hooks/useTabletLandscape.test.js`,
  `src/hooks/useLandscapeCameraSide.test.js`, `src/hooks/useViewportFitCover.test.js`
