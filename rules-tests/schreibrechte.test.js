/**
 * Wer Rezepte und Menüs ändern und löschen darf (Tech-Check S37): nur Autor und Admins, wie die
 * App es anbietet (canDirectlyEditRecipe, canDeleteRecipe, canEditMenu, canDeleteMenu). Andere
 * Mitglieder ab Rolle edit schreiben an fremden Dokumenten nur, was die App dort bewusst schreibt
 * (Entscheidung des Eigentümers, 21.12.2026):
 * - Rezepte: Nährwerte samt Schlagwort „Low Carb“, einen neuen Freigabelink, als
 *   Listenmitglied das Umhängen in die Zielliste der bisherigen Liste (Tagesmenü), als
 *   Listenbesitzer auch in die öffentliche (Tech-Check S40); Zutaten nicht
 *   (die Zuordnung der ingredientIDs speichern Moderatoren über die Cloud Function
 *   ordneZutatenIdsZu, Tech-Check S43).
 * - Menüs: einen neuen Freigabelink, Portionen nicht mehr (Tech-Check P43); der Eigentümer eines
 *   verknüpften Events dazu Gänge und Gäste der Beschreibung.
 * Beim Anlegen trägt ein Dokument die eigene uid als authorId (Admins ausgenommen).
 */
const test = require('node:test');
const firebase = require('firebase/compat/app');
const { setupEnv, seedUsers, seed, as, assertFails, assertSucceeds } = require('./helpers');

const jetzt = () => firebase.firestore.FieldValue.serverTimestamp();
const loeschen = () => firebase.firestore.FieldValue.delete();

let env;
test.before(async () => { env = await setupEnv(); });
test.after(async () => { await env.cleanup(); });
test.beforeEach(async () => {
  await seedUsers(env);
  await seed(env, async (db) => {
    // Ein zweiter Editor und ein Moderator, die nicht Autor sind.
    await db.doc('users/editor2').set({ role: 'edit', vorname: 'editor2' });
    await db.doc('users/moderator').set({ role: 'moderator', vorname: 'moderator' });

    await db.doc('groups/liste').set({ type: 'private', ownerId: 'editor', memberIds: ['editor', 'editor2'] });
    await db.doc('groups/eigene').set({ type: 'private', ownerId: 'editor2', memberIds: ['editor2'] });
    await db.doc('groups/fremde').set({ type: 'private', ownerId: 'other', memberIds: ['other'] });
    await db.doc('groups/pub').set({ type: 'public', name: 'Öffentlich', ownerId: null, memberIds: [] });

    await db.doc('recipes/r1').set({
      title: 'Risotto', authorId: 'editor', groupId: 'liste', kulinarik: ['Italienisch'],
      ingredients: [{ type: 'ingredient', text: '200 g Reis' }], naehrwerte: { kalorien: 500 },
    });
    await db.doc('recipes/geteilt').set({ title: 'Suppe', authorId: 'editor', groupId: 'pub', shareId: 'abc' });
    await db.doc('recipes/alt').set({ title: 'Ohne Autor', groupId: 'pub', kulinarik: 'Deutsch' });

    await db.doc('menus/m1').set({ name: 'Sommerfest', authorId: 'editor', privat: false, sections: [] });
    // Ein Admin hat ein Menü an das Event von editor2 gehängt.
    await db.doc('menus/amEvent').set({
      name: 'Grillabend', authorId: 'admin', privat: false, eventId: 'e1', eventOwnerId: 'editor2', sections: [],
    });
  });
});

test('recipes (S37): der Autor ändert und löscht sein Rezept, den Autor wechselt nur ein Admin', async () => {
  const autor = as.user(env, 'editor');
  await assertSucceeds(autor.doc('recipes/r1').update({ title: 'Pilzrisotto', ingredients: [], updatedAt: jetzt() }));
  await assertFails(autor.doc('recipes/r1').update({ authorId: 'editor2' }));
  await assertSucceeds(autor.doc('recipes/r1').delete());

  const admin = as.user(env, 'admin');
  await assertSucceeds(admin.doc('recipes/geteilt').update({ authorId: 'editor2', title: 'Neu' }));
  await assertSucceeds(admin.doc('recipes/alt').update({ title: 'Mit Titel' }));
  await assertSucceeds(admin.doc('recipes/alt').delete());
});

test('recipes (S37): fremde Rezepte lassen sich nicht überschreiben oder löschen', async () => {
  for (const uid of ['editor2', 'moderator']) {
    const db = as.user(env, uid);
    await assertFails(db.doc('recipes/r1').update({ title: 'Übernommen' }));
    await assertFails(db.doc('recipes/r1').update({ authorId: uid }));
    await assertFails(db.doc('recipes/r1').set({ title: 'Ersetzt', authorId: 'editor' }));
    await assertFails(db.doc('recipes/r1').delete());
    await assertFails(db.doc('recipes/r1').update({ naehrwerte: { kalorien: 1 }, title: 'Mit' }));
    // Rezept ohne authorId: nur Admins
    await assertFails(db.doc('recipes/alt').update({ title: 'Meins' }));
    await assertFails(db.doc('recipes/alt').delete());
  }
  // Rolle read schreibt gar nicht, auch nicht die erlaubten Felder
  await assertFails(as.user(env, 'reader').doc('recipes/r1').update({ naehrwerte: { kalorien: 1 } }));
});

test('recipes: Zeilen der Mise en Place (miseZeilen) ändern nur Autor und Admin', async () => {
  const eine = { 'miseZeilen.butter': { text: 'weiche Butter' } };
  await assertSucceeds(as.user(env, 'editor').doc('recipes/r1').update(eine));
  await assertSucceeds(as.user(env, 'admin').doc('recipes/r1').update({ 'miseZeilen.butter': loeschen() }));
  for (const uid of ['editor2', 'moderator', 'reader']) await assertFails(as.user(env, uid).doc('recipes/r1').update(eine));
});

test('recipes (S43): Zutaten fremder Rezepte schreibt kein Mitglied direkt, auch kein Moderator', async () => {
  // Die Zuordnung der ingredientIDs läuft für Moderatoren über die Cloud Function ordneZutatenIdsZu.
  const mitId = [{ type: 'ingredient', text: '200 g Reis', ingredientID: 'reis' }];
  for (const uid of ['editor2', 'moderator']) {
    const db = as.user(env, uid);
    await assertFails(db.doc('recipes/r1').update({ ingredients: mitId, updatedAt: jetzt() }));
    await assertFails(db.doc('recipes/r1').update({ zutaten: mitId }));
    await assertFails(db.doc('recipes/alt').update({ ingredients: mitId }));
  }
  // Autor und Admin weiter direkt
  await assertSucceeds(as.user(env, 'editor').doc('recipes/r1').update({ ingredients: mitId, updatedAt: jetzt() }));
  await assertSucceeds(as.user(env, 'admin').doc('recipes/r1').update({ zutaten: mitId }));
});

test('recipes (S37): Nährwerte und das Schlagwort „Low Carb“ dürfen alle ab Rolle edit speichern', async () => {
  const db = as.user(env, 'editor2');
  await assertSucceeds(db.doc('recipes/r1').update({ naehrwerte: { kalorien: 500, calcPending: true }, updatedAt: jetzt() }));
  await assertSucceeds(db.doc('recipes/r1').update({ naehrwerte: { kalorien: 300 }, kulinarik: ['Italienisch', 'Low Carb'], updatedAt: jetzt() }));
  await assertSucceeds(db.doc('recipes/r1').update({ naehrwerte: { kalorien: 900 }, kulinarik: ['Italienisch'], updatedAt: jetzt() }));
  // Schreibweisen von früher entfernt die App auch (isLowCarbTag vergleicht ohne Groß/Klein)
  await seed(env, (s) => s.doc('recipes/r1').update({ kulinarik: ['Italienisch', 'low carb ', 'Low Carb'] }));
  await assertSucceeds(db.doc('recipes/r1').update({ naehrwerte: { kalorien: 900 }, kulinarik: ['Italienisch'] }));
  // Alter Einzelwert als Text
  await assertSucceeds(db.doc('recipes/alt').update({ naehrwerte: { kalorien: 200 }, kulinarik: ['Deutsch', 'Low Carb'] }));

  // Andere Schlagwörter nicht
  await assertFails(db.doc('recipes/r1').update({ kulinarik: ['Italienisch', 'Vegan'] }));
  await assertFails(db.doc('recipes/r1').update({ kulinarik: [] }));
  await assertFails(db.doc('recipes/r1').update({ kulinarik: ['Asiatisch', 'Low Carb'] }));
  await assertFails(db.doc('recipes/r1').update({ kulinarik: loeschen() }));
});

test('recipes (P61): Küchentypen und Kategorien benennt an fremden Rezepten nur der Server um', async () => {
  const mod = as.user(env, 'moderator');
  // Mit dem Recht appCalls ging die Kulinarik bis Dezember 2026 direkt
  await seed(env, (s) => s.doc('rolePermissions/moderator').set({ appCalls: true, editLists: true }));
  await assertFails(mod.doc('recipes/r1').update({ kulinarik: ['Italienische Küche'] }));
  await assertFails(mod.doc('recipes/r1').update({ speisekategorie: ['Hauptspeisen'] }));
});

test('recipes (S37): einen Freigabelink legt jeder ab Rolle edit an, ändern und beenden nur der Autor', async () => {
  const db = as.user(env, 'editor2');
  await assertSucceeds(db.doc('recipes/r1').update({ shareId: 'neu-1', updatedAt: jetzt() }));
  await assertFails(db.doc('recipes/geteilt').update({ shareId: 'gekapert' }));
  await assertFails(db.doc('recipes/geteilt').update({ shareId: loeschen() }));
  await assertSucceeds(as.user(env, 'editor').doc('recipes/geteilt').update({ shareId: loeschen() }));
});

test('recipes (S40): aus einer privaten Liste veröffentlichen nur Autor, Listenbesitzer und Admins', async () => {
  // „Aus Liste entfernen“: in die öffentliche Liste, dabei veröffentlicht
  const veroeffentlichen = { groupId: 'pub', publishedToPublic: true, publishedAt: jetzt(), updatedAt: jetzt() };
  const zurueck = () => seed(env, (s) => s.doc('recipes/r1').update({ groupId: 'liste', publishedToPublic: false }));
  await seed(env, (s) => s.doc('groups/liste').update({ ownerId: 'moderator', memberIds: ['moderator', 'editor', 'editor2'] }));

  await assertFails(as.user(env, 'editor2').doc('recipes/r1').update(veroeffentlichen)); // nur Mitglied
  await assertFails(as.user(env, 'editor2').doc('recipes/r1').update({ groupId: 'pub', updatedAt: jetzt() }));
  await assertSucceeds(as.user(env, 'moderator').doc('recipes/r1').update(veroeffentlichen)); // Besitzer der Liste
  await zurueck();
  await assertSucceeds(as.user(env, 'editor').doc('recipes/r1').update(veroeffentlichen)); // Autor
  await zurueck();
  await assertSucceeds(as.user(env, 'admin').doc('recipes/r1').update(veroeffentlichen));
  // War es schon veröffentlicht, wechselt es nur die Liste
  await seed(env, (s) => s.doc('recipes/r1').update({ groupId: 'liste', publishedToPublic: true }));
  await assertFails(as.user(env, 'editor2').doc('recipes/r1').update({ groupId: 'pub', updatedAt: jetzt() }));
  await assertSucceeds(as.user(env, 'moderator').doc('recipes/r1').update({ groupId: 'pub', updatedAt: jetzt() }));
});

test('recipes (S37, S40): Listenmitglieder hängen fremde Rezepte nur in die Zielliste der bisherigen Liste', async () => {
  const mitglied = as.user(env, 'editor2');
  // Kein Umweg über eine eigene Liste, um von dort als deren Besitzer zu veröffentlichen
  await assertFails(mitglied.doc('recipes/r1').update({ groupId: 'eigene' }));
  // Tagesmenü: Zielliste der interaktiven Liste, hier zugleich eine eigene
  await seed(env, (s) => s.doc('groups/liste').update({ targetListId: 'eigene' }));
  await assertSucceeds(mitglied.doc('recipes/r1').update({ groupId: 'eigene' }));
  await seed(env, (s) => s.doc('recipes/r1').update({ groupId: 'liste' }));

  await assertFails(mitglied.doc('recipes/r1').update({ groupId: 'fremde' }));
  await assertFails(mitglied.doc('recipes/r1').update({ groupId: loeschen() }));
  // Eine gelöschte Zielliste: Das Rezept wäre danach nirgends mehr zu sehen
  await seed(env, (s) => s.doc('groups/liste').update({ targetListId: 'gibtsnicht' }));
  await assertFails(mitglied.doc('recipes/r1').update({ groupId: 'gibtsnicht' }));
  await seed(env, (s) => s.doc('groups/liste').update({ targetListId: 'eigene' }));
  // Veröffentlichen nur zusammen mit dem Wechsel in die öffentliche Liste
  await assertFails(mitglied.doc('recipes/r1').update({ publishedToPublic: true, publishedAt: jetzt() }));
  await assertFails(mitglied.doc('recipes/r1').update({ groupId: 'eigene', publishedToPublic: true }));
  // Wer nicht in der bisherigen Liste ist, hängt nichts um
  await assertFails(as.user(env, 'moderator').doc('recipes/r1').update({ groupId: 'eigene' }));
  await assertFails(as.user(env, 'moderator').doc('recipes/r1').update({
    groupId: 'pub', publishedToPublic: true, publishedAt: jetzt(),
  }));
});

test('recipes (S37): ein neues Rezept trägt die eigene uid als Autor, Admins ausgenommen', async () => {
  const editor = as.user(env, 'editor');
  await assertSucceeds(editor.collection('recipes').add({ title: 'Neu', authorId: 'editor', groupId: 'pub' }));
  await assertFails(editor.collection('recipes').add({ title: 'Untergeschoben', authorId: 'editor2', groupId: 'pub' }));
  await assertFails(editor.collection('recipes').add({ title: 'Ohne Autor', groupId: 'pub' }));
  await assertSucceeds(as.user(env, 'admin').collection('recipes').add({ title: 'Für editor', authorId: 'editor' }));
  await assertFails(as.user(env, 'reader').collection('recipes').add({ title: 'Leser', authorId: 'reader' }));
});

test('menus (S37): der Autor ändert und löscht sein Menü, den Autor wechselt nur ein Admin', async () => {
  const autor = as.user(env, 'editor');
  await assertSucceeds(autor.doc('menus/m1').update({ name: 'Herbstfest', privat: true, updatedAt: jetzt() }));
  await assertFails(autor.doc('menus/m1').update({ authorId: 'editor2' }));
  await assertSucceeds(autor.doc('menus/m1').delete());

  const admin = as.user(env, 'admin');
  await assertSucceeds(admin.doc('menus/amEvent').update({ authorId: 'editor2' }));
  await assertSucceeds(admin.doc('menus/amEvent').delete());
});

test('menus (S37, P43): fremde Menüs: nur ein neuer Freigabelink, Portionen speichern nur Autor und Admins', async () => {
  for (const uid of ['editor2', 'moderator']) {
    const db = as.user(env, uid);
    await assertFails(db.doc('menus/m1').update({ name: 'Übernommen' }));
    await assertFails(db.doc('menus/m1').update({ sections: [{ name: 'Vorspeise', recipeIds: [] }] }));
    await assertFails(db.doc('menus/m1').update({ authorId: uid }));
    await assertFails(db.doc('menus/m1').update({ privat: true }));
    await assertFails(db.doc('menus/m1').delete());
    await assertFails(db.doc('menus/m1').update({ 'portionCounts.r1': 6, updatedAt: jetzt() }));
    // Auch der Eigentümer des verknüpften Events nicht (editor2)
    await assertFails(db.doc('menus/amEvent').update({ 'portionCounts.r1': 6, updatedAt: jetzt() }));
  }
  for (const uid of ['editor', 'admin']) {
    await assertSucceeds(as.user(env, uid).doc('menus/m1').update({ 'portionCounts.r1': 6, updatedAt: jetzt() }));
  }
  const db = as.user(env, 'editor2');
  await assertSucceeds(db.doc('menus/m1').update({ shareId: 'menue-1', updatedAt: jetzt() }));
  await assertFails(db.doc('menus/m1').update({ shareId: 'gekapert' }));
  await assertFails(db.doc('menus/m1').update({ shareId: loeschen() }));
  await assertFails(as.user(env, 'reader').doc('menus/m1').update({ 'portionCounts.r1': 2 }));
});

test('menus (S37): der Eigentümer eines verknüpften Events gleicht Gänge und Gäste ab', async () => {
  const eventBesitzer = as.user(env, 'editor2');
  await assertSucceeds(eventBesitzer.doc('menus/amEvent').update({ sections: [{ name: 'Grill', recipeIds: ['r1'] }], updatedAt: jetzt() }));
  await assertSucceeds(eventBesitzer.doc('menus/amEvent').update({ descriptionGuestIds: ['g1', 'g2'], updatedAt: jetzt() }));
  await assertFails(eventBesitzer.doc('menus/amEvent').update({ name: 'Meins' }));
  await assertFails(eventBesitzer.doc('menus/amEvent').update({ eventOwnerId: 'moderator' }));
  await assertFails(eventBesitzer.doc('menus/amEvent').delete());
  await assertFails(as.user(env, 'moderator').doc('menus/amEvent').update({ sections: [] }));
});

test('menus: die Uhrzeiten der Gänge schreiben nur Autor und Admins, und nur als Liste', async () => {
  const gangZeiten = [{ sektionName: 'Vorspeise', beginn: 1170 }];
  const autor = as.user(env, 'editor');
  await assertSucceeds(autor.doc('menus/m1').update({ gangZeiten }));
  await assertSucceeds(autor.doc('menus/m1').update({ name: 'Herbstfest' }));
  await assertSucceeds(autor.doc('menus/m1').update({ gangZeiten: loeschen() }));
  await assertSucceeds(as.user(env, 'admin').doc('menus/m1').update({ gangZeiten }));

  await assertFails(autor.doc('menus/m1').update({ gangZeiten: '19:30' }));
  await assertFails(autor.doc('menus/m1').update({ gangZeiten: Array.from({ length: 51 }, () => gangZeiten[0]) }));
  await assertFails(autor.collection('menus').add({ name: 'Neu', authorId: 'editor', gangZeiten: 'x' }));

  // Fremde Mitglieder nicht, auch nicht der Eigentümer des verknüpften Events
  const spaeter = [{ sektionName: 'Vorspeise', beginn: 1200 }];
  await assertFails(as.user(env, 'editor2').doc('menus/m1').update({ gangZeiten: spaeter }));
  await assertFails(as.user(env, 'moderator').doc('menus/m1').update({ gangZeiten: spaeter }));
  await assertFails(as.user(env, 'editor2').doc('menus/amEvent').update({ gangZeiten: spaeter }));
  await assertFails(as.user(env, 'reader').doc('menus/m1').update({ gangZeiten: spaeter }));
});

test('menus: den Ablauf schreiben nur Autor und Admins, und nur in seiner Form', async () => {
  const ablauf = { version: 1, berechnetAm: 1798300000000, rechenTage: { '2026-12-22': 1 }, zeilen: [{ art: 'abschnitt', von: 1000 }] };
  const autor = as.user(env, 'editor');
  await assertSucceeds(autor.doc('menus/m1').update({ ablauf }));
  await assertSucceeds(autor.doc('menus/m1').update({ name: 'Herbstfest' }));
  await assertSucceeds(as.user(env, 'admin').doc('menus/m1').update({ ablauf: { ...ablauf, berechnetAm: 1798300060000 } }));

  await assertFails(autor.doc('menus/m1').update({ ablauf: 'x' }));
  await assertFails(autor.doc('menus/m1').update({ ablauf: { ...ablauf, zeilen: 'x' } }));
  await assertFails(autor.doc('menus/m1').update({ ablauf: { ...ablauf, zeilen: Array.from({ length: 1001 }, () => ablauf.zeilen[0]) } }));
  await assertFails(autor.doc('menus/m1').update({ ablauf: { ...ablauf, berechnetAm: 'gestern' } }));
  await assertFails(autor.doc('menus/m1').update({ ablauf: { ...ablauf, rechenTage: Object.fromEntries(Array.from({ length: 21 }, (_, i) => [`t${i}`, 1])) } }));
  await assertFails(autor.collection('menus').add({ name: 'Neu', authorId: 'editor', ablauf: [] }));

  // Was jemand im Kalender oder für die Tage davor selbst einträgt; `vortag` schreibt nur noch eine ältere App
  const eigenes = {
    fest: [{ gang: 'g1', gericht: 'r1', abschnitt: 'a1', von: 1000 }],
    dauern: [{ gang: 'g1', gericht: 'r1', abschnitt: 'a1', minuten: 25 }],
    ereignisse: [{ id: 'x1', name: 'Tisch decken', minuten: 20, personen: 1, von: null, bis: 1080, unterbrechbar: true }],
    geloest: [{ kurz: { de: 'Schneiden' }, von: 900 }],
    wer: { 'g1|r1|a1': { person: 1, wunsch: 1 } },
    vorbereitung: { tage: 2, amTag: ['r1'] },
    vortag: ['r1'],
  };
  await assertSucceeds(autor.doc('menus/m1').update({ ablauf: { ...ablauf, ...eigenes } }));
  await assertSucceeds(autor.doc('menus/m1').update({ name: 'Heiligabend' }));
  const zuViele = (anzahl, eintrag) => Array.from({ length: anzahl }, () => eintrag);
  for (const falsch of [
    { fest: 'x' }, { ereignisse: { x1: 1 } }, { geloest: 3 }, { wer: [] }, { fest: null },
    { ereignisse: zuViele(101, eigenes.ereignisse[0]) }, { fest: zuViele(501, eigenes.fest[0]) }, { vortag: 'r1' }, { vortag: zuViele(201, 'r1') },
    { dauern: 'x' }, { dauern: { a1: 5 } }, { dauern: null }, { dauern: zuViele(501, eigenes.dauern[0]) },
    { vorbereitung: 'x' }, { vorbereitung: null }, { vorbereitung: ['r1'] }, { vorbereitung: { tage: '2', amTag: [] } },
    { vorbereitung: { tage: 1, amTag: 'r1' } }, { vorbereitung: { tage: 1, amTag: zuViele(201, 'r1') } },
  ]) {
    await assertFails(autor.doc('menus/m1').update({ ablauf: { ...ablauf, ...eigenes, ...falsch } }));
  }

  // Fremde Mitglieder nicht, auch nicht der Eigentümer des verknüpften Events
  const spaeter = { ...ablauf, berechnetAm: 1798300120000 };
  await assertFails(as.user(env, 'editor2').doc('menus/m1').update({ ablauf: spaeter }));
  await assertFails(as.user(env, 'moderator').doc('menus/m1').update({ ablauf: spaeter }));
  await assertFails(as.user(env, 'editor2').doc('menus/amEvent').update({ ablauf: spaeter }));
  await assertFails(as.user(env, 'reader').doc('menus/m1').update({ ablauf: spaeter }));

  // Den Freigabelink legen Fremde auch an einem Menü mit Ablauf an
  await assertSucceeds(as.user(env, 'editor2').doc('menus/m1').update({ shareId: 'menue-1' }));
});

test('menus: Schritte im Ablauf haken nur Autor und Admins ab', async () => {
  const autor = as.user(env, 'editor');
  const haken = { am: 1798300000000, fuer: '2026-12-24' };
  const schritt = new firebase.firestore.FieldPath('ablaufHaken', 'r1|a1|arbeit|Kartoffeln (2 kg) schälen');
  await assertSucceeds(autor.doc('menus/m1').update(schritt, haken));
  await assertSucceeds(as.user(env, 'admin').doc('menus/m1').update(new firebase.firestore.FieldPath('ablaufHaken', 'e|tisch'), haken));
  await assertSucceeds(autor.doc('menus/m1').update({ name: 'Heiligabend' }));

  await assertFails(autor.doc('menus/m1').update({ ablaufHaken: 'x' }));
  await assertFails(autor.doc('menus/m1').update({ ablaufHaken: [haken] }));
  await assertFails(autor.doc('menus/m1').update({ ablaufHaken: Object.fromEntries(Array.from({ length: 1001 }, (_, i) => [`k${i}`, haken])) }));
  await assertFails(autor.collection('menus').add({ name: 'Neu', authorId: 'editor', ablaufHaken: 'x' }));

  // Fremde Mitglieder nicht, auch nicht der Eigentümer des verknüpften Events
  await assertFails(as.user(env, 'editor2').doc('menus/m1').update(schritt, { ...haken, am: 1 }));
  await assertFails(as.user(env, 'moderator').doc('menus/m1').update(schritt, { ...haken, am: 1 }));
  await assertFails(as.user(env, 'editor2').doc('menus/amEvent').update(schritt, haken));
  await assertFails(as.user(env, 'reader').doc('menus/m1').update(schritt, { ...haken, am: 1 }));

  // Wegnehmen geht auch, und Fremde legen weiter den Freigabelink an
  await assertSucceeds(as.user(env, 'editor2').doc('menus/m1').update({ shareId: 'menue-1' }));
  await assertSucceeds(autor.doc('menus/m1').update(schritt, loeschen()));
});

test('menus (S37): ein neues Menü trägt die eigene uid als Autor, Admins ausgenommen', async () => {
  const editor = as.user(env, 'editor');
  await assertSucceeds(editor.collection('menus').add({ name: 'Neu', authorId: 'editor', privat: true }));
  await assertFails(editor.collection('menus').add({ name: 'Untergeschoben', authorId: 'editor2', privat: true }));
  await assertFails(editor.collection('menus').add({ name: 'Ohne Autor', privat: true }));
  await assertSucceeds(as.user(env, 'admin').collection('menus').add({ name: 'Für editor', authorId: 'editor', privat: false }));
});

test('menus (S36): der Autor hängt sein Menü nur an ein eigenes Event, ein Admin an jedes', async () => {
  const autor = as.user(env, 'editor');
  const menue = (event) => ({ name: 'Neu', authorId: 'editor', privat: true, ...event });
  await assertSucceeds(autor.collection('menus').add(menue({ eventId: 'e2', eventOwnerId: 'editor' })));
  await assertSucceeds(autor.collection('menus').add(menue({ eventId: null, eventOwnerId: null })));
  await assertFails(autor.collection('menus').add(menue({ eventId: 'e1', eventOwnerId: 'editor2' })));

  await assertSucceeds(autor.doc('menus/m1').update({ eventId: 'e2', eventOwnerId: 'editor' }));
  await assertFails(autor.doc('menus/m1').update({ eventId: 'e1', eventOwnerId: 'editor2' }));
  await assertSucceeds(autor.doc('menus/m1').update({ eventId: null, eventOwnerId: null }));

  // Vom Admin an ein fremdes Event gehängt: speichern und lösen geht, umhängen nicht
  await assertSucceeds(as.user(env, 'admin').doc('menus/m1').update({ eventId: 'e1', eventOwnerId: 'editor2' }));
  await assertSucceeds(autor.doc('menus/m1').update({ name: 'Grillfest', eventId: 'e1', eventOwnerId: 'editor2' }));
  await assertFails(autor.doc('menus/m1').update({ eventId: 'e3' }));
  await assertSucceeds(autor.doc('menus/m1').update({ eventId: null, eventOwnerId: null }));
});

test('recipes (S39): authorName schreibt kein Client, weder beim Anlegen noch beim Ändern, auch kein Admin', async () => {
  const autor = as.user(env, 'editor');
  const admin = as.user(env, 'admin');
  await assertFails(autor.doc('recipes/neu').set({ title: 'Neu', authorId: 'editor', authorName: 'Ed Itor' }));
  await assertFails(admin.doc('recipes/neu2').set({ title: 'Neu', authorId: 'admin', authorName: '' }));
  await assertFails(autor.doc('recipes/r1').update({ authorName: 'Ed Itor' }));
  await assertFails(admin.doc('recipes/alt').update({ authorName: 'Jemand' }));
  // Ohne das Feld geht beides wie bisher.
  await assertSucceeds(autor.doc('recipes/neu3').set({ title: 'Neu', authorId: 'editor' }));
  await assertSucceeds(autor.doc('recipes/r1').update({ title: 'Pilzrisotto', updatedAt: jetzt() }));
});

test('recipes (S39): ein Altbestand mit authorName lässt sich nur noch ändern, wenn das Feld dabei wegfällt', async () => {
  await seed(env, (db) => db.doc('recipes/mitName').set({ title: 'Alt', authorId: 'editor', authorName: 'Ed Itor' }));
  const autor = as.user(env, 'editor');
  await assertFails(autor.doc('recipes/mitName').update({ title: 'Neu' }));
  await assertSucceeds(autor.doc('recipes/mitName').update({ title: 'Neu', authorName: loeschen() }));
});
