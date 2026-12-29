/**
 * Wie weit die Stilregeln einer Ansicht reichen (Tech-Check D13).
 *
 * Klassen gelten in der ganzen App. Die Stildateien der meisten Ansichten lädt die App aber erst mit der Ansicht nach, und dann bleiben
 * sie geladen. Gestaltet so eine Datei eine Klasse, die auch woanders steht, sieht der andere Bildschirm anders aus, sobald die Ansicht
 * einmal offen war: Nach dem Rezeptformular waren im Menüformular die Ziehgriffe weg.
 *
 * `stilGrenzen` nennt jede Regel, die etwas trifft, wo ihre Datei nicht sicher geladen ist. Gerechnet wird aus den Importen und den
 * Klassennamen im Code, ohne Browser; Klassen, die sich erst zur Laufzeit ganz zusammensetzen (`${name}-titel`), sieht sie nicht.
 *
 * Aufruf: node scripts/stilGrenzen.js. In den Tests: src/stilGrenzenPolicy.test.js, dort steht auch, was dagegen hilft.
 */
const fs = require('fs');
const path = require('path');
const { parse } = require('@babel/parser');

const KLASSE = /^-?[A-Za-z_][\w-]*$/;
const TRAEGT_KLASSEN = /klasse|class/i;

/** Alle Dateien unter `ordner`, die für die App zählen: { Pfad ab src: Inhalt } */
function leseQuellen(ordner, ab = ordner) {
  return Object.assign({}, ...fs.readdirSync(ordner, { withFileTypes: true }).map((eintrag) => {
    const voll = path.join(ordner, eintrag.name);
    if (eintrag.isDirectory()) return leseQuellen(voll, ab);
    if (!/\.(js|css)$/.test(eintrag.name) || /\.test\.js$/.test(eintrag.name)) return {};
    return { [path.relative(ab, voll)]: fs.readFileSync(voll, 'utf8') };
  }));
}

function besuche(knoten, tuWas) {
  if (!knoten || typeof knoten.type !== 'string') return;
  tuWas(knoten);
  Object.values(knoten).flat().forEach((kind) => besuche(kind, tuWas));
}

/** Klassen in einem Ausdruck. `rolle-${rolle}` ergibt „rolle-*“. Namen von Variablen und Funktionen darin kommen in `namen`. */
function klassenIn(ausdruck, namen) {
  const klassen = [];
  besuche(ausdruck, (k) => {
    if (k.type === 'Identifier') namen.add(k.name);
    if (k.type === 'StringLiteral') klassen.push(...k.value.split(/\s+/).filter((wort) => KLASSE.test(wort)));
    if (k.type === 'TemplateLiteral') {
      k.quasis.map((teil) => teil.value.cooked).join('\0').split(/\s+/).forEach((wort) => {
        const anfang = wort.split('\0')[0];
        if (KLASSE.test(anfang)) klassen.push(wort !== anfang && /[-_]$/.test(anfang) ? `${anfang}*` : anfang);
      });
    }
  });
  return klassen;
}

/** Was ein Modul lädt und welche Klassen es vergibt */
function leseModul(code, loeseAuf) {
  const baum = parse(code, { sourceType: 'module', plugins: ['jsx'] }).program;
  const importe = [];
  const spaeter = [];
  const klassen = new Set();
  let namen = new Set();
  const sammle = (ausdruck) => klassenIn(ausdruck, namen).forEach((klasse) => klassen.add(klasse));
  const heisst = (knoten) => TRAEGT_KLASSEN.test(knoten?.name || knoten?.value || knoten?.property?.name || '');

  besuche(baum, (k) => {
    if (k.source && /^(Import|Export)\w*Declaration$/.test(k.type)) importe.push(loeseAuf(k.source.value));
    if (k.type === 'CallExpression' && k.callee.type === 'Import') spaeter.push(loeseAuf(k.arguments[0].value));
    if (k.type === 'ImportExpression') spaeter.push(loeseAuf(k.source.value));
    if (k.type === 'JSXAttribute' && heisst(k.name)) sammle(k.value);
    if (k.type === 'ObjectProperty' && heisst(k.key)) sammle(k.value);
    if (k.type === 'AssignmentPattern' && heisst(k.left)) sammle(k.right);
    if (k.type === 'AssignmentExpression' && heisst(k.left)) sammle(k.right);
    if (k.type === 'CallExpression' && k.callee.object?.property?.name === 'classList') k.arguments.forEach(sammle);
  });

  // Steckt eine Klasse in einer Variablen oder Funktion derselben Datei, zählt auch, was dort steht
  const gesehen = new Set();
  while (namen.size > 0) {
    const jetzt = namen;
    namen = new Set();
    jetzt.forEach((name) => gesehen.add(name));
    besuche(baum, (k) => {
      const wert = (k.type === 'VariableDeclarator' && k.init) || (k.type === 'FunctionDeclaration' && k);
      if (!wert || !jetzt.has(k.id?.name) || /^use[A-Z]/.test(wert.callee?.name || '')) return;
      if (wert.body?.type !== 'BlockStatement') sammle(wert);
      else besuche(wert.body, (r) => { if (r.type === 'ReturnStatement' && !/^JSX/.test(r.argument?.type)) sammle(r.argument); });
    });
    namen = new Set([...namen].filter((name) => !gesehen.has(name)));
  }
  return { importe: importe.filter(Boolean), spaeter: spaeter.filter(Boolean), klassen };
}

/** Teilt an `trenner`, aber nicht in Klammern */
function teile(text, trenner) {
  const ergebnis = [''];
  let tiefe = 0;
  [...text].forEach((zeichen) => {
    if ('(['.includes(zeichen)) tiefe += 1;
    if (')]'.includes(zeichen)) tiefe -= 1;
    if (tiefe === 0 && trenner.test(zeichen)) ergebnis.push('');
    else ergebnis[ergebnis.length - 1] += zeichen;
  });
  return ergebnis.map((teil) => teil.trim()).filter(Boolean);
}

/** Selektoren einer Stildatei, ohne die Schritte von @keyframes */
function leseSelektoren(css) {
  const text = css.replace(/\/\*[\s\S]*?\*\//g, '');
  const selektoren = [];
  const offen = [];
  let anfang = 0;
  [...text].forEach((zeichen, i) => {
    if (!'{};'.includes(zeichen)) return;
    if (zeichen === '{') {
      const kopf = text.slice(anfang, i).trim().replace(/\s+/g, ' ');
      if (!kopf.startsWith('@') && offen.every((aussen) => /^@(media|supports|container)/.test(aussen))) selektoren.push(...teile(kopf, /,/));
      offen.push(kopf);
    }
    if (zeichen === '}') offen.pop();
    anfang = i + 1;
  });
  return selektoren;
}

const klassenDes = (selektor) => [...selektor.matchAll(/\.([\w-]+)/g)].map((treffer) => treffer[1]);
const AUSWAHL = /:(?:is|where|has)\(((?:[^()]|\([^()]*\))*)\)/g;

/** Je Stufe eines Selektors, welche Klassen ihr Element braucht: eine Liste von Gruppen, aus jeder genügt eine. :not(…) zählt nicht. */
function leseStufen(selektor) {
  return teile(selektor.replace(/:not\((?:[^()]|\([^()]*\))*\)/g, ''), /[\s>+~]/).map((stufe) => [
    ...klassenDes(stufe.replace(AUSWAHL, '')).map((klasse) => [klasse]),
    ...[...stufe.matchAll(AUSWAHL)].map((treffer) => klassenDes(treffer[1])).filter((gruppe) => gruppe.length > 0),
  ]);
}

const kennt = (klassen, klasse) => klassen.has(klasse) || [...klassen].some((k) => k.endsWith('*') && klasse.startsWith(k.slice(0, -1)));
const passt = (klassen) => (gruppe) => gruppe.some((klasse) => kennt(klassen, klasse));
const vereine = (mengen) => new Set(mengen.flatMap((menge) => [...menge]));

/**
 * @param {Object<string, string>} quellen - aus leseQuellen
 * @param {string} [start] - Datei, mit der die App beginnt
 * @returns {Array<{datei: string, selektor: string, trifft: string[]}>} Regeln und die Dateien, deren Elemente sie ungewollt treffen
 */
function stilGrenzen(quellen, start = 'index.js') {
  const loeseAuf = (von) => (ziel) => {
    const pfad = path.join(path.dirname(von), ziel || '');
    return ziel?.startsWith('.') && [pfad, `${pfad}.js`, path.join(pfad, 'index.js')].find((p) => p in quellen);
  };
  const stildateien = Object.keys(quellen).filter((datei) => datei.endsWith('.css'));
  const module = Object.fromEntries(Object.keys(quellen).filter((datei) => datei.endsWith('.js'))
    .map((datei) => [datei, leseModul(quellen[datei], loeseAuf(datei))]));

  // Eine Ansicht ist alles, was auf einmal nachgeladen wird: das Ziel eines import() mit allen festen Importen
  const mitImporten = (datei, alle = new Set()) => {
    if (!alle.has(datei)) {
      alle.add(datei);
      module[datei]?.importe.forEach((ziel) => mitImporten(ziel, alle));
    }
    return alle;
  };
  const ansichten = [...new Set([start, ...Object.values(module).flatMap((m) => m.spaeter)])].map((datei) => {
    const geladen = [...mitImporten(datei)];
    const js = geladen.filter((d) => module[d]);
    return {
      datei, js, klassen: vereine(js.map((d) => module[d].klassen)), css: new Set(geladen.filter((d) => d.endsWith('.css'))),
    };
  });
  ansichten.forEach((ansicht) => {
    ansicht.eltern = ansichten.filter((a) => a.js.some((d) => module[d].spaeter.includes(ansicht.datei)));
    ansicht.sicher = ansicht.datei === start ? ansicht.css : new Set(stildateien);
    ansicht.umgebung = ansicht.klassen;
  });
  // Sicher geladen ist neben den eigenen Stildateien, was jede Ansicht mitbringt, aus der diese hier aufgeht. Um ihre Elemente herum
  // können dagegen die Klassen jeder dieser Ansichten stehen.
  for (let ruhig = false; !ruhig;) {
    ruhig = true;
    ansichten.filter((a) => a.datei !== start).forEach((a) => {
      const sicher = new Set(stildateien.filter((d) => a.css.has(d) || a.eltern.every((e) => e.sicher.has(d))));
      const umgebung = vereine([a.klassen, ...a.eltern.map((e) => e.umgebung)]);
      if (sicher.size === a.sicher.size && umgebung.size === a.umgebung.size) return;
      ruhig = false;
      Object.assign(a, { sicher, umgebung });
    });
  }

  return stildateien.sort().flatMap((datei) => leseSelektoren(quellen[datei]).flatMap((selektor) => {
    const stufen = leseStufen(selektor);
    const letzte = stufen.findLast((gruppen) => gruppen.length > 0);
    // Ohne Klasse gilt eine Regel überall, außer sie hängt an einer ID oder an einem Zustand der Seite
    if (!letzte && /#|\[data-/.test(selektor)) return [];
    const trifft = ansichten.filter((a) => !a.sicher.has(datei) && stufen.every((gruppen) => gruppen.every(passt(a.umgebung))))
      .flatMap((a) => (letzte ? a.js.filter((d) => letzte.some(passt(module[d].klassen))) : [a.datei]));
    return trifft.length > 0 ? [{ datei, selektor, trifft: [...new Set(trifft)] }] : [];
  }));
}

if (require.main === module) {
  const funde = stilGrenzen(leseQuellen(path.join(__dirname, '..', 'src')));
  funde.forEach(({ datei, selektor, trifft }) => console.log(`${datei}  ${selektor}  →  ${trifft.join(', ')}`));
  console.log(`${funde.length} Regeln reichen in eine andere Ansicht.`);
}

module.exports = { leseQuellen, stilGrenzen };
