import { useEffect } from 'react';
import { saveFcmToken } from '../utils/userManagement';
import { requestNotificationPermission, setupForegroundMessageListener, updateMessagingServiceWorker } from '../utils/pushNotifications';

/** Meldet dieses Gerät für Push-Nachrichten der angemeldeten Person an, nicht für Gäste */
export default function usePushAnmeldung({ id, isGuest }) {
  useEffect(() => {
    if (isGuest) return undefined;
    let beendet = false;
    let meldeAb = () => {};
    const beiRueckkehr = () => {
      if (document.visibilityState === 'visible') updateMessagingServiceWorker();
    };
    const richteEin = async () => {
      try {
        const token = await requestNotificationPermission();
        if (token) await saveFcmToken(id, token);
        if (beendet) return;
        meldeAb = setupForegroundMessageListener();
        document.addEventListener('visibilitychange', beiRueckkehr);
      } catch (error) {
        // Ohne Push läuft alles andere weiter
        console.warn('pushNotifications: init failed', error);
      }
    };
    richteEin();
    return () => {
      beendet = true;
      meldeAb();
      document.removeEventListener('visibilitychange', beiRueckkehr);
    };
  }, [id, isGuest]);
}
