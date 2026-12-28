# Vorhaben: Neue Filter für die Themen von „Für dich entdeckt“

Tracker nach `CLAUDE.md`. Hier steht, was entschieden, was erledigt und was offen ist.
Zu Beginn jeder Arbeit daran zuerst lesen, nicht auf alte Chats verlassen. Stand: 28.12.2026 (alle Phasen gemergt; offen ist die Abnahme durch den Eigentümer).

**Ziel:** Admins wählen die Rezepte eines Themas über die Rezepte-Regel aus (Einstellungen › Für dich entdeckt).
Sie filtert heute nach Zutat, Speisekategorie, Kulinariktyp, Erstellt und Zuletzt gekocht. Erst werden zwei
Fehler behoben, dann kommen sieben Filter dazu. Themen ohne die neuen Filter behalten ihre Treffer, außer sie
nutzen „Erstellt“ (Fehler A).

**Code:** `src/utils/discoverTopics.js` (Client-Normalisierung, Kurzfassung, Prüfung, Speichern),
`src/components/DiscoverTopicsTab.js` (Editor), `functions/fuerDichEntdecktRotation.js` (eigene Kopie der
Normalisierung, Auswertung, Rotation), `functions/handlers/discover.js` (Nachtlauf 03:30, Rotation 04:00).

## Entschieden

| Thema | Entscheidung |
|---|---|
| Arbeitsweise | Fünf Phasen, nach jeder Phase Freigabe durch den Eigentümer. Je PR ein Branch von `main`; PRs werden nur geöffnet, gemergt wird vom Eigentümer (ein Merge deployt sofort). |
| Fehler A | „Erstellt“ liest `createdAt` auch als ISO-Text (115 von 277 Rezepten am 16.12.2026). Eigene Funktion `createdAtMillis` nur für `createdAt`, strenges ISO-Muster, ungültiger Text ergibt `null`. Keine Datenmigration. `toMillis` bleibt für `rotatedAt` und `expiresAt` (Timestamps). |
| Fehler B | Gezogene Rezepte bleiben bis zum Ende der Anzeige-Dauer auf der Liste, kein vorzeitiges Neuziehen (bei tagesgenauen Regeln gäbe es sonst täglich ein neues Thema mit Push). Ein Thema läuft für eine bestehende Liste weiter, solange es aktiv ist und im Zeitraum liegt, auch an Tagen ohne Treffer (`getRunningTopics`). Die Rotation schreibt `rotationRecipeIds`; Listen von vor dem Fix gelten als gezogen = `recipeIds` ohne `carriedRecipeIds`, Listen ganz ohne `carriedRecipeIds` räumen wie bisher auf. Gelöschte Rezepte gehen weiter sofort; ein Rezept, das ein Admin aus dem Thema nimmt, bleibt bis zur Rotation. |
| Fehlender Wert | Fehlt einem Rezept der Wert eines neuen Filters, erfüllt es ihn nicht, auch beim Ausschließen. Die alten Filter (Kategorie, Küche) bleiben, wie sie sind. |
| Kochdauer | `cookingTime {min, max}` in Minuten aus `kochdauer`; 0, negativ oder keine Zahl gilt als fehlend. |
| Anzahl Zutaten | `ingredientCount {min, max}`, gezählt mit `anzahlOhneUeberschriften(liste, 'ingredient')`; 0 gilt als fehlend. |
| Titel enthält | `titleContains {include, exclude}`, Wortteile, Vergleich über `norm`, nur der Originaltitel. |
| Eigenes Foto | `ownPhoto`: Standardbild (images mit isDefault, sonst das erste, sonst image) ist eine http(s)-URL und steht nicht in `categoryImages`. Eingebettete data:-Bilder zählen nicht. Hält vor und nach dem Base64-Umbau (Tech-Check P34): Danach speichert ein Rezept ohne eigenes Foto gar kein Bild mehr. Gelesen werden nur Kategoriebilder mit http(s)-Link (`where` auf den Präfix, `select('image')`, `limit` 500), und nur wenn eine Regel `ownPhoto` nutzt; die Base64-Bilder werden so nicht geladen. |
| Nie gekocht | `lastCooked.includeNever` (Häkchen „Nie gekochte Rezepte einschließen“ unter „Zuletzt gekocht“). Ohne Tage: nur nie gekochte; mit Tagen: im Zeitraum gekocht oder nie (ODER). „Aller Nutzer“: niemand hat es gekocht (kein Eintrag in `cookDates`). „Eigene“: der Besitzer der Kachel hat es nie gekocht. Weil das nicht je Nutzer gespeichert werden kann, schreibt der Nachtlauf solche Rezepte in `autoRecipeUncooked` (nur Rezept-IDs, keine Nutzer); die Rotation liest dann die Kochdaten des Listenbesitzers (`cookDates where userId == Besitzer`, `select('recipeId')`, `limit` 5000) und nur, wenn ein laufendes Thema das braucht. Am Limit gibt die Rotation kein Rezept als „nie gekocht“ aus (lieber keins als ein schon gekochtes). „Nie“ ist keine Aktion: kein Eintrag in `autoRecipeOwners`/`autoRecipeActors`, nichts für „Gefolgte“; die Kombination mit „Gefolgte“ lehnt `validateTopic` ab. Mit „Erstellt“ und „beide“ muss bei „eigene“ der Besitzer zugleich Autor sein. |
| In Saison | `inSeason` (Häkchen „Nur Rezepte in Saison“ in „Rezeptmerkmale“), Definition wie „Saisonale Rezepte“ auf der Startseite (`hasHauptsaisonIngredient`): Rezeptzutat mit `ingredientID` → Nährwert-Eintrag mit `seasonRelevant` und `seasonalFamily` → aktiver Saisonmatrix-Eintrag gleichen Namens, dessen `mainSeasonMonths` den Monat enthalten. Kein Mindest-`seasonScore` (Entscheidung des Eigentümers 16.12.2026), Nebensaison zählt nicht. Monat aus `mainSeasonMonths` in Europe/Berlin, nicht `currentSeasonStatus` (hinge am Job um 03:00). Der Nachtlauf liest nur `seasonMatrix where mainSeasonMonths array-contains Monat` und `nutritionReferences where seasonRelevant == true`, je mit `select` und `limit`, und nur, wenn eine Regel den Filter nutzt. Dass `seasonRelevant` als Boolean gespeichert ist, gilt für Editor und CSV-Import; ein Text-Wert wie „ja“ aus Altdaten würde nicht gelesen. Ein Konsistenztest vergleicht Server und Startseite für alle zwölf Monate. |
| Geschmacksprofil | `tasteProfile { mainIngredient, preparation: {include, exclude}, minSpice }` in „Rezeptmerkmale“ (Hauptzutat, Zubereitung, „Schärfe mindestens“ 1–3). Quelle ist `recipes.weinprofil` (Gericht-Profil der Weinbegleitung): `hauptkomponente`, `zubereitung`, `komponenten.schaerfe`; kein neuer KI-Aufruf. Auswählbar sind genau die Werte aus `functions/shared/weinprofil.js` (der Client nutzt dieselbe Liste aus `profilSchema.js`, ein Test vergleicht beide), angezeigt mit den deutschen Namen des Weinprofil-Einblicks (jetzt in `src/utils/weinbegleitung/profilTexte.js`, damit der Editor die Engine nicht lädt). Gespeichert werden die Schlüssel (`gefluegel`), nicht die Namen. Ein Profil zählt, wenn `pruefeWeinprofilWerte` es annimmt; ohne gültiges Profil erfüllt ein Rezept keines der drei Kriterien, auch beim Ausschließen. Veraltete Profile (`inputHash` passt nicht mehr zum Rezept; 2 von 40 am 16.12.2026) zählen mit ihren bisherigen Werten (Entscheidung des Eigentümers 16.12.2026). Schärfe 0 ist kein Kriterium („mindestens 0“ verlangte nur ein Profil). |
| Editor | Gruppen „Inhalt“ (immer offen: Zutat, Speisekategorie, Kulinariktyp, Titel enthält), „Rezeptmerkmale“ (Kochdauer, Anzahl Zutaten, eigenes Foto, In Saison, Hauptzutat, Zubereitung, Schärfe mindestens) und „Zeit und Personen“ (Erstellt, Zuletzt gekocht mit „Nie gekochte einschließen“, Verknüpfung, Gilt für). Zugeklappt, außer beim Öffnen ist darin etwas gesetzt; dann mit „n gesetzt“. |
| Konsistenz | `src/utils/discoverTopicsKonsistenz.test.js` prüft, dass die Client-Normalisierung nichts verliert, was der Server auswertet (gleiche Felder, gleicher `ruleKey`, gleiches `hasRecipeRule` für alles, was `validateTopic` durchlässt). Dafür entfernt der Server jetzt auch Duplikate in Wertelisten, und der Client verträgt einen einzelnen Wert statt einer Liste. Ein neuer Filter braucht beide Seiten, sonst wird dieser Test rot. |
| Daten nachgerechnet | Alle Abnahmezahlen lassen sich mit diesen Definitionen aus dem BigQuery-Export vom 16.12.2026 nachrechnen (siehe Abnahme). |

## Stand der Umsetzung

| Phase | PR | Inhalt | Stand |
|---|---|---|---|
| 1 | – | Analyse | erledigt 16.12.2026 |
| 2 | fix A | „Erstellt“ liest ISO-Datum (`createdAtMillis`), dieser Tracker | PR #3846, gemergt 16.12.2026 (Merge 723278a), Deploy-Lauf 2209 erfolgreich |
| 2 | fix B | Kachel bleibt bis zum Ende der Anzeige gefüllt (`getRunningTopics`, `rotationRecipeIds`) | PR #3847, gemergt 16.12.2026 (Merge 5b613e7), Deploy-Lauf 2211 erfolgreich |
| 2 | feat 1–4 | Kochdauer, Anzahl Zutaten, Titel enthält, eigenes Foto; Editor in Gruppen | PR #3848, gemergt 16.12.2026 (Merge 053c88e), Deploy-Lauf 2210 erfolgreich |
| 3 | feat 5 | Nie gekocht (`lastCooked.includeNever`, `autoRecipeUncooked`) | PR #3849, gemergt 16.12.2026 (Merge 69d9f11), Deploy-Lauf 2212 erfolgreich |
| 4 | feat 6 | In Saison (`inSeason`) | PR #3850, gemergt 16.12.2026 (Merge 0c6348c), Deploy-Lauf 2213 erfolgreich |
| 5 | feat 7 | Geschmacksprofil (`tasteProfile`: Hauptzutat, Zubereitung, Schärfe) | PR #3852, gemergt 16.12.2026 (Merge 67edad2), Deploy-Lauf 2214 erfolgreich |

Danach, 28.12.2026 (Tech-Check S35 und K6): Themen lesen nur noch Admins, denn darin steht, wer welches Rezept wann
gekocht oder angelegt hat (`autoRecipeOwners`, `autoRecipeActors`), und das konnten auch Gäste lesen. Titel und Bild
nimmt die Kachel von der Liste (`description`, `themeImage`), dort schreibt sie die Rotation. Der Nachtlauf liest von
`cookDates` nur die drei Felder, die er braucht, neueste zuerst und höchstens 20.000 (am 28.12.2026 sind es 98); ist
die Grenze erreicht, steht eine Warnung im Log.

Danach, 28.12.2026 (Tech-Check P61, PR #4031): Wird ein Küchentyp oder eine Speisekategorie umbenannt, zieht der Server
den neuen Namen auch in den Regeln der Themen nach (`functions/listenAenderungen.js`). Ein gelöschter Name bleibt in der
Regel stehen, denn ohne ihn passte sie womöglich auf alle Rezepte.

## Offene Punkte

- Abnahme durch den Eigentümer nach Merge und Deploy (Tabelle unten). Fehler A wirkt ab dem Nachtlauf nach dem
  Deploy vom 16.12.2026.

- Filter 5 (nie gekocht): Die Trefferzahl lässt sich nicht vorab nachrechnen, `cookDates` ist nicht im
  BigQuery-Export (nur `recipes`). Abnahme deshalb am Ergebnis: ein Thema „nie gekocht“ (aller Nutzer) darf kein
  Rezept enthalten, das in „Zuletzt gekocht“ eines anderen Themas mit Treffern auftaucht; mit „eigene“ bekommt
  ein Nutzer auf seiner Kachel kein Rezept, das er schon gekocht hat.
- Filter 6 (in Saison): Die Trefferzahl lässt sich nicht vorab nachrechnen, Saisonmatrix und Nährwerttabelle
  sind nicht im BigQuery-Export. Abnahme: Ein Thema nur mit „In Saison“ hat ungefähr so viele Rezepte, wie die
  Startseite unter „Saisonale Rezepte“ zeigt (die Startseite zählt nur die für den Betrachter sichtbaren Rezepte).
  Die Treffer wechseln mit dem Nachtlauf am Monatsersten; gezogene Rezepte bleiben bis zum Ende der Anzeige
  (Fehler B).
- Filter 7 (Geschmacksprofil): Nur 40 von 277 Rezepten haben ein Profil; die übrigen erfüllen die drei Kriterien
  nie. Mehr Treffer gibt es erst, wenn Profile nachgetragen werden (Seite Weinbegleitung, „Profile nachtragen“).
- ~~Nur gemeldet, nicht Teil des Vorhabens: `Tagesmenu.js` liest `createdAt` als ISO-Text nicht.~~ Erledigt 28.12.2026 (Tech-Check A18): Die App liest
  das Anlegedatum überall mit `alsDatum`/`alsMs` (`src/utils/zeitstempel.js`). Die Rezepte-Regel behält ihr strenges `createdAtMillis`.

## Abnahme mit echten Daten

Der Eigentümer legt die Themen nach dem Deploy an und vergleicht am nächsten Morgen die Spalte „Relevante Rezepte“
(277 Rezepte am 16.12.2026; wenige Treffer Abweichung durch neue Rezepte sind in Ordnung).

Die Zeilen 2–5 hat der Code von feat 1–4 am 16.12.2026 auf denselben Exportdaten genau so geliefert (33 / 13 / 12 / 47,
Kategoriebilder mit http-Link: keine). „Schärfe ab 2“ hat der Code von feat 7 ebenso geliefert (7; ab 1: 15, ab 3: 1;
alle 40 Profile gültig).

| Thema | Erwartet |
|---|---|
| Erstellt vor mindestens 1095 Tagen | 66 (vor dem Fix 10) |
| Kochdauer höchstens 20; Hauptspeisen, Suppen & Eintöpfe, Salate; ohne Pizzen | 33 |
| Höchstens 5 Zutaten; ohne Drinks, Beilagen & Grundrezepte, Gebäcke & Teige, Dips & Saucen | 13 |
| Titel enthält zitron, limon oder lemon | 12 |
| Eigenes Foto; ohne Drinks | 47 |
| Nie gekocht, aller Nutzer | nicht vorab nachrechenbar (siehe Offene Punkte) |
| In Saison | wie „Saisonale Rezepte“ auf der Startseite (siehe Offene Punkte) |
| Schärfe ab 2 | 7 von 40 Rezepten mit Profil |
