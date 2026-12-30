import { useEffect, useMemo, useState } from 'react';
import { AufgabeSheet } from './AblaufAufgabe';
import { DAUER_HOECHSTENS, dauerStand, useDauer } from './AblaufDauer';
import { SchrittSheet } from './AblaufSheets';
import UndoSnackbar from './UndoSnackbar';
import useKalenderZiehen from '../hooks/useKalenderZiehen';
import { ohnePlatz, tageZumPlanen } from '../utils/ablauf/eigenes';
import { baueEintraege, istBeweglich, tageZurWahl, verteile, zeitraum } from '../utils/ablauf/kalender';
import { absageText, erfolgText, terminName } from '../utils/ablauf/kalenderTexte';
import { baueSchritte } from '../utils/ablauf/planAnsicht';
import { schluessel } from '../utils/ablauf/schluessel';
import { useTexte } from '../contexts/SpracheContext';
import allgemeinTexte from '../i18n/texte/allgemein';
import dauerTexte from '../i18n/texte/ablaufDauer';
import kalenderTexte from '../i18n/texte/ablaufKalender';

/**
 * Was beide Kalender des Ablaufs gemeinsam haben, der mit einer Zeitachse über alle Tage (AblaufKalender.js) und die Tagesansicht auf
 * Tablet und Handy (AblaufTag.js): was im Plan steht (useAblaufStand), und alles, was sich daran ändern lässt, samt Meldungen und Fenstern
 * (useAblaufAendern). Der Planer rechnet jede Änderung nach (useAblaufKalender). Wo etwas steht, weiß nur die Ansicht.
 */

/** Pixel je Minute, vom ganzen Tag auf einen Blick bis groß genug für jeden Handgriff */
export const MASSSTAEBE = [1.5, 2.6, 4.2, 6.4];
/**
 * Was sich die Kalender merken, auch wenn jemand zwischendurch „Als Nächstes“ ansieht. `blatt`: welches Fenster offen ist. Nur in der
 * Tagesansicht: `tag`, den jemand gewählt hat, null: der von heute; `auswahl`: angetippter Eintrag; `jetztOffen`: Ist „Jetzt“ auf dem
 * Handy aufgeklappt?
 */
export const KALENDER_ANFANG = { mass: 2, hilfe: true, blatt: null, tag: null, auswahl: null, jetztOffen: false };
export const SPALTEN_LUECKE_PX = 5;
/** So hoch steht der Name eines Gangs da */
export const SCHILD_PX = 18;
const GANGFARBEN = 5;
const NEUES_RASTER = 15;
/** So lange nach seinem Ende kann ein Schritt noch dauern, wenn ihn niemand abgehakt hat */
const DAUERT_NOCH_MINUTEN = 30;
const MELDUNG_MS = 9000;
const ABSAGE_MS = 14000;

const klemme = (wert, von, bis) => Math.min(bis, Math.max(von, wert));

/** Farbe eines Gangs nach seiner Stelle im Menü; -1: gehört zu keinem */
export const gangFarbe = (stelle) => (stelle < 0 ? 'var(--color-text-muted)' : `var(--color-ablauf-gang-${(stelle % GANGFARBEN) + 1})`);

/** Beide Personen haben eine Spalte, die zweite steht rechts daneben. */
export const verschiebung = (person, oben) => `translate3d(${person > 0 ? `calc(100% + ${SPALTEN_LUECKE_PX}px)` : 0}, ${oben}px, 0)`;

/** Der Name eines Gangs weicht Blöcken aus, die in seinen Beginn hineinragen: So weit steht er unter der Linie. */
export function schildLage({ beginn, tischBis }, eintraege, { oben, hoeheVon }) {
  let lage = 0;
  for (const x of eintraege.filter(({ haende }) => haende)) {
    const ab = oben(x.ab) - oben(beginn);
    if (ab < lage + SCHILD_PX && ab + hoeheVon(x) > lage) lage = ab + hoeheVon(x);
  }
  return lage + SCHILD_PX <= oben(tischBis) - oben(beginn) ? lage : 0;
}

/**
 * @param {object} parameter
 * @param {object} parameter.plan
 * @param {number|null} parameter.jetzt - in den Minuten des Plans
 * @param {object} parameter.werkzeug - siehe planTexte.js und kalenderTexte.js
 * @param {boolean} parameter.darfPlanen
 */
export function useAblaufStand({ plan, jetzt, werkzeug, darfPlanen }) {
  const t = useTexte(kalenderTexte);
  const worte = useMemo(() => ({ ...werkzeug, tKalender: t }), [werkzeug, t]);
  const eintraege = useMemo(() => baueEintraege(plan), [plan]);
  const schritte = useMemo(() => baueSchritte(plan), [plan]);
  /** Läuft der Abend, gilt die Uhr; nach dem letzten Gang ist alles wieder frei. */
  const uhrLaeuft = jetzt !== null && jetzt < Math.max(...plan.gaenge.map(({ beginn }) => beginn));
  const tageDavor = darfPlanen ? tageZumPlanen(plan, uhrLaeuft ? jetzt : null) : 0;
  const bereich = useMemo(() => zeitraum(plan, tageDavor), [plan, tageDavor]);
  const zuZweit = plan.personen === 2;
  const personen = useMemo(() => (zuZweit ? verteile(eintraege, plan.wer) : new Map()), [zuZweit, eintraege, plan]);
  // Im DOM bleibt die Reihenfolge vom Öffnen: Rückte ein Block darin um, verlöre er Übergang und Fokus. Neues steht hinten.
  const [reihe] = useState(() => new Map(eintraege.map(({ id }, i) => [id, i])));
  const platzInDerReihe = ({ id }) => reihe.get(id) ?? reihe.size;
  return {
    worte,
    eintraege,
    schritte,
    uhrLaeuft,
    tageDavor,
    bereich,
    zuZweit,
    personen,
    imDom: [...eintraege].sort((a, b) => platzInDerReihe(a) - platzInDerReihe(b) || (a.id < b.id ? -1 : 1)),
    farbeVon: ({ art, gang }) => (art === 'ereignis' ? 'var(--color-ablauf-ereignis)' : gangFarbe(plan.gaenge.findIndex(({ id }) => id === gang))),
  };
}

/**
 * @param {object} parameter
 * @param {object} parameter.plan
 * @param {object} parameter.stand - useAblaufStand
 * @param {object} parameter.kalender - useAblaufKalender
 * @param {number|null} parameter.jetzt
 * @param {boolean} parameter.darfPlanen
 * @param {function(string): boolean} parameter.darfMerken - darf dieser Mensch Dauern in diesem Rezept festhalten?
 * @param {boolean} parameter.veraltet - passt der Plan nicht mehr zum Menü?
 * @param {object} parameter.zustand - KALENDER_ANFANG
 * @param {function(object): void} parameter.setze - ändert Teile von `zustand`
 * @param {{rolleRef: object, flaecheRef: object, uhrRef: object, oben: function, minuteAn: function, zeitraum: object, kopfHoehe: number,
 *   zeit: function}} parameter.lage - siehe useKalenderZiehen; `flaecheRef`: die Fläche der Blöcke
 * @param {function(object): void} [parameter.onTippen] - statt des Fensters
 * @param {string|false} [parameter.hilfeMehr] - noch ein Satz zur Hilfe beim ersten Mal
 * @returns {object} `blick`: { id } dieses Eintrags soll nach der Änderung zu sehen sein; `fenster`: Meldungen und Fenster zum Einsetzen
 */
export function useAblaufAendern({ plan, stand, kalender, jetzt, darfPlanen, darfMerken, veraltet, zustand, setze, lage, onTippen, hilfeMehr = false }) {
  const t = useTexte(kalenderTexte);
  const tAllgemein = useTexte(allgemeinTexte);
  const tDauer = useTexte(dauerTexte);
  const { worte, eintraege, schritte, uhrLaeuft, bereich, zuZweit, personen } = stand;
  const { flaecheRef, minuteAn, zeitraum: sichtbar } = lage;
  const [abgelegt, setAbgelegt] = useState(null); // { id, von, bis, person }: losgelassen, der Planer rechnet noch
  const [meldung, setMeldung] = useState(null); // { text, fuer, knopf, nimm?, seit }; `fuer` null: gilt für jeden Plan
  const [blick, setBlick] = useState(null);

  const hatBegonnen = ({ von }) => uhrLaeuft && von < jetzt;
  const istVorbei = ({ id, bis }) => uhrLaeuft && bis + (kalender.fertig.has(id) ? 0 : DAUERT_NOCH_MINUTEN) <= jetzt;
  const standVon = (eintrag) => dauerStand(eintrag, kalender.minutenVon(eintrag.wen), uhrLaeuft ? jetzt : null);

  useEffect(() => {
    if (!meldung) return undefined;
    const ende = setTimeout(() => setMeldung(null), meldung.nimm ? ABSAGE_MS : MELDUNG_MS);
    return () => clearTimeout(ende);
  }, [meldung]);

  /** Eine Meldung gehört zu dem Plan, zu dem sie entstand; ändert er sich, ist sie weg. */
  const melde = (text, { fuer = plan.berechnetAm, knopf = 'verstanden', nimm = null } = {}) => setMeldung({ text, fuer, knopf, nimm, seit: Date.now() });
  const sperrgrund = veraltet ? t('erstNeu') : !kalender.bereit ? t('ohneAblaeufe') : null;

  /** @param {object|null} getan - Antwort aus useAblaufKalender; null: Es gilt schon ein neuerer Plan; ohne `plan` ist nichts rückgängig zu machen */
  const meldeGetan = (getan, text) => {
    if (getan?.plan) melde(text, { fuer: getan.plan.berechnetAm, knopf: 'zurueck' });
    else melde(getan ? text : t('inzwischen'), { fuer: null });
  };
  const dauer = useDauer({ plan, kalender, worte, melde: meldeGetan });
  const melderErfolg = (eintrag, von, getan) => {
    setBlick({ id: eintrag.id });
    meldeGetan(getan, getan && erfolgText(eintrag, von, { vorher: plan, nachher: getan.plan, bewegt: getan.bewegt }, worte));
  };

  const wunschVon = (eintrag, person) => (zuZweit && person !== null && person !== (personen.get(eintrag.id) ?? person) ? kalender.wunschFuer(eintrag.id, person) : undefined);
  const verschiebe = async (eintrag, { von, person }) => {
    const wunsch = wunschVon(eintrag, person);
    setze({ hilfe: false });
    if (von === eintrag.von) {
      if (!wunsch) return;
      meldeGetan(kalender.gibAn(eintrag.id, person), t('getauscht', { name: terminName(eintrag, worte), nr: person + 1 }));
      return;
    }
    setAbgelegt({ id: eintrag.id, von, bis: von + eintrag.bis - eintrag.von, person: person ?? 0 });
    const antwort = await kalender.verschiebe(eintrag.wen, von, { wunsch });
    setAbgelegt(null);
    if (!antwort || antwort.ok) melderErfolg(eintrag, von, antwort);
    else {
      const [statt] = antwort.nimm;
      melde(absageText(antwort.grund, { eintrag, von, eintraege }, worte), {
        nimm: statt && { von: statt.von, tun: () => melderErfolg(eintrag, statt.von, statt.uebernimm()) },
      });
    }
  };

  /** Das Ende lässt sich ziehen, auch wenn der Schritt schon läuft. */
  const istDehnbar = (eintrag) => darfPlanen && !sperrgrund && istBeweglich(eintrag) && !istVorbei(eintrag);
  const dehne = async (eintrag, minuten) => {
    const { id, wen, von, bis } = eintrag;
    setze({ hilfe: false });
    setAbgelegt({ id, von, bis: bis + minuten - kalender.minutenVon(wen), person: personen.get(id) ?? 0 });
    await dauer.aendere(eintrag, { minuten });
    setAbgelegt(null);
  };

  const oeffne = onTippen ?? (({ id }) => setze({ blatt: { id } }));
  const { gezogen, druecke, warZiehen } = useKalenderZiehen({
    rolleRef: lage.rolleRef,
    uhrRef: lage.uhrRef,
    oben: lage.oben,
    minuteAn,
    zeitraum: sichtbar,
    kopfHoehe: lage.kopfHoehe,
    zeit: lage.zeit,
    dauer: worte.dauer,
    darfZiehen: (eintrag, amRand) => {
      if (kalender.rechnet) return false;
      const grund = sperrgrund ?? (!amRand && hatBegonnen(eintrag) ? t('schonBegonnen') : null);
      if (grund) {
        melde(grund);
        return false;
      }
      setMeldung(null);
      kalender.vergissBewegt();
      return true;
    },
    frageSpielraum: ({ wen }) => kalender.spielraum(wen),
    onAblegen: verschiebe,
    onDehnen: dehne,
    onTippen: oeffne,
  });

  const eintragAn = (ziel) => {
    const el = ziel.closest('[data-id]');
    return { el, eintrag: el && eintraege.find(({ id }) => id === el.dataset.id) };
  };
  const beimDruecken = (event) => {
    const { el, eintrag } = eintragAn(event.target);
    const amRand = Boolean(event.target.closest('[data-griff]'));
    druecke(event, eintrag && darfPlanen && istBeweglich(eintrag) ? {
      eintrag, el, person: personen.get(eintrag.id) ?? 0, wechselbar: zuZweit && eintrag.haende && !eintrag.beide, luecke: SPALTEN_LUECKE_PX, amRand,
      ...(amRand ? { dauern: { geplant: kalender.minutenVon(eintrag.wen), mindestens: standVon(eintrag).laeuftSeit + 1, hoechstens: DAUER_HOECHSTENS } } : {}),
    } : null);
  };
  const beimKlicken = (event) => {
    const { eintrag } = eintragAn(event.target);
    const mitTastatur = event.detail === 0;
    if (!mitTastatur && warZiehen()) return;
    if (eintrag) oeffne(eintrag);
    else if (darfPlanen && !sperrgrund) {
      const minuten = minuteAn(event.clientY - flaecheRef.current.getBoundingClientRect().top);
      setze({ blatt: { neu: true, von: klemme(Math.floor(minuten / NEUES_RASTER) * NEUES_RASTER, sichtbar.von, sichtbar.bis - NEUES_RASTER) } });
    }
  };

  // Fenster zu einem Schritt oder einer Aufgabe
  const { blatt } = zustand;
  const offen = blatt?.id ? eintraege.find(({ id }) => id === blatt.id) : null;
  const ereignis = offen?.ereignis ?? (blatt?.ereignis && ohnePlatz(plan).find(({ id }) => id === blatt.ereignis)) ?? null;
  const verschwunden = Boolean(blatt) && !blatt.neu && !offen && !ereignis;
  useEffect(() => { if (verschwunden) setze({ blatt: null }); }, [verschwunden, setze]);
  const schliesseBlatt = () => {
    setze({ blatt: null });
    if (offen) [...flaecheRef.current.querySelectorAll('[data-id]')].find((el) => el.dataset.id === offen.id)?.focus({ preventScroll: true });
  };
  const uebernimmSchritt = async ({ von, person, minuten, merken }) => {
    schliesseBlatt();
    if (minuten === kalender.minutenVon(offen.wen)) {
      await verschiebe(offen, { von, person });
      if (merken) await dauer.aendere(offen, { minuten, merken });
      return;
    }
    setze({ hilfe: false });
    await dauer.aendere(offen, { minuten, merken }, { von: von === offen.von ? null : von, wunsch: wunschVon(offen, person) });
  };
  const loese = (eintrag) => {
    schliesseBlatt();
    meldeGetan(kalender.loese(eintrag.wen), t('wiederFrei', { name: terminName(eintrag, worte) }));
  };
  const schritteZu = (eintrag) => schritte.filter((schritt) => {
    if (eintrag.art === 'vorheizen') return schritt.art === 'vorheizen' && schritt.schluessel === schluessel(eintrag.wen);
    if (eintrag.art === 'aufwaermen') return schritt.aufwaermen && schritt.schluessel === `${schluessel(eintrag.wen)}|warm` && schritt.von >= eintrag.von && schritt.von <= eintrag.bis;
    return schritt.schluessel === eintrag.id;
  });
  const istAenderbar = (eintrag) => darfPlanen && istBeweglich(eintrag) && !sperrgrund && !istVorbei(eintrag);

  const eigenes = Boolean(plan.fest?.length) || (plan.ereignisse ?? []).some(({ automatisch }) => !automatisch);
  const sichtbareMeldung = meldung && [null, plan.berechnetAm].includes(meldung.fuer) ? meldung : null;
  const hilfe = !sichtbareMeldung && !blatt && zustand.auswahl === null && !zustand.jetztOffen && zustand.hilfe && darfPlanen && kalender.bereit && !eigenes;
  const mitFinger = typeof window.matchMedia === 'function' && window.matchMedia('(pointer: coarse)').matches;

  const fenster = (
    <>
      {sichtbareMeldung && (
        <UndoSnackbar
          key={sichtbareMeldung.text}
          art={!sichtbareMeldung.nimm && sichtbareMeldung.knopf === 'zurueck' ? 'zurueck' : 'hinweis'}
          dauer={MELDUNG_MS}
          seit={sichtbareMeldung.seit}
          mehrzeilig
          message={sichtbareMeldung.text}
          actionLabel={sichtbareMeldung.nimm ? t('nehmen', { zeit: worte.uhrMitTag(sichtbareMeldung.nimm.von) }) : sichtbareMeldung.knopf === 'zurueck' ? tAllgemein('rueckgaengig') : t('verstanden')}
          onUndo={() => {
            setMeldung(null);
            if (sichtbareMeldung.nimm) sichtbareMeldung.nimm.tun();
            else if (sichtbareMeldung.knopf === 'zurueck') kalender.zurueck();
          }}
        />
      )}
      {hilfe && <UndoSnackbar mehrzeilig message={[t(mitFinger ? 'hilfeFinger' : 'hilfeMaus'), hilfeMehr].filter(Boolean).join(' ')} actionLabel={t('verstanden')} onUndo={() => setze({ hilfe: false })} />}

      {offen && !offen.ereignis && (
        <SchrittSheet
          key={[offen.id, offen.von, kalender.minutenVon(offen.wen)].join('|')}
          eintrag={offen}
          schritte={schritteZu(offen)}
          person={zuZweit && offen.haende ? personen.get(offen.id) : null}
          tage={tageZurWahl(bereich)}
          bereich={bereich}
          aenderbar={istAenderbar(offen)}
          hinweis={darfPlanen && istBeweglich(offen) ? sperrgrund ?? (istVorbei(offen) ? tDauer('schonVorbei') : null) : null}
          stand={istBeweglich(offen) && kalender.bereit ? standVon(offen) : null}
          berechnet={kalender.berechnet(offen.wen)}
          darfMerken={darfMerken(offen.gericht)}
          spielraum={kalender.spielraum}
          worte={worte}
          onUebernehmen={uebernimmSchritt}
          onLoesen={() => loese(offen)}
          onClose={schliesseBlatt}
        />
      )}
      {(ereignis || blatt?.neu) && (
        <AufgabeSheet
          key={ereignis ? JSON.stringify([ereignis.id, ereignis.von, ereignis.bis, ereignis.minuten, ereignis.bezug]) : 'neu'}
          ereignis={ereignis}
          von={blatt.von}
          plan={plan}
          eintraege={eintraege}
          bereich={bereich}
          jetzt={uhrLaeuft ? jetzt : null}
          kalender={kalender}
          dauer={dauer}
          aenderbar={darfPlanen && !sperrgrund}
          hinweis={darfPlanen ? sperrgrund : null}
          worte={worte}
          onErfolg={(...erfolg) => { setze({ hilfe: false }); melderErfolg(...erfolg); }}
          onGeloescht={meldeGetan}
          onClose={schliesseBlatt}
        />
      )}
      {dauer.fenster}
    </>
  );

  // Kommt eine Meldung von woanders, macht die alte Platz. Zurück geht es weiter mit dem Knopf im Kopf.
  const raeumeMeldung = () => {
    setMeldung(null);
    if (zustand.hilfe) setze({ hilfe: false });
  };

  return { abgelegt, blick, gezogen, beimDruecken, beimKlicken, hatBegonnen, istDehnbar, istAenderbar, schritteZu, raeumeMeldung, fenster };
}
