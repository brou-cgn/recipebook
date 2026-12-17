/**
 * Verlinkt beim API-Import (addRecipeViaAPI) Zutaten mit eigenen Rezepten der App.
 *
 * Ein übergebenes Rezept nennt ein anderes Rezept über dessen Freigabe-Link, z. B. in den Notizen:
 * „Rezept für den Glühweinsirup: https://broubook.web.app/share/<shareId>“. Die Zutat, deren Name zum Titel
 * dieses Rezepts passt („100 ml Glühweinsirup“), wird zur Rezept-Zutat im Format von src/utils/recipeLinks.js
 * („100 ml #recipe:<id>:Glühweinsirup“): In der App ist sie dann ein Link aufs Rezept, und die Menge davor
 * skaliert mit den Portionen – wie eine im Formular über „#“ verlinkte Zutat.
 *
 * Passt keine Zutat, bleibt alles, wie es kam; der Import scheitert daran nie.
 */

// Freigabe-Link der App: /share/<id> (Hosting-Weiterleitung) und /#share/<id> (Hash-Route der App).
const FREIGABE_LINK = /https?:\/\/(?:broubook\.web\.app|broubook\.firebaseapp\.com)\/(?:#\/?)?share\/([A-Za-z0-9-]{6,64})/gi;

// Mehr Links liest ein Import nicht nach (je Link eine Firestore-Abfrage).
const MAX_FREIGABE_LINKS = 5;

// Ein Zutatenname, der nur einen Teil des Titels trifft, braucht mindestens so viele Zeichen …
const MIN_TEILNAME = 5;
// … und deckt mindestens diesen Anteil des Titels ab, wenn der Titel nicht mit ihm beginnt.
const MIN_ANTEIL = 0.5;

/**
 * Text einer Zutat, ob als String oder als {type, text} gespeichert.
 * @param {string|object} eintrag
 * @return {string}
 */
function zutatText(eintrag) {
  if (typeof eintrag === 'string') return eintrag;
  if (eintrag && typeof eintrag === 'object' && typeof eintrag.text === 'string') return eintrag.text;
  return '';
}

/**
 * Die IDs aller Freigabe-Links in den Texten, ohne Doppelte, höchstens MAX_FREIGABE_LINKS.
 * @param {string[]} texte
 * @return {string[]}
 */
function freigabeIdsAus(texte) {
  const ids = [];
  for (const text of texte) {
    if (typeof text !== 'string') continue;
    for (const treffer of text.matchAll(FREIGABE_LINK)) {
      if (!ids.includes(treffer[1])) ids.push(treffer[1]);
      if (ids.length >= MAX_FREIGABE_LINKS) return ids;
    }
  }
  return ids;
}

/**
 * Vergleichsform: klein, nur Buchstaben und Ziffern („Glühwein-Sirup“ = „glühweinsirup“).
 * @param {string} text
 * @return {string}
 */
function normiert(text) {
  return String(text || '').normalize('NFC').toLowerCase().replace(/[^\p{L}\p{N}]/gu, '');
}

/**
 * Wie gut ein Zutatenname zu einem Rezepttitel passt: 1 bei Gleichheit, sonst der Anteil, den der Name
 * vom Titel abdeckt, wenn der Titel ihn enthält; 0, wenn das nicht reicht.
 * @param {string} name
 * @param {string} titel
 * @return {number}
 */
function passung(name, titel) {
  const n = normiert(name);
  const t = normiert(titel);
  if (!n || !t) return 0;
  if (n === t) return 1;
  if (n.length < MIN_TEILNAME || !t.includes(n)) return 0;
  const anteil = n.length / t.length;
  // „Glühweinsirup“ passt zu „Glühweinsirup mit Orange und Zimt“, „Orange“ zu „Glühweinsirup mit Orange“ nicht.
  return t.startsWith(n) || anteil >= MIN_ANTEIL ? anteil : 0;
}

/**
 * Sucht in einer Zutat den Namen des Rezepts. Der Name muss die Zutat abschließen; was davor steht
 * („100 ml“), bleibt als Menge vor dem Link stehen. Ein Freigabe-Link in der Zutat selbst zählt nicht mit.
 * @param {string} text
 * @param {string} titel
 * @return {{praefix: string, wert: number}|null}
 */
function stelleImText(text, titel) {
  const ohneLink = text.replace(FREIGABE_LINK, ' ');
  if (ohneLink.includes('#')) return null;
  const woerter = ohneLink.trim().split(/\s+/).filter(Boolean);
  // Vom längsten Namen zum kürzesten: Der erste Treffer deckt am meisten vom Titel ab.
  for (let i = 0; i < woerter.length; i++) {
    const wert = passung(woerter.slice(i).join(' '), titel);
    if (wert > 0) return {praefix: woerter.slice(0, i).join(' '), wert};
  }
  return null;
}

/**
 * Macht je Rezept die am besten passende Zutat zur Rezept-Zutat. Überschriften und schon verlinkte
 * Zutaten bleiben unberührt, ebenso jede Zutat, wenn keine passt.
 * @param {Array<string|object>} ingredients - Zutaten, wie validateAndNormaliseRecipeInput sie liefert
 * @param {Array<{id: string, title: string}>} rezepte - über Freigabe-Links gefundene Rezepte
 * @return {{ingredients: Array<string|object>, verlinkt: Array<{recipeId: string, title: string, zutat: string}>}}
 */
function zutatenVerlinken(ingredients, rezepte) {
  const ergebnis = Array.isArray(ingredients) ? [...ingredients] : [];
  const verlinkt = [];
  const vergeben = new Set();

  for (const rezept of rezepte) {
    if (!rezept || !rezept.id || !normiert(rezept.title)) continue;
    let beste = null;
    ergebnis.forEach((eintrag, index) => {
      if (vergeben.has(index)) return;
      if (eintrag && typeof eintrag === 'object' && eintrag.type === 'heading') return;
      const text = zutatText(eintrag);
      if (!text.trim() || text.includes('#recipe:')) return;
      const stelle = stelleImText(text, rezept.title);
      if (stelle && (!beste || stelle.wert > beste.wert)) beste = {...stelle, index, text};
    });
    if (!beste) continue;

    const titel = String(rezept.title).replace(/\s+/g, ' ').trim();
    const linkText = `${beste.praefix ? `${beste.praefix} ` : ''}#recipe:${rezept.id}:${titel}`;
    const alt = ergebnis[beste.index];
    ergebnis[beste.index] = typeof alt === 'string' ? linkText : {...alt, text: linkText};
    vergeben.add(beste.index);
    verlinkt.push({recipeId: rezept.id, title: titel, zutat: beste.text});
  }

  return {ingredients: ergebnis, verlinkt};
}

/**
 * Löst die Freigabe-Links in Notizen und Zutaten eines neuen Rezepts auf und verlinkt die passenden Zutaten.
 * Ein Link, der zu keinem Rezept führt, wird übergangen.
 * @param {object} db - Firestore-Instanz (Admin SDK)
 * @param {object} recipe - normalisiertes Rezept mit ingredients und ggf. notizen
 * @return {Promise<{ingredients: Array<string|object>, verlinkt: Array<object>}>}
 */
async function freigegebeneRezepteVerlinken(db, recipe) {
  const ids = freigabeIdsAus([recipe.notizen, ...(recipe.ingredients || []).map(zutatText)]);
  if (ids.length === 0) return {ingredients: recipe.ingredients, verlinkt: []};

  const snaps = await Promise.all(ids.map((shareId) =>
    db.collection('recipes').where('shareId', '==', shareId).limit(1).get()));
  const rezepte = snaps
      .filter((snap) => !snap.empty)
      .map((snap) => ({id: snap.docs[0].id, title: snap.docs[0].data().title}));

  return zutatenVerlinken(recipe.ingredients, rezepte);
}

module.exports = {
  freigabeIdsAus,
  zutatenVerlinken,
  freigegebeneRezepteVerlinken,
  MAX_FREIGABE_LINKS,
};
