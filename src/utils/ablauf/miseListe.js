/**
 * Was bei der Mise en Place bereitstehen muss (Abendplaner, Tracker docs/vorhaben/abendplaner.md): je Gericht das, was schon vorbereitet
 * ist und gleich gebraucht wird, und die Zutaten für die Schritte, die noch kommen, in den Mengen des Abends.
 *
 * Es zählt, was im Plan vor und nach der Mise en Place liegt. Zieht jemand einen Schritt oder sie selbst woandershin, stimmt die Liste
 * weiter. Der Plan nennt nur Schritte, die Zutaten stehen im Rezept: Wer eines nicht lesen darf, sieht davon nur, was vorbereitet ist.
 *
 * Welche Zutat zu welchem Schritt gehört, sagt nur der Rezepttext (zutatImText.js). Im Zweifel steht eine Zutat zu viel da, und was sich
 * keinem Schritt zuordnen lässt, steht eigens da.
 */
import { decodeRecipeLink } from '../recipeLinks';
import { formatIngredientAsFraction, isWaterIngredient, parseIngredientPartsSync, scaleIngredient } from '../ingredientUtils';
import { nummerierteSchritte, portionenBasis } from '../ablaufprofil/hash';
import { HEISSE_GERAETE } from '../ablaufprofil/schema';
import { istSchneiden } from './regeln';
import { gleicheZutat, meintAlle, oftMehrfach, sucheZutaten } from './zutatImText';

export const MISE_NAME = 'Mise en Place';

/** Ist die Aufgabe eine Mise en Place, von selbst angelegt (mise.js) oder von Hand? Sie heißt in allen drei Sprachen gleich. */
export const istMise = ({ name }) => String(name ?? '').trim().toLowerCase() === MISE_NAME.toLowerCase();

/** `davor`: getan; `laeuft`: getan, steht aber noch auf dem Herd oder im Ofen; `danach`: Dafür muss alles bereitstehen */
const GETAN = ['davor', 'laeuft'];
const alleTexte = ({ kurz = {} }) => Object.values(kurz).join('. ');

/** Alle Abschnitte eines Rezepts, auf denen dieser aufbaut */
function davorVon(abschnitt, abschnitte) {
  const dabei = new Set();
  const nimm = (id) => {
    if (dabei.has(id)) return;
    dabei.add(id);
    abschnitte.find((x) => x.id === id)?.nach.forEach(nimm);
  };
  abschnitt.nach.forEach(nimm);
  return dabei;
}

/** Zutaten als Text, ohne Überschriften, Wasser und verlinkte Rezepte, die selbst im Plan stehen */
function zeilenVon(rezept, imPlan) {
  return (Array.isArray(rezept.ingredients) ? rezept.ingredients : []).flatMap((zutat) => {
    if (zutat?.type === 'heading') return [];
    const text = String((typeof zutat === 'string' ? zutat : zutat?.text) ?? '').trim();
    const link = decodeRecipeLink(text);
    if (link) return imPlan.has(link.recipeId) ? [] : [[link.quantityPrefix, link.recipeName].filter(Boolean).join(' ')];
    return text === '' || isWaterIngredient(text) ? [] : [text];
  });
}

/** Was von den Zutaten eines Gerichts noch gebraucht wird */
function zutatenFuer({ rezept, faktor, abschnitte }, lageVon, imPlan) {
  const danach = abschnitte.filter((x) => lageVon(x) === 'danach');
  const getan = abschnitte.filter((x) => GETAN.includes(lageVon(x)));
  if (!rezept || danach.length === 0) return { zutaten: [], offen: [], ...(danach.length > 0 ? { unlesbar: true } : {}) };
  const zeilen = zeilenVon(rezept, imPlan);
  const menge = (text) => formatIngredientAsFraction(scaleIngredient(text, faktor));
  if (danach.length === abschnitte.length) return { zutaten: zeilen.map((text) => ({ text: menge(text), rest: false })), offen: [] };

  const suche = sucheZutaten(zeilen);
  const imKurztext = new Map(abschnitte.map((x) => [x.id, suche(alleTexte(x))]));
  const texte = nummerierteSchritte(rezept).map(({ nr, text }) => ({ text, nennt: suche(text), wer: abschnitte.filter(({ schritte }) => schritte.includes(nr)) }));
  /** In welchen Abschnitten braucht dieser Rezeptschritt die Zutat? Teilen ihn sich mehrere, sagt der Kurztext, in welchem; sonst zählt sie für das, was noch kommt */
  const stelle = (nr) => ({ nennt, wer }) => {
    const { uebrig } = nennt.get(nr);
    const genannt = wer.filter(({ id }) => imKurztext.get(id).has(nr));
    const nochOffen = wer.filter((x) => danach.includes(x));
    const seine = genannt.length > 0 ? genannt : nochOffen.length > 0 ? nochOffen : wer;
    return seine.length > 0 ? seine.map((wo) => ({ wo, uebrig })) : [{ wo: null, uebrig }];
  };
  const stellenVon = (nr) => {
    const nennungen = texte.filter(({ nennt }) => nennt.has(nr));
    // „Zucker“ kann auch der braune sein, aber nur, solange ihn kein Schritt beim Namen nennt
    const sichere = nennungen.filter(({ nennt }) => nennt.get(nr).sicher);
    return (sichere.length > 0 ? sichere : nennungen).flatMap(stelle(nr));
  };
  const amEnde = texte.filter(({ text }) => meintAlle(text)).flatMap(({ wer }) => wer.map((wo) => ({ wo, uebrig: false })));
  const vorgaenger = new Map(danach.map((x) => [x.id, davorVon(x, abschnitte)]));

  const zutaten = [];
  const offen = [];
  zeilen.forEach((text, nr) => {
    const genannt = stellenVon(nr);
    const stellen = genannt.length > 0 ? genannt : amEnde;
    if (stellen.length === 0 || stellen.every(({ wo }) => wo === null)) {
      offen.push(menge(text));
      return;
    }
    // Nennt sie auch ein Rezeptschritt, der im Ablauf fehlt, etwa das Servieren, wird sie wohl noch gebraucht
    const gebraucht = stellen.filter(({ wo }) => wo === null || danach.includes(wo));
    const verarbeitet = stellen.filter(({ wo }) => getan.includes(wo));
    if (gebraucht.length === 0) return;
    if (verarbeitet.length === 0) {
      zutaten.push({ text: menge(text), rest: false });
      return;
    }
    const zweimal = zeilen.some((andere, i) => i !== nr && gleicheZutat(text, andere));
    /** Steckt sie schon in dem, worauf der Schritt aufbaut? Geschnittenes ganz, Butter, Salz und Ähnliches vielleicht nur zum Teil */
    const stecktDrin = ({ wo, uebrig }) => wo && !uebrig && !zweimal && verarbeitet.some(({ wo: davor }) => vorgaenger.get(wo.id).has(davor.id)
      && (!oftMehrfach(text) || (istSchneiden(davor) && imKurztext.get(davor.id).has(nr))));
    const { amount, name } = parseIngredientPartsSync(text);
    if (!gebraucht.every(stecktDrin)) zutaten.push({ text: name, rest: Boolean(amount) });
  });
  // Butter für den Teig und Butter für die Sauce, beides angebrochen, ist ein Eintrag
  return { zutaten: zutaten.filter((x, i) => !zutaten.slice(0, i).some((y) => x.rest && y.rest && y.text === x.text)), offen };
}

/**
 * @param {Array<{id: string, rezept: ?object, faktor: number, serviert: boolean, abschnitte: Array<object>}>} gerichte - Gerichte und verlinkte
 *   Rezepte; `rezept`: null, wenn es niemand lesen darf; `faktor`: Portionen im Verhältnis zum Rezept; `serviert`: steht selbst auf dem Menü
 * @param {function({gericht: string, abschnitt: string}): ('davor'|'laeuft'|'danach'|null)} lage - null: zählt nicht
 * @returns {Array<{gericht: string, teile: Array<{abschnitt: object, alles: boolean}>, zutaten: Array<{text: string, rest: boolean}>, offen: string[],
 *   unlesbar?: true}>}
 *   nur Gerichte, für die etwas bereitstehen muss. `teile`: schon vorbereitet, benannt nach dem letzten Schritt daran, `alles`: Darin steckt
 *   alles, was von dem Gericht bisher getan ist; `rest`: Ein Teil der Zutat ist schon verarbeitet; `offen`: Zutaten, die kein Schritt nennt;
 *   `unlesbar`: Es fehlen noch Zutaten, aber das Rezept darf der Betrachter nicht lesen
 */
export function bereitstellen(gerichte, lage) {
  const imPlan = new Set(gerichte.map(({ id }) => id));
  return gerichte.map((eins) => {
    const { id: gericht, serviert, abschnitte } = eins;
    const lageVon = ({ id }, wo = gericht) => lage({ gericht: wo, abschnitt: id });
    /** Wer im Menü darauf aufbaut */
    const braucht = (x) => {
      const eigene = abschnitte.filter(({ nach }) => nach.includes(x.id)).map((y) => lageVon(y));
      if (eigene.length > 0) return eigene;
      const andere = gerichte.flatMap((anderes) => anderes.abschnitte.filter(({ rezepte = [] }) => rezepte.includes(gericht)).map((y) => lageVon(y, anderes.id)));
      return serviert || andere.length === 0 ? [...andere, 'danach'] : andere;
    };
    const getan = abschnitte.filter((x) => GETAN.includes(lageVon(x)));
    const teile = getan.filter((x) => lageVon(x) === 'davor' && braucht(x).includes('danach'));
    const alles = teile.length === 1 && teile[0].nach.length > 0 && getan.every((x) => x === teile[0] || davorVon(teile[0], abschnitte).has(x.id));
    return { gericht, teile: teile.map((abschnitt) => ({ abschnitt, alles })), ...zutatenFuer(eins, lageVon, imPlan) };
  }).filter(({ teile, zutaten, offen, unlesbar }) => unlesbar || teile.length + zutaten.length + offen.length > 0);
}

export const anzahlBereit = (liste) => liste.reduce((summe, { teile, zutaten, offen }) => summe + teile.length + zutaten.length + offen.length, 0);

/**
 * Dasselbe für eine Mise en Place im gespeicherten Plan.
 * @param {object} plan - `menus/{id}.ablauf`
 * @param {Array<object>} recipes - Rezepte, die der Betrachter lesen darf
 * @param {string} ereignis - Kennung der Aufgabe
 * @returns {?Array<object>} wie `bereitstellen`, dazu je Teil `kuehl`: steht im Kühlschrank. null, wenn die Aufgabe nicht im Plan liegt oder der
 *   Plan dafür zu alt ist (menuePlan.js, Version 11)
 */
export function bereitZurMise(plan, recipes, ereignis) {
  const zeileVon = (id) => plan.zeilen.find((zeile) => zeile.art === 'ereignis' && zeile.ereignis === id);
  const sie = zeileVon(ereignis);
  const abschnitteVon = (id) => Object.entries(plan.rezepte[id].abschnitte).map(([abschnitt, felder]) => ({ id: abschnitt, ...felder }));
  if (!sie || Object.keys(plan.rezepte).some((id) => abschnitteVon(id).some(({ nach, schritte }) => !Array.isArray(nach) || !Array.isArray(schritte)))) return null;
  // Gibt es danach noch eine, etwa nach dem Kochen am Vortag, steht das Weitere erst dort
  const naechste = Math.min(...(plan.ereignisse ?? []).filter(istMise).map(({ id }) => zeileVon(id)?.von ?? Infinity).filter((von) => von > sie.von));
  const lagen = new Map();
  for (const { art, gericht, abschnitt, von, bis } of plan.zeilen) {
    if (art !== 'abschnitt' || von >= naechste) continue;
    const kennung = `${gericht}|${abschnitt}`;
    const laeuft = bis >= sie.bis && HEISSE_GERAETE.includes(plan.rezepte[gericht]?.abschnitte[abschnitt]?.geraet);
    // Dasselbe Gericht in zwei Gängen: Was davon noch kommt, zählt
    if (lagen.get(kennung) !== 'danach') lagen.set(kennung, von >= sie.von ? 'danach' : laeuft ? 'laeuft' : 'davor');
  }
  const kuehl = new Set((plan.hinweise ?? []).filter(({ art }) => art === 'kalt_stellen').map(({ gericht, abschnitt }) => `${gericht}|${abschnitt}`));
  const rezepte = new Map((recipes ?? []).filter(Boolean).map((rezept) => [rezept.id, rezept]));
  const imMenue = plan.gaenge.flatMap(({ gerichte }) => gerichte);
  const nochServiert = new Set(plan.gaenge.filter(({ beginn }) => beginn >= sie.von).flatMap(({ gerichte }) => gerichte));
  const reihe = plan.gaenge.flatMap(({ id, gerichte }) => [...gerichte, ...Object.keys(plan.rezepte).filter((x) => plan.rezepte[x].gang === id && !imMenue.includes(x))]);
  const gerichte = [...new Set([...reihe, ...Object.keys(plan.rezepte)])].filter((id) => plan.rezepte[id]).map((id) => {
    const rezept = rezepte.get(id) ?? null;
    return { id, rezept, faktor: rezept ? plan.rezepte[id].portionen / portionenBasis(rezept) : 1, serviert: nochServiert.has(id), abschnitte: abschnitteVon(id) };
  });
  return bereitstellen(gerichte, ({ gericht, abschnitt }) => lagen.get(`${gericht}|${abschnitt}`) ?? null).map((eins) => ({
    ...eins,
    teile: eins.teile.map((teil) => ({ ...teil, kuehl: teil.abschnitt.geraet === 'kuehlschrank' || kuehl.has(`${eins.gericht}|${teil.abschnitt.id}`) })),
  }));
}
