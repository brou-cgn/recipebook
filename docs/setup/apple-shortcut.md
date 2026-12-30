# Apple Shortcut Setup – RecipeBook API

Diese Anleitung erklärt, wie du Rezepte direkt aus einem Apple Kurzbefehl (Shortcut) in dein RecipeBook importieren kannst.

## Fertigen Kurzbefehl herunterladen

Statt den Kurzbefehl manuell nachzubauen (siehe unten), kannst du auch den fertigen Kurzbefehl laden:

**[Kurzbefehl herunterladen](https://www.icloud.com/shortcuts/7825443f6ad640ccb3a626869ca501b9)**

Der Link ist außerdem im Hamburger-Menü der App unter **Hilfe → Kurzbefehl installieren** hinterlegt und dort ab der Rolle `edit` (oder mit `isShortcutUser`) sichtbar – der Menüpunkt erscheint nur auf iPhone, iPad und Mac, da nur dort eine Kurzbefehle-App existiert.

**Schlüssel beim Installieren:** Der Menüpunkt erzeugt bei jedem Klick einen neuen persönlichen Schlüssel (ein vorhandener gilt danach nicht mehr), legt ihn in die Zwischenablage und öffnet den Kurzbefehl. Dessen erstes Textfeld nimmt den Schlüssel auf; der Kurzbefehl schickt ihn als Header `X-Shortcut-Token`. Schlägt die Zwischenablage fehl, zeigt die App einen Hinweis, wo sich der Schlüssel unter Persönliche Daten erzeugen lässt. Hinweis: Apple erlaubt kein serverseitiges Einsetzen in eine iCloud-Kurzbefehl-Datei – das Einsetzen geschieht über die Zwischenablage (Textfeld bzw. Import-Frage im Kurzbefehl).

## Authentifizierung

Alle Shortcut-Endpoints (`importRecipeShortcut`, `addRecipeViaAPI`, `createRecipeImportFromText`, `getVideoUploadUrl`, `scrapeInstagramReelShortcut`, `scanRecipePhotoShortcut`, `getRecipeOptionsShortcut`) arbeiten ohne Anmeldung in der App. Der Kurzbefehl weist sich mit deinem **persönlichen Schlüssel** aus (Tech-Check S7), der für alle Endpoints gilt:

- **`X-Shortcut-Token`** Header: dein persönlicher Schlüssel (`rbk.…`)

Erzeuge ihn in der App unter **Chefkoch › Kurzbefehl-Schlüssel**. Er wird nur einmal angezeigt; kopiere ihn und trage ihn im Kurzbefehl ein. Ein neuer Schlüssel ersetzt den alten, widerrufen kannst du ihn an derselben Stelle. Erzeugen geht ab der Rolle `edit` oder mit `isShortcutUser`; ohne diese Berechtigung zeigt die App den Abschnitt nur, solange noch ein Schlüssel aktiv ist, damit du ihn entfernen kannst. Ohne Schlüssel nimmt der Server für dein Konto keinen Kurzbefehl an. Danach prüft er wie bisher die Rolle (`edit`, `admin` oder `moderator`; außer bei `addRecipeViaAPI` und `getRecipeOptionsShortcut` genügt auch `isShortcutUser`).

Seit dem 23.11.2026 gibt es keinen anderen Weg: Der gemeinsame Schlüssel (`X-Api-Key` mit `X-User-Email`, Firebase Secret `SHORTCUT_API_KEY`) und der Webimport-PIN (Feld bzw. Parameter `pin`) sind abgeschafft. Ein Kurzbefehl, der noch `X-Api-Key` oder `X-User-Email` statt `X-Shortcut-Token` schickt, bekommt HTTP 401 mit dem Hinweis, wo du deinen Schlüssel erzeugst. Ein noch mitgeschicktes `pin` wird ignoriert und kann weg.

---

## Rezept von einer URL importieren (empfohlen)

Für den Fall „ich habe eine Rezept-URL und will sie importieren" (der Anwendungsfall des bisherigen Deeplink-Kurzbefehls) rufst du direkt die `importRecipeShortcut` Cloud Function auf. Sie legt die URL sofort als Import-Job in Firestore ab und antwortet in unter einer Sekunde – der eigentliche Import (Website laden, JSON-LD/Text/Screenshot + Gemini AI) läuft danach serverseitig im Hintergrund, unabhängig davon, ob der Kurzbefehl/das Handy währenddessen online bleibt. Das fertige Rezept erscheint automatisch in der Review-Queue „Neue Rezepte" der App, sobald du sie das nächste Mal öffnest.

### Aktion: „Inhalt von URL laden"

| Feld | Wert |
|------|------|
| URL | `https://us-central1-<PROJECT-ID>.cloudfunctions.net/importRecipeShortcut` |
| Methode | `POST` |

**Headers:**

| Name | Wert |
|------|------|
| `Content-Type` | `application/json` |
| `X-Shortcut-Token` | `<dein persönlicher Schlüssel>` |

**Body:**

```json
{ "url": "<Rezept-URL, z. B. aus „Text abrufen aus Eingabe“>" }
```

**Antwort (HTTP 200) – Job wurde eingereiht, noch nicht fertig importiert:**

```json
{ "success": true, "jobId": "abc123xyz", "status": "queued" }
```

Der Kurzbefehl braucht auf diese Antwort hin nichts weiter zu tun – kein Warten, kein Öffnen der App nötig. Ein `success: true` bedeutet nur „URL wurde entgegengenommen", nicht „Rezept wurde korrekt erkannt"; falls die Erkennung fehlschlägt, taucht der Job mit Fehlermeldung (statt als fertiges Rezept) in der Review-Queue auf und kann dort neu gestartet werden.

---

## Rezept von Fotos importieren (OCR)

Für den Fall „ich habe ein Rezept fotografiert (z. B. eine Kochbuch-Seite oder ein handgeschriebenes Rezept) und will es per Kurzbefehl importieren". Die Fotos werden direkt im Request-Body als Base64-JSON verschickt (kein separater Upload-Schritt wie beim Reel-Video nötig, da Fotos deutlich kleiner sind) und lösen serverseitig denselben KI-OCR-Scan aus, den auch der Foto-Scan-Import in der App verwendet.

### Aktion: „Inhalt von URL laden"

| Feld | Wert |
|------|------|
| URL | `https://us-central1-<PROJECT-ID>.cloudfunctions.net/scanRecipePhotoShortcut` |
| Methode | `POST` |

**Headers:**

| Name | Wert |
|------|------|
| `Content-Type` | `application/json` |
| `X-Shortcut-Token` | `<dein persönlicher Schlüssel>` |

**Body:**

```json
{ "images": ["<Base64-kodiertes Foto>", "..."], "language": "de" }
```

`images` ist ein Array mit 1 bis 5 Base64-kodierten Fotos (mit oder ohne `data:image/jpeg;base64,`-Präfix). Baue den Kurzbefehl z. B. so: Foto(s) auswählen → „Bild in Format konvertieren" (Format `JPEG`) → „Base64 kodieren" auf jedes Foto anwenden → in einer Schleife per „Zu Variable hinzufügen" zu einer Listen-Variable sammeln. Mehrere Fotos werden serverseitig zu einem Rezept zusammengeführt (wie beim Mehrfach-Foto-Scan in der App) – praktisch für Rezepte über mehrere Buchseiten.

**Mehrere Fotos in den Body einsetzen:** Der native Array-Feld-Editor von „Inhalt von URL laden" erlaubt nur das manuelle Hinzufügen einzelner Elemente – er kann keine ganze Listen-Variable (z. B. die oben gesammelte Fotos-Liste) in einem Schritt als Array-Inhalt übernehmen. Shortcuts hat auch keine eigene „JSON kodieren"-Aktion, daher muss der JSON-Array-String von Hand gebaut werden (unproblematisch, da Base64-Text nie Anführungszeichen oder Backslashes enthält):

1. Aktion **„Text kombinieren"** auf die Fotos-Liste anwenden, Trennzeichen „Benutzerdefiniert" = `","` (Anführungszeichen, Komma, Anführungszeichen).
2. Danach eine **„Text"**-Aktion: `["` eintippen, das Ergebnis aus Schritt 1 einfügen, `"]` anhängen. Ergebnis: `["<Base64...>","<Base64...>"]`.
3. `images`-Feld im Body als Typ **Text** (nicht Array) anlegen und als Wert das Ergebnis aus Schritt 2 einsetzen.

Der Endpoint erkennt einen JSON-kodierten String in `images` automatisch und parst ihn serverseitig zu einem Array.

**Wichtig – Bildformat:** iPhone-Kamerafotos liegen standardmäßig als HEIC vor, das dieser Endpoint (anders als der Datei-Upload in der Web-App, der HEIC clientseitig automatisch nach JPEG konvertiert) nicht direkt akzeptiert. Füge deshalb vor dem Base64-Schritt immer die Aktion „Bild in Format konvertieren" (Ziel: JPEG oder PNG) ein, sonst schlägt der Import mit HTTP 400 fehl.

**Achtung Dateigröße:** Alle Fotos zusammen dürfen nicht mehr als ca. 15 MB (Base64-kodiert) ergeben, sonst lehnt der Endpoint den Request mit HTTP 400 ab. Falls dein iPhone-Foto in voller Auflösung größer ist, füge vor dem Kodieren eine „Bild anpassen"-Aktion ein (z. B. auf max. 2000 px Breite).

`language` ist optional (Standard `de`).

**Antwort (HTTP 200) – Job wurde eingereiht, noch nicht fertig gescannt:**

```json
{ "success": true, "jobId": "abc123xyz", "status": "queued" }
```

Genau wie beim URL-Import läuft der eigentliche OCR-Scan (Gemini) danach serverseitig im Hintergrund; das fertige Rezept erscheint automatisch in der Review-Queue „Neue Rezepte", sobald du die App das nächste Mal öffnest.

---

## Rezept aus einem gespeicherten Reel-Video importieren

Für den Fall „ich habe ein Instagram-Reel als Video gespeichert und will das gesprochene Rezept daraus importieren". Instagrams Bot-Erkennung blockiert unseren Server-seitigen Scraper (`scrapeInstagramReel`) bei einem Teil der Anfragen mit einem Login-Wall-Redirect – ein Video, das du bereits selbst auf deinem Gerät gesichert hast, umgeht das komplett, weil dabei gar keine Anfrage mehr an Instagram geht.

**Voraussetzung:** Das Reel-Video muss als Datei auf deinem iPhone liegen (z. B. über Instagrams eigene „Video speichern"-Funktion in die Fotos-App, sofern der/die Ersteller:in das erlaubt).

**Empfehlung:** Kopiere zusätzlich die Bildunterschrift (Caption) des Reels (in Instagram auf den Text tippen, „..." → „Text kopieren" o. ä.) und gib sie im Kurzbefehl mit an. Video-Transkript und Caption werden dann **gemeinsam** zur Rezept-Erkennung verwendet – die Caption enthält oft exakte Mengenangaben, die im gesprochenen Text fehlen, und umgekehrt. Ohne Caption funktioniert der Import genauso, nur mit weniger Kontext.

Der Import läuft in zwei Kurzbefehl-Schritten ab:

### Schritt A: Upload-URL anfordern

**Aktion „Inhalt von URL laden":**

| Feld | Wert |
|------|------|
| URL | `https://us-central1-<PROJECT-ID>.cloudfunctions.net/getVideoUploadUrl` |
| Methode | `POST` |

**Headers:**

| Name | Wert |
|------|------|
| `Content-Type` | `application/json` |
| `X-Shortcut-Token` | `<dein persönlicher Schlüssel>` |

**Body:**

```json
{ "language": "de", "caption": "<Bildunterschrift, optional>", "audioOnly": false }
```

`caption` ist optional – weglassen oder leer lassen funktioniert genauso (dann wird nur das Transkript verwendet).

`audioOnly` ist ebenfalls optional (Standard `false`). Aus dem vollen Video liest der Server auch eingeblendeten Text, etwa Zutatenlisten und Mengen (seit 28.12.2026). Mit `audioOnly: true` lädt der Kurzbefehl nur die extrahierte Audiospur hoch: Das reduziert die Dateigröße drastisch, aber eingeblendete Mengen fehlen dann. Sinnvoll ist es nur für Videos, die sonst über dem Upload-Limit liegen. Bei `audioOnly: true` ändert sich auch der erwartete `Content-Type` in Schritt B (siehe dort).

**Antwort (HTTP 200):**

```json
{ "success": true, "jobId": "abc123xyz", "uploadUrl": "https://storage.googleapis.com/..." }
```

`uploadUrl` ist 10 Minuten gültig und akzeptiert genau einen Upload.

### Schritt B: Video direkt zur Upload-URL hochladen

**Aktion „Inhalt von URL laden" (zweite Instanz):**

| Feld | Wert |
|------|------|
| URL | `uploadUrl` aus der Antwort von Schritt A (Aktion „Wert aus Wörterbuch abrufen") |
| Methode | `PUT` |
| Anfragetext | das ausgewählte Video bzw. die extrahierte Audiospur (als Datei, **nicht** als Text/Base64) |

**Headers:**

| Name | Wert |
|------|------|
| `Content-Type` | `video/mp4` (bei `audioOnly: true` in Schritt A stattdessen `audio/mp4`) |

Der `Content-Type` muss exakt zu dem passen, was in Schritt A angefragt wurde (`video/mp4` normal, `audio/mp4` bei `audioOnly: true`) – die Upload-URL ist serverseitig genau darauf signiert, jeder andere Wert wird von Google Cloud Storage mit HTTP 403 abgelehnt. Bei `audioOnly: true` entsprechend im Kurzbefehl vor dem Upload die Tonspur extrahieren (z. B. „Medien kodieren" → Format „Nur Audio" → `m4a`) und diese Datei statt des Videos hochladen.

Danach ist nichts weiter zu tun: Sobald der Upload abgeschlossen ist, übernimmt eine Storage-getriggerte Cloud Function automatisch die Transkription (Gemini) und Rezept-Extraktion; das fertige Rezept erscheint wie gewohnt in der Review-Queue „Neue Rezepte". Das hochgeladene Video wird danach von unserem Server automatisch gelöscht.

---

## Kombinierter Ablauf: erst URL-Scrape, bei Fehler automatisch Video-Upload

Für den Fall „probiere zuerst den bequemen URL-Import, und nur falls Instagram blockiert, mach automatisch mit dem Video-Upload weiter" – alles in einem Kurzbefehl-Lauf, ohne dass du manuell zwischen zwei Kurzbefehlen wählen musst.

**Wichtiger Unterschied zu `importRecipeShortcut`:** Dieser Endpoint (`scrapeInstagramReelShortcut`) wartet den kompletten Scrape ab und liefert das Ergebnis direkt in der Antwort zurück (Erfolg oder Misserfolg), statt sofort mit „queued" zu antworten. Das dauert typischerweise 15–30 Sekunden, kann aber – v. a. wenn der Kurzbefehl aus dem Share Sheet statt aus der Kurzbefehle-App gestartet wird – an iOS' Zeitlimit für Hintergrund-Ausführung stoßen. Wenn dir das zu unzuverlässig ist, nutze stattdessen die beiden einzelnen Kurzbefehle von oben und wähle manuell.

### Aktion 1: Synchroner Scrape-Versuch

**Aktion „Inhalt von URL laden":**

| Feld | Wert |
|------|------|
| URL | `https://us-central1-<PROJECT-ID>.cloudfunctions.net/scrapeInstagramReelShortcut` |
| Methode | `POST` |

**Headers:**

| Name | Wert |
|------|------|
| `Content-Type` | `application/json` |
| `X-Shortcut-Token` | `<dein persönlicher Schlüssel>` |

**Body:**

```json
{ "url": "<Instagram-Reel-URL>" }
```

**Antwort (immer HTTP 200):**

```json
{ "success": true, "recipeId": "abc123xyz" }
```
oder
```json
{ "success": false, "error": "...", "loginWall": true }
```

### Aktion 2: „Wert aus Wörterbuch abrufen" – Schlüssel `success`

### Aktion 3: „Wenn" – ist `success` gleich `Nein`?

**Ja-Zweig (Scrape fehlgeschlagen):** Video-Upload-Fallback starten – die drei Aktionen aus „Rezept aus einem gespeicherten Reel-Video importieren" oben (Caption abfragen optional → `getVideoUploadUrl` → `uploadUrl` auslesen → PUT-Upload). Das Video muss dafür schon vorher gespeichert sein (Instagrams „Video speichern") – falls nicht, an dieser Stelle den Nutzer daran erinnern, bevor der Kurzbefehl weiterläuft.

**Nein-Zweig (Scrape erfolgreich):** Nichts weiter zu tun, das Rezept liegt schon in der Review-Queue.

---

## Schritt 1: Persönlichen Schlüssel erzeugen

Öffne in der App **Chefkoch › Kurzbefehl-Schlüssel** und tippe auf **Schlüssel erzeugen**. Kopiere den angezeigten Schlüssel (`rbk.…`) sofort: Er wird nur dieses eine Mal angezeigt. Verlierst du ihn, erzeugst du einen neuen; der alte gilt dann nicht mehr.

Ein Secret in Firebase oder eine E-Mail-Adresse im Kurzbefehl brauchst du nicht mehr.

---

## Schritt 2: Apple Kurzbefehl konfigurieren

### Aktion: „Inhalt von URL laden"

Füge im Kurzbefehl eine **„Inhalt von URL laden"** Aktion hinzu und konfiguriere sie wie folgt:

| Feld | Wert |
|------|------|
| URL | `https://us-central1-<PROJECT-ID>.cloudfunctions.net/addRecipeViaAPI` |
| Methode | `POST` |

**Headers:**

| Name | Wert |
|------|------|
| `Content-Type` | `application/json` |
| `X-Shortcut-Token` | `<dein persönlicher Schlüssel>` |

**Body:** JSON (siehe Beispiel unten)

---

## Beispiel-JSON für den Request Body

```json
{
  "title": "Spaghetti Carbonara",
  "portionen": 4,
  "kochdauer": 30,
  "schwierigkeit": 2,
  "kulinarik": ["Italienische Küche"],
  "speisekategorie": "Hauptspeisen",
  "tags": ["klassisch", "pasta"],
  "ingredients": [
    "400 g Spaghetti",
    "200 g Guanciale",
    "4 Eigelb",
    "100 g Pecorino Romano",
    "Schwarzer Pfeffer",
    "Salz"
  ],
  "steps": [
    "Wasser in einem großen Topf zum Kochen bringen und salzen.",
    "Guanciale in Würfel schneiden und bei mittlerer Hitze knusprig braten.",
    "Eigelb mit geriebenem Pecorino und Pfeffer verrühren.",
    "Spaghetti bissfest kochen, etwas Kochwasser auffangen.",
    "Pasta zum Guanciale geben, von der Hitze nehmen.",
    "Ei-Käse-Mischung unterrühren, mit Nudelwasser cremig rühren und sofort servieren."
  ],
  "notizen": "Pfanne unbedingt von der Hitze nehmen, bevor die Eier hinzugefügt werden."
}
```

### Unterstützte Felder

**Kochdauer:** Vorbereitung + Garen in Minuten, ohne Ruhe-, Kühl-, Geh- und Marinierzeit. Ein übergebenes
`kochdauer` gilt unverändert. Sonst addiert die API `cookTime` und `prepTime` (bzw. `kochzeit` und
`zubereitungszeit`) und rundet die Summe auf: bis 45 Minuten auf 5er-Schritte, bis 120 auf 15er, bis 300 auf 30er,
darüber auf 60er (z. B. 15 + 32 = 47 → 60). Fehlen alle drei, hat das Rezept keine Kochdauer (kein Ersatzwert).

| Internes Feld | Akzeptiert als | Typ | Pflichtfeld |
|---|---|---|---|
| `title` | `titel` | string | ✅ |
| `ingredients` | `zutaten` | string[] | ✅ |
| `steps` | `zubereitung` | string[] | ✅ |
| `portionen` | `servings`, `portions` | number | – |
| `kochdauer` | – | number (Minuten) | – (Vorbereitung + Garen, ohne Ruhezeit; wird unverändert übernommen und hat Vorrang) |
| `cookTime` | `kochzeit` | number \| string | – (Garzeit: `30`, `"30 min"`, `"1 Std. 30 Min."`, `"PT30M"`) |
| `prepTime` | `zubereitungszeit` | number \| string | – (aktive Vorbereitung ohne Garen) |
| `schwierigkeit` | `difficulty` | number (1–5) | – |
| `speisekategorie` | `category`, `kategorie` | string \| string[] | – |
| `kulinarik` | `cuisine`, `kulinarisch` | string \| string[] | – |
| `tags` | – | string \| string[] | – |
| `notizen` | `notes` | string | – (wird gespeichert; in der App nur im Rezeptformular zu sehen und zu ändern, nicht in der Rezeptansicht, Tech-Check P39; ein Freigabe-Link darin verlinkt eine Zutat, siehe unten) |
| `url` | `sourceUrl`, `quelle` | string (http/https) | – (wird als Quell-Link im Rezept angezeigt, nicht abgerufen; ungültige URL → `400`) |

**Zwischenüberschriften** in `ingredients` und `steps` (z. B. „Für den Teig“, „Für die Füllung“): als eigener Eintrag
mit `### ` davor (`"### Für den Teig"`) oder als Objekt `{"type": "heading", "text": "Für den Teig"}`. Bei Zutaten gilt
auch eine kurze Zeile ohne Zahlen mit Doppelpunkt am Ende (`"Für den Teig:"`) als Überschrift. Im Rezept erscheinen sie
als Überschriften; eine Liste nur aus Überschriften gilt als leer (`400`).

```json
"ingredients": ["### Für den Teig", "300 g Mehl", "1 Ei", "### Für den Belag", "1 kg Zwetschgen"]
```

**Verlinkte Rezepte:** Steht in `notizen` (oder in einer Zutat) der Freigabe-Link eines Rezepts der App
(`https://broubook.web.app/share/<id>`, auch `broubook.firebaseapp.com` und `/#share/<id>`), sucht die API die Zutat,
die wie dieses Rezept heißt, und macht sie zur Rezept-Zutat – wie eine im Formular über `#` verlinkte Zutat: In der App
führt sie aufs Rezept, die Menge davor skaliert mit den Portionen.

```json
"ingredients": ["625 ml naturtrüber Apfelsaft", "100 ml Glühweinsirup", "1 Orange"],
"notizen": "Rezept für den Glühweinsirup: https://broubook.web.app/share/1cf2634c-c0ee-4c53-95d1-e87020dc70dd"
```

Gespeichert wird `"100 ml #recipe:<id>:Glühweinsirup"`. Regeln (`functions/shared/rezeptVerlinkung.js`):
- Der Name muss die Zutat **abschließen**; was davor steht, bleibt Menge (`100 ml`, auch `100 ml selbstgemachter`).
  Ein Zusatz dahinter (`100 ml Glühweinsirup (selbstgemacht)`) verhindert die Verknüpfung, er ginge im Link verloren.
- Groß-/Kleinschreibung, Bindestriche und Leerzeichen zählen nicht (`Glühwein-Sirup` = `Glühweinsirup`). Ist der Titel
  länger, muss er mit dem Zutatennamen beginnen oder der Name mindestens die Hälfte davon ausmachen
  (`Glühweinsirup mit Orange und Zimt` passt, `Selbstgemachter Glühweinsirup nach Omas Rezept` nicht).
- Je Link wird eine Zutat verlinkt, die am besten passende; höchstens 5 Links je Rezept. Ein Link ohne Rezept dahinter
  oder ohne passende Zutat ändert nichts, der Import läuft trotzdem durch. Die Notizen bleiben unverändert.

---

## Erfolgreiche Antwort (HTTP 200)

```json
{
  "success": true,
  "recipeId": "abc123xyz",
  "shareUrl": "https://broubook.web.app/share/1a2b3c4d-...",
  "verlinkteRezepte": [
    {"recipeId": "sirup1", "title": "Glühweinsirup", "zutat": "100 ml Glühweinsirup"}
  ]
}
```

`verlinkteRezepte` nennt die Zutaten, die über einen Freigabe-Link verlinkt wurden (leer, wenn keine).

Das Rezept landet automatisch in deiner **Inspirationssammlung**-Liste (die unter Einstellungen → Inspirationssammlung hinterlegte private Liste, sofern eingerichtet – Hamburger-Menü → Persönliche Daten) und ist sofort über `shareUrl` teilbar, genau wie Rezepte aus dem normalen Review-Queue-Import.

---

## Fehlercodes

| HTTP Status | Bedeutung |
|-------------|-----------|
| 400 | Fehlende oder ungültige Felder im Body |
| 401 | Fehlender oder ungültiger Header `X-Shortcut-Token`; auch, wenn noch der abgeschaffte gemeinsame Schlüssel (`X-Api-Key`/`X-User-Email`) geschickt wird |
| 403 | Konto nicht gefunden oder fehlende Berechtigung (Rolle muss `edit`, `admin` oder `moderator` sein) |
| 405 | Falsche HTTP-Methode (nur POST erlaubt) |
| 429 | Nur bei `importRecipeShortcut`, `scanRecipePhotoShortcut` und `scrapeInstagramReelShortcut`: KI-Tageslimit erreicht (gleicher Zähler wie in der App, Reset um 0 Uhr MEZ) |
| 500 | Fehler beim Prüfen des Schlüssels oder beim Speichern in Firestore |
| 503 | Nur bei den drei KI-Endpunkten: Tageszähler konnte nicht geprüft werden – später erneut versuchen (fail closed) |

---

## Tipp: KI-gestützter Import mit OpenAI

Du kannst im Kurzbefehl **OpenAI** (oder eine andere KI) nutzen, um Rezepttexte automatisch zu strukturieren:

1. Nimm ein Foto oder füge Text ein
2. Schicke ihn an die OpenAI API mit einem Prompt wie:
   > „Extrahiere dieses Rezept als JSON mit den Feldern: title, ingredients (Array), steps (Array), portionen, prepTime (aktive Vorbereitung in Minuten), cookTime (Kochen, Braten, Backen in Minuten; Ruhezeiten zählen nicht), schwierigkeit (1-5), speisekategorie, kulinarik."
3. Das strukturierte JSON schickst du dann an `addRecipeViaAPI`

So ersetzt du den bisherigen „Notiz erstellen"-Schritt durch einen direkten Import ins RecipeBook.

---

## Aktuelle Kulinarik-Typen und Speisekategorien abfragen

`addRecipeViaAPI` gleicht `kulinarik` und `speisekategorie` mit den Listen deiner App ab: „Italienisch" wird „Italienische Küche", „Hauptgericht" wird „Hauptspeisen". Eine unbekannte Kulinarik schlägt dir die App beim Prüfen als neu vor, eine unbekannte Speisekategorie entfällt, und du wählst sie beim Prüfen aus. Am sichersten nennt eine KI (z. B. Claude), die ein Rezept vor dem Import strukturiert, trotzdem gleich die **tatsächlich in deiner App konfigurierten** Werte, statt zu raten. Diese können vom Standard abweichen, falls du sie unter Einstellungen → Listen & Kategorien angepasst hast.

### Aktion: „Inhalt von URL laden"

| Feld | Wert |
|------|------|
| URL | `https://us-central1-<PROJECT-ID>.cloudfunctions.net/getRecipeOptionsShortcut` |
| Methode | `GET` |

**Headers:**

| Name | Wert |
|------|------|
| `X-Shortcut-Token` | `<dein persönlicher Schlüssel>` |

**Antwort (HTTP 200):**

```json
{
  "success": true,
  "cuisineTypes": ["Deutsche Küche", "Italienische Küche", "..."],
  "mealCategories": ["Hauptspeisen", "Desserts", "..."]
}
```

Ruft der Kurzbefehl vor dem KI-Aufruf zuerst diesen Endpoint auf, kannst du `cuisineTypes`/`mealCategories` aus der Antwort in den KI-Prompt einsetzen (z. B. anstelle von `{{CUISINE_TYPES}}`/`{{MEAL_CATEGORIES}}`), damit die KI nur Werte wählt, die auch tatsächlich in deiner App existieren. Ohne diesen Zwischenschritt fällt eine KI auf ihre eigene Einschätzung sinnvoller Standardwerte zurück.

Derselbe Endpoint eignet sich auch für Claude direkt (z. B. den `recipe-webimport-json`-Skill), sofern Claude in der jeweiligen Umgebung HTTP-Zugriff hat und dein persönlicher Schlüssel vorliegt.

---

## Rezept exportieren mit Service-User

Für den Kurzbefehl „Rezept exportieren" wird ein technischer **Service-User** zur Authentifizierung verwendet.

### Voraussetzungen

1. Registriere den dedizierten Service-User in der App (z. B. `shortcut-service@example.com`). Ein nur in der Firebase-Konsole angelegtes Konto hat kein Profil und kann keinen Schlüssel erzeugen
2. Setze als Admin in der Firebase-Konsole in der Firestore `users`-Collection auf diesem User-Dokument: `isShortcutUser: true`
3. Melde dich danach einmal mit dem Service-User in der App an und erzeuge unter **Chefkoch › Kurzbefehl-Schlüssel** seinen persönlichen Schlüssel

### Kurzbefehl-Aktion: `createRecipeImportFromText`

Füge eine **„Inhalt von URL laden"** Aktion hinzu:

| Feld | Wert |
|------|------|
| URL | `https://us-central1-<PROJECT-ID>.cloudfunctions.net/createRecipeImportFromText` |
| Methode | `POST` |

**Headers:**

| Name | Wert |
|------|------|
| `Content-Type` | `application/json` |
| `X-Shortcut-Token` | `<persönlicher Schlüssel des Service-Users>` |

**Body:** `{ "rawText": "<Rezepttext>", "url": "<Quelle, optional>" }`

`url` (alias `sourceUrl`) ist optional: die Adresse, von der der Text stammt (z. B. der Instagram-Post oder die Website). Sie wird **nicht** abgerufen, sondern nur als Quell-Link ins importierte Rezept übernommen und dort in der Detailansicht angezeigt. Erlaubt sind nur `http(s)`-Adressen; eine ungültige URL beantwortet die Function mit `400`. Ohne `url` bekommt das Rezept keinen Quell-Link (die `importUrl` läuft nach 10 Minuten ab und taugt nicht als Link).

### Antwort verarbeiten

Die Cloud Function gibt zurück:

```json
{
  "success": true,
  "importUrl": "https://.../recipeImportPage?token=..."
}
```

### App-URL aufbauen

Nach dem API-Call öffnest du die `importUrl` mit der Aktion „URL öffnen".

**Hinweis:** `recipeImportPage` ist aktuell eine eigenständige, statische Antwortseite der Cloud Function (Titel + Rezepttext + JSON-LD) ohne Verbindung zur React-App-Shell — es gibt keinen automatischen Redirect in den Import-Workflow der App. Zusätzlich öffnet iOS eine per Shortcuts-Aktion „URL öffnen" aufgerufene Adresse grundsätzlich in Safari, auch wenn die PWA installiert ist und dieselbe Domain/denselben Scope hat; das ist eine iOS-Plattformeinschränkung und lässt sich nicht per Manifest/Scope-Konfiguration umgehen. Für einen tatsächlichen In-App-Import muss der Nutzer nach dem Öffnen manuell zur installierten App wechseln.

---

## Troubleshooting

**„Invalid shortcut token" (401)**
- Prüfe, ob der Schlüssel vollständig im Header `X-Shortcut-Token` steht (beginnt mit `rbk.`)
- Hast du inzwischen einen neuen Schlüssel erzeugt oder ihn widerrufen, gilt der alte nicht mehr: neuen erzeugen und im Kurzbefehl ersetzen

**„Der gemeinsame Schlüssel … gilt nicht mehr" (401)**
- Der Kurzbefehl schickt noch `X-Api-Key`/`X-User-Email`: beide Header löschen und stattdessen `X-Shortcut-Token` mit deinem persönlichen Schlüssel eintragen

**„Access denied" / „Insufficient permissions" (403)**
- Stelle sicher, dass der Benutzer einen Eintrag in der `users` Firestore-Collection hat
- Stelle sicher, dass der Benutzer die Rolle `edit`, `admin` oder `moderator` hat, oder `isShortcutUser: true` gesetzt ist

**„Method not allowed" (405)**
- Stelle sicher, dass die HTTP-Methode auf `POST` gesetzt ist

**Body wird nicht erkannt (400)**
- Stelle sicher, dass der `Content-Type: application/json` Header gesetzt ist
- Validiere dein JSON (z. B. mit [jsonlint.com](https://jsonlint.com))
