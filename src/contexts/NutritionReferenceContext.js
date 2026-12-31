import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { collection, doc, getDoc, getDocs, onSnapshot, limit, query } from 'firebase/firestore';
import { db } from '../firebase';
import { aboFehler } from '../utils/aboFehler';
import {
  NUTRITION_REFERENCE_FIELDS,
  NUTRITION_SOURCE_SUFFIX,
  parseNutritionReferenceBooleanFields,
  parseNutritionReferencePossibleUnits,
  parseNutritionReferenceStatus,
  parseNutritionReferenceValues,
  parseNutritionReferenceFallbackWeight,
  parseNutritionReferenceSynonyms,
} from '../utils/nutritionReferenceUtils';

const NutritionReferenceContext = createContext(null);
export const NUTRITION_REF_CACHE_KEY = 'nutrition_reference_cache';
export const NUTRITION_REF_CACHE_TTL_MS = 24 * 60 * 60 * 1000; // 24h

export function loadCachedRows() {
  try {
    const raw = localStorage.getItem(NUTRITION_REF_CACHE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object') return null;
    if (!Array.isArray(parsed.rows)) return null;
    // Eine leere Liste ist nie ein gültiger Cache: Sie entsteht nur, wenn ein Abruf
    // nichts geliefert hat (z. B. offline aus dem Firestore-Cache), und würde sonst
    // die Tabelle bis zu 24 h leer halten.
    if (parsed.rows.length === 0) return null;
    if (typeof parsed.cachedAt !== 'number') return null;
    const lastUpdatedAt = typeof parsed.lastUpdatedAt === 'number' ? parsed.lastUpdatedAt : null;
    return { rows: parsed.rows, cachedAt: parsed.cachedAt, lastUpdatedAt };
  } catch {
    return null;
  }
}

export function saveCachedRows(rows, lastUpdatedAt) {
  if (!Array.isArray(rows) || rows.length === 0) {
    clearNutritionReferenceCache();
    return;
  }
  try {
    localStorage.setItem(
      NUTRITION_REF_CACHE_KEY,
      JSON.stringify({
        rows,
        cachedAt: Date.now(),
        lastUpdatedAt: typeof lastUpdatedAt === 'number' ? lastUpdatedAt : null,
      })
    );
  } catch {
    // ignore storage errors
  }
}

export function clearNutritionReferenceCache() {
  try {
    localStorage.removeItem(NUTRITION_REF_CACHE_KEY);
  } catch {
    // ignore storage errors
  }
}

// So legte der Küchenbetrieb neue Zutaten bis zum 28.12.2026 an (Tech-Check A17): noch ohne Werte, also ohne Quelle.
const ALTE_QUELLE_OHNE_WERTE = 'auto-created';

function mapNutritionReferenceRows(snapshot) {
  return snapshot.docs
    .map((entry) => {
      const data = entry.data() || {};
      const fallbackWeight = parseNutritionReferenceFallbackWeight(data);
      const ingredientID = String(data.ingredientID || entry.id || '').trim();
      const synonyms = parseNutritionReferenceSynonyms(data);
      const displayName = String(data.displayName || data.Anzeigename || data.name || '').trim();

      // Read source-specific nutrition fields that are already stored in Firestore.
      const sourceSpecificFields = {};
      for (const src of Object.keys(NUTRITION_SOURCE_SUFFIX)) {
        const suffix = NUTRITION_SOURCE_SUFFIX[src];
        for (const field of NUTRITION_REFERENCE_FIELDS) {
          const fname = `${field}${suffix}`;
          const raw = data[fname];
          if (raw === '' || raw == null) continue;
          const numeric = Number(raw);
          if (Number.isFinite(numeric) && numeric >= 0) {
            sourceSpecificFields[fname] = numeric;
          }
        }
      }

      // Lazy migration: if no source-specific fields exist yet but the document
      // has flat nutrition values and a known source, populate in-memory so the
      // UI shows the correct sub-cell without requiring an explicit save first.
      const hasAnySourceSpecific = Object.keys(sourceSpecificFields).length > 0;
      if (!hasAnySourceSpecific) {
        const src = data.source || '';
        const suffix = NUTRITION_SOURCE_SUFFIX[src];
        if (suffix) {
          for (const field of NUTRITION_REFERENCE_FIELDS) {
            const raw = data[field];
            if (raw === '' || raw == null) continue;
            const numeric = Number(raw);
            if (Number.isFinite(numeric) && numeric >= 0) {
              sourceSpecificFields[`${field}${suffix}`] = numeric;
            }
          }
        }
      }

      return {
        id: entry.id,
        ingredientID,
        displayName,
        nutritionFamily: data.nutritionFamily || data.family || '',
        seasonalFamily: data.seasonalFamily || '',
        category: data.category || '',
        status: parseNutritionReferenceStatus(data),
        approvedAt: data.approvedAt ?? null,
        source: data.source === ALTE_QUELLE_OHNE_WERTE ? '' : data.source || '',
        searchTerm: data.searchTerm || '',
        AI_Gemini_Error: data.AI_Gemini_Error || '',
        nutritionSetActual: Array.isArray(data.nutritionSetActual) ? data.nutritionSetActual : [],
        nutritionSetOutdated: Array.isArray(data.nutritionSetOutdated) ? data.nutritionSetOutdated : [],
        recalc: typeof data.recalc === 'boolean' ? data.recalc : false,
        recalcDate: data.recalcDate ?? null,
        ...parseNutritionReferenceBooleanFields(data),
        synonyms,
        possibleUnits: parseNutritionReferencePossibleUnits(data),
        name: displayName || synonyms[0] || data.name || '',
        ...(fallbackWeight != null ? { defaultAmountG: fallbackWeight } : {}),
        ...parseNutritionReferenceValues(data),
        ...sourceSpecificFields,
      };
    })
    .sort((a, b) => (a.ingredientID || '').localeCompare(b.ingredientID || '', 'de', { sensitivity: 'base' }));
}

export const NUTRITION_REF_OFFLINE_ERROR = 'Die Nährwert-Referenzen konnten nicht vom Server geladen werden (offline?).';

// Rund 500 Zutaten (Dezember 2026); die Grenze schützt vor einem Ausreißer.
const MAX_REFERENZEN = 5000;

async function fetchNutritionReferenceRows() {
  const snapshot = await getDocs(query(collection(db, 'nutritionReferences'), limit(MAX_REFERENZEN)));
  // Ohne Verbindung beantwortet Firestore getDocs aus dem lokalen Cache – ist der leer,
  // kommt eine leere Liste ohne Fehler zurück. Das ist kein „keine Einträge“, sondern ein Ladefehler.
  const vomServer = !snapshot.metadata?.fromCache;
  if (snapshot.docs.length === 0 && !vomServer) {
    throw new Error(NUTRITION_REF_OFFLINE_ERROR);
  }
  return { rows: mapNutritionReferenceRows(snapshot), vomServer };
}

// Zeilen aus dem lokalen Firestore-Cache sind brauchbar, aber womöglich alt: Merken mit dem neuen Zeitstempel
// hieße, dass die nächsten Starte sie für aktuell halten.
function merkeZeilen({ rows, vomServer }, updatedAt) {
  if (vomServer) saveCachedRows(rows, updatedAt);
}

function describeLoadError(error) {
  return String(error?.message || '').trim() || 'Unbekannter Fehler.';
}

async function fetchNutritionReferenceLastUpdatedAt() {
  try {
    const snap = await getDoc(doc(db, 'appConfig', 'nutritionReferences'));
    if (snap.exists()) {
      const ts = snap.data()?.lastUpdatedAt;
      return ts?.toMillis ? ts.toMillis() : (typeof ts === 'number' ? ts : null);
    }
  } catch { /* ignore */ }
  return null;
}

export function NutritionReferenceProvider({ children, enabled = true }) {
  const [rows, setRows] = useState([]);
  const [loading, setLoading] = useState(enabled);
  const [lastUpdatedAt, setLastUpdatedAt] = useState(null);
  const [error, setError] = useState(null);
  const lastUpdatedAtRef = useRef(null);

  useEffect(() => {
    lastUpdatedAtRef.current = lastUpdatedAt;
  }, [lastUpdatedAt]);

  const reload = useCallback(async ({ throwOnError = false } = {}) => {
    if (!enabled) {
      setRows([]);
      setLoading(false);
      return [];
    }

    clearNutritionReferenceCache();
    setLoading(true);
    try {
      const [loaded, updatedAt] = await Promise.all([
        fetchNutritionReferenceRows(),
        fetchNutritionReferenceLastUpdatedAt(),
      ]);
      setRows(loaded.rows);
      setLastUpdatedAt(updatedAt);
      setError(null);
      merkeZeilen(loaded, updatedAt);
      return loaded.rows;
    } catch (error) {
      console.error('Fehler beim Laden der Nährwert-Referenzen:', error);
      setError(describeLoadError(error));
      setRows([]);
      if (throwOnError) {
        throw error;
      }
      return [];
    } finally {
      setLoading(false);
    }
  }, [enabled]);

  useEffect(() => {
    let isMounted = true;

    if (!enabled) {
      setRows([]);
      setLoading(false);
      return undefined;
    }

    setLoading(true);

    const run = async () => {
      try {
        const updatedAt = await fetchNutritionReferenceLastUpdatedAt();
        const cached = loadCachedRows();
        const cachedLastUpdatedAt = cached?.lastUpdatedAt;
        const cacheIsFresh = cached && (Date.now() - cached.cachedAt) < NUTRITION_REF_CACHE_TTL_MS;
        const cacheIsCurrent = updatedAt === null
          || (typeof cachedLastUpdatedAt === 'number' && cachedLastUpdatedAt >= updatedAt);
        if (cacheIsFresh && cacheIsCurrent) {
          if (isMounted) {
            setRows(cached.rows);
            setLastUpdatedAt(updatedAt);
            setError(null);
          }
          return;
        }

        const loaded = await fetchNutritionReferenceRows();
        merkeZeilen(loaded, updatedAt);
        if (isMounted) {
          setRows(loaded.rows);
          setLastUpdatedAt(updatedAt);
          setError(null);
        }
      } catch (error) {
        console.error('Fehler beim Laden der Nährwert-Referenzen:', error);
        if (isMounted) {
          setRows([]);
          setError(describeLoadError(error));
        }
      } finally {
        if (isMounted) {
          setLoading(false);
        }
      }
    };

    run();

    return () => {
      isMounted = false;
    };
  }, [enabled]);

  // Live guard against stale sessions: nutritionReferences is only fetched once per
  // session above, so a change saved elsewhere (another tab, another device) would
  // otherwise never reach an already-open session. onNutritionReferenceChanged (Cloud
  // Function) bumps this tiny marker doc on every write to the collection; watching it
  // is far cheaper than watching the whole collection and lets us refetch only when
  // something actually changed.
  useEffect(() => {
    if (!enabled) return undefined;

    let isMounted = true;
    let isFirstSnapshot = true;
    let unsubscribe = () => {};

    try {
      unsubscribe = onSnapshot(
        doc(db, 'appConfig', 'nutritionReferences'),
        (snap) => {
          if (isFirstSnapshot) {
            // The mount-time load above already handles the initial fetch/cache check.
            isFirstSnapshot = false;
            return;
          }

          const ts = snap.exists() ? snap.data()?.lastUpdatedAt : null;
          const updatedAt = ts?.toMillis ? ts.toMillis() : (typeof ts === 'number' ? ts : null);
          if (updatedAt == null) return;
          if (lastUpdatedAtRef.current != null && updatedAt <= lastUpdatedAtRef.current) return;

          fetchNutritionReferenceRows()
            .then((loaded) => {
              if (!isMounted) return;
              merkeZeilen(loaded, updatedAt);
              setRows(loaded.rows);
              setLastUpdatedAt(updatedAt);
              setError(null);
            })
            .catch((error) => {
              console.error('Fehler beim Live-Aktualisieren der Nährwert-Referenzen:', error);
            });
        },
        aboFehler('appConfig', (error) => {
          console.error('Nährwert-Referenzen Live-Listener fehlgeschlagen:', error);
        })
      ) || (() => {});
    } catch (error) {
      console.error('Nährwert-Referenzen Live-Listener konnte nicht gestartet werden:', error);
    }

    return () => {
      isMounted = false;
      unsubscribe();
    };
  }, [enabled]);

  const value = useMemo(
    () => ({
      rows,
      loading,
      error,
      reload,
      lastUpdatedAt,
    }),
    [rows, loading, error, reload, lastUpdatedAt]
  );

  return <NutritionReferenceContext.Provider value={value}>{children}</NutritionReferenceContext.Provider>;
}

export function useNutritionReference() {
  const context = useContext(NutritionReferenceContext);

  if (!context) {
    throw new Error('useNutritionReference muss innerhalb eines NutritionReferenceProvider verwendet werden.');
  }

  return context;
}

/** Wie useNutritionReference, liefert ohne Provider aber null statt zu werfen. */
export function useOptionalNutritionReference() {
  return useContext(NutritionReferenceContext);
}
