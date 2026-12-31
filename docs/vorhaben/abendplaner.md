# Vorhaben: Abendplaner

Tracker nach `CLAUDE.md`. Hier steht, was entschieden, was erledigt und was offen ist.
Zu Beginn jeder Arbeit daran zuerst lesen, nicht auf alte Chats verlassen. Stand: 29.12.2026 (Paket 6,
PR 1: Schema, strenge Prüfung, Hash, Firestore-Regel und Tests, PR #3895 gemergt; Modell-Fix aus Paket 3
vorgezogen, PR #3894 gemergt; Paket 3 abgeschlossen, PR #3896 gemergt; Paket 6, PR 2: Functions zum Schätzen,
Nachtragen und Löschen, PR #3898 gemergt; Paket 6, PR 3: „Ablauf prüfen“ am Rezept und Nachtragen für Admins,
PR #3899 gemergt; Paket 4, PR 1: Link-Erkennung, PR #3900 gemergt; Paket 5, PR 1: Nutzungszähler, PR #3901
gemergt; Paket 5, PR 2: Admin-Tabelle und Regel `authorName`, PR #3903 gemergt; Paket 4, PR 2: Teilen-Dialog,
PR #3902 gemergt; Paket 4, PR 3: Meldung je Ursache und Protokoll, PR #3904 gemergt; Paket 4 umgesetzt, Altbestand
`failedWebImports` gelöscht, Abnahme offen; Paket 6, Diagnose nach dem ersten echten Lauf: PR #3905 gemergt; Paket 6,
Regeln nach der ersten Abnahme: PR #3910 gemergt, alle fünf Proberezepte geschätzt; Notizen (Tech-Check P39), PR #3909 gemergt;
Paket 6, Chip „Ablauf prüfen“ nach der Berechnung nur für Admins: PR #3916 gemergt; Paket 6, verlinkte Rezepte
(Schema 2): PR #3919 gemergt; Paket 6, „Neu schätzen“ für Admins: PR #3920 gemergt; Paket 6, schärfere Prüfung (Kühlschrank ohne Hände,
Zeitprüfung, Prompt zu verlinkten Rezepten nur bei Links): PR #3921 gemergt; Paket 6, Zeiten in Worten: PR #3922 gemergt; Paket 7, PR 1:
Planer, Prüfer, Testmenü und Begründungen, PR #3924 gemergt; Paket 7, PR 2: Puffer, Auswege, zwei Testmenüs,
PR #3926 gemergt; Paket 6, PR 4: Testsatz festgelegt (15 Rezepte aus zwei Menüs und der gekürzte Rehrücken), PR #3925
gemergt; Paket 6, Grill und Pizzaofen als eigene Geräte: PR #3927
gemergt; Paket 7, PR 3: Grill und Pizzaofen im Planer: PR #3928 gemergt; Paket 10, PR 1: Uhrzeit je Gang:
PR #3929 gemergt; Paket 10, PR 2: verlinkte Rezepte und „am Vortag kochen“ im Planer:
PR #3931 gemergt; Paket 10, PR 2b: Vorgekochtes hält 36 Stunden:
PR #3934 gemergt; Paket 6, Formfehler bereinigen statt verwerfen (Regelstand 2): PR #3936 gemergt;
Paket 10, PR 3: Knopf „Ablauf planen“ und Ansicht: PR #3937 gemergt; Paket 6, Wartestufen, PR 1: Planer und Prüfer
verstehen die Stufen: PR #3941 gemergt; Paket 6, Wartestufen, PR 2: Schema, Prompt, Prüfung und „Stufen ergänzen“:
PR #3942 gemergt; Paket 6, Wartestufen, PR 2b: Die KI nennt, was daliegt, der Code leitet die Stufe ab:
PR #3943 gemergt; Paket 6, Wartestufen, „Vorarbeit fertig“ und Rechenzeit: PR #3944 gemergt; Paket 10, Kalender, PR 1:
feste Zeiten und eigene Ereignisse im Planer, noch ohne Ansicht: PR #3945 gemergt; Paket 10, Kalender, PR 2:
Ablauf als Kalender, Schritte ziehen, eigene Ereignisse: PR #3946 gemergt; Paket 10, Vortag: Auswahl „Am Vortag
vorbereiten“ und Vortag im Kalender: PR #3947 gemergt; Paket 6, Wartestufen, Geräte: „Grill einrichten“ wächst nicht mit:
PR #3948 gemergt; Paket 10, Abhaken in „Als Nächstes“: PR #3949 gemergt; nach Heiligabend, Paket A (Rezeptprofil), PR 1:
Stufe `bereit` und Schneiden in Planer und Prüfer: PR #3950 gemergt; Paket A, PR 2: „Ablauf ergänzen“, fehlende Handarbeit und
Betreuung: PR #3951 gemergt; nach Heiligabend, Paket B (Planer entspannt), PR 1: drei Wünsche im Planer und Regelstand am Plan:
PR #3952 gemergt; Paket B, PR 2: Block „Schneiden“ und Karte je Person: PR #3953 gemergt; nach Heiligabend, Paket C:
Vom Plan in den Kochmodus und zurück: PR #3954 gemergt; dazu die verlinkte Zutat im Kochmodus (Tech-Check P46):
PR #3955 gemergt; nach Heiligabend, Paket D (Plan selbst steuern), PR 1: Dauer ändern, samt späterem Gang: PR #3956 gemergt;
Paket D, PR 2: eigene Aufgaben „vor“ und „nach“, freie Zeiten zum Antippen: PR #3957 gemergt;
Paket D, PR 3: Dauer im Kalender am unteren Rand ziehen: PR #3958 gemergt;
Paket E, Kalender auf dem Tablet quer: PR #3959 gemergt;
Paket F, Mise en Place in jedem Ablauf: PR #3961 gemergt;
Paket E, PR 2: derselbe Kalender auf dem iPhone und dem Tablet hochkant: PR #3962 gemergt;
Paket G, Vorbereitung über mehrere Tage: PR #3963 gemergt;
Paket H, Mise en Place nach allen Vorbereitungen, mit Liste: PR #3967 gemergt;
Paket H, PR 2: Teilerzeugnisse mit ihrem Namen: PR #3968 gemergt;
Paket E, PR 3: gleiche Uhrzeiten in „Als Nächstes“ und Kalender: PR #3969 gemergt;
Paket 10, Kopfleiste: Ablauf und Uhrzeiten als Symbol-Knöpfe am Menü: PR #3983 gemergt;
Paket H, PR 3: Zeilen der Mise en Place abhaken, ändern, entfernen: PR #4003 gemergt;
Paket I, PR 2: Stand der Anweisung je Ablauf, „Ablaufprofile nachtragen“ bringt alle darauf: PR #4067 gemergt;
Paket I, PR 2b: Fertiges Warmes wartet kaum noch, auch „zerrupfter Fior di Latte“ ist Arbeit: PR #4071 offen).

**Ziel:** Ein Planer rechnet aus, wann welches Gericht eines Abends angefangen werden muss. Dafür bekommt
jedes Gericht einmal eine Beschreibung seines Ablaufs (Paket 6, „Ablaufprofil“), aus der der Planer
später rechnen kann. Muster ist das Gericht-Profil der Weinbegleitung (`docs/vorhaben/weinbegleitung.md`).

**Fahrplan mit allen Paketen und ihren Aufträgen:** Docs-Artefakt „brouBook: Fahrplan zum Abendplaner“,
https://claude.ai/artifact/FiJDypWVwYk5wUMKMDsL7z. Dieser Tracker hält fest, was davon im Code
entschieden und umgesetzt ist.

**Grenzen von Paket 6:** `kochdauer` bleibt, wie sie ist. Noch keine Uhrzeiten, keine Planung.

**Paket 6 ist fertig, wenn**
1. ungültige KI-Antworten verworfen statt geraten werden (`pruefeAblaufprofil`, PR 1),
2. ein unverändertes Rezept keinen KI-Aufruf auslöst (`inputHash` und `geltenderTeil`, PR 1; der Aufruf in PR 2),
3. in den gegengelesenen Profilen höchstens jede fünfte Dauer um mehr als ein Drittel danebenliegt (PR 4).

## Regeln für den Code

Verbindlich bei jeder Änderung (bis zum 31.12.2026 standen sie in `CLAUDE.md`, Tech-Check W8). Ändert sich eine, hier ändern.

**Profil, KI und Zähler**
- Das Ablaufprofil (`ablaufprofile/{recipeId}`) schreiben nur Cloud Functions.
- Die Nutzungszähler (`nutzungTage/{Tag}`) auch: nur Summen über alle, nie Namen, uids oder IDs; neue Zähler nur über
  `ZAEHLER_SCHEMA` in `functions/nutzungZaehler.js` (mit Versionssprung).
- Nach welchem Stand der KI-Anweisung ein Ablauf entstanden ist und was ihm bis zum aktuellen fehlt, sagt nur
  `functions/shared/ablaufStand.js`. Den Stand (`ANWEISUNG_STAND`) nur nach Rückfrage beim Eigentümer anheben, die Kosten
  des Laufs vorab.
- Wie ein Teilerzeugnis heißt (`ergebnis`), fragt nur `functions/shared/ablaufNamen.js`, getrennt von der Schätzung, und
  zeigt nur `ergebnisText` (`ablaufprofil/anzeige.js`); am Plan steht `{gericht}` statt des Rezepttitels.

**Planer und Prüfer**
- Den Plan rechnet nur `planeAblauf` (`src/utils/ablauf/`), einen fertigen ändert nur `verschieben.js`; beide gehen durch
  den Prüfer (`pruefer.js`), der weder Modell noch Suche benutzt, und jede neue Regel steht auch dort.
- Auswege nennt nur `findeAuswege`, und nur solche, mit denen der Plan nachgerechnet aufgeht.
- Wie lange ein Schritt an diesem Abend dauert, steht am Plan (`dauern`), nie im Profil. Das ändert nur `aendereDauer`
  (`dauer.js`); der Beginn bleibt dabei, solange dafür niemand weiter rücken muss. Geht es nicht auf, schlägt es einen
  späteren Gang vor; übernommen stehen Menüzeit, Plan und Hash in einem Schreibvorgang (`saveMenuAblauf`).
- Was den Plan nur angenehmer macht (Ruhe vor dem Gang, Schneiden am Stück, spät anfangen), steht in `entspannen.js`:
  Wünsche, nie Grenzen, und nie ein früherer Beginn. Ergeben neue Regeln spürbar bessere Pläne, steigt `REGEL_STAND`
  (`regeln.js`).
- Was an den Tagen vor dem Essen liegen darf, wie sich die Arbeit dort verteilt und was davon schon getan ist,
  entscheidet nur `vortag.js`. Von sich aus legt der Planer nur dann etwas dorthin, wenn am Plan Vorbereitungstage
  eingestellt sind (`vorbereitung.tage`, Vorgabe 0): ein Wunsch, nie eine Grenze, und kein Lebensmittel wartet deshalb
  länger, als seine Wartestufe erlaubt.

**Eigene Aufgaben und Mise en Place**
- Eigene Aufgaben hängen über `bezug` („vor“, „nach“) an einem Gang, einem Schritt oder einer Aufgabe (`bezug.js`): Die
  Reihenfolge ist eine Grenze, der Abstand ein Wunsch. Freie Zeiten nennt nur `aufgabe.js`, und nur nachgerechnete; was
  mitwandert, legt nur `mitziehen.js` neu.
- Die Mise en Place legt nur `mise.js` an, als Aufgabe nach allen Vorbereitungen (`kochbeginn` in `bezug.js`): ein
  Wunsch, nie eine Grenze, und gelöscht bleibt sie weg.
- Was Vorbereitung ist, sagt nur `vorbereitung.js`, was bereitstehen muss, nur `miseListe.js`; die Liste steht nicht am
  Plan, und was sie keinem Schritt zuordnen kann, lässt sie nicht still weg.
- Was jemand an ihren Zeilen ändert oder entfernt, steht am Rezept (`recipes/{id}.miseZeilen`) und gilt in jedem Menü:
  Aufbau nur in `miseZeilen.js`, geschrieben nur mit `saveRecipeMiseZeile`. Haken an Zeilen gelten je Menü
  (`ablaufHaken`).

**Plan am Menü, Kalender und Haken**
- Den Plan am Menü (`menus/{id}.ablauf`) baut nur `erstellePlan` (`menuePlan.js`), ohne Rezepttitel, und was jemand im
  Kalender ändert, schreibt nur `aenderePlan`; ändert sich sein Aufbau, steigt `PLAN_VERSION`.
- Es gibt zwei Kalender, am Rechner `AblaufKalender.js`, auf Tablet und Handy `AblaufTag.js` (Format aus
  `useAblaufFormat`, „Jetzt“ daneben, darunter oder im Blatt `AblaufBlatt.js`): Ziehen, Dehnen, Fenster und Meldungen
  stehen für beide nur in `AblaufSteuerung.js`, was in der Tagesansicht wo steht, rechnet nur `tagesansicht.js`.
- Welche Uhrzeit an einem Schritt steht, sagt nur `um` aus `baueSchritte`: der Beginn, fürs Herausnehmen das Ende. So
  nennen „Als Nächstes“ und beide Kalender dieselbe; `von` ist, ab wann der Plan die Hände braucht.
- Was erledigt ist, steht neben dem Plan (`menus/{id}.ablaufHaken`, `haken.js`): Das schreibt nur `saveMenuAblaufHaken`,
  und ein Haken ändert den Plan nie.
- Welches Rezept sich aus dem Plan im Kochmodus öffnet, an welchem Schritt und mit wie vielen Portionen, sagt nur
  `kochmodusZiel.js`; der Weg hin und zurück (`useAblaufWeg.js`) ändert weder Plan noch Haken.

## Entschieden

| Thema | Entscheidung |
|---|---|
| Speicherort (21.12.2026, Eigentümer: „Eigene Collection“) | Eigene Collection `ablaufprofile/{recipeId}` statt Feld am Rezept. Ein Profil hat 2 bis 4 KB; die App lädt alle Rezepte live (`subscribeToRecipes`), am Rezept wären das bei jedem Start rund 0,75 MB mehr, und jede Schätzung ginge an alle offenen Geräte. Muster: `rezeptUebersetzungen`. Lesen angemeldete Mitglieder (nicht anonym) nur einzeln, schreiben nur Cloud Functions. |
| Zwei Teile: Schätzung und Bestätigung (21.12.2026, „Go mit Vorschlägen“) | Teil `ki` schreibt nur die Schätzung, Teil `autor` nur „Ablauf prüfen“ (PR 3). Die Schätzung fasst `autor` nie an. `autor` ist eine vollständige Kopie mit den geänderten Minuten. Es gilt `autor`, solange sein `inputHash` zum Rezept passt, sonst `ki`, wenn der passt; dann wird nicht neu geschätzt. Nach einer Rezeptänderung wird neu geschätzt, die alten Minuten des Autors erscheinen in PR 3 als Vorschlag. Bestätigen dürfen nur Autor und Admin, über eine eigene Function (`bestaetigeAblaufprofil`). |
| Chip nach der Berechnung nur für Admins (21.12.2026, Eigentümer) | Ist der Ablauf eines Rezepts berechnet, sehen den Chip „Ablauf prüfen“ nur noch Admins. „Berechnet“ heißt: Es gibt einen geltenden Teil (`geltenderTeil`, `autor` oder `ki` passt zum aktuellen `inputHash`). Ein Fehlversuch zählt nicht; nach einer Rezeptänderung passt kein Teil mehr, dann sieht der Autor den Chip wieder (neu schätzen, alte Minuten als Vorschlag). Dafür liest die Rezeptansicht für den Autor ohne Admin-Rolle `ablaufprofile/{id}` einmal beim Anzeigen; bis dahin bleibt der Chip verborgen, schlägt das Lesen fehl, erscheint er. Admins sehen ihn immer, ohne Lesen beim Anzeigen. Schätzt der Autor im Sheet, bleibt der Chip bis zum nächsten Öffnen des Rezepts, damit er den frischen Ablauf gleich bestätigen kann. Folge: Bestätigen kann der Autor nur noch direkt nach dem eigenen Schätzen; danach prüfen nur Admins. `bestaetigeAblaufprofil` bleibt unverändert (Autor und Admin). |
| Schema-Ergänzungen (21.12.2026, „Go mit Vorschlägen“) | Gegenüber dem ersten Vorschlag neu: `vorab` (das Ergebnis darf gekühlt bis zum Folgetag warten), `heizart` beim Ofen, `empfindlich` (Lebensmittelgruppen: die KI ordnet zu, der Code setzt die Minuten), Griffe als feste Liste statt Freitext, Gerät `kuehlschrank` statt `kalt`, `kurz` in drei Sprachen. Vorheizen ist kein Abschnitt (ergänzt später der Planer); steht im Rezept eine Spanne, gilt die Mitte; Brenner, Pürierstab und Mixer zählen als Gerät `keins`. |
| Ungekühlt höchstens (21.12.2026, „Go mit Vorschlägen“) | Die Grenze setzt der Code, nicht die KI (`SICHERHEIT` in `functions/shared/ablaufprofil.js`): Abschnitt mit rohem Ei 0 Minuten; mit Geflügel, Hackfleisch, Fisch oder Sahne und jeder erhitzte Abschnitt (Ofen, Herd und was ohne Kühlschrank dazwischen darauf folgt) 120 Minuten; Kühlschrank ohne Grenze. BfR und BZfE nennen keine Minuten je Gruppe; die Werte sind die Lesart von: BfR, FAQ „Lebensmittelinfektionen im Privathaushalt“ (22.08.2024: Eierspeisen „unverzüglich verzehren oder bei maximal 7 °C im Kühlschrank aufbewahren“, warme Speisen heiß halten oder „innerhalb von wenigen Stunden auf unter 7 °C abkühlen“); BfR, Verbrauchertipps bakterielle Toxine (2020: „nicht längere Zeit“ zwischen 7 und 60 °C); BfR-Stellungnahme 037/2020 (vier Stunden ohne Temperaturkontrolle „keine akzeptable Alternative“); BZfE, Hygiene (Stand 13.08.2026: Fleisch, Fisch und Sahne enthalten viel Eiweiß). Damit gilt auch nach dem Abflämmen der Crème Brûlée 0 Minuten (streng nach Wortlaut; 30 Minuten wären die Alternative). |
| Pflichtgruppen | Stehen Hähnchen, Hack, Fisch oder Sahne in der Zutatenliste, muss mindestens ein Abschnitt die Gruppe tragen, sonst wird das Profil verworfen. Die Erkennung ist bewusst eng (Ausnahmen wie Brühe, Fond, Sauce, Sahnesteif, Lachsschinken, Kokossahne), weil ein Fehlalarm die Schätzung des Rezepts jedes Mal verwirft. Rohes Ei ist keine Pflichtgruppe: Eier im Kuchenteig sind nach dem Backen kein rohes Ei mehr. |
| Quelle | `rezept` nur, wenn die Minuten in einem der Schritte des Abschnitts stehen (einzelne Angabe, innerhalb einer Spanne, Summe eines Schritts wie „1 Std. 30 Min.“ oder Summe aller Schritte des Abschnitts, je ±1 Minute). Sonst setzt der Code `geschaetzt`, statt das Profil zu verwerfen (21.12.2026, „Go mit Vorschlägen“). Abweichung von Phase 1: Dort war die Zeiterkennung `minutenAus` genannt; die addiert aber alle Zahlen eines Textes und taugt für ganze Schritttexte nicht. Die eigene Erkennung (`ZEIT_IM_SCHRITT`) folgt den Schritt-Timern (`TIME_REGEX_SOURCE` in `RecipeDetail.js`) und kennt Spannen. |
| Rezept ohne Zeiten | Die KI schätzt jede Dauer, alle Abschnitte stehen auf `geschaetzt`. Hat das Rezept eine `kochdauer`, vergleicht die App nur: Weichen Hände plus Ofen und Herd um mehr als das Doppelte von der `kochdauer` ab, gilt das Profil als unsicher (`istUnsicher`, beim Anzeigen berechnet, nicht gespeichert). Verworfen wird deshalb nichts; die `kochdauer` ist oft selbst geschätzt und bleibt unverändert. |
| Ofen aus, aber belegt (21.12.2026, Eigentümer: „A“) | Ruht etwas im ausgeschalteten Ofen (Nachgaren, Warmstellen), ist das ein Abschnitt ohne Hände mit `geraet: ofen`, `grad: null`, `heizart: null`. Der Planer weiß so, dass der Ofen belegt ist; als „kein Gerät“ hätte er im selben Menü zum Beispiel Fächerkartoffeln bei 200 °C eingeplant, während der Rehrücken noch im Ofen ruht. Für `istUnsicher` zählt es wie Ruhezeit, für die Wartegrenze als erhitzt. |
| Echte Rezepte in den festen Tests von PR 4 (21.12.2026, Eigentümer: „Rezepte dürfen rein“) | Die gegengelesenen Rezepte des Eigentümers kommen mit Zutaten und Schritten als feste Tests ins öffentliche Repo, zusammen mit Teil `ki` und den bestätigten Minuten (Teil `autor`). Quelle ist „Für Abnahme kopieren“. Die Frage galt den Rezepten des Eigentümers; Rezepte anderer Mitglieder nur mit deren Zustimmung. |
| Rehrücken in den Tests (21.12.2026, Eigentümer: „Rehrücken gekürzt rein“) | Der Rehrücken (anderer Autor, Vorlage Alfred Biolek) kommt mit Zutaten, aber mit gekürzten Schritten in eigenen Worten hinein. Die Kurzfassung behält Nummer und Zeitangaben jedes Schritts, sonst würde die Prüfung `quelle: rezept` zu `geschaetzt` machen. Der `inputHash` der Kurzfassung weicht vom gespeicherten ab; der Test prüft ihn für dieses Rezept nicht. |
| Testsatz für PR 4 (21.12.2026, Eigentümer: „Alle 15 nehmen“) | Die Rezepte zweier geteilter Menüs des Eigentümers: Rote Bete-Schaumsuppe mit Parmesanchips und Rindertatar, Gegrilltes Lachsfilet mit Champagnersauce, Fächerkartoffeln mit Thymian-Knoblauch-Butter, Fondant Kartoffeln, Winterlicher Feldsalat, Orangen-Vanillen-Crème mit Lebkuchen und Zwetschgen-Chili-Karamell, Chrismopolitan, Pizza Salame, Pizza Quattro Formaggi, Pizza Burrata e Avocado con Pistacchio, dazu die fünf verlinkten Rezepte Rindertatar, Zwetschgen-Chili-Karamell, Glühweinsirup, Pizzateig Napoletana und Pizzasauce. Mit dem gekürzten Rehrücken (Zeile oben) sind es 16. Alle 15 gehören dem Konto, das die Menüs angelegt und geteilt hat. Der Vorschlag des Umsetzers, zwei der drei Pizzas gegen Gerichte mit langer Garzeit zu tauschen (gleiche Verweise, je etwa 2 Minuten im Pizzaofen, prüfen also fast dasselbe), ist verworfen. Was die Zeitprüfung im Satz fängt: Pizzateig mit 16 bis 24 Stunden im Kühlschrank und „eine Stunde“ und „ein bis zwei Stunden“ in Worten, Pizzasauce mit 1 bis 2 Stunden köcheln, die beiden Backphasen der Fächerkartoffeln. Ohne Zeitangabe, also frei geschätzt: Feldsalat, Rindertatar, Glühweinsirup, die Crème. Gemessen wird bei der Portionszahl des Rezepts (Zeile Portionen); Zeiten aus einem Abend mit mehr Portionen sind kein Messwert für Kriterium 3. |
| Verlinkte Rezepte (21.12.2026, Eigentümer: „Verlinkte Rezepte sollen nur im verlinkten Rezept berechnet werden“, dann „Go mit Verknüpfung“) | Eine Zutat `#recipe:<id>:<Titel>` ist ein eigenes Rezept mit eigenem Profil. Seine Zeit zählt im verweisenden Rezept nicht mit, auch nicht ein Schritt wie „nach Anleitung zubereiten“; der gehört in den Abschnitt, der das Ergebnis verwendet. Jeder Abschnitt nennt in `rezepte`, welche verlinkten Rezepte vor seinem Beginn fertig sein müssen; der Code verlangt jedes verlinkte Rezept bei mindestens einem Abschnitt. So zählt der Planer nichts doppelt und kann Unabhängiges parallel legen. `SCHEMA_VERSION` 2: alle älteren Profile gelten nicht mehr, auch bestätigte. Ob die KI die Zeit wirklich weglässt, kann der Code nicht prüfen; das zeigt die Abnahme. |
| Schärfere Prüfung (21.12.2026, Eigentümer: „Baue alle drei“, Anlass Rehrücken nach Schema 2) | (a) Ein Abschnitt im Kühlschrank hat keine Hände (`kuehlschrank`). (b) Nennt ein Schritt eine Zeit, decken die Abschnitte, in deren `schritte` er steht, zusammen mindestens zwei Drittel davon (`zeit_fehlt`); „über Nacht“ zählt als 360 Minuten. Zwei Drittel ist die Wahl des Umsetzers, angelehnt an Kriterium 3 (Abweichung bis ein Drittel); die Regel soll grobe Lücken fangen, nicht Genauigkeit messen. (c) Feld und Absatz zu verlinkten Rezepten stehen nur im Prompt, wenn das Rezept welche hat. Zeiten in Worten zählen seit dem 21.12.2026 mit (Eigentümer: „Ja“, nach der Messung unten). Ein geltender Teil, der die verschärften Regeln nicht erfüllt, wird einmal neu geschätzt; eine solche Bestätigung fällt weg. |
| Grill und Pizzaofen (22.12.2026, Eigentümer: „Ja mach das so“) | Zwei eigene Geräte: `grill` (Gas-, Kugel-, Holzkohlegrill) und `pizzaofen`, beide ohne `grad` und `heizart`. Die Grillfunktion des Backofens bleibt `geraet: ofen` mit `heizart: grill`. Ein Airfryer bekommt kein Gerät (ein Rezept im Bestand). Nennt ein Rezept Grill oder Pizzaofen, muss mindestens ein Abschnitt darauf stehen (`geraet_fehlt`), außer derselbe Schritt lässt den Backofen als Wahl. Beide gelten als erhitzt, also höchstens 120 Minuten ungekühlt. Keine neue `SCHEMA_VERSION`: Alle anderen Profile und Bestätigungen gelten weiter. |
| Formfehler bereinigen (22.12.2026, Eigentümer: „Harmlose Formfehler bereinigen, inhaltliche Fehler weiter verwerfen“, dann „Go“) | Der Code bereinigt: (1) `grad` 0 beim Ofen ohne Hände wird `null`, jeder andere Wert unter 50 verwirft weiter; (2) ein Kurztext über 60 Zeichen wird an einer Wortgrenze gekürzt, leer oder mehrzeilig verwirft weiter; (3) `wartetHoechstens` über 2880 wird 2880, die Sicherheitsgrenzen gelten danach unverändert; (4) ein vergessener Schritt ohne eigene Arbeit (Servieren, Hinweis, Schlusssatz) kommt zum Abschnitt des Schritts davor. Echte Arbeit darf nie still verschwinden, im Zweifel wird verworfen. (5) Bei „nach (ca.) X Minuten“ zählen in der Zeitprüfung auch die Abschnitte des Schritts davor. (6) Die Regel `kuehlschrank` bleibt streng, dafür trennt der Prompt Arbeit und Warten. (7) `MINUTEN_MAX` bleibt: Sieben Tage Fermentieren passen weiter nicht. (8) Betroffene Fehlversuche bekommen genau einen neuen Versuch, `minuten` nicht. `SCHEMA_VERSION` und `HASH_KENNUNG` bleiben. |
| Portionen | Das Profil gilt für die Portionen des Rezepts (`portionenBasis`, ohne gültige Angabe 4 wie überall in der App); sie gehen in den `inputHash` ein. Umrechnen tut die App, nicht die KI (`minutenFuerPortionen`): Abschnitte mit Händen × (Ziel/Basis)^0,7, doppelt also etwa × 1,6, halb etwa × 0,6; Ofen, Herd, Kühlschrank und Warten bleiben gleich. Grenze: Dass ein größerer Braten länger gart, erkennt die Regel nicht; die Abnahme in PR 4 misst nur bei der Portionszahl des Rezepts. |
| `kurz` in drei Sprachen | Die KI liefert `kurz` im selben Aufruf auf Deutsch, Englisch und Französisch (der Prompt verlangt höchstens 40 Zeichen, die Prüfung lässt seit der ersten Abnahme bis 60 durch; eine Zeile);
die Prüfung verlangt alle drei. Keine Inhaltsübersetzung per Trigger (das wäre ein zweiter KI-Aufruf mit eigenem Fingerabdruck). Englisch und Französisch zeigt die App wie andere übersetzte Inhalte nur mit der Berechtigung `sprachwahl`. |
| KI-Modell (21.12.2026, „Modell-Fix vorziehen“) | `gemini-2.5-flash` ist seit 01.12.2026 abgeschaltet, Anfragen landeten bei `gemini-3.5-flash-lite`, das `temperature` still ignoriert. PR #3894 setzt `GEMINI_MODEL` auf `gemini-3.5-flash-lite`, entfernt die Sampling-Parameter und speichert das Modell aus der Antwort (`antwortendesModell`). Paket 3 (21.12.2026, Entscheidung des Eigentümers): `modell` ist das angefragte Modell, `modellAntwort` das, das geantwortet hat; Modelle je Aufgabe in `GEMINI_MODELLE` (`modellFuer('text')`, Denkstufe über `denkEinstellung()`). Das Ablaufprofil speichert entsprechend `ki.modell` und `ki.modellAntwort`. Welches Modell und welcher Denkaufwand reichen, wird in PR 4 an den gegengelesenen Profilen gemessen. Tech-Check F29. |
| Kosten (Schätzung 21.12.2026, nicht gemessen) | Flash-Lite mit wenig Denkaufwand etwa 0,3 Cent je Rezept: alle 249 Gerichte etwa 0,80 $, 100 neue im Monat etwa 0,35 $. Mit mittlerem Denkaufwand etwa das Dreifache. Die Kosten entscheiden nichts, die Qualität schon. |

## Spezifikation (Paket 6)

### Dokument `ablaufprofile/{recipeId}`

```
ki:          { abschnitte, inputHash, portionenBasis, schemaVersion, anweisungStand, modell, modellAntwort, erstelltAm, arbeitFehlt, handgriffe, minutenGemerktAm } // nur die Schätzung (PR 2)
fehlversuch: { art, inputHash, schemaVersion, anweisungStand, fehler, detail, antwortText, modell, modellAntwort, am } | null // letzte verworfene Antwort (PR 2, detail und antwortText seit der Diagnose)
autor:       { abschnitte, inputHash, portionenBasis, schemaVersion, anweisungStand, bestaetigtVon, bestaetigtAm, arbeitFehlt, handgriffe, minutenGemerktAm } // nur „Ablauf prüfen“ (PR 3)
```

`fehlversuch` hält fest, dass die Prüfung zu genau diesem Rezeptinhalt schon eine Antwort verworfen hat (`art`: `schaetzen`, `ergaenzen`
oder `benennen`; `fehler`: Code aus `pruefeAblaufprofil`, `json` oder `ergebnis`; `detail`: was fehlte, bei `schritt_fehlt` die
Schrittnummern, bei `gruppe_fehlt` die Gruppen, sonst `null`; `antwortText`: die Antwort, gekürzt auf
20 000 Zeichen, `null` ohne Text). Seit Paket I kann er neben einem Ablauf stehen, der weiter gilt. Solange `inputHash`,
`schemaVersion` und Stand der Anweisung passen, fragt von selbst niemand erneut, außer Admins mit `fehlversucheWiederholen: true`
(Diagnose). Ältere Vermerke tragen statt `anweisungStand` noch `regelStand`. Eine gültige Antwort setzt `fehlversuch` auf `null`.
Dienstfehler (Netz, Zeitüberschreitung, HTTP-Fehler) werden nicht vermerkt, der nächste Aufruf versucht es erneut.

`anweisungStand` (seit Paket I) sagt, nach welcher Fassung von Prompt und Regeln der Teil geschätzt oder ergänzt wurde
(`ANWEISUNG_STAND` in `functions/shared/ablaufprofil.js`, Einordnung in `functions/shared/ablaufStand.js`). Er entscheidet nie, ob ein Ablauf
gilt, nur, ob ihn der nächste Lauf erneuert. `minutenGemerktAm`: Jemand hat für diesen Teil Minuten festgelegt („Fürs Rezept merken“).

`arbeitFehlt` und `handgriffe` (seit Paket A, PR 2) stehen nur in der Diagnose, der Planer liest sie nicht. `arbeitFehlt`: welche
Handarbeit die Prüfung noch vermisst, je Eintrag `{schritt, woerter}` oder `{zutat}` (seit Paket I, PR 2b je Zutat geprüft, auch aus dem
Schritttext: „zerrupfter Fior di Latte“); leer heißt vollständig, fehlt das Feld, hat noch niemand geprüft. `handgriffe`: was die KI beim Ergänzen als bloßen Handgriff begründet hat. „Ablauf ergänzen“ ändert im geltenden Teil nur
`abschnitte`, diese beiden Felder und `anweisungStand`; `modell` bleibt das der Schätzung.

### Abschnitt (höchstens 15 je Profil)

| Feld | Werte | Regel |
|---|---|---|
| `id` | `a` bis 8 Zeichen, Kleinbuchstaben und Ziffern | eindeutig im Profil |
| `kurz` | `{de, en, fr}` | Prompt: je höchstens 40 Zeichen; Prüfung: eine Zeile, alle drei Pflicht; über 60 Zeichen an einer Wortgrenze gekürzt („…“) |
| `schritte` | Nummern der Rezeptschritte | ab 1, Überschriften, leere Einträge und Signatur zählen nicht mit (wie Schrittliste und Kochmodus); jeder Schritt in mindestens einem Abschnitt, einen vergessenen ohne eigene Arbeit ordnet der Code dem Abschnitt davor zu |
| `minuten` | 1 bis 2880, ganze Zahl | |
| `haende` | ja/nein | |
| `betreuung` | `keine`, `ab_und_zu`, `dauernd` | mit Händen setzt der Code `dauernd`. Ohne Hände bindet `dauernd` trotzdem eine Person; seit Paket A lockert der Code es, wo der Text eindeutig ist (`betreuungMitCode`): Köcheln, Einkochen, Reduzieren, Schmoren sind `ab_und_zu`, im Backofen gilt `keine`, außer beim Überbacken (höchstens 15 Minuten) und beim Schichtkuchen; Pizzaofen und Frittieren bleiben beaufsichtigt. Verschärfen tut er nie |
| `geraet` | `ofen`, `herd`, `grill`, `pizzaofen`, `kuehlschrank`, `keins` | Grill und Pizzaofen seit 22.12.2026; nennt das Rezept eins davon, muss ein Abschnitt darauf stehen |
| `grad`, `heizart` | 50 bis 300; `ober_unterhitze`, `umluft`, `grill` | beim Ofen Pflicht, außer beim ausgeschalteten Ofen (`grad: null`, nur ohne Hände, Heizart dann `null`; eine 0 der KI wird dort zu `null`); sonst setzt der Code `null` |
| `nach` | ids | nur vorhandene, nicht sich selbst, keine Schleife |
| `rezepte` | recipeIds verlinkter Rezepte (seit Schema 2) | müssen fertig sein, bevor der Abschnitt beginnt; ihre Zeit steckt nicht in `minuten`. Die KI antwortet mit den Kennungen `r1`, `r2` … aus dem Prompt, der Code setzt die IDs ein; jedes verlinkte Rezept bei mindestens einem Abschnitt |
| `stufe` | `sofort`, `kurz`, `bereit`, `kuehl`, `vortag`, `haltbar` | seit den Wartestufen, PR 2; fehlt an älteren Profilen, bis jemand sie ergänzt. Seit PR 2b nennt die KI nur die Art des Ergebnisses (`art`, nicht gespeichert), die Stufe setzt der Code (`ERGEBNIS_ARTEN`, `setzeStufen`) und senkt sie, wenn sie zu lang ist (`hoechsteStufen`). Seit Paket I, PR 2b ist geröstetes Brot, auch belegt, immer `sofort`, und was der nächste Abschnitt nur noch warm hält oder würzt, gilt als fertig (`istNurNochWarm`). Die Minuten stehen in `src/utils/ablauf/regeln.js`. `bereit` (seit Paket A) gilt nur für Kaltes, in dem nichts Empfindliches steckt, sonst wird es `kurz` (`darfBereitStehen`) |
| `heissWeiter` | ja/nein | wie `stufe`; muss es nach dem Kühlschrank wieder heiß werden? Der Code leitet es ab: Die KI sagt, ob es heiß gegessen wird (`heissServiert`, nicht gespeichert); aufgewärmt wird nur fertig Gegartes, das sich dafür eignet und danach nicht mehr erhitzt wird |
| `schneiden` | ja/nein | seit Paket A: Arbeit mit Messer, Schäler, Reibe oder Presse, seit Paket I, PR 2b auch mit den Fingern (zerrupfen). Fehlt an älteren Abschnitten; ohne Hände setzt der Code nein. Seit PR 2 nennt es die KI, der Code widerspricht, wenn etwas auf dem Herd steht oder der Kurztext nur andere Arbeit nennt (`schneidenMitCode`) |
| `neu`, `geteiltAus` | ja; id | seit Paket A, PR 2, nur an nachgetragenen Abschnitten (ids `n1`, `n2` …) und nur, bis jemand den Ablauf bestätigt. `geteiltAus`: Aus diesem Abschnitt stammen ihre Minuten |
| `wartetHoechstens` | 0 bis 2880 | der Code senkt Größeres auf 2880 und dann auf die Sicherheitsgrenze. Neue Profile und nachgetragene Abschnitte: aus der Stufe abgeleitet, höchstens 120, nur noch für App-Versionen, die die Stufe nicht kennen; an vorhandenen Abschnitten bleibt der alte Wert |
| `vorab` | ja/nein | darf gekühlt bis zum Folgetag warten. Neue Profile: aus der Stufe abgeleitet (`vortag`, `haltbar`) |
| `griffStart`, `griffEnde` | `einschieben`, `herausnehmen`, `vom_herd`, `abseihen`, `kalt_stellen`, `bepinseln`, `umruehren` oder `null` | nur bei Abschnitten ohne Hände; mit Händen setzt der Code `null` (bis zur ersten Abnahme: verworfen) |
| `empfindlich` | `gefluegel`, `hackfleisch`, `fisch`, `ei`, `sahne`, `fleisch`, `raeucherfisch` | `ei` heißt rohes oder nur leicht gestocktes Ei; `fleisch` (seit den Wartestufen, PR 2) ist Rind, Schwein, Kalb, Lamm und Wild; `raeucherfisch` (auch Sardellen) vergibt nur der Code |
| `quelle` | `rezept`, `geschaetzt` | `rezept` nur, wenn die Minuten im Schritt stehen |

### Prüfung

`pruefeAblaufprofil(antwort, rezept)` liefert die bereinigten Abschnitte oder einen Fehlercode und
verwirft dann das ganze Profil: `keine_schritte`, `aufbau`, `anzahl`, `id`, `kurz`, `schritte`, `minuten`,
`haende`, `betreuung`, `geraet`, `grad`, `heizart`, `nach`, `warten`, `vorab`, `griff`, `empfindlich`, `quelle`,
`id_doppelt`, `schleife`, `schritt_fehlt`, `gruppe_fehlt`, seit Schema 2 `rezepte` und `rezept_fehlt`, seit der schärferen
Prüfung `kuehlschrank` und `zeit_fehlt`, seit Grill und Pizzaofen `geraet_fehlt` (`griff_mit_haenden` gibt es seit der ersten Abnahme nicht
mehr), seit den Wartestufen `stufe` und `heiss_weiter`, seit Paket A `schneiden`; `warten` und `vorab` gibt es seitdem nur noch bei gespeicherten Teilen. `detail` nennt bei `schritt_fehlt` (nur Schritte mit Arbeit), `gruppe_fehlt`, `geraet_fehlt` und `rezept_fehlt` (Titel), was fehlt, bei `zeit_fehlt` Schritt,
mindestens nötige und abgedeckte Minuten, bei Fehlern eines Abschnitts dessen id, bei
`kurz` dazu Sprache, Grund (`leer`, `zu_lang`, `zeilen`, seit Paket A `zeichen` für Steuerzeichen oder `%C3`, dann ist die Antwort beschädigt) und Länge, bei `rezepte` den unbekannten Eintrag. Mit
`{gespeichert: true}` (Bestätigen prüft einen gespeicherten Teil erneut) erwartet `rezepte` recipeIds statt Kennungen. Unbekannte Felder fallen weg. Danach setzt der
Code Betreuung, Handgriffe, Grad und Heizart, die Quelle und die Wartegrenze (siehe oben). Handarbeit vor dem Garen, die in Ofen, Grill oder
Pizzaofen steht, kommt seit dem 23.12.2026 auf `keins` (`geraetErstZumGaren`, Umsetzungsnotiz „Geräte“).

Seit Paket A, PR 2 gibt es dazu zwei Prüfungen, die nach fehlender Handarbeit suchen:
- `arbeitFehlt(rezept, abschnitte)` nennt jeden Schritt, der Handarbeit nennt, ohne dass ein Abschnitt mit Händen dazugehört, und Zutaten wie „1 Zwiebel,
  gewürfelt“, wenn kein Abschnitt Schneiden nennt. Grundlage sind Wortlisten (`functions/shared/handarbeit.js`). Sie verwirft nie, sondern löst höchstens einen
  zweiten Versuch aus.
- `pruefeErgaenzung` (`functions/shared/ablaufErgaenzen.js`) prüft die Antwort auf „Ablauf ergänzen“: erst die Form (`aufbau`; `abschnitte` mit vergessenen,
  unbekannten oder doppelten ids; `feld` und `kurz` mit der Stelle, bei neuer Arbeit „arbeit 2“), dann das eingesetzte Ergebnis durch `pruefeAblaufprofil`.

### Fingerabdruck (`inputHash`)

sha256 über `["ablaufprofil-v1", Titel, Zutaten-Texte, Zubereitung als [["h"|"s", Text], …], portionenBasis]`.
Nicht darin: `kochdauer`, Bild, Kategorien, Kulinarik, Signatur. Ändert sich, was eingeht, steigt die
Kennung, und alle Profile gelten als veraltet. Client und Function bilden ihn Zeichen für Zeichen gleich.

## Stand der Umsetzung

| PR | Inhalt | Stand |
|---|---|---|
| Modell-Fix (aus Paket 3 vorgezogen) | `GEMINI_MODEL` `gemini-3.5-flash-lite`, keine Sampling-Parameter, Modell aus der Antwort speichern | PR #3894 gemergt 21.12.2026 (Merge 2df70b1). Paket 3 (Vergleich an echten Importen, Importmodell `gemini-3.8-flash`, `modellAntwort`, Warnung in der Recalc-Mail): PR #3896 gemergt 21.12.2026 (Merge 016e21f), Deploy-Lauf 2259 erfolgreich |
| Paket 6, PR 1 | Tracker, CLAUDE.md, Schema, strenge Prüfung, Hash, Sicherheitsgrenzen, Firestore-Regel, Tests | PR #3895 gemergt 21.12.2026 (Merge 36c7c5d), Deploy-Lauf 2258 erfolgreich (Branch `claude/ablaufprofil-schema`, Commit 3ef14b9) |
| Paket 6, PR 2 | Callable zum Schätzen (ab Rolle `edit`, Sichtbarkeit, Tageslimit je Rezept, fail closed, höchstens 20 Rezepte je Aufruf, 4 gleichzeitig, überspringt Rezepte mit geltendem Profil), Prompt mit festem Antwortschema, Nachtrag für Admins wie `backfillWeinprofile`, Profil mit dem Rezept löschen, Namen in `functions/index.exportNames.test.js`, `security.md` | PR #3898 gemergt 21.12.2026 (Merge 11a399e), Deploy-Lauf 2261 erfolgreich (Branch `claude/ablaufprofil-schaetzen`, Commit 0cae0fb) |
| Paket 6, PR 3 | „Ablauf prüfen“ am Rezept: Autor sieht die Abschnitte, ändert Minuten, bestätigt (`bestaetigeAblaufprofil`, nur Autor und Admin, nur Minuten); „Ablauf schätzen“ auf Wunsch; alte Minuten als Vorschlag nach einer Rezeptänderung; „Ablaufprofile nachtragen“ für Admins in Einstellungen › KI; Texte de/en/fr | PR #3899 gemergt 21.12.2026 (Merge ee398ed), Deploy-Lauf 2262 erfolgreich (Branch `claude/ablauf-pruefen`, Commit f8f9814) |
| Paket 6, Diagnose | Nach dem ersten echten Lauf: Gänse- und Entenschmalz zählen nicht mehr als Geflügel; Fehlversuch mit `detail` und gekürzter Antwort; „Diagnose (nur Admins)“ in „Ablauf prüfen“ mit Grund, „Erneut schätzen“ (`fehlversucheWiederholen`, nur Admin) und „Für Abnahme kopieren“ | PR #3905 gemergt 21.12.2026 (Merge 42e3f20), Deploy-Lauf 2268 erfolgreich (Branch `claude/ablauf-diagnose`, Commit d112dc0) |
| Paket 6, Regeln nach der ersten Abnahme | Kurztext bis 60 Zeichen (Prompt weiter 40); Handgriffe an Abschnitten mit Händen bereinigt statt verworfen; Ofen aus, aber belegt (`grad: null`); Prompt: Vorheiz-Schritt gehört in den ersten Ofen-Abschnitt; Diagnose nennt Abschnitt, Sprache und Länge; Anzeige „Im ausgeschalteten Ofen“ de/en/fr | PR #3910 gemergt 21.12.2026 (Merge 2b1e851), Deploy-Lauf 2273 erfolgreich (Branch `claude/ablauf-regeln`, Commit f5ec0bf) |
| Paket 6, Chip nur für Admins | Nach der Berechnung zeigt die Rezeptansicht „Ablauf prüfen“ nur noch Admins (siehe Entschieden); Lesen des Stands für den Autor beim Anzeigen; Tests in `src/components/AblaufPruefen.test.js` | PR #3916 gemergt 21.12.2026 (Merge 5ae2b22), Deploy-Lauf 2279 erfolgreich (Branch `claude/optimistic-heisenberg-mxubh2`, Commit 1024e2c) |
| Paket 6, verlinkte Rezepte | Schema 2: Feld `rezepte` je Abschnitt, Prompt mit Kennungen statt IDs und Regel „Zeit nicht mitrechnen“, Prüfung `rezepte` und `rezept_fehlt`, Pflichtgruppen aus dem Titel des verlinkten Rezepts; „Ablauf prüfen“ zeigt „Braucht fertiges Rezept: …“ und einen Hinweis (de/en/fr); Diagnose kennt die neuen Codes; Bildschirm `rezept-ablauf-verlinkt` | PR #3919 gemergt 21.12.2026 (Merge d720a2a), Deploy-Lauf 2281 erfolgreich (Branch `claude/ablauf-verlinkt`, Commit fde84ef) |
| Paket 6, Neu schätzen | Admins ersetzen in der Diagnose eine gültige, aber falsche Schätzung (`neuSchaetzen`), auch eine bestätigte: Besteht die neue Antwort die Prüfung, sind Schätzung und Bestätigung ersetzt, sonst bleibt alles und der Fehlversuch ist vermerkt. Anlass: Rehrücken nach Schema 2 (Umsetzungsnotiz unten) | PR #3920 gemergt 21.12.2026 (Merge 6a03b94), Deploy-Lauf 2283 erfolgreich (Branch `claude/ablauf-neu-schaetzen`, Commit bf6bc5c) |
| Paket 6, schärfere Prüfung | Kühlschrank ohne Hände, Zeitprüfung je Schritt (`genannteMinuten`, `zeitLuecke`), Feld und Absatz zu verlinkten Rezepten nur bei Links; geltende Teile werden vor dem Überspringen erneut geprüft; „Ablauf bestätigen“ meldet zu knappe Minuten mit Schritt und Mindestzeit (de/en/fr); Tests in `functions/ablaufprofil.test.js`, `functions/index.ablaufprofil.test.js`, `src/utils/ablaufprofil/anzeige.test.js`, `src/components/AblaufPruefen.test.js` | PR #3921 gemergt 21.12.2026 (Merge 391e328), Deploy-Lauf 2284 erfolgreich (Branch `claude/ablauf-pruefregeln`, Commit c0d8324) |
| Paket 6, Zeiten in Worten | Die Zeitprüfung liest Zahlwörter vor einer Einheit („drei Stunden“, „ein bis zwei Stunden“, „Fünfzehn Minuten“), dazu „halbe Stunde“, „anderthalb“, „Viertelstunde“, „Dreiviertelstunde“ (`zeitenAlsZiffern`); gilt auch für die Quelle „rezept“; Tests in `functions/ablaufprofil.test.js` | PR #3922 gemergt 21.12.2026 (Merge a9ddfd1), Deploy-Lauf 2285 erfolgreich (Branch `claude/ablauf-zahlwoerter`, Commit c9beb86) |
| Paket 6, Grill und Pizzaofen | Zwei neue Geräte im Schema, im Prompt und in „Ablauf prüfen“ (de/en/fr); Prüfung `geraet_fehlt`; beide zählen als erhitzt; ein alter Fehlversuch bei diesen Rezepten bekommt einmal einen neuen Versuch (`regelStand`); Tests in `functions/ablaufprofil.test.js`, `functions/index.ablaufprofil.test.js` und den Client-Tests | PR #3927 gemergt 22.12.2026 (Merge a9432c0), Deploy-Lauf 2290 erfolgreich |
| Paket 6, Formfehler bereinigen | Regelstand 2: `grad` 0, Kurztext, `wartetHoechstens` und vergessene Schritte ohne Arbeit (`functions/shared/schrittOhneArbeit.js`) bereinigt statt verworfen; „nach X Minuten“ zählt den Schritt davor mit; Prompt trennt Arbeit und Warten; einmaliger neuer Versuch beim Nachtragen; Tests in `functions/ablaufprofil.test.js` und `functions/index.ablaufprofil.test.js` | PR #3936 gemergt 22.12.2026 (Merge 83b0fb5), Deploy-Lauf 2299 erfolgreich |
| Paket 6, PR 4 | 15 bis 20 vom Eigentümer gegengelesene Profile als feste Tests, Messung des Kriteriums 3, Wahl von Modell und Denkaufwand | offen |

### Umsetzungsnotiz PR 1 (21.12.2026)

- Function-Seite: `functions/shared/ablaufprofil.js` (nur `node:crypto` und `./sprachen`, damit der
  Client-Test die Datei laden kann), Tests in `functions/ablaufprofil.test.js`.
- Client: `src/utils/ablaufprofil/schema.js` (Listen, `minutenFuerPortionen`, `istUnsicher`) und
  `hash.js` (Schrittnummern, `inputHash`, `geltenderTeil`); `konsistenz.test.js` vergleicht beide Seiten
  an Rezepten mit Überschriften, leeren Einträgen, Signatur und Portionen als Text.
- `firestore.rules`: `ablaufprofile/{recipeId}` lesen nur einzeln, nicht anonym, schreiben niemand;
  Regeltest in `rules-tests/access.test.js`, Zeile in `docs/architecture/security.md`.
- Noch ohne Nutzer: Erst PR 2 schreibt Profile, erst PR 3 zeigt sie an. Der Merge ändert für Nutzer nichts
  außer der neuen Firestore-Regel.

### Umsetzungsnotiz PR 2 (21.12.2026)

- `functions/handlers/ablaufprofil.js`: `generateAblaufprofile` (ab Rolle `edit`, bis zu 20 Rezepte,
  4 gleichzeitig, 60 s je KI-Aufruf), `backfillAblaufprofile` (nur Admins, Seiten bis 20 Rezepte,
  Standard 12, Cursor nach Dokument-ID) und `loescheAblaufprofil` (Trigger auf `recipes/{id}`; wie
  `uebersetzeRezeptInhalt` über `onDocumentWritten`, jede andere Änderung endet ohne Zugriff).
- Tageslimit `aiAblaufprofilLimits` je Person und Tag (Admin 5000, Moderator 1000, Mitglied 500), gezählt
  je geschätztem Rezept, fail closed. Übersprungen ohne KI und ohne Limit: geltender Teil (gleicher
  `inputHash`), keine Schritte (`keineSchritte`), Import läuft (`importLaeuft`), Fehlversuch für denselben
  Inhalt (`fehlversuch`).
- Modell: `modellFuer('text')` mit `denkEinstellung('text')` (heute `gemini-3.5-flash-lite`, Denkstufe
  MINIMAL), gespeichert als `ki.modell`, das antwortende als `ki.modellAntwort`. Ob das für das Zerlegen
  reicht, misst PR 4; ein eigener Eintrag in `GEMINI_MODELLE` erst dann, wenn es nicht reicht.
- Prompt und Antwortschema in `functions/shared/ablaufprofil.js` (`baueAblaufprofilPrompt`,
  `ABLAUFPROFIL_RESPONSE_SCHEMA`): Rezept als JSON mit denselben Schrittnummern wie die Prüfung, Schritte
  werden nie weggelassen (nur je Eintrag auf 1.500 Zeichen gekürzt). Das Schema nutzt nur Angaben, die die
  anderen KI-Aufrufe auch nutzen (`enum`, `nullable`, `propertyOrdering`); Bereiche, Längen und Verweise
  prüft der Code.
- Noch ohne Aufrufer in der App: Den Knopf für Admins zum Nachtragen und die Anzeige bringt PR 3. Bis dahin
  entstehen keine KI-Kosten.

### Umsetzungsnotiz PR 3 (21.12.2026)

- `bestaetigeAblaufprofil` (`functions/handlers/ablaufprofil.js`): Eingabe `{recipeId, inputHash, minuten}`. Nur der
  Autor ab Rolle `edit` und Admins (wie Ändern in `firestore.rules`), nicht Moderatoren. `inputHash` ist der Stand,
  den die Person gesehen hat; hat sich das Rezept seither geändert oder gibt es keinen geltenden Teil, wird nichts
  gespeichert (`failed-precondition`). Grundlage ist der geltende Teil (`autor` vor `ki`), geändert werden nur die
  Minuten genannter Abschnitte (ganze Zahlen 1 bis 2880, unbekannte Abschnitte abgelehnt). Danach prüft
  `pruefeAblaufprofil` erneut: Stehen geänderte Minuten nicht im Rezept, wird die Quelle `geschaetzt`; umgekehrt hebt
  die Bestätigung eine Schätzung nicht auf `rezept`. Wartegrenzen bleiben. Geschrieben wird nur `autor` (merge),
  kein KI-Aufruf, kein Tageslimit.
- Rezeptansicht: Chip „Ablauf prüfen“ unter „Wein dazu“ (`src/components/AblaufPruefen.js`), nur für Autor und Admin
  ab Rolle `edit`, nicht auf Freigabe-Seiten, nicht bei Rezepten ohne Schritte oder im Import. Erst das Öffnen liest
  `ablaufprofile/{id}` (einzeln, `src/utils/ablaufprofil/laden.js`), geschätzt wird nur auf „Ablauf schätzen“.
  Seit „Chip nur für Admins“ (siehe Entschieden) sieht der Autor ohne Admin-Rolle den Chip nur, solange kein Ablauf
  berechnet ist; dafür liest die Rezeptansicht für ihn das Profil schon beim Anzeigen.
  Angezeigt werden je Abschnitt Kurztext (Englisch und Französisch nur mit übersetzten Inhalten, sonst Deutsch),
  Schritte, Hände bzw. Betreuung, Gerät, „Steht im Rezept“ und das Minutenfeld; dazu Stand (geschätzt oder bestätigt
  am), Portionen des Profils und der Hinweis aus `istUnsicher`, der beim Tippen mitrechnet. Nach einem verworfenen
  Versuch erscheint statt des Knopfs ein Hinweis (`hatFehlversuch`, jetzt auch im Client und in `konsistenz.test.js`).
  Seit 27.12.2026 stehen die Schritte hier und in der Diagnose mit der Nummer aus der Rezeptansicht, bei mehr als einer
  Zwischenüberschrift also 2.1 statt 4 (`nummerImRezept`). Gespeichert bleibt die durchlaufende Zählung.
- Vorschlag nach einer Rezeptänderung: Die Abschnitte einer neuen Schätzung heißen wieder a1, a2 …; die id sagt nichts
  darüber, ob es derselbe Abschnitt ist. Zugeordnet wird deshalb über den gleichen deutschen Kurztext
  (`vorschlaegeAusAltemAutor`); heißt ein Abschnitt anders, gibt es keinen Vorschlag.
- Sheet als eigener Baustein `src/components/UntenSheet.js` (Gestalt und Wischgeste wie „Wein dazu“, Einfahren mit
  `animation-fill-mode: backwards`, damit die Zugstrecke danach sichtbar wirkt). „Wein dazu“ ist noch nicht umgestellt.
- Admin: Abschnitt „Ablaufprofile nachtragen“ in Einstellungen › KI (Aufruf `trageAblaufprofileNach`, 12 Rezepte je Seite; seit
  Paket I mit Vorschau in `AblaufNachtragen.js`). Fehlversuche nach derselben Anweisung wiederholt der Knopf nicht.
- Screenshot-Bildschirm `rezept-ablauf-pruefen` in `scripts/screenshots/capture.js` (legt das Profil der Linsensuppe
  selbst an und löscht es danach).

### Umsetzungsnotiz Diagnose (21.12.2026)

- Erster echter Lauf (Eigentümer, Kirsch-Rotkohl mit Vanille): verworfen mit `gruppe_fehlt`, Modell
  `gemini-3.5-flash-lite`. Gemini hat das Antwortschema also angenommen (HTTP 200, gültiges JSON; Offen 3 zur
  Hälfte erledigt). Wahrscheinliche Ursache ein Fehlalarm der Zutatenprüfung: `pflichtGruppen` hielt Gänse- und
  Entenschmalz (auch Gänse- und Entenfett, Geflügelschmalz) für Geflügel, die KI zu Recht nicht. Der Eigentümer
  hat bestätigt, dass Schmalz im Rezept steht (21.12.2026); ohne `detail` sagte der Fehlversuch nicht, welche
  Gruppe fehlte. Bestätigt am 21.12.2026: Nach dem Merge hat „Erneut schätzen“ den Kirsch-Rotkohl ohne Fehler geschätzt
  (der Fix ändert die Prüfung, nicht den `inputHash`; ohne den Knopf hätte der Fehlversuch das Rezept gesperrt).
- Behoben in `ZUTATEN_AUSNAHMEN`: ausgelassenes Fett nur zusammen mit der Tierart (`gänseschmalz`, `entenfett` …),
  damit „fettarm“ und „Butterschmalz“ nichts auslösen; Gänsebrust und Entenkeulen zählen weiter.
- Fehlversuch mit `detail` und `antwortText` (siehe Spezifikation), damit der nächste Fehlschlag ohne Rätselraten
  erklärbar ist.
- `src/components/AblaufEinblick.js` (deutsch, in `NUR_DEUTSCH`): „Diagnose (nur Admins)“ unter den Abschnitten bzw.
  unter dem Hinweis. Zeigt, welcher Teil gilt, Modell und Zeitpunkt von Schätzung und Bestätigung, den letzten
  Fehlversuch mit Klartext, Code und Detail (aufgeklappt, wenn er zum aktuellen Stand gehört). „Erneut schätzen“
  nur bei einem Fehlversuch zum aktuellen Stand; danach lädt das Sheet das Profil neu, damit ein neuer Grund
  sichtbar wird. „Für Abnahme kopieren“ legt Rezept (Titel, Portionen, `kochdauer`, Zutaten und Schritte wie
  gespeichert), `inputHash`, geltenden Teil, `ki`, `autor` und `fehlversuch` als eine Zeile JSON in die
  Zwischenablage (`src/utils/ablaufprofil/einblick.js`). Das ist der Weg, auf dem die gegengelesenen Profile für
  PR 4 in die Tests kommen.

### Umsetzungsnotiz Regeln nach der ersten Abnahme (21.12.2026)

- Erster Lauf mit allen Rezepten außer der Maronensuppe: Kirsch-Rotkohl bestand nach der Diagnose, drei wurden
  verworfen. Die drei Antworten (per „Für Abnahme kopieren“) Fehler für Fehler durchgeprüft: Inhaltlich waren
  Abschnitte, Minuten und Abhängigkeiten plausibel, verworfen haben jedes Mal unsere eigenen Regeln.
  - Crème Brûlée: `kurz` (Französisch 42 Zeichen), dahinter verdeckt Handgriffe an Abschnitten mit Händen.
  - Rehrücken: `kurz` (Französisch 43 Zeichen), dahinter Handgriffe mit Händen, dahinter „im abgeschalteten Ofen
    warmstellen“ als Ofen ohne Grad.
  - Fächerkartoffeln: `schritt_fehlt` [1]; Schritt 1 ist „Backofen vorheizen“. Der Prompt sagte „Vorheizen ist kein
    eigener Abschnitt“, die Prüfung verlangt jeden Schritt: ein Widerspruch in unseren Regeln.
- Geändert: `KURZ_ZIEL` 40 im Prompt, `KURZ_MAX` 60 in der Prüfung (Anzeige, kein Rechenwert). Handgriffe an
  Abschnitten mit Händen setzt der Code auf `null` wie schon die Betreuung; ein unbekannter Handgriff wird weiter
  verworfen. Ofen aus, aber belegt (Entscheidung oben). Prompt: Ein reiner Vorheiz-Schritt gehört in die Schritte
  des ersten Ofen-Abschnitts; die Prüfung bleibt streng, ein vergessener Schritt verwirft weiter.
- Mit den neuen Regeln bestehen die echten Antworten von Rehrücken und Crème Brûlée unverändert, die der
  Fächerkartoffeln, sobald Schritt 1 im Ofen-Abschnitt steht (lokal nachgerechnet). Die Tests bauen die Muster mit
  eigenem Rezepttext nach: Das Repo ist öffentlich, die Rezepte des Eigentümers kommen nicht hinein (siehe Offen 2).
- Kein Sprung der `SCHEMA_VERSION`: Die Regeln werden nur weiter, vorhandene Teile bleiben gültig. Deshalb bleiben
  auch die Fehlversuche bestehen; die drei Rezepte nach dem Merge über „Erneut schätzen“ neu schätzen.
- Nach Merge und Deploy (21.12.2026): Crème Brûlée, Rehrücken und Fächerkartoffeln neu geschätzt, die Maronensuppe
  zum ersten Mal; alle bestehen. Damit haben alle fünf Proberezepte einen gültigen Teil `ki`.

### Umsetzungsnotiz verlinkte Rezepte (21.12.2026)

- Bestand (BigQuery-Export, 21.12.2026): 40 von 282 Rezepten haben verlinkte Zutaten, keins der fünf Proberezepte.
  Typisch: Pizzen mit verlinktem Teig und verlinkter Sauce, Getränke mit verlinktem Sirup, Torten mit verlinktem
  Boden („nach Anleitung zubereiten“), Ramen und Bruschetta fast nur aus verlinkten Teilen. Vorher sah die KI den
  Verweis als gewöhnliche Zutat und hätte solche Schritte mitgeschätzt.
- `verlinkteRezepte(rezept)` liest die Verweise wie `decodeRecipeLink` im Client (`konsistenz.test.js`), jedes Rezept
  einmal, Überschriften nicht. Die KI sieht „150 ml Glühweinsirup (eigenes Rezept r1)“ und eine vollständige Liste
  `eigeneRezepte`, auch wenn die Zutatenliste im Prompt gekürzt ist; die ID nie. Gespeichert wird die recipeId.
- Pflichtgruppen lesen bei einem Verweis den Titel (ein verlinktes Lachstatar verlangt Fisch, weil das Ergebnis im
  Abschnitt steckt), nie die ID.
- `bestaetigeAblaufprofil` prüft den gespeicherten Teil mit `{gespeichert: true}`; die Minuten ändern weiter nur die Minuten.
- Schema 2 macht die fünf Probeschätzungen ungültig: Sie werden über „Ablauf schätzen“ neu geschätzt (fünf
  KI-Aufrufe). Bestätigungen vor dem Deploy wären ebenfalls verloren, deshalb erst danach bestätigen.
- Unverändert: `istUnsicher` vergleicht mit der `kochdauer`. Enthält die die Zeit eines verlinkten Rezepts, wird das
  Profil öfter als unsicher markiert; das ist nur ein Hinweis.

### Umsetzungsnotiz Rehrücken nach Schema 2 (21.12.2026)

- Nach dem Merge von PR #3919 neu geschätzt, 21 Sekunden später bestätigt. Das Rezept ist unverändert (Export). Schritt 1
  endet mit „Mindestens über Nacht ziehen lassen“. Die Antwort mit Schema 1 hatte dafür einen eigenen Abschnitt
  („Über Nacht marinieren“, 720 Min., Kühlschrank, ohne Hände). Die neue fasst Schritt 1 in einen Abschnitt mit Händen,
  20 Min., Gerät Kühlschrank, `wartetHoechstens` 1440: Die Nacht fehlt, der Planer finge am selben Tag an.
- Ursache offen: Streuung des Modells (Flash-Lite, ohne `temperature`) oder der neue Absatz zu verlinkten Rezepten
  („weder Zubereiten noch Backen, Kühlen oder Ruhen“), der in jedem Prompt steht, auch ohne Links. Je eine Antwort
  vorher und nachher trennt das nicht.
- Die Prüfung ließ es durch, aus zwei Gründen: Sie vergleicht keine Wartezeit aus dem Schritt mit den Minuten, und sie
  erlaubt Hände im Kühlschrank. Und eine gültige, bestätigte Schätzung ließ sich nicht neu schätzen.
- Umgesetzt: „Neu schätzen“ für Admins (PR #3920). Vorgeschlagen und am 21.12.2026 entschieden („Baue alle drei“):
  (a) Kühlschrank nur ohne Hände; (b) Wartezeit im Schritt muss in den Minuten der Abschnitte dieses Schritts
  stecken, „über Nacht“ als mindestens 6 Stunden, Schritte mit einem verlinkten Rezept ausgenommen; (c) der Absatz zu
  verlinkten Rezepten nur im Prompt, wenn das Rezept Links hat. Umsetzung: Umsetzungsnotiz schärfere Prüfung.

### Umsetzungsnotiz schärfere Prüfung (21.12.2026)

- Messung vorab am BigQuery-Export (282 Rezepte, 2055 Schritte): 320 Schritte in 187 Rezepten nennen eine Zeit in
  Ziffern, 9 sagen „über Nacht“, 39 nennen Zeiten nur in Worten („vier Stunden“). Die Profile selbst sind nicht im
  Export; wie viele gespeicherte Profile die neuen Regeln verletzen, zeigt erst das Nachtragen (unten).
- Welche Zeit nennt ein Schritt (`genannteMinuten`): die größte Angabe in Ziffern, bei einer Spanne deren Anfang,
  „über Nacht“ 360 Minuten. Die kleineren Angaben sind im Bestand fast immer Teile davon („25 Minuten backen, nach
  15 Minuten wenden“), daher nicht die Summe. Nicht gezählt: Rückverweise („nach den 3 Stunden“, Gulasch).
- Zeiten in Worten (Nachtrag, PR #3922): Zuerst aus Vorsicht weggelassen, ohne die Schritte anzusehen. Die
  Durchsicht der 41 Schritte mit Zahlwörtern (37 ohne jede Ziffer) zeigte fast nur saubere Dauern, darunter lange
  Wartezeiten („mindestens sechs Stunden kochen“, „drei Stunden kaltstellen“, „zwei bis drei Stunden gehen“).
  Einziger fraglicher Satz: „Die Butter eine Stunde vor dem Servieren aus dem Kühlschrank nehmen“; auch das ist eine
  Wartezeit, die der Planer kennen muss. Ein Zahlwort zählt nur direkt vor „Minute(n)“ oder „Stunde(n)“ (oder als
  Anfang einer Spanne davor), daher lösen „ein Ei“, „einen Moment“, „keine Minute“ und „zwei- bis dreimal“ nichts aus.
- Ausnahme: Ein Schritt, der ein Wort (ab 5 Buchstaben) aus dem Titel eines verlinkten Rezepts nennt, wird nicht
  geprüft. In den 40 Rezepten mit Links gehört heute keine genannte Zeit zum verlinkten Rezept; die Ausnahme hält
  Prompt und Prüfung nur widerspruchsfrei.
- Rehrücken: Die Antwort vom 21.12.2026 scheitert an (a) (`kuehlschrank`, a1); ohne Hände schlüge (b) an
  (`zeit_fehlt`, Schritt 1: mindestens 240, abgedeckt 20). Die Antwort mit Schema 1 (eigener Abschnitt für die
  Nacht) besteht. Test mit gekürztem Rezepttext in `functions/ablaufprofil.test.js` (`WILD`).
- Gespeicherte Profile: Keine neue `SCHEMA_VERSION` (der Aufbau bleibt), sonst gälten alle Profile und Bestätigungen
  nicht mehr. Stattdessen prüfen `generateAblaufprofile` und `backfillAblaufprofile` einen geltenden Teil vor dem
  Überspringen erneut (`erfuelltRegeln`). Fällt er durch, wird einmal neu geschätzt: Danach gilt die neue Schätzung
  oder der Fehlversuch für diesen Inhalt, ein unverändertes Rezept kostet also nicht bei jedem Aufruf (Kriterium 2).
  Fiel die Bestätigung durch, setzt eine gültige neue Schätzung `autor` auf `null`; eine Bestätigung zu einem älteren
  Rezeptstand bleibt (Vorschläge in „Ablauf prüfen“). Seit Paket I gilt das nur noch für `generateAblaufprofile`: Der Lauf schätzt eine
  geltende Bestätigung nie neu, er nennt das Rezept am Ende.
- „Ablauf bestätigen“: Minuten unter zwei Drittel einer genannten Zeit lehnt die Function mit `invalid-argument` und
  `details` ab; die App sagt, welcher Schritt wie viele Minuten braucht. Erfüllt schon die gespeicherte Schätzung die
  Regeln nicht, sagt sie, dass neu geschätzt werden muss (statt „Rezept geändert“).

### Umsetzungsnotiz Grill und Pizzaofen (22.12.2026)

- Anlass: Das Schema kannte nur `ofen`. Der Lachs vom Grill hätte im Plan mit den Kartoffeln im Backofen gestritten,
  und ein Pizzaofen mit 400 Grad und mehr scheiterte an `GRAD_MAX` (300).
- Erkennung im Rezepttext (`GERAET_HINWEISE`, `verlangteGeraete`), geprüft am BigQuery-Export (282 Rezepte): 9 Pizzen mit
  Pizzaofen, 4 Gerichte vom Grill, kein Fehlalarm bei den 5 Rezepten mit Backofen-Grillfunktion. Die Muster sind
  bewusst eng: Ein Fehlalarm verwirft eine richtige Schätzung, eine Lücke lässt nur die KI allein entscheiden.
- Gespeicherte Profile: Diese 13 fallen bei der erneuten Prüfung durch (`erfuelltRegeln`), sobald ihr Ablauf noch auf
  Backofen oder „kein Gerät“ steht. „Ablaufprofile nachtragen“ schätzt sie neu, eine Bestätigung fällt dabei weg (seit Paket I bleibt sie).
- Alte Fehlversuche: „Ablaufprofile nachtragen“ überspringt sie sonst. Eine Pizza, die an 400 Grad gescheitert ist, bliebe
  also liegen. Darum trägt ein Fehlversuch jetzt `regelStand`; fehlt er und nennt das Rezept Grill oder Pizzaofen, gibt es
  genau einen neuen Versuch (`brauchtNeuenVersuch`). Alle anderen Fehlversuche bleiben, wie sie sind. (Abgelöst mit Paket I: Einen neuen
  Versuch gibt es je Stand der Anweisung.)
- Nicht geprüft: Ob die KI die neuen Geräte bei den 13 Rezepten richtig setzt, zeigt erst das Nachtragen nach dem Deploy.

### Umsetzungsnotiz Formfehler bereinigen (22.12.2026)

- Stand vorab (BigQuery-Export, inzwischen auch mit `ablaufprofile`): 282 Profile, 268 mit gültiger Schätzung, 14 Fehlversuche mit
  Regelstand 1: `grad` 4, `schritt_fehlt` 3, `kuehlschrank` 3, `kurz`, `warten`, `zeit_fehlt` und `minuten` je 1. Alle
  Antworten waren lesbares JSON, verworfen hat unsere Prüfung.
- Nachgerechnet mit alter und neuer Prüfung an allen geltenden Teilen (268 `ki`, 15 `autor`): 283 von 283 gültig und Zeichen für
  Zeichen gleich. Das folgt auch aus der Bauart: Jede Änderung greift nur, wo bisher verworfen wurde. Der Prompt steht nicht
  im `inputHash`. Vier weitere Bestätigungen galten schon vorher nicht mehr (drei mit Schema 1, eine zu einem älteren Rezeptstand).
- Von den 14 alten Antworten bestehen 10 mit den neuen Regeln. Offen bleiben `kuehlschrank` (3, hängt am neuen Prompt)
  und `minuten` (1, gewollt). Gespeichert wird keine alte Antwort, das Nachtragen schätzt neu.
- Schritt ohne eigene Arbeit (`ohneEigeneArbeit`): eine Erlaubnisliste. Neben „servieren“ und „genießen“ (oder „lässt sich
  gut vorbereiten“, „Fertig ist …“, „Guten Appetit“) dürfen nur Namenwörter und feste Füllwörter stehen. Verben und Partizipien
  schreibt man klein, also verwirft jedes unbekannte kleine Wort, ebenso Zahlen, ein zweiter Satz und Wörter wie „Scheiben“ oder
  „Ofen“. Im Bestand trifft das 17 von 1868 Schritten, alle durchgelesen. Rest: Ein Handgriff im Namenwort („mit Parmesan
  servieren“ heißt auch reiben) fällt nicht auf; der Schritt steht aber sichtbar beim Abschnitt davor.
- „Nach (ca.) X Minuten“ (`genannteZeiten`, ersetzt `genannteMinuten`): zählt den Schritt davor nur im ersten Satz mit und nur Abschnitte, die laut `nach`
  wirklich vorher fertig sind. Andere Zeiten desselben Schritts decken weiter nur die eigenen Abschnitte. Im Bestand
  hilft das 7 Rezepten mit demselben Satz. Nebenwirkung: Meint „nach 20 Minuten wenden“ den eigenen Schritt und vergisst die KI
  die Zeit, kann ein langer Abschnitt davor das verdecken.
- `grad` 0 heißt nicht immer „aus“: Eine der vier Antworten meinte einen Ofen, der bei 50 °C warm hält. Der Code kann das
  nicht erkennen; der Prompt sagt jetzt „Hält der Ofen bei niedriger Temperatur warm, ist er an“.
- Die Regel `kuehlschrank` greift nur, wenn die KI auch das Gerät `kuehlschrank` nennt. „Teig kneten und kühlen“ mit Händen
  und ohne Gerät besteht. Der Prompt trennt deshalb Arbeit auch vom Ruhen, Gehen, Abkühlen, Gefrieren und Marinieren, egal auf
  welchem Gerät. Nicht geprüft: ob die KI sich daran hält, zeigt erst das Nachtragen (Offen 9).

## Offen

1. **Erledigt (21.12.2026): Probelauf mit fünf Rezepten** (Rehrücken nach Alfred Biolek, Fächerkartoffeln mit
   Thymian-Knoblauch-Butter, Kirsch-Rotkohl mit Vanille, Getrüffelte Maronensuppe, Crème Brûlée). Alle fünf haben
   nach PR #3905 und #3910 eine gültige Schätzung (Teil `ki`). Bestätigt (Teil `autor`) ist noch keine.
2. **PR 4 braucht den Eigentümer:** etwa ein bis zwei Stunden, um die 16 Profile des Testsatzes (Entschieden) gegenzulesen: Minuten prüfen,
   „Ablauf bestätigen“, dann „Für Abnahme kopieren“ und die Zeile übergeben. Erst bestätigen, wenn die verlinkten
   Rezepte (Schema 2) live sind, sonst gilt die Bestätigung danach nicht mehr. Ebenso erst nach dem Lauf aus Paket I:
   Er schätzt alles neu, was noch nicht bestätigt ist, vorher Gelesenes gälte also nicht mehr. Echte Rezepte dürfen in die Tests
   (Entscheidungen oben, auch zum Rehrücken). Weitere Rezepte nach einer Vorlage (Buch, Sendung) oder von anderen
   Autoren behandelt PR 4 wie den Rehrücken, sofern der Eigentümer nichts anderes sagt (Vorschlag, nicht entschieden).
3. **Gegen die echte Gemini-API nur zur Hälfte geprüft:** Das Antwortschema wird angenommen (erster Lauf am
   21.12.2026, siehe Umsetzungsnotiz Diagnose). Stand nach PR #3910: alle fünf Proberezepte bestehen. Im ersten Versuch
   bestand keines der vier geschätzten; alle Ablehnungen lagen an unseren Regeln, nicht an den Inhalten. Eine
   Ablehnung nach dem Merge lief 11 Sekunden vor dem Ende des Deploys noch gegen die alten Regeln. Wie oft
   Antworten im Bestand bestehen, zeigt erst ein größerer Lauf (PR 4). Gültig heißt nicht richtig: Der Rehrücken
   bestand nach Schema 2 ohne die Nacht (Umsetzungsnotiz Rehrücken); die Abnahme muss auch die Abschnitte prüfen,
   nicht nur die Minuten.
   Nach dem Deploy der schärferen Prüfung: einmal „Ablaufprofile nachtragen“ (Admin) laufen lassen. Es schätzt nur
   Profile neu, die die neuen Regeln verletzen; die Zahl der neu geschätzten Rezepte ist die erste echte Messung,
   wie oft das vorkam. Nach dem Deploy der Zeiten in Worten (Deploy-Lauf 2285, fertig 21.12.2026 20:24 UTC) noch einmal nachtragen: Dann fallen die Profile auf,
   denen eine Wartezeit in Worten fehlt (37 Schritte im Bestand nennen eine Zeit nur in Worten).
   Nach dem Deploy von Grill und Pizzaofen ebenso einmal nachtragen. Erst danach die vier betroffenen Rezepte des
   Testsatzes gegenlesen (Lachsfilet, Pizza Salame, Pizza Burrata, Pizza Quattro Formaggi); die zwölf anderen sind nicht
   betroffen und lassen sich vorher bestätigen.
4. **Für den Planer (spätere Pakete):** Vorheizen, Warmhalten bei mindestens 60 °C (laut BfR beliebig
   lange, das Schema kennt nur „ungekühlt“), zwei Bleche bei mehr Portionen, Ofen mit zwei Temperaturen. Verlinkte
   Rezepte: Das Profil sagt, welcher Abschnitt sie fertig braucht, nicht wie viel (die Menge steht in der Zutat, das
   verlinkte Profil gilt für seine eigenen Portionen); ein verlinktes Rezept, das zwei Gerichte eines Abends brauchen,
   muss der Planer einmal einplanen.
5. **Restrisiko Lesen:** Wie bei `rezeptUebersetzungen` liest, wer die ID eines privaten Rezepts kennt,
   dessen Ablauf (Kurztexte und Minuten, seit Schema 2 auch die IDs verlinkter Rezepte und bei einem Fehlversuch deren
   Titel). IDs lassen sich nicht auflisten; eine verlinkte ID öffnet das Rezept selbst nicht, nur dessen Ablauf.
6. **Ungeprüft:** welcher Denkaufwand für das Zerlegen reicht (PR 4). `modelVersion` lieferten im Vergleich
   vom 21.12.2026 alle Antworten; fehlt es, bleibt `modellAntwort` null.
7. ~~Ein besserer Prompt oder ein anderes Modell ersetzt vorhandene Schätzungen nicht.~~ Erledigt mit Paket I, PR 2: Jeder Ablauf trägt den
   Stand seiner Anweisung, und „Ablaufprofile nachtragen“ bringt alle auf den aktuellen. Ein anderes Modell aus PR 4 hebt den Stand ebenso
   an, nach Rückfrage und mit den Kosten vorab.
8. **„Wein dazu“ auf `UntenSheet` umstellen** (gleiche Gestalt, heute doppelter Code): eigener kleiner PR, wenn gewünscht.
9. **Alte Fehlversuche** (13 vom 22.12.2026) bekommen mit dem Lauf aus Paket I einen neuen Versuch, außer dem einen `minuten`. Danach
   ansehen: Haben die drei `kuehlschrank`-Fälle zwei Abschnitte und eine realistische Kühlzeit, und steht beim Warmhalten 50 statt „aus“?
10. **Arbeit und Warten gemischt in gültigen Profilen:** 12 gültige Schätzungen haben einen Abschnitt mit Händen, dessen Kurztext
    auch Kühlen, Ruhen, Gehen oder Abkühlen nennt (Suche im Kurztext am 22.12.2026, bis 90 Minuten mit Händen statt ohne). Der
    Planer bindet die Person dort zu lange. Sie bleiben bewusst unangetastet (Eigentümer); einzeln über „Neu schätzen“
    ersetzen, am besten nach dem Deploy des neuen Prompts. Das Lachsfilet aus dem Testsatz ist dabei, also vor dem Gegenlesen.
    Seit Paket A, PR 2 trennt auch „Ablauf ergänzen“ beides, ohne neu zu schätzen: Im Probelauf ging das bei allen sechs, die in der Stichprobe waren (Hefezopf:
    90 Minuten mit Händen werden 10 kneten, 80 gehen lassen, 5 flechten).

## Wichtige Stellen im Code

- `functions/shared/ablaufprofil.js`: Listen, `SICHERHEIT`, `pruefeAblaufprofil`, `ablaufInputHash`, `geltenderTeil`, `hatFehlversuch`, Prompt und Antwortschema
- `functions/shared/ablaufStand.js`: `fallFuer` (was ein Ablauf bis zum aktuellen Stand der Anweisung braucht), `schonVersucht`, `schaetzeAufwand`
- `functions/shared/schrittOhneArbeit.js`: `ohneEigeneArbeit` (welcher vergessene Schritt keine Arbeit enthält)
- `functions/shared/handarbeit.js`: Wortlisten für Handarbeit und Schneiden; `functions/shared/ablaufErgaenzen.js`: Prompt, Antwortschema und Einsetzen für „Ablauf ergänzen“
- `functions/handlers/ablaufprofil.js`: `generateAblaufprofile`, `backfillAblaufprofile`, `ergaenzeAblaufStufen`, `bestaetigeAblaufprofil`, `loescheAblaufprofil`
- `src/utils/ablaufprofil/`: Spiegel im Client, `konsistenz.test.js`; `anzeige.js` (Texte, Vorschläge), `einblick.js` (Diagnose, Abnahme-JSON), `callables.js`, `laden.js`,
  `bereinigen.js` (was der Planer anders liest, als es gespeichert ist)
- `src/components/AblaufPruefen.js`, `src/components/AblaufEinblick.js` (Diagnose, nur Admins), `src/components/UntenSheet.js`, Texte `src/i18n/texte/ablauf.js`
- `src/components/einstellungen/AblaufNachtragen.js`: „Ablaufprofile nachtragen“ mit Vorschau und Ergebnis (nur Admins)
- `functions/shared/geminiConfig.js`: `GEMINI_MODELLE`, `modellFuer`, `denkEinstellung`, `antwortendesModell`
- Vorbild: `functions/shared/weinprofil.js`, `functions/handlers/weinbegleitung.js` (`generateWeinprofile`, `backfillWeinprofile`)
- `functions/shared/kochdauer.js`, `src/utils/kochdauer.js`: `kochdauer` (bleibt unverändert)
- Paket 5: `functions/nutzungZaehler.js` (Zähler, Schema, Prüfung), `functions/handlers/nutzung.js` (Nachtlauf, Trigger)
- Paket 7: `src/utils/ablauf/` (Einstieg `planeAblauf` in `planer.js`, für Änderungen am fertigen Plan `verschieben.js`), `src/utils/ablaufprofil/sicherheit.js`
- Paket G: `src/utils/ablauf/vortag.js` (was auf die Tage davor kommt und was dort getan ist), `planeAbend.js` (so viel davon, wie aufgeht), `src/components/VorbereitungSheet.js`
- Paket H: `src/utils/ablauf/vorbereitung.js` (was Vorbereitung ist und was zum Abend gehört), `miseListe.js` (was bereitstehen muss), `zutatImText.js` (welche Zutaten ein Rezepttext nennt), `src/components/AblaufMiseListe.js`; Namen der Teilerzeugnisse: `functions/shared/ablaufNamen.js` (Frage an die KI), `ergebnisText` in `src/utils/ablaufprofil/anzeige.js` (Anzeige); eigene Zeilen: `src/utils/ablauf/miseZeilen.js` (Aufbau von `recipes/{id}.miseZeilen`), `src/hooks/useMiseZeilen.js`, `src/components/AblaufMiseZeile.js`, `saveRecipeMiseZeile` in `src/utils/recipeFirestore.js`
- Paket C: `src/utils/ablauf/kochmodusZiel.js` (welches Rezept, welcher Schritt, wie viele Portionen), `src/hooks/useAblaufWeg.js` (hin und zurück, Zustand in `src/app/useRezeptAktionen.js`)

## Paket 4: Import reparieren (Tech-Check P41, P42)

Auftrag aus dem Fahrplan. Grenzen: kein neuer Weg an Anmeldeschranken vorbei, die Tarnung des
Instagram-Abrufs wird nicht ausgebaut; TikTok, YouTube, Pinterest und Facebook werden nur erkannt und
gezählt. Fertig, wenn alle fünf Instagram-Formen erkannt werden, ein Text von 3.000 Zeichen vollständig
ankommt und zehn Seiten mit Rezeptdaten ohne Bildschirmfoto importiert werden.

| Thema | Entscheidung |
|---|---|
| Link im Text (21.12.2026, Eigentümer: „Kurzer Text = Link“) | Ein Link mit höchstens rund 200 weiteren Zeichen gilt als Link-Import. Bei längerem Text geht der Text als Text an die KI; der Link wird nur als Quelle gespeichert, nicht abgerufen. |
| Protokoll (21.12.2026, „Fehler mit vollem Link“) | Tägliche Zähler je Quelle, Stufe und Ursache; je Fehlschlag ein Eintrag mit dem Link in Grundform (ohne `igsh`, ohne Nutzernamen), ohne Nutzer-ID, Löschfrist 30 Tage. |
| Alte Einträge in `failedWebImports` (21.12.2026, „Alles löschen“) | PR 3 schreibt `failedWebImports` nicht mehr und nimmt Regel, Eintrag in `security.md` und Nachtjob heraus. Den Bestand löscht der Eigentümer nach dem Merge über einen Weg, den PR 3 mitbringt. Gelöscht am 21.12.2026 (Eigentümer, `scripts/loescheFailedWebImports.js`, seit dem 28.12.2026 nur noch in der Historie). |
| Notizen (Tech-Check P39, 21.12.2026) | Eigener PR direkt nach Paket 4, nicht Teil davon. Umfang (21.12.2026, Eigentümer: „Original zeigen“, „Nur im Formular“): Notizen sind eine Arbeitsnotiz, nur im Rezeptformular zu sehen und zu ändern (also für Autor und Admins), nicht in Rezeptansicht, Kochmodus oder Druck, nicht übersetzt. Die Lesefassung für Claude (`rezeptLesefassung.js`) zeigt sie weiter (21.12.2026, Eigentümer: „Lesefassung so lassen“). KI-Importe übernehmen die Hinweise der KI als `notizen`. PR #3909 gemergt 21.12.2026 (Merge 9675896), Deploy-Lauf 2272 erfolgreich (Branch `claude/notizen`, Commit ca13e004). |

| PR | Inhalt | Stand |
|---|---|---|
| Paket 4, PR 1 | Link-Erkennung an einer Stelle (`linkQuelle.js` in `functions/shared/` und `src/utils/`, Gleichheit per Test), alle fünf Instagram-Formen, Grundform des Links; TikTok, YouTube, Pinterest und Facebook nur erkannt | PR #3900 gemergt 21.12.2026 (Merge 8591808), Deploy-Lauf 2263 (Branch `claude/link-erkennung`, Commit f04a8e4c) |
| Paket 4, PR 2 | Teilen-Dialog nimmt Links und Text an (`share_target`), Links über die Kette des Web-Imports, Text als Text an die KI, kein Malen auf ein Bild mehr (auch beim Kurzbefehl-Text); Rezeptdaten mit Zutaten und Schritten ohne Bildschirmfoto, jedes Ergebnis nennt seine Stufe | PR #3902 gemergt 21.12.2026 (Merge 857535f), Deploy-Lauf 2265 (Branch `claude/teilen-dialog`, Commit e73a50f6) |
| Paket 4, PR 3 | Meldung je Ursache (Anmeldung nötig, Video zu groß, kein Rezept gefunden) aus `importMeldungen.js`, wortgleich in der App; jeder Importweg läuft durch `mitImportProtokoll`: Tageszähler `importTage` je Quelle, Stufe und Ursache, Fehlschläge mit Link in Grundform in `importFehlschlaege` (30 Tage, Nachtjob `importProtokollAufraeumen`, seit dem 28.12.2026 `nightlyLoeschfristen`), ohne uid; `failedWebImports` und das alte Reel-Protokoll abgelöst, Löschskript `scripts/loescheFailedWebImports.js` für den Bestand; Nachtlauf aus Paket 5 liest `importFehler` aus `importTage` | PR #3904 gemergt 21.12.2026 (Merge 968f3ff), Deploy-Lauf 2267 (Branch `claude/import-meldungen`, Commit 3580b055) |

**Offen nach Paket 4** (Stand 21.12.2026, nach Deploy-Lauf 2267)
1. **Altbestand `failedWebImports` löschen (Eigentümer):** erledigt am 21.12.2026, gelöscht mit
   `scripts/loescheFailedWebImports.js` (Tech-Check S41 behoben).
2. **Abnahme „zehn Seiten mit Rezeptdaten ohne Bildschirmfoto“:** steht aus; die Sandbox erreichte keine Rezeptseiten.
   Seit dem 29.12.2026 steht sie jede Nacht in der Recalc-Mail, Abschnitt „Importe“: „Bildschirmfoto trotz Rezeptdaten“ muss 0
   sein, außer bei App-Hüllen wie KptnCook. Offen ist auch, ob die 1.200-Zeichen-Grenze sie sicher trennt (Tech-Check F33).
3. **Nicht live geprüft:** 3.000 Zeichen gegen die echte KI (P41), Teilen vom Handy an die installierte App (M21),
   ob Instagram die Anmeldeschranke so meldet, wie der Code sie erkennt (Zähler `fehler.instagram.anmeldung`).
4. **Notizen (Tech-Check P39):** erledigt, PR #3909 gemergt 21.12.2026 (Merge 9675896), Deploy-Lauf 2272 erfolgreich; Umfang siehe
   Entscheidungen oben.

## Paket 5: Nutzung zählen, ohne Namen (Tech-Check S39)

**Ziel:** sehen, ob Mitglieder Abende planen und nach Plan kochen, nicht wer. **Grenzen:** keine Messung im
Browser, kein Analysedienst, nichts je Person.

**Fertig, wenn** (geschärft 21.12.2026, „Ja“ zu den Empfehlungen aus Phase 1)
1. ein Test belegt, dass kein Zähler-Dokument einen Namen, eine uid oder eine ID enthält
   (`functions/nutzungZaehler.test.js`, PR 1),
2. die Admin-Tabelle sieben Nächte ohne Lücke zeigt (`berechnetAm` jeden Tag neu, keine fehlende Zeile),
3. zwei Gegenproben stimmen: ein Testmenü für einen späteren Tag anlegen (`menues.fuerSpaeter` +1 am
   Anlegetag) und ein Gericht als gekocht eintragen (`kochtagebuch.neu` +1).

**Abgenommen am 28.12.2026.** Der Eigentümer hat in der Ansicht „Tage“ sieben Nächte ohne Lücke bestätigt
(Spalten 21. bis 27.12.2026, also die Nachtläufe vom 22. bis 28.12.2026); beide Gegenproben standen laut Eigentümer
auf mindestens 1 (Antwort „Ja“ am 28.12.2026). Punkt 1 belegt der Test aus PR 1.
Die Tage zeigt der Reiter „Nutzung“ im Küchenbetrieb (live seit Deploy-Lauf 2266, für Admins; für Moderatoren seit Deploy-Lauf 2276).

### Entschieden (21.12.2026, Eigentümer: „Ja“ zu den sieben Empfehlungen aus Phase 1)

| Thema | Entscheidung |
|---|---|
| Schnitt | PR 1: Nachtlauf, Trigger, Regeln, `security.md`. PR 2: Admin-Tabelle und Firestore-Regel „`authorName` nie schreiben“. `authorName` ist schon entfernt (Tech-Check S39, PR #3893, Skript in Produktion gelaufen); übrig sind Altstände im BigQuery-Export (`recipes_raw_changelog`: 415 Zeilen mit `authorName` in `data`, 396 in `old_data`). Die Bereinigung dort ist ein eigener Schritt unter Tech-Check S34 (Skript mit Probelauf, der Eigentümer führt es aus), nicht Teil von Paket 5. |
| Speicherort | `nutzungTage/{JJJJ-MM-TT}` (Berliner Tag), nur ganze Zahlen ab 0 in festen Gruppen (`ZAEHLER_SCHEMA`). `pruefeZaehler` lehnt vor jedem Schreiben unbekannte Felder, Text und Listen ab. Lesen nur Admins und Moderatoren, schreiben niemand außer den Functions. Kein Export nach BigQuery. |
| Nachtlauf | `nightlyNutzungszaehler` um 4:45 (nach der Konsolidierung der App-Aufrufe um 4:30) rechnet die letzten 7 Tage neu, weil Kochtagebuch-Einträge oft nachträglich kommen. Jede Abfrage mit Feldauswahl und Limit 5000; wird es erreicht, schlägt der Lauf fehl, statt zu wenig zu zählen. |
| Kochsitzungen | Eigener Trigger `zaehleKochsitzung` auf `cookingSessions/{uid}`: Eine Sitzung hat keinen Verlauf und wird am Ende geleert, nachts ist nichts mehr zu zählen. Gezählt wird der Wechsel von unter zwei auf mindestens zwei Rezepte (`kochsitzungen.mehrereRezepte`). Kosten: ein Function-Aufruf je Schreiben der Sitzung (etwa ein Schritt). |
| Events | Bekommen ab PR 1 ein Anlegedatum (`createdAt`, nur `calculateEventDrinks` beim ersten Speichern; Tech-Check A21). Ältere Events zählen nicht als `events.neu`. |
| Importfehler | Felder `importFehler.<quelle>` schon in PR 1, Quelle über `erkenneLink` aus `functions/shared/linkQuelle.js` (Paket 4, PR 1; keine zweite Erkennung). Heute protokollieren nur Reel- und Video-Importe und verworfene Web-Importe (`failedWebImports`), das Bild ist also unvollständig. Paket 4, PR 3 bringt eigene Tageszähler je Quelle, Stufe und Ursache und löst `failedWebImports` ab: Dann liest der Nachtlauf `importFehler` aus diesen Zählern (Prompt 4 im Fahrplan ergänzt), sonst zählt er ab da null. Umgesetzt in Paket 4, PR 3: `sammleRohdaten` summiert `importTage` über Stufe und Ursache. |
| Personenzahlen | `personen.aktiv7Tage` und `personen.planend7Tage` (verschiedene Mitglieder in den 7 Tagen bis einschließlich des Tags); Admins zählen mit, nicht getrennt. Gezählt wird im Speicher, gespeichert nur die Zahl. Bei wenigen Mitgliedern sind Summen nicht anonym, deshalb nur Admins und Moderatoren. |
| BigQuery | Jetzt nicht. Falls gewünscht später ein eigener Lauf. |
| Moderatoren | Sehen die Nutzung mit (21.12.2026, Eigentümer: „Moderatoren sollen Nutzung ebenfalls sehen. Das sind aktuell die gleichen Personen“; Paket 5, PR 3). Regel `nutzungTage` mit `isModeratorOrAdmin()`, Reiter bei beiden Rollen. Die Freigabe hängt an der Rolle, nicht an der Person: Wer später Moderator wird, ohne Admin zu sein, sieht die Zahlen mit. Bei der nächsten Vergabe der Rolle Moderator daran denken. Voraussetzung: Die Rolle Moderator braucht in Einstellungen › Benutzerverwaltung „App-Aufrufe“ (Seite Küchenbetrieb) und für das ☰-Menü „Menüpunkt“; in der Grundeinstellung (`userManagement.js`) sind beide aus. Ob sie in Produktion an sind, ist von hier nicht prüfbar (Rollenrechte sind nicht im BigQuery-Export). |
| Ablauf und Planer | Zähler für „Ablauf gerechnet“ und „nach Plan gekocht (±10 Minuten)“ kommen mit den Paketen 10 und 11 (Prompts im Fahrplan ergänzt), Version 2 des Schemas. |

### Zähler (Version 2)

Version 2 seit Paket 10, PR 3: Gruppe `ablaeufe`. Tage aus der Zeit davor haben sie nicht, die Tabelle zeigt dort keinen Wert.

| Gruppe | Felder | Bedeutung |
|---|---|---|
| `menues` | `neu`, `fuerSpaeter`, `mitEvent`, `abDreiGerichten` | am Tag angelegt; `fuerSpaeter`: Menüdatum nach dem Anlegetag (das Formular setzt sonst heute ein) |
| `ablaeufe` | `gerechnet` | wie oft am Tag der Ablauf eines Menüs gerechnet wurde (höchstens 50 je Menü und Tag) |
| `abende` | `geplant`, `gekocht`, `gerichteGeplant`, `gerichteGekocht` | Menüs mit Datum = Tag und mindestens drei Gerichten; gekocht laut Kochtagebuch für den Tag |
| `kochtagebuch` | `neu` | am Tag erfasste Einträge (auch Nachträge) |
| `events` | `neu`, `amTag`, `mitMenue` | angelegt (ab PR 1), stattfindend, davon mit verknüpftem Menü |
| `kochsitzungen` | `mehrereRezepte` | Trigger, nicht Nachtlauf |
| `rezepte` | `neu`, `perLink.{instagram, tiktok, youtube, pinterest, facebook, web}` | ohne unfertige Importe und Versionen; Quelle nur als Kategorie |
| `importFehler` | dieselben Quellen und `ohneLink` | Teilbild bis Paket 4, PR 3; danach aus `importTage` (Summe über Stufe und Ursache) |
| `ki` | `scanAufrufe` | Summe des gemeinsamen KI-Tageslimits (`aiScanLimits`) |
| `personen` | `aktiv7Tage`, `planend7Tage` | Anzahl verschiedener Mitglieder (ohne Gäste) |

Grenze der Abende: Ob „nach Plan“ gekocht wurde, sieht der Zähler nur, wenn jemand „Heute gekocht“
einträgt. Das Kochtagebuch ist freiwillig; `abende.gekocht` ist deshalb eine Untergrenze.

### Stand Paket 5

| PR | Inhalt | Stand |
|---|---|---|
| Paket 5, PR 1 | `functions/nutzungZaehler.js`, `functions/handlers/nutzung.js` (`nightlyNutzungszaehler`, `zaehleKochsitzung`), `createdAt` für neue Events, Index `events.createdAt`, Regel `nutzungTage`, `security.md`, Tests (`functions/nutzungZaehler.test.js`, `functions/index.nutzung.test.js`, `rules-tests/nutzungTage.test.js`) | PR #3901 gemergt 21.12.2026 (Merge dcbb730), Deploy-Lauf 2264; erster Nachtlauf 22.12.2026, 4:45 |
| Paket 5, PR 2 | Reiter „Nutzung“ im Küchenbetrieb, nur für Admins (`src/components/NutzungTabelle.js`, Rechnung in `src/utils/nutzungTage.js`): Kennzahlen als Zeilen, 8 Wochen oder 14 Tage als Spalten, Zeile „Nachtlauf“ zeigt Lücken; Firestore-Regel: Rezepte ohne `authorName` (Anlegen und Ändern, auch Admins); Tests in `rules-tests/schreibrechte.test.js`; Screenshots `appaufrufe-nutzung` und `appaufrufe-nutzung-tage` (`scripts/screenshots/capture.js`, mit ausgedachten Tageswerten und einer fehlenden Nacht) | PR #3903 gemergt 21.12.2026 (Merge e8d38da), Deploy-Lauf 2266 (Branch `claude/laughing-goldberg-ewo2gb`, Commit 0d53d71) |
| Paket 5, PR 3 | Moderatoren sehen die Nutzung (Regel `nutzungTage`, Reiter in `AppCallsPage.js`, Tests in `rules-tests/nutzungTage.test.js` und `AppCallsPage.test.js`); Zeile „Importfehler“ ohne „(Teilbild)“, Infotext nennt den 21.12.2026 | PR #3913 gemergt 21.12.2026 (Merge a8815f0), Deploy-Lauf 2276 |
| Abnahme | Sieben Nächte ohne Lücke (Nachtläufe 22. bis 28.12.2026), Gegenproben „für einen späteren Tag“ und „Kochtagebuch-Einträge“ je mindestens 1 | abgenommen 28.12.2026 (Eigentümer: „Ja“) |
| S34 (getrennt) | Bereinigung des BigQuery-Changelogs | erledigt 28.12.2026 (Tech-Check S34, PR #3982) |

### Offen (Paket 5)

1. **Sicherung löschen:** Das Skript aus S39 hat eine Sicherung mit Autorennamen unter
   `~/recipebook-sicherungen/` auf dem Rechner des Eigentümers abgelegt. Löschen, sobald nichts mehr
   zurückgespielt werden muss.
2. **Kochtagebuch-Menge unbekannt:** `cookDates` ist nicht im BigQuery-Export; wie oft „Heute gekocht“
   genutzt wird, zeigen erst die Zähler.

Erledigt: Menüdatum kurz nach Mitternacht (Tech-Check P45, 28.12.2026): Vorschläge und „heute“ kommen überall aus `ortsTag`,
nicht mehr aus dem UTC-Tag; Namen in den Rezeptaufrufen (Tech-Check S42, 28.12.2026): Mitglieder lesen für „Im Trend“ nur noch Zähler
je Rezept (`rezeptAufrufTage`), wer aufgerufen hat, sehen nur Admins und Rollen mit der Berechtigung `appCalls`;
Importfehler aus den Tageszählern von Paket 4 (PR #3904, Deploy-Lauf 2267 am 21.12.2026; Tage davor
zählen 0, auch die 7 Tage, die der Nachtlauf neu rechnet); Text „Teilbild“ in der Tabelle (Paket 5, PR 3).

## Paket 6: Wartestufen im Ablaufprofil

**Ziel:** Der Planer darf Vorarbeit so weit vorziehen, wie es in der Küche wirklich geht. Die KI wählt je Abschnitt eine
Stufe, die Minuten setzt der Code. So lassen sich Werte ändern, ohne neu zu schätzen.

**Anlass:** Von 919 Abschnitten mit Händen in 268 Profilen dürfen 844 höchstens 60 Minuten warten (BigQuery-Export, 22.12.2026).
Der Prompt nennt „geschnittenes Gemüse 60“ als Beispiel und erwähnt keinen Kühlschrank. Das Festmenü (18:30, 19:30, 21:45 Uhr)
geht damit weder allein noch zu zweit auf.

**Grenzen:** Die Dauer der Abschnitte bleibt, wie sie ist. Ein Plan darf nie 12 Stunden erlauben, ohne „kalt stellen“ zu
sagen; deshalb kommt der Planer vor dem Prompt. Nach dem Deploy von PR 2 zuerst nur die acht Rezepte des Festmenüs (Diagnose,
„Stufen ergänzen“), alle anderen erst auf ausdrückliches Wort des Eigentümers.

**Fertig, wenn**
1. die KI bei den acht Rezepten mindestens neun von zehn Abschnitten so einstuft wie der Eigentümer und Rohes nie lockerer,
2. das Festmenü zu zweit mit Hauptgang um 19:30 ohne Verstoß aufgeht (allein ist kein Ziel),
3. zwischen dem ersten Schnitt am Tatar und dem Servieren höchstens 6 Stunden liegen,
4. jeder Abschnitt, der gekühlt wartet, im Plan „kalt stellen“ sagt,
5. 1.000 zufällige Menüs nie einen ungültigen Plan liefern.

### Entschieden (Wartestufen, 22.12.2026, Eigentümer)

| Thema | Entscheidung |
|---|---|
| Stufen | `sofort` 5 Minuten (Gegrilltes, Knuspriges, Angerichtetes), `kurz` 20 Minuten (zugedeckt Warmes), seit 25.12.2026 `bereit` 90 Minuten (Salat ohne Dressing, abgedeckt; siehe Paket A), `kuehl` 12 Stunden (geschnittenes Gemüse, Rohes, das noch gegart wird), `vortag` 36 Stunden, mit Rohem 24 (Suppe, Fond, Creme), `haltbar` 48 Stunden (Karamell, Sirup, Nüsse). Ohne `vorher` oder `vortag` am Gericht gelten auch die letzten beiden höchstens 12 Stunden. Der Planer kocht nie von sich aus am Vortag (seit Paket G: nur, wenn am Plan Tage für die Vorbereitung eingestellt sind). |
| Was die 12 Stunden zählen | „Am selben Tag“: alle Wartezeiten einer Kette zusammen, ab dem ersten vorbereiteten Abschnitt bis zum Servieren. Kühl- und Garzeiten aus dem Rezept zählen nicht mit. |
| Roh Gegessenes (erst 2 Stunden, dann „Tatar soll am gleichen Tag ermöglicht werden“) | Fleisch und Fisch, die roh gegessen werden, und rohes Hack: höchstens 6 Stunden vom ersten Schnitt bis zum Servieren (Hack: bis es gart), Arbeitszeit eingerechnet, immer gekühlt, nie am Vortag. |
| Rohes Ei ungegart | Gekühlt 12 Stunden, am Vortag 24. Im Tatar gilt die Frist für Rohes. |
| Keine Dehnung | Die 5 Minuten Toleranz gelten nur für `sofort` und `kurz`, nie für 6, 12, 24, 36 oder 48 Stunden und nie für die 90 Minuten von `bereit`. |
| Speicherort | Neues Feld `stufe` je Abschnitt. `wartetHoechstens` und `vorab` schreibt der Code vorsichtig weiter, weil ältere App-Versionen im Cache sie noch lesen. `SCHEMA_VERSION` steigt nicht, sonst verlören alle bestätigten Abläufe ihre Gültigkeit. Profile ohne `stufe` rechnen wie bisher. |
| Nachtragen statt neu schätzen | Ein kleiner KI-Aufruf ergänzt die Stufen an den vorhandenen Abschnitten; Minuten und Reihenfolge bleiben (PR 2). |
| Aufwärmen | Die KI sagt nur ja oder nein, ob etwas heiß weiter muss (`heissWeiter`). Hat es gekühlt gewartet, plant der Planer 10 Minuten Herd ein. |
| Kein Lebensmittel | „Grill einrichten“ ist `kurz`, „Form fetten“ `haltbar`. Seit dem 23.12.2026 liest der Planer das Einrichten eines Geräts als Vorarbeit, im Profil bleibt es `kurz` (Umsetzungsnotiz „Geräte“). |
| Gruppe `fleisch` | Rohes Rind, Schwein, Kalb, Lamm und Wild (PR 2). Räucherlachs, Räuchermakrele und Sardellen gelten nicht als roh gegessen (PR 2). |
| „Vorarbeit fertig“ („Um das Dinner herum nur noch die finalen Schritte“) | Weiche Regel, eigener PR nach PR 1: Was `kuehl`, `vortag` oder `haltbar` ist, ist 60 Minuten vor dem ersten Gang fertig. Geht das nicht auf, plant der Planer wie bisher. Auslegung des Umsetzers (22.12.2026): Handarbeit ist bis dahin samt Puffer getan; was allein läuft (schmoren, backen, kühlen), hat begonnen. Erster Gang ist die früheste Uhrzeit am Menü. Wird nur einmal serviert, gilt die Regel nicht, sonst käme ein Curry für eine Dreiviertelstunde in den Kühlschrank. Sie gilt ganz oder gar nicht, und eher fällt sie weg, als dass ihretwegen etwas in Folie ruht oder länger steht als im Profil. |

**Zuordnung für die Abnahme** (geltender Teil der Profile vom 22.12.2026):

| Rezept | Stufen |
|---|---|
| Rote Bete-Schaumsuppe | a1 `kuehl`, a2 `kuehl`, a3 `vortag`, a4 `kurz`, a5 `haltbar`, a6 `vortag` (heiß weiter), a7 `sofort` |
| Lachsfilet mit Champagnersauce | a1, a2 `vortag`, a3 `kuehl`, a4 bis a6 `vortag`, a7 `kurz`, a8 `kuehl`, a9 `sofort`, a10 `kurz`, a11 `sofort` |
| Fächerkartoffeln | a1 bis a4 `kuehl`, a5 `sofort`, a6 `kuehl`, a7 `sofort` |
| Fondant Kartoffeln | a1, a2 `kuehl`, a3 `sofort`, a4 `kuehl` (heiß weiter), a5 `sofort` |
| Winterlicher Feldsalat | a1 `kuehl`, a2 `vortag`, a3 `kurz` |
| Orangen-Vanillen-Crème | a1 `haltbar`, a2 `kuehl`, a3, a4 `haltbar`, a5 `vortag`, a6 `kuehl` |
| Zwetschgen-Chili-Karamell | a1 `kurz`, a2 `haltbar` |
| Rindertatar | a1, a2 roh gegessen, zusammen höchstens 6 Stunden |

**Quellen** (abgerufen 22.12.2026): BZfE, Lebensmittel richtig lagern (loses Hack sechs bis acht Stunden ab Einkauf),
https://www.bzfe.de/kueche-und-alltag/kochen/lebensmittel-richtig-lagern; Tier-LMHV § 20a (gilt für Betriebe, nicht für
Haushalte), https://www.gesetze-im-internet.de/tier-lmhv/__20a.html; BfR, Vorkochen für mehrere Tage,
https://www.bfr.bund.de/presseinformation/vorkochen-fuer-mehrere-tage. BfR und BZfE lagen nur als Auszüge aus der Suche vor,
nicht als ganze Seite. Die 6 und die 12 Stunden sind eigene Werte, keine amtlichen.

### Stand Wartestufen

| PR | Inhalt | Stand |
|---|---|---|
| Wartestufen, PR 1 | Planer, Prüfer und Begründung verstehen `stufe` und `heissWeiter`: Fristen, „kalt stellen“, Aufwärmen als eigener Schritt; Plan am Menü Version 2 | PR #3941 gemergt 22.12.2026 (Merge 4dc6648), Deploy-Lauf 2304 |
| Wartestufen, PR 2 | Schema, Prompt, strenge Prüfung, Sicherheitsgrenzen, Gruppe `fleisch`, „Stufen ergänzen“ in der Diagnose (`ergaenzeAblaufStufen`) | PR #3942 gemergt 22.12.2026 (Merge 2b5677d), Deploy-Lauf 2305 |
| Wartestufen, PR 2b | Die KI nennt, was daliegt, der Code leitet Stufe und Aufwärmen ab; strenger bei „ohne Kühlschrank“; gemessen | PR #3943 gemergt 22.12.2026 (Merge c0ef194), Deploy-Lauf 2306 |
| Wartestufen, „Vorarbeit fertig“ | Weiche Regel, 60 Minuten vor dem ersten Gang; Satz über dem Plan und eigener Block; schnellere Suche; Fehler beim Aufwärmen behoben | PR #3944 gemergt 22.12.2026 (Merge fadc2b4), Deploy-Lauf 2307 |
| Wartestufen, Geräte | „Grill einrichten“ ist Vorarbeit und wächst nicht mit den Portionen, heiß wird der Grill erst zum Grillen; Handarbeit vor dem Backen belegt keinen Ofen | PR #3948 gemergt 23.12.2026 (Merge 309c406), Deploy-Lauf 2311 erfolgreich |
| Wartestufen, PR 3 | „Ablauf prüfen“ zeigt die Stufe und lässt sie ändern (`bestaetigeAblaufprofil`), Texte de/en/fr | offen |

### Umsetzungsnotiz Wartestufen, PR 1 (22.12.2026)

- **In der App ändert sich noch nichts:** Bis PR 2 trägt kein Profil eine Stufe. 1.250 Zufallsmenüs ohne Stufen ergeben mit altem
  und neuem Code denselben Plan, Zeile für Zeile. Gespeicherte Pläne der Version 1 bleiben lesbar und werden nicht als veraltet gemeldet.
- **Wo was steht:** Minuten und Fristen in `regeln.js`, Fristen je Abschnitt in `modell.js` (`setzeFristen`), Aufwärmen ebenda
  (`planeAufwaermen`). Der Prüfer rechnet alles aus dem Profil selbst nach und kennt vier neue Verstöße: `selber_tag`, `roh`,
  `kalt_stellen`, `aufwaermen`.
- **„kalt stellen“** kommt ab 20 Minuten Warten, nicht erst ab 30: dieselbe Grenze wie `kurz` und wie beim Aufwärmen. Bei Rohem ab der
  ersten Minute, sonst entstünde eine Lücke; dadurch gibt es auch Hinweise wie „Danach 1 Min. in den Kühlschrank“.
- **Aufwärmen:** Der Planer rechnet erst damit, dass alles kalt wird. Bleibt es warm (höchstens 20 Minuten), fällt der Schritt wieder
  weg. Die Aufwärmzeit zählt als Wartezeit. Steht der nächste Schritt selbst auf Herd oder Ofen, braucht es kein Aufwärmen.
- **Absagen** beweist der Planer am leichteren Modell ohne Aufwärmen. „Es geht nicht“ stimmt also auch dann, wenn alles warm bliebe.
- **Festmenü mit der Zuordnung oben** (echte Profile, 12 bis 16 Portionen, Vorspeise 18:30), je ohne Verstoß:

| Personen | Hauptgang, Dessert | Ergebnis |
|---|---|---|
| zu zweit | 19:30, 21:45 | geht auf, erster Handgriff 13:55, Tatar ab 17:49 |
| zu zweit | 20:30, 21:45 | geht auf, ab 14:31 |
| zu zweit | 20:30, 22:45 | geht auf, ab 14:14 |
| allein | alle drei | bewiesen unmöglich; Grund ist der Lachs (Offen, Punkt 2) |

- **Massenlauf:** rund 2.400 Zufallsmenüs mit Stufen, außerhalb des Prüfers nachgerechnet: kein ungültiger Plan, keine Frist
  überschritten, kein fehlendes „kalt stellen“ oder Aufwärmen, zwei Menüs ohne Urteil. Tests in `stufen.test.js`, 1.000 Menüs in `zufall.test.js`.
- **Laufzeit** (Chromium): Festmenü mit Stufen zu zweit 1,3 Sekunden, 6-fach gebremst 8 bis 11. Das bisherige Festmenü braucht auf
  derselben Maschine 0,3 bis 0,5 und gebremst 2 bis 3. Siehe Offen, Punkt 7.
- **Text korrigiert:** Der Wartehinweis endete im Deutschen auf „20 Min..“.

### Umsetzungsnotiz Wartestufen, PR 2 (22.12.2026)

- **Was sich nach dem Deploy ändert:** Neue und geänderte Rezepte bekommen beim Schätzen gleich Stufen. Vorhandene Abläufe
  bleiben, wie sie sind, und rechnen wie bisher. Alle 267 geltenden Profile bestehen die neue Prüfung und kommen unverändert
  heraus. „Nachtragen“ und das Schätzen aus einem Menü fassen sie nicht an.
- **Nachtragen nur gezielt:** Admins finden in „Ablauf prüfen“ unter „Diagnose“ den Knopf „Stufen ergänzen“ (seit Paket A, PR 2 „Ablauf ergänzen“) und danach die Stufe je
  Abschnitt zum Gegenlesen. `ergaenzeAblaufStufen` nimmt 1 bis 20 genannte Rezepte, einen Lauf über den Bestand gibt es erst seit Paket I. Geschrieben
  wird nur `abschnitte` im geltenden Teil, und nur, wenn das Profil seit dem Lesen gleich geblieben ist.
- **Die KI darf nur kürzer, nie länger als der Code erlaubt** (`hoechsteStufen`): roh Gegessenes und rohes Hack höchstens `kuehl`; Rohes,
  Sahne und geräucherter Fisch höchstens `vortag`; `haltbar` nur, wenn der Kurztext oder der Schritt etwas Trockenes oder stark Gezuckertes
  nennt. `haltbar` ist die einzige lange Stufe ohne Kühlschrank: Sagte die KI das irrtümlich über Rotkohl, stünde er zwölf Stunden warm.
  Probe mit einer KI, die überall `haltbar` sagt: Es bleibt bei 102 von 1.286 Abschnitten, fast nur Gebäck, Nüsse, Sirup, Karamell
  und Schokolade (seit PR 2b: 94). Ein Fehlgriff legt höchstens etwas Trockenes in den Kühlschrank.
- **Fleisch:** Steht Rind, Schwein, Kalb, Lamm oder Wild am Stück in den Zutaten, muss eine neue Antwort die Gruppe tragen (Pflichtgruppe,
  zehn Rezepte im Bestand). Schinken, Speck, Wurst, Brühe, Fett und Knochen zählen nicht. Kommt das Fleisch aus einem verlinkten Rezept,
  setzt der Code die Gruppe selbst (Tatar in der Suppe).
- **Geräucherter Fisch und Sardellen** haben eine eigene Gruppe `raeucherfisch`, die nur der Code vergibt. Sie bleiben kühlpflichtig, zählen
  aber nicht als roh gegessen. Steht frischer Fisch daneben, bleibt es `fisch`.
- **Zuordnung des Eigentümers durch die neue Prüfung geschickt:** Alle 43 Abschnitte kommen so heraus, wie er sie eingestuft hat. Das
  Festmenü geht damit zu zweit wie in PR 1 auf.
- **Wie gut die KI selbst trifft,** war beim Merge nicht gemessen, der Cloud-Session fehlte ein Gemini-Schlüssel. Ergebnis siehe PR 2b.

### Umsetzungsnotiz Wartestufen, PR 2b (22.12.2026)

- **Warum:** Der Prompt aus PR 2 fragte direkt nach der Stufe und traf nur 65 bis 72 % der Zuordnung des Eigentümers, verlangt sind neun
  von zehn. Er hielt fast alles Heiße für `sofort`. Mehr Denkaufwand (74 bis 84 %) und das größere Modell (72 bis 79 %) reichten nicht.
- **Die KI erkennt, was daliegt, der Code leitet die Stufe ab** (`ERGEBNIS_ARTEN`, `setzeStufen`). Sie wählt eine von 29 Arten („Suppe, Sud oder
  Schmorgericht“, „kaltes Dessert, angerichtet“) und sagt, ob es heiß gegessen wird. Jede Art hat im Code eine Stufe. Gespeichert wird nur die
  Stufe; ihre Minuten lassen sich weiter ohne neue Schätzung ändern. Den Rest liest der Code aus dem Ablauf: Angebratenes darf nur in den Kühlschrank, wenn es danach noch gart; sonst gilt für Gemüse `kurz`, für Gegrilltes, Fisch und Fleisch `sofort`.
  Bleibt etwas für den nächsten Abschnitt im selben Ofen, gibt es dazwischen keine Pause. Aufgewärmt wird einmal, nach dem letzten Kochen.
- **Strenger bei „ohne Kühlschrank“:** Gebäck mit feuchter Füllung (Donauwelle mit Buttercreme), mit Milch oder Sahne im Belag (Obstkuchen mit
  Schmandguss) und alles, was im Kühlschrank steht, ist nie `haltbar`. PR 2 ließ das zu. Gefunden beim Gegenlesen des Probelaufs; mit
  echten Antworten des alten Prompts traf es eins von fünf solchen Rezepten. Gespeichert war davon nichts: Am 22.12.2026, 13:20 UTC, trug noch
  kein Profil eine Stufe.
- **Gemessen am 22.12.2026** (`gemini-3.5-flash-lite`, wenig Denkaufwand, nichts gespeichert):

  | Probe | PR 2 | PR 2b |
  |---|---|---|
  | acht Rezepte des Festmenüs, 43 Abschnitte, 6 Läufe: genau wie der Eigentümer | 65 bis 72 % | 95 % (40 bis 42 von 43) |
  | 20 knifflige Fälle aus Phase 1, 6 Läufe: genau | 75 % | 94 bis 98 % |
  | vier Zufallsproben, 190 Abschnitte, vorher blind eingestuft, je erster Lauf: vertretbar | 84 % (80 bis 89) | 89 % (86 bis 92) |

  An den ersten beiden Proben wurde der Prompt entwickelt, die dritte ist die ehrlichere Zahl für fremde Rezepte. „Blind“ heißt: von der
  Session eingestuft, nicht vom Eigentümer. Rohes Fleisch und roher Fisch der acht Rezepte: in jedem Lauf wie vom Eigentümer eingestuft, nie
  lockerer. Lockerer als er ist die KI dort bei zwei Abschnitten, beide gekühlt (Karamell-Ansatz und Fondant-Kartoffeln, `vortag`).
- **Die Fehler liegen jetzt anders:** PR 2 irrte fast nur zu streng, PR 2b öfter zu locker (letzte, unbenutzte Probe: 8 bis 10 % statt 1 %). Das kostet
  Qualität, nicht Sicherheit: Die Grenzen für Rohes und für „ohne Kühlschrank“ setzt der Code. Siehe Offen, Punkt 8.
- **Festmenü mit den Stufen der KI:** geht zu zweit in allen sechs Läufen auf, ohne Verstoß, ab 13:43 oder 13:48, Tatar ab 17:49.
- **Probelauf über alle 267 Rezepte** (nur gerechnet, zweimal): keine Antwort verworfen, rund 2.100 Tokens Eingabe und 370 Ausgabe je Rezept. Jedes
  Rezept allein um 19:30, eine Person: Mit den Stufen der KI gehen 260 auf statt 247, keins fällt weg, kein Verstoß.
- **Neu schätzen** (60 Rezepte, Prompt von vor den Wartestufen gegen den neuen): keine Antwort des neuen verworfen, 2.900/1.230 statt 1.800/1.030
  Tokens. Die Minuten bleiben gleich (Median des Verhältnisses 1,00).

### Umsetzungsnotiz Wartestufen, „Vorarbeit fertig“ (22.12.2026)

- **Was man sieht:** Über dem Plan steht „Bis 17:30 Uhr ist die Vorarbeit getan. Danach kommen nur noch die letzten Schritte.“, und dort beginnt
  ein eigener Block. Der Satz kommt nur, wenn er stimmt und jeder Abschnitt eine Stufe hat; sonst wüsste niemand, was Vorarbeit ist. Bis alle
  Rezepte Stufen haben, ändert sich für die meisten Menüs nichts.
- **Wo was steht:** `vorarbeitFertigMinuten` (0 schaltet ab) und `istVorarbeit` in `regeln.js`, die Uhrzeit in `modell.js` (`vorarbeitBis`), ein
  kurzer Versuch mit der Regel vor jeder Suche ohne sie in `planer.js` (`loese`), Hinweis `vorarbeit_fertig`. Der Prüfer rechnet die Uhrzeit selbst nach und
  meldet `vorarbeit`, wenn der Satz nicht stimmt. `PLAN_VERSION` bleibt 2: Ältere App-Stände übergehen den Hinweis.
- **Festmenü zu zweit** mit den Stufen der KI, 18:30, 19:30 und 21:45: Nach 17:30 Uhr bleibt keine Vorarbeit (vorher 74 Minuten), Handarbeit 106
  statt 182 Minuten. Dafür beginnt es um 12:19 statt um 13:48. Eine Stunde davon kostet die Regel, eine halbe der Puffer, den der Plan jetzt
  erstmals hat (156 Minuten). Wer später anfängt: bis 13:45 geht es mit der Regel auf, ab 14:00 plant er ohne sie. Allein bleibt es
  bewiesen unmöglich (Offen, Punkt 2).
- **Erfundene Menüs aus den echten Rezepten:** In gut 98 % geht die Regel auf. Handarbeit in der letzten Stunde vor dem ersten Gang und danach: bei zwei
  Gängen 16 statt 51 Minuten, bei drei 21 statt 75. Der erste Handgriff rückt um 38 und 69 Minuten vor.
- **Schnellere Absagen:** Meist scheitert ein Menü schon an einem Gericht oder an zweien. Das prüft der Planer jetzt zuerst (`findeUnmoeglichenTeil`),
  statt am ganzen Menü zu suchen. Als Beweis zählt es nur, wenn die übrigen Gerichte nicht helfen können: Ihre Griffe verlängern
  manchmal eine Arbeit, und dann passt eine Wartezeit, die sonst zu lang wäre. Zu zweit legt die Suche außerdem nicht mehr jede Dreiergruppe von
  Arbeiten als eigene Frage an. Gemessen in Chromium, alter und neuer Code auf derselben Maschine:

  | Menü | vorher | nachher | gebremst (6-fach) vorher | nachher |
  |---|---|---|---|---|
  | Festmenü zu zweit, Plan | 1,4 s | 0,3 s | 5,7 s | 3,0 s |
  | Festmenü allein, Absage | 0,1 s | 0,1 s | 0,5 s | 0,5 s |
  | drei Gänge, zäher Fall, Absage | 2,3 s | 0,02 s | 12,1 s | 0,1 s |
  | sehr großes Menü, zäher Fall, Absage | 2,5 s | 0,1 s | 18,9 s | 0,8 s |

- **Kein Plan ging verloren:** 2.367 Menüs mit altem und neuem Code: 18 Pläne mehr, keiner weniger. Eins davon, ein sehr großes, dauert deutlich
  länger als vorher (1,1 auf 2,1 Sekunden in Node). Alle 267 Rezepte einzeln: 260 gehen auf, wie vorher.
- **Fehler behoben, live seit PR 1:** Fiel ein unnötiges Aufwärmen weg, wurde die Minute dafür zu Puffer einer anderen Arbeit. Bei Teig mit rohem Ei
  (darf nicht stehen) hielt der Prüfer den Plan dann auf, und die App sagte „geht nicht auf“, obwohl es ging: 6 von 1.107 Menüs. Jetzt bleibt
  das Aufwärmen in diesem Fall stehen. Mit dem Endstand hält der Prüfer bei 2.422 Menüs keinen Plan mehr auf.
- **Zu spät dran:** Reicht die Zeit nicht mehr, zeigt die Ansicht den spätesten Beginn, also den Plan ohne die Regel. Auch die Auswege rechnen ohne sie.
- **Ansicht:** Ab drei Rezepten heißt ein Block „Vorarbeit für 8 Rezepte“ statt „…, … und 6 weitere vorbereiten“. Steht der Tag schon in der linken Spalte, heißt
  die mittlere „Vor dem ersten Gang“. Die Testprofile der Screenshots (`scripts/screenshots/wildmenue.js`) haben jetzt Stufen.

### Umsetzungsnotiz Wartestufen, Geräte (23.12.2026)

- **Anlass:** Im Festmenü lag „Grill einrichten“ nach dem ersten Gang und dauerte 40 statt 15 Minuten (Rückfrage des Eigentümers am 22.12.2026). Sein Auftrag: beide Funde,
  Grill und Handarbeit im Ofen, noch vor Heiligabend beheben.
- **Grill:** Nennt der Kurztext einer Handarbeit nur ein Gerät und was man daran tut („Grill einrichten“, „Smoker vorbereiten“, „Grillrost reinigen und ölen“), liest der
  Planer sie als Vorarbeit ohne Gerät (`fuerPlanung` in `bereinigen.js`, Kennzeichen `nurGeraet`). Sie dauert für jede Menge gleich lang und wartet wie `haltbar`. Vorgeheizt
  wird nur noch direkt vor dem Grillen. „Ablauf prüfen“ zeigt weiter, was gespeichert ist.
- **Wann:** Am Ende der Vorarbeit, höchstens 3 Stunden, bevor sie fertig sein soll (`geraetVorherMinuten`). Das ist ein Wunsch wie „Vorarbeit fertig“: Geht es so nicht auf,
  fällt er weg, und der Prüfer kennt ihn nicht. Auf den Vortag kommt das Einrichten nie von selbst, auch nicht, wenn das Rezept dafür ausgewählt ist. Von Hand geht es.
- **Handarbeit im Ofen:** Die KI legt sie manchmal hinein, wenn das Rezept mit dem Vorheizen beginnt. `geraetErstZumGaren` (`functions/shared/ablaufprofil.js`) nimmt sie heraus,
  wo es eindeutig ist: Der Kurztext nennt nur Vorbereitung (Liste `VORBEREITEN`), davor war nichts im selben Gerät, und danach gart dort noch etwas. Das gilt für neue Schätzungen,
  für gespeicherte Abläufe erst, wenn jemand sie bestätigt oder ihre Stufen ergänzt. Der Prompt ist unverändert. Alle 304 gespeicherten Teile nachgerechnet: Keiner wird
  ungültig, drei Rezepte ändern sich (Offen, Punkt 12).
- **Gespeicherte Pläne** mit einem solchen Schritt meldet die App als „nicht mehr aktuell“ (`nurGeraet` steht im Fingerabdruck der Profile). Nach „Neu berechnen“ stimmen sie;
  Auswahl für den Vortag, eigene Ereignisse und Festgelegtes bleiben. Alle anderen Pläne gelten weiter.
- **Festmenü zu zweit:** Mit Hauptgang um 19:30, 19:45, 20:00, 20:15 und 20:30 Uhr geht es auf, mit und ohne Vortag, je ohne Verstoß. Der Grill wird um 17:10 Uhr eingerichtet,
  15 Minuten lang, und heizt einmal, direkt vor dem Lachs. Vorher dauerte das 40 Minuten: Bei Hauptgang um 19:30 Uhr heizte der Grill zweimal, ab 20:00 Uhr lag das Einrichten nach dem
  ersten Gang, und um 19:45 Uhr gab es keinen Plan. Handarbeit am Tag selbst: 300 statt 325 Minuten.
- **Zufallsmenüs:** 3.180 mit „Grill einrichten“, samt Vortag, 2.291 Zügen im Kalender und 1.445 neuen Rechnungen: kein ungültiger Plan, längste Rechnung 0,4 Sekunden. 296 gehen
  neu auf, 11 nicht mehr: Bei halber Personenzahl schrumpfte das Einrichten bisher mit, das war falsch. 1.600 Menüs ohne einen solchen Schritt ergeben mit altem und neuem Code
  denselben Plan.
- **Im Browser** (Chromium mit den Maßen von iPad und Handy): Festmenü mit der alten App geplant, mit der neuen geöffnet, neu berechnet und den Grill auf den 23. gezogen. Ein
  echtes iPad oder Handy ist nicht geprüft.

### Offen (Wartestufen)

1. **Hochrechnung:** Handarbeit wächst bei mehr Portionen überall gleich, die Sauce von 5 auf 13 Minuten. ~~„Grill einrichten“ von 15 auf 40.~~ Erledigt mit „Geräte“ (23.12.2026):
   Es wächst nicht mehr mit.
2. **Lachs** (wird `ab_und_zu`, sobald sein Ablauf ergänzt ist, Paket A, PR 2)**:** Das Grillen steht im Profil auf `dauernd`, obwohl das Rezept die Sauce „währenddessen“ verlangt. Allein ist er so bei
   16 Portionen unmöglich. Mit `ab_und_zu` ginge das Festmenü allein mit Hauptgang um 20:30 und Dessert um 22:45 auf, um 19:30 auch dann nicht.
3. **Für Paket 10, PR 4:** `useMenueAblauf.js` verwirft `konflikte` und `bewiesen`, die Meldung ist immer dieselbe. Ihr Rat
   „verschiebe den ersten nach hinten“ hilft abends nicht, weil die späteren Gänge mitrücken.
4. **Platz im Kühlschrank** kennt der Planer nicht. Beim Festmenü sagt er 17-mal „kalt stellen“.
5. ~~Grill doppelt vorgeheizt, wenn das Rezept mit „Grill einrichten“ einen eigenen Schritt dafür hat.~~ Erledigt mit „Geräte“ (23.12.2026).
6. **Mischfall beim Aufwärmen:** Müsste bei Platznot ein Gericht aufgewärmt und ein anderes warm gehalten werden, sucht der Planer das nicht
   einzeln. Dann sagt er, dass er kein Urteil hat, nie etwas Falsches.
7. **Rechenzeit:** Seit „Vorarbeit fertig“ sind Absagen schnell. Langsam bleiben sehr große Menüs, bei denen es knapp wird (in Node 2 bis 3
   Sekunden), und das Festmenü zu zweit auf einem alten Handy (gebremst 3 Sekunden). Die Oberfläche bleibt bedienbar (Web Worker). Ein echtes
   Handy ist nicht gemessen.
8. **Zu lockere Stufen bei anderen Rezepten:** In der letzten Probe durften 8 bis 10 % der Abschnitte länger warten, als es dem Essen guttut, etwa
   weich gekochte Eier vor dem Abschrecken oder Käsekuchenmasse mit Eischnee. Ändern lässt sich das je Rezept erst mit PR 3. Geprüft und verworfen: das
   `wartetHoechstens` 0 aus dem alten Profil als Deckel, die acht Rezepte fallen damit auf 85 bis 91 %.
9. **Eine Arbeit streckt sich nicht:** Im Modell dauert sie genau so lange wie im Profil. Deshalb scheitert ein Gericht manchmal an ein bis zwei
   Minuten, die es in der Küche gäbe.
10. ~~Hinweise zu großen Mengen: je Gericht derselbe Satz, beim Festmenü sieben.~~ Erledigt mit dem Kalender, PR 2: ein Satz für alle, ab drei Gerichten ohne ihre Namen.
11. ~~Neue Regeln, alter Plan: Ändern sich nur die Regeln des Planers, fehlt „Neu berechnen“.~~ Erledigt mit Paket B, PR 1: Der Plan trägt einen Regelstand.
12. **Handarbeit im Ofen, Rest nach „Geräte“ (23.12.2026):**
    a) Prompt schärfen und an der echten KI messen. Das ging am 22.12.2026 nicht, der Testschlüssel war ungültig.
    b) Französisches Baguette, Süßkartoffelpüree mit Limetten-Salsa und Burger Buns sind erst bereinigt, wenn sie einmal bestätigt oder ihre Stufen ergänzt sind.
    c) Vorbereiten und Backen in einem Abschnitt („Teig vorbereiten und backen“) bleibt im Ofen, denn dort wird wirklich gebacken. Bei Reibekuchen und Frittata steht der Ofen am
    falschen Schritt. Hier hilft nur „Neu schätzen“.
13. **Kohlegrill:** Vorgeheizt wird 15 Minuten wie beim Gasgrill (`grillVorheizMinuten`), Kohle braucht länger. Meint ein Rezept mit „Grill vorbereiten“ das Durchglühen, liegt der
    Schritt jetzt zu früh.
14. **Beginn des Tages** (seit Paket B rückt der Planer den Beginn danach noch nach hinten, der Rest steht dort unter Offen)**:** Die Suche nimmt die erste gute Lösung, nicht die mit dem spätesten Beginn. Kleine Änderungen verschieben ihn deshalb: im Festmenü mit „Geräte“ je nach Auswahl
    für den Vortag zwischen 42 Minuten früher und 33 später, im Median gar nicht. Mit allen fünf Rezepten am Vortag beginnt der Tag um 14:12 statt 14:54 Uhr, obwohl er auch ab 14:55
    mit demselben Puffer aufginge.

## Paket 7: Planer rechnen

**Ziel:** Eine reine Funktion bekommt Gänge mit Uhrzeit und Ablaufprofilen und liefert einen Plan oder sagt genau,
woran es scheitert. **Grenzen:** keine Oberfläche, kein Netz, keine KI; in der App ruft sie noch niemand auf
(Pakete 10 und 11).

**Fertig, wenn**
1. drei Testmenüs ohne Verstoß aufgehen (eins mit PR 1, zwei wählt der Eigentümer vor PR 2),
2. 1.000 zufällige Menüs nie einen ungültigen Plan liefern, höchstens eine Begründung (`zufall.test.js`, PR 1),
3. die Rechnung auf dem Handy unter einer Sekunde bleibt (PR 1 gemessen; mit Puffer in PR 2 erneut messen).

### Entschieden (21.12.2026, Eigentümer: „Go mit Vorschlägen“)

| Thema | Entscheidung |
|---|---|
| Verfahren | Systematische Suche statt Losen. Losen fand in Phase 1 bei 440 frischen Menüs etwa die Hälfte der lösbaren nicht und kann nie sagen, dass es keinen Plan gibt. Eine Absage gilt nur mit Beweis; ohne Urteil bleiben darf höchstens 1 % der Zufallsmenüs. |
| Prüfer | Rechnet jeden Plan unabhängig nach, auch in der App. Findet er etwas, gibt es keinen Plan. |
| Regeln | `STANDARD_REGELN` in `src/utils/ablauf/regeln.js`, je Aufruf überschreibbar: 1 Person, 4 Herdplatten, 1 Ofen mit 2 Ebenen, Teilen bis 10 Grad Unterschied, 15 Minuten vorheizen, 10 Minuten Luft beim Wechsel, Nachtruhe 22 bis 8 Uhr, am Tisch 20 (Vorspeise) und 35 Minuten (Hauptgang). |
| Ofen | Heizart zählt mit: Umluft und Ober-/Unterhitze teilen nicht, Grill nie. Gibt das Rezept den Wechsel selbst vor („erst 160, dann 220 Grad“), kostet er keine Extrazeit. |
| Grill und Pizzaofen (22.12.2026, Eigentümer: „Ja mach das so“) | Eigene Plätze und eigenes Vorheizen, der Ofen bleibt daneben frei: Grill 2 Gerichte zugleich und 15 Minuten Vorheizen, Pizzaofen 1 Pizza und 20 Minuten. Die Zahlen sind angenommen, nicht gemessen, und je Aufruf einstellbar (`grillPlaetze`, `grillVorheizMinuten`, `pizzaofenPlaetze`, `pizzaofenVorheizMinuten`). Über Temperatur streitet dort niemand, das Profil nennt keine. Beginnt das nächste Gericht spätestens eine Vorheizzeit nach dem vorigen, ist das Gerät noch heiß. |
| Griffe | 1 Minute je Griff, eigene Zeile im Plan. Unterbricht ein Griff eine Arbeit, dauert sie entsprechend länger. Folgt etwas ohne Hände höchstens 5 Minuten nach Ofen, Herd, Grill oder Pizzaofen, ist Rausnehmen und Weglegen ein Griff. |
| Warten | „Darf höchstens warten“ ist hart, wenn es um Lebensmittelsicherheit geht, sonst bis 5 Minuten dehnbar, mit Hinweis und nur, wenn es anders nicht aufgeht. |
| Warten nach Stufen (22.12.2026) | Trägt ein Abschnitt eine Wartestufe, gilt sie statt `wartetHoechstens` und `vorab` (siehe „Paket 6: Wartestufen im Ablaufprofil“). |
| Am Tisch | 5 Minuten Handarbeit je Abwesenheit, Griffe mitgezählt (statt 3 Minuten je Handgriff). Eine neue Abwesenheit beginnt nach 5 Minuten Pause (Festlegung bei der Umsetzung, einstellbar). |
| Nachtruhe | Gilt für die Nächte vor dem Essen, nicht am Abend selbst. Auch das Einschalten des Ofens zählt. |
| Frühestens ab | Eingabe `fruehestens`; ohne Angabe darf der Plan Tage vorher beginnen. |
| Folie | Ersetzt nur das Ruhen im ausgeschalteten Ofen (`grad: null`), nicht das Garen bei wenig Grad. |
| Menge | Ab dem 1,5-Fachen der Portionen im Rezept ein Hinweis auf Bleche und Garzeit, keine Schätzung. |
| Schnitt | PR 1: Planer, Prüfer, Testmenü, bewiesene Begründungen. PR 2: zuerst Puffer, dann Auswege (jeder nachgerechnet) und zwei weitere Testmenüs. |
| Puffer (PR 2) | Nach jeder Handarbeit 30 % ihrer Dauer (`pufferAnteil`). Verträgt eine ihn nicht, bekommt sie 15 % oder nichts; ein Plan fällt dadurch nie weg. Die Grenze der Lebensmittelsicherheit rechnet den Puffer mit. |
| Vorher zubereiten (PR 2) | Steht `vorher` am Gericht, darf bis zu 24 Stunden (seit Paket 10, PR 2b: 36, mit Rohem 24) gekühlt warten, was im Profil als `vorab` steht, mit Hinweis `kalt_stellen`. Der Planer nutzt es nie von sich aus, nur als Ausweg. |
| Auswege (PR 2) | Eigener Aufruf nach der Absage. Reihenfolge: vorher zubereiten, früher anfangen, Gang später (5-Minuten-Schritte, höchstens 60, spätere Gänge rücken mit), zu zweit, Gericht tauschen. Zwei zusammen nur, wenn keiner allein reicht. Angeboten wird nur, was der Planer samt Prüfer durchgerechnet hat. |

### Eingabe und Ergebnis

`planeAblauf({ gaenge, verlinkt, fruehestens, regeln })`; Zeiten sind Minuten seit Mitternacht am Tag des Essens (Vorabend
negativ). `gaenge`: `{ id, art, beginn, tischMinuten?, gerichte: [{ id, abschnitte, portionen, portionenBasis, vorher?,
vortag? }] }`, `abschnitte` ist der geltende Teil des Ablaufprofils (Schema 2).

`verlinkt` (seit Paket 10, PR 2): Liste verlinkter Rezepte, aufgebaut wie ein Gericht. Geplant wird, was ein Abschnitt in
`rezepte` nennt, auch über ein anderes verlinktes Rezept, jedes einmal. In Zeilen, Hinweisen und Konflikten hat es
`gang: null` und seine id in `gericht`.

| Kennzeichen am Gericht oder verlinkten Rezept | Wirkung |
|---|---|
| `vorher` | Erlaubnis: Was das Profil als `vorab` kennt, darf bis zu 36 Stunden gekühlt warten; steckt rohes Ei, Hack, Geflügel oder roher Fisch darin, bis zu 24. Als Zahl (seit Paket G): Außerdem beginnt nichts vom Gericht vor dieser Minute. |
| `vortag` | Vorgabe („am Vortag kochen“): Dasselbe, und es muss vor 8 Uhr am Tag des Essens fertig sein. Handgriffe liegen damit vor der Nachtruhe am Vortag, kühlen oder gehen darf es auch über Nacht. Je Abschnitt (seit Paket G, `{ a1: 2 }`): so viele Tage vor dem Essen. Handarbeit ist dort fertig, bevor die Nacht beginnt, was allein läuft, hat dann begonnen. |

`fest` und `ereignisse` (seit Paket 10, Kalender, PR 1): `fest` legt Schritte auf eine Uhrzeit (`[{ gang, gericht, abschnitt, von }]`),
`ereignisse` sind eigene Einträge (`[{ id, minuten, personen?, von?, bis?, unterbrechbar? }]`), im Plan je eine Zeile `ereignis`. Geht es damit
nicht auf, bleibt `konflikte` leer: Ob es daran liegt, zeigt nur eine Rechnung ohne sie.

| Ergebnis | Bedeutung |
|---|---|
| `{ ok: true, zeilen, hinweise }` | Zeilen `abschnitt` (Handarbeit mit `puffer`), `griff`, `vorheizen` (mit `geraet`: `ofen`, `grill` oder `pizzaofen`). Hinweise `folie` (mit `wegen`), `warten`, `kalt_stellen`, `abdecken` (seit Paket A), `betreuung_am_tisch`, `grosse_menge`, `verlinktes_rezept`. Nur Kennungen und Minuten; Texte de/en/fr kommen mit der Anzeige. |
| `{ ok: false, bewiesen: true, konflikte }` | Es gibt keinen Plan. Bis zu drei unabhängige Gründe, je mit den kleinsten beteiligten Regeln, Gerichten, verlinkten Rezepten (`verlinkt`) und Abschnitten. Ohne Regel widersprechen sich die Zeiten im Profil selbst. |
| `{ ok: false, bewiesen: false }` | Die Suche ist an ihre Grenze gestoßen und weiß es nicht. |
| `{ ok: false, fehler }` | An der Eingabe fehlt etwas (Uhrzeit, Profil), oder Rezepte verweisen im Kreis aufeinander (`verlinkt_im_kreis`). |

`findeAuswege(eingabe, absage)` liefert `[{ schritte, eingabe }]`; `eingabe` geht so in `planeAblauf`. Bei `tauschen` ist
nur bewiesen, dass der Rest ohne das Gericht aufgeht. Was stattdessen kommt, muss neu gerechnet werden.

### Stand Paket 7

| PR | Inhalt | Stand |
|---|---|---|
| Paket 7, PR 1 | `src/utils/ablauf/` (Regeln, Modell, Suche, Begründung, Planer, Prüfer, Testmenü Wild), `src/utils/ablaufprofil/sicherheit.js` mit Vergleich in `konsistenz.test.js`, Tests | PR #3924 gemergt (6ec8e19), Deploy-Lauf 2287 erfolgreich |
| Paket 7, PR 2 | Puffer (`gibPuffer` in `planer.js`), „vorher zubereiten“ (`vorher` am Gericht), Auswege (`auswege.js`, Einstieg `findeAuswege`), zwei weitere Testmenüs | PR #3926 gemergt 22.12.2026 (Merge 0bcafde), Deploy-Lauf 2288 erfolgreich |
| Paket 7, PR 3 | Grill und Pizzaofen als eigene Geräte in Regeln, Suche, Begründung und Prüfer; Testmenüs Lachs und Pizza darauf umgestellt; Zufallsmenüs mit Grill- und Pizzagerichten; baut auf PR #3927 auf | PR #3928 gemergt 22.12.2026 (Merge e6fa7c6), Deploy-Lauf 2291 erfolgreich |

### Umsetzungsnotiz PR 1 (21.12.2026)

- **Testmenü Wild** (Maronensuppe, Rehrücken, Fächerkartoffeln, Rotkohl, Crème Brûlée): geht ohne Verstoß auf, erster
  Handgriff am Vorabend 21:34 bis 21:59, Hauptgang fertig zwischen 19:58 und 20:15, einzige Ausnahme Reh in Folie, weil
  die Kartoffeln den Ofen bei 200 Grad brauchen. Am selben Tag ab 9 Uhr geht es nicht (Marinade über Nacht).
- **Gegenrechnung außerhalb des Repos** mit einem exakten Löser (OR-Tools CP-SAT) für die endgültigen Regeln: rund
  6.000 frische Zufallsmenüs und 1.000 mit stark verstellten Regeln (bis 3 Personen, 1 bis 3 Ofenebenen, Griff 0 bis
  2 Minuten). Kein Plan und keine Absage widersprach ihm.
- **Massenlauf:** 10.000 weitere Zufallsmenüs, 2.998 Pläne, keiner ungültig, 3 Menüs ohne Urteil. Kommt die Suche nicht zum
  Ende, prüft `begruende`, ob schon ein Teil der Gerichte allein unmöglich ist.
- **Laufzeit** in Chromium mit 6-fach gebremstem Prozessor (Annahme für ein älteres Handy, kein echtes Gerät): Testmenü
  0,2 Sekunden beim ersten, 0,07 beim zweiten Mal; 150 Zufallsmenüs mit bis zu sieben Gerichten höchstens 0,1 Sekunden.
  Die zehn langsamsten aus etwa 20.000 Menüs brauchen bis 0,7 Sekunden. Dafür begrenzt `KNOTEN_MAX` die Suche.
- **Korrektur gegenüber Phase 1:** Der Prototyp verlangte auch innerhalb eines Gerichts 25 Minuten zwischen zwei
  Temperaturen. Damit scheiterten Gerichte wie Ente (160, dann 220 Grad) immer; jetzt gilt der Wechsel aus dem Rezept.
- **„dauernd“ ohne Hände** (Karamell, nicht weggehen) bindet eine Person wie Handarbeit, ein Griff darf es nicht unterbrechen.
- Viele Absagen der Zufallsmenüs sind gewollt (kleine Küche, zwei Ofentemperaturen). Ihre Quote sagt nichts über echte Abende.

### Umsetzungsnotiz PR 2 (22.12.2026)

- **Testmenü Festmenü** (vom Eigentümer gewählt; Cocktail, Suppe, Lachs vom Grill, Fächer- und Fondantkartoffeln, Feldsalat,
  Orangencreme, 12 bis 16 Portionen): allein bewiesen unmöglich. Zu zweit geht es ohne die Fondantkartoffeln oder mit dem
  Hauptgang eine Stunde später, beides ohne Verstoß.
- **Testmenü Pizza-Abend** (drei Sorten, je zwei Stück): allein nicht zugleich möglich, in Runden alle 15 Minuten ohne Verstoß.
- **Puffer, simuliert** (Handarbeit 15 % kürzer bis 45 % länger, Ofen −5 bis +15 %): Testmenü Wild kommt im Hauptgang im Mittel
  3,4 statt 17,8 Minuten zu spät, 120 Zufallsmenüs 2,5 statt 6,4. Wo keine Luft ist, hilft er nicht: Das volle Festmenü zu
  zweit mit Hauptgang 21:30 geht auf, käme aber im Mittel 20 Minuten zu spät. Ohne eine der beiden Kartoffelbeilagen sind es 3.
  „Geht auf“ heißt also nicht „entspannt“; die Anzeige sollte sagen, wie viel Puffer fehlt.
- **Suche nachgebessert:** Das Festmenü blieb zu zweit erst ohne Urteil, obwohl es einen Plan gibt. Jetzt macht die Suche mehrere
  kurze Anläufe (`sucheInAnlaeufen`), entscheidet auch bei Überlast zuerst, was am meisten Luft lässt, und schaut bei zwei
  Personen voraus, ob drei Arbeiten sich zwangsläufig überschneiden.
- **Gegenrechnung** mit dem exakten Löser nach dem Umbau: 160 frische Zufallsmenüs (zwei Drittel zu zweit), kein Widerspruch.
- **Massenlauf:** 3.600 frische Zufallsmenüs, 1.066 Pläne, keiner ungültig, 1 Menü ohne Urteil. Auswege: 323 Absagen, 316 mit
  mindestens einem Ausweg, jeder nachgerechnet.
- **Laufzeit** (Chromium, 6-fach gebremst): Testmenü Wild 0,4 Sekunden beim ersten, 0,2 beim zweiten Mal, Pizza-Abend 0,1,
  150 Zufallsmenüs höchstens 0,5.

### Umsetzungsnotiz PR 3 (22.12.2026)

- Der Lachs vom Grill und die Pizzen liefen in den Testmenüs behelfsweise ohne Gerät bzw. im Backofen mit einer Ebene.
  Jetzt stehen sie auf dem richtigen Gerät, und der Planer schreibt das Vorheizen selbst in den Plan.
- Der Prüfer zählt Plätze und Vorheizen je Gerät selbst nach; ein heißer Ofen macht den Grill nicht heiß. Eine Absage kann
  jetzt `grill` oder `pizzaofen` als Grund nennen. Einen Grund nennt sie nur für Geräte, die das Menü benutzt.
- **Auswege:** Mit dem Grill fand die kurze Suche beim Festmenü „Hauptgang eine Stunde später“ nicht mehr, obwohl es aufgeht.
  Sie macht deshalb 5 statt 3 Anläufe je Versuch und hat ein größeres Gesamtbudget (2.500 statt 1.500 Entscheidungen).
- **Gegenrechnung** mit dem exakten Löser: 140 Zufallsmenüs mit Grill oder Pizzaofen, 72 Pläne und 68 Absagen, kein Widerspruch.
- **Massenlauf:** 3.600 frische Zufallsmenüs, 1.559 Pläne, keiner ungültig, 1 Menü ohne Urteil. Die Menüs sind andere als bei
  PR 2 (neue Gerichte im Topf), die Zahl der Pläne lässt sich nicht vergleichen. Auswege: 193 Absagen, alle mit mindestens
  einem Ausweg, jeder nachgerechnet.
- **Laufzeit** vorher und nachher auf derselben Maschine (Chromium, 6-fach gebremst): volles Festmenü zu zweit mit Puffer 0,9 und
  1,2 Sekunden, Auswege 1,5 und 2,2, 150 Zufallsmenüs höchstens 0,1. Die Maschine war schneller als bei der Messung zu PR 2.

### Offen (Paket 7)

1. **Laufzeit bei sehr großen Menüs:** Das Festmenü zu zweit (39 Abschnitte) braucht im 6-fach gebremsten Browser
   1,3 Sekunden bis zum Plan und 2,0 mit Puffer, die Auswege 3,6. Für die Anzeige (Pakete 10 und 11): im Hintergrund
   (Web Worker) rechnen, erst den Plan ohne Puffer zeigen (`pufferAnteil: 0`), dann Puffer oder Auswege nachreichen. Ein echtes
   Handy ist noch nicht gemessen.
2. **Vorheizen und Plätze von Grill und Pizzaofen sind angenommen** (15 und 20 Minuten, 2 und 1 Platz). Nach dem ersten echten
   Abend anpassen. Holzkohle braucht länger als Gas; der Planer kennt nur einen Wert je Gerät.
3. **Gerichte nacheinander servieren** (Pizza in Runden) ist noch kein Ausweg, nur über eigene Gänge möglich.
4. **Testmenüs ohne bestätigten Ablauf:** Profile sind über Freigabe-Links nicht lesbar; die Zeiten beider neuen Menüs sind
   aus den Rezepten abgeleitet, die Uhrzeiten angenommen.
5. ~~Verlinkte Rezepte sind nur ein Hinweis.~~ Erledigt mit Paket 10, PR 2. Der Hinweis („muss bis … fertig sein“) bleibt für
   Rezepte ohne eigenen Ablauf.
6. **Nicht im Modell:** zweites Blech bei mehr Portionen, Warmhalten bei 60 °C, mehrere Öfen.

## Paket 10: Ablauf im Menü

**Ziel:** Menü öffnen, Uhrzeit eingeben, mit einem Knopf den Ablauf für den ganzen Abend bekommen, Getränke inklusive.

**Grenzen:** Anzeigen löst nie einen KI-Aufruf aus. Fehlende Ablaufprofile werden erst geschätzt, wenn der Nutzer es antippt.

**Fertig, wenn** der Weg vom Menü zum Ablauf höchstens drei Tipps braucht, eine Rezeptänderung den Plan als veraltet zeigt
und der Plan ohne Netz lesbar bleibt.

### Entschieden (Paket 10)

| Thema | Entscheidung |
|---|---|
| Ansicht (22.12.2026, Eigentümer: „Entwurf B“) | „Als Nächstes“, https://claude.ai/artifact/XRhfTB65sEePDiNhw3HmPD. „Kochmodus starten“ aus dem Entwurf gehört zu Paket 11 (von einem Schritt in den Kochmodus seines Rezepts geht es seit Paket C, unten), „hast du immer da“ zu Paket 8. Abhaken ist seit 23.12.2026 vorgezogen (unten). |
| Verlinkte Rezepte (22.12.2026, Eigentümer: „mit in den Plan“) | Pizzateig, Fond und Ähnliches stehen mit eigenen Schritten im Plan, einmal gerechnet, auch wenn mehrere Gerichte sie brauchen. Ihre Zeit kommt aus ihrem eigenen Profil (Entscheidung zu Schema 2 bleibt). |
| Am Vortag kochen (22.12.2026, Eigentümer: „jetzt“) | Kein späteres Vorhaben: Der Planer lernt es in PR 2, der Vorschlag zum Antippen kommt mit den Auswegen. |
| Vorgekochtes hält 36 Stunden (22.12.2026, Eigentümer: „Ja, 36 Stunden“) | Statt 24, sonst ginge am Vortag nur der Abend. Festlegung bei der Umsetzung: Mit rohem Ei (Mousse, Tiramisu), rohem Hack, Geflügel oder Fisch bleibt es bei 24. `ei` steht im Profil nur für rohes oder kaum gestocktes Ei; Hack, Geflügel und Fisch gelten als roh, bis sie auf ein heißes Gerät kommen. |
| Gäste (22.12.2026, Eigentümer: „nur die Uhrzeiten“) | Gäste und Freigabelinks sehen die Uhrzeit je Gang, nicht den Plan. `getSharedMenuByShareId` gibt das ganze Menüdokument zurück, der Plan muss dort serverseitig heraus, sobald es ihn gibt (PR 3). |
| Personen (22.12.2026, Eigentümer) | Schalter allein oder zu zweit, Vorgabe allein. |
| Bundesland (22.12.2026, Eigentümer: „an das Nutzerprofil, pflege ich nach“) | Für Feiertage bei „Einkaufen bis“. Kommt mit PR 5. |
| Kalender (22.12.2026, Eigentümer: „Go, bau beide PRs für den Kalender“) | Zweite Ansicht, „Als Nächstes“ bleibt die erste. Entwurf zum Anfassen: https://claude.ai/artifact/NUnbC4UZY1vFSdGX2Ggtou. Was jemand verschiebt, bleibt fest, auch bei „Neu berechnen“. Essenszeit und Nachtruhe darf er dabei übergehen, Lebensmittelsicherheit, Reihenfolge, Hände und Geräte nicht. Alles andere bleibt stehen und rückt nur, wo es sein muss. Eigene Ereignisse (Tisch decken) stehen mit im Plan. Gespeichert wird am Menü, Gäste sehen davon nichts. |
| Am Vortag vorbereiten (22.12.2026, Eigentümer: „Aktuell gibt es keine Möglichkeit Aufgaben auf den Vortag zu schieben“, dann „Ja sofort“) | Auswahl je Rezept: Dann liegt alles, was sich hält, auf dem Abend davor. Einzelne Schritte lassen sich im Kalender zwischen beiden Tagen verschieben; was sich nicht so lange hält, lehnt er mit Grund ab. Von sich aus kocht der Planer weiter nie am Vortag. Die Auswahl je Rezept ersetzt seit Paket G die Zahl der Tage. Festlegung bei der Umsetzung: Was am Vortag dran war, gilt am Tag selbst als fertig, bis jemand den Haken wegnimmt. |
| Abhaken (23.12.2026, Eigentümer: „In der als nächstes Ansicht soll eine Aufgabe abhakbar sein, damit ich nachvollziehen kann, was alles schon erledigt ist.“) | Vorgezogen aus Paket 11. Jeder Schritt in „Als Nächstes“ lässt sich abhaken, gespeichert am Menü neben dem Plan. Festlegung bei der Umsetzung: Ein Haken hält fest, was erledigt ist, und ändert den Plan nicht. Abhaken darf, wer planen darf; andere Mitglieder sehen die Haken, Gäste nichts. |
| Knöpfe in der Kopfleiste (28.12.2026, Eigentümer: „als ein Button mit einrichtbarem Icon zu den Header Buttons im gleichen Format/Animation wie die Header Button“, dann „Gleiches gilt für Uhrzeiten festlegen“) | Zwei Symbol-Knöpfe neben der Einkaufsliste statt der Textknöpfe unter dem Titel. Der Ablauf hat ein Icon für beide Fälle; ob es schon einen Plan gibt, sagen Tooltip und Vorlesename. „Uhrzeiten festlegen“ verschwindet wie bisher mit der ersten Uhrzeit und steht deshalb als Letzter. |
| Uhrzeiten am Menü (Festlegung Phase 1) | `menus/{id}.gangZeiten: [{ sektionName, beginn }]`, `beginn` in Minuten seit Mitternacht am Tag des Essens wie im Planer (nach Mitternacht über 1440). Nicht in `sections`: Die schreibt auch der Eigentümer eines verknüpften Events, und immer als Ganzes. Zuordnung über den Namen des Gangs, der im Menü eindeutig ist; Umsortieren behält die Uhrzeit. |
| Vorschlag aus dem Event (Auftrag) | Ankunft (`startTime`) plus 30 Minuten, dann 45 Minuten je Gang. Er erscheint nur in der Eingabe und wird erst mit „Speichern“ übernommen. Ändert sich das Event danach, bleiben die Uhrzeiten; ein Knopf übernimmt die neuen. |
| Welche Gänge | Abschnitte mit mindestens einem Rezept, ohne „Drinks“. Alte Menüs ohne Abschnitte haben einen Gang. |

### Stand Paket 10

| PR | Inhalt | Stand |
|---|---|---|
| Paket 10, PR 1 | Uhrzeit je Gang (`src/utils/ablauf/gangZeiten.js`, `src/components/GangZeiten.js`), Vorschlag aus dem Event, Firestore-Regel für `gangZeiten`; Uhrzeiten auch für Leser und Gäste | PR #3929 gemergt 22.12.2026 (Merge b89d439), Deploy-Lauf 2292 erfolgreich |
| Paket 10, PR 2 | Planer: verlinkte Rezepte mit eigenen Schritten (`verlinkt`), „am Vortag kochen“ (`vortag`), beides auch in Prüfer, Begründung und Auswegen; längere Anläufe in der gründlichen Suche. Noch ohne Oberfläche | PR #3931 gemergt 22.12.2026 (Merge d2c4fab), Deploy-Lauf 2293 erfolgreich |
| Paket 10, PR 2b | Vorgekochtes darf 36 statt 24 Stunden gekühlt warten, mit Rohem weiter 24 (`vorherMinuten`, `vorherRohMinuten`, `rohIstDrin`) | PR #3934 gemergt 22.12.2026 (Merge 803e879), Deploy-Lauf 2297 erfolgreich |
| Paket 10, PR 3 | Knopf „Ablauf planen“, Ansicht nach Entwurf B für Handy und iPad, alle Zustände, allein oder zu zweit, Plan als Momentaufnahme am Menü mit Hash über Rezepte, Portionen und Zeiten, Plan aus der Freigabe heraushalten, Zähler in `nutzungTage` (Schema Version 2) | PR #3937 gemergt 22.12.2026 (Merge bc4a894), Deploy-Lauf 2300 erfolgreich |
| Kalender, PR 1 | Planer und Prüfer kennen feste Zeiten (`fest`) und eigene Ereignisse (`ereignisse`). Einen fertigen Plan ändern, mit Grund und Ausweichzeit, wenn es nicht geht (`aendern.js`, `verschieben.js`). Noch ohne Oberfläche | PR #3945 gemergt 22.12.2026 (Merge 2ed9e8c), Deploy-Lauf 2308 erfolgreich |
| Kalender, PR 2 | Kalenderansicht zum Ziehen, eigene Ereignisse, Rückgängig, Speichern am Menü (`fest`, `ereignisse`, `wer`; `PLAN_VERSION` 3), Texte de/en/fr; ein Satz statt eines Hinweises je Gericht mit großer Menge | PR #3946 gemergt 22.12.2026 (Merge 7c67bbb), Deploy-Lauf 2309 erfolgreich |
| Vortag | Auswahl „Am Vortag vorbereiten“ je Rezept, Vortag im Kalender, „Vortag erledigt?“ am Tag des Essens; der Planer lässt stehen, was schon getan ist (`vortag.js`, Eingabefeld `getan`), `vortag` am Menü (`PLAN_VERSION` 4), Texte de/en/fr | PR #3947 gemergt 22.12.2026 (Merge f5f6248), Deploy-Lauf 2310 erfolgreich |
| Abhaken | Kästchen an jedem Schritt in „Als Nächstes“, „Erledigt“ auf der Karte, „Davor noch offen“, Fortschritt je Block; `ablaufHaken` am Menü mit Firestore-Regel, nicht im Freigabelink; Texte de/en/fr | PR #3949 gemergt 23.12.2026 (Merge 05ae19e), Deploy-Lauf 2312 erfolgreich |
| Kopfleiste | „Ablauf planen“/„Ablauf ansehen“ und „Uhrzeiten festlegen“ stehen als Symbol-Knöpfe in der Kopfleiste des Menüs, mit den einrichtbaren Icons `menueAblauf` und `menueUhrzeiten` (`MenueKopfKnopf.js`) | PR #3983 gemergt 28.12.2026 (Merge ba877d6), Deploy-Lauf 2347 erfolgreich |
| Paket 10, PR 4 | Konflikte in Klartext, jeder Ausweg zum Antippen, Vorschlag „am Vortag kochen“ | offen |
| Paket 10, PR 5 | Getränke-Schritte, „Einkaufen bis“, Bundesland im Nutzerprofil | offen |
| Paket 10, PR 6 | Nacharbeit nach dem Test des Eigentümers an Heiligabend: Paket A (Rezeptprofil, zwei PRs, siehe unten), danach Paket B (Suche des Planers: bündeln und entzerren, zwei PRs, siehe unten), Paket C (vom Plan in den Kochmodus, ein PR, siehe unten), Paket D (Plan selbst steuern, drei PRs, siehe unten), Paket E (Kalender auf Tablet und Handy, zwei PRs, siehe unten), Paket F (Mise en Place, ein PR, siehe unten), Paket G (Vorbereitung über mehrere Tage, ein PR, siehe unten), Paket H (Mise en Place nach allen Vorbereitungen, mit Liste, siehe unten), Paket I (bessere Anweisungen für alle Abläufe, zwei PRs, siehe unten) | in Arbeit |

### Umsetzungsnotiz PR 1 (22.12.2026)

- Verschiebt man einen Gang, rücken die späteren um denselben Abstand mit, die früheren nicht. Ein Gang vor dem vorigen
  ist erlaubt und bekommt einen Hinweis; liegt er mehr als zwölf Stunden davor, gilt er als nach Mitternacht.
- Gespeichert wird nur, wenn jeder Gang eine Uhrzeit hat oder keiner. Kommt später ein Gang dazu, steht dort „Uhrzeit fehlt“.
- Die Uhrzeiten erscheinen sofort, auch ohne Netz; scheitert das Speichern, kommt der alte Stand mit einer Meldung zurück.
- `MenuDetail` bekommt jetzt den laufenden Stand des Menüs statt der Kopie vom Öffnen (`src/app/useMenueAktionen.js`). Sonst wären gespeicherte
  Uhrzeiten nach „Rezept öffnen und zurück“ verschwunden; die Weinbegleitung war davon ebenso betroffen.

### Umsetzungsnotiz PR 2 (22.12.2026)

- **Verlinkte Rezepte:** Die Wartezeit („hält 90 Minuten“) gilt bis zum letzten Gericht, das sie braucht. Den Wechsel der
  Ofentemperatur und „ein Griff“ rechnet der Planer zwischen zwei Rezepten wie zwischen zwei Gerichten, weil keins von
  beiden ihn vorgibt. Ein Konflikt nennt sie nur, wenn es ohne sie aufginge, und jedes nur einmal.
- **Am Vortag kochen, Testmenü Wild:** Mit Rotkohl und Crème Brûlée am Vortag sinkt die Handarbeit am Tag des Essens von 164 auf
  113 Minuten, der erste Handgriff rückt von 15:46 auf 17:31 Uhr.
- **Pizza-Abend in Runden mit Teig, Sauce und Sirup:** geht auf, Teig am Vorabend um 19:58. Ab 9 Uhr am selben Tag nicht, als
  Grund nennt der Planer den Teig (20 Stunden im Kühlschrank) und als Ausweg den früheren Anfang. Die Zeiten der drei
  verlinkten Rezepte sind angenommen, kein bestätigter Ablauf.
- **Aufwärmen:** Geht Vorgekochtes ohne eigenen Schritt vom Herd oder aus dem Ofen auf den Tisch, trägt der Hinweis
  `kalt_stellen` das Kennzeichen `aufwaermen`. Zeit dafür plant der Planer nicht, sie steht nicht im Profil. Bei einem Kuchen,
  der kalt serviert wird, ist das Kennzeichen falsch; der Text (PR 3) muss das offenlassen.
- **Auswege:** neu `am_selben_tag` (nimmt „am Vortag kochen“ zurück, steht vorn), `vorher` auch für verlinkte Rezepte.
- **Suche nachgebessert:** Das volle Festmenü zu zweit mit Tatar, Karamell und Sirup blieb ohne Urteil, obwohl es einen Plan
  gibt. Die gründliche Suche hängt jetzt fünf längere Anläufe an. Von 40 Abwandlungen blieben vorher 20 ohne Urteil, jetzt keine.
- **Gegenrechnung ohne exakten Löser:** Rund 1.600 Zufallsmenüs einmal mit verlinkten Rezepten, einmal mit denselben Schritten
  fest im Gericht eingebaut, stets dasselbe Urteil. Zwölf absichtlich eingebaute Fehler finden die Tests alle.
- **Massenlauf:** 8.000 frische Zufallsmenüs mit verlinkten Rezepten und Vortag, 1.726 Pläne, keiner ungültig, 1 Menü ohne Urteil.
  2.404 Auswege, jeder nachgerechnet. 8.040 Menüs ohne verlinkte Rezepte: Ergebnis genau wie vor diesem PR.
- **Laufzeit** nur in Node ohne Bremse gemessen: Zufallsmenüs höchstens 0,2 Sekunden, volles Festmenü zu zweit 0,18 ohne und
  0,29 mit verlinkten Rezepten. Auf einem älteren Handy also grob das Sechsfache. Mit PR 3 im Browser nachmessen.

### Umsetzungsnotiz PR 2b (22.12.2026)

- Mit 36 Stunden gehen Vorkochen am Nachmittag des Vortags und ein vorbereitetes Dessert nach 22 Uhr; mit 24 ging beides nicht.
- Der Planer legt Schritte so spät wie möglich. Am Vortag heißt deshalb weiter: abends, wenn nichts anderes drückt. Beim
  Testmenü Wild mit Rotkohl und Crème Brûlée beginnt er um 19:32 statt 19:52 Uhr. Wer lieber nachmittags kocht, kann das dem
  Planer noch nicht sagen.
- Wo Rohes steckt, liest `rohIstDrin` (`src/utils/ablaufprofil/sicherheit.js`) aus `empfindlich`, `geraet` und `nach` des Profils.
  Fehlt dort eine Angabe der KI, gilt die längere Grenze. Beim Bestätigen fällt das nicht auf: „Ablauf prüfen“ zeigt
  `empfindlich` und `vorab` nicht. Nachsehen kann nur ein Admin, über „Diagnose“ und „Für Abnahme kopieren“.
- **Massenlauf:** 5.400 frische Zufallsmenüs mit verlinkten Rezepten und Vortag, 1.216 Pläne, keiner ungültig, 2 ohne Urteil.

### Umsetzungsnotiz PR 3 (22.12.2026)

- **Wege:** „Ablauf planen“ → (Uhrzeiten speichern) → (Abläufe schätzen) → Plan, also höchstens drei Tipps. Fehlende Abläufe
  halten den Plan an, bis man schätzen lässt oder „Ohne … planen“ tippt. Nur „schätzen“ ruft die KI auf. Ob ein früherer Fehlversuch
  eine neue Chance bekommt (Regelstand 2), entscheidet die Function; lehnt sie ab, bleibt „Ohne … planen“.
- **Speicherort:** `menus/{id}.ablauf`, Aufbau und Felder in `erstellePlan` (`src/utils/ablauf/menuePlan.js`), für das Wildmenü rund
  16 KB. Der Plan trägt Uhrzeiten, die Kurztexte der Schritte in drei Sprachen und die Art der Geräte, aber keine Rezepttitel: Die
  nimmt die Ansicht aus den Rezepten, die der Betrachter lesen darf. Ohne Netz ist er lesbar, weil er am Menü hängt.
- **Veraltet:** `inputHash` über Gänge, Uhrzeiten, Portionen und den Inhalt aller Gerichte samt verlinkter Rezepte, beim Öffnen des
  Menüs ohne weitere Abfrage geprüft. `profilHash` erkennt neu geschätzte oder bestätigte Abläufe, erst beim Öffnen der Ansicht und
  nur für Leute, die planen dürfen (liest ein Dokument je Rezept). Kann jemand ein Rezept des Menüs nicht lesen, sagt die App nichts,
  statt fälschlich „veraltet“ zu melden. Das Datum des Menüs gehört nicht in den Hash, der Plan rechnet nur mit Uhrzeiten.
- **Ab jetzt:** Läge der erste Handgriff in der Vergangenheit, rechnet `planeAbend` ab jetzt. Geht das nicht auf, zeigt die Ansicht den
  Plan mit dem Satz, wann es hätte losgehen müssen.
- **Portionen verlinkter Rezepte:** Eine nackte Zahl, „Teil“, „Portion“ oder „Stück“ vor dem Verweis zählt Portionen (wie in der
  Einkaufsliste). „200 ml“ sagt nichts darüber, dann gilt das ganze Rezept, im Verhältnis der Portionen am Menü.
- **Ansicht:** Auf dem Handy ist nur der Block mit dem nächsten Schritt offen; ab 769 px stehen alle Schritte in zwei, ab 1100 px in bis
  zu vier Spalten. Ein neuer Block beginnt nach jedem Servieren und nach einer Stunde ohne Handgriff.
- **Wer was sieht:** planen, wer die Uhrzeiten ändern darf (Autor ab `edit`, Admins); ansehen alle Mitglieder, die das Menü lesen.
  Gäste und Freigabelinks sehen nur die Uhrzeiten, `getSharedMenuByShareId` lässt das Feld weg.
- **Konflikt:** Vorerst ein allgemeiner Satz. Grund und Auswege kommen mit PR 4.
- **Zähler:** `ablaeufe.gerechnet`, Schema Version 2. Der Plan führt in `rechenTage` Buch, wie oft an welchem Tag gerechnet wurde. Gezählt
  wird jede gelungene Rechnung, auch das Umschalten auf „Zu zweit“; ein gelöschtes Menü nimmt seine Zahl mit.
- **Laufzeit:** Der Planer rechnet neben der Oberfläche (Web Worker, `src/utils/ablauf/rechner.js`), sonst in der Seite. Im fertigen Build in
  Chromium: Wildmenü 0,06 Sekunden, bei 6-fach gebremster CPU höchstens 0,3 (volles Festmenü mit verlinkten Rezepten 0,4). Die
  Bremse wirkt nicht auf Worker, gemessen ist derselbe Code in der Seite. Ein echtes Handy ist noch nicht gemessen.
- **Ehrlich bei Schätzungen:** Über dem Plan steht, wie viele Rezepte nur geschätzt sind, darunter welche.

### Umsetzungsnotiz Kalender, PR 1 (22.12.2026)

- **Drei Wege zum Plan:** `planeAblauf` plant den Abend um `fest` und `ereignisse` herum. `verschiebe` ändert einen fertigen Plan so wenig
  wie möglich. `planeMitFestem` plant neu und behält, was von Hand feststeht; wofür kein Platz mehr ist, nennt es in `geloest`. Alle drei
  enden in `schreibePlan` und damit beim Prüfer.
- **Wie wenig rückt:** Die anderen Schritte dürfen erst gar nicht rücken, dann 10, 30, 90 und höchstens 240 Minuten. Die kleinste Weite, mit der es
  aufgeht, gilt, und danach kehrt an seinen alten Platz zurück, was kann. Nur was zum verschobenen Gericht gehört, darf so weit mit wie der Schritt selbst.
- **Nacht und Essenszeit** übergeht nur, wer etwas selbst dorthin legt, samt seinen Griffen und dem Vorheizen. Uhrzeiten, die der Planer
  vorschlägt, liegen nie dort, und zum Aufwärmen schickt er auch dann niemanden aus dem Bett.
- **Geht es nicht,** nennt `verschiebe` einen Grund (`wartet`, `servieren`, `fest`, `tisch`, `nacht`, `jetzt`, `haende`, `geraet`, `sonst`) und die
  nächste Uhrzeit davor und danach, jede mit fertigem Plan. `spielraum` sagt schon vorher, wie weit sich ein Schritt ziehen lässt. Hände und
  Geräte zählt es nicht mit.
- **Eigene Ereignisse** binden niemanden, eine Person oder zwei und dürfen auf Wunsch kurz unterbrochen werden. Ohne feste Uhrzeit liegen sie so spät
  wie möglich vor `bis`, aber lieber etwas früher, als dass dafür viel anderes rückt.
- **`jetzt`:** Was schon begonnen hat, bleibt stehen, und nichts rückt in die Vergangenheit.
- **Gemessen am Festmenü zu zweit** (in Node): Von 335 Verschiebungen gehen 95 % auf, meist in 0,3 Sekunden, höchstens in 1,7; in der Mitte
  rücken zwei andere Schritte mit. Eine Absage samt Grund und Ausweichzeit braucht meist 0,3 Sekunden, höchstens 1,3.
- **Massenlauf:** 4.768 Zufallsmenüs mit 7.256 Verschiebungen und 1.490 gesuchten Lücken: kein ungültiger Plan, nichts Vergangenes bewegt. Ohne `fest` und
  `ereignisse` rechnet der Planer genau wie vorher (180 Menüs und das Festmenü, Zeile für Zeile gleich).

### Umsetzungsnotiz Kalender, PR 2 (22.12.2026)

- **Zweite Ansicht:** Oben im Ablauf schaltet man zwischen „Als Nächstes“ und „Kalender“ um. Eine Spalte je Person und eine für alles, was allein
  läuft. Ziehen mit der Maus sofort, mit dem Finger nach kurzem Halten, damit Wischen weiter scrollt. Beim Ziehen zeigt der Kalender, wie weit es geht und warum
  nicht weiter. Antippen öffnet ein Fenster mit Uhrzeitfeld; damit geht alles auch ohne Ziehen und mit der Tastatur.
- **Eigene Ereignisse:** Vorschläge (Tisch decken, Getränke kalt stellen, …) oder eigener Name; feste Uhrzeit oder „Lücke suchen“ bis zu einer Uhrzeit. Findet eines beim
  neuen Berechnen keinen Platz, bleibt es unter „Nicht eingeplant“ stehen.
- **Neu berechnen** behält feste Uhrzeiten, Ereignisse und wer was macht. Was nicht mehr passt, nennt die Ansicht mit der alten Uhrzeit. „Meine Uhrzeiten lösen
  und neu berechnen“ fängt ohne sie an.
- **Speicherort:** `menus/{id}.ablauf` mit `fest`, `ereignisse`, `wer` (Person 1 oder 2) und `geloest`; `PLAN_VERSION` ist 3. Ältere Pläne (Version 1 und 2) zeigt und
  verschiebt der Kalender ebenso: Am Festmenü mit einem Plan aus Version 2 gingen 39 von 43 Schritten zehn Minuten früher, 4 lehnte er ab. Jede Änderung schreibt
  `aenderePlan` (`menuePlan.js`) sofort ans Menü. Als Rechnung im Zähler `nutzungTage` zählt sie nicht.
- **Rückgängig** läuft über einen eigenen Verlauf (30 Schritte), nicht über `useUndoableDelete`: Dort wirkte ein Löschen erst nach sechs Sekunden, und bis dahin
  rechnete der Planer noch mit dem gelöschten Ereignis.
- **Zwei Geräte, schnelle Finger:** Kommt während einer Rechnung ein neuerer Plan an, etwa vom Handy der anderen Person, speichert der Kalender nicht darüber,
  sondern sagt es. Wer gleich nach dem Loslassen schließt, hat trotzdem verschoben, und „Zu zweit“ gleich danach nimmt die neue Uhrzeit mit. Eine Uhrzeit nach
  Mitternacht (Taxi um 0:30 Uhr) liegt am Tag nach dem Essen.
- **Fehler aus PR 1 behoben:** Fiel der Griff eines anderen Gerichts in den Puffer eines Schritts, zählte seine Minute beim Ändern doppelt, und dahinter rückte alles ein
  wenig. Von 1.512 Plänen, an denen sich nichts ändern sollte, blieben 821 genau gleich, jetzt 1.245 von 1.334; die übrigen verlieren meist nur
  Puffer, 29 rücken, zusammen um 4 Minuten statt um 1.685.
- **Massenlauf:** 2.387 Zufallsmenüs mit Verschiebungen und Ereignissen: kein ungültiger Plan.
- **Rechenzeit im Browser** (Chromium, Wildmenü): 0,1 bis 0,4 Sekunden vom Loslassen oder „Übernehmen“ bis zur Meldung, bei 6-fach gebremster CPU 1,0 bis 1,6. Beim Ziehen bleibt das Bild auch
  gebremst flüssig (in der Mitte 17 ms je Bild), bis auf zwei Aussetzer unter 0,1 Sekunden beim Anheben (fertiger Build). Festmenü zu zweit im fertigen
  Build: 0,2 bis 0,6 Sekunden je Verschiebung, „Tisch decken“ mit gesuchter Lücke 1,5. Ein echtes iPad oder Handy ist nicht gemessen.

### Umsetzungsnotiz Vortag (22.12.2026)

Auswahl, Texte und das Feld `vortag` am Plan hat Paket G ersetzt. Was über „schon getan“ und den Kalender hier steht, gilt weiter, seitdem für jeden Tag davor.

- **Auswahl:** „Am Vortag vorbereiten“ zeigt je Rezept, welche Handarbeit dann am Vortag liegt und wie lange sie dauert, dazu was erst am Tag selbst geht. Der
  Knopf steht auf dem iPad rechts oben, auf dem Handy unter „Allein | Zu zweit“. Geht der Abend ohne Vortag nicht auf, steht er auch bei der Meldung.
- **Im Kalender** steht der Vortag über dem Tag des Essens, die Nacht dazwischen ist zusammengeklappt (`baueSkala`, `kalender.js`). Dort darf jeder Schritt auf den Vortag,
  dessen Ergebnis bis zum Essen hält, auch ohne Auswahl. Ab 22 Uhr am Vorabend zeigt der Kalender den Vortag nur noch, wenn dort etwas lag.
  Das Datum des Vortags bleibt beim Scrollen stehen, sonst sähe der 23. aus wie der 24.
- **`vortag.js`** entscheidet allein, was auf den Vortag darf (`vorher`, `vortag` am Gericht) und was dort schon getan ist (`getan`). Von Hand auf den Tag des Essens Gelegtes
  gilt vor der Auswahl.
- **Schon getan:** Was am Vortag begonnen hat, bleibt bei jeder neuen Rechnung stehen, wo es war, und bindet weder Hände noch Geräte. Läuft es noch, bindet es beides bis zum
  Ende, und ein Ofen, der schon heizt oder heiß ist, muss nicht noch einmal vorheizen (`heizt`). Wie lange sein Ergebnis warten darf, gilt weiter. „Ab jetzt neu berechnen“ am
  Vorabend heißt dagegen: Es ist noch nichts getan.
- **Reicht der Vorabend nicht,** gibt es keinen Plan, sondern den Hinweis, dass es an der Auswahl liegt (`fehler: 'vortag'`). Der bisherige Plan bleibt stehen.
- **„Vortag erledigt?“** am Tag des Essens: Was angehakt bleibt, gilt als fertig. Wo der Haken fehlt, kommt das ganze Rezept auf den Tag selbst.
- **Festmenü zu zweit:** Mit Suppe, Lachs, Feldsalat, Crème und Karamell am Vortag liegen dort 210 Minuten Handarbeit (19:12 bis 21:57 Uhr), am Tag selbst 338 statt 553
  Minuten, los geht es um 14:39 statt 12:19 Uhr. Wählt man erst um 20:30 Uhr aus, reicht der Abend nicht mehr für alles. Allein geht das Menü auch so nicht auf.
- **Massenlauf:** 1.800 Zufallsmenüs mit Auswahl, Verschieben über die Nacht und neuer Rechnung am Vorabend oder am Tag selbst (818 Pläne): kein Verstoß, längste Rechnung
  0,7 Sekunden. Läuft am Vorabend alles nach Plan, gehen alle 3.752 geprüften neuen Rechnungen auf, auch mitten in einem Schritt, und ebenso jede Änderung im Kalender. Beim
  ersten Versuch waren es 440 weniger: Reserve, laufender Ofen und Handgriffe in einer laufenden Arbeit fehlten in der Rechnung.
- **Eigene Ereignisse ohne Uhrzeit** bleiben an dem Tag, an dem sie fertig sein sollen, und kommen bei jeder neuen Rechnung so spät dran, wie es geht. Vorher sprang
  „Tisch decken“ im Festmenü bei „Neu berechnen“ von 17:50 auf 12:48 Uhr und mit Vortag sogar auf den Vorabend. 1.600 Zufallsmenüs mit ein bis drei Ereignissen (787 Pläne,
  je einmal unterwegs neu gerechnet): kein Verstoß, keins am Vorabend.
- **Rechenzeit im Browser** (Chromium, Festmenü zu zweit): „Übernehmen“ im Fenster oder Loslassen bis zur Meldung 0,1 bis 0,8 Sekunden. Ein echtes iPad oder Handy ist nicht gemessen.

### Umsetzungsnotiz Abhaken (23.12.2026)

- **Liste:** Antippen lässt sich die ganze Zeile. Erledigtes ist durchgestrichen, jeder Block sagt „8 von 18 erledigt“. Die Zeile bleibt dabei unter dem Finger, auch wenn die Karte
  darüber länger oder kürzer wird, und ein Block klappt beim Abhaken nicht zu.
- **Karte:** „Erledigt“ hakt ab, was dort steht, mit „Rückgängig“ für sechs Sekunden. Darunter steht, was davor liegen geblieben ist: die jüngsten drei Schritte, der Rest als Zahl.
  Gemahnt wird erst ab dem frühesten Haken; wer nie abhakt, sieht davon nichts. Ein zweiter Tipp innerhalb einer halben Sekunde zählt nicht, er galt noch dem Schritt davor.
- **Die Uhr gilt weiter:** Die Karte zeigt, was nach der Uhr dran ist, nicht den ersten Schritt ohne Haken. Sonst verdeckte ein vergessener Haken, was gleich vom Grill muss. Ein
  Handgriff wie „Aus dem Ofen nehmen“ bleibt jetzt fünf Minuten lang dran; vorher sprang die Karte in der Minute, in der er fällig war, schon zum nächsten Schritt.
- **Welcher Topf:** „Vom Herd nehmen“ und „Aus dem Ofen nehmen“ nennen jetzt auch den Schritt („Suppe weich kochen“). Im Festmenü kommt „Vom Herd nehmen“ am Vorabend dreimal vor, zweimal davon beim Lachs.
- **Speicherort:** `menus/{id}.ablaufHaken`, je Schritt `{ am, fuer }` unter seiner Kennung (`haken.js`, `baueSchritte`). Die Kennung besteht aus Rezept, Abschnitt, Art und Kurztext, ohne
  Uhrzeit: So bleibt ein Haken bei „Neu berechnen“ und beim Verschieben im Kalender. Bekommt das Menü ein neues Datum (`fuer`), ist wieder alles offen. Ändert eine neue Schätzung
  den Kurztext, fehlt der Haken. Jeder Tipp schreibt nur seinen eigenen Eintrag, deshalb überschreiben sich zwei Geräte nicht.
- **Kein Einfluss auf den Plan:** Was der Planer für getan hält, entscheidet weiter allein `vortag.js`. Am Tag des Essens sagt der Hinweis zum Vortag jetzt, wie viele Schritte dort ohne Haken
  sind. Ist der Plan nicht mehr aktuell, steht vor „Neu berechnen“, dass heute Abgehaktes noch einmal eingeplant wird. „Ab jetzt neu berechnen“ verschwindet mit dem ersten Haken des Tages.
- **Weniger Lesezugriffe:** Jeder Haken bringt der Ansicht ein neues Menü. Damit sie dabei nicht jedes Mal die Abläufe aller Rezepte liest, vergleicht `MenuDetail` Portionen und Plan nach Inhalt.
  Beim Öffnen liest sie seit dem 28.12.2026 genau einmal. Vorher las sie ein zweites Mal, wenn der Kalender schneller war als der Vergleich des Menüs
  (`useMenueAblauf.js`); so schwankte auch ein Test.
- **Geprüft** mit dem Festmenü zu zweit (58 Schritte, fünf Rezepte am Vortag) in Chromium mit den Maßen von iPad und Handy: Liste, Karte, Doppeltipp, Rückgängig, Neuladen, ohne Netz, zwei
  Geräte zugleich (zehn Haken auf einmal, keiner verloren), neu berechnen am Vorabend und am Tag, verschieben im Kalender, eigenes Ereignis, Ansicht ohne Recht zum Planen. Ein echtes
  iPad oder Handy ist nicht geprüft.

### Umsetzungsnotiz Kopfleiste (28.12.2026)

- **Gleiche Gestalt:** `MenueKopfKnopf.js` trägt die Klasse des Einkaufslisten-Knopfs (`App.css`). Maße, Dunkelmodus und Drück-Animation gibt es damit nur einmal.
- **Icons:** Standard ist eine Liste mit Uhr (`ablauf`) und eine Uhr (`clock`), jeweils mit Dunkelvariante. In der Verwaltung stehen beide unter „Menü & Tagesmenü“; wer die Gruppen dort schon einmal
  geändert hat, findet sie unter „Sonstiges“ (`reconcileButtonIconGroups`).
- **„Der Ablauf passt nicht mehr zum Menü.“** bleibt als Satz unter dem Kopf des Menüs stehen.
- **Freigabe-Link von Anfang an** (Eigentümer, 28.12.2026: „Erstelle den Teilen Link immer direkt bei Anlage eines Menüs“): `addMenu` schreibt die `shareId` gleich mit, immer eine frische. Rechts steht damit bei neuen Menüs
  das Symbol statt des Knopfs „Teilen“. Was das für die Sichtbarkeit heißt, steht in `docs/architecture/security.md` (Freigabe-Links). Bestehende Menüs ohne Link behalten „Teilen“, ein Tipp darauf legt ihn an.
- **Platz auf dem Handy:** Abstände und Umbruch wie in der Rezeptansicht, sonst ragte „Teilen“ aus der Karte. Die volle Kopfleiste eines neuen Menüs (sechs Symbole) passt ab 375 px in eine Zeile, gemessen an einem in der App
  angelegten Menü. Nur auf schmaleren Handys und bei älteren privaten Menüs ohne Link und ohne Uhrzeiten rückt das Teilen in eine zweite Zeile.
- **Geprüft:** `MenueAblauf.test.js`, `GangZeiten.test.js`, `defaultButtonIcons.test.js`, `menuFirestore.test.js`; Bilder auf Handy und Rechner, hell und dunkel, neu `menue-ablauf-knopf` und `menue-uhrzeiten-knopf`.

### Offen (Paket 10)

1. **`startTime` am Event ist oft nicht gemeint:** Neue Events bekommen als Vorgabe die aktuelle volle Stunde. Wer sie nicht
   ändert, bekommt einen unsinnigen Vorschlag. Die Eingabe nennt deshalb die Ankunft, auf der er beruht.
2. **Auswege in der Vergangenheit** („früher anfangen ab 15:46“, obwohl es 17:00 Uhr ist) filtert `findeAuswege` nicht; das muss
   die Ansicht tun (PR 4).
3. **Ablaufprofile der Wildmenü-Gerichte** vor dem ersten echten Abend bestätigen (Rest aus Paket 6), sonst rechnet der Plan mit
   Schätzungen. Die Ansicht sagt das.
4. ~~24 Stunden sind für „am Vortag kochen“ knapp.~~ Entschieden: 36 Stunden, mit Rohem 24 (PR 2b).
5. **Dasselbe Rezept als Gericht und verlinkt** (die Sauce steht auch einzeln im Menü) rechnet der Planer zweimal.
6. ~~Portionen verlinkter Rezepte gibt der Aufrufer vor.~~ Erledigt mit PR 3 (`verlinkteRezepte`).
7. **Auswege beim vollen Festmenü mit verlinkten Rezepten:** Die kurze Suche findet keinen, obwohl „zu zweit und Hauptgang eine
   Stunde später“ aufgeht. Mit PR 4 das Budget in `auswege.js` erhöhen und messen.
8. ~~Nicht jedes Rezept lohnt den Vortag.~~ Erledigt mit Paket G: Der Planer nimmt nur, was dem Tag des Essens Handarbeit abnimmt.
9. **Gäste sehen den Plan nur in der App nicht:** Firestore-Regeln geben ganze Dokumente frei. Wer mit Rolle ein öffentliches Menü direkt
   aus der Datenbank liest, bekommt auch `ablauf` (Uhrzeiten und Kurztexte der Schritte, keine Rezepttitel). Die App zeigt es Gästen nicht.
10. **Art des Gangs aus dem Namen:** Wie lange alle am Tisch sitzen, richtet sich nach Wörtern wie „Vorspeise“ oder „Hauptgang“. Bei
    eigenen Namen gilt die kürzere Zeit.
11. **Puffer bei rohem Ei:** Der Prüfer zählt den Puffer dort strenger als der Planer. In 4 von 1.152 Zufallsplänen verwirft er deshalb die Fassung mit
    Puffer, und der Plan kommt ohne. Er stimmt, ist aber enger als nötig. Das war schon vor dem Kalender so. Beim Verschieben lehnt er deshalb selten
    etwas ab, das ginge (8-mal bei 2.387 Zufallsmenüs).
12. **Altes Gerät, neuer Plan:** Läuft auf einem zweiten Gerät noch die App von vor dem Kalender, zeigt sie einen Plan in Version 3 nicht. Rechnet dort
    jemand neu, sind feste Uhrzeiten und Ereignisse weg. App neu öffnen hilft. Ebenso überschreibt ein Gerät ohne Netz, was inzwischen woanders gespeichert
    wurde: Es gilt, was zuletzt ankommt. Dasselbe gilt für Version 4 (Vortag), 5 (Regelstand), 6 (Rezeptschritte), 7 (eigene Dauern), 8 (Aufgaben „vor“ und „nach“),
    9 (Mise en Place) und 10 (Tage für die Vorbereitung).
13. **Frühstück und Brunch:** Beginnt der erste Gang vor 10 Uhr, liegt schon ohne Auswahl Arbeit am Abend davor, soweit sie die 12 Stunden im Kühlschrank einhält. Das war
    schon vor der Auswahl so. Ob dort „nie von sich aus am Vortag“ strenger gelten soll, ist offen.
14. ~~Nur ein Vortag.~~ Erledigt mit Paket G: bis zu drei Tage davor. Länger als 48 Stunden wartet weiter nichts (Offen, Paket G, Punkt 2).
15. **Rezept für Rezept:** Am Tag des Essens lässt sich nur ein ganzes Rezept als „nicht geschafft“ melden, kein einzelner Schritt.
16. **Heiß am Vorabend und heiß am Tag selbst:** Ist etwas Heißes am Vorabend eben fertig und wird es sowohl gleich als auch am nächsten Tag heiß gebraucht (ein verlinktes
    Rezept in zwei Gerichten), meldet eine neue Rechnung kurz vor 22 Uhr selten zu Unrecht, der Vorabend reiche nicht (1-mal bei rund 35.000 Rechnungen). Der bisherige Plan
    bleibt stehen. Grund: Aufwärmen gilt je Schritt, nicht je Gericht, das ihn braucht.
17. **Zwei Geräte im selben Augenblick:** Ändern zwei Geräte denselben Plan innerhalb von rund 0,2 Sekunden, geht eine der Änderungen verloren, und jedes Gerät zeigt seinen
    eigenen Stand, bis eins den Ablauf neu öffnet. Das ist so, seit es den Kalender gibt (#3946).
18. **Rest ab jetzt planen:** Am Tag des Essens plant „Neu berechnen“ alles noch einmal ein, auch was abgehakt ist (Festmenü um 16 Uhr: alle 7 heute abgehakten Schritte). Abgehaktes müsste als
    getan gelten wie der Vortag (`getan`). Bis dahin am Tag selbst lieber im Kalender verschieben.
19. **Abhaken für Mitkochende:** Wer mit eigenem Konto mitkocht, sieht die Haken, kann aber nicht tippen. Auf dem Konto des Autors geht es auf beliebig vielen Geräten zugleich.
20. **Haken im Kalender:** Der Kalender zeigt sie nicht. Alle auf einmal entfernen geht auch nicht, nur einzeln oder über ein neues Datum am Menü.
21. ~~Zwei Schritte gleichzeitig: Zu zweit zeigt die Karte nur den zuletzt begonnenen.~~ Erledigt mit Paket B, PR 2: ein Schritt je Person.

## Nach Heiligabend, Paket A: Rezeptprofil (gehört zu Paket 10, PR 6)

**Ziel:** Jede Arbeit mit den Händen steht im Ablauf, und was nebenbei köchelt, bindet niemanden. Bündeln und entzerren kann der Planer nur, was im Profil
richtig steht.

**Anlass:** Am 24.12.2026 fehlte „Parmesan reiben“. Schritt 3 der Rote Bete-Schaumsuppe heizt vor, reibt, verteilt und backt; im Profil stand nur
„Parmesanchips backen“, ohne Hände.

**Grenzen:** Die Minuten vorhandener Abschnitte bleiben. Wird einer geteilt, sieht der Eigentümer die Aufteilung. Rohes wartet nie länger als vorher. An der Suche
des Planers ändert sich nichts, das ist Paket B. Nach dem Deploy von PR 2 zuerst nur die sieben Rezepte vom 24.12., alle anderen erst auf sein Wort.

**Fertig, wenn**
1. „Parmesan reiben“ als eigene Handarbeit vor dem Backen steht,
2. Karamell und Orangensirup niemanden mehr dauernd binden,
3. die neue Prüfung im Bestand keine fehlende Arbeit mehr findet, außer begründeten Ausnahmen,
4. angerichteter Salat ohne Dressing 90 Minuten stehen darf und mit Dressing so lange wie bisher,
5. 1.000 zufällige Menüs weiter nie einen ungültigen Plan liefern.

### Entschieden (Paket A, 25.12.2026, Eigentümer: „Go“ zu den Empfehlungen aus Phase 1)

| Thema | Entscheidung |
|---|---|
| Handgriff | Höchstens eine Minute an etwas, das schon fertig ist (Blech einschieben, Deckel auflegen), bekommt keinen eigenen Abschnitt. Schneiden, Reiben, Kneten, Formen und Füllen sind nie ein Handgriff. |
| Prüfung `arbeit_fehlt` (PR 2, im Code `arbeitFehlt`) | Meldet nur und löst höchstens einen zweiten Versuch aus, verwirft nie ein Profil. Grund: Von 50 Rezepten, die sie im Bestand wegen eines Schritts meldet, sind 40 zu Recht gemeldet und 10 zu Unrecht. |
| Stufe `bereit` | 90 Minuten, abgedeckt bei Raumtemperatur, die Reserve mitgezählt, nie überzogen. Keine Vorarbeit, nicht am Vortag. Ein Küchenwert, keine amtliche Grenze. `SCHEMA_VERSION` steigt nicht, bestätigte Abläufe gelten weiter. Ältere App-Versionen kennen die Stufe nicht und rechnen mit `wartetHoechstens`, das dafür auf 90 steht. |
| Schneiden | Ein Feld der KI, dem der Code widerspricht, wenn der Kurztext nur andere Arbeit nennt. An 353 Abschnitten mit Händen gemessen, davon 66 Schneiden: 64 erkannt, 1 zu Unrecht. Eine Wortliste allein: 47 erkannt, 12 zu Unrecht. |
| Betreuung (PR 2) | Köcheln, Einkochen und Reduzieren sind `ab_und_zu`. `dauernd` ist nur, was man nicht aus den Augen lassen darf; im Ofen nie, außer beim Überbacken und beim Schichtkuchen. |
| Nachtragen (PR 2) | „Stufen ergänzen“ trägt auch fehlende Arbeit, Betreuung und Schneiden nach und heißt deshalb „Ablauf ergänzen“. Neue Abschnitte kommen direkt in bestätigte Abläufe und stehen dort als „neu, geschätzt“, bis wieder jemand bestätigt. Ergänzung und neue Schätzungen laufen über `gemini-3.8-flash` (bisher `gemini-3.5-flash-lite`). |
| Kosten | Rund 1,50 $ für alle 267 Rezepte bis 31.12.2026, ab Januar rund 3 $. |

**Nachgerechnet in Phase 1** (BigQuery-Export vom 22.12.2026, Probeläufe ohne Speichern): In rund 50 der 267 Rezepte fehlt Handarbeit. An 105 Proberezepten blieb nach dem
Nachtragen keine Meldung offen, sieben Handgriffe sind begründete Ausnahmen, kein Rezept verlor Minuten. Alle 267 gespeicherten Abläufe bleiben gültig. 240 Zufallsmenüs aus diesen
Rezepten mit dem Planer von vor Paket A: kein ungültiger Plan, und mit den neuen Abläufen gehen 213 auf statt 124. Das meiste davon bringen schon die Wartestufen allein (203).

### Stand Paket A

| PR | Inhalt | Stand |
|---|---|---|
| Paket A, PR 1 | Planer, Prüfer und Texte kennen die Stufe `bereit` und das Kennzeichen `schneiden`; Hinweis „abgedeckt stehen lassen“ | PR #3950 gemergt 25.12.2026 (Merge 216af2f), Deploy-Lauf 2313 erfolgreich |
| Paket A, PR 2 | Prompt, Prüfung `arbeitFehlt`, Betreuung, „Ablauf ergänzen“ in der Diagnose, zweiter Versuch der KI, stärkeres Modell; Texte de/en/fr | PR #3951 gemergt 25.12.2026 (Merge 217dd3f), Deploy-Lauf 2314 erfolgreich |
| Paket A, sieben Rezepte | Nach dem Deploy von PR 2 „Ablauf ergänzen“ an den Rezepten vom 24.12., der Eigentümer liest sie gegen | offen |
| Paket A, Bestand | Alle 267 Abläufe ergänzen | abgelöst durch Paket I (29.12.2026): neu schätzen statt ergänzen, außer bei bestätigten |

### Umsetzungsnotiz Paket A, PR 1 (25.12.2026)

- **In der App ändert sich noch nichts:** Bis PR 2 vergibt die KI weder `bereit` noch `schneiden`. Derselbe Plan mit altem und neuem Code, Zeile für Zeile, bei 2.800
  Rechnungen: 1.000 Zufallsmenüs, je ohne und mit Wartestufen, und 800 Menüs aus echten Rezepten.
- **Wo was steht:** Die 90 Minuten in `regeln.js` (`stufenMinuten`), die Frist in `modell.js`, die Nachrechnung in `pruefer.js`. Ob ein Abschnitt `bereit` sein darf, entscheidet
  `darfBereitStehen` (`functions/shared/ablaufprofil.js`): nichts Erhitztes, das nicht wieder im Kühlschrank war, und nichts Empfindliches, auch nicht aus einem früheren Abschnitt.
- **Rohes:** Steckt rohes Fleisch oder roher Fisch darin, auch aus einem verlinkten Rezept, wartet es im Planer höchstens 20 Minuten, ohne Toleranz. Rohes Ei wartet wie bisher gar nicht.
- **Hinweis** `abdecken` ab 20 Minuten Warten („Danach 30 Min. abgedeckt stehen lassen.“). Fehlt er, verwirft der Prüfer den Plan.
- **Schneiden** ändert noch keinen Plan. „Ablauf prüfen“ zeigt es als „Schneidearbeit“ statt „Mit den Händen“, die Diagnose hinter der Stufe. Im Fingerabdruck der Profile steht es
  nicht: Solange der Planer es nicht benutzt, soll seinetwegen kein gespeicherter Plan als veraltet gelten.
- **Zufallsmenüs:** 1.000 mit `bereit` an jeder fünften Handarbeit, dazu Verschieben im Kalender: kein ungültiger Plan. In 183 Plänen steht „abdecken“.

### Umsetzungsnotiz Paket A, PR 2 (25.12.2026)

- **Was sich nach dem Deploy ändert:** Neue und geänderte Rezepte werden nach den neuen Regeln geschätzt. Vorhandene Abläufe bleiben, wie sie sind, bis ein Admin in der Diagnose
  „Ablauf ergänzen“ tippt. Die Function heißt weiter `ergaenzeAblaufStufen`, weil ältere App-Versionen im Cache sie so aufrufen.
- **Wie das Ergänzen arbeitet:** Zuerst sucht der Code (`offeneFragen`): Welcher Schritt, welche Zutat nennt Handarbeit ohne Abschnitt? Welcher Abschnitt mit Händen hat einen Schritt, der
  eine Zeit ab 5 Minuten nennt? Die KI beantwortet jede Frage einzeln und nennt neue Arbeit. Ohne diese Fragen übersah sie mehr. Einsetzen und prüfen tut der Code.
- **Was bleibt:** jeder vorhandene Abschnitt, seine Minuten, seine Wartestufe und die Bestätigung. Ausnahmen: Wird ein Abschnitt geteilt, verteilen sich seine Minuten auf beide Teile
  (`geteiltAus`), und er bekommt einen passenden Namen; Salat ohne Dressing geht von `kurz` auf `bereit`. Back- und Kochzeiten und Zeiten aus dem Rezept werden nie kürzer, und
  mindestens 2 Minuten bleiben immer übrig (`mindestMinuten`). Wer eine Stufe selbst ersetzen will, braucht „Neu schätzen“.
- **Noch einmal tippen** nimmt nichts zurück, auch kein `schneiden`, findet aber manchmal noch etwas: im Probelauf bei 6 von 19 Rezepten, etwa „Chili hacken“ (Tomatenmarmelade) oder aus
  „Bete schneiden und anbraten“, 5 Minuten, „schneiden“ 3 und „andünsten“ 2 (Rote Bete-Schaumsuppe). Beim ersten Mal sieht die KI vor allem nach dem, was die Prüfung meldet.
- **Zweiter Versuch:** Bleibt etwas offen oder wird die Antwort verworfen, fragt die Function genau einmal nach, im selben Gespräch. Beide Versuche teilen sich 60 Sekunden, der zweite
  beginnt nur, wenn noch 20 übrig sind. Eine neue Schätzung fragt nur nach, wenn Handarbeit fehlt; eine ungültige wird wie bisher als Fehlversuch vermerkt. Gegen das Tageslimit zählt
  das Rezept einmal.
- **Wo der Code entscheidet, nicht die KI:** `dauernd` ohne Hände (siehe `betreuung`). „Köcheln“ und „bei kleiner Hitze“ laufen allein; bei der Würzbutter schwankte die KI vorher von Lauf
  zu Lauf. Kommt Dressing, Öl oder Saft an den Salat, ist er nie `bereit` (`kommtDressingDazu`). Schneiden, Reiben, Kneten, Formen und Füllen darf die KI nicht als Handgriff abtun.
- **Gemessen** (echte KI, nachgebaute Datenbank mit dem Export vom 22.12.2026, nichts gespeichert): 98 Rezepte ergänzt, darunter alle 57, die `arbeitFehlt` im Bestand meldet. Alle 98 gültig, keine
  Meldung offen, fünf begründete Handgriffe, 90 neue Abschnitte (17 davon herausgelöst), höchstens 14 je Rezept, keine Summe der Minuten kleiner. Ohne Hände dauernd gebunden: vorher 25
  Abschnitte mit 390 Minuten, danach 13 mit 71, fast nur Pizza, Frittieren und Überbacken. Je Anfrage 3 bis 13 Sekunden (später einmal 24), dreimal ein zweiter Versuch. 15 neue Schätzungen: alle gültig, keine
  Meldung offen, je 3 bis 15 Sekunden.
- **Zufallsmenüs** aus diesen 98 Rezepten: 2.000 ohne und 2.000 mit Vorbereitung am Vortag, kein ungültiger Plan. Von denselben 1.000 Menüs ohne Vortag gehen jetzt 870 auf, mit den alten
  Abläufen waren es 516.
- **Kaputte Antworten:** 40.000 zufällig verfälschte KI-Antworten durch beide Prüfungen geschickt. Kein Absturz, und an vorhandenen Abschnitten geht nichts verloren.
- **Menü vom 24.12. zu zweit** (16 Portionen): gebundene Zeit 490 → 421 Minuten, zwischen Vorspeise und Hauptgang 56 → 34, „Salat anrichten“ rückt vor die Vorspeise. Der Beginn schwankt
  zwischen den Läufen (12:36 und 13:00 statt 12:31), weil die Suche die erste gute Lösung nimmt (Offen Wartestufen, Punkt 14). Das ist Paket B.
- **Rohes:** Die Fristen in Prüfung und Planer sind unverändert. Bei den sieben Rezepten vom 24.12. ändert sich für Rohes nichts, sie haben ihre Stufen schon. Was der Bestand bekommt, steht
  unter Offen, Punkt 6.
- **Modell:** Ablaufprofile laufen jetzt über das Modell des Imports (`gemini-3.8-flash`). Gut 0,5 US-Cent je Ergänzung und 0,8 je neuer Schätzung, ab Januar das Doppelte.
- **Ein Fund nebenbei:** Senkt der Code bei einem gespeicherten Abschnitt die Stufe, blieben die beiden Felder für ältere App-Versionen (`wartetHoechstens`, `vorab`) zu hoch. Sie sinken jetzt mit.

### Offen (Paket A)

1. ~~`schneiden` gehört in den Fingerabdruck, und der Prüfer braucht eine Regel dafür.~~ Erledigt mit Paket B, PR 1.
2. ~~Schneiden und Herd in einem Abschnitt („Bete schneiden und anbraten“).~~ Entschieden mit Paket B: zählt nicht zum Block, denn danach darf es nicht liegen.
3. **Warmes auf dem Salat:** Kommt etwas frisch aus der Pfanne darauf, etwa geröstete Nüsse, bleibt der Salat auch ohne Dressing `kurz`.
4. **Rezepte ohne geltenden Ablauf** (am 29.12.2026 noch 23 von 291) schätzt der Lauf aus Paket I, bis auf eines, das länger als zwei Tage braucht.
5. ~~Lauf über den Bestand: Es gibt dafür keinen Knopf.~~ Abgelöst durch Paket I: „Ablaufprofile nachtragen“ macht das mit.
6. **Rohes im Bestand** (entschieden am 29.12.2026 mit Paket I: Die Regel gilt auch dort)**:** 257 Abläufe haben noch keine Stufen. Mit dem Nachtragen darf Vorbereitetes dort gekühlt so lange warten, wie seine Stufe erlaubt, auch Rohes, das noch gegart wird (bis 12
   Stunden, am Vortag 24; roh Gegessenes 6). Bisher sind es dort bei 49 von 50 Abschnitten mit rohem Fleisch oder Fisch höchstens 60 Minuten, bei der Hälfte höchstens 15. Das ist die Regel vom
   22.12. (Wartestufen), keine neue, aber sie dehnt „Rohes wartet nie länger als vorher“.
7. **Die Prüfung kennt nur Wörter:** Im Bestand übersieht sie mindestens drei Fälle, und zehn meldet sie zu Unrecht. „Zutaten in den Topf geben“ (Karamell) erkennt sie nicht als Arbeit; die KI trägt es
   deshalb nur in manchen Läufen nach.
8. ~~Kosten je Funktion sieht niemand.~~ Erledigt mit Tech-Check F30: Den Verbrauch je Funktion zeigt die Recalc-Mail.
9. ~~Vorbereitung, die nur als Eigenschaft im Schritt steht („zerrupften Fior di Latte“, Frage des Eigentümers vom 27.12.2026).~~ Erledigt mit Paket I, PR 2b: Die Anweisung nennt es, und
   `arbeitFehlt` prüft je Zutat.
10. **Einfrieren** (Frage des Eigentümers, 27.12.2026) kennt der Planer nicht: kein Gerät Gefrierschrank, keine Stufe über `haltbar` (48 Stunden). Gefriert das Rezept selbst etwas, steht es
    als Zeit ohne Hände im Ablauf, mal als `kuehlschrank`, mal als `keins`, und danach gelten die Fristen des Kühlschranks. Vorschlag: eigene Stufe mit vorsichtiger Obergrenze je Abschnitt, Auftauen als
    eigener Schritt am Vortag, nie von selbst gewählt, als Liste „schon Tage vorher möglich“. Betrifft Schema, Anweisung, Planer, Prüfer und Ansicht. Erst auf Wort des Eigentümers.

## Nach Heiligabend, Paket B: Planer entspannt (gehört zu Paket 10, PR 6)

**Ziel:** Der Planer bündelt das Schneiden, zieht vor, was stehen darf, und fängt so spät wie möglich an. Direkt vor einem Gang bleibt nur, was heiß oder auf den Punkt
sein muss.

**Anlass:** Am 24.12.2026 zu zweit neun Schneideaufgaben in sechs Etappen von 12:45 bis 17:16 Uhr. Danach war es bis 18:55 Uhr fast leer, und dann kamen bis 19:30 Uhr fünf Aufgaben mit 54
Minuten Handarbeit, der Salat mitten zwischen Sauce, Lachs und Kartoffeln.

**Grenzen:** Wartestufen, Regeln für Rohes, Nachtruhe und Tischzeiten gelten unverändert. Der Planer kocht nie von sich aus am Vortag. Von Hand Festgelegtes bleibt fest. Kein
neuer Löser, keine neue Abhängigkeit.

**Fertig, wenn**
1. das Menü vom 24.12. zu zweit mindestens 30 Minuten später beginnt als bisher (womit verglichen wird, steht unter „Entschieden“),
2. das Schneiden in höchstens drei Stunden liegt statt in viereinhalb, rohes Fleisch und roher Fisch darin zuletzt,
3. der Salat vor der Vorspeise angerichtet ist und ab 18:50 Uhr höchstens vier Aufgaben übrig sind,
4. kein Zufallsmenü dadurch früher beginnt, ungültig wird oder seinen Plan verliert,
5. ein Plan mit altem Regelstand „Neu berechnen“ anbietet.

### Entschieden (Paket B, 25.12.2026, Eigentümer: „Go“ zu den Empfehlungen aus Phase 1)

| Thema | Entscheidung |
|---|---|
| Drei Wünsche | 1. Ruhe vor dem Gang: Was stehen darf (`bereit`, `kuehl`, `vortag`, `haltbar`), ist fertig, bevor der Gang davor serviert wird, sonst bevor das Heiße dieses Gangs beginnt. 2. Schneiden am Stück. 3. Spät anfangen. Keiner ist eine Grenze: Geht einer nicht auf, fällt er weg. Der Plan beginnt nie früher als ohne sie. |
| Vorrang | „Vorarbeit fertig“ (60 Minuten vor dem ersten Gang) geht allen dreien vor, danach 1, 2, 3. |
| 30 Minuten später | Gemessen gegen den Plan, den die App vor Paket B zeigt: alter Planer, Rezepte vor „Ablauf ergänzen“. Mit denselben ergänzten Rezepten sind es im Schnitt 20 Minuten. Mehr ginge nur mit „Vorarbeit fertig“ 45 statt 60 Minuten vor dem Gang; der Eigentümer behält die 60. |
| Reihenfolge am Brett | Salat, Kräuter und Obst (roh gegessen), dann Gemüse zum Garen, dann rohes Fleisch und roher Fisch. Der Block wird erst eng versucht, dann weiter (1,15 bis 2,6 mal die reine Arbeit). Geht die Reihenfolge nicht, muss wenigstens Rohes zuletzt kommen; auch das fällt als Letztes weg. |
| Was zum Block zählt | Vorarbeit mit `schneiden`, vor der nichts Heißes und keine Kühlzeit liegt. Nicht dazu: „Bete schneiden und anbraten“, Kräuter, die nicht liegen dürfen, der gebackene Biskuit. |
| Von Hand Festgelegtes | Bleibt und zieht den Block nicht mit. Berührt es ihn, gehört es dazu. Beim Ziehen im Kalender bleibt alles andere stehen; „Neu berechnen“ bildet den Rest wieder als Block. |
| Vortag | Hat seinen eigenen Block. Von sich aus legt der Planer nichts dorthin (seit Paket G: nur mit eingestellten Tagen). |
| Rechenzeit | Eine Grenze als Zahl der Entscheidungen, nicht der Sekunden: Jedes Gerät findet denselben Plan. Auswege rechnen ohne die Wünsche. |

### Stand Paket B

| PR | Inhalt | Stand |
|---|---|---|
| Paket B, PR 1 | Die drei Wünsche (`entspannen.js`, `schneiden.js`), Hinweis `schneiden` samt Regel im Prüfer, Regelstand am Plan (`REGEL_STAND`, `PLAN_VERSION` 5) mit „Neu berechnen“; Texte de/en/fr | PR #3952 gemergt 25.12.2026 (Merge 70d03f9), Deploy-Lauf 2315 erfolgreich |
| Paket B, PR 2 | Ansicht: Block „Schneiden“ über alle Rezepte, Karte mit einem Schritt je Person und dem, was nebenbei läuft; Texte de/en/fr | PR #3953 gemergt 25.12.2026 (Merge d8e8c33), Deploy-Lauf 2316 erfolgreich |

### Umsetzungsnotiz Paket B, PR 1 (25.12.2026)

- **So rechnet er:** Zuerst entsteht der Plan wie bisher. Dann probiert `entspanne` die Wünsche der Reihe nach mit derselben Suche und behält, was aufgeht. Genommen wird das Ergebnis nur, wenn
  der Prüfer nichts findet und kein Tag früher beginnt.
- **Der Prüfer** rechnet den Hinweis `schneiden` ohne `schneiden.js` nach: alle Arbeiten genannt, richtige Klasse, Uhrzeiten, Dichte, Reihenfolge, höchstens einer je Tag. Ob ein Plan
  ohne den Hinweis enger ginge, prüft er nicht.
- **Menü vom 24.12. zu zweit**, 16 Portionen, drei Läufe der KI aus Paket A: Beginn 13:19 bis 13:22 Uhr, Schneiden 13:40 bis 16:11 Uhr (137 bis 150 Minuten), Rohes zuletzt, Salat 18:13 bis
  18:26 Uhr, ab 18:50 Uhr drei Aufgaben mit 30 Minuten, „Vorarbeit fertig“ 17:30 Uhr.
- **36 Varianten davon** (12, 14 und 16 Portionen, vier Uhrzeiten fürs Dessert, drei Läufe): gegen den Plan in der App im Schnitt 45 Minuten später, mindestens 31, höchstens 55. Mit denselben
  Rezepten im Schnitt 20, in 6 von 36 mindestens 30. Schneiden höchstens 150 Minuten, Rohes immer zuletzt, kein Verstoß.
- **3.000 Zufallsmenüs** (je 1.000 mit Wartestufen ohne und mit `bereit`, und mit verlinkten Rezepten samt Vortag): kein Plan verloren, keiner ungültig, keiner früher, 409 später. „Vorarbeit fertig“ geht
  nie verloren. 1.000 davon laufen in jedem Testlauf mit (`entspannenZufall.test.js`).
- **Rechenzeit:** Das Menü vom 24.12. braucht in Node im Schnitt 0,56 Sekunden, höchstens 0,82 (bisher 0,1 bis 0,2). In Chromium 0,44 bis 0,59, sechsfach gebremst 2,7 bis 3,7. Ein echtes Handy ist
  nicht gemessen.
- **Regelstand:** `regelStand` steht am Plan, ohne das Feld gilt 1. Ist er älter als die App, steht über dem Plan „Der Ablauf geht jetzt entspannter“ (seit Paket F „Neu: Zeit für die Mise en Place“, seit Paket H „Neu: Mise en Place nach allen Vorbereitungen“) mit „Neu berechnen“. Der Plan
  gilt weiter, auch im Kalender. Wer schon kocht oder nur mitliest, sieht die Meldung nicht. Wer Regeln ändert, die Pläne spürbar besser machen, erhöht `REGEL_STAND` und passt den
  Text an.

### Umsetzungsnotiz Paket B, PR 2 (25.12.2026)

- **Block „Schneiden“:** Ihn gibt es, sobald der Plan den Hinweis `schneiden` trägt, sonst sieht die Liste aus wie bisher. Er enthält alles, was in diesem Zeitfenster beginnt: oben die
  Schneideaufgaben, getönt darunter „Nebenbei in dieser Zeit“. Wird mittendrin ein Gang serviert, entfällt der Block.
- **Reihenfolge nur, wenn sie stimmt:** „Zuerst Salat, Kräuter und Obst“, „Dann, was noch gegart wird“ und „Zuletzt rohes Fleisch und roher Fisch“ stehen da, wenn der Plan sie einhält (`ordnung` im
  Hinweis, vom Prüfer nachgerechnet). Sonst stehen die Aufgaben nach der Uhr, und „Eigenes Brett und Messer“ steht an jeder rohen Aufgabe. „Abgedeckt in den Kühlschrank“ steht einmal am Ende statt an
  jeder Zeile.
- **Fortschritt** zählt im Block nur Schneideaufgaben. „Alles erledigt“ steht erst da, wenn auch das Nebenbei abgehakt ist. Fertige Blöcke lassen sich auch auf dem iPad zuklappen.
- **Karte zu zweit:** je Person ein fester Platz, oben dieselbe wie links im Kalender (`verteile` in `kalender.js`, samt allem, was dort getauscht wurde). Wer frei hat, sieht „Ab 14:05 Uhr“ und den
  nächsten Schritt. Jeder Platz hat sein eigenes „Erledigt“; der andere bleibt stehen.
- **Nebenbei** (`baueKarte` in `planAnsicht.js`): Handgriffe, die gerade anliegen, mit Kästchen; was auf dem Herd, im Ofen oder Grill läuft, mit „Noch 31 Min., dann: Aus dem Ofen nehmen.“; der nächste
  Handgriff, wenn er in 30 Minuten oder vor der nächsten Arbeit kommt. Kühlschrank und Ruhen erst in der letzten halben Stunde.
- **Allein** bleibt die Karte wie sie war, nur „Nebenbei“ kommt dazu.
- **Salat:** An „abgedeckt stehen lassen“ steht jetzt „Dressing erst beim Servieren.“ Die Stufe `bereit` gibt es nur für Salat ohne Dressing.
- **iPad:** Die erste Spalte endet mit dem Schneiden, die restliche Vorarbeit steht schon unter „Vor dem ersten Gang“.
- **Geprüft:** 458 Zufallspläne und rund 69.000 Kartenstände (alle 7 Minuten, mit und ohne Haken): kein Schritt fehlt oder steht doppelt, zu zweit ist jede laufende Arbeit zu sehen, jeder fällige Handgriff
  steht da. Bilder auf Handy, 360 Pixel, iPad quer und hoch, hell und dunkel. Kein echtes Gerät.

### Offen (Paket B)

1. **Die sieben Rezepte vom 24.12.** brauchen zuerst „Ablauf ergänzen“. Ohne `schneiden` im Profil gibt es keinen Block, nur Ruhe vor dem Gang und den späteren Beginn.
2. **Beginn noch später:** Ein exakter Löser kommt beim Menü vom 24.12. auf 13:50 Uhr. Woran die übrige halbe Stunde liegt, ist nicht einzeln gemessen (andere Annahmen, „Vorarbeit fertig“,
   Grenze der Entscheidungen). Einen neuen Löser ist sie nicht wert (Eigentümer).
3. **Zwischen PR #3951 und diesem PR gerechnete Pläne** aus schon ergänzten Rezepten gelten als „nicht mehr aktuell“, weil `schneiden` jetzt im Fingerabdruck steht. „Neu berechnen“ hilft; bis dahin
   ist der Kalender dort gesperrt.
4. **Ziehen im Kalender** kann den Block zerreißen. Dann verschwindet nur der Hinweis, der Plan bleibt gültig. In „Als Nächstes“ steht dann statt des Blocks die gewohnte Liste.
5. **Wer ist wer?** Die Karte nennt keine Namen und zeigt nicht „Person 1“. Oben ist, wer im Kalender links steht. Ob das am Herd reicht, zeigt der nächste Abend zu zweit.

## Nach Heiligabend, Paket C: Vom Plan in den Kochmodus (gehört zu Paket 10, PR 6)

**Ziel:** Aus „Als Nächstes“ mit einem Tipp in den Kochmodus des Rezepts, am richtigen Schritt und mit den Portionen des Menüs, und genauso zurück in den Ablauf.

**Anlass:** Weder Karte noch Zeile führten zum Rezept. Wer eins öffnete und zurückging, stand im Menü, und der Ablauf war zu.

**Grenzen:** Kein geführter Kochmodus über alle Rezepte, das bleibt Paket 11. Haken und Plan ändern sich durch das Öffnen nicht. Eigene Aufgaben bekommen keinen Knopf. Gäste
sehen davon nichts.

**Fertig, wenn**
1. ein Tipp die Rote Bete-Schaumsuppe mit 15 Portionen am richtigen Schritt öffnet,
2. ein Tipp zurück wieder an derselben Stelle im Ablauf landet,
3. das mit sieben Rezepten, ohne Netz und im Querformat geht.

### Entschieden (Paket C, 25.12.2026, Eigentümer: „Go“ zu den Empfehlungen aus Phase 1)

| Thema | Entscheidung |
|---|---|
| Knopf und Symbol | Entwurf: https://claude.ai/artifact/LPL5Xqr594NbcTMY87QKin. Allein steht auf der Karte „Im Kochmodus öffnen“, an jeder Zeile ein kleiner Topf. Zu zweit trägt auch die Karte nur den Topf, sonst stünden dort vier Knöpfe. Antippen der Zeile hakt weiter ab. |
| Welcher Schritt | Herausnehmen und Aufwärmen öffnen den letzten Rezeptschritt des Abschnitts, alles andere den ersten. Im Auftrag stand immer der erste. |
| Portionen | Dieselbe Rechnung wie die Einkaufsliste (`portionenMitVerlinkten`), auch bei verlinkten Rezepten. |
| Kochsitzung | Ein Rezept aus dem Ablauf kommt wie sonst nur hinein, wenn darin ein Timer läuft. Ist sie voll, öffnet es trotzdem, und sein Timer läuft weiter. |
| Wer es sieht | Alle Mitglieder, auch ohne die Rolle `parallelKochen`. Ihnen fehlen wie sonst die Leiste mit weiteren Rezepten, der Abgleich zwischen Geräten und die Timer nach einem Neustart. Am Rechner mit Maus gibt es keinen Kochmodus und deshalb weder Knopf noch Topf. |
| Rückweg | „Zurück zum Ablauf“ und das × des Rezepts führen an dieselbe Stelle. Der Weg endet, wenn jemand den Ablauf schließt oder ein anderes Menü öffnet. |
| „Fertig“ im Kochmodus hakt ab | Gehört zu Paket 11. |
| Pläne von früher | `PLAN_VERSION` steigt auf 6, `REGEL_STAND` bleibt. Ältere Pläne gelten weiter; ihre Rezepte öffnen am Anfang, bis jemand neu berechnet. |

### Stand Paket C

| PR | Inhalt | Stand |
|---|---|---|
| Paket C | Der Plan merkt sich je Abschnitt die Nummern der Rezeptschritte (`schritte`, `PLAN_VERSION` 6), dazu Knopf, Topf und „Zurück zum Ablauf“; Texte de/en/fr | PR #3954 gemergt 25.12.2026 (Merge cc592bc), Deploy-Lauf 2317 erfolgreich |

### Umsetzungsnotiz Paket C (25.12.2026)

- **Schritt finden:** Das Ablaufprofil zählt leere Schritte und den Signature-Satz nicht mit, der Kochmodus blättert durch beide. `stelleImKochmodus` übersetzt. Im
  Bestand (282 Rezepte) öffnet bisher keins deshalb an anderer Stelle.
- **Rückweg:** Gemerkt werden die aufgeklappten Blöcke, die angetippte Zeile und ihre Höhe auf dem Bildschirm. Dort steht sie danach wieder, auch wenn inzwischen „Der Ablauf ist
  nicht mehr aktuell“ darüber steht. Hat jemand gedreht, ist sie wenigstens ganz im Bild.
- **Springen statt fahren** (Tech-Check M22): Der Kochmodus fuhr weich durch alle Schritte bis zum gesuchten. Stockte das Gerät, hielt er einen davon für gewischt und blieb dort stehen. Das war
  schon vorher so: beim Drehen mit sechsfach gebremstem Prozessor in 5 von 10 Fällen der falsche Schritt, jetzt in keinem von 22 (sechs- und zehnfach gebremst). Weich fährt er
  nur noch beim Blättern.
- **Drehen:** Auf dem Handy schließt das Zurückdrehen den Kochmodus. Wer aus dem Ablauf kommt, bleibt darin.
- **Portionen am Menü** (Tech-Check M23): Rezept und Menüansicht lesen jetzt beide das laufende Menü. Vorher setzte eine Änderung der Portionen das offene Menü selbst. War es schon zu, wenn das Netz
  zurückkam, wurde der ganze Bildschirm leer, bis man neu lud (in der App vom 25.12. nachgestellt).
- **Hinweis zur Kochsitzung:** „„…“ läuft im Hintergrund · Zurück“ lag hinter dem Ablauf. Er steht jetzt darüber und bricht um, statt nach dem halben Rezeptnamen abzubrechen.
- **App-Aufrufe:** Ein Rezept aus dem Ablauf zählt bis zum Neuladen der App nur einmal, nicht bei jedem Schritt.
- **Geprüft** mit dem Menü vom 24.12. als Testdaten (sieben Rezepte, 15 Portionen) in Chromium mit den Maßen von Handy und iPad, je hochkant und quer: alle 47 Zeilen des Plans
  (Rezept, Schritt, Portionen, Rückweg auf den Pixel genau, Haken unverändert), alle sieben Rezepte ohne Netz mit der fertig gebauten App, volle Kochsitzung samt Timer und Alarm, mit
  und ohne Rolle, allein und zu zweit, veralteter Plan, drei Sprachen, hell und dunkel. Neu in `scripts/screenshots/capture.js`: `menue-ablauf-karte` und `menue-ablauf-kochmodus`.
  Ein echtes iPhone oder iPad ist nicht geprüft.

### Offen (Paket C)

1. ~~Verlinkte Zutat antippen (Tech-Check P46): Rindertatar für 4 statt 5 Portionen, danach auch die Suppe nicht mehr für 15.~~ Erledigt mit PR #3955 (gemergt 26.12.2026, Merge 098c662, Deploy-Lauf 2318 erfolgreich): Das Tatar öffnet mit der Menge
   aus der Zutat am ersten Schritt, und zurück steht die Suppe wieder an ihrem Schritt mit 15 Portionen, auch wer aus dem Ablauf kam. Seit
   28.12.2026 steht im verlinkten Rezept „Zurück zu {Suppe}“ statt „Zurück zum Ablauf“ (Tech-Check P49): Es geht einen Schritt zurück, von dort in den Ablauf.
2. ~~Karamell mit zu großer Menge im Plan (Tech-Check P48): 1875 statt 169 ml.~~ Erledigt 28.12.2026: Der Planer zählt mit derselben Funktion wie die Einkaufsliste, wie viele Portionen ein Verweis meint
   (`portionenAusVerweis`, `einkaufVerweise.js`): „3 Esslöffel“ von einem Rezept in ml sind 45 ml, von einer Pizzasauce für 15 Portionen sind es 3. Nennt der Verweis keine Portionen, plant er weiter das ganze
   Rezept. Ein Plan, in dem sich dadurch eine Menge ändert, gilt beim nächsten Öffnen als veraltet.
3. **Vorheizen steht davor:** 39 von 1.304 Abschnitten im Bestand beginnen mit einem Schritt, der nur vorheizt. Die Arbeit öffnet dann dort, einen Wisch zu früh.
4. **Zwei Abschnitte im Bestand springen im Rezept** (Schritte 2 und 8, 1 und 6). Der Topf öffnet nur den ersten oder den letzten davon.
5. **Portionen von Tatar und Karamell:** Wer sie im Kochmodus ändert, ändert nur die Ansicht. Beim nächsten Öffnen gilt wieder die Menge aus dem Menü.
6. ~~Tipp auf einen entfernten Schritt-Punkt (Rest von Tech-Check M22) fährt weich und kann auf einem stockenden Gerät davor stehen bleiben.~~ Erledigt 28.12.2026: Weich fährt der Kochmodus nur zum
   Schritt daneben, weiter weg springt er.

## Nach Heiligabend, Paket D: Plan selbst steuern (gehört zu Paket 10, PR 6)

**Ziel:** Die Dauer jedes Schritts direkt im Plan ändern und eigene Aufgaben an einen Gang oder Schritt hängen, statt Uhrzeiten auszurechnen.

**Anlass:** Das Fenster zum Schritt änderte nur Beginn und Person. Wie lange etwas dauert, stand allein im Rezept, und wer am Herd zehn Minuten länger brauchte, konnte das dem Plan
nicht sagen.

**Grenzen:** Lebensmittelsicherheit, Reihenfolge, Hände und Geräte gelten auch für geänderte Schritte, und jeder geänderte Plan geht durch den Prüfer. Haken bleiben. Gäste
sehen davon nichts, außer der neuen Uhrzeit eines Gangs.

**Fertig, wenn**
1. eine Dauer mit höchstens drei Tipps geändert ist und „Neu berechnen“ sie behält,
2. „Tisch decken“ ohne Uhrzeit „vor der Vorspeise“ liegt und mitwandert,
3. ein längerer letzter Schritt einen späteren Gang anbietet, statt nur abgelehnt zu werden,
4. 1.000 zufällige Änderungen keinen ungültigen Plan liefern.

### Entschieden (Paket D, 26.12.2026, Eigentümer: „Go, mit deinen Empfehlungen“ aus Phase 1)

| Thema | Entscheidung |
|---|---|
| Entwurf | https://claude.ai/artifact/3FX93KQyHo59YPu8nyxNZk |
| Wo die Dauer steht | Eigenes Feld `dauern` am Plan neben `fest` und `wer`, nicht in `minutenFuerPortionen` und nicht im Profil. Der Prüfer liest es selbst nach. |
| Andere Portionen, neues Profil | Handarbeit wächst im selben Verhältnis mit, Garzeiten bleiben. Ändert sich das Rezept, bleibt die Dauer, solange der Schritt gleich heißt, sonst fällt sie weg, und die App sagt es. |
| Läuft schon | Der Beginn bleibt, nur das Ende ist änderbar, und nicht vor „jetzt“. „Rest ab jetzt planen“ (Offen (Paket 10), Punkt 18) bleibt getrennt. |
| Dauert länger als geplant | Was darauf wartet und nicht abgehakt ist, darf nach hinten, auch wenn es laut Uhr schon begonnen hätte. Der Haken ändert den Plan nie selbst, er wird nur gelesen. |
| Fertiges wartet länger | Was schon begonnen hat, darf mit Hinweis länger warten als im Profil, nie über die Sicherheitsgrenze. |
| Späterer Gang | In Fünferschritten bis 60 Minuten, jede Stufe einzeln gerechnet, folgende Gänge rücken gleich viel mit. Immer ein Vorschlag, nie von selbst. |
| Freigabelink | Gäste sehen die neue Uhrzeit des Gangs. Dauern und Aufgaben bleiben für sie unsichtbar. |
| „Fürs Rezept merken“ | Nur Autor und Admin. Es speichert diese eine Zeit, zurückgerechnet auf die Grundportionen, und bestätigt nicht das ganze Profil. |
| Freie Lücken | Gehören zu PR 2 statt zu PR 3, weil sie das leere Uhrzeitfeld ersetzen. PR 3 ist nur noch das Ziehen am unteren Rand. |
| Aufgaben (PR 2) | Verschwindet der Bezug, behält die Aufgabe ihre letzte Uhrzeit, mit Hinweis. Kreise bietet die Auswahl nicht an, Planer und Prüfer lehnen sie ab. |
| Pläne von früher | `PLAN_VERSION` steigt mit PR 1 auf 7 und mit PR 2 auf 8, `REGEL_STAND` bleibt. Ältere Pläne gelten weiter. |

### Stand Paket D

| PR | Inhalt | Stand |
|---|---|---|
| Paket D, PR 1 | Dauer ändern auf der Karte, in der Zeile darunter und im Kalender, späterer Gang als Ausweg, „Fürs Rezept merken“ (`dauer.js`, `dauern` und `lockerVor` am Plan, `PLAN_VERSION` 7, Firestore-Regel, `nurMerken` in `bestaetigeAblaufprofil`); Texte de/en/fr | PR #3956 gemergt 26.12.2026 (Merge 6277886), Deploy-Lauf 2319 erfolgreich |
| Paket D, PR 2 | Eigene Aufgaben „vor“ und „nach“ einem Gang, Schritt oder einer Aufgabe, Dauer als Auswahl, freie Zeiten zum Antippen, „+ Aufgabe“ in „Als Nächstes“ (`bezug.js`, `mitziehen.js`, `aufgabe.js`, `bezug` an der Aufgabe, `PLAN_VERSION` 8); Texte de/en/fr | PR #3957 gemergt 26.12.2026 (Merge 8293a3e), Deploy-Lauf 2320 erfolgreich |
| Paket D, PR 3 | Im Kalender die Dauer am unteren Rand ziehen (`useKalenderZiehen.js`); beim Ändern einer Dauer bleibt der Beginn, solange dafür niemand weiter rücken muss (`lieber` in `aendern.js`); Texte de/en/fr | PR #3958 gemergt 26.12.2026 (Merge c452087), Deploy-Lauf 2321 erfolgreich |

### Umsetzungsnotiz Paket D, PR 1 (26.12.2026)

- **Drei Tipps:** Auf der Karte ist „bis 16:58 Uhr“ ein Knopf. Darunter stehen −5, +5, +10 und „Andere“. Einmal öffnen, einmal tippen, fertig, mit „Rückgängig“ darunter.
- **Dauert noch:** Was nebenbei läuft oder unter „Davor noch offen“ steht, trägt denselben Knopf. Ist die Zeit eines Schritts schon um, zählt ab jetzt: +5 heißt noch fünf Minuten.
- **Zu knapp:** Geht es bis zum Servieren nicht mehr auf, nennt die App die kleinste Verschiebung, mit der es aufgeht, welche Gänge mitrücken und was dafür länger wartet. Übernommen
  schreibt sie die Zeiten der Gänge am Menü, den Plan und seinen Hash in einem Schreibvorgang (`saveMenuAblauf`), damit der Plan nicht gleich als veraltet gilt.
- **Der Rest geht mit:** Rückt ein Gang, rechnet die App vom bisherigen Plan aus, in dem alles Folgende gleich weit rückt. In der ersten Fassung blieben Schritte lieber am alten Platz, und
  Gerichte, die noch gar nicht begonnen hatten, standen unnötig herum. In drei Messungen sank das von 23 auf 2, von 5 auf 0 und von 7 auf 1 Fall, und die Gänge kommen eher etwas früher.
- **Kürzer garen, kühlen, ruhen** geht mit einem Hinweis, wie im Auftrag.
- **Rechenzeit** mit dem Menü vom 24.12. in Node: höchstens 0,7 Sekunden, auch wenn es einen Ausweg sucht. Zu zweit, jeder Schritt eine Minute vor dem Ende, zehn oder zwanzig Minuten
  länger: 60 von 76 gehen direkt auf, 16 mit einem späteren Gang, keiner wird abgelehnt.
- **Geprüft:** 1.000 zufällige Änderungen, vor dem Abend und mittendrin, danach jeweils noch ein Schritt verschoben und neu berechnet, ohne ungültigen Plan (`dauerZufall.test.js`,
  `dauerZufallZwei.test.js`). Bilder in Chromium mit den Maßen von Handy und Rechner, neu in `scripts/screenshots/capture.js`: `menue-ablauf-karte-dauer`, `-dauer-fenster` und `-dauer-knapp`.
  Ein echtes iPhone oder iPad ist nicht geprüft.

### Umsetzungsnotiz Paket D, PR 2 (26.12.2026)

- **„Aufgabe“ statt „Ereignis“:** So heißt es jetzt überall in der App. „+ Aufgabe“ steht in „Als Nächstes“ neben dem Umschalter und im Kalender an der alten Stelle.
- **Drei Tipps:** „+ Aufgabe“, „Tisch decken“, „Hinzufügen“. Der Vorschlag bringt Dauer und Bezug mit (15 Minuten, vor dem nächsten Gang), die erste freie Zeit ist vorgewählt.
- **Wann:** Vor, Nach, Bis oder Um. Bei Vor und Nach steht zur Wahl, was noch kommt: Gänge, eigene Aufgaben, Schritte. „Nach“ einem Gang heißt nach der Zeit am Tisch, „nach“ einem Schritt
  auch nach dessen Reserve.
- **Freie Zeiten:** Bis zu drei, jede davon fertig durchgerechnet. Die App sagt dazu, wie weit sie vom Bezug weg liegt und wie viele andere Schritte dafür wie weit rücken. Zuerst sucht sie Zeiten,
  für die niemand rückt. Nur wenn davon weniger als zwei da sind oder keine nah am Wunsch liegt, dürfen andere bis zu 10, dann bis zu 30 Minuten rücken.
- **Mitwandern:** Fest ist nur die Reihenfolge. Der gewählte Abstand ist ein Wunsch und gilt, wenn dort Platz ist, sonst nimmt der Planer die nächste freie Stelle. Zieht jemand die Aufgabe selbst,
  ändert sich der Abstand; auf die andere Seite gezogen, hängt sie an nichts mehr und behält die neue Uhrzeit.
- **Bezug verschwunden** (Rezept vom Menü genommen, Aufgabe gelöscht): Die Aufgabe bleibt auf ihrer letzten Uhrzeit, und die App nennt sie über dem Plan. Kreise bietet die Auswahl nicht an.
- **Am Abend** zählt ein Bezug nur, solange der Spätere von beiden nicht begonnen hat. Eine laufende Aufgabe lässt sich noch verlängern, eine vergangene nur umbenennen oder löschen.
- **Rechenzeit** der freien Zeiten mit dem Menü vom 24.12. in Node: 0,04 bis 0,7 Sekunden, für eine Aufgabe zu zweit vor der Hauptspeise bis 1,8 Sekunden.
- **Geprüft:** 1.000 zufällige Änderungen (Aufgaben anlegen, verschieben, verlängern, umhängen, löschen, Gänge verlegen) ohne ungültigen Plan (`aufgabenZufall.test.js`, `aufgabenZufallZwei.test.js`).
  Bilder in Chromium mit den Maßen von Handy, iPad und Rechner, hell und dunkel, auf dem Handy auch französisch; neu in `scripts/screenshots/capture.js`: `menue-ablauf-aufgabe`,
  `-aufgabe-freie-zeiten` und `-aufgabe-dabei`. Ein echtes iPhone oder iPad ist nicht geprüft.

### Umsetzungsnotiz Paket D, PR 3 (26.12.2026)

- **Ziehen am unteren Rand:** Mit der Maus sofort, mit dem Finger nach kurzem Halten wie beim Verschieben. Am Handy und iPad zeigt ein kurzer Strich unten im Block, wo man anfasst; mit der
  Maus erscheint er, wenn sie über dem Block steht. Daneben stehen beim Ziehen das neue Ende und die Dauer, in Fünferschritten. Gerechnet und gespeichert wird wie im Fenster, mit
  „Rückgängig“, mit Hinweis beim kürzeren Garen und mit späterem Gang, wenn es zu knapp wird.
- **Läuft schon:** Das Ende lässt sich noch ziehen, aber nicht vor „jetzt“. Was laut Plan vorbei ist, hat keinen Griff.
- **Der Beginn bleibt stehen:** Bisher rückte der Planer bei einer längeren Dauer oft den Beginn nach vorn und viele andere Schritte mit. Wer am Ende zieht, erwartet das nicht. Jetzt probiert
  er zuerst den alten Beginn, und nur wenn dafür jemand weiter rücken müsste, einen anderen. Das gilt für jede geänderte Dauer, auch auf der Karte. Mit dem Menü vom 24.12. zu zweit, jeder
  Schritt zehn Minuten länger: Der Beginn bleibt bei 33 statt 10 von 38 Schritten, und zusammen rücken andere 177-mal statt 379-mal. Beginnt er doch früher, nennt die Meldung die Uhrzeit.
- **Rechenzeit** dabei in Node: höchstens 1,0 Sekunden wie vorher, mitten am Abend 1,2 statt 0,7.
- **Fehler aus PR 1 behoben** (Tech-Check P50): Im Fenster machte „+5“ aus einer Dauer über acht Stunden, etwa zwölf Stunden Kühlen, genau 480 Minuten. Jetzt geht es bis zu einem Tag.
- **Geprüft:** die 1.000 zufälligen Dauern und 1.000 zufälligen Aufgaben auch mit dem neuen Vorrang, ohne ungültigen Plan. In Chromium mit echten Berührungen (Maße von Handy und iPad) und mit
  der Maus: halten, ziehen, loslassen, über den Griff wischen; neu in `scripts/screenshots/capture.js`: `menue-ablauf-kalender-dauer`. Ein echtes iPhone oder iPad ist nicht geprüft.

### Offen (Paket D)

1. **Ohne Haken kein „Dauert noch“ nach dem Ende:** „Davor noch offen“ gibt es nur, wenn an dem Abend schon etwas abgehakt ist. Wer nie abhakt, findet einen Schritt, dessen Zeit um ist, nicht mehr
   auf der Karte. Im Kalender lässt er sich bis 30 Minuten nach seinem Ende noch ändern.
2. **Laut Plan schon am Tisch:** Ist der Gang davor serviert, kann ein noch laufender Handgriff eines späteren Gangs selten mit „So geht es nicht auf“ enden, weil dann alle essen.
3. **Merken und Bestätigen:** „Fürs Rezept merken“ bestätigt das Profil nicht. War es geschätzt, bleibt es geschätzt, mit der einen geänderten Zeit.
4. **Kurze Unterbrechung:** Muss während einer Aufgabe jemand kurz an den Ofen, steht sie im Plan ein bis zwei Minuten länger, als jemand gewählt hat (17 statt 15 Minuten). Die freien Zeiten
   nennen gleich das spätere Ende.
5. **Sehr kurze Schritte mit dem Finger:** Blöcke unter acht Minuten (im Maßstab beim Öffnen) haben auf Handy und iPad keinen Griff, sonst ließen sie sich nicht mehr verschieben. Im
   größten Maßstab geht es ab fünf Minuten, sonst über Antippen.

## Nach Heiligabend, Paket E: Kalender auf Tablet und Handy (gehört zu Paket 10, PR 6)

**Ziel:** Auf dem iPad quer in der Küche mit einem Blick sehen, wie spät es ist, wer gerade was macht und wie der Tag weitergeht.

**Anlass:** Der Kalender war auf dem Tablet derselbe wie am Rechner: beide Tage untereinander, alle Schritte als gleich breite Blöcke, keine große Uhrzeit. Der Eigentümer hat am 27.12.2026 aus
drei Entwürfen Variante B gewählt („Setze Variante B um“).

**Zweiter Auftrag** (Eigentümer, 27.12.2026): „Baue eine vergleichbare Version für das IPhone“, „Und Tablet Hochformat“.

**Grenzen:** Der Rechner behält den bisherigen Kalender. Plan, Haken und Rechnung ändern sich nicht, `PLAN_VERSION` und `REGEL_STAND` bleiben.

### Entschieden (Paket E)

| Thema | Entscheidung |
|---|---|
| Entwurf | https://claude.ai/artifact/UFXvvyq4dFVKoDjcR9ACBc, Variante B „Tagesleiste wie im Screenshot, ein Tag groß“ (Eigentümer, 27.12.2026) |

Beim Bauen festgelegt, weil der Entwurf es offenlässt, und vom Eigentümer noch nicht bestätigt:

| Thema | Umsetzung |
|---|---|
| Wann | Auf Tablet und Handy (`useAblaufFormat`), und nur im Kalender. Der Ablauf öffnet weiter mit „Als Nächstes“. |
| Tablet hochkant | „Jetzt“ steht fest unter dem Tag, links wer dran ist, rechts was allein läuft und danach kommt. Unter 1000 Punkten Breite hat die Woche eine eigene Zeile. |
| iPhone | „Jetzt“ ist ein Blatt am unteren Rand. Zugeklappt zeigt es Uhr, wer gerade dran ist und fällige Griffe, hochgezogen (oder Tipp auf den Griff) den Rest samt „Allein“/„Zu zweit“ und Vortag. Einzelheiten zu einem Schritt stehen auch im Blatt, nach unten gezogen sind sie weg. |
| Kopf auf dem iPhone | Pfeil zurück zu „Als Nächstes“, ein Knopf für den Maßstab reihum, „+“ für eine Aufgabe, Rückgängig nur, wenn es etwas gibt. |
| iPhone quer | Wie Tablet quer, kleiner. |
| Schmales Fenster am Rechner | Bis 768 Punkte Breite dieselbe Ansicht wie auf dem iPhone. |
| Zurück zu „Als Nächstes“ | Der Entwurf hat keinen Umschalter. Im Bereich „Jetzt“ steht unten „Alle Schritte“. |
| Hinweise zum Plan | Stehen hinter „2 Hinweise“ daneben. Nur was vor dem Kochen zählt (rechnet noch, passt nicht mehr, zu spät), steht über dem Tag. |
| Welche Tage | Die Woche des Essens, wählen lassen sich nur Tage, an denen geplant werden kann. Ist das Essen am Montag, beginnt die Leiste mit dem Sonntag davor. |
| Anderer Tag | Ziehen geht innerhalb des gezeigten Tages. Auf den anderen kommt ein Schritt über „Tag“ in den Einzelheiten. |

### Stand Paket E

| PR | Inhalt | Stand |
|---|---|---|
| Paket E | Tagesleiste, ein Tag groß mit Blöcken für Handarbeit und schmalen Balken für alles, was allein läuft, Zeile „Über Nacht“, Bereich „Jetzt“ mit Uhr, Karte je Person und Einzelheiten zum angetippten Schritt (`AblaufTag.js`, `AblaufJetzt.js`, `tagesansicht.js`); Texte de/en/fr | PR #3959 gemergt 27.12.2026 (Merge ce3ccad), Deploy-Lauf 2322 erfolgreich |
| Paket E, PR 2 | Dieselbe Ansicht auf iPhone (hochkant und quer) und Tablet hochkant: Blatt (`AblaufBlatt.js`), `lage` in `AblaufJetzt.js`, `format` in `AblaufTag.js` | PR #3962 gemergt 27.12.2026 (Merge 0114e94), Deploy-Lauf 2325 erfolgreich |
| Paket E, PR 3 | Gleiche Uhrzeiten und Namen in „Als Nächstes“ und im Kalender: Beginn und Ende neben den Balken, `um` am Schritt (`planAnsicht.js`), `folie` am Eintrag (`kalender.js`); Texte de/en/fr | PR #3969 gemergt 28.12.2026 (Merge 60565d9), Deploy-Lauf 2332 erfolgreich |

### Umsetzungsnotiz Paket E (27.12.2026)

- **Eine Logik, zwei Kalender:** Ziehen, Dehnen, Fenster und Meldungen stehen jetzt in `AblaufSteuerung.js`, das Abhaken in `AblaufAbhaken.js`. Der bisherige Kalender und „Als Nächstes“ benutzen
  dieselben Teile, ihre Tests blieben unverändert.
- **Tippen:** Ein Tipp auf einen Schritt zeigt daneben Beginn, Dauer, Tag und Person, ein Tipp auf einen Wert öffnet das bekannte Fenster. Escape schließt zuerst die Einzelheiten, dann den Ablauf.
- **Balken:** Der Name gehört zum Balken, antippen und ziehen geht auch an ihm. Die Namen weichen einander und der Uhrzeit aus.
- **„Läuft allein“** nennt neben dem, worum sich bald jemand kümmern muss, auch, was lange kühlt oder ruht, mit Uhrzeit. Der Kalender daneben zeigt es ja auch.
- **Uhr:** Sie springt zur vollen Minute um. Bisher ging der Ablauf bis zu einer halben Minute nach, bei der großen Uhr fiele das auf. Gilt für alle Ansichten.
- **Kochmodus:** Zurück steht derselbe Tag im selben Maßstab mit demselben Schritt da.
- **Geprüft:** `tagesansicht.test.js` und `AblaufTag.test.js`; in Chromium mit echten Berührungen (Maße des iPad Pro 11): antippen, halten, ziehen, wischen, Fenster. Bilder bei 1366 × 1024,
  1194 × 834, 1080 × 700 und 1024 × 768, hell und dunkel, dazu französisch. Neu in `scripts/screenshots/capture.js`: Varianten `tablet-hell` und `tablet-dunkel`, Bildschirme `menue-ablauf-tag`,
  `-tag-schritt` und `-tag-vortag`. Ein echtes iPad ist nicht geprüft.

**PR 2 (27.12.2026), iPhone und Tablet hochkant:**

- **Ein Aufbau, vier Formate:** `useAblaufFormat` sagt `quer`, `hoch`, `handy` oder `handy-quer`, am Rechner null. Maße, die Skript und CSS brauchen, stehen nur in `AblaufTag.js` und kommen als Variablen ins CSS.
- **Das Blatt** (`AblaufBlatt.js`) hängt am Finger, lässt sich mitten im Gleiten fassen, und beim Loslassen entscheidet, wohin der Schwung es getragen hätte. Zugeklappt ist der verdeckte Teil für Tastatur und
  Screenreader nicht erreichbar (`inert`). Der Tag behält seine Größe, wenn man es hochzieht.
- **Der alte Kalender** hat keine Handy-Ansicht mehr (`schmal`). Damit geht am Handy auch das Ziehen über die Nacht hinweg nicht mehr, der Weg dorthin ist „Tag“ im Fenster des Schritts.
- **Zwei Meldungen übereinander:** Wer kurz nach dem Ziehen etwas abhakte, sah „… ist erledigt“ nicht, weil die ältere Meldung darüberlag, auch auf dem Tablet quer. Jetzt steht nur die neuere da.
- **Geprüft:** `AblaufBlatt.test.js`, `AblaufTag.test.js`, `useTabletOrientation.test.js`; in Chromium mit echten Berührungen (390 × 763): Blatt ziehen, wischen, antippen, Einzelheiten wegziehen, Schritt halten und
  ziehen, Rückgängig, scrollen, „Erledigt“. Bilder von 320 × 568 bis 430 × 800, 844 × 390, 667 × 375 und 744 × 1133 bis 1024 × 1366, hell und dunkel, dazu französisch. Neu in `scripts/screenshots/capture.js`:
  Varianten `tablet-hoch-hell` und `-dunkel`, Bildschirm `menue-ablauf-tag-blatt`; `menue-ablauf-tag…` läuft jetzt auch auf dem Handy, `…-kalender…` nur noch am Rechner. Echte Geräte sind nicht geprüft.

**PR 3 (28.12.2026), gleiche Uhrzeiten in beiden Ansichten:**

- **Anlass:** Frage des Eigentümers vom 28.12.2026: „Warum sind die als Nächstes Ansicht und die Kalenderansicht nicht synchron? Sie zeigen die Schritte zu unterschiedlichen Zeiten“. Beide lesen denselben Plan, in 2.438
  Testplänen war der Beginn überall gleich. Verschieden war nur, welche Uhrzeit daneben stand. Der Vorschlag dazu ist vom Eigentümer am selben Tag bestätigt („Ja“).
- **Neben den Balken** auf Tablet und Handy stehen Beginn und Ende („19:13–19:38“), bisher nur „bis 19:38“, in der Liste dagegen 19:13. Ist es dafür zu eng, bleibt der Beginn, und erst wenn der Name alle Zeilen
  braucht, fällt auch er weg. Auf dem Handy darf ein Name dafür vier Zeilen haben, wo Platz ist. Solange sich ein Balken bewegt, steht die Uhrzeit nur auf dem Schild daneben.
- **Herausnehmen** steht mit der Uhrzeit da, zu der die Zeit um ist (`um`), bisher eine Minute davor. Diese Minute hält der Plan weiter für den Handgriff frei, und ab dann heißt er „jetzt dran“. Kommt etwas genau zum
  Servieren heraus, steht es weiter davor. Auch „noch 8 Min.“ zählt bis zum Ende des Balkens.
- **In Folie statt im Ofen** (`ersatz: 'folie'`) heißt auch im Kalender so. Beim Ende stand „Aus dem Ofen nehmen“, jetzt „Aus der Folie nehmen“.
- **Regel:** Welche Uhrzeit an einem Schritt steht, sagt `um` aus `baueSchritte`; `von` ist, ab wann jemand die Hände braucht. Ein Test in `planAnsicht.test.js` vergleicht beide Ansichten am Wildmenü, allein und zu zweit.
- **Geprüft:** `planAnsicht.test.js`, `kalenderTexte.test.js`, `AblaufTag.test.js`; dazu alt gegen neu an 1.158 Zufallsplänen (25.383 Schritte): dieselben Blöcke und Kennungen für die Haken,
  jede Uhrzeit und jeder Name wie im Kalender. Bilder vorher und nachher auf Rechner, iPhone (auch dunkel) und Tablet quer und hochkant. Echte Geräte und ein echtes Menü sind nicht geprüft.

**Nachtrag 28.12.2026 (Tech-Check B6):** Den Rückfall für Safari vor 16.2, das keine Farben mischt (weiße Blöcke mit farbigem Rand), gibt es nicht mehr. Die App setzt iOS 16.4 voraus.

### Offen (Paket E)

1. **Abnahme auf echtem iPad und iPhone:** Safari zeichnet und scrollt anders als Chromium, vor allem Ziehen und Wischen auf den schmalen Balken und das Blatt gehören dort geprüft.
2. **Kleine iPads:** Bei 834 Punkten Höhe und zwei Personen passt „Danach“ oft erst nach dem Scrollen in den Bereich daneben. Uhrzeiten der Gänge und „Alle Schritte“ bleiben immer sichtbar.
3. **Lange Balken:** Hat etwas vor dem sichtbaren Ausschnitt begonnen, steht sein Name weiter oben. Neben dem Kalender steht es unter „Läuft allein“.
4. **iPhone zu zweit:** Eine Person hat rund 100 Punkte Breite, lange Namen enden mit „…“. Ganz stehen sie im Blatt, nach einem Tipp. Neben den Balken fehlt die Uhrzeit, wo mehreres fast zugleich beginnt (am
   Testmenü bei 6 von 11, allein bei einem). Auch sie steht nach dem Tipp da.
5. **Kleine iPhones:** Bei 375 × 553 (iPhone SE im Safari) bleiben mit Karte und fälligem Griff gut 120 Punkte vom Tag. Ohne die Leiste von Safari (App auf dem Home-Bildschirm) ist es mehr.
6. **Kurze Handarbeit ohne Uhrzeit:** Blöcke bis etwa zehn Minuten zeigen im Kalender nur ihren Namen, der Beginn ist an der Stundenlinie abzulesen und steht nach einem Tipp da.

## Nach Heiligabend, Paket F: Mise en Place (gehört zu Paket 10, PR 6)

**Ziel:** Vor dem Kochen steht im Ablauf Zeit, um Zutaten und Geräte bereitzustellen.

**Anlass:** Wunsch des Eigentümers vom 27.12.2026: „Ich hätte gerne in jedem Ablaufplan auch einen Schritt Mise en Place“. Bisher begann jeder Plan mit dem ersten Schnitt.

**Grenzen:** Ein Schritt je Ablauf am Menü, keiner im Ablaufprofil eines Rezepts. Schneiden bleibt ein eigener Block. Functions und Firestore-Regeln ändern sich nicht. `PLAN_VERSION` steigt auf 9,
`REGEL_STAND` auf 3. „Meine Mise en Place“ (private Listen) hat damit nichts zu tun.

### Entschieden (Paket F)

Beim Bauen festgelegt und vom Eigentümer noch nicht bestätigt:

| Thema | Umsetzung |
|---|---|
| Was sie ist | Eine Aufgabe wie die eigenen, die die App selbst anlegt (`automatisch`): ziehen, ändern, abhaken, löschen. Gelöscht bleibt sie weg, auch nach „Neu berechnen“; „+ Aufgabe“ schlägt sie wieder vor. |
| Wo sie liegt | **Abgelöst durch Paket H.** Direkt vor dem Kochbeginn. Zwei Stunden ohne Handarbeit trennen den Tag in Teile, und es zählt der mit der meisten: Sie gehört vor den Abend, nicht vor die Creme am Mittag. |
| Vortag | **Abgelöst durch Paket H.** Dort liegt sie nur, wenn am Tag des Essens in keinem Teil 15 Minuten Handarbeit bleiben. |
| Wunsch, keine Grenze | Ihretwegen scheitert kein Plan, und es ist nie zu spät. Ist kein Platz, fehlt sie, und der Plan sagt „Nicht eingeplant, weil kein Platz ist“. Der erste Handgriff lässt sich trotzdem frei ziehen. |
| Dauer | Faustregel, nicht gemessen: eine halbe Minute je Zutat (seit Paket H nur, was bereitstehen muss), auf 5 Minuten aufgerundet, 5 bis 30 Minuten, zu zweit die Hälfte. Wer sie ändert, behält seine. |
| Text | „Zutaten und Geräte bereitstellen, abwiegen. Gekühltes bleibt im Kühlschrank.“ (seit Paket H „Zutaten, Vorbereitetes und Geräte …“) |
| Bestehende Pläne | bekommen sie mit „Neu berechnen“. Die App bietet es an, solange das Kochen nicht begonnen hat. |

### Stand Paket F

| PR | Inhalt | Stand |
|---|---|---|
| Paket F | `mise.js`, Bezug `kochbeginn`, Vorlage und Ziel „Kochbeginn“ im Aufgabenfenster; Texte de/en/fr | PR #3961 gemergt 27.12.2026 (Merge 82f7c05), Deploy-Lauf 2324 erfolgreich |

### Umsetzungsnotiz Paket F (27.12.2026)

- **`mise.js`** legt sie an und passt Minuten und Personen bei jeder Rechnung an, solange sie `automatisch` ist. Ob ein Plan sie bekommt, sagt sein `regelStand`: Ist er 3 und sie fehlt, hat sie jemand gelöscht.
- **`kochbeginn` in `bezug.js`:** Wo das Kochen losgeht, zeigt erst der fertige Plan. Deshalb kommt sie als Letzte hinein (`planeMitFestem`), dicht davor oder so, dass das Kochen höchstens 30 Minuten rückt. Der
  Prüfer verlangt nur, dass sie vor dem ersten Gang fertig ist.
- **Länger:** Anders als bei jedem anderen Schritt bleibt ihr Ende stehen, sie fängt früher an (`lieberUm` in `dauer.js`). Hat sie schon begonnen, wartet das Kochen, zu zweit auch das der zweiten Person.
- **Fiel das Kochen aus** („Ab jetzt neu berechnen“, am Vortag nichts geschafft), kommt auch sie noch einmal (`fielAus` in `eigenes.js`).
- **Vortag:** „Schritte vom Vortag sind nicht abgehakt“ zählt eigene Aufgaben nicht mehr mit, „Vortag erledigt?“ fragt ja nur nach Rezepten.
- **Zu zweit:** Die Karte nennt bei dem, was beide tun, keine einzelne Person mehr. Auf dem Tablet stand „Person 1“ über „beide“; bisher kam das nur bei eigenen Aufgaben für zwei vor.
- **Gemessen** an zufälligen Menüs aus den 269 Rezepten mit Ablauf: Von 1.800 gehen 1.074 auf, in 1.073 liegt sie im Plan, in 1.071 direkt vor dem Kochen, einmal fehlt der Platz (Beginn um 8 Uhr). Das Kochen
  beginnt in 4 später (1 bis 15 Minuten), in 33 rückt überhaupt ein Schritt, höchstens um 15 Minuten. Mit Vortag 373 Pläne, alle mit ihr, 31-mal am Vortag. Der Prüfer beanstandet keinen. Rechenzeit im
  Median 25 statt 20 ms.
- **Kurz vor dem Kochen geplant** (210 Pläne, je viermal): „Zu spät“ steht genau so oft da wie ohne sie. Fünf Minuten vor Beginn bleibt sie in 149 von 201 Plänen, das Kochen beginnt meist 5 Minuten später.
- **Geprüft:** `mise.test.js`, dazu die Zufallstests mit Aufgaben am Kochbeginn und die Ansichten; zu 16 Regeln je eine Gegenprobe, ob ein Test rot wird, wenn sie fehlt. Bilder auf Handy, Rechner und Tablet quer.
  Neu in `scripts/screenshots/capture.js`: `menue-ablauf-mise`, `-mise-kalender` und `-tag-mise`.

### Offen (Paket F)

1. ~~Abnahme: Stimmen Ort und Dauer am echten Menü?~~ Der Ort stimmte nicht, siehe Paket H. Gezählt wird seitdem nur, was bereitstehen muss.
2. ~~Was genau bereitsteht.~~ Erledigt mit Paket H.
3. **Mehrere Kochtage:** Es gibt einen Schritt je Plan, auch wenn die Vorbereitung über mehrere Tage geht (Paket G). Wer am Vortag viel kocht, legt sich dort selbst eine an.
4. **Ältere App-Stände** können neue Pläne nicht lesen, bis die Seite neu geladen ist (`PLAN_VERSION` 9, seit Paket G 10, seit Paket H 11, mit dessen PR 2 12).

## Nach Heiligabend, Paket G: Vorbereitung über mehrere Tage (gehört zu Paket 10, PR 6)

**Ziel:** Am Plan einstellen, über wie viele Tage vor dem Essen die Vorbereitung geht. Der Planer verteilt die Arbeit dann von selbst darauf, soweit das Essen es erlaubt.

**Anlass:** Auftrag des Eigentümers vom 27.12.2026: „Ich möchte bei der Ablaufplanung eines Menüs definieren können über wie viele Tage die Vorbereitung läuft. Die Ablaufplanung soll dann automatisch
auf die Vortage Aufgaben verteilen, wenn dies möglich ist“. Bisher wählte man Rezept für Rezept aus, was am Vortag dran ist, und es gab nur diesen einen Tag davor.

**Grenzen:** Wartestufen, Regeln für Rohes und Nachtruhe gelten unverändert, mehr Tage heben keine Frist auf. Ohne eingestellte Tage bleibt jeder Plan, wie er war. Kein neuer Löser, keine Änderung an
Functions. `PLAN_VERSION` steigt auf 10, `REGEL_STAND` bleibt 3.

### Entschieden (Paket G)

| Thema | Entscheidung |
|---|---|
| Der Planer verteilt selbst (27.12.2026, Eigentümer, Auftrag oben) | Löst „Von sich aus kocht der Planer nie am Vortag“ ab. Das gilt nur noch, solange keine Tage eingestellt sind, und das ist die Vorgabe. |

Beim Bauen festgelegt und vom Eigentümer noch nicht bestätigt:

| Thema | Umsetzung |
|---|---|
| Wie viele Tage | Keiner bis drei. Am dritten bleibt fast nie etwas übrig, was sich so lange hält (Umsetzungsnotiz). |
| Wunsch, keine Grenze | Daran scheitert kein Plan. Passt nicht alles auf die Tage davor, bleibt der Rest am Tag des Essens, und der Plan sagt es. Eigene Aufgaben gehen der Vorbereitung vor, die Vorbereitung der Mise en Place. |
| Nie früher als eingestellt | Außer etwas braucht so lange (eine Marinade), oder jemand zieht es selbst dorthin. Im Kalender steht immer mindestens der Vortag zur Wahl. |
| Wie verteilt wird | Zuerst kommt auf den Vortag, was dem Tag des Essens am meisten Handarbeit abnimmt, bis der Vortag voll ist. Dann rückt einzelnes weiter vor, trocken Haltbares zuerst, aber nur, wenn der vollere der beiden Tage dadurch mindestens 5 Minuten leerer wird. |
| Was am Tag davor fertig ist | Handarbeit, bevor um 22 Uhr die Nacht beginnt. Was allein läuft (köcheln, kühlen), muss dann nur begonnen haben. |
| Wie lange etwas wartet | Die Fristen bleiben: mit Rohem 24 Stunden, Gekochtes 36, Haltbares 48. Neu gelten sie auch über mehrere Schritte zusammen, sonst käme mit jedem Schritt und jedem Tag eine dazu: Rohes wartet zusammen höchstens 24 Stunden, bis es gart. Vorgekochtes ist, bis es noch einmal gart oder auf den Tisch kommt, zusammen höchstens so alt, als hätte jemand am Morgen des Vortags damit begonnen. Trocken Haltbares (Karamell, Nüsse) hat über mehrere Schritte keine Grenze. |
| Ausnahmen je Rezept | Ein Haken je Rezept, auch je verlinktem. Ohne Haken bleibt es am Tag des Essens. |
| Wenn die Tage vorbei sind | Wie bisher beim Vortag, jetzt für jeden Tag einzeln: Was dort dran war, gilt als fertig, bis jemand den Haken wegnimmt. Der Knopf nennt nur, wie viele Tage noch kommen. |
| Pläne von früher | Eine Auswahl „Am Vortag vorbereiten“ wird zu einem Tag, alle anderen Rezepte bleiben am Tag des Essens. |

### Stand Paket G

| PR | Inhalt | Stand |
|---|---|---|
| Paket G | Fenster „Vorbereitung“ mit Zahl der Tage, Handarbeit je Tag vor dem Rechnen und Haken je Rezept (`VorbereitungSheet.js` statt `VortagSheet.js`), Verteilung in `vortag.js`, so viel davon, wie aufgeht, in `planeAbend.js`, zwei neue Fristen in Modell und Prüfer, beide Kalender mit bis zu drei Tagen davor, `vorbereitung` und `wenigerVorher` am Plan (`PLAN_VERSION` 10, Firestore-Regel); Texte de/en/fr | PR #3963 gemergt 27.12.2026 (Merge 63ae3b8), Deploy-Lauf 2326 erfolgreich |

### Umsetzungsnotiz Paket G (27.12.2026)

- **`vortag.js`** entscheidet weiter allein. `fuerPlaner` sagt dem Planer je Abschnitt, wie viele Tage vorher er dran ist (`vortag: { a1: 2 }`), und ab wann ein Gericht überhaupt beginnen darf (`vorher` als
  Minute). Es tastet dafür nur ab, was Reihenfolge, Fristen und Nachtruhe übrig lassen; ob Hände und Geräte reichen, weiß erst der Planer. Die Vorschau im Fenster kommt aus derselben Rechnung.
- **`planeAbend.js`:** Fehlt dem Plan mit den Tagen davor etwas, das er ohne sie hätte, sucht er in höchstens sechs Versuchen, wie viel davon aufgeht: erst alles auf dem Vortag statt weiter vorn, dann nur
  noch ein Teil der Gerichte.
- **Älterer Fehler, dabei behoben:** Was allein läuft, rückt der Planer nach vorn, damit abends mehr Luft ist (`legeFrueher` in `planer.js`). War ein Rezept „am Vortag“ ausgewählt, konnte ein haltbarer Schritt,
  vor dem nichts anderes kommt, seit #3947 um bis zu 48 Stunden rücken, auch auf einen Tag, an dem sonst niemand in der Küche steht (nachgestellt; in 416 Zufallsplänen kam es nicht vor). Auf einen früheren Tag
  geht es jetzt nur, wenn es dort gleich nach dem Schritt davor weitergeht.
- **Auch behoben, im Bereich „Jetzt“ auf Tablet und Handy:** Kam der nächste Schritt an einem anderen Tag und ging es erst am Tag darauf weiter, standen unter „Danach“ nur Uhrzeiten (15:28 Uhr nach 21:26 Uhr).
  Jetzt steht der Tag dabei.
- **Gleich geblieben:** Ohne Tage sind 1.000 von 1.000 Zufallsmenüs bis aufs Zeichen gleich mit `main` (0114e94).
- **Gegen die bisherige Auswahl** (alle Rezepte am Vortag): Wo beide aufgehen (311 Menüs), bleibt gleich viel Handarbeit am Tag des Essens (einmal 31 Minuten mehr). In 156 weiteren gab es bisher keinen
  Plan, weil der Vorabend nicht reichte, jetzt schon; umgekehrt nie. Die neuen Fristen über mehrere Schritte hielten die bisherigen Pläne schon ein (416 Pläne).
- **Was die Tage bringen** (483 Zufallsmenüs, die ohne sie aufgehen): Alle gehen auch mit ein, zwei und drei Tagen auf, der Prüfer beanstandet keins. Mit einem Tag sinkt die Handarbeit am Tag des Essens um
  29 %. Der zweite nimmt nur noch dem Vortag etwas ab (18 %), in 143 Menüs liegt dort überhaupt etwas, am dritten in 20. Hielte Gekochtes 60 statt 36 Stunden, wäre der zweite Tag in 41 statt 31 % der
  Menüs gefüllt, am Tag des Essens änderte sich nichts (Hälfte der Menüs).
- **Vorschau und Plan** weichen in 2 von 183 Menüs voneinander ab, um 35 und 37 Minuten Handarbeit.
- **Rechenzeit** (Node, ein Container): verteilen höchstens 28 ms, planen höchstens 0,2 Sekunden. Der Code der Menüseite wächst um 8 kB (gzip), weil die Vorschau dieselbe Rechnung wie der Planer braucht;
  beim Start der App lädt nichts mehr als bisher.
- **Geprüft:** `vortag.test.js`, `stufen.test.js`, `VorbereitungSheet.test.js`, `MenueAblauf.test.js`, `AblaufKalender.test.js`, `AblaufTag.test.js`, dazu die Zufallstests mit Tagen, Verschieben und neuer Rechnung
  unterwegs. Bilder: `menue-ablauf-vorbereitung` (auch `-danach`, `-plan`, `-kalender`) und `menue-ablauf-tag-vortag`, hell und dunkel, am Rechner, auf Tablet und Handy; die neuen Beschriftungen auch auf
  Französisch. Alles in Chromium gegen die Emulatoren.

### Offen (Paket G)

1. **Abnahme am echten Menü:** Gerechnet ist mit Zufallsmenüs und dem Wildmenü der Bildschirme, echte Ablaufprofile standen beim Bauen nicht zur Verfügung. Ein echtes iPad oder iPhone ist nicht geprüft.
2. **Der zweite und dritte Tag bleiben oft leer:** Gekochtes hält 36 Stunden, Haltbares 48. Pizzateig oder Plätzchen drei Tage vorher gehen deshalb weiter nicht. Dafür bräuchte es längere Fristen oder eine
   weitere Stufe im Ablaufprofil. Erst auf Wort des Eigentümers.
3. **Tageszeit:** Auch an den Tagen davor liegt alles so spät wie möglich vor 22 Uhr, die Marinade zum Beispiel um 21:26 Uhr. Eine Wunschzeit („abends bis 20 Uhr“, „samstags ab 10 Uhr“) gibt es nicht; ziehen
   im Kalender geht.
4. **Mise en Place** steht nur am Tag des Essens (Offen, Paket F, Punkt 3).
5. **Einkaufen bis** (Paket 10, PR 5) muss sich nach dem ersten Vorbereitungstag richten.
6. **Vorschlag, wie viele Tage sich lohnen,** gibt es nicht. Das Fenster zeigt die Handarbeit je Tag, bevor gerechnet wird.

## Nach Heiligabend, Paket H: Mise en Place nach allen Vorbereitungen, mit Liste (gehört zu Paket 10, PR 6)

**Ziel:** Die Mise en Place ist der letzte Punkt vor dem Abend und sagt, was dafür bereitstehen muss.

**Anlass:** Auftrag des Eigentümers vom 27.12.2026: „Es gibt jetzt einen Punkt Mise en Place in der Ablaufplanung. Diese soll aber der letzte Punkt vor dem Abend sein, also nach ALLEN Vorbereitungen. Sie soll
auch auflisten, welche Zutaten und Teilerzeugnisse bereitgestellt werden müssen.“ Seit Paket F lag sie vor dem ersten Handgriff.

**Grenzen:** PR 1 ändert nichts an Functions, Firestore-Regeln oder Ablaufprofilen. `PLAN_VERSION` steigt auf 11, `REGEL_STAND` auf 4. PR 2 und PR 3 siehe unten. Einkaufsliste und „Meine Mise en Place“ (private Listen) haben damit
nichts zu tun.

### Entschieden (Paket H)

| Thema | Entscheidung |
|---|---|
| Lage (27.12.2026, Eigentümer, Auftrag oben) | Nach allen Vorbereitungen, als Letztes vor dem Abend. |
| Liste (27.12.2026, Eigentümer, Auftrag oben) | Zutaten und Teilerzeugnisse, die bereitstehen müssen. |
| Namen (28.12.2026, Eigentümer) | „Im Mise en Place steht jetzt immer die Beschreibung des Ablaufplanungsschritts: Parmesanchips entfetten statt Parmesanchips, Sud einkochen lassen statt Suppensud. Das soll geändert werden“ |
| Eigene Zeilen (28.12.2026, Eigentümer) | „Mise en Place soll Checkboxen bekommen und einzelne Mise en Place Zeilen sollen editierbar und löschbar sein. Änderungen sollen permanent gespeichert werden, so dass zukünftig auf die editierten Beschreibungen zurückgegriffen wird“ |
| Löschen einer Zeile (28.12.2026, Eigentümer) | „Bitte als Swipe Delete umsetzen und nicht als x Delete“. Gilt auf allen Geräten, auch am Rechner. |

Beim Bauen festgelegt und vom Eigentümer noch nicht bestätigt:

| Thema | Umsetzung |
|---|---|
| Was Vorbereitung ist | Jeder Schritt, dessen Ergebnis laut Wartestufe bis zum Abend stehen darf (`kuehl`, `vortag`, `haltbar`), und alles, was davor nötig ist, auch über verlinkte Rezepte. Das Andünsten für die fertige Suppe gehört also dazu, das Erwärmen nicht. |
| Der Abend | beginnt mit dem ersten Schritt danach. Folgt auf ihn zwei Stunden lang nichts, zählt erst der nächste: Der Braten am Nachmittag im Ofen ist noch nicht der Abend. |
| Was allein läuft | darf während ihr noch laufen (Rotkohl köchelt, Creme steht kalt). Begonnen hat es dann schon. |
| Vortag | Sie liegt immer am Tag des Essens, auch wenn fast alles vorher getan ist. Ziehen lässt sie sich weiter dorthin. |
| Zu wenig Zeit | Die Vorbereitung rückt dafür bis zu einer Stunde nach vorn. Reicht das nicht, darf der Abend während ihr beginnen, dann etwas von der Vorbereitung danach kommen. Ganz ohne Platz fehlt sie, wie bisher. Kein Plan scheitert daran. |
| Teilerzeugnisse | **Benennung abgelöst durch PR 2, siehe unten.** Sie hießen nach dem Schritt, der sie fertig gemacht hat („Feldsalat putzen, Orangen filetieren“, bei mehreren Schritten „Fertig bis ‚Pürieren‘“). Geblieben ist „vorbereitet“ oder „vorbereitet, im Kühlschrank“. Was noch auf dem Herd oder im Ofen ist, steht nicht da. |
| Zutaten | nur die für Schritte, die noch kommen, in den Mengen des Abends. Ist ein Teil schon verarbeitet, steht „(Rest)“ ohne Menge. Was sich keinem Schritt zuordnen lässt, steht eigens da, damit nichts still fehlt. |
| Dauer | wie bisher eine halbe Minute je Eintrag, aber nur noch für das, was in der Liste steht. |
| Wo sie steht | Ist die Mise en Place dran, offen auf der Karte und im Bereich „Jetzt“; in der Liste der Schritte und im Fenster des Kalenders zum Aufklappen. |
| Rezept nicht geteilt | Wer eines nicht lesen darf, sieht das Vorbereitete und einen Satz, warum die Zutaten fehlen. |
| Bestehende Pläne | bekommen Lage und Liste mit „Neu berechnen“. Die App bietet es nur an, wenn die Mise en Place nicht gelöscht ist. |
| Änderungen an Zeilen (PR 3) | stehen am Rezept und gelten damit in jedem künftigen Menü mit diesem Rezept, für alle, die es lesen. Ändern und entfernen darf, wer das Rezept ändern darf (Autor und Admin). |
| Haken an Zeilen (PR 3) | stehen am Menü und gelten nur dort, wie die Haken an den Schritten. Setzen darf sie, wer das Menü planen darf. Sie erledigen den Schritt „Mise en Place“ nicht von selbst. |
| Menge (PR 3) | Wer nur den Namen ändert, behält die Menge aus dem Rezept, auch bei anderer Personenzahl. Wer auch die Menge ändert, dessen Menge wächst mit den Portionen, bis sich diese Zutat im Rezept ändert. |
| Zurück (PR 3) | Feld leeren stellt den ursprünglichen Text her. Unter jedem Gericht holt „1 entfernte Zeile zurückholen“ Entferntes zurück. |

### Stand Paket H

| PR | Inhalt | Stand |
|---|---|---|
| Paket H | `vorbereitung.js`, neue Lage in `bezug.js` und `verschieben.js`, Liste (`miseListe.js`, `zutatImText.js`, `AblaufMiseListe.js`), je Abschnitt `nach`, `rezepte`, `vorarbeit`, `schneiden` am Plan; Texte de/en/fr | PR #3967 gemergt 28.12.2026 (Merge 2004cdc), Deploy-Lauf 2327 erfolgreich |
| Paket H, PR 2 | Namen der Teilerzeugnisse: eigene Frage an die KI nach dem Schätzen und beim Nachtragen (`ablaufNamen.js`), `ergebnis` am Abschnitt und am Plan (`PLAN_VERSION` 12), bis dahin der Name aus dem Kurztext | PR #3968 gemergt 28.12.2026 (Merge aec5e1c), Deploy-Lauf 2331 erfolgreich |
| Paket H, PR 3 | Kästchen, Stift und Löschen je Zeile; eigene Texte und Entferntes am Rezept (`miseZeilen`), Haken am Menü (`ablaufHaken`); `miseZeilen` bleibt aus Freigabe-Links heraus (Functions) | PR #4003 gemergt 28.12.2026 (Merge b8c9fc9), Deploy-Lauf 2366 erfolgreich |

### Umsetzungsnotiz Paket H (27.12.2026)

- **Lage:** `kochbeginn` in `bezug.js` fragt `vorbereitung.js` statt der Uhr. Die Aufgabe bleibt ein Wunsch und kommt als Letzte in den Plan; damit sie nach der Vorbereitung liegt, sagt `aendern.js` der Suche, was vor
  ihr fertig sein soll (`nachVorbereitung`, `zuerst` in `suche.js`). Dasselbe gilt, wenn sie jemand selbst anlegt (`aufgabe.js`) oder sie mitwandert (`mitziehen.js`).
- **Liste:** `bereitZurMise` rechnet bei jeder Anzeige aus dem Plan und den Rezepten. Zieht jemand einen Schritt oder die Mise en Place, stimmt sie weiter; am Plan steht sie nicht, auch keine Zutat.
- **Zutat zu Schritt:** Das Ablaufprofil kennt keine Zutaten. `zutatImText.js` vergleicht deshalb Wörter: Mehl meint „200 g Weizenmehl“, „salzen“ meint Salz, „die restliche Butter“ den Rest. Kein Modell, kein
  Wörterbuch, also nicht immer richtig. Im Zweifel steht etwas zu viel da, und unter der Liste steht, woher sie kommt.
- **Gemessen** an 260 Zufallsmenüs, 141 davon gehen auf, in allen liegt sie im Plan: in 138 nach allen Vorbereitungen, in 3 ist es dafür zu eng. In keinem beginnt der Abend während ihr. Der Tag fängt in 113 gleich
  früh an, in 26 bis zu 30 Minuten früher, in 2 noch früher. Der Prüfer beanstandet keinen. Rechenzeit für alle zusammen 3,8 statt 2,7 Sekunden ohne sie.
- **Vereinfacht:** `fielAus` in `eigenes.js` ist weg. Beim Neuberechnen von vorn kommt die Mise en Place noch einmal, außer jemand hatte sie auf einen Tag davor gezogen.
- **Geprüft:** `vorbereitung.test.js`, `miseListe.test.js`, `zutatImText.test.js`, `miseZufall.test.js`, dazu `mise.test.js` und die Ansichten. Bilder auf Rechner, Handy (auch
  dunkel) und Tablet, neu `menue-ablauf-mise-liste` und `menue-ablauf-tag-mise-blatt`; das Wildmenü der Bildschirme hat dafür Zutaten und Rezepttexte bekommen.

### Umsetzungsnotiz Paket H, PR 2 (28.12.2026)

- **Name statt Schritt:** Je Abschnitt steht im Ablaufprofil `ergebnis` (de/en/fr): was danach daliegt, so wie man die Schüssel beschriften würde. Eine eigene, kleine Frage an die KI (Modell der Aufgabe `import`),
  kein Feld mehr in der Schätzung. So bekommen auch vorhandene und bestätigte Abläufe Namen, ohne dass sich Minuten, Stufen oder Bestätigung ändern. Das Feld ist freiwillig, `SCHEMA_VERSION` bleibt.
- **Wann gefragt wird:** nach jedem Schätzen und Ergänzen in der Restzeit, sonst mit dem Knopf „Ablaufprofile nachtragen“ (Einstellungen, KI). Er benennt, was auf dem aktuellen Stand der Anweisung ist, und schätzt
  dafür nichts neu; alles Ältere bekommt die Namen seit Paket I mit der neuen Schätzung oder Ergänzung. Misslingt die Frage, gilt der Ablauf ohne Namen.
- **Ohne Namen:** Im deutschen Kurztext steckt das Ding oft vorn („Parmesanchips entfetten“). `ergebnisText` nimmt es nur, wenn es sicher eines ist, sonst steht da „Ergebnis von ‚Mit Wein ablöschen‘“. Für Englisch und
  Französisch gibt es diesen Weg nicht.
- **Am Plan** steht der Name ohne Rezepttitel: Wo er darin vorkäme, steht `{gericht}`, und die Ansicht setzt ihn nur für Leute ein, die das Rezept lesen dürfen. Der Plan gilt weiter, wenn nur Namen dazukommen
  (`profilHash` kennt sie nicht); in einen bestehenden kommen sie mit „Neu berechnen“.
- **Gemessen** an allen 269 Abläufen (1313 Abschnitte, Stand 27.12.2026): Jeder bekam einen Namen, im Median 17 Zeichen, höchstens 38. Einer war auch nach Vorschrift nichtssagend („Gehackte Zutaten“), vereinzelt gibt
  es Tippfehler („Lebkuchendteig“). Eine Anfrage je Rezept, im Median 2,5 Sekunden, höchstens 8,5. Der Weg über den Kurztext trägt 1001 der 1313 Abschnitte. Geschrieben wurde dabei nichts.
- **Geprüft:** `ablaufNamen.test.js`, `index.ablaufprofil.test.js`, `anzeige.test.js`, `menuePlan.test.js`, `miseListe.test.js`, `MenueAblauf.test.js`; Bilder auf Rechner, Tablet und Handy, hell und dunkel.

### Umsetzungsnotiz Paket H, PR 3 (28.12.2026)

- **Am Rezept** steht `miseZeilen`, je Zeile ein Eintrag: anderer Text, eigene Menge oder „weg“. Der Schlüssel ist bei Zutaten der Name ohne Menge, bei Teilerzeugnissen ihr deutscher Name (vor „Ablaufprofile
  nachtragen“ der Kurztext des Schritts; beide werden gefunden). Aufbau und Regeln nur in `miseZeilen.js`, geschrieben nur mit `saveRecipeMiseZeile`, immer nur der eine Eintrag und ohne `updatedAt`.
- **Sonst ändert sich wenig:** `PLAN_VERSION`, Ablaufprofil und Hash kennen das Feld nicht, ein Plan veraltet davon also nicht. Nur die Dauer der Aufgabe zählt Entferntes bei der nächsten Rechnung nicht mehr mit.
  Zutaten und Einkaufsliste des Rezepts bleiben, wie sie sind. Firestore-Regeln sind unverändert, die Regel-Tests prüfen das Feld jetzt mit.
- **Haken** tragen die Kennung `mise|…` in `ablaufHaken` und gelten wie dort nur für das Datum des Menüs. Oben steht „Das muss bereitstehen (2 von 15)“.
- **Bedienung:** Stift zum Ändern, Wischen nach links zum Entfernen, kein × (Ausnahme in `AGENTS.md`). Am Rechner geht das Wischen mit gedrückter Maustaste oder die Taste Entf auf Kästchen oder Stift; dafür kann
  `useSwipeToDelete` jetzt `mouse: true`. Der Satz unter der Liste sagt, wie es geht. Entfernen lässt sich sechs Sekunden lang rückgängig machen. Enter oder ein Tipp daneben speichert, Escape verwirft. Ließ sich etwas nicht speichern,
  steht die Zeile wieder wie vorher da, mit „Noch einmal versuchen“.
- **Geprüft:** `miseZeilen.test.js`, `miseListe.test.js`, `MenueAblauf.test.js`, `recipeFirestore.test.js`, `rezeptAusgabe.test.js`, `schreibrechte.test.js` (Regeln); Bilder auf Rechner, Handy und Tablet, hell und
  dunkel, neu `menue-ablauf-mise-zeilen` und `menue-ablauf-mise-kalender-fenster`. Auf einem echten Gerät ist nichts geprüft.

### Offen (Paket H)

1. **Abnahme am echten Menü:** Die Zuordnung der Zutaten ist mit erfundenen Rezepttexten geprüft, nicht mit den echten.
2. **Zutaten je Abschnitt** kennt das Ablaufprofil weiter nicht, die Zuordnung kommt aus dem Rezepttext. Wie die Namen (PR 2) ließen sie sich eigens erfragen, ohne neue Schätzung. Erst auf Wort des Eigentümers.
3. **Sprache:** Die Zutaten stehen in der Sprache des Rezepts, auch wenn die App englisch oder französisch ist.
4. **Geräte** (Pfanne, Bräter, Bretter) nennt die Liste nicht.
5. **Namen im Bestand** kommen mit dem Lauf aus Paket I; bestehende Menüs danach neu berechnen. Bis dahin gilt der Name aus dem Kurztext.
6. **Eigene Texte (PR 3)** gelten in allen Sprachen gleich. Heißt die Zutat oder das Teilerzeugnis im Rezept später anders, gilt der eigene Text nicht mehr. Eine neue Version eines Rezepts fängt ohne eigene Texte an.
7. **Eigene Menge (PR 3)** wächst nur mit den Portionen, wenn sie vorn steht („250 g Butter“, nicht „Butter, 250 g“).
8. **Fremde Rezepte (PR 3)** lassen sich in der Mise en Place nur abhaken, nicht ändern. Wer das will, bräuchte eine eigene Ablage je Person. Erst auf Wort des Eigentümers.

## Nach Heiligabend, Paket I: Bessere Anweisungen für alle Abläufe (gehört zu Paket 10, PR 6)

**Ziel:** Was an der Anweisung für die KI besser wird, kommt bei allen Rezepten an, jetzt und nach jeder weiteren Verbesserung.

**Auftrag:** Nachtrag des Eigentümers zu „Paket I, PR 2“ vom 29.12.2026. Er ersetzt den Vorschlag „Ein Knopf ergänzt alle Abläufe“ (Paket A, Offen, Punkt 5). Der Hauptauftrag „Paket I“ lag beim Bauen
nicht vor und steht weder im Repo noch im Fahrplan; gebaut ist deshalb nur nach dem Nachtrag.

**Anlass** (BigQuery, 29.12.2026): 268 von 291 Rezepten haben einen gültigen Ablauf, 258 davon von vor Paket A, PR 2: 246 nur geschätzt, 12 bestätigt. „Ablaufprofile nachtragen“ übersprang sie alle, und von
welcher Anweisung ein Ablauf stammt, stand nirgends.

**Fertig, wenn**
1. ein Lauf alle älteren Abläufe auf den neuen Stand bringt und jede Bestätigung bleibt,
2. ein zweiter Lauf keinen KI-Aufruf auslöst,
3. der Text in den KI-Einstellungen dazu passt.

### Entschieden (Paket I, 29.12.2026, Eigentümer)

| Thema | Entscheidung |
|---|---|
| 1. Stand je Ablauf (Auftrag) | Jeder Ablauf merkt sich den Stand der Anweisung, mit dem er geschätzt oder ergänzt wurde. Vorhandene werden ohne KI eingeordnet. `SCHEMA_VERSION` und `HASH_KENNUNG` bleiben, ältere Abläufe gelten weiter. |
| 2. Älterer Stand, nur geschätzt (Auftrag) | Neu schätzen. Besteht die Antwort die Prüfung nicht, bleibt der alte Ablauf. |
| 3. Älterer Stand, bestätigt (Auftrag) | Nur ergänzen. Minuten und Bestätigung bleiben. |
| 4. Gemerkte Minuten (Auftrag) | Hat jemand in einem nur geschätzten Ablauf Minuten gemerkt („Fürs Rezept merken“), gilt Regel 3. Das Merken ist dafür seit PR 2 gekennzeichnet (`minutenGemerktAm`), im Bestand gab es noch keinen Fall. |
| 5. Ein Knopf (Auftrag) | „Ablaufprofile nachtragen“ macht das mit. Vorher zeigt er Anzahl je Gruppe und Kosten, am Ende die bestätigten Rezepte mit neuen Abschnitten. Er startet nur auf Tippen. |
| 6. Ein Versuch je Stand (Auftrag) | „Je Rezept und Stand höchstens ein Versuch, außer die KI war nicht erreichbar. Den Stand hebst du nur nach Rückfrage an und nennst mir vorher die Kosten.“ |
| 7. Im Menü (Auftrag) | steht bei Paket J, unten. |
| Bestätigt, aber nach der heutigen Prüfung ungültig („Ja go“) | Auch das schätzt der Lauf nie neu. Es steht am Ende in der Liste, entscheiden muss ein Mensch. |
| Ergänzungen und Namen („Ja go“) | Auch eine verworfene Ergänzung und verworfene Namen zählen als Versuch, sonst fragte ein zweiter Lauf sie wieder. |
| Rohes im Bestand („Ja go“) | Die Regel vom 22.12. (Wartestufen) gilt auch dort: gekühlt bis 12 Stunden, am Vortag 24, Hack und roh Gegessenes 6. Eigener Wert, keine amtliche Grenze. |
| Bestätigungen vom 21.12. („Ja go“) | Drei tragen noch Schema 1 und gelten seit den verlinkten Rezepten nicht mehr. Diese Rezepte werden neu geschätzt. |
| Reihenfolge („Ja go“) | Erst die Regeln (PR 2), dann die Anweisung für fertiges Warmes und den zerrupften Fior di Latte (PR 2b), dafür den Stand einmal anheben. Mergen und den Lauf starten tut der Eigentümer, den Lauf erst nach PR 2b. |

### Stand Paket I

| PR | Inhalt | Stand |
|---|---|---|
| Paket I, PR 2 | Stand der Anweisung an Ablauf und Fehlversuch (`ANWEISUNG_STAND` 2), Einordnung und Fälle in `ablaufStand.js`, Vorschau mit Kosten, Lauf nach den Regeln 2 bis 4, Ergebnisliste, Diagnose | PR #4067 gemergt 29.12.2026 (Merge c840a79), Deploy-Lauf 2431 erfolgreich |
| Paket I, PR 2b | Wartestufen von fertigem Warmem und Knusprigem, Vorbereitung, die nur als Eigenschaft im Schritt steht (Paket A, Offen, Punkt 9); `ANWEISUNG_STAND` 3 | PR #4071 (offen, Branch `claude/tender-meitner-o84ltz`) |
| Lauf über den Bestand | Einstellungen › KI, „Ablaufprofile nachtragen“, nach dem Deploy von PR 2b; danach Menüpläne neu berechnen | offen, Eigentümer |

### Umsetzungsnotiz Paket I, PR 2 (29.12.2026)

- **Einordnen ohne KI:** `arbeitFehlt` schreibt erst die Anweisung vom 25.12. Steht das Feld am Teil, ist er auf Stand 2, sonst auf 1 (`anweisungStandVon`). Modell und Datum reichen dafür nicht: Eine
  Bestätigung nennt kein Modell und kann jünger sein als die Schätzung, aus der sie stammt. Im Bestand kommen beide Wege bei allen 268 gültigen Abläufen zum selben Ergebnis.
- **Ein Ort für die Regeln:** `fallFuer` sagt je Rezept „neu schätzen“, „schätzen“, „ergänzen“, „nur benennen“ oder warum nichts zu tun ist. Vorschau und Lauf fragen dieselbe Funktion, vorher steht also da, was
  danach geschieht. Der alte `regelStand` mit seiner Ausnahmeliste (`brauchtNeuenVersuch`) ist damit weg.
- **Start nur mit Vorschau:** Der Lauf verlangt den Stand aus der Vorschau. Eine ältere App-Version im Cache kann ihn deshalb nicht starten, sie bekommt einen Satz, was zu tun ist.
- **Wer gewinnt:** Bestätigt jemand einen Ablauf oder merkt sich Minuten, während die KI antwortet, bleibt das stehen (`lastUpdateTime`); das Rezept zählt als fehlgeschlagen und ist beim nächsten Lauf dran.
- **Stand nur mit Absicht:** Ein Test (`ablaufStand.test.js`) hält den Fingerabdruck der Anweisungen und Antwortschemata zum Schätzen und Ergänzen fest. Ändert sich ein Wort, schlägt er an und erinnert an die
  Rückfrage. Die Frage nach den Namen gehört nicht dazu: Ihretwegen soll niemand alles neu schätzen.
- **Kosten:** Tokens je Rezept gemessen, Preis je Tag aus `GEMINI_MODELLE` (`preisAm`): `gemini-3.8-flash` kostet bis 31.12.2026 die Hälfte. Der Lauf nach PR 2 allein: 2,24 US-Dollar und 16 Minuten, ab Januar 4,49.
- **Während des Laufs** bleibt der Bildschirm an, und die App lädt keine neue Version (`useBildschirmWach`). Wer den Reiter verlässt, hält ihn nach der laufenden Seite an; „Fortsetzen“ macht dort weiter.
- **Probelauf** mit dem Export (nachgebaute Datenbank, erfundene KI-Antworten, nichts gespeichert): 246 neu schätzen, 22 schätzen, 12 ergänzen, 8 benennen, 3 nichts zu tun. Alle 21 bestätigten Abläufe behielten
  Minuten, Name und Datum, der zweite Lauf fragte nichts und schrieb nichts. Mit 20 % unbrauchbaren Antworten, 10 % Ausfällen und Bestätigungen mittendrin ging kein gültiger Ablauf verloren, und der nächste Lauf fragte
  nur die Ausfälle nach.
- **Probe mit der echten KI** (nichts gespeichert): 20 nur geschätzte Rezepte neu geschätzt, zweimal, dazu die 12 bestätigten ergänzt. Keine Antwort verworfen. Die neuen Minuten liegen in 16 von 20 näher an einer unabhängigen
  Zweitmeinung, in 3 gleich, in einem weiter weg. Beim Ergänzen kamen in 5 Rezepten 7 Abschnitte dazu.
- **Im Planer:** 200 zufällige Menüs mit drei Gängen aus diesen 20. Mit den alten Abläufen gehen 153 auf, mit den neuen alle. In den 153 fällt die Handarbeit in den letzten 30 Minuten vor den Gängen im Mittel von
  zusammen 33 auf 7 Minuten, dafür beginnt der Tag im Mittel eine Stunde früher (16:47 → 15:44 Uhr).
- **Geprüft:** `ablaufStand.test.js`, `index.ablaufprofil.test.js`, `geminiConfig.test.js`, `AblaufNachtragen.test.js`, `AblaufPruefen.test.js`; Bilder am Rechner (hell) und auf dem Handy (dunkel), neu `einstellungen-ki-ablauf-vorschau` und
  `einstellungen-ki-ablauf-ergebnis`. Mit der echten Function und auf einem echten Gerät ist nichts geprüft.

### Umsetzungsnotiz Paket I, PR 2b (29.12.2026)

- **Fertiges Warmes:** Die KI nannte es „vorgegart“, sobald danach noch ein Topf auf dem Herd stand, und damit durfte es in den Kühlschrank. Jetzt unterscheidet die Anweisung „noch nicht fertig“ von „nur noch warm
  gehalten“, und der Code sieht es am nächsten Abschnitt (`istNurNochWarm`: warm halten, ruhen, würzen, abschmecken und sonst nichts). Gebratenes wartet dann 5 Minuten, Gemüse zugedeckt 20.
- **Geröstetes Brot** (Bruschetta, Crostini, Toast, Burger) ist immer `sofort`, auch wenn die KI es „trocken“ oder „kalt angerichtet“ nennt (`istGeroestetesBrot` in `hoechsteStufen`). Über alle Abläufe und Proben greift das in 27
  Abschnitten, alle zu Recht. Brotwürfel, Brösel und frisch gebackenes Brot zählen nicht dazu. Eine halb gebackene Pizza wartet ebenfalls nie.
- **Nur als Eigenschaft genannt:** Die Anweisung verlangt auch für „zerrupften Fior di Latte“ eigene Handarbeit, und der Kurztext nennt die Zutaten statt „Zutaten vorbereiten“. `arbeitFehlt` prüft je Zutat (`nurAlsEigenschaft`,
  `schneidetAuch` in `handarbeit.js`) und bleibt ein Anlass für den zweiten Versuch und die Frage beim Ergänzen; verworfen wird deshalb nichts.
- **Zwei Funde aus der Probe:** Ein Rezept dreht Rehfleisch selbst durch den Wolf; die KI nennt es zu Recht Hackfleisch, die Prüfung verlangte „Fleisch“ und verwarf beide Versuche. Hackfleisch ist die strengere Gruppe und zählt
  jetzt, wenn keines in der Zutatenliste steht (`fehlendeGruppen`). Und Ei in Gebratenem galt manchmal als roh und durfte keine Minute warten; das stellt die Anweisung klar. Hollandaise, Carbonara und Tiramisu tragen `ei` weiter.
- **Gemessen mit der echten KI** (nichts gespeichert), Wartezeit im Median über dieselben 200 Zufallsmenüs wie bei PR 2:

  | Abschnitt | alter Bestand | Stand 2 (zwei Läufe) | Stand 3 |
  |---|---|---|---|
  | Butterschnitzel, gebraten | 3 Minuten | 99 und 74 | 0, höchstens 3 |
  | Knoblauchbrot, getoastet | 3 | 126 und 124 | 2 |
  | Crostini, belegt | 2 | 2 und 107 | 3 |
  | Menüs, die aufgehen | 153 von 200 | 200 | 200 |
  | Handarbeit in den letzten 30 Minuten vor den Gängen | 33 Minuten | 7 und 6 | 7 |

  Spargel wartet im Median weiter 93 Minuten, jetzt immer im Kühlschrank mit Aufwärmen vor dem Anrichten. Das ist die Regel für gegartes Gemüse.
- **Fior di Latte:** in 4 von 4 Pizzen eigene Handarbeit, vorher bei einer davon in 0 von 11 Läufen. An den 246 geschätzten Abläufen von vor PR 2 meldet die Prüfung in 27 statt 7 Rezepten eine fehlende Zutat, etwa 25 davon zu Recht; an den 21
  bestätigten keine neue, an den 20 neuen Schätzungen ebenfalls keine.
- **Abnahme an den bestätigten Abläufen** (Stufen entfernt und neu ergänzt): 55 von 57 Stufen wie vom Eigentümer bestätigt (96 %, am 22.12. waren es 95). Abweichungen: Raclette-Butter „Zutaten hacken“ `vortag` statt `kuehl`,
  Fächerkartoffeln „Thymian und Salz einrühren“ `kurz` statt `kuehl`.
- **Reihenfolge der Proben:** Die 20 Rezepte und die Abnahme liefen, bevor die letzten Halbsätze feststanden (Cocktails, warm halten, gebratenes Ei). Danach nachgemessen an 16 Schätzungen und 5 bestätigten Abläufen, die das
  betrifft; Butterschnitzel, Cocktail und Hollandaise gehen im Planer mit der späteren Antwort ein.
- **Kosten:** Eine Schätzung kostet mit Namen rund 0,9 US-Cent, eine Ergänzung 0,65. Der Lauf nach PR 2b: 247 neu schätzen, 22 schätzen, 21 ergänzen, 1 nichts zu tun, zusammen 2,55 US-Dollar und 16 Minuten, ab Januar 5,09.
  Die Proben für PR 2b haben 0,57 US-Dollar gekostet, mehr als die angekündigten 0,20, weil die Anweisung in mehreren Runden nachgeschärft wurde.
- **Probelauf** mit dem Export (nachgebaute Datenbank, erfundene KI-Antworten): Alle 21 bestätigten Abläufe behalten Minuten, Name und Datum, der zweite Lauf fragt nichts und schreibt nichts, kein gültiger Ablauf geht verloren.
- **Geprüft:** `ablaufprofil.test.js`, `handarbeit.test.js`, `ablaufErgaenzen.test.js`, `ablaufStand.test.js` und beide ganzen Testläufe. An der App ändert sich nichts, deshalb keine Bilder.

### Offen (Paket I)

1. ~~Fertiges Warmes und Knuspriges bekommt mit der Anweisung von Stand 2 zu lange Wartestufen.~~ Erledigt mit PR 2b.
2. **Nach dem Lauf** gelten gespeicherte Menüpläne mit neu geschätzten oder ergänzten Rezepten als veraltet und wollen „Neu berechnen“. Wer nur Namen bekommt, verändert keinen Plan.
3. **Bestätigte Abläufe mit neuen Abschnitten** stehen in der Liste, bis jemand sie wieder bestätigt. Ihre neuen Minuten sind geschätzt.
4. **Die Vorschau liest alle Rezepte und ihre Abläufe** (heute 582 Lesezugriffe je Tippen). Über 5.000 Rezepten hört sie mit einer Meldung auf.
5. **Aus dem Kühlschrank direkt auf den Herd:** Wartet eine Suppe oder Sauce gekühlt und kommt danach nur noch zum Abschmecken auf den Herd, rechnet der Plan dort allein die Minuten dieses Abschnitts, nicht das Heißwerden. Aufwärmen plant er
   nur vor Abschnitten ohne Gerät. Das ist seit den Wartestufen so und nicht gezählt.

## Paket J (noch nicht begonnen)

Der Auftrag liegt nicht vor. Vorab festgehalten (Eigentümer, 29.12.2026, Regel 7 aus dem Nachtrag zu Paket I, PR 2):

**„Kommt ein Gericht mit älterem Stand in ein Menü, gelten dort die Regeln 2 bis 4.“** Also: nur geschätzt wird neu geschätzt, bestätigt oder mit gemerkten Minuten wird nur ergänzt, und besteht die Antwort die Prüfung nicht, bleibt der alte Ablauf.

Was beim Bauen zu beachten ist:
- Heute nimmt das Menü jeden gültigen Ablauf, gleich von welchem Stand (`ohneSchaetzung` in `functions/handlers/ablaufprofil.js`). Was fehlt, sagt schon `fallFuer` (`functions/shared/ablaufStand.js`); angestoßen wird es in `schaetzen`
  (`src/hooks/useMenueAblauf.js`).
- Besteht eine Bestätigung die heutige Prüfung nicht mehr, verwirft der Weg über das Menü sie bei einer gültigen neuen Schätzung (`verwirftAutor`). Mit Regel 3 darf er das nicht mehr.
- Anzeigen löst weiter nie einen KI-Aufruf aus (Paket 10), und je Rezept und Stand bleibt es bei einem Versuch.
