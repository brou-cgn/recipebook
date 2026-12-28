/**
 * Firebase Storage, getrennt von firebase.js: Die App braucht es erst, wenn jemand ein Foto hochlädt oder
 * entfernt, also nie beim Start (Tech-Check P24).
 */
import { getStorage, connectStorageEmulator } from 'firebase/storage';
import { app } from './firebase';

const storage = getStorage(app);

// Lokale Emulatoren wie in firebase.js
if (process.env.REACT_APP_USE_EMULATORS === 'true') {
  connectStorageEmulator(storage, '127.0.0.1', 9199);
}

export { storage };
