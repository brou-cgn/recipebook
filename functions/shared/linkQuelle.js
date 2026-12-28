/**
 * Link-Erkennung der Importe (Tech-Check P42): von welcher Plattform ein Link stammt und, bei Instagram-Beiträgen,
 * seine Grundform. Instagram-Links kommen in vielen Formen (/reel/, /reels/, /p/, /tv/, mit Nutzername davor, als
 * Teilen-Link unter /share/, über m.instagram.com, mit Anhängen wie ?igsh=); alle Beitragsformen gehen in den
 * Instagram-Weg. TikTok, YouTube, Pinterest und Facebook werden nur erkannt (zum Zählen), sie haben keinen eigenen Weg.
 * Dazu die Regel, was ein Import aus Link und Text macht (zerlegeEingabe, Paket 4: kurzer Text gilt als Link).
 *
 * Gegenstück im Client: src/utils/linkQuelle.js mit denselben Regeln. src/utils/linkQuelle.test.js prüft beide Seiten
 * mit derselben Falltabelle. Diese Datei hat keine Abhängigkeiten, damit der Client-Test sie laden kann.
 */

/** @internal Plattformen, die die Erkennung unterscheidet; alles andere ist `web`. Als Liste braucht sie nur der Test. */
const PLATTFORMEN = Object.freeze(['instagram', 'tiktok', 'youtube', 'pinterest', 'facebook', 'web']);

// Hosts, unter denen Instagram Beiträge ausliefert (l.instagram.com ist eine Weiterleitung nach außen, kein Beitrag).
const INSTAGRAM_BEITRAG_HOSTS = new Set([
  'instagram.com', 'www.instagram.com', 'm.instagram.com', 'instagr.am', 'www.instagr.am',
]);
// Pfadteil vor der Kennung → Art des Beitrags und Pfad der Grundform
const INSTAGRAM_ARTEN = Object.freeze({
  reel: {art: 'reel', pfad: 'reel'},
  reels: {art: 'reel', pfad: 'reel'},
  p: {art: 'post', pfad: 'p'},
  tv: {art: 'tv', pfad: 'tv'},
});
// Erste Pfadteile, die kein Nutzername sind (/reels/audio/…, /stories/…, /explore/… sind keine Beiträge)
const INSTAGRAM_KEIN_NAME = new Set([
  'reel', 'reels', 'p', 'tv', 'share', 'stories', 'explore', 'accounts', 'direct', 'about', 'legal', 'web',
]);
const INSTAGRAM_NAME = /^[A-Za-z0-9._]{1,30}$/;
const KENNUNG = /^[A-Za-z0-9_-]+$/;
// Höchstens so viele Zeichen Begleittext neben einem Link, damit die Eingabe als Link-Import gilt (zerlegeEingabe)
const LINK_TEXT_GRENZE = 200;
const LINK_IM_TEXT = /https?:\/\/[^\s<>"'«»“”]+/i;
const LINK_ENDE = /[.,;:!?)\]}'"»“”]+$/;

/**
 * Eingabe als http(s)-Adresse lesen.
 * @param {*} eingabe
 * @return {URL|null}
 */
function alsUrl(eingabe) {
  if (typeof eingabe !== 'string') return null;
  const text = eingabe.trim().replace(/\u200B/g, '');
  if (!text) return null;
  let url;
  try {
    url = new URL(text);
  } catch {
    return null;
  }
  return url.protocol === 'https:' || url.protocol === 'http:' ? url : null;
}

/**
 * @param {string} host
 * @param {string} domain z. B. 'instagram.com'
 * @return {boolean} true für die Domain selbst und jede Subdomain, nie für „evilinstagram.com“
 */
function gehoertZu(host, domain) {
  return host === domain || host.endsWith(`.${domain}`);
}

/**
 * @param {string} host
 * @return {string} Plattform aus PLATTFORMEN
 */
function plattformAusHost(host) {
  if (gehoertZu(host, 'instagram.com') || gehoertZu(host, 'instagr.am')) return 'instagram';
  if (gehoertZu(host, 'tiktok.com')) return 'tiktok';
  if (gehoertZu(host, 'youtube.com') || gehoertZu(host, 'youtube-nocookie.com') || host === 'youtu.be') return 'youtube';
  if (host === 'pin.it' || /(^|\.)pinterest\.(com|[a-z]{2}|co\.[a-z]{2}|com\.[a-z]{2})$/.test(host)) return 'pinterest';
  if (gehoertZu(host, 'facebook.com') || gehoertZu(host, 'fb.com') || host === 'fb.watch' || host === 'fb.me') {
    return 'facebook';
  }
  return 'web';
}

/**
 * Instagram-Beitrag aus den Pfadteilen lesen.
 * @param {string[]} teile - Pfad ohne leere Teile, z. B. ['kochprofi', 'reel', 'DTXPDu9DHHb']
 * @return {{art: string, url: string, kennung: (string|null)}|null}
 */
function instagramBeitrag(teile) {
  const [a, b, c] = teile;
  const grundform = (pfad, kennung) => ({url: `https://www.instagram.com/${pfad}/${kennung}/`, kennung});

  // /reel/<id>/, /reels/<id>/, /p/<id>/, /tv/<id>/
  if (teile.length === 2 && INSTAGRAM_ARTEN[a] && KENNUNG.test(b)) {
    return {art: INSTAGRAM_ARTEN[a].art, ...grundform(INSTAGRAM_ARTEN[a].pfad, b)};
  }
  // /<name>/reel/<id>/, /<name>/p/<id>/
  if (teile.length === 3 && !INSTAGRAM_KEIN_NAME.has(a) && INSTAGRAM_NAME.test(a) && INSTAGRAM_ARTEN[b] && KENNUNG.test(c)) {
    return {art: INSTAGRAM_ARTEN[b].art, ...grundform(INSTAGRAM_ARTEN[b].pfad, c)};
  }
  // /share/reel/<token>/, /share/p/<token>/, /share/<token>/: Die Kennung des Teilen-Links ist nicht die des Beitrags,
  // der Link bleibt deshalb, wie er ist (nur Host und Anhänge vereinheitlicht); der Browser folgt der Weiterleitung.
  if (a === 'share') {
    if (teile.length === 3 && INSTAGRAM_ARTEN[b] && KENNUNG.test(c)) {
      return {art: INSTAGRAM_ARTEN[b].art, url: `https://www.instagram.com/share/${b}/${c}/`, kennung: null};
    }
    if (teile.length === 2 && !INSTAGRAM_ARTEN[b] && KENNUNG.test(b)) {
      return {art: 'geteilt', url: `https://www.instagram.com/share/${b}/`, kennung: null};
    }
  }
  return null;
}

/**
 * Plattform eines Links und, für Instagram-Beiträge, Art und Grundform.
 *
 * - Instagram-Beitrag: `{plattform: 'instagram', art: 'reel'|'post'|'tv'|'geteilt', url: Grundform, kennung}`.
 *   Grundform: https://www.instagram.com/<reel|p|tv>/<kennung>/ ohne Nutzernamen und ohne Anhänge (?igsh= u. a.).
 * - jede andere http(s)-Adresse: `{plattform, art: null, url: Adresse, wie sie gelesen wurde, kennung: null}`
 *   (auch Instagram-Profile und -Stories: plattform 'instagram', aber kein Beitrag).
 * - keine http(s)-Adresse: null.
 *
 * @param {*} eingabe
 * @return {{plattform: string, art: (string|null), url: string, kennung: (string|null)}|null}
 */
function erkenneLink(eingabe) {
  const url = alsUrl(eingabe);
  if (!url) return null;
  const host = url.hostname.toLowerCase();
  const plattform = plattformAusHost(host);
  if (plattform === 'instagram' && INSTAGRAM_BEITRAG_HOSTS.has(host)) {
    const beitrag = instagramBeitrag(url.pathname.split('/').filter(Boolean));
    if (beitrag) return {plattform, ...beitrag};
  }
  return {plattform, art: null, url: url.href, kennung: null};
}

/**
 * Ist der Link ein Instagram-Beitrag (Reel, Post, IGTV, Teilen-Link), der in den Instagram-Weg gehört?
 * @param {*} eingabe
 * @return {boolean}
 */
function isInstagramUrl(eingabe) {
  const link = erkenneLink(eingabe);
  return Boolean(link && link.plattform === 'instagram' && link.art);
}

/**
 * Den ersten http(s)-Link aus einem Text holen. Android gibt beim Teilen den Link oft im Text mit, nicht im Feld
 * für Links. Satzzeichen und Klammern direkt am Ende gehören nicht zum Link.
 * @param {*} text
 * @return {string} der Link, wie er im Text steht; '' ohne Link
 */
function linkAusText(text) {
  if (typeof text !== 'string') return '';
  const treffer = text.match(LINK_IM_TEXT);
  if (!treffer) return '';
  const link = treffer[0].replace(LINK_ENDE, '');
  return erkenneLink(link) ? link : '';
}

/**
 * Was ein Import aus Link und Text macht (Paket 4, Entscheidung des Eigentümers vom 21.12.2026: „Kurzer Text =
 * Link“). Der Link kommt aus dem Link-Feld oder, wenn dort keiner steht, aus dem Text.
 * - Link mit höchstens LINK_TEXT_GRENZE weiteren Zeichen: Der Link wird abgerufen, der kurze Text nicht ausgewertet.
 * - Link mit längerem Text: Der Text geht unverändert als Text an die KI, der Link wird nur als Quelle gespeichert
 *   (bei Instagram-Beiträgen in der Grundform) und nicht abgerufen.
 * - ohne Link: nur der Text.
 *
 * @param {{url: (string|undefined), text: (string|undefined)}} eingabe
 * @return {{abrufen: string, quelle: string, text: string}} abrufen: Link für den Link-Import; quelle: Link, der
 *   nur als Quelle gespeichert wird; text: Text für die KI (jeweils '', wenn es ihn nicht gibt)
 */
function zerlegeEingabe({url = '', text = ''} = {}) {
  const feld = typeof url === 'string' ? url.trim() : '';
  const inhalt = typeof text === 'string' ? text.trim() : '';
  const link = feld && erkenneLink(feld) ? feld : linkAusText(inhalt);
  if (!link) return {abrufen: '', quelle: '', text: inhalt};
  const rest = inhalt.split(link).join(' ').replace(/\s+/g, ' ').trim();
  if (rest.length <= LINK_TEXT_GRENZE) return {abrufen: link, quelle: '', text: ''};
  return {abrufen: '', quelle: erkenneLink(link).url, text: inhalt};
}

module.exports = {PLATTFORMEN, LINK_TEXT_GRENZE, erkenneLink, isInstagramUrl, linkAusText, zerlegeEingabe};
