#!/usr/bin/env node
/**
 * Fotografiert eine feste Liste von Bildschirmen der App gegen die lokalen Emulatoren
 * (docs/setup/screenshots.md): hell und dunkel, Desktop (1280 px) und Handy (iPhone 13).
 * Startet dafür selbst den Vite-Dev-Server mit REACT_APP_USE_EMULATORS=true und beendet ihn
 * am Ende. Erwartet laufende Emulatoren mit den Testdaten aus seed.js (run.sh erledigt beides).
 *
 * Aufruf: node scripts/screenshots/capture.js [Ausgabeordner] [--only name,name]
 *         [--variants desktop-hell,handy-dunkel] [--css entwurf.css]
 * --css legt ein Stylesheet über die App (Gestaltungsentwürfe auf den echten Bildschirmen,
 * ohne App-Code zu ändern).
 * Ergebnis: <Ausgabe>/<variante>/<bildschirm>.png und <Ausgabe>/index.html zum Durchsehen.
 * Braucht Playwright mit Chromium (in den Cloud-Sessions vorinstalliert).
 */
const { spawn } = require('child_process');
const fs = require('fs');
const path = require('path');
const { chromium, devices } = require('playwright');
const {
  ACCOUNT, SEED_NOW, MENU_SONNTAG_SECTIONS, RECIPES, patchAccount, patchDoc, setDoc, getDoc, deleteDoc, accountUid, placeholderImage,
  kategorieBild,
} = require('./seed');
const WILDMENUE = require('./wildmenue');

const ROOT = path.join(__dirname, '..', '..');
const PORT = Number(process.env.SCREENSHOT_PORT || 5174);
const URL = `http://127.0.0.1:${PORT}/`;

// Deutscher Browser: Seiten ohne Anmeldung folgen der Sprache des Browsers (Mehrsprachigkeit,
// Entscheidung O). Ohne locale meldet Chromium en-US, dann erschienen Anmeldung und Registrierung
// englisch, und Bildschirme mit deutschen Knopfnamen (registrieren) fänden ihren Knopf nicht.
const BROWSER = { locale: 'de-DE' };

const VARIANTS = [
  { name: 'desktop-hell', context: { ...BROWSER, viewport: { width: 1280, height: 860 }, deviceScaleFactor: 2 }, dark: false },
  { name: 'desktop-dunkel', context: { ...BROWSER, viewport: { width: 1280, height: 860 }, deviceScaleFactor: 2 }, dark: true },
  { name: 'handy-hell', context: { ...devices['iPhone 13'], ...BROWSER }, dark: false },
  { name: 'handy-dunkel', context: { ...devices['iPhone 13'], ...BROWSER }, dark: true },
  // iPad quer und hochkant: nur für Bildschirme, die es in `variants` nennen, sonst dauerte ein voller Lauf doppelt so lange
  { name: 'tablet-hell', context: { ...devices['iPad Pro 11 landscape'], ...BROWSER }, dark: false, nurGenannt: true },
  { name: 'tablet-dunkel', context: { ...devices['iPad Pro 11 landscape'], ...BROWSER }, dark: true, nurGenannt: true },
  { name: 'tablet-hoch-hell', context: { ...devices['iPad Pro 11'], ...BROWSER }, dark: false, nurGenannt: true },
  { name: 'tablet-hoch-dunkel', context: { ...devices['iPad Pro 11'], ...BROWSER }, dark: true, nurGenannt: true },
];
const passtZu = (screen, variant) => (screen.variants ? screen.variants.includes(variant.name) : !variant.nurGenannt);

const pause = (page, ms = 700) => page.waitForTimeout(ms);

/**
 * Geschätzter Ablauf der Linsensuppe (Teil `ki`), passend zum Rezept aus seed.js (gleicher inputHash).
 * Mit `rezepteBeimAufgiessen` braucht „Linsen aufgießen“ verlinkte Rezepte (dann mit linsensuppeMitBruehe()).
 */
function ablaufprofilLinsensuppe(rezept = RECIPES.find((r) => r.id === 'rezept-linsensuppe'), rezepteBeimAufgiessen = []) {
  const { ablaufInputHash, portionenBasis, SCHEMA_VERSION } = require('../../functions/shared/ablaufprofil');
  const kurz = (de, en, fr) => ({ de, en, fr });
  const leer = { grad: null, heizart: null, griffStart: null, griffEnde: null, empfindlich: [], vorab: false, rezepte: [] };
  const abschnitte = [
    { ...leer, id: 'a1', kurz: kurz('Gemüse würfeln', 'Dice the vegetables', 'Couper les légumes en dés'), schritte: [1],
      minuten: 10, haende: true, betreuung: 'dauernd', geraet: 'keins', nach: [], wartetHoechstens: 60, quelle: 'geschaetzt' },
    { ...leer, id: 'a2', kurz: kurz('Gemüse anschwitzen', 'Sweat the vegetables', 'Faire suer les légumes'), schritte: [1],
      minuten: 5, haende: true, betreuung: 'dauernd', geraet: 'herd', nach: ['a1'], wartetHoechstens: 30, quelle: 'geschaetzt' },
    { ...leer, id: 'a3', kurz: kurz('Linsen aufgießen', 'Add lentils and stock', 'Ajouter lentilles et bouillon'), schritte: [2],
      minuten: 3, haende: true, betreuung: 'dauernd', geraet: 'herd', nach: ['a2'], rezepte: rezepteBeimAufgiessen,
      wartetHoechstens: 0, quelle: 'geschaetzt' },
    { ...leer, id: 'a4', kurz: kurz('Linsen köcheln', 'Simmer the lentils', 'Faire mijoter les lentilles'), schritte: [3],
      minuten: 20, haende: false, betreuung: 'ab_und_zu', geraet: 'herd', nach: ['a3'], wartetHoechstens: 120, vorab: true,
      griffEnde: 'vom_herd', quelle: 'rezept' },
    { ...leer, id: 'a5', kurz: kurz('Pürieren und abschmecken', 'Blend and season', 'Mixer et assaisonner'), schritte: [3],
      minuten: 5, haende: true, betreuung: 'dauernd', geraet: 'keins', nach: ['a4'], wartetHoechstens: 120, vorab: true,
      quelle: 'geschaetzt' },
  ];
  return {
    ki: {
      abschnitte, inputHash: ablaufInputHash(rezept), portionenBasis: portionenBasis(rezept), schemaVersion: SCHEMA_VERSION,
      modell: 'testdaten', modellAntwort: null, erstelltAm: 0,
    },
    fehlversuch: null,
  };
}

/** Linsensuppe, deren Gemüsebrühe ein verlinktes eigenes Rezept ist (das es in den Testdaten nicht gibt). */
function linsensuppeMitBruehe() {
  const rezept = RECIPES.find((r) => r.id === 'rezept-linsensuppe');
  const ingredients = rezept.ingredients.map((zutat) => (zutat === '1 l Gemüsebrühe' ? '1 l #recipe:rezept-gemuesebruehe:Gemüsebrühe' : zutat));
  return { ...rezept, ingredients };
}

/** Linsensuppe ohne geltenden Teil, mit verworfener Schätzung zum aktuellen Stand (Diagnose für Admins). */
function ablaufFehlversuchLinsensuppe() {
  const { ki } = ablaufprofilLinsensuppe();
  return {
    fehlversuch: {
      inputHash: ki.inputHash, schemaVersion: ki.schemaVersion, fehler: 'gruppe_fehlt', detail: ['gefluegel'],
      antwortText: '{"abschnitte":[]}', modell: 'testdaten', modellAntwort: null, am: Date.UTC(2026, 11, 21, 14, 30),
    },
  };
}

/** Platzhalter-Flaschenfoto im Hochformat mit eigener Farbe und Aufschrift (Weine nur für einzelne Bildschirme). */
function flaschenFoto(farbe, text) {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="300" height="1000" viewBox="0 0 300 1000">
<rect x="128" y="20" width="44" height="110" rx="6" fill="#222"/>
<path d="M126 130 L174 130 L174 260 Q250 330 250 420 L250 950 Q250 980 220 980 L80 980 Q50 980 50 950 L50 420 Q50 330 126 260 Z" fill="${farbe}"/>
<rect x="70" y="520" width="160" height="230" fill="#f4efe1"/>
<text x="150" y="650" font-family="serif" font-size="30" fill="#555" text-anchor="middle">${text}</text>
</svg>`;
  return `data:image/svg+xml;utf8,${encodeURIComponent(svg)}`;
}

// Abmelden ohne Menü: Firebase Auth hält die Anmeldung in IndexedDB (firebaseLocalStorageDb). Auf einer Datei
// derselben Herkunft (favicon.ico) läuft die App nicht und hält die Datenbank nicht offen.
async function abmelden(page) {
  await page.goto(`${URL}favicon.ico`);
  await page.evaluate(() => new Promise((resolve, reject) => {
    const anfrage = indexedDB.deleteDatabase('firebaseLocalStorageDb');
    anfrage.onsuccess = () => resolve();
    anfrage.onerror = () => reject(anfrage.error);
    anfrage.onblocked = () => reject(new Error('firebaseLocalStorageDb ist noch geöffnet'));
  }));
}

async function openMenuItem(page, label) {
  await page.locator('.hamburger-btn').click();
  await page.locator('.hamburger-dropdown').getByText(label, { exact: true }).click();
  await pause(page, 1200);
}

// Rezepte und Ablaufprofile des Wildmenüs (wildmenue.js); das Menü selbst legt jeder Bildschirm mit seinem Datum an
async function legeWildmenueAn(uid, { ohneProfil = [] } = {}) {
  for (const { id, hue, ...rezept } of WILDMENUE.REZEPTE) {
    const bild = placeholderImage(hue, rezept.title);
    await setDoc(`recipes/${id}`, { ...rezept, authorId: uid, privat: false, image: bild, images: [{ url: bild, isDefault: true }], createdAt: SEED_NOW.toISOString() });
  }
  for (const [id, profil] of Object.entries(WILDMENUE.PROFILE)) if (!ohneProfil.includes(id)) await setDoc(`ablaufprofile/${id}`, profil);
}

/** Ein Hochformat-Foto (JPEG) mit einem Gesicht im oberen Drittel, wie vom Handy: zum Hochladen als Profilfoto. */
async function testPortraet(page, farbe) {
  const maler = await page.context().newPage();
  await maler.setViewportSize({ width: 600, height: 900 });
  // Ohne Viewport-Angabe rechnet ein Handy mit 980 px Breite, das Bild bekäme einen weißen Rand
  await maler.setContent(`<meta name="viewport" content="width=600"><body style="margin:0"><svg width="600" height="900"><rect width="600" height="900" fill="${farbe}"/>
    <ellipse cx="300" cy="900" rx="260" ry="330" fill="#2f5d62"/><circle cx="300" cy="370" r="170" fill="#f0c9a4"/>
    <circle cx="240" cy="350" r="16"/><circle cx="360" cy="350" r="16"/><path d="M230 430q70 60 140 0" fill="none" stroke="#000" stroke-width="10"/></svg>`);
  const bild = await maler.screenshot({ type: 'jpeg', quality: 80 });
  await maler.close();
  return bild;
}

/** Öffnet die persönlichen Daten und lädt dort ein Profilfoto hoch. */
async function ladeProfilfotoHoch(page) {
  const buffer = await testPortraet(page, '#8fb8c9');
  await openMenuItem(page, 'Testkoch Beispiel');
  await page.locator('input.personal-data-foto-datei').setInputFiles({ name: 'ich.jpg', mimeType: 'image/jpeg', buffer });
  await page.locator('.personal-data-avatar img').waitFor();
}

/** Mitglieder für „Mein Netzwerk“ (erfunden): zwei offene Anfragen, ein Follower, eine Person, der das Testkonto folgt, eine blockierte. Mira und Paula haben ein Profilfoto. */
const NETZWERK_NAMEN = {
  'mitglied-mira': ['Mira', 'Muster'], 'mitglied-ole': ['Ole', 'Ohnesorg'], 'mitglied-paula': ['Paula', 'Probe'],
  'mitglied-quirin': ['Quirin', 'Quast'], 'mitglied-rosa': ['Rosa', 'Rührig'],
};

/** Schaltet Folgen frei, legt das Netzwerk an und räumt beides danach wieder ab. */
async function mitNetzwerk(page, aktion) {
  const uid = await accountUid();
  const folgt = (von, zu, status) => [`follows/${von}_${zu}`, { followerId: von, followeeId: zu, status, createdAt: SEED_NOW }];
  const bild = `data:image/jpeg;base64,${(await testPortraet(page, '#e2b36f')).toString('base64')}`;
  const dokumente = [
    ['profilfotos/mitglied-mira', { bild }],
    ['profilfotos/mitglied-paula', { bild }],
    ...Object.entries(NETZWERK_NAMEN).map(([id, [vorname, nachname]]) => [`publicProfiles/${id}`, { vorname, nachname, versteckt: false, recipe_count: 0 }]),
    folgt('mitglied-mira', uid, 'pending'),
    folgt('mitglied-ole', uid, 'pending'),
    folgt('mitglied-paula', uid, 'accepted'),
    folgt(uid, 'mitglied-paula', 'accepted'),
    [`users/${uid}/followInbox/mitglied-mira`, { createdAt: SEED_NOW }],
    [`users/${uid}/followInbox/mitglied-ole`, { createdAt: SEED_NOW }],
    [`users/${uid}/followBlocks/mitglied-quirin`, { createdAt: SEED_NOW }],
  ];
  await patchDoc('rolePermissions/admin', { follow: true });
  for (const [pfad, daten] of dokumente) await setDoc(pfad, daten);
  try {
    await page.reload({ waitUntil: 'load' });
    await page.locator('.hamburger-btn').waitFor({ timeout: 30000 });
    await openMenuItem(page, 'Chefkoch & mehr');
    await page.getByRole('button', { name: /Mein Netzwerk/ }).first().click();
    await page.locator('.network-list').first().waitFor();
    await aktion();
  } finally {
    await patchDoc('rolePermissions/admin', { follow: undefined });
    for (const [pfad] of dokumente) await deleteDoc(pfad);
  }
}

/** Antwortet statt der Cloud Function wichtelVerwalten, die im Emulator nicht läuft (Protokoll der Callables: {result}). */
async function mitWichtelRunde(page, { ausgelost }) {
  const cors = { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': '*', 'Access-Control-Allow-Methods': 'POST, OPTIONS' };
  const runde = {
    id: 'runde-test', titel: 'Weihnachten bei Beispiels', anlass: 'weihnachten', budget: '20', hinweis: 'Gern etwas Selbstgemachtes.',
    datum: '2026-12-24', status: ausgelost ? 'ausgelost' : 'offen', teilnehmerAnzahl: 3, erstelltAm: SEED_NOW.getTime(),
    ausgelostAm: ausgelost ? SEED_NOW.getTime() : null,
  };
  const teilnehmer = [
    { id: 't1', name: 'Mira Muster', token: 'a', geoeffnet: true, gezogen: ausgelost, gekauft: false, ausschluesse: ['t2'], gastId: null, mail: null },
    { id: 't2', name: 'Ole Ohnesorg', token: 'b', geoeffnet: false, gezogen: false, gekauft: false, ausschluesse: ['t1'], gastId: 'gast-ole', mail: ausgelost ? { status: 'gesendet', am: SEED_NOW.getTime() } : null },
    { id: 't3', name: 'Paula Probe', token: 'c', geoeffnet: true, gezogen: ausgelost, gekauft: ausgelost, ausschluesse: [], gastId: null, mail: null },
  ];
  await page.route('**/wichtelVerwalten', (route) => {
    if (route.request().method() === 'OPTIONS') return route.fulfill({ status: 204, headers: cors });
    const { aktion } = route.request().postDataJSON().data;
    const result = aktion === 'liste' ? { runden: [runde] } : { runde, teilnehmer };
    return route.fulfill({ status: 200, headers: cors, contentType: 'application/json', body: JSON.stringify({ result }) });
  });
}

/**
 * Öffnet „Ablaufprofile nachtragen“ (Einstellungen › KI, Abendplaner Paket I) mit seiner Vorschau. Antwortet statt der Cloud Function
 * backfillAblaufprofile, die im Emulator nicht läuft: erst mit der Vorschau, dann mit einem Lauf aus einer Seite, danach mit dem Ergebnis.
 */
async function oeffneAblaufNachtrag(page) {
  const cors = { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': '*', 'Access-Control-Allow-Methods': 'POST, OPTIONS' };
  const ruht = { aktuell: 0, fehlversuch: 0, bleibt: 0, regeln: 0, keineSchritte: 0, importLaeuft: 0 };
  const vorher = {
    stand: 2, gesamt: 60, faelle: { neuSchaetzen: 41, schaetzen: 6, ergaenzen: 7, benennen: 3 }, ruht: { ...ruht, aktuell: 2, fehlversuch: 1 },
    dollar: 0.44, minuten: 4, ansehen: [],
  };
  const nachher = {
    stand: 2, gesamt: 60, faelle: { neuSchaetzen: 0, schaetzen: 0, ergaenzen: 0, benennen: 0 }, ruht: { ...ruht, aktuell: 57, bleibt: 2, fehlversuch: 1 },
    dollar: 0, minuten: 0, ansehen: [
      { id: 'rezept-spargel', titel: 'Grüner Spargel mit Zitronenbutter', neueAbschnitte: 1 },
      { id: 'rezept-linsensuppe', titel: 'Linsensuppe mit Kreuzkümmel', neueAbschnitte: 2 },
    ],
  };
  let gelaufen = false;
  await page.route('**/backfillAblaufprofile', (route) => {
    if (route.request().method() === 'OPTIONS') return route.fulfill({ status: 204, headers: cors });
    const { vorschau } = route.request().postDataJSON().data;
    if (!vorschau) gelaufen = true;
    const seite = { geprueft: 60, neu: 54, uebersprungen: 3, fehlgeschlagen: ['x', 'y', 'z'], naechsterCursor: null, fertig: true, gesamt: 60 };
    return route.fulfill({
      status: 200, headers: cors, contentType: 'application/json',
      body: JSON.stringify({ result: vorschau ? (gelaufen && nachher) || vorher : seite }),
    });
  });
  await openMenuItem(page, 'Einstellungen');
  await page.locator('.tab-button', { hasText: 'KI-Einstellungen' }).first().click();
  await page.getByRole('button', { name: 'Ablaufprofile nachtragen' }).click();
  await page.getByText(/^Kostet rund/).waitFor();
}

/** Stellt im offenen Ablauf ein, über wie viele Tage die Vorbereitung geht. Erst wenn der neue Plan gespeichert ist, darf die Uhr weiter, sonst rechnet er schon mit der späteren. */
async function stelleVortageEin(page, tage) {
  await page.getByRole('button', { name: /Vortag/ }).click();
  const wahl = page.getByRole('dialog', { name: 'Vorbereitung' });
  await wahl.getByRole('radio', { name: String(tage) }).click();
  await wahl.getByRole('button', { name: 'Übernehmen' }).click();
  const gespeichert = async () => (await getDoc('menus/menu-wild')).fields.ablauf?.mapValue.fields.vorbereitung?.mapValue.fields.tage.integerValue;
  for (let i = 0; i < 120 && (await gespeichert()) !== String(tage); i++) await pause(page, 250);
}

async function raeumeWildmenueAuf() {
  await deleteDoc('menus/menu-wild');
  for (const { id } of WILDMENUE.REZEPTE) {
    await deleteDoc(`recipes/${id}`);
    await deleteDoc(`ablaufprofile/${id}`);
  }
}

/** Zieht eine Zeile der Mise en Place mit gedrückter Maustaste nach links, bis ihr Löschknopf offen steht. */
async function wischeMitMaus(page, zeile) {
  await zeile.scrollIntoViewIfNeeded();
  const { x, y } = await zeile.locator('.ablauf-mise-name').boundingBox();
  await page.mouse.move(x + 20, y + 8);
  await page.mouse.down();
  await page.mouse.move(x - 80, y + 8, { steps: 5 });
  await page.mouse.up();
  await zeile.locator('.swipe-delete-action').waitFor();
}

// Neues Rezept: Nur dort gibt es die Import-Knöpfe (Webimport, Foto-Scan, Rezept importieren)
async function openNewRecipeForm(page) {
  await openMenuItem(page, 'Kochbuch');
  // Am Rechner in der Seitenleiste, am Handy schwebend; der jeweils andere Knopf ist da, aber ausgeblendet
  await page.locator('[aria-label^="Rezept hinzufügen"]:visible').first().click();
  await page.locator('.recipe-form').first().waitFor();
  await pause(page, 800);
}

// Das Menü „Sonntagsessen“ im Formular
async function openMenuForm(page) {
  await openMenuItem(page, 'Festtafel');
  await page.getByText('Sonntagsessen', { exact: true }).first().click();
  await pause(page, 1000);
  await page.locator('[title="Menü bearbeiten"]:visible, .edit-fab-button:visible').first().click();
  await page.locator('.menu-form-container').first().waitFor();
}

// Zwei Fotos im Rezeptformular gewählt, das Hochladen bleibt hängen: Sonst wäre der Zustand nach einem Augenblick vorbei
async function openFormMitLadendenFotos(page) {
  await page.route('**/v0/b/*/o**', (route) => (route.request().method() === 'POST' ? undefined : route.continue()));
  await openRecipe(page, 'Linsensuppe mit Kreuzkümmel');
  await page.locator('[title="Rezept bearbeiten"]').first().click();
  await page.locator('.recipe-form').waitFor();
  const foto = await page.screenshot();
  await page.setInputFiles('#imageFile', [1, 2].map((n) => ({ name: `foto${n}.png`, mimeType: 'image/png', buffer: foto })));
  await page.locator('.multi-image-item--laedt').first().waitFor();
  await pause(page, 600);
}

// Teilen aus einer anderen App: Der Service-Worker legt die Daten in IndexedDB ab, die App liest sie
// beim Aufruf mit ?share-target (useGeteilteInhalte.js) und öffnet den universellen Import
async function shareIntoApp(page, data) {
  await page.evaluate((shared) => new Promise((resolve, reject) => {
    const req = indexedDB.open('recipebook-settings', 1);
    req.onupgradeneeded = () => {
      if (!req.result.objectStoreNames.contains('settings')) req.result.createObjectStore('settings');
    };
    req.onsuccess = () => {
      const tx = req.result.transaction(['settings'], 'readwrite');
      tx.objectStore('settings').put(shared, 'pendingSharedData');
      tx.oncomplete = () => { req.result.close(); resolve(); };
      tx.onerror = () => reject(tx.error);
    };
    req.onerror = () => reject(req.error);
  }), data);
  await page.goto(`${URL}?share-target`, { waitUntil: 'load' });
}

async function openRecipe(page, title) {
  await openMenuItem(page, 'Kochbuch');
  await page.getByText(title, { exact: true }).first().click();
  await pause(page, 1200);
}

// Einkaufsliste der Linsensuppe mit noch nicht gefragtem Vorrat (Bildschirme „einkaufsliste-vorrat-…“). Zutaten mit
// IDs bekommt die Suppe nur dafür, danach sind Rezept und Vorrat wieder wie in seed.js.
const ZUTATEN_MIT_ID = [
  ['250 g rote Linsen', 'linse_rot'], ['1 Zwiebel', 'zwiebel'], ['Salz', 'salz'], ['2 Karotten', 'karotte'],
  ['1 l Gemüsebrühe', 'gemuesebruehe'], ['1 TL Kreuzkümmel', 'kreuzkuemmel'], ['Pfeffer', 'pfeffer'],
  ['Muskat', 'muskat'], ['1 Zitrone', 'zitrone'], ['820 g Mehl', 'weizenmehl'], ['1 EL Honig', 'honig'],
  ['3 EL Olivenöl', 'olivenoel'], ['200 g Joghurt', 'joghurt'], ['1 Lorbeerblatt', 'lorbeerblatt'],
  ['1 Bund Koriander', 'koriander'], ['50 g Butter', 'butter'],
].map(([text, ingredientID]) => ({ type: 'ingredient', text, ingredientID }));

async function mitEinkaufsliste(page, fn) {
  const uid = await accountUid();
  const original = RECIPES.find((r) => r.id === 'rezept-linsensuppe').ingredients;
  const gemerkt = `users/${uid}/einkaufslisten/rezept_rezept-linsensuppe`;
  await deleteDoc(`vorrat/${uid}`);
  await deleteDoc(gemerkt);
  await patchDoc('recipes/rezept-linsensuppe', { ingredients: ZUTATEN_MIT_ID });
  try {
    await openRecipe(page, 'Linsensuppe mit Kreuzkümmel');
    await page.getByLabel('Einkaufsliste öffnen').first().click();
    await page.getByText('Was hast du immer da?').waitFor();
    await pause(page, 600);
    await fn(gemerkt);
  } finally {
    await patchDoc('recipes/rezept-linsensuppe', { ingredients: original });
    await deleteDoc(`vorrat/${uid}`);
    await deleteDoc(gemerkt);
  }
}

// Der Apfelkuchen mit mehreren Zwischenüberschriften: Schritte 1.1, 1.2, 2.1 (src/utils/schrittNummern.js), im zweiten
// Abschnitt zweistellig, am Ende der Signature-Satz ohne Nummer
const KUCHEN_GEGLIEDERT = [
  { type: 'heading', text: 'Teig' },
  { type: 'step', text: 'Butter, Zucker und Eier cremig rühren, bis die Masse hell ist und sich der Zucker ganz gelöst hat, dann Mehl unterheben.' },
  { type: 'step', text: 'Teig aufs Blech streichen.' },
  { type: 'heading', text: 'Belag' },
  ...['Äpfel schälen.', 'Vierteln.', 'Entkernen.', 'In Spalten schneiden.', 'Mit Zitrone beträufeln.', 'Zucker und Zimt mischen.', 'Mandeln hacken.',
    'Apfelspalten auf den Teig legen.', 'Zimtzucker darüberstreuen.', 'Mandeln darauf verteilen und leicht andrücken, damit sie beim Backen nicht verrutschen.',
  ].map((text) => ({ type: 'step', text })),
  { type: 'heading', text: 'Backen' },
  { type: 'step', text: 'Bei 180 °C 35 Minuten backen.' },
  { type: 'step', text: 'Lasst es euch schmecken!', isAuthorSignature: true },
];

async function mitGegliedertenSchritten(run) {
  await patchDoc('recipes/rezept-apfelkuchen', { steps: KUCHEN_GEGLIEDERT });
  try {
    await run();
  } finally {
    await patchDoc('recipes/rezept-apfelkuchen', { steps: RECIPES.find((r) => r.id === 'rezept-apfelkuchen').steps });
  }
}

// Verlinkte Rezepte auf der Einkaufsliste (Bildschirme „einkaufsliste-verlinkt-…“): Apfelkuchen der Familienliste und
// ein Glühwein im Sommerfest verlinken ein Rezept, das selbst nicht in Liste oder Event steht, und eins, das es nicht
// gibt. Danach sind Apfelkuchen und Event wieder wie in seed.js.
async function mitVerlinktenRezepten(run) {
  const uid = await accountUid();
  const event = `users/${uid}/events/event-sommerfest`;
  const gemerkt = ['liste_familie', 'event_event-sommerfest'].map((id) => `users/${uid}/einkaufslisten/${id}`);
  const { id: _id, hue, ingredients, ...vorlage } = RECIPES.find((r) => r.id === 'rezept-apfelkuchen');
  const rezept = (id, daten) => setDoc(`recipes/${id}`, {
    ...vorlage, image: placeholderImage(hue), authorId: uid, groupId: 'oeffentlich', publishedToPublic: true, isPrivate: false,
    createdAt: SEED_NOW.toISOString(), ...daten,
  });
  const einheiten = [{ einheitsgroesse: 0.2, einheit: 'Glas', gebindeinheit: '', einheitenProGebinde: '' }];
  await rezept('rezept-sirup', {
    title: 'Glühweinsirup', portionen: 100, ingredients: ['200 ml Wasser', '2 Zimtstangen', '8 Gewürznelken', '1 Orange'],
  });
  await rezept('rezept-gluehwein', {
    title: 'Glühwein', portionen: 8,
    ingredients: ['1000 ml Rotwein', '100 ml #recipe:rezept-sirup:Glühweinsirup', '1 mal #recipe:geloescht:Gewürzzucker'],
  });
  await patchDoc('recipes/rezept-apfelkuchen', {
    ingredients: [...ingredients, '50 ml #recipe:rezept-sirup:Glühweinsirup', '1 mal #recipe:geloescht:Wiener Boden'],
  });
  await patchDoc(event, { berechnung: { ergebnis: [{
    kategorie: 'd1:0', drinkId: 'd1', drinkLabel: '#recipe:rezept-gluehwein:Glühwein', isCustomDrink: true, einheitIdx: 0,
    literMitPuffer: 4.8, gebinde: null, gebindeGroesseLiter: 0.2, einheiten,
  }] } });
  // Leer heißt „Nicht jetzt“: Die Frage nach dem Vorrat läge sonst über der Liste
  await setDoc(`vorrat/${uid}`, { zutaten: [], updatedAt: new Date() });
  try {
    await run();
  } finally {
    await patchDoc('recipes/rezept-apfelkuchen', { ingredients });
    await patchDoc(event, { berechnung: { ergebnis: [] } });
    for (const pfad of ['recipes/rezept-sirup', 'recipes/rezept-gluehwein', `vorrat/${uid}`, ...gemerkt]) await deleteDoc(pfad);
  }
}

// Rezepte ohne eigenes Bild (Tech-Check P34): Apfelkuchen (Dessert), Thai-Curry und Aglio e olio (Hauptgericht) verlieren
// image und images, dazu kommen Kategoriebilder für Dessert und Hauptgericht. Die App zeigt dann das
// Kategoriebild, ohne es im Rezept zu speichern. Nur für die Bildschirme „kategoriebild-…“; danach sind
// Rezepte und Kategoriebilder wieder wie in seed.js.
const OHNE_BILD = ['rezept-apfelkuchen', 'rezept-thai-curry', 'rezept-aglio-olio'];
const KATEGORIEBILDER = [
  { id: 'kat-dessert', image: kategorieBild('Dessert', 330), categories: ['Dessert'], order: 0 },
  { id: 'kat-hauptgericht', image: kategorieBild('Hauptgericht', 200), categories: ['Hauptgericht'], order: 1 },
];
async function mitRezeptenOhneBild(run) {
  try {
    for (const { id, ...daten } of KATEGORIEBILDER) await setDoc(`categoryImages/${id}`, daten);
    for (const id of OHNE_BILD) await patchDoc(`recipes/${id}`, { image: undefined, images: undefined });
    await run();
  } finally {
    for (const id of OHNE_BILD) {
      await patchDoc(`recipes/${id}`, { image: placeholderImage(RECIPES.find((r) => r.id === id).hue) });
    }
    for (const { id } of KATEGORIEBILDER) await deleteDoc(`categoryImages/${id}`);
  }
}

// Kochatelier zu zweit (Tech-Check A1, P68): „Meine Inspirationen“ mit allen Rezepten und einem zweiten Mitglied. Bei
// Linsensuppe und Thai-Curry sind sich beide einig, den Apfelkuchen hat das Testkonto archiviert, die übrigen liegen noch
// im Stapel. Danach ist die Liste wieder wie in seed.js.
const ATELIER_STIMMEN = {
  'rezept-linsensuppe': ['kandidat', 'kandidat'],
  'rezept-thai-curry': ['kandidat', 'kandidat'],
  'rezept-apfelkuchen': ['archiv', null],
};
const ATELIER_ZWEITES = 'mitglied-paula';
const atelierPfad = ({ userID, recipeID }) => `recipeSwipeFlags/${userID}_inspiration_${recipeID}`;
async function atelierStimmen() {
  const uid = await accountUid();
  return Object.entries(ATELIER_STIMMEN).flatMap(([recipeID, flags]) => (
    [uid, ATELIER_ZWEITES].flatMap((userID, i) => (flags[i] ? [{ userID, recipeID, flag: flags[i] }] : []))
  ));
}
async function richteAtelierEin() {
  const bis = new Date(Date.now() + 14 * 24 * 60 * 60 * 1000);
  await patchDoc('groups/inspiration', { memberIds: [await accountUid(), ATELIER_ZWEITES], recipeIds: RECIPES.map(({ id }) => id) });
  for (const stimme of await atelierStimmen()) {
    await setDoc(atelierPfad(stimme), { ...stimme, listID: 'inspiration', expiresAt: bis, calculatedFlag: stimme.flag, calculatedExpiresAt: bis });
  }
}
async function raeumeAtelierAuf() {
  for (const stimme of await atelierStimmen()) await deleteDoc(atelierPfad(stimme));
  await patchDoc('groups/inspiration', { memberIds: [await accountUid()], recipeIds: ['rezept-aglio-olio', 'rezept-thai-curry'] });
}
async function mitAtelier(page, run) {
  try {
    await richteAtelierEin();
    await openMenuItem(page, 'Kochatelier');
    await page.getByRole('button', { name: 'Zum Tagesmenü' }).waitFor();
    await run();
  } finally {
    await raeumeAtelierAuf();
  }
}

// Einführung des Kochbuchs (Onboarding in der App, src/components/einfuehrung/): erscheint am Handy, solange der
// Onboarding-Testmodus an ist (Admins haben die Berechtigung dazu ohne Eintrag), einmal je Mitglied. „Neue Rezepte“
// zeigt die letzten 30 Tage, die Testdaten sind älter: Drei Rezepte sind hier frisch, das neueste liegt in keiner
// Liste. Die Suche bietet eine Kulinarik nur an, wenn sie in den Listen der App steht und ein Rezept sie trägt: Die
// Spaghetti sind hier „Italienische Küche“ (eine Vorgabe der App) statt „Italienisch“. Jeder Bildschirm geht die
// Schritte bis zu seinem eigenen; danach ist alles wieder wie in seed.js.
const EINFUEHRUNG_SCHRITTE = ['sortieren', 'wischen', 'liste', 'neu', 'suche', 'filter', 'suche-zu', 'filter-loesen'];
const EINFUEHRUNG_FRISCH = ['rezept-shakshuka', 'rezept-spargel', 'rezept-aglio-olio'];
const EINFUEHRUNG_ITALIENISCH = 'rezept-aglio-olio';
// Alle Seiten mit einer Einführung (src/components/einfuehrung/seiten.js). Die App beginnt auf der Startseite: Liefe dort
// die Einführung der Küche, käme kein Bildschirm an ihr vorbei zu seiner eigenen Seite. Bekommt eine Seite eine weitere
// Folge (folgen.js, regeln.md R8), gehört ihr Name dazu: Sonst begänne sie in jedem Bildschirm, der über die Seite führt.
// Ebenso das Menü oben rechts: Seine Einführung läge sonst über dem Eintrag, den ein Bildschirm darin antippen will.
// Die Rezeptansicht hat drei Folgen, je geöffnetem Rezept läuft eine; „Chefkoch & mehr“ hat eine für „Mein Netzwerk“. Der Kochmodus
// hat seine eigene: Sonst läge sie über jedem Bildschirm, der ihn öffnet. Und eine zweite für mehrere Rezepte zugleich. Ebenso die
// Einkaufsliste: Ihre läge über jedem Bildschirm, der eine Liste mit Vorrat und „Bring!“ öffnet. Und das Tagesmenü im Kochatelier:
// Seine läge über den Bildschirmen der gemeinsamen Kandidaten. Und das Formular eines neuen Rezepts.
const EINFUEHRUNG_SEITEN = [
  'kueche', 'kochbuch', 'festtafel', 'atelier', 'tagesmenue', 'chefkoch', 'chefkoch-netzwerk', 'menue',
  'rezeptansicht', 'rezeptansicht-danach', 'rezeptansicht-veroeffentlichen', 'kochmodus', 'kochmodus-mehrere', 'menueansicht',
  'einkaufsliste', 'rezeptformular',
];
/** Testmodus an, und nur diese eine Folge steht noch aus: die Einführung einer Seite oder eine ihrer weiteren Folgen */
async function nurEinfuehrungVon(seite) {
  await setDoc('appSettings/onboarding', { testmodeActive: true });
  await patchDoc(`users/${await accountUid()}`, { einfuehrungenGesehen: EINFUEHRUNG_SEITEN.filter((andere) => andere !== seite) });
}
async function ohneEinfuehrungen() {
  await deleteDoc('appSettings/onboarding');
  await patchDoc(`users/${await accountUid()}`, { einfuehrungenGesehen: undefined });
}
/**
 * Eine Einführung hinterlässt am Konto und an geteilten Daten nichts (.claude/skills/onboarding-videos/regeln.md, R12): `davor`
 * merkt sich das Feld, `danach` vergleicht. Steht es anders da, scheitert der Bildschirm, statt dass er hinterher aufräumt.
 */
function bleibtUnberuehrt(pfad, feld) {
  let vorher;
  const lies = async () => JSON.stringify((await getDoc(await pfad())).fields[feld] ?? null);
  return {
    davor: async () => { vorher = await lies(); },
    danach: async () => {
      const nachher = await lies();
      if (nachher !== vorher) throw new Error(`Die Einführung hat „${feld}“ geändert: ${vorher} -> ${nachher}`);
    },
  };
}
/**
 * Öffnet die App neu, sie beginnt in der Küche. Kein Neuladen: Danach machte sie dort weiter, wo sie war (`bestimmeStart` in
 * src/app/Hauptapp.js), und stünde das auf der Seite der Einführung, läge diese schon über dem Menü.
 */
async function oeffneAppNeu(page) {
  await page.goto('about:blank');
  await page.goto(URL, { waitUntil: 'load' });
  await page.locator('.hamburger-btn').waitFor({ timeout: 30000 });
  await pause(page, 1200);
}
/** Wartet, bis die Einführung die Stelle des Schritts zeigt und fertig eingeblendet hat */
async function warteAufSchritt(page, nummer, gesamt) {
  await page.locator(
    '.seiten-einfuehrung[data-stelle="ja"]:not([data-blende="zu"]) .seiten-einfuehrung__fortschritt',
    { hasText: `Schritt ${nummer} von ${gesamt}` }
  ).waitFor();
  await pause(page, 500);
}
/**
 * Ein Wisch mit dem Finger über die hervorgehobene Stelle, von ihrer Mitte aus. `von`: wo der Finger aufsetzt, als Anteil ihrer
 * Höhe. Füllt die Stelle den Bildschirm (der Stapel im Atelier), liegt in ihrer Mitte die Karte mit dem Satz.
 */
async function wischeStelle(page, dx, dy = 0, von = 0.5) {
  const box = await page.locator('[data-zum-dialog]').first().boundingBox();
  const x = box.x + box.width / 2;
  const y = box.y + box.height * von;
  const cdp = await page.context().newCDPSession(page);
  const touch = (type, punkte) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: punkte });
  await touch('touchStart', [{ x, y }]);
  for (let i = 1; i <= 10; i += 1) await touch('touchMove', [{ x: x + (dx * i) / 10, y: y + (dy * i) / 10 }]);
  await touch('touchEnd', []);
}
// Die Rezeptansicht in ihren Einführungen: die Linsensuppe des Testkontos
const EINFUEHRUNG_REZEPT = { id: 'rezept-linsensuppe', titel: 'Linsensuppe mit Kreuzkümmel' };
const tippeStelle = (name) => (page) => page.locator(`[data-einfuehrung="${name}"]`).click();
const oeffneKochmodus = (titel) => async (page) => {
  await openRecipe(page, titel);
  await page.locator('[aria-label="Kochmodus aktivieren"]').first().click();
};
const tippeKreuz = (kopf) => (page) => page.locator(`${kopf} .row-icon-button`).click();
// Die Einkaufsliste in ihrer Einführung: die Linsensuppe mit Zutaten, die Kennungen tragen (ZUTATEN_MIT_ID), und einem Vorrat am
// Konto. Abhaken ist eine Übung, „Habe ich immer da“ klappt echt auf, der Tipp auf „Bring!“ zählt nur. Danach steht am Konto keine
// gemerkte Liste und am Rezept kein Freigabe-Link, sonst scheitert der Bildschirm (regeln.md R12).
const einkaufslisteEinfuehrung = (vorrat) => {
  const gemerkt = async () => `users/${await accountUid()}/einkaufslisten/rezept_${EINFUEHRUNG_REZEPT.id}`;
  return {
    davor: async () => {
      await setDoc(`vorrat/${await accountUid()}`, { zutaten: vorrat, updatedAt: new Date() });
      await deleteDoc(await gemerkt()).catch(() => {});
      await patchDoc(`recipes/${EINFUEHRUNG_REZEPT.id}`, { ingredients: ZUTATEN_MIT_ID });
    },
    oeffne: async (page) => {
      await openRecipe(page, EINFUEHRUNG_REZEPT.titel);
      await page.getByLabel('Einkaufsliste öffnen').first().click();
    },
    schritte: ['haken', 'vorrat', 'bring'],
    weiter: [
      (page) => page.locator('.shopping-list-item:not(.checked) .shopping-list-checkbox').first().click(),
      (page) => page.locator('.vorrat-fach-kopf--klappbar').click(),
    ],
    danach: async () => {
      const liste = await getDoc(await gemerkt()).catch(() => null);
      const link = (await getDoc(`recipes/${EINFUEHRUNG_REZEPT.id}`)).fields.shareId ?? null;
      await deleteDoc(await gemerkt()).catch(() => {});
      await deleteDoc(`vorrat/${await accountUid()}`).catch(() => {});
      await patchDoc(`recipes/${EINFUEHRUNG_REZEPT.id}`, {
        ingredients: RECIPES.find((r) => r.id === EINFUEHRUNG_REZEPT.id).ingredients, shareId: undefined,
      });
      if (liste?.fields) throw new Error(`Die Übung hat eine Einkaufsliste am Konto gemerkt: ${JSON.stringify(liste.fields)}`);
      if (link) throw new Error(`Die Einführung hat einen Freigabe-Link am Rezept angelegt: ${JSON.stringify(link)}`);
    },
  };
};
// Nach dem Kochen: zwei Fenster öffnen sich echt und schließen über ihr Kreuz, der Tipp auf „Teilen“ zählt nur
const NACH_DEM_KOCHEN = [
  tippeStelle('rezept-kochtagebuch'),
  tippeKreuz('.cook-date-modal-header'),
  tippeStelle('rezept-bewerten'),
  tippeKreuz('.rating-modal-header'),
  tippeStelle('rezept-teilen'),
];
// Einführungen der übrigen Seiten: wie man hinkommt, die Schritte, was das Mitglied in jedem tut, damit der nächste kommt, und
// was danach wieder wie in seed.js sein muss. `davor` richtet her, was die Testdaten nicht haben. `folge`: Der Eintrag zeigt eine
// Folge, die anders heißt als er; `nur`: Bildschirme gibt es nur für diese Schritte, die übrigen zeigt schon ein anderer Eintrag.
const SEITEN_EINFUEHRUNGEN = {
  // Die App beginnt in der Küche
  kueche: {
    oeffne: async () => {},
    schritte: ['plus', 'karussell', 'leiste'],
    // Der Tipp auf das Plus zählt nur, das Formular öffnet sich nicht
    weiter: [(page) => page.locator('[data-einfuehrung="kochideen-neu"]').click(), (page) => wischeStelle(page, -140)],
  },
  // Das Testkonto hat keine Favoriten, wie ein neues Mitglied: Nach dem ersten Tipp steht die Festtafel leer da, und der zweite
  // Schritt sagt das mit einem eigenen Satz (regeln.md R15)
  festtafel: {
    oeffne: (page) => openMenuItem(page, 'Festtafel'),
    schritte: ['favoriten', 'alle', 'neu', 'menue'],
    weiter: [
      (page) => page.locator('[data-einfuehrung="festtafel-favoriten"]').click(),
      (page) => page.locator('[data-einfuehrung="festtafel-favoriten"]').click(),
      // Der Tipp zählt nur, das Formular öffnet sich nicht
      (page) => page.locator('[data-einfuehrung="festtafel-neu"]').click(),
    ],
  },
  // Derselbe Schritt mit einem Favoriten: Dessen Kachel bleibt stehen, und der Satz ist der kurze
  'festtafel-favorit': {
    folge: 'festtafel',
    nur: ['alle'],
    davor: async () => patchDoc(`users/${await accountUid()}`, { favoriteMenus: ['menu-sonntag'] }),
    oeffne: (page) => openMenuItem(page, 'Festtafel'),
    schritte: ['favoriten', 'alle', 'neu', 'menue'],
    weiter: [(page) => page.locator('[data-einfuehrung="festtafel-favoriten"]').click()],
    danach: async () => patchDoc(`users/${await accountUid()}`, { favoriteMenus: undefined }),
  },
  // Über den Reiter der unteren Leiste: Er öffnet das Atelier sofort, eine Einführung davor gibt es nicht mehr (regeln.md R7). Die
  // drei Wische sind eine Übung (regeln.md R12): Es wird nicht abgestimmt, dieselbe Karte liegt danach wieder oben, und „Meine
  // Auswahl“ ist leer. „Zum Tagesmenü“ hat das Testkonto nicht (kein gemeinsamer Kandidat): Die Seite zeigt den Knopf nur für
  // seinen Schritt, und der Tipp öffnet nichts (regeln.md R14).
  atelier: {
    oeffne: (page) => page.locator('.bottom-navigation__tab[data-nav-key="atelier"]').click(),
    schritte: ['parken', 'archivieren', 'kochen', 'tagesmenue', 'auswahl', 'zurueck', 'filter'],
    weiter: [
      (page) => wischeStelle(page, 160, 0, 0.25),
      (page) => wischeStelle(page, -160, 0, 0.25),
      (page) => wischeStelle(page, 0, -160, 0.25),
      (page) => page.locator('[data-einfuehrung="atelier-tagesmenue"]').click(),
      (page) => page.locator('[data-einfuehrung="atelier-auswahl"]').click(),
      (page) => page.locator('[data-einfuehrung="atelier-auswahl"]').click(),
    ],
  },
  // Das Tagesmenü einer gemeinsamen Liste (Daten wie mitAtelier): Der Tipp auf eine Kachel und auf „Zurück zum Swipestapel“ zählt
  // nur, die Antwort auf „Erzähl, wie war es?“ ist eine Übung. Den Tipp auf den Filter macht kein Bildschirm: Er beendet die
  // Einführung. Danach stehen die Stimmen da wie davor, sonst scheitert der Bildschirm (regeln.md R12).
  tagesmenue: {
    davor: richteAtelierEin,
    oeffne: async (page) => {
      await openMenuItem(page, 'Kochatelier');
      await page.getByRole('button', { name: 'Zum Tagesmenü' }).click();
    },
    schritte: ['kacheln', 'wie-war-es', 'zurueck', 'filter'],
    weiter: [
      (page) => page.locator('.tagesmenu-results-tile').first().click(),
      (page) => page.locator('.tagesmenu-kachel-context-select[data-zum-dialog]').selectOption({ label: 'Ich bin enttäuscht' }, { force: true }),
      tippeStelle('atelier-zurueck'),
    ],
    danach: async () => {
      const stimmen = await atelierStimmen();
      const jetzt = [];
      for (const stimme of stimmen) jetzt.push((await getDoc(atelierPfad(stimme)).catch(() => null))?.fields?.flag?.stringValue ?? null);
      await raeumeAtelierAuf();
      const anders = stimmen.filter(({ flag }, i) => jetzt[i] !== flag);
      if (anders.length) throw new Error(`Die Übung hat Stimmen im Kochatelier geändert: ${JSON.stringify(anders)} steht jetzt als ${JSON.stringify(jetzt)}`);
    },
  },
  // Die Tipps auf „Meine Küchenstars“ und „Meine Mise en Place“ zählen nur, die Seite bleibt stehen (regeln.md R12). Den letzten
  // Tipp macht kein Bildschirm: Er öffnete die persönlichen Daten.
  chefkoch: {
    oeffne: (page) => openMenuItem(page, 'Chefkoch & mehr'),
    schritte: ['zeitleiste', 'zu', 'kuechenstars', 'mise-en-place', 'profil'],
    weiter: [
      (page) => page.locator('[data-einfuehrung="chefkoch-kochbuch"]').click(),
      (page) => page.locator('[data-einfuehrung="chefkoch-kochbuch"]').click(),
      tippeStelle('chefkoch-kuechenstars'),
      tippeStelle('chefkoch-mise-en-place'),
    ],
  },
  // „Mein Netzwerk“ hat eine eigene Folge mit einem Schritt (regeln.md R8): Die Kachel hat nur, wem die Funktion freigeschaltet ist
  'chefkoch-netzwerk': {
    davor: () => patchDoc('rolePermissions/admin', { follow: true }),
    oeffne: (page) => openMenuItem(page, 'Chefkoch & mehr'),
    schritte: ['netzwerk'],
    weiter: [],
    danach: () => patchDoc('rolePermissions/admin', { follow: undefined }),
  },
  // Das Menü oben rechts, nur am Handy: Dort gilt das Testkonto als iPhone, hat also den Eintrag „Kurzbefehl installieren“, und
  // einen Schlüssel hat es nicht. Der erste Tipp auf den Eintrag zählt nur, die nächsten drei gelten dem Knopf im Bildschirmfoto.
  // Den letzten, echten Tipp macht kein Bildschirm: Er öffnete den Kurzbefehl in iCloud.
  menue: {
    oeffne: (page) => page.locator('.hamburger-btn').click(),
    schritte: ['eintrag', 'seite', 'app', 'schluessel', 'installieren'],
    weiter: [
      (page) => page.locator('[data-einfuehrung="menue-kurzbefehl"]').click(),
      (page) => page.locator('.seiten-einfuehrung__bildstelle').click(),
      (page) => page.locator('.seiten-einfuehrung__bildstelle').click(),
      (page) => page.locator('.seiten-einfuehrung__bildstelle').click(),
    ],
  },
  // Rezeptansicht, vor dem Kochen (regeln.md R12): Der Tipp auf den Favoriten zählt nur, die Portionen sind ein echter Tipp, die
  // Einkaufsliste öffnet sich echt und schließt über ihr Kreuz. Den letzten Tipp macht kein Bildschirm: Er öffnete den Kochmodus.
  // Das Testkonto wurde nie nach seinem Vorrat gefragt, wie ein neues Mitglied: Im Fenster steht trotzdem nur die Liste, die
  // Abfrage „Was hast du immer da?“ zeigt die Einführung nicht (regeln.md R15).
  rezeptansicht: {
    ...bleibtUnberuehrt(async () => `users/${await accountUid()}`, 'favoriteRecipes'),
    oeffne: (page) => openRecipe(page, EINFUEHRUNG_REZEPT.titel),
    schritte: ['favorit', 'portionen', 'einkauf', 'einkauf-zu', 'kochmodus'],
    weiter: [
      tippeStelle('rezept-favorit'),
      (page) => page.locator('[data-einfuehrung="rezept-portionen"] button').last().click(),
      tippeStelle('rezept-einkaufsliste'),
      tippeKreuz('.shopping-list-header'),
    ],
  },
  // Kochmodus am Handy hochkant („Ablaufplan 13“): Der Wisch ist echt, die Tipps auf Timer und Lasche zählen nur. Die Linsensuppe
  // nennt erst im dritten Schritt eine Zeit: Die Einführung holt dessen Karte nach vorn
  kochmodus: {
    oeffne: oeffneKochmodus(EINFUEHRUNG_REZEPT.titel),
    schritte: ['karte', 'timer', 'lasche'],
    weiter: [(page) => wischeStelle(page, -240), (page) => page.locator('.step-timer-start-btn[data-zum-dialog]').click()],
  },
  // Mehrere Rezepte zugleich („Ablaufplan 13“, Folge `kochmodus-mehrere`), nur mit dem Schalter der Rolle. Eine Übung über alle
  // drei Schritte (regeln.md R12): Der Knopf öffnet das Fenster, ein Rezept daraus kommt nach vorn, die Linsensuppe wartet in der
  // Leiste. Gekocht hat das Testkonto nur die Linsensuppe, und die steht vorn: Im Fenster stehen drei Rezepte zum Üben. Ans Konto
  // schreibt die Kochsitzung dabei nichts
  'kochmodus-mehrere': {
    davor: async () => {
      await deleteDoc(`cookingSessions/${await accountUid()}`).catch(() => {});
      await patchDoc('rolePermissions/admin', { parallelKochen: true });
    },
    oeffne: oeffneKochmodus(EINFUEHRUNG_REZEPT.titel),
    schritte: ['dazu', 'waehlen', 'wechseln'],
    weiter: [
      (page) => page.locator('.cooking-mode-add-recipe[data-zum-dialog]').click(),
      (page) => page.locator('.add-recipe-sheet-body[data-zum-dialog] .add-recipe-sheet-row').first().click(),
    ],
    danach: async () => {
      await patchDoc('rolePermissions/admin', { parallelKochen: undefined });
      const sitzung = await getDoc(`cookingSessions/${await accountUid()}`).catch(() => null);
      const rezepte = sitzung?.fields?.recipes?.arrayValue.values || [];
      await deleteDoc(`cookingSessions/${await accountUid()}`).catch(() => {});
      if (rezepte.length > 0) throw new Error(`Die Übung hat die Kochsitzung am Konto geändert: ${JSON.stringify(rezepte)}`);
    },
  },
  // Sieben der sechzehn Zutaten hat das Mitglied immer da: Sie stehen im Abschnitt statt auf der Liste
  einkaufsliste: einkaufslisteEinfuehrung(['salz', 'pfeffer', 'olivenoel', 'gemuesebruehe', 'muskat', 'honig', 'lorbeerblatt']),
  // Dieselbe Folge für ein Mitglied, das die Abfrage „Was hast du immer da?“ mit „Nicht jetzt“ beantwortet hat: Der Abschnitt ist
  // leer, und der zweite Schritt sagt das mit einem eigenen Satz (regeln.md R15)
  'einkaufsliste-leer': { folge: 'einkaufsliste', nur: ['vorrat'], ...einkaufslisteEinfuehrung([]) },
  // Rezeptansicht, nach dem Kochen, am eigenen Rezept: Der letzte Tipp auf „Bearbeiten“ zählt nur, wie der auf „Teilen“
  'rezeptansicht-danach': {
    oeffne: (page) => openRecipe(page, EINFUEHRUNG_REZEPT.titel),
    schritte: ['kochtagebuch', 'kochtagebuch-zu', 'bewerten', 'bewerten-zu', 'teilen', 'bearbeiten'],
    weiter: NACH_DEM_KOCHEN,
  },
  // Dieselbe Folge am Rezept eines anderen, gelesen als Mitglied mit Rolle edit: Statt „Bearbeiten“ steht dort „Eigene Version
  // erstellen“. Die Rolle hat die Einführungen nur mit der Berechtigung „Onboarding-Testmodus“.
  'rezeptansicht-fremd': {
    folge: 'rezeptansicht-danach',
    nur: ['version'],
    davor: async () => {
      await patchDoc(`recipes/${EINFUEHRUNG_REZEPT.id}`, { authorId: 'jemand' });
      await setDoc('rolePermissions/edit', { onboardingTestmode: true });
      await patchAccount({ role: 'edit' });
    },
    oeffne: (page) => openRecipe(page, EINFUEHRUNG_REZEPT.titel),
    schritte: ['kochtagebuch', 'kochtagebuch-zu', 'bewerten', 'bewerten-zu', 'teilen', 'version'],
    weiter: NACH_DEM_KOCHEN,
    danach: async () => {
      await patchAccount({ role: 'admin' });
      await deleteDoc('rolePermissions/edit');
      await patchDoc(`recipes/${EINFUEHRUNG_REZEPT.id}`, { authorId: await accountUid() });
    },
  },
  // Dieselbe Folge für ein Mitglied, das nur lesen darf, an einem Rezept mit Freigabe-Link: Es hat keinen runden Knopf, der Knopf
  // zum Link ist sein letzter Schritt, und der Satz endet dort mit „Viel Spaß!“ (regeln.md R16)
  'rezeptansicht-lesen': {
    folge: 'rezeptansicht-danach',
    nur: ['teilen'],
    davor: async () => {
      await patchDoc(`recipes/${EINFUEHRUNG_REZEPT.id}`, { authorId: 'jemand', shareId: '22222222-2222-4222-8222-222222222222' });
      await setDoc('rolePermissions/read', { onboardingTestmode: true });
      await patchAccount({ role: 'read' });
    },
    oeffne: (page) => openRecipe(page, EINFUEHRUNG_REZEPT.titel),
    schritte: ['kochtagebuch', 'kochtagebuch-zu', 'bewerten', 'bewerten-zu', 'teilen'],
    weiter: NACH_DEM_KOCHEN,
    danach: async () => {
      await patchAccount({ role: 'admin' });
      await deleteDoc('rolePermissions/read');
      await patchDoc(`recipes/${EINFUEHRUNG_REZEPT.id}`, { authorId: await accountUid(), shareId: undefined });
    },
  },
  // Das Schloss gibt es nur am eigenen Rezept, das noch nicht alle sehen: Die Suppe liegt hier nur in „Familienrezepte“
  'rezeptansicht-veroeffentlichen': {
    davor: () => patchDoc(`recipes/${EINFUEHRUNG_REZEPT.id}`, { groupId: 'familie', publishedToPublic: false, isPrivate: true }),
    oeffne: (page) => openRecipe(page, EINFUEHRUNG_REZEPT.titel),
    schritte: ['schloss'],
    weiter: [],
    danach: () => patchDoc(`recipes/${EINFUEHRUNG_REZEPT.id}`, { groupId: 'oeffentlich', publishedToPublic: true, isPrivate: false }),
  },
  // Menüansicht, am eigenen Menü ohne Uhrzeiten: Dort stehen alle vier Stellen. Das Fenster der Einkaufsliste öffnet sich echt und
  // schließt über sein Kreuz, die übrigen Tipps zählen nur
  menueansicht: {
    oeffne: async (page) => {
      await openMenuItem(page, 'Festtafel');
      await page.locator('[data-einfuehrung="festtafel-menue"]').first().click();
    },
    schritte: ['einkauf', 'einkauf-zu', 'teilen', 'uhrzeiten', 'planen'],
    weiter: [
      tippeStelle('menueansicht-einkaufsliste'),
      tippeKreuz('.portion-selector-header'),
      tippeStelle('menueansicht-teilen'),
      tippeStelle('menueansicht-uhrzeiten'),
    ],
  },
  // Ein neues Rezept („Ablaufplan 16“): Die Tipps auf die Liste, die Importe und „Speichern“ zählen nur. Die Zeile einer Zutat ist ein
  // Beispiel, das nur für ihre Schritte dasteht (regeln.md R14): Swipe, Tipp und Rezeptsuche sind echt, ins Rezept kommt nichts. Den
  // letzten Tipp macht kein Bildschirm: Er beendet die Einführung, das Formular bleibt leer stehen.
  rezeptformular: {
    oeffne: openNewRecipeForm,
    schritte: ['liste', 'importe', 'zeile', 'raute', 'verlinken', 'speichern'],
    weiter: [
      (page) => page.locator('.toolbar-private-list').click(),
      tippeStelle('formular-webimport'),
      (page) => wischeStelle(page, -120),
      (page) => page.locator('.form-list-item.beispiel input').first().click(),
      (page) => page.locator('.recipe-typeahead-item').first().click(),
    ],
  },
};
async function mitEinfuehrungDer(page, seite, schritt, run) {
  const { folge = seite, davor, oeffne, schritte, weiter, danach } = SEITEN_EINFUEHRUNGEN[seite];
  try {
    await nurEinfuehrungVon(folge);
    await davor?.();
    await oeffneAppNeu(page);
    await oeffne(page);
    const ziel = schritte.indexOf(schritt);
    for (let i = 0; i <= ziel; i += 1) {
      await warteAufSchritt(page, i + 1, schritte.length);
      if (i < ziel) await weiter[i](page);
    }
    await run();
  } finally {
    await ohneEinfuehrungen();
    await danach?.();
  }
}
async function mitEinfuehrung(page, bis, run) {
  const vorher = {};
  for (const id of EINFUEHRUNG_FRISCH) vorher[id] = (await getDoc(`recipes/${id}`)).fields.createdAt.stringValue;
  const kulinarik = (await getDoc(`recipes/${EINFUEHRUNG_ITALIENISCH}`)).fields.kulinarik.arrayValue.values.map((wert) => wert.stringValue);
  // Die Wahl der Liste ist eine Übung („Ablaufplan 10“): In der Liste liegt danach, was vorher darin lag
  const liste = bleibtUnberuehrt(() => 'groups/familie', 'recipeIds');
  await liste.davor();
  const wische = async () => {
    const box = await page.locator('[data-einfuehrung="kachel"][data-zum-dialog] .recipe-card').boundingBox();
    // Unterhalb des Bildes, wie in „kochbuch-karte-aufgedeckt“
    const x = box.x + 40;
    const y = box.y + box.height - 30;
    const cdp = await page.context().newCDPSession(page);
    const touch = (type, punkte) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: punkte });
    await touch('touchStart', [{ x, y }]);
    for (let i = 1; i <= 10; i += 1) await touch('touchMove', [{ x: x + i * 12, y }]);
    await touch('touchEnd', []);
  };
  // Was das Mitglied in jedem Schritt tut, damit der nächste kommt
  const weiter = [
    () => page.locator('[data-sortierung="newest"]').click(),
    wische,
    () => page.locator('[data-aufgedeckt] .recipe-card-list-reveal-select').selectOption({ label: 'Familienrezepte' }, { force: true }),
    () => page.locator('[data-einfuehrung="neues-rezept"]').click(),
    () => page.locator('[data-einfuehrung="suche"]').click(),
    () => page.locator('.mobile-search-overlay [data-zum-dialog][data-kulinarik]').click(),
    () => page.locator('[data-einfuehrung="suche-daneben"]').click(),
  ];
  try {
    await nurEinfuehrungVon('kochbuch');
    for (const [i, id] of EINFUEHRUNG_FRISCH.entries()) {
      await patchDoc(`recipes/${id}`, { createdAt: new Date(Date.now() - (i + 1) * 86400000).toISOString() });
    }
    await patchDoc(`recipes/${EINFUEHRUNG_ITALIENISCH}`, { kulinarik: ['Italienische Küche'] });
    await oeffneAppNeu(page);
    await openMenuItem(page, 'Kochbuch');
    const ziel = EINFUEHRUNG_SCHRITTE.indexOf(bis);
    for (let i = 0; i <= ziel; i += 1) {
      await warteAufSchritt(page, i + 1, EINFUEHRUNG_SCHRITTE.length);
      if (i < ziel) await weiter[i]();
    }
    await run();
  } finally {
    await ohneEinfuehrungen();
    for (const id of EINFUEHRUNG_FRISCH) await patchDoc(`recipes/${id}`, { createdAt: vorher[id] });
    await patchDoc(`recipes/${EINFUEHRUNG_ITALIENISCH}`, { kulinarik });
    await liste.danach();
  }
}

// Buchstabenleiste der alphabetischen Rezeptübersicht (Rückmeldung 18.12.2026): erscheint erst ab 10 Rezepten
// (RecipeList.js, BUCHSTABENLEISTE_AB), die Testdaten haben sechs. Fünf weitere nur für „kochbuch-buchstabenleiste“;
// danach sind die Rezepte wieder wie in seed.js.
const WEITERE_REZEPTE = [
  { id: 'rezept-bananenbrot', hue: 50, title: 'Bananenbrot', speisekategorie: ['Dessert'] },
  { id: 'rezept-kaiserschmarrn', hue: 35, title: 'Kaiserschmarrn', speisekategorie: ['Dessert'] },
  { id: 'rezept-ofengemuese', hue: 120, title: 'Ofengemüse mit Feta', speisekategorie: ['Hauptgericht'] },
  { id: 'rezept-rote-bete', hue: 330, title: 'Rote-Bete-Salat', speisekategorie: ['Vorspeise'] },
  { id: 'rezept-zucchini-puffer', hue: 80, title: 'Zucchini-Puffer', speisekategorie: ['Hauptgericht'] },
];
async function mitWeiterenRezepten(run) {
  const uid = await accountUid();
  try {
    for (const [i, { id, hue, ...daten }] of WEITERE_REZEPTE.entries()) {
      await setDoc(`recipes/${id}`, {
        ...daten,
        kulinarik: ['Deutsch'],
        ingredients: ['1 Testzutat'],
        steps: ['Testschritt.'],
        image: placeholderImage(hue),
        authorId: uid,
        groupId: 'oeffentlich',
        publishedToPublic: true,
        isPrivate: false,
        createdAt: new Date(SEED_NOW.getTime() - (40 + i) * 86400000).toISOString(),
      });
    }
    await run();
  } finally {
    for (const { id } of WEITERE_REZEPTE) await deleteDoc(`recipes/${id}`);
  }
}

// Rezept mit noch gespeichertem Kategoriebild (Tech-Check P34, PR 2b), wie die Altdaten vor Migration B:
// Apfelkuchen trägt das Dessert-Kategoriebild in image und images. Nur für „kategoriebild-formular…“;
// danach sind Rezept und Kategoriebilder wieder wie in seed.js.
const APFELKUCHEN = 'rezept-apfelkuchen';
async function mitGespeichertemKategoriebild(run) {
  const dessert = KATEGORIEBILDER[0].image;
  try {
    for (const { id, ...daten } of KATEGORIEBILDER) await setDoc(`categoryImages/${id}`, daten);
    await patchDoc(`recipes/${APFELKUCHEN}`, { image: dessert, images: [{ url: dessert, isDefault: true }] });
    await run(dessert);
  } finally {
    await patchDoc(`recipes/${APFELKUCHEN}`, { image: placeholderImage(RECIPES.find((r) => r.id === APFELKUCHEN).hue), images: undefined });
    for (const { id } of KATEGORIEBILDER) await deleteDoc(`categoryImages/${id}`);
  }
}

// Menü-Collage hell und dunkel (Tech-Check P38). MenuForm legt beim Speichern zwei JPEGs in Storage
// ab: gridImage mit hellen, gridImageDark mit dunklen Platzhalterflächen. Hier stehen zwei erfundene
// Storage-Adressen im Menü, und die Seite bekommt für sie SVGs aus page.route: links ein „Foto“,
// rechts eine Platzhalterfläche in der Farbe der Variante. Die dunkle kommt erst nach
// COLLAGE_DUNKEL_MS, wie ein Bild, das erst beim Umschalten aus Storage geladen wird.
// Danach ist das Menü wieder wie in seed.js.
const COLLAGE_URL = 'https://firebasestorage.googleapis.com/v0/b/demo-recipebook.appspot.com/o/recipes%2Fmenu-grid-';
const COLLAGE_DUNKEL_MS = 2500;
function collageSvg(platzhalter, strich) {
  return `<svg xmlns="http://www.w3.org/2000/svg" width="600" height="300" viewBox="0 0 600 300">
<defs><radialGradient id="g" cx="50%" cy="45%" r="70%"><stop offset="0" stop-color="hsl(25,55%,62%)"/><stop offset="1" stop-color="hsl(25,45%,28%)"/></radialGradient></defs>
<rect width="400" height="300" fill="url(#g)"/><circle cx="200" cy="150" r="95" fill="hsl(40,60%,52%)"/>
<rect x="400" width="200" height="300" fill="${platzhalter}"/>
<path d="M440 230 L500 70 L560 230 Z M470 170 a12 12 0 1 0 1 0 M515 200 a9 9 0 1 0 1 0" fill="none" stroke="${strich}" stroke-width="5"/>
</svg>`;
}
async function mitMenueCollage(page, run) {
  await page.route(`${COLLAGE_URL}*`, async (route) => {
    const dunkel = route.request().url().includes('dunkel');
    if (dunkel) await new Promise((r) => setTimeout(r, COLLAGE_DUNKEL_MS));
    await route.fulfill({ contentType: 'image/svg+xml', body: dunkel ? collageSvg('#2a2a2a', '#df7a00') : collageSvg('#e6e6e6', '#c2620a') });
  });
  try {
    await patchDoc('menus/menu-sonntag', { gridImage: `${COLLAGE_URL}hell.svg?alt=media`, gridImageDark: `${COLLAGE_URL}dunkel.svg?alt=media` });
    await run();
  } finally {
    await patchDoc('menus/menu-sonntag', { gridImage: undefined, gridImageDark: undefined });
  }
}

/**
 * Tagesdokumente nutzungTage/{Tag} für den Reiter Nutzung: 40 Berliner Tage bis gestern, ohne den Tag
 * vor drei Tagen (fehlende Nacht). Form wie der Nachtlauf (functions/nutzungZaehler.js, leererTag),
 * Werte aus dem Tagesabstand gerechnet, damit jeder Lauf dieselben Bilder liefert.
 */
function mitNutzungTagen() {
  const { leererTag, VERSION } = require('../../functions/nutzungZaehler');
  const berlinTag = (d) => d.toLocaleDateString('sv-SE', { timeZone: 'Europe/Berlin' });
  const tagVor = (n) => berlinTag(new Date(Date.now() - n * 86400000));
  const zahl = (n, faktor, max) => (n * faktor + 3) % (max + 1);
  const pfade = [];
  const dokument = (n) => {
    const tag = leererTag();
    const wochenende = [0, 6].includes(new Date(`${tagVor(n)}T12:00:00Z`).getUTCDay());
    tag.menues = { neu: zahl(n, 5, 3), fuerSpaeter: zahl(n, 5, 3) > 1 ? 1 : 0, mitEvent: n % 9 === 0 ? 1 : 0, abDreiGerichten: zahl(n, 5, 3) > 0 ? 1 : 0 };
    // Den Zähler gibt es erst seit Version 2 der Tagesdokumente; ältere Tage haben ihn nicht
    if (n > 20) delete tag.ablaeufe;
    else tag.ablaeufe.gerechnet = zahl(n, 3, 2);
    tag.abende = wochenende
      ? { geplant: 2, gekocht: n % 3 === 0 ? 2 : 1, gerichteGeplant: 8, gerichteGekocht: n % 3 === 0 ? 7 : 4 }
      : { geplant: n % 4 === 0 ? 1 : 0, gekocht: 0, gerichteGeplant: n % 4 === 0 ? 3 : 0, gerichteGekocht: 0 };
    tag.kochtagebuch = { neu: zahl(n, 7, 6) };
    tag.events = { neu: n % 11 === 0 ? 1 : 0, amTag: n % 13 === 0 ? 1 : 0, mitMenue: n % 13 === 0 ? 1 : 0 };
    tag.kochsitzungen = { mehrereRezepte: wochenende ? 1 : 0 };
    tag.rezepte.neu = zahl(n, 3, 5);
    tag.rezepte.perLink.instagram = zahl(n, 3, 5) > 2 ? 1 : 0;
    tag.rezepte.perLink.web = zahl(n, 3, 5) > 3 ? 1 : 0;
    tag.importFehler.web = n % 6 === 0 ? 1 : 0;
    tag.ki.scanAufrufe = zahl(n, 2, 4);
    tag.personen = { aktiv7Tage: 9 + (n % 4), planend7Tage: 3 + (n % 3) };
    return {
      tag: tagVor(n), version: VERSION, berechnetAm: new Date(Date.now() - (n - 1) * 86400000), ...tag,
    };
  };
  return {
    anlegen: async () => {
      for (let n = 1; n <= 40; n += 1) {
        if (n === 3) continue;
        const pfad = `nutzungTage/${tagVor(n)}`;
        pfade.push(pfad);
        await setDoc(pfad, dokument(n));
      }
    },
    entfernen: async () => {
      for (const pfad of pfade.splice(0)) await deleteDoc(pfad);
    },
  };
}

async function openRecipeForm(page, title) {
  await openRecipe(page, title);
  // Am Rechner in der Kopfleiste, am Handy schwebend; der jeweils andere Knopf ist da, aber ausgeblendet
  await page.locator('[title="Rezept bearbeiten"]:visible, .edit-fab-button:visible').first().click();
  await page.locator('form.recipe-form').waitFor();
  await pause(page, 1200);
}

// Jeder Bildschirm startet angemeldet auf der Startseite („Küche“; außer „anmeldung“ und „registrieren“).
// `shot` macht das Bild; ein Eintrag darf mehrere Bilder machen.
// Drei Druckformate für die Bildschirme des Drucklayouts (Einstellungen › Drucklayout): je eine andere
// Vorlage, Papiergröße und Regel. Die Stile stehen vollständig hier, weil das Skript die Vorlagen der
// App (src/utils/print/printTemplates.js, ES-Modul) nicht laden kann.
const druckStil = (patch) => ({
  fontFamily: "Georgia, 'Times New Roman', serif", baseSize: 'm', accent: '#333333', spacing: 'normal', headingStyle: 'underline',
  titleAlign: 'center', metadataStyle: 'line', photoPosition: 'top', photoSize: 'l', photoAspect: '16/9', photoCount: 1,
  columns: 'two', tintIngredients: false, marginCm: 1.5,
  show: { title: true, authorDate: true, metadata: true, photos: true, ingredients: true, steps: true },
  ...patch,
});
const druckFormat = (id, name, maxPhotos, template, [pageWidthCm, pageHeightCm], stil) => ({
  id, name, maxPhotos, layoutType: 'flow', template, orientation: pageWidthCm >= pageHeightCm ? 'landscape' : 'portrait',
  pageWidthCm, pageHeightCm, fontFamily: druckStil(stil).fontFamily, layoutVersion: 3, style: druckStil(stil),
});
const DRUCKFORMATE = [
  druckFormat('fmt-karte', 'Karte A5', 1, 'card', [14.8, 21], {
    accent: '#7a4e2d', titleAlign: 'left', photoPosition: 'left', photoSize: 'm', photoAspect: '1/1', tintIngredients: true,
  }),
  druckFormat('fmt-quer', 'Klassisch quer', 3, 'classic', [29.7, 21], { photoSize: 'm', photoCount: 2 }),
  druckFormat('default', 'Standard', null, 'photo', [21, 29.7], {
    fontFamily: 'Helvetica, Arial, sans-serif', accent: '#a33a26', headingStyle: 'bar', titleAlign: 'left', metadataStyle: 'plain', photoAspect: '4/3',
  }),
];

const SCREENS = [
  { name: 'anmeldung', loggedOut: true, run: async (page, shot) => shot() },
  {
    name: 'registrieren',
    loggedOut: true,
    run: async (page, shot) => {
      await page.getByRole('button', { name: 'Jetzt registrieren' }).click();
      await page.locator('#confirmPassword').waitFor();
      await shot();
    },
  },
  {
    // Startseite mit den Karussells „Meine Kochideen“ und „Meine Alltagsklassiker“ samt Plus (P14, T9)
    name: 'startseite',
    fullPage: true,
    run: async (page, shot) => { await openMenuItem(page, 'Küche'); await pause(page, 1500); await shot(); },
  },
  {
    // Neues Konto ohne Inspirationssammlung und Alltagsklassiker: Die Karussells zeigen statt der
    // Plus-Knöpfe ihre Einrichtungs-Knöpfe. Das Konto wird danach zurückgesetzt.
    name: 'startseite-einrichtung',
    fullPage: true,
    run: async (page, shot) => {
      await patchAccount({ defaultWebImportListId: undefined, defaultEverydayClassicsListId: undefined });
      try {
        await page.reload({ waitUntil: 'load' });
        await page.locator('.hamburger-btn').waitFor({ timeout: 30000 });
        await openMenuItem(page, 'Küche');
        await page.getByRole('button', { name: 'Alltagsklassiker zuordnen' }).waitFor();
        await pause(page, 1500);
        await shot();
      } finally {
        await patchAccount({ defaultWebImportListId: 'inspiration', defaultEverydayClassicsListId: 'familie' });
      }
    },
  },
  { name: 'kochbuch', run: async (page, shot) => { await openMenuItem(page, 'Kochbuch'); await shot(); } },
  // Rezepte ohne eigenes Bild zeigen ihr Kategoriebild (Tech-Check P34, mitRezeptenOhneBild): Liste, Rezept,
  // Menü, Kochatelier und Druck. Vor PR 2a zeigten dieselben Bildschirme dort kein Bild.
  {
    name: 'kategoriebild-kochbuch',
    fullPage: true,
    run: (page, shot) => mitRezeptenOhneBild(async () => { await openMenuItem(page, 'Kochbuch'); await shot(); }),
  },
  {
    name: 'kategoriebild-rezept',
    run: (page, shot) => mitRezeptenOhneBild(async () => { await openRecipe(page, 'Apfelkuchen vom Blech'); await shot(); }),
  },
  {
    name: 'kategoriebild-menue',
    fullPage: true,
    run: (page, shot) => mitRezeptenOhneBild(async () => {
      await openMenuItem(page, 'Festtafel');
      await page.getByText('Sonntagsessen', { exact: true }).first().click();
      await page.locator('.menu-detail-container').first().waitFor();
      await pause(page, 1500);
      await shot();
    }),
  },
  {
    // Festtafel mit Menü-Collage (Tech-Check P38): hell die helle, dunkel die dunkle Variante,
    // beide fertig geladen
    name: 'festtafel-collage',
    variants: ['handy-hell', 'handy-dunkel'],
    run: (page, shot) => mitMenueCollage(page, async () => {
      await openMenuItem(page, 'Festtafel');
      await page.locator('.menu-card-image').first().waitFor();
      await pause(page, COLLAGE_DUNKEL_MS + 1000);
      await shot();
    }),
  },
  {
    // Der Fall aus dem Video vom 16.12.2026 (Tech-Check P38): Erscheinungsbild „Automatisch“, die
    // Festtafel ist hell offen, dann schaltet das System auf dunkel. Das Bild entsteht 300 ms danach,
    // die dunkle Collage bräuchte vom Server COLLAGE_DUNKEL_MS. Richtig: Die Kachel ist schon dunkel.
    name: 'festtafel-collage-umschalten',
    variants: ['handy-hell'],
    run: (page, shot) => mitMenueCollage(page, async () => {
      await page.context().addInitScript(() => localStorage.setItem('darkModePreference', 'auto'));
      await page.emulateMedia({ colorScheme: 'light' });
      await page.reload({ waitUntil: 'load' });
      await page.locator('.hamburger-btn').waitFor();
      await openMenuItem(page, 'Festtafel');
      await page.locator('.menu-card-image').first().waitFor();
      await pause(page, COLLAGE_DUNKEL_MS + 1000);
      await page.emulateMedia({ colorScheme: 'dark' });
      await page.waitForFunction(() => document.documentElement.getAttribute('data-theme') === 'dark');
      await page.waitForTimeout(300);
      await shot();
    }),
  },
  {
    name: 'kategoriebild-kochatelier',
    run: (page, shot) => mitRezeptenOhneBild(async () => {
      await openMenuItem(page, 'Kochatelier');
      await pause(page, 1500);
      await shot();
    }),
  },
  // Kochatelier einer gemeinsamen Liste (mitAtelier): Stapel, gemeinsame Kandidaten, eigene Auswahl und alle Listen
  {
    name: 'kochatelier-stapel',
    run: (page, shot) => mitAtelier(page, async () => { await pause(page, 1500); await shot(); }),
  },
  ...[
    ['kochatelier-ergebnisse', ['Zum Tagesmenü']],
    ['kochatelier-auswahl', ['Meine Auswahl']],
    ['kochatelier-alle-listen', ['Zum Tagesmenü', 'Filter öffnen', 'Meine Inspirationen']],
  ].map(([name, wege]) => ({
    name,
    run: (page, shot) => mitAtelier(page, async () => {
      for (const weg of wege) {
        await page.getByRole('button', { name: weg }).first().click();
        await pause(page, 800);
      }
      await page.locator('.tagesmenu-results-tile').first().waitFor();
      await pause(page, 1000);
      await shot();
    }),
  })),
  {
    // Druckvorschau im Editor eines Druckformats mit dem Apfelkuchen als Vorschau-Rezept
    name: 'kategoriebild-druck',
    run: (page, shot) => mitRezeptenOhneBild(async () => {
      await patchDoc('settings/app', { printFormats: DRUCKFORMATE });
      try {
        await openMenuItem(page, 'Einstellungen');
        await page.locator('.tab-button', { hasText: 'Drucklayout' }).first().click();
        await page.getByRole('button', { name: 'Klassisch quer bearbeiten' }).waitFor();
        await page.locator('#pf-check-recipe').selectOption('rezept-apfelkuchen');
        await page.getByRole('button', { name: 'Klassisch quer bearbeiten' }).click();
        await page.locator('[data-testid="print-format-screen"]').waitFor();
        await pause(page, 1500);
        await shot();
      } finally {
        await patchDoc('settings/app', { printFormats: undefined });
      }
    }),
  },
  {
    // Buchstabenleiste in Ruhe (Rückmeldung 18.12.2026): erst beim Scrollen zu sehen, wie ein Scrollbalken
    name: 'kochbuch-buchstabenleiste-ruhe',
    variants: ['handy-hell'],
    run: (page, shot) => mitWeiterenRezepten(async () => {
      await openMenuItem(page, 'Kochbuch');
      await page.getByRole('navigation', { name: 'Rezepte nach Anfangsbuchstabe' }).waitFor({ state: 'attached' });
      await page.getByText('Zucchini-Puffer', { exact: true }).first().waitFor({ state: 'attached' });
      await shot();
    }),
  },
  {
    // Buchstabenleiste am rechten Rand (Rückmeldung 18.12.2026, wie in Kontakte): Nach einem Wisch erscheint sie,
    // der Finger liegt auf „K“, die Übersicht ist zu Kaiserschmarrn gesprungen, die Blase daneben zeigt den
    // Buchstaben. Nur Handy: am Desktop (mit Maus) gibt es keine Leiste.
    name: 'kochbuch-buchstabenleiste',
    variants: ['handy-hell', 'handy-dunkel'],
    run: (page, shot) => mitWeiterenRezepten(async () => {
      await openMenuItem(page, 'Kochbuch');
      const leiste = page.getByRole('navigation', { name: 'Rezepte nach Anfangsbuchstabe' });
      await leiste.waitFor({ state: 'attached' });
      await page.getByText('Zucchini-Puffer', { exact: true }).first().waitFor({ state: 'attached' });
      const cdp = await page.context().newCDPSession(page);
      const touch = (type, punkte) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: punkte });
      // Wisch nach oben in der Mitte der Seite: Die Leiste erscheint
      await touch('touchStart', [{ x: 180, y: 520 }]);
      for (let i = 1; i <= 8; i += 1) await touch('touchMove', [{ x: 180, y: 520 - i * 20 }]);
      await touch('touchEnd', []);
      await page.locator('.buchstabenleiste--sichtbar').waitFor();
      // Schwung auslaufen lassen; die Leiste bleibt 1,5 s nach dem letzten Scrollen
      await pause(page, 700);
      const box = await leiste.boundingBox();
      // A bis Z ohne „#“, 14 px je Zeile: „K“ ist Zeile 10
      await touch('touchStart', [{ x: box.x + box.width - 8, y: box.y + 10 * 14 + 7 }]);
      await pause(page, 600);
      await shot();
      await touch('touchEnd', []);
    }),
  },
  {
    // Rechtsswipe auf einer Rezeptkarte deckt „Zur Liste“ auf, die Karte ragt dabei über den rechten
    // Bildschirmrand. Danach seitlich zu scrollen zeigt, ob die Seite noch an der Displaybreite steht
    // (05.12.2026: ließ sich um die überstehenden Pixel nach links und rechts schieben).
    name: 'kochbuch-karte-aufgedeckt',
    variants: ['handy-hell', 'handy-dunkel'],
    run: async (page, shot) => {
      await openMenuItem(page, 'Kochbuch');
      const karte = page.locator('.recipe-card').first();
      const box = await karte.boundingBox();
      // Unterhalb des Bildes wischen: Das Bild ist ein eigenes, seitlich scrollendes Karussell.
      const x = box.x + 40;
      const y = box.y + box.height - 30;
      const cdp = await page.context().newCDPSession(page);
      const touch = (type, punkte) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: punkte });
      await touch('touchStart', [{ x, y }]);
      for (let i = 1; i <= 10; i += 1) await touch('touchMove', [{ x: x + i * 12, y }]);
      await touch('touchEnd', []);
      await pause(page, 400);
      await page.evaluate(() => window.scrollTo(400, window.scrollY));
      await shot();
    },
  },
  // Einführung des Kochbuchs, Schritt für Schritt (Onboarding in der App, 31.12.2026): Der Rest der Seite ist
  // abgedunkelt und unscharf, die Stelle scharf im Rahmen, die Karte mit dem Satz steht daneben. Sortier-Pille,
  // Kachel mit Wisch-Hinweis, freigelegtes Symbol, Such-Knopf, Filter-Pille im Suchfenster, freie Fläche über der Suche,
  // Such-Knopf mit gesetztem Filter und dem Punkt, der langes Drücken zeigt
  ...EINFUEHRUNG_SCHRITTE.map((schritt) => ({
    name: `kochbuch-einfuehrung-${schritt}`,
    variants: ['handy-hell', 'handy-dunkel'],
    run: (page, shot) => mitEinfuehrung(page, schritt, shot),
  })),
  // Einführungen der übrigen Seiten, je Schritt ein Bildschirm (`kueche-einfuehrung-plus`, …)
  ...Object.entries(SEITEN_EINFUEHRUNGEN).flatMap(([seite, { schritte, nur = schritte }]) => nur.map((schritt) => ({
    name: `${seite}-einfuehrung-${schritt}`,
    variants: ['handy-hell', 'handy-dunkel'],
    run: (page, shot) => mitEinfuehrungDer(page, seite, schritt, shot),
  }))),
  // Rezept aus der Liste nehmen, zu der es über groupId fest gehört (Tech-Check S40): Rückfrage vor dem
  // Veröffentlichen; wer es nicht darf (hier: fremdes Rezept in fremder Liste, gelesen als Mitglied mit
  // Rolle edit), liest stattdessen den Hinweis der App (HinweisAnzeige)
  ...['rueckfrage', 'hinweis'].map((stand) => ({
    name: `liste-herausnehmen-${stand}`,
    run: async (page, shot) => {
      const uid = await accountUid();
      const fremd = stand === 'hinweis';
      await patchDoc('recipes/rezept-linsensuppe', { groupId: 'familie', publishedToPublic: false, ...(fremd ? { authorId: 'jemand' } : {}) });
      if (fremd) {
        await patchDoc('groups/familie', { ownerId: 'jemand' });
        await patchDoc(`users/${uid}`, { role: 'edit' });
      }
      try {
        await page.reload();
        await openMenuItem(page, 'Kochbuch');
        const karte = page.locator('.recipe-card-swipe-wrapper', { hasText: 'Linsensuppe' }).first();
        await karte.scrollIntoViewIfNeeded();
        await karte.locator('.recipe-card-list-reveal-select').selectOption({ label: '✓ Familienrezepte' }, { force: true });
        await (fremd ? page.locator('.undo-snackbar--ueber-allem') : page.getByRole('alertdialog')).waitFor();
        await pause(page, 400);
        await shot();
      } finally {
        await patchDoc('recipes/rezept-linsensuppe', { groupId: 'oeffentlich', publishedToPublic: true, authorId: uid });
        if (fremd) {
          await patchDoc(`users/${uid}`, { role: 'admin' });
          await patchDoc('groups/familie', { ownerId: uid });
        }
      }
    },
  })),
  {
    // Langer Druck auf eine Kachel der Rezeptübersicht zeigt die Vorschau des Rezepts mit „Rezept öffnen“
    // (Rückmeldung 18.12.2026, wie die Rezeptauswahl der Menü-Form). Handy: echter langer Druck mitten aufs
    // Bild der Kachel; Desktop: Rechtsklick.
    name: 'kochbuch-rezeptvorschau',
    run: async (page, shot) => {
      await openMenuItem(page, 'Kochbuch');
      const karte = page.locator('.recipe-card').first();
      await karte.waitFor();
      await pause(page, 500);
      if (page.viewportSize().width < 768) {
        const box = await karte.boundingBox();
        const cdp = await page.context().newCDPSession(page);
        const touch = (type, punkte) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: punkte });
        await touch('touchStart', [{ x: box.x + box.width / 2, y: box.y + 80 }]);
        await pause(page, 700);
        await touch('touchEnd', []);
      } else {
        await karte.click({ button: 'right' });
      }
      await page.getByRole('dialog').first().waitFor();
      await pause(page, 600);
      await shot();
    },
  },
  {
    // Sprach-Chip im Header (Mehrsprachigkeit): Handy mit Bottom Sheet, Desktop mit Popover
    name: 'sprachwahl',
    run: async (page, shot) => {
      await openMenuItem(page, 'Kochbuch');
      await page.getByRole('button', { name: /^Sprache wählen/ }).click();
      await pause(page, 500);
      await shot();
    },
  },
  {
    // Englisch nur für die Sitzung: oranger Rand am Chip, die Auswahl nennt die Standardsprache
    name: 'sprachwahl-englisch',
    run: async (page, shot) => {
      await openMenuItem(page, 'Kochbuch');
      await page.getByRole('button', { name: /^Sprache wählen/ }).click();
      await page.getByRole('button', { name: 'English', exact: true }).click();
      await page.getByRole('button', { name: /^Choose language/ }).click();
      await pause(page, 500);
      await shot();
    },
  },
  { name: 'rezept', run: async (page, shot) => { await openRecipe(page, 'Linsensuppe mit Kreuzkümmel'); await shot(); } },
  {
    // Drucken auf dem iPhone (printRunner.js): Das PDF ist fertig, iOS will aber noch einen Tipp, bevor das Teilen-Menü aufgeht
    name: 'drucken-bereit',
    variants: ['handy-hell', 'handy-dunkel'],
    run: async (page, shot) => {
      await page.evaluate(() => {
        Object.defineProperty(navigator, 'canShare', { configurable: true, value: () => true });
        Object.defineProperty(navigator, 'share', { configurable: true, value: () => Promise.reject(new DOMException('', 'NotAllowedError')) });
      });
      await openRecipe(page, 'Linsensuppe mit Kreuzkümmel');
      await page.locator('.print-recipe-button').click();
      await page.getByRole('status').getByRole('button', { name: 'Drucken' }).waitFor();
      await shot();
    },
  },
  {
    // Küchentypen als Text und als Symbol: Zwischen Text und Symbol muss Abstand sein (29.12.2026: klebte aneinander)
    name: 'rezept-kuechensymbol',
    run: async (page, shot) => {
      const blatt = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="#4a7c59" stroke-width="1.5"><path d="M1 3c10-2 22 0 21 13-9 4-20 0-21-13zM5 7l18 15"/></svg>';
      await setDoc('buttonIcons/cuisineType__Vegetarisch', { value: `data:image/svg+xml;utf8,${encodeURIComponent(blatt)}` });
      await patchDoc('recipes/rezept-linsensuppe', { kulinarik: ['Vegetarisch', 'Orientalische Küche', 'Weihnachtliche Küche'] });
      try {
        await page.reload({ waitUntil: 'load' });
        await page.locator('.hamburger-btn').waitFor({ timeout: 30000 });
        await openRecipe(page, 'Linsensuppe mit Kreuzkümmel');
        await page.locator('.cuisine-badge-icon-img').waitFor();
        await shot();
      } finally {
        await patchDoc('recipes/rezept-linsensuppe', { kulinarik: RECIPES.find((r) => r.id === 'rezept-linsensuppe').kulinarik });
        await deleteDoc('buttonIcons/cuisineType__Vegetarisch');
      }
    },
  },
  {
    // Weder eigenes Foto noch Kategoriebild (Tech-Check P75): „Kochmodus“ und „Schließen“ stehen trotzdem oben, am Rechner bleibt die Kopfleiste
    name: 'rezept-ohne-bild',
    variants: ['desktop-hell', 'handy-hell', 'handy-dunkel', 'tablet-hell'],
    run: async (page, shot) => {
      await patchDoc('recipes/rezept-linsensuppe', { image: undefined, images: undefined });
      try {
        await openRecipe(page, 'Linsensuppe mit Kreuzkümmel');
        await shot();
      } finally {
        await patchDoc('recipes/rezept-linsensuppe', { image: placeholderImage(RECIPES.find((r) => r.id === 'rezept-linsensuppe').hue) });
      }
    },
  },
  // Meldung statt der Ansicht (src/app/Fehlergrenze.js, Tech-Check P74): Ihr Code kommt nicht an, oder sie stolpert beim Zeichnen
  ...Object.entries({
    'rezept-nicht-geladen': `const fehler = new Error('Test');
      dispatchEvent(Object.assign(new Event('vite:preloadError'), { payload: fehler }));
      throw fehler;`,
    'rezept-kaputt': "export default function RecipeDetail() { throw new Error('Test'); }",
  }).map(([name, body]) => ({
    name,
    run: async (page, shot) => {
      await page.route('**/components/RecipeDetail.js*', (route) => route.fulfill({ contentType: 'text/javascript', body }));
      await openRecipe(page, 'Linsensuppe mit Kreuzkümmel');
      await shot();
    },
  })),
  {
    // Rückfrage im Dialog der App statt im Fenster des Browsers (Tech-Check M15)
    name: 'rezept-veroeffentlichen',
    run: async (page, shot) => {
      await patchDoc('recipes/rezept-linsensuppe', { groupId: 'familie', publishedToPublic: false });
      try {
        await openRecipe(page, 'Linsensuppe mit Kreuzkümmel');
        await page.locator('[title="Rezept veröffentlichen"]:visible').first().click();
        await page.locator('.confirm-dialog').waitFor();
        await pause(page, 300);
        await shot();
      } finally {
        await patchDoc('recipes/rezept-linsensuppe', { groupId: 'oeffentlich', publishedToPublic: true });
      }
    },
  },
  {
    // Zubereitungsschritte; der letzte ist der Signature-Satz (seed.js) und steht ohne Nummer
    name: 'rezept-schritte',
    run: async (page, shot) => {
      await openRecipe(page, 'Linsensuppe mit Kreuzkümmel');
      await page.locator('.steps-list li').last().scrollIntoViewIfNeeded();
      await pause(page, 300);
      await shot();
    },
  },
  {
    // Mehr als eine Zwischenüberschrift: Schritte 1.1, 1.2, 2.1
    name: 'rezept-schritte-gegliedert',
    run: (page, shot) => mitGegliedertenSchritten(async () => {
      await openRecipe(page, 'Apfelkuchen vom Blech');
      await page.locator('.steps-list li').last().scrollIntoViewIfNeeded();
      await pause(page, 300);
      await shot();
    }),
  },
  {
    // Dieselben Nummern auf dem Blatt: Druckvorschau im Editor eines Druckformats
    name: 'druck-schritte-gegliedert',
    variants: ['desktop-hell', 'desktop-dunkel'],
    run: (page, shot) => mitGegliedertenSchritten(async () => {
      await patchDoc('settings/app', { printFormats: DRUCKFORMATE });
      try {
        await openMenuItem(page, 'Einstellungen');
        await page.locator('.tab-button', { hasText: 'Drucklayout' }).first().click();
        await page.getByRole('button', { name: 'Klassisch quer bearbeiten' }).waitFor();
        await page.locator('#pf-check-recipe').selectOption('rezept-apfelkuchen');
        await page.getByRole('button', { name: 'Klassisch quer bearbeiten' }).click();
        await page.locator('[data-testid="print-format-screen"]').waitFor();
        await page.locator('.ppv-el-steps-list li').last().scrollIntoViewIfNeeded();
        await pause(page, 1500);
        await shot();
      } finally {
        await patchDoc('settings/app', { printFormats: undefined });
      }
    }),
  },
  {
    // „Wein dazu“ mit dem eingerichteten Süßwein-Icon (seed.js) im Chip und im Sheet
    name: 'rezept-wein-dazu-suesswein',
    run: async (page, shot) => {
      await openRecipe(page, 'Apfelkuchen vom Blech');
      await page.getByRole('button', { name: /^Wein: Süßwein/ }).click();
      await page.getByRole('dialog', { name: 'Wein dazu' }).waitFor();
      await pause(page, 600);
      await shot();
    },
  },
  {
    // „Ablauf prüfen“ (Abendplaner Paket 6 PR 3): geschätzter Ablauf der Linsensuppe, eine Minutenzahl geändert.
    // Das Profil schreiben sonst nur Cloud Functions; hier legt es der Bildschirm selbst an und löscht es danach.
    name: 'rezept-ablauf-pruefen',
    run: async (page, shot) => {
      await setDoc('ablaufprofile/rezept-linsensuppe', ablaufprofilLinsensuppe());
      try {
        await openRecipe(page, 'Linsensuppe mit Kreuzkümmel');
        await page.getByRole('button', { name: 'Ablauf prüfen' }).click();
        await page.getByRole('list', { name: 'Abschnitte' }).waitFor();
        await page.getByRole('textbox', { name: 'Minuten für „Gemüse würfeln“' }).fill('12');
        await pause(page, 600);
        await shot();
      } finally {
        await deleteDoc('ablaufprofile/rezept-linsensuppe');
      }
    },
  },
  {
    // Verlinktes Rezept: Der Abschnitt nennt die Gemüsebrühe, die fertig sein muss; ein Hinweis sagt, dass sie
    // nicht mitzählt. Zutaten und Profil legt der Bildschirm an und stellt danach den Stand aus seed.js wieder her.
    name: 'rezept-ablauf-verlinkt',
    run: async (page, shot) => {
      const original = RECIPES.find((r) => r.id === 'rezept-linsensuppe').ingredients;
      const rezept = linsensuppeMitBruehe();
      await patchDoc('recipes/rezept-linsensuppe', { ingredients: rezept.ingredients });
      await setDoc('ablaufprofile/rezept-linsensuppe', ablaufprofilLinsensuppe(rezept, ['rezept-gemuesebruehe']));
      try {
        await openRecipe(page, 'Linsensuppe mit Kreuzkümmel');
        await page.getByRole('button', { name: 'Ablauf prüfen' }).click();
        await page.getByText('Braucht fertiges Rezept: Gemüsebrühe', { exact: false }).waitFor();
        await pause(page, 600);
        await shot();
      } finally {
        await deleteDoc('ablaufprofile/rezept-linsensuppe');
        await patchDoc('recipes/rezept-linsensuppe', { ingredients: original });
      }
    },
  },
  {
    // Verworfene Schätzung: Hinweis und „Diagnose (nur Admins)“ mit Grund (die Testperson ist Admin)
    name: 'rezept-ablauf-diagnose',
    run: async (page, shot) => {
      await setDoc('ablaufprofile/rezept-linsensuppe', ablaufFehlversuchLinsensuppe());
      try {
        await openRecipe(page, 'Linsensuppe mit Kreuzkümmel');
        await page.getByRole('button', { name: 'Ablauf prüfen' }).click();
        await page.getByRole('region', { name: 'Diagnose' }).getByText('Fehlt: Geflügel').waitFor();
        await pause(page, 600);
        await shot();
      } finally {
        await deleteDoc('ablaufprofile/rezept-linsensuppe');
      }
    },
  },
  {
    // Wartestufen zum Gegenlesen in der Diagnose (Abendplaner, Wartestufen PR 2)
    name: 'rezept-ablauf-stufen',
    run: async (page, shot) => {
      const { ki } = ablaufprofilLinsensuppe();
      const stufen = ['kuehl', 'kuehl', 'sofort', 'vortag', 'vortag'];
      const abschnitte = ki.abschnitte.map((abschnitt, i) => ({ ...abschnitt, stufe: stufen[i], heissWeiter: i > 2, schneiden: i === 0, empfindlich: i === 4 ? ['sahne'] : [] }));
      await setDoc('ablaufprofile/rezept-linsensuppe', { ki: { ...ki, abschnitte } });
      try {
        await openRecipe(page, 'Linsensuppe mit Kreuzkümmel');
        await page.getByRole('button', { name: 'Ablauf prüfen' }).click();
        await page.getByRole('button', { name: 'Diagnose (nur Admins)' }).click();
        await page.getByRole('button', { name: 'Ablauf ergänzen' }).scrollIntoViewIfNeeded();
        await pause(page, 600);
        await shot();
      } finally {
        await deleteDoc('ablaufprofile/rezept-linsensuppe');
      }
    },
  },
  {
    // Bestätigter Ablauf nach „Ablauf ergänzen“ (Abendplaner, Paket A): Das Würfeln ist nachgetragen und nur geschätzt
    name: 'rezept-ablauf-ergaenzt',
    run: async (page, shot) => {
      const { ki } = ablaufprofilLinsensuppe();
      const abschnitte = ki.abschnitte.map((abschnitt, i) => (
        { ...abschnitt, stufe: i < 2 ? 'kuehl' : 'vortag', heissWeiter: i > 2, schneiden: i === 0, ...(i === 0 ? { neu: true, geteiltAus: 'a2' } : {}) }));
      const autor = {
        abschnitte, inputHash: ki.inputHash, portionenBasis: ki.portionenBasis, schemaVersion: ki.schemaVersion,
        arbeitFehlt: [], handgriffe: [{ schritt: 2, woerter: ['verteilen'] }], bestaetigtVon: 'testdaten', bestaetigtAm: Date.UTC(2026, 11, 21, 14, 30),
      };
      await setDoc('ablaufprofile/rezept-linsensuppe', { ki, autor });
      try {
        await openRecipe(page, 'Linsensuppe mit Kreuzkümmel');
        await page.getByRole('button', { name: 'Ablauf prüfen' }).click();
        await page.getByText('Neu, geschätzt').waitFor();
        await pause(page, 600);
        await shot();
      } finally {
        await deleteDoc('ablaufprofile/rezept-linsensuppe');
      }
    },
  },
  {
    name: 'rezept-bearbeiten',
    fullPage: true,
    run: async (page, shot) => {
      await openRecipeForm(page, 'Linsensuppe mit Kreuzkümmel');
      await shot();
    },
  },
  {
    // Neues Tutorial: langer Druck auf „Rezept hinzufügen“. Nur Handy: am Desktop führt kein Weg dorthin
    name: 'tutorial-formular',
    variants: ['handy-hell', 'handy-dunkel'],
    run: async (page, shot) => {
      await openMenuItem(page, 'Kochbuch');
      const knopf = page.locator('[aria-label^="Rezept hinzufügen"]:visible').first();
      await knopf.dispatchEvent('touchstart');
      await pause(page, 800);
      await knopf.dispatchEvent('touchend');
      await page.locator('#tutorial-title').waitFor();
      await shot();
    },
  },
  {
    // Rechtsklick (am Handy: langer Druck) auf eine Zutat: aus der Zeile wird eine Zwischenüberschrift
    name: 'rezept-zeile-menue',
    run: async (page, shot) => {
      await openRecipeForm(page, 'Linsensuppe mit Kreuzkümmel');
      const feld = page.getByPlaceholder('Zutat 2', { exact: true });
      await feld.evaluate((el) => el.scrollIntoView({ block: 'center' }));
      await pause(page, 300);
      if (page.viewportSize().width > 768) await feld.click({ button: 'right' });
      else {
        const { x, y, height } = await feld.boundingBox();
        const cdp = await page.context().newCDPSession(page);
        await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: x + 60, y: y + height / 2 }] });
        await pause(page, 700);
        await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
      }
      await page.getByRole('button', { name: 'Als Überschrift formatieren' }).waitFor();
      await pause(page, 300);
      await shot();
    },
  },
  {
    // Ein fertiger Import wartet auf die Prüfung: Er öffnet sich beim Betreten des Kochbuchs im Formular
    name: 'import-pruefen',
    fullPage: true,
    run: async (page, shot) => {
      const uid = await accountUid();
      await setDoc('recipes/import-fertig', {
        title: 'Zitronennudeln', authorId: uid, isTemp: true, createdAt: SEED_NOW.toISOString(), portionen: 2, kochdauer: 20, schwierigkeit: 2,
        kulinarik: ['Italienisch'], speisekategorie: ['Hauptgericht'],
        ingredients: ['250 g Spaghetti', '1 Zitrone (Bio)', '80 g Parmesan'].map((text) => ({ type: 'ingredient', text })),
        steps: ['Nudeln kochen.', 'Zitronenschale abreiben und mit dem Parmesan unterheben.'].map((text) => ({ type: 'step', text })),
      });
      try {
        await pause(page, 1000);
        await openMenuItem(page, 'Kochbuch');
        await page.locator('form.recipe-form').waitFor();
        await pause(page, 1200);
        await shot();
      } finally {
        await deleteDoc('recipes/import-fertig');
      }
    },
  },
  {
    // Fotos laden noch hoch (Tech-Check P57): Platzhalter in der Bildliste
    name: 'rezept-foto-laedt',
    variants: ['desktop-hell', 'desktop-dunkel', 'handy-hell'],
    run: async (page, shot) => { await openFormMitLadendenFotos(page); await shot(); },
  },
  {
    // Speichern, während Fotos noch hochladen (Tech-Check P57): warten oder ohne sie speichern
    name: 'rezept-foto-laedt-speichern',
    variants: ['desktop-hell', 'desktop-dunkel', 'handy-hell'],
    run: async (page, shot) => {
      await openFormMitLadendenFotos(page);
      await page.evaluate(() => document.querySelector('.recipe-form').requestSubmit());
      await page.locator('.confirm-dialog').waitFor();
      await pause(page, 300);
      await shot();
    },
  },
  {
    // Notizen (Tech-Check P39): Feld unter der Zubereitung, mit Hinweis, dass es nur im Formular steht
    name: 'rezept-notizen',
    variants: ['desktop-hell', 'desktop-dunkel'],
    run: async (page, shot) => {
      await openRecipe(page, 'Linsensuppe mit Kreuzkümmel');
      await page.locator('[title="Rezept bearbeiten"]').first().click();
      await page.locator('#notizen').waitFor();
      await page.locator('#notizen').fill('Linsen nicht einweichen.\nSchmeckt am nächsten Tag noch besser.');
      await page.evaluate(() => document.querySelector('#notizen').scrollIntoView({ block: 'center' }));
      await pause(page, 400);
      await shot();
    },
  },
  {
    // Neues Rezept: Feld „Kochdauer (Minuten)“ ohne Platzhalter, mit Hinweis darunter
    name: 'rezept-neu',
    run: async (page, shot) => {
      await openNewRecipeForm(page);
      await page.locator('#kochdauer').scrollIntoViewIfNeeded();
      await page.evaluate(() => document.querySelector('#kochdauer').scrollIntoView({ block: 'center' }));
      await pause(page, 400);
      await shot();
    },
  },
  {
    // Neues Rezept von oben: private Liste und die Knöpfe zum Importieren
    name: 'rezept-neu-importe',
    run: async (page, shot) => {
      await openNewRecipeForm(page);
      await page.locator('.toolbar-importe').waitFor();
      await shot();
    },
  },
  {
    // Speichern ohne Zutat (Tech-Check M15): Die Meldung steht am Abschnitt, die Seite rückt ihn in den Blick
    name: 'rezept-pflichtfeld',
    run: async (page, shot) => {
      await openNewRecipeForm(page);
      await page.locator('#title').fill('Linsensalat');
      const auswahl = page.locator('#speisekategorie');
      if (await auswahl.isVisible()) await auswahl.selectOption({ index: 0 });
      else await page.locator('.form-group', { has: page.locator('label[for="speisekategorie"]') })
        .locator('.recipe-form-cuisine-pill').first().click();
      await page.evaluate(() => document.querySelector('.recipe-form').requestSubmit());
      await page.locator('.feld-fehler').waitFor();
      await pause(page, 1000);
      await shot();
    },
  },
  {
    // Rezept verknüpfen: „#“ in einer Zutat öffnet die Rezeptsuche (RecipeTypeahead), die erste Zeile ist markiert.
    // Im Dunkelmodus war die markierte Zeile unlesbar (Rückmeldung 18.12.2026). Wie „rezept-bearbeiten“ nur am Desktop.
    name: 'rezept-verknuepfen',
    variants: ['desktop-hell', 'desktop-dunkel'],
    run: async (page, shot) => {
      await openNewRecipeForm(page);
      await page.getByPlaceholder('Zutat 1').fill('#');
      await page.locator('.recipe-typeahead-item.selected').waitFor();
      await pause(page, 400);
      await shot();
    },
  },
  // Rezept mit gespeichertem Kategoriebild bearbeiten (Tech-Check P34, PR 2b): die Bildliste kennzeichnet es als
  // Kategoriebild; nach dem Speichern zeigt das Rezept das abgeleitete Kategoriebild, gespeichert ist keins.
  // Wie „rezept-bearbeiten“ nur am Desktop.
  {
    name: 'kategoriebild-formular',
    variants: ['desktop-hell', 'desktop-dunkel'],
    run: (page, shot) => mitGespeichertemKategoriebild(async () => {
      await openRecipeForm(page, 'Apfelkuchen vom Blech');
      await page.evaluate(() => document.querySelector('.multi-image-grid')?.scrollIntoView({ block: 'center' }));
      await pause(page, 400);
      await shot();
    }),
  },
  {
    name: 'kategoriebild-formular-gespeichert',
    variants: ['desktop-hell', 'desktop-dunkel'],
    run: (page, shot) => mitGespeichertemKategoriebild(async (kategoriebild) => {
      await openRecipeForm(page, 'Apfelkuchen vom Blech');
      // Ohne Änderung ist der schwebende Knopf „Mit KI bearbeiten“: das Formular direkt absenden
      await page.locator('form.recipe-form').evaluate((form) => form.requestSubmit());
      await page.locator('form.recipe-form').waitFor({ state: 'detached' });
      await pause(page, 1500);
      await shot();
      const { fields } = await getDoc(`recipes/${APFELKUCHEN}`);
      const wert = (feld) => {
        if (!feld) return 'fehlt';
        if ('stringValue' in feld) return feld.stringValue === kategoriebild ? 'Kategoriebild' : JSON.stringify(feld.stringValue.slice(0, 40));
        if ('arrayValue' in feld) return `${(feld.arrayValue.values || []).length} Einträge`;
        return JSON.stringify(feld);
      };
      console.log(`  gespeichert: image ${wert(fields.image)}, images ${wert(fields.images)}`);
    }),
  },
  {
    // Rezeptformular mit Emoji im Titel: „Emojis entfernen“ erscheint (Button-System Schritt 5b)
    name: 'rezept-bearbeiten-emoji',
    variants: ['desktop-hell', 'desktop-dunkel'],
    run: async (page, shot) => {
      await openRecipe(page, 'Linsensuppe mit Kreuzkümmel');
      await page.locator('[title="Rezept bearbeiten"]').first().click();
      await page.locator('#title').waitFor();
      await page.locator('#title').fill('Linsensuppe mit Kreuzkümmel 🍲');
      await pause(page, 800);
      await shot();
    },
  },
  // Bearbeiten mit KI (Berechtigung versionDictation, Admin): Unverändert zeigt der runde Knopf unten
  // rechts „Bearbeiten“ statt „Speichern“; ein Klick öffnet die Beschreibung, der Knopf wird zu
  // „Einarbeiten“. Den runden Knopf gibt es nur auf dem Handy.
  ...[['rezept-bearbeiten-ki', null], ['rezept-bearbeiten-ki-beschreibung', 'Ersetze den Kreuzkümmel durch geräuchertes Paprikapulver']].map(([name, beschreibung]) => ({
    name,
    variants: ['handy-hell', 'handy-dunkel'],
    run: async (page, shot) => {
      await openRecipe(page, 'Linsensuppe mit Kreuzkümmel');
      await page.locator('.edit-fab-button').click();
      await page.getByRole('button', { name: 'Rezept mit KI bearbeiten' }).waitFor();
      await pause(page, 1200);
      if (beschreibung) {
        await page.getByRole('button', { name: 'Rezept mit KI bearbeiten' }).click();
        await page.getByLabel('Was soll sich ändern?').fill(beschreibung);
        await pause(page, 800);
      }
      await shot();
    },
  })),
  // Import-Dialoge (Button-System Schritt 4b); wie „rezept-bearbeiten“ nur am Desktop
  {
    name: 'import-web',
    variants: ['desktop-hell', 'desktop-dunkel'],
    run: async (page, shot) => {
      await openNewRecipeForm(page);
      await page.getByRole('button', { name: 'Webimport' }).click();
      await page.locator('.web-import-modal').waitFor();
      await shot();
    },
  },
  {
    name: 'import-text',
    variants: ['desktop-hell', 'desktop-dunkel'],
    run: async (page, shot) => {
      await openNewRecipeForm(page);
      await page.getByRole('button', { name: 'Import', exact: true }).click();
      await page.getByRole('heading', { name: /importieren/i }).first().waitFor();
      await pause(page);
      await shot();
    },
  },
  {
    name: 'import-scan',
    variants: ['desktop-hell', 'desktop-dunkel'],
    run: async (page, shot) => {
      await openNewRecipeForm(page);
      await page.locator('#ocrImageUpload').setInputFiles(path.join(ROOT, 'public', 'logo192.png'));
      await page.locator('.ocr-modal').waitFor();
      await pause(page, 1000);
      await shot();
    },
  },
  {
    // Laufende und fehlgeschlagene Importe hinter dem Ring im Header; der Dialog lädt erst beim Öffnen (Tech-Check P24)
    name: 'import-fortschritt',
    run: async (page, shot) => {
      const uid = await accountUid();
      const importe = [
        { id: 'import-laeuft', title: 'Foto-Scan (2 Bilder)', importStatus: 'processing', importProgress: 40, importHeartbeatAt: Date.now() + 600000 },
        { id: 'import-fehler', title: 'https://example.com/rezept', importStatus: 'error', importError: 'Import fehlgeschlagen', importProgress: 0 },
      ];
      for (const { id, ...felder } of importe) await setDoc(`recipes/${id}`, { ...felder, authorId: uid, isTemp: true, createdAt: SEED_NOW.toISOString() });
      try {
        await page.locator('.import-progress-indicator').click();
        await page.locator('.import-progress-dialog').waitFor();
        await pause(page, 500);
        await shot();
      } finally {
        for (const { id } of importe) await deleteDoc(`recipes/${id}`);
      }
    },
  },
  {
    // „Eigene Version erstellen“: Der Dialog lädt erst hier (Tech-Check P24)
    name: 'rezept-eigene-version',
    variants: ['handy-hell', 'handy-dunkel'],
    run: async (page, shot) => {
      await openRecipe(page, 'Linsensuppe mit Kreuzkümmel');
      // Wer das Rezept bearbeiten darf, öffnet den Dialog durch langes Drücken auf den Stift.
      await page.locator('.edit-fab-button').hover();
      await page.mouse.down();
      await page.locator('.version-describe-overlay').waitFor();
      await page.mouse.up();
      await pause(page, 500);
      await shot();
    },
  },
  {
    name: 'import-geteilt',
    run: async (page, shot) => {
      await shareIntoApp(page, {
        title: 'Ofengemüse mit Feta',
        text: 'Ofengemüse mit Feta. Zutaten: 2 Paprika, 1 Zucchini, 200 g Feta, Olivenöl, Thymian.',
        url: 'https://example.com/rezept/ofengemuese',
        images: [],
      });
      await page.locator('.universal-import-modal').waitFor({ timeout: 30000 });
      await pause(page, 1000);
      await shot();
    },
  },
  {
    // Geteilte Bilder mit Entfernen-Knopf je Bild
    name: 'import-geteilt-bilder',
    run: async (page, shot) => {
      const bild = `data:image/png;base64,${fs.readFileSync(path.join(ROOT, 'public', 'logo192.png')).toString('base64')}`;
      await shareIntoApp(page, { title: 'Ofengemüse mit Feta', text: '', url: '', images: [bild, bild] });
      await page.locator('.bild-kachel').first().waitFor({ timeout: 30000 });
      await pause(page, 1000);
      await shot();
    },
  },
  {
    // Nährwert-Dialog eines berechneten Rezepts (Button-System Schritt 4c)
    name: 'naehrwerte-dialog',
    run: async (page, shot) => {
      await openRecipe(page, 'Linsensuppe mit Kreuzkümmel');
      await page.locator('.nutrition-metadata-btn').first().click();
      await page.locator('.nutrition-modal').first().waitFor();
      await pause(page);
      await shot();
    },
  },
  {
    // Nährwert-Dialog nach fehlgeschlagener Berechnung („Erneut versuchen“)
    name: 'naehrwerte-fehler',
    run: async (page, shot) => {
      await openRecipe(page, 'Shakshuka');
      await page.locator('.nutrition-metadata-btn').first().click();
      await page.locator('.nutrition-modal').first().waitFor();
      await pause(page);
      await shot();
    },
  },
  {
    // Zusammensetzung im Nährwert-Dialog (Tabelle der Zutaten)
    name: 'naehrwerte-zusammensetzung',
    run: async (page, shot) => {
      await openRecipe(page, 'Linsensuppe mit Kreuzkümmel');
      await page.locator('.nutrition-metadata-btn').first().click();
      await page.locator('.nutrition-modal').first().waitFor();
      await page.locator('.nutrition-composition-toggle').first().click();
      await pause(page, 1000);
      await shot();
    },
  },
  {
    // „ingredientID prüfen“: Zutaten ohne eindeutige Nährwert-Referenz. Die Referenzen gibt es nur für dieses Bild.
    name: 'zutaten-zuordnung',
    run: async (page, shot) => {
      const referenzen = [['spargel', 'Spargel'], ['butter', 'Butter'], ['zitrone', 'Zitrone'], ['salz', 'Salz'], ['pfeffer', 'Pfeffer']];
      for (const [id, name] of referenzen) {
        await setDoc(`nutritionReferences/${id}`, { ingredientID: id, displayName: name, synonyms: [name], possibleUnits: ['g'], status: 'Freigegeben' });
      }
      try {
        await page.reload({ waitUntil: 'load' });
        await page.locator('.hamburger-btn').waitFor({ timeout: 30000 });
        await openRecipe(page, 'Grüner Spargel mit Zitronenbutter');
        await page.locator('.nutrition-metadata-btn').first().click();
        const dialog = page.getByRole('dialog', { name: 'ingredientID-Zuordnung' });
        await dialog.waitFor();
        await dialog.getByRole('button', { name: /Details zur Erkennung/ }).first().click();
        await dialog.getByRole('button', { name: 'Übernehmen & berechnen' }).click();
        await pause(page);
        await shot();
      } finally {
        for (const [id] of referenzen) await deleteDoc(`nutritionReferences/${id}`);
        await page.evaluate(() => localStorage.removeItem('nutrition_reference_cache'));
      }
    },
  },
  {
    // Kochmodus beim letzten Schritt: Timer im Schritt und „Heute gekocht“ (Einstieg nur auf dem Handy)
    name: 'kochmodus',
    variants: ['handy-hell', 'handy-dunkel'],
    run: async (page, shot) => {
      await openRecipe(page, 'Linsensuppe mit Kreuzkümmel');
      await page.locator('[aria-label="Kochmodus aktivieren"]').first().click();
      await page.locator('.step-card').first().waitFor();
      await page.locator('.step-card').last().click();
      await pause(page, 1000);
      await shot();
    },
  },
  // Kochmodus eines Rezepts, das eine verlinkte Zutat geöffnet hat: Oben links geht es zurück ins erste (Tech-Check P49), auf dem
  // Handy quer über den Zutaten. Die verlinkte Zutat bekommt die Linsensuppe nur dafür
  ...[
    ['kochmodus-verlinktes-rezept', ['handy-hell', 'handy-dunkel', 'tablet-hell']],
    ['kochmodus-verlinktes-rezept-quer', ['handy-hell']],
  ].map(([name, variants]) => ({
    name,
    variants,
    run: async (page, shot) => {
      const original = RECIPES.find((r) => r.id === 'rezept-linsensuppe').ingredients;
      await patchDoc('recipes/rezept-linsensuppe', { ingredients: ['2 Portionen #recipe:rezept-thai-curry:Curry', ...original] });
      try {
        await openRecipe(page, 'Linsensuppe mit Kreuzkümmel');
        if (name.endsWith('quer')) await page.setViewportSize({ width: 844, height: 390 }); // öffnet den Kochmodus von selbst
        else await page.locator('[aria-label="Kochmodus aktivieren"]').first().click();
        await page.locator('.step-card').first().waitFor();
        await page.getByRole('button', { name: 'Grünes Thai-Curry mit Gemüse' }).click();
        await page.getByRole('button', { name: 'Zurück zu Linsensuppe mit Kreuzkümmel' }).waitFor();
        await pause(page, 1000);
        await shot();
      } finally {
        await patchDoc('recipes/rezept-linsensuppe', { ingredients: original });
      }
    },
  })),
  {
    // Kochmodus ohne Rollen-Flag parallelKochen (wie das Testkonto): Timer auf Schritt 3 läuft, man steht auf
    // Schritt 2. Seit Tech-Check P9 steht die Restzeit als Chip über dem Fortschritt, vorher nirgends.
    name: 'kochmodus-timer-anderer-schritt',
    variants: ['handy-hell', 'handy-dunkel'],
    run: async (page, shot) => {
      await openRecipe(page, 'Linsensuppe mit Kreuzkümmel');
      await page.locator('[aria-label="Kochmodus aktivieren"]').first().click();
      await page.locator('.step-card').first().waitFor();
      await page.locator('.step-dot').nth(2).click();
      await page.locator('.step-card').nth(2).locator('.step-timer-start-btn').click();
      await page.locator('.step-dot').nth(1).click();
      await pause(page, 1000);
      await shot();
    },
  },
  {
    // Kochmodus mit laufendem Timer im angezeigten Schritt: Zeitpille (Rahmen, Schrift) und Fortschrittsbalken
    // unten an der Schrittkarte, dessen Füllung wie die Portionen-Knöpfe gefärbt ist (dunkel Orange)
    name: 'kochmodus-timer-laeuft',
    variants: ['handy-hell', 'handy-dunkel'],
    run: async (page, shot) => {
      await openRecipe(page, 'Linsensuppe mit Kreuzkümmel');
      await page.locator('[aria-label="Kochmodus aktivieren"]').first().click();
      await page.locator('.step-card').first().waitFor();
      await page.locator('.step-dot').nth(2).click();
      await page.locator('.step-card').nth(2).locator('.step-timer-start-btn').click();
      await page.locator('.step-card').nth(2).locator('.step-timer-progress-fill').waitFor();
      await pause(page, 1000);
      await shot();
    },
  },
  {
    name: 'rezept-loeschen-dialog',
    run: async (page, shot) => {
      await openRecipe(page, 'Linsensuppe mit Kreuzkümmel');
      await page.locator('[title="Rezept löschen"]').first().click();
      await page.getByRole('alertdialog').waitFor();
      await shot();
      await page.getByRole('button', { name: 'Abbrechen' }).click();
    },
  },
  {
    name: 'kochdatum-dialog',
    run: async (page, shot) => {
      await openRecipe(page, 'Linsensuppe mit Kreuzkümmel');
      await page.locator('[title="Kochdatum erfassen"]').first().click();
      await page.locator('.cook-date-modal').first().waitFor();
      await shot();
    },
  },
  {
    name: 'bewertung-dialog',
    run: async (page, shot) => {
      await openRecipe(page, 'Linsensuppe mit Kreuzkümmel');
      await page.locator('[title="Bewerten"]').first().click();
      await page.locator('.rating-modal').first().waitFor();
      await shot();
    },
  },
  {
    // Auf dem Handy legt der schwebende Plus-Knopf die Liste an; der Bildschirm ist vorerst nur Desktop
    name: 'liste-anlegen-dialog',
    variants: ['desktop-hell', 'desktop-dunkel'],
    run: async (page, shot) => {
      await openMenuItem(page, 'Chefkoch & mehr');
      await page.getByRole('button', { name: 'Meine Mise en Place' }).first().click();
      await pause(page, 1000);
      await page.getByText('+ Liste erstellen').first().click();
      await page.getByRole('dialog').first().waitFor();
      await shot();
    },
  },
  // Einstellungen einer privaten Liste: als Besitzer mit „Liste bearbeiten“ (am Rechner), als Mitglied mit „Austreten“
  ...['besitzer', 'mitglied'].map((rolle) => ({
    name: `liste-einstellungen-${rolle}`,
    fullPage: true,
    run: async (page, shot) => {
      const uid = await accountUid();
      const besitzer = rolle === 'besitzer' ? uid : 'mitglied-paula';
      await setDoc('publicProfiles/mitglied-paula', { vorname: 'Paula', nachname: 'Probe', versteckt: false, recipe_count: 0 });
      await patchDoc('groups/familie', {
        ownerId: besitzer, memberIds: [uid, 'mitglied-paula'], memberRoles: { [uid]: rolle === 'besitzer' ? 'owner' : 'member', 'mitglied-paula': rolle === 'besitzer' ? 'member' : 'owner' },
      });
      try {
        await page.reload({ waitUntil: 'load' });
        await page.locator('.hamburger-btn').waitFor({ timeout: 30000 });
        await openMenuItem(page, 'Chefkoch & mehr');
        await page.getByRole('button', { name: 'Meine Mise en Place', exact: true }).first().click();
        await pause(page, 1000);
        await page.getByRole('button', { name: 'Familienrezepte', exact: true }).first().click();
        await pause(page, 1000);
        await page.getByRole('button', { name: 'Einstellungen öffnen' }).click();
        await page.locator('.group-member-list').waitFor();
        await pause(page, 500);
        await shot();
      } finally {
        await patchDoc('groups/familie', { ownerId: uid, memberIds: [uid], memberRoles: { [uid]: 'owner' } });
        await deleteDoc('publicProfiles/mitglied-paula');
      }
    },
  })),
  { name: 'netzwerk', fullPage: true, run: (page, shot) => mitNetzwerk(page, async () => { await pause(page, 500); await shot(); }) },
  {
    // Profil eines Mitglieds, einmal ohne Verbindung („Folgen“), einmal mit („Nicht mehr folgen“)
    name: 'netzwerk-mitglied',
    run: (page, shot) => mitNetzwerk(page, async () => {
      await page.getByRole('button', { name: 'Mira Muster' }).click();
      await page.locator('.member-profile-status').waitFor();
      await pause(page, 500);
      await shot();
    }),
  },
  {
    name: 'netzwerk-mitglied-gefolgt',
    run: (page, shot) => mitNetzwerk(page, async () => {
      await page.getByRole('tab', { name: /Ich folge/ }).click();
      await page.locator('.network-list').getByRole('button', { name: /Paula Probe/ }).first().click();
      await page.locator('.member-profile-status').waitFor();
      await pause(page, 500);
      await shot();
    }),
  },
  {
    name: 'menue-bearbeiten',
    fullPage: true,
    run: async (page, shot) => {
      await openMenuForm(page);
      await shot();
    },
  },
  {
    // „Abschnitt hinzufügen“ öffnet die vordefinierten Abschnitte und das Feld für einen eigenen Namen: am Rechner aus der Überschrift, auf
    // dem Handy aus der zweiten Lücke
    name: 'menue-bearbeiten-abschnitt',
    run: async (page, shot) => {
      await openMenuForm(page);
      const knoepfe = page.getByRole('button', { name: 'Abschnitt hinzufügen' });
      await knoepfe.nth(await knoepfe.count() > 1 ? 1 : 0).click();
      await page.locator('.new-section-input').evaluate((feld) => feld.scrollIntoView({ block: 'center' }));
      await pause(page, 500);
      await shot();
    },
  },
  // Menü mit Foto, Gästen und verknüpfter Kalkulation: Im Abschnitt „Drinks“ stehen das Getränk des Events und eines, das nur am Menü steht.
  // Die zweite Aufnahme zeigt die Auswahl des Events
  ...[
    ['menue-bearbeiten-kalkulation', true],
    ['menue-kalkulation-verknuepfen', false],
  ].map(([name, mitEvent]) => ({
    name,
    fullPage: true,
    run: async (page, shot) => {
      const uid = await accountUid();
      const gaeste = { 'gast-anna': { vorname: 'Anna', nachname: 'Adler' }, 'gast-ben': { vorname: 'Ben', nachname: 'Beispiel', kind: true } };
      await Promise.all(Object.entries(gaeste).map(([id, gast]) => setDoc(`guests/${uid}/profiles/${id}`, gast)));
      await setDoc(`users/${uid}/events/event-gartenfest`, {
        eventName: 'Gartenfest', date: '2026-08-15', durationHours: 4, eventType: 'party', status: 'berechnet', guests: { adults: 1, children: 1 },
        selectedGuestIds: Object.keys(gaeste), customDrinkIds: ['getraenk-riesling'], berechnung: { ergebnis: [] }, ownerId: uid,
        createdAt: SEED_NOW.toISOString(),
      });
      if (mitEvent) {
        await patchDoc('menus/menu-sonntag', {
          image: placeholderImage(40), descriptionGuestIds: Object.keys(gaeste), eventId: 'event-gartenfest', eventOwnerId: uid,
          sections: [...MENU_SONNTAG_SECTIONS, { name: 'Drinks', recipeIds: [], drinkIds: ['predefined_mineralwasser'] }],
        });
      }
      try {
        await page.reload({ waitUntil: 'load' });
        await page.locator('.hamburger-btn').waitFor({ timeout: 30000 });
        await openMenuForm(page);
        if (!mitEvent) await page.getByRole('button', { name: 'Bestehende Kalkulation verknüpfen' }).click();
        await page.getByText('Gartenfest').first().waitFor();
        await pause(page, 1000);
        await shot();
      } finally {
        await patchDoc('menus/menu-sonntag', {
          image: undefined, descriptionGuestIds: undefined, eventId: undefined, eventOwnerId: undefined, sections: MENU_SONNTAG_SECTIONS,
        });
        await Promise.all([`users/${uid}/events/event-gartenfest`, ...Object.keys(gaeste).map((id) => `guests/${uid}/profiles/${id}`)].map(deleteDoc));
      }
    },
  })),
  {
    // Neues Menü ohne Rezept speichern (Tech-Check M15): Die Meldung steht unter der Überschrift der Abschnitte
    name: 'menue-pflichtfeld',
    run: async (page, shot) => {
      await openMenuItem(page, 'Festtafel');
      // Am Handy der schwebende Knopf, am Rechner „+ Menü“ in der Seitenleiste
      await page.locator('.add-menu-fab-button:visible, .menu-filter-sidebar-add:visible').first().click();
      await page.locator('#menuName').fill('Sonntagsbraten');
      await page.evaluate(() => document.querySelector('.menu-form').requestSubmit());
      await page.locator('.feld-fehler').waitFor();
      await pause(page, 1000);
      await shot();
    },
  },
  // Rezeptsuche der Menü-Form mit einer Version des Spargels (nur für diese Bilder angelegt, danach gelöscht):
  // Original und Version tragen „Original · von …“ bzw. „Version 1 · von …“, auch unter „Ausgewählte Rezepte“.
  // Die zweite Aufnahme öffnet per Kontextmenü (am Handy: langer Druck) die Vorschau der Version.
  ...[
    ['menue-rezeptsuche-versionen', false],
    ['menue-rezeptvorschau', true],
  ].map(([name, mitVorschau]) => ({
    name,
    run: async (page, shot) => {
      const versionPfad = 'recipes/rezept-spargel-version';
      await setDoc(versionPfad, {
        title: 'Grüner Spargel mit Zitronenbutter', parentRecipeId: 'rezept-spargel', authorId: await accountUid(),
        kulinarik: ['Deutsch'], speisekategorie: ['Vorspeise'], portionen: 2, kochdauer: 12, schwierigkeit: 1,
        ingredients: ['500 g grüner Spargel', '2 EL Olivenöl', '1 Bio-Zitrone', '30 g Parmesan', 'Salz', 'Pfeffer'],
        steps: ['Spargel schälen und im Ofen rösten.', 'Mit Zitrone und Parmesan servieren.'],
        image: placeholderImage(120), groupId: 'oeffentlich', publishedToPublic: true, isPrivate: false,
        createdAt: new Date(SEED_NOW.getTime() + 3600000).toISOString(),
      });
      try {
        await page.reload({ waitUntil: 'load' });
        await page.locator('.hamburger-btn').waitFor({ timeout: 30000 });
        await openMenuItem(page, 'Festtafel');
        await page.getByText('Sonntagsessen', { exact: true }).first().click();
        await pause(page, 1000);
        await page.locator('[title="Menü bearbeiten"]').first().click();
        await page.locator('.menu-form-container').first().waitFor();
        // Suche im Hauptgang: Der Spargel steht schon in der Vorspeise und fehlt dort in den Treffern
        const suche = page.getByPlaceholder('Rezept suchen und hinzufügen...').nth(1);
        await suche.scrollIntoViewIfNeeded();
        await suche.fill('Spargel');
        await page.locator('.typeahead-item-hinweis').first().waitFor();
        await pause(page, 300);
        if (mitVorschau) {
          await page.locator('.typeahead-item', { hasText: 'Version 1' }).first().dispatchEvent('contextmenu');
          await page.getByRole('dialog').first().waitFor();
          await pause(page, 600);
        }
        await shot();
      } finally {
        await deleteDoc(versionPfad);
      }
    },
  })),
  {
    name: 'persoenliche-daten',
    fullPage: true,
    run: async (page, shot) => { await openMenuItem(page, 'Testkoch Beispiel'); await shot(); },
  },
  // Kopf der Profilseite mit hochgeladenem Profilfoto und die Profilkarte unter „Chefkoch & mehr“
  ...['profilfoto', 'profilfoto-karte'].map((name) => ({
    name,
    run: async (page, shot) => {
      try {
        await ladeProfilfotoHoch(page);
        if (name === 'profilfoto-karte') {
          await page.getByRole('button', { name: 'Zurück', exact: true }).click();
          await pause(page, 1000);
        }
        await shot();
      } finally {
        await deleteDoc(`profilfotos/${await accountUid()}`);
      }
    },
  })),
  {
    // Profilseite mit aufgeklapptem Alarmton (Auswahl direkt in der Zeile, Variante B)
    name: 'persoenliche-daten-alarmton',
    run: async (page, shot) => {
      await openMenuItem(page, 'Testkoch Beispiel');
      const zeile = page.getByRole('button', { name: /^Alarmton/ });
      await zeile.click();
      await zeile.scrollIntoViewIfNeeded();
      await pause(page, 500);
      await shot();
    },
  },
  {
    // Profilseite mit aufgeklappter Inspirationssammlung (Standardlisten klappen wie der Alarmton auf)
    name: 'persoenliche-daten-liste',
    run: async (page, shot) => {
      await openMenuItem(page, 'Testkoch Beispiel');
      const zeile = page.getByRole('button', { name: /^Inspirationssammlung/ });
      await zeile.click();
      await zeile.scrollIntoViewIfNeeded();
      await pause(page, 500);
      await shot();
    },
  },
  {
    // Einstellungen › Allgemein: Header-Slogan mit Englisch und Französisch (Mehrsprachigkeit)
    name: 'einstellungen-allgemein',
    fullPage: true,
    run: async (page, shot) => {
      await openMenuItem(page, 'Einstellungen');
      await page.getByRole('heading', { name: 'Header-Slogan' }).waitFor();
      await pause(page);
      await shot();
    },
  },
  {
    // Favicon und App-Logo gewählt, noch nicht gespeichert: Vorschau mit „Ändern“ und „Entfernen“ (Tech-Check D8).
    // Hochgeladen wird im Bildschirm selbst; die Testdaten haben keine allgemeinen Einstellungen, ohne die die App
    // gespeicherte Bilder nicht liest
    name: 'einstellungen-allgemein-logo',
    run: async (page, shot) => {
      await openMenuItem(page, 'Einstellungen');
      await page.getByRole('heading', { name: 'Header-Slogan' }).waitFor();
      const bild = path.join(ROOT, 'public', 'logo192.png');
      await page.locator('#faviconImageFile').setInputFiles(bild);
      await page.locator('#appLogoImageFile').setInputFiles(bild);
      await page.locator('.favicon-preview').nth(1).waitFor();
      await page.locator('.favicon-image-section').first().scrollIntoViewIfNeeded();
      await pause(page, 700);
      await shot();
    },
  },
  {
    // Sätze der Einführungen einrichten (Vorhaben Onboarding, regeln.md R6): die Schritte des Kochbuchs aufgeklappt, ein Satz ist
    // eingetragen, in den anderen Feldern steht grau die Vorgabe der App
    name: 'einstellungen-einfuehrung-saetze',
    run: async (page, shot) => {
      await openMenuItem(page, 'Einstellungen');
      const saetze = page.locator('.einfuehrung-texte');
      await saetze.waitFor();
      // Jede Seite hat ihren eigenen „Schritt 1“
      const kochbuch = saetze.locator('details').filter({ has: page.locator('summary', { hasText: 'Kochbuch' }) });
      await kochbuch.locator('summary').click();
      await kochbuch.getByRole('group', { name: 'Schritt 1' }).getByLabel('Deutsch').fill('Mit „{name}“ siehst du zuerst, was neu ist.');
      await saetze.scrollIntoViewIfNeeded();
      await saetze.evaluate((el) => window.scrollBy(0, el.getBoundingClientRect().top - 90));
      await pause(page, 500);
      await shot();
    },
  },
  {
    name: 'einstellungen-ki',
    fullPage: true,
    run: async (page, shot) => {
      await openMenuItem(page, 'Einstellungen');
      await page.locator('.tab-button', { hasText: 'KI-Einstellungen' }).first().click();
      await pause(page);
      await shot();
    },
  },
  {
    // „Ablaufprofile nachtragen“ (Abendplaner Paket I): Anzahl je Gruppe und Kosten, bevor der Lauf startet
    name: 'einstellungen-ki-ablauf-vorschau',
    run: async (page, shot) => {
      await oeffneAblaufNachtrag(page);
      await page.getByText(/^Kostet rund/).evaluate((kosten) => kosten.scrollIntoView({ block: 'center' }));
      await shot();
    },
  },
  {
    // Danach: was auf dem aktuellen Stand ist und welche bestätigten Abläufe neue Abschnitte haben
    name: 'einstellungen-ki-ablauf-ergebnis',
    run: async (page, shot) => {
      await oeffneAblaufNachtrag(page);
      await page.getByRole('button', { name: 'Jetzt starten' }).click();
      await page.getByRole('heading', { name: 'Bestätigte Abläufe mit neuen Abschnitten' }).evaluate((titel) => titel.scrollIntoView({ block: 'center' }));
      await shot();
    },
  },
  {
    name: 'einstellungen-kochschule',
    fullPage: true,
    run: async (page, shot) => {
      await openMenuItem(page, 'Einstellungen');
      await page.locator('.tab-button', { hasText: 'Kochschule' }).first().click();
      await pause(page);
      await shot();
    },
  },
  {
    // Kochschule-Eintrag bearbeiten: Formular mit Screenshot und „Entfernen“ (Tech-Check D8). Bearbeiten ist der
    // dritte Knopf der Zeile (nach den Pfeilen), vor und nach Schritt 8 gleich gezählt
    name: 'einstellungen-kochschule-bearbeiten',
    fullPage: true,
    run: async (page, shot) => {
      await openMenuItem(page, 'Einstellungen');
      await page.locator('.tab-button', { hasText: 'Kochschule' }).first().click();
      await pause(page);
      await page.locator('.faq-list-item-actions').first().locator('button').nth(2).click();
      await page.mouse.move(0, 0);
      await pause(page, 700);
      await shot();
    },
  },
  // Einkaufsliste mit Vorrat (docs/vorhaben/vorrat.md): Frage beim ersten Öffnen, danach der Abschnitt „Habe ich
  // immer da“ zu, offen und nach einem Tipp auf „Muskat“
  ...['frage', 'zu', 'offen', 'zurueckgeholt'].map((stand) => ({
    name: `einkaufsliste-vorrat-${stand}`,
    run: (page, shot) => mitEinkaufsliste(page, async () => {
      if (stand !== 'frage') {
        await page.getByRole('button', { name: '15 übernehmen' }).click();
        const fach = page.getByRole('button', { name: /^Habe ich immer da/ });
        await fach.waitFor();
        if (stand !== 'zu') await fach.click();
        if (stand === 'zurueckgeholt') await page.getByRole('button', { name: 'Muskat auf die Liste holen' }).click();
        await pause(page, 500);
      }
      await shot();
    }),
  })),
  {
    // Gemerkte Haken: zwei Zeilen abgehakt, Fenster geschlossen, Haken auf vor drei Tagen gesetzt, wieder geöffnet
    name: 'einkaufsliste-haken',
    run: (page, shot) => mitEinkaufsliste(page, async (gemerkt) => {
      await page.getByRole('button', { name: '15 übernehmen' }).click();
      await page.getByRole('button', { name: /^Habe ich immer da/ }).waitFor();
      await page.getByRole('checkbox', { name: '250 g rote Linsen' }).check();
      await page.getByRole('checkbox', { name: '2 Karotten' }).check();
      await pause(page, 500);
      await page.getByRole('button', { name: 'Einkaufsliste schließen' }).click();
      await page.locator('.shopping-list-body').waitFor({ state: 'detached' });
      await patchDoc(gemerkt, { geaendertAm: new Date(Date.now() - 3 * 24 * 60 * 60 * 1000) });
      await page.getByLabel('Einkaufsliste öffnen').first().click();
      await page.getByText(/^Haken vom/).waitFor();
      await pause(page, 500);
      await shot();
    }),
  },
  {
    // Gemerkte Portionen: im Rezept 6 statt 4 eingestellt, abgehakt, App neu geladen, Liste wieder geöffnet
    name: 'einkaufsliste-portionen',
    run: (page, shot) => mitEinkaufsliste(page, async () => {
      await page.getByRole('button', { name: '15 übernehmen' }).click();
      await page.getByRole('button', { name: /^Habe ich immer da/ }).waitFor();
      const schliesse = async () => {
        await page.getByRole('button', { name: 'Einkaufsliste schließen' }).click();
        await page.locator('.shopping-list-body').waitFor({ state: 'detached' });
      };
      await schliesse();
      for (let i = 0; i < 2; i += 1) await page.locator('.serving-control .serving-btn').last().click();
      await page.getByLabel('Einkaufsliste öffnen').first().click();
      await page.getByRole('checkbox', { name: '375 g rote Linsen' }).check();
      await page.getByRole('checkbox', { name: '3 Karotten' }).check();
      await pause(page, 500);
      await schliesse();
      await page.reload({ waitUntil: 'load' });
      await pause(page, 1500);
      await openRecipe(page, 'Linsensuppe mit Kreuzkümmel');
      await page.getByLabel('Einkaufsliste öffnen').first().click();
      await page.getByText('Für 6 Portionen, wie zuletzt').waitFor();
      // Die Haken kommen einen Moment nach der Liste
      await page.locator('.shopping-list-checkbox:checked').nth(1).waitFor({ timeout: 5000 });
      await pause(page, 500);
      await shot();
    }),
  },
  // Verlinkte Rezepte: Portionsfenster und fertige Liste, einmal aus der Liste „Familienrezepte“, einmal aus dem Event
  ...['liste', 'event'].flatMap((weg) => ['portionen', 'zeilen'].map((stand) => ({
    name: `einkaufsliste-verlinkt-${weg}-${stand}`,
    run: (page, shot) => mitVerlinktenRezepten(async () => {
      if (weg === 'liste') {
        await openMenuItem(page, 'Chefkoch & mehr');
        await page.getByRole('button', { name: 'Meine Mise en Place', exact: true }).first().click();
        await pause(page, 1000);
        await page.getByRole('button', { name: 'Familienrezepte', exact: true }).first().click();
        await pause(page, 1000);
        await page.getByLabel('Einkaufsliste öffnen').first().click();
      } else {
        await openMenuItem(page, 'Events');
        await page.getByText('Sommerfest', { exact: true }).first().click();
        await page.getByRole('button', { name: /Einkauf/ }).first().click();
        await page.getByRole('button', { name: /Einkaufsliste erstellen/ }).first().click();
      }
      await page.locator('.portion-selector-item', { hasText: 'Glühweinsirup' }).waitFor();
      if (stand === 'zeilen') {
        await page.locator('.portion-selector-footer button').click();
        await page.getByText('Rezept fehlt').scrollIntoViewIfNeeded();
      }
      await pause(page, 600);
      await shot();
    }),
  }))),
  { name: 'festtafel', run: async (page, shot) => { await openMenuItem(page, 'Festtafel'); await shot(); } },
  {
    name: 'menue',
    run: async (page, shot) => {
      await openMenuItem(page, 'Festtafel');
      await page.getByText('Sonntagsessen', { exact: true }).first().click();
      await page.locator('.menu-detail-container').first().waitFor();
      await pause(page, 1000);
      await shot();
    },
  },
  {
    // Getränkekachel mit eigenem Foto im Hochformat (seed.js: Riesling): vollständig, in der Höhe der Rezeptkacheln.
    // Der Abschnitt „Drinks“ kommt nur für diese Aufnahme ins Menü und wird danach wieder entfernt.
    name: 'menue-getraenkefoto',
    fullPage: true,
    run: async (page, shot) => {
      try {
        await patchDoc('menus/menu-sonntag', {
          sections: [...MENU_SONNTAG_SECTIONS, { name: 'Drinks', recipeIds: [], drinkIds: ['getraenk-riesling'] }],
        });
        await openMenuItem(page, 'Festtafel');
        await page.getByText('Sonntagsessen', { exact: true }).first().click();
        await page.locator('.drink-card-photo').first().waitFor();
        await pause(page, 1000);
        await shot();
      } finally {
        await patchDoc('menus/menu-sonntag', { sections: MENU_SONNTAG_SECTIONS });
      }
    },
  },
  {
    // Getränke des verknüpften Events mit ihren Mengen. Die Limonade hat ein anderes Mitglied angelegt (Tech-Check F35: statt
    // ihres Namens stand dort die interne ID).
    name: 'menue-event-getraenke',
    fullPage: true,
    run: async (page, shot) => {
      const uid = await accountUid();
      const event = `users/${uid}/events/event-gartenfest`;
      const limonade = 'users/mitglied-anna/customDrinks/getraenk-limonade';
      try {
        await setDoc(limonade, {
          name: 'Hausgemachte Limonade', kategorie: 'softdrinks', einheiten: [{ einheitsgroesse: 1 }],
          image: { url: flaschenFoto('#8a6a12', 'Limonade'), thumbnailUrl: flaschenFoto('#8a6a12', 'Limonade') }, createdAt: SEED_NOW.toISOString(),
        });
        await setDoc(event, {
          eventName: 'Gartenfest', date: '2026-08-15', durationHours: 4, eventType: 'party', status: 'berechnet', guests: { adults: 8, children: 2 },
          customDrinkIds: ['getraenk-riesling', 'getraenk-limonade'], ownerId: uid, createdAt: SEED_NOW.toISOString(),
          berechnung: { ergebnis: [{ drinkId: 'getraenk-riesling', literMitPuffer: 6 }, { drinkId: 'getraenk-limonade', literMitPuffer: 9.5 }] },
        });
        await patchDoc('menus/menu-sonntag', { eventId: 'event-gartenfest', eventOwnerId: uid });
        await openMenuItem(page, 'Festtafel');
        await page.getByText('Sonntagsessen', { exact: true }).first().click();
        await page.locator('.drink-card').nth(1).waitFor();
        await pause(page, 1000);
        await shot();
      } finally {
        await patchDoc('menus/menu-sonntag', { eventId: undefined, eventOwnerId: undefined });
        await Promise.all([event, limonade].map(deleteDoc));
      }
    },
  },
  // Weinbegleitung im Menü mit den eingerichteten Icons (seed.js: Rot, Weiß, Süß, Bier oder Wasser). Die Profile
  // sind aktuell, „Weinbegleitung erstellen“ rechnet also ohne KI-Aufruf; danach wird sie wieder entfernt, damit
  // „menue“ in der nächsten Variante ohne Weinbegleitung bleibt.
  ...[
    { name: 'menue-weinbegleitung', einWein: false },
    { name: 'menue-weinbegleitung-ein-wein', einWein: true },
  ].map(({ name, einWein }) => ({
    name,
    fullPage: true,
    run: async (page, shot) => {
      try {
        await openMenuItem(page, 'Festtafel');
        await page.getByText('Sonntagsessen', { exact: true }).first().click();
        await page.locator('.menu-detail-container').first().waitFor();
        await page.getByRole('button', { name: 'Weinbegleitung erstellen' }).click();
        await page.locator('.weinbegleitung-gang').first().waitFor();
        if (einWein) {
          await page.getByRole('button', { name: 'Ein Wein für alles' }).click();
          await page.getByRole('list', { name: 'Ein Wein für alle Gänge' }).waitFor();
        }
        await pause(page, 1000);
        await shot();
      } finally {
        await patchDoc('menus/menu-sonntag', { weinbegleitung: undefined });
      }
    },
  })),
  // Weinbegleitung mit konkreten Weinen im Abschnitt „Drinks“: Getränkekacheln mit Temperatur und Empfehlung statt
  // der Weinstile (konkreteWeine.js). Der Riesling aus seed.js passt zur Vorspeise, die Auslese zum Nachtisch; der
  // Spätburgunder ist die Rot-Option. Das Curry bleibt bei „Hier lieber Bier oder Wasser“. Die beiden zusätzlichen
  // Weine, der Abschnitt „Drinks“ und die Weinbegleitung werden danach wieder entfernt.
  ...[
    { name: 'menue-weinbegleitung-weine', einWein: false },
    { name: 'menue-weinbegleitung-weine-ein-wein', einWein: true },
  ].map(({ name, einWein }) => ({
    name,
    fullPage: true,
    run: async (page, shot) => {
      const uid = await accountUid();
      const weine = [
        { id: 'getraenk-spaetburgunder', name: 'Spätburgunder vom Testweingut', kategorie: 'wein_rotwein',
          rebsorten: ['Spätburgunder'], geschmacksprofil: ['trocken', 'fruchtbetont'], farbe: '#5a1424', text: 'Pinot' },
        { id: 'getraenk-auslese', name: 'Riesling Auslese', kategorie: 'wein_weisswein',
          rebsorten: ['Riesling'], geschmacksprofil: ['suess', 'fruchtbetont'], farbe: '#8a6a12', text: 'Auslese' },
      ];
      try {
        for (const { id, farbe, text, ...daten } of weine) {
          await setDoc(`users/${uid}/customDrinks/${id}`, {
            ...daten, einheiten: [{ einheitsgroesse: 0.75 }], image: { url: flaschenFoto(farbe, text), thumbnailUrl: flaschenFoto(farbe, text) },
            createdAt: SEED_NOW.toISOString(),
          });
        }
        await patchDoc('menus/menu-sonntag', {
          sections: [...MENU_SONNTAG_SECTIONS, {
            name: 'Drinks', recipeIds: [], drinkIds: ['getraenk-riesling', 'getraenk-spaetburgunder', 'getraenk-auslese'],
          }],
        });
        await openMenuItem(page, 'Festtafel');
        await page.getByText('Sonntagsessen', { exact: true }).first().click();
        await page.locator('.menu-detail-container').first().waitFor();
        await page.locator('.drink-card-photo').first().waitFor();
        await page.getByRole('button', { name: 'Weinbegleitung erstellen' }).click();
        await page.locator('.weinbegleitung-kachel').first().waitFor();
        if (einWein) {
          await page.getByRole('button', { name: 'Ein Wein für alles' }).click();
          await page.locator('.weinbegleitung-uebersicht .weinbegleitung-kachel').first().waitFor();
        }
        await pause(page, 1000);
        await shot();
      } finally {
        await patchDoc('menus/menu-sonntag', { sections: MENU_SONNTAG_SECTIONS, weinbegleitung: undefined });
        for (const { id } of weine) await deleteDoc(`users/${uid}/customDrinks/${id}`);
      }
    },
  })),
  // Eigene Weine, die nicht gut passen (Eigentümer 17.12.2026, offener Punkt (b) der Weinbegleitung): Nur ein
  // Rotwein steht im Abschnitt „Drinks“. Wo er keinen guten Partner abgibt, erscheint er trotzdem, ohne
  // Empfehlung und als „passt bedingt“, darüber der besser passende Weinstil bzw. „Hier lieber Bier oder Wasser“.
  // Vor der Entscheidung standen dort die allgemeinen Weinstile. Im Modus „Ein Wein für alles“ ein kräftiger Rotwein,
  // der auch zur Vorspeise nur bedingt passt: „Besser passt“ steht unter dem Umschalter, und beim Nachtisch steht
  // nicht noch einmal derselbe Wein, sondern dessen Weinstil (Eigentümer 17.12.2026: Die Zeile überlappte den
  // Umschalter bzw. „Dessert“, der Wein stand doppelt).
  ...[
    {
      name: 'menue-weinbegleitung-weine-bedingt', einWein: false, id: 'getraenk-spaetburgunder', farbe: '#5a1424', text: 'Pinot',
      daten: { name: 'Spätburgunder vom Testweingut', rebsorten: ['Spätburgunder'], geschmacksprofil: ['trocken', 'fruchtbetont'] },
    },
    {
      name: 'menue-weinbegleitung-weine-bedingt-ein-wein', einWein: true, id: 'getraenk-douro', farbe: '#3d0f1c', text: 'Douro',
      daten: { name: 'Douro vom Testweingut', rebsorten: ['Touriga Nacional'], geschmacksprofil: ['trocken', 'vollmundig'] },
    },
  ].map(({ name, einWein, id, farbe, text, daten }) => ({
    name,
    fullPage: true,
    run: async (page, shot) => {
      const uid = await accountUid();
      try {
        await setDoc(`users/${uid}/customDrinks/${id}`, {
          ...daten, kategorie: 'wein_rotwein', einheiten: [{ einheitsgroesse: 0.75 }],
          image: { url: flaschenFoto(farbe, text), thumbnailUrl: flaschenFoto(farbe, text) },
          createdAt: SEED_NOW.toISOString(),
        });
        await patchDoc('menus/menu-sonntag', {
          sections: [...MENU_SONNTAG_SECTIONS, { name: 'Drinks', recipeIds: [], drinkIds: [id] }],
        });
        await openMenuItem(page, 'Festtafel');
        await page.getByText('Sonntagsessen', { exact: true }).first().click();
        await page.locator('.menu-detail-container').first().waitFor();
        await page.locator('.drink-card-photo').first().waitFor();
        await page.getByRole('button', { name: 'Weinbegleitung erstellen' }).click();
        await page.locator('.weinbegleitung-kachel').first().waitFor();
        if (einWein) {
          await page.getByRole('button', { name: 'Ein Wein für alles' }).click();
          await page.locator('.weinbegleitung-uebersicht .weinbegleitung-kachel').first().waitFor();
        }
        await pause(page, 1000);
        await shot();
      } finally {
        await patchDoc('menus/menu-sonntag', { sections: MENU_SONNTAG_SECTIONS, weinbegleitung: undefined });
        await deleteDoc(`users/${uid}/customDrinks/${id}`);
      }
    },
  })),
  // Uhrzeit je Gang (Abendplaner Paket 10): der Vorschlag aus dem verknüpften Event (Ankunft 19:00 Uhr) im Sheet,
  // danach das Menü mit gespeicherten Uhrzeiten
  // `menue-uhrzeiten-knopf`: das Menü davor, wie ein frisch angelegtes (privat, mit Freigabe-Link), mit allen Knöpfen seiner Kopfleiste
  ...['menue-uhrzeiten-knopf', 'menue-uhrzeiten-festlegen', 'menue-uhrzeiten'].map((name) => ({
    name,
    fullPage: name === 'menue-uhrzeiten',
    run: async (page, shot) => {
      const event = `users/${await accountUid()}/events/event-uhrzeiten`;
      try {
        await setDoc(event, {
          eventName: 'Sonntagsessen', date: '2026-07-04', startTime: '19:00', durationHours: 5, eventType: 'dinner',
          status: 'berechnet', guests: { adults: 6, children: 0 }, berechnung: { ergebnis: [] },
          ownerId: await accountUid(), createdAt: SEED_NOW.toISOString(),
        });
        await patchDoc('menus/menu-sonntag', { eventId: 'event-uhrzeiten', eventOwnerId: await accountUid(), ...(name.endsWith('knopf') ? { privat: true, shareId: '11111111-1111-4111-8111-111111111111' } : {}) });
        await openMenuItem(page, 'Festtafel');
        await page.getByText('Sonntagsessen', { exact: true }).first().click();
        const festlegen = page.getByRole('button', { name: 'Uhrzeiten festlegen' });
        if (name.endsWith('knopf')) await festlegen.waitFor();
        else {
          await festlegen.click();
          await page.getByText(/Vorschlag aus dem Event/).waitFor();
        }
        await pause(page, 700);
        if (name === 'menue-uhrzeiten') {
          await page.getByRole('button', { name: 'Speichern' }).click();
          await page.locator('.gang-zeit').first().waitFor();
          await pause(page, 700);
        }
        await shot();
      } finally {
        await patchDoc('menus/menu-sonntag', { gangZeiten: undefined, eventId: undefined, eventOwnerId: undefined, privat: false, shareId: undefined });
        await deleteDoc(event);
      }
    },
  })),
  // Ablauf des Abends (Abendplaner Paket 10, Entwurf B): fehlende Abläufe, der fertige Plan, ein veralteter, einer nach älteren Regeln und der
  // Kalender: beim Öffnen, zu zweit mit einer eigenen Aufgabe und mitten im Ziehen am unteren Rand eines Schritts. `menue-ablauf-aufgabe` ist das Fenster für eine neue in „Als Nächstes“,
  // `-aufgabe-freie-zeiten` weiter unten mit den freien Zeiten, `-aufgabe-dabei` der Ablauf danach.
  // `menue-ablauf-salat` hat statt der Suppe einen Salat, der ohne Dressing abgedeckt warten darf. `menue-ablauf-schneiden` steht
  // zu zweit mitten im Schneiden: Dafür ist das Essen heute, und die Uhr der App steht zehn Minuten nach Beginn des Blocks.
  // `menue-ablauf-karte` zeigt dieselbe Uhrzeit allein, `menue-ablauf-kochmodus` das Rezept, das ein Tipp auf den Knopf der Karte öffnet.
  // `menue-ablauf-karte-dauer` und `-dauer-fenster` ändern dort, wie lange der Schritt dauert, `-dauer-knapp` beim letzten vor dem ersten Gang.
  // `menue-ablauf-mise` und `-mise-kalender` stehen eine Minute in der Mise en Place, allein (`-kalender-fenster`: gerade eine Zeile entfernt, eine andere gewischt); `-mise-liste` klappt in der Liste der Schritte auf, was
  // dafür bereitstehen muss, `-mise-zeilen` hakt auf der Karte ab, benennt um, entfernt und lässt ein Feld offen, auf dem Handy ist eine Zeile gewischt.
  // `menue-ablauf-knopf` ist das private Menü selbst mit seiner Kopfleiste: Der Plan ist da, passt aber nicht mehr.
  ...['menue-ablauf-fehlt', 'menue-ablauf-knopf', 'menue-ablauf', 'menue-ablauf-offen', 'menue-ablauf-salat', 'menue-ablauf-schneiden', 'menue-ablauf-schneiden-liste', 'menue-ablauf-karte', 'menue-ablauf-karte-dauer', 'menue-ablauf-karte-dauer-fenster', 'menue-ablauf-karte-dauer-knapp', 'menue-ablauf-mise', 'menue-ablauf-mise-liste', 'menue-ablauf-mise-zeilen', 'menue-ablauf-mise-kalender', 'menue-ablauf-mise-kalender-fenster', 'menue-ablauf-kochmodus', 'menue-ablauf-veraltet', 'menue-ablauf-aeltere-regeln', 'menue-ablauf-kalender', 'menue-ablauf-kalender-zwei', 'menue-ablauf-kalender-dauer', 'menue-ablauf-aufgabe', 'menue-ablauf-aufgabe-freie-zeiten', 'menue-ablauf-aufgabe-dabei'].map((name) => ({
    name,
    ...(name === 'menue-ablauf-kochmodus' ? { variants: ['handy-hell', 'handy-dunkel'] } : {}), // am Rechner gibt es keinen Kochmodus
    ...(name.includes('kalender') ? { variants: ['desktop-hell', 'desktop-dunkel'] } : {}), // Handy und Tablet: menue-ablauf-tag
    run: async (page, shot) => {
      const uid = await accountUid();
      try {
        await legeWildmenueAn(uid, { ohneProfil: name === 'menue-ablauf-fehlt' ? ['wild-reh', 'wild-creme'] : [] });
        const uhrAuf = async (stunde, minute) => {
          const zeitpunkt = new Date();
          zeitpunkt.setHours(stunde, minute, 0, 0);
          await page.clock.setFixedTime(zeitpunkt);
        };
        const amBrett = /schneiden|karte|kochmodus|mise/.test(name);
        if (amBrett) await uhrAuf(8, 0);
        await setDoc('menus/menu-wild', {
          ...WILDMENUE.menue(uid, { ...(amBrett || name === 'menue-ablauf-salat' ? { vorspeise: 'wild-salat' } : {}), ...(amBrett ? { fleisch: 'wild-medaillons' } : {}) }),
          ...(amBrett ? { menuDate: new Date().toLocaleDateString('sv-SE') } : {}),
          ...(name === 'menue-ablauf-knopf' ? { privat: true } : {}),
        });
        await openMenuItem(page, 'Festtafel');
        await page.getByText('Wildmenü', { exact: true }).first().click();
        await page.getByRole('button', { name: 'Ablauf planen' }).click();
        await page.locator(name === 'menue-ablauf-fehlt' ? '.ablauf-fehlend' : '.ablauf-block').first().waitFor({ timeout: 60000 });
        if (name === 'menue-ablauf-offen' && page.viewportSize().width < 768) {
          await page.getByRole('button', { name: /Kochen bis zum ersten Gang/ }).click();
          await page.locator('.ablauf-schritt').first().waitFor();
          await page.locator('.ablauf-gang').first().scrollIntoViewIfNeeded();
        }
        if (name === 'menue-ablauf-salat') {
          if (page.viewportSize().width < 768) await page.getByRole('button', { name: /Kochen bis zum ersten Gang/ }).click();
          await page.locator('.ablauf-schritt', { hasText: 'Salat anrichten' }).scrollIntoViewIfNeeded();
        }
        if (name === 'menue-ablauf-veraltet') {
          await patchDoc('menus/menu-wild', { portionCounts: { 'wild-suppe': 8 } });
          await page.getByText('Der Ablauf ist nicht mehr aktuell').waitFor();
        }
        if (name === 'menue-ablauf-knopf') {
          await patchDoc('menus/menu-wild', { portionCounts: { 'wild-suppe': 8 } });
          await page.getByText('Der Ablauf ist nicht mehr aktuell').waitFor();
          await page.getByRole('button', { name: 'Ablauf schließen' }).click();
          await page.getByText('Der Ablauf passt nicht mehr zum Menü.').waitFor();
        }
        if (name === 'menue-ablauf-aeltere-regeln') {
          // Erst wenn der Plan gespeichert ist, sonst überschreibt ihn die App gleich wieder
          for (let i = 0; i < 40 && !(await getDoc('menus/menu-wild')).fields.ablauf; i++) await pause(page, 250);
          await patchDoc('menus/menu-wild', { 'ablauf.regelStand': undefined });
          await page.getByText('Neu: Mise en Place nach allen Vorbereitungen').waitFor();
        }
        if (amBrett) {
          if (name.includes('schneiden')) {
            await page.getByRole('radio', { name: 'Zu zweit' }).click();
            await page.getByRole('radio', { name: 'Zu zweit', checked: true, disabled: false }).waitFor();
          }
          const block = page.locator('.ablauf-block', { has: page.locator('.ablauf-block-titel', { hasText: /^Schneiden$/ }) });
          const [stunde, minute] = (await block.locator('.ablauf-block-zeit').innerText()).match(/\d\d:\d\d/)[0].split(':').map(Number);
          if (/knapp|mise/.test(name)) {
            for (let i = 0; i < 40 && !(await getDoc('menus/menu-wild')).fields.ablauf; i++) await pause(page, 250);
            const zeilen = (await getDoc('menus/menu-wild')).fields.ablauf.mapValue.fields.zeilen.arrayValue.values.map((x) => x.mapValue.fields);
            const gesucht = zeilen.filter((x) => (name.endsWith('knapp') ? x.art.stringValue === 'abschnitt' && x.gang.stringValue === 'g1' : x.ereignis?.stringValue === 'mise'));
            await uhrAuf(0, Math.max(...gesucht.map((x) => Number(x.von.integerValue))) + 1);
          } else await uhrAuf(stunde, minute + 10);
          // Die Ansicht liest die Uhr beim Öffnen und danach nur alle 30 Sekunden
          await page.getByRole('button', { name: 'Ablauf schließen' }).click();
          await pause(page, 500); // Schließen geht über „Zurück“ im Browser, das nähme das neue Fenster sonst gleich mit
          await page.getByRole('button', { name: 'Ablauf ansehen' }).click();
          await page.getByRole('heading', { name: 'Jetzt', exact: true }).waitFor();
          if (name.endsWith('mise-liste')) {
            const mise = page.locator('.ablauf-schritt', { hasText: 'Mise en Place' });
            if (!(await mise.isVisible())) await page.getByRole('button', { name: /Kochen bis zum ersten Gang/ }).click();
            await mise.locator('summary').click();
            await mise.evaluate((el) => el.scrollIntoView({ block: 'start' }));
          } else await (name.endsWith('liste') ? block : page.locator('.ablauf-naechstes')).evaluate((el) => el.scrollIntoView({ block: 'start' }));
        }
        if (name.endsWith('mise-zeilen')) {
          const zeilen = page.locator('.ablauf-naechstes .ablauf-mise-zeile');
          const benenne = async (nr, text) => {
            await zeilen.nth(nr).getByRole('button', { name: / bearbeiten$/ }).click();
            await zeilen.nth(nr).getByRole('textbox').fill(text);
          };
          for (const nr of [0, 1]) await zeilen.nth(nr).getByRole('checkbox').check();
          await benenne(2, 'Mein eigener Name');
          await zeilen.nth(2).getByRole('textbox').press('Enter');
          const amHandy = page.viewportSize().width < 768;
          const wische = amHandy ? (zeile) => zeile.locator('.ablauf-mise-inhalt').evaluate((el) => {
            const { left, top, width } = el.getBoundingClientRect();
            const beruehre = (art, x) => el.dispatchEvent(new TouchEvent(art, {
              bubbles: true, cancelable: true, touches: art === 'touchend' ? [] : [new Touch({ identifier: 1, target: el, clientX: x, clientY: top + 10 })],
            }));
            beruehre('touchstart', left + width - 20);
            beruehre('touchmove', left + width - 120);
            beruehre('touchend');
          }) : (zeile) => wischeMitMaus(page, zeile);
          await wische(zeilen.nth(3));
          await zeilen.nth(3).locator('.swipe-delete-action').click();
          await page.getByText('entfernt', { exact: false }).first().waitFor();
          await benenne(4, 'Noch in Arbeit');
          // Mit der Maus nähme das dem Feld den Fokus und schlösse es
          if (amHandy) await wische(zeilen.nth(5));
          await zeilen.nth(0).evaluate((el) => el.scrollIntoView({ block: 'start' }));
        }
        if (name.includes('dauer')) {
          await page.locator('.ablauf-dauer-pille').first().click();
          if (name.endsWith('knapp')) {
            await page.getByRole('button', { name: '10 Minuten länger' }).click();
            await page.getByRole('dialog', { name: /^Zu knapp/ }).waitFor();
          }
          if (name.endsWith('fenster')) {
            await page.getByRole('button', { name: 'Andere' }).click();
            await page.getByRole('textbox', { name: 'Dauer' }).fill('45');
          }
        }
        if (name === 'menue-ablauf-kochmodus') {
          await page.getByRole('button', { name: /^Im Kochmodus öffnen/ }).first().click();
          await page.getByRole('button', { name: 'Zurück zum Ablauf' }).waitFor();
        }
        if (name === 'menue-ablauf-kalender-zwei') {
          await page.getByRole('radio', { name: 'Zu zweit' }).click();
          await page.getByRole('radio', { name: 'Zu zweit', checked: true, disabled: false }).waitFor();
        }
        if (name.includes('kalender')) {
          await page.getByRole('radio', { name: 'Kalender' }).click();
          await page.locator('.ablauf-termin').first().waitFor();
          await page.getByText('Verstanden').waitFor(); // erst dann sind die Abläufe geladen
        }
        if (name.endsWith('mise-kalender-fenster')) {
          await page.getByRole('button', { name: /^Mise en Place, / }).click();
          const klappe = page.locator('.ablauf-sheet .ablauf-mise-klapp');
          await klappe.locator('summary').click();
          await wischeMitMaus(page, klappe.locator('.ablauf-mise-zeile').first());
          await klappe.locator('.swipe-delete-action').click();
          await wischeMitMaus(page, klappe.locator('.ablauf-mise-zeile').nth(3));
        }
        if (name === 'menue-ablauf-kalender-dauer') {
          const griff = page.getByRole('button', { name: /^Speck ausbraten, Reh würzen, / }).locator('[data-griff]');
          await griff.evaluate((el) => el.scrollIntoView({ block: 'center' }));
          const { x, y, width, height } = await griff.boundingBox();
          await page.mouse.move(x + width / 2, y + height - 4);
          await page.mouse.down();
          await page.mouse.move(x + width / 2, y + height + 60, { steps: 6 });
        }
        if (/zwei|aufgabe/.test(name)) {
          await page.getByRole('button', { name: 'Aufgabe hinzufügen' }).click();
          await page.getByRole('button', { name: 'Tisch decken' }).waitFor();
        }
        if (/zwei|freie|dabei/.test(name)) {
          await page.getByRole('button', { name: 'Tisch decken' }).click();
          const zeiten = page.getByRole('radiogroup', { name: 'Freie Zeiten', busy: false });
          await zeiten.waitFor({ timeout: 60000 });
          if (name.endsWith('freie-zeiten')) await zeiten.scrollIntoViewIfNeeded();
          else {
            await page.getByRole('button', { name: 'Hinzufügen', exact: true }).click();
            await page.getByText('„Tisch decken“ beginnt um', { exact: false }).waitFor();
          }
        }
        if (name.endsWith('dabei')) {
          const eigene = page.locator('.ablauf-schritt', { hasText: 'Tisch decken' });
          if (!(await eigene.isVisible())) await page.getByRole('button', { name: /Kochen bis zum ersten Gang/ }).click();
          await eigene.evaluate((el) => el.scrollIntoView({ block: 'center' }));
        }
        await pause(page, 700);
        await shot();
      } finally {
        await raeumeWildmenueAuf();
      }
    },
  })),
  // Fenster „Vorbereitung“ mit zwei Vortagen; `-danach` am Morgen des zweiten: Der erste ist vorbei und will bestätigt sein. `-plan` ist
  // der Ablauf dazu, `-kalender` derselbe im Kalender am Rechner.
  ...['menue-ablauf-vorbereitung', 'menue-ablauf-vorbereitung-danach', 'menue-ablauf-vorbereitung-plan', 'menue-ablauf-vorbereitung-kalender'].map((name) => ({
    name,
    variants: ['desktop-hell', 'desktop-dunkel', ...(name.endsWith('kalender') ? [] : ['handy-hell', 'handy-dunkel', 'tablet-hell', 'tablet-hoch-hell'])],
    run: async (page, shot) => {
      const uid = await accountUid();
      const uhrAuf = async (tag, stunde) => {
        const zeitpunkt = new Date();
        zeitpunkt.setDate(zeitpunkt.getDate() + tag);
        zeitpunkt.setHours(stunde, 0, 0, 0);
        await page.clock.setFixedTime(zeitpunkt);
        return zeitpunkt;
      };
      try {
        await legeWildmenueAn(uid);
        await setDoc('menus/menu-wild', { ...WILDMENUE.menue(uid, { mandeln: true }), menuDate: (await uhrAuf(2, 8)).toLocaleDateString('sv-SE') });
        await uhrAuf(0, 8);
        await openMenuItem(page, 'Festtafel');
        await page.getByText('Wildmenü', { exact: true }).first().click();
        await page.getByRole('button', { name: 'Ablauf planen' }).click();
        await page.locator('.ablauf-block').first().waitFor({ timeout: 60000 });
        await stelleVortageEin(page, 2);
        if (name.endsWith('danach')) {
          await uhrAuf(1, 9);
          await page.getByRole('button', { name: 'Ablauf schließen' }).click();
          await pause(page, 500);
          await page.getByRole('button', { name: 'Ablauf ansehen' }).click();
        }
        if (name.endsWith('kalender')) {
          await page.getByRole('radio', { name: 'Kalender' }).click();
          await page.getByText('Verstanden').waitFor();
        }
        if (/vorbereitung$|danach$/.test(name)) {
          await page.getByRole('button', { name: /^Vorbereitung: / }).click();
          await page.getByRole('dialog', { name: 'Vorbereitung' }).getByRole('radiogroup').waitFor();
        }
        await pause(page, 700);
        await shot();
      } finally {
        await raeumeWildmenueAuf();
      }
    },
  })),
  // Derselbe Kalender auf Tablet und Handy (AblaufTag.js), zu zweit: am Tag des Essens mitten in der Arbeit, mit einem angetippten Schritt,
  // in der Mise en Place und am zweiten von zwei Vortagen mit dem, was über Nacht steht; auf dem Handy auch mit hochgezogenem Blatt
  // (`-mise-blatt`: was für die Mise en Place bereitstehen muss).
  ...['menue-ablauf-tag', 'menue-ablauf-tag-blatt', 'menue-ablauf-tag-schritt', 'menue-ablauf-tag-mise', 'menue-ablauf-tag-mise-blatt', 'menue-ablauf-tag-vortag'].map((name) => ({
    name,
    variants: ['handy-hell', 'handy-dunkel', ...(name.endsWith('blatt') ? [] : ['tablet-hell', 'tablet-dunkel', 'tablet-hoch-hell', 'tablet-hoch-dunkel'])],
    run: async (page, shot) => {
      const uid = await accountUid();
      const amVortag = name.endsWith('vortag');
      const uhrAuf = async (minuten) => {
        const zeitpunkt = new Date();
        zeitpunkt.setHours(0, minuten, 0, 0);
        await page.clock.setFixedTime(zeitpunkt);
      };
      try {
        await legeWildmenueAn(uid);
        const am = new Date();
        am.setDate(am.getDate() + (amVortag ? 2 : 0));
        await uhrAuf(8 * 60);
        await setDoc('menus/menu-wild', {
          ...WILDMENUE.menue(uid, amVortag ? { mandeln: true } : { fleisch: 'wild-medaillons' }), menuDate: am.toLocaleDateString('sv-SE'),
        });
        await openMenuItem(page, 'Festtafel');
        await page.getByText('Wildmenü', { exact: true }).first().click();
        await page.getByRole('button', { name: 'Ablauf planen' }).click();
        await page.locator('.ablauf-block').first().waitFor({ timeout: 60000 });
        await page.getByRole('radio', { name: 'Zu zweit' }).click();
        await page.getByRole('radio', { name: 'Zu zweit', checked: true, disabled: false }).waitFor({ timeout: 60000 });
        if (amVortag) await stelleVortageEin(page, 2);
        await page.getByRole('radio', { name: 'Kalender' }).click();
        await page.locator('.ablauf-block-termin').first().waitFor();
        if (amVortag) await page.locator('.ablauf-woche-tab', { hasText: 'Vortag' }).click();
        // Vier Minuten in einem Schritt mitten in der Arbeit dieses Tages oder eine in der Mise en Place
        const bloecke = (await page.locator('.ablauf-block-termin').evaluateAll((alle) => alle.map((el) => el.getAttribute('aria-label'))))
          .map((text) => ({ text, um: /(\d\d):(\d\d)/.exec(text).slice(1).reduce((stunden, minuten) => stunden * 60 + Number(minuten), 0) })).sort((a, b) => a.um - b.um);
        const { um } = name.includes('mise') ? bloecke.find(({ text }) => text.startsWith('Mise en Place')) : bloecke[Math.floor(bloecke.length / 2)];
        await uhrAuf((amVortag ? 1440 : 0) + um + (name.includes('mise') ? 1 : 4));
        await pause(page, 1500); // bis der Plan gespeichert ist
        // Die Ansicht liest die Uhr beim Öffnen
        await page.getByRole('button', { name: 'Ablauf schließen' }).click();
        await pause(page, 500);
        await page.getByRole('button', { name: 'Ablauf ansehen' }).click();
        await page.getByRole('radio', { name: 'Kalender' }).click();
        await page.locator('.ablauf-tag-jetzt').waitFor();
        await page.getByRole('button', { name: 'Verstanden' }).click(); // der Hinweis zum Ziehen läge auf dem Handy über dem halben Tag
        if (name.endsWith('blatt')) await page.getByRole('button', { name: 'Mehr zeigen' }).click();
        if (name.endsWith('schritt')) {
          await page.locator('.ablauf-balken:not(.ablauf-balken--vorbei)').first().locator('.ablauf-balken-was').first().click();
          await page.locator('.ablauf-einzeln-name').waitFor();
        }
        await pause(page, 700);
        await shot();
      } finally {
        await raeumeWildmenueAuf();
      }
    },
  })),
  // Menü mit einem verknüpften Event, das dem Betrachter nicht gehört: Lesen dürfen es laut firestore.rules nur
  // der Besitzer und Admins. Das Testkonto ist dafür vorübergehend Bearbeiter (edit) statt Admin, das Event gehört
  // einem anderen Konto. Früher stand im Abschnitt „Drinks“ endlos „Getränke werden geladen …“ statt des
  // Rieslings, und die Weinbegleitung kannte ihn nicht; jetzt abonniert das Menü das fremde Event gar nicht.
  {
    name: 'menue-fremdes-event',
    fullPage: true,
    run: async (page, shot) => {
      try {
        await patchAccount({ role: 'edit' });
        await patchDoc('menus/menu-sonntag', {
          sections: [...MENU_SONNTAG_SECTIONS, { name: 'Drinks', recipeIds: [], drinkIds: ['getraenk-riesling'] }],
          eventId: 'event-fremd',
          eventOwnerId: 'konto-fremd',
        });
        await page.reload({ waitUntil: 'load' });
        await page.locator('.hamburger-btn').waitFor({ timeout: 30000 });
        await openMenuItem(page, 'Festtafel');
        await page.getByText('Sonntagsessen', { exact: true }).first().click();
        await page.locator('.menu-detail-container').first().waitFor();
        await page.getByRole('button', { name: 'Weinbegleitung erstellen' }).click();
        await page.locator('.weinbegleitung-gang').first().waitFor();
        await pause(page, 2500);
        await shot();
      } finally {
        await patchDoc('menus/menu-sonntag', {
          sections: MENU_SONNTAG_SECTIONS, weinbegleitung: undefined, eventId: undefined, eventOwnerId: undefined,
        });
        await patchAccount({ role: 'admin' });
      }
    },
  },
  // Weine auf Freigabe-Seiten (Eigentümer 17.12.2026, offener Punkt (d) der Weinbegleitung): Das Menü teilt einen
  // Link und ist mit einem Event verknüpft, das den Spätburgunder führt; im Abschnitt „Drinks“ steht der Riesling.
  // Gast ohne Anmeldung und ein anderes Mitglied bekommen die Weine über getSharedMenuWeine (der Gast auch den
  // Riesling), der Besitzer liest sein Event selbst. Die Weinbegleitung entsteht vorher in der App (als Admin).
  // Braucht den Functions-Emulator mit den Freigabe-Functions, den run.sh nicht startet (docs/setup/screenshots.md,
  // Grenzen); ohne ihn öffnet der Gast die Seite nicht, und das Mitglied sieht dort die Weinstile.
  ...['gast', 'mitglied', 'besitzer'].map((wer) => ({
    name: `menue-freigabe-weine-${wer}`,
    fullPage: true,
    run: async (page, shot) => {
      const uid = await accountUid();
      // Beim Mitglied gehören Menü, Event und Spätburgunder einem anderen Konto, das Testkonto ist nur Bearbeiter
      const besitzer = wer === 'mitglied' ? 'konto-fremd' : uid;
      const shareId = '5f0c2a1e-7b3d-4c8e-9a6f-1d2e3f4a5b6c';
      const wein = `users/${besitzer}/customDrinks/getraenk-spaetburgunder`;
      const event = `users/${besitzer}/events/event-freigabe`;
      try {
        await setDoc(wein, {
          name: 'Spätburgunder vom Testweingut', kategorie: 'wein_rotwein', rebsorten: ['Spätburgunder'],
          geschmacksprofil: ['trocken', 'fruchtbetont'], einheiten: [{ einheitsgroesse: 0.75 }],
          image: { url: flaschenFoto('#5a1424', 'Pinot'), thumbnailUrl: flaschenFoto('#5a1424', 'Pinot') },
          createdAt: SEED_NOW.toISOString(),
        });
        await setDoc(event, {
          eventName: 'Sommerfest', date: '2026-07-04', durationHours: 5, eventType: 'party', status: 'berechnet',
          guests: { adults: 18, children: 4 }, customDrinkIds: ['getraenk-spaetburgunder'], berechnung: { ergebnis: [] },
          ownerId: besitzer, createdAt: SEED_NOW.toISOString(),
        });
        await patchDoc('menus/menu-sonntag', {
          sections: [...MENU_SONNTAG_SECTIONS, { name: 'Drinks', recipeIds: [], drinkIds: ['getraenk-riesling'] }],
          authorId: besitzer, eventId: 'event-freigabe', eventOwnerId: besitzer, shareId,
        });
        await openMenuItem(page, 'Festtafel');
        await page.getByText('Sonntagsessen', { exact: true }).first().click();
        await page.locator('.menu-detail-container').first().waitFor();
        await page.getByRole('button', { name: 'Weinbegleitung erstellen' }).click();
        await page.locator('.weinbegleitung-gang').first().waitFor();
        await pause(page, 1500);
        if (wer === 'gast') await abmelden(page);
        if (wer === 'mitglied') await patchAccount({ role: 'edit' });
        await page.goto(`${URL}#menu-share/${shareId}`, { waitUntil: 'load' });
        await page.reload({ waitUntil: 'load' });
        await page.locator('.weinbegleitung-gang').first().waitFor({ timeout: 30000 });
        await pause(page, 3000);
        await shot();
      } finally {
        await patchDoc('menus/menu-sonntag', {
          sections: MENU_SONNTAG_SECTIONS, weinbegleitung: undefined, authorId: uid,
          eventId: undefined, eventOwnerId: undefined, shareId: undefined,
        });
        await deleteDoc(wein);
        await deleteDoc(event);
        if (wer === 'mitglied') await patchAccount({ role: 'admin' });
      }
    },
  })),
  { name: 'events', run: async (page, shot) => { await openMenuItem(page, 'Events'); await shot(); } },
  {
    name: 'event',
    run: async (page, shot) => {
      await openMenuItem(page, 'Events');
      await page.getByText('Sommerfest', { exact: true }).first().click();
      await pause(page, 1000);
      await shot();
    },
  },
  {
    // Auf dem Handy öffnet ein schwebender Knopf das Formular; der Bildschirm ist vorerst nur Desktop
    name: 'event-bearbeiten',
    variants: ['desktop-hell', 'desktop-dunkel'],
    run: async (page, shot) => {
      await openMenuItem(page, 'Events');
      await page.getByText('Sommerfest', { exact: true }).first().click();
      await pause(page, 1000);
      await page.getByRole('button', { name: 'Bearbeiten', exact: true }).first().click();
      await page.locator('.events-form').first().waitFor();
      await pause(page);
      await shot();
    },
  },
  {
    // Getränkeformular mit zwei Gebindeeinheiten (Entfernen: Desktop Knopf am Rand, Handy Wischen).
    // „Neues Getränk anlegen“ (Desktop) und „Getränk anlegen“ (schwebender Knopf, Handy)
    name: 'getraenk-formular',
    fullPage: true,
    run: async (page, shot) => {
      await openMenuItem(page, 'Events');
      await page.getByRole('button', { name: 'Getränke verwalten', exact: true }).first().click();
      await pause(page, 1000);
      await page.getByRole('button', { name: /Getränk anlegen/ }).first().click();
      await page.getByRole('button', { name: 'Einheit hinzufügen' }).click();
      await pause(page);
      await shot();
    },
  },
  {
    // Getränkeformular eines Getränks mit Flaschenfoto im Hochformat (seed.js): Vorschau vollständig, nicht beschnitten
    name: 'getraenk-formular-bild',
    run: async (page, shot) => {
      await openMenuItem(page, 'Events');
      await page.getByRole('button', { name: 'Getränke verwalten', exact: true }).first().click();
      await page.getByText('Riesling vom Testweingut', { exact: true }).first().click();
      await page.locator('.drink-image-tile').first().waitFor();
      await pause(page);
      await shot();
    },
  },
  {
    // Getränkeformular eines Weins (seed.js): Herkunftsland, Rebsorte(n) als Zeilen mit Vorschlägen, Geschmacksprofil als Chips
    name: 'getraenk-formular-wein',
    fullPage: true,
    run: async (page, shot) => {
      await openMenuItem(page, 'Events');
      await page.getByRole('button', { name: 'Getränke verwalten', exact: true }).first().click();
      await page.getByText('Riesling vom Testweingut', { exact: true }).first().click();
      await page.locator('.drink-geschmack-chips').first().waitFor();
      await pause(page);
      await shot();
    },
  },
  {
    // Wein per Weblink bestimmen (KI): Link in der Pille am unteren Rand, Formular unscharf dahinter, der runde
    // Button steht auf „Analysieren“ (wie „Rezept mit KI bearbeiten“)
    name: 'getraenk-wein-analyse',
    run: async (page, shot) => {
      await openMenuItem(page, 'Events');
      await page.getByRole('button', { name: 'Getränke verwalten', exact: true }).first().click();
      await page.getByText('Riesling vom Testweingut', { exact: true }).first().click();
      await page.getByRole('button', { name: 'Wein per Weblink bestimmen' }).click();
      await page.getByLabel('Weblink').last().fill('https://www.weinhandel.example/testweingut-riesling-trocken');
      await pause(page);
      await shot();
    },
  },
  {
    // Nach der Analyse: übernommene Angaben im Formular und der Hinweis darauf. Die Cloud Function läuft im
    // Emulator nicht; ihre Antwort kommt aus page.route (Protokoll der Callables: {result}).
    name: 'getraenk-wein-analyse-ergebnis',
    fullPage: true,
    run: async (page, shot) => {
      const cors = {
        'Access-Control-Allow-Origin': '*',
        'Access-Control-Allow-Headers': '*',
        'Access-Control-Allow-Methods': 'POST, OPTIONS',
      };
      await page.route('**/analysiereWeinUrl', (route) => (route.request().method() === 'OPTIONS'
        ? route.fulfill({ status: 204, headers: cors })
        : route.fulfill({
          status: 200,
          headers: cors,
          contentType: 'application/json',
          body: JSON.stringify({ result: {
            erkannt: true, name: 'Testweingut Riesling trocken', art: 'weisswein', herkunftsland: 'DE',
            rebsorten: ['Riesling'], geschmacksprofil: ['trocken', 'leicht', 'frisch', 'mineralisch'],
            geschaetzt: false, seiteGelesen: true, url: 'https://www.weinhandel.example/testweingut-riesling-trocken',
          } }),
        })));
      await openMenuItem(page, 'Events');
      await page.getByRole('button', { name: 'Getränke verwalten', exact: true }).first().click();
      await page.getByText('Riesling vom Testweingut', { exact: true }).first().click();
      await page.getByRole('button', { name: 'Wein per Weblink bestimmen' }).click();
      await page.getByLabel('Weblink').last().fill('https://www.weinhandel.example/testweingut-riesling-trocken');
      // Der runde Button kommt im DOM vor der Pille; auf Desktop steht „Analysieren“ zusätzlich in der Pille
      await page.getByRole('button', { name: 'Analysieren' }).first().click();
      await page.locator('.drink-analyse-hinweis').waitFor();
      await pause(page);
      await shot();
    },
  },
  // „… entfernt · Rückgängig“ (UndoLeisten) in Ansichten mit runden Knöpfen am unteren Rand: zwei Einträge
  // kurz hintereinander entfernt, am Handy per Linksswipe. Vorher war das Rezeptformular offen: Seine
  // Stildatei bleibt geladen und färbte die Leiste früher hell, mit weißer Schrift darauf.
  {
    name: 'menue-rueckgaengig',
    run: async (page, shot) => {
      await openRecipe(page, 'Linsensuppe mit Kreuzkümmel');
      await page.locator('[title="Rezept bearbeiten"]:visible, .edit-fab-button:visible').first().click();
      await page.locator('form.recipe-form').waitFor();
      await openMenuItem(page, 'Festtafel');
      await page.getByText('Sonntagsessen', { exact: true }).first().click();
      await pause(page, 1000);
      await page.locator('[title="Menü bearbeiten"]:visible, .edit-fab-button:visible').first().click();
      await page.locator('.menu-form-container').first().waitFor();
      await entferne(page, page.locator('.selected-recipe-item').first(), '.recipe-name');
      await shot();
    },
  },
  {
    name: 'rezept-rueckgaengig',
    variants: ['handy-hell', 'handy-dunkel'],
    run: async (page, shot) => {
      await openRecipe(page, 'Linsensuppe mit Kreuzkümmel');
      await page.locator('.edit-fab-button').click();
      await page.getByPlaceholder('Zutat 1', { exact: true }).waitFor();
      for (let i = 0; i < 2; i += 1) await entferne(page, page.locator('.form-list-item').nth(1), 'input', 60); // rechts sitzt der Ziehgriff
      await shot();
    },
  },
  // Die drei Verwaltungsseiten öffnen auf Desktop Knöpfe über der Liste, auf dem Handy schwebende
  // Knöpfe; beide tragen denselben Namen
  ...[['event-getraenke', 'Getränke verwalten'], ['event-gaeste', 'Gäste verwalten'], ['event-wichteln', 'Wichteln']].map(([name, label]) => ({
    name,
    run: async (page, shot) => {
      await openMenuItem(page, 'Events');
      await page.getByRole('button', { name: label, exact: true }).first().click();
      await pause(page, 1000);
      await shot();
    },
  })),
  // Eine Wichtel-Runde vor und nach dem Auslosen: Knöpfe je Zeile (Umbenennen, Ausschlüsse, Mail, Link teilen)
  ...[['wichteln-runde', false], ['wichteln-runde-ausgelost', true]].map(([name, ausgelost]) => ({
    name,
    fullPage: true,
    run: async (page, shot) => {
      const uid = await accountUid();
      await setDoc(`guests/${uid}/profiles/gast-ole`, { vorname: 'Ole', nachname: 'Ohnesorg', email: 'ole@example.com', createdAt: SEED_NOW });
      await mitWichtelRunde(page, { ausgelost });
      try {
        await openMenuItem(page, 'Events');
        await page.getByRole('button', { name: 'Wichteln', exact: true }).first().click();
        await page.getByText('Weihnachten bei Beispiels', { exact: true }).first().click();
        await page.locator('.wichtel-teilnehmer').first().waitFor();
        await pause(page, 1000);
        await shot();
      } finally {
        await deleteDoc(`guests/${uid}/profiles/gast-ole`);
      }
    },
  })),
  // Dialoge mit Schließen-Kreuz (Tech-Check A8), die kein anderer Bildschirm zeigt
  { name: 'kochschule', run: async (page, shot) => { await openMenuItem(page, 'Kochschule'); await page.locator('.faq-modal').waitFor(); await shot(); } },
  {
    // Englisch (Mehrsprachigkeit PR 6w): erster Eintrag übersetzt und aufgeklappt, der zweite ohne Übersetzung im Original
    name: 'kochschule-englisch',
    run: async (page, shot) => {
      await openMenuItem(page, 'Kochbuch');
      await page.getByRole('button', { name: /^Sprache wählen/ }).click();
      await page.getByRole('button', { name: 'English', exact: true }).click();
      await openMenuItem(page, 'Cooking school');
      await page.locator('.faq-modal').getByRole('button', { name: /How do I add a recipe/ }).click();
      await pause(page, 300);
      await shot();
    },
  },
  {
    name: 'startseite-alltagsklassiker-auswahl',
    run: async (page, shot) => {
      await patchAccount({ defaultEverydayClassicsListId: undefined });
      try {
        await page.reload({ waitUntil: 'load' });
        await page.getByRole('button', { name: 'Alltagsklassiker zuordnen' }).click();
        await page.locator('.startseite-alltagsklassiker-picker').waitFor();
        await pause(page, 500);
        await shot();
      } finally {
        await patchAccount({ defaultEverydayClassicsListId: 'familie' });
      }
    },
  },
  {
    name: 'rezept-index',
    run: async (page, shot) => {
      await openRecipe(page, 'Linsensuppe mit Kreuzkümmel');
      await page.locator('.metadata-index-button:visible').first().click();
      await page.locator('.index-dialog').waitFor();
      await pause(page, 500);
      await shot();
    },
  },
  { name: 'chefkoch', fullPage: true, run: async (page, shot) => { await openMenuItem(page, 'Chefkoch & mehr'); await shot(); } },
  {
    // Zeitleiste „Mein Kochbuch“ (Variante A): Das Menü ist für die Aufnahme in 30 Tagen geplant (über der Linie
    // „Heute“), die Shakshuka am selben Tag angelegt wie die Spaghetti (zwei Rezepte an einem Tag). Danach zurückgesetzt.
    name: 'chefkoch-zeitleiste',
    fullPage: true,
    run: async (page, shot) => {
      const geplant = new Date();
      geplant.setDate(geplant.getDate() + 30);
      const menuDate = `${geplant.getFullYear()}-${String(geplant.getMonth() + 1).padStart(2, '0')}-${String(geplant.getDate()).padStart(2, '0')}`;
      const tageVorSeed = (tage, stunden = 0) => new Date(SEED_NOW.getTime() - tage * 86400000 + stunden * 3600000).toISOString();
      await patchDoc('menus/menu-sonntag', { menuDate });
      await patchDoc('recipes/rezept-shakshuka', { createdAt: tageVorSeed(1, -6) });
      try {
        await page.reload({ waitUntil: 'load' });
        await page.locator('.hamburger-btn').waitFor({ timeout: 30000 });
        await openMenuItem(page, 'Chefkoch & mehr');
        await page.getByRole('button', { name: 'Mein Kochbuch', exact: true }).first().click();
        await page.locator('.recipe-timeline-container').first().waitFor();
        await pause(page, 1500);
        await shot();
      } finally {
        await patchDoc('menus/menu-sonntag', { menuDate: undefined });
        await patchDoc('recipes/rezept-shakshuka', { createdAt: tageVorSeed(2) });
      }
    },
  },
  // Unterseiten von „Chefkoch & mehr“ (Variante A): über die Kachel geöffnet, ganze Seite
  ...[
    ['chefkoch-kuechenstars', 'Meine Küchenstars'],
    ['chefkoch-mise-en-place', 'Meine Mise en Place'],
    ['chefkoch-weinbegleitung', 'Weinbegleitung'],
    ['chefkoch-kuechenbetrieb', 'Küchenbetrieb'],
    ['chefkoch-eventplanung', 'Eventplanung'],
  ].map(([name, kachel]) => ({
    name,
    fullPage: true,
    run: async (page, shot) => {
      await openMenuItem(page, 'Chefkoch & mehr');
      await page.getByRole('button', { name: kachel, exact: true }).first().click();
      await pause(page, 1200);
      await shot();
    },
  })),
  {
    name: 'chefkoch-liste',
    fullPage: true,
    run: async (page, shot) => {
      await openMenuItem(page, 'Chefkoch & mehr');
      await page.getByRole('button', { name: 'Meine Mise en Place', exact: true }).first().click();
      await pause(page, 1000);
      await page.getByRole('button', { name: 'Familienrezepte', exact: true }).first().click();
      await pause(page, 1200);
      await shot();
    },
  },
  { name: 'einstellungen', run: async (page, shot) => { await openMenuItem(page, 'Einstellungen'); await shot(); } },
  // Weitere Reiter der Einstellungen (Admin), je als ganze Seite
  ...[
    ['einstellungen-kochatelier', 'Kochatelier'],
    ['einstellungen-entdeckt', 'Für dich entdeckt'],
    ['einstellungen-benutzer', 'Benutzerverwaltung'],
    ['einstellungen-icons', 'Bilder & Icons'],
    ['einstellungen-saison', 'Saisonmatrix'],
    ['einstellungen-naehrwerte', 'Nährwerte'],
    ['einstellungen-getraenke', 'Getränkegewichtung'],
  ].map(([name, label]) => ({
    name,
    fullPage: true,
    run: async (page, shot) => {
      await openMenuItem(page, 'Einstellungen');
      await page.locator('.tab-button', { hasText: label }).first().click();
      await pause(page, 1000);
      await shot();
    },
  })),
  // Für dich entdeckt: Editor eines Themas mit Rezepte-Regel (Gruppen Inhalt und Rezeptmerkmale offen, weil dort
  // Kriterien gesetzt sind; „Zeit und Personen" zugeklappt)
  {
    name: 'einstellungen-entdeckt-editor',
    fullPage: true,
    run: async (page, shot) => {
      await openMenuItem(page, 'Einstellungen');
      await page.locator('.tab-button', { hasText: 'Für dich entdeckt' }).first().click();
      await pause(page, 1000);
      await page.locator('.dtt-row-content', { hasText: 'Grillabend (Testdaten)' }).first().click();
      await page.locator('.dtt-editor').waitFor();
      await page.mouse.move(0, 0);
      await pause(page, 500);
      await shot();
    },
  },
  // Tabellen der Verwaltung mit einer Zeile in Bearbeitung: Abbrechen und Speichern in der Zeile (Schritt 7)
  ...[
    ['einstellungen-saison-bearbeiten', 'Saisonmatrix', '.season-matrix-actions'],
    ['einstellungen-getraenke-bearbeiten', 'Getränkegewichtung', '.drink-weights-actions'],
  ].map(([name, label, actions]) => ({
    name,
    fullPage: true,
    run: async (page, shot) => {
      await openMenuItem(page, 'Einstellungen');
      await page.locator('.tab-button', { hasText: label }).first().click();
      await pause(page, 1000);
      await page.locator(actions).first().getByRole('button', { name: 'Bearbeiten', exact: true }).click();
      // Maus weg, sonst zeigt der Knopf, der jetzt unter ihr liegt, seinen Hover-Zustand
      await page.mouse.move(0, 0);
      await pause(page, 500);
      await shot();
    },
  })),
  // App-Aufrufe (Küchenbetrieb, Admin), je Reiter als ganze Seite (Button-System Schritt 4c)
  ...[
    ['appaufrufe', null],
    ['appaufrufe-rezepte', 'Rezeptaufrufe'],
    ['appaufrufe-ohne-link', 'Rezepte ohne Link'],
    ['appaufrufe-naehrwerte', 'Nährwertberechnungen'],
    ['appaufrufe-zutaten-ids', 'Fehlende Zutaten-IDs'],
    ['appaufrufe-kulinarik', 'Kulinariktypen'],
    ['appaufrufe-einheiten', 'Standardeinheiten/-adjektive'],
  ].map(([name, label]) => ({
    name,
    fullPage: true,
    run: async (page, shot) => {
      await openMenuItem(page, 'Appaufrufe');
      if (label) await page.locator('.app-calls-tab', { hasText: label }).first().click();
      await pause(page, 1000);
      await shot();
    },
  })),
  // Reiter Nutzung (Abendplaner Paket 5): Tageszähler der letzten 40 Tage bis gestern, gerechnet von
  // der echten Uhr, weil die Tabelle bis „gestern“ zeigt. Vor drei Tagen fehlt der Nachtlauf (Spalte
  // „fehlt“, Woche „6 von 7“). Die Zahlen sind ausgedacht und nur plausibel, nicht aus seed.js.
  ...[
    ['appaufrufe-nutzung', null],
    ['appaufrufe-nutzung-tage', 'Tage'],
  ].map(([name, ansicht]) => ({
    name,
    fullPage: true,
    run: async (page, shot) => {
      const tage = mitNutzungTagen();
      await tage.anlegen();
      try {
        await openMenuItem(page, 'Appaufrufe');
        await page.locator('.app-calls-tab', { hasText: 'Nutzung' }).first().click();
        await page.locator('.nutzung-tabelle').waitFor();
        if (ansicht) await page.getByRole('radio', { name: ansicht }).click();
        await pause(page, 600);
        await shot();
      } finally {
        await tage.entfernen();
      }
    },
  })),
  {
    // Drucklayout ohne gespeicherte Formate: ein Standardformat, keine Regel, Hinweis „noch keine
    // Druckformate gespeichert“. Das Feld wird vorher entfernt, weil die App es beim ersten Start mit
    // dem Standardformat anlegt (getSettings) und die Bildschirme darunter es überschreiben.
    name: 'einstellungen-druck',
    fullPage: true,
    run: async (page, shot) => {
      await patchDoc('settings/app', { printFormats: undefined });
      await openMenuItem(page, 'Einstellungen');
      await page.locator('.tab-button', { hasText: 'Drucklayout' }).first().click();
      await page.getByRole('button', { name: 'Standard bearbeiten' }).waitFor();
      await pause(page, 800);
      await shot();
    },
  },
  {
    // Drucklayout mit drei gespeicherten Formaten: Übersicht mit Regel in Klartext je Karte, der Leiste
    // „So wählt die App beim Drucken“ und der Probe mit einem Rezept.
    name: 'einstellungen-druck-formate',
    fullPage: true,
    run: async (page, shot) => {
      await patchDoc('settings/app', { printFormats: DRUCKFORMATE });
      try {
        await openMenuItem(page, 'Einstellungen');
        await page.locator('.tab-button', { hasText: 'Drucklayout' }).first().click();
        await page.getByRole('button', { name: 'Klassisch quer bearbeiten' }).waitFor();
        await page.locator('#pf-check-recipe').selectOption({ index: 1 });
        await pause(page, 800);
        await shot();
      } finally {
        await patchDoc('settings/app', { printFormats: undefined });
      }
    },
  },
  {
    // Ein Druckformat im Vollfenster: Leiste mit Name, Regel und Speichern, darunter der Vorlagen-Editor
    // mit Menüband, Blatt auf dem Tisch und Seitenleiste, der Titel angeklickt (Reiter „Schrift“ formatiert
    // ihn). Das Fenster liegt fest über der Seite, deshalb ohne fullPage.
    name: 'einstellungen-druck-editor',
    run: async (page, shot) => {
      await patchDoc('settings/app', { printFormats: DRUCKFORMATE });
      try {
        await openMenuItem(page, 'Einstellungen');
        await page.locator('.tab-button', { hasText: 'Drucklayout' }).first().click();
        await page.getByRole('button', { name: 'Klassisch quer bearbeiten' }).click();
        await page.locator('[data-testid="print-format-screen"]').waitFor();
        await pause(page, 1000);
        await page.locator('.tfe-desk [data-flow-el="title"]').first().click();
        await pause(page, 500);
        await shot();
      } finally {
        await patchDoc('settings/app', { printFormats: undefined });
      }
    },
  },
  {
    // Benutzertabelle nach rechts gescrollt: Die Spalte „Aktionen“ liegt sonst außerhalb des Bildes
    name: 'einstellungen-benutzer-aktionen',
    run: async (page, shot) => {
      await openMenuItem(page, 'Einstellungen');
      await page.locator('.tab-button', { hasText: 'Benutzerverwaltung' }).first().click();
      await pause(page, 1000);
      const tabelle = page.locator('.users-table-container').first();
      await tabelle.scrollIntoViewIfNeeded();
      await tabelle.evaluate((el) => { el.scrollLeft = el.scrollWidth; });
      await pause(page, 300);
      await shot();
    },
  },
  {
    // Dialog der Benutzerverwaltung auf dem gemeinsamen Hintergrund .modal-overlay (ModalOverlay.css)
    name: 'benutzer-bearbeiten-dialog',
    run: async (page, shot) => {
      await openMenuItem(page, 'Einstellungen');
      await page.locator('.tab-button', { hasText: 'Benutzerverwaltung' }).first().click();
      await pause(page, 1000);
      await page.locator('[title="Name bearbeiten"]').first().click();
      await page.getByRole('heading', { name: 'Benutzer bearbeiten' }).waitFor();
      await pause(page);
      await shot();
    },
  },
  {
    // Rückfrage vor dem Löschen eines Kontos: was verschwindet und was bleibt (functions/accountCleanup.js)
    name: 'benutzer-loeschen-dialog',
    run: async (page, shot) => {
      await setDoc('users/konto-zum-loeschen', {
        vorname: 'Testgast', nachname: 'Beispiel', email: 'testgast@example.com', role: 'read', createdAt: SEED_NOW.toISOString(),
      });
      try {
        await openMenuItem(page, 'Einstellungen');
        await page.locator('.tab-button', { hasText: 'Benutzerverwaltung' }).first().click();
        await page.locator('tr', { hasText: 'Testgast' }).locator('[title="Benutzer löschen"]').click();
        await page.getByRole('alertdialog').waitFor();
        await pause(page);
        await shot();
      } finally {
        await deleteDoc('users/konto-zum-loeschen');
      }
    },
  },
  {
    name: 'einstellungen-listen',
    run: async (page, shot) => {
      await openMenuItem(page, 'Einstellungen');
      await page.locator('.tab-button', { hasText: 'Listen' }).first().click();
      await pause(page);
      await shot();
    },
  },
  // Dieselben Zeilen auf dem Handy nach dem Linksswipe (LoeschZeile, Tech-Check D4): je Reiter die gewischten offen.
  // Kulinarik-Gruppen fehlen in den Testdaten; eine entsteht hier im Formular, gespeichert wird nicht
  ...[
    ['einstellungen-listen-gewischt', 'Listen', ['.list-items .loesch-zeile:has(.drag-handle) >> nth=-1', '.cuisine-group-item .loesch-zeile >> nth=0']],
    ['einstellungen-kochschule-gewischt', 'Kochschule', ['.faq-list .loesch-zeile >> nth=0']],
  ].map(([name, reiter, zeilen]) => ({
    name,
    variants: ['handy-hell', 'handy-dunkel'],
    run: async (page, shot) => {
      await openMenuItem(page, 'Einstellungen');
      await page.locator('.tab-button', { hasText: reiter }).first().click();
      await pause(page);
      if (reiter === 'Listen') {
        const feld = page.getByPlaceholder(/^Neue Gruppe hinzufügen/);
        await feld.fill('Alpenküche');
        await feld.press('Enter');
      }
      for (const zeile of zeilen) await wischeNachLinks(page, page.locator(zeile));
      await pause(page, 400);
      await shot();
    },
  })),
];

/** Entfernt eine Listenzeile: am Rechner mit dem Knopf am rechten Rand, am Handy per Linksswipe auf `flaeche` */
async function entferne(page, zeile, flaeche, abRechts) {
  if (page.viewportSize().width > 768) {
    await zeile.hover();
    await zeile.locator('.delete-row-button').click();
  } else {
    await wischeNachLinks(page, zeile.locator(flaeche), abRechts);
    await zeile.locator('.swipe-delete-action').click();
  }
  await pause(page, 500);
}

/** Linksswipe auf einer Listenzeile (useSwipeToDelete) ab `abRechts` px vor ihrem rechten Rand, der Finger bleibt danach nicht liegen */
async function wischeNachLinks(page, zeile, abRechts = 12) {
  await zeile.evaluate((el) => el.scrollIntoView({ block: 'center' }));
  await pause(page, 300);
  const box = await zeile.boundingBox();
  const x = box.x + box.width - abRechts;
  const y = box.y + box.height / 2;
  const cdp = await page.context().newCDPSession(page);
  const touch = (type, punkte) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: punkte });
  await touch('touchStart', [{ x, y }]);
  for (let i = 1; i <= 8; i += 1) await touch('touchMove', [{ x: x - i * 11, y }]);
  await touch('touchEnd', []);
}






async function login(page) {
  await page.goto(URL, { waitUntil: 'load' });
  await page.locator('input[type="password"]').waitFor({ timeout: 30000 });
  await page.locator('input[type="email"]').fill(ACCOUNT.email);
  await page.locator('input[type="password"]').fill(ACCOUNT.password);
  await page.locator('input[type="password"]').press('Enter');
  await page.locator('.hamburger-btn').waitFor({ timeout: 30000 });
  await pause(page, 1500);
}

function startVite() {
  const env = {
    ...process.env,
    REACT_APP_FIREBASE_API_KEY: 'demo-key',
    REACT_APP_FIREBASE_PROJECT_ID: process.env.SCREENSHOT_PROJECT || 'demo-recipebook',
    REACT_APP_FIREBASE_AUTH_DOMAIN: '127.0.0.1',
    REACT_APP_FIREBASE_STORAGE_BUCKET: 'demo-recipebook.appspot.com',
    REACT_APP_FIREBASE_APP_ID: 'demo-app',
    REACT_APP_USE_EMULATORS: 'true',
  };
  // Eigene Prozessgruppe: npx startet Vite als Kindprozess, beendet wird die ganze Gruppe (stopVite)
  const vite = spawn('npx', ['vite', '--port', String(PORT), '--strictPort', '--host', '127.0.0.1'], { cwd: ROOT, env, stdio: 'ignore', detached: true });
  return vite;
}

function stopVite(vite) {
  try {
    process.kill(-vite.pid, 'SIGTERM');
  } catch (e) {
    vite.kill();
  }
}

/** Läuft auf dem Port schon ein Server, zeigten die Bilder dessen Stand statt des Arbeitsstands. */
async function assertPortFree() {
  try {
    await fetch(URL);
  } catch (e) {
    return;
  }
  throw new Error(`Port ${PORT} ist belegt (läuft noch ein Dev-Server?). Erst beenden, sonst zeigen die Bilder dessen Stand.`);
}

async function waitForServer() {
  for (let i = 0; i < 60; i += 1) {
    try {
      const res = await fetch(URL);
      if (res.ok) return;
    } catch (e) {
      // noch nicht oben
    }
    await new Promise((r) => setTimeout(r, 1000));
  }
  throw new Error(`Dev-Server unter ${URL} antwortet nicht`);
}

function writeIndex(outDir, results) {
  const rows = SCREENS.map((s) => `<tr><th>${s.name}</th>${VARIANTS.map((v) => {
    const file = `${v.name}/${s.name}.png`;
    return fs.existsSync(path.join(outDir, file))
      ? `<td><a href="${file}"><img src="${file}" loading="lazy" alt="${s.name}, ${v.name}"></a></td>`
      : passtZu(s, v) ? '<td class="fehlt">fehlt</td>' : '<td></td>';
  }).join('')}</tr>`).join('\n');
  const failures = results.filter((r) => r.error).map((r) => `<li>${r.variant} / ${r.screen}: ${r.error.replace(/</g, '&lt;')}</li>`)
    .concat(results.filter((r) => r.overflow).map((r) => `<li>${r.variant} / ${r.screen}: seitlich scrollbar, ${r.overflow} px zu breit</li>`)).join('');
  fs.writeFileSync(path.join(outDir, 'index.html'), `<!doctype html><meta charset="utf-8"><title>Screenshots</title>
<style>body{font:14px system-ui;margin:16px;background:#f5f5f5}table{border-collapse:collapse}th,td{padding:6px;vertical-align:top;border:1px solid #ddd;background:#fff}
td img{max-width:260px;max-height:420px;display:block}.fehlt{color:#a33a26}</style>
<h1>Screenshots</h1><p>${new Date().toLocaleString('de-DE')}</p>${failures ? `<ul>${failures}</ul>` : ''}
<table><tr><th></th>${VARIANTS.map((v) => `<th>${v.name}</th>`).join('')}</tr>${rows}</table>`);
}

async function main() {
  const args = process.argv.slice(2);
  const option = (name) => { const i = args.indexOf(name); return i >= 0 ? args[i + 1] : null; };
  const valueIdx = new Set(['--only', '--variants', '--css'].map((n) => args.indexOf(n)).filter((i) => i >= 0).map((i) => i + 1));
  const only = option('--only') ? new Set(option('--only').split(',')) : null;
  const variants = option('--variants') ? new Set(option('--variants').split(',')) : null;
  const css = option('--css') ? fs.readFileSync(path.resolve(option('--css')), 'utf8') : null;
  const positional = args.filter((a, i) => !a.startsWith('--') && !valueIdx.has(i));
  const outDir = path.resolve(positional[0] || path.join(ROOT, 'screenshots-out'));
  await assertPortFree();
  const vite = startVite();
  const results = [];
  try {
    await waitForServer();
    const browser = await chromium.launch();
    for (const variant of VARIANTS.filter((v) => !variants || variants.has(v.name))) {
      fs.mkdirSync(path.join(outDir, variant.name), { recursive: true });
      for (const screen of SCREENS.filter((s) => (!only || only.has(s.name)) && passtZu(s, variant))) {
        const context = await browser.newContext(variant.context);
        // Dunkelmodus wie in der App gewählt (devicePreferences.js, darkModePreference)
        await context.addInitScript((dark) => localStorage.setItem('darkModePreference', dark ? 'true' : 'false'), variant.dark);
        if (css) {
          await context.addInitScript((text) => {
            const add = () => { const style = document.createElement('style'); style.dataset.entwurf = ''; style.textContent = text; document.head.appendChild(style); };
            if (document.head) add(); else document.addEventListener('DOMContentLoaded', add);
          }, css);
        }
        const page = await context.newPage();
        const file = path.join(outDir, variant.name, `${screen.name}.png`);
        try {
          if (screen.loggedOut) await page.goto(URL, { waitUntil: 'load' }).then(() => page.locator('input[type="password"]').waitFor());
          else await login(page);
          let overflow = 0;
          await screen.run(page, async () => {
            await pause(page);
            // Seitlich scrollbar? Dann ist etwas breiter als der Bildschirm (z. B. eine Knopfreihe).
            // Gemessen an der Fensterbreite der Variante: In der Handy-Emulation zoomt Chromium eine
            // zu breite Seite heraus, dann wächst innerWidth mit und der Vergleich damit sähe nichts
            // (so blieben am 21.11.2026 sechs Einstellungs-Reiter mit bis zu 996 statt 390 px unbemerkt).
            const width = page.viewportSize().width;
            overflow = await page.evaluate((w) => document.documentElement.scrollWidth - Math.min(window.innerWidth, w), width);
            await page.screenshot({ path: file, fullPage: Boolean(screen.fullPage) });
          });
          results.push({ variant: variant.name, screen: screen.name, overflow: overflow > 1 ? overflow : 0 });
        } catch (err) {
          results.push({ variant: variant.name, screen: screen.name, error: err.message.split('\n')[0] });
        }
        await context.close();
      }
    }
    await browser.close();
  } finally {
    stopVite(vite);
  }
  writeIndex(outDir, results);
  const failed = results.filter((r) => r.error);
  console.log(`${results.length - failed.length} von ${results.length} Bildern erstellt: ${outDir}`);
  failed.forEach((r) => console.log(`  fehlt: ${r.variant} / ${r.screen}: ${r.error}`));
  results.filter((r) => r.overflow).forEach((r) => console.log(`  seitlich scrollbar: ${r.variant} / ${r.screen} (${r.overflow} px zu breit)`));
}

if (require.main === module) {
  main().catch((err) => {
    console.error(err);
    process.exit(1);
  });
}

// Anmeldung, Dev-Server und der Ablauf der Linsensuppe auch für die Videos (scripts/videos/)
module.exports = { SCREENS, VARIANTS, main, login, startVite, stopVite, assertPortFree, waitForServer, ablaufprofilLinsensuppe };
