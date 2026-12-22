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
 */
import { geraetText } from '../ablaufprofil/anzeige';

const HEIZEN = { grill: 'heizenGrill', pizzaofen: 'heizenPizzaofen' };
const RAUS = { ofen: 'rausOfen', pizzaofen: 'rausPizzaofen', grill: 'rausGrill', herd: 'rausHerd', kuehlschrank: 'rausKuehlschrank' };
const GRIFF = { vom_herd: 'rausHerd', abseihen: 'abseihen', kalt_stellen: 'kaltStellen', bepinseln: 'bepinseln', umruehren: 'umruehren' };
// „Ofen 180 °C“ bzw. „Kühlschrank“ sagt beim Hineinstellen schon alles.
const SAGT_DAS_GERAET = ['einschieben', 'kalt_stellen'];

const griffText = (griff, geraet, t) => t(GRIFF[griff] || (griff === 'herausnehmen' && RAUS[geraet]) || 'raus');

const nurText = (teile) => teile.filter(Boolean);

/**
 * @param {object} schritt - baueSchritte
 * @returns {{titel: string, dauer: string|null, details: string[], hinweise: string[]}}
 */
export function schrittText(schritt, werkzeug) {
  const { t, tProfil, dauer, titelVon, kurz } = werkzeug;
  const { art, abschnitt, griff, folie, aufwaermen, von, bis } = schritt;
  const name = folie ? t('inFolie') : kurz(abschnitt);
  const gericht = titelVon(schritt.gericht);
  const geraet = folie ? null : geraetText(abschnitt, tProfil);
  const zwischendurch = schritt.zwischendurch && t('zwischendurch');
  const hinweise = nurText(schritt.hinweise.map((hinweis) => hinweisText(hinweis, werkzeug)));
  const nachsehen = abschnitt.betreuung === 'ab_und_zu' && t('abUndZu');
  if (art === 'vorheizen') return { titel: t(HEIZEN[abschnitt.geraet] || 'heizen'), dauer: null, details: nurText([geraet, gericht || name]), hinweise };
  if (art === 'ende') return { titel: griffText(griff, abschnitt.geraet, t), dauer: null, details: nurText([zwischendurch, gericht || name]), hinweise };
  if (art === 'arbeit') {
    return { titel: name, dauer: dauer(bis - von), details: nurText([!abschnitt.haende && t('nichtVerlassen'), gericht]), hinweise };
  }
  const handgriff = art === 'start' && !folie && !SAGT_DAS_GERAET.includes(griff) && griffText(griff, abschnitt.geraet, t);
  return {
    titel: aufwaermen ? t('aufwaermen') : name,
    dauer: t('laeuft', { dauer: dauer(bis - von) }),
    details: nurText([zwischendurch, geraet, handgriff, nachsehen, aufwaermen && t('ausSchritt', { schritt: name }), gericht]),
    hinweise,
  };
}

/** Ein Hinweis des Planers als Satz; null, wenn er ohne lesbares Rezept nichts sagt. */
export function hinweisText(hinweis, { t, uhr, dauer, zahl, titelVon }) {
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
    case 'betreuung_am_tisch':
      return t('hinweisAmTisch', { von: uhr(hinweis.von), bis: uhr(hinweis.bis) });
    case 'verlinktes_rezept': {
      const rezept = titelVon(hinweis.rezept);
      return rezept ? t('hinweisVerlinkt', { rezept, zeit: uhr(hinweis.bis) }) : null;
    }
    case 'grosse_menge': {
      const gericht = titelVon(hinweis.gericht);
      return gericht ? t('hinweisMenge', { gericht, faktor: zahl(hinweis.faktor) }) : null;
    }
    case 'vorarbeit_fertig':
      return t('hinweisVorarbeit', { zeit: uhr(hinweis.bis) });
    default:
      return null;
  }
}

/**
 * @param {object} block - baueBloecke
 * @param {object} werkzeug - dazu `gangName(gang)` und `anzahlGaenge`
 * @returns {{titel: string, unterzeile: string}}
 */
export function blockText(block, werkzeug) {
  const { t, dauer, kurz, titelVon, gangName, anzahlGaenge } = werkzeug;
  const [gang] = block.gaenge;
  let titel;
  if (gang?.erster) titel = t(anzahlGaenge === 1 ? 'bisEssen' : 'bisErsterGang');
  else if (gang) titel = t('gangFertig', { gang: gangName(gang) });
  else {
    // Mehr als zwei Namen sprengen die Überschrift, sie stehen ohnehin an jedem Schritt.
    const rezepte = [...new Set(block.schritte.map((schritt) => schritt.gericht))];
    const namen = rezepte.map(titelVon).filter(Boolean);
    if (rezepte.length > 2) titel = t('vorarbeitFuer', { anzahl: rezepte.length });
    else titel = namen.length > 0 ? t('vorbereiten', { gerichte: namen.join(', ') }) : kurz(block.schritte[0].abschnitt);
  }
  const unterzeile = nurText([
    block.arbeit > 0 ? t('handarbeit', { dauer: dauer(block.arbeit) }) : t('keineHandarbeit'),
    block.aufstehen > 0 && t('aufstehen', { anzahl: block.aufstehen }),
    block.pause && t('danachPause', { dauer: dauer(block.pause) }),
  ]).join(', ');
  return { titel, unterzeile };
}
