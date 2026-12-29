# Vorhaben: Weinbegleitung (Menüs und Einzelrezepte)

Tracker nach `CLAUDE.md`. Hier steht, was entschieden, was erledigt und was offen ist.
Zu Beginn jeder Arbeit daran zuerst lesen, nicht auf alte Chats verlassen. Stand: 15.11.2026 (PR 1 bis 6, die Nachbesserungen am Rezept-Sheet und die Kalibrierung der Süße gemergt und deployt; PR 7, „Ein Wein für alles“ mit je einer Weiß- und Rotwein-Option im Kopf, gemergt; Kalibrierung „Auswahl“ für Gänge mit mehreren gleichrangigen Rezepten, z. B. diverse Pizzen, gemergt; PR 8, Rebsorten nach Kulinarik, gemergt; Analyse vom 15.11.2026 mit Vorschlägen W1 bis W10 für die nächste Ausbaustufe, siehe „Offen“ ganz oben; PR 9, W1 Weinprofil-Einblick über die Berechtigung `weinprofilEinblick`, umgesetzt, noch nicht gemergt; 22.11.2026: „Wein dazu“ mehrsprachig über das Vorhaben Mehrsprachigkeit, PR 6c, gemergt (PR #3728), die Weinbegleitung im Menü mit PR 6g; 23.11.2026: die Seite „Weinbegleitung“ mit PR 6o, PR #3767 offen; eigenes Icon für „Hier lieber Bier oder Wasser“ (`weinKeinStil`), PR #3781 gemergt; eingerichtete Icons auch im Menü und eigenes Icon für Süßwein (`weinSuess`), Branch claude/affectionate-mayer-zg3rry, noch kein PR; siehe „Mehrsprachigkeit“ unter „Entschieden“; 17.12.2026: konkrete Weine im Menü als Getränkekacheln statt Weinstil, PR KW, gemergt (PR #3875), siehe „Konkrete Weine im Menü“ unter „Entschieden“ und Offen; 17.12.2026: eigene Weine auch, wo keiner gut passt, und Ladezustand bei fremdem Event, PR KW2, gemergt (PR #3876), offener Punkt (b) entschieden; 17.12.2026: „Ein Wein für alles“ ohne Überlappung im Kopf und ohne doppelten Wein beim Dessert, PR KW2b, gemergt (PR #3878); Weine auf Freigabe-Seiten, PR KW3, PR #3877 offen, offener Punkt (d) entschieden).

**Ziel:** Zu einem Menü (Festtafel) schlägt die App pro Gang einen passenden Weinstil vor, mit bis zu
zwei Alternativen, einer kurzen Begründung und einem Quellenlink. Dazu gibt es den Modus „Ein Wein für
alles“ (seit PR 7 je eine Weiß- und eine Rotwein-Option für alle Gänge). Jede Rezeptseite zeigt den
passenden Weinstil zum einzelnen Gericht. Empfohlen werden nur Weinstile mit Rebsorten-Beispielen, nie
konkrete Flaschen, Erzeuger, Jahrgänge oder Preise.

**Konzept für Menschen:** https://claude.ai/artifact/5DEpHodccZomvc4QphShNP

**Designentwürfe:** https://claude.ai/artifact/P83hL2onNBiX1k9LpuSbQC (drei Varianten für Rezept- und
Menüansicht, dazu die Zustände). Keine Mockups im Repo.

## Entschieden

| Thema | Entscheidung |
|---|---|
| Architektur | Gericht-Profil `recipes/{id}.weinprofil` schätzt ein Callable per Gemini (nur Werte aus festen Listen, nie Weinnamen), nur bei Bedarf, gecacht über `inputHash`. Wissensbasis statisch und versioniert im Repo (`src/data/weinbegleitung/`), keine Firestore-Collection. Engine als reine Client-Funktion (`src/utils/weinbegleitung/`). Menü: Snapshot `menus/{id}.weinbegleitung`. Einzelrezept: kein Snapshot, die Empfehlung entsteht beim Anzeigen. Anzeigen löst nie einen KI-Aufruf aus. |
| Sheet-Nachbesserung (14.11.2026, Eigentümer) | Keine Quellenlinks mehr im Sheet (Gründe nur als Text), kein Fußsatz „Empfohlen werden Weinstile …“. Kein „Schließen“-Knopf: mobil schließt das Sheet nur per Wischen nach unten am Griff oben mittig (Antippen von Hintergrund oder Griff schließt nicht); Desktop weiter über Hintergrund und Escape. Eigene Icons für Rot- und Weißwein über die Button-Icons (`weinRot`, `weinWeiss`, Gruppe „Rezept-Details“, je mit Dunkelmodus-Variante); leer = eingebautes Glas, Rosé bleibt beim Glas. Seit 23.11.2026 (Eigentümer: „Hier soll auch ein einrichtbares Icon anstelle des Glases angezeigt werden“) ebenso `weinKeinStil` für „Hier lieber Bier oder Wasser“ (Chip und Kopf des Sheets), gleiche Gruppe, leer = leeres Glas. Seit 23.11.2026 (Eigentümer zum Menü: „Hier sollen auch die einrichtbaren Icons angezeigt werden. Es benötigt noch ein einrichtbares Icon für Süßweine“) gelten die Icons auch im Menü (Weinzeilen je Gang, „Ein Wein für alles“ im Kopf, Dessertwein, Hinweis „Hier lieber Bier oder Wasser“, der dort jetzt ein Symbol trägt); dazu `weinSuess` für Süßweine (`suesswein_edel`, `likoerwein`), gleiche Gruppe, leer = Glas in Bernstein. Süßweine nehmen ihr Icon, obwohl sie in der Wissensbasis weiß bzw. rot sind (vorher zeigte Tokaji das Weißwein-, Portwein das Rotwein-Icon). Das Glas im Kopf der Menü-Weinbegleitung bleibt das eingebaute (es füllt sich beim Berechnen), ebenso die Gläser auf der Seite „Weinbegleitung“. Damit gilt Akzeptanzkriterium (3) nur noch für die Gründe, nicht mehr für den Quellenlink. |
| Design | **Variante B** (14.11.2026). Rezept: Chip „Wein: <Stil>“ in eigener Zeile direkt unter der Metadatenzeile (die Metadatenzeile bricht nicht um und ist auf dem Handy voll; Vorschlag vom 14.11.2026 ohne Widerspruch übernommen), auf breiten Bildschirmen öffnet ein mittiges Fenster statt des Bottom-Sheets; Antippen öffnet ein Sheet mit Stil, zwei Beispielen, Trinktemperatur, Label, Kennwerten (Körper, Gerbstoff, Süße), „Warum passt das?“ mit Quellenlinks und den Alternativen (nur Anzeige). Menü: Weinzeile direkt unter jeder Gang-Überschrift, aufklappbar mit Gründen und Alternativen (Antippen tauscht und fixiert); vor dem ersten Gang eine Zusammenfassung mit Umschalter „Pro Gang“ / „Ein Wein für alles“. Variante A (Karte unter den Schritten, Block in „Drinks“) war am selben Tag kurz gewählt und ist verworfen. |
| Rollen ohne Wein | `ROLLEN_OHNE_WEIN` = getraenk, sauce_dip, beilage, gebaeck_kuchen (Einzelrezept: keine Karte). Im Menü zählen nur Getränke nicht mit. |
| Engine-Startwerte | Wie in der Spezifikation unten. Die Golden-Tests G1 bis G9 und E1 bis E3 sind mit den Startwerten grün, eine Kalibrierung war nicht nötig (Scores in den Umsetzungsnotizen zu PR 1). |
| Kalibrierung Süße (14.11.2026, Eigentümer: „es wird immer Süßwein vorgeschlagen“) | `RULES_VERSION` `2026-11-2`. (1) Süßweine (`suesswein_edel`, `likoerwein`) kommen nur zu Dessert und Käse infrage: Feld `nurZu` in `stile.json` (Rolle `dessert`, Hauptkomponente `dessert_*`, `kaese_blau`, beim Likörwein zusätzlich `kaese_hart`), unabhängig vom Score. (2) R3 bei zu wenig Süße im Wein: Strafe 1, 3, 6 je Abstand 1, 2, 3 statt 3 je Stufe. (3) Gang-Profil: Beilagen und Saucen (`beilage`, `sauce_dip`) heben Intensität und Komponenten höchstens um eine Stufe über die tragenden Rezepte; das Leitrezept kommt aus den tragenden. (4) Sauce: die des Leitrezepts; nur wenn es keine hat, die eines Rezepts mit Rolle `sauce_dip` (Abweichung von der Spezifikation: Preiselbeeren ersetzten den Wildjus). (5) Menüfolge: Süße fällt kostet 1 je Stufe statt pauschal 3. Golden-Tests G10 bis G15 halten das fest. Gespeicherte Menü-Weinbegleitungen gelten danach als veraltet; „Neu berechnen“ kostet keinen KI-Aufruf, weil die Profile gültig bleiben. |
| Kalibrierung Auswahl (14.11.2026, Eigentümer: „Als Hauptgang gibt es diverse Pizzen. Die Weinauswahl verstehe ich nicht“) | `RULES_VERSION` `2026-11-5`, Wissensbasis und Konstanten unverändert. Angezeigt wurde „Hier lieber Bier oder Wasser“ mit Rot mittelkräftig und Weiß feinherb, beide „passt bedingt“. Ursache: Der Gang war ein einziges Profil aus dem Maximum je Komponente über alle tragenden Rezepte; die süßeste Pizza (Süße 2, R3 −3 für jeden trockenen Wein) und die kräftigste ergaben zusammen ein Gericht, das es nicht gibt, mit der Margherita als Leitrezept (Mozzarella, für Rotwein neutral). Neu (Vorschlag, siehe Offen): Tragende Rezepte mit der Rolle des Leitrezepts bilden die Auswahl des Gangs; jedes bekommt ein eigenes Profil (Hauptkomponente, Zubereitung, Sauce vom Rezept selbst; übrige tragende Rezepte anderer Rolle wie ein Salat zählen weiter voll, Beilagen und Saucen heben um höchstens eine Stufe). Score je Stil = Median über die Auswahl, infrage nur, wenn für jedes Rezept; Gründe vom Rezept, dessen Score dem Median am nächsten liegt. Bei einem tragenden Rezept ändert sich nichts. Golden-Tests G16 und G17. |
| Kulinarik (14.11.2026, Eigentümer: „Die Kulinarik (italienisch, deutsch etc.) soll in die Weinempfehlung mit einbezogen werden“) | Umsetzung in PR 8 (Vorschlag, siehe Offen): Die Kulinarik bestimmt die **Rebsorten-Beispiele**, nicht den Weinstil. Zur italienischen Küche stehen Chianti, Barbera vorn statt Lemberger, Dornfelder; zur französischen Muscadet, Chablis. Daten: `src/data/weinbegleitung/kulinarik.json` (neun Weinregionen mit Wortstämmen zur Erkennung und Beispielen je Stil), Helfer `src/utils/weinbegleitung/kulinarik.js`. Rezept: erste Kulinarik mit Weinregion. Gang: häufigste Region der Auswahl-Rezepte (sonst aller Rezepte der Sektion), Gleichstand = keine Region. „Ein Wein“ im Kopf: Region über die Nicht-Dessert-Gänge. Regionale Beispiele zuerst, mit allgemeinen aufgefüllt; im Sheet und aufgeklappt im Menü der Hinweis „Beispiele passend zur … Küche“. Küchen ohne Weinregion (Asiatisch, Indisch, Vegetarisch …) bleiben bei den allgemeinen Beispielen. Berechnet beim Anzeigen, nicht in Engine oder Snapshot: keine neue `RULES_VERSION`, gespeicherte Menüs werden nicht veraltet, alte Snapshots profitieren sofort. Die Kulinarik geht schon seit PR 2 in den Gemini-Prompt des Profils ein. |
| R8 als Grund | Abweichung von der Spezifikation: R8 erscheint nur, wenn die Farbe zur Aussage der Regel passt (rot zu `rind_lamm`/`wild`; weiß zu Fisch, Meeresfrüchten, Geflügel, Schwein/Kalb). Sonst stünde „Zu kräftigem Fleisch passt eher Rotwein …“ unter einem Süßwein zum Dessert. |
| Gründe | Bedingungen ohne eigenen Punktbeitrag (R1, R2, R3, R5, R9, R10) haben ein festes Gewicht (Konstanten `GRUND_GEWICHT_*`). R10 erscheint im Menü, wenn sich die Folge gegenüber dem vorherigen Gang mit Wein ohne Strafe steigert. |
| „Ein Wein“ ohne gemeinsamen Stil | Ergänzung: Erreicht kein Stil `S_MIN` in allen Nicht-Dessert-Gängen, bekommen sie den Hinweis `keinGemeinsamerStil`, statt einen schlechten Stil zu erzwingen. Gänge, zu denen gar kein Stil passt (R11), bleiben aus der gemeinsamen Wahl heraus. |
| Fixierungen | Zuordnung über Index und Sektionsnamen. Nach dem Verschieben einer Sektion genügt der Name, wenn er im Menü eindeutig ist; Umbenennen hebt die Fixierung auf. |
| Weinprofil-Einblick (W1) | 15.11.2026, Eigentümer: „Punkt 1 soll über Funktionen nach Berechtigungen gesteuert werden“. Sichtbar mit der Berechtigung `weinprofilEinblick` unter „Funktionen nach Berechtigung“ (Benutzerverwaltung), standardmäßig nur für Admins; nie auf Freigabe-Seiten. Im Sheet „Wein dazu“ ganz unten aufklappbar „Einschätzung im Detail“: Profilwerte in Worten, Geschmack 0 bis 3, Konfidenz, Modell, Datum, die fünf besten Stile mit Punkten und Aufschlüsselung (Passung je Tag, Regel-Terme), bei Stilen außerhalb von `nurZu` die Einschränkung. „Werte kopieren“ legt das Profil als eine Zeile JSON in die Zwischenablage (Titel, Profil, Konfidenz, Modell, Empfehlung, `RULES_VERSION`; keine Zutaten, keine Schritte), der Weg zu W2. Keine Regel in `firestore.rules`: Das Profil steht im Rezeptdokument, das der Nutzer ohnehin lesen darf. Kein Einblick im Menü (Folgeschritt, falls nötig). |
| Mehrsprachigkeit | 22.11.2026 (Vorhaben Mehrsprachigkeit, PR 6c, `docs/vorhaben/mehrsprachigkeit.md`): „Wein dazu“ erscheint in der Sprache der App, mit der Berechtigung `sprachwahl`. Englisch und Französisch der Wissensbasis stehen nach ID in `src/data/weinbegleitung/uebersetzungen.js`, nicht in den JSON-Dateien, damit eine Übersetzung keinen neuen Fingerabdruck und keine neue `RULES_VERSION` braucht. **Neue Stile, Regeln, Regionen oder Rebsorten-Beispiele mit deutschen Wörtern brauchen dort einen Eintrag in beiden Sprachen** (`src/utils/weinbegleitung/sprache.test.js` prüft das). Die Labels der Engine bleiben deutsch und werden nur beim Anzeigen übersetzt. „Einschätzung im Detail“ bleibt deutsch (Diagnoseansicht). 22.11.2026 (PR 6g): Auch die Weinbegleitung im Menü (`Weinbegleitung.js`) erscheint in der Sprache der App; Stile, Rebsorten, Regionen und Labels über `src/utils/weinbegleitung/sprache.js`, Meldungen von `useMenueWeinbegleitung` aus `src/i18n/texte/wein.js`. Die Standardnamen der Gänge (Vorspeise, Hauptspeise, Dessert) bleiben deutsch gespeichert und werden beim Anzeigen übersetzt. 23.11.2026 (PR 6o, PR #3767 offen): Auch die Seite „Weinbegleitung“ unter „Chefkoch & mehr“ (`WeinbegleitungSeite.js`) erscheint in der Sprache der App, Weinstile über `sprache.js`, der Lizenzhinweis aus `quellen.json` über `findeText`. „Profile nachtragen“ (nur Rolle admin) steht jetzt in `WeinprofilNachtragen.js` und bleibt deutsch. |
| Menü-Entscheidungen | 14.11.2026, Vorschläge ohne Widerspruch übernommen: Zusammenfassung und Umschalter stehen vor dem ersten Gang (nicht in „Drinks“). Im Modus „Ein Wein“ tauscht das Antippen einer Alternative den gemeinsamen Stil aller Nicht-Dessert-Gänge (seit PR 7 im Kopf); Alternativen eines Dessert-Gangs sind dort nur Anzeige. Sektionen nur aus Beilagen oder Saucen bekommen wie spezifiziert einen eigenen Wein (nur Getränke zählen nicht). „Fixierung lösen“ hebt einen fixierten Gang wieder auf. |
| Snapshot-Felder | Zusätzlich zur Spezifikation: `gemeinsamerStilId` (Modus „Ein Wein“), `fixierungen` (Pro-Gang-Fixierungen, bleiben beim Moduswechsel erhalten), `gewaehlterGemeinsamerStilId` (vom Nutzer gewählter gemeinsamer Stil) und je Gang `istDessert`. Scores und Strafen werden nicht gespeichert. Seit PR 6 ersetzt je Gang `optionen` (`stilId`, `farbe`, `label`, `regelIds`) die `alternativen`; alte Snapshots zeigen bis „Neu berechnen“ nur die Empfehlung. Seit PR 7 im Modus „Ein Wein“ `einWeinOptionen` (je Option `stilId`, `farbe`, `label` des schwächsten Gangs, `besteGaenge` und `gaenge` mit `label` und `regelIds` je Gang); die Gänge tragen dort keine `optionen` mehr, im Modus „Pro Gang“ ist das Feld `null`. |
| Menü-Optionen | 14.11.2026, Eigentümer: Je Gang stehen offen die Empfehlung und immer eine Rot- und eine Weißwein-Option (die Empfehlung zählt mit; bei einer Rosé-Empfehlung oder ohne Empfehlung beide Farben), jede mit drei Rebsorten. Eine Option muss für den Gang infrage kommen (`nurZu`), darf aber unter `S_MIN` liegen und heißt dann „passt bedingt“ (beim Aufklappen: „Die beste Wahl in dieser Farbe, aber kein idealer Partner für diesen Gang.“). Gänge ohne passenden Stil (R11) zeigen den Hinweis und trotzdem beide Farben. Für den Modus „Ein Wein“ gilt seit PR 7 „Ein Wein im Kopf“. Aufklappen zeigt die Gründe ohne Quellen (wie im Rezept-Sheet); Bearbeiter legen dort eine Option als Empfehlung fest (fixiert wie bisher das Tauschen). Die Rezeptansicht bleibt bei zwei Rebsorten und den bisherigen Alternativen. Dritte Rebsorte für die vier Stile mit nur zwei Beispielen: Verdejo, Viognier, Zweigelt Rosé, Trollinger (fachlich gegenzulesen); `RULES_VERSION` `2026-11-3`. |
| Ein Wein im Kopf | 14.11.2026, Eigentümer: Im Modus „Ein Wein für alles“ nur eine Weiß- und eine Rotwein-Option, angezeigt im Kopf der Weinbegleitung (vor dem ersten Gang) statt je Gang, mit dem Gang, zu dem jede am besten passt; idealerweise passt jede Option ideal zu einem Gang. Umsetzung in PR 7 (Vorschläge, zur Bestätigung siehe Offen): (1) Auswahl je Farbe (`waehleEinWeinStil`): Vorrang hat, dass der Wein zu allen Gängen passt (Minimum ab `S_MIN`); unter diesen gewinnt ein Stil, der für mindestens einen Gang der beste Kandidat seiner Farbe ist, dann das höhere Minimum, die höhere Summe. Passt kein Stil der Farbe zu allen Gängen, zählt nur das höchste Minimum, sonst stünde z. B. Riesling trocken (zum Lachstatar ideal) auch beim Rinderschmorbraten. (2) „Am besten zu“: die Gänge mit dem höchsten Score der Option; entfällt bei nur einem Gang oder Gleichstand über alle. (3) Empfehlung: der gewählte Stil, sonst die Option mit dem höheren Minimum, wenn sie `S_MIN` erreicht; sonst keine und im Kopf „Kein Weiß- oder Rotwein passt zu allen Gängen. Pro Gang passt hier besser.“ Festlegen und „Fixierung lösen“ im Kopf. (4) Rosé gibt es dort nicht mehr; ein früher gewählter Rosé gilt als nicht gewählt. (5) Dessert-Gänge behalten ihren eigenen Wein, er steht ebenfalls im Kopf, nur die Empfehlung ohne Weiß/Rot-Option. (6) Am Gang stehen nur noch „Hier lieber Bier oder Wasser.“ und „Noch nicht eingeschätzt.“ (7) Aufgeklappt: Label und Gründe je Gang. `RULES_VERSION` `2026-11-4` (Wissensbasis unverändert), damit Bearbeiter „Neu berechnen“ sehen; Snapshots ohne `einWeinOptionen` erscheinen bis dahin wie bisher je Gang. |
| Seite „Weinbegleitung“ | 14.11.2026 (PR 5): Kachel „Weinbegleitung“ unter „Chefkoch & mehr“ für alle Angemeldeten, als Unterseite wie „Mein Netzwerk“ (ohne neue Route in `App.js`). Inhalt: wie die Empfehlung entsteht, die Regeln mit Quellen (dieselben Gründe wie unter „Warum passt das?“), die zwölf Weinstile mit Beispielen und Temperatur, die Quellen und der Stand der Regeln. Admins starten dort auch den Backfill; der Küchenbetrieb hat dafür keinen passenden Reiter. |
| Backfill | 14.11.2026 (PR 5): `backfillWeinprofile` nur für Admins, je Aufruf eine Seite (Standard 20, höchstens 40 Rezepte) nach Dokument-ID mit Cursor, beim ersten Aufruf die Gesamtzahl per Zählabfrage. Aktuelle Profile werden übersprungen (kein KI-Aufruf, kein Limit), jedes geschätzte Rezept zählt gegen das Tageslimit des Admins (`aiWeinprofilLimits`, 5000). Ist das Limit erreicht, endet die Seite vor dem ersten Rezept ohne Kontingent, der Cursor zeigt auf das letzte bearbeitete. Der Client ruft Seite für Seite; „Anhalten“ wirkt nach der laufenden Seite, „Fortsetzen“ macht am Cursor weiter, „Von vorn prüfen“ versucht fehlgeschlagene Rezepte erneut. |
| Freigabe-Seiten | 14.11.2026 (PR 5): Sie zeigen nur Ergebnisse (Snapshot im Menü, Chip und Sheet beim Rezept). Der Hinweis „veraltet“ entfällt dort, weil Gäste nichts neu berechnen können; für angemeldete Leser in der App bleibt er. |
| Versionierung | `RULES_VERSION` startet mit `2026-11-1`. `wissensbasis.test.js` prüft einen Fingerabdruck über Stile, Regeln und Engine-Konstanten: Inhalt geändert, Version nicht erhöht, Test rot. |
| Konkrete Weine im Menü | 17.12.2026, Eigentümer: „Wenn zu einem Menü die Weinbegleitung erstellt wurde und konkrete Weine (Getränke) dem Menü hinzugefügt wurden, sollen anstelle der allgemeinen Weinkacheln die Getränkekacheln der Weingetränkekacheln angezeigt werden. Logik bleibt dabei wie bisher pro Gang oder Wein für alles. […] Temperatur und Empfehlung sollen dann auf der Getränkekachel angezeigt werden.“ Umsetzung (PR KW; Vorschläge (a) bis (f), zur Bestätigung siehe Offen): (a) **Zuordnung Wein → Stil** beim Anzeigen (`getraenkStil.js`): Kategorie gibt die Farbe (Sekt immer „Schaumwein, trocken“, Rosé immer „Rosé, trocken“, „Wein“ ohne Farbe über die Rebsorte, ohne Rebsorte kein Stil); „süß“ im Geschmacksprofil oder ein Süßwein-Wort im Namen (Auslese, Eiswein, Portwein …) gibt edelsüß bzw. Likörwein, außer das Profil sagt „trocken“; Weißwein „feinherb“ gibt aromatisch und feinherb; sonst der typische trockene Stil der ersten bekannten Rebsorte (Tabelle mit rund 100 Namen und Synonymen nach den Beispielen in `stile.json` und `kulinarik.json`, ohne Rebsorte auch im Namen gesucht), ohne Treffer die Mitte der Farbe; „vollmundig“, „kräftig“, „holzbetont“, „leicht“, „tanninreich“ verschieben den Körper. (b) **Bewertung** mit denselben Regeln wie die Stile (`konkreteWeine.js`, `bewerteGang` je Gang mit den aktuellen Profilen): „Pro Gang“ Empfehlung = Wein mit dem höchsten Score, außer ein Wein hat den Stil des gespeicherten Gangs (Menüfolge oder Fixierung), dann dieser; daneben je Farbe (Rot, Weiß) der beste Wein der anderen Farbe, auch unter `S_MIN` („passt bedingt“). „Ein Wein für alles“: je Farbe ein Wein für alle Nicht-Dessert-Gänge über `waehleEinWeinStil`, Empfehlung der gespeicherte gemeinsame Stil, sonst das höhere Minimum; Dessert-Gänge mit eigenem Wein (nur die Empfehlung). Kein Rosé im Kopf, wie bei den Stilen. (c) **Rückfall**: Erreicht kein Wein `S_MIN` (im Kopf: das Minimum über alle Gänge), bleiben dort die allgemeinen Weinstile stehen; ohne gespeicherte Weinbegleitung gibt es keine Kacheln. (d) **Kachel im Querformat** (Eigentümer, 17.12.2026, mit Bild der Getränkekarte: „Behalte das Kachelformat quer bei, wie es auch gerade bei der allgemeinen Weinbegleitung ist“): wie die Karte der Getränkeübersicht Foto links (ganz, über die Texthöhe), daneben der Name in der Farbe der Getränke (bricht um), darunter einzeilig Trinktemperatur des Stils und Geschmacksprofil, dann „Empfehlung · <Label>“; ohne eigenes Foto das Glas des Stils wie in den Weinzeilen (kein Kategoriebild). Untereinander wie die Weinzeilen, die Empfehlung getönt. Größen (750 ml) stehen nicht auf der Kachel. Die erste Fassung mit der hochkanten Kachel aus „Drinks“ (Raster der Rezeptkacheln, auf dem Handy 200 px Bild) ist damit ersetzt. Antippen klappt „Eingeordnet als <Stil>“ und „Warum passt das?“ auf; Bearbeiter legen dort einen Wein als Empfehlung fest (fixiert seinen Stil für den Gang bzw. als gemeinsamen Stil, wie bisher). (e) Berechnet beim Anzeigen, nicht im Snapshot: keine `RULES_VERSION`, kein KI-Aufruf, Weine aus einem verknüpften Event wirken sofort. (f) Getränke kommen aus dem Abschnitt „Drinks“ (`drinkIds`) und dem verknüpften Event (`customDrinkIds`), jedes einmal. **Nachtrag 17.12.2026 (Eigentümer, PR KW2), ersetzt (c) und die Grenze `S_MIN` aus (b):** Kommt mindestens ein eigener Wein für den Gang infrage (`infrage`, egal welcher Score), stehen die eigenen Weine statt der Weinstile, auch unter `S_MIN`. Ohne Wein ab `S_MIN` gibt es keine Empfehlung: Der beste Wein führt, welcher Farbe auch immer (auch Rosé), daneben je Farbe Rot/Weiß der beste andere, alle „passt bedingt“; darüber eine Hinweiszeile: am Gang mit `R11` („Hier lieber Bier oder Wasser“) der bisherige Hinweis, sonst „Besser passt: <Stil des Gangs>“ (Text `besserPasst`, de/en/fr). Gleiches für Dessert-Gänge (nur der erste Wein) und „Ein Wein für alles“: Im Kopf je Farbe ein Wein, der für alle Nicht-Dessert-Gänge infrage kommt (`waehleEinWeinStil`); ein Rosé nur, wenn kein Rot- oder Weißwein (Sekt zählt als Weiß) so infrage kommt; Empfehlung nur mit Minimum ab `S_MIN`, sonst „Besser passt: <gemeinsamer Stil>“. Im Modus „Ein Wein für alles“ zeigt ein Gang mit `R11` weiter nur den Hinweis, keine eigenen Weine. Weinstile bleiben, wo kein eigener Wein infrage kommt oder keiner einem Stil zuordenbar ist. Fixierungen, Engine, `S_MIN`, Wissensbasis, Snapshot und `RULES_VERSION` unverändert. **Nachtrag 17.12.2026 (Eigentümer, PR KW2b, mit Bild: „Warum überlappt das und warum taucht der Weißwein doppelt auf?“):** (1) Im Kopf stand „Besser passt“ mit dem negativen Abstand der Gang-Hinweise (sie rücken an die Gang-Überschrift) und schob sich unter den Umschalter bzw. unter „Dessert“; im Kopf jetzt mit Abstand nach oben, zur Kachelliste wie am Gang. (2) Ein Wein, der im Kopf als Option steht, erscheint beim Dessert nicht noch einmal (vorher stand dort derselbe Wein als „passt bedingt“, weil er als einziger eigener Wein zum Dessert infrage kam; das widersprach „Ein Wein für alle Gänge außer dem Dessert“). Kommt kein anderer eigener Wein zum Dessert infrage, steht dort wieder der Weinstil des Gangs (mit Rebsorten-Beispielen, ohne „Besser passt“). Bewusst auch dann, wenn der Wein aus dem Kopf zum Dessert gut passen würde: „außer dem Dessert“ heißt eigene Flasche. **Nachtrag 17.12.2026 (Eigentümer, PR KW3), offener Punkt (d):** Auf Freigabe-Seiten kommen die Weine vom Server: Callable `getSharedMenuWeine` (`functions/handlers/sharing.js`) über die `shareId`, für Gäste ohne Anmeldung (lesen keine Getränke-Bibliothek) und alle, die das verknüpfte Event nicht lesen dürfen (Gäste, andere Mitglieder; Besitzer und Admins lesen es weiter selbst). Quelle ist nur die Bibliothek des Menü-Autors: die `customDrinkIds` des Events, nur wenn `eventOwnerId` gleich `authorId` ist (beide setzt der Client; seit 28.12.2026 lassen die Regeln für den Autor nur ein eigenes Event zu, Tech-Check S36), und die `drinkIds` der Abschnitte. Nur Weine und Sekt, je Wein nur `id`, `name`, Foto-URL, `kategorie`, `rebsorten`, `geschmacksprofil`; höchstens das Event und 50 Getränke gelesen. `firestore.rules` unverändert. In der App (`MenuDetail.js`) gehen die Event-Weine nur in die Weinbegleitung, nicht als Karten unter „Drinks“ (dort stünden ohne Mengen nur die Weine des Events); die Weine aus „Drinks“ lösen dort die Namen auf. Auf Freigabe-Seiten entfällt ein Getränk, das sich nicht auflösen lässt, statt mit seiner internen ID als Name zu erscheinen (Tech-Check P40). Schlägt der Abruf fehl, bleiben die Weinstile. Getränke aus der Bibliothek eines anderen Mitglieds im Abschnitt „Drinks“ bleiben für Gäste ohne Anmeldung unsichtbar (die Function liest nur die des Autors); in der normalen App-Ansicht bekommen andere Mitglieder die Event-Weine weiter nicht (kein Freigabe-Link nötig, offen). |
| Phase-1-Vorschläge | Am 14.11.2026 ohne Widerspruch übernommen; (1) bis (3) sind mit PR 2 umgesetzt, (4) und (5) mit PR 4. (1) Firestore-Regel: Clients dürfen `weinprofil` nicht ändern (`affectedKeys`); dieselbe Regel schützt `ratingAvg`/`ratingCount` (Tech-Check S29). (2) Das Callable prüft je Rezept die Sichtbarkeit (`isVisibleToUser`), weil `requireAiCaller` nur die Rolle prüft. (3) Das Tageslimit zählt je geschätztes Rezept, nicht je Aufruf. (4) Der Button „Weinbegleitung erstellen“ hängt an `canEditMenu`. (5) Alte Menüs ohne Sektionen bilden einen Gang „Alle Rezepte“. Dazu: Veraltet-Erkennung über die Hash-Funktion, nicht über `updatedAt` (das setzen auch Freigabe und Vorschaubild); `backfillWeinprofile` mit Cursor (Muster `backfillRecipeThumbnails` taugt nicht, Tech-Check F20). |

## Spezifikation (Kurzfassung)

**Gericht-Profil** `recipes/{id}.weinprofil` (schreibt nur die Cloud Function; Listen in `src/utils/weinbegleitung/profilSchema.js`):
`rolle`, `hauptkomponente`, `zubereitung`, `sauce` (je aus fester Liste), `intensitaet` 1–5, `komponenten`
(`saeure`, `suesse`, `salz`, `fett`, `schaerfe`, `bitter`, `umami`, je 0–3), `konfidenz` 0–1, Metadaten
`inputHash` (sha256 über title, Zutaten-Texte, steps, speisekategorie, kulinarik), `modell` (seit 21.12.2026
das Modell, das laut Antwort gerechnet hat), `schemaVersion` 1, `erstelltAm`. Gemini mit
`responseMimeType` application/json (bis 21.12.2026 zusätzlich temperature 0, siehe Umsetzungsnotiz) und
`responseSchema` mit genau diesen Listen; die `speisekategorie` geht nur als Hinweis für die Rolle in den
deutschen Prompt (Kategorien sind frei konfigurierbar). Ungültige Antworten verwerfen, nicht raten.

**Callables:** `generateWeinprofile` mit `recipeIds` (max. 20, der Client teilt auf), Rolle ab edit über
`requireAiCaller`, Tageslimit `aiWeinprofilLimits` über `consumeDailyQuota` (Grenzen wie `aiNutritionLimits`,
fail closed). Je Rezept: gleicher Hash → überspringen, sonst Gemini und `weinprofil` per Merge schreiben;
Parallelität begrenzt. Rückgabe: Profile je `recipeId`, Listen der übersprungenen und fehlgeschlagenen IDs.
`backfillWeinprofile` nur für admin, in Batches mit Fortschritt.

**Engine:** Gang = Sektion in Menü-Reihenfolge mit mindestens einem Rezept, ohne „Drinks“, Getränke zählen
nicht. Tragend sind alle Rezepte außer Beilagen und Saucen (gibt es keins, tragen alle). Leitrezept =
Hauptgericht, sonst das tragende mit der höchsten Intensität. Tragende Rezepte mit der Rolle des
Leitrezepts bilden die Auswahl (meist nur das Leitrezept, bei „diverse Pizzen“ alle); jedes bekommt ein
eigenes Profil: Hauptkomponente, Zubereitung und Sauce vom Rezept, hat es keine Sauce, die eines Rezepts
mit Rolle `sauce_dip`; Intensität und Komponenten als Maximum aus dem Rezept und den übrigen tragenden
Rezepten, Beilagen und Saucen heben sie um höchstens eine Stufe (seit 14.11.2026). Der Score des Gangs je
Stil ist der Median über die Auswahl, die Gründe kommen vom Rezept, dessen Score dem Median am nächsten
liegt (seit 14.11.2026, vorher ein Profil aus dem Maximum aller tragenden Rezepte).
Score je Stil: Passung der Tags (stark +3, gut +2, sonst +1, meiden −3; Gewicht sc 1,0 nur mit Sauce, hk 0,8
mit Sauce sonst 1,0, zb 0,5) plus R1 bis R6 und R9 (Werte in `konstanten.js`). Labels ab `S_TOP` 5,5
„passt hervorragend“, ab `S_GUT` 3,5 „passt gut“, sonst „passt“; Kandidaten ab `S_MIN` 1,5 und nur Stile, die
laut `nurZu` infrage kommen (Süßweine nur zu Dessert und Käse). Menüfolge: je Gang die vier besten
Kandidaten, bis sechs Gänge alle Kombinationen, darüber greedy; Strafen gegenüber dem vorherigen Gang mit
Wein (Körper fällt um mehr als 1: −2; rot vor weiß/rosé: −2, außer Süße 3; Süße fällt: −1 je Stufe; gleicher
Stil: −1). „Ein Wein“: höchstes Minimum über die Nicht-Dessert-Gänge (Gleichstand: höhere Summe), nur Stile,
die für alle diese Gänge infrage kommen; Dessert-Gänge (Rolle dessert/gebaeck_kuchen oder Name enthält
„Dessert“) eigenständig. Seit PR 7 je Farbe (Weiß, Rot) eine Option nach „Ein Wein im Kopf“ (oben); der
gemeinsame Stil ist die Option mit dem höheren Minimum, wenn sie `S_MIN` erreicht.

**Snapshot** `menus/{id}.weinbegleitung` (schreibt der Client ab Rolle edit): `modus` (`proGang`/`einWein`),
`gaenge` [{`sektionIndex`, `sektionName`, `stilId` oder null, `alternativen`, `label`, `regelIds`, `fixiert`,
`hinweis`}], `rulesVersion`, `inputHash` (Sektionsnamen, recipeIds, Profil-`inputHash` je Rezept,
`rulesVersion`), `erstelltAm`, `erstelltVon`; Ergänzungen siehe „Snapshot-Felder“. Veraltet, wenn der Hash
abweicht oder ein Rezept nach seinem Profil geändert wurde (gleiche Hash-Funktion in Client und Functions,
Konsistenztest wie `sprachen.js`).

**UI (Variante B):** Siehe „Design“ oben. Ohne Profil sieht nur, wer ab Rolle edit ist, „Passenden Wein
finden“; bei veraltetem Profil „neu einschätzen“. R11-Fall: „Hier lieber Bier oder Wasser“. Ladezustand mit
kurzer CSS-Animation (Glas füllt sich), die `prefers-reduced-motion` respektiert. Leser und Freigabe-Seiten
zeigen nur Ergebnisse ohne Buttons; Gäste lösen nie einen KI-Aufruf aus. Neutrale Sprache, keine
Kaufaufforderung, Texte auf Deutsch.

**Akzeptanzkriterien:** (1) Ab Rolle edit entsteht für ein Menü mit mindestens zwei Gängen eine
Weinbegleitung; fehlende Profile kosten einen Callable-Aufruf je 20 Rezepte. (2) Erneutes Öffnen löst keinen
KI-Aufruf aus. (3) Jeder empfohlene Stil zeigt mindestens einen Grund (Quellenlinks seit 14.11.2026 nicht mehr im Sheet). (4) Nach einer
Änderung erscheint „veraltet“; „Neu berechnen“ schätzt nur Rezepte mit geändertem Hash neu. (5) Rezept mit
aktuellem Profil: Karte sofort; ohne Profil sieht nur, wer ab Rolle edit ist, den Button; bei Getränken,
Saucen, Beilagen und Kuchen keine Karte. (6) Nirgends Flaschen, Erzeuger, Jahrgänge oder Preise. (7) Leser
und Freigabelinks sehen Ergebnisse, Gäste lösen keinen KI-Aufruf aus. (8) `npm run lint:ci`,
`npm run test:ci` und die Function-Tests grün.

**Nicht-Ziele:** Shop- oder Affiliate-Links, externe Wein-APIs, Scraping, Chat-Sommelier, Mengenplanung,
alkoholfreie Begleitung (Feld `alkoholfrei` je Stil ist vorbereitet), Profil-Korrektur durch Nutzer,
Snapshot oder Fixieren beim Einzelrezept.

## Stand der Umsetzung

| PR | Inhalt | Stand |
|---|---|---|
| 1 | Tracker, Wissensbasis (`src/data/weinbegleitung/`), Engine (`src/utils/weinbegleitung/`) mit Tests: Regeln einzeln, Gang-Bildung, Menüfolge, „Ein Wein“, Fixierung, Einzelrezept, Golden G1–G9 und E1–E3, Datenprüfung mit Fingerabdruck. Noch ohne UI. | PR #3660 gemergt (14.11.2026), 129 neue Tests |
| 2 | Callable `generateWeinprofile` (`functions/handlers/weinbegleitung.js`, Helfer `functions/shared/weinprofil.js`; Gemini, Tageslimit `aiWeinprofilLimits`), Hash-Funktion im Client (`profilHash.js`) mit Konsistenztest gegen die Function, Firestore-Regeln (`weinprofil`, `ratingAvg`, `ratingCount` nur per Function, Tech-Check S29) mit Rules-Tests, `docs/architecture/security.md` | PR #3661 gemergt und deployt (14.11.2026, v2.69.0, Deploy-Lauf 2034: Function `generateWeinprofile` angelegt, Rules veröffentlicht); Function-Tests +19, Client-Tests +18, Rules-Tests +1 und erweitert |
| 3 | Rezeptansicht nach Variante B: `src/components/WeinDazu.js` (Chip, Sheet, „Passenden Wein finden“, „Neu einschätzen“, Laden, R11, veraltet), Helfer `anzeige.js` und `weinprofilCallable.js`, Farb-Tokens `--color-wein-*`, Einbindung in `RecipeDetail.js` (3 Zeilen) | PR #3662 gemergt und deployt (14.11.2026, v2.70.0, Deploy-Lauf 2035); vom Eigentümer live getestet (14.11.2026, „Passenden Wein finden“ erfolgreich, damit auch das Callable aus PR 2 gegen die echte Gemini-API geprüft); Komponententests +15, Util-Tests +8. Nachbesserung (Quellen und Fußsatz raus, Wischen statt „Schließen“, Icons `weinRot`/`weinWeiss`): PR #3664 gemergt und deployt (14.11.2026, v2.72.0, Deploy-Lauf 2037), Komponententests +3. Animation des Sheets (von unten hoch und wieder nach unten): PR #3670 gemergt und deployt (14.11.2026, v2.75.1, Deploy-Lauf 2044). Nachbesserung Glas im Sheet ohne getönte Kachel (nur CSS, `.wein-dazu-stil-glas`, Wunsch des Eigentümers, 23.11.2026): PR #3779 gemergt (23.11.2026). Eigenes Icon für „Hier lieber Bier oder Wasser“ (`weinKeinStil`, Chip und Sheet, Wunsch des Eigentümers, 23.11.2026): PR #3781 gemergt (23.11.2026), Komponententests +2, Icon-Tests +4 |
| 4 | Menü nach Variante B: `src/components/Weinbegleitung.js` (Zusammenfassung, Weinzeile je Gang), Hook `src/hooks/useMenueWeinbegleitung.js`, Utils `menue.js` (Snapshot, Menü-Hash, Zuordnung), `saveMenuWeinbegleitung` in `menuFirestore.js`, gemeinsame Bausteine `WeinbegleitungTeile.js` (aus `WeinDazu.js` herausgelöst); `MenuDetail.js` (+9/−2 Zeilen) nutzt jetzt `DRINKS_SECTION_NAME` aus `menuSections.js` | PR #3663 gemergt und deployt (14.11.2026, v2.71.0, Deploy-Lauf 2036); vom Eigentümer live getestet (14.11.2026); Komponententests +13, Util-Tests +12. Nachbesserung Umschalter (nur CSS, 14.11.2026): aktiver Knopf im Dunkelmodus orange #3675 (Merge 0135e9f), kein Springen beim Moduswechsel auf schmalen Displays #3676 (Merge 0dcc099) |
| K | Kalibrierung der Süße (siehe „Entschieden“): `nurZu` in `stile.json`, `kommtInfrage`/`istKandidat` in `bewertung.js`, R3 gestuft, Gang-Profil mit tragenden Rezepten und gedämpften Beilagen/Saucen, Sauce vom Leitrezept, Süße-Strafe der Menüfolge je Stufe; `RULES_VERSION` `2026-11-2` | PR #3666 gemergt und deployt (14.11.2026, Merge d7145c2, v2.73.2, Deploy-Lauf 2040); Util-Tests +19 (u. a. Golden G10 bis G15 und Prüfung über alle herzhaften Kombinationen) |
| 5 | Seite „Weinbegleitung“ unter „Chefkoch & mehr“ (`src/components/WeinbegleitungSeite.js`, Kachel in `Kueche.js`) mit Regeln, Weinstilen, Quellen und dem Admin-Backfill; Callable `backfillWeinprofile` mit Cursor (F20) und Hook `useWeinprofilBackfill.js`; Freigabe-Seiten ohne Veraltet-Hinweis; Zeitlimit für die Callables im Client | PR #3667 gemergt und deployt (14.11.2026, Merge d2817c3, v2.74.0, Deploy-Lauf 2041: Function `backfillWeinprofile` angelegt); Function-Tests +12, Komponententests +15, Util-Tests +6 |
| 6 | Menü: je Gang offen die Empfehlung und je eine Rot- und Weißwein-Option mit drei Rebsorten, Gründe ohne Quellen (Wunsch des Eigentümers, siehe „Menü-Optionen“): `farbOptionen` und `labelFuerOption` in `engine.js`, Snapshot-Feld `optionen` in `menue.js`, `WeinbegleitungGang` in `Weinbegleitung.js`; dritte Rebsorte für vier Stile, `RULES_VERSION` `2026-11-3` | PR #3669 gemergt und deployt (14.11.2026, Merge 2542b8c, v2.75.0, Deploy-Lauf 2043) |
| 7 | Menü, Modus „Ein Wein für alles“: je eine Weiß- und eine Rotwein-Option im Kopf statt Weinzeilen je Gang, mit „Am besten zu“ (Wunsch des Eigentümers, siehe „Ein Wein im Kopf“): `waehleEinWeinStil` und `einWeinOptionen` in `engine.js` (`farbOptionen` ohne Parameter `reihenfolge`), Snapshot-Feld `einWeinOptionen` und `zeigtEinWeinImKopf` in `menue.js`, `EinWeinKopf` in `Weinbegleitung.js`, Festlegen ohne Gang im Hook, ein Satz auf der Seite „Weinbegleitung“; `RULES_VERSION` `2026-11-4` | PR #3671 gemergt (14.11.2026, Merge 784e56a), Nachbesserung Kopf ohne getönte Fläche #3672 (Merge da11b6b); Util-Tests +9, Komponententests +4 |
| K2 | Kalibrierung Auswahl (siehe „Entschieden“): `bildeGangProfil` liefert je Rezept der Auswahl ein Profil (`auswahl`), `bewerteAuswahl` in `bewertung.js` (Median, infrage für alle, Gründe vom Rezept am Median), `bewerteGang` in `engine.js` für „Pro Gang“, „Ein Wein“ und die Optionen; `RULES_VERSION` `2026-11-5` | PR #3673 gemergt (14.11.2026, Merge 3ca5203); Util-Tests +15 (u. a. Golden G16 und G17, gegen die alte Engine rot) |
| 8 | Rebsorten nach Kulinarik (siehe „Kulinarik“): `kulinarik.json`, `kulinarik.js` (`regionFuerRezept`, `regionFuerRezepte`, `regionenFuerGaenge`, `beispieleFuerRegion`), `WeinDazu.js` (Sheet), `Weinbegleitung.js` (`OptionZeile` mit `regionId`), Hook liefert `regionFuer` und `regionMenue`, ein Absatz auf der Seite „Weinbegleitung“; Wissensbasis, Engine und `RULES_VERSION` unverändert | PR #3674 gemergt (14.11.2026, Merge 86ee67f); Util-Tests +15, Komponententests +4 (ein bestehender Test erwartet jetzt die deutschen Beispiele) |
| 9 | W1 Weinprofil-Einblick (siehe „Weinprofil-Einblick (W1)“): Berechtigung `weinprofilEinblick` (`ROLE_PERMISSIONS_DEFAULT` in `userManagement.js`, `applyRolePermissionsToUser` in `App.js`, Zeile und Infotext in `UserManagement.js`), Helfer `src/utils/weinbegleitung/einblick.js` (`profilEinblick`, `stilAufschluesselung`, `testfallText`, Formatierung), Komponente `src/components/WeinprofilEinblick.js` und `.css`, am Ende des Sheets in `WeinDazu.js`; Engine, Wissensbasis und `RULES_VERSION` unverändert | umgesetzt auf Branch `claude/optimistic-maxwell-nwp630`, noch kein PR; Util-Tests +15, Komponententests +6, Test der Standardwerte +1 |
| I | Eingerichtete Icons auch im Menü und eigenes Icon für Süßwein (Wunsch des Eigentümers, 23.11.2026, siehe „Sheet-Nachbesserung“ unter „Entschieden“): Button-Icon `weinSuess` (mit Dunkelvariante, Gruppe „Rezept-Details“), `WEIN_ICON_SCHLUESSEL` und `weinIconsAus` in `anzeige.js` (Rezept und Menü lesen die Icons gleich), `WeinSymbol` wählt nach `weinfarbe` statt nach `farbe`; `MenuDetail.js` reicht die Icons an `WeinbegleitungUebersicht` und `WeinbegleitungGang`, `OptionZeile` und `HinweisZeile` in `Weinbegleitung.js` zeigen `WeinSymbol`. Screenshot-Testdaten: Weinprofile für das Menü „Sonntagsessen“ und vier Test-Icons (`seed.js`), Bildschirme `menue-weinbegleitung`, `menue-weinbegleitung-ein-wein`, `rezept-wein-dazu-suesswein` | Branch claude/affectionate-mayer-zg3rry (noch kein PR); Komponententests +7, Util-Tests +1, Icon-Tests +2 |
| KW | Konkrete Weine im Menü (siehe „Konkrete Weine im Menü“ unter „Entschieden“): `src/utils/weinbegleitung/getraenkStil.js` (`stilFuerGetraenk`, `weineMitStil`), `src/utils/weinbegleitung/konkreteWeine.js` (`weineFuerGang`, `weineFuerEinWein`), Hook mit Parameter `getraenke` und den Feldern `weineFuer`, `weineKopf`; `MenuDetail.js` reicht die Getränke aus „Drinks“ und Event samt Kategorie, Rebsorten und Geschmacksprofil (`resolveManualDrinks` jetzt `useCallback`); `WeinKachel`, `GangKacheln`, `EinWeinKopfKacheln` in `Weinbegleitung.js`, CSS in `Weinbegleitung.css`; Text `eingeordnetAls` (de, en, fr). Screenshots `menue-weinbegleitung-weine` und `menue-weinbegleitung-weine-ein-wein` (zwei Weine nur für diese Aufnahme in `capture.js`). Engine, Wissensbasis, Snapshot und `RULES_VERSION` unverändert | PR #3875 gemergt 17.12.2026 (Merge 1e5cc74, Deploy-Lauf 2237 erfolgreich); Util-Tests +25, Komponententests +9 |
| KW2 | Eigene Weine auch, wo keiner gut passt, und Ladezustand bei fremdem Event (offener Punkt (b), siehe Nachtrag unter „Konkrete Weine im Menü“): `konkreteWeine.js` (Vorrang der eigenen Weine, Rosé-Regel im Kopf), `BesserPasstZeile` in `Weinbegleitung.js`, Text `besserPasst` (de, en, fr); `subscribeWithRetry` in `eventsFirestore.js` mit optionalem `onPermissionDenied` (einmal mit frischem Token neu versuchen, dann aufgeben; ohne Rückruf wie bisher), genutzt von `subscribeToEvent` und `subscribeToCustomDrinks` in `MenuDetail.js` und `MenuForm.js` (seit Tech-Check F35 nur noch von `subscribeToEvent`: die Getränke aller Mitglieder kommen aus den App-Daten, auf Freigabe-Seiten für Angemeldete aus `MenuSharePage.js`); `MenuDetail` abonniert das verknüpfte Event nur für Besitzer und Admins (`src/utils/eventLeserecht.js`, Test koppelt an `firestore.rules`) und zeigt die Fehlermeldung nur ihnen außerhalb von Freigabe-Seiten. Screenshots `menue-weinbegleitung-weine-bedingt` und `menue-fremdes-event` neu in `capture.js`. Engine, Wissensbasis, Snapshot und `RULES_VERSION` unverändert | PR #3876 gemergt 17.12.2026 (Merge 607fb92, Deploy-Lauf 2238 erfolgreich); Util-Tests +14, Komponententests +13 |
| KW2b | „Ein Wein für alles“ mit konkreten Weinen (siehe Nachtrag KW2b unter „Konkrete Weine im Menü“): `Weinbegleitung.css` (Hinweiszeile im Kopf ohne negativen Abstand), `konkreteWeine.js` (`weineFuerEinWein`: Dessert ohne die Weine des Kopfs). Screenshot `menue-weinbegleitung-weine-bedingt-ein-wein` neu in `capture.js` (kräftiger Rotwein, der zur Vorspeise nur bedingt passt; vorher fehlte der Fall, deshalb fiel die Überlappung nicht auf). Engine, Wissensbasis, Snapshot und `RULES_VERSION` unverändert | PR #3878 gemergt 17.12.2026 (Merge 0914377, Deploy-Lauf 2239 erfolgreich); Util-Tests +1 (1 geändert), Komponententests +1 (1 geändert) |
| KW3 | Weine auf Freigabe-Seiten (offener Punkt (d), siehe Nachtrag unter „Konkrete Weine im Menü“): Callable `getSharedMenuWeine` in `functions/handlers/sharing.js` (`loadSharedMenuWeine`, Whitelist `weinFuerFreigabe`), Client `getSharedMenuWeine` in `src/utils/menuFirestore.js`, `MenuDetail.js` (Abruf nur auf Freigabe-Seiten für Gäste und Nicht-Besitzer, nicht auflösbare Getränke dort ausgeblendet); `docs/architecture/security.md`. Screenshots `menue-freigabe-weine-gast`, `-mitglied`, `-besitzer` neu in `capture.js` (brauchen den Functions-Emulator mit den Freigabe-Functions, siehe `docs/setup/screenshots.md`). Engine, Wissensbasis, Snapshot, `RULES_VERSION` und `firestore.rules` unverändert | PR #3877 (offen, noch nicht gemergt; Branch claude/nice-ritchie-jcqd76-freigabe, Commit 0facf1bb); Function-Tests +8, Util-Tests +4, Komponententests +5 |

Nach jedem PR: Tabelle nachziehen. Berührt ein PR einen Tech-Check-Befund (S29 mit PR 2, F20 mit PR 5),
das Dashboard aktualisieren (siehe `CLAUDE.md`).

Umsetzungsnotizen PR 1:
- API für die UI: `empfehlungFuerWeinprofil(profil)` liefert `status`
  (`ok`, `ohneProfil`, `rolleOhneWein`, `keinStil`) und bei `ok` `stilId`, `score`, `label`, `regelIds` und
  `alternativen` (je mit `regelIds`, damit das Sheet auch für Alternativen „Warum passt das?“ zeigen kann).
  `berechneWeinbegleitung({menu, rezepte, modus, fixierungen, gemeinsamerStilId})` liefert `modus`,
  `rulesVersion` und je Gang die Snapshot-Felder plus `score`, `strafe`, `istDessert`; im Modus „Ein Wein“
  zusätzlich `gemeinsamerStilId`. `inputHash`, `erstelltAm` und `erstelltVon` ergänzt PR 4.
- Anzeige-Helfer in `wissensbasis.js`: `getStil`, `getRegel`, `quellenFuerRegel`, `formatTemperatur`
  („16–18 °C“).
- Scores der Golden-Gerichte (bester / zweitbester Stil): G1 `weiss_leicht_frisch` 5,8 /
  `weiss_gruen_aromatisch` 4,3; G2 `weiss_mild_mittel` 5,4 / 4,1; G3 `weiss_aromatisch_feinherb` 5,1 /
  `suesswein_edel` 0,3; G4 `rot_leicht` 5,4 / `weiss_voll` 2,6; G5 `rot_kraeftig` 7,9 / `rot_mittel` 2,6;
  G6 `likoerwein` 3,5 / `suesswein_edel` 2,5; G7 `suesswein_edel` 4,9 / 0,3; E3 bester Stil 0,3, also R11.
  G8: `weiss_leicht_frisch` → `rot_kraeftig` → `likoerwein`, Gesamtwert 17,2 ohne Strafe.
  G9: `rot_mittel` für Vorspeise (2,3) und Hauptgang (2,6), Dessert `likoerwein`.
- `DRINKS_SECTION_NAME` steht jetzt in `src/utils/menuSections.js`; `MenuDetail.js` hat noch eine eigene
  Konstante (Umstellung in PR 4).
- Die Stilnamen („Weißwein, leicht und frisch“ usw.) und die Zuordnung Quelle → Stil hat die Spezifikation
  nicht vorgegeben; beides habe ich gesetzt (siehe Offen).

Umsetzungsnotizen PR 2:
- Aufruf: `generateWeinprofile({recipeIds})` mit 1 bis 20 IDs (doppelte zählen einmal). Antwort:
  `profile` (je `recipeId` das gespeicherte oder neue Profil, auch für übersprungene), `uebersprungen`,
  `fehlgeschlagen`, `fehlerGruende` (je ID: `nichtGefunden`, `keinZugriff`, `tageslimit`, `kiFehler`,
  `kiUngueltig`, `speichern`), `remainingRequests`, `dailyLimit`. Ein Fehler trifft nur das betroffene
  Rezept. `resource-exhausted` kommt nur, wenn das Limit erschöpft ist und kein Rezept übersprungen wurde.
- Ablauf je Rezept: Sichtbarkeit (`isVisibleToUser`, Gruppen werden dafür gelesen), Hash bilden, bei
  aktuellem Profil überspringen, sonst ein Zähler aus `aiWeinprofilLimits` (vor dem KI-Aufruf), Gemini
  per REST (`geminiGenerateContentRequest`, JSON mit `responseSchema` aus Enums,
  Zeitlimit 30 s, höchstens 4 gleichzeitig), strenge Prüfung, dann `update({weinprofil})`. `updatedAt`
  bleibt unverändert; `erstelltAm` ist ein Zeitstempel in Millisekunden. `timeoutSeconds` 120.
- Hash: `weinprofilHashEingabe` = JSON aus Kennung `weinprofil-v1`, getrimmtem Titel, Texten der Zutaten
  und Schritte (Strings oder `{text}`, leere entfallen, Überschriften zählen mit), sortierter
  Speisekategorie und Kulinarik (String oder Array). Client: `weinprofilInputHash` (Web Crypto, async) und
  `istWeinprofilAktuell(rezept)` für die Veraltet-Anzeige in PR 3.
- Rules-Tests lokal (Emulator) ausgeführt: die neuen Fälle grün; drei Storage-Tests zu `drinks` scheitern in
  der Arbeitsumgebung auch auf `main` ohne diese Änderungen, in der CI sind sie grün.
- Nicht gegen die echte Gemini-API geprüft (kein Schlüssel in der Arbeitsumgebung). Das `responseSchema`
  nutzt `enum` mit `format: 'enum'` wie in der API-Dokumentation; nach dem Deploy mit einem Rezept prüfen.

Umsetzungsnotizen PR 3:
- Zustände: mit gültigem Profil der Chip „Wein: <Stil>“ (auch für Leser und auf Freigabe-Seiten, die
  RecipeDetail nutzen); R11 als Chip „Hier lieber Bier oder Wasser“; ohne Profil nur ab Rolle edit
  (`canEditRecipes`) und nie mit `isSharedView` der Knopf „Passenden Wein finden“; Rollen ohne Wein und alle
  anderen sehen nichts. Veraltet (Hash weicht ab): Bearbeiter sehen „Neu einschätzen“, Leser den Hinweis
  „Einschätzung veraltet“, im Sheet steht die Änderung als Hinweis. Ohne Web Crypto (z. B. in Jest) bleibt
  „veraltet“ unbekannt, die Empfehlung wird trotzdem gezeigt.
- Das Callable liefert das neue Profil zurück, bevor der Live-Listener das Rezept aktualisiert; die Karte nimmt
  das jüngere von beiden (`neueresProfil`). Fehler aus der Antwort (`fehlerGruende`) und geworfene Fehler
  erscheinen als Text unter dem Chip (`weinprofilFehlertext`).
- Sheet: Stil mit Glas in der Weinfarbe, zwei Beispiele, Trinktemperatur, Label, Kennwerte (Körper,
  Gerbstoff, Süße in Worten), „Warum passt das?“ mit Quellenlinks (neuer Tab), „Zur Auswahl“ mit Empfehlung
  und bis zu zwei Alternativen (Antippen zeigt deren Details, nichts wird gespeichert). Schließen über Knopf,
  Hintergrund oder Escape, der Fokus kehrt zum Chip zurück; Scroll-Sperre und Ausblenden wie bei den anderen
  Sheets (`useModalScrollLock`, `useFadeOutClose`).
- Ladezustand: Glas füllt sich (CSS-Animation), bei „Bewegung reduzieren“ ohne Animation.
- Ladeanimation 26.11.2026 (Vorlage des Eigentümers: je ein leeres und ein volles Glas für Hell und Dunkel):
  Beim Einschätzen (Rezept, `WeinDazu`) und beim Erstellen bzw. Neuberechnen (Menü, Kopf der Weinbegleitung)
  zeigt `WeinGlas laedt` jetzt `WeinGlasLaden` (`WeinbegleitungTeile.js`): gefülltes Glas nach Vorlage, der Wein
  steigt mit einer Welle, bleibt kurz voll, blendet aus und beginnt neu (2,6 s je Durchlauf, nur CSS). Farben über
  die neuen Tokens `--color-wein-laden-glas` (hell #1a1a1a, dunkel #e0d5c7) und `--color-wein-laden-wein` (#7b0f0f).
  Bei „Bewegung reduzieren“ steht das Glas halb voll. Auf Wunsch des Eigentümers (26.11.2026) zeigt auch das
  ruhende Glas im Kopf der Menü-Weinbegleitung die neue Form (`VorlageGlas`, Zustände „leer“, „voll“, „laedt“):
  leer ohne, gefüllt mit Weinbegleitung, damit die Form beim Berechnen nicht wechselt. Die übrigen Gläser
  (Weinzeilen, Chip, Sheet, Seite „Weinbegleitung“) bleiben das dünne Konturglas. Test `WeinGlasLaden.test.js` (+4).
  Stand: PR #3799 (gemergt, Merge b3b1542).
  Nachtrag 27.11.2026 (Eigentümer: „Im Zustand Wein nicht berechnet soll die Weinglasanimation im leeren
  Weinglaszustand angezeigt werden“): Der Knopf „Passenden Wein finden“ (Rezept, `WeinDazu`, Status ohne Profil)
  zeigt `VorlageGlas` im Zustand „leer“ in 22 px statt des Konturglases, also dieselbe Form und Größe wie die
  Ladeanimation, die beim Antippen startet. Chip mit Ergebnis, Sheet und Weinzeilen bleiben beim Konturglas bzw.
  den eingerichteten Icons. Test in `WeinDazu.test.js` (+1). Stand: Branch claude/sharp-ramanujan-24txoj (Commit 6d4b49d, noch kein PR).
- Nachbesserung 14.11.2026: Ziehzone = Griff plus Titel (`touch-action: none`); ab 90 px oder mit Schwung
  (ab 30 px, 0,5 px/ms) schließt das Sheet und gleitet von der aktuellen Position nach unten, sonst federt es
  zurück. Der Griff ist ein Knopf „Schließen“ für Tastatur und Screenreader; das Antippen mit dem Finger
  löst ihn nicht aus (`preventDefault` im `touchend`). Mobil reagiert der Hintergrund nicht auf Antippen.
  `RecipeDetail` reicht `{ rot, weiss, keinStil }` (seit 23.11.2026 mit `weinKeinStil`, später mit `weinSuess` als
  `suess`, gebildet über `weinIconsAus` in `anzeige.js`) aus `getEffectiveIcon` (Dunkelmodus beachtet) an `WeinDazu`; das
  Symbol (`WeinSymbol`) und `Gruende` mit `mitQuellen` liegen in `WeinbegleitungTeile.js`. Das Menü
  (`Weinbegleitung.js`) zeigt seit PR 6 keine Quellen mehr und seit 23.11.2026 dieselben Icons (`MenuDetail` reicht sie durch). Geprüft in iPhone-13-Emulation
  über eine Vorschau-Seite (nicht im Repo).
- Animation 14.11.2026: Das Sheet fährt mobil beim Öffnen von unten ganz hoch (`translateY(100%)` → 0, 0,3 s)
  und beim Schließen wieder ganz nach unten (0,25 s, passend zu `FADE_OUT_MS`); kein Einblenden mehr per
  Deckkraft. Das mittige Desktop-Fenster behält das leichte Einschweben mit Ausblenden (eigene Keyframes
  `wein-dazu-fenster-*`). Nur CSS (`WeinDazu.css`); `prefers-reduced-motion` unverändert ohne Animation.
- Die vier RecipeDetail-Testdateien mocken `userManagement` mit fester Funktionsliste; dort steht jetzt
  `canEditRecipes: () => false`, damit die neue Zeile die bestehenden Tests nicht berührt.
- Im Browser geprüft über eine Vorschau-Seite nur mit `WeinDazu` (Vite, Callable und Rolle als Platzhalter):
  Mobil 390 px und Desktop 1280 px, hell und dunkel, Sheet, Alternative, Laden, Fehler; keine Konsolenfehler.
  Nicht in der echten App mit Login geprüft.

Umsetzungsnotizen PR 4:
- Anzeige aus dem gespeicherten Snapshot, ohne KI-Aufruf; auch Leser und die Freigabe-Seite (`MenuSharePage`
  rendert `MenuDetail` mit `isSharedView`) sehen das Ergebnis, ohne Knöpfe. Erstellen, Neu berechnen,
  Moduswechsel, Tauschen und „Fixierung lösen“ nur mit `canEditMenu` und `canEditRecipes` und nie mit
  `isSharedView`.
- Erstellen und „Neu berechnen“: Der Client prüft je Rezept (ohne Drinks-Sektion) mit `istWeinprofilAktuell`,
  ob das Profil fehlt oder veraltet ist, und schickt nur diese IDs in Blöcken zu 20 an das Callable (ohne
  Web Crypto alle, der Server überspringt Aktuelles). Danach rechnet die Engine mit den neuen Profilen, der
  Snapshot wird gespeichert. Teilweise Fehler erscheinen als Hinweis, der Snapshot wird trotzdem gespeichert;
  hat danach kein Gang ein Profil, wird nichts gespeichert und eine Fehlermeldung erscheint.
- Moduswechsel, Tauschen und „Fixierung lösen“ rechnen nur neu und speichern, ohne KI-Aufruf.
- Veraltet: Der Menü-Hash (`menueHashEingabe`: Kennung `weinbegleitung-v1`, `RULES_VERSION`, je Sektion außer
  Drinks Name und `[recipeId, Profil-inputHash]`) weicht ab, oder ein Rezept wurde nach seinem Profil geändert.
- `MenuDetail` übernimmt das Menü beim Öffnen einmal; der Hook hält deshalb den gespeicherten Snapshot selbst
  nach, damit er sofort sichtbar ist.
- `MenuDetail.test.js` mockt `userManagement` und `menuFirestore` mit fester Liste; dort stehen jetzt
  `canEditRecipes: () => false` und `saveMenuWeinbegleitung`.

Umsetzungsnotizen Kalibrierung Süße (14.11.2026):
- Ursache (nachgestellt mit geschätzten Profilen, nicht mit echten Menüdaten): Herzhafte Gerichte mit etwas
  Süße (Zwiebeln, Äpfel, Honig) bekommen von Gemini Süße 1 oder 2. R3 zog trockenen Weinen dafür 3 bzw. 6
  Punkte ab, einem Süßwein bei Süße 1 aber nur 2 und bei Süße 2 gar nichts. Dazu nahm der Gang das Maximum
  über alle Rezepte, also bestimmte der Apfelrotkohl (Süße 2) oder die Preiselbeeren (Süße 3) die Süße des
  ganzen Hauptgangs, und Preiselbeeren als `sauce_dip` ersetzten den Wildjus. Ein Süßwein früh im Menü zog
  über „Süße fällt: −3“ die folgenden Gänge mit.
- Simulation mit neun typischen Festtagsmenüs (20 herzhafte Gänge, Profile geschätzt, Skript nicht im Repo):
  vorher 5 Gänge mit Süßwein und 4 mit „Bier oder Wasser“ (u. a. Gans mit Rotkohl, Rehrücken mit
  Preiselbeeren, Rinderrouladen mit Rotkohl), „Ein Wein für alles“ einmal Süßwein; nachher 0 und 0. Feinherb
  bleibt dort, wo das Gericht selbst süß ist (Ziegenkäse mit Honig, Ente mit Orangensauce, Bergkäse mit
  Feigensenf). G1 bis G9 und E1 bis E3 sind unverändert grün; die neuen Golden-Tests G10 bis G14 und die
  Prüfung über alle herzhaften Kombinationen sind gegen die alte Engine rot.
- Scores nachher (bester Stil): G10 Gans mit Apfelrotkohl und Klößen `rot_kraeftig` 2,3 („passt“, ohne
  Alternative); G11 Rehrücken mit Preiselbeeren `rot_kraeftig` 1,9; G12 Ziegenkäse mit Honig
  `weiss_aromatisch_feinherb` 3,3; G13 Ente mit Orangensauce `weiss_aromatisch_feinherb` 3,1; G15 Birne mit
  Gorgonzola `suesswein_edel` 3,5. Gans und Reh liegen knapp über `S_MIN` (siehe Offen).
- Foie gras mit Sauternes geht damit nicht mehr (Gänseleber ist Geflügel, kein Dessert); feinherb bleibt dort
  die Empfehlung. Bewusst in Kauf genommen.

Umsetzungsnotizen Kalibrierung Auswahl (14.11.2026):
- Eingegrenzt über die Anzeige (die echten Gemini-Werte des Menüs kennt das Repo nicht): Die Optionen
  stehen nach Score sortiert, im Screenshot Rot vor Weiß. Eine Suche über 700.000 Pizza-ähnliche
  Gang-Profile findet 2.728 mit genau diesem Bild (R11, `rot_mittel` vor `weiss_aromatisch_feinherb`,
  beide „passt bedingt“). Alle haben Tomatensauce, Schärfe und Bitter höchstens 1, 95 % Süße 2, fast
  alle Intensität 4 oder 5. Auslöser ist also eine süße Pizza (Hawaii, Honig, Feigen, karamellisierte
  Zwiebeln) im Maximum, nicht Schärfe.
- Nachgestellt in G16 mit geschätzten Profilen: Margherita (Intensität 4, Leitrezept), Salami, Funghi,
  Hawaii (Süße 2). Die alte Engine zeigt genau das Bild vom 14.11.2026; Max-Profil Mozzarella, Tomate,
  Intensität 4, Süße 2, Salz 3, Fett 3: `rot_mittel` 1,3 (ohne R3 wären es 4,3), feinherb 0,3. Für sich
  bekommen Margherita, Salami und Funghi `rot_mittel` mit „passt“ bis „passt gut“ (3,3 bis 4,9), die Hawaii
  feinherb; neu hat der Gang `rot_mittel` 3,8 („passt gut“).
- Zweiter Fall derselben Ursache (G17): Eine scharfe Pizza unter vier machte den Gang mit der alten Engine zu
  „Weißwein, aromatisch und feinherb“ (R4 kostet `rot_mittel` 5 Punkte); neu bleibt er bei `rot_mittel`.
- Grenze: Stuft Gemini fast jede Pizza mit Süße 2 und Intensität 4 ein, hilft der Median wenig (Margherita
  allein dann 1,3). In der Simulation mit vier Pizzen, alle Süße 2, kommt der Gang neu noch auf 2,1
  („passt“). Prüfen lässt sich das am Chip „Wein: …“ der einzelnen Pizza (siehe Offen).
- Median statt Mittelwert: Beim Mittelwert hängt der Gang an einer Ausreißer-Pizza. In einer Simulation
  mit einer Diavola (Schärfe 2, Chilisauce) unter vier kippte er knapp zu feinherb (2,95 gegen 2,85), weil
  R4 `rot_mittel` bei dieser einen Pizza 7 Punkte unter die anderen drückt; der Median bleibt bei
  `rot_mittel`. Minimum (wie „Ein Wein für alles“) hieße: Der Wein muss auch zur süßesten oder schärfsten
  Pizza passen, also wieder „Bier oder Wasser“.
- Auswahl nur aus Rezepten mit der Rolle des Leitrezepts: Ein Salat neben dem Braten (Rolle `salat`) zählt
  weiter voll ins Profil des Bratens, statt als gleichrangiges Gericht den Median zu ziehen. Der Test
  „nimmt das Hauptgericht als Leitrezept …“ bleibt damit unverändert.
- Andere Gänge mit mehreren gleichrangigen Rezepten ändern sich mit (Simulation, Profile geschätzt):
  Grillabend (Steak, Bratwurst, Hähnchen) `rot_mittel` „passt“ statt `rot_kraeftig` „passt gut“;
  Lachstatar und Bruschetta als zwei Vorspeisen `rose_trocken` „passt gut“ statt `weiss_leicht_frisch`
  „passt hervorragend“ (Weiß bleibt Option mit „passt gut“); zwei Pizzen, eine davon sehr scharf, bleiben
  bei feinherb (bei zweien ist der Median der Mittelwert).
- In Kauf genommen: Stuft Gemini eine Beilage als `hauptgericht` ein (z. B. ein Gratin mit Speisekategorie
  Hauptgericht), zählt sie im Median so viel wie das Hauptgericht.
- Gespeicherte Menü-Weinbegleitungen gelten mit `2026-11-5` als veraltet; „Neu berechnen“ kostet keinen
  KI-Aufruf. Die Einzelrezept-Ansicht ändert sich nicht.

Umsetzungsnotizen PR 5:
- Backfill-Aufruf: `backfillWeinprofile({cursor, anzahl})`, Antwort `geprueft`, `neu`, `uebersprungen`,
  `fehlgeschlagen`, `fehlerGruende`, `naechsterCursor` (null, wenn fertig), `fertig`, `tageslimitErreicht`,
  `gesamt` (nur beim ersten Aufruf), `remainingRequests`, `dailyLimit`. Ist das Limit schon vor dem ersten
  Rezept erschöpft, kommt `resource-exhausted`. Schätzen und Speichern teilen sich mit `generateWeinprofile`
  den Helfer `schaetzeUndSpeichere` (nur das Feld `weinprofil`, `updatedAt` bleibt).
- Der Client bricht ab, wenn eine Antwort ohne Fortschritt kommt (nicht fertig, aber kein neuer Cursor), statt
  von vorn zu beginnen. Verlässt man die Seite, endet der Lauf nach der laufenden Seite.
- Zeitlimits im Client: `generateWeinprofile` 125 s (Function 120 s; 20 Rezepte brauchen bis zu fünf
  Gemini-Runden), `backfillWeinprofile` 310 s (Function 300 s). Vorher galt der SDK-Standard von 70 s.
- Freigabe: `getSharedMenuByShareId`, `getSharedRecipesByIds` und `getSharedRecipeByShareId` liefern
  `weinbegleitung` und `weinprofil` mit; ein Function-Test sichert das ab. Gäste lösen weiter keinen KI-Aufruf
  aus (Knöpfe nur mit Rolle ab edit und nie mit `isSharedView`).
- Die Weinstile auf der Seite nennen die Einschränkung aus der Kalibrierung (`nurZu`, Helfer `nurZuText` in
  `anzeige.js`): Likörwein „nur zu Dessert und Käse“, edelsüß „nur zu Dessert und Blauschimmelkäse“.
- Im Browser geprüft über eine Vorschau-Seite mit Kachel und Seite (Vite, Callable und Symbole als
  Platzhalter): Mobil 390 px und Desktop 1280 px, hell und dunkel, Backfill mit Fortschritt, Fertig mit
  Fehlschlag; keine Konsolenfehler, keine waagrechte Scrollleiste. Nicht in der echten App mit Login geprüft.

Umsetzungsnotizen PR 7:
- Simulation über alle 220 Kombinationen aus zwei oder drei der elf herzhaften Golden-Gerichte (G1 bis G5,
  G10 bis G15; Skript nicht im Repo): Der Vorrang „ideal zu einem Gang“ ändert die Wahl in 3 von 440 Optionen,
  alle Weiß (z. B. Lachstatar und Spargel: `weiss_leicht_frisch` 5,8 / 3,8 statt `weiss_gruen_aromatisch`
  4,3 / 4,1, als Test festgehalten). 425 von 440 Optionen sind für mindestens einen Gang der beste Kandidat
  ihrer Farbe. Weiß und Rot passen in 126 der 220 Menüs am besten zu verschiedenen Gängen (bei Gleichstand
  zählte der erste Gang). In 148 (Weiß) bzw. 172 (Rot) Kombinationen passt kein Stil der Farbe zu allen
  Gängen; die Option heißt dann „passt bedingt“. Gemischte Testmenüs (Fisch, Curry, Wild, Käse) sind
  vermutlich strenger als echte Menüs.
- Festmenü G1 → G5 → G6: Rot `rot_mittel` (Empfehlung, „passt“, am besten zum Hauptgang), Weiß `weiss_voll`
  („passt bedingt“, ebenfalls am besten zum Hauptgang), Dessert `likoerwein`. „Weiß zur Vorspeise, Rot zum
  Hauptgang“ geht hier nicht, ohne „für alles“ aufzugeben: Der beste Weißwein zum Lachstatar
  (`weiss_leicht_frisch`, 5,8) läge beim Schmorbraten bei −6,9.
- Zusammenfassung im Kopf: „Ein Wein für alle Gänge: Weiß oder Rot.“, mit Dessert „… außer dem Dessert …“,
  ohne Empfehlung „Kein Weiß- oder Rotwein passt zu allen Gängen. Pro Gang passt hier besser.“ Der
  Kopf hat seit 14.11.2026 (Wunsch des Eigentümers) keine getönte Fläche mehr; die Empfehlung ist dort
  wie am Gang getönt statt umrahmt, der Umschalter liegt auf `--color-surface-subtle`.
- Alte Clients (zwischengespeicherte PWA) zeigen neue Ein-Wein-Snapshots bis zum Update je Gang nur mit der
  Empfehlung, weil die Gänge keine `optionen` mehr tragen.
- Im Browser geprüft über eine Vorschau-Seite ohne Firebase (Vite, Snapshot aus den Fixtures, nicht im Repo):
  Mobil 390 px und Desktop 1280 px, hell und dunkel, Bearbeiter und Leser, aufgeklappt mit Gründen je Gang;
  „Pro Gang“ unverändert; keine Konsolenfehler, keine waagrechte Scrollleiste. Nicht in der echten App mit
  Login geprüft.

Umsetzungsnotizen PR 8:
- Rezept: `regionFuerRezept` nimmt die erste Kulinarik mit Region (`['Vegetarisch', 'Italienische Küche']` →
  Italien). Mehrdeutiges entscheidet die Reihenfolge der Daten: „Südtiroler Küche“ ist Italien, „Tiroler
  Küche“ Österreich.
- Menü-Gang: Gezählt werden die Rezepte der Auswahl (die Gerichte, nach denen der Wein gewählt wird), damit
  ein deutscher Kartoffelsalat neben drei Pizzen die Region nicht kippt; haben sie keine Kulinarik, alle
  Rezepte der Sektion (auch Beilagen).
- Der bestehende Test des Rezept-Sheets (Rinderschmorbraten, Deutsche Küche) zeigt jetzt „Lemberger aus dem
  Barrique, Cabernet Sauvignon“ statt „Cabernet Sauvignon, Syrah“.
- Nicht im Browser geprüft (nur Text in bestehenden Zeilen und eine neue Hinweiszeile mit
  `--color-text-muted`).

Umsetzungsnotizen Analyse 15.11.2026 (Grundlage für W1 bis W10, nichts davon umgesetzt):
- Methode: Engine unverändert gegen 64 typische Gerichte (Fisch, Geflügel, Schwein, Rind, Wild, Wurst,
  vegetarisch, asiatisch, Desserts), Profile so geschätzt, wie Gemini sie vermutlich einstuft; je Gericht die
  Stile, die fachlich ohne Stirnrunzeln passen. Beides stammt von Claude, nicht aus echten Profilen und nicht
  von einem Sommelier. Skripte nicht im Repo.
- Stand heute: Empfehlung fachlich stimmig bei 47 von 64, mit den Alternativen 58 von 64; „Bier oder Wasser“
  bei BBQ Chicken Wings, Pulled Pork und Chili con Carne. Fehlgriffe nach Muster: (1) Kein Rotwein verträgt
  Süße 2 (R3 −3): BBQ-Gerichte R11, Sauerbraten nur `rot_kraeftig` 1,9. (2) Schärfe 2 kostet `rot_mittel`
  5 Punkte (R4): Chili R11. (3) R5 (Umami ohne Salz) trifft Steak (2,5, „passt“) und Reh (G11, 1,9).
  (4) `sc:rotwein_jus` ist nur bei `rot_kraeftig` „stark“: Coq au vin, Entenbrust und Schweinebraten
  bekommen kräftigen Rotwein statt Spätburgunder oder Lemberger. (5) `hk:wurst_schinken` „stark“ bei
  `rot_mittel`: Flammkuchen und Bratwurst mit Sauerkraut bekommen Rotwein, obwohl der Speck nur Akzent ist.
  (6) `hk:huelsenfruechte_getreide` ist nur bei `rot_mittel` „gut“: Falafel und Dal bekommen Rotwein.
  (7) Feinherb hat `hk:schwein_kalb` als „gut“: Wiener Schnitzel bekommt feinherb statt Grünem Veltliner.
- Stabilität: 762 Einzelstörungen (je Gericht jeder Zahlenwert ±1); die Empfehlung kippt in 12 %. Je Feld:
  Intensität 43 %, Süße 16 %, Schärfe 9 %, Salz 5 %, die übrigen höchstens 3 %. Bei 15 von 64 Gerichten liegt
  die erste Alternative höchstens 0,5 unter der Empfehlung, bei zwei Gerichten gleichauf (dann entscheidet die
  Reihenfolge der Wissensbasis).
- Paket W3 (a bis e) zusammen: 52 von 64, mit Alternativen 62 von 64, kein R11 mehr im Set; G10 Gans bleibt
  `rot_kraeftig` 2,3 („dunkles Geflügel“, W4c). Die Kippquote bleibt bei 12 % (Wechsel von oder zu R11:
  19 → 10); stabiler werden die Eingangswerte nur über den Prompt (W4a).
- Einzeln geprüft und verworfen: `sc:rotwein_jus` als „gut“ bei `rot_mittel` (ändert keine Empfehlung),
  R5-Ausnahme bei Fett ab 2 (Risotto alla milanese kippt zu Rotwein), `sc:tomate` als „gut“ bei
  `weiss_leicht_frisch` (hilft der Pizza nicht, Bouillabaisse kippt), R3-Stufe 1 generell ohne Strafe
  (Panna cotta mit Beeren bekäme feinherb statt Süßwein), der neue Stil mit `suesse` 1 statt
  `fruchtsuesse` (Reh mit Preiselbeeren bekäme einen Wein mit Restsüße, G11 rot).
- Gegen die echten Jest-Suites der Weinbegleitung geprüft (Paket eingespielt, danach zurückgesetzt):
  Golden G1 bis G17, E1 bis E3 und die Prüfung „kein Süßwein zu Herzhaftem“ grün. Rot, wie bei solchen
  Änderungen zu erwarten, sechs Einzeltests: Zahl der Stile, Rangliste aller Stile, R3- und R4-Einzelwerte,
  eine Alternativenliste im Einzelrezept-Test, Fingerabdruck der `RULES_VERSION`.

Umsetzungsnotizen PR 9 (W1 Weinprofil-Einblick):
- Sichtbar nur mit `currentUser.weinprofilEinblick` (`src/app/useAnmeldung.js` setzt das Flag aus `rolePermissions/{rolle}`,
  Standard nur Admin) und nie mit `isSharedView`. Der Einblick hängt am Sheet: Ohne Profil (Knopf „Passenden
  Wein finden“) und bei Rollen ohne Wein (Getränk, Sauce, Beilage, Gebäck: kein Chip) gibt es keinen. Ein als
  Beilage eingestuftes Hauptgericht bleibt damit weiter unsichtbar (Folgeschritt, falls nötig).
- Gerechnet wird mit `bewerteAlleStile` wie bei der Empfehlung; ein Test prüft, dass die Aufschlüsselung je
  Stil genau den Score ergibt. „Neutral“ steht mit seinen Punkten da (Hauptzutat +0,8 bzw. +1, Zubereitung
  +0,5, Sauce +1), damit sichtbar wird, dass ein nicht genannter Tag positiv zählt. Gestrichelter Rahmen: Der
  Stil ist kein Kandidat (unter `S_MIN` oder laut `nurZu` ausgeschlossen).
- „Werte kopieren“ über `navigator.clipboard.writeText`; ohne Zwischenablage erscheint „Kopieren nicht
  möglich“. Für W2 schickt der Eigentümer 15 bis 20 kopierte Zeilen mit seiner Erwartung je Gericht.
- Im Browser geprüft über eine Vorschau-Seite (Vite, Rolle und Callable als Platzhalter, nicht im Repo):
  mobil 390 px und Desktop 1280 px, hell und dunkel, auf- und zugeklappt; keine Konsolenfehler, keine
  waagrechte Scrollleiste. Umbrochen wird nur zwischen den Einträgen der Aufschlüsselung. Nicht in der echten
  App mit Login geprüft.

Umsetzungsnotiz Kategorie-Sperre (15.11.2026): Rezepte mit der Speisekategorie „Gebäcke & Teige“ bekommen nie
eine Weinempfehlung, unabhängig von der KI-Rolle. Client `src/utils/weinbegleitung/ohneWein.js`
(`istOhneWein`): kein Chip und kein „Passenden Wein finden“ in `WeinDazu`, im Menü zählen solche Rezepte wie
Getränke nicht mit (`bildeGangProfil`) und werden nicht eingeschätzt. Server (`istOhneWein` in
`functions/shared/weinprofil.js`): `generateWeinprofile` und `backfillWeinprofile` überspringen sie ohne
KI-Aufruf und ohne Tageslimit. Die Liste steht an zwei Stellen und muss gleich bleiben. Vorhandene Profile
bleiben im Rezept liegen, werden aber nicht mehr angezeigt. Kein Tech-Check-Befund berührt.

Umsetzungsnotiz Drinks (21.11.2026): Die Speisekategorie „Drinks“ steht jetzt ebenfalls in
`KATEGORIEN_OHNE_WEIN` (Client und Server). Drink-Rezepte zeigen damit keinen Chip und kein „Passenden Wein
finden“ mehr, zählen im Menü nicht mit und bekommen serverseitig kein Profil. Grund: Die KI-Rolle `getraenk`
griff nicht zuverlässig, Drinks bekamen Empfehlungen. Kein Tech-Check-Befund berührt.

Umsetzungsnotiz KI-Modell (21.12.2026, Tech-Check F29): Google hat `gemini-2.5-flash` zum 01.12.2026
abgekündigt und leitet Anfragen seitdem still auf `gemini-3.5-flash-lite` um. Die Profile seit dem 01.12.
stammen also schon von diesem Modell, obwohl `modell` den alten Namen trägt. Jetzt steht
`gemini-3.5-flash-lite` in `functions/shared/geminiConfig.js`, `temperature` ist aus der Anfrage entfernt
(für dieses Modell abgekündigt), und `modell` speichert das Modell aus `modelVersion` der Antwort. Vorhandene
Profile bleiben gültig: Der Hash und `istAktuellesWeinprofil` hängen nicht am Modell, es wird nichts neu
geschätzt. PR #3894 gemergt 21.12.2026 (Merge 2df70b1), deployt mit Lauf 2257.

Nachtrag KI-Modell (21.12.2026, Tech-Check F29, Paket 3): Entscheidung des Eigentümers: `modell` ist das
angefragte Modell, das antwortende steht daneben in `modellAntwort` (null, wenn die Antwort keins nennt).
PR #3894 hatte in `modell` das antwortende gespeichert; seit dessen Deploy sind beide gleich
(`gemini-3.5-flash-lite`), vorhandene Profile bleiben also richtig. Die Anfrage setzt die Denkstufe
ausdrücklich (MINIMAL). Der Weinprofil-Einblick zeigt weiter `modell`. PR #3896 gemergt 21.12.2026 (Merge 016e21f), Deploy-Lauf 2259 erfolgreich.

## Offen

- **Ausbau nach der Analyse vom 15.11.2026 (Vorschläge, Entscheidung beim Eigentümer).** Zahlen und Grenzen
  der Simulation in den Umsetzungsnotizen „Analyse 15.11.2026“. Reihenfolge = empfohlene Reihenfolge.
  - **W1 Weinprofil-Einblick:** umgesetzt mit PR 9, gesteuert über die Berechtigung `weinprofilEinblick`
    statt fest für Admins (siehe „Weinprofil-Einblick (W1)“ unter „Entschieden“). Offen: nach dem Merge in
    der echten App prüfen.
  - **W2 Echte Profile als Prüfset:** 15 bis 20 echte Profile (nur die Listenwerte, keine Rezepttexte) mit
    fachlicher Erwartung als Golden-Tests festhalten und W3 vor dem Merge dagegen prüfen. Weg: Der Eigentümer
    kopiert sie mit „Werte kopieren“ im Einblick und nennt je Gericht, welcher Wein fachlich passt.
  - **W3 Kalibrierung 3** (eine `RULES_VERSION`, kein KI-Aufruf, Profile bleiben gültig): (a) neuer Stil
    „Rotwein, fruchtig und weich“ (Primitivo, Zinfandel, Garnacha): Körper 4, Gerbstoff 1, Alkohol 3, trocken
    (`suesse` 0) mit neuem Feld `fruchtsuesse` 1, das nur R3 mildert; Passung stark `sc:rauch`,
    `zb:gegrillt_geroestet`, gut `hk:schwein_kalb`, `hk:rind_lamm`, `hk:wurst_schinken`, `sc:suess_fruchtig`,
    `sc:tomate`, `sc:scharf_chili`, meiden Fisch, Meeresfrüchte, Frischkäse, Frucht- und Cremedesserts;
    Kulinarik-Beispiele ergänzen (Primitivo und Zinfandel stehen heute bei kräftig bzw. mittelkräftig, das
    deutsche Beispiel fachlich klären). (b) R4 gestuft: Schärfe 2 kostet die halbe Strafe (offener Punkt unten).
    (c) R5 gilt nicht für `rind_lamm` und `wild` (Eiweiß und Fett puffern den Gerbstoff). (d) Feinherb ohne
    `hk:schwein_kalb` als „gut“. (e) R3: Eine Spur Süße (Gericht 1, Wein trocken) kostet nichts; bei Süße 2
    bleibt es bei 3. Wirkung in der Simulation: 47 → 52 von 64; BBQ, Pulled Pork und Chili bekommen einen
    Rotwein statt „Bier oder Wasser“; Steak 2,5 → 4,5, Reh mit Preiselbeeren 1,9 → 4,9; die Weiß-Option zur
    Pizza wird `weiss_voll` statt feinherb (löst „Weißwein zu Pizza“). (b) wirkt erst zusammen mit (a).
  - **W4 Profil v2** (neue `HASH_KENNUNG`, also ein Backfill aller Rezepte; deshalb gebündelt und erst nach W1
    und W2): (a) Intensität im Prompt mit Referenzgerichten je Stufe verankern; sie ist der größte Hebel für
    schwankende Empfehlungen (±1 kippt die Empfehlung in 43 % der Fälle). (b) Süße-Skala verankern (offener
    Punkt unten). (c) `gefluegel` in hell und dunkel teilen (Ente, Gans → Spätburgunder; Gans bleibt sonst bei
    `rot_kraeftig` 2,3).
  - **W5 Gleichauf ehrlich zeigen:** Liegt die erste Alternative höchstens 0,5 unter der Empfehlung (15 von 64
    Gerichten), zeigt das Rezept-Sheet beide als gleichwertig statt „Empfehlung“ und „Alternative“. Im Menü
    bräuchte es dafür ein Snapshot-Feld, weil Scores nicht gespeichert werden.
  - **W6 Konfidenz nutzen:** `konfidenz` wird gespeichert, aber nirgends ausgewertet. Nach W1 (echte
    Verteilung bekannt) eine Schwelle festlegen, unter der das Sheet „unsichere Einschätzung“ zeigt.
  - **W7 Kochwein-Hinweis:** Steht Wein in den Zutaten (Rotwein, Weißwein, Riesling, Marsala, Sherry, Portwein,
    Sekt …) und passt seine Farbe zur Empfehlung oder einer Option, nennt das Sheet ihn („Im Rezept steckt
    Weißwein, derselbe Stil passt auch ins Glas“). Erkennung per Wortliste beim Anzeigen wie die Kulinarik,
    ohne `RULES_VERSION`.
  - **W8 Brücke zur Event-Getränkeplanung:** Menü mit verknüpftem Event: Hinweis, welche Weinfarben die
    Begleitung vorsieht und ob die Getränkeauswahl des Events sie abdeckt (Kategorien `wein_weisswein`,
    `wein_rose`, `wein_rotwein`, `sekt` gibt es). Mengen rechnet die Eventplanung schon (Gewichte je Kategorie,
    Puffer); das Nicht-Ziel „Mengenplanung“ der Weinbegleitung bleibt unberührt.
  - **Konkrete Weine im Menü bestätigen (Eigentümer, PR KW):** (a) Zuordnung über Kategorie, Geschmacksprofil und Rebsorte (Tabelle in `getraenkStil.js`, fachlich gegenlesen, etwa Corvina als leichter Rotwein, Zinfandel und Primitivo als kräftig, Chenin Blanc als mild). (b) ~~Rückfall auf die Weinstile, wo kein Wein `S_MIN` erreicht~~ entschieden 17.12.2026 (Eigentümer, PR KW2): Die eigenen Weine stehen, sobald einer infrage kommt, unter `S_MIN` als „passt bedingt“ ohne Empfehlung mit „Besser passt: <Stil>“ (siehe Nachtrag unter „Konkrete Weine im Menü“). (c) ~~Größe der Kacheln~~ entschieden 17.12.2026: Querformat (siehe „Konkrete Weine im Menü“ (d) unter „Entschieden“); offen nur, ob die Größen (750 ml) doch auf die Kachel sollen. (d) ~~Freigabe-Seiten: Gäste laden keinen Getränkekatalog und kein Event, sie sehen weiter die Weinstile~~ entschieden 17.12.2026 (Eigentümer, PR KW3): Callable `getSharedMenuWeine` über die `shareId`, nur Weine und Sekt mit Whitelist, Event-Weine nur bei Autor = Event-Besitzer (siehe Nachtrag unter „Konkrete Weine im Menü“). ~~Offen: Rules für `authorId`, `eventId`, `eventOwnerId` (Tech-Check S36) als eigener kleiner PR~~ erledigt 28.12.2026 (vorher, 21.12.2026: `authorId` mit Tech-Check S37 in PR #3892, offen – ein neues Menü trägt die eigene uid, den Autor wechselt nur ein Admin; damit liest `getSharedMenuWeine` nur das Event des tatsächlichen Autors. `eventId` und `eventOwnerId` setzte der Autor weiter frei; jetzt nur noch auf ein eigenes Event); Event-Weine für andere Mitglieder in der normalen App-Ansicht. (e) Haben zwei Weine denselben Stil, kann „Als Empfehlung festlegen“ nur den Stil fixieren; es gewinnt der zuerst genannte Wein. (f) Mit W8 (Brücke zur Event-Getränkeplanung) verwandt: Die Kacheln zeigen schon, welche Weine des Events zu welchem Gang passen; offen bleibt der Hinweis, welche Farbe fehlt.
  - **W9 Empfang:** Hat das Menü in „Drinks“ nichts, schlägt der Kopf der Weinbegleitung zum Empfang einen
    trockenen Schaumwein vor.
  - **W10 Alkoholfreie Begleitung:** heute Nicht-Ziel (Feld `alkoholfrei` vorbereitet). Neu entscheiden?
  - **Tracker kürzen?** Mit rund 27.000 Tokens ist diese Datei länger, als ein Lesedurchgang fasst (25.000);
    „Offen“ steht am Ende und fällt beim ersten Lesen heraus. Vorschlag: Umsetzungsnotizen abgeschlossener PRs
    in `docs/vorhaben/weinbegleitung-notizen.md` verschieben (Archiv, kein zweiter Tracker).

- **Kalibrierung Auswahl bestätigen (Eigentümer):** (a) Median über die Rezepte der Auswahl (Alternative:
  Mittelwert, siehe Umsetzungsnotizen). (b) Zur Auswahl gehören nur tragende Rezepte mit der Rolle des
  Leitrezepts. (c) Im echten Pizza-Menü „Neu berechnen“ und gegenlesen; ist es dann immer noch „Bier oder
  Wasser“, liegt es an den Profilen der einzelnen Pizzen (Rezeptseite: Chip „Wein: …“ je Pizza). Dann
  ist der Hebel die Süße: R3 oder die Süße-Skala im Prompt (eigener Punkt unten).
- **Weißwein zu Pizza (Eigentümer):** Die Weiß-Option bleibt „aromatisch und feinherb“ (Riesling feinherb,
  Gewürztraminer, Bacchus). Grund: R3 zieht trockenen Weinen schon für Süße 1 (Tomatensauce) einen Punkt ab,
  und kein trockener Weißwein hat `sc:tomate` in der Passung. Hebel: `sc:tomate` als „gut“ bei
  `weiss_leicht_frisch` oder R3-Strafe für Abstand 1 auf 0 (fachlich: „Eine Spur Süße verträgt ein trockener
  Wein“, so steht es schon in `konstanten.js`). Beides ändert viele Gerichte und braucht neue Golden-Werte.
  Simulation 15.11.2026: `sc:tomate` hilft der Pizza nicht, Abstand 1 generell ohne Strafe trifft auch Desserts.
  Vorschlag W3e: ohne Strafe nur bei Gericht-Süße 1 und trockenem Wein; dann ist die Weiß-Option `weiss_voll`.
- **Kulinarik bestätigen (Eigentümer, PR 8):** (a) Die Kulinarik ändert nur die Beispiele, nicht die Wahl des
  Stils. Begründung: Der Stil folgt Struktur und Aromen des Gerichts (Tomatensauce, Fett, Schärfe), und die
  stecken schon im Profil; ein Bonus „italienische Küche → Rotwein“ zählte das doppelt und machte aus
  Vitello tonnato oder Fritto misto einen Rotwein-Gang. Ein Regionsbonus je Stil wäre machbar (neue
  `RULES_VERSION`, neue Golden-Werte), ist aber nicht umgesetzt. (b) Fachlich gegenlesen: die regionalen
  Beispiele in `kulinarik.json` (u. a. Arneis als „grün und aromatisch“, Mencía als leichter Rotwein,
  „Lemberger aus dem Barrique“ als kräftiger deutscher Rotwein, Zinfandel bei mittel und kräftig).
  (c) Erkennung über Wortstämme: eigene Küchen-Namen ohne Länderbezug (z. B. „Mediterran“, „Alpenküche“)
  bekommen keine Region.
- **R4 (Schärfe) gestuft?** Ab Schärfe 2 kostet ein mittelkräftiger Rotwein pauschal 5 Punkte, bei Schärfe 2
  wie bei 3. Eine Pizza mit scharfer Salami allein bekommt deshalb feinherb statt eines fruchtigen Rotweins.
  Hebel: Strafe für Schärfe 2 halbieren. Entscheidung beim Eigentümer. Simulation 15.11.2026: allein ändert das
  keine Empfehlung im Set; zusammen mit dem fruchtigen Rotwein (W3a) bekommt Chili con Carne einen Wein (W3b).

- **„Ein Wein im Kopf“ bestätigen (Eigentümer):** (a) Vorrang: „passt zu allen Gängen“ vor „ideal zu einem
  Gang“ (Begründung und Zahlen in den Umsetzungsnotizen zu PR 7). Umgekehrt wäre es eine Zeile in
  `waehleEinWeinStil`, empfiehlt dann aber Weine, die zu einem Gang klar nicht passen. (b) Kein Rosé mehr im
  Modus „Ein Wein“. (c) Dessert im Kopf nur mit seinem eigenen Wein, ohne Weiß/Rot-Option.

- **Fachlich gegenlesen (Eigentümer):** Kennwerte, Passungen und Beispiele der zwölf Stile (neu seit PR 6: Verdejo,
  Viognier, Zweigelt Rosé, Trollinger als dritte Rebsorte), die Regeltexte,
  die Stilnamen, die Zuordnung Quelle → Stil (vorläufig: deutsche Rebsorten auf das DWI-Seminarhandbuch,
  sonst Wine Folly) und die Schwellen. Auffällig: G9 empfiehlt im Modus „Ein Wein“ zu Lachstatar und
  Rinderschmorbraten einen mittelkräftigen Rotwein (Label „passt“). Das entspricht der Regel „höchstes
  Minimum“, wirkt aber fachlich gewagt.
- **Nach der Kalibrierung prüfen (Eigentümer):** In den echten Menüs „Neu berechnen“ und die Empfehlungen
  gegenlesen. Die Kalibrierung beruht auf geschätzten Profilen; die echten Gemini-Werte für Süße kennt das
  Repo nicht. Gans und Reh landen knapp über `S_MIN` – sind die Weine dort zu schwach begründet, wäre der
  nächste Hebel die Passung (z. B. `rot_leicht` zu Gans) statt weiterer Regeln.
- **Süße-Skala im Prompt verankern?** Der Prompt sagt nur „0 (nicht vorhanden) bis 3 (stark)“. Eine
  Verankerung (1 = Spur wie bei Zwiebeln oder Möhren, 2 = deutlich wie bei Glasur oder Fruchtsauce,
  3 = Dessert) machte die Schätzung stabiler, braucht aber einen Functions-Deploy und eine neue
  `HASH_KENNUNG`, also eine Neueinschätzung aller Rezepte. Entscheidung beim Eigentümer. Seit 15.11.2026 Teil
  von W4, zusammen mit der Intensität, die die Empfehlung stärker kippt als die Süße.
- **Icons im Kopf des Menüs und auf der Seite „Weinbegleitung“?** Seit 23.11.2026 zeigt das Menü die eingerichteten
  Icons in allen Weinzeilen und beim Hinweis „Hier lieber Bier oder Wasser“ (Entscheidung des Eigentümers). Offen: Das
  rot gefüllte Glas im Kopf der Menü-Weinbegleitung (Zeichen „es gibt eine Weinbegleitung“, füllt sich beim Berechnen)
  und die Gläser der zwölf Stile auf der Seite „Weinbegleitung“ bleiben eingebaut. Soll der Kopf das Rotwein-Icon und
  die Seite die Icons je Farbe zeigen? Teil entschieden 25.11.2026 (Hinweis des Eigentümers per Screenshot): Die Seite
  „Weinbegleitung“ zeigt die eingerichteten Icons je Stil (`WeinSymbol`; `Kueche.js` reicht `weinIconsAus` als `icons`
  durch, Rosé bleibt beim Glas). Offen bleibt nur der Kopf der Menü-Weinbegleitung.
  Rosé-Icon 25.11.2026 (Wunsch des Eigentümers): neuer Button-Icon-Schlüssel `weinRose` (mit Dunkelmodus-Variante, leer =
  Glas) in `customLists.js`/`buttonIconRows.js` (Gruppe Rezept-Details, nach Weißwein); `WeinSymbol` nimmt es für Rosé-Stile
  in Rezept-Sheet, Menü und Seite.
- **Quellen ungeprüft und sichtbar:** Im Rezept-Sheet stehen seit 14.11.2026 (#3664) keine Quellen mehr, im Menü
  noch. PR 5 bringt sie auf die Seite „Weinbegleitung“ unter „Chefkoch & mehr“ (Regeln mit Quellen und Quellenliste),
  wie in der Spezifikation geplant; der Eigentümer hat das nach Rückfrage ohne Änderungswunsch mergen lassen
  (14.11.2026). Die acht URLs sind aus der Arbeitsumgebung nicht erreichbar: Die Netzwerkregel sperrt alle sechs
  Hosts (wsetglobal.com, www.decanter.com, winefolly.com, symphonia-typo3-prod.deutscheweine.de, ichkoche.de,
  g-wie-gastro.de). Einmal durchklicken (Eigentümer).
  `abgerufenAm` bleibt `null`, bis jemand den Inhalt gegen die Regeln geprüft hat; das Datum erscheint dann auf
  der Seite.
- **Tech-Check S29, Rest:** Beim Anlegen eines Rezepts sind `ratingAvg`, `ratingCount` und `weinprofil` weiter
  frei. Schließen hieße, den Sammelimport (`handleBulkImportRecipes`) anzupassen; Import-Pfade sind laut
  Spezifikation tabu. Vorschlag: so lassen (Risiko gering), Entscheidung beim Eigentümer.

## Wichtige Stellen im Code

- Wissensbasis: `src/data/weinbegleitung/` (`stile.json`, `regeln.json`, `quellen.json`); Englisch und Französisch in `uebersetzungen.js`,
  angezeigt über `src/utils/weinbegleitung/sprache.js`, Texte der Rezeptansicht in `src/i18n/texte/wein.js`
- Rezeptansicht: `src/components/WeinDazu.js` und `.css`, eingebunden in `RecipeDetail.js` nach der Metadatenzeile
  (`rezeptansicht/Angaben.js`)
- Weinprofil-Einblick (W1): `src/components/WeinprofilEinblick.js` und `.css`, Helfer
  `src/utils/weinbegleitung/einblick.js`; Berechtigung `weinprofilEinblick` in `src/utils/userManagement.js`
  (`ROLE_PERMISSIONS_DEFAULT`), `src/app/useAnmeldung.js` (`RECHTE`) und `src/components/UserManagement.js`
  (`ROLE_PERMISSION_COLUMNS`)
- Menü: `src/components/Weinbegleitung.js` und `.css`, Hook `src/hooks/useMenueWeinbegleitung.js`, eingebunden in `MenuDetail.js` (Zusammenfassung vor `displaySections.map`, Weinzeile nach `section-title-row`); Modus „Ein Wein“ im Kopf: `EinWeinKopf` in `Weinbegleitung.js`, Umschaltung über `zeigtEinWeinImKopf` (`menue.js`); gemeinsame Bausteine `src/components/WeinbegleitungTeile.js`
- Seite „Weinbegleitung“: `src/components/WeinbegleitungSeite.js` und `.css`, Hook `src/hooks/useWeinprofilBackfill.js`, Kachel und Unterseite in `src/components/Kueche.js`; Backfill-Function in `functions/handlers/weinbegleitung.js`. Seit Mehrsprachigkeit PR 6o ist die Seite übersetzt (Texte in `src/i18n/texte/wein.js`, Weinstile über `src/utils/weinbegleitung/sprache.js`); der Admin-Teil „Profile nachtragen“ steht in `src/components/WeinprofilNachtragen.js` und bleibt deutsch
- Engine: `src/utils/weinbegleitung/` (`konstanten.js`, `profilSchema.js`, `wissensbasis.js`, `bewertung.js`,
  `gang.js`, `engine.js`), Tests daneben, Profil-Fixtures in `__fixtures__/profile.js`
- Konkrete Weine im Menü: `src/utils/weinbegleitung/getraenkStil.js` (Getränk → Stil) und `konkreteWeine.js` (Bewertung je Gang und
  „Ein Wein“), Kacheln in `Weinbegleitung.js` (`WeinKachel`), Getränke aus `MenuDetail.js` (`menuGetraenke`)
- Andockpunkte: Rezept `src/components/RecipeDetail.js` (nach der Metadatenzeile, `rezeptansicht/Angaben.js`); Menü
  `src/components/MenuDetail.js` (`displaySections.map`, Sektionstitel `section-title-row`; die Drinks-Sektion
  wird ausgeblendet, wenn sie leer ist und kein Event verknüpft ist)
- Menü-Daten: `src/utils/menuFirestore.js` (`updateMenu`), `src/utils/menuSections.js`
- Freigabe: `functions/handlers/sharing.js` (`getSharedRecipeByShareId`, `getSharedMenuByShareId`,
  `getSharedRecipesByIds` geben ganze Dokumente zurück, neue Felder kommen ohne Änderung mit);
  `src/components/MenuSharePage.js`
- KI-Muster: `functions/handlers/nutrition.js`, `functions/shared/auth.js` (`requireAiCaller`),
  `functions/shared/rateLimit.js` (`consumeDailyQuota`), `functions/shared/geminiConfig.js`,
  `functions/shared/secrets.js`; Sichtbarkeit: `isVisibleToUser` in `functions/fuerDichEntdecktRotation.js`
- Rules: `firestore.rules` (`match /recipes/{recipeId}`), Rules-Tests in `rules-tests/`
- Trigger: Auf Änderungen an `recipes` reagiert keiner (nur `onDocumentCreated` in
  `functions/handlers/importShortcut.js`); das Schreiben von `weinprofil` löst nichts aus.
