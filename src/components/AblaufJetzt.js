import { useMemo, useRef, useState } from 'react';
import useAbhaken from './AblaufAbhaken';
import AblaufBlatt, { useHoehe } from './AblaufBlatt';
import { KochmodusKnopf } from './AblaufNaechstes';
import AblaufMiseListe from './AblaufMiseListe';
import AblaufSchritt from './AblaufSchritt';
import Button from './Button';
import RowIconButton from './RowIconButton';
import ChevronRightIcon from './icons/ChevronRightIcon';
import CloseThinIcon from './icons/CloseThinIcon';
import TopfIcon from './icons/TopfIcon';
import { terminName } from '../utils/ablauf/kalenderTexte';
import { karteMitOffenen, tagVon } from '../utils/ablauf/planAnsicht';
import { nebenbeiText, schrittText } from '../utils/ablauf/planTexte';
import { ausblick, danach } from '../utils/ablauf/tagesansicht';
import { useTexte } from '../contexts/SpracheContext';
import dauerTexte from '../i18n/texte/ablaufDauer';
import kalenderTexte from '../i18n/texte/ablaufKalender';
import tagTexte from '../i18n/texte/ablaufTag';
import './AblaufJetzt.css';

/**
 * Der Bereich „Jetzt“ zum Kalender (AblaufTag.js): wie spät es ist, was jetzt dran ist, was allein läuft und was danach kommt. Ist im
 * Kalender ein Schritt angetippt, steht hier alles zu ihm, auf Wunsch auch, was zum ganzen Plan zu sagen ist. Quer steht er neben dem
 * Kalender, auf dem Tablet hochkant darunter. Auf dem Handy ist er ein Blatt am unteren Rand (AblaufBlatt.js): Uhr und was dran ist
 * stehen immer da, der Rest kommt mit dem Hochziehen. Aussehen in AblaufJetzt.css.
 */

const DANACH_HOECHSTENS = 4;
/** Versäumte Schritte, die jüngsten; alle stehen in „Alle Schritte“ */
const OFFENE_HOECHSTENS = 3;

function ausblickText(blick, jetzt, { t, worte }) {
  if (!blick) return null;
  const { uhr, dauer, tag, gangName } = worte;
  switch (blick.art) {
    case 'gang': return t('gangIn', { gang: gangName(blick.gang), dauer: dauer(blick.minuten) });
    case 'getan': return t('getan', { dauer: dauer(blick.minuten) });
    case 'weiter': return t('weiter', { tag: tag(tagVon(blick.um)), zeit: uhr(blick.um) });
    case 'beginnt': return tagVon(blick.um) === tagVon(jetzt) ? t('beginnt', { zeit: uhr(blick.um) }) : t('beginntAmTag', { tag: tag(tagVon(blick.um)), zeit: uhr(blick.um) });
    default: return t('serviert');
  }
}

/** Der Schritt, an dem jemand gerade ist, in der vollen Farbe seines Gangs; was erst noch kommt, heller. `flach`: in zwei Zeilen, wo in der Höhe wenig Platz ist */
function Dran({ platz: { person, laeuft, schritt }, jetzt, farbe, flach, worte, onErledigt, onKochmodus }) {
  const t = useTexte(tagTexte);
  const { t: tPlan, uhr, dauer, titelVon } = worte;
  const { titel, details, hinweise } = schrittText(schritt, worte);
  const mitEnde = ['arbeit', 'ereignis'].includes(schritt.art);
  const mitTopf = Boolean(onKochmodus && titelVon(schritt.gericht));
  const wer = person === null ? null : tPlan('platz', { nr: person + 1 });
  const wann = !laeuft ? tPlan('abZeit', { zeit: uhr(schritt.von) }) : mitEnde ? t('noch', { dauer: dauer(schritt.bis - jetzt) }) : tPlan('jetztKurz');
  const huelle = { className: `ablauf-dran${laeuft ? ' ablauf-dran--laeuft' : ''}${flach ? ' ablauf-dran--flach' : ''}`, style: { '--farbe': farbe }, role: 'group', 'aria-label': wer ?? titel };
  const hinweisZeilen = hinweise.map((hinweis) => <p key={hinweis} className="ablauf-dran-hinweis">{hinweis}</p>);
  const knoepfe = (
    <span className="ablauf-dran-knoepfe">
      {mitTopf && (
        <Button className="ablauf-dran-topf" icon={<TopfIcon />} title={tPlan('kochmodus')} aria-label={tPlan('kochmodusWas', { schritt: titel })} onClick={() => onKochmodus(schritt)} />
      )}
      {onErledigt && <Button className="ablauf-dran-erledigt" aria-label={tPlan('erledigtWas', { schritt: titel })} onClick={() => onErledigt(schritt)}>{tPlan('erledigt')}</Button>}
    </span>
  );
  if (flach) {
    return (
      <div {...huelle}>
        <div className="ablauf-dran-worte">
          <p className="ablauf-dran-name">{titel}</p>
          <p className="ablauf-dran-details">{[wer, <strong key="wann" className="ablauf-dran-noch">{wann}</strong>, ...details].filter(Boolean).flatMap((teil, i) => (i === 0 ? [teil] : [' · ', teil]))}</p>
          {hinweisZeilen}
        </div>
        {knoepfe}
      </div>
    );
  }
  return (
    <div {...huelle}>
      <p className="ablauf-dran-kopf">
        <span className="ablauf-dran-wer">{wer ?? (laeuft && mitEnde && t('bis', { zeit: uhr(schritt.bis) }))}</span>
        <strong className="ablauf-dran-noch">{wann}</strong>
      </p>
      <p className="ablauf-dran-name">{titel}</p>
      {hinweisZeilen}
      <div className="ablauf-dran-fuss">
        <span className="ablauf-dran-details">{details.join(' · ')}</span>
        {knoepfe}
      </div>
    </div>
  );
}

/** Zur Mise en Place: was dafür bereitstehen muss */
function Bereitstellen({ ereignis, worte }) {
  return <AblaufMiseListe ereignis={ereignis ?? null} werkzeug={worte} rahmen={(titel, liste) => <div className="ablauf-jetzt-mise"><h3 className="ablauf-jetzt-titel">{titel}</h3>{liste}</div>} />;
}

function EinzelName({ eintrag, worte }) {
  return (
    <>
      <h3 className="ablauf-einzeln-name">{terminName(eintrag, worte)}</h3>
      {worte.titelVon(eintrag.gericht) && <p className="ablauf-einzeln-gericht">{worte.titelVon(eintrag.gericht)}</p>}
    </>
  );
}

/**
 * Alles zu einem Eintrag des Kalenders. Ein Tipp auf einen Wert öffnet das Fenster, in dem er sich ändern lässt. `kopf`: sein Name,
 * wenn er nicht schon darüber steht. Auf dem Handy stehen die Werte nebeneinander, der Tag nur im Fenster und oben in der Woche.
 */
function Einzelheiten({ kopf = null, eintrag, schritte, person, minuten, aenderbar, laeuft, klein, worte, onAendern, onKochmodus }) {
  const t = useTexte(tagTexte);
  const tKalender = useTexte(kalenderTexte);
  const tDauer = useTexte(dauerTexte);
  const { zeit, dauer, tag, titelVon, kurz } = worte;
  const { art, von, bis, gericht, abschnitt, zeile } = eintrag;
  // Name und Gericht stehen schon oben
  const texte = schritte.map((schritt) => [schritt, schrittText(schritt, { ...worte, titelVon: (id) => (id === gericht ? null : titelVon(id)) })]);
  const eigener = texte.find(([schritt]) => schritt.von === von && (schritt.art === 'vorheizen') === (art === 'vorheizen')) ?? texte[0];
  const werte = [
    { name: tKalender('beginn'), wert: zeit(von), fest: laeuft },
    { name: tDauer('dauer'), wert: dauer(minuten ?? bis - von) },
    !klein && { name: tKalender('tag'), wert: tag(tagVon(von)), fest: laeuft },
    person !== null && { name: t('wer'), wert: tKalender('person', { nr: person + 1 }), fest: laeuft },
  ].filter(Boolean);
  return (
    <div className="ablauf-einzeln">
      <div className="ablauf-einzeln-worte">
        {kopf}
        {!['schritt', 'ereignis'].includes(art) && <p className="ablauf-einzeln-text">{tKalender('gehoertZu', { schritt: kurz(abschnitt) })}</p>}
        {eigener?.[1].details.length > 0 && <p className="ablauf-einzeln-text">{eigener[1].details.join(' · ')}</p>}
        {texte.flatMap(([, { hinweise }]) => hinweise).map((hinweis) => <p key={hinweis} className="ablauf-einzeln-text ablauf-einzeln-text--wichtig">{hinweis}</p>)}
        {zeile.puffer > 0 && <p className="ablauf-einzeln-text">{tKalender('reserve', { dauer: dauer(zeile.puffer) })}</p>}
      </div>
      <dl className={`ablauf-einzeln-werte${klein ? ' ablauf-einzeln-werte--klein' : ''}`}>
        {werte.map(({ name, wert, fest }) => (
          <div key={name} className="ablauf-einzeln-wert">
            <dt>{name}</dt>
            <dd>{aenderbar && !fest ? <Button aria-label={t('aendern', { name, wert })} onClick={onAendern}>{wert}</Button> : wert}</dd>
          </div>
        ))}
      </dl>
      {eigener && <KochmodusKnopf schritt={eigener[0]} werkzeug={worte} onKochmodus={onKochmodus} />}
      <Bereitstellen ereignis={eintrag.ereignis} worte={worte} />
    </div>
  );
}

/**
 * Worin der Bereich steht: auf dem Handy im Blatt mit `kopf` und `mehr`, sonst mit `text` in einer Fläche neben oder unter dem Kalender.
 * `zurueck`, `onZu`: gibt es bei Einzelheiten und Hinweisen, dort steht `text` auch im Blatt.
 */
function Rahmen({ lage, name, zurueck = null, onZu = null, kopf, text, mehr = null, offen, onOffen, onHoehe, meldung }) {
  const t = useTexte(tagTexte);
  const flaecheRef = useRef(null);
  useHoehe(flaecheRef, onHoehe);
  if (lage === 'blatt') {
    return (
      <AblaufBlatt
        name={name}
        kopf={onZu ? (
          <div className="ablauf-blatt-titel">
            <div className="ablauf-blatt-worte">{kopf}</div>
            <RowIconButton label={t('zurueck')} onClick={onZu}><CloseThinIcon /></RowIconButton>
          </div>
        ) : kopf}
        text={onZu ? text : null}
        mehr={mehr}
        offen={offen}
        onOffen={onOffen}
        onZu={onZu}
        zuName={t('zurueck')}
        onHoehe={onHoehe}
      >
        {meldung}
      </AblaufBlatt>
    );
  }
  return (
    <aside ref={flaecheRef} className={`ablauf-jetzt${lage === 'unten' ? ' ablauf-jetzt--unten' : ''}`} aria-label={name}>
      {zurueck}
      {text}
      {meldung}
    </aside>
  );
}

/**
 * @param {object} props
 * @param {('neben'|'unten'|'blatt')} props.lage - zum Kalender
 * @param {boolean} props.klein - Handy: alles knapper, ohne „Alle Schritte“, das steht dort im Kopf
 * @param {object} props.plan
 * @param {object} props.stand - useAblaufStand
 * @param {number|null} props.jetzt - in den Minuten des Plans
 * @param {string|null} props.uhrzeit - null ohne Datum am Menü
 * @param {number|null} props.heute - Tag wie in tagVon
 * @param {object} props.haken - useAblaufHaken
 * @param {boolean} props.darfHaken
 * @param {function(): void} props.onHaken - gerade abgehakt
 * @param {object|null} props.auswahl - angetippter Eintrag
 * @param {Array<object>} props.schritte - was zu ihm gehört
 * @param {number|null} props.minuten - seine Dauer, wo sie sich ändern lässt
 * @param {boolean} props.aenderbar
 * @param {function(): void} props.onAendern
 * @param {function(): void} props.onZurueck
 * @param {React.ReactNode} props.zeiten - Uhrzeiten der Gänge
 * @param {React.ReactNode} props.einstellungen - wer kocht und wie viele Tage die Vorbereitung hat, wo dafür im Kopf kein Platz ist
 * @param {boolean} props.offen - aufgeklappt? Nur im Blatt
 * @param {function(boolean): void} props.onOffen
 * @param {function(number): void} props.onHoehe - so hoch steht der Bereich unter dem Kalender
 * @param {{anzahl: number, inhalt: React.ReactNode}} props.hinweise - zum ganzen Plan
 * @param {function(?string): string} props.gangFarbe
 * @param {function(): void} props.onAlleSchritte
 * @param {function(object): void} [props.onKochmodus]
 */
export default function AblaufJetzt({
  lage, klein, plan, stand, jetzt, uhrzeit, heute, haken, darfHaken, onHaken, auswahl, schritte, minuten, aenderbar, onAendern, onZurueck,
  zeiten, einstellungen = null, offen, onOffen, onHoehe, hinweise, gangFarbe, onAlleSchritte, onKochmodus = null,
}) {
  const t = useTexte(tagTexte);
  const tKalender = useTexte(kalenderTexte);
  const { worte, eintraege, schritte: alle, uhrLaeuft, zuZweit, personen } = stand;
  const { t: tPlan, zeit, uhr, dauer } = worte;
  const { erledigt } = haken;
  const [mitHinweisen, setMitHinweisen] = useState(false);
  const { plaetze, nebenbei, offene } = useMemo(() => karteMitOffenen(alle, jetzt, erledigt, { personen: zuZweit ? personen : null, mitOffenen: darfHaken }),
    [alle, jetzt, erledigt, zuZweit, personen, darfHaken]);
  const griffe = nebenbei.filter(({ art }) => art === 'jetzt');
  const laufend = nebenbei.filter(({ art }) => art === 'laeuft');
  const { erledige, meldung } = useAbhaken({ haken, schritte: [...plaetze, ...griffe].map(({ schritt }) => schritt).concat(offene), werkzeug: worte });
  const onErledigt = darfHaken ? (schritt) => { if (erledige(schritt)) onHaken?.(); } : null;

  const jemandArbeitet = plaetze.some(({ laeuft }) => laeuft);
  const jemandDran = jemandArbeitet || griffe.length > 0;
  const andererTag = plaetze.length > 0 && !jemandDran && tagVon(plaetze[0].schritt.von) !== heute;
  // Danach kommt, was noch nicht dasteht: die nächsten Schritte und ein Griff, der bald fällig ist
  const kennungen = (liste) => liste.map(({ schluessel, kennung }) => schluessel ?? kennung);
  const steht = new Set(kennungen(plaetze.map(({ schritt }) => schritt)));
  const abgehakt = new Set(kennungen(alle.filter(({ kennung }) => erledigt.has(kennung))));
  const kommt = [
    ...danach(eintraege, jetzt, { ohne: new Set([...steht, ...abgehakt]), anzahl: DANACH_HOECHSTENS })
      .map((eintrag) => ({ id: eintrag.id, um: eintrag.von, name: terminName(eintrag, worte), person: zuZweit && !eintrag.beide ? personen.get(eintrag.id) : null })),
    ...nebenbei.filter(({ art }) => art === 'gleich').map(({ um, schritt }) => ({ id: schritt.kennung, um, name: schrittText(schritt, worte).titel, person: null })),
  ].sort((a, b) => a.um - b.um);
  // Alles von einem Tag: Uhrzeiten von heute und morgen untereinander läsen sich falsch. Ist es ein anderer als darüber, steht er dabei
  const folgt = kommt.filter(({ um }) => tagVon(um) === tagVon(kommt[0].um)).slice(0, DANACH_HOECHSTENS);
  const tagDarueber = andererTag ? tagVon(plaetze[0].schritt.von) : heute;
  const folgtTag = folgt.length > 0 && tagDarueber !== null && tagVon(folgt[0].um) !== tagDarueber ? worte.tag(tagVon(folgt[0].um)) : null;
  const titelMitTag = (titel, tag) => (tag ? t('titelMitTag', { titel, tag }) : titel);
  // Was lange kühlt oder ruht, meldet die Karte erst kurz vor dem Ende. Der Kalender daneben zeigt es, also steht es auch hier.
  const genannt = new Set([...steht, ...abgehakt, ...kennungen([...laufend, ...griffe].map(({ schritt }) => schritt)), ...kennungen(offene)]);
  const laeuftAllein = [
    ...laufend.map(({ um, schritt }) => ({ id: schritt.kennung, name: schrittText(schritt, worte).titel, wann: t('noch', { dauer: dauer(um - jetzt) }) })),
    ...(uhrLaeuft ? eintraege.filter(({ id, haende, von, bis }) => !haende && von <= jetzt && jetzt < bis && !genannt.has(id)) : [])
      .map((eintrag) => ({ id: eintrag.id, name: terminName(eintrag, worte), wann: t('bis', { zeit: uhr(eintrag.bis) }) })),
  ];

  const zurueck = (tun) => (
    <button type="button" className="ablauf-jetzt-zurueck-tab" aria-label={t('zurueck')} onClick={tun}>
      <span className="ablauf-jetzt-zurueck-pfeil"><ChevronRightIcon size={18} /></span>
      {uhrzeit === null ? tKalender('jetzt') : t('jetztUm', { zeit: uhrzeit })}
    </button>
  );
  const rahmen = { lage, offen, onOffen, onHoehe, meldung };
  if (auswahl) {
    const name = <EinzelName eintrag={auswahl} worte={worte} />;
    const imBlatt = lage === 'blatt';
    return (
      <Rahmen
        {...rahmen}
        name={terminName(auswahl, worte)}
        zurueck={zurueck(onZurueck)}
        onZu={onZurueck}
        kopf={name}
        text={(
          <Einzelheiten
            key={auswahl.id}
            kopf={imBlatt ? null : name}
            eintrag={auswahl}
            schritte={schritte}
            person={zuZweit && auswahl.haende && !auswahl.beide ? personen.get(auswahl.id) : null}
            minuten={minuten}
            aenderbar={aenderbar}
            laeuft={uhrLaeuft && auswahl.von < jetzt}
            klein={klein}
            worte={worte}
            onAendern={onAendern}
            onKochmodus={onKochmodus}
          />
        )}
      />
    );
  }
  if (mitHinweisen) {
    const name = <h3 className="ablauf-einzeln-name">{t('zumPlan')}</h3>;
    const zu = () => setMitHinweisen(false);
    return (
      <Rahmen
        {...rahmen}
        name={t('zumPlan')}
        zurueck={zurueck(zu)}
        onZu={zu}
        kopf={name}
        text={<div className="ablauf-jetzt-hinweise">{lage !== 'blatt' && name}{hinweise.inhalt}</div>}
      />
    );
  }

  // Im Blatt steht zugeklappt nur, was jetzt dran ist, oder was als Erstes kommt: Je flacher es ist, desto mehr sieht man vom Tag
  const beginne = plaetze.map(({ schritt }) => schritt.von);
  const spaeter = lage === 'blatt' ? plaetze.filter(({ laeuft, schritt }) => (jemandArbeitet ? !laeuft : schritt.von > Math.min(...beginne))) : [];
  const karte = (platz) => (
    <Dran
      key={platz.person ?? 'alle'}
      platz={platz}
      jetzt={jetzt}
      farbe={platz.schritt.art === 'ereignis' ? 'var(--color-ablauf-ereignis)' : gangFarbe(platz.schritt.gang ?? plan.rezepte[platz.schritt.gericht]?.gang)}
      flach={lage !== 'neben'}
      worte={worte}
      onErledigt={onErledigt}
      onKochmodus={onKochmodus}
    />
  );
  const zeitUndDran = (
    <>
      {jetzt !== null && (
        <div className="ablauf-jetzt-kopf">
          {uhrzeit !== null && <p className="ablauf-jetzt-uhr">{uhrzeit}</p>}
          <p className="ablauf-jetzt-ausblick">{ausblickText(ausblick(plan, eintraege, jetzt), jetzt, { t, worte })}</p>
        </div>
      )}
      {plaetze.length > 0 && (
        <>
          <h3 className="ablauf-jetzt-titel ablauf-jetzt-titel--dran">{jemandDran ? t('jetztDran') : titelMitTag(tPlan('alsNaechstes'), andererTag && worte.tag(tagVon(plaetze[0].schritt.von)))}</h3>
          {plaetze.filter((platz) => !spaeter.includes(platz)).map(karte)}
        </>
      )}
      {griffe.length > 0 && (
        <ol className="ablauf-schritte ablauf-jetzt-schritte">
          {griffe.map((zeile) => (
            <AblaufSchritt
              key={zeile.schritt.kennung}
              schritt={zeile.schritt}
              text={nebenbeiText(zeile, jetzt, worte)}
              faellig
              werkzeug={worte}
              haken={onErledigt ? { an: false, onSchalte: () => onErledigt(zeile.schritt) } : null}
              onKochmodus={onKochmodus}
            />
          ))}
        </ol>
      )}
    </>
  );
  const bereitstellen = plaetze.filter(({ schritt }) => schritt.ereignis).map(({ schritt }) => <Bereitstellen key={schritt.kennung} ereignis={schritt.ereignis} worte={worte} />);
  const davorOffen = offene.length > 0 && (
    <div>
      <h3 className="ablauf-jetzt-titel">{tPlan('davorOffen')}</h3>
      <ol className="ablauf-schritte ablauf-jetzt-schritte">
        {offene.slice(-OFFENE_HOECHSTENS).map((schritt) => (
          <AblaufSchritt key={schritt.kennung} schritt={schritt} werkzeug={worte} haken={{ an: false, onSchalte: () => onErledigt(schritt) }} onKochmodus={onKochmodus} />
        ))}
      </ol>
    </div>
  );
  const laeuftUndFolgt = (
    <>
      {(laeuftAllein.length > 0 || jemandDran) && (
        <div>
          <h3 className="ablauf-jetzt-titel">{tKalender('laeuftAllein')}</h3>
          {laeuftAllein.length === 0 && <p className="ablauf-jetzt-nichts">{t('geradeNichts')}</p>}
          <ul className="ablauf-jetzt-liste ablauf-jetzt-liste--laeuft">
            {laeuftAllein.map(({ id, name, wann }) => (
              <li key={id}>
                <span className="ablauf-jetzt-was">{name}</span>
                <span className="ablauf-jetzt-rechts">{wann}</span>
              </li>
            ))}
          </ul>
        </div>
      )}
      {folgt.length > 0 && (
        <div>
          <h3 className="ablauf-jetzt-titel">{titelMitTag(t('danach'), folgtTag)}</h3>
          <ol className="ablauf-jetzt-liste">
            {folgt.map(({ id, um, name, person }) => (
              <li key={id}>
                <strong className="ablauf-jetzt-um">{zeit(um)}</strong>
                <span className="ablauf-jetzt-was">{name}</span>
                {person !== null && person !== undefined && <span className="ablauf-jetzt-rechts">{tKalender('person', { nr: person + 1 })}</span>}
              </li>
            ))}
          </ol>
        </div>
      )}
    </>
  );
  const unten = (
    <div className="ablauf-jetzt-unten">
      <h3 className="ablauf-jetzt-titel">{t(heute === 0 ? 'heuteAmTisch' : heute === -1 ? 'morgenAmTisch' : 'amTisch')}</h3>
      {zeiten}
      {einstellungen}
      <div className="ablauf-jetzt-mehr">
        {!klein && <Button variant="ghost" onClick={onAlleSchritte}>{t('alleSchritte')}</Button>}
        {hinweise.anzahl > 0 && <Button variant="ghost" onClick={() => setMitHinweisen(true)}>{t('hinweise', { anzahl: hinweise.anzahl })}</Button>}
      </div>
    </div>
  );
  return (
    <Rahmen
      {...rahmen}
      name={tKalender('jetzt')}
      kopf={zeitUndDran}
      mehr={(
        <>
          {spaeter.length > 0 && <div><h3 className="ablauf-jetzt-titel">{tPlan('alsNaechstes')}</h3>{spaeter.map(karte)}</div>}
          {bereitstellen}
          {davorOffen}
          {laeuftUndFolgt}
          {unten}
        </>
      )}
      text={lage === 'unten' ? (
        <>
          <div className="ablauf-jetzt-spalten">
            <div>{zeitUndDran}{bereitstellen}{davorOffen}</div>
            <div>{laeuftUndFolgt}</div>
          </div>
          {unten}
        </>
      ) : <>{zeitUndDran}{bereitstellen}{davorOffen}{laeuftUndFolgt}{unten}</>}
    />
  );
}
