/**
 * Firebase Cloud Messaging (Mitteilungen), getrennt von firebase.js: utils/pushNotifications.js lädt dieses
 * Modul nach, damit es den Start der App nicht aufhält (Tech-Check P24).
 */
import { getMessaging, isSupported } from 'firebase/messaging';
import { app } from './firebase';

// Als Promise, denn ob das Gerät Mitteilungen kann, steht erst nach einer Prüfung fest. null heißt: kann es
// nicht (z. B. Safari ohne installierte App).
const messagingPromise = isSupported()
  .then((supported) => (supported ? getMessaging(app) : null))
  .catch(() => null);

export { messagingPromise };
export { getToken, onMessage } from 'firebase/messaging';
