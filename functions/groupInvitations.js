/**
 * Einladungen in private Listen per E-Mail (Tech-Check S16).
 *
 * Die Adressen noch nicht registrierter Eingeladener liegen in `groupInvitations/{id}`, das nur
 * Cloud Functions lesen und schreiben (firestore.rules). Im Listendokument stehen sie nie: Das
 * lesen alle Mitglieder der Liste.
 * - `assertCanInvite`: nur der Eigentümer einer privaten Liste lädt ein (Admins auch), wie in
 *   GroupDetail.js, wo nur der Eigentümer Mitglieder hinzufügt
 * - `addRegisteredMember`: nimmt ein bestehendes Konto sofort in die Liste auf (Tech-Check P23)
 * - `recordInvitation`: legt die Einladung an (Callable sendGroupInvitationEmail)
 * - `acceptInvitations`: nimmt ein neu registriertes Konto in alle Listen auf, in die seine
 *   Adresse eingeladen ist, und löscht die Einladungen (Trigger bei der Registrierung)
 *
 * FieldValue und HttpsError reicht der Handler herein, damit die Logik ohne Emulator testbar
 * ist. Keine Adressen in Logs (functions/logPolicy.test.js).
 */

const crypto = require('node:crypto');

const COLLECTION = 'groupInvitations';
// Unter dem Firestore-Limit von 500 Schreibvorgängen je Batch.
const BATCH_SIZE = 400;

/** Kleinschreibung ohne Leerzeichen am Rand, wie der Client die Adresse speichert. */
const normalizeEmail = (email) => (typeof email === 'string' ? email.trim().toLowerCase() : '');

const isValidGroupId = (groupId) =>
  typeof groupId === 'string' && groupId.length > 0 && groupId.length <= 200 && !groupId.includes('/');

/**
 * Eine Einladung je Liste und Adresse: dieselbe Adresse erneut einzuladen überschreibt das
 * Dokument statt ein zweites anzulegen. Gehasht, weil Adressen Zeichen enthalten dürfen, die in
 * einer Dokument-ID nicht gehen (`/`).
 * @param {string} groupId
 * @param {string} email
 * @return {string}
 */
const invitationId = (groupId, email) =>
  crypto.createHash('sha256').update(`${groupId}\n${normalizeEmail(email)}`).digest('hex');

/**
 * Wirft, wenn `userId` nicht in die Liste einladen darf: Die Liste muss privat und keine
 * Systemliste („Für dich entdeckt“) sein, der Aufrufer ihr Eigentümer oder Admin.
 * @param {Object} db - getFirestore()
 * @param {Function} HttpsError
 * @param {{groupId: *, userId: string, isAdmin: boolean}} params
 * @return {Promise<Object>} die Liste
 * @throws {HttpsError} invalid-argument, not-found, failed-precondition oder permission-denied
 */
async function assertCanInvite(db, HttpsError, {groupId, userId, isAdmin}) {
  if (!isValidGroupId(groupId)) throw new HttpsError('invalid-argument', 'Ungültige Liste.');
  const snap = await db.collection('groups').doc(groupId).get();
  if (!snap.exists) throw new HttpsError('not-found', 'Die Liste gibt es nicht mehr.');
  const group = snap.data() || {};
  if (group.type !== 'private' || group.systemKey) {
    throw new HttpsError('failed-precondition', 'In diese Liste kann man nicht einladen.');
  }
  if (group.ownerId !== userId && !isAdmin) {
    throw new HttpsError('permission-denied', 'Nur der Eigentümer der Liste kann Mitglieder einladen.');
  }
  return group;
}

/**
 * Nimmt ein bestehendes Konto direkt in die Liste auf (Tech-Check P23, Entscheidung vom 28.12.2026).
 * Eine Einladung bewirkte hier nichts: Eingelöst wird sie nur beim Registrieren. Eine noch offene für
 * diese Adresse ist damit erledigt.
 * @param {Object} db
 * @param {{FieldValue: Object}} firestore - aus firebase-admin/firestore
 * @param {{groupId: string, group: Object, userId: string, email: string}} params - group aus assertCanInvite
 * @return {Promise<'neu'|'schon'>} 'schon', wenn das Konto bereits dazugehört
 */
async function addRegisteredMember(db, {FieldValue}, {groupId, group, userId, email}) {
  const isMember = group.ownerId === userId || (group.memberIds || []).includes(userId);
  const batch = db.batch();
  if (!isMember) {
    batch.update(db.collection('groups').doc(groupId), {
      memberIds: FieldValue.arrayUnion(userId),
      updatedAt: FieldValue.serverTimestamp(),
    });
  }
  batch.delete(db.collection(COLLECTION).doc(invitationId(groupId, email)));
  await batch.commit();
  return isMember ? 'schon' : 'neu';
}

/**
 * Legt die Einladung von `email` in die Liste an.
 * @param {Object} db
 * @param {{FieldValue: Object}} firestore - aus firebase-admin/firestore
 * @param {{groupId: string, email: string, invitedBy: (string|null)}} params
 * @return {Promise<void>}
 */
async function recordInvitation(db, {FieldValue}, {groupId, email, invitedBy}) {
  const normalized = normalizeEmail(email);
  await db.collection(COLLECTION).doc(invitationId(groupId, normalized)).set({
    groupId,
    email: normalized,
    invitedBy: invitedBy || null,
    createdAt: FieldValue.serverTimestamp(),
  });
}

/** Führt Schreibvorgänge `(batch) => void` in Batches unterhalb des Firestore-Limits aus. */
async function commitInBatches(db, writes) {
  for (let i = 0; i < writes.length; i += BATCH_SIZE) {
    const batch = db.batch();
    writes.slice(i, i + BATCH_SIZE).forEach((write) => write(batch));
    await batch.commit();
  }
}

/**
 * Nimmt das neu registrierte Konto in alle Listen auf, in die seine Adresse eingeladen ist, und
 * entfernt die Einladungen. Listen, die es nicht mehr gibt, werden übersprungen, ihre Einladung
 * wird trotzdem gelöscht.
 * @param {Object} db
 * @param {{FieldValue: Object}} firestore - aus firebase-admin/firestore
 * @param {{userId: string, email: string}} params
 * @return {Promise<{groups: number, invitations: number}>} aufgenommene Listen, gelöschte Einladungen
 */
async function acceptInvitations(db, {FieldValue}, {userId, email}) {
  const normalized = normalizeEmail(email);
  if (!normalized || typeof userId !== 'string' || !userId) return {groups: 0, invitations: 0};

  const invitations = (await db.collection(COLLECTION).where('email', '==', normalized).get()).docs;
  const groupIds = [...new Set(invitations.map((doc) => doc.data().groupId))].filter((id) => isValidGroupId(id));
  const groups = (await Promise.all(groupIds.map((id) => db.collection('groups').doc(id).get())))
      .filter((snap) => snap.exists);

  await commitInBatches(db, [
    ...groups.map(({ref}) => (batch) => batch.update(ref, {
      memberIds: FieldValue.arrayUnion(userId),
      updatedAt: FieldValue.serverTimestamp(),
    })),
    ...invitations.map(({ref}) => (batch) => batch.delete(ref)),
  ]);

  return {groups: groups.length, invitations: invitations.length};
}

module.exports = {
  COLLECTION,
  acceptInvitations,
  addRegisteredMember,
  assertCanInvite,
  invitationId,
  normalizeEmail,
  recordInvitation,
};
