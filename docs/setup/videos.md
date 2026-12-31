# Videos der App (Onboarding)

Ein Befehl nimmt die App im Handyformat als Video auf: Ein Drehbuch je Video steuert, wohin der Finger tippt und
wischt und welche Einblendung dazu erscheint. Die Videos haben keinen Ton; was zu erklären ist, steht als Text im
Bild (`AGENTS.md`). Die App läuft dafür lokal gegen die Firebase-Emulatoren mit erfundenen Demo-Daten, aber mit den
echten Icons und Logos (`AGENTS.md`), nicht gegen das echte Projekt. Zweck: Onboarding-Videos, die sich nach jeder
Änderung der Oberfläche mit einem Befehl neu aufnehmen lassen. Ein Video erklärt eine Seite der App (Regel R3 des
Eigentümers).

Wie mit Wünschen des Eigentümers zu den Videos umzugehen ist, steht im Skill `.claude/skills/onboarding-videos/`
(Regeln für alle Videos: `regeln.md` dort). Liste und Stand der Videos: `docs/vorhaben/onboarding-videos.md`.

## Voraussetzungen

- Alles aus `docs/setup/screenshots.md`: Node, Java 25 für die Emulatoren, `npm ci` im Repo und in `rules-tests/`,
  Playwright mit Chromium.
- `ffmpeg` mit libx264. In den Claude-Cloud-Sessions vorhanden (ffmpeg 6.1, 31.12.2026).
- Zugang zu `firestore.googleapis.com` für die echten Icons und Logos (`scripts/ladeIcons.js`, liest ohne
  Anmeldung). Scheitert das Laden, gilt der zuletzt geladene Stand in `icons-out/`; gibt es keinen, bricht der Lauf
  ab. Über denselben Zugang kommen die Listen der Speisekategorien und der Kulinarik (`echteListen` in
  `demoDaten.js`), mit derselben Regel: Ohne Netz gilt der Stand in `videos-out/cache/listen.json`, ohne ihn bricht
  der Lauf ab.
- Zugang zu Gemini für die Fotos der Demo-Rezepte (Host `generativelanguage.googleapis.com`). In den Cloud-Sessions
  setzt der Proxy der Umgebung den Schlüssel ein, sofern er dort hinterlegt ist; sonst `GEMINI_API_KEY` in der
  Umgebung setzen, nie in eine Datei schreiben. Liegen die Fotos im Cache, braucht ein Lauf Gemini nicht.

## Aufruf

```bash
scripts/videos/run.sh                        # alle Drehbücher aus scripts/videos/filme/
scripts/videos/run.sh kochmodus              # eins
scripts/videos/run.sh kochmodus --ohne-probe # ohne den Probedurchgang vor der Aufnahme
scripts/videos/run.sh kochmodus --nur-schnitt # die letzte Aufnahme neu schneiden, ohne die App zu starten
```

Ergebnis in `videos-out/` (steht in `.gitignore`):

| Datei | Inhalt |
|---|---|
| `<name>.mp4` | Das Video: 1080 × 1920, H.264 mit 30 Bildern je Sekunde, ohne Tonspur. Handy im Rahmen, Titel, Einblendungen |
| `<name>-ohne-rahmen.mp4` | Nur der Bildschirm (780 × 1688), ohne Einblendungen. Rohmaterial, kein fertiges Video: Ohne Text erklärt es nichts |
| `<name>/kontakt-1.png` … | Je Szene ein Streifen mit sechs Einzelbildern, zum Prüfen vor der Abgabe |
| `<name>/finger.png` | Jede Berührung im Ausschnitt: Trifft der Finger das Richtige, und sieht man ihn dort? |
| `<name>/aufnahme.json`, `<name>/bilder/` | Die Aufnahme selbst: Einzelbilder mit Zeitstempel, Einblendungen, Berührungen. Daraus schneidet `--nur-schnitt` |
| `<name>/fehler.png` | Das letzte Bild, wenn ein Durchgang gescheitert ist |
| `cache/` | Fotos der KI, dazu `aufrufe.jsonl` mit dem Verbrauch jedes Aufrufs und `listen.json`, der zuletzt geladene Stand der Listen der App |

Die Icons und Logos liegen daneben in `icons-out/` (ebenfalls in `.gitignore`).

Ein Video von 35 Sekunden braucht in der Cloud-Session rund 2 min 5 s, davon gut eine halbe Minute für den
Probedurchgang; der Neuschnitt allein (`--nur-schnitt`) 39 s. Ein Video von 24 Sekunden braucht 1 min 32 s, eins von
17 Sekunden 1 min 12 s (alles gemessen am 31.12.2026). Läuft auf dem Port des Dev-Servers (5174) schon ein Server,
bricht der Lauf ab.

`--nur-schnitt` ist für Änderungen an der Bühne gedacht (`schnitt.js`: Rahmen, Farben, Titel, Aussehen der
Einblendungen). Sätze und Zeiten bleiben die der Aufnahme; wer sie ändert, nimmt neu auf. Der Aufruf nennt auch noch
einmal die Zeiten je Szene, ohne etwas aufzunehmen.

## Was passiert

1. `run.sh` lädt die echten Icons und Logos der App nach `icons-out/` (`scripts/ladeIcons.js`), startet Auth-,
   Firestore- und Storage-Emulator, legt die Testdaten der Sichtprüfung an (`scripts/screenshots/seed.js`) und
   beendet am Ende alles wieder.
2. `demoDaten.js` macht daraus Demo-Daten: Fotos statt Platzhalter, das echte Icon-Paket und das Logo
   (`settings/icons`, `settings/images`), das Konto „Anna Beispiel“ in der Rolle Edit, weitere Autoren, geteilte
   Rezepte, ein berechneter Ablauf für das eigene Rezept. Dazu die Listen der Speisekategorien und der Kulinarik
   aus dem echten Projekt (`settings/app`, nur diese drei Felder) und an jedem Rezept Werte daraus samt einer
   erfundenen Bewertung (`ANGABEN`). Was davon eine Regel des Eigentümers umsetzt, nennt im Kommentar ihre Nummer
   (`R1`, `R2`).
3. `dreh.js` startet den Dev-Server und arbeitet je Drehbuch so:
   - Probedurchgang ohne Aufnahme. Der Dev-Server übersetzt jede Ansicht erst beim ersten Aufruf: Ohne Probe stand
     „Wird geladen …“ beim Öffnen eines Rezepts 0,47 s im Bild, mit Probe 0,2 s (31.12.2026). Außerdem scheitert ein
     falscher Selektor so vor der Aufnahme.
   - Vor der ersten und nach jeder Szene, schon in der Probe: Prüfung der Regeln des Eigentümers
     (`regelpruefung.js`). Steht ein Text oder ein Knopf im Bild, den eine Regel ausschließt, bricht der Durchgang
     ab (`Regel R1 verletzt: „Ablauf prüfen“ steht im Bild`).
   - Daten neu anlegen (die Probe hat sie verändert), dann die Aufnahme (`aufnahme.js`). Weil es keinen Ton gibt,
     steht jeder Text erst still (die halbe Lesezeit, höchstens 2 s), dann beginnt die Handlung; eine Szene dauert
     mindestens ihre Lesezeit (1 s und 14 Zeichen je Sekunde; `LESEN` und `VORLAUF` in `dreh.js`).
   - Zeiten je Szene in der Ausgabe: wie lange die Einblendung steht, wie lang ihre Lesezeit ist, wann der Finger
     zum ersten Mal aufsetzt. Das ist das Maß für Wünsche zum Tempo. Über 30 Sekunden warnt der Lauf (`KURZ` in
     `dreh.js`, Regel R3).
   - Schnitt (`schnitt.js`): Bühne und Texttafeln zeichnet Chromium, zusammengesetzt wird mit ffmpeg.
4. `aufnahme.js` nimmt über den Screencast von Chromium auf, Bild für Bild mit Zeitstempel. Der Screencast liefert
   CSS-Pixel; damit das Video scharf wird, ist das Fenster doppelt so groß wie das Handy-Layout, und der
   viewport-Meta-Tag hält das Layout bei 390 px fest. Tipps und Wischer gehen als echte Touch-Ereignisse an die
   Seite, ein Kreis zeigt den Finger. Jede Berührung steht mit Zeit und Ort in der Aufnahme.

## Ein Drehbuch schreiben

Eine Datei je Video in `scripts/videos/filme/`, der Dateiname ist der Name des Videos:

```js
module.exports = {
  titel: 'Der Kochmodus',                      // steht über dem Handy: die Seite, die das Video erklärt
  vorher: async (f) => { /* zu dieser Seite gehen, wird nicht aufgenommen */ },
  szenen: [
    {
      text: 'Steht eine Zeit im Schritt, startest du den Timer mit einem Tipp.',  // Einblendung: Sie erklärt allein
      aktion: async (f) => {
        await f.tippe(f.page.locator('.step-card.active .step-timer-start-btn').first(), { danach: 2600 });
      },
    },
  ],
  ausklang: 1200,   // Millisekunden Standbild am Ende
  // dunkel: true   (optional: die App im dunklen Design)
  // ausnahmen: { R2: 'Das Video zeigt das erste Teilen' }   setzt eine Regel des Eigentümers für dieses Video aus
};
```

Ein Drehbuch bleibt auf seiner Seite (Regel R3 in `regeln.md` des Skills): Der Weg dorthin steht in `vorher`, und
ein Knopf, der woandershin führt, ist der letzte Handgriff. `f.page.click()` ist in `vorher` richtig, weil dort
niemand zusieht.

Eine Szene beginnt mit ihrem Text: Er steht erst still, dann läuft die Handlung, am Anfang braucht sie also keine
eigene Pause. Die Szene dauert mindestens so lange, wie ihr Text zum Lesen braucht; dauert die Handlung länger,
bleibt die Einblendung stehen. Länger hält sie `mindestens` (Sekunden, je Szene); eine Szene ohne Text dauert
2,5 Sekunden. Werkzeuge in `f`:

| Aufruf | Wirkung |
|---|---|
| `f.tippe(ziel, { halten, danach })` | Tipp auf ein Element (Playwright-Locator) oder einen Punkt `{ x, y }` |
| `f.wische(ziel, { dx, dy, dauer, danach })` | Finger aufsetzen und um `dx`/`dy` ziehen, etwa zum nächsten Schritt |
| `f.scrolle(weg, { von, dauer, danach })` | Mit dem Finger um `weg` Pixel nach unten scrollen (negativ: nach oben) |
| `f.warte(ms)` | Pause |
| `f.page` | Die Playwright-Seite, zum Suchen und Warten (`waitFor`), nicht zum Klicken: Ein `click()` zeigt keinen Finger |

Koordinaten zählen im Handy-Layout (390 × 844). Zeiten in Millisekunden.

## Fallen

Beim Bau am 31.12.2026 aufgetreten:

- **Nie auf einem Knopf zu scrollen beginnen.** Die Plus- und Minus-Knöpfe der Portionen zählen weiter, solange der
  Finger darauf liegt: Ein Wisch, der dort begann, stellte 6 Portionen auf 1 zurück. `f.scrolle` beginnt deshalb
  links im Bild; bei Bedarf `von` setzen. `finger.png` zeigt, worauf der Finger bei jedem Zug aufsetzt.
- **Den Finger nicht länger aufliegen lassen, damit man ihn besser sieht.** `halten` ist die echte Berührung, und
  dieselben Knöpfe zählen weiter, solange sie dauert. Wie gut man den Finger sieht, regelt sein Aussehen
  (`seitenSkript` in `aufnahme.js`), nicht seine Dauer.
- **Ein Wisch dauert länger als `dauer`.** Jeder Schritt der Bewegung wartet auf den Browser: Ein Zug mit
  `dauer: 620` brauchte in der Aufnahme rund 1,5 s (31.12.2026). Wer eine Szene auf die Sekunde plant, liest die
  Zeiten in der Ausgabe des Laufs, nicht im Drehbuch.
- **Was die Rolle zeigt, entscheidet nicht nur die Rolle.** „Ablauf prüfen“ erscheint dem Autor, solange kein Ablauf
  berechnet ist, der Textknopf „↑ Teilen“, solange ein Rezept keinen Freigabe-Link hat. Frische Testdaten zeigen
  solche Erstzustände; die Demo-Daten stellen den Zustand her, den der Eigentümer sehen will (`regeln.md` des Skills).
- **Die Testdaten bringen Test-Icons mit.** `scripts/screenshots/seed.js` legt für die Weinbegleitung vier erkennbare
  Test-Icons an, Kreise mit Buchstaben (`WEIN_ICONS` in `buttonIcons`). Die App liest als Mitglied aber das Paket
  `settings/icons` und greift nur ohne Paket auf `buttonIcons` zurück (`src/utils/buttonIconsFirestore.js`); das
  echte Paket der Demo-Daten sollte sie also verdrängen. Am Bild geprüft ist das nicht, in `kochmodus` kommen die
  Weinstile nicht vor: Ein Video dazu prüft es an seinen Bildern.
- **Die Aufnahme zeigt das Icon-Paket, nicht `icons-out/original/`.** Die App liest die Icons in Anzeigegröße
  (128 Pixel), wie im echten Betrieb. Die Originale (bis 800 Pixel) sind für Bilder, die außerhalb der App ins Video
  kommen, etwa auf die Bühne. `settings/app.iconsStand` setzen die Demo-Daten nicht: Daran misst die App nur, ob
  die auf dem Gerät gemerkten Icons noch gelten, und jede Aufnahme beginnt mit leerem Speicher des Browsers
  (`gleicheAb` in `src/utils/buttonIconsFirestore.js`).
- **Weiße Symbole brauchen dunklen Grund.** In der Rezeptansicht liegen das Kochmodus-Symbol und das Kreuz weiß und
  ohne Fläche dahinter oben auf dem Foto (`RecipeDetail.css`). Auf einem Demo-Foto mit hellem Fenster war das Symbol
  kaum zu erkennen. Das Foto der Linsensuppe hat deshalb oben dunklen Grund (`FOTOS` in `demoDaten.js`); die fünf
  anderen sind dafür nicht geprüft.
- **Ein Auswahlfeld öffnet auf dem Handy ein Fenster des Systems.** Hinter dem Listen-Symbol einer Rezeptkachel
  liegt ein `<select>` (`.recipe-card-list-reveal-select` in `RecipeCard.js`). Die Aufnahme zeigte dafür eine winzige
  Liste des Browsers an falscher Stelle (31.12.2026). Ein Drehbuch tippt solche Felder nicht an: Es zeigt den Weg
  bis dorthin, und die Einblendung sagt, was danach kommt. Dasselbe gilt für jedes andere `<select>` der App.
- **Es gibt keine Bildschirmtastatur.** Ein Textfeld mit Fokus zeigt nur den Cursor. Die Suche des Kochbuchs setzt
  den Fokus selbst ins Textfeld; ob ein iPhone dabei die Tastatur öffnet und einen Teil der Filter verdeckt, ist von
  hier aus nicht geprüft. Ein Video zeigt deshalb Filter zum Antippen statt eines getippten Suchworts.
- **Filter zeigen nur, was in den Listen der Einstellungen steht und an einem Rezept vorkommt.** Die Testdaten der
  Sichtprüfung tragen Wörter, die in keiner Liste stehen („Hauptgericht“, „Deutsch“): Die Suche zeigte damit weder
  Kategorien noch Kulinarik. Die Demo-Daten laden deshalb die echten Listen und geben jedem Rezept Werte daraus.
  Wer ein Rezept ergänzt, trägt es in `ANGABEN` ein (`demoDaten.js`); benennt der Eigentümer eine Kategorie um,
  bricht der Lauf mit ihrem Namen ab.
- **„Neue Rezepte“ ist im Emulator leer, „Im Trend“ fast.** Neu ist, was jünger als 30 Tage ist
  (`DEFAULT_NEW_RECIPE_DAYS`), die Testdaten sind auf den 20.11.2026 datiert (`SEED_NOW` in
  `scripts/screenshots/seed.js`): Am 31.12.2026 stand dort „Noch keine Rezepte!“, im Trend lagen zwei Rezepte. Ein
  Video zu diesen Sortierungen braucht frische Daten an den Demo-Rezepten; `kochbuch` sortiert nach Bewertung.
- **Die untere Leiste hängt am Schalter „Startseite“ der Rolle** (`Hauptapp.js`). Ohne ihn beginnt die App im
  Kochbuch, und die Leiste fehlt. Ein Drehbuch prüft deshalb, ob es die Leiste gibt, statt sich darauf zu verlassen
  (Beispiel `vorher` in `filme/kochmodus.js`).
- **Die Seite nicht über `page.route` umschreiben.** Liefert Playwright das HTML selbst aus, hält Chromium die Seite
  nicht mehr für lokal und sperrt ihr die Emulatoren; die Anmeldung endet dann nie.
- **Node hinter dem Proxy:** `fetch` benutzt ihn nur mit `NODE_USE_ENV_PROXY=1` (setzt `run.sh`), sonst meldet Gemini
  einen ungültigen Schlüssel. `scripts/ladeIcons.js` verlangt dasselbe (sein Kopfkommentar).

## Grenzen

- Cloud Functions laufen nicht mit (wie bei der Sichtprüfung): KI-Import, Fotoscan, Nährwerte, Wein und Ablauf
  schätzen, Freigabe-Seite, Push. Videos dazu brauchen vorbereitete Daten oder abgefangene Antworten, wie
  `scripts/screenshots/capture.js` es für „Ablaufprofile nachtragen“ macht (`page.route` auf die Function).
- Es ist kein iPhone: keine Statusleiste, keine Systemdialoge (Teilen-Menü, „Zum Home-Bildschirm“, Kurzbefehle),
  keine Auswahlfenster und keine Tastatur des Systems („Fallen“), und die Schrift der App ist Inter statt der
  Systemschrift von iOS.
- Die Rollen-Schalter des echten Projekts sind hier nicht bekannt (`rolePermissions` ist nur angemeldet lesbar):
  Welche Funktionen die Rolle Edit hat, ist in `demoDaten.js` angenommen (`SCHALTER`).
- Echt sind Icons, Logo und die Listen der Speisekategorien, der Kulinarik und ihrer Gruppen, mit dem Stand des
  Ladens. Alle übrigen Einstellungen (`settings/app`: Texte, Schwellen der Sortierungen, weitere Listen) sind die
  Vorgaben der App, nicht die des echten Projekts. Bewertungen, Aufrufe und Kochdaten der Rezepte sind erfunden.
- Die Fotos liegen nur im Cache der Sitzung. Eine neue Sitzung erzeugt sie neu, sie sehen dann anders aus. Für eine
  Reihe mit einheitlichem Aussehen müssten sie ins Repo.

## Kosten der KI

Nur die Fotos der Demo-Rezepte kosten etwas. Jeder Aufruf steht mit seinem Verbrauch in
`videos-out/cache/aufrufe.jsonl`; dieselbe Anfrage wird nur einmal gestellt. Am 31.12.2026 entstanden sieben Fotos
mit zusammen 10 918 Ausgabe-Token (`gemini-3.1-flash-image`), rund 1 560 je Foto.

Preis laut Websuche vom 31.12.2026, an der Preisliste selbst nicht geprüft (die Seite war aus der Sitzung nicht
erreichbar): Bildausgabe 60 $ je Million Token (genannt für `gemini-3.1-flash-image-preview`). Damit kostet ein Foto
rund 0,09 $, die sieben zusammen rund 0,66 $ (einmalig, sie liegen danach im Cache). Ein weiteres Video mit denselben
Fotos kostet nichts. Hinzu kamen am selben Tag rund 0,03 $ für eine Sprecherstimme, die es seit der Regel „kein Ton“
nicht mehr gibt. Quelle zum Nachprüfen: <https://ai.google.dev/gemini-api/docs/pricing>.
