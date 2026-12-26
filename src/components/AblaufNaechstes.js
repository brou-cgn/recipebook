import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { AufgabeSheet } from './AblaufAufgabe';
import { DauerPille, DauerSheet, dauerStand, DauerWahl, useDauer } from './AblaufDauer';
import AblaufSchritt from './AblaufSchritt';
import Button from './Button';
import UndoSnackbar from './UndoSnackbar';
import ChevronRightIcon from './icons/ChevronRightIcon';
import TopfIcon from './icons/TopfIcon';
import { baueEintraege, istBeweglich, verteile, zeitraum } from '../utils/ablauf/kalender';
import { erfolgText, terminName } from '../utils/ablauf/kalenderTexte';
import { baueBloecke, baueKarte, baueSchritte, naechsterSchritt, offeneSchritte, tagVon, verteileAufSpalten } from '../utils/ablauf/planAnsicht';
import { blockText, gruppenText, nebenbeiText, schrittText } from '../utils/ablauf/planTexte';
import { schluesselVon } from '../utils/ablauf/schluessel';
import { vortagVorbei } from '../utils/ablauf/vortag';
import { useTexte } from '../contexts/SpracheContext';
import allgemeinTexte from '../i18n/texte/allgemein';
import dauerTexte from '../i18n/texte/ablaufDauer';
import kalenderTexte from '../i18n/texte/ablaufKalender';

/** So viele versäumte Schritte stehen auf der Karte, die jüngsten; alle stehen in der Liste */
const OFFENE_AUF_DER_KARTE = 3;
const MELDUNG_MS = 6000;
/** Nach dem Ändern einer Dauer und nach einer neuen Aufgabe steht mehr zu lesen da */
const AENDERUNG_MELDUNG_MS = 9000;
/** Die Karte wechselt nach jedem Tipp und mit der Uhr. Ein Tipp so kurz danach galt noch dem, was vorher dort stand */
const WECHSEL_MS = 500;

function GangBalken({ gang, werkzeug }) {
  return (
    <div className="ablauf-gang">
      <span className="ablauf-gang-zeit">{werkzeug.zeit(gang.beginn)}</span>
      <div className="ablauf-gang-text">
        <p className="ablauf-gang-name">{werkzeug.gangName(gang)}</p>
        <p className="ablauf-gang-gerichte">{gang.gerichte.map(werkzeug.titelVon).filter(Boolean).join(', ')}</p>
      </div>
    </div>
  );
}

/** Was am Ende des Blocks für alle steht, wiederholt nicht jede Zeile. */
const ohneSammelhinweise = (schritt) => ({ ...schritt, klasse: undefined, hinweise: schritt.hinweise.filter(({ art, aufwaermen }) => art !== 'kalt_stellen' || aufwaermen) });

/** Alles, was geschnitten wird, über alle Rezepte: erst Salat, Kräuter und Obst, dann Gemüse, Rohes zuletzt; darunter, was in der Zeit nebenbei anliegt */
function Schneiden({ schneiden, werkzeug: { t }, zeileFuer }) {
  const { gruppen, neben, kuehlen, rohes } = schneiden;
  // Ohne eigene Gruppe steht „eigenes Brett und Messer“ an jedem rohen Schritt
  const rohesFuerSich = gruppen.some(({ art }) => art === 'roh');
  return (
    <>
      {gruppen.map((gruppe, i) => {
        const { titel, text } = gruppenText(schneiden, i, t);
        return (
          <div key={gruppe.art} className="ablauf-gruppe">
            {titel && <h5 className="ablauf-gruppe-titel">{titel}</h5>}
            {text && <p className="ablauf-gruppe-text">{text}</p>}
            <ol className="ablauf-schritte">
              {gruppe.schritte.map((schritt) => zeileFuer({ ...ohneSammelhinweise(schritt), klasse: rohesFuerSich ? undefined : schritt.klasse }))}
            </ol>
          </div>
        );
      })}
      {kuehlen && <p className="ablauf-gruppe ablauf-gruppe-text">{t(rohes ? 'kuehlenRoh' : 'kuehlen')}</p>}
      {neben.length > 0 && (
        <div className="ablauf-gruppe ablauf-gruppe--neben">
          <h5 className="ablauf-gruppe-titel">{t('nebenbeiDabei')}</h5>
          <ol className="ablauf-schritte">{neben.map(zeileFuer)}</ol>
        </div>
      )}
    </>
  );
}

function Block({ block, werkzeug, klappbar, offen, erledigt, zeileFuer, onUmschalten }) {
  const { t, tagKurz, zeit } = werkzeug;
  const { titel, unterzeile } = blockText(block, werkzeug);
  const istErledigt = ({ kennung }) => erledigt.has(kennung);
  const gezaehlt = block.schneiden?.aufgaben ?? block.schritte;
  const fertig = gezaehlt.filter(istErledigt).length;
  const inhaltId = `ablauf-${block.id}`;
  const kopf = (
    <>
      <span className="ablauf-block-zeit">
        {klappbar && tagKurz(block.tag) && <span className="ablauf-block-tag">{tagKurz(block.tag)}</span>}
        {zeit(block.von)}
      </span>
      <span className="ablauf-block-text">
        <span className="ablauf-block-titel">{titel}</span>
        {unterzeile && <span className="ablauf-block-unterzeile">{unterzeile}</span>}
        {fertig > 0 && (
          <span className="ablauf-block-fortschritt">
            {block.schritte.every(istErledigt) ? t('allesErledigt') : t('fortschritt', { fertig, gesamt: gezaehlt.length })}
          </span>
        )}
      </span>
    </>
  );
  return (
    <section className="ablauf-block">
      <h4 className="ablauf-block-ueberschrift">
        {klappbar ? (
          <button type="button" className="ablauf-block-kopf" aria-expanded={offen} aria-controls={inhaltId} onClick={onUmschalten}>
            {kopf}
            <span className={`ablauf-block-pfeil${offen ? ' ablauf-block-pfeil--offen' : ''}`} aria-hidden="true"><ChevronRightIcon /></span>
          </button>
        ) : <span className="ablauf-block-kopf">{kopf}</span>}
      </h4>
      {(!klappbar || offen) && (block.schneiden
        ? <div id={inhaltId}><Schneiden schneiden={block.schneiden} werkzeug={werkzeug} zeileFuer={(schritt) => zeileFuer(schritt, block)} /></div>
        : <ol id={inhaltId} className="ablauf-schritte">{block.schritte.map((schritt) => zeileFuer(schritt, block))}</ol>)}
      {block.gaenge.map((gang) => <GangBalken key={gang.id} gang={gang} werkzeug={werkzeug} />)}
    </section>
  );
}

/** Bis wann, antippen ändert die Dauer; ohne `dauer` oder an einem Griff nur zum Lesen */
function Bis({ schritt, werkzeug: { t, uhr }, dauer }) {
  const text = t('bis', { zeit: uhr(schritt.bis) });
  return dauer?.pille(schritt, text) ?? <span className="ablauf-naechstes-bis">{text}</span>;
}

function SchrittAufDerKarte({ schritt, jetzt, werkzeug, dauer }) {
  const { uhr, tag } = werkzeug;
  const { titel, details, hinweise } = schrittText(schritt, werkzeug);
  const andererTag = jetzt === null ? tagVon(schritt.von) !== 0 : tagVon(schritt.von) !== tagVon(jetzt);
  return (
    <>
      {andererTag && <p className="ablauf-naechstes-tag">{tag(tagVon(schritt.von))}</p>}
      <p className="ablauf-naechstes-zeit">
        {uhr(schritt.von)}
        {['arbeit', 'ereignis'].includes(schritt.art) && <Bis schritt={schritt} werkzeug={werkzeug} dauer={dauer} />}
      </p>
      {dauer?.wahl(schritt)}
      <p className="ablauf-naechstes-name">{titel}</p>
      {details.length > 0 && <p className="ablauf-naechstes-details">{details.join(' · ')}</p>}
      {hinweise.map((hinweis) => <p key={hinweis} className="ablauf-schritt-hinweis">{hinweis}</p>)}
    </>
  );
}

/** Öffnet das Rezept des Schritts im Kochmodus; zu zweit nur als Topf, sonst stünden vier Knöpfe auf der Karte. */
function KochmodusKnopf({ schritt, werkzeug, nurSymbol = false, onKochmodus }) {
  const { t, titelVon } = werkzeug;
  if (!onKochmodus || !titelVon(schritt.gericht)) return null;
  return (
    <Button
      icon={<TopfIcon />}
      fullWidth={!nurSymbol}
      className={nurSymbol ? 'ablauf-platz-topf' : ''}
      title={nurSymbol ? t('kochmodus') : undefined}
      aria-label={t('kochmodusWas', { schritt: schrittText(schritt, werkzeug).titel })}
      onClick={() => onKochmodus(schritt)}
    >
      {!nurSymbol && t('kochmodus')}
    </Button>
  );
}

/** Wenn zwei kochen: der Schritt einer Person, oben dieselbe wie links im Kalender. Wer gerade frei hat, sieht, ab wann es weitergeht. */
function Platz({ person, laeuft, schritt, tag, werkzeug, dauer, onErledigt, onKochmodus }) {
  const { t, uhr } = werkzeug;
  const { titel, details, hinweise } = schrittText(schritt, werkzeug);
  return (
    <div className={`ablauf-platz${laeuft ? '' : ' ablauf-platz--gleich'}`} role="group" aria-label={person === null ? titel : t('platz', { nr: person + 1 })}>
      {tag && <p className="ablauf-naechstes-tag">{tag}</p>}
      <div className="ablauf-platz-kopf">
        <p className="ablauf-naechstes-zeit">
          {laeuft ? uhr(schritt.von) : t('abZeit', { zeit: uhr(schritt.von) })}
          {laeuft && <Bis schritt={schritt} werkzeug={werkzeug} dauer={dauer} />}
        </p>
        <div className="ablauf-platz-knoepfe">
          <KochmodusKnopf nurSymbol schritt={schritt} werkzeug={werkzeug} onKochmodus={onKochmodus} />
          {onErledigt && <Button aria-label={t('erledigtWas', { schritt: titel })} onClick={() => onErledigt(schritt)}>{t('erledigt')}</Button>}
        </div>
      </div>
      {laeuft && dauer?.wahl(schritt)}
      <p className="ablauf-naechstes-name">{titel}</p>
      {details.length > 0 && <p className="ablauf-naechstes-details">{details.join(' · ')}</p>}
      {hinweise.map((hinweis) => <p key={hinweis} className="ablauf-schritt-hinweis">{hinweis}</p>)}
    </div>
  );
}

/** Was jetzt dran ist, je Person ein Schritt, darunter, was nebenbei läuft und was davor liegen geblieben ist */
function Karte({ plaetze, nebenbei, offene, jetzt, zuZweit, werkzeug, hauptknopf, dauer, onErledigt, onKochmodus }) {
  const { t, tag } = werkzeug;
  const weitere = offene.length - OFFENE_AUF_DER_KARTE;
  const [naechster] = plaetze;
  const jemandDran = plaetze.some(({ laeuft }) => laeuft) || nebenbei.some(({ art }) => art === 'jetzt');
  const andererTag = naechster && tagVon(naechster.schritt.von) !== (jetzt === null ? 0 : tagVon(jetzt));
  if (!naechster && offene.length === 0) {
    return <section className="ablauf-naechstes"><h3 className="ablauf-naechstes-fertig">{t('allesErledigt')}</h3></section>;
  }
  return (
    <section className="ablauf-naechstes" aria-labelledby="ablauf-naechstes-titel">
      <h3 id="ablauf-naechstes-titel" className="ablauf-naechstes-label">{t(!naechster ? 'nochOffen' : jemandDran ? 'jetztDran' : 'alsNaechstes')}</h3>
      {zuZweit && plaetze.map((platz, i) => (
        <Platz
          key={platz.person ?? 'alle'}
          {...platz}
          tag={i === 0 && andererTag ? tag(tagVon(platz.schritt.von)) : null}
          werkzeug={werkzeug}
          dauer={dauer}
          onErledigt={onErledigt}
          onKochmodus={onKochmodus}
        />
      ))}
      {!zuZweit && naechster && <SchrittAufDerKarte schritt={naechster.schritt} jetzt={jetzt} werkzeug={werkzeug} dauer={dauer} />}
      {!zuZweit && naechster && (
        <div className="ablauf-naechstes-knoepfe">
          <KochmodusKnopf schritt={naechster.schritt} werkzeug={werkzeug} onKochmodus={onKochmodus} />
          {onErledigt && (
            <Button variant={hauptknopf ? 'primary' : 'secondary'} fullWidth onClick={() => onErledigt(naechster.schritt)}>{t('erledigt')}</Button>
          )}
        </div>
      )}
      {nebenbei.length > 0 && (
        <div className="ablauf-naechstes-liste ablauf-nebenbei">
          <h4 className="ablauf-naechstes-label">{t('nebenbei')}</h4>
          <ol className="ablauf-schritte">
            {nebenbei.map((zeile) => (
              <AblaufSchritt
                key={zeile.schritt.kennung}
                schritt={zeile.schritt}
                um={zeile.um}
                text={nebenbeiText(zeile, jetzt, werkzeug)}
                faellig={zeile.art === 'jetzt'}
                werkzeug={werkzeug}
                haken={onErledigt && zeile.art !== 'laeuft' ? { an: false, onSchalte: () => onErledigt(zeile.schritt) } : null}
                zusatz={zeile.art === 'laeuft' && dauer?.unterZeile(zeile.schritt)}
                onKochmodus={onKochmodus}
              />
            ))}
          </ol>
        </div>
      )}
      {offene.length > 0 && (
        <div className="ablauf-naechstes-liste">
          {naechster && <h4 className="ablauf-naechstes-label">{t('davorOffen')}</h4>}
          <ol className="ablauf-schritte">
            {offene.slice(-OFFENE_AUF_DER_KARTE).map((schritt) => (
              <AblaufSchritt
                key={schritt.kennung}
                schritt={schritt}
                werkzeug={werkzeug}
                haken={{ an: false, onSchalte: () => onErledigt(schritt) }}
                zusatz={dauer?.unterZeile(schritt)}
                onKochmodus={onKochmodus}
              />
            ))}
          </ol>
          {weitere > 0 && <p className="ablauf-naechstes-weitere">{t('weitereOffen', { anzahl: weitere })}</p>}
        </div>
      )}
    </section>
  );
}

/**
 * Ansicht „Als Nächstes“ im Ablauf (Abendplaner, Entwurf B, Tracker docs/vorhaben/abendplaner.md): oben die Karte mit dem, was jetzt
 * dran ist, darunter alle Schritte in Blöcken. Jeder Schritt lässt sich abhaken und sein Rezept im Kochmodus öffnen, und auf der
 * Karte dauert er mit zwei Tipps länger oder kürzer (AblaufDauer.js). „+ Aufgabe“ steht darüber (MenueAblauf.js), das Fenster dazu
 * öffnet sich hier. Aussehen in MenueAblauf.css.
 *
 * @param {object} props
 * @param {object} props.plan - `menus/{id}.ablauf`
 * @param {number|null} props.jetzt - minutenAmEssenstag
 * @param {boolean} props.schmal - Handy: Blöcke zum Aufklappen statt Spalten
 * @param {object} props.werkzeug - siehe planTexte.js
 * @param {object} props.haken - useAblaufHaken
 * @param {object} props.kalender - useAblaufKalender
 * @param {boolean} props.darfHaken - sonst sind Haken nur zu sehen
 * @param {function(string): boolean} props.darfMerken - siehe AblaufKalender
 * @param {boolean} props.veraltet - passt der Plan nicht mehr zum Menü?
 * @param {boolean} props.neueAufgabe - ist das Fenster für eine neue Aufgabe offen?
 * @param {function(): void} props.onAufgabeZu
 * @param {boolean} props.hauptknopf - darf „Erledigt“ der eine Haupt-Knopf des Bildschirms sein?
 * @param {{current: HTMLElement}} props.rolleRef - der Bereich, in dem die Ansicht scrollt
 * @param {object|null} [props.stand] - wie die Ansicht vor dem Weg in den Kochmodus stand, aus `onKochmodus`
 * @param {function(object, object): void} [props.onKochmodus] - öffnet das Rezept des Schritts, mit dem Stand für den Rückweg:
 *   `umgeschaltet` und `scrollTop`, bei einer Zeile der Liste auch `kennung` und `oben`, wo sie auf dem Bildschirm stand
 */
export default function AblaufNaechstes({ plan, jetzt, schmal, werkzeug, haken: { erledigt, setze, fehler }, kalender, darfHaken, darfMerken, veraltet, neueAufgabe, onAufgabeZu, hauptknopf, rolleRef, stand = null, onKochmodus = null }) {
  const { t } = werkzeug;
  const bloecke = useMemo(() => baueBloecke(plan), [plan]);
  const schritte = useMemo(() => baueSchritte(plan), [plan]);
  const naechster = useMemo(() => naechsterSchritt(schritte, jetzt, erledigt), [schritte, jetzt, erledigt]);
  const zuZweit = plan.personen === 2;
  // Dieselbe Verteilung wie im Kalender, samt allem, was dort jemand getauscht hat
  const eintraege = useMemo(() => baueEintraege(plan), [plan]);
  const personen = useMemo(() => (zuZweit ? verteile(eintraege, plan.wer) : null), [zuZweit, eintraege, plan]);
  const { plaetze, nebenbei, offene } = useMemo(() => {
    const versaeumt = darfHaken ? offeneSchritte(schritte, jetzt, erledigt) : [];
    const karte = baueKarte(schritte, jetzt, erledigt, { personen, offene: versaeumt });
    const steht = [...karte.plaetze, ...karte.nebenbei].map(({ schritt }) => schritt);
    return { ...karte, offene: versaeumt.filter((schritt) => !steht.includes(schritt)) };
  }, [schritte, jetzt, erledigt, darfHaken, personen]);
  const mitHaken = darfHaken || schritte.some(({ kennung }) => erledigt.has(kennung));
  const allesErledigt = schritte.length > 0 && schritte.every(({ kennung }) => erledigt.has(kennung));
  const mitKarte = naechster !== null || offene.length > 0 || allesErledigt;

  const [umgeschaltet, setUmgeschaltet] = useState(stand?.umgeschaltet ?? {});
  const dran = bloecke.find((block) => block.schritte.some(({ kennung }) => kennung === naechster?.schritt.kennung))?.id;
  const istOffen = (id) => umgeschaltet[id] ?? id === dran;
  /** Was an einem früheren Tag getan wurde, steht heute nicht mehr im Weg. */
  const istVorbei = (block) => jetzt !== null && block.tag < tagVon(jetzt) && naechsterSchritt(schritte, jetzt) !== null;

  const [gemeldet, setGemeldet] = useState(null); // zuletzt auf der Karte abgehakter Schritt
  useEffect(() => {
    if (!gemeldet) return undefined;
    const ende = setTimeout(() => setGemeldet(null), MELDUNG_MS);
    return () => clearTimeout(ende);
  }, [gemeldet]);
  const aufDerKarte = [...plaetze.map(({ schritt }) => schritt), ...nebenbei.filter(({ art }) => art !== 'laeuft').map(({ schritt }) => schritt), ...offene]
    .map(({ kennung }) => kennung).join();
  const karteRef = useRef({ steht: aufDerKarte, seit: -Infinity });
  useEffect(() => {
    if (karteRef.current.steht !== aufDerKarte) karteRef.current = { steht: aufDerKarte, seit: Date.now() };
  }, [aufDerKarte]);
  const erledigeAufDerKarte = (schritt) => {
    if (Date.now() - karteRef.current.seit < WECHSEL_MS) return;
    setze(schritt.kennung, true);
    setMeldung(null);
    setGemeldet(schritt);
  };

  const tDauer = useTexte(dauerTexte);
  const tKalender = useTexte(kalenderTexte);
  const tAllgemein = useTexte(allgemeinTexte);
  const worte = useMemo(() => ({ ...werkzeug, tKalender }), [werkzeug, tKalender]);
  const [meldung, setMeldung] = useState(null); // zu einer Änderung am Plan: { text, fuer }; `fuer`: Plan, der sich rückgängig machen lässt
  useEffect(() => {
    if (!meldung) return undefined;
    const ende = setTimeout(() => setMeldung(null), AENDERUNG_MELDUNG_MS);
    return () => clearTimeout(ende);
  }, [meldung]);
  const melde = (getan, text) => {
    setGemeldet(null);
    setMeldung(getan ? { text, fuer: getan.plan?.berechnetAm ?? null } : { text: tKalender('inzwischen'), fuer: null });
  };
  const rechner = useDauer({ plan, kalender, worte, melde });
  const [dauerOffen, setDauerOffen] = useState(null); // Eintrag mit aufgeklappter DauerWahl
  const [dauerFenster, setDauerFenster] = useState(null); // Eintrag im DauerSheet
  const uhrLaeuft = jetzt !== null && jetzt < Math.max(...plan.gaenge.map(({ beginn }) => beginn));
  const standVon = (eintrag) => dauerStand(eintrag, kalender.minutenVon(eintrag.wen), uhrLaeuft ? jetzt : null);
  /** Der Eintrag, dessen Dauer sich hier ändern lässt; auch zu einem Griff, denn wer noch nicht herausnimmt, gart länger */
  const eintragVon = (schritt) => {
    if (!darfHaken || !kalender.bereit || schritt.aufwaermen || schritt.art === 'vorheizen') return null;
    const id = schritt.ereignis ? schluesselVon({ ereignis: schritt.ereignis.id }) : schritt.schluessel;
    return eintraege.find((eintrag) => eintrag.id === id && istBeweglich(eintrag)) ?? null;
  };
  const pille = (schritt, text) => {
    const eintrag = eintragVon(schritt);
    return eintrag && (
      <DauerPille
        text={text}
        name={terminName(eintrag, worte)}
        offen={dauerOffen === eintrag.id}
        rechnet={rechner.rechnetFuer === eintrag.id}
        onOffen={() => setDauerOffen((bisher) => (bisher === eintrag.id ? null : eintrag.id))}
      />
    );
  };
  const wahl = (schritt) => {
    const eintrag = eintragVon(schritt);
    if (!eintrag || dauerOffen !== eintrag.id) return null;
    const { minuten, laeuftSeit } = standVon(eintrag);
    return (
      <DauerWahl
        name={terminName(eintrag, worte)}
        geht={(um) => minuten + um > laeuftSeit}
        onAendere={(um) => { setDauerOffen(null); rechner.aendere(eintrag, { minuten: minuten + um }); }}
        onAndere={() => { setDauerOffen(null); setDauerFenster(eintrag.id); }}
      />
    );
  };
  const unterZeile = (schritt) => {
    const knopf = pille(schritt, tDauer('dauertNoch'));
    return knopf && <>{knopf}{wahl(schritt)}</>;
  };
  const sperrgrund = veraltet ? tKalender('erstNeu') : kalender.bereit ? null : tKalender('ohneAblaeufe');
  const imFenster = dauerFenster && kalender.bereit ? eintraege.find(({ id }) => id === dauerFenster) : null;

  // Ein Haken in der Liste macht die Karte darüber vielleicht länger oder kürzer. Die Zeile bleibt trotzdem unter dem Finger
  const ankerRef = useRef(null);
  useLayoutEffect(() => {
    const anker = ankerRef.current;
    ankerRef.current = null;
    if (anker?.zeile.isConnected) rolleRef.current.scrollTop += anker.zeile.getBoundingClientRect().top - anker.oben;
  });
  const oeffneKochmodus = onKochmodus && ((schritt, stelle) => onKochmodus(schritt, { umgeschaltet, scrollTop: rolleRef.current.scrollTop, ...stelle }));
  const zeileFuer = (schritt, block) => (
    <AblaufSchritt
      key={schritt.id}
      schritt={schritt}
      werkzeug={werkzeug}
      onKochmodus={oeffneKochmodus && ((_, topf) => oeffneKochmodus(schritt, {
        umgeschaltet: { ...umgeschaltet, [block.id]: true }, // beim Zurückkommen ist vielleicht schon ein anderer Block dran
        kennung: schritt.kennung,
        oben: topf.closest('li').getBoundingClientRect().top,
      }))}
      haken={mitHaken ? {
        an: erledigt.has(schritt.kennung),
        onSchalte: darfHaken ? (an, zeile) => {
          ankerRef.current = { zeile, oben: zeile.getBoundingClientRect().top };
          setUmgeschaltet((bisher) => ({ ...bisher, [block.id]: bisher[block.id] ?? true })); // klappt nicht beim Abhaken zu
          setze(schritt.kennung, an);
        } : null,
      } : null}
    />
  );

  const spalten = schmal ? [{ art: 'alle', bloecke }] : verteileAufSpalten(bloecke);
  /** Auf dem Tablet der Tag, wo er wechselt. Steht er schon in der Spalte davor, sagt die mittlere, wozu sie führt. */
  const ueberschrift = (block, { art, bloecke: [erster] }) => {
    if (schmal || art === 'danach') return null;
    if (block.tag !== bloecke[bloecke.indexOf(block) - 1]?.tag) return werkzeug.tag(block.tag);
    return art === 'bisErsterGang' && block === erster ? t(werkzeug.anzahlGaenge === 1 ? 'vorEssen' : 'vorErstemGang') : null;
  };
  return (
    <>
      <div className={`ablauf-spalten ablauf-spalten--${spalten.length + (mitKarte ? 1 : 0)}`}>
        {mitKarte && (
          <Karte
            plaetze={plaetze}
            nebenbei={nebenbei}
            offene={offene}
            jetzt={jetzt}
            zuZweit={zuZweit}
            werkzeug={werkzeug}
            hauptknopf={hauptknopf}
            dauer={{ pille, wahl, unterZeile }}
            onErledigt={darfHaken ? erledigeAufDerKarte : null}
            onKochmodus={oeffneKochmodus && ((schritt) => oeffneKochmodus(schritt))}
          />
        )}
        {spalten.map((spalte) => (
          <div key={spalte.art} className="ablauf-spalte">
            {spalte.art === 'danach' && <h3 className="ablauf-spalte-titel">{t('nachErstemGang')}</h3>}
            {spalte.bloecke.map((block) => {
              const titel = ueberschrift(block, spalte);
              return (
                <div key={block.id} className="ablauf-karte">
                  {titel && <h3 className="ablauf-spalte-titel">{titel}</h3>}
                  <Block
                    block={block}
                    werkzeug={werkzeug}
                    klappbar={schmal || istVorbei(block) || block.schritte.every(({ kennung }) => erledigt.has(kennung))}
                    offen={istOffen(block.id)}
                    erledigt={erledigt}
                    zeileFuer={zeileFuer}
                    onUmschalten={() => setUmgeschaltet((bisher) => ({ ...bisher, [block.id]: !istOffen(block.id) }))}
                  />
                </div>
              );
            })}
          </div>
        ))}
      </div>
      {imFenster && (
        <DauerSheet
          key={imFenster.id}
          eintrag={imFenster}
          stand={standVon(imFenster)}
          berechnet={kalender.berechnet(imFenster.wen)}
          darfMerken={Boolean(imFenster.gericht) && darfMerken(imFenster.gericht)}
          worte={worte}
          onUebernehmen={(wert) => { setDauerFenster(null); rechner.aendere(imFenster, wert); }}
          onClose={() => setDauerFenster(null)}
        />
      )}
      {neueAufgabe && (
        <AufgabeSheet
          ereignis={null}
          plan={plan}
          eintraege={eintraege}
          bereich={zeitraum(plan, !vortagVorbei(uhrLaeuft ? jetzt : null))}
          jetzt={uhrLaeuft ? jetzt : null}
          kalender={kalender}
          dauer={rechner}
          aenderbar={!sperrgrund}
          hinweis={sperrgrund}
          worte={worte}
          onErfolg={(eintrag, von, getan) => melde(getan, erfolgText(eintrag, von, { vorher: plan, nachher: getan.plan, bewegt: getan.bewegt }, worte))}
          onGeloescht={melde}
          onClose={onAufgabeZu}
        />
      )}
      {rechner.fenster}
      {!fehler && !gemeldet && meldung && [null, plan.berechnetAm].includes(meldung.fuer) && (
        <UndoSnackbar
          key={meldung.text}
          mehrzeilig
          message={meldung.text}
          actionLabel={meldung.fuer === null ? tKalender('verstanden') : tAllgemein('rueckgaengig')}
          onUndo={() => { setMeldung(null); if (meldung.fuer !== null) kalender.zurueck(); }}
        />
      )}
      {fehler && <UndoSnackbar mehrzeilig message={t('fehlerHaken')} actionLabel={t('nochEinmal')} onUndo={() => setze(fehler.kennung, fehler.an)} />}
      {!fehler && gemeldet && erledigt.has(gemeldet.kennung) && (
        <UndoSnackbar
          key={gemeldet.kennung}
          mehrzeilig
          message={t('istErledigt', { schritt: schrittText(gemeldet, werkzeug).titel })}
          onUndo={() => { setze(gemeldet.kennung, false); setGemeldet(null); }}
        />
      )}
    </>
  );
}
