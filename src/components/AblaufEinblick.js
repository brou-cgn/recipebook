import { useId, useMemo, useState } from 'react';
import Button from './Button';
import { abnahmeText, einblickStand } from '../utils/ablaufprofil/einblick';
import { formatiereDatum } from '../i18n/format';
import './AblaufEinblick.css';

/**
 * Diagnose in „Ablauf prüfen“, nur für Admins (Abendplaner Paket 6, Tracker docs/vorhaben/abendplaner.md):
 * welcher Teil gilt, woran die letzte Schätzung gescheitert ist (Fehlercode und was fehlte), „Erneut
 * schätzen“ trotz Fehlversuch (generateAblaufprofile mit fehlversucheWiederholen, die Function prüft
 * die Rolle), „Neu schätzen“ für eine gültige, aber falsche Schätzung (neuSchaetzen; verwirft auch die
 * Bestätigung, sobald die neue Antwort die Prüfung besteht) und „Für Abnahme kopieren“: Rezept, Schätzung,
 * Bestätigung und Fehlversuch als eine Zeile JSON für die gegengelesenen Profile (PR 4). Dazu die Wartestufe je
 * Abschnitt zum Gegenlesen und „Stufen ergänzen“, das Minuten, Reihenfolge und Bestätigung nicht anfasst
 * (ergaenzeAblaufStufen). Deutsch wie der übrige Admin-Bereich.
 */

const FEHLER_TEXT = {
  json: 'Keine lesbare JSON-Antwort',
  aufbau: 'Antwort hat nicht den erwarteten Aufbau',
  anzahl: 'Zu wenige oder zu viele Abschnitte',
  id: 'Ungültige Abschnitts-ID',
  id_doppelt: 'Abschnitts-ID doppelt vergeben',
  kurz: 'Kurztext fehlt, ist zu lang oder hat mehrere Zeilen',
  schritte: 'Ungültige Schrittnummer',
  minuten: 'Minuten außerhalb von 1 bis 2880',
  nach: 'Verweis auf einen unbekannten Abschnitt',
  schleife: 'Abschnitte hängen im Kreis voneinander ab',
  schritt_fehlt: 'Ein Rezeptschritt gehört zu keinem Abschnitt',
  gruppe_fehlt: 'Eine Zutatengruppe aus der Zutatenliste trägt kein Abschnitt',
  geraet_fehlt: 'Das Rezept nennt ein Gerät, das kein Abschnitt benutzt',
  rezepte: 'Verweis auf ein unbekanntes verlinktes Rezept',
  rezept_fehlt: 'Ein verlinktes Rezept braucht kein Abschnitt',
  kuehlschrank: 'Abschnitt im Kühlschrank mit Händen',
  zeit_fehlt: 'Abschnitte kürzer als die Zeit, die ein Schritt nennt',
  keine_schritte: 'Rezept ohne nummerierte Schritte',
  abschnitte: 'Die KI hat nicht genau die vorhandenen Abschnitte genannt',
  art: 'Unbekannte Art des Ergebnisses, daraus folgt keine Wartestufe',
  heiss_serviert: 'Angabe fehlt, ob das Ergebnis heiß gegessen wird',
};

const GRUPPE_TEXT = {
  gefluegel: 'Geflügel', hackfleisch: 'Hackfleisch', fisch: 'Fisch', sahne: 'Sahne', ei: 'rohes Ei', fleisch: 'Fleisch', raeucherfisch: 'geräucherter Fisch',
};

const STUFE_TEXT = { sofort: 'sofort', kurz: 'kurz', bereit: 'bereit', kuehl: 'kühl', vortag: 'Vortag', haltbar: 'haltbar' };

// Warum „Stufen ergänzen“ nichts geschrieben hat (GRUND in functions/handlers/ablaufprofil.js oder Code des Callables)
const STUFEN_GRUND_TEXT = {
  kiUngueltig: 'Die Antwort der KI wurde verworfen, der Ablauf ist unverändert.',
  kiFehler: 'Der KI-Dienst ist gerade nicht erreichbar.',
  geaendert: 'Der Ablauf wurde inzwischen geändert. Schließe „Ablauf prüfen“ und öffne es neu.',
  keinAblauf: 'Es gibt keinen Ablauf, der zum Rezept passt.',
  tageslimit: 'Das Tageslimit ist erreicht.',
};

const GERAET_TEXT = { grill: 'Grill', pizzaofen: 'Pizzaofen' };

const SPRACHE_TEXT = { de: 'Deutsch', en: 'Englisch', fr: 'Französisch' };

// detail bei kurz: [id, sprache, grund, länge]
const KURZ_GRUND_TEXT = {
  leer: () => 'fehlt',
  zu_lang: (laenge) => `zu lang (${laenge} Zeichen)`,
  zeilen: () => 'mehrere Zeilen',
};

const KOPIER_TEXT = { kopiert: 'Kopiert', fehler: 'Kopieren nicht möglich' };

const ZEITPUNKT = { day: 'numeric', month: 'numeric', year: 'numeric', hour: '2-digit', minute: '2-digit' };

function fehlerText(code) {
  return FEHLER_TEXT[code] || `Ungültiger Wert im Feld „${code}“`;
}

function detailText(fehlversuch) {
  const detail = Array.isArray(fehlversuch?.detail) ? fehlversuch.detail : [];
  if (detail.length === 0) return '';
  if (fehlversuch.fehler === 'gruppe_fehlt') return `Fehlt: ${detail.map((gruppe) => GRUPPE_TEXT[gruppe] || gruppe).join(', ')}`;
  if (fehlversuch.fehler === 'geraet_fehlt') return `Fehlt: ${detail.map((geraet) => GERAET_TEXT[geraet] || geraet).join(', ')}`;
  if (fehlversuch.fehler === 'schritt_fehlt') return `Schritte ohne Abschnitt: ${detail.join(', ')}`;
  if (fehlversuch.fehler === 'rezept_fehlt') return `Ohne Abschnitt: ${detail.join(', ')}`;
  if (fehlversuch.fehler === 'zeit_fehlt') {
    const [schritt, mindestens, abgedeckt] = detail;
    return `Schritt ${schritt}: mindestens ${mindestens} Min. nötig, die Abschnitte haben ${abgedeckt} Min.`;
  }
  const [id, sprache, grund, laenge] = detail;
  if (fehlversuch.fehler === 'kurz' && KURZ_GRUND_TEXT[grund]) {
    return `Abschnitt ${id}, ${SPRACHE_TEXT[sprache] || sprache}: ${KURZ_GRUND_TEXT[grund](laenge)}`;
  }
  // Fehler eines einzelnen Abschnitts: dessen id
  return `Abschnitt ${detail.join(', ')}`;
}

function herkunft(teil) {
  const modell = teil.modellAntwort && teil.modellAntwort !== teil.modell
    ? `${teil.modell} (antwortet: ${teil.modellAntwort})`
    : teil.modell;
  return [modell, formatiereDatum(teil.erstelltAm ?? teil.bestaetigtAm ?? teil.am, 'de', ZEITPUNKT)].filter(Boolean).join(' · ');
}

function Pfeil({ offen }) {
  return (
    <svg
      className={`ablauf-einblick-pfeil${offen ? ' ablauf-einblick-pfeil--offen' : ''}`}
      width="16"
      height="16"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      focusable="false"
    >
      <path d="M6 9l6 6 6-6" />
    </svg>
  );
}

const stufeText = ({ stufe, heissWeiter, schneiden, empfindlich = [] }) => [
  STUFE_TEXT[stufe] || 'ohne Stufe',
  heissWeiter && 'heiß weiter',
  schneiden && 'Schneiden',
  ...empfindlich.map((gruppe) => GRUPPE_TEXT[gruppe] || gruppe),
].filter(Boolean).join(' · ');

function AblaufEinblick({ rezept, dokument, inputHash, onErneutSchaetzen, onNeuSchaetzen, onStufenErgaenzen, stufenFehler = null, aktion = null }) {
  const stand = useMemo(() => einblickStand(dokument, inputHash), [dokument, inputHash]);
  // Offen, wenn der aktuelle Stand verworfen wurde: Dann ist der Grund das Erste, was zählt.
  const [offen, setOffen] = useState(stand.fehlversuchAktuell);
  const [kopierStatus, setKopierStatus] = useState(null);
  const panelId = `ablauf-einblick-${useId().replace(/:/g, '')}`;
  const { ki, autor, fehlversuch } = dokument || {};
  const abschnitte = stand.teil ? dokument[stand.teil].abschnitte : [];
  const hatStufen = abschnitte.some(({ stufe }) => stufe);

  const kopieren = async () => {
    try {
      await navigator.clipboard.writeText(abnahmeText(rezept, dokument, inputHash));
      setKopierStatus('kopiert');
    } catch {
      setKopierStatus('fehler');
    }
  };

  const geltend = { autor: 'Bestätigung', ki: 'Schätzung' }[stand.teil] || 'keiner';
  const passt = (aktuell) => (aktuell ? 'passt zum Rezept' : 'älterer Stand des Rezepts');

  return (
    <section className="ablauf-einblick" aria-label="Diagnose">
      <button
        type="button"
        className="ablauf-einblick-schalter"
        aria-expanded={offen}
        aria-controls={panelId}
        onClick={() => setOffen((vorher) => !vorher)}
      >
        Diagnose (nur Admins)
        <Pfeil offen={offen} />
      </button>

      {offen && (
        <div className="ablauf-einblick-inhalt" id={panelId}>
          <dl className="ablauf-einblick-werte">
            <div className="ablauf-einblick-wert">
              <dt>Es gilt</dt>
              <dd>{geltend}</dd>
            </div>
            {ki && (
              <div className="ablauf-einblick-wert">
                <dt>Schätzung</dt>
                <dd>{herkunft(ki)} · {passt(stand.kiAktuell)}</dd>
              </div>
            )}
            {autor && (
              <div className="ablauf-einblick-wert">
                <dt>Bestätigung</dt>
                <dd>{herkunft(autor)} · {passt(stand.autorAktuell)}</dd>
              </div>
            )}
          </dl>

          {fehlversuch && (
            <div className="ablauf-einblick-fehlversuch">
              <p className="ablauf-einblick-titel">
                Letzte Schätzung verworfen{stand.fehlversuchAktuell ? '' : ' (älterer Stand des Rezepts)'}
              </p>
              <p className="ablauf-einblick-zeile">
                {fehlerText(fehlversuch.fehler)} <code>{fehlversuch.fehler}</code>
              </p>
              {detailText(fehlversuch) && <p className="ablauf-einblick-zeile">{detailText(fehlversuch)}</p>}
              <p className="ablauf-einblick-nebensache">{herkunft(fehlversuch)}</p>
            </div>
          )}

          {hatStufen && (
            <>
              <p className="ablauf-einblick-titel">Wartestufen</p>
              <dl className="ablauf-einblick-werte ablauf-einblick-stufen" aria-label="Wartestufen">
                {abschnitte.map((abschnitt) => (
                  <div className="ablauf-einblick-wert" key={abschnitt.id}>
                    <dt>{abschnitt.id} {abschnitt.kurz.de}</dt>
                    <dd>{stufeText(abschnitt)}</dd>
                  </div>
                ))}
              </dl>
            </>
          )}

          {stufenFehler && (
            <div className="ablauf-einblick-fehlversuch" role="alert">
              <p className="ablauf-einblick-titel">Stufen nicht ergänzt</p>
              <p className="ablauf-einblick-zeile">{STUFEN_GRUND_TEXT[stufenFehler.grund] || 'Das hat nicht geklappt. Versuche es später noch einmal.'}</p>
              {stufenFehler.fehler && (
                <p className="ablauf-einblick-zeile">
                  {[fehlerText(stufenFehler.fehler), detailText(stufenFehler)].filter(Boolean).join('. ')}
                </p>
              )}
            </div>
          )}

          <div className="ablauf-einblick-aktionen">
            {stand.teil && onStufenErgaenzen && (
              <Button variant="secondary" onClick={onStufenErgaenzen} loading={aktion === 'stufen'} disabled={aktion !== null}>
                {hatStufen ? 'Stufen neu ergänzen' : 'Stufen ergänzen'}
              </Button>
            )}
            {stand.fehlversuchAktuell && !stand.teil && (
              <Button variant="secondary" onClick={onErneutSchaetzen} loading={aktion === 'schaetzen'} disabled={aktion !== null}>
                Erneut schätzen
              </Button>
            )}
            {stand.teil && onNeuSchaetzen && (
              <Button variant="secondary" onClick={onNeuSchaetzen} loading={aktion === 'schaetzen'} disabled={aktion !== null}>
                Neu schätzen
              </Button>
            )}
            <Button variant="ghost" onClick={kopieren}>
              Für Abnahme kopieren
            </Button>
            {kopierStatus && (
              <span className="ablauf-einblick-status" role="status">{KOPIER_TEXT[kopierStatus]}</span>
            )}
          </div>
          <p className="ablauf-einblick-nebensache">
            {stand.teil && '„Stufen ergänzen“ zählt zum Tageslimit; Minuten, Reihenfolge und Bestätigung bleiben. '}
            {stand.teil
              ? `„Neu schätzen“ zählt zum Tageslimit und ersetzt die Schätzung${stand.teil === 'autor' ? ' und verwirft die Bestätigung' : ''}, sobald die neue Antwort die Prüfung besteht. `
              : '„Erneut schätzen“ zählt zum Tageslimit. '}
            Die Kopie enthält Rezept, Schätzung, Bestätigung und den letzten Fehlversuch als eine Zeile JSON.
          </p>
        </div>
      )}
    </section>
  );
}

export default AblaufEinblick;
