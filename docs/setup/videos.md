# Videos der App (Onboarding)

Ein Befehl nimmt die App im Handyformat als Video auf: Ein Drehbuch je Video steuert, wohin der Finger tippt und
wischt, welche Einblendung dazu erscheint und was die Sprecherstimme sagt. Die App läuft dafür lokal gegen die
Firebase-Emulatoren mit erfundenen Demo-Daten, nicht gegen das echte Projekt. Zweck: Onboarding-Videos, die sich
nach jeder Änderung der Oberfläche mit einem Befehl neu aufnehmen lassen.

Wie mit Wünschen des Eigentümers zu den Videos umzugehen ist, steht im Skill `.claude/skills/onboarding-videos/`
(Regeln für alle Videos: `regeln.md` dort). Liste und Stand der Videos: `docs/vorhaben/onboarding-videos.md`.

## Voraussetzungen

- Alles aus `docs/setup/screenshots.md`: Node, Java 25 für die Emulatoren, `npm ci` im Repo und in `rules-tests/`,
  Playwright mit Chromium.
- `ffmpeg` und `ffprobe` mit libx264 und AAC. In den Claude-Cloud-Sessions vorhanden (ffmpeg 6.1, 31.12.2026).
- Zugang zu Gemini für Sprecherstimme und Fotos (Host `generativelanguage.googleapis.com`). In den Cloud-Sessions
  setzt der Proxy der Umgebung den Schlüssel ein, sofern er dort hinterlegt ist; sonst `GEMINI_API_KEY` in der
  Umgebung setzen, nie in eine Datei schreiben. Ohne Zugang geht `--ohne-ton`, sobald die Fotos im Cache liegen.

## Aufruf

```bash
scripts/videos/run.sh                        # alle Drehbücher aus scripts/videos/filme/
scripts/videos/run.sh kochmodus              # eins
scripts/videos/run.sh kochmodus --ohne-ton   # ohne Sprecherstimme
scripts/videos/run.sh kochmodus --ohne-probe # ohne den Probedurchgang vor der Aufnahme
scripts/videos/run.sh kochmodus --nur-schnitt # die letzte Aufnahme neu schneiden, ohne die App zu starten
```

Ergebnis in `videos-out/` (steht in `.gitignore`):

| Datei | Inhalt |
|---|---|
| `<name>.mp4` | Das Video: 1080 × 1920, H.264 mit 30 Bildern je Sekunde, AAC. Handy im Rahmen, Titel, Einblendungen, Sprecher |
| `<name>-ohne-rahmen.mp4` | Nur der Bildschirm (780 × 1688), ohne Einblendungen und Ton |
| `<name>/kontakt-1.png` … | Je Szene ein Streifen mit sechs Einzelbildern, zum Prüfen vor der Abgabe |
| `<name>/finger.png` | Jede Berührung im Ausschnitt: Trifft der Finger das Richtige, und sieht man ihn dort? |
| `<name>/aufnahme.json`, `<name>/bilder/` | Die Aufnahme selbst: Einzelbilder mit Zeitstempel, Einblendungen, Berührungen. Daraus schneidet `--nur-schnitt` |
| `<name>/fehler.png` | Das letzte Bild, wenn ein Durchgang gescheitert ist |
| `cache/` | Sprachdateien und Fotos der KI, dazu `aufrufe.jsonl` mit dem Verbrauch jedes Aufrufs |

Ein Video von 30 Sekunden braucht in der Cloud-Session rund 1 min 55 s, davon gut eine halbe Minute für den
Probedurchgang; der Neuschnitt allein (`--nur-schnitt`) 34 s (gemessen am 31.12.2026). Läuft auf dem Port des
Dev-Servers (5174) schon ein Server, bricht der Lauf ab.

`--nur-schnitt` ist für Änderungen an der Bühne gedacht (`schnitt.js`: Rahmen, Farben, Titel, Aussehen der
Einblendungen). Sätze, Stimme und Zeiten bleiben die der Aufnahme; wer sie ändert, nimmt neu auf. Der Aufruf nennt
auch noch einmal die Zeiten je Szene, ohne etwas aufzunehmen.

## Was passiert

1. `run.sh` startet Auth-, Firestore- und Storage-Emulator, legt die Testdaten der Sichtprüfung an
   (`scripts/screenshots/seed.js`) und beendet am Ende alles wieder.
2. `demoDaten.js` macht daraus Demo-Daten: Fotos statt Platzhalter, das Konto „Anna Beispiel“ in der Rolle Edit,
   weitere Autoren, geteilte Rezepte, ein berechneter Ablauf für das eigene Rezept. Was davon eine Regel des
   Eigentümers umsetzt, nennt im Kommentar ihre Nummer (`R1`, `R2`).
3. `dreh.js` startet den Dev-Server und arbeitet je Drehbuch so:
   - Sprechertexte holen (`gemini.js`). Jede Sprachdatei wird zurück in Text gewandelt und mit dem Soll verglichen,
     weil das Skript nicht hören kann; weicht sie ab, steht es in der Ausgabe.
   - Probedurchgang ohne Aufnahme. Der Dev-Server übersetzt jede Ansicht erst beim ersten Aufruf: Ohne Probe stand
     „Wird geladen …“ beim Öffnen eines Rezepts 0,47 s im Bild, mit Probe 0,2 s (31.12.2026). Außerdem scheitert ein
     falscher Selektor so vor der Aufnahme.
   - Vor der ersten und nach jeder Szene, schon in der Probe: Prüfung der Regeln des Eigentümers
     (`regelpruefung.js`). Steht ein Text oder ein Knopf im Bild, den eine Regel ausschließt, bricht der Durchgang
     ab (`Regel R1 verletzt: „Ablauf prüfen“ steht im Bild`).
   - Daten neu anlegen (die Probe hat sie verändert), dann die Aufnahme (`aufnahme.js`).
   - Zeiten je Szene in der Ausgabe: wie lange die Einblendung steht, wie lange der Sprecher braucht, wann der Finger
     zum ersten Mal aufsetzt. Das ist das Maß für Wünsche zum Tempo.
   - Schnitt (`schnitt.js`): Bühne und Texttafeln zeichnet Chromium, zusammengesetzt wird mit ffmpeg.
4. `aufnahme.js` nimmt über den Screencast von Chromium auf, Bild für Bild mit Zeitstempel. Der Screencast liefert
   CSS-Pixel; damit das Video scharf wird, ist das Fenster doppelt so groß wie das Handy-Layout, und der
   viewport-Meta-Tag hält das Layout bei 390 px fest. Tipps und Wischer gehen als echte Touch-Ereignisse an die
   Seite, ein Kreis zeigt den Finger. Jede Berührung steht mit Zeit und Ort in der Aufnahme.

## Ein Drehbuch schreiben

Eine Datei je Video in `scripts/videos/filme/`, der Dateiname ist der Name des Videos:

```js
module.exports = {
  titel: 'Vom Rezept in den Kochmodus',        // steht über dem Handy
  vorher: async (f) => { /* zum Startbildschirm gehen, wird nicht aufgenommen */ },
  szenen: [
    {
      text: 'Such dir im Kochbuch ein Rezept aus.',  // Einblendung; wird auch gesprochen
      // sprecher: '…',   eigener Sprechertext, wenn er von der Einblendung abweicht; null: Szene ohne Stimme
      aktion: async (f) => {
        await f.scrolle(700);
        await f.tippe(f.page.getByText('Linsensuppe mit Kreuzkümmel', { exact: true }).first());
      },
    },
  ],
  ausklang: 1200,   // Millisekunden Standbild am Ende
  // stimme: 'Kore', dunkel: true   (optional)
  // ausnahmen: { R2: 'Das Video zeigt das erste Teilen' }   setzt eine Regel des Eigentümers für dieses Video aus
};
```

Eine Szene dauert mindestens so lange wie ihr Sprechertext; dauert die Handlung länger, läuft die Einblendung
weiter. Eine Szene ohne Stimme dauert 2,5 Sekunden oder `mindestens` (Sekunden, je Szene). Werkzeuge in `f`:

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
  Test-Icons an, Kreise mit Buchstaben (`WEIN_ICONS`). Die Demo-Daten lassen sie stehen; in `kochmodus` kommen sie
  nicht vor. Ein Video, das Weinstile zeigt, muss sie in `demoDaten.js` erst entfernen.
- **Die untere Leiste hängt am Schalter „Startseite“ der Rolle** (`Hauptapp.js`). Ohne ihn beginnt die App im
  Kochbuch, und die Leiste fehlt. Ein Drehbuch prüft deshalb, ob es die Leiste gibt, statt sich darauf zu verlassen
  (Beispiel `vorher` in `filme/kochmodus.js`).
- **Die Seite nicht über `page.route` umschreiben.** Liefert Playwright das HTML selbst aus, hält Chromium die Seite
  nicht mehr für lokal und sperrt ihr die Emulatoren; die Anmeldung endet dann nie.
- **Dem Sprecher keine Regieanweisung mitgeben.** „Sprich ruhig und freundlich: …“ hat das Modell mitgesprochen. Es
  bekommt nur den Text.
- **Ton nicht mit ffmpeg-Filtern zuschneiden.** Die Kette aus `silenceremove`, `areverse` und `loudnorm` blieb
  hängen; Stille und Lautstärke rechnet `gemini.js` selbst.
- **Node hinter dem Proxy:** `fetch` benutzt ihn nur mit `NODE_USE_ENV_PROXY=1` (setzt `run.sh`), sonst meldet Gemini
  einen ungültigen Schlüssel.

## Grenzen

- Cloud Functions laufen nicht mit (wie bei der Sichtprüfung): KI-Import, Fotoscan, Nährwerte, Wein und Ablauf
  schätzen, Freigabe-Seite, Push. Videos dazu brauchen vorbereitete Daten oder abgefangene Antworten, wie
  `scripts/screenshots/capture.js` es für „Ablaufprofile nachtragen“ macht (`page.route` auf die Function).
- Es ist kein iPhone: keine Statusleiste, keine Systemdialoge (Teilen-Menü, „Zum Home-Bildschirm“, Kurzbefehle),
  und die Schrift der App ist Inter statt der Systemschrift von iOS.
- Die Icons und die Rollen-Schalter des echten Projekts sind hier nicht bekannt. Knöpfe zeigen die Standard-Symbole
  der App, mit einer Ausnahme: Der Teilen-Knopf trägt ein für die Videos gezeichnetes Teilen-Zeichen (`demoDaten.js`,
  Regel R2), der Standard der App wäre dort ein Kettenglied. Welche Funktionen die Rolle Edit hat, ist in
  `demoDaten.js` angenommen (`SCHALTER`).
- Fotos und Sprachdateien liegen nur im Cache der Sitzung. Eine neue Sitzung erzeugt sie neu; Fotos sehen dann
  anders aus, die Stimme betont anders. Für eine Reihe mit einheitlichem Aussehen müssten die Fotos ins Repo.
- Den Klang der Stimme prüft das Skript nicht, nur den gesprochenen Text.

## Kosten der KI

Jeder Aufruf steht mit seinem Verbrauch in `videos-out/cache/aufrufe.jsonl`; dieselbe Anfrage wird nur einmal
gestellt. Der Probelauf vom 31.12.2026 brauchte für sechs Fotos 9 376 Ausgabe-Token (`gemini-3.1-flash-image`), für
elf Sprachdateien 1 526 (`gemini-3.8-flash-tts`) und für fünf Textprüfungen rund 1 000 Token (`gemini-3.8-flash`).

Preise laut Websuche vom 31.12.2026, an der Preisliste selbst nicht geprüft (die Seite war aus der Sitzung nicht
erreichbar): Bildausgabe 60 $ je Million Token (genannt für `gemini-3.1-flash-image-preview`), Sprachausgabe 20 $ je
Million Audio-Token (genannt für das Vorgängermodell Gemini 3.1 Flash TTS, für 3.8 war kein Preis zu finden). Damit
kostete der Probelauf rund 0,60 $: 0,56 $ für die sechs Fotos (einmalig, sie liegen danach im Cache) und 0,03 $ für
die Stimme. Ein weiteres Video mit denselben Fotos kostet danach 1 bis 2 Cent. Quellen zum Nachprüfen:
<https://ai.google.dev/gemini-api/docs/pricing>, <https://cloud.google.com/text-to-speech/pricing/>.
