/**
 * Wörter zu den Schritten, Blöcken und Hinweisen eines Plans (planAnsicht.js) für die Ansicht „Ablauf“
 * (src/components/MenueAblauf.js). `werkzeug` bündelt, was dafür gebraucht wird:
 *   t               Texte aus src/i18n/texte/ablaufplan.js
 *   tProfil         Texte aus src/i18n/texte/ablauf.js (Geräte)
 *   uhr(minuten)    „19:30 Uhr“
 *   dauer(minuten)  „1 Std. 22 Min.“
 *   zahl(wert)      Zahl in der Sprache der App
 *   titelVon(id)    Titel des Rezepts, null wenn der Betrachter es nicht lesen darf
 *   kurz(abschnitt) Kurztext in der Sprache der App
 *   ergebnis(abschnitt, id) was danach daliegt, in der Sprache der App, `id` das Rezept; null, wenn es keinen Namen dafür gibt
 *   gangName(gang)  Name des Gangs in der Sprache der App
 *   bereitZurMise(id)  was für diese Mise en Place bereitstehen muss (miseListe.js)
 */
import { geraetText } from '../ablaufprofil/anzeige';
import { istMise } from './miseListe';

const HEIZEN = { grill: 'heizenGrill', pizzaofen: 'heizenPizzaofen' };
const RAUS = { ofen: 'rausOfen', pizzaofen: 'rausPizzaofen', grill: 'rausGrill', herd: 'rausHerd', kuehlschrank: 'rausKuehlschrank' };
const GRIFF = { vom_herd: 'rausHerd', abseihen: 'abseihen', kalt_stellen: 'kaltStellen', bepinseln: 'bepinseln', umruehren: 'umruehren' };
// „Ofen 180 °C“ bzw. „Kühlschrank“ sagt beim Hineinstellen schon alles.
const SAGT_DAS_GERAET = ['einschieben', 'kalt_stellen'];

/** „Ofen vorheizen“ */
export const heizText = ({ geraet }, t) => t(HEIZEN[geraet] || 'heizen');
const griffText = (griff, geraet, t) => t(GRIFF[griff] || (griff === 'herausnehmen' && RAUS[geraet]) || 'raus');

const nurText = (teile) => teile.filter(Boolean);

/** Wie heißt, woran eine Aufgabe hängt? @param {{gang?: object, abschnitt?: object, folie?: true, ereignis?: object, kochbeginn?: true}} ziel - woran (eigenes.js) */
export function zielName({ gang, abschnitt, folie, ereignis, kochbeginn }, { t, kurz, gangName }) {
  if (kochbeginn) return t('kochbeginn');
  if (gang) return gangName(gang);
  if (folie) return t('inFolie');
  return abschnitt ? kurz(abschnitt) : ereignis.name || t('ereignis');
}

/** „vor „Vorspeise““, „nach allen Vorbereitungen“; null, wenn die Aufgabe an nichts hängt */
export function woranText(ziel, werkzeug) {
  if (!ziel) return null;
  return ziel.kochbeginn ? werkzeug.t('nachVorbereitung') : werkzeug.t(ziel.lage === 'vor' ? 'vorWas' : 'nachWas', { name: zielName(ziel, werkzeug) });
}

/**
 * @param {object} schritt - baueSchritte
 * @returns {{titel: string, dauer: string|null, details: string[], hinweise: string[]}}
 */
export function schrittText(schritt, werkzeug) {
  const { t, tProfil, dauer, titelVon, kurz } = werkzeug;
  const { art, abschnitt, griff, folie, aufwaermen, von, bis } = schritt;
  if (art === 'ereignis') {
    const { name: was, personen } = schritt.ereignis;
    return {
      titel: was || t('ereignis'),
      dauer: dauer(bis - von),
      details: nurText([personen === 2 && t('beide'), woranText(schritt.woran, werkzeug)]),
      hinweise: nurText([istMise(schritt.ereignis) && t('miseHinweis')]),
    };
  }
  const name = folie ? t('inFolie') : kurz(abschnitt);
  const gericht = titelVon(schritt.gericht);
  const geraet = folie ? null : geraetText(abschnitt, tProfil);
  const zwischendurch = schritt.zwischendurch && t('zwischendurch');
  const hinweise = nurText([schritt.klasse === 'roh' && t('eigenesBrett'), ...schritt.hinweise.map((hinweis) => hinweisText(hinweis, werkzeug))]);
  const nachsehen = abschnitt.betreuung === 'ab_und_zu' && t('abUndZu');
  if (art === 'vorheizen') return { titel: heizText(abschnitt, t), dauer: null, details: nurText([geraet, gericht || name]), hinweise };
  const ausSchritt = aufwaermen && t('ausSchritt', { schritt: name });
  // Oft stehen mehrere Töpfe desselben Rezepts auf dem Herd: Der Schritt sagt, welcher gemeint ist
  if (art === 'ende') return { titel: folie ? t('ausFolie') : griffText(griff, abschnitt.geraet, t), dauer: null, details: nurText([zwischendurch, ausSchritt || name, gericht]), hinweise };
  if (art === 'arbeit') {
    return { titel: name, dauer: dauer(bis - von), details: nurText([!abschnitt.haende && t('nichtVerlassen'), gericht]), hinweise };
  }
  const handgriff = art === 'start' && !folie && !SAGT_DAS_GERAET.includes(griff) && griffText(griff, abschnitt.geraet, t);
  return {
    titel: aufwaermen ? t('aufwaermen') : name,
    dauer: t('laeuft', { dauer: dauer(bis - von) }),
    details: nurText([zwischendurch, geraet, handgriff, nachsehen, ausSchritt, gericht]),
    hinweise,
  };
}

/**
 * Was nebenbei läuft oder ansteht, als Zeile auf der Karte.
 * @param {object} zeile - `nebenbei` aus baueKarte
 * @param {number|null} jetzt
 * @returns {{titel: string, dauer: null, details: string[], hinweise: string[]}}
 */
export function nebenbeiText({ art, um, schritt, danach }, jetzt, werkzeug) {
  const { t, dauer, titelVon } = werkzeug;
  if (art !== 'laeuft') {
    const { titel, details } = schrittText(schritt, werkzeug);
    return { titel, dauer: null, details: nurText([art === 'jetzt' && t('jetztKurz'), ...details.filter((x) => x !== t('zwischendurch'))]), hinweise: [] };
  }
  const { titel } = schrittText(schritt, werkzeug);
  const noch = { dauer: dauer(um - jetzt) };
  return {
    titel,
    dauer: null,
    details: nurText([titelVon(schritt.gericht)]),
    hinweise: nurText([
      danach ? t('nochDann', { ...noch, griff: schrittText(danach, werkzeug).titel }) : t('noch', noch),
      schritt.abschnitt.betreuung === 'ab_und_zu' && t('abUndZuSatz'),
    ]),
  };
}

const ERSTE_GRUPPE = { frisch: 'zuerstFrisch', garen: 'zuerstGaren' };
const WEITERE_GRUPPE = { garen: 'dannGaren', roh: 'zuletztRoh' };

/** Überschrift und Regel zu einer Gruppe im Block „Schneiden“; ohne Reihenfolge, also bei nur einer Gruppe, nur bei Rohem. */
export function gruppenText({ gruppen }, i, t) {
  const { art } = gruppen[i];
  const text = art === 'roh' && t('rohText');
  if (gruppen.length === 1) return { titel: art === 'roh' ? t('nurRoh') : null, text };
  return { titel: art === 'alles' ? t('zuerstAnderes') : t((i === 0 ? ERSTE_GRUPPE : WEITERE_GRUPPE)[art]), text };
}

/** Ein Hinweis des Planers als Satz; null, wenn er ohne lesbares Rezept nichts sagt. */
export function hinweisText(hinweis, { t, uhr, dauer, titelVon }) {
  switch (hinweis.art) {
    case 'folie': {
      const gericht = hinweis.wegen?.map((wegen) => titelVon(wegen.gericht)).find(Boolean);
      return gericht ? t('hinweisFolie', { gericht }) : null;
    }
    case 'warten':
      return hinweis.profil > 0
        ? t('hinweisWarten', { dauer: dauer(hinweis.minuten), hoechstens: dauer(hinweis.profil) })
        : t('hinweisWartenGarNicht', { dauer: dauer(hinweis.minuten) });
    case 'kalt_stellen':
      return t(hinweis.aufwaermen ? 'hinweisAufwaermen' : 'hinweisKaltStellen', { dauer: dauer(hinweis.minuten) });
    case 'abdecken':
      return t('hinweisAbdecken', { dauer: dauer(hinweis.minuten) });
    case 'betreuung_am_tisch':
      return t('hinweisAmTisch', { von: uhr(hinweis.von), bis: uhr(hinweis.bis) });
    case 'verlinktes_rezept': {
      const rezept = titelVon(hinweis.rezept);
      return rezept ? t('hinweisVerlinkt', { rezept, zeit: uhr(hinweis.bis) }) : null;
    }
    case 'vorarbeit_fertig':
      return t('hinweisVorarbeit', { zeit: uhr(hinweis.bis) });
    default:
      return null;
  }
}

/** Alle Gerichte, die viel mehr werden als im Rezept, in einem Satz, ab dreien nur ihre Zahl; null, wenn es keine gibt. */
export function mengenText(hinweise, { t, zahl, titelVon }) {
  const gerichte = hinweise.filter(({ art, gericht }) => art === 'grosse_menge' && titelVon(gericht));
  if (gerichte.length === 0) return null;
  if (gerichte.length > 2) return t('hinweisMengen', { anzahl: gerichte.length, faktor: zahl(Math.max(...gerichte.map(({ faktor }) => faktor))) });
  return t('hinweisMenge', { liste: gerichte.map(({ gericht, faktor }) => t('mengeJeGericht', { gericht: titelVon(gericht), faktor: zahl(faktor) })).join(', ') });
}

/**
 * @param {object} block - baueBloecke
 * @param {object} werkzeug - dazu `gangName(gang)` und `anzahlGaenge`
 * @returns {{titel: string, unterzeile: string}}
 */
export function blockText(block, werkzeug) {
  const { t, uhr, dauer, kurz, titelVon, gangName, anzahlGaenge } = werkzeug;
  const [gang] = block.gaenge;
  const kuechenschritte = block.schritte.filter(({ art }) => art !== 'ereignis');
  if (block.schneiden) {
    const { aufgaben, bis } = block.schneiden;
    const anzahl = new Set(aufgaben.map(({ gericht }) => gericht)).size;
    return { titel: t('schneiden'), unterzeile: t('schneidenFuer', { aufgaben: aufgaben.length, anzahl, zeit: uhr(bis) }) };
  }
  let titel;
  if (gang?.erster) titel = t(anzahlGaenge === 1 ? 'bisEssen' : 'bisErsterGang');
  else if (gang) titel = t('gangFertig', { gang: gangName(gang) });
  else {
    // Mehr als zwei Namen sprengen die Überschrift, sie stehen ohnehin an jedem Schritt.
    const rezepte = [...new Set(kuechenschritte.map((schritt) => schritt.gericht))];
    const namen = rezepte.map(titelVon).filter(Boolean);
    if (rezepte.length === 0) titel = block.schritte.map((schritt) => schrittText(schritt, werkzeug).titel).join(', ');
    else if (rezepte.length > 2) titel = t('vorarbeitFuer', { anzahl: rezepte.length });
    else titel = namen.length > 0 ? t('vorbereiten', { gerichte: namen.join(', ') }) : kurz(kuechenschritte[0].abschnitt);
  }
  const unterzeile = nurText([
    kuechenschritte.length > 0 && (block.arbeit > 0 ? t('handarbeit', { dauer: dauer(block.arbeit) }) : t('keineHandarbeit')),
    block.aufstehen > 0 && t('aufstehen', { anzahl: block.aufstehen }),
    block.pause && t('danachPause', { dauer: dauer(block.pause) }),
  ]).join(', ');
  return { titel, unterzeile };
}
