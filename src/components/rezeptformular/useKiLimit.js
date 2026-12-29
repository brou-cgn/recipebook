import { useEffect, useState } from 'react';
import { getUserAiOcrScanCount } from '../../utils/userManagement';

const JE_TAG = { admin: 1000, moderator: 50 };
const JE_TAG_SONST = 20;

/**
 * Hat jemand sein Tageslimit für KI-Importe erreicht? Die Grenze selbst zieht der Server (functions/shared/rateLimit.js); hier sperrt sie nur
 * die Knöpfe.
 * @param {object} [currentUser]
 * @param {boolean} gefragt - gibt es solche Knöpfe überhaupt?
 */
export default function useKiLimit(currentUser, gefragt) {
  const limit = JE_TAG[currentUser?.role] ?? JE_TAG_SONST;
  const id = gefragt ? currentUser?.id : undefined;
  const [verbraucht, setVerbraucht] = useState(0);
  useEffect(() => {
    if (!id) return undefined;
    let aktiv = true;
    const frage = async () => {
      const anzahl = await getUserAiOcrScanCount(id);
      if (aktiv) setVerbraucht(anzahl);
    };
    frage();
    return () => {
      aktiv = false;
    };
  }, [id]);
  return { limit, erreicht: verbraucht >= limit };
}
