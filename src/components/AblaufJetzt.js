import { useMemo, useState } from 'react';
import useAbhaken from './AblaufAbhaken';
import { KochmodusKnopf } from './AblaufNaechstes';
import AblaufSchritt from './AblaufSchritt';
import Button from './Button';
import ChevronRightIcon from './icons/ChevronRightIcon';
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
 * Der Bereich neben dem Kalender auf dem Tablet (AblaufTag.js): wie spät es ist, was jetzt dran ist, was allein läuft und was danach
 * kommt. Ist im Kalender ein Schritt angetippt, steht hier alles zu ihm, auf Wunsch auch, was zum ganzen Plan zu sagen ist.
 * Aussehen in AblaufJetzt.css.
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

/** Der Schritt, an dem jemand gerade ist, in der vollen Farbe seines Gangs; was erst noch kommt, heller */
function Dran({ platz: { person, laeuft, schritt }, jetzt, farbe, worte, onErledigt, onKochmodus }) {
  const t = useTexte(tagTexte);
  const { t: tPlan, uhr, dauer, titelVon } = worte;
  const { titel, details, hinweise } = schrittText(schritt, worte);
  const mitEnde = ['arbeit', 'ereignis'].includes(schritt.art);
  const mitTopf = Boolean(onKochmodus && titelVon(schritt.gericht));
  return (
    <div className={`ablauf-dran${laeuft ? ' ablauf-dran--laeuft' : ''}`} style={{ '--farbe': farbe }} role="group" aria-label={person === null ? titel : tPlan('platz', { nr: person + 1 })}>
      <p className="ablauf-dran-kopf">
        <span className="ablauf-dran-wer">{person === null ? laeuft && mitEnde && t('bis', { zeit: uhr(schritt.bis) }) : tPlan('platz', { nr: person + 1 })}</span>
        <strong className="ablauf-dran-noch">{!laeuft ? tPlan('abZeit', { zeit: uhr(schritt.von) }) : mitEnde ? t('noch', { dauer: dauer(schritt.bis - jetzt) }) : tPlan('jetztKurz')}</strong>
      </p>
      <p className="ablauf-dran-name">{titel}</p>
      {hinweise.map((hinweis) => <p key={hinweis} className="ablauf-dran-hinweis">{hinweis}</p>)}
      <div className="ablauf-dran-fuss">
        <span className="ablauf-dran-details">{details.join(' · ')}</span>
        <span className="ablauf-dran-knoepfe">
          {mitTopf && (
            <Button className="ablauf-dran-topf" icon={<TopfIcon />} title={tPlan('kochmodus')} aria-label={tPlan('kochmodusWas', { schritt: titel })} onClick={() => onKochmodus(schritt)} />
          )}
          {onErledigt && <Button className="ablauf-dran-erledigt" aria-label={tPlan('erledigtWas', { schritt: titel })} onClick={() => onErledigt(schritt)}>{tPlan('erledigt')}</Button>}
        </span>
      </div>
    </div>
  );
}

/** Alles zu einem Eintrag des Kalenders. Ein Tipp auf einen Wert öffnet das Fenster, in dem er sich ändern lässt. */
function Einzelheiten({ eintrag, schritte, person, minuten, aenderbar, laeuft, worte, onAendern, onKochmodus }) {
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
    { name: tKalender('tag'), wert: tag(tagVon(von)), fest: laeuft },
    person !== null && { name: t('wer'), wert: tKalender('person', { nr: person + 1 }), fest: laeuft },
  ].filter(Boolean);
  return (
    <>
      <h3 className="ablauf-einzeln-name">{terminName(eintrag, worte)}</h3>
      {titelVon(gericht) && <p className="ablauf-einzeln-gericht">{titelVon(gericht)}</p>}
      {!['schritt', 'ereignis'].includes(art) && <p className="ablauf-einzeln-text">{tKalender('gehoertZu', { schritt: kurz(abschnitt) })}</p>}
      {eigener?.[1].details.length > 0 && <p className="ablauf-einzeln-text">{eigener[1].details.join(' · ')}</p>}
      {texte.flatMap(([, { hinweise }]) => hinweise).map((hinweis) => <p key={hinweis} className="ablauf-einzeln-text ablauf-einzeln-text--wichtig">{hinweis}</p>)}
      {zeile.puffer > 0 && <p className="ablauf-einzeln-text">{tKalender('reserve', { dauer: dauer(zeile.puffer) })}</p>}
      <dl className="ablauf-einzeln-werte">
        {werte.map(({ name, wert, fest }) => (
          <div key={name} className="ablauf-einzeln-wert">
            <dt>{name}</dt>
            <dd>{aenderbar && !fest ? <Button aria-label={t('aendern', { name, wert })} onClick={onAendern}>{wert}</Button> : wert}</dd>
          </div>
        ))}
      </dl>
      {eigener && <KochmodusKnopf schritt={eigener[0]} werkzeug={worte} onKochmodus={onKochmodus} />}
    </>
  );
}

/**
 * @param {object} props
 * @param {object} props.plan
 * @param {object} props.stand - useAblaufStand
 * @param {number|null} props.jetzt - in den Minuten des Plans
 * @param {string|null} props.uhrzeit - null ohne Datum am Menü
 * @param {number|null} props.heute - Tag wie in tagVon
 * @param {object} props.haken - useAblaufHaken
 * @param {boolean} props.darfHaken
 * @param {object|null} props.auswahl - angetippter Eintrag
 * @param {Array<object>} props.schritte - was zu ihm gehört
 * @param {number|null} props.minuten - seine Dauer, wo sie sich ändern lässt
 * @param {boolean} props.aenderbar
 * @param {function(): void} props.onAendern
 * @param {function(): void} props.onZurueck
 * @param {React.ReactNode} props.zeiten - Uhrzeiten der Gänge
 * @param {{anzahl: number, inhalt: React.ReactNode}} props.hinweise - zum ganzen Plan
 * @param {function(?string): string} props.gangFarbe
 * @param {function(): void} props.onAlleSchritte
 * @param {function(object): void} [props.onKochmodus]
 */
export default function AblaufJetzt({
  plan, stand, jetzt, uhrzeit, heute, haken, darfHaken, auswahl, schritte, minuten, aenderbar, onAendern, onZurueck,
  zeiten, hinweise, gangFarbe, onAlleSchritte, onKochmodus = null,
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
  const onErledigt = darfHaken ? erledige : null;

  const jemandDran = plaetze.some(({ laeuft }) => laeuft) || griffe.length > 0;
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
  // Alles von einem Tag: Uhrzeiten von heute und morgen untereinander läsen sich falsch
  const folgt = kommt.filter(({ um }) => tagVon(um) === tagVon(kommt[0].um)).slice(0, DANACH_HOECHSTENS);
  const folgtTag = folgt.length > 0 && heute !== null && !andererTag && tagVon(folgt[0].um) !== heute ? worte.tag(tagVon(folgt[0].um)) : null;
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
  if (auswahl) {
    return (
      <aside className="ablauf-jetzt" aria-label={terminName(auswahl, worte)}>
        {zurueck(onZurueck)}
        <Einzelheiten
          key={auswahl.id}
          eintrag={auswahl}
          schritte={schritte}
          person={zuZweit && auswahl.haende && !auswahl.beide ? personen.get(auswahl.id) : null}
          minuten={minuten}
          aenderbar={aenderbar}
          laeuft={uhrLaeuft && auswahl.von < jetzt}
          worte={worte}
          onAendern={onAendern}
          onKochmodus={onKochmodus}
        />
        {meldung}
      </aside>
    );
  }
  if (mitHinweisen) {
    return (
      <aside className="ablauf-jetzt" aria-label={t('zumPlan')}>
        {zurueck(() => setMitHinweisen(false))}
        <h3 className="ablauf-einzeln-name">{t('zumPlan')}</h3>
        {hinweise.inhalt}
      </aside>
    );
  }
  return (
    <aside className="ablauf-jetzt" aria-label={tKalender('jetzt')}>
      {uhrzeit !== null && <p className="ablauf-jetzt-uhr">{uhrzeit}</p>}
      {jetzt !== null && <p className="ablauf-jetzt-ausblick">{ausblickText(ausblick(plan, eintraege, jetzt), jetzt, { t, worte })}</p>}

      {plaetze.length > 0 && (
        <>
          <h3 className="ablauf-jetzt-titel">{jemandDran ? t('jetztDran') : [tPlan('alsNaechstes'), andererTag && worte.tag(tagVon(plaetze[0].schritt.von))].filter(Boolean).join(': ')}</h3>
          {plaetze.map((platz) => (
            <Dran
              key={platz.person ?? 'alle'}
              platz={platz}
              jetzt={jetzt}
              farbe={platz.schritt.art === 'ereignis' ? 'var(--color-ablauf-ereignis)' : gangFarbe(platz.schritt.gang ?? plan.rezepte[platz.schritt.gericht]?.gang)}
              worte={worte}
              onErledigt={onErledigt}
              onKochmodus={onKochmodus}
            />
          ))}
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
      {offene.length > 0 && (
        <>
          <h3 className="ablauf-jetzt-titel">{tPlan('davorOffen')}</h3>
          <ol className="ablauf-schritte ablauf-jetzt-schritte">
            {offene.slice(-OFFENE_HOECHSTENS).map((schritt) => (
              <AblaufSchritt key={schritt.kennung} schritt={schritt} werkzeug={worte} haken={{ an: false, onSchalte: () => onErledigt(schritt) }} onKochmodus={onKochmodus} />
            ))}
          </ol>
        </>
      )}
      {(laeuftAllein.length > 0 || jemandDran) && (
        <>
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
        </>
      )}
      {folgt.length > 0 && (
        <>
          <h3 className="ablauf-jetzt-titel">{[t('danach'), folgtTag].filter(Boolean).join(': ')}</h3>
          <ol className="ablauf-jetzt-liste">
            {folgt.map(({ id, um, name, person }) => (
              <li key={id}>
                <strong className="ablauf-jetzt-um">{zeit(um)}</strong>
                <span className="ablauf-jetzt-was">{name}</span>
                {person !== null && person !== undefined && <span className="ablauf-jetzt-rechts">{tKalender('person', { nr: person + 1 })}</span>}
              </li>
            ))}
          </ol>
        </>
      )}
      <div className="ablauf-jetzt-unten">
        <h3 className="ablauf-jetzt-titel">{t(heute === 0 ? 'heuteAmTisch' : heute === -1 ? 'morgenAmTisch' : 'amTisch')}</h3>
        {zeiten}
        <div className="ablauf-jetzt-mehr">
          <Button variant="ghost" onClick={onAlleSchritte}>{t('alleSchritte')}</Button>
          {hinweise.anzahl > 0 && <Button variant="ghost" onClick={() => setMitHinweisen(true)}>{t('hinweise', { anzahl: hinweise.anzahl })}</Button>}
        </div>
      </div>
      {meldung}
    </aside>
  );
}
