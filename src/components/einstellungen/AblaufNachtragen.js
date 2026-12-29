import { useCallback, useRef, useState } from 'react';
import { AblaufSheet } from '../AblaufPruefen';
import Button from '../Button';
import { BackfillStand } from '../UebersetzungBackfill';
import useBildschirmWach from '../../hooks/useBildschirmWach';
import useSeitenweiserBackfill, { BACKFILL_STATUS } from '../../hooks/useSeitenweiserBackfill';
import { formatiereZahl } from '../../i18n/format';
import { ladeAblaufVorschau, trageAblaufprofileNach } from '../../utils/ablaufprofil/callables';
import { getCallableErrorDetails } from '../../utils/callableErrors';
import './AblaufNachtragen.css';

// Was der Lauf mit einem Rezept macht und warum er eines auslässt: FALL und RUHT in functions/shared/ablaufStand.js
const FAELLE = [
  ['neuSchaetzen', 'neu schätzen (nur geschätzt, nach einer älteren Anweisung)'],
  ['schaetzen', 'schätzen (noch kein Ablauf, der zum Rezept passt)'],
  ['ergaenzen', 'ergänzen (bestätigt oder mit gemerkten Minuten, beides bleibt)'],
  ['benennen', 'nur benennen (es fehlen Namen für die Mise en Place)'],
];
const RUHT = [
  ['aktuell', 'auf dem aktuellen Stand'],
  ['bleibt', 'mit dem bisherigen Ablauf (die Antwort der KI bestand die Prüfung nicht)'],
  ['fehlversuch', 'ohne Ablauf (die Antwort der KI bestand die Prüfung nicht)'],
  ['regeln', 'bestätigt, aber nach der heutigen Prüfung ungültig'],
  ['keineSchritte', 'ohne Zubereitungsschritte'],
  ['importLaeuft', 'noch im Import'],
];

const TEXT_NUR_ADMINS = 'Ablaufprofile nachtragen dürfen nur Admins.';
const TEXT_NICHT_GEZAEHLT = 'Das Zählen hat nicht geklappt. Versuch es gleich noch einmal.';

const gibtEtwasZuTun = ({ faelle }) => Object.values(faelle).some((anzahl) => anzahl > 0);

/** Auf zehn Cent aufgerundet: Wie viel die KI je Rezept schreibt, schwankt */
function aufwandText({ dollar, minuten }) {
  const betrag = dollar < 0.1 ? 'unter 0,10' : `rund ${formatiereZahl(Math.ceil(dollar * 10) / 10, 'de', { minimumFractionDigits: 2 })}`;
  return `Kostet ${betrag} $ und dauert etwa ${minuten === 1 ? 'eine Minute' : `${minuten} Minuten`}.`;
}

function Gruppen({ gruppen, anzahl }) {
  return gruppen.filter(([schluessel]) => anzahl[schluessel] > 0).map(([schluessel, text]) => (
    <li key={schluessel}>
      <strong>{anzahl[schluessel]}</strong>
      <span>{text}</span>
    </li>
  ));
}

function Vorschau({ vorschau }) {
  return (
    <div className="ablauf-nachtragen-vorschau" role="status">
      <ul className="ablauf-nachtragen-gruppen" aria-label="Rezepte je Gruppe">
        <Gruppen gruppen={FAELLE} anzahl={vorschau.faelle} />
        <Gruppen gruppen={RUHT} anzahl={vorschau.ruht} />
      </ul>
      {gibtEtwasZuTun(vorschau) ? (
        <p className="section-description">
          <strong className="ablauf-nachtragen-aufwand">{aufwandText(vorschau)}</strong>{' '}
          Lass diese Seite so lange offen. Gespeicherte Menüpläne mit neu geschätzten oder ergänzten Rezepten musst du danach neu berechnen.
        </p>
      ) : (
        <p className="section-description">Ein Lauf hätte nichts zu tun.</p>
      )}
    </div>
  );
}

function neuText(neueAbschnitte) {
  if (neueAbschnitte === 0) return 'besteht die Prüfung nicht'; // Gruppe regeln
  return neueAbschnitte === 1 ? '1 neuer Abschnitt' : `${neueAbschnitte} neue Abschnitte`;
}

/** Abläufe, die nur ergänzt wurden, weil jemand sie bestätigt oder Minuten gemerkt hat: Die neuen Abschnitte sind geschätzt */
function Ansehen({ eintraege, rezepte, onOeffne }) {
  return (
    <>
      <h4 className="ablauf-nachtragen-titel">Bestätigte Abläufe mit neuen Abschnitten</h4>
      <p className="section-description">
        Hier hat die KI nur ergänzt. Tippe auf ein Rezept, prüfe die neuen Minuten und bestätige den Ablauf wieder.
      </p>
      <ul className="ablauf-nachtragen-liste">
        {eintraege.map(({ id, titel, neueAbschnitte }) => {
          const rezept = rezepte.find((eines) => eines.id === id);
          return (
            <li key={id}>
              <button type="button" className="ablauf-nachtragen-rezept" onClick={() => onOeffne(rezept)} disabled={!rezept}>
                <span>{titel}</span>
                <span className="ablauf-nachtragen-neu">{neuText(neueAbschnitte)}</span>
              </button>
            </li>
          );
        })}
      </ul>
    </>
  );
}

/**
 * Einstellungen › KI: alle Ablaufprofile auf den aktuellen Stand der Anweisung bringen (Abendplaner Paket I, Tracker
 * docs/vorhaben/abendplaner.md, Regeln des Eigentümers vom 29.12.2026; nur Admins). Der Knopf zählt erst und zeigt Anzahl je Gruppe und
 * Kosten, dann startet ein zweiter Tipp den Lauf. Danach zählt er noch einmal und nennt die bestätigten Abläufe mit neuen Abschnitten.
 *
 * @param {object} props
 * @param {Array<object>} props.rezepte
 */
export default function AblaufNachtragen({ rezepte }) {
  // Stand der Anweisung aus der letzten Vorschau: Nur zu ihm startet die Function einen Lauf
  const standRef = useRef(null);
  const aufruf = useCallback(({ cursor }) => trageAblaufprofileNach({ cursor, stand: standRef.current }), []);
  const lauf = useSeitenweiserBackfill(aufruf, { textNurAdmins: TEXT_NUR_ADMINS });
  const laeuft = lauf.status === BACKFILL_STATUS.LAEUFT;
  const [vorschau, setVorschau] = useState(null);
  const [zaehlt, setZaehlt] = useState(false);
  const [fehler, setFehler] = useState(null);
  const [rezept, setRezept] = useState(null); // in „Ablauf prüfen“ offen
  // Ein Lauf dauert eine Viertelstunde: Schaltet sich das Gerät ab oder lädt eine neue Version der App, bricht er ab
  useBildschirmWach(laeuft);

  const zaehle = async () => {
    setZaehlt(true);
    setFehler(null);
    try {
      const neu = await ladeAblaufVorschau();
      // Kurz nach einem Deploy kann noch die Function von vorher antworten: Sie kennt keine Vorschau und hat dann nichts gezählt
      if (!neu?.faelle) throw new Error(TEXT_NICHT_GEZAEHLT);
      standRef.current = neu.stand;
      setVorschau(neu);
    } catch (error) {
      const { message } = getCallableErrorDetails(error);
      setFehler(message || TEXT_NICHT_GEZAEHLT);
    } finally {
      setZaehlt(false);
    }
  };

  const laufe = async (los) => {
    setVorschau(null);
    if (await los() === BACKFILL_STATUS.FERTIG) await zaehle();
  };

  const vergissBestaetigten = () => setVorschau((bisher) => bisher && { ...bisher, ansehen: bisher.ansehen.filter(({ id }) => id !== rezept.id) });

  let knoepfe;
  if (laeuft) {
    knoepfe = <Button onClick={lauf.anhalten} disabled={lauf.haltAngefragt}>Anhalten</Button>;
  } else if (vorschau && gibtEtwasZuTun(vorschau)) {
    knoepfe = (
      <>
        <Button onClick={() => setVorschau(null)}>Abbrechen</Button>
        <Button onClick={() => laufe(lauf.starten)}>Jetzt starten</Button>
      </>
    );
  } else {
    knoepfe = (
      <>
        {lauf.kannFortsetzen && <Button onClick={() => laufe(lauf.fortsetzen)}>Fortsetzen</Button>}
        <Button onClick={zaehle} loading={zaehlt}>{zaehlt ? 'Zählt …' : 'Ablaufprofile nachtragen'}</Button>
      </>
    );
  }

  return (
    <div className="settings-section">
      <h3>Ablaufprofile nachtragen</h3>
      <p className="section-description">
        Für den Abendplaner zerlegt die KI jedes Rezept in Abschnitte mit Minuten, Händen und Gerät (Ablaufprofil). Jeder Ablauf merkt sich,
        nach welchem Stand der Anweisung er entstanden ist. Hier bringst du alle auf den aktuellen: Was nur geschätzt ist, wird neu
        geschätzt; besteht die Antwort die Prüfung nicht, bleibt der bisherige Ablauf. Was bestätigt ist oder gemerkte Minuten hat, wird
        nur ergänzt, Minuten und Bestätigung bleiben. Je Rezept und Stand gibt es höchstens einen Versuch, außer die KI war nicht
        erreichbar. Vor dem Start siehst du Anzahl und Kosten.
      </p>
      <BackfillStand lauf={lauf} einheit="Rezepte" neuText="erledigt" />
      {fehler && <p className="section-description" role="alert">{fehler}</p>}
      {vorschau && <Vorschau vorschau={vorschau} />}
      {vorschau?.ansehen.length > 0 && <Ansehen eintraege={vorschau.ansehen} rezepte={rezepte} onOeffne={setRezept} />}
      <div className="settings-actions">{knoepfe}</div>
      {rezept && (
        <AblaufSheet recipe={rezept} istAdmin titel={rezept.title} onClose={() => setRezept(null)} onBestaetigt={vergissBestaetigten} />
      )}
    </div>
  );
}
