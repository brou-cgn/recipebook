const test = require('node:test');
const assert = require('node:assert/strict');
const {istClaudeLeseabruf, rezeptLesefassungHtml} = require('./rezeptLesefassung');

test('erkennt den Abruf aus einem Claude-Gespräch, nicht Training, Suche oder Browser', () => {
  [
    'Mozilla/5.0 AppleWebKit/537.36 (KHTML, like Gecko; compatible; Claude-User/1.0; +Claude-User@anthropic.com)',
    'Claude-User (claude-code/2.1.0; +https://support.anthropic.com/)',
  ].forEach((ua) => assert.equal(istClaudeLeseabruf(ua), true, ua));

  [
    'Mozilla/5.0 AppleWebKit/537.36 (KHTML, like Gecko; compatible; ClaudeBot/1.0; +claudebot@anthropic.com)',
    'Mozilla/5.0 AppleWebKit/537.36 (KHTML, like Gecko; compatible; Claude-SearchBot/1.0; +https://www.anthropic.com)',
    'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 Mobile/15E148 Safari/604.1',
    'WhatsApp/2.23.20.0',
    '',
    undefined,
  ].forEach((ua) => assert.equal(istClaudeLeseabruf(ua), false, String(ua)));
});

test('enthält Titel, Eckdaten, Zutaten und Schritte mit Zwischenüberschriften', () => {
  const html = rezeptLesefassungHtml({
    title: 'Linsen-Dal',
    description: 'Schnell und würzig',
    portionen: 2,
    kochdauer: '30',
    schwierigkeit: 2,
    kulinarik: ['Indisch'],
    speisekategorie: 'Hauptgericht',
    naehrwerte: {kalorien: 1200},
    ingredients: [
      {type: 'heading', text: 'Für das Dal'},
      '200 g rote Linsen',
      {text: '1 Dose Kokosmilch'},
      {type: 'heading', text: 'Zum Servieren'},
      'Koriander',
      '',
    ],
    steps: ['Linsen waschen.', {text: 'Mit Kokosmilch köcheln.'}],
    notizen: 'Hält sich\n3 Tage.',
    sourceUrl: 'https://example.org/dal',
  }, {canonicalUrl: 'https://broubook.web.app/share/abc'});

  assert.match(html, /<h1>Linsen-Dal<\/h1>/);
  assert.match(html, /<p>Schnell und würzig<\/p>/);
  assert.match(html, /<dt>Portionen<\/dt><dd>2<\/dd>/);
  assert.match(html, /<dt>Zeit<\/dt><dd>30 Minuten<\/dd>/);
  assert.match(html, /<dt>Schwierigkeit<\/dt><dd>2 von 5<\/dd>/);
  assert.match(html, /<dt>Kategorie<\/dt><dd>Hauptgericht<\/dd>/);
  assert.match(html, /<dt>Kulinarik<\/dt><dd>Indisch<\/dd>/);
  assert.match(html, /<dt>Kalorien<\/dt><dd>ca\. 600 kcal pro Portion<\/dd>/);
  assert.match(html, /<h2>Zutaten<\/h2>\n<h3>Für das Dal<\/h3>\n<ul>\n<li>200 g rote Linsen<\/li>\n<li>1 Dose Kokosmilch<\/li>\n<\/ul>\n<h3>Zum Servieren<\/h3>\n<ul>\n<li>Koriander<\/li>\n<\/ul>/);
  assert.match(html, /<h2>Zubereitung<\/h2>\n<ol>\n<li>Linsen waschen\.<\/li>\n<li>Mit Kokosmilch köcheln\.<\/li>\n<\/ol>/);
  assert.match(html, /<p>Hält sich<br>\n3 Tage\.<\/p>/);
  assert.match(html, /Quelle: <a href="https:\/\/example\.org\/dal">/);
  assert.match(html, /<link rel="canonical" href="https:\/\/broubook\.web\.app\/share\/abc">/);
  assert.match(html, /<meta name="robots" content="noindex, nofollow">/);
  assert.doesNotMatch(html, /<li><\/li>/);
});

test('gibt keine internen Felder aus', () => {
  const html = rezeptLesefassungHtml({
    title: 'Suppe',
    authorId: 'uid-geheim',
    groupId: 'liste-geheim',
    shareId: '81a9ba26-c6e0-4fde-8501-340c248ae246',
    ingredients: ['Wasser'],
  });
  ['uid-geheim', 'liste-geheim', '81a9ba26'].forEach((wert) => assert.ok(!html.includes(wert), wert));
});

test('maskiert HTML und lässt nur http(s)-Quellen zu', () => {
  const html = rezeptLesefassungHtml({
    title: '<script>alert(1)</script>',
    ingredients: ['<img src=x onerror=alert(1)>'],
    steps: [{type: 'heading', text: '<b>Teig</b>'}, 'a & b'],
    sourceUrl: 'javascript:alert(1)',
  });
  assert.ok(!html.includes('<script>alert'));
  assert.ok(!html.includes('<img'));
  assert.ok(!html.includes('<b>Teig'));
  assert.match(html, /&lt;script&gt;alert\(1\)&lt;\/script&gt;/);
  assert.match(html, /<li>a &amp; b<\/li>/);
  assert.ok(!html.includes('javascript:'));
});

test('Rezept-Verweise: Name mit Menge, Sprung zum mitgelieferten verlinkten Rezept', () => {
  const html = rezeptLesefassungHtml({
    title: 'Burger',
    ingredients: [
      '2 EL #recipe:sauce1:Burgersauce',
      '#recipe:bun9:Brioche-Buns',
    ],
  }, {
    verlinkteRezepte: [{id: 'sauce1', title: 'Burgersauce', ingredients: ['Mayo'], steps: ['Verrühren.']}],
  });

  assert.match(html, /<li>2 EL <a href="#rezept-sauce1">Burgersauce<\/a> \(eigenes Rezept, siehe unten\)<\/li>/);
  // Nicht mitgeliefert (z. B. andere Liste): nur der Name, kein toter Sprung.
  assert.match(html, /<li>Brioche-Buns \(eigenes Rezept\)<\/li>/);
  assert.ok(!html.includes('#recipe:'));
  assert.match(html, /<h2>Verlinkte Rezepte<\/h2>\n<section>\n<h3 id="rezept-sauce1">Burgersauce<\/h3>/);
  assert.match(html, /<h4>Zutaten<\/h4>\n<ul>\n<li>Mayo<\/li>/);
});

test('ein fast leeres Rezept ergibt trotzdem ein gültiges Dokument', () => {
  const html = rezeptLesefassungHtml({});
  assert.match(html, /^<!DOCTYPE html>/);
  assert.match(html, /<h1>Rezept<\/h1>/);
  assert.ok(!html.includes('<dl>'));
  assert.ok(!html.includes('Zutaten'));
});
