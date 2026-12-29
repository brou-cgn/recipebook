import { useId, useMemo, useState } from 'react';
import Button from './Button';
import { nummerImRezept } from '../utils/ablaufprofil/anzeige';
import { abnahmeText, einblickStand } from '../utils/ablaufprofil/einblick';
import { formatiereDatum } from '../i18n/format';
import './AblaufEinblick.css';

/**
 * Diagnose in „Ablauf prüfen“, nur für Admins (Abendplaner Paket 6, Tracker docs/vorhaben/abendplaner.md):
 * welcher Teil gilt, woran die letzte Schätzung gescheitert ist (Fehlercode und was fehlte), „Erneut
 * schätzen“ trotz Fehlversuch (generateAblaufprofile mit fehlversucheWiederholen, die Function prüft
 * die Rolle), „Neu schätzen“ für eine gültige, aber falsche Schätzung (neuSchaetzen; verwirft auch die
 * Bestätigung, sobald die neue Antwort die Prüfung besteht) und „Für Abnahme kopieren“: Rezept, Schätzung,
 * Bestätigung und Fehlversuch als eine Zeile JSON für die gegengelesenen Profile (PR 4). Dazu zum Gegenlesen die Wartestufe je
 * Abschnitt und was die Prüfung auf fehlende Handarbeit meldet (Paket A), und „Ablauf ergänzen“: Es trägt fehlende Arbeit, Betreuung,
 * Schneiden und Wartestufen nach, Minuten und Bestätigung bleiben (ergaenzeAblaufStufen). Deutsch wie der übrige Admin-Bereich.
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
  feld: 'Eine Angabe fehlt oder hat einen unbekannten Wert',
  ergebnis: 'Ein brauchbarer Name für das, was danach bereitsteht, fehlt',
};

// Worauf die KI geantwortet hat (`art` am Fehlversuch); ältere ohne Angabe waren Schätzungen
const VERWORFEN_TEXT = { ergaenzen: 'Letzte Ergänzung verworfen', benennen: 'Namen der Teilerzeugnisse verworfen' };

const GRUPPE_TEXT = {
  gefluegel: 'Geflügel', hackfleisch: 'Hackfleisch', fisch: 'Fisch', sahne: 'Sahne', ei: 'rohes Ei', fleisch: 'Fleisch', raeucherfisch: 'geräucherter Fisch',
};

const STUFE_TEXT = { sofort: 'sofort', kurz: 'kurz', bereit: 'bereit', kuehl: 'kühl', vortag: 'Vortag', haltbar: 'haltbar' };

// Warum „Ablauf ergänzen“ nichts geschrieben hat (GRUND in functions/handlers/ablaufprofil.js oder Code des Callables)
const ERGAENZEN_GRUND_TEXT = {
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
  zeichen: () => 'unlesbare Zeichen',
};

const KOPIER_TEXT = { kopiert: 'Kopiert', fehler: 'Kopieren nicht möglich' };

const ZEITPUNKT = { day: 'numeric', month: 'numeric', year: 'numeric', hour: '2-digit', minute: '2-digit' };

function fehlerText(code) {
  return FEHLER_TEXT[code] || `Ungültiger Wert im Feld „${code}“`;
}

// Beim Ergänzen meldet die Prüfung statt einer id auch „arbeit 2“: der zweite neue Abschnitt in der Antwort
const woText = (wo) => (String(wo).startsWith('arbeit ') ? `Neuer Abschnitt ${String(wo).slice('arbeit '.length)}` : `Abschnitt ${wo}`);

function detailText(fehlversuch, schrittNummer) {
  const detail = Array.isArray(fehlversuch?.detail) ? fehlversuch.detail : [];
  if (detail.length === 0) return '';
  if (fehlversuch.fehler === 'gruppe_fehlt') return `Fehlt: ${detail.map((gruppe) => GRUPPE_TEXT[gruppe] || gruppe).join(', ')}`;
  if (fehlversuch.fehler === 'geraet_fehlt') return `Fehlt: ${detail.map((geraet) => GERAET_TEXT[geraet] || geraet).join(', ')}`;
  if (fehlversuch.fehler === 'schritt_fehlt') return `Schritte ohne Abschnitt: ${detail.map((nr) => schrittNummer(nr)).join(', ')}`;
  if (fehlversuch.fehler === 'rezept_fehlt') return `Ohne Abschnitt: ${detail.join(', ')}`;
  if (fehlversuch.fehler === 'zeit_fehlt') {
    const [schritt, mindestens, abgedeckt] = detail;
    return `Schritt ${schrittNummer(schritt)}: mindestens ${mindestens} Min. nötig, die Abschnitte haben ${abgedeckt} Min.`;
  }
  const [wo, sprache, grund, laenge] = detail;
  if (fehlversuch.fehler === 'feld') return `${woText(wo)}: ${detail[1]}`;
  if (fehlversuch.fehler === 'kurz' && KURZ_GRUND_TEXT[grund]) {
    return `${woText(wo)}, ${SPRACHE_TEXT[sprache] || sprache}: ${KURZ_GRUND_TEXT[grund](laenge)}`;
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

const stufeText = ({ stufe, heissWeiter, schneiden, empfindlich = [], neu, geteiltAus }) => [
  STUFE_TEXT[stufe] || 'ohne Stufe',
  heissWeiter && 'heiß weiter',
  schneiden && 'Schneiden',
  ...empfindlich.map((gruppe) => GRUPPE_TEXT[gruppe] || gruppe),
  neu && (geteiltAus ? `neu, aus ${geteiltAus} herausgelöst` : 'neu'),
].filter(Boolean).join(' · ');

const meldungText = ({ schritt, woerter = [], zutat }, schrittNummer) => (schritt ? `Schritt ${schrittNummer(schritt)} (${woerter.join(', ')})` : `Zutat „${zutat}“`);

/** Was die Prüfung auf fehlende Handarbeit zum geltenden Teil sagt; ohne `arbeitFehlt` hat ihn noch niemand geprüft. */
function handarbeitText({ arbeitFehlt }, schrittNummer) {
  if (!Array.isArray(arbeitFehlt)) return 'noch nicht geprüft';
  return arbeitFehlt.length > 0 ? `ohne Abschnitt: ${arbeitFehlt.map((meldung) => meldungText(meldung, schrittNummer)).join(', ')}` : 'vollständig';
}

function AblaufEinblick({ rezept, dokument, inputHash, onErneutSchaetzen, onNeuSchaetzen, onErgaenzen, ergaenzenFehler = null, aktion = null }) {
  const stand = useMemo(() => einblickStand(dokument, inputHash), [dokument, inputHash]);
  // Offen, wenn der aktuelle Stand verworfen wurde: Dann ist der Grund das Erste, was zählt.
  const [offen, setOffen] = useState(stand.fehlversuchAktuell);
  const [kopierStatus, setKopierStatus] = useState(null);
  const panelId = `ablauf-einblick-${useId().replace(/:/g, '')}`;
  const { ki, autor, fehlversuch } = dokument || {};
  const gilt = stand.teil ? dokument[stand.teil] : null;
  const abschnitte = gilt?.abschnitte ?? [];
  const handgriffe = gilt?.handgriffe ?? [];
  // Nummern wie in der Rezeptansicht. Ein Fehlversuch zu einem älteren Stand des Rezepts behält die durchlaufende Zählung:
  // Seine Schritte sind nicht mehr die, die dort stehen.
  const schrittNummer = useMemo(() => nummerImRezept(rezept), [rezept]);
  const fehlversuchDetail = detailText(fehlversuch, stand.fehlversuchAktuell ? schrittNummer : String);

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
            {gilt && (
              <>
                <div className="ablauf-einblick-wert">
                  <dt>Stand der Anweisung</dt>
                  <dd>{gilt.anweisungStand ?? 'nicht vermerkt'}</dd>
                </div>
                <div className="ablauf-einblick-wert">
                  <dt>Handarbeit</dt>
                  <dd>{handarbeitText(gilt, schrittNummer)}</dd>
                </div>
              </>
            )}
            {handgriffe.length > 0 && (
              <div className="ablauf-einblick-wert">
                <dt>Nur Handgriff</dt>
                <dd>{handgriffe.map((meldung) => meldungText(meldung, schrittNummer)).join(', ')}</dd>
              </div>
            )}
          </dl>

          {fehlversuch && (
            <div className="ablauf-einblick-fehlversuch">
              <p className="ablauf-einblick-titel">
                {VERWORFEN_TEXT[fehlversuch.art] || 'Letzte Schätzung verworfen'}{stand.fehlversuchAktuell ? '' : ' (älterer Stand des Rezepts)'}
              </p>
              <p className="ablauf-einblick-zeile">
                {fehlerText(fehlversuch.fehler)} <code>{fehlversuch.fehler}</code>
              </p>
              {fehlversuchDetail && <p className="ablauf-einblick-zeile">{fehlversuchDetail}</p>}
              {stand.teil && <p className="ablauf-einblick-zeile">Der Ablauf gilt trotzdem.</p>}
              <p className="ablauf-einblick-nebensache">{herkunft(fehlversuch)}</p>
            </div>
          )}

          {abschnitte.some(({ stufe }) => stufe) && (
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

          {ergaenzenFehler && (
            <div className="ablauf-einblick-fehlversuch" role="alert">
              <p className="ablauf-einblick-titel">Ablauf nicht ergänzt</p>
              <p className="ablauf-einblick-zeile">{ERGAENZEN_GRUND_TEXT[ergaenzenFehler.grund] || 'Das hat nicht geklappt. Versuche es später noch einmal.'}</p>
              {ergaenzenFehler.fehler && (
                <p className="ablauf-einblick-zeile">
                  {[fehlerText(ergaenzenFehler.fehler), detailText(ergaenzenFehler, schrittNummer)].filter(Boolean).join('. ')}
                </p>
              )}
            </div>
          )}

          <div className="ablauf-einblick-aktionen">
            {stand.teil && onErgaenzen && (
              <Button variant="secondary" onClick={onErgaenzen} loading={aktion === 'ergaenzen'} disabled={aktion !== null}>
                Ablauf ergänzen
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
            {stand.teil
              ? '„Ablauf ergänzen“ trägt nach, was an Handarbeit, Betreuung, Schneiden und Wartestufen fehlt. Minuten, vorhandene Stufen und Bestätigung ' +
                'bleiben; wird ein Abschnitt geteilt, verteilen sich seine Minuten. ' +
                `„Neu schätzen“ ersetzt die Schätzung${stand.teil === 'autor' ? ' und verwirft die Bestätigung' : ''}, sobald die neue Antwort die Prüfung besteht. ` +
                'Beides zählt zum Tageslimit. '
              : '„Erneut schätzen“ zählt zum Tageslimit. '}
            Die Kopie enthält Rezept, Schätzung, Bestätigung und den letzten Fehlversuch als eine Zeile JSON.
          </p>
        </div>
      )}
    </section>
  );
}

export default AblaufEinblick;
