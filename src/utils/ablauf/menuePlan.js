/**
 * Vom Menü zum Plan und zurück (Abendplaner Paket 10, Tracker docs/vorhaben/abendplaner.md): baut aus Menü, Rezepten
 * und Ablaufprofilen die Eingabe für `planeAblauf` und aus dessen Ergebnis die Momentaufnahme `menus/{id}.ablauf`.
 *
 * Am Menü liegt alles, was die Ansicht braucht (Uhrzeiten, Kurztexte der Schritte in drei Sprachen), damit der Plan
 * ohne Netz lesbar bleibt. Titel der Rezepte stehen nicht darin: Die Ansicht nimmt sie aus den Rezepten, die der
 * Betrachter lesen darf. Der `inputHash` erkennt ohne weitere Abfrage, ob sich Rezepte, Portionen, Gänge oder
 * Uhrzeiten geändert haben; der `profilHash`, ob seither ein Ablaufprofil neu geschätzt oder bestätigt wurde.
 *
 * Hier wird nur gerechnet; gespeichert wird mit saveMenuAblauf (src/utils/menuFirestore.js).
 */
import { TITEL_PLATZHALTER } from '../ablaufprofil/anzeige';
import { ablaufHashEingabe, portionenBasis } from '../ablaufprofil/hash';
import { extractQuantityFromPrefix } from '../nutritionUtils';
import { berlinTag, verschiebeTag } from '../nutzungTage';
import { decodeRecipeLink } from '../recipeLinks';
import { sha256Hex } from '../sha256';
import { sektionenAlsGang, zeitFuerSektion } from './gangZeiten';
import { istSchneiden, REGEL_STAND, STANDARD_REGELN, stufeVon } from './regeln';
import { schluessel } from './schluessel';
import { schrittImRezept, vorbereitungVon } from './vorbereitung';

/**
 * Aufbau von `menus/{id}.ablauf`. Version 2: Zeilen der Art `aufwaermen` und Griffe mit `aufwaermen: true`. Version 3:
 * Zeilen der Art `ereignis`, dazu `fest`, `ereignisse` und `wer` (eigenes.js), `geloest` und `gang` je Rezept. Version 4:
 * `vortag` (eigenes.js). Eine ältere App wüsste davon nichts und plante alles wieder auf den Tag des Essens. Version 5:
 * `regelStand` und der Hinweis `schneiden`. Version 6: `schritte` je Abschnitt, die Nummern der Rezeptschritte für den Weg in den
 * Kochmodus (kochmodusZiel.js). In einem älteren Plan, auch in einem, den aenderePlan übernommen hat, fehlen sie. Version 7:
 * `dauern` (eigenes.js) und `lockerVor` (aendern.js); eine ältere App rechnete den Schritt wieder so lang wie im Profil. Version 8:
 * `bezug` an einer Aufgabe (bezug.js); eine ältere App legte sie irgendwohin vor den letzten Gang. Version 9: Er kann auch der
 * `kochbeginn` sein, dort steht die Mise en Place (mise.js). Version 10: `vorbereitung` statt `vortag` (eigenes.js) und `wenigerVorher`;
 * eine ältere App läse daraus, dass nichts auf einen Tag vor dem Essen soll. Version 11: je Abschnitt `nach`, `rezepte`, `vorarbeit` und
 * `schneiden`. Daraus ergibt sich, wo die Mise en Place liegt (vorbereitung.js) und was dafür bereitstehen muss (miseListe.js); in einem
 * älteren Plan, auch in einem, den aenderePlan übernommen hat, fehlen sie. Version 12: je Abschnitt `ergebnis`, wie heißt, was danach
 * bereitsteht (functions/shared/ablaufNamen.js). Es fehlt auch, solange der Ablauf des Rezepts noch keine Namen hat.
 */
export const PLAN_VERSION = 12;
/** Diese Aufbauten zeigt die App an; ein Plan mit anderer Version wird neu gerechnet. */
const LESBARE_VERSIONEN = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, PLAN_VERSION];
/** Teil der Hash-Eingabe: Ändert sich, was in den Hash eingeht, steigt die Kennung. */
const HASH_KENNUNG = 'menueablauf-v1';
/** Der Nachtlauf zählt sieben Tage zurück (functions/nutzungZaehler.js); älter braucht `rechenTage` nichts. */
const RECHENTAGE_BEHALTEN = 10;
const TAG = 1440;
const TAG_MS = 24 * 60 * 60 * 1000;

const nachId = (rezepte) => new Map((rezepte || []).filter(Boolean).map((rezept) => [rezept.id, rezept]));

/**
 * Art des Gangs, danach richtet der Planer, wie lange alle am Tisch sitzen. Nur aus dem Namen: Wer eigene Namen
 * vergibt, bekommt die kürzere Zeit für „sonst“. Ein einziger Gang ist das Hauptgericht.
 */
export function gangArt(name, anzahl) {
  const text = String(name || '').toLowerCase();
  if (anzahl === 1 || /haupt|main|plat\b|plat principal/.test(text)) return 'hauptgang';
  if (/vorspeise|suppe|starter|soup|entr[ée]e|amuse/.test(text)) return 'vorspeise';
  return 'sonst';
}

/**
 * Gänge des Menüs mit ihren Gerichten; Rezepte, die es nicht mehr gibt oder die der Betrachter nicht lesen darf, fehlen.
 * @returns {Array<{id: string, name: string, beginn: number|null, gerichte: Array<{rezept: Object, portionen: number}>}>}
 */
export function gaengeDesMenues(menu, recipes) {
  const rezepte = nachId(recipes);
  return sektionenAlsGang(menu).map((sektion, i) => ({
    id: `g${i + 1}`,
    name: sektion.name,
    beginn: zeitFuerSektion(menu, sektion.name),
    gerichte: [...new Set(sektion.recipeIds)].map((id) => rezepte.get(id)).filter(Boolean)
      .map((rezept) => ({ rezept, portionen: portionenAmMenue(menu, rezept) })),
  }));
}

/** Portionen eines Gerichts im Menü, sonst die des Rezepts (wie die Einkaufsliste in MenuDetail). */
function portionenAmMenue(menu, rezept) {
  const amMenue = Number(menu?.portionCounts?.[rezept.id]);
  return amMenue > 0 ? amMenue : portionenBasis(rezept);
}

// „1 Teil“, „2 Portionen“ und eine nackte Zahl zählen Portionen, wie in der Einkaufsliste. „200 ml“ sagt nichts darüber.
const ZAEHLT_PORTIONEN = /^[\d.,/\s]+(teile?|portion(en)?|parts?|servings?|stücke?|x)?\.?$/i;

/**
 * Verlinkte Rezepte aller Gerichte (Teig, Fond), auch über andere verlinkte, mit den Portionen, die sie zusammen
 * brauchen. Ohne Anzahl am Link gilt das ganze verlinkte Rezept, im Verhältnis des Gerichts.
 * @returns {Array<{id: string, rezept: Object|null, portionen: number|null}>} `rezept` null: nicht (mehr) lesbar
 */
export function verlinkteRezepte(gaenge, recipes) {
  const rezepte = nachId(recipes);
  const gefunden = new Map();
  const sammle = (rezept, faktor, pfad) => {
    for (const zutat of Array.isArray(rezept.ingredients) ? rezept.ingredients : []) {
      if (zutat?.type === 'heading') continue;
      const link = decodeRecipeLink(typeof zutat === 'string' ? zutat : zutat?.text);
      if (!link || pfad.includes(link.recipeId)) continue; // im Kreis verlinkt: Das meldet der Planer
      const ziel = rezepte.get(link.recipeId) || null;
      if (!ziel) {
        if (!gefunden.has(link.recipeId)) gefunden.set(link.recipeId, { id: link.recipeId, rezept: null, portionen: null });
        continue;
      }
      const basis = portionenBasis(ziel);
      const anzahl = ZAEHLT_PORTIONEN.test(link.quantityPrefix || '') ? extractQuantityFromPrefix(link.quantityPrefix) : null;
      const portionen = (anzahl > 0 ? anzahl : basis) * faktor;
      const bisher = gefunden.get(ziel.id)?.portionen || 0;
      gefunden.set(ziel.id, { id: ziel.id, rezept: ziel, portionen: bisher + portionen });
      sammle(ziel, portionen / basis, [...pfad, ziel.id]);
    }
  };
  gaenge.flatMap((gang) => gang.gerichte).forEach(({ rezept, portionen }) => sammle(rezept, portionen / portionenBasis(rezept), [rezept.id]));
  return [...gefunden.values()];
}

/**
 * Eingabe des `inputHash`: Gänge mit Namen und Uhrzeit, Gerichte und verlinkte Rezepte mit Portionen und Inhalt.
 * @returns {string}
 */
export function menueAblaufHashEingabe(menu, recipes) {
  const gaenge = gaengeDesMenues(menu, recipes);
  const inhalt = (rezept, portionen) => [rezept.id, portionen, ablaufHashEingabe(rezept)];
  return JSON.stringify([
    HASH_KENNUNG,
    gaenge.map((gang) => [gang.name.trim(), gang.beginn, gang.gerichte.map(({ rezept, portionen }) => inhalt(rezept, portionen))]),
    verlinkteRezepte(gaenge, recipes)
      .map(({ id, rezept, portionen }) => (rezept ? inhalt(rezept, portionen) : [id]))
      .sort(([a], [b]) => (a < b ? -1 : 1)),
  ]);
}

export const menueAblaufHash = (menu, recipes, optionen) => sha256Hex(menueAblaufHashEingabe(menu, recipes), optionen);

/** Fehlt ein Gericht oder ein verlinktes Rezept in `recipes`? Dann lässt sich „veraltet“ nicht sicher sagen. */
export function rezepteUnvollstaendig(menu, recipes) {
  const rezepte = nachId(recipes);
  return sektionenAlsGang(menu).some((sektion) => sektion.recipeIds.some((id) => !rezepte.has(id)))
    || verlinkteRezepte(gaengeDesMenues(menu, recipes), recipes).some(({ rezept }) => !rezept);
}

/**
 * Welche Gerichte und verlinkten Rezepte haben noch kein geltendes Profil? Verlinkte zählen, wenn ein Profil sie nennt
 * oder das Gericht selbst noch keins hat (dann ist es offen): So deckt ein Tipp auf „Abläufe schätzen“ alles ab.
 * @param {Map<string, {abschnitte: Array<object>}>} profile - geltende Teile je Rezept-ID
 * @returns {Array<Object>} Rezepte, Gerichte zuerst
 */
export function ohneProfil(gaenge, verlinkt, profile) {
  const lesbar = new Map(verlinkt.filter(({ rezept }) => rezept).map(({ id, rezept }) => [id, rezept]));
  const offen = new Map();
  const gesehen = new Set();
  const pruefe = (rezept) => {
    if (gesehen.has(rezept.id)) return;
    gesehen.add(rezept.id);
    const profil = profile.get(rezept.id);
    if (!profil) offen.set(rezept.id, rezept);
    const links = profil
      ? profil.abschnitte.flatMap((abschnitt) => abschnitt.rezepte || [])
      : (rezept.ingredients || []).map((zutat) => decodeRecipeLink(typeof zutat === 'string' ? zutat : zutat?.text)?.recipeId);
    links.forEach((id) => lesbar.has(id) && pruefe(lesbar.get(id)));
  };
  gaenge.flatMap((gang) => gang.gerichte).forEach(({ rezept }) => pruefe(rezept));
  return [...offen.values()];
}

/**
 * Eingabe für planeAblauf. Gerichte ohne Profil fallen heraus, ihr Gang bleibt: Serviert wird er trotzdem.
 * @param {{gaenge: Array, verlinkt: Array, profile: Map, personen?: number}} parameter
 */
export function bauePlanEingabe({ gaenge, verlinkt, profile, personen = 1 }) {
  const gericht = (rezept, portionen) => {
    const profil = profile.get(rezept.id);
    return profil ? [{ id: rezept.id, abschnitte: profil.abschnitte, portionen, portionenBasis: portionenBasis(rezept) }] : [];
  };
  return {
    gaenge: gaenge.map((gang) => ({
      id: gang.id,
      art: gangArt(gang.name, gaenge.length),
      beginn: gang.beginn,
      gerichte: gang.gerichte.flatMap(({ rezept, portionen }) => gericht(rezept, portionen)),
    })),
    verlinkt: verlinkt.flatMap(({ rezept, portionen }) => (rezept ? gericht(rezept, portionen) : [])),
    regeln: { personen },
  };
}

// Feste Reihenfolge der Felder: Firestore gibt sie nicht immer in derselben zurück. Ohne `ergebnis`: Kommt nur ein Name dazu, gilt der Plan weiter.
const profilFelder = (abschnitt) => [
  'id', 'minuten', 'haende', 'betreuung', 'geraet', 'grad', 'heizart', 'nach', 'rezepte', 'wartetHoechstens', 'vorab',
  'griffStart', 'griffEnde', 'empfindlich',
].map((feld) => abschnitt[feld] ?? null).concat(abschnitt.kurz?.de ?? null)
  // Nur wo es sie gibt: Pläne aus Profilen ohne Stufe und ohne `schneiden` gelten weiter.
  .concat(stufeVon(abschnitt) ? [stufeVon(abschnitt), abschnitt.heissWeiter === true] : [], abschnitt.nurGeraet ? ['nurGeraet'] : [])
  .concat(istSchneiden(abschnitt) ? ['schneiden'] : []);

/**
 * Fingerabdruck der Profile, mit denen gerechnet wurde.
 * @param {string[]} ids - Rezepte des Plans
 * @param {Map<string, {abschnitte: Array<object>}>} profile
 */
export const profilHash = (ids, profile, optionen) => sha256Hex(
  JSON.stringify([...ids].sort().map((id) => [id, (profile.get(id)?.abschnitte || []).map(profilFelder)])),
  optionen,
);

const kompakteZeile = ({ unterbricht, ...zeile }) => (unterbricht ? { ...zeile, zwischendurch: true } : zeile);

const inAllenSprachen = (texte) => Object.fromEntries(['de', 'en', 'fr'].map((sprache) => [sprache, typeof texte[sprache] === 'string' ? texte[sprache] : '']));

/**
 * Name dessen, was nach einem Schritt daliegt, ohne den Titel des Rezepts: „Geschmortes {gericht}“, beim fertigen Gericht oft nur
 * „{gericht}“. Den Titel setzt die Ansicht ein, wenn der Betrachter das Rezept lesen darf (ergebnisText, ablaufprofil/anzeige.js).
 */
export function ohneTitel(ergebnis, titel) {
  const namen = inAllenSprachen(ergebnis);
  const woerter = String(titel ?? '').match(/[\p{L}\d]+/gu);
  if (!woerter) return namen;
  const de = namen.de.replace(new RegExp(`(^|[^\\p{L}\\d])${woerter.join('[^\\p{L}\\d]+')}`, 'iu'), `$1${TITEL_PLATZHALTER}`);
  return de === TITEL_PLATZHALTER ? { de, en: de, fr: de } : { ...namen, de };
}

const abschnittFelder = ({ kurz = {}, minuten, haende, betreuung, geraet, grad = null, heizart = null, schritte = [] }) => ({
  kurz: inAllenSprachen(kurz),
  minuten, haende, betreuung, geraet, grad, heizart, schritte,
});

/** Dazu, was der Schritt für die Mise en Place bedeutet. @param {{vorarbeit: boolean, titel: ?string}} mehr - `vorarbeit`: vorbereitungVon (vorbereitung.js) */
const mitZusammenhang = (abschnitt, { vorarbeit, titel }) => ({
  ...abschnittFelder(abschnitt),
  ...(abschnitt.ergebnis ? { ergebnis: ohneTitel(abschnitt.ergebnis, titel) } : {}),
  nach: abschnitt.nach ?? [],
  rezepte: abschnitt.rezepte ?? [],
  ...(vorarbeit ? { vorarbeit } : {}),
  ...(istSchneiden(abschnitt) ? { schneiden: true } : {}),
});

/** Wie oft an welchem Berliner Tag gerechnet wurde, samt dieser Rechnung; daraus zählt der Nachtlauf. */
export function rechenTageMit(bisher, jetzt) {
  const heute = berlinTag(jetzt);
  const ab = verschiebeTag(heute, -RECHENTAGE_BEHALTEN);
  const tage = Object.fromEntries(Object.entries(bisher && typeof bisher === 'object' ? bisher : {})
    .filter(([tag, anzahl]) => tag >= ab && tag <= heute && Number.isInteger(anzahl) && anzahl > 0));
  return { ...tage, [heute]: (tage[heute] || 0) + 1 };
}

/** Zu welchem Gang jedes Rezept gehört, ein verlinktes zum ersten, der es braucht. */
function gangJeRezept(gaenge, profile) {
  const gangVon = new Map();
  const sammle = (id, gang) => {
    if (gangVon.has(id)) return;
    gangVon.set(id, gang);
    (profile.get(id)?.abschnitte || []).flatMap((abschnitt) => abschnitt.rezepte || []).forEach((verlinkt) => sammle(verlinkt, gang));
  };
  [...gaenge].sort((a, b) => a.beginn - b.beginn).forEach(({ id, gerichte }) => gerichte.forEach(({ rezept }) => sammle(rezept.id, id)));
  return gangVon;
}

/** Immer neuer als der bisherige, auch wenn der auf einem Gerät mit vorgehender Uhr entstand: Das Neuere gilt. */
const neuerAls = (vorher, jetzt) => Math.max(jetzt.getTime(), (vorher?.berechnetAm || 0) + 1);

/** Firestore lehnt Felder mit `undefined` ab. */
const fuerFirestore = (plan) => JSON.parse(JSON.stringify(plan));

/**
 * Momentaufnahme für `menus/{id}.ablauf`.
 * @param {object} parameter
 * @param {{ok: true, zeilen: Array, hinweise: Array, zuSpaet?: boolean, wenigerVorher?: boolean, fest?: Array, dauern?: Array, geloest?: Array,
 *   geloesteDauern?: Array}} parameter.ergebnis - von planeAbend
 * @param {object} parameter.eingabe - bauePlanEingabe
 * @param {Array} parameter.gaenge - gaengeDesMenues
 * @param {Array} [parameter.verlinkt] - verlinkteRezepte
 * @param {Map<string, {teil: string, abschnitte: Array}>} parameter.profile
 * @param {string} parameter.inputHash
 * @param {string} parameter.profilStand - profilHash
 * @param {string[]} [parameter.ohne] - Rezepte ohne Ablauf, die bewusst weggelassen wurden
 * @param {object|null} [parameter.vorher] - bisheriger Plan (für `rechenTage` und `berechnetAm`)
 * @param {{ereignisse: Array, wer: object, vorbereitung: object, verloren: Array, bezugWeg: string[]}} [parameter.eigenes] - nimmMit (eigenes.js)
 * @param {Date} [parameter.jetzt]
 */
export function erstellePlan({ ergebnis, eingabe, gaenge, verlinkt = [], profile, inputHash, profilStand, ohne = [], vorher = null, eigenes = {}, jetzt = new Date() }) {
  const imPlan = rezepteImPlan(ergebnis);
  const gangVon = gangJeRezept(gaenge, profile);
  const titel = new Map([...verlinkt, ...gaenge.flatMap(({ gerichte }) => gerichte)].filter(({ rezept }) => rezept).map(({ rezept }) => [rezept.id, rezept.title]));
  const vorbereitung = vorbereitungVon(imPlan.map((id) => ({ id, abschnitte: profile.get(id).abschnitte })));
  const portionen = new Map([...eingabe.gaenge.flatMap((gang) => gang.gerichte), ...eingabe.verlinkt].map((gericht) => [gericht.id, gericht.portionen]));
  const plan = {
    version: PLAN_VERSION,
    regelStand: REGEL_STAND,
    berechnetAm: neuerAls(vorher, jetzt),
    rechenTage: rechenTageMit(vorher?.rechenTage, jetzt),
    inputHash,
    profilHash: profilStand,
    personen: eingabe.regeln.personen,
    zuSpaet: ergebnis.zuSpaet === true,
    wenigerVorher: ergebnis.wenigerVorher === true,
    ohne,
    gaenge: gaenge.map((gang, i) => ({
      id: gang.id,
      name: gang.name,
      beginn: gang.beginn,
      tischBis: gang.beginn + (STANDARD_REGELN.tischMinuten[eingabe.gaenge[i].art] ?? STANDARD_REGELN.tischMinuten.sonst),
      gerichte: gang.gerichte.map(({ rezept }) => rezept.id),
    })),
    rezepte: Object.fromEntries(imPlan.map((id) => [id, {
      portionen: portionen.get(id),
      bestaetigt: profile.get(id).teil === 'autor',
      gang: gangVon.get(id) ?? null,
      abschnitte: Object.fromEntries(profile.get(id).abschnitte.map((abschnitt) => [abschnitt.id, mitZusammenhang(abschnitt, {
        vorarbeit: vorbereitung.has(schrittImRezept({ gericht: id, abschnitt: abschnitt.id })), titel: titel.get(id),
      })])),
    }])),
    zeilen: ergebnis.zeilen.map(kompakteZeile),
    hinweise: ergebnis.hinweise,
    fest: ergebnis.fest ?? [],
    dauern: ergebnis.dauern ?? [],
    ereignisse: eigenes.ereignisse ?? [],
    wer: eigenes.wer ?? {},
    vorbereitung: eigenes.vorbereitung ?? { tage: 0, amTag: [] },
    geloest: geloesteAngaben(ergebnis, eingabe, eigenes, profile, vorher),
  };
  return fuerFirestore(plan);
}

/**
 * Welche festen Uhrzeiten (`von`) und Dauern (`minuten`) nach dem Rechnen nicht mehr gelten, mit dem Text des Schritts von damals, und
 * welche Aufgaben (`ereignis`) an nichts mehr hängen
 */
function geloesteAngaben({ geloest = [], geloesteDauern = [] }, { fest = [] }, { verloren = [], bezugWeg = [] }, profile, vorher) {
  const schritte = geloest.filter((wen) => !wen.ereignis);
  const ohnePlatz = fest.filter((x) => schritte.some((wen) => schluessel(wen) === schluessel(x)));
  const kurz = ({ gericht, abschnitt }) => vorher?.rezepte?.[gericht]?.abschnitte?.[abschnitt]?.kurz
    ?? profile.get(gericht)?.abschnitte.find(({ id }) => id === abschnitt)?.kurz;
  return [
    ...[...ohnePlatz, ...geloesteDauern, ...verloren]
      .map(({ von, minuten, ...x }) => ({ kurz: abschnittFelder({ kurz: kurz(x) }).kurz, ...(minuten === undefined ? { von } : { minuten }) })),
    ...bezugWeg.map((ereignis) => ({ ereignis })),
  ];
}

/**
 * Derselbe Plan nach einer Änderung von Hand. Gezählt wird sie nicht als Rechnung (`rechenTage`), und sein `regelStand`
 * bleibt: Was nicht verschoben wurde, liegt noch wie nach den alten Regeln.
 * @param {object} plan
 * @param {object} teile - geänderte Felder: `zeilen` und `hinweise` vom Planer, `fest`, `dauern`, `lockerVor`, `ereignisse`, `wer`. Kommt
 *   ein Gang später (dauer.js), auch `gaenge` und `inputHash`; am Menü ändert sich dann zugleich `gangZeiten`
 * @param {Date} [jetzt]
 */
export const aenderePlan = (plan, { zeilen = plan.zeilen, ...teile }, jetzt = new Date()) => fuerFirestore({
  ...plan, geloest: [], ...teile, zeilen: zeilen.map(kompakteZeile), version: PLAN_VERSION, berechnetAm: neuerAls(plan, jetzt),
});

/**
 * Nach älteren Regeln gerechnet als denen dieser App? Der Plan stimmt dann noch, neu gerechnet wäre er besser. Von Stand 3 auf 4 gilt das nur
 * mit Mise en Place: Gelöscht kommt sie nicht wieder.
 */
export const nachAelterenRegeln = (plan) => {
  const stand = plan?.regelStand ?? 1;
  return stand < 3 || (stand < REGEL_STAND && (plan.ereignisse ?? []).some(({ bezug }) => bezug?.kochbeginn));
};

/** Rezepte, von denen mindestens ein Schritt im Plan steht. */
export const rezepteImPlan = ({ zeilen }) => [...new Set(zeilen.map((zeile) => zeile.gericht).filter(Boolean))];

/** Ein Plan, den diese App-Version anzeigen kann, sonst null. */
export const lesbarerPlan = (plan) => (LESBARE_VERSIONEN.includes(plan?.version) && Array.isArray(plan.zeilen) && plan.zeilen.length > 0
  && Array.isArray(plan.gaenge) && plan.rezepte ? plan : null);

const tagesZahl = (datum) => {
  const [jahr, monat, tag] = datum.split('-').map(Number);
  return Date.UTC(jahr, monat - 1, tag) / TAG_MS;
};

/**
 * Ein Zeitpunkt in den Minuten des Planers: seit Mitternacht am Tag des Essens, vorher negativ. Nach Kalendertagen
 * gerechnet, damit die Umstellung auf Sommerzeit nichts verschiebt.
 * @param {string} menuDate - JJJJ-MM-TT
 * @param {Date} zeitpunkt - in der Uhrzeit des Geräts
 * @returns {number|null} null ohne Datum am Menü
 */
export function minutenAmEssenstag(menuDate, zeitpunkt) {
  if (typeof menuDate !== 'string' || !/^\d{4}-\d{2}-\d{2}/.test(menuDate)) return null;
  const heute = Date.UTC(zeitpunkt.getFullYear(), zeitpunkt.getMonth(), zeitpunkt.getDate()) / TAG_MS;
  return (heute - tagesZahl(menuDate.slice(0, 10))) * TAG + zeitpunkt.getHours() * 60 + zeitpunkt.getMinutes();
}

/**
 * Die Uhrzeit, mit der gerechnet wird: null ohne Datum am Menü und nach dem letzten Gang. Dann ist jeder Abend wie neu.
 * @param {string} menuDate
 * @param {Array<{beginn: number}>} gaenge
 * @param {Date} [zeitpunkt]
 */
export function jetztImPlan(menuDate, gaenge, zeitpunkt = new Date()) {
  const jetzt = minutenAmEssenstag(menuDate, zeitpunkt);
  return jetzt === null || jetzt >= Math.max(...gaenge.map(({ beginn }) => beginn)) ? null : jetzt;
}
