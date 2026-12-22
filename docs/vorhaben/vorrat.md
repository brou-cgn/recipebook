# Vorhaben: Vorrat abziehen (Einkaufsliste)

Tracker nach `CLAUDE.md`. Hier steht, was entschieden, was erledigt und was offen ist.
Zu Beginn jeder Arbeit daran zuerst lesen, nicht auf alte Chats verlassen. Stand: 22.12.2026 (Paket 8, PR 1 und 2 umgesetzt).

**Ziel:** Was jemand immer da hat, steht nicht mehr auf der Einkaufsliste, ohne dass er oder sie Mengen pflegt.

**Fertig, wenn:** Das Testmenü mit Reh, Kartoffeln, Rotkohl, Maronensuppe und Crème brûlée wird mindestens acht
Zeilen kürzer, und keine Zutat verschwindet still.

**Grenzen:** keine Mengen, kein Haltbarkeitsdatum, kein Barcode.

**Entwurf (Handy):** https://claude.ai/artifact/6FsKweWD86WLCQSe6AuAbs (Leinwand „Einkaufsliste: Habe ich immer da“,
fünf klickbare Zustände). Keine Mockups im Repo.

**Code:** `src/utils/einkaufsliste.js` (Zutaten sammeln, Zeilen mit IDs rechnen), `src/utils/ingredientUtils.js`
(Umrechnen und Zusammenfassen, nur Text), `src/utils/vorrat.js` (Grundzutaten, welche Zeile wohin gehört),
`src/hooks/useVorrat.js` und `src/utils/vorratFirestore.js` (Dokument `vorrat/{uid}`),
`src/components/ShoppingListModal.js` (Fenster) mit `VorratFach.js` (Abschnitt) und `VorratAuswahl.js` (Frage und
„Auswahl ändern“). Die vier Wege zur Liste: `RecipeDetail.js`, `MenuDetail.js`, `GroupDetail.js` (Liste),
`ConsumptionForm.js` (Event). Den Vorrat zieht das Fenster nur mit `vorratVon` ab.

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
| Große Mengen | Mehl und Zucker (Weizenmehl, Zucker, brauner Zucker, Puderzucker) bleiben ab 500 g auf der Liste, mit dem Vermerk „große Menge“. Ausdrückliches Ja des Eigentümers, obwohl es eine Mengenregel ist. Gezählt wird je Zutat über die ganze Liste, nach Portionen und Umrechnung; bei einem Bereich gilt die obere Grenze. Zeilen ohne Gewicht in g oder kg zählen nicht mit. |
| „Nicht jetzt“ | Gilt als Antwort (leere Auswahl): Die App fragt nicht bei jeder Liste erneut, „Auswahl ändern“ bleibt im Abschnitt erreichbar. Nur Schließen ohne Antwort fragt beim nächsten Mal wieder. |
| Geteilte Ansicht, Gäste | Kein Vorrat, die Liste bleibt vollständig. |
| Bearbeitete Zeile | Wer den Text einer Zeile ändert, behält sie auf der Liste: Danach ist nicht mehr sicher, dass die ID noch passt. |
| Arbeitsweise | Drei PRs, nur öffnen, nicht mergen: Ein Merge geht sofort live. |

## Stand der Umsetzung

| PR | Inhalt | Stand |
|---|---|---|
| 1 | ID läuft auf allen vier Wegen bis zur Liste mit, Ausgabe unverändert | PR #3930 (offen, noch nicht gemergt; Branch `claude/dreamy-fermi-s8q2wn`) |
| 2 | Vorrat speichern, 15 Grundzutaten vorschlagen, Bring! bekommt nur den Rest, 500-g-Regel | PR #3932 (offen, noch nicht gemergt; Branch `claude/dreamy-fermi-s8q2wn-2`, baut auf PR 1 auf) |
| 3 | Haken merken, bis die Liste erledigt ist oder sich das Menü ändert | offen |

**Vergleich vorher/nachher (PR 1):** `src/components/Einkaufsliste.wege.test.js` öffnet die Liste auf allen vier Wegen
und vergleicht sie mit den Zeilen, die der Code vor dem Umbau (main `e6fa7c6`) ausgegeben hat. Wer die Ausgabe
absichtlich ändert, passt die erwarteten Zeilen dort an.

**Abnahme (PR 2):** Testmenü 46 → 34 Zeilen, die übrigen 12 stehen im Abschnitt; jede Zeile steht an genau einem Ort
(`src/utils/vorrat.test.js`, `ShoppingListModal.vorrat.test.js`, `Einkaufsliste.wege.test.js`). Sichtprüfung im Browser
gegen die Emulatoren mit den echten Regeln: `scripts/screenshots/run.sh --only einkaufsliste-vorrat-frage,…-zu,…-offen,…-zurueckgeholt`.
Nicht am echten Handy geprüft.

**Beim Merge von PR 2** gehen auch neue `firestore.rules` und eine geänderte Cloud Function live (`syncPublicProfile` löscht
`vorrat/{uid}` mit dem Konto).

## Zahlen (BigQuery-Export, 22.12.2026, 282 Rezepte)

- 2.841 Zutatenzeilen, davon 2.832 mit ID (99,7 %). Die 15 Grundzutaten machen 811 Zeilen aus (28,5 %).
- Testmenü, gerechnet mit der Standard-Umrechnungstabelle: 46 Zeilen, ohne Vorrat 34. Die gepflegte Tabelle steht nicht
  im Export; mit leerer Tabelle und anderen Rezeptvarianten waren es 10 bis 12 Zeilen weniger.

## Offene Punkte

- Der Vorrat lässt sich nur aus den 15 Grundzutaten zusammenstellen. Weitere Zutaten (Butter, Reis, Eier) brauchen eine
  Suche; Datenmodell und Regeln lassen sie schon zu (bis 200 IDs), und „Auswahl ändern“ behält sie.
- Weg „Liste“: Verweise auf andere Rezepte stehen als roher Text (`#recipe:…`) in der Liste, ihre Zutaten fehlen. Vorher
  schon so; PR 1 ändert die Ausgabe absichtlich nicht. Eigener Fix.
- Verweise in verlinkten Rezepten (zweite Ebene) werden übersprungen (im Bestand ein Fall: Marillenpunsch mit Glühwein),
  und zwei Rezepte verweisen auf gelöschte Rezepte (Trio della Bruschetta, Schwarzwälder Kirschtorte). Deren Zutaten
  fehlen ohne Hinweis. Vorher schon so, eigener Fix.
- Datenfehler: „1 gelbe Zucchini“ in „Parmigiana e Burrata“ trägt die ID `gelierzucker`.
