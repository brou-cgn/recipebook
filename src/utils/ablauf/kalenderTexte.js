/**
 * Sätze zum Kalender im Ablauf (src/components/AblaufKalender.js, AblaufSheets.js): wie ein Termin heißt, was eine Änderung
 * bewirkt und warum etwas nicht geht. `worte` ist das `werkzeug` aus planTexte.js, dazu
 *   tKalender       Texte aus src/i18n/texte/ablaufKalender.js
 *   zeit(minuten)       „19:30“
 *   uhrMitTag(minuten, gewaehlt)  „19:30 Uhr“, an einem anderen Tag „21:00 Uhr am Vortag“; hat jemand einen anderen Tag
 *                   gewählt als den des Essens, „19:30 Uhr am Tag selbst“
 *   gangName(gang)  Name des Gangs in der Sprache der App
 */
import { geraetText } from '../ablaufprofil/anzeige';
import { heizText, woranText } from './planTexte';

const GRUND = {
  geraet: 'grundGeraet', nacht: 'grundNacht', tisch: 'grundTisch', wartet: 'grundWartet', servieren: 'grundServieren', fest: 'grundFest', bezug: 'grundBezug',
  jetzt: 'grundJetzt',
};

const dauerVon = ({ von, bis }) => bis - von;
const ueberschneidetSich = (x, von, bis) => x.von < bis && von < x.bis;
const vorarbeitBis = ({ hinweise }) => hinweise.find(({ art }) => art === 'vorarbeit_fertig')?.bis ?? null;

/** @param {object} eintrag - baueEintraege (kalender.js) */
export function terminName({ art, abschnitt, ereignis, folie }, { t, kurz }) {
  if (art === 'ereignis') return ereignis.name || t('ereignis');
  if (art === 'vorheizen') return heizText(abschnitt, t);
  if (art === 'aufwaermen') return t('aufwaermen');
  return folie ? t('inFolie') : kurz(abschnitt);
}

/** Zweite Zeile im Block: Gericht, bei allem, was allein läuft, davor das Gerät; bei Aufgaben die Dauer und woran sie hängen. */
export function terminDetails(eintrag, worte) {
  const { tProfil, dauer, titelVon } = worte;
  if (eintrag.art === 'ereignis') return [dauer(dauerVon(eintrag)), woranText(eintrag.woran, worte)].filter(Boolean).join(', ');
  const geraet = eintrag.art === 'schritt' && !eintrag.haende && !eintrag.folie && geraetText(eintrag.abschnitt, tProfil);
  return [geraet, titelVon(eintrag.gericht)].filter(Boolean).join(', ');
}

/** „15“ für „+15“ neben einem Schritt, der mitgerückt ist, über den Tag hinaus „19 h“ */
export const kurzeDauer = (minuten) => (minuten < 100 ? String(minuten) : `${Math.round(minuten / 60)} h`);

/**
 * Was ein Vorleseprogramm zu einem Block sagt.
 * @param {object} eintrag
 * @param {{von: number, verschoben?: number}} lage - `verschoben`: um so viele Minuten ist er gerade mitgerückt
 */
export function terminAnsage(eintrag, { von, verschoben = 0 }, worte) {
  const { tKalender: t, zeit, uhrMitTag, dauer, titelVon } = worte;
  return [
    terminName(eintrag, worte),
    t('vonBis', { von: zeit(von), bis: uhrMitTag(von + dauerVon(eintrag)) }),
    eintrag.art === 'ereignis' ? woranText(eintrag.woran, worte) : titelVon(eintrag.gericht),
    eintrag.fest && t('vonDir'),
    verschoben !== 0 && t(verschoben > 0 ? 'spaeter' : 'frueher', { dauer: dauer(Math.abs(verschoben)) }),
  ].filter(Boolean).join(', ');
}

/**
 * Warum geht es zu dieser Uhrzeit nicht?
 * @param {string} grund - verschiebe (verschieben.js)
 * @param {{eintrag: object, von: number, eintraege: Array<object>}} wunsch
 */
export function grundText(grund, { eintrag, von, eintraege }, worte) {
  const { tKalender } = worte;
  if (grund !== 'haende') return tKalender(GRUND[grund] || 'grundSonst');
  const dran = eintraege.filter((x) => x.haende && x.id !== eintrag.id && ueberschneidetSich(x, von, von + dauerVon(eintrag)))
    .slice(0, 2).map((x) => tKalender('zitat', { name: terminName(x, worte) }));
  if (dran.length === 0) return tKalender('grundNiemandFrei');
  return tKalender('grundHaende', { anzahl: dran.length, liste: dran.length === 1 ? dran[0] : tKalender('und', { eins: dran[0], zwei: dran[1] }) });
}

export const absageText = (grund, wunsch, worte) => worte.tKalender('gehtNicht', {
  name: terminName(wunsch.eintrag, worte), zeit: worte.uhrMitTag(wunsch.von), grund: grundText(grund, wunsch, worte),
});

/**
 * Warum lässt sich der Schritt nicht weiter ziehen?
 * @param {{ab: number, bis: number, abGrund: string, bisGrund: string}} spanne - spielraum (verschieben.js)
 * @param {('ab'|'bis')} ende
 * @param {object} worte
 * @param {number} [gewaehlt] - Tag, den jemand im Fenster gewählt hat
 */
export function grenzeText(spanne, ende, { tKalender, uhrMitTag }, gewaehlt) {
  const grund = spanne[`${ende}Grund`];
  return tKalender(ende === 'ab' ? 'fruehestens' : 'spaetestens', {
    zeit: uhrMitTag(spanne[ende], gewaehlt), grund: tKalender(grund === 'jetzt' ? 'grundVorbei' : GRUND[grund] || 'grundSonst'),
  });
}

/**
 * Was die Änderung bewirkt hat.
 * @param {object} eintrag - was verschoben wurde
 * @param {number} von - neuer Beginn
 * @param {{vorher: object, nachher: object, bewegt: Map<string, number>}} aenderung - Pläne davor und danach
 */
export function erfolgText(eintrag, von, { vorher, nachher, bewegt }, worte) {
  const { tKalender, uhr, uhrMitTag, dauer, gangName } = worte;
  const weit = Math.max(0, ...[...bewegt.values()].map(Math.abs));
  const amTisch = eintrag.haende && nachher.gaenge.find((gang) => ueberschneidetSich({ von: gang.beginn, bis: gang.tischBis }, von, von + dauerVon(eintrag)));
  const fertig = vorarbeitBis(vorher);
  return [
    tKalender('beginnt', { name: terminName(eintrag, worte), zeit: uhrMitTag(von) }),
    bewegt.size === 0 ? tKalender('sonstBleibt') : tKalender('rueckenMit', { anzahl: bewegt.size, dauer: dauer(weit) }),
    fertig !== null && vorarbeitBis(nachher) === null && tKalender('vorarbeitSpaeter', { zeit: uhr(fertig) }),
    amTisch && tKalender('liegtAmTisch', { gang: gangName(amTisch) }),
  ].filter(Boolean).join(' ');
}
