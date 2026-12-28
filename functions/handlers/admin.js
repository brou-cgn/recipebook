/**
 * admin: aus index.js ausgelagert (Tech-Check F2).
 */

const {onCall, HttpsError} = require('firebase-functions/v2/https');
const {onDocumentCreated, onDocumentWritten} = require('firebase-functions/v2/firestore');
const {onSchedule} = require('firebase-functions/v2/scheduler');
const {getFirestore, FieldValue, FieldPath} = require('firebase-admin/firestore');
const {getAuth} = require('firebase-admin/auth');
const {getStorage} = require('firebase-admin/storage');
const {smtpHost, smtpPort, smtpUser, smtpPassword, smtpFrom} = require('../shared/secrets');
const {mailFehlerCode} = require('../shared/mailFehler');
const {requireAiCaller} = require('../shared/auth');
const {escapeHtml} = require('../shared/common');
const {abrufOeffentlich} = require('../shared/oeffentlicherAbruf');
const {cleanupFollowData} = require('../followCleanup');
const {
  acceptInvitations, addRegisteredMember, assertCanInvite, migrateLegacyInvitedEmails, recordInvitation,
} = require('../groupInvitations');
const {deleteCookDatesOfUser, deleteVorratOfUser, deleteNonPublicRecipesOfUser} = require('../accountCleanup');
const {consolidateCallLogs, formatConsolidationSummary, normalizeTrendingDays} = require('../callLogConsolidation');

/**
 * Maximum number of account registrations allowed per IP address per hour.
 */
const REGISTRATION_RATE_LIMIT = 5;

/**
 * Blacklist of commonly used weak passwords (all lowercase for case-insensitive comparison).
 */
const COMMON_PASSWORDS = [
  '123456', 'password', '12345678', 'qwerty', 'abc123', '111111',
  '123456789', '1234567890', 'iloveyou', 'admin123', 'letmein',
  'welcome', 'monkey', 'dragon', 'master', 'sunshine', 'princess',
  'qwerty123', 'superman', 'shadow', 'baseball', 'football',
  'charlie', 'donald', 'starwars', 'passw0rd', 'trustno1',
  'password123', 'password1234', 'password12345',
];

/**
 * Check and enforce the per-IP registration rate limit.
 * Stores counters in the `registrationLimits` Firestore collection, keyed by
 * IP address and the current UTC hour so the counter resets each hour.
 *
 * @param {string} ip - Normalised client IP address
 * @returns {Promise<{allowed: boolean, remaining: number}>}
 */
async function checkRegistrationRateLimit(ip) {
  const db = getFirestore();
  // Bucket by UTC hour so the counter resets automatically each hour
  const hourKey = new Date().toISOString().slice(0, 13); // e.g. "2026-03-06T19"
  const docRef = db.collection('registrationLimits').doc(`${ip}_${hourKey}`);

  try {
    return await db.runTransaction(async (transaction) => {
      const snap = await transaction.get(docRef);

      if (!snap.exists) {
        transaction.set(docRef, {
          ip,
          hourKey,
          count: 1,
          createdAt: FieldValue.serverTimestamp(),
        });
        return {allowed: true, remaining: REGISTRATION_RATE_LIMIT - 1};
      }

      const data = snap.data();
      if (data.count >= REGISTRATION_RATE_LIMIT) {
        return {allowed: false, remaining: 0};
      }

      transaction.update(docRef, {
        count: FieldValue.increment(1),
      });
      return {allowed: true, remaining: REGISTRATION_RATE_LIMIT - data.count - 1};
    });
  } catch (error) {
    console.error('Registration rate limit check error:', error);
    // Fail open so a Firestore outage does not block all registrations
    return {allowed: true, remaining: REGISTRATION_RATE_LIMIT};
  }
}

/** Maximum invitation calls per sender and day (UTC). */
const INVITATION_DAILY_LIMIT = 20;

/**
 * Count one invitation call against the sender's daily limit and refuse the
 * call when the limit is used up. Counts every call (also for registered or
 * already invited addresses) so the limit cannot be bypassed by probing.
 * @param {string} uid - UID of the sender
 * @return {Promise<void>}
 */
async function consumeInvitationQuota(uid) {
  const db = getFirestore();
  const day = new Date().toISOString().slice(0, 10);
  const ref = db.collection('invitationLimits').doc(`${uid}_${day}`);
  await db.runTransaction(async (tx) => {
    const snap = await tx.get(ref);
    const count = snap.exists ? (snap.data().count || 0) : 0;
    if (count >= INVITATION_DAILY_LIMIT) {
      throw new HttpsError(
          'resource-exhausted',
          'Das Tageslimit für Einladungen ist erreicht. Bitte versuche es morgen erneut.'
      );
    }
    tx.set(ref, {uid, day, count: count + 1});
  });
}

/**
 * Cloud Function: Invite an email address into a private list.
 * Stores the invitation in `groupInvitations` (readable only by Cloud Functions,
 * Tech-Check S16; until November 2026 the client wrote it into
 * `groups/{id}.invitedEmails`, where every member of the list could read it).
 * An existing account joins the list right away (Tech-Check P23); invitations are
 * only redeemed on registration, so one would have no effect. Otherwise the
 * invitation is stored and, unless the address already received one, an invitation
 * email is sent and the sent invitation is recorded in `invitations`.
 *
 * Only the owner of the list (or an admin) with the edit role or higher may
 * invite, and each sender is limited to INVITATION_DAILY_LIMIT calls per day, so
 * the function does not work as a spam relay. The owner learns whether an address
 * has an account - they see the new member in the list anyway (decision of the
 * operator, 28.12.2026) - but not whether it was invited before. Errors after the
 * invitation was stored carry `details.gespeichert = true`, so the client can tell
 * "stored, but no mail" from "not stored".
 *
 * Input data:
 * - email: The email address to invite
 * - groupId: The private list the address is invited into
 *
 * Returns: { success: true }, for an existing account also `mitglied`: 'neu' or
 * 'schon' (was a member already)
 */
exports.sendGroupInvitationEmail = onCall(
    {
      maxInstances: 10,
      // Ohne allUsers weist Cloud Run Browser-Aufrufe mit 403 ab, bevor request.auth
      // geprüft wird; die Autorisierung bleibt im Handler (requireAiCaller).
      invoker: 'public',
      secrets: [smtpHost, smtpPort, smtpUser, smtpPassword, smtpFrom],
    },
    async (request) => {
      const callerAuth = request.auth;
      if (!callerAuth) {
        throw new HttpsError(
            'unauthenticated',
            'Sie müssen angemeldet sein, um Einladungen zu versenden.'
        );
      }

      const caller = await requireAiCaller(callerAuth).catch((err) => {
        if (err.code === 'permission-denied') {
          throw new HttpsError(
              'permission-denied',
              'Einladungen sind erst ab der Rolle „Bearbeiten“ möglich.'
          );
        }
        throw err;
      });

      const {email, groupId} = request.data || {};

      if (!email || typeof email !== 'string' || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
        throw new HttpsError('invalid-argument', 'Ungültige E-Mail-Adresse.');
      }

      await consumeInvitationQuota(callerAuth.uid);

      const normalizedEmail = email.trim().toLowerCase();
      const db = getFirestore();

      const group = await assertCanInvite(db, HttpsError, {groupId, userId: callerAuth.uid, isAdmin: caller.isAdmin});

      // An account with a profile joins the list directly. Without a profile the registration is not
      // finished yet: the invitation below is redeemed as soon as users/{uid} is created.
      let account = null;
      try {
        account = await getAuth().getUserByEmail(normalizedEmail);
      } catch (authError) {
        if (authError.code !== 'auth/user-not-found') {
          console.error('sendGroupInvitationEmail: error checking Firebase Auth:', authError);
          throw new HttpsError('internal', 'Fehler bei der Benutzerprüfung.');
        }
      }
      if (account && (await db.doc(`users/${account.uid}`).get()).exists) {
        const mitglied = await addRegisteredMember(db, {FieldValue}, {
          groupId, group, userId: account.uid, email: normalizedEmail,
        });
        return {success: true, mitglied};
      }

      await recordInvitation(db, {FieldValue}, {groupId, email: normalizedEmail, invitedBy: callerAuth.uid});
      // From here on the invitation is stored; the client shows "stored, but no mail".
      const stored = {gespeichert: true};

      // Check if an invitation has already been sent for this address
      const invitationRef = db.collection('invitations').doc(normalizedEmail);
      let invitationSnap;
      try {
        invitationSnap = await invitationRef.get();
      } catch (readError) {
        console.error('sendGroupInvitationEmail: error reading sent invitations:', readError.code || readError.message);
        throw new HttpsError('unavailable', 'Die Einladungs-E-Mail konnte gerade nicht versendet werden.', stored);
      }
      if (invitationSnap.exists) {
        return {success: true};
      }

      // Send the invitation email
      const smtpHostVal = smtpHost.value();
      const smtpPortVal = smtpPort.value();
      const smtpUserVal = smtpUser.value();
      const smtpPasswordVal = smtpPassword.value();
      const smtpFromVal = smtpFrom.value();

      if (!smtpHostVal || !smtpUserVal || !smtpPasswordVal || !smtpFromVal) {
        console.warn('sendGroupInvitationEmail: SMTP secrets not fully configured – skipping email');
        throw new HttpsError('unavailable', 'E-Mail-Versand ist momentan nicht konfiguriert.', stored);
      }

      const registrationUrl = 'https://broubook.web.app/';

      const nodemailer = require('nodemailer');
      const transporter = nodemailer.createTransport({
        host: smtpHostVal,
        port: parseInt(smtpPortVal || '587', 10),
        secure: parseInt(smtpPortVal || '587', 10) === 465,
        auth: {
          user: smtpUserVal,
          pass: smtpPasswordVal,
        },
      });

      const safeUrl = escapeHtml(registrationUrl);

      const mailOptions = {
        from: smtpFromVal,
        to: normalizedEmail,
        subject: 'Einladung zur Nutzung von Recipebook',
        text:
          `Hallo!\n\n` +
          `Du wurdest eingeladen, Recipebook zu nutzen. Bitte registriere dich über den folgenden Link, ` +
          `um Zugriff auf die private Liste zu erhalten.\n\n` +
          `${registrationUrl}\n\n` +
          `Bei Fragen antworte gerne auf diese Mail.\n\n` +
          `Viele Grüße,\n` +
          `Dein Recipebook-Team`,
        html:
          `<p>Hallo!</p>` +
          `<p>Du wurdest eingeladen, Recipebook zu nutzen. Bitte registriere dich über den folgenden Link, ` +
          `um Zugriff auf die private Liste zu erhalten.</p>` +
          `<p><a href="${safeUrl}">Registrierung starten</a></p>` +
          `<p>Bei Fragen antworte gerne auf diese Mail.</p>` +
          `<p>Viele Grüße,<br>Dein Recipebook-Team</p>`,
      };

      try {
        await transporter.sendMail(mailOptions);
        console.log(`sendGroupInvitationEmail: invitation sent (inviter ${callerAuth.uid})`);
      } catch (mailError) {
        console.error('sendGroupInvitationEmail: error sending email:', mailFehlerCode(mailError));
        throw new HttpsError('internal', 'Fehler beim Versenden der Einladungs-E-Mail.', stored);
      }

      // Record the sent invitation so it is only sent once. The mail is out already: a failure
      // here only risks a second mail on a later invitation, so it is logged, not reported.
      try {
        await invitationRef.set({
          email: normalizedEmail,
          sentAt: FieldValue.serverTimestamp(),
          sentBy: callerAuth.uid,
        });
      } catch (recordError) {
        console.error('sendGroupInvitationEmail: error recording sent invitation:', recordError.code || recordError.message);
      }

      return {success: true};
    },
);

/**
 * Firestore trigger: automatically add a newly registered user to all private groups
 * they were previously invited to by email (`groupInvitations`; until the nightly
 * migration has run also the old field `groups.invitedEmails`, Tech-Check S16).
 * Triggered when a new document is created in the 'users' collection.
 */
exports.processGroupInvitationsOnUserRegistration = onDocumentCreated(
    {
      document: 'users/{userId}',
      region: 'us-central1',
    },
    async (event) => {
      const userId = event.params.userId;
      const newUser = event.data ? event.data.data() : null;
      if (!newUser) {
        console.error('processGroupInvitationsOnUserRegistration: no user data in event');
        return;
      }

      const userEmail = newUser.email;
      if (!userEmail) {
        console.log('processGroupInvitationsOnUserRegistration: user has no email, skipping');
        return;
      }

      const normalizedEmail = userEmail.trim().toLowerCase();
      const db = getFirestore();

      const accepted = await acceptInvitations(db, {FieldValue}, {userId, email: normalizedEmail});
      if (accepted.groups === 0 && accepted.invitations === 0) {
        console.log(`processGroupInvitationsOnUserRegistration: no pending group invitations for user ${userId}`);
        return;
      }
      console.log(`processGroupInvitationsOnUserRegistration: processed ${accepted.groups} group(s) for user ${userId}`);

      // Mark the invitation as processed if a corresponding record exists.
      // The 'invitations' collection tracks invitation emails sent to unregistered
      // addresses (one document per email, keyed by normalized email address).
      const invitationRef = db.collection('invitations').doc(normalizedEmail);
      const invitationSnap = await invitationRef.get();
      if (invitationSnap.exists) {
        await invitationRef.update({
          processedAt: FieldValue.serverTimestamp(),
          processedUserId: userId,
        });
        console.log(`processGroupInvitationsOnUserRegistration: invitation marked as processed for user ${userId}`);
      }
    },
);

/**
 * Scheduled Cloud Function: move the old field `groups/{id}.invitedEmails` into
 * `groupInvitations` (Tech-Check S16). Until November 2026 the client wrote the
 * addresses of invited, not yet registered people into the list document, where
 * every member of the list could read them. Idempotent: lists without the field are
 * left alone, so after the first run each night only reads the list documents.
 * Remove together with the old-field branch in acceptInvitations once a run has
 * reported no lists left (Tracker: Tech-Check S16).
 *
 * Schedule: every day at 03:20 Europe/Berlin.
 */
exports.nightlyGroupInvitationsMigration = onSchedule(
    {
      schedule: '20 3 * * *',
      timeZone: 'Europe/Berlin',
    },
    async (_event) => {
      const result = await migrateLegacyInvitedEmails(getFirestore(), {FieldValue, FieldPath});
      console.log(
          `nightlyGroupInvitationsMigration: checked ${result.checked} list(s), cleaned ${result.groups}, ` +
          `moved ${result.invitations} invitation(s)`,
      );
    },
);

/**
 * Firestore trigger: send email notification to all admins when a new user registers.
 * Triggered when a new document is created in the 'users' collection.
 * Requires the following Firebase secrets to be set:
 *   SMTP_HOST, SMTP_PORT, SMTP_USER, SMTP_PASSWORD, SMTP_FROM
 */
exports.notifyAdminsOnUserRegistration = onDocumentCreated(
    {
      document: 'users/{userId}',
      region: 'us-central1',
      secrets: [smtpHost, smtpPort, smtpUser, smtpPassword, smtpFrom],
    },
    async (event) => {
      const newUser = event.data ? event.data.data() : null;
      if (!newUser) {
        console.error('notifyAdminsOnUserRegistration: no user data in event');
        return;
      }

      // Skip notifications for the very first user (the initial admin)
      if (newUser.role === 'admin') {
        console.log('notifyAdminsOnUserRegistration: first user is admin, skipping self-notification');
        return;
      }

      const smtpHostVal = smtpHost.value();
      const smtpPortVal = smtpPort.value();
      const smtpUserVal = smtpUser.value();
      const smtpPasswordVal = smtpPassword.value();
      const smtpFromVal = smtpFrom.value();

      if (!smtpHostVal || !smtpUserVal || !smtpPasswordVal || !smtpFromVal) {
        console.warn('notifyAdminsOnUserRegistration: SMTP secrets not fully configured – skipping email');
        return;
      }

      // Fetch all admin users from Firestore
      const db = getFirestore();
      const usersSnapshot = await db.collection('users').where('role', '==', 'admin').get();

      if (usersSnapshot.empty) {
        console.log('notifyAdminsOnUserRegistration: no admin users found');
        return;
      }

      const adminEmails = [];
      usersSnapshot.forEach((doc) => {
        const adminData = doc.data();
        if (adminData.email) {
          adminEmails.push(adminData.email);
        }
      });

      if (adminEmails.length === 0) {
        console.log('notifyAdminsOnUserRegistration: no admin email addresses found');
        return;
      }

      // The transporter is created per invocation because Firebase secrets
      // are only accessible during function execution, not at module load time.
      const nodemailer = require('nodemailer');
      const transporter = nodemailer.createTransport({
        host: smtpHostVal,
        port: parseInt(smtpPortVal || '587', 10),
        secure: parseInt(smtpPortVal || '587', 10) === 465,
        auth: {
          user: smtpUserVal,
          pass: smtpPasswordVal,
        },
      });

      const registeredAt = newUser.createdAt ?
        new Date(newUser.createdAt).toLocaleString('de-DE', {timeZone: 'Europe/Berlin'}) :
        new Date().toLocaleString('de-DE', {timeZone: 'Europe/Berlin'});

      const fullName = `${newUser.vorname || ''} ${newUser.nachname || ''}`.trim();
      const safeFullName = escapeHtml(fullName);
      const safeEmail = escapeHtml(newUser.email || '–');
      const safeRegisteredAt = escapeHtml(registeredAt);

      const mailOptions = {
        from: smtpFromVal,
        // Use BCC to avoid exposing admin email addresses to each other
        bcc: adminEmails.join(', '),
        subject: 'Neue Benutzerregistrierung im Rezeptbuch',
        text:
          `Ein neuer Benutzer hat sich registriert:\n\n` +
          `Name:          ${fullName}\n` +
          `E-Mail:        ${newUser.email || '–'}\n` +
          `Registriert:   ${registeredAt}\n\n` +
          `Bitte melden Sie sich an, um den neuen Benutzer zu verwalten.`,
        html:
          `<p>Ein neuer Benutzer hat sich registriert:</p>` +
          `<table style="border-collapse:collapse">` +
          `<tr><td style="padding:4px 12px 4px 0"><strong>Name</strong></td>` +
          `<td>${safeFullName}</td></tr>` +
          `<tr><td style="padding:4px 12px 4px 0"><strong>E-Mail</strong></td>` +
          `<td>${safeEmail}</td></tr>` +
          `<tr><td style="padding:4px 12px 4px 0"><strong>Registriert</strong></td>` +
          `<td>${safeRegisteredAt}</td></tr>` +
          `</table>` +
          `<p>Bitte melden Sie sich an, um den neuen Benutzer zu verwalten.</p>`,
      };

      try {
        await transporter.sendMail(mailOptions);
        console.log(`notifyAdminsOnUserRegistration: email sent to ${adminEmails.length} admin(s)`);
      } catch (error) {
        console.error('notifyAdminsOnUserRegistration: error sending email:', mailFehlerCode(error));
      }
    },
);

// Fields of users/{uid} that other users may see (author names, member
// pickers). Everything else - e-mail, FCM tokens, role, feature flags - stays
// in users/{uid}, which firestore.rules restricts to its owner and admins.
const PUBLIC_PROFILE_FIELDS = ['vorname', 'nachname', 'versteckt', 'recipe_count'];

/**
 * Pick the public subset of a user document for publicProfiles/{uid}.
 * @param {Object} data - users/{uid} document data
 * @return {Object} Public profile fields (missing ones omitted)
 */
function toPublicProfile(data) {
  const profile = {};
  for (const field of PUBLIC_PROFILE_FIELDS) {
    if (data[field] !== undefined) profile[field] = data[field];
  }
  return profile;
}

/**
 * Firestore Trigger: Mirror the public part of users/{uid} into
 * publicProfiles/{uid} on every create, update and delete. On delete it also
 * removes the account's follow data, cook dates and non-public recipes.
 */
exports.syncPublicProfile = onDocumentWritten(
    // Löschen eines Kontos räumt Rezepte samt Bildern auf, das kann dauern.
    {document: 'users/{userId}', timeoutSeconds: 300},
    async (event) => {
      const ref = getFirestore().collection('publicProfiles').doc(event.params.userId);
      const after = event.data?.after;
      if (!after || !after.exists) {
        await ref.delete();
        // Konto gelöscht: Follow-Daten mit entfernen (followCleanup.js). Hier statt in
        // einem eigenen Trigger, damit es keine zweite Invocation je Nutzer-Write gibt.
        await cleanupFollowData({FieldPath}, getFirestore(), event.params.userId);
        await deleteCookDatesOfUser(getFirestore(), event.params.userId);
        await deleteVorratOfUser(getFirestore(), event.params.userId);
        await deleteNonPublicRecipesOfUser(
            {db: getFirestore(), bucket: getStorage().bucket()}, event.params.userId);
        return;
      }
      // Written on every change, not only when a public field changed: users
      // that predate this function get their public profile on their next
      // write (e.g. the FCM token saved at login).
      await ref.set(toPublicProfile(after.data()));
    },
);

/**
 * Remove userEmail from every document of a call-log collection, in batches.
 * The call logs (appCalls, recipeCalls) no longer store e-mail addresses -
 * admins see them on the statistics page from the user profiles - so this
 * clears entries logged before that change. Idempotent: a second run finds
 * nothing.
 * @param {FirebaseFirestore.Firestore} db - Firestore instance
 * @param {string} collectionName - 'appCalls' or 'recipeCalls'
 * @return {Promise<number>} Number of documents updated
 */
async function stripLogEmailsCore(db, collectionName) {
  const BATCH_SIZE = 450;
  let updated = 0;
  // An inequality on the field matches exactly the documents that still
  // have it (Firestore skips documents where the field is missing).
  for (;;) {
    const snapshot = await db.collection(collectionName)
        .where('userEmail', '>=', '')
        .limit(BATCH_SIZE)
        .get();
    if (snapshot.empty) break;
    const batch = db.batch();
    snapshot.docs.forEach((docSnap) => {
      batch.update(docSnap.ref, {userEmail: FieldValue.delete()});
    });
    await batch.commit();
    updated += snapshot.size;
  }
  return updated;
}

/**
 * Callable (admin only): one-time cleanup of e-mail addresses in appCalls
 * and recipeCalls. Triggered from the "Rezeptaufrufe" tab of the
 * Küchenbetrieb page.
 */
exports.stripCallLogEmails = onCall(
    {
      timeoutSeconds: 300,
      maxInstances: 1,
      invoker: 'public',
    },
    async (request) => {
      const callerUid = request.auth?.uid;
      if (!callerUid) {
        throw new HttpsError('unauthenticated', 'Authentication required.');
      }
      const callerDoc = await getFirestore().doc(`users/${callerUid}`).get();
      const callerData = callerDoc.exists ? (callerDoc.data() || {}) : {};
      if (callerData.role !== 'admin') {
        throw new HttpsError('permission-denied', 'Admin role required.');
      }

      const db = getFirestore();
      const appCalls = await stripLogEmailsCore(db, 'appCalls');
      const recipeCalls = await stripLogEmailsCore(db, 'recipeCalls');
      console.log(
          `stripCallLogEmails: triggered by ${callerUid}, ` +
          `appCalls ${appCalls}, recipeCalls ${recipeCalls}`,
      );
      const total = appCalls + recipeCalls;
      return {
        appCalls,
        recipeCalls,
        message: total === 0 ?
          'Keine E-Mail-Adressen mehr in den Aufruf-Protokollen gefunden.' :
          `E-Mail-Adressen entfernt: ${appCalls} App-Aufruf${appCalls === 1 ? '' : 'e'}, ` +
          `${recipeCalls} Rezeptaufruf${recipeCalls === 1 ? '' : 'e'}.`,
      };
    },
);

/**
 * Trend-Zeitfenster, wenn settings/app nicht lesbar ist: mehr als die 365 Tage,
 * die die Einstellungen anbieten, damit „Im Trend“ in keinem Fall Aufrufe verliert.
 */
const TRENDING_DAYS_FALLBACK = 366;

/**
 * Scheduled Cloud Function: fasst die Aufruf-Protokolle zusammen (Tech-Check K2,
 * Logik in callLogConsolidation.js). Aufrufe älter als 14 Tage werden zu einem
 * Dokument je Tag (appCallDays, recipeCallDays), Tage vor dem Vormonat zu einem
 * Dokument je Anwender und Monat (appCallAggregates, recipeCallAggregates),
 * frühere Kalenderjahre zu einem je Anwender und Jahr; die Quelldokumente werden
 * dabei gelöscht. Bei recipeCalls bleiben die Tage des Trend-Zeitfensters
 * (settings/app.trendingDays) Tagesdokumente, „Im Trend“ liest sie.
 *
 * Schedule: täglich um 4:30 Europe/Berlin, damit nie mehr als 14 Tage einzeln
 * stehen; Monate und Jahre werden nur verdichtet, wenn sie fällig sind. Bricht
 * ein Lauf ab, macht der nächste beim Rest weiter; in Cloud Scheduler lässt er
 * sich auch von Hand starten („Jetzt ausführen“), mehrfaches Ausführen ist
 * unschädlich.
 */
exports.nightlyCallLogConsolidation = onSchedule(
    {
      schedule: '30 4 * * *',
      timeZone: 'Europe/Berlin',
      timeoutSeconds: 540,
      maxInstances: 1,
    },
    async (_event) => {
      const db = getFirestore();
      const startedAt = Date.now();
      let trendingDays = TRENDING_DAYS_FALLBACK;
      try {
        const settings = await db.doc('settings/app').get();
        trendingDays = normalizeTrendingDays(settings.exists ? (settings.data() || {}).trendingDays : undefined);
      } catch (error) {
        console.warn(
            `nightlyCallLogConsolidation: settings/app nicht lesbar, Trend-Zeitfenster ${TRENDING_DAYS_FALLBACK} Tage angenommen:`,
            error.message,
        );
      }
      const outcome = await consolidateCallLogs({
        db,
        FieldValue,
        now: new Date(startedAt),
        trendingDays,
        // Abstand zum Timeout von 540 s: nach 480 s beginnt kein neuer Batch.
        deadline: startedAt + 480 * 1000,
      });
      const summary = `nightlyCallLogConsolidation: ${formatConsolidationSummary(outcome)}`;
      const failed = outcome.results.filter((row) => row.failed);
      if (failed.length > 0) {
        console.error(summary);
        throw new Error(`Konsolidierung fehlgeschlagen: ${failed.map((row) => row.source).join(', ')}`);
      }
      if (outcome.results.some((row) => row.timedOut)) console.warn(summary);
      else console.log(summary);
    },
);

/**
 * Cloud Function: Set a user's password (admin only)
 * Allows an admin to set a temporary password for another user via Firebase Admin SDK.
 *
 * Input data:
 * - targetUserId: The UID of the user whose password should be changed
 * - newPassword: The new password to set (min 6 characters)
 *
 * Returns: { success: true }
 */
exports.setUserPassword = onCall(
    {
      maxInstances: 10,
    },
    async (request) => {
      // Authentication check
      const auth = request.auth;
      if (!auth) {
        throw new HttpsError(
            'unauthenticated',
            'Sie müssen angemeldet sein, um diese Aktion durchzuführen.'
        );
      }

      const {targetUserId, newPassword} = request.data;

      // Input validation
      if (!targetUserId || typeof targetUserId !== 'string') {
        throw new HttpsError('invalid-argument', 'Ungültige Benutzer-ID.');
      }
      if (!newPassword || typeof newPassword !== 'string' || newPassword.length < 12) {
        throw new HttpsError(
            'invalid-argument',
            'Das Passwort muss mindestens 12 Zeichen lang sein.'
        );
      }
      if (!/[0-9]/.test(newPassword) && !/[^a-zA-Z0-9]/.test(newPassword)) {
        throw new HttpsError(
            'invalid-argument',
            'Das Passwort muss mindestens eine Zahl oder ein Sonderzeichen enthalten.'
        );
      }
      if (COMMON_PASSWORDS.includes(newPassword.toLowerCase())) {
        throw new HttpsError(
            'invalid-argument',
            'Dieses Passwort ist zu häufig verwendet. Bitte wählen Sie ein sichereres Passwort.'
        );
      }

      // Verify that the calling user is an admin by checking Firestore
      const db = getFirestore();
      const callerDoc = await db.collection('users').doc(auth.uid).get();
      if (!callerDoc.exists || callerDoc.data().role !== 'admin') {
        throw new HttpsError(
            'permission-denied',
            'Nur Administratoren können Passwörter zurücksetzen.'
        );
      }

      try {
        // Update the target user's password via Firebase Admin SDK
        await getAuth().updateUser(targetUserId, {password: newPassword});

        // Set requiresPasswordChange flag in Firestore (use set with merge to handle missing docs)
        await db.collection('users').doc(targetUserId).set(
            {requiresPasswordChange: true},
            {merge: true},
        );
      } catch (err) {
        console.error(`[${new Date().toISOString()}] Error setting password for user ${targetUserId}:`, err);
        if (err.code === 'auth/user-not-found') {
          throw new HttpsError(
              'not-found',
              'Benutzer nicht gefunden.',
          );
        }
        if (err.code === 'auth/invalid-password') {
          throw new HttpsError(
              'invalid-argument',
              'Das Passwort entspricht nicht den Anforderungen.',
          );
        }
        throw new HttpsError(
            'internal',
            'Fehler beim Setzen des Passworts. Bitte versuchen Sie es erneut.',
        );
      }

      console.log(`[${new Date().toISOString()}] Admin ${auth.uid} successfully set temporary password for user ${targetUserId}`);
      return {success: true};
    },
);

/**
 * Atomically create a user profile in Firestore after Firebase Auth registration.
 *
 * The caller must already be authenticated (Firebase Auth) as the new user.
 * The function uses a Firestore transaction to detect whether this is the very
 * first user and grants admin rights only in that case, eliminating the
 * client-side race condition.
 *
 * Expected request.data: { vorname, nachname, email }
 */
exports.createUserProfile = onCall(
    {
      maxInstances: 10,
      // Grants the Cloud Run "allUsers" invoker role so the callable SDK's
      // Firebase Auth ID token reaches request.auth below instead of being
      // rejected by Cloud Run's own IAM check first. Every other onCall/
      // onRequest function in this file sets this for the same reason.
      // Note: this alone is not sufficient if Identity-Aware Proxy (IAP) is
      // also enabled on the underlying Cloud Run service - IAP enforces its
      // own token check ahead of the IAM invoker check regardless of this
      // setting, and must be disabled separately (Cloud Run console -> this
      // service -> Security tab).
      invoker: 'public',
    },
    async (request) => {
      // Must be called by an authenticated user
      if (!request.auth) {
        throw new HttpsError(
            'unauthenticated',
            'Sie müssen angemeldet sein, um diese Aktion durchzuführen.',
        );
      }

      const {vorname, nachname, email} = request.data || {};
      const uid = request.auth.uid;

      // IP-based registration rate limiting
      const rawIp = (
        request.rawRequest.headers['x-forwarded-for'] ||
        request.rawRequest.ip ||
        'unknown'
      );
      const clientIp = rawIp.split(',')[0].trim();
      const rateLimitResult = await checkRegistrationRateLimit(clientIp);
      if (!rateLimitResult.allowed) {
        throw new HttpsError(
            'resource-exhausted',
            'Zu viele Registrierungsversuche. Bitte versuchen Sie es später erneut.',
        );
      }

      // Basic input validation
      const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
      if (
        !vorname || typeof vorname !== 'string' || vorname.trim().length === 0 ||
        !nachname || typeof nachname !== 'string' || nachname.trim().length === 0 ||
        !email || typeof email !== 'string' || !emailRegex.test(email)
      ) {
        throw new HttpsError(
            'invalid-argument',
            'Ungültige Benutzerdaten. Vor- und Nachname sowie E-Mail sind erforderlich.',
        );
      }

      const db = getFirestore();
      const userRef = db.collection('users').doc(uid);
      // Sentinel document used to atomically mark that the first user has been
      // registered. Stored in 'settings' because the Admin SDK bypasses rules.
      const sentinelRef = db.collection('settings').doc('_adminBootstrap');

      try {
        // Non-transactional pre-check: protects against migration edge case where
        // users already exist but the sentinel has not been set yet.
        const existingUsersSnap = await db.collection('users').limit(1).get();
        const usersAlreadyExist = !existingUsersSnap.empty;

        const isFirstUser = await db.runTransaction(async (transaction) => {
          // Check whether the profile already exists (idempotency)
          const existingDoc = await transaction.get(userRef);
          if (existingDoc.exists) {
            return null; // Signal: document already present, skip creation
          }

          // Read sentinel document to detect the first-user case atomically.
          // Firestore transactions guarantee that if two concurrent transactions
          // both attempt to write the sentinel, only one commits; the other
          // retries and sees the sentinel already set.
          const sentinelDoc = await transaction.get(sentinelRef);

          // A user is the "first" only if no users existed before AND no
          // sentinel has been written yet.
          const first = !usersAlreadyExist && !sentinelDoc.exists;

          const userProfile = {
            vorname: vorname.trim(),
            nachname: nachname.trim(),
            email: email.toLowerCase().trim(),
            role: first ? 'admin' : 'read',
            fotoscan: false,
            createdAt: new Date().toISOString(),
          };

          transaction.set(userRef, userProfile);
          if (first) {
            // Mark that the first admin has been registered
            transaction.set(sentinelRef, {createdAt: new Date().toISOString()});
          }
          // Return the profile so the caller can use it without an extra read
          return {first, userProfile};
        });

        if (isFirstUser === null) {
          // Profile already existed – return it without modification
          const existingDoc = await userRef.get();
          return {success: true, user: {id: uid, ...existingDoc.data()}};
        }

        console.log(
            `[${new Date().toISOString()}] createUserProfile: created profile for ${uid}` +
            ` (isFirstUser=${isFirstUser.first})`,
        );
        return {success: true, user: {id: uid, ...isFirstUser.userProfile}};
      } catch (err) {
        console.error(
            `[${new Date().toISOString()}] createUserProfile error for uid ${uid}:`,
            err,
        );
        throw new HttpsError(
            'internal',
            'Fehler beim Erstellen des Benutzerprofils. Bitte versuchen Sie es erneut.',
        );
      }
    },
);

/** backfillRecipeThumbnails: Rezepte je Aufruf (Standard und Obergrenze). */
const THUMBNAIL_BACKFILL_STANDARD = 50;
const THUMBNAIL_BACKFILL_MAX = 100;

/**
 * Eingabe von backfillRecipeThumbnails prüfen: {cursor: Rezept-ID oder null, batchSize}.
 * @param {*} data - request.data
 * @return {{cursor: string|null, anzahl: number}}
 */
function pruefeThumbnailBackfillEingabe(data) {
  const cursor = data?.cursor ?? null;
  if (cursor !== null &&
      (typeof cursor !== 'string' || !cursor.trim() || cursor.includes('/') || cursor.length > 200)) {
    throw new HttpsError('invalid-argument', 'cursor muss eine Rezept-ID oder null sein');
  }
  const anzahl = data?.batchSize ?? THUMBNAIL_BACKFILL_STANDARD;
  if (!Number.isInteger(anzahl) || anzahl < 1 || anzahl > THUMBNAIL_BACKFILL_MAX) {
    throw new HttpsError('invalid-argument', `batchSize muss eine ganze Zahl von 1 bis ${THUMBNAIL_BACKFILL_MAX} sein`);
  }
  return {cursor, anzahl};
}

/**
 * Backfills thumbnails for all existing recipes that have images but lack
 * a `thumbnailUrl` on one or more of their image entries.
 *
 * The function processes up to `batchSize` (default 50, at most 100) recipes per
 * invocation to stay within Cloud Functions time limits, page by page in document-ID
 * order (Tech-Check F20): pass the returned `naechsterCursor` as `cursor` to continue
 * until `fertig` is true. Without the cursor every call read the same first page, so
 * recipes beyond it never got a thumbnail.
 *
 * For each image without a `thumbnailUrl`:
 *  1. Downloads the full image from Firebase Storage (or from a public URL).
 *  2. Resizes it to at most 400 × 300 px using sharp.
 *  3. Uploads the thumbnail to `thumbnails/recipe-thumb-{recipeId}-{idx}.jpg`.
 *  4. Updates the Firestore document with the new `thumbnailUrl` values.
 *
 * Only callable by admin users.
 */
exports.backfillRecipeThumbnails = onCall(
    {
      memory: '1GiB',
      timeoutSeconds: 540,
      maxInstances: 1,
    },
    async (request) => {
      // Only admins may trigger backfill
      const callerUid = request.auth?.uid;
      if (!callerUid) {
        throw new HttpsError('unauthenticated', 'Authentication required.');
      }
      const callerDoc = await getFirestore().doc(`users/${callerUid}`).get();
      if (!callerDoc.exists || callerDoc.data().role !== 'admin') {
        throw new HttpsError('permission-denied', 'Admin role required.');
      }

      const {cursor, anzahl} = pruefeThumbnailBackfillEingabe(request.data);
      const db = getFirestore();
      const bucket = getStorage().bucket();

      // Next page of recipes after the cursor, ordered by document ID.
      let abfrage = db.collection('recipes').orderBy(FieldPath.documentId()).limit(anzahl);
      if (cursor) abfrage = abfrage.startAfter(cursor);
      const snapshot = await abfrage.get();
      const fertig = snapshot.docs.length < anzahl;
      const results = {
        processed: 0, updated: 0, skipped: 0, errors: [],
        naechsterCursor: fertig ? null : snapshot.docs[snapshot.docs.length - 1].id,
        fertig,
      };

      for (const doc of snapshot.docs) {
        results.processed++;
        const data = doc.data();

        // Build images list from the `images` array or from the legacy `image` field
        const images = Array.isArray(data.images) && data.images.length > 0
          ? data.images
          : (data.image ? [{url: data.image, isDefault: true}] : []);

        if (images.length === 0) {
          results.skipped++;
          continue;
        }

        // Check if any image is missing a thumbnailUrl
        const needsUpdate = images.some(
            (img) => img.url && !img.thumbnailUrl,
        );
        if (!needsUpdate) {
          results.skipped++;
          continue;
        }

        try {
          const updatedImages = await Promise.all(
              images.map(async (img, idx) => {
                if (!img.url || img.thumbnailUrl) {
                  return img; // Already has thumbnail or has no URL
                }

                try {
                  let imageBuffer;

                  if (img.url.startsWith('data:image/')) {
                    const matches = img.url.match(/^data:image\/\w+;base64,(.+)$/s);
                    if (!matches) return img;
                    imageBuffer = Buffer.from(matches[1], 'base64');
                  } else {
                    // img.url comes from recipe data: only public targets (Tech-Check S28).
                    const response = await abrufOeffentlich(img.url, {
                      timeoutMs: 20000,
                      maxBytes: 20 * 1024 * 1024,
                      beiUeberlaenge: 'fehler',
                    });
                    if (!response.ok) {
                      throw new Error(`HTTP ${response.status}`);
                    }
                    const arrayBuffer = await response.arrayBuffer();
                    imageBuffer = Buffer.from(arrayBuffer);
                  }

                  const sharp = require('sharp');
                  const thumbnailBuffer = await sharp(imageBuffer)
                      .resize(400, 300, {fit: 'inside', withoutEnlargement: true})
                      .jpeg({quality: 75})
                      .toBuffer();

                  const fileName =
                    `thumbnails/recipe-thumb-${doc.id}-${idx}.jpg`;
                  const file = bucket.file(fileName);

                  await file.save(thumbnailBuffer, {
                    metadata: {
                      contentType: 'image/jpeg',
                      cacheControl: 'public, max-age=31536000',
                    },
                  });
                  await file.makePublic();

                  const thumbnailUrl =
                    `https://storage.googleapis.com/${bucket.name}/${fileName}`;
                  return {...img, thumbnailUrl};
                } catch (imgErr) {
                  console.warn(
                      `backfillRecipeThumbnails: failed for recipe ` +
                      `${doc.id} image ${idx}:`, imgErr.message,
                  );
                  return img; // Leave unchanged on error
                }
              }),
          );

          // Persist updates to Firestore
          const updatePayload = {images: updatedImages};
          // Also update top-level image if the default image gained a thumbnail
          const defaultImg = updatedImages.find((i) => i.isDefault) ||
            updatedImages[0];
          if (defaultImg?.thumbnailUrl && !data.imageThumbnail) {
            updatePayload.imageThumbnail = defaultImg.thumbnailUrl;
          }

          await doc.ref.update(updatePayload);
          results.updated++;
        } catch (docErr) {
          console.error(
              `backfillRecipeThumbnails: error processing recipe ${doc.id}:`,
              docErr,
          );
          results.errors.push({recipeId: doc.id, error: docErr.message});
        }
      }

      console.log('backfillRecipeThumbnails complete:', results);
      return results;
    },
);

/**
 * Scheduled Cloud Function: clean up expired calculated swipe flags across all
 * lists once per night.
 *
 * For every document in `recipeSwipeFlags` whose `calculatedExpiresAt` timestamp
 * is in the past the fields `flag` and `expiresAt` are reset to `null`, mirroring
 * the lazy cleanup performed by `cleanupExpiredCalculatedFlagsForList` on write.
 *
 * Schedule: every day at 01:00 Europe/Berlin (MEZ/MESZ).
 */
exports.nightlySwipeFlagsCleanup = onSchedule(
    {
      schedule: '0 1 * * *',
      timeZone: 'Europe/Berlin',
    },
    async (_event) => {
      const db = getFirestore();
      const snapshot = await db.collection('recipeSwipeFlags').get();

      if (snapshot.empty) {
        console.log('nightlySwipeFlagsCleanup: no documents found, nothing to clean up');
        return;
      }

      const now = Date.now();
      const expiredDocs = [];

      snapshot.forEach((docSnap) => {
        const data = docSnap.data() || {};
        const calculatedExpiresAt = data.calculatedExpiresAt;
        const calculatedExpiresAtMillis = calculatedExpiresAt?.toMillis?.();
        const isExpired =
          calculatedExpiresAt !== null &&
          calculatedExpiresAt !== undefined &&
          typeof calculatedExpiresAtMillis === 'number' &&
          calculatedExpiresAtMillis <= now;

        if (isExpired) {
          expiredDocs.push(docSnap);
        }
      });

      if (expiredDocs.length === 0) {
        console.log('nightlySwipeFlagsCleanup: no expired documents found');
        return;
      }

      let cleanedCount = 0;
      let batch = db.batch();
      let operationCount = 0;

      for (const docSnap of expiredDocs) {
        batch.update(docSnap.ref, {flag: null, expiresAt: null});
        operationCount += 1;
        if (operationCount >= 450) {
          await batch.commit();
          cleanedCount += operationCount;
          batch = db.batch();
          operationCount = 0;
        }
      }

      if (operationCount > 0) {
        await batch.commit();
        cleanedCount += operationCount;
      }

      console.log(`nightlySwipeFlagsCleanup: cleaned up ${cleanedCount} expired swipe flag document(s)`);
    },
);
