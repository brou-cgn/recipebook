/**
 * Die beiden Standardlisten eines neuen Kontos: die Inspirationssammlung (interaktiv, dorthin gehen Importe von Webseiten) und als ihre
 * Zielliste die Alltagsklassiker. createUserProfile legt sie mit dem Profil an und trägt sie dort ein, wie es der Knopf
 * „Inspirationssammlung anlegen“ für ältere Konten tut (legeInspirationAn in src/app/useListenAktionen.js).
 *
 * Neue Mitglieder haben die Rolle „Lesen“ und dürfen selbst keine Listen anlegen (firestore.rules). Deshalb macht das der Server.
 */

/** Wie in src/utils/settingsDefaults.js, geprüft durch settingsDefaults.test.js */
const VORGABEN = {
  inspirationListName: 'Inspirationen',
  inspirationListDescription: '',
  inspirationTargetListName: 'Für jeden Tag',
  inspirationTargetListDescription: '',
};

/**
 * Namen und Beschreibungen aus Einstellungen › Kochatelier. Daran soll keine Registrierung scheitern: Fehlt etwas, gilt die Vorgabe.
 * @param {Object} db
 * @return {Promise<Object>} die Felder aus VORGABEN
 */
async function ladeNamen(db) {
  let gepflegt = {};
  try {
    gepflegt = (await db.collection('settings').doc('app').get()).data() || {};
  } catch (err) {
    console.error('standardlisten: settings/app nicht lesbar, es gelten die Vorgaben:', err);
  }
  return Object.fromEntries(Object.entries(VORGABEN).map(([feld, vorgabe]) => {
    const wert = typeof gepflegt[feld] === 'string' ? gepflegt[feld].trim() : '';
    return [feld, wert || vorgabe];
  }));
}

/**
 * Bereitet die Listen vor, geschrieben werden sie vom Aufrufer zusammen mit dem Profil.
 * @param {Object} db
 * @param {{FieldValue: Object}} firestore - aus firebase-admin/firestore
 * @param {string} uid - das neue Konto
 * @return {Promise<{profilfelder: Object, listen: Array<{ref: Object, daten: Object}>}>}
 */
async function bereiteStandardlistenVor(db, {FieldValue}, uid) {
  const namen = await ladeNamen(db);
  const klassiker = db.collection('groups').doc();
  const inspiration = db.collection('groups').doc();
  // Aufbau wie addGroup in src/utils/groupFirestore.js
  const eigene = {
    type: 'private',
    ownerId: uid,
    memberIds: [uid],
    memberRoles: {},
    createdAt: FieldValue.serverTimestamp(),
    updatedAt: FieldValue.serverTimestamp(),
  };
  return {
    profilfelder: {defaultWebImportListId: inspiration.id, defaultEverydayClassicsListId: klassiker.id},
    listen: [
      {
        ref: klassiker,
        daten: {
          ...eigene,
          name: namen.inspirationTargetListName,
          description: namen.inspirationTargetListDescription,
          listKind: 'classic',
        },
      },
      {
        ref: inspiration,
        daten: {
          ...eigene,
          name: namen.inspirationListName,
          description: namen.inspirationListDescription,
          listKind: 'interactive',
          targetListId: klassiker.id,
        },
      },
    ],
  };
}

module.exports = {VORGABEN, bereiteStandardlistenVor};
