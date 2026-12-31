/**
 * Macht aus den Testdaten der Sichtprüfung (scripts/screenshots/seed.js) vorzeigbare Demo-Daten für die Videos
 * (docs/setup/videos.md): Fotos statt Platzhalter, die echten Icons und Logos der App, ein Name, der nicht nach Test
 * klingt, und der Stand, den die Regeln für alle Videos verlangen (.claude/skills/onboarding-videos/regeln.md, hier
 * mit ihrer Nummer genannt). Die Fotos erzeugt Gemini einmal, danach liegen sie in videos-out/cache/.
 * Schreibt nur in die Emulatoren.
 */
const fs = require('fs');
const path = require('path');
const { patchDoc, setDoc, accountUid } = require('../screenshots/seed');
const { ablaufprofilLinsensuppe } = require('../screenshots/capture');
const { foto } = require('./gemini');

// R1: Die Videos zeigen die App, wie ein Mitglied der Rolle Edit sie sieht, nie als Admin
const ROLLE = 'edit';
// Schalter der Rolle, wo das echte Projekt vom Standard der App abweicht (ROLE_PERMISSIONS_DEFAULT in
// src/utils/userManagement.js). Der Stand dort ist von hier aus nicht lesbar. Angenommen ist: Ein ist, was die FAQ
// der App (public/FAQ.md) ohne Einschränkung beschreibt, aus bleibt, was sie „wenn für dich freigeschaltet“ nennt
// oder gar nicht erwähnt (regeln.md des Skills onboarding-videos, R1).
const SCHALTER = {
  startseite: true, // „Die Küche – deine Startseite“; daran hängt die untere Leiste
  sortCarousel: true, // „Über das Sortier-Karussell legst du die Reihenfolge fest“
  webimport: true, // „Website importieren“
  fotoscan: true, // „Rezept scannen“
  versionDictation: true, // Eigene Version: „tippen oder diktieren“
};

// Das Kochbuch hat mehrere Autoren, wie im echten Betrieb. Eigenes Rezept des Kontos ist nur die Linsensuppe, und
// ihr Ablauf ist schon berechnet: Sonst zeigte die Rezeptansicht dem Autor „Ablauf prüfen“ (AblaufPruefen.js), was
// Mitglieder im echten Betrieb nicht sehen, weil der Server jeden Ablauf gleich nach dem Speichern schätzt (R1).
const EIGENES_REZEPT = 'rezept-linsensuppe';
const MITGLIEDER = {
  'demo-marc': { vorname: 'Marc', rezepte: ['rezept-aglio-olio', 'rezept-shakshuka', 'rezept-thai-curry'] },
  'demo-sophie': { vorname: 'Sophie', rezepte: ['rezept-spargel', 'rezept-apfelkuchen'] },
};

// R2: Rezepte und Menü sind schon geteilt. Der Teilen-Knopf ist dann das Share-Symbol (Icon-Schlüssel copyLink)
// statt des Textknopfs „↑ Teilen“. Das Symbol selbst kommt wie alle Icons aus dem echten Projekt (ICONS).
const MENUES = ['menu-sonntag'];

// Die echten Icons und Logos der App statt ihrer Ersatzbilder (AGENTS.md): scripts/ladeIcons.js legt den Bestand des
// echten Projekts nach icons-out/, run.sh ruft es vor jeder Aufnahme auf. Die App liest als Mitglied nur das Paket in
// Anzeigegröße (settings/icons, src/utils/buttonIconsFirestore.js) und das Logo (settings/images).
const ICONS = path.join(__dirname, '..', '..', 'icons-out', 'bestand.json');

function echteIcons() {
  if (!fs.existsSync(ICONS)) {
    throw new Error('icons-out/bestand.json fehlt. Ohne die echten Icons wird nicht aufgenommen (AGENTS.md): erst node scripts/ladeIcons.js, das macht scripts/videos/run.sh.');
  }
  const { settingsIcons, settingsImages } = JSON.parse(fs.readFileSync(ICONS, 'utf8'));
  const zahl = Object.keys(settingsIcons?.icons || {}).length;
  if (!zahl) throw new Error('icons-out/bestand.json enthält kein Icon-Paket (settings/icons). Ohne die echten Icons wird nicht aufgenommen (AGENTS.md).');
  return { settingsIcons, settingsImages: settingsImages || {}, zahl };
}

const STIL = 'Appetitliches, realistisches Food-Foto wie aus einem modernen Kochbuch, weiches Tageslicht von der Seite, leicht schräg von oben fotografiert, natürliche Farben, geringe Schärfentiefe. Kein Text, keine Schrift, keine Hände, keine Menschen.';
// Oben braucht ein Foto dunklen Grund: Dort liegen in der Rezeptansicht das Kochmodus-Symbol und das Kreuz, beide weiß
// und ohne Fläche dahinter (RecipeDetail.css). Auf einem hellen Fenster war das Symbol kaum zu sehen (31.12.2026).
const FOTOS = {
  'rezept-linsensuppe': ['linsensuppe', 'Appetitliches Food-Foto: rote Linsensuppe mit Kreuzkümmel in einer hellen Keramikschale, ein Klecks Joghurt, etwas Koriander und eine Zitronenspalte daneben, dunkler Holztisch, dunkler, ruhiger Hintergrund bis zum oberen Bildrand, kein Fenster, weiches Licht von der Seite, leicht schräg von oben fotografiert, natürliche Farben. Kein Text, keine Schrift, keine Hände, keine Menschen.'],
  'rezept-aglio-olio': ['aglio-olio', `Spaghetti aglio e olio mit Knoblauch, roter Chili und Petersilie auf einem tiefen weißen Teller, dunkler Steintisch, eine Gabel daneben. ${STIL}`],
  'rezept-shakshuka': ['shakshuka', `Shakshuka in einer gusseisernen Pfanne: Tomatensauce mit Paprika, vier pochierte Eier, zerbröselter Feta und frische Kräuter, daneben Fladenbrot, heller Tisch. ${STIL}`],
  'rezept-spargel': ['spargel', `Gebratener grüner Spargel mit geschmolzener Zitronenbutter und Zitronenabrieb auf einer ovalen hellen Platte, Leinentuch, heller Holztisch. ${STIL}`],
  'rezept-thai-curry': ['thai-curry', `Grünes Thai-Curry mit Zucchini, roter Paprika, Brokkoli und Thai-Basilikum in einer Schale, daneben eine kleine Schale Jasminreis, dunkler Holztisch. ${STIL}`],
  'rezept-apfelkuchen': ['apfelkuchen', `Apfelkuchen vom Blech mit Apfelspalten und Zimt, in Stücke geschnitten, ein Stück auf einem kleinen Teller davor, Backpapier, rustikaler Tisch. ${STIL}`],
};

async function main() {
  const { settingsIcons, settingsImages, zahl } = echteIcons();
  await setDoc('settings/icons', settingsIcons);
  await setDoc('settings/images', settingsImages);

  const dateien = await Promise.all(Object.entries(FOTOS).map(async ([id, [name, text]]) => [id, await foto(name, text)]));
  for (const [id, datei] of dateien) {
    const url = `data:image/jpeg;base64,${fs.readFileSync(datei).toString('base64')}`;
    await patchDoc(`recipes/${id}`, { image: url, shareId: `demo-${id}` });
  }
  for (const id of MENUES) await patchDoc(`menus/${id}`, { shareId: `demo-${id}` });

  for (const [id, { vorname, rezepte }] of Object.entries(MITGLIEDER)) {
    await setDoc(`users/${id}`, { vorname, nachname: 'Beispiel', email: `${vorname.toLowerCase()}@example.com`, role: 'edit', createdAt: '2026-01-10T10:00:00.000Z' });
    await setDoc(`publicProfiles/${id}`, { vorname, nachname: 'Beispiel', versteckt: false, recipe_count: rezepte.length });
    for (const rezept of rezepte) await patchDoc(`recipes/${rezept}`, { authorId: id });
  }
  await setDoc(`ablaufprofile/${EIGENES_REZEPT}`, ablaufprofilLinsensuppe());

  const uid = await accountUid();
  await patchDoc(`users/${uid}`, { vorname: 'Anna', nachname: 'Beispiel', role: ROLLE });
  await patchDoc(`publicProfiles/${uid}`, { vorname: 'Anna', nachname: 'Beispiel', recipe_count: 1 });
  if (Object.keys(SCHALTER).length) await setDoc(`rolePermissions/${ROLLE}`, SCHALTER);
  console.log(`Demo-Daten gesetzt: ${dateien.length} Fotos, ${zahl} echte Icons, Konto in der Rolle ${ROLLE}, Rezepte und Menü geteilt`);
}

if (require.main === module) main().catch((e) => { console.error(e); process.exit(1); });
