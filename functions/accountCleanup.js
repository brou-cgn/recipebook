/**
 * Aufräumen beim Löschen eines Kontos: Der Löschzweig von syncPublicProfile (handlers/admin.js) ruft `raeumeKontoAuf`, sobald
 * users/{uid} weg ist. Entscheidungen des Eigentümers vom 25.10.2026 (Tech-Check S23), 28.12.2026 (S49) und 29.12.2026 (S50):
 *
 * Weg ist alles Private: der Login samt E-Mail-Adresse, Gästeliste, Events, Wichtelrunden, private Menüs, nicht öffentliche Rezepte
 * (Entwürfe, unbestätigte Importe, Rezepte nur in privaten Listen), eigene Listen ohne andere Mitglieder, Kochtagebuch, Vorrat,
 * Merklisten, Kochsitzung, Follow-Verbindungen und alles, was sonst unter users/{uid} liegt.
 *
 * Es bleibt, was andere mitbenutzen: öffentliche Rezepte und Menüs, Bewertungen, eigene Getränke und Listen mit anderen Mitgliedern.
 * Bewertungen und die Aufruf-Protokolle für Admins verlieren den Namen, die App zeigt dort „Anonym“.
 *
 * Mit einem Rezept gehen seine Bewertungen und alle cookDates darauf (auch von anderen). Seine Fotos löscht der Trigger
 * raeumeRezeptFotosAuf, sofern keine Version eines anderen Mitglieds sie noch zeigt. Verweise anderer auf Gelöschtes (Menüs,
 * Favoriten, abgeleitete Versionen) bleiben stehen, wie beim Löschen in der App.
 *
 * Alles aus firebase-admin reicht der Aufrufer herein, damit die Logik ohne Emulator testbar ist. Eine neue Sammlung, die an einem
 * Konto hängt, gehört hierher; accountCleanup.test.js vergleicht mit firestore.rules.
 */

const {CALL_LOGS} = require('./callLogConsolidation');
const {cleanupFollowData} = require('./followCleanup');
const {loescheRundenVon} = require('./wichteln');

const BATCH_SIZE = 400;

// Ein Dokument je Konto, die ID ist die uid
const JE_KONTO = ['publicProfiles', 'profilfotos', 'vorrat', 'cookingSessions'];
// Dokumente, die das Konto in einem Feld tragen
const MIT_FELD = {
  cookDates: 'userId',
  importFotos: 'userId',
  recipeSwipeFlags: 'userID',
  cookingTimerAlarms: 'uid',
};
// Namen in den Aufruf-Protokollen, dort steht er an jedem Eintrag
const NAMEN = ['userVorname', 'userNachname'];
// Unterseiten von users/{uid}, die bleiben: Mit den eigenen Getränken rechnen alle Mitglieder
const BLEIBENDE_UNTERSEITEN = ['customDrinks'];
// Rollen, die eine Liste verwalten dürfen (isEditOrAdmin in firestore.rules)
const VERWALTENDE_ROLLEN = ['edit', 'moderator', 'admin'];

const isUid = (value) => typeof value === 'string' && value.length > 0 && value.length <= 128 &&
  !value.includes('/');

/** Schreibt in Paketen: `schreibe` bekommt je Verweis den Batch und den Verweis. */
const inPaketen = async (db, refs, schreibe) => {
  for (let i = 0; i < refs.length; i += BATCH_SIZE) {
    const batch = db.batch();
    refs.slice(i, i + BATCH_SIZE).forEach((ref) => schreibe(batch, ref));
    await batch.commit();
  }
};

const loescheRefs = (db, refs) => inPaketen(db, refs, (batch, ref) => batch.delete(ref));

/** Löscht alle Dokumente einer Sammlung mit `feld == wert`. Lädt nur die Verweise, nicht den Inhalt. */
const loescheWo = async (db, sammlung, feld, wert) => {
  const treffer = await db.collection(sammlung).where(feld, '==', wert).select().get();
  await loescheRefs(db, treffer.docs.map((doc) => doc.ref));
};

/** Nimmt `felder` aus allen Dokumenten der Abfrage, der Rest bleibt stehen. */
const entferneFelder = async ({FieldValue}, db, abfrage, felder) => {
  const treffer = await abfrage.select().get();
  const leer = felder.flatMap((feld) => [feld, FieldValue.delete()]);
  await inPaketen(db, treffer.docs.map((doc) => doc.ref), (batch, ref) => batch.update(ref, ...leer));
};

/** Je Aufruf-Protokoll drei Schritte: Einzelaufrufe, Monate und Jahre je Anwender, Tage mit allen Anwendern im Feld `users`. */
const namenImProtokoll = (firestore, db, uid) => Object.fromEntries(CALL_LOGS.flatMap(({source, target, days}) => {
  const {FieldPath} = firestore;
  const jeAnwender = (sammlung) => entferneFelder(firestore, db, db.collection(sammlung).where('userId', '==', uid), NAMEN);
  return [
    [source, () => jeAnwender(source)],
    [target, () => jeAnwender(target)],
    [days, () => entferneFelder(firestore, db, db.collection(days).where(new FieldPath('users', uid, 'userId'), '==', uid),
        NAMEN.map((name) => new FieldPath('users', uid, name)))],
  ];
}));

/** Danach kann sich die Person mit derselben Adresse neu registrieren. */
const loescheLogin = async (auth, uid) => {
  try {
    await auth.deleteUser(uid);
  } catch (err) {
    if (err?.code !== 'auth/user-not-found') throw err;
  }
};

/** Alles unter users/{uid} außer BLEIBENDE_UNTERSEITEN; eine neue Unterseite geht von selbst mit. */
const loescheUnterseiten = async (db, uid) => {
  for (const sammlung of await db.doc(`users/${uid}`).listCollections()) {
    if (!BLEIBENDE_UNTERSEITEN.includes(sammlung.id)) await db.recursiveDelete(sammlung);
  }
};

/** Ohne das Feld `privat` gilt ein Menü als privat, wie in firestore.rules. */
const loeschePrivateMenues = async (db, uid) => {
  const menues = await db.collection('menus').where('authorId', '==', uid).select('privat').get();
  await loescheRefs(db, menues.docs.filter((doc) => doc.data().privat !== false).map((doc) => doc.ref));
};

/** Mitglieder außer `uid`, deren Konto es noch gibt; wer Listen verwalten darf, steht vorn. */
const uebrigeMitglieder = async (db, liste, uid) => {
  const uebrige = [];
  for (const id of new Set(liste.memberIds || [])) {
    if (id === uid || !isUid(id)) continue;
    const konto = await db.doc(`users/${id}`).get();
    if (konto.exists) uebrige.push({id, verwaltet: VERWALTENDE_ROLLEN.includes(konto.data().role)});
  }
  return [...uebrige.filter((m) => m.verwaltet), ...uebrige.filter((m) => !m.verwaltet)].map((m) => m.id);
};

/**
 * Eigene private Listen ohne andere Mitglieder verschwinden, samt offenen Einladungen (E-Mail-Adressen). Die übrigen gehen an ein
 * anderes Mitglied über: Sonst könnte sie nur noch ein Admin verwalten, und beim gemeinsamen Wischen zählte das gelöschte Konto als
 * Besitzer weiter mit. Aus Listen anderer wird das Konto ausgetragen.
 */
const raeumeListenAuf = async ({FieldPath, FieldValue}, db, uid) => {
  const listen = db.collection('groups');
  const eigene = await listen.where('ownerId', '==', uid).get();
  const mitgliedIn = await listen.where('memberIds', 'array-contains', uid).get();
  for (const doc of new Map([...eigene.docs, ...mitgliedIn.docs].map((d) => [d.id, d])).values()) {
    const liste = doc.data();
    let neuerBesitz = [];
    if (liste.type === 'private' && liste.ownerId === uid) {
      const [nachfolge] = await uebrigeMitglieder(db, liste, uid);
      if (!nachfolge) {
        await loescheWo(db, 'groupInvitations', 'groupId', doc.id);
        await doc.ref.delete();
        continue;
      }
      neuerBesitz = ['ownerId', nachfolge];
    }
    await doc.ref.update(
        'memberIds', FieldValue.arrayRemove(uid),
        new FieldPath('memberRoles', uid), FieldValue.delete(),
        'updatedAt', FieldValue.serverTimestamp(),
        ...neuerBesitz,
    );
  }
};

/**
 * Ob ein Rezept für alle Mitglieder sichtbar ist (Regeln wie isVisibleToUser in fuerDichEntdecktRotation.js).
 * Ein unbestätigter Import (isTemp) ist es nie, ihn sieht in der App nur, wer ihn gestartet hat.
 */
const isPublicRecipe = (recipe, groupsById) => {
  if (recipe.isPrivate || recipe.isTemp) return false;
  if (!recipe.groupId || recipe.publishedToPublic || recipe.groupType === 'public') return true;
  return groupsById.get(recipe.groupId)?.type === 'public';
};

/**
 * Löscht die nicht öffentlichen Rezepte samt Bewertungen und cookDates darauf.
 * Wirft, wenn eine Liste nicht lesbar ist: im Zweifel nichts löschen.
 */
const loescheNichtOeffentlicheRezepte = async (db, uid) => {
  const rezepte = (await db.collection('recipes').where('authorId', '==', uid).get()).docs;
  const groupsById = new Map();
  for (const groupId of new Set(rezepte.map((doc) => doc.data().groupId).filter(Boolean))) {
    const group = await db.doc(`groups/${groupId}`).get();
    if (group.exists) groupsById.set(groupId, group.data());
  }
  for (const rezept of rezepte.filter((doc) => !isPublicRecipe(doc.data(), groupsById))) {
    await loescheWo(db, 'cookDates', 'recipeId', rezept.id);
    // samt Unterseite ratings
    await db.recursiveDelete(rezept.ref);
  }
};

/**
 * Räumt alles auf, was zu einem gelöschten Konto gehört. Scheitert ein Schritt, laufen die übrigen trotzdem; am Ende wirft die
 * Funktion und nennt, was liegen blieb. Ein zweiter Aufruf für dasselbe Konto schadet nicht.
 * @param {{FieldPath: Object, FieldValue: Object}} firestore - aus firebase-admin/firestore
 * @param {{db: Object, auth: Object}} dienste - getFirestore() und getAuth()
 * @param {string} uid - Konto, dessen Dokument users/{uid} gelöscht wurde
 * @return {Promise<boolean>} false, wenn nichts zu tun war: keine gültige uid, oder das Konto gibt es wieder
 */
const raeumeKontoAuf = async (firestore, {db, auth}, uid) => {
  if (!isUid(uid) || (await db.doc(`users/${uid}`).get()).exists) return false;

  const schritte = {
    'Login': () => loescheLogin(auth, uid),
    ...Object.fromEntries(JE_KONTO.map((sammlung) => [sammlung, () => db.doc(`${sammlung}/${uid}`).delete()])),
    ...Object.fromEntries(Object.entries(MIT_FELD).map(([sammlung, feld]) => [sammlung, () => loescheWo(db, sammlung, feld, uid)])),
    'guests': () => db.recursiveDelete(db.doc(`guests/${uid}`)),
    'wichtelRunden': () => loescheRundenVon(db, uid),
    'menus': () => loeschePrivateMenues(db, uid),
    'recipes': () => loescheNichtOeffentlicheRezepte(db, uid),
    // erst nach den Rezepten, mit den gelöschten gehen auch ihre Bewertungen
    'ratings': () => entferneFelder(firestore, db, db.collectionGroup('ratings').where('userId', '==', uid), ['raterName']),
    ...namenImProtokoll(firestore, db, uid),
    'groups': () => raeumeListenAuf(firestore, db, uid),
    // liest noch users/{uid}/followBlocks, deshalb vor den Unterseiten
    'follows': () => cleanupFollowData(firestore, db, uid),
    'users': () => loescheUnterseiten(db, uid),
  };
  const gescheitert = [];
  for (const [name, schritt] of Object.entries(schritte)) {
    try {
      await schritt();
    } catch (err) {
      gescheitert.push(`${name}: ${err?.message || 'unbekannter Fehler'}`);
    }
  }
  if (gescheitert.length > 0) throw new Error(`Konto ${uid} nicht vollständig aufgeräumt. ${gescheitert.join('; ')}`);
  return true;
};

module.exports = {raeumeKontoAuf, isPublicRecipe, JE_KONTO, MIT_FELD, BLEIBENDE_UNTERSEITEN};
