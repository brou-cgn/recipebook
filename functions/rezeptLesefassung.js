/**
 * Lesefassung eines freigegebenen Rezepts für Claude.
 *
 * Ein Freigabe-Link (/share/<uuid>) schickt Browser per 302 in die React-App, die das Rezept
 * erst mit JavaScript lädt. Claude ruft eine Seite auf Wunsch eines Nutzers ohne JavaScript ab
 * (Agent „Claude-User“) und sähe nur die leere App-Hülle. Für diesen Abruf liefert shareRecipe
 * deshalb das Rezept als schlichtes HTML: Titel, Eckdaten, Zutaten, Zubereitung, Notizen, Quelle
 * und die verlinkten Rezepte, die der Link ohnehin mit öffnet.
 *
 * Zugriff: nicht mehr, als der Link schon gibt. Wer die Freigabe-ID kennt, liest dasselbe Rezept
 * auch als Gast in der App (getSharedRecipeByShareId, getSharedLinkedRecipes); der User-Agent ist
 * keine Berechtigung, nur die Wahl der Darstellung. Keine internen Felder (Autor, Liste, Gruppe).
 * public/robots.txt gibt /share/ nur für Claude-User frei; Training (ClaudeBot) und Suche
 * (Claude-SearchBot) bleiben ausgesperrt.
 */

const {escapeHtml} = require('./shared/common');

/**
 * Anthropic-Agent für Abrufe, die ein Nutzer im Gespräch auslöst (claude.ai, Claude Code).
 * Er enthält kein „bot“ und lief bisher in die Weiterleitung zur App.
 */
const CLAUDE_LESEABRUF_REGEX = /\bClaude-User\b/i;

/**
 * Ist der Abruf einer, den ein Nutzer in einem Gespräch mit Claude ausgelöst hat?
 * @param {string} userAgent
 * @return {boolean}
 */
function istClaudeLeseabruf(userAgent) {
  return CLAUDE_LESEABRUF_REGEX.test(String(userAgent || ''));
}

/**
 * Zutat mit Rezept-Verweis („[Menge] #recipe:{id}:{Name}“) zerlegen, sonst null.
 * @param {string} text
 * @return {{recipeId: string, name: string, menge: string}|null}
 */
function rezeptVerweis(text) {
  const match = typeof text === 'string' ? text.match(/^([^#]*?)\s*#recipe:([^:]+):(.+)$/) : null;
  if (!match) return null;
  return {recipeId: match[2].replace(/\s+/g, ''), name: match[3].trim(), menge: match[1].trim()};
}

/**
 * Eintrag einer Zutaten- oder Schrittliste als {ueberschrift} oder {text}; leere fallen weg.
 * @param {string|Object} eintrag
 * @return {{ueberschrift: string}|{text: string}|null}
 */
function listenEintrag(eintrag) {
  if (eintrag && typeof eintrag === 'object') {
    const text = typeof eintrag.text === 'string' ? eintrag.text.trim() : '';
    if (!text) return null;
    return eintrag.type === 'heading' ? {ueberschrift: text} : {text};
  }
  const text = typeof eintrag === 'string' ? eintrag.trim() : '';
  return text ? {text} : null;
}

/**
 * Liste mit Zwischenüberschriften: jede Überschrift beginnt eine neue Liste.
 * @param {Array} eintraege - Zutaten oder Schritte (Texte oder {type, text})
 * @param {string} tag - 'ul' oder 'ol'
 * @param {number} ebene - Überschriftenebene der Zwischenüberschriften
 * @param {function(string): string} zeile - baut das HTML einer Zeile
 * @return {string}
 */
function gegliederteListe(eintraege, tag, ebene, zeile) {
  const teile = [];
  let offen = [];
  const schliessen = () => {
    if (offen.length > 0) teile.push(`<${tag}>\n${offen.join('\n')}\n</${tag}>`);
    offen = [];
  };
  (Array.isArray(eintraege) ? eintraege : []).map(listenEintrag).filter(Boolean).forEach((e) => {
    if (e.ueberschrift !== undefined) {
      schliessen();
      teile.push(`<h${ebene}>${escapeHtml(e.ueberschrift)}</h${ebene}>`);
    } else {
      offen.push(`<li>${zeile(e.text)}</li>`);
    }
  });
  schliessen();
  return teile.join('\n');
}

/**
 * Zutatenzeile; ein Verweis auf ein anderes Rezept wird zu Menge und Name, mit Sprungmarke,
 * wenn das Rezept unten mitkommt.
 * @param {string} text
 * @param {Set<string>} mitgelieferteIds
 * @return {string}
 */
function zutatenZeile(text, mitgelieferteIds) {
  const verweis = rezeptVerweis(text);
  if (!verweis) return escapeHtml(text);
  const name = escapeHtml(verweis.name);
  const anzeige = mitgelieferteIds.has(verweis.recipeId) ?
    `<a href="#rezept-${escapeHtml(verweis.recipeId)}">${name}</a> (eigenes Rezept, siehe unten)` :
    `${name} (eigenes Rezept)`;
  return verweis.menge ? `${escapeHtml(verweis.menge)} ${anzeige}` : anzeige;
}

/**
 * Text oder Liste von Texten (Kulinarik, Speisekategorie) als eine Zeile.
 * @param {string|string[]} wert
 * @return {string}
 */
function aufzaehlung(wert) {
  const werte = Array.isArray(wert) ? wert : [wert];
  return werte.filter((w) => typeof w === 'string' && w.trim()).map((w) => w.trim()).join(', ');
}

/**
 * Eckdaten eines Rezepts als Definitionsliste; leer, wenn keine gepflegt sind.
 * @param {Object} recipe
 * @return {string}
 */
function eckdaten(recipe) {
  const zeilen = [];
  // Altbestand speichert Zahlen teils als Text („30“).
  const zahl = (wert) => {
    const n = typeof wert === 'string' && wert.trim() ? Number(wert) : wert;
    return typeof n === 'number' && Number.isFinite(n) && n > 0 ? n : null;
  };
  const portionen = zahl(recipe.portionen);
  if (portionen) zeilen.push(['Portionen', String(portionen)]);
  if (zahl(recipe.kochdauer)) zeilen.push(['Zeit', `${zahl(recipe.kochdauer)} Minuten`]);
  if (zahl(recipe.schwierigkeit)) zeilen.push(['Schwierigkeit', `${zahl(recipe.schwierigkeit)} von 5`]);
  if (aufzaehlung(recipe.speisekategorie)) zeilen.push(['Kategorie', aufzaehlung(recipe.speisekategorie)]);
  if (aufzaehlung(recipe.kulinarik)) zeilen.push(['Kulinarik', aufzaehlung(recipe.kulinarik)]);
  // Wie die Rezeptansicht: kalorien gilt fürs ganze Rezept, ohne Portionsangabe für vier.
  const kalorien = recipe.naehrwerte && zahl(recipe.naehrwerte.kalorien);
  if (kalorien) {
    zeilen.push(['Kalorien', `ca. ${Math.round(kalorien / (portionen || 4))} kcal pro Portion`]);
  }
  if (zeilen.length === 0) return '';
  return `<dl>\n${zeilen.map(([k, v]) => `<dt>${k}</dt><dd>${escapeHtml(v)}</dd>`).join('\n')}\n</dl>`;
}

/**
 * Quelle nur als http(s)-Link, sonst gar nicht.
 * @param {string} url
 * @return {string}
 */
function quelle(url) {
  if (typeof url !== 'string' || !/^https?:\/\//i.test(url.trim())) return '';
  const sicher = escapeHtml(url.trim());
  return `<p>Quelle: <a href="${sicher}">${sicher}</a></p>`;
}

/**
 * Ein Rezept als Abschnitt. Das geteilte Rezept steht auf Ebene 1, verlinkte unter
 * „Verlinkte Rezepte“ (h2) auf Ebene 3.
 * @param {Object} recipe
 * @param {number} ebene - Überschriftenebene des Rezepttitels (1 oder 3)
 * @param {Set<string>} mitgelieferteIds
 * @return {string}
 */
function rezeptAbschnitt(recipe, ebene, mitgelieferteIds) {
  const h = (n) => Math.min(ebene + n, 6);
  const id = ebene > 1 && recipe.id ? ` id="rezept-${escapeHtml(recipe.id)}"` : '';
  const teile = [`<h${h(0)}${id}>${escapeHtml(recipe.title || 'Rezept')}</h${h(0)}>`];
  if (typeof recipe.description === 'string' && recipe.description.trim()) {
    teile.push(`<p>${escapeHtml(recipe.description.trim())}</p>`);
  }
  const daten = eckdaten(recipe);
  if (daten) teile.push(daten);

  const zutaten = gegliederteListe(recipe.ingredients, 'ul', h(2), (t) => zutatenZeile(t, mitgelieferteIds));
  if (zutaten) teile.push(`<h${h(1)}>Zutaten</h${h(1)}>`, zutaten);
  const schritte = gegliederteListe(recipe.steps, 'ol', h(2), escapeHtml);
  if (schritte) teile.push(`<h${h(1)}>Zubereitung</h${h(1)}>`, schritte);

  // Notizen sind in der App nur im Rezeptformular zu sehen (Tech-Check P39); hier bleiben sie bewusst stehen
  // (Entscheidung des Eigentümers, 21.12.2026: „Lesefassung so lassen“).
  if (typeof recipe.notizen === 'string' && recipe.notizen.trim()) {
    const absatz = escapeHtml(recipe.notizen.trim()).replace(/\r?\n/g, '<br>\n');
    teile.push(`<h${h(1)}>Notizen</h${h(1)}>`, `<p>${absatz}</p>`);
  }
  const link = quelle(recipe.sourceUrl);
  if (link) teile.push(link);
  return `<section>\n${teile.join('\n')}\n</section>`;
}

/**
 * Vollständiges HTML-Dokument der Lesefassung.
 * @param {Object} recipe - das geteilte Rezept (Firestore-Daten)
 * @param {Object} [optionen]
 * @param {string} [optionen.canonicalUrl] - Freigabe-Link dieses Rezepts
 * @param {Object[]} [optionen.verlinkteRezepte] - von loadSharedLinkedRecipes, je mit id
 * @return {string}
 */
function rezeptLesefassungHtml(recipe, {canonicalUrl = '', verlinkteRezepte = []} = {}) {
  const verlinkte = (Array.isArray(verlinkteRezepte) ? verlinkteRezepte : []).filter((r) => r && r.id);
  const mitgelieferteIds = new Set(verlinkte.map((r) => r.id));
  const titel = escapeHtml(recipe.title || 'Rezept');
  const abschnitte = [rezeptAbschnitt(recipe, 1, mitgelieferteIds)];
  if (verlinkte.length > 0) {
    abschnitte.push('<h2>Verlinkte Rezepte</h2>');
    verlinkte.forEach((r) => abschnitte.push(rezeptAbschnitt(r, 3, mitgelieferteIds)));
  }
  const canonical = canonicalUrl ? `\n  <link rel="canonical" href="${escapeHtml(canonicalUrl)}">` : '';
  return `<!DOCTYPE html>
<html lang="de">
<head>
  <meta charset="utf-8">
  <meta name="robots" content="noindex, nofollow">
  <title>${titel} - brouBook</title>${canonical}
</head>
<body>
<main>
${abschnitte.join('\n')}
</main>
<footer><p>Geteiltes Rezept aus brouBook.</p></footer>
</body>
</html>`;
}

module.exports = {istClaudeLeseabruf, rezeptLesefassungHtml};
