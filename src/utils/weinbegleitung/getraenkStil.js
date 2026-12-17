/**
 * Konkrete Weine im Menü: Welchem Weinstil der Wissensbasis entspricht ein Getränk aus der
 * Getränkeverwaltung? Grundlage sind die Angaben, die das Getränkeformular (bzw. die Wein-Analyse
 * per Weblink) speichert: Kategorie (Weiß-, Rot-, Roséwein, Sekt, Wein), Geschmacksprofil (feste
 * Begriffe aus src/utils/weinAngaben.js) und Rebsorte(n); der Name hilft nur, wenn keine Rebsorte
 * passt. Tracker: docs/vorhaben/weinbegleitung.md („Konkrete Weine im Menü“).
 *
 * Reihenfolge:
 *  1. Kategorie → Farbe. Sekt ist immer „Schaumwein, trocken“, Rosé immer „Rosé, trocken“ (es gibt
 *     je nur einen Stil). „Wein“ ohne Farbe nimmt die Farbe der Rebsorte, ohne Rebsorte keinen Stil.
 *  2. Süße: „süß“ im Geschmacksprofil oder ein Süßwein-Wort (Auslese, Eiswein, Portwein …) im Namen
 *     oder bei den Rebsorten, außer das Profil sagt „trocken“: Likörwein bzw. edelsüß.
 *  3. Weißwein „feinherb“: aromatisch und feinherb.
 *  4. Rebsorte (erste mit Zuordnung, sonst im Namen): ihr typischer trockener Stil; ohne Treffer
 *     die Mitte der Farbe (Weißwein mild und mittelkräftig, Rotwein mittelkräftig).
 *  5. Körper aus dem Geschmacksprofil: Weißwein „vollmundig“, „kräftig“ oder „holzbetont“ wird
 *     vollmundig, „leicht“ wird leicht und frisch; Rotwein „kräftig“ oder „tanninreich“ wird
 *     kräftig, „leicht“ leicht, „vollmundig“ hebt leicht auf mittelkräftig, „holzbetont“ hebt um
 *     eine Stufe.
 *
 * Bewusst außerhalb von Engine, Wissensbasis und Snapshot: Die Zuordnung entsteht beim Anzeigen,
 * ändert keinen Score der Stile und braucht keine neue RULES_VERSION.
 */
import { bereinigeGeschmacksprofil, istWeinArt } from '../weinAngaben';
import { getStil } from './wissensbasis';

const FARBE_FUER_KATEGORIE = {
  wein_weisswein: 'weiss',
  wein_rotwein: 'rot',
  wein_rose: 'rose',
  sekt: 'schaum',
  wein: 'offen',
};

// Mitte der Farbe, wenn weder Rebsorte noch Profil etwas sagen
const STANDARD_STIL = { weiss: 'weiss_mild_mittel', rot: 'rot_mittel' };

// Typischer trockener Stil je Rebsorte (Schreibweisen und Synonyme wie in der Vorschlagsliste
// REBSORTEN_VORSCHLAEGE, dazu gängige Namen aus Italien, Frankreich und Spanien). Die Zuordnung
// folgt den Beispielen in stile.json und kulinarik.json.
const REBSORTEN_STIL = {
  weiss_leicht_frisch: [
    'Riesling', 'Grüner Veltliner', 'Müller-Thurgau', 'Rivaner', 'Elbling', 'Gutedel', 'Chasselas',
    'Pinot Grigio', 'Albariño', 'Alvarinho', 'Vermentino', 'Garganega', 'Glera', 'Melon de Bourgogne',
    'Muscadet', 'Welschriesling', 'Assyrtiko', 'Picpoul',
  ],
  weiss_gruen_aromatisch: [
    'Sauvignon Blanc', 'Scheurebe', 'Verdejo', 'Muskateller', 'Gelber Muskateller', 'Muscat', 'Moscato', 'Arneis',
  ],
  weiss_mild_mittel: [
    'Silvaner', 'Sylvaner', 'Weißburgunder', 'Pinot Blanc', 'Pinot Bianco', 'Kerner', 'Chenin Blanc', 'Godello',
    'Verdicchio', 'Trebbiano', 'Turbiana',
  ],
  weiss_voll: [
    'Grauburgunder', 'Pinot Gris', 'Ruländer', 'Chardonnay', 'Viognier', 'Sémillon', 'Fiano', 'Greco',
  ],
  weiss_aromatisch_feinherb: ['Gewürztraminer', 'Traminer', 'Bacchus'],
  rot_leicht: [
    'Spätburgunder', 'Pinot Noir', 'Pinot Nero', 'Blauburgunder', 'Frühburgunder', 'Schwarzriesling',
    'Pinot Meunier', 'Trollinger', 'Vernatsch', 'Schiava', 'Gamay', 'Portugieser', 'Zweigelt', 'St. Laurent',
    'Sankt Laurent', 'Dolcetto', 'Cinsault', 'Mencía', 'Corvina',
  ],
  rot_mittel: [
    'Dornfelder', 'Lemberger', 'Blaufränkisch', 'Regent', 'Merlot', 'Cabernet Franc', 'Grenache', 'Garnacha',
    'Tempranillo', 'Tinta Roriz', 'Sangiovese', 'Barbera', 'Montepulciano', 'Carménère', 'Pinotage',
    "Nero d'Avola", 'Negroamaro', 'Carignan', 'Agiorgitiko', 'Mourvèdre', 'Monastrell',
  ],
  rot_kraeftig: [
    'Cabernet Sauvignon', 'Syrah', 'Shiraz', 'Malbec', 'Nebbiolo', 'Primitivo', 'Zinfandel', 'Touriga Nacional',
    'Tannat', 'Petit Verdot', 'Aglianico', 'Sagrantino', 'Xinomavro',
  ],
};

// Süßwein-Wörter im Namen oder bei den Rebsorten
const SUESS_WOERTER = {
  likoerwein: [
    'Portwein', 'Port', 'Sherry', 'Madeira', 'Marsala', 'Banyuls', 'Maury', 'Pedro Ximénez', 'Oloroso', 'Likörwein',
  ],
  suesswein_edel: [
    'Auslese', 'Beerenauslese', 'Trockenbeerenauslese', 'Eiswein', 'Icewine', 'Tokaji', 'Tokajer', 'Sauternes',
    'Ausbruch', 'Passito', 'Recioto', 'Vin Santo', 'Vinsanto',
  ],
};

/**
 * Text für den Vergleich: klein, ohne Akzente, ß als ss, Satzzeichen als Leerzeichen.
 * @param {*} text
 * @returns {string}
 */
export function vergleichsText(text) {
  if (typeof text !== 'string') return '';
  return text
    .toLowerCase()
    .replace(/ß/g, 'ss')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
}

const alsTabelle = (gruppen) => Object.entries(gruppen)
  .flatMap(([stilId, namen]) => namen.map((name) => [vergleichsText(name), stilId]))
  // längere Namen zuerst: „Gelber Muskateller“ vor „Muskateller“, „Cabernet Sauvignon“ vor „Cabernet“
  .sort((a, b) => b[0].length - a[0].length);

const REBSORTEN_TABELLE = alsTabelle(REBSORTEN_STIL);
const SUESS_TABELLE = alsTabelle(SUESS_WOERTER);

// Stil zum ersten Eintrag der Tabelle, der im Text als ganzes Wort steht
const treffer = (tabelle, text) => {
  const suche = ` ${vergleichsText(text)} `;
  if (suche.trim() === '') return null;
  const gefunden = tabelle.find(([name]) => suche.includes(` ${name} `));
  return gefunden ? gefunden[1] : null;
};

const alsListe = (wert) => (Array.isArray(wert) ? wert : []).filter((eintrag) => typeof eintrag === 'string');

/**
 * Typischer Stil der Rebsorten eines Getränks: die erste Rebsorte mit Zuordnung, sonst eine
 * Rebsorte im Namen.
 * @param {Object} getraenk - mit `rebsorten` und `name`
 * @returns {string|null} stilId
 */
export function stilAusRebsorten(getraenk) {
  for (const rebsorte of alsListe(getraenk?.rebsorten)) {
    const stilId = treffer(REBSORTEN_TABELLE, rebsorte);
    if (stilId) return stilId;
  }
  return treffer(REBSORTEN_TABELLE, getraenk?.name);
}

const suessAusText = (getraenk) => treffer(SUESS_TABELLE, getraenk?.name)
  || alsListe(getraenk?.rebsorten).map((rebsorte) => treffer(SUESS_TABELLE, rebsorte)).find(Boolean)
  || null;

const farbeDesStils = (stilId) => {
  const farbe = getStil(stilId)?.farbe;
  return farbe === 'rot' || farbe === 'weiss' ? farbe : null;
};

const eineStufeKraeftiger = { rot_leicht: 'rot_mittel', rot_mittel: 'rot_kraeftig', rot_kraeftig: 'rot_kraeftig' };

function weissNachKoerper(basis, profil) {
  if (['vollmundig', 'kraeftig', 'holzbetont'].some((wort) => profil.includes(wort))) return 'weiss_voll';
  if (profil.includes('leicht') && (getStil(basis)?.koerper || 0) > 2) return 'weiss_leicht_frisch';
  return basis;
}

function rotNachKoerper(basis, profil) {
  if (profil.includes('kraeftig') || profil.includes('tanninreich')) return 'rot_kraeftig';
  if (profil.includes('leicht')) return 'rot_leicht';
  if (profil.includes('holzbetont')) return eineStufeKraeftiger[basis];
  if (profil.includes('vollmundig') && basis === 'rot_leicht') return 'rot_mittel';
  return basis;
}

/**
 * Weinstil eines Getränks aus der Getränkeverwaltung.
 * @param {Object} getraenk - mit `kategorie`, `geschmacksprofil`, `rebsorten`, `name`
 * @returns {string|null} stilId aus stile.json; null, wenn es kein Wein oder Sekt ist oder sich
 *   die Farbe eines „Wein“ ohne Rebsorte nicht bestimmen lässt
 */
export function stilFuerGetraenk(getraenk) {
  const kategorie = getraenk?.kategorie;
  if (!istWeinArt(kategorie)) return null;
  let farbe = FARBE_FUER_KATEGORIE[kategorie];
  if (!farbe) return null;
  if (farbe === 'schaum') return 'schaumwein_trocken';
  if (farbe === 'rose') return 'rose_trocken';

  const profil = bereinigeGeschmacksprofil(getraenk.geschmacksprofil);
  const rebStil = stilAusRebsorten(getraenk);
  if (farbe === 'offen') farbe = farbeDesStils(rebStil);
  if (!farbe) return null;

  if (!profil.includes('trocken')) {
    const suessStil = suessAusText(getraenk);
    if (suessStil) return suessStil;
    if (profil.includes('suess')) return farbe === 'rot' ? 'likoerwein' : 'suesswein_edel';
  }
  if (farbe === 'weiss' && profil.includes('feinherb')) return 'weiss_aromatisch_feinherb';

  const basis = farbeDesStils(rebStil) === farbe ? rebStil : STANDARD_STIL[farbe];
  return farbe === 'weiss' ? weissNachKoerper(basis, profil) : rotNachKoerper(basis, profil);
}

/**
 * Die Weine unter den Getränken eines Menüs, je mit ihrem Stil; jedes Getränk einmal (nach `id`),
 * in der gegebenen Reihenfolge. Getränke ohne Stil (Bier, Saft, „Wein“ ohne Farbe) fehlen.
 * @param {Array<Object>} getraenke
 * @returns {Array<Object>} die Getränke mit zusätzlichem `stilId`
 */
export function weineMitStil(getraenke) {
  const gesehen = new Set();
  return (Array.isArray(getraenke) ? getraenke : []).reduce((weine, getraenk) => {
    if (!getraenk || gesehen.has(getraenk.id)) return weine;
    const stilId = stilFuerGetraenk(getraenk);
    if (!stilId) return weine;
    gesehen.add(getraenk.id);
    weine.push({ ...getraenk, stilId });
    return weine;
  }, []);
}
