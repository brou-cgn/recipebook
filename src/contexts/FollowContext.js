import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { subscribeMyFollows, requestToFollow, stopFollowing } from '../utils/followFirestore';
import UndoSnackbar from '../components/UndoSnackbar';
import { useTexte } from './SpracheContext';
import { erkannterText } from '../i18n/texte';
import netzwerkTexte, { FOLGEN_MELDUNGEN } from '../i18n/texte/netzwerk';

// Eigene ausgehende Follows (Vorhaben docs/vorhaben/follow.md, PR 4). Ohne Provider
// oder ohne Freischaltung ist `enabled` false: Folgen-Buttons rendern dann nichts.
const INERT = { enabled: false, userId: null, statusOf: () => null, request: async () => {}, openProfile: null };
const FollowContext = createContext(INERT);

const NOTICE_MS = 6000;

export function FollowProvider({ userId, enabled, onOpenProfile, children }) {
  const active = Boolean(userId && enabled);
  const [statuses, setStatuses] = useState({});
  const [notice, setNotice] = useState(null);
  const timerRef = useRef(null);
  // Hinweise nach einer Anfrage in der geltenden Sprache (Mehrsprachigkeit PR 6s)
  const t = useTexte(netzwerkTexte);

  useEffect(() => {
    if (!active) {
      setStatuses({});
      return undefined;
    }
    return subscribeMyFollows(userId, setStatuses, () => setStatuses({}));
  }, [active, userId]);

  useEffect(() => () => clearTimeout(timerRef.current), []);

  const showNotice = useCallback((next) => {
    clearTimeout(timerRef.current);
    setNotice(next);
    timerRef.current = setTimeout(() => setNotice(null), NOTICE_MS);
  }, []);

  const request = useCallback(async (followeeId, name) => {
    try {
      await requestToFollow(followeeId);
      showNotice({
        message: t('anfrageGesendet', { name }),
        undo: async () => {
          setNotice(null);
          try {
            await stopFollowing(userId, followeeId);
          } catch (err) {
            console.error('Anfrage zurückziehen fehlgeschlagen:', err);
          }
        },
      });
    } catch (err) {
      console.error('Follow-Anfrage fehlgeschlagen:', err);
      // Deutsche Meldung der Function über ihren Schlüssel (FOLGEN_MELDUNGEN), sonst, wie sie kommt
      showNotice({
        message: err?.message ? erkannterText(netzwerkTexte, err.message, FOLGEN_MELDUNGEN, t) : t('anfrageFehler'),
      });
    }
  }, [userId, showNotice, t]);

  const value = useMemo(() => ({
    enabled: active,
    userId,
    statusOf: (id) => statuses[id] || null,
    request,
    openProfile: onOpenProfile || null,
  }), [active, userId, statuses, request, onOpenProfile]);

  return (
    <FollowContext.Provider value={value}>
      {children}
      {notice && <UndoSnackbar art={notice.undo ? 'zurueck' : 'fehler'} dauer={NOTICE_MS} message={notice.message} onUndo={notice.undo} />}
    </FollowContext.Provider>
  );
}

export const useFollow = () => useContext(FollowContext);
