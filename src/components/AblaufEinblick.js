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
 * Bestätigung und Fehlversuch als eine Zeile JSON für die gegengelesenen Profile (PR 4). Deutsch wie der übrige
 * Admin-Bereich.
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
};

const GRUPPE_TEXT = { gefluegel: 'Geflügel', hackfleisch: 'Hackfleisch', fisch: 'Fisch', sahne: 'Sahne', ei: 'rohes Ei' };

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

function AblaufEinblick({ rezept, dokument, inputHash, onErneutSchaetzen, onNeuSchaetzen, schaetzt = false }) {
  const stand = useMemo(() => einblickStand(dokument, inputHash), [dokument, inputHash]);
  // Offen, wenn der aktuelle Stand verworfen wurde: Dann ist der Grund das Erste, was zählt.
  const [offen, setOffen] = useState(stand.fehlversuchAktuell);
  const [kopierStatus, setKopierStatus] = useState(null);
  const panelId = `ablauf-einblick-${useId().replace(/:/g, '')}`;
  const { ki, autor, fehlversuch } = dokument || {};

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

          <div className="ablauf-einblick-aktionen">
            {stand.fehlversuchAktuell && !stand.teil && (
              <Button variant="secondary" onClick={onErneutSchaetzen} loading={schaetzt}>
                Erneut schätzen
              </Button>
            )}
            {stand.teil && onNeuSchaetzen && (
              <Button variant="secondary" onClick={onNeuSchaetzen} loading={schaetzt}>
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
