/**
 * Seitenumbruch für das PDF (druckPdf.js). Beim Drucken teilt der Browser das Blatt auf Seiten; das PDF schneidet es alle
 * `seitenhoehe` Pixel durch. Damit dort nichts steht, rückt brichUm vorher weiter, was auf der Grenze läge – jede Spalte
 * für sich, denn Zutaten und Schritte nebeneinander haben selten eine gemeinsame Lücke.
 */
const TOLERANZ = 0.5;

/**
 * Wie weit etwas nach unten muss, damit es ganz auf der nächsten Seite steht.
 * @returns {number} 0, wenn es passt oder höher ist als eine Seite
 */
export function schub(oben, unten, seitenhoehe) {
  if (unten - oben > seitenhoehe) return 0;
  const grenze = (Math.floor((oben + TOLERANZ) / seitenhoehe) + 1) * seitenhoehe;
  return unten > grenze + TOLERANZ ? grenze - oben : 0;
}

const EINHEITEN = '.ppf-photo, .ppf-block--title, .ppf-block--authorDate, .ppf-block--metadata, .ppf-block--ingredients, .ppf-block--steps, li';

/** Bis wohin eine Einheit ganz bleibt: Überschriften nie allein, sondern mit dem ersten Eintrag darunter */
function letzterTeil(einheit) {
  const eintrag = einheit.matches('.ppf-block--ingredients, .ppf-block--steps') ? einheit.querySelector('li') : einheit;
  if (!eintrag) return einheit;
  return eintrag.matches('.ppv-el-list-heading') ? eintrag.nextElementSibling || eintrag : eintrag;
}

/** Ein Schritt, der höher ist als eine Seite, bricht zwischen seinen Zeilen um: vor der, die auf der Grenze läge */
function brichZeilenUm(text, lage, seitenhoehe) {
  const zeichen = document.createRange();
  for (let i = 0; i < text.length; i += 1) {
    zeichen.setStart(text, i);
    zeichen.setEnd(text, i + 1);
    const rechteck = zeichen.getClientRects()[0];
    const weite = rechteck ? schub(lage(rechteck.top), lage(rechteck.bottom), seitenhoehe) : 0;
    if (weite > 0) {
      const luecke = document.createElement('span');
      luecke.style.cssText = `display:block;height:${weite}px`;
      const rest = text.splitText(i);
      rest.before(luecke);
      brichZeilenUm(rest, lage, seitenhoehe);
      return;
    }
  }
}

/**
 * @param {HTMLElement} sheet - .ppf-sheet--print mit Layout; wird verändert
 * @param {number} seitenhoehe - Platz auf einer Seite in CSS-Pixeln
 * @returns {number} Anzahl der Seiten
 */
export function brichUm(sheet, seitenhoehe) {
  const lage = (y) => y - sheet.getBoundingClientRect().top;
  // Von oben nach unten: Was weiter rückt, schiebt den Rest seiner Spalte mit
  sheet.querySelectorAll(EINHEITEN).forEach((einheit) => {
    const weite = schub(lage(einheit.getBoundingClientRect().top), lage(letzterTeil(einheit).getBoundingClientRect().bottom), seitenhoehe);
    if (weite === 0) return;
    // Zutaten und Zubereitung können getönt sein: Der Kasten selbst rückt, statt mit leerem Rand darüber zu beginnen
    const eigenschaft = einheit.matches('.ppf-block--ingredients, .ppf-block--steps') ? 'marginTop' : 'paddingTop';
    einheit.style[eigenschaft] = `${(parseFloat(getComputedStyle(einheit)[eigenschaft]) || 0) + weite}px`;
  });
  sheet.querySelectorAll('li').forEach((li) => {
    if (li.getBoundingClientRect().height <= seitenhoehe) return;
    const texte = document.createTreeWalker(li, NodeFilter.SHOW_TEXT);
    const knoten = [];
    while (texte.nextNode()) knoten.push(texte.currentNode);
    knoten.forEach((text) => brichZeilenUm(text, lage, seitenhoehe));
  });
  return Math.max(1, Math.ceil((sheet.getBoundingClientRect().height - TOLERANZ) / seitenhoehe));
}
