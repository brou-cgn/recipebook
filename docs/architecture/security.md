# Firestore Security Rules

This file documents the security rules for the Firestore database that enforce access control for all collections.

## Rollen

| Rolle | Beschreibung |
|-------|--------------|
| `admin` | Voller Zugriff |
| `moderator` | Wie `edit`, zusätzlich Stammdaten (Saisonmatrix, Nährwert-Referenzen, Getränkegewichte, Kochatelier-Texte, Cuisine-Vorschläge) |
| `edit` | Darf Rezepte, Menüs, Einkaufslisten, Tutorials anlegen und ändern |
| `comment` | Aktuell wie `read` |
| `read` | Lesen, eigene Daten (Favoriten, Kochdaten, Events) pflegen |
| Gast | Anonyme Anmeldung („Als Gast anmelden"): kein `users`-Dokument, kein direkter Zugriff auf `recipes`; Rezepte kommen über Cloud Functions mit Serverfilter |

„Mitglied" (`isMember()`) heißt: angemeldet, nicht anonym, Rolle `read` oder höher.

## Hilfsfunktionen in `firestore.rules`

`isAuthenticated()`, `userRole()`, `isAnyUser()` (angemeldet mit Rolle, oder noch ohne Profil, **schließt anonyme Gäste ein**), `isEditOrAdmin()`, `isModeratorOrAdmin()`, `isAdmin()`, `isAnonymous()`, `isMember()`, `canSeeAppCalls()`, `canSeeEventplanung()` (beide prüfen `rolePermissions/{rolle}`).

## Zugriff pro Collection

Quelle ist immer `firestore.rules` bzw. `storage.rules`; diese Tabelle gibt den Stand vom 30.10.2026 wieder und wird durch `rules-tests/` abgesichert (siehe unten). `src/securityDocsPolicy.test.js` prüft, dass jeder `match`-Block beider Regeldateien hier steht (Tech-Check D5).

| Collection | Lesen | Schreiben |
|------------|-------|-----------|
| `recipes` | Mitglieder und Nutzer ohne Profil (nicht anonym). **Sichtbarkeit (Entwurf, Gruppe) wird nur im Client gefiltert.** | Anlegen: `edit`, `moderator`, `admin`, mit der eigenen uid als `authorId` (Admins ausgenommen). Ändern und löschen: der Autor (ab `edit`) und Admins; den Autor wechselt nur ein Admin, Rezepte ohne `authorId` ändern nur Admins (Tech-Check S37). Andere ab `edit` schreiben an fremden Rezepten nur: `naehrwerte`, in `kulinarik` nur das Schlagwort „Low Carb“, eine neue `shareId` (nicht ändern oder löschen), als Eigentümer der bisherigen Liste `groupId` in die öffentliche (mit `publishedToPublic` und `publishedAt`; Mitglieder nicht, Tech-Check S40), als Eigentümer oder Mitglied in die Zielliste der bisherigen (Tagesmenü), dazu `updatedAt`. Zutaten (`ingredients`, `zutaten`) fremder Rezepte nicht. Die Zuordnung der ingredientIDs („IDs zuordnen“ im Küchenbetrieb, Rezeptansicht) speichern Autor und Admins direkt, Moderatoren an fremden Rezepten über die Cloud Function `ordneZutatenIdsZu` (`canAssignIngredientIDs`, Entscheidung des Eigentümers, 21.12.2026; Tech-Check S43): Sie prüft Rolle, Index, Zutatentext und die Zeile in `nutritionReferences` und setzt je Zutat nur `ingredientID` und `ignoreNutritionCalculation`. Den Schalter „in Kalkulation“ der Getränke speichern nur Autor und Admin. Umbenannte und gelöschte Küchentypen und Speisekategorien zieht `uebernimmListenAenderungen` in allen Rezepten nach (siehe unten, Tech-Check P61). Das Flag `importOrigin: 'shortcut'` (Import-Jobs der Kurzbefehl-Endpunkte) darf ein Client weder anlegen noch neu setzen (Tech-Check S20); ein vorhandenes bleibt bei Updates unberührt. Die Felder `ratingAvg`, `ratingCount` (`aggregateRecipeRating`), `weinprofil` (`generateWeinprofile`) und `titelUebersetzung` (`uebersetzeRezeptTitel`, Mehrsprachigkeit) schreiben nur Cloud Functions; ein Client-Update, das sie ändert oder löscht, wird abgelehnt, ebenso ein neues Rezept, das sie mitbringt (Tech-Check S29). Das alte Feld `authorName` (Name des Autors als Text) schreibt kein Client mehr, auch kein Admin: Anlegen und Ändern mit dem Feld werden abgelehnt (Tech-Check S39, Abendplaner Paket 5); der Autor steht nur in `authorId` |
| `recipes/{id}/ratings` | alle (öffentlich) | Anlegen: angemeldet, eigener Schlüssel oder `guest_…`; Ändern: nur eigener Schlüssel; Löschen: eigener, Gast-Schlüssel, Editoren |
| `menus` | Öffentliche Menüs (`privat == false`) alle mit Rolle, auch anonyme Gäste; private nur Autor, Admins und der Eigentümer eines verknüpften Events (`eventOwnerId`). Die App fragt gezielt ab (`privat == false`, `authorId == uid`, Admins alles, jeweils mit `limit`); Freigabelinks laufen für alle über `getSharedMenuByShareId`, eine `shareId` öffnet direkt nichts mehr (Tech-Check S38). Menüs ohne Feld `privat` gelten als privat (der Altbestand hat es seit dem 21.12.2026) | Anlegen: `edit`, `moderator`, `admin`, mit der eigenen uid als `authorId` (Admins ausgenommen). Ändern und löschen: der Autor (ab `edit`) und Admins; den Autor wechselt nur ein Admin (Tech-Check S37). Mit einem Event (`eventId`, `eventOwnerId`) verknüpft der Autor sein Menü nur, wenn es sein eigenes ist, lösen darf er jede Verknüpfung; Admins verknüpfen frei (Tech-Check S36). Andere ab `edit` schreiben an fremden Menüs nur eine neue `shareId` (Bring-Knopf) und `updatedAt`, seit Tech-Check P43 auch die Portionen (`portionCounts`) nicht mehr: Stellt jemand sie an einem fremden Menü um, gelten sie nur auf dem eigenen Bildschirm; der Eigentümer eines verknüpften Events (`eventOwnerId`) dazu `sections` und `descriptionGuestIds` (EventForm, guestLinkSync). Nur Autor und Admins schreiben `gangZeiten` (Uhrzeit je Gang, Abendplaner Paket 10; eine Liste mit höchstens 50 Einträgen); lesen darf sie, wer das Menü liest, auch über den Freigabelink. Ebenso nur Autor und Admins: `ablauf` (gerechneter Ablauf des Abends, `saveMenuAblauf`; die Regel prüft Form und Größe). Er enthält Uhrzeiten und Kurztexte der Schritte, aber keine Rezepttitel, dazu, was jemand im Kalender oder für die Tage davor selbst einträgt: feste Uhrzeiten (`fest`, `geloest`), eigene Dauern in Minuten (`dauern`, höchstens 500), eigene Aufgaben (`ereignisse`, höchstens 100; ihr Name ist freier Text, `bezug` nennt den Gang, den Schritt oder die Aufgabe, an der sie hängen), wer was macht (`wer`, nur Person 1 oder 2, keine Namen) und wie viele Tage vor dem Essen die Vorbereitung hat und welche Rezepte trotzdem erst am Tag selbst dran sind (`vorbereitung`, höchstens 200 Rezept-IDs; eine ältere App schreibt stattdessen `vortag`). Daneben, mit denselben Rechten, `ablaufHaken`: welcher Schritt für welches Datum des Menüs erledigt ist und wann das abgehakt wurde (`saveMenuAblaufHaken`, höchstens 1.000 Einträge; mit Kennung und Kurztext des Schritts, ohne die Person). `getSharedMenuByShareId` lässt beides weg, und die App zeigt es Gästen nicht. Weil Regeln ganze Dokumente freigeben, kann ein anonymer Gast mit Rolle beides in einem öffentlichen Menü trotzdem direkt lesen, auch die Namen der Aufgaben. Dazu gehört das Feld `weinbegleitung` (Snapshot der Weinbegleitung, schreibt der Client über `saveMenuWeinbegleitung`; in der App nur, wer das Menü bearbeiten darf). Das Feld `textUebersetzung` (übersetzter Name und übersetzte Beschreibung, Mehrsprachigkeit PR 6u) schreiben nur `uebersetzeMenueTexte` und `backfillTextUebersetzungen`; ein Client bringt es beim Anlegen nicht mit und ändert oder löscht es nicht (`sanitizeMenuData` entfernt es vor jedem Schreiben) |
| `groups` | öffentliche Systemgruppe für `isAnyUser()` (Gäste eingeschlossen); private Listen nur Eigentümer, Mitglieder und Admins (Tech-Check S16) | Je Schreibweg der App eine Regel (Tech-Check S31). Anlegen: `edit`+, nur privat und mit der eigenen uid als `ownerId` (Inspirationssammlung und Alltagsklassiker eines neuen Kontos legt `createUserProfile` an, gleich mit welcher Rolle); die öffentliche Systemliste nur Admins. Eigentümer (`edit`+): alles an der Liste und löschen, nur `ownerId`, `type` und `systemKey` nicht. Mitglieder ab `edit`: Rezepte ergänzen und entfernen (`recipeIds`). Mitglieder einer interaktiven Liste ab `edit`: ein Rezept in deren Zielliste (`targetListId`) ergänzen, auch ohne dort Mitglied zu sein; der Client nennt die interaktive Liste dazu in `uebernommenAus`. Jedes Mitglied: sich selbst austragen („Liste verlassen“). Jeder Nutzer mit Rolle: seine eigene Liste „Für dich entdeckt". Admins: alles. Das alte Feld `invitedEmails` legt kein Client an oder ändert es (Tech-Check S16). Das Feld `textUebersetzung` (übersetzter Name und übersetzte Beschreibung, Mehrsprachigkeit PR 6u) schreiben nur `uebersetzeListenTexte` und `backfillTextUebersetzungen`; ein Client bringt es beim Anlegen nicht mit und ändert oder löscht es nicht |
| `groupInvitations` | niemand (nur Cloud Functions) | niemand. Einladungen per E-Mail in private Listen (`groupId`, `email`, `invitedBy`, Tech-Check S16): legt `sendGroupInvitationEmail` an (nur Eigentümer der Liste oder Admin, ab `edit`, Tageslimit `invitationLimits`), `processGroupInvitationsOnUserRegistration` nimmt bei der Registrierung in die Liste auf und löscht die Einladung. Ein bestehendes Konto nimmt die Function sofort in die Liste auf und sagt das in der Antwort (Tech-Check P23, Entscheidung vom 28.12.2026): Wer einlädt, erfährt damit, ob eine Adresse ein Konto hat, höchstens 20-mal am Tag. Bis November 2026 standen die Adressen im Listendokument (`groups/{id}.invitedEmails`), lesbar für jedes Mitglied |
| `shoppingLists` | `isAnyUser()` | `edit`+ |
| `tutorials` | `isAnyUser()` | `edit`+. Das Feld `textUebersetzung` (übersetzter Titel, Mehrsprachigkeit PR 6w) schreiben nur `uebersetzeTutorialTexte` und `backfillTextUebersetzungen`; ein Client bringt es nicht mit und ändert oder löscht es nicht |
| `seasonMatrix`, `drinkWeights`, `drinkWeightsChildren` | `isAnyUser()` | `moderator`, `admin` |
| `discoverTopics` | Admin (Tech-Check S35: Der Nachtlauf merkt sich darin, wer welches Rezept wann gekocht oder angelegt hat; Titel und Bild für die Kachel stehen an der Liste) | Admin |
| `faqs` (Kochschule) | `isAnyUser()` | Admin. Das Feld `textUebersetzung` (übersetzter Titel und Text, Mehrsprachigkeit PR 6w) schreiben nur `uebersetzeKochschuleTexte` und `backfillTextUebersetzungen`; ein Client bringt es nicht mit und ändert oder löscht es nicht |
| `categoryImages`, `rolePermissions`, `appSettings` | `isAnyUser()` | Admin |
| `settings` | `isAnyUser()`; `settings/app`, `settings/images` und `settings/icons` auch öffentlich | Admin, `settings/icons` niemand (baut `iconPaketAktualisieren` aus `buttonIcons`, Tech-Check P64); `edit`+ in `settings/app` nur die Listen aus „Listen & Kategorien“ einschließlich der Übersetzungen `listenUebersetzungen` (Map), `moderator` zusätzlich die Texte der Inspirationslisten |
| `settings/app/aiPromptHistory` | Admin | Anlegen und Löschen: Admin; Ändern: niemand (Einträge unveränderlich). Die Migration in `functions/shared/gemini.js` schreibt per Admin SDK |
| `nutritionReferences`, `commonTerms`, `buttonIcons`, `customLists`, `appConfig/nutritionReferences` | öffentlich (Freigabelink-Betrachter brauchen sie) | `moderator`/`admin` (Icons, Listen: Admin; `appConfig`: nur Cloud Function) |
| `users/{uid}` | Eigentümer, Admin | Anlegen: niemand (nur `createUserProfile`, zusammen mit den beiden Standardlisten des Kontos in `groups`, `functions/shared/standardlisten.js`). Ändern: Admin jedes Feld; der Eigentümer nur die Felder der Positivliste `aendertEigenesProfil` (Name, Signature-Satz, Sprache, Vorauswahl der Listen, Merklisten, `recipe_count`, Push-Token, Hintergrundaktualisierung), dabei `sprache` nur auf `de`, `en` oder `fr`, `email` nur auf die Adresse der Anmeldung, `requiresPasswordChange` nur auf `false`; anonyme Gäste nie. `role`, `isShortcutUser` und `versteckt` setzt nur ein Admin, `shortcutTokenEnabled` und `shortcutTokenCreatedAt` nur `createShortcutToken`/`revokeShortcutToken` (Tech-Check S54, S56; `rules-tests/profil.test.js`). Ein neues Feld, das die App selbst speichert, muss in die Positivliste. Löschen: Admin |
| `publicProfiles/{uid}` | angemeldet (**schließt Gäste ein**) | Admin und `syncPublicProfile` (Cloud Function) |
| `profilfotos/{uid}` | Mitglieder, nur einzeln (`get`); keine Gäste, kein Auflisten | Anlegen und ersetzen: nur das Mitglied selbst, nur `bild` (JPEG als Data-URL, ≤ 200.000 Zeichen); Löschen: Eigentümer oder Admin. Das Profilfoto, von der App auf 320 × 320 px verkleinert (`src/utils/profilfotoFirestore.js`). Nicht in `publicProfiles`, das lesen auch anonyme Gäste (Punkt 3 unter „Bekannte Lücken“). Beim Löschen des Kontos entfernt es `syncPublicProfile` (`functions/accountCleanup.js`) |
| `users/{uid}/favorites`, `menuFavorites`, `erfahrungswerte`, `guestProfiles` | Eigentümer | Eigentümer (`erfahrungswerte`, `guestProfiles`: nur Cloud Function) |
| `users/{uid}/events` | Eigentümer, Admin | Eigentümer, Admin. Das Feld `textUebersetzung` (übersetzter Name, Mehrsprachigkeit PR 6u) schreiben nur `uebersetzeEventTexte` und `backfillTextUebersetzungen`; ein Client bringt es nicht mit und ändert oder löscht es nicht, und `calculateEventDrinks` übernimmt es nicht aus dem Event, das der Client schickt. `createdAt` setzt `calculateEventDrinks` beim ersten Speichern (Nutzungszähler); was der Client der Function mitschickt, fällt weg. Die App legt Events nur über diese Function an; die Regeln sperren das Feld nicht, ein veränderter Client verfälscht damit höchstens den Zähler `events.neu` |
| `users/{uid}/einkaufslisten` | Eigentümer (Mitglieder, keine Gäste) | Eigentümer, nur `fingerabdruck` (≤ 64 Zeichen), `haken` und `geholt` (Listen, je ≤ 1.000), `geaendertAm` (Serverzeit) und optional `portionen` (Map, ≤ 200) mit `vorgabe` (≤ 64 Zeichen); Löschen: Eigentümer. Gemerkte Haken und Portionen der Einkaufsliste, ein Dokument je angefangener Liste (`docs/vorhaben/vorrat.md`). Beim Löschen des Kontos entfernt sie `syncPublicProfile` (`functions/accountCleanup.js`) |
| `users/{uid}/customDrinks` | `isAnyUser()` | Eigentümer, Admin |
| `users/{uid}/security/webImportPin` | niemand (Altbestand des am 23.11.2026 abgeschafften Webimport-PINs; `createShortcutToken` löscht ihn) | niemand |
| `users/{uid}/security/shortcutToken` | niemand (nur Cloud Function; Fingerabdruck des persönlichen Kurzbefehl-Schlüssels, Tech-Check S7) | niemand |
| `guests/{uid}/profiles` | Eigentümer, Admin | niemand (nur Cloud Functions `manageGuestProfile` und `wichtelVerwalten`). `wichtelVerwalten` schreibt nur in die Gästeliste des aufrufenden Organisators (ab `edit`): Beim Eintragen in eine Wichtel-Runde legt es für neue Gäste ein Profil an (Vorname, Nachname, E-Mail, sonst Standardwerte wie in „Gäste verwalten“) und trägt bei vorhandenen eine fehlende Adresse nach, überschreibt aber keine. E-Mail-Adresse und Sprache (`sprache`: `de`/`en`/`fr`, fehlend = Deutsch) liest es von dort, um Wichtel-Einladungen beim Auslosen zu verschicken |
| `kalibrierungsSnapshots` | Rollen mit Berechtigung `eventplanung`, Admin | niemand (nur Cloud Function) |
| `appCalls` | Rollen mit Berechtigung `appCalls`, Admin | Anlegen: eigene Sitzung; Ändern/Löschen: Admin |
| `recipeCalls` | Rollen mit Berechtigung `appCalls`, Admin (Tech-Check S42) | Anlegen: eigene Sitzung; Ändern/Löschen: Admin |
| `appCallDays` | Rollen mit Berechtigung `appCalls`, Admin | niemand (nur die geplante Function `nightlyCallLogConsolidation`). Ein Dokument je Tag für App-Aufrufe, die älter als 14 Tage sind: Anzahl gesamt und je Anwender im Feld `users` (Name, Gast ja/nein, Anzahl; Gäste gemeinsam); keine E-Mail-Adressen (Tech-Check K2) |
| `recipeCallDays` | Rollen mit Berechtigung `appCalls`, Admin | niemand (nur `nightlyCallLogConsolidation`). Wie `appCallDays`, je Anwender zusätzlich die Anzahl je Rezept-ID |
| `rezeptAufrufTage` | Mitglieder | niemand (nur der Trigger `zaehleRezeptAufruf`). Ein Dokument je Tag: Anzahl der Aufrufe je Rezept-ID, ohne Namen, für „Im Trend“ und die Küchenstars. Nach 400 Tagen gelöscht (Tech-Check S42) |
| `appCallAggregates`, `recipeCallAggregates` | Rollen mit Berechtigung `appCalls`, Admin | niemand (nur `nightlyCallLogConsolidation`). Ein Dokument je Anwender und Monat (Tage vor dem Vormonat) bzw. Jahr (frühere Kalenderjahre), Gäste je Zeitraum gemeinsam: Name, Anzahl, bei Rezeptaufrufen die Anzahl je Rezept-ID; keine E-Mail-Adressen. Der Job läuft täglich und löscht die zusammengefassten Dokumente aus `appCalls`/`recipeCalls` bzw. den Tages-Collections (Tech-Check K2) |
| `nutzungTage` | Admin, Moderator | niemand (nur die geplante Function `nightlyNutzungszaehler` und der Trigger `zaehleKochsitzung`, Fahrplan zum Abendplaner Paket 5, `functions/nutzungZaehler.js`). Ein Dokument je Berliner Tag mit Summen über alle Mitglieder: neue Menüs, gerechnete Abläufe, Abende laut Menü und davon gekochte, Kochtagebuch-Einträge, Events, Kochsitzungen mit mehreren Rezepten, neue Rezepte je Linkquelle, Importfehler je Quelle, KI-Aufrufe, Zahl der aktiven und der planenden Mitglieder. **Keine Namen, keine uids, keine IDs** von Rezepten, Menüs oder Events, auch nicht verschlüsselt; `pruefeZaehler` lässt vor jedem Schreiben nur die bekannten Felder mit ganzen Zahlen ab 0 durch (Test `functions/nutzungZaehler.test.js`). Kennungen liest der Nachtlauf nur im Speicher, um verschiedene Personen zu zählen. Lesen nur Admins und Moderatoren (Entscheidung des Eigentümers vom 21.12.2026, Paket 5, PR 3), weil bei wenigen Mitgliedern auch Summen nicht anonym sind. Kein Export nach BigQuery |
| `wichtelRunden` mit `teilnehmer`, `zuordnungen`, `eintraege` | niemand (nur Callables `wichtelVerwalten`, `wichtelTeilnahme`) | niemand. `wichtelVerwalten`: nur angemeldete Mitglieder ab `edit`, nur eigene Runden (`ownerId`); Antworten enthalten Link-Tokens, Status und Ausschlüsse (wen jemand nicht ziehen soll), **nie die Zuordnung oder Einträge**. Einladung per Mail (erst beim Auslosen, danach erneut von Hand) nur an Adressen aus der eigenen Gästeliste (`guests/{uid}/profiles`, Verknüpfung über `gastId`), die Adresse wird nicht in der Runde gespeichert und nicht geloggt; höchstens 150 Mails je Organisator und Berliner Tag (`wichtelMailLimits`, jeder Versuch zählt, schlägt geschlossen fehl). Neuigkeiten-Mails an Schenker (geplante Function `wichtelNeuigkeitenVersenden`, Vormerker in `wichtelNeuigkeiten` ohne Zuordnung) gehen nur an die Adresse aus dem verknüpften Gästeprofil, nennen weder den Empfänger noch Inhalte von Einträgen und zählen zum selben Tageslimit. Erinnerungen an Gäste ohne Wünsche (geplante Function `wichtelErinnerungenVersenden`, Vormerker in `wichtelErinnerungen` ohne Zuordnung und Adresse) ebenso; sie nennen niemanden aus der Runde, und der Organisator sieht nicht, wer erinnert wird (das verriete, wer noch keine Wünsche hat). `wichtelTeilnahme`: ohne Login, Berechtigung ist das 192-Bit-Token aus dem persönlichen Link; liefert nur den eigenen Empfänger (erst nach „Los ziehen“), dessen Wünsche und Ideen anderer über ihn, eigene Einträge – nie Ideen über einen selbst, keine Ausschlüsse und keine fremden Tokens. Details: `docs/features/wichteln.md` |
| `cookDates` | Mitglieder (**jedes Mitglied liest alle Einträge**) | Anlegen: eigene `userId`, nur die Felder `userId`, `recipeId`, `date` (nicht in der Zukunft), `createdAt`; Löschen: Eigentümer, `edit`+; kein Ändern |
| `cookingTimerAlarms` | niemand | Anlegen: Mitglieder, eigene `uid`, ID beginnt mit der uid, nur `uid`, `token` (≤ 4.096 Zeichen), `dueAt` (höchstens 24 h voraus), `body` (≤ 200 Zeichen), `createdAt`; Löschen: Eigentümer, auch ein schon verschickter (nicht mehr vorhandener) Weckruf; kein Ändern. Die Function `sendDueCookingTimerAlarms` sendet nur an Tokens aus `users/{uid}.timerPushTokens` (Tech-Check P8) |
| `cookingSessions` | Eigentümer (Mitglieder, keine Gäste) | Schreiben: Eigentümer, nur `recipes` (Liste, ≤ 12), `activeRecipeId`, `deviceId` (≤ 64 Zeichen), `updatedAt`; Löschen: Eigentümer. Hält die Kochsitzung (Rezept-IDs, Schritt, vorn stehendes Rezept) zwischen Geräten synchron |
| `vorrat` | Eigentümer (Mitglieder, keine Gäste) | Schreiben: Eigentümer, nur `zutaten` (Liste, ≤ 200) und `updatedAt` (Serverzeit); Löschen: Eigentümer. IDs der Zutaten, die jemand immer da hat (Einkaufsliste, `docs/vorhaben/vorrat.md`). Beim Löschen des Kontos entfernt `syncPublicProfile` das Dokument (`functions/accountCleanup.js`) |
| `follows` | Beteiligte (Follower, Gefolgter), nur Mitglieder | Löschen: beide Seiten; Anlegen/Ändern: niemand (nur Callables `requestFollow`, `respondFollow`) |
| `users/{uid}/followInbox` | Eigentümer (offene Anfragen an ihn) | niemand (nur Cloud Function) |
| `users/{uid}/followBlocks` | Eigentümer (von ihm blockierte Personen) | niemand (nur Cloud Function) |
| `users/{uid}/fuerDichEntdeckt` | Eigentümer, nur Mitglieder | niemand (nur Cloud Function) |
| `followCooldowns`, `followLimits`, `listPushLimits`, `invitationLimits`, `wichtelMailLimits`, `wichtelNeuigkeiten`, `wichtelErinnerungen` | niemand | niemand (nur Cloud Function) |
| `recipeSwipeFlags` | Eigentümer, Mitglieder derselben Liste | Eigentümer; Listenmitglieder an fremden Einträgen nur `calculatedFlag` und `calculatedExpiresAt` oder die Entscheidung für die ganze Liste („Erzähl, wie war es?“: `flag` auf `geparkt` oder `archiv`, Ergebnis und Ablauf gleich); Löschen: Eigentümer, Admin, Listenmitglieder (wenn das Rezept in die Zielliste umzieht; Tech-Check P68) |
| `aiScanLimits` | `edit`+ | Admin |
| `aiNutritionLimits`, `aiRephraseLimits`, `aiVersionLimits`, `aiWeinprofilLimits`, `aiAblaufprofilLimits`, `aiTitelUebersetzungLimits`, `aiInhaltUebersetzungLimits`, `aiListenUebersetzungLimits`, `importSweeperLimits` | niemand | niemand (nur Cloud Function) |
| `rezeptUebersetzungen` | Mitglieder und Nutzer ohne Profil (nicht anonym), nur einzeln (`get`), kein Auflisten | niemand (nur Cloud Function: `uebersetzeRezeptInhalt`, `backfillInhaltUebersetzungen`; Mehrsprachigkeit) |
| `ablaufprofile` | Mitglieder und Nutzer ohne Profil (nicht anonym), nur einzeln (`get`), kein Auflisten; wie bei `rezeptUebersetzungen` liest, wer die ID eines privaten Rezepts kennt, dessen Ablauf (Kurztexte der Abschnitte und Minuten, seit Schema 2 die IDs verlinkter Rezepte, bei einem Fehlversuch deren Titel, seit Paket A in `arbeitFehlt` und `handgriffe` einzelne Verben aus den Schritten und Zeilen der Zutatenliste, je höchstens 80 Zeichen); ein Rezept selbst öffnet eine solche ID nicht | niemand (nur Cloud Functions: Teil `ki` und `fehlversuch` `generateAblaufprofile` und `backfillAblaufprofile`, Teil `autor` nur `bestaetigeAblaufprofil`; `ergaenzeAblaufStufen` und `backfillAblaufprofile` ändern an einem bestätigten Teil nur `abschnitte`, `arbeitFehlt`, `handgriffe` und `anweisungStand`; `loescheAblaufprofil` löscht mit dem Rezept) |
| `jobRequests`, `invitations` | niemand (nur Cloud Functions) | niemand |
| `registrationLimits` | niemand | niemand (nur `createUserProfile`, `functions/shared/registrierungsLimit.js`, Tech-Check S32). Höchstens 5 Registrierungen je Anschluss und Stunde, fail closed. **Keine IP-Adresse:** Der Zähler trägt einen HMAC der Adresse mit einem zufälligen Salz, das einen Tag gilt. Als Adresse gilt der letzte öffentliche Eintrag in `X-Forwarded-For` (den hängt Google an), nicht der erste (den kann der Absender mitschicken); bei IPv6 zählt das /64-Netz. Zähler und Salz löscht `nightlyLoeschfristen` nach einem Tag |
| `imports`, `bringExports` | niemand (nur Cloud Functions) | niemand. Übergaben mit zehn Minuten Frist (`expiresAt`): Rezepttext aus dem Kurzbefehl mit Nutzer-ID (`createRecipeImportFromText` → `recipeImportPage`) und Einkaufsliste an Bring! (`bringRecipeExport`). Abgelaufene löscht `nightlyLoeschfristen` |
| `appConfig/firestoreInventory` | niemand (nur Cloud Functions; Vergleichsstand für den Bestand je Collection im Nährwert-Recalc-Bericht, nur Dokumentenzahlen je Tag) | niemand |
| `importTage` | Admin | niemand (nur Cloud Functions, `functions/shared/importProtokoll.js`; Fahrplan zum Abendplaner, Paket 4, PR 3). Ein Dokument je Berliner Tag: Importe je Quelle (Plattform des Links oder `ohneLink`) und Stufe bzw. Ursache, nur Summen. Liest der Nachtlauf `nightlyNutzungszaehler` für `importFehler`; die Recalc-Mail zeigt die Summen der letzten 30 Tage (`functions/shared/importBericht.js`) |
| `importFehlschlaege` | Admin | niemand (nur Cloud Functions, wie `importTage`). Je Fehlschlag Quelle, Ursache, Fehlercode und der Link in Grundform (Instagram ohne Nutzernamen und `igsh`, sonst ohne Anker, Zugangsdaten und Parameter außer denen, die den Inhalt bezeichnen). **Keine Nutzer-ID, kein Titel, kein Fehlertext.** Gelöscht nach 30 Tagen (`loeschenAb`, Nachtjob `nightlyLoeschfristen`) |
| `fehlerTage` | Admin | niemand (nur die Function `meldeFehler`, `functions/shared/fehlerProtokoll.js`; Tech-Check M29). Ein Dokument je Berliner Tag: Fehler auf den Geräten je Fehlerart und Ansicht, nur Summen. Zeigt die Recalc-Mail (`functions/shared/fehlerBericht.js`); gelöscht nach 60 Tagen (`nightlyLoeschfristen`) |
| `fehlerFaelle` | Admin | niemand (nur `meldeFehler`). Gleiche Fehler eines Tages in einem Eintrag: Text, Ansicht, Stelle im Programm, App-Version, Gerätetyp, Anzahl. **Keine Nutzer-ID, kein Name, keine ID, keine IP-Adresse:** Den Text bereinigt `functions/shared/fehlerText.js` vor dem Speichern, siehe „Fehler auf den Geräten“. Gelöscht nach 30 Tagen (`loeschenAb`, `nightlyLoeschfristen`) |
| `kiVerbrauchTage` | niemand (nur Cloud Functions, `functions/shared/kiVerbrauch.js`; Tech-Check F30) | niemand. Ein Dokument je Berliner Tag: Aufrufe der KI und ihre Tokens je Funktion und Modell, nur Zahlen. **Keine Nutzer-ID, keine Rezept-ID, kein Text.** Zeigt die Recalc-Mail; gelöscht nach 60 Tagen (`nightlyLoeschfristen`) |
| `importFotos` | nur einzeln (`get`), wer sie angelegt hat; kein Auflisten, auch kein Admin | Anlegen: ab `edit`, eigene `userId`, nur `userId`, `bild` (Data-URL) und `loeschenAb` (höchstens 31 Tage voraus), ID `{Rezept-ID}_{Nummer}`; Löschen: wer sie angelegt hat; Ändern: niemand. Verkleinerte Kopien der Fotos eines laufenden Imports, damit er sich neu starten lässt (Tech-Check S44, `src/utils/importFotosFirestore.js`, `functions/shared/importFotos.js`). Im Rezept steht nur ihre Zahl (`importSource.fotos`), denn Rezepte laden alle Mitglieder, und jede Fassung geht in den BigQuery-Export. Weg sind sie mit dem Ergebnis, beim Verwerfen oder nach 30 Tagen (`nightlyLoeschfristen`); löscht jemand sein Konto, sofort |
| `failedWebImports` (abgelöst) | niemand (keine Regel mehr) | niemand; der Altbestand mit Nutzer-IDs ist gelöscht (Eigentümer, 21.12.2026) |
| `cuisineProposals` | `isAnyUser()` | Anlegen: `edit`+ (nicht freigegeben); Ändern: Autor oder `moderator`+; Löschen: `moderator`+ |
| Collection-Group `events`, `profiles` | Admin | |
| Collection-Group `customDrinks` | `isAnyUser()` | |
| Storage `recipes/` (Rezeptbilder, `storage.rules`) | öffentlich | Anlegen: `edit`+, nur Bilder unter 20 MB, nie über ein vorhandenes; Löschen: `edit`+ bis einen Tag nach dem Hochladen, danach nur Admin (Tech-Check S47, siehe „Fotos löschen“). Dasselbe gilt für die Collagen der Menüs (`menu-grid-…`, Tech-Check S51) |
| Storage `thumbnails/` (Vorschaubilder) | öffentlich | wie `recipes/` |
| Storage `settings/` (Favicon, App-Logo) | öffentlich | Admin |
| Storage `drinks/{uid}/` (Getränkebilder) | öffentlich | Anlegen: nur das Mitglied selbst (nicht anonym), nur Bilder bis 5 MB; Löschen: Eigentümer oder Admin (Tech-Check S25) |
| Storage `drinks/` (Altbestand vor S25, ohne uid im Pfad) | öffentlich | Löschen: Admin; Anlegen: niemand |

## KI-Functions (Cloud Functions mit Gemini)

Die Prüfung liegt serverseitig in `functions/index.js`, nicht nur in der UI:

- **Rolle ab `edit`** (`requireAiCaller`), sonst `permission-denied`. Schlägt die Rollenabfrage fehl, wird der Aufruf abgelehnt.
- **Import-Functions** (`scanRecipeWithAI`, `scanRecipesWithAI`, `processHtmlWithAI`, `scrapeInstagramReel`, `importRecipeCallable`, `fetchRecipeHtml`): zusätzlich muss die Rolle in `rolePermissions/{rolle}` mindestens eines von `fotoscan`, `webimport`, `recipeImport` haben (`requireRoleFeature`, wie `mitRechten` in `src/app/useAnmeldung.js` im Client). Admins sind ausgenommen, ebenso das Konto des nächtlichen Importer-Tests. Die drei Flags lassen sich nicht trennen, weil ein Webimport auch einen Screenshot scannt und der Universalimport alle Functions nutzt.
- **`analysiereWeinUrl`** (Wein oder Sekt über einen Weblink bestimmen, Getränkeverwaltung, `functions/handlers/getraenke.js`): Rolle ab `edit` über `requireAiCaller` und das Flag `webimport` in `rolePermissions/{rolle}` (Admins ausgenommen; der Knopf erscheint im Client nur mit diesem Flag). Zählt gegen das KI-Tageslimit der Importe (`aiScanLimits`), fail closed. Die Adresse prüft erst `assertPublicUrl`, abgerufen wird über `abrufOeffentlich` (nur öffentliche Ziele, jede Weiterleitung geprüft, 15 s, 3 MB); ein internes Ziel bricht den Aufruf ab. Liefert dieser Abruf eine leere Hülle (JavaScript-Shop: weniger als 200 Zeichen sichtbarer Text und kein Produkt in den strukturierten Daten) oder eine Bot-Abwehr (403, 429, 503), rendert ein Headless-Chromium die Seite (`rendereSeite` in `functions/shared/browserSeite.js`): Jede Anfrage der Seite – Navigation, Weiterleitungen, Unterressourcen – geht nur an öffentliche Ziele (`schuetzeSeite`, vor der Navigation eingeschaltet), höchstens 40 s, 3 MB HTML, der Browser wird immer geschlossen; je Instanz läuft nur eine Anfrage (`concurrency: 1`, 2 GiB). Eine sonst nicht lesbare Seite (Fehlerstatus, kein HTML, Zeitüberschreitung, Browser gescheitert oder weiterhin leer) führt dazu, dass Gemini nur die Adresse bekommt, die Antwort sagt das (`seiteGelesen: false`). Der Seitentext geht in Begrenzern an Gemini, die Antwort ist auf ein festes Schema beschränkt und wird geprüft (Geschmacksprofil nur aus der festen Liste, Ländercode zweistellig, Längen). Gespeichert wird serverseitig nichts: Das Ergebnis füllt das Formular, die Person speichert selbst.
- **`generateWeinprofile`** (Gericht-Profil der Weinbegleitung, bis zu 20 Rezepte je Aufruf): Rolle ab `edit` über `requireAiCaller`, ohne zusätzliches Flag. Je Rezept prüft die Function die Sichtbarkeit wie die App (`isVisibleToUser`: Entwürfe nur für Autor und Admins, Listen-Rezepte nur für Mitglieder); fremde Rezepte werden weder an Gemini geschickt noch beschrieben. Geschrieben wird nur das Feld `weinprofil` (Werte aus festen Listen, keine Weinnamen), `updatedAt` bleibt unverändert. Gäste und Freigabe-Seiten lösen keinen Aufruf aus, sie lesen nur gespeicherte Profile.
- **`backfillWeinprofile`** (Gericht-Profile für den Rezeptbestand nachtragen, Seite „Weinbegleitung“ unter „Chefkoch & mehr“): nur `admin` (Rolle über `requireAiCaller`, danach Admin-Prüfung). Liest die Rezepte seitenweise nach Dokument-ID mit Cursor (höchstens 40 je Aufruf, Tech-Check F20) und die Gesamtzahl über eine Zählabfrage, überspringt Rezepte mit aktuellem Profil und schreibt wie `generateWeinprofile` nur das Feld `weinprofil`. Jedes geschätzte Rezept zählt gegen das Tageslimit des Admins in `aiWeinprofilLimits`.
- **`generateAblaufprofile`** (Ablaufprofil je Rezept, Abendplaner Paket 6, bis zu 20 Rezepte je Aufruf): Rolle ab `edit` über `requireAiCaller`. Je Rezept prüft die Function die Sichtbarkeit wie die App (`isVisibleToUser`); fremde Rezepte werden weder an Gemini geschickt noch beschrieben. Geschrieben wird nur `ablaufprofile/{id}` (merge: Teil `ki` oder `fehlversuch`), nie das Rezept und nie der Teil `autor`. Die Antwort der KI ist auf ein festes Schema beschränkt und wird vollständig geprüft (`pruefeAblaufprofil`); ist ein Wert ungültig, wird das ganze Profil verworfen und nur der Fehlversuch mit Fehlercode vermerkt (dazu, was fehlte, und der Anfang der Antwort, höchstens 20 000 Zeichen; lesbar wie das übrige Profil), damit derselbe Inhalt nicht bei jedem Aufruf erneut kostet. Fehlt in einer gültigen Antwort Handarbeit (`arbeitFehlt`), fragt die Function genau einmal nach, beide Versuche zusammen höchstens 60 Sekunden; das Rezept zählt trotzdem nur einmal gegen das Tageslimit. Die Wartegrenzen für ungekühlte Ergebnisse setzt der Code. Ohne KI-Aufruf übersprungen: Rezepte mit geltendem Teil (gleicher `inputHash`), der die aktuelle Prüfung besteht, ohne Schritte, im Import oder mit Fehlversuch für denselben Inhalt nach der aktuellen Anweisung (`schonVersucht` in `functions/shared/ablaufStand.js`). Erfüllt ein geltender Teil verschärfte Regeln nicht mehr, wird das Rezept einmal neu geschätzt (danach gilt die neue Schätzung oder der Fehlversuch); war es die Bestätigung, setzt eine gültige neue Schätzung `autor` auf `null`, damit sie nicht weiter gilt. Einen Fehlversuch erneut schätzen lassen (`fehlversucheWiederholen: true`) darf nur `admin` (Diagnose in „Ablauf prüfen“); für andere Rollen `permission-denied` vor jedem Lesen, ohne Limit und KI-Aufruf. Dasselbe gilt für `neuSchaetzen: true` (nur `admin`): Es schätzt auch mit geltendem Teil und setzt, wenn die neue Antwort die Prüfung besteht, `autor` auf `null`. Außer in diesen beiden Fällen berührt die Function den Teil `autor` nicht.
- **`backfillAblaufprofile`** („Ablaufprofile nachtragen“, Einstellungen › KI: alle Abläufe auf den aktuellen Stand der Anweisung bringen, Abendplaner Paket I): nur `admin` (Rolle über `requireAiCaller`, danach Admin-Prüfung). Mit `vorschau: true` liest sie nur und antwortet mit der Anzahl je Gruppe, geschätzten Kosten und Dauer, dazu ID und Titel der bestätigten Abläufe mit neuen Abschnitten. Einen Lauf startet sie nur mit dem `stand` aus dieser Vorschau, sonst `failed-precondition` vor jedem Lesen. Sie liest die Rezepte seitenweise nach Dokument-ID mit Cursor (im Lauf höchstens 20 je Aufruf; die Vorschau je 50, höchstens 5.000) und die Gesamtzahl über eine Zählabfrage. Was ein Rezept braucht, sagt `fallFuer` (`functions/shared/ablaufStand.js`): Eine Schätzung nach älterer Anweisung schätzt sie neu, und wird die Antwort verworfen, bleibt die alte. Was bestätigt ist oder gemerkte Minuten hat (`minutenGemerktAm`), ergänzt sie nur wie `ergaenzeAblaufStufen`; Minuten und Bestätigung bleiben. Beides mit der Vorbedingung `lastUpdateTime`: Bestätigt jemand während des Laufs, gewinnt er. Je Rezept und Stand gibt es höchstens einen Versuch, außer die KI war nicht erreichbar; mehr nur mit `fehlversucheWiederholen: true`. Jedes gefragte Rezept zählt gegen das Tageslimit des Admins in `aiAblaufprofilLimits`.
- **`ergaenzeAblaufStufen`** („Ablauf ergänzen“ an vorhandenen Ablaufprofilen, Abendplaner Paket 6 und Paket A; der Name stammt aus der Zeit, als es nur die Wartestufen waren): nur `admin` (Rolle über `requireAiCaller`, danach Admin-Prüfung), 1 bis 20 ausdrücklich genannte Rezepte je Aufruf. Die KI bekommt das Rezept, die vorhandenen Abschnitte und was die Prüfung an Handarbeit vermisst. Sie nennt fehlende Arbeit und je Abschnitt, was daliegt (Kurzbeschreibung und eine feste Art), ob er Hände oder Aufsicht braucht, ob es heiß gegessen wird und ob Schneiden oder Fleisch darin steckt; die Antwort ist auf ein festes Schema beschränkt und wird vollständig geprüft (`pruefeErgaenzung`, danach `pruefeAblaufprofil`). Einsetzen tut der Code: Kein vorhandener Abschnitt fällt weg, seine Minuten ändern sich nur, wenn er geteilt wird, seine Wartestufe bleibt (außer Salat ohne Dressing, von `kurz` auf `bereit`), und eine fehlende Stufe leitet er aus der Art ab und senkt sie, wenn sie zu lang ist. Geschrieben werden nur `abschnitte`, `arbeitFehlt`, `handgriffe` und `anweisungStand` des geltenden Teils (`ki` oder `autor`), mit der Vorbedingung `lastUpdateTime` (ist das Profil inzwischen geändert, wird nichts geschrieben); die Bestätigung bleibt, neue Abschnitte tragen `neu`, bis wieder jemand bestätigt. Bleibt etwas offen oder ist die Antwort ungültig, fragt die Function genau einmal nach, beide Versuche zusammen höchstens 60 Sekunden. Eine verworfene Antwort ändert am Ablauf nichts und wird als Fehlversuch vermerkt. Jedes befragte Rezept zählt einmal gegen das Tageslimit des Admins in `aiAblaufprofilLimits`, auch mit zweitem Versuch.
- **`bestaetigeAblaufprofil`** („Ablauf prüfen“ am Rezept, Abendplaner Paket 6 PR 3): Rolle ab `edit` über `requireAiCaller`, dazu nur der Autor des Rezepts (`authorId`) oder ein Admin, wie Ändern in `firestore.rules`; andere Mitglieder und Moderatoren werden abgelehnt. Die Eingabe trägt den `inputHash`, den die Person gesehen hat; passt er nicht mehr zum Rezept oder gibt es keinen geltenden Teil, wird nichts gespeichert. Geändert werden dürfen nur die Minuten vorhandener Abschnitte (ganze Zahlen 1 bis 2880), alles andere übernimmt die Function aus dem geltenden Teil und prüft das Ergebnis erneut mit `pruefeAblaufprofil` (Wartegrenzen und Quelle setzt der Code; Minuten unter zwei Drittel einer Zeit, die ein Schritt nennt, werden abgelehnt). Von Hand Bestätigtes gilt nicht mehr als `neu`. Geschrieben wird nur der Teil `autor` (merge) mit `bestaetigtVon` aus dem Token. Mit `nurMerken` („Fürs Rezept merken“ im Ablauf des Abends) gelten dieselben Rechte und Prüfungen, geschrieben werden aber nur die genannten Minuten im geltenden Teil und der Zeitpunkt (`minutenGemerktAm`; danach schätzt `backfillAblaufprofile` ihn nicht mehr neu), ohne ihn zu bestätigen, und nur, wenn sich das Profil seit dem Lesen nicht geändert hat. Kein KI-Aufruf, kein Tageslimit.
- **`loescheAblaufprofil`** (Trigger auf `recipes/{id}`): ohne Aufrufer. Löscht `ablaufprofile/{id}`, wenn das Rezept gelöscht wird; jede andere Änderung endet ohne Lese- oder Schreibzugriff.
- **`uebersetzeRezeptTitel`** (Trigger auf `recipes/{id}`, Mehrsprachigkeit, `docs/vorhaben/mehrsprachigkeit.md`): ohne Aufrufer. Ruft Gemini nur, wenn ein Rezept einen neuen oder geänderten Titel hat oder seine Übersetzung nach älteren Regeln entstand (`version` unter 2, einmal je Rezept) und kein Import läuft (`importStatus`), und schreibt nur das Feld `titelUebersetzung`, mit der Vorbedingung `lastUpdateTime` (ist das Rezept inzwischen geändert, wird nichts geschrieben). Die Titel gehen als JSON in den Prompt, die Antwort ist auf ein festes Schema beschränkt und wird geprüft (Länge, keine Zeilenumbrüche). Gesamt-Tageslimit aller automatischen Übersetzungen in `aiTitelUebersetzungLimits` unter `automatik` (3000 Titel), fail closed: Ohne prüfbaren Zähler oder über dem Limit bleibt der Titel unübersetzt.
- **`backfillTitelUebersetzungen`** (Titelübersetzungen für den Bestand nachtragen, Einstellungen › KI): nur `admin` (Rolle über `requireAiCaller`, danach Admin-Prüfung). Seitenweise nach Dokument-ID mit Cursor (höchstens 50 Rezepte je Aufruf), bis zu 25 Titel je Gemini-Aufruf, schreibt wie der Trigger nur `titelUebersetzung` mit Vorbedingung. Jeder übersetzte Titel zählt gegen das Tageslimit des Admins in `aiTitelUebersetzungLimits` (10000).
- **`uebersetzeRezeptInhalt`** (Trigger auf `recipes/{id}`, Mehrsprachigkeit PR 4): ohne Aufrufer. Ruft Gemini nur, wenn sich Zutaten oder Schritte eines Rezepts geändert haben (Vergleich des `quellHash` vorher und nachher, ohne Lesezugriff) und kein Import läuft, und schreibt `rezeptUebersetzungen/{id}` in einer Transaktion nur, wenn das Rezept noch denselben Inhalt hat. Die Anfrage geht als JSON in den Prompt, die Antwort ist auf ein festes Schema beschränkt und wird vollständig geprüft (jede Zielsprache, jeder Eintrag, Längen). Löscht die Übersetzung mit dem Rezept. Gesamt-Tageslimit aller automatischen Inhaltsübersetzungen in `aiInhaltUebersetzungLimits` unter `automatik` (1000 Rezepte), fail closed.
- **`backfillInhaltUebersetzungen`** (Inhaltsübersetzungen für den Bestand nachtragen, Einstellungen › KI): nur `admin` (Rolle über `requireAiCaller`, danach Admin-Prüfung). Seitenweise nach Dokument-ID mit Cursor (höchstens 20 Rezepte je Aufruf, drei Gemini-Aufrufe gleichzeitig), schreibt wie der Trigger. Übersetzt auch Rezepte, deren Übersetzung eine andere Originalsprache als Deutsch nennt (aus der Zeit, als Gemini sie erkannte). Jedes übersetzte Rezept zählt gegen das Tageslimit des Admins in `aiInhaltUebersetzungLimits` (3000).
- **`uebersetzeListenwerte`** (Übersetzungsvorschläge für Auswahllisten, Einstellungen › Listen & Kategorien, Mehrsprachigkeit PR 5): nur `admin` (Rolle über `requireAiCaller`, danach Admin-Prüfung). Bis zu 100 Listenwerte je Aufruf, geprüft auf bekannte Listen und Länge; liefert nur Vorschläge und schreibt nichts. Gespeichert wird im Client im Feld `settings/app.listenUebersetzungen`, das wie die Listen selbst ab Rolle `edit` geändert werden darf und eine Map sein muss (`firestore.rules`, Test). Tageslimit je Admin in `aiListenUebersetzungLimits` (100 Aufrufe), fail closed.
- **`iconPaketAktualisieren`** (Trigger auf `buttonIcons/{key}`, Tech-Check P64): ohne Aufrufer. Verkleinert alle gepflegten Icons auf Anzeigegröße und schreibt sie gesammelt nach `settings/icons`, dazu deren Stand nach `settings/app.iconsStand`. Beide sind öffentlich lesbar wie `buttonIcons` selbst, sie enthalten nichts darüber hinaus. Der Wochenlauf `vorschaubilderNachtragen` baut dasselbe Paket noch einmal.
- **`uebersetzeListenwerteAutomatisch`** (Trigger auf `settings/app`, Mehrsprachigkeit PR 6t): ohne Aufrufer. Wacht nur auf, wenn sich eine der übersetzbaren Listen oder `listenUebersetzungen` geändert hat (Vergleich vorher und nachher, ohne Lesezugriff), liest dann `settings/app` frisch und ruft Gemini nur für Werte ohne vollständige Übersetzung auf, höchstens 100 je Lauf; Werte, die die Prüfung von `uebersetzeListenwerte` nicht bestünden, bleiben außen vor. Die Antwort ist auf ein festes Schema beschränkt und wird wie bei den Vorschlägen geprüft. Geschrieben wird nur `listenUebersetzungen`, in einer Transaktion und nur in leere Felder: Von Hand gepflegte Übersetzungen bleiben, Werte, die es inzwischen nicht mehr gibt oder deren deutscher Text sich geändert hat, bekommen nichts. Die gefüllten Sprachen stehen in `kiUngeprueft`, bis jemand sie in den Einstellungen ändert oder als geprüft markiert. Bringt ein Lauf nichts Neues, schreibt er nicht, das eigene Schreiben weckt den Trigger also höchstens so oft, wie er Fortschritt macht; `maxInstances` 1. Gesamt-Tageslimit in `aiListenUebersetzungLimits` unter `automatik` (50 Aufrufe), fail closed.
- **`applyRecipeVersionChanges`** (Beschreibung einer eigenen Version bzw. beim Bearbeiten mit KI einarbeiten): zusätzlich muss die Rolle `versionDictation` in `rolePermissions/{rolle}` haben (`requireRoleFeature`, Admins ausgenommen). Die Beschreibung und das Rezept werden nicht gespeichert, nur der Tageszähler.
- **Kurzbefehl-Endpunkte** (`importRecipeShortcut`, `addRecipeViaAPI`, `createRecipeImportFromText`, `getVideoUploadUrl`, `scrapeInstagramReelShortcut`, `scanRecipePhotoShortcut`, `getRecipeOptionsShortcut`; ohne Firebase-Login): `authenticateShortcutRequest` in `functions/shared/shortcutAuth.js`. Einziger Zugang ist der persönliche Schlüssel im Header `X-Shortcut-Token` (`rbk.<uid>.<geheim>`, Tech-Check S7): `createShortcutToken` erzeugt ihn und gibt ihn nur einmal zurück, gespeichert wird nur der SHA-256-Fingerabdruck in `users/{uid}/security/shortcutToken`; `revokeShortcutToken` widerruft ihn. Beide verlangen ein vorhandenes Profil und lehnen anonyme Gäste ab, keine legt ein Profil an; Erzeugen geht erst ab Rolle `edit` oder mit `isShortcutUser`, Widerrufen mit jeder Rolle (Tech-Check S54). Danach Rolle ab `edit` (oder `isShortcutUser`, je Endpunkt). Der gemeinsame `SHORTCUT_API_KEY` mit `X-User-Email` und der Webimport-PIN sind seit dem 23.11.2026 abgeschafft; Anfragen mit `X-Api-Key` oder `X-User-Email` statt `X-Shortcut-Token` bekommen 401 mit Hinweis auf den persönlichen Schlüssel.
- **`uebersetzeListenTexte`, `uebersetzeMenueTexte`, `uebersetzeEventTexte`, `uebersetzeTutorialTexte`, `uebersetzeKochschuleTexte`** (Trigger auf `groups/{id}`, `menus/{id}`, `users/{uid}/events/{id}`, `tutorials/{id}` und `faqs/{id}`, Mehrsprachigkeit PR 6u und 6w): ohne Aufrufer. Rufen Gemini nur, wenn das Dokument neu ist oder sich Name, Beschreibung oder die Rubrik des Themas (`themeLabel`, nur Listen) geändert haben (Vergleich mit `textUebersetzung.quelle`, ohne Lesezugriff); die öffentliche Systemliste bleibt außen vor (die App übersetzt ihren Namen selbst), Events haben nur einen Namen (`eventName`), Tutorials nur einen Titel (`title`), Einträge der Kochschule Titel und Text (bis 6000 statt 2000 Zeichen, mit dem Modell des Imports). Name und Beschreibung gehen als JSON in den Prompt, die Antwort ist auf ein festes Schema beschränkt und wird geprüft (Länge, im Namen keine Zeilenumbrüche, leere Beschreibung bleibt leer). Geschrieben wird nur `textUebersetzung`, mit der Vorbedingung `lastUpdateTime`. Gemeinsames Tageslimit in `aiTitelUebersetzungLimits` unter `automatikTexte` (1000 Dokumente), fail closed.
- **`backfillTextUebersetzungen`** (Übersetzungen von Listen, Menüs, Events, Tutorials und der Kochschule für den Bestand nachtragen, Einstellungen › KI): nur `admin` (Rolle über `requireAiCaller`, danach Admin-Prüfung). Geht Listen, Menüs, Events, Tutorials und Kochschule nacheinander durch, seitenweise nach Dokument-ID bzw. Pfad (Collection-Group `events`) mit Cursor (höchstens 50 Dokumente je Aufruf, Cursor geprüft), bis zu 25 Dokumente je Gemini-Aufruf (Kochschule: 5, gelesen ohne die Screenshots), schreibt wie die Trigger nur `textUebersetzung` mit Vorbedingung. Jedes übersetzte Dokument zählt gegen das Titel-Tageslimit des Admins in `aiTitelUebersetzungLimits` (10000).
- **Tageslimits** je Person und Berliner Tag, Zähler nur per Admin SDK: `aiScanLimits` (Scans und Importe, auch für die Kurzbefehl-Endpunkte und die Wein-Analyse `analysiereWeinUrl`), `aiRephraseLimits` (Umformulieren), `aiVersionLimits` (`applyRecipeVersionChanges`, Admin 1000, Moderator 100, Mitglied 40), `aiNutritionLimits` (`parseIngredientAmountG`, `calculateNutritionFromOpenFoodFacts`, `generateNutritionFromReference`; Admin 5000, Moderator 1000, Mitglied 500), `aiWeinprofilLimits` (`generateWeinprofile` und `backfillWeinprofile`, gezählt je von Gemini geschätztes Rezept, übersprungene Rezepte mit aktuellem Profil zählen nicht; Grenzen wie `aiNutritionLimits`), `aiAblaufprofilLimits` (`generateAblaufprofile`, `backfillAblaufprofile` und `ergaenzeAblaufStufen`, gezählt wie `aiWeinprofilLimits`, Grenzen wie `aiNutritionLimits`), `aiTitelUebersetzungLimits` (`uebersetzeRezeptTitel` gemeinsam unter `automatik`, 3000 Titel; `uebersetzeListenTexte`, `uebersetzeMenueTexte`, `uebersetzeEventTexte`, `uebersetzeTutorialTexte` und `uebersetzeKochschuleTexte` gemeinsam unter `automatikTexte`, 1000 Dokumente; `backfillTitelUebersetzungen` und `backfillTextUebersetzungen` je Admin, zusammen 10000 Titel, Listen, Menüs, Events, Tutorials und Einträge der Kochschule), `aiInhaltUebersetzungLimits` (`uebersetzeRezeptInhalt` gemeinsam unter `automatik`, 1000 Rezepte; `backfillInhaltUebersetzungen` je Admin, 3000 Rezepte), `aiListenUebersetzungLimits` (`uebersetzeListenwerte` je Admin, 100 Aufrufe; `uebersetzeListenwerteAutomatisch` gemeinsam unter `automatik`, 50 Aufrufe zu je bis zu 100 Werten). Ist der Zähler nicht prüfbar, wird der Aufruf abgelehnt. Alle Tageszähler löscht `nightlyLoeschfristen` nach 30 Tagen; die Liste samt Fristen steht in `functions/shared/loeschfristen.js`, ein Test meldet eine Zähler-Sammlung ohne Frist (Tech-Check K5). Der Import-Sweeper `recoverStuckImportJobs` hat einen eigenen Zähler `importSweeperLimits` (20 Neustarts je Autor und Tag, Tech-Check S21), damit hängengebliebene App-Imports nicht gegen das Scan-Limit zählen; ist er nicht prüfbar, bleibt der Job liegen und wird im nächsten Lauf erneut geprüft.

## Freigabe-Links (Cloud Functions ohne Login)

Gäste und Abgemeldete lesen `recipes` nicht direkt; geteilte Rezepte und Menüs kommen über öffentliche
Callables (`invoker: 'public'`, CORS auf die App-Adressen; ein geteiltes Menü auch für angemeldete Mitglieder,
denn es kann privat sein, Tech-Check S38) in `functions/handlers/sharing.js`. Einzige
Berechtigung ist die `shareId` (UUID, wird vor dem Zugriff geprüft).

Jedes neue Menü bekommt seine `shareId` beim Anlegen (`addMenu`, Entscheidung des Eigentümers, 28.12.2026), wie neue
Rezepte schon länger. Ein privates Menü bleibt damit privat: Die `shareId` steht nur im Menüdokument, und das lesen nur
Autor, Admins und der Eigentümer eines verknüpften Events. Ist das Menü veröffentlicht (`privat == false`), liest sie jeder mit Rolle,
auch ein anonymer Gast, und kommt darüber mit `getSharedRecipesByIds` an alle Rezepte des Menüs, auch an solche aus
privaten Listen. Das galt schon vorher für geteilte Menüs, jetzt gilt es für jedes neue, das veröffentlicht wird.

- **`getSharedRecipeByShareId`**, **`getSharedMenuByShareId`**: das Rezept bzw. Menü mit dieser `shareId`.
- **`getSharedRecipesByIds`**: nur Rezepte, die im geteilten Menü stehen (höchstens 100 IDs je Aufruf).
- **`getSharedLinkedRecipes`**: die in den Zutaten des geteilten Rezepts verlinkten Rezepte (`#recipe:{id}:{name}`),
  Stufe für Stufe weiter, höchstens 50 gelesene Rezepte je Aufruf. Geliefert wird ein verlinktes Rezept nur, wenn
  es kein Entwurf und kein laufender Import ist und öffentlich ist (ohne Liste, öffentliche Liste oder
  veröffentlicht) oder in derselben Liste liegt wie das geteilte Rezept, sofern dieses selbst nur für die Liste
  sichtbar ist: Wer den Link hat, sieht diese Liste schon. Was nicht geliefert wird, wird nicht weiterverfolgt.
  Die Freigabe-Seite ruft die Function auch für angemeldete Mitglieder auf, damit ein Link für alle dasselbe zeigt.
- **`getSharedMenuWeine`** (Weinbegleitung auf der Freigabe-Seite eines Menüs, Vorhaben Weinbegleitung (d)): nur
  Weine und Sekt (`wein`, `wein_weisswein`, `wein_rose`, `wein_rotwein`, `sekt`) aus der Getränke-Bibliothek des
  Menü-Autors, aus den Abschnitten (`drinkIds`) und aus dem verknüpften Event (`customDrinkIds`), je Wein nur `id`,
  `name`, Foto-URL, `kategorie`, `rebsorten` und `geschmacksprofil`: keine Mengen, Gäste, Preise oder sonstigen
  Event-Daten. Event-Weine nur, wenn `eventOwnerId` gleich `authorId` ist; gelesen wird nur unter
  `users/{authorId}/…`, höchstens das Event und 50 Getränke. `authorId`, `eventId` und `eventOwnerId` setzt der
  Client, die Rules prüfen sie bisher nicht (Tech-Check S36). Die App ruft die Function auf der Freigabe-Seite für
  alle, die das Event nicht lesen dürfen (Gäste, andere Mitglieder), und für Gäste ohne Anmeldung, die keine
  Getränke-Bibliothek lesen. `firestore.rules` bleibt dafür unverändert.
- **Ausgeliefert wird nicht das ganze Dokument:** Diese Callables und `getGuestRecipes` (Rezepte für anonyme
  Gäste) geben jedes Rezept über `rezeptFuerAusgabe` (`functions/shared/rezeptAusgabe.js`) heraus. Es entfernt
  Felder, die nur die eigene App braucht: `importSource`, den Schnappschuss der Importquelle (Link oder Text; Fotos
  liegen seit Tech-Check S44 in `importFotos`, vorher standen sie hier, ältere mit EXIF samt GPS). Die App entfernt
  ihn außerdem beim Bestätigen eines Imports und beim Bearbeiten eines Rezepts, das ihn noch trägt (Tech-Check S33).
  Ebenso `authorName`, Vor- und Nachname des Autors als Text aus dem alten CSV-Import, den die App nicht liest (sie
  löst `authorId` auf). Der Import schreibt ihn nicht mehr, `addRecipe` übernimmt ihn nicht aus exportierten
  Rezepten, aus dem Bestand ist er seit dem 21.12.2026 entfernt (Tech-Check S39).
- **`bringRecipeExport`** (HTTP, Hosting-Rewrite `/bring-export`): Übergabe der Einkaufsliste an Bring!, auch für
  Besucher eines Freigabe-Links. Ein POST legt die Zeilen in `bringExports` ab und liefert eine `exportId`, unter der
  Bring! sie zehn Minuten lang als HTML-Seite abholt (`Cache-Control: no-store`). Angenommen werden nur Texte, höchstens
  500 Zeilen mit je 500 Zeichen, und nur zu einem Rezept oder Menü mit dieser `shareId` oder zu einem Event (dann ist
  `shareId` die Event-ID, und die App schickt `eventOwnerId` mit); alles andere bekommt 400 und wird nicht gespeichert.
- **`shareRecipe`** (HTTP, Hosting-Rewrite `/share/**`): leitet Browser ohne Lesezugriff in die App weiter,
  Vorschau-Crawlern (User-Agent mit „bot“, WhatsApp usw.) gibt sie nur Open-Graph-Angaben (Titel, Beschreibung
  oder die ersten fünf Zutaten, Bild). Für **Claude** (User-Agent `Claude-User`, ein Abruf, den ein Nutzer im
  Gespräch auslöst) liefert sie das Rezept als schlichtes HTML (`functions/rezeptLesefassung.js`): Titel,
  Eckdaten, Zutaten, Schritte, Notizen, Quelle und die verlinkten Rezepte nach den Regeln von
  `getSharedLinkedRecipes`, ohne interne Felder (Autor, Liste, `shareId`). Das ist nicht mehr, als die
  `shareId` über die Callables ohnehin freigibt; der User-Agent ist keine Berechtigung, nur die Wahl der
  Darstellung. Die Antwort trägt `Cache-Control: private, no-store` (eine zurückgenommene Freigabe wirkt sofort,
  kein Browser bekommt die Fassung aus einem Cache) und `X-Robots-Tag: noindex, nofollow`. `public/robots.txt`
  sperrt alles und gibt nur `Claude-User` den Pfad `/share/` frei; Training (`ClaudeBot`) und Suche
  (`Claude-SearchBot`) bleiben ausgesperrt (erzwungen durch `src/hostingPolicy.test.js`). Menü-Links
  (`#menu-share/…`) stehen hinter `#` und erreichen den Server nicht; für Claude sind sie nicht lesbar.

## Fehler auf den Geräten

Die App meldet Fehler, die sonst nur in der Konsole eines Handys stünden, an die Function `meldeFehler` (Tech-Check M29,
`src/utils/fehlerMeldung.js` → `functions/shared/fehlerProtokoll.js`): abgestürzte Ansichten (`src/app/Fehlergrenze.js`), nicht
geladene Teile der App, unbehandelte Fehler und Live-Abos, die Firestore einem Mitglied ablehnt (`src/utils/aboFehler.js`).

- **Ohne Anmeldung erreichbar**, sonst fehlten Fehler auf der Anmeldeseite und hinter geteilten Links. Die Function schreibt nur in
  `fehlerTage` und `fehlerFaelle`, liest sonst nichts und antwortet immer leer (204). Die App schickt keine Anmeldung, kein Cookie
  und keine Seitenadresse mit.
- **Kein Personenbezug:** Fehlerart und Ansicht kommen aus festen Listen, Unbekanntes wird „sonstige“. Der Text läuft vor dem
  Speichern durch `functions/shared/fehlerText.js`: Adressen, E-Mails, IDs, Dokumentpfade und Zitate aus Inhalten fallen weg, höchstens
  200 Zeichen bleiben. Vom `User-Agent` bleibt nur der Gerätetyp. Wer die App selbst einen Fehler werfen lässt, setzt keine Namen und
  Titel in dessen Text: Freien Text ohne Anführungszeichen erkennt die Bereinigung nicht als Namen.
- **Grenzen:** je Gerät 10 Meldungen am Tag, höchstens 3 je Fehlerart, derselbe Fehler einmal (in der App); je Anschluss 30 in der
  Stunde (`absenderAnschluss`, nur im Arbeitsspeicher der einen Instanz); insgesamt 500 am Tag und 50 verschiedene Fehler. Was darüber
  liegt, fällt weg, die Mail sagt es. `maxInstances: 1` begrenzt die Kosten.
- Die Meldungen sind nicht vertrauenswürdig: Wer die Adresse kennt, kann Fehler erfinden. Sie stehen deshalb nur in der Mail an die
  Admins (durch `escapeHtml`) und lösen nichts aus.

## Serverseitige Abrufe fremder Seiten

- **Link-Vorschau** (`functions/linkVorschau.js`, genutzt von `wichtelTeilnahme` beim Speichern eines
  Eintrags mit Link, also ohne Login erreichbar; Berechtigung ist das Wichtel-Token): nur GET auf http/https
  mit Standard-Port, keine Zugangsdaten in der Adresse. Erlaubt sind nur öffentliche IP-Adressen; geprüft wird
  im DNS-Lookup beim Verbindungsaufbau, also für jede Weiterleitung (höchstens 5) und ohne Lücke für
  DNS-Rebinding. Je Abruf 5 s und 2 MB. Zurück gehen nur Bild-Adresse, Titel und Seitenname. Das Bild lädt
  der Browser des Betrachters direkt vom Shop, ohne Referrer (die Teilnehmer-URL enthält das Token).
- **Rezept-Import** (`fetchRecipeHtml`, `importRecipeCallable`, `importRecipeShortcut`,
  `scrapeInstagramReel`, `scrapeInstagramReelShortcut`; Tech-Check S28, behoben mit PR #3697): `assertPublicUrl`
  (`functions/shared/importSources.js`) prüft vorab Protokoll (nur http/https), Zugangsdaten in der Adresse und
  IP-Adressen im Link mit derselben Liste wie die Link-Vorschau. Abgerufen wird über `abrufOeffentlich`
  (`functions/shared/oeffentlicherAbruf.js`): Die aufgelöste Adresse wird beim Verbindungsaufbau geprüft, jede
  Weiterleitung einzeln (höchstens 5), ein gesperrtes Ziel bricht mit `invalid-argument` ab; ebenso lädt
  `vorschaubilderNachtragen` Bild-URLs aus Rezeptdaten. Die Browser-Seiten (Bildschirmfoto, Screenshot-Phase des
  Imports, Instagram) prüfen über `schuetzeSeite` jede Anfrage vor dem Abschicken – Navigation, Weiterleitung,
  Unterressource. Restrisiko, bewusst: Chrome löst den Namen nach der Prüfung selbst noch einmal auf
  (DNS-Rebinding theoretisch möglich); der Download des Instagram-Videos nutzt weiter `fetch` (die Adresse stammt
  aus den Antworten der geprüften Seite). Die Wein-Analyse (`analysiereWeinUrl`) nutzt dieselben Helfer, siehe
  „KI-Functions“.

## Aufnahmeort in Fotos

Rezept- und Getränkefotos darf jeder lesen, der ihren Link kennt (`allow read: if true` in `storage.rules`); beim Teilen
geht der Link mit. Auflisten lassen sich die Ordner nicht. Handys schreiben Koordinaten, Zeit und Kamera in jedes Foto,
am 28.12.2026 standen in 102 von 113 Rezeptfotos die Koordinaten (Tech-Check S46). Deshalb:

- **Beim Hochladen** nimmt die App diese Angaben aus der Datei (`uploadImageToFolder` in `src/utils/storageUtils.js`,
  Rezepte und Getränke). Das Bild wird dabei nicht neu kodiert, Drehung, Farbprofil und HDR bleiben. Lässt sich der
  Aufbau einer Datei nicht lesen, wird das Bild neu kodiert statt mit Ort hochgeladen.
- **Jede Nacht um 1:15** bereinigt `fotosOhneAufnahmeort` (`functions/shared/bildMetadatenLauf.js`), was noch keinen
  Vermerk `ohneMetadaten` an der Datei trägt: den Bestand (Entscheidung des Eigentümers vom 28.12.2026) und was Geräte
  mit alter App-Version noch hochladen. Der Lauf überschreibt nur, wenn die Bildpunkte gleich bleiben.
- **Vorschaubilder** entstehen neu und tragen keine Angaben, ebenso die verkleinerten Kopien beim Foto-Import und
  die Profilfotos.

Wer einen neuen Weg baut, auf dem Fotos nach Storage gelangen, nutzt `uploadImageToFolder` oder nimmt den Ordner in die
Liste `ORDNER` des Laufs auf. Der Code zum Entfernen steht zweimal, in `src/utils/bildMetadaten.js` und
`functions/shared/bildMetadaten.js`; ein Test hält beide gleich.

## Fotos löschen

Fotos gespeicherter Rezepte löscht nur der Server (Tech-Check P56). Fällt ein Foto weg oder wird das Rezept gelöscht,
vergleicht der Trigger `raeumeRezeptFotosAuf` (`functions/shared/rezeptFotos.js`) das Rezept vorher und nachher und
löscht die Dateien samt Vorschaubildern, wenn kein anderes Rezept sie zeigt: Eine neue Version übernimmt die Links ihres
Originals. Die Links schreibt der Client, deshalb löscht der Trigger nur unter `recipes/` und `thumbnails/`, nie Menü-,
Kategorie-, Themen- oder Getränkebilder, auch wenn ein Rezept auf sie zeigt.

Die App löscht nur Fotos, die im Formular hochgeladen und nie gespeichert wurden (`src/hooks/useUngespeicherteFotos.js`).
Mehr erlauben auch die Regeln nicht: Löschen geht bis einen Tag nach dem Hochladen, ersetzen gar nicht (Tech-Check S47).

Die Collagen der Menüs (`recipes/menu-grid-…`, je Menü eine helle und eine dunkle) legt die App beim Speichern unter neuem
Namen ab und löscht nie eine. Was kein Menü mehr nennt, löscht nachts um 1:30 `nightlyLoeschfristen`
(`functions/shared/menueCollagen.js`, Tech-Check S51), frühestens einen Tag nach dem Hochladen.

## Konto löschen

Ein Konto löscht nur ein Admin, in der Benutzerverwaltung. Die App entfernt dabei nur `users/{uid}`; den Rest räumt der
Trigger `syncPublicProfile` auf (`functions/accountCleanup.js`, Entscheidungen des Eigentümers vom 25.10., 28.12. und
29.12.2026, Tech-Check S23, S49 und S50). Es gibt kein Zurück.

| Weg | Bleibt |
| --- | --- |
| Login samt E-Mail-Adresse, Profil und Profilfoto | Öffentliche Rezepte und Menüs |
| Gästeliste, Events, Wichtelrunden (auch laufende) | Eigene Getränke (`customDrinks`), mit ihnen rechnen alle |
| Private Menüs (ihre Collagen im nächsten Nachtlauf), nicht öffentliche Rezepte samt Fotos | Bewertungen, ohne Namen |
| Eigene Listen ohne andere Mitglieder, samt offenen Einladungen | Listen mit anderen Mitgliedern: Sie gehen an ein Mitglied über, das Listen verwalten darf, sonst an das nächste |
| Kochtagebuch, Vorrat, Einkaufslisten, Merklisten, Kochsitzung, Weckrufe, unfertige Importe | Aufruf-Protokolle für Admins, ohne Namen |
| Follow-Verbindungen in beide Richtungen, Kurzbefehl-Schlüssel, alles übrige unter `users/{uid}` | Rezeptverlauf in BigQuery (siehe unten) |

An Bewertungen und Aufrufen steht danach „Anonym“, gezählt werden sie weiter. Die Einträge tragen noch die uid; sie führt
zu keiner Person mehr. Konten, die vor dem 29.12.2026 gelöscht wurden, stehen dort weiter mit Namen.

Scheitert ein Schritt, laufen die übrigen trotzdem, und die Function endet mit einem Fehler, der sie nennt. Der alte Login
kann noch bis zu eine Stunde gelten, so lange läuft ein ausgestelltes Token. Eine neue Sammlung, die an einem Konto hängt,
gehört in `accountCleanup.js`; ein Test vergleicht mit `firestore.rules`.

## Küchentypen und Speisekategorien umbenennen und löschen

Rezepte, Kochschule, Themen für „Für dich entdeckt“, Symbole und Kategoriebilder nennen einen Küchentyp oder eine Speisekategorie beim Namen. Ändert ihn jemand unter Einstellungen › Listen & Kategorien oder im Küchenbetrieb, zieht `uebernimmListenAenderungen` (`functions/listenAenderungen.js`, Tech-Check P61) ihn überall nach. Bis Dezember 2026 schrieb das der Client, und bei Moderatoren blieben fremde Rezepte, das Symbol und das Kategoriebild beim alten Namen, weil die Regeln es ihnen verbieten.

- **Aufrufen dürfen** es Admins und Moderatoren, dazu die Rolle `edit` mit `appCalls` oder `kuecheFab` in `rolePermissions/edit` (diese Rechte öffnen den Reiter Kulinariktypen). Ein allgemeines Schreibrecht auf fremde Rezepte bekommt dadurch niemand (Entscheidung des Eigentümers, 28.12.2026).
- **Entgegen nimmt** die Function nur die Liste und je Eintrag den bisherigen und den neuen Namen (höchstens 100). Geschrieben werden nur diese Namen, alles in einer Transaktion.
- **Gelöschte Namen** verschwinden aus Rezepten, Kochschule und Kategoriebildern. In der Regel eines Themas bleiben sie stehen: Ohne sie passte die Regel womöglich auf alle Rezepte.

Die Liste selbst (`settings/app`) speichert der Client danach. Scheitert er, lässt sich dieselbe Änderung wiederholen.

## BigQuery-Export der Rezepte

Jede Änderung an `recipes` landet als neue Zeile in `broubook.firestore_export.recipes_raw_changelog`, mit der neuen
und der alten Fassung des Dokuments, ebenso die `ablaufprofile` in einer eigenen Tabelle. Eingerichtet ist das in der
Firebase-Konsole, nicht im Repo; der Aufbau entspricht der Erweiterung „Stream Firestore to BigQuery“. Daraus
entstehen Auswertungen, zum Beispiel für die Vorhaben in `docs/vorhaben/`.

- **Wer liest:** alle mit BigQuery-Zugriff im Google-Cloud-Projekt. Die Regeln in `firestore.rules` gelten dort nicht,
  auch Rezepte aus privaten Listen und Entwürfe stehen darin.
- **Kein Ablauf:** Der Verlauf bleibt, samt gelöschten Rezepten (Entscheidung des Eigentümers vom 28.12.2026,
  Tech-Check S34). Löscht jemand sein Konto, bleiben frühere Fassungen seiner Rezepte hier mit der Nutzer-ID stehen.
- **Was nicht hineingehört:** Fotos und Namen. Importfotos liegen deshalb nicht im Rezept (`importFotos`), `authorName`
  schreibt niemand mehr (Tech-Check S39). Am 28.12.2026 sind Importfotos, eingebettete Bilder und `authorName` aus dem
  Verlauf entfernt worden (992 von 1.205 Zeilen, die Tabelle hat statt 185 noch 10,5 MB); Rezepttexte und Zeitpunkte
  sind unverändert. BigQuery hält gelöschte Inhalte noch bis zu 14 Tage wiederherstellbar.
- **Konto:** Die Functions des Exports (`kit-firestore-bigquery-export-…` und `kit-ablaufprofile-export-…`) laufen unter
  zwei eigenen Dienstkonten (`firebase-fn-…`). An den Standardkonten von Google Cloud hängt der Export nicht, auch seine
  Auslöser nicht (nachgesehen am 29.12.2026, Tech-Check S53).
- **Neue Felder in `recipes`** gehen automatisch mit. Wer dort etwas Persönliches oder Großes ablegen will, legt es
  in eine eigene Sammlung.

## Bekannte Lücken

Die Tests in `rules-tests/access.test.js` halten diese Zustände fest (sie ersetzen das frühere Skript `scripts/testFirestoreRules.mjs`, dessen Fälle übernommen sind) (Name enthält „BEKANNTE LÜCKE"). Wer eine Lücke schließt, kehrt den Test um.

1. **`recipes`:** Jedes Mitglied kann auch Entwürfe und Rezepte privater Listen anderer lesen. Regeln filtern keine Abfragen, und der Client lädt die ganze Collection (`subscribeToRecipes`). Schließen geht nur über einen Umbau der Abfragen im Client. Gäste und Abgemeldete lesen `recipes` nicht mehr direkt (PR #3426), das Mitglieder-Rest ist laut Tech-Check S2 eine bewusste Entscheidung des Betreibers vom 14.10.2026.
2. **`groups` (Rest nach S16, geschlossen im November 2026):** Gäste und fremde Mitglieder lesen private Listen nicht mehr. Die E-Mail-Adressen noch nicht registrierter Eingeladener stehen nicht mehr im Listendokument, sondern in `groupInvitations` (nur Cloud Functions). Den Altbestand hat eine geplante Function im November 2026 dorthin verlagert; sie und der Lesezweig für das alte Feld sind danach entfernt worden.
3. **`publicProfiles`:** Auch anonyme Gäste lesen Vor- und Nachnamen aller Mitglieder. Einschränken auf Mitglieder würde Gästen die Autorennamen nehmen.
4. **`cookDates`:** Jedes Mitglied liest alle Einträge (gewollt für den Kochbuch-Dialog, aber Datenschutz-relevant). Anonyme Gäste dürfen eigene Einträge anlegen.
5. **Import-Jobs und KI-Limit (Tech-Check S21, begrenzt):** `recoverStuckImportJobs` führt jedes temporäre Rezept (`isTemp`, `importStatus` queued/processing/error, Heartbeat älter als 5 Minuten) mit Gemini aus, ohne Prüfung von `importOrigin`. Die In-App-Import-Queue legt solche Dokumente selbst an, die Regeln können sie nicht sperren. Ein Mitglied ab `edit` kann so weiter Gemini-Läufe anstoßen, aber nur noch bis zum Sweeper-Tageslimit von 20 Neustarts je Autor (vorher rund 2.900 am Tag insgesamt). Dieses Limit ist vom Scan-Limit getrennt: wer es nutzt, umgeht das Scan-Limit nicht mehr unbegrenzt, hat aber zusätzlich zu diesem ein eigenes Budget.
6. **`groups` schreiben (Tech-Check S31, geschlossen im Dezember 2026):** Bis dahin zählte nur die Rolle ab `edit`; wer die ID einer fremden Liste kannte (sie steht als `groupId` an jedem Rezept darin, Punkt 1), konnte sich eintragen, die Liste lesen, umbenennen oder löschen. Jetzt gilt je Schreibweg eine Regel (Tabelle oben), geprüft in `rules-tests/listen.test.js`. Rest: Wer eine eigene Liste auf eine fremde Zielliste zeigen lässt, deren ID er kennt, kann dort einzelne Rezepte ergänzen. Die App bietet als Ziel nur eigene Listen an; lesen, umbenennen, entfernen oder löschen geht auch so nicht.

## Tests der Regeln

`rules-tests/` enthält Tests gegen den Firestore- und den Storage-Emulator (`@firebase/rules-unit-testing`; `storage.test.js` für `storage.rules`). Sie laufen in der CI (Job „Firestore Rules") und lokal:

```bash
(cd functions && npm ci)   # für functions.test.js
cd rules-tests
npm ci
npm test   # startet die Emulatoren, braucht Java 25 (CI: Node 24)
```

`functions.test.js` prüft keine Regeln, sondern die Functions mit dem echten Admin SDK: jeden Zeitplan einmal, dazu Konto und Fotos (Tech-Check F15).

Neue oder geänderte Regeln brauchen einen Test pro Rolle (nicht angemeldet, anonym, Mitglied, Editor, Admin), jeweils mit Erlaubt- und Verboten-Fall.

## Deployment

To deploy these security rules to Firebase:

1. Make sure you have the Firebase CLI installed:
   ```bash
   npm install -g firebase-tools
   ```

2. Login to Firebase:
   ```bash
   firebase login
   ```

3. Initialize Firebase in the project (if not already done):
   ```bash
   firebase init
   ```
   Select Firestore when prompted and use the existing `firestore.rules` file.

4. Deploy the security rules:
   ```bash
   firebase deploy --only firestore:rules
   ```

## Testing

You can test the security rules locally using the Firebase Emulator:

```bash
firebase emulators:start
```

## Important Notes

- These rules work in conjunction with the client-side filtering implemented in the application
- Client-side filtering provides immediate UX feedback
- Server-side rules (Firestore) provide the actual security enforcement
- Both layers are necessary for proper security and user experience

## Technische Analyse: Zugriffsprobleme RecipeBook

_Quelle: `ZUGRIFFSPROBLEME_ANALYSE.md` (zusammengeführt)._

> **⚠️ Historisches Dokument.** Diese Analyse stammt vom 14. Februar 2026 und
> beschreibt den Betrieb auf GitHub Pages. Seit März 2026 läuft die App auf
> Firebase Hosting (<https://broubook.web.app>); alle Pages-spezifischen
> Fehlerbilder und Lösungswege unten sind damit gegenstandslos. Aktuell gültig
> sind [DEPLOYMENT.md](../setup/deployment.md) und
> [ZUGRIFF_SCHNELLHILFE.md](../user/zugriff.md).

### 🔍 Übersicht

Dieses Dokument analysiert potenzielle Zugriffsprobleme beim RecipeBook-System und deren technische Ursachen. Es richtet sich an Entwickler und technisch versierte Administratoren.

**Analysedatum:** 14. Februar 2026  
**System:** RecipeBook Progressive Web App  
**Technologie-Stack:** React 19, Firebase (Firestore + Authentication), GitHub Pages

---

### 1. Systemarchitektur-Übersicht

#### 1.1 Hauptkomponenten

```
┌─────────────────────────────────────────────────┐
│                   Browser                        │
│  ┌───────────────────────────────────────────┐  │
│  │        RecipeBook React App               │  │
│  │  ┌──────────────┐  ┌──────────────────┐  │  │
│  │  │  Login/Auth  │  │  Recipe Display  │  │  │
│  │  └──────────────┘  └──────────────────┘  │  │
│  └───────────────────────────────────────────┘  │
└─────────────────────────────────────────────────┘
           ▲                         ▲
           │ Auth                    │ Data
           ▼                         ▼
┌─────────────────────────────────────────────────┐
│              Firebase Services                   │
│  ┌──────────────┐      ┌──────────────────────┐ │
│  │ Authentication│      │  Firestore Database  │ │
│  │  (Email/PW)  │      │  (Recipes, Users)    │ │
│  └──────────────┘      └──────────────────────┘ │
└─────────────────────────────────────────────────┘
```

#### 1.2 Authentifizierungsfluss

1. **Benutzer öffnet App** → Lädt von GitHub Pages
2. **Firebase Auth prüft Session** → Validiert gespeicherte Anmeldung
3. **Bei Erfolg** → Lädt Benutzerdaten aus Firestore
4. **Bei Fehler** → Zeigt Login-Bildschirm

---

### 2. Identifizierte Problemkategorien

#### 2.1 ❌ Deployment-bezogene Probleme

##### Problem A1: Leere Seite nach Deployment
**Symptom:** GitHub Pages zeigt leere weiße Seite  
**Ursache:** Firebase-Umgebungsvariablen fehlen in GitHub Actions  
**Technische Details:**
- Die `.env.local`-Datei wird nicht ins Repository committed (gitignore)
- GitHub Actions benötigt Secrets für Firebase-Konfiguration
- Ohne diese Secrets schlägt die Firebase-Initialisierung fehl

**Code-Referenz:** `src/firebase.js`, Zeilen 22-29
```javascript
if (!firebaseConfig.apiKey || !firebaseConfig.projectId) {
  throw new Error('Firebase configuration is missing!');
}
```

**Lösung:** Siehe `GITHUB_SECRETS_SETUP.md`

##### Problem A2: 404-Fehler auf GitHub Pages
**Symptom:** Seite nicht erreichbar  
**Ursache:** GitHub Pages nicht korrekt konfiguriert  
**Lösung:**
- Settings → Pages → Source: "GitHub Actions" auswählen
- Nicht "Deploy from a branch" verwenden

---

#### 2.2 🔐 Firebase Authentication Probleme

##### Problem B1: Login funktioniert nicht
**Symptome:**
- "Anmeldung fehlgeschlagen" Fehlermeldung
- Benutzer wird nicht angemeldet
- Fehler in Browser-Konsole

**Mögliche Ursachen:**

1. **Firebase Authentication nicht aktiviert**
   - **Prüfung:** Firebase Console → Authentication → Sign-in method
   - **Erforderlich:** Email/Password aktiviert
   - **Fehlercode:** `auth/operation-not-allowed`

2. **Falsche Zugangsdaten**
   - **Prüfung:** Email-Adresse korrekt geschrieben?
   - **Häufig:** Leerzeichen am Anfang/Ende (wird automatisch getrimmt)
   - **Code:** `src/components/Login.js`, Zeile 17

3. **Benutzer existiert nicht in Firestore**
   - **Prüfung:** Firebase Console → Firestore → Collection "users"
   - **Problem:** Inkonsistenz zwischen Auth und Firestore
   - **Code:** `src/utils/userManagement.js`

4. **Firestore Security Rules zu restriktiv**
   - **Symptom:** "Missing or insufficient permissions"
   - **Prüfung:** Firebase Console → Firestore → Rules
   - **Erforderlich:** Authentifizierte Benutzer müssen lesen können

**Code-Analyse - Login-Prozess:**
```javascript
// src/utils/userManagement.js
export async function loginUser(email, password) {
  // 1. Hash-Passwort für Vergleich
  const hashedPassword = await hashPassword(password);
  
  // 2. Suche Benutzer in Firestore
  const userDoc = await getDoc(doc(db, 'users', email));
  
  // 3. Validiere Passwort
  if (userDoc.data().password !== hashedPassword) {
    return { success: false, message: 'Falsches Passwort' };
  }
  
  // 4. Speichere Session
  sessionStorage.setItem('currentUser', JSON.stringify(userData));
}
```

##### Problem B2: Registrierung schlägt fehl
**Symptome:**
- Neuer Benutzer kann nicht erstellt werden
- Fehlermeldung bei Registrierung

**Mögliche Ursachen:**

1. **Cloud Function `createUserProfile` schlägt fehl** (Log der Function ansehen)
   ```javascript
   // Das Profil legt nur die Cloud Function createUserProfile an, für Clients ist CREATE gesperrt:
   match /users/{userId} {
     allow create: if false;
   }
   ```

2. **Email bereits vergeben**
   - **Prüfung:** Firestore Collection "users" nach Email durchsuchen

3. **Passwort-Anforderungen nicht erfüllt**
   - **Mindestlänge:** 6 Zeichen (Firebase Standard)

##### Problem B3: Erster Benutzer wird nicht als Admin erstellt
**Symptom:** Erster Benutzer hat nur "Lesen"-Rechte  
**Ursache:** Logik-Fehler in Registrierung  
**Code-Referenz:** `src/utils/userManagement.js`

```javascript
export async function registerUser(userData) {
  const usersSnapshot = await getDocs(collection(db, 'users'));
  const isFirstUser = usersSnapshot.empty;
  
  const newUser = {
    ...userData,
    permission: isFirstUser ? 'administrator' : 'read',
    // ...
  };
}
```

**Prüfung:**
1. Firebase Console → Firestore → users
2. Ist Collection leer? → Erster Benutzer sollte "administrator" sein
3. Ansonsten → Manuell Berechtigung ändern

---

#### 2.3 🔒 Berechtigungsprobleme

##### Problem C1: Benutzer kann keine Rezepte erstellen
**Symptom:** "Rezept hinzufügen"-Button nicht sichtbar oder funktionslos  
**Ursache:** Unzureichende Benutzerberechtigungen

**Berechtigungshierarchie:**
```
Administrator > Bearbeiten > Kommentieren > Lesen > Gast
```

**Code-Analyse - Berechtigungsprüfung:**
```javascript
// src/utils/userManagement.js
export function hasPermission(user, requiredPermission) {
  const hierarchy = ['guest', 'read', 'comment', 'edit', 'administrator'];
  const userLevel = hierarchy.indexOf(user?.permission || 'guest');
  const requiredLevel = hierarchy.indexOf(requiredPermission);
  return userLevel >= requiredLevel;
}
```

**Erforderliche Berechtigung für:**
- Rezepte erstellen: `edit` oder höher
- Rezepte bearbeiten: `edit` oder höher (eigene) / `administrator` (alle)
- Rezepte löschen: `administrator`
- Benutzer verwalten: `administrator`

**Lösung:**
1. Als Administrator anmelden
2. Einstellungen → Benutzerverwaltung
3. Berechtigung ändern: 🔐-Symbol → "Bearbeiten" auswählen

##### Problem C2: Gastmodus-Beschränkungen
**Symptom:** Als Gast sehr eingeschränkte Funktionen  
**Erklärung:** Beabsichtigtes Verhalten

**Gast-Berechtigungen:**
- ✅ Rezepte ansehen
- ❌ Rezepte erstellen/bearbeiten/löschen
- ❌ Favoriten speichern (nur temporär in Session)
- ❌ Menüs erstellen

---

#### 2.4 🌐 Netzwerk- und Offline-Probleme

##### Problem D1: Daten werden nicht geladen
**Symptom:** Rezeptliste bleibt leer, trotz Anmeldung  
**Ursachen:**

1. **Keine Internetverbindung**
   - **Prüfung:** Browser DevTools → Network Tab
   - **Offline:** Firestore lädt aus IndexedDB Cache
   - **Problem:** Beim ersten Besuch keine Daten im Cache

2. **Firestore Read-Berechtigung fehlt**
   ```javascript
   // Firestore Rules
   match /recipes/{recipeId} {
     allow read: if request.auth != null; // Muss gesetzt sein!
   }
   ```

3. **Firebase-Konfiguration fehlerhaft**
   - **Symptom:** Fehler in Console: "Firebase: Error"
   - **Prüfung:** Alle 7 Umgebungsvariablen korrekt?

**Debug-Schritte:**
```javascript
// Browser Console:
console.log('Firebase Config:', {
  apiKey: process.env.REACT_APP_FIREBASE_API_KEY ? 'SET' : 'MISSING',
  projectId: process.env.REACT_APP_FIREBASE_PROJECT_ID ? 'SET' : 'MISSING'
});
```

##### Problem D2: Offline-Synchronisation schlägt fehl
**Symptom:** Offline erstellte Rezepte werden nicht synchronisiert  
**Ursache:** IndexedDB Persistence nicht aktiviert oder Browser unterstützt es nicht

**Code-Referenz:** `src/firebase.js`, Zeilen 41-49
```javascript
enableIndexedDbPersistence(db).catch((err) => {
  if (err.code === 'failed-precondition') {
    // Mehrere Tabs offen - nur ein Tab kann Persistence nutzen
  } else if (err.code === 'unimplemented') {
    // Browser unterstützt Persistence nicht
  }
});
```

**Lösung:**
- Nur ein Browser-Tab öffnen
- Modernen Browser verwenden (Chrome, Firefox, Safari)
- Private/Inkognito-Modus vermeiden (kann IndexedDB blockieren)

---

#### 2.5 🗄️ Firestore Security Rules Probleme

##### Problem E1: "Missing or insufficient permissions"
**Symptom:** Fehler beim Lesen/Schreiben von Daten  
**Ursache:** Firestore Security Rules zu restriktiv oder falsch konfiguriert

> 🚨 **SICHERHEITSWARNUNG:** Verwenden Sie in Konfigurationsbeispielen **niemals** Regeln wie `allow create: if true`, `allow read, write: if true` oder `allow create: if !exists(...)` ohne vollständige Authentifizierungs- und Feldprüfung. Solche Regeln erlauben es jedem, beliebige Dokumente anzulegen – einschließlich Fake-Admin-Accounts.

**Sichere Minimal-Rules für RecipeBook:**
```javascript
rules_version = '2';
service cloud.firestore {
  match /databases/{database}/documents {
    // Hilfsfunktion
    function isSignedIn() {
      return request.auth != null;
    }
    
    // Rezepte
    match /recipes/{recipeId} {
      allow read: if isSignedIn();
      allow create, update, delete: if isSignedIn();
    }
    
    // Benutzer – nur eigenes Dokument, keine Rolle client-seitig setzbar
    match /users/{userId} {
      allow read: if isSignedIn() && request.auth.uid == userId;
      allow create: if false; // nur createUserProfile (Cloud Function)
      allow update: if isSignedIn() && aendertEigenesProfil(); // Positivliste, siehe firestore.rules
    }
    
    // Menüs
    match /menus/{menuId} {
      allow read: if isSignedIn();
      allow create, update, delete: if isSignedIn();
    }
    
    // User-spezifische Daten
    match /userFavorites/{userId} {
      allow read, write: if isSignedIn() && request.auth.uid == userId;
    }
    
    match /menuFavorites/{userId} {
      allow read, write: if isSignedIn() && request.auth.uid == userId;
    }
    
    match /customLists/{userId} {
      allow read, write: if isSignedIn() && request.auth.uid == userId;
    }
  }
}
```

**Sichere Rules für RecipeBook:**

> 🚨 **SICHERHEITSWARNUNG:** Verwenden Sie **NIEMALS** Regeln wie `allow read: if true`, `allow create: if true` oder `allow read, write: if true`.
> - Solche Regeln öffnen Ihre Datenbank für **jeden weltweit** – auch ohne Anmeldung.
> - Angreifer können damit beliebige Nutzer-Dokumente anlegen, einschließlich Admin-Accounts.
>
> Nutzen Sie ausschließlich die authentifizierungsbasierten Rules aus der Datei [`firestore.rules`](../../firestore.rules) im Repository.

Die sichere Konfiguration für die `users`-Collection verhindert, dass Clients eine privilegierte Rolle selbst setzen können. Admin ist ausschließlich `role == 'admin'`; ein separates `isAdmin`-Feld gibt es nicht mehr. Die Erkennung des ersten Administrators erfolgt atomisch durch die `createUserProfile` Cloud Function:
```javascript
// Sichere Rules – Anlegen nur über createUserProfile, Ändern nur mit den Feldern der Positivliste
match /users/{userId} {
  allow read: if isAdmin() || request.auth.uid == userId;
  allow create: if false;
  allow update: if isAdmin() || (isAuthenticated() && aendertEigenesProfil());
  allow delete: if isAdmin();
}
```
Die vollständigen, produktionsreifen Regeln befinden sich in [`firestore.rules`](../../firestore.rules). Weitere Dokumentation: [FIRESTORE_RULES.md](#)

##### Problem E2: Erste Registrierung unmöglich
**Symptom:** Registrierung schlägt fehl mit Permission Error  
**Ursache:** Security Rules erlauben kein CREATE ohne Authentication

**Lösung:** Stellen Sie sicher, dass Firebase Authentication (Email/Password) aktiviert ist. Die App erstellt zunächst einen Firebase Auth-Account (client-seitig) und delegiert dann die Firestore-Profilerstellung an die `createUserProfile` Cloud Function:
- Die Cloud Function nimmt die Adresse aus der Anmeldung, nicht aus der Anfrage, und lehnt anonyme Gäste ab (Tech-Check S56)
- Sie prüft atomar, ob bereits Benutzer existieren
- Der erste Benutzer erhält automatisch Admin-Rechte (serverseitig, ohne Race Condition)
- Alle weiteren Benutzer erhalten die Rolle `read`

> ⚠️ **Wichtig:** `allow create: if true` und die client-seitige `isFirstUser()`-Prüfung dürfen **nicht** verwendet werden – ersteres ermöglicht die Anlage beliebiger Admin-Accounts ohne Anmeldung, letzteres ist anfällig für Race Conditions bei gleichzeitigen Registrierungen.

---

### 3. Diagnostik-Werkzeuge

#### 3.1 Browser Developer Tools

##### Console-Überprüfung
```javascript
// Öffne Browser Console (F12)

// 1. Firebase-Status prüfen
console.log('Firebase initialized:', !!window.firebase);

// 2. Benutzer-Status prüfen
const user = sessionStorage.getItem('currentUser');
console.log('Current User:', user ? JSON.parse(user) : 'Not logged in');

// 3. Umgebungsvariablen prüfen (nur lokal)
console.log('API Key configured:', process.env.REACT_APP_FIREBASE_API_KEY ? 'Yes' : 'No');
```

##### Network-Überprüfung
1. Browser DevTools öffnen (F12)
2. Network Tab auswählen
3. Filter: `firestore` oder `googleapis`
4. Reload der Seite
5. Prüfen:
   - Status Codes (200 = OK, 401 = Unauthorized, 403 = Forbidden)
   - Response Bodies für Fehlerdetails

##### Application/Storage Überprüfung
1. DevTools → Application Tab
2. **Session Storage:**
   - Prüfe `currentUser` Eintrag
   - Enthält Benutzerdaten und Berechtigungen
3. **IndexedDB:**
   - `firebaseLocalStorageDb` → Offline-Daten
4. **Service Worker:**
   - Status: Activated/Running?
   - Cached Resources vorhanden?

#### 3.2 Firebase Console Diagnostik

##### Authentication-Check
1. Firebase Console → Authentication
2. Sign-in method: Email/Password aktiviert? ✅
3. Users: Registrierte Benutzer sichtbar? (Bei Custom Auth: Nein)

##### Firestore-Check
1. Firebase Console → Firestore Database
2. Collections prüfen:
   - `users`: Benutzereinträge vorhanden?
   - `recipes`: Rezepte vorhanden?
3. **Dokument-Struktur User:**
   ```json
   {
     "email": "user@example.com",
     "firstName": "Max",
     "lastName": "Mustermann",
     "password": "hashed_password_string",
     "permission": "administrator",
     "requiresPasswordChange": false,
     "createdAt": "2026-02-14T10:00:00.000Z"
   }
   ```

##### Rules Testing
Firebase Console → Firestore → Rules → Rules Playground

**Test Read:**
```
Location: /recipes/test123
Auth: Custom → UID: test@example.com
Operation: get
```

**Test Create:**
```
Location: /users/newuser@example.com
Auth: Unauthenticated
Operation: create
```

#### 3.3 GitHub Actions Logs

**Deployment-Fehler diagnostizieren:**

1. Repository → Actions Tab
2. Neuester Workflow "Deploy to GitHub Pages"
3. Build-Job auswählen
4. **Häufige Fehler:**
   - `Firebase configuration is missing` → Secrets nicht gesetzt
   - `npm run build failed` → Dependencies-Problem
   - `Permission denied` → Workflow-Berechtigungen fehlen

**Secret-Überprüfung:**
```yaml
## .github/workflows/deploy.yml
env:
  REACT_APP_FIREBASE_API_KEY: ${{ secrets.REACT_APP_FIREBASE_API_KEY }}
  # ... alle 7 Secrets müssen hier sein
```

Settings → Secrets → Actions → Alle 7 REACT_APP_FIREBASE_* vorhanden?

---

### 4. Lösungsmatrix

| Problem | Symptom | Schnelltest | Lösung |
|---------|---------|-------------|--------|
| **Leere Seite** | Weiße Seite nach Deployment | Console: Firebase Error? | GitHub Secrets konfigurieren |
| **Login fehlschlägt** | "Anmeldung fehlgeschlagen" | Firebase Console → Authentication aktiviert? | Email/Password aktivieren |
| **Kein Rezept-Erstellen** | Button nicht sichtbar | User Permission in Console checken | Admin: Berechtigung auf "edit" setzen |
| **Registrierung unmöglich** | Permission Error | Firestore Rules prüfen | Sichere Rules aus `firestore.rules` deployen; Firebase Auth aktivieren |
| **Daten laden nicht** | Leere Liste trotz Login | Network Tab: 403 Fehler? | Firestore Rules: `allow read` prüfen |
| **Offline nicht funktioniert** | App funktioniert nicht ohne Internet | Browser: IndexedDB unterstützt? | Modernen Browser nutzen, ein Tab |
| **404 auf GitHub Pages** | Seite nicht gefunden | GitHub Settings → Pages | Source: "GitHub Actions" setzen |
| **First Admin nicht erstellt** | Erster User kein Admin | Firestore: users collection leer vor Registrierung? | Manuell permission ändern |

---

### 5. Präventive Maßnahmen

#### 5.1 Deployment-Checkliste

Vor jedem Deployment prüfen:

- [ ] Alle 7 GitHub Secrets konfiguriert
- [ ] GitHub Pages aktiviert (Source: GitHub Actions)
- [ ] Lokaler Build erfolgreich (`npm run build`)
- [ ] `.env.local` existiert (nur lokal!)
- [ ] Firebase Console: Authentication aktiviert
- [ ] Firebase Console: Firestore erstellt
- [ ] Firestore Security Rules published

#### 5.2 Firebase-Setup-Checkliste

Bei neuem Firebase-Projekt:

- [ ] Projekt erstellt in Firebase Console
- [ ] Web-App registriert
- [ ] Firestore Database erstellt
- [ ] Authentication: Email/Password aktiviert
- [ ] Security Rules konfiguriert und published
- [ ] Umgebungsvariablen kopiert (lokal + GitHub)
- [ ] Standort gewählt (z.B. europe-west3)

#### 5.3 Benutzer-Onboarding-Checkliste

Neuer Benutzer:

- [ ] App-URL öffnen (https://brou-cgn.github.io/recipebook)
- [ ] **Erster Benutzer:** Registrieren → wird automatisch Admin
- [ ] **Weitere Benutzer:** Registrieren → erhalten "Lesen"-Rechte
- [ ] Admin vergibt Berechtigungen über Benutzerverwaltung
- [ ] Gast-Zugang: "Als Gast anmelden" nutzen (temporär)

#### 5.4 Monitoring und Wartung

Regelmäßige Checks (empfohlen: monatlich):

- [ ] GitHub Actions: Alle Deployments erfolgreich?
- [ ] Firebase Console: Quota-Nutzung überprüfen
- [ ] Firestore: Inaktive Benutzer deaktivieren
- [ ] Security Rules: Auf Aktualität prüfen
- [ ] Browser-Kompatibilität testen

---

### 6. Kritische Sicherheitshinweise

#### 6.1 Custom Authentication System

⚠️ **Wichtig:** RecipeBook nutzt ein **Custom Authentication System** anstelle von Firebase Authentication:

**Architektur:**
- Passwörter werden client-seitig gehasht (SHA-256)
- Hashes werden in Firestore gespeichert
- Session-Management über sessionStorage
- Kein Firebase Auth Token

**Sicherheitsimplikationen:**
1. ❌ **Client-seitiges Hashing ist nicht sicher** für Produktion
   - Hashes können abgefangen werden
   - Keine Salt-Verwendung
   - Replay-Attacken möglich

2. ✅ **Für Demo/private Nutzung akzeptabel**
   - Einfache Implementierung
   - Keine Serverkosten
   - Firestore Rules als zusätzlicher Schutz

**Empfehlung für Produktion:**
```javascript
// Migration zu Firebase Authentication
import { createUserWithEmailAndPassword, signInWithEmailAndPassword } from 'firebase/auth';

// Statt Custom Hash:
await createUserWithEmailAndPassword(auth, email, password);
await signInWithEmailAndPassword(auth, email, password);
```

#### 6.2 Firestore Security Rules

> 🚨 **SICHERHEITSWARNUNG:** Verwenden Sie **niemals** Regeln wie `allow read, write: if true`, `allow create: if true` oder `allow read: if true` ohne Authentifizierungsprüfung. Solche Regeln geben jedem – auch nicht angemeldeten Personen – vollen Zugriff auf alle Daten.

**Korrekte Vorgehensweise:** Verwenden Sie die in [`firestore.rules`](../../firestore.rules) hinterlegten, authentifizierungsbasierten Rules und deployen Sie diese mit `firebase deploy --only firestore:rules`. Details: [FIRESTORE_RULES.md](#)

#### 6.3 Umgebungsvariablen

✅ **Richtig:**
- `.env.local` in `.gitignore`
- Secrets in GitHub Actions
- Niemals im Code

❌ **Falsch:**
- Secrets in Repository committen
- Hardcoded API Keys
- `.env.local` in Git tracken

---

### 7. Zusammenfassung: Top 5 Probleme & Lösungen

#### #1: Leere Seite nach Deployment 🏆
**Häufigkeit:** ⭐⭐⭐⭐⭐  
**Lösung:** `GITHUB_SECRETS_SETUP.md` befolgen

#### #2: Login funktioniert nicht 🔐
**Häufigkeit:** ⭐⭐⭐⭐  
**Lösung:** Firebase Console → Authentication → Email/Password aktivieren

#### #3: Keine Berechtigung zum Erstellen 📝
**Häufigkeit:** ⭐⭐⭐  
**Lösung:** Admin muss Berechtigung auf "edit" setzen

#### #4: Erste Registrierung schlägt fehl ⚠️
**Häufigkeit:** ⭐⭐  
**Lösung:** Firebase Authentication aktivieren und sichere Rules aus [`firestore.rules`](../../firestore.rules) deployen

#### #5: Daten werden nicht geladen 🌐
**Häufigkeit:** ⭐⭐  
**Lösung:** Firestore Rules + Internetverbindung prüfen

---

### 8. Referenzen und weiterführende Links

#### Interne Dokumentation
- [README.md](../../README.md) - Allgemeine Projektübersicht
- [FIREBASE_SETUP.md](../setup/firebase.md) - Firebase-Einrichtung (Deutsch)
- [GITHUB_SECRETS_SETUP.md](../setup/deployment.md) - GitHub Secrets konfigurieren
- [DEPLOYMENT.md](../setup/deployment.md) - Deployment-Details
- [ZUGRIFF_ANLEITUNG.md](../user/zugriff.md) - Benutzer-Anleitung (nicht-technisch)

#### Externe Ressourcen
- [Firebase Documentation](https://firebase.google.com/docs)
- [Firestore Security Rules](https://firebase.google.com/docs/firestore/security/get-started)
- [GitHub Pages Documentation](https://docs.github.com/en/pages)
- [React Environment Variables](https://create-react-app.dev/docs/adding-custom-environment-variables/)

#### Code-Referenzen
- `src/firebase.js` - Firebase-Initialisierung
- `src/utils/userManagement.js` - Authentifizierung
- `src/utils/recipeFirestore.js` - Rezept-Datenbankoperationen
- `.github/workflows/deploy.yml` - Deployment-Workflow

---

### Anhang A: Debugging-Befehle

#### Lokale Entwicklung
```bash
## Dependencies installieren
npm install

## Entwicklungsserver starten
npm start

## Production Build erstellen
npm run build

## Build lokal testen
npx serve -s build
```

#### Git/GitHub
```bash
## Status prüfen
git status

## Letzte Commits anzeigen
git log --oneline -10

## Deployment-Status (GitHub Actions)
## → Repository → Actions Tab im Browser
```

#### Browser Console
```javascript
// Session-Daten anzeigen
console.log(sessionStorage.getItem('currentUser'));

// Firebase-Status
console.log(firebase.apps.length > 0 ? 'Connected' : 'Not initialized');

// Netzwerk-Test
fetch('https://firestore.googleapis.com/').then(r => console.log('Firebase reachable:', r.ok));
```

---

**Dokument-Version:** 1.0  
**Letztes Update:** 14. Februar 2026  
**Autor:** Technical Analysis - Copilot  
**Status:** ✅ Complete

Bei technischen Fragen zu diesem Dokument: Issue im Repository erstellen
