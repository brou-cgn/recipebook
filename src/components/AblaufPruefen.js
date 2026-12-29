import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import AblaufEinblick from './AblaufEinblick';
import Button from './Button';
import UntenSheet from './UntenSheet';
import { ROLES, canDirectlyEditRecipe, canEditRecipes } from '../utils/userManagement';
import { ablaufHashEingabe, ablaufInputHash, geltenderTeil, hatFehlversuch, nummerierteSchritte } from '../utils/ablaufprofil/hash';
import { SCHEMA_VERSION, istUnsicher } from '../utils/ablaufprofil/schema';
import {
  artText,
  bestaetigenFehler,
  geraetText,
  kurzText,
  minutenAusEingabe,
  rezepteText,
  schaetzenFehlertext,
  nummerImRezept,
  schritteText,
  titelVerlinkterRezepte,
  vorschlaegeAusAltemAutor,
} from '../utils/ablaufprofil/anzeige';
import { bestaetigeAblaufprofil, ergaenzeAblaufStufen, schaetzeAblaufprofile } from '../utils/ablaufprofil/callables';
import { ladeAblaufprofil } from '../utils/ablaufprofil/laden';
import { getCallableErrorDetails } from '../utils/callableErrors';
import { formatiereDatum } from '../i18n/format';
import { useSprache, useTexte } from '../contexts/SpracheContext';
import ablaufTexte from '../i18n/texte/ablauf';
import './AblaufPruefen.css';

/**
 * „Ablauf prüfen“ in der Rezeptansicht (Abendplaner Paket 6 PR 3, Tracker docs/vorhaben/abendplaner.md):
 * ein Chip unter „Wein dazu“, nur für den Autor des Rezepts ab Rolle edit und für Admins, nie auf
 * Freigabe-Seiten. Antippen öffnet ein Sheet, das erst dann ablaufprofile/{id} liest.
 *
 * Im Sheet sieht der Autor die Abschnitte des geltenden Teils (Bestätigung vor Schätzung, solange sie
 * zum Rezept passt), ändert Minuten und bestätigt (Callable bestaetigeAblaufprofil, nur Minuten).
 * Fehlt ein passender Teil, schätzt „Ablauf schätzen“ (generateAblaufprofile) auf ausdrücklichen
 * Wunsch; das Öffnen allein löst nie einen KI-Aufruf aus. Wurde ein früher bestätigter Ablauf durch
 * eine Rezeptänderung ungültig, stehen die alten Minuten gleichnamiger Abschnitte als Vorschlag daneben.
 * Admins sehen darunter die Diagnose (AblaufEinblick): Grund eines Fehlversuchs, „Erneut schätzen“,
 * „Für Abnahme kopieren“, dazu die Wartestufen und „Ablauf ergänzen“ (ergaenzeAblaufStufen). Abschnitte, die dabei dazukommen,
 * heißen „Neu, geschätzt“, auch in einem bestätigten Ablauf, bis wieder jemand bestätigt.
 *
 * Ist der Ablauf berechnet (es gibt einen Teil, der zum aktuellen Rezept passt, siehe geltenderTeil),
 * sehen den Chip nur noch Admins. Dafür liest die Rezeptansicht für den Autor ohne Admin-Rolle
 * ablaufprofile/{id} einmal beim Anzeigen (und neu, wenn sich der Rezeptinhalt ändert); bis die Antwort
 * da ist, bleibt der Chip verborgen, schlägt das Lesen fehl, erscheint er wie bisher. Admins sehen ihn
 * immer, ohne dass beim Anzeigen etwas gelesen wird. Schätzt der Autor im Sheet, bleibt der Chip bis zum
 * nächsten Öffnen des Rezepts, damit er den frischen Ablauf gleich prüfen und bestätigen kann. Nach einer
 * Rezeptänderung passt kein Teil mehr, dann sieht der Autor den Chip wieder (neu schätzen, alte Minuten
 * als Vorschlag).
 */

const ZUSTAND = { LAEDT: 'laedt', FEHLER: 'fehler', BEREIT: 'bereit' };

function AblaufSymbol() {
  // Zeitachse mit drei Abschnitten
  return (
    <svg className="ablauf-pruefen-symbol" width="20" height="20" viewBox="0 0 24 24" aria-hidden="true" focusable="false">
      <path d="M4 7h7M8 12h9M13 17h7" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" />
    </svg>
  );
}

function Abschnitt({ abschnitt, eingabe, vorschlag, onEingabe, darfAendern, verlinkt, schrittNummer }) {
  const t = useTexte(ablaufTexte);
  const { sprache, inhalteUebersetzen } = useSprache();
  const name = kurzText(abschnitt, sprache, inhalteUebersetzen);
  const ungueltig = minutenAusEingabe(eingabe) === null;
  const fehlerId = `ablauf-pruefen-fehler-${abschnitt.id}`;
  const details = [schritteText(abschnitt, t, schrittNummer), artText(abschnitt, t), geraetText(abschnitt, t), rezepteText(abschnitt, verlinkt, t)]
    .filter(Boolean)
    .join(' · ');

  return (
    <li className="ablauf-pruefen-abschnitt">
      <div className="ablauf-pruefen-abschnitt-text">
        <p className="ablauf-pruefen-kurz">{name}</p>
        <p className="ablauf-pruefen-details">{details}</p>
        {abschnitt.quelle === 'rezept' && <span className="ablauf-pruefen-marke">{t('imRezept')}</span>}
        {abschnitt.neu === true && <span className="ablauf-pruefen-marke">{t('neuGeschaetzt')}</span>}
        {vorschlag !== undefined && (
          <p className="ablauf-pruefen-vorschlag">
            {t('vorherBestaetigt', { minuten: vorschlag })}
            {darfAendern && (
              <Button
                variant="ghost"
                className="ablauf-pruefen-uebernehmen"
                aria-label={t('uebernehmenFuer', { abschnitt: name })}
                onClick={() => onEingabe(String(vorschlag))}
              >
                {t('uebernehmen')}
              </Button>
            )}
          </p>
        )}
        {ungueltig && <p className="ablauf-pruefen-feldfehler" id={fehlerId}>{t('minutenUngueltig')}</p>}
      </div>
      <div className="ablauf-pruefen-minuten">
        <input
          type="text"
          inputMode="numeric"
          pattern="[0-9]*"
          maxLength={4}
          value={eingabe}
          disabled={!darfAendern}
          onChange={(event) => onEingabe(event.target.value.replace(/\D/g, ''))}
          aria-label={t('minutenFuer', { abschnitt: name })}
          aria-invalid={ungueltig || undefined}
          aria-describedby={ungueltig ? fehlerId : undefined}
        />
        <span className="ablauf-pruefen-einheit" aria-hidden="true">{t('minutenKurz')}</span>
      </div>
    </li>
  );
}

/**
 * Das Sheet, auch aus der Liste nach „Ablaufprofile nachtragen“ (einstellungen/AblaufNachtragen.js).
 *
 * @param {object} props
 * @param {object} props.recipe
 * @param {function(): void} props.onClose
 * @param {boolean} props.istAdmin
 * @param {string} [props.titel] - Überschrift, wo nicht schon dasteht, um welches Rezept es geht
 * @param {function(): void} [props.onBestaetigt] - nach „Ablauf bestätigen“
 */
export function AblaufSheet({ recipe, onClose, istAdmin, titel, onBestaetigt }) {
  const t = useTexte(ablaufTexte);
  const { sprache } = useSprache();
  const [zustand, setZustand] = useState(ZUSTAND.LAEDT);
  const [daten, setDaten] = useState(null); // { dokument, inputHash }
  const [eingaben, setEingaben] = useState({ profil: null, werte: {} });
  const [aktion, setAktion] = useState(null); // 'schaetzen' | 'ergaenzen' | 'speichern' | null
  const [fehler, setFehler] = useState(null); // { text, neuLaden }
  const [gespeichert, setGespeichert] = useState(false);
  const [ergaenzenFehler, setErgaenzenFehler] = useState(null); // { grund, fehler, detail }, nur für Admins
  const aktivRef = useRef(true);
  const rezeptRef = useRef(recipe);
  rezeptRef.current = recipe;
  const rezeptId = recipe.id;
  // Neu laden, wenn sich ändert, was in den inputHash eingeht (nicht bei jeder neuen Objektkopie des Rezepts)
  const hashEingabe = useMemo(() => JSON.stringify(ablaufHashEingabe(recipe)), [recipe]);
  const schrittNummer = useMemo(() => nummerImRezept(recipe), [recipe]);

  useEffect(() => {
    aktivRef.current = true;
    return () => { aktivRef.current = false; };
  }, []);

  const laden = useCallback(async () => {
    setZustand(ZUSTAND.LAEDT);
    setFehler(null);
    setErgaenzenFehler(null);
    setGespeichert(false);
    try {
      const [dokument, inputHash] = await Promise.all([
        ladeAblaufprofil(rezeptId),
        ablaufInputHash(rezeptRef.current),
      ]);
      if (!aktivRef.current) return;
      setDaten({ dokument, inputHash });
      setZustand(ZUSTAND.BEREIT);
    } catch (error) {
      console.error('Ablauf prüfen: Laden fehlgeschlagen', error);
      if (aktivRef.current) setZustand(ZUSTAND.FEHLER);
    }
  }, [rezeptId]);

  useEffect(() => {
    laden();
  }, [laden, hashEingabe]);

  const dokument = daten?.dokument || null;
  const teil = daten ? geltenderTeil(dokument, daten.inputHash) : null;
  const profil = teil ? dokument[teil] : null;
  const abschnitte = useMemo(() => profil?.abschnitte || [], [profil]);
  const vorschlaege = useMemo(
    () => (teil === 'ki' ? vorschlaegeAusAltemAutor(abschnitte, dokument?.autor) : {}),
    [teil, abschnitte, dokument],
  );

  // Eingaben gehören zum angezeigten Profil: Wird es neu geladen, geschätzt oder bestätigt, gelten
  // wieder seine Minuten (ohne Effekt, damit die Felder nie kurz leer sind).
  const eigeneEingaben = eingaben.profil === profil ? eingaben.werte : {};
  const eingabeFuer = (abschnitt) => eigeneEingaben[abschnitt.id] ?? String(abschnitt.minuten);
  const setzeEingabe = (id, wert) => setEingaben((alt) => ({
    profil,
    werte: { ...(alt.profil === profil ? alt.werte : {}), [id]: wert },
  }));

  const minuten = Object.fromEntries(abschnitte.map((abschnitt) => [abschnitt.id, minutenAusEingabe(eingabeFuer(abschnitt))]));
  const alleGueltig = abschnitte.length > 0 && Object.values(minuten).every((wert) => wert !== null);
  const unsicher = istUnsicher(
    abschnitte.map((abschnitt) => ({ ...abschnitt, minuten: minuten[abschnitt.id] ?? abschnitt.minuten })),
    recipe.kochdauer,
  );

  // modus nur aus der Diagnose (Admins): 'wiederholen' schätzt einen verworfenen Inhalt erneut, 'neu' ersetzt
  // eine geltende Schätzung samt Bestätigung (die Function setzt autor auf null, wenn die Antwort besteht)
  const schaetzen = async (modus = null) => {
    setAktion('schaetzen');
    setFehler(null);
    setErgaenzenFehler(null);
    try {
      const antwort = await (modus
        ? schaetzeAblaufprofile([rezeptId], modus === 'neu' ? { neuSchaetzen: true } : { fehlversucheWiederholen: true })
        : schaetzeAblaufprofile([rezeptId]));
      if (!aktivRef.current) return;
      const neu = antwort?.profile?.[rezeptId];
      if (neu) {
        const { teil: neuerTeil, ...inhalt } = neu;
        setDaten((alt) => ({
          ...alt,
          dokument: {
            ...(alt?.dokument || {}),
            [neuerTeil]: inhalt,
            ...(neuerTeil === 'ki' ? { fehlversuch: null } : {}),
            ...(modus === 'neu' ? { autor: null } : {}),
          },
        }));
        return;
      }
      const grund = antwort?.fehlerGruende?.[rezeptId];
      if (grund === 'kiUngueltig' || grund === 'fehlversuch') {
        // Admins sehen in der Diagnose, woran es lag; das steht nur im gespeicherten Fehlversuch.
        if (istAdmin) {
          laden();
          return;
        }
        // Verworfen: Für diesen Inhalt schätzt die Function nicht erneut, das zeigt der Hinweis.
        setDaten((alt) => ({
          ...alt,
          dokument: { ...(alt?.dokument || {}), fehlversuch: { inputHash: alt?.inputHash, schemaVersion: SCHEMA_VERSION } },
        }));
        return;
      }
      setFehler({ text: schaetzenFehlertext(grund, t), neuLaden: false });
    } catch (error) {
      if (aktivRef.current) setFehler({ text: schaetzenFehlertext(error, t), neuLaden: false });
    } finally {
      if (aktivRef.current) setAktion(null);
    }
  };

  const ergaenzen = async () => {
    setAktion('ergaenzen');
    setErgaenzenFehler(null);
    setGespeichert(false);
    try {
      const antwort = await ergaenzeAblaufStufen([rezeptId]);
      if (!aktivRef.current) return;
      const neu = antwort?.profile?.[rezeptId];
      if (neu) {
        const { teil: ergaenzterTeil, ...inhalt } = neu;
        setDaten((alt) => ({ ...alt, dokument: { ...(alt?.dokument || {}), [ergaenzterTeil]: inhalt, fehlversuch: null } }));
        return;
      }
      setErgaenzenFehler({ grund: antwort?.fehlerGruende?.[rezeptId], ...antwort?.verworfen?.[rezeptId] });
    } catch (error) {
      console.error('Ablauf prüfen: nicht ergänzt', error);
      if (aktivRef.current) setErgaenzenFehler({ grund: getCallableErrorDetails(error).code });
    } finally {
      if (aktivRef.current) setAktion(null);
    }
  };

  const bestaetigen = async () => {
    if (!alleGueltig || !daten) return;
    setAktion('speichern');
    setFehler(null);
    setGespeichert(false);
    try {
      const antwort = await bestaetigeAblaufprofil({ recipeId: rezeptId, inputHash: daten.inputHash, minuten });
      if (!aktivRef.current) return;
      if (!antwort?.profil) throw new Error('Keine Antwort');
      const autor = { ...antwort.profil };
      delete autor.teil;
      setDaten((alt) => ({ ...alt, dokument: { ...(alt?.dokument || {}), autor } }));
      setGespeichert(true);
      onBestaetigt?.();
    } catch (error) {
      if (aktivRef.current) setFehler(bestaetigenFehler(error, t));
    } finally {
      if (aktivRef.current) setAktion(null);
    }
  };

  const diagnose = istAdmin && daten && (
    <AblaufEinblick
      rezept={recipe}
      dokument={dokument}
      inputHash={daten.inputHash}
      onErneutSchaetzen={() => schaetzen('wiederholen')}
      onNeuSchaetzen={() => schaetzen('neu')}
      onErgaenzen={ergaenzen}
      ergaenzenFehler={ergaenzenFehler}
      aktion={aktion}
    />
  );

  const fehlerZeile = fehler && (
    <div className="ablauf-pruefen-meldung ablauf-pruefen-meldung--fehler">
      <p role="alert">{fehler.text}</p>
      {fehler.neuLaden && <Button variant="secondary" onClick={laden}>{t('neuLaden')}</Button>}
    </div>
  );

  let inhalt;
  let fuss = null;
  if (zustand === ZUSTAND.LAEDT) {
    inhalt = <p className="ablauf-pruefen-text" role="status">{t('laedt')}</p>;
  } else if (zustand === ZUSTAND.FEHLER) {
    inhalt = (
      <div className="ablauf-pruefen-meldung ablauf-pruefen-meldung--fehler">
        <p role="alert">{t('ladeFehler')}</p>
        <Button variant="secondary" onClick={laden}>{t('erneutVersuchen')}</Button>
      </div>
    );
  } else if (!profil) {
    const verworfen = hatFehlversuch(dokument, daten.inputHash);
    inhalt = (
      <>
        <p className="ablauf-pruefen-text">{t('erklaerung')}</p>
        <p className="ablauf-pruefen-text">{t('keinAblauf')}</p>
        {verworfen && <p className="ablauf-pruefen-text ablauf-pruefen-hinweis">{t('fehlversuch')}</p>}
        {fehlerZeile}
        {diagnose}
      </>
    );
    if (!verworfen) {
      fuss = (
        <div className="ablauf-pruefen-knoepfe">
          {aktion === 'schaetzen' && <p className="ablauf-pruefen-text" role="status">{t('wirdGeschaetzt')}</p>}
          <Button variant="primary" onClick={() => schaetzen()} loading={aktion === 'schaetzen'}>
            {t('schaetzen')}
          </Button>
        </div>
      );
    }
  } else {
    const hatVorschlaege = Object.keys(vorschlaege).length > 0;
    const verlinkt = titelVerlinkterRezepte(recipe.ingredients);
    inhalt = (
      <>
        <p className="ablauf-pruefen-text">{t('erklaerung')}</p>
        <p className="ablauf-pruefen-stand">
          {teil === 'autor'
            ? t('bestaetigtAm', { datum: formatiereDatum(profil.bestaetigtAm, sprache) })
            : t('geschaetzt')}
          {' · '}
          {t('fuerPortionen', { anzahl: profil.portionenBasis })}
        </p>
        {unsicher && <p className="ablauf-pruefen-text ablauf-pruefen-hinweis">{t('unsicher')}</p>}
        {hatVorschlaege && <p className="ablauf-pruefen-text ablauf-pruefen-hinweis">{t('vorherHinweis')}</p>}
        {abschnitte.some(({ neu }) => neu === true) && <p className="ablauf-pruefen-text ablauf-pruefen-hinweis">{t('neuHinweis')}</p>}
        {Object.keys(verlinkt).length > 0 && <p className="ablauf-pruefen-text ablauf-pruefen-hinweis">{t('verlinktHinweis')}</p>}
        <ul className="ablauf-pruefen-liste" aria-label={t('abschnitte')}>
          {abschnitte.map((abschnitt) => (
            <Abschnitt
              key={abschnitt.id}
              abschnitt={abschnitt}
              eingabe={eingabeFuer(abschnitt)}
              vorschlag={vorschlaege[abschnitt.id]}
              darfAendern={aktion === null}
              verlinkt={verlinkt}
              schrittNummer={schrittNummer}
              onEingabe={(wert) => {
                setGespeichert(false);
                setzeEingabe(abschnitt.id, wert);
              }}
            />
          ))}
        </ul>
        {diagnose}
      </>
    );
    fuss = (
      <div className="ablauf-pruefen-knoepfe">
        {fehlerZeile}
        {gespeichert && <p className="ablauf-pruefen-text ablauf-pruefen-erfolg" role="status">{t('gespeichert')}</p>}
        <Button variant="primary" onClick={bestaetigen} loading={aktion === 'speichern'} disabled={!alleGueltig || aktion !== null}>
          {aktion === 'speichern' ? t('wirdGespeichert') : t('bestaetigen')}
        </Button>
      </div>
    );
  }

  return (
    <UntenSheet titel={titel ?? t('ablaufPruefen')} onClose={onClose} fuss={fuss} className="ablauf-pruefen-sheet">
      {inhalt}
    </UntenSheet>
  );
}

function AblaufPruefen({ recipe, currentUser, isSharedView = false }) {
  const t = useTexte(ablaufTexte);
  const [offen, setOffen] = useState(false);
  const [stand, setStand] = useState({ schluessel: null, berechnet: null });
  const chipRef = useRef(null);
  const rezeptRef = useRef(recipe);
  rezeptRef.current = recipe;
  const rezeptId = recipe?.id;
  const hatSchritte = useMemo(() => Boolean(recipe) && nummerierteSchritte(recipe).length > 0, [recipe]);
  const hashEingabe = useMemo(() => (recipe ? ablaufHashEingabe(recipe) : ''), [recipe]);
  const schluessel = `${rezeptId}|${hashEingabe}`;

  // Bestätigen dürfen nur Autor und Admin ab Rolle edit (wie bestaetigeAblaufprofil und firestore.rules)
  const darf = !isSharedView && canEditRecipes(currentUser) && canDirectlyEditRecipe(currentUser, recipe);
  const moeglich = Boolean(recipe) && Boolean(rezeptId) && darf && hatSchritte && !recipe.importStatus;
  const istAdmin = moeglich && currentUser?.role === ROLES.ADMIN;
  // Nur für den Autor ohne Admin-Rolle hängt die Sichtbarkeit davon ab, ob der Ablauf schon berechnet ist
  const standPruefen = moeglich && !istAdmin;

  // Anderes Rezept (z. B. verknüpftes Unterrezept): Sheet schließen
  useEffect(() => {
    setOffen(false);
  }, [rezeptId]);

  useEffect(() => {
    if (!standPruefen) return undefined;
    let aktiv = true;
    Promise.all([ladeAblaufprofil(rezeptId), ablaufInputHash(rezeptRef.current)])
      .then(([dokument, inputHash]) => {
        if (aktiv) setStand({ schluessel, berechnet: geltenderTeil(dokument, inputHash) !== null });
      })
      .catch((error) => {
        // Im Zweifel wie vor der Regel: Chip zeigen, das Sheet meldet den Ladefehler selbst
        console.error('Ablauf prüfen: Stand nicht geladen', error);
        if (aktiv) setStand({ schluessel, berechnet: false });
      });
    return () => { aktiv = false; };
  }, [standPruefen, rezeptId, schluessel]);

  const schliessen = useCallback(() => {
    setOffen(false);
    if (chipRef.current) chipRef.current.focus();
  }, []);

  if (!moeglich) return null;
  // Offenes Sheet nie wegnehmen; sonst für Nicht-Admins nur, solange sicher kein Ablauf berechnet ist
  const berechnet = stand.schluessel === schluessel ? stand.berechnet : null;
  if (!istAdmin && !offen && berechnet !== false) return null;

  return (
    <div className="ablauf-pruefen">
      <button
        type="button"
        className="ablauf-pruefen-chip"
        onClick={() => setOffen(true)}
        aria-haspopup="dialog"
        ref={chipRef}
      >
        <AblaufSymbol />
        {t('ablaufPruefen')}
      </button>
      {offen && <AblaufSheet recipe={recipe} onClose={schliessen} istAdmin={istAdmin} />}
    </div>
  );
}

export default AblaufPruefen;
