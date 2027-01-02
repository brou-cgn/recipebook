# Vorhaben: Vorrat abziehen (Einkaufsliste)

Tracker nach `CLAUDE.md`. Hier steht, was entschieden, was erledigt und was offen ist.
Zu Beginn jeder Arbeit daran zuerst lesen, nicht auf alte Chats verlassen. Stand: 26.12.2026 (Paket 8, PR 1 bis 6 gemergt).

**Ziel:** Was jemand immer da hat, steht nicht mehr auf der Einkaufsliste, ohne dass er oder sie Mengen pflegt.

**Fertig, wenn:** Das Testmenü mit Reh, Kartoffeln, Rotkohl, Maronensuppe und Crème brûlée wird mindestens acht
Zeilen kürzer, und keine Zutat verschwindet still.

**Grenzen:** keine Mengen, kein Haltbarkeitsdatum, kein Barcode.

**Entwurf (Handy):** https://claude.ai/artifact/6FsKweWD86WLCQSe6AuAbs (Leinwand „Einkaufsliste: Habe ich immer da“,
fünf klickbare Zustände). Keine Mockups im Repo.

**Code:** `src/utils/einkaufsliste.js` (Zutaten sammeln, Zeilen mit IDs rechnen), `src/utils/ingredientUtils.js`
(Umrechnen und Zusammenfassen, nur Text), `src/utils/vorrat.js` (Grundzutaten, welche Zeile wohin gehört),
`src/hooks/useVorrat.js` und `src/utils/vorratFirestore.js` (Dokument `vorrat/{uid}`),
`src/hooks/useGemerkteListe.js` und `src/utils/einkaufslistenFirestore.js` (Haken, `users/{uid}/einkaufslisten/{listeId}`),
`src/hooks/useGemerktePortionen.js` und `src/utils/einkaufPortionen.js` (Portionen der angefangenen Liste),
`src/utils/einkaufVerweise.js` (verlinkte Rezepte in Menü, Liste und Event), `src/components/PortionenZeile.js` (Zeile im
Portionsfenster von Liste und Event),
`src/components/ShoppingListModal.js` (Fenster) mit `VorratFach.js` (Abschnitt) und `VorratAuswahl.js` (Frage und
„Auswahl ändern“). Die vier Wege zur Liste: `rezeptansicht/useEinkauf.js`, `MenuDetail.js`, `GroupDetail.js` (Liste),
`ConsumptionForm.js` (Event). Vorrat und Haken gehören zu `person`; ohne `person` (Gast, geteilte Ansicht) gibt es beides
nicht. `listeId` (`rezept_…`, `menue_…`, `liste_…`, `event_…`) sagt, zu welcher Liste die Haken gehören, `mitVorrat={false}`
schaltet beim Event nur den Vorrat ab.

## Entschieden (22.12.2026)

| Thema | Entscheidung |
|---|---|
| ID bis zur Liste | Die `ingredientID` fährt nur mit. Umrechnen und Zusammenfassen arbeiten weiter allein mit dem Text; Mengen, Wortlaut und Reihenfolge bleiben gleich. Eine Zeile ist `{ text, ingredientIDs }` und kennt die IDs aller Zutaten, aus denen sie entstanden ist; `null` steht für eine Quelle ohne ID. IDs werden nie nachträglich aus dem Text geraten. |
| Sicherheitsregel | Eine Zeile wandert nur in den Vorrat, wenn alle ihre Quellen eine Vorrats-ID haben. Zeilen mit einer Quelle ohne ID bleiben immer auf der Liste. |
| Vorrat je Person | Nicht je Haushalt: Die App kennt keinen Haushalt (nur Listen mit Mitgliedern und Folgen), den Einkauf teilt man über Bring!, und der Vorrat muss nur bei der Person stimmen, die die Liste erstellt. Nachteil: Zwei Personen pflegen doppelt. Haushalt lässt sich später nachrüsten. |
| Abschnitt „Habe ich immer da“ | Eingeklappt unten im Fenster, zwischen Liste und Fußzeile, immer sichtbar mit Anzahl und Namen. |
| Ein Tipp | Holt die Zutat nur für dieses Mal zurück, an ihren alten Platz, mit „Rückgängig“. Dauerhaft ändert man über „Auswahl ändern“. |
| Erstes Öffnen | 15 Grundzutaten sind vorgeschlagen und angewählt: Salz, Pfeffer, Zucker, Olivenöl, Weizenmehl, Honig, Gemüsebrühe, Pflanzenöl, Backpulver, Vanillezucker, brauner Zucker, Puderzucker, Muskat, Lorbeerblatt, Zimt. Bis zur Übernahme bleibt die Liste vollständig. |
| Bring! | Bekommt nur, was auf der Liste steht und nicht abgehakt ist. |
| Event | „Einkauf & Verbrauch“ zieht keinen Vorrat ab: Dort sind die Mengen groß, und eine fehlende Zutat fällt erst am Abend auf. |
| Erledigt | Eine Liste ist erledigt, wenn alles abgehakt ist oder jemand „Zurücksetzen“ tippt. Haken gelten je Person auf allen Geräten. |
| Wann Haken verfallen | Sobald die Liste andere Zeilen oder Mengen hat (Fingerabdruck über alle Zeilen, die Reihenfolge zählt nicht). Nicht nach Zeit; Haken von einem früheren Tag tragen dafür ihr Datum („Haken vom 19. Dezember“), weil Abgehaktes nicht an Bring! geht. Zeilen im Vorrat zählen nicht zum Erledigen. |
| „diesmal kaufen“ | Wird mit den Haken gemerkt und verfällt mit ihnen. „Zurücksetzen“ nimmt nur die Haken weg. |
| Portionen | Werden mit den Haken gemerkt, wenn sie von der Vorgabe (Rezept, Menü, Event) abweichen, und verfallen mit ihnen. Beim Öffnen sind sie voreingestellt, solange die Vorgabe dieselbe ist. Wer in der offenen Ansicht selbst etwas einstellt, geht vor. Ein Rezept ohne Portionsauswahl springt auf die gemerkten Portionen und sagt es oben in der Liste („Für 6 Portionen, wie zuletzt“). Ohne Haken merkt sich die App keine Portionen. |
| Verlinkte Rezepte | Alle vier Wege lösen sie auf. Menü, Liste und Event rechnen gleich: Die Zahl im Verweis sind Portionen des verlinkten Rezepts („1 Teil“ von 8 = ein Achtel), umgerechnet auf die gewählten Portionen; jedes verlinkte Rezept steht einmal im Portionsfenster. In Liste und Event geht es mit, wenn jemand dort die Portionen ändert, bis es selbst eingestellt wird. Beim Event zählen abgewählte Zutaten auch als Verweis nicht. |
| Löffel im Verweis | Nur wenn das verlinkte Rezept in ml angelegt ist (`portionUnitId` `ml`), zählt das Volumen: 1 Teelöffel = 5 ml, 1 Esslöffel = 15 ml (`ML_PER_VOLUME_UNIT`, auch cl, dl und l). Sonst zählt die Zahl, weil die App nicht weiß, wie viele Löffel eine Portion hat: „3 Esslöffel Pizzasauce“ bei 15 Portionen sind 3 Portionen, nicht 45. Gilt für Menü, Liste und Event. |
| Verlinkte Zutat im Rezept antippen | Das andere Rezept öffnet mit der Menge, die das erste gerade braucht, gerechnet wie die Einkaufsliste (Tech-Check P46, PR #3955, `faktorAusVerweis`), auch mit Bruchteilen („1 1/3 Portionen“). Eine Ausnahme: Nennt der Verweis keine Portionen (keine Menge, oder „200 ml“ von einem Rezept für 4 Portionen), bleiben die Portionen des Rezepts. Die Einkaufsliste rechnet dort weiter mit der Zahl, siehe Offene Punkte. |
| Verlinktes Rezept nicht zu finden | Steht mit Menge und Titel in der Liste, mit dem Vermerk „Rezept fehlt“ (gelöscht oder für diese Person nicht sichtbar), und geht auch an Bring!. In die Umrechnungstabelle kommt es nicht. |
| Zweistufige Verlinkungen | Soll es nicht geben (Eigentümer, 22.12.2026). Die Einkaufsliste löst sie nicht auf, die App verhindert sie aber auch nicht („Nein nicht verhindern“). |
| Zwei Geräte zugleich | Bis zum ersten eigenen Tipp folgt das Fenster dem anderen Gerät, danach führt das eigene; es gilt der letzte Tipp. |
| Große Mengen | Mehl und Zucker (Weizenmehl, Zucker, brauner Zucker, Puderzucker) bleiben ab 500 g auf der Liste, mit dem Vermerk „große Menge“. Ausdrückliches Ja des Eigentümers, obwohl es eine Mengenregel ist. Gezählt wird je Zutat über die ganze Liste, nach Portionen und Umrechnung; bei einem Bereich gilt die obere Grenze. Zeilen ohne Gewicht in g oder kg zählen nicht mit. |
| „Nicht jetzt“ | Gilt als Antwort (leere Auswahl): Die App fragt nicht bei jeder Liste erneut, „Auswahl ändern“ bleibt im Abschnitt erreichbar. Nur Schließen ohne Antwort fragt beim nächsten Mal wieder. |
| Geteilte Ansicht, Gäste | Kein Vorrat, die Liste bleibt vollständig. |
| Bearbeitete Zeile | Wer den Text einer Zeile ändert, behält sie auf der Liste: Danach ist nicht mehr sicher, dass die ID noch passt. |
| Arbeitsweise | Drei PRs, nur öffnen, nicht mergen: Ein Merge geht sofort live. |

## Stand der Umsetzung

| PR | Inhalt | Stand |
|---|---|---|
| 1 | ID läuft auf allen vier Wegen bis zur Liste mit, Ausgabe unverändert | PR #3930, gemergt 22.12.2026 (Merge fe7e170), Deploy-Lauf 2294 |
| 2 | Vorrat speichern, 15 Grundzutaten vorschlagen, Bring! bekommt nur den Rest, 500-g-Regel | PR #3932, gemergt 22.12.2026 (Merge 595a858), Deploy-Lauf 2295 |
| 3 | Haken merken, bis die Liste erledigt ist oder sich das Menü ändert | PR #3933, gemergt 22.12.2026 (Merge b30bada), Deploy-Lauf 2296 |
| 4 | Portionen mit den Haken merken | PR #3935, gemergt 22.12.2026 (Merge 6de11e2), Deploy-Lauf 2298 |
| 5 | Verlinkte Rezepte auch in Liste und Event, Hinweis bei einem Verweis ins Leere | PR #3938, gemergt 22.12.2026 (Merge 4c0e216), Deploy-Lauf 2301 |
| 6 | Tee- und Esslöffel im Verweis zählen in ml, wenn das verlinkte Rezept in ml angelegt ist | PR #3939, gemergt 22.12.2026 (Merge ae54537), Deploy-Lauf 2302 |

**Vergleich vorher/nachher (PR 1):** `src/components/Einkaufsliste.wege.test.js` öffnet die Liste auf allen vier Wegen
und vergleicht sie mit den Zeilen, die der Code vor dem Umbau (main `e6fa7c6`) ausgegeben hat. Wer die Ausgabe
absichtlich ändert, passt die erwarteten Zeilen dort an.

**Abnahme (PR 2):** Testmenü 46 → 34 Zeilen, die übrigen 12 stehen im Abschnitt; jede Zeile steht an genau einem Ort
(`src/utils/vorrat.test.js`, `ShoppingListModal.vorrat.test.js`, `Einkaufsliste.wege.test.js`). Sichtprüfung im Browser
gegen die Emulatoren mit den echten Regeln: `scripts/screenshots/run.sh --only einkaufsliste-vorrat-frage,…-zu,…-offen,…-zurueckgeholt`.
Nicht am echten Handy geprüft.

**Beim Merge von PR 2** gehen auch neue `firestore.rules` und eine geänderte Cloud Function live (`syncPublicProfile` löscht
`vorrat/{uid}` mit dem Konto).

**Abnahme (PR 3):** `src/components/ShoppingListModal.haken.test.js` (merken, verfallen, erledigt, zwei Geräte),
`rules-tests/einkaufslisten.test.js`; Sichtprüfung mit dem Bildschirm `einkaufsliste-haken`. **Beim Merge** gehen neue Regeln für
`users/{uid}/einkaufslisten` live, und `syncPublicProfile` löscht auch diese Haken mit dem Konto.

**Abnahme (PR 4):** `src/components/Einkaufsliste.wege.test.js` stellt auf allen vier Wegen andere Portionen ein, hakt ab, öffnet
neu und erwartet dieselbe Liste mit denselben Haken. Sichtprüfung mit dem Bildschirm `einkaufsliste-portionen`. Der Tipp auf die
Einkaufsliste liest jetzt erst den gemerkten Stand; kommt er nicht binnen 0,8 s, zählt, was das Gerät kennt. **Beim Merge** geht
eine erweiterte Regel für `users/{uid}/einkaufslisten` live (`portionen`, `vorgabe`).

**Abnahme (PR 5):** `src/utils/einkaufVerweise.test.js` und `src/components/Einkaufsliste.wege.test.js` (alle vier Wege, Portionen
nach dem Neustart). Sichtprüfung mit den Bildschirmen `einkaufsliste-verlinkt-liste-…` und `einkaufsliste-verlinkt-event-…`.
Beim Menü ändert sich dadurch eins: Ein Rezept auf 0 Portionen zieht sein verlinktes Rezept nicht mehr mit einer vollen Menge nach.

**Abnahme (PR 6):** `src/utils/einkaufVerweise.test.js`. Im Bestand ändern sich drei Verweise: Orange Noël (2 Teelöffel Glühweinsirup,
2 → 10 ml), Pera Navidad (1,5 Teelöffel, 1,5 → 7,5 ml) und Orangen-Vanillen-Crème mit Lebkuchen (3 Esslöffel
Zwetschgen-Chili-Karamell, 3 → 45 ml).

**Einführung der Einkaufsliste (02.01.2027, Branch `claude/youthful-babbage-2ubqjl`, Commit 12d5cd96, noch kein PR):**
Die Liste eines Rezepts oder Menüs hat am Handy eine geführte Einführung mit drei Schritten (abhaken, „Habe ich immer da“
aufklappen, „Bring!“), hinter dem Onboarding-Testmodus. Plan, Bau und Prüfung stehen in `docs/vorhaben/onboarding-videos.md`
(„Ablaufplan 14“). Was sie an diesem Code berührt: `useGemerkteListe` kennt eine Übung (Option `uebung`), in der Haken nur im
Fenster stehen und nichts geschrieben wird; `VorratFach` sagt mit `data-leer`, dass noch nichts gewählt ist; zwei Regeln in
`ShoppingListModal.css` gelten nur, solange die Einführung das Fenster zeigt. Ohne Einführung verhält sich die Liste wie
vorher.

## Zahlen (BigQuery-Export, 22.12.2026, 282 Rezepte)

- 40 Rezepte verlinken andere Rezepte (55 Zutaten). Stand 22.12.2026 zeigt kein Verweis ins Leere und keiner auf ein Rezept,
  das selbst verlinkt. Wer das nachzählt: Leerzeichen in der ID im Verweis entfernen, wie `decodeRecipeLink`; sonst gilt z. B.
  der „Wiener Boden“ in der Schwarzwälder Kirschtorte fälschlich als gelöscht.
- 2.841 Zutatenzeilen, davon 2.832 mit ID (99,7 %). Die 15 Grundzutaten machen 811 Zeilen aus (28,5 %).
- Testmenü, gerechnet mit der Standard-Umrechnungstabelle: 46 Zeilen, ohne Vorrat 34. Die gepflegte Tabelle steht nicht
  im Export; mit leerer Tabelle und anderen Rezeptvarianten waren es 10 bis 12 Zeilen weniger.

## Offene Punkte

- Der Vorrat lässt sich nur aus den 15 Grundzutaten zusammenstellen. Weitere Zutaten (Butter, Reis, Eier) brauchen eine
  Suche; Datenmodell und Regeln lassen sie schon zu (bis 200 IDs), und „Auswahl ändern“ behält sie.
- Verlinkte Rezepte, die in Portionen angelegt sind, aber in ml oder Löffeln verlinkt werden, rechnen weiter mit der Zahl:
  „200 ml Fischfond“ (Safransuppe) sind bei 4 Portionen 200 Portionen, „3 Esslöffel Apfel-Gewürz-Karamell“ und „2 Teelöffel
  Shio Tare“ sind 3 bzw. 2 von 4 Portionen. Abhilfe im Rezept: Portionen auf ml umstellen. Beim Basilikum-Pesto (2 Teelöffel,
  2 Teile, einmal ohne Menge) müssten dann auch die Verweise angepasst werden.
- Weg „Rezept“: Das Portionsfenster schlägt vom verlinkten Rezept die volle Menge vor (Pizza Margherita: 8 Teile Pizzateig statt 1)
  und beachtet die Menge im Verweis nicht. Schon immer so; Menü, Liste und Event schlagen die gebrauchte Menge vor.
- Im Menü geht ein verlinktes Rezept nicht mit, wenn jemand im Portionsfenster die Portionen ändert (in Liste und Event schon).
- Datenfehler: „1 gelbe Zucchini“ in „Parmigiana e Burrata“ trägt die ID `gelierzucker`.
- Am kleinsten Handy (320 × 568 px) verdrängt der aufgeklappte Abschnitt „Habe ich immer da“ die Liste ganz, und der Knopf
  „Bring!“ ist abgeschnitten (gesehen am 02.01.2027 beim Prüfen der Einführung, an der laufenden App gegen die Emulatoren; bei
  375 px in Ordnung). Nicht behoben; dem Eigentümer als Frage vorgelegt (`docs/vorhaben/onboarding-videos.md`, „Nebenbefunde“,
  Frage 64).
