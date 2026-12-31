import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { deleteField } from 'firebase/firestore';
import {
  addRecipe,
  aktualisiereOffenenImport,
  deleteRecipe,
  subscribeToTempRecipes,
} from '../utils/recipeFirestore';
import { MAX_IMPORT_FOTOS, importFotoAnzahl, importFotosPassen, ladeImportFotos } from '../utils/importFotosFirestore';
import { erstelleJobSchreiber } from '../utils/importJobSchreiber';
import { zeigeHinweis } from '../utils/hinweis';
import useUndoableDelete from '../hooks/useUndoableDelete';
import { useSprache, useTexte } from './SpracheContext';
import importFortschrittTexte from '../i18n/texte/importFortschritt';

const RecipeImportQueueContext = createContext(null);

const noopQueue = {
  jobs: [],
  reviewRecipes: [],
  deleteBanners: [],
  enqueueImportJob: () => undefined,
  dismissJob: () => {},
  restartJob: () => {},
  cancelJob: () => {},
  undoDelete: () => {},
};

// Was für einen Neustart gespeichert wird: importSource im Rezept und daneben verkleinerte Kopien der
// Fotos (importFotosFirestore.js). Im Rezept steht nur ihre Zahl (fotos), denn das Rezept laden alle
// Mitglieder, und ein Dokument fasst höchstens 1 MB (Tech-Check S44, F34). Der laufende Versuch nutzt
// die Originale, nur ein Neustart die Kopien.
//
// Scheitert die Verkleinerung auch nur eines Bildes, gibt es keinen Schnappschuss: Das Original wird nie
// gespeichert (mit EXIF samt GPS), und ohne das Bild ergäbe ein Neustart ein anderes Rezept. Der laufende
// Import nutzt die Bilder trotzdem; neu starten lässt er sich dann nicht (canRestart: false).
const OHNE_SCHNAPPSCHUSS = { importSource: null, fotos: [] };

// Das Verkleinern lädt erst mit dem ersten Import, der Fotos hat: imageUtils.js ist groß und wird beim Start der App
// nicht gebraucht (Tech-Check P24, src/startBundlePolicy.test.js). Lädt es nicht, gilt dasselbe wie bei einem Bild,
// das sich nicht verkleinern lässt.
const ladeBildwerkzeug = () => import('../utils/imageUtils');

async function buildImportSourceSnapshot(source) {
  if (!source) return OHNE_SCHNAPPSCHUSS;
  const { images, ...importSource } = source;
  if (!Array.isArray(images) || images.length === 0) return { importSource, fotos: [] };
  if (images.length > MAX_IMPORT_FOTOS) return OHNE_SCHNAPPSCHUSS;
  try {
    const { compressAlsJpeg } = await ladeBildwerkzeug();
    const fotos = await Promise.all(images.map((img) => compressAlsJpeg(img, 1000, 1400, 0.5)));
    if (!importFotosPassen(fotos)) return OHNE_SCHNAPPSCHUSS;
    return { importSource: { ...importSource, fotos: fotos.length }, fotos };
  } catch {
    return OHNE_SCHNAPPSCHUSS;
  }
}

// Fotos für einen Neustart. Importe von vor der Umstellung tragen sie noch selbst (images).
const fotosFuerNeustart = (source, jobId) => (
  importFotoAnzahl(source) > 0 ? ladeImportFotos(jobId, source) : (source.images || [])
);

// Reconstructs the `run` function an import job was originally queued with,
// from its persisted importSource — used to restart a job that is stuck
// waiting (e.g. its owning tab was closed/reloaded before it could finish).
// `run` receives (onProgress, jobMeta) — see processQueue below for how
// jobMeta ({jobId, authorId}) is supplied on every attempt, fresh or
// restarted, so the underlying Cloud Function call can finalize the job
// directly in Firestore and survive this tab being closed again.
//
// Die Runner (und mit ihnen Web-Import, KI-OCR und Parser, ~45 kB) werden erst beim
// tatsächlichen Start eines Imports nachgeladen, nicht mit dem Start-Bundle (Tech-Check P2).
const loadRunners = () => import('../utils/importRunners');

// Titel eines Imports in der geltenden Sprache; das Wörterbuch dazu lädt ebenfalls erst hier (Tech-Check P24)
const titelAnzeige = (title, sprache) => (
  import('../utils/importAnzeige').then(({ importTextIn }) => importTextIn(title, sprache), () => title)
);

function buildRunFromSource(source) {
  if (!source) return null;
  switch (source.type) {
    case 'web':
      return async (onProgress, jobMeta) => (await loadRunners()).runWebImport(source.url, source.authorId, onProgress, jobMeta);
    case 'universal':
      return async (onProgress, jobMeta) => {
        const images = await fotosFuerNeustart(source, jobMeta.jobId);
        return (await loadRunners()).runUniversalImport({ images, text: source.text, url: source.url }, onProgress, jobMeta);
      };
    case 'photo':
      return async (onProgress, jobMeta) => {
        const images = await fotosFuerNeustart(source, jobMeta.jobId);
        return (await loadRunners()).runPhotoScanImport(images, source.language, onProgress, jobMeta);
      };
    default:
      return null;
  }
}

// Progress-only Firestore writes are throttled to this interval so a fast
// OCR/screenshot progress callback (which can fire many times per second)
// doesn't turn into a Firestore write per tick. Status changes (queued →
// processing → error) and the final 100% always write immediately.
const PROGRESS_WRITE_INTERVAL_MS = 1000;

// A job whose importHeartbeatAt is older than this is considered orphaned —
// its owning tab was closed/reloaded/backgrounded before finishing — and
// becomes eligible for automatic recovery (see the orphan-recovery effect
// below). Comfortably above HEARTBEAT_INTERVAL_MS so a tab that's still
// alive and actively processing never gets pre-empted by another tab.
const STALE_JOB_MS = 60000;

// While a job is actively running in this tab, its importHeartbeatAt is
// refreshed on this interval — independent of progress updates — so a job
// stuck on a long silent network call (e.g. a slow screenshot capture) still
// reads as "alive" to other tabs instead of being treated as orphaned.
const HEARTBEAT_INTERVAL_MS = 20000;

const PENDING_STATUSES = ['queued', 'processing', 'error'];
const isPendingImport = (tempRecipe) => PENDING_STATUSES.includes(tempRecipe.importStatus);

/**
 * Runs recipe-import recognition (web import, AI photo OCR, ...) as a
 * sequential background queue: enqueueImportJob() takes an async `run`
 * function that resolves to a recipe object (no id yet).
 *
 * Rather than a separate job-tracking collection, each queued import is a
 * normal isTemp recipe document (the same one used for the "Neues Rezept
 * hinzufügen" review queue, see subscribeToTempRecipes), created up front
 * with importStatus:'queued'/'processing'/'error' and importProgress. Once
 * the recognition resolves, that same document is updated in place with the
 * real recipe fields and the import* fields are cleared, at which point it
 * naturally becomes a normal pending-review item. This keeps job status and
 * review queue on one Firestore listener, synced across every open session
 * (tab/device) of the user — not just the one running the import.
 *
 * Jobs are processed one at a time (FIFO) so multiple queued imports don't
 * race each other or blow through OCR rate limits.
 */
export function RecipeImportQueueProvider({ userId, children }) {
  const [tempRecipes, setTempRecipes] = useState([]);
  const queueRef = useRef([]);
  const processingRef = useRef(false);
  const lastProgressWriteRef = useRef({});
  // Ids whose in-flight/queued run() result should be discarded instead of
  // written to Firestore once it settles — set by cancelJob() and by
  // restartJob() when it supersedes an attempt that's already running.
  // There is no AbortController threaded through the import runners (OCR /
  // screenshot / AI calls), so a "cancel" can't actually stop the network
  // work in flight; it only makes sure the stale result is never persisted.
  const cancelledJobsRef = useRef(new Set());
  // CLAUDE.md: every delete acts immediately + a 6s "Rückgängig" snackbar;
  // the row disappears from `jobs` right away, the underlying Firestore
  // delete only runs once the undo window passes unconfirmed.
  const { banners: deleteBanners, pendingKeys: pendingDeleteKeys, scheduleDelete, undoDelete } = useUndoableDelete();
  // Meldungen der Rückgängig-Leiste in der geltenden Sprache (Mehrsprachigkeit PR 6i); Titel und Fehler der
  // Jobs bleiben deutsch gespeichert und werden beim Anzeigen übersetzt (importTextAnzeige)
  const t = useTexte(importFortschrittTexte);
  const { sprache } = useSprache();

  useEffect(() => {
    const unsubscribe = subscribeToTempRecipes(userId, setTempRecipes);
    return unsubscribe;
  }, [userId]);

  const jobs = useMemo(() => tempRecipes
    .filter(isPendingImport)
    .filter((r) => !pendingDeleteKeys.has(r.id))
    .map((r) => ({
      id: r.id,
      label: r.title,
      status: r.importStatus,
      progress: r.importProgress || 0,
      error: r.importError,
      canRestart: Boolean(r.importSource),
    })), [tempRecipes, pendingDeleteKeys]);

  const reviewRecipes = useMemo(
    () => tempRecipes.filter((r) => !isPendingImport(r)),
    [tempRecipes]
  );

  // Schreibvorgänge eines Jobs: einer nach dem anderen, jeweils nur solange das
  // Rezept noch ein unfertiger Import ist (Tech-Check F26, importJobSchreiber.js).
  const [writeJob] = useState(() => erstelleJobSchreiber(
    (jobId, patch, options) => aktualisiereOffenenImport(jobId, patch, options)
  ));

  // Start, Lebenszeichen, Fortschritt, Neustart und Fehler: nur solange der Job
  // läuft oder gescheitert ist (importStatus gesetzt), nie in ein bestätigtes
  // Rezept und nie in ein Ergebnis, das der Server schon geschrieben hat.
  const patchJob = useCallback((jobId, patch) => {
    writeJob(jobId, patch).catch((error) => {
      console.error('Fehler beim Aktualisieren des Import-Jobs:', error);
    });
  }, [writeJob]);

  const patchProgress = useCallback((jobId, progress, label) => {
    const clamped = Math.max(0, Math.min(100, Math.round(progress || 0)));
    const now = Date.now();
    const lastWrite = lastProgressWriteRef.current[jobId] || 0;
    if (clamped < 100 && !label && now - lastWrite < PROGRESS_WRITE_INTERVAL_MS) {
      return;
    }
    lastProgressWriteRef.current[jobId] = now;
    patchJob(jobId, { importProgress: clamped, ...(label ? { title: label } : {}) });
  }, [patchJob]);

  const processQueue = useCallback(async () => {
    if (processingRef.current) return;
    processingRef.current = true;
    try {
      while (queueRef.current.length > 0) {
        const job = queueRef.current[0];
        if (cancelledJobsRef.current.has(job.id)) {
          cancelledJobsRef.current.delete(job.id);
          queueRef.current.shift();
          continue;
        }
        patchJob(job.id, { importStatus: 'processing', importHeartbeatAt: Date.now() });
        const heartbeatInterval = setInterval(() => {
          patchJob(job.id, { importHeartbeatAt: Date.now() });
        }, HEARTBEAT_INTERVAL_MS);
        try {
          const recipe = await job.run(
            (progress, label) => patchProgress(job.id, progress, label),
            { jobId: job.id, authorId: job.userId },
          );
          if (cancelledJobsRef.current.has(job.id)) {
            // Cancelled (or superseded by a restart) while running — the
            // recognition finished, but nobody is waiting on this result
            // anymore, so don't persist it.
            cancelledJobsRef.current.delete(job.id);
          } else {
            // Das Ergebnis darf ein Server-Ergebnis ergänzen, solange das Rezept
            // nicht bestätigt ist (nurLaufend: false, siehe istOffenerImport);
            // ist es schon bestätigt oder verworfen, wird nichts geschrieben.
            await writeJob(job.id, {
              ...recipe,
              ...job.context,
              // Matches the previous addRecipe(..., job.userId) behavior: the
              // doc's owner is always whoever queued the job, regardless of
              // any authorId the parsed recipe itself may carry (e.g. an
              // Instagram caption's author).
              authorId: job.userId,
              isTemp: true,
              importStatus: deleteField(),
              importProgress: deleteField(),
              importHeartbeatAt: deleteField(),
            }, { nurLaufend: false });
          }
          delete lastProgressWriteRef.current[job.id];
        } catch (error) {
          if (cancelledJobsRef.current.has(job.id)) {
            cancelledJobsRef.current.delete(job.id);
          } else {
            console.error('Hintergrund-Import fehlgeschlagen:', error);
            patchJob(job.id, { importStatus: 'error', importError: error?.message || 'Import fehlgeschlagen' });
          }
        } finally {
          clearInterval(heartbeatInterval);
          queueRef.current.shift();
        }
      }
    } finally {
      processingRef.current = false;
    }
  }, [patchJob, patchProgress, writeJob]);

  const enqueueImportJob = useCallback(({ label, run, context = {}, userId: jobUserId, source = null }) => {
    const title = label || 'Rezept-Import';
    buildImportSourceSnapshot(source).then(({ importSource, fotos }) => (
      addRecipe(
        {
          title,
          isTemp: true,
          importStatus: 'queued',
          importProgress: 0,
          importHeartbeatAt: Date.now(),
          ...context,
          ...(importSource ? { importSource } : {}),
        },
        jobUserId,
        { importFotos: fotos }
      )
    )).then((created) => {
      queueRef.current.push({ id: created.id, run, context, userId: jobUserId });
      processQueue();
    }).catch(async (error) => {
      // Der Dialog ist schon zu: Ohne Hinweis verschwände der Import spurlos (Tech-Check F34)
      console.error('Fehler beim Anlegen des Import-Jobs:', error);
      zeigeHinweis(t('nichtGestartet', { name: await titelAnzeige(title, sprache) }), { art: 'fehler' });
    });
  }, [processQueue, t, sprache]);

  const dismissJob = useCallback((id, label) => {
    scheduleDelete({
      key: id,
      message: t('verworfen', { name: label || t('import') }),
      onConfirm: () => {
        // Fehlgeschlagene Importe zählt das Import-Protokoll ohne Personenbezug in den Functions
        // (functions/shared/importProtokoll.js, Paket 4, PR 3); die App schreibt dafür nichts mehr.
        deleteRecipe(id).catch((error) => {
          console.error('Fehler beim Verwerfen des Import-Jobs:', error);
        });
      },
      onUndo: () => {},
    });
  }, [scheduleDelete, t]);

  // Cancels a queued or actively running job: it disappears from the list
  // immediately and, if the job is mid-run, its eventual result is discarded
  // by processQueue right away instead of being written back (see
  // cancelledJobsRef above — there's no way to actually abort the in-flight
  // OCR/screenshot call itself). The temp-recipe doc itself is only deleted
  // once the undo window passes; undoing puts the job back in the run
  // discard-list so a still-in-flight attempt resumes being honored.
  const cancelJob = useCallback((id, label) => {
    cancelledJobsRef.current.add(id);
    scheduleDelete({
      key: id,
      message: t('abgebrochen', { name: label || t('import') }),
      onConfirm: () => {
        deleteRecipe(id).catch((error) => {
          console.error('Fehler beim Abbrechen des Import-Jobs:', error);
        });
      },
      onUndo: () => {
        cancelledJobsRef.current.delete(id);
      },
    });
  }, [scheduleDelete, t]);

  // Requeues a job from its persisted importSource — shared by the manual
  // "Neu starten" button (restartJob) and the orphan-recovery effect below.
  // Restarting a 'processing' job supersedes its current attempt
  // (cancelledJobsRef makes sure the stale result is discarded) and queues a
  // fresh one behind it.
  const queueRestart = useCallback((tempRecipe) => {
    const run = buildRunFromSource(tempRecipe.importSource);
    if (!run) return;

    // Only mark the old attempt cancelled if one is actually still
    // queued/in-flight in *this* tab's queueRef — e.g. restarting an
    // 'error' job, or recovering a job orphaned by a different tab, has
    // nothing of this tab's own to supersede, and flagging its id here
    // would wrongly cause the freshly-queued attempt below to be discarded
    // by the very first "is this cancelled?" check in processQueue.
    if (queueRef.current.some((job) => job.id === tempRecipe.id)) {
      cancelledJobsRef.current.add(tempRecipe.id);
    }
    patchJob(tempRecipe.id, { importStatus: 'queued', importProgress: 0, importHeartbeatAt: Date.now(), importError: deleteField() });
    queueRef.current.push({ id: tempRecipe.id, run, context: {}, userId: tempRecipe.authorId });
    processQueue();
  }, [patchJob, processQueue]);

  // Restarts a waiting/failed/running job from its persisted importSource —
  // this is what makes a job stuck in 'queued'/'error' (e.g. because the tab
  // that queued it was closed or reloaded, dropping the in-memory queue)
  // worth recovering from, instead of only being dismissable.
  const restartJob = useCallback((id) => {
    const tempRecipe = tempRecipes.find((r) => r.id === id);
    if (!tempRecipe || !tempRecipe.importSource) return;
    queueRestart(tempRecipe);
  }, [tempRecipes, queueRestart]);

  // Auto-recovers jobs orphaned by a tab that closed/reloaded/was
  // backgrounded before finishing: on every Firestore update (including the
  // first one after mount), any pending job that isn't tracked in *this*
  // tab's queueRef and whose heartbeat has gone stale is requeued here,
  // exactly like clicking "Neu starten" — without requiring the user to
  // notice and click it. 'error' jobs are left alone (the user decides via
  // the existing restart/dismiss actions); jobs without an importSource
  // can't be rebuilt at all. Jobs still legitimately being worked on by
  // another live tab keep a fresh heartbeat and are skipped.
  // Shortcut jobs are left to the server: their Cloud Function never refreshes
  // the heartbeat while it runs (recoverStuckImportJobs is their recovery), so
  // a slow one, or a stale offline-cache copy of one that already finished,
  // looked orphaned here. The restart then put a finished recipe back to
  // 'queued' and analysed it a second time, right after its "bereit zur
  // Prüfung" push had gone out, and tapping that push found no recipe to open.
  useEffect(() => {
    const now = Date.now();
    tempRecipes.forEach((tempRecipe) => {
      if (!isPendingImport(tempRecipe) || tempRecipe.importStatus === 'error') return;
      if (!tempRecipe.importSource) return;
      if (tempRecipe.importOrigin === 'shortcut') return;
      if (queueRef.current.some((job) => job.id === tempRecipe.id)) return;
      const heartbeat = tempRecipe.importHeartbeatAt || 0;
      if (now - heartbeat < STALE_JOB_MS) return;
      queueRestart(tempRecipe);
    });
  }, [tempRecipes, queueRestart]);

  const value = useMemo(
    () => ({ jobs, reviewRecipes, deleteBanners, enqueueImportJob, dismissJob, restartJob, cancelJob, undoDelete }),
    [jobs, reviewRecipes, deleteBanners, enqueueImportJob, dismissJob, restartJob, cancelJob, undoDelete]
  );

  return (
    <RecipeImportQueueContext.Provider value={value}>
      {children}
    </RecipeImportQueueContext.Provider>
  );
}

/**
 * Reads the shared import queue. Safe to call even when no
 * RecipeImportQueueProvider is mounted (e.g. pre-login screens that still
 * render <Header>) — falls back to an inert, always-empty queue.
 */
export function useRecipeImportQueue() {
  const context = useContext(RecipeImportQueueContext);
  return context || noopQueue;
}
