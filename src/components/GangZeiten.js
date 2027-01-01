import { useMemo, useRef, useState } from 'react';
import Button from './Button';
import MenueKopfKnopf from './MenueKopfKnopf';
import UntenSheet from './UntenSheet';
import {
  MINUTEN_BIS_ERSTER_GANG,
  MINUTEN_JE_GANG,
  gaengeMitUhrzeit,
  gangVorVorgaenger,
  setzeZeit,
  startZeiten,
  uhrzeitAusMinuten,
  minutenAusUhrzeit,
  zeitFuerSektion,
  zeitenAusAnkunft,
  zuSpeichern,
} from '../utils/ablauf/gangZeiten';
import { abschnittAnzeige } from '../utils/menuSections';
import { formatiereDatum, formatiereUhrzeit } from '../i18n/format';
import { useSprache, useTexte } from '../contexts/SpracheContext';
import allgemeinTexte from '../i18n/texte/allgemein';
import festtafelTexte from '../i18n/texte/festtafel';
import menueAblaufTexte from '../i18n/texte/menueAblauf';
import './GangZeiten.css';

/**
 * Uhrzeit je Gang in der Menüansicht (Abendplaner Paket 10 PR 1, Tracker docs/vorhaben/abendplaner.md).
 * Wer das Menü bearbeiten darf, legt die Uhrzeiten im Sheet fest; alle anderen, auch Gäste auf der
 * Freigabe-Seite, sehen sie neben dem Namen des Gangs.
 */

const useUhr = () => {
  const t = useTexte(menueAblaufTexte);
  const { sprache } = useSprache();
  return (minuten) => t('uhr', { zeit: formatiereUhrzeit(minuten, sprache) });
};

/** Knopf in der Kopfleiste, solange das Menü noch keine Uhrzeit hat. `icon`: Button-Icon `menueUhrzeiten`. */
export function GangZeitenFestlegen({ menu, darfBearbeiten, icon, onOeffnen }) {
  const t = useTexte(menueAblaufTexte);
  const gaenge = gaengeMitUhrzeit(menu);
  if (!darfBearbeiten || gaenge.length === 0 || gaenge.some((gang) => zeitFuerSektion(menu, gang.sektionName) !== null)) return null;
  return <MenueKopfKnopf name={t('festlegen')} icon={icon} onClick={onOeffnen} stelle="menueansicht-uhrzeiten" />;
}

/** Uhrzeit neben dem Namen eines Gangs; für Bearbeiter ein Knopf, der das Sheet öffnet. */
export function GangZeit({ menu, sektionName, anzeigeName, darfBearbeiten, onOeffnen }) {
  const t = useTexte(menueAblaufTexte);
  const uhr = useUhr();
  const gaenge = gaengeMitUhrzeit(menu);
  if (!gaenge.some((gang) => gang.sektionName === sektionName)) return null;
  const beginn = zeitFuerSektion(menu, sektionName);
  // Ein später ergänzter Gang hat noch keine; ohne eine einzige Uhrzeit steht nur der Knopf in der Kopfleiste
  const fehlt = beginn === null && gaenge.some((gang) => zeitFuerSektion(menu, gang.sektionName) !== null);
  if (beginn === null && !(fehlt && darfBearbeiten)) return null;
  const text = fehlt ? t('zeitFehlt') : uhr(beginn);
  if (!darfBearbeiten) return <p className="gang-zeit">{text}</p>;
  return (
    <Button
      className={`gang-zeit gang-zeit--knopf${fehlt ? ' gang-zeit--fehlt' : ''}`}
      aria-label={t('aendern', { gang: anzeigeName, zeit: text })}
      onClick={onOeffnen}
    >
      {text}
    </Button>
  );
}

const gleich = (a, b) => a.length === b.length && a.every((zeit, i) => zeit === b[i]);

/**
 * @param {object} props
 * @param {Object} props.menu
 * @param {Object|null} props.event - verknüpftes Event, wenn der Nutzer es lesen darf
 * @param {function(Array|null): void} props.onSpeichern - Wert für `gangZeiten`
 * @param {function(): void} props.onClose
 */
export function GangZeitenSheet({ menu, event = null, onSpeichern, onClose }) {
  const t = useTexte(menueAblaufTexte);
  const tFesttafel = useTexte(festtafelTexte);
  const tAllgemein = useTexte(allgemeinTexte);
  const { sprache } = useSprache();
  const uhr = useUhr();
  const gaenge = useMemo(() => gaengeMitUhrzeit(menu), [menu]);
  const start = useMemo(() => startZeiten(menu, gaenge, event), [menu, gaenge, event]);
  // Erst eine Eingabe löst den Startwert ab: Lädt das Event nach, erscheint sein Vorschlag noch
  const [eingabe, setEingabe] = useState(null);
  const standVorEingabe = useRef(null); // siehe setzeZeit
  const zeiten = eingabe ?? start.zeiten;

  const ankunft = minutenAusUhrzeit(event?.startTime);
  const vorschlag = zeitenAusAnkunft(gaenge.length, event?.startTime);
  const kommtAusEvent = vorschlag !== null && gleich(vorschlag, zeiten) && (start.ausEvent || eingabe !== null);
  const teilweise = zeiten.some((zeit) => zeit === null) && zeiten.some((zeit) => zeit !== null);
  const vorVorgaenger = gangVorVorgaenger(zeiten);
  const tag = (datum) => formatiereDatum(`${datum}T00:00:00`, sprache, { day: 'numeric', month: 'long' });
  const datumWeichtAb = Boolean(vorschlag && event.date && menu.menuDate && event.date !== menu.menuDate);

  const nameVon = (gang) => abschnittAnzeige(gang.sektionName, tFesttafel);

  return (
    <UntenSheet
      titel={t('titel')}
      onClose={onClose}
      className="gang-zeiten-sheet"
      fuss={(
        <Button variant="primary" disabled={teilweise} onClick={() => onSpeichern(zuSpeichern(gaenge, zeiten))}>
          {tAllgemein('speichern')}
        </Button>
      )}
    >
      <p className="gang-zeiten-text">
        {kommtAusEvent
          ? t('ausEvent', { zeit: uhr(ankunft), bisErster: MINUTEN_BIS_ERSTER_GANG, jeGang: MINUTEN_JE_GANG })
          : t('erklaerung')}
      </p>
      {datumWeichtAb && (
        <p className="gang-zeiten-text">{t('datumWeichtAb', { event: tag(event.date), menue: tag(menu.menuDate) })}</p>
      )}
      <ul className="gang-zeiten-liste">
        {gaenge.map((gang, i) => (
          <li key={gang.sektionName}>
            <label className="gang-zeiten-zeile">
              <span className="gang-zeiten-name">
                {nameVon(gang)}
                {zeiten[i] !== null && zeiten[i] >= 1440 && <span className="gang-zeiten-tag">{t('naechsterTag')}</span>}
              </span>
              <input
                type="time"
                value={uhrzeitAusMinuten(zeiten[i])}
                aria-label={t('uhrzeitFuer', { gang: nameVon(gang) })}
                onFocus={() => { standVorEingabe.current = zeiten; }}
                onBlur={() => { standVorEingabe.current = null; }}
                onChange={(e) => setEingabe(setzeZeit(standVorEingabe.current ?? zeiten, i, minutenAusUhrzeit(e.target.value)))}
              />
            </label>
          </li>
        ))}
      </ul>
      {teilweise && <p className="gang-zeiten-text" role="status">{t('unvollstaendig')}</p>}
      {vorVorgaenger >= 0 && (
        <p className="gang-zeiten-text" role="status">{t('reihenfolge', { gang: nameVon(gaenge[vorVorgaenger]) })}</p>
      )}
      {vorschlag && !gleich(vorschlag, zeiten) && (
        <Button onClick={() => setEingabe(vorschlag)}>{t('vomEvent', { zeit: uhr(ankunft) })}</Button>
      )}
    </UntenSheet>
  );
}
