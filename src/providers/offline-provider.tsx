"use client";

import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { useIsRestoring, useQueryClient, type QueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { useAppUser } from "@/hooks/use-app-user";
import { useOnlineStatus } from "@/hooks/use-online-status";
import { usePendingMutations } from "@/hooks/use-pending-mutations";
import type { Lesson, LessonStatus, SubjectProgress } from "@/lib/api-types";
import { HIERARCHY_ROOT, hierarchyKeys as keys } from "@/lib/hierarchy-keys";
import { SW_SYNCED_MESSAGE } from "@/lib/offline/constants";
import { flushPendingMutations, type FlushSummary, type SyncedLesson } from "@/lib/offline/flush";
import { adjustSubjectProgress } from "@/lib/offline/offline-core";
import {
  ensurePendingMutationsLoaded,
  pendingMutationsForUser,
  refreshPendingMutations,
  retryFailedPendingMutations,
  subscribeQueueBroadcast,
} from "@/lib/offline/queue";

export interface OfflineContextValue {
  online: boolean;
  syncing: boolean;
  pendingCount: number;
  failedCount: number;
  authRequired: boolean;
  lastError: string | null;
  syncNow: () => Promise<void>;
  retryFailed: () => Promise<void>;
}

const OfflineContext = createContext<OfflineContextValue | null>(null);

export function useOfflineStatus(): OfflineContextValue {
  const value = useContext(OfflineContext);
  if (!value) throw new Error("useOfflineStatus must be used within OfflineProvider");
  return value;
}

interface RevisionQueueRow {
  id: string;
  status: LessonStatus;
}

function applySyncedLesson(queryClient: QueryClient, lesson: SyncedLesson): void {
  queryClient.setQueryData<Lesson>(keys.item("lesson", lesson.id), (old) =>
    old ? { ...old, status: lesson.status } : old
  );

  const listQueries = queryClient.getQueryCache().findAll({
    queryKey: [HIERARCHY_ROOT, "lesson", "children"],
  });
  for (const query of listQueries) {
    queryClient.setQueryData<Lesson[]>(query.queryKey, (old) =>
      old ? old.map((item) => (item.id === lesson.id ? { ...item, status: lesson.status } : item)) : old
    );
  }

  if (lesson.subjectId) {
    const subjectId = lesson.subjectId;
    queryClient.setQueryData<SubjectProgress[]>(keys.progress, (old) =>
      old ? adjustSubjectProgress(old, subjectId, lesson.baseStatus, lesson.status) : old
    );
  }

  queryClient.setQueryData<RevisionQueueRow[]>(keys.revisionQueue, (old) => {
    if (!old) return old;
    if (lesson.status === "revise" || lesson.status === "in_progress") {
      let found = false;
      const next = old.map((item) => {
        if (item.id !== lesson.id) return item;
        found = true;
        return { ...item, status: lesson.status };
      });
      return found ? next : old;
    }
    return old.filter((item) => item.id !== lesson.id);
  });
}

async function applyFlushSummary(queryClient: QueryClient, summary: FlushSummary): Promise<void> {
  if (summary.noteDocs.length > 0) {
    await Promise.all(
      summary.noteDocs.map(async (doc) => {
        const queryKey = keys.note(doc.scope, doc.scopeId, doc.kind);
        // A slow GET started before the sync would otherwise put the old text back.
        await queryClient.cancelQueries({ queryKey, exact: true });
        queryClient.setQueryData(queryKey, doc);
      })
    );
  }

  for (const lesson of summary.syncedLessons) applySyncedLesson(queryClient, lesson);

  if (summary.synced > 0 || summary.failed > 0) {
    void queryClient.invalidateQueries({ queryKey: [HIERARCHY_ROOT] });
  }
  if (summary.synced > 0) {
    toast.success(
      summary.synced === 1 ? "Synced 1 offline change" : `Synced ${summary.synced} offline changes`,
      { id: "offline-synced" }
    );
  }
  if (summary.failed > 0) {
    toast.error(
      summary.failed === 1
        ? "1 offline change couldn't be synced"
        : `${summary.failed} offline changes couldn't be synced`,
      { id: "offline-failed" }
    );
  }
}

interface SyncUiState {
  owner: string | undefined;
  authRequired: boolean;
  lastError: string | null;
}

const NEW_MUTATION_DEBOUNCE_MS = 1_200;

export function OfflineProvider({ children }: { children: React.ReactNode }) {
  const queryClient = useQueryClient();
  const isRestoring = useIsRestoring();
  const online = useOnlineStatus();
  const { user, isPending: userPending } = useAppUser();
  const userId = user?.id;
  const pending = usePendingMutations();

  const mine = useMemo(() => pendingMutationsForUser(pending, userId), [pending, userId]);
  // Queued edits outlive sign-out, so a signed-out visit still needs a sign-in prompt to sync them.
  const signedOutWithQueue = !userId && !userPending && pending.length > 0;
  const pendingCount = useMemo(
    () => (signedOutWithQueue ? pending.length : mine.filter((mutation) => mutation.status === "pending").length),
    [signedOutWithQueue, pending, mine]
  );
  const failedCount = useMemo(
    () => (signedOutWithQueue ? 0 : mine.filter((mutation) => mutation.status === "failed").length),
    [signedOutWithQueue, mine]
  );

  const [syncing, setSyncing] = useState(false);
  const [ui, setUi] = useState<SyncUiState>({ owner: undefined, authRequired: false, lastError: null });
  // State from a previous account is ignored instead of being reset from an effect.
  const ownedUi = ui.owner === userId ? ui : { authRequired: false, lastError: null };
  const authRequired = signedOutWithQueue || ownedUi.authRequired;
  const lastError = signedOutWithQueue ? null : ownedUi.lastError;

  const syncingRef = useRef(false);
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const mountedRef = useRef(true);
  const lastHandledRevisionRef = useRef(0);
  const nextRetryAtRef = useRef<number | null>(null);
  const pendingRef = useRef(pending);
  const authRequiredRef = useRef(authRequired);
  const syncRef = useRef<() => Promise<void>>(async () => {});

  useEffect(() => {
    pendingRef.current = pending;
  }, [pending]);
  useEffect(() => {
    authRequiredRef.current = authRequired;
  }, [authRequired]);

  const setUiFor = useCallback(
    (owner: string, patch: Partial<Pick<SyncUiState, "authRequired" | "lastError">>) => {
      setUi((prev) => {
        const base = prev.owner === owner ? prev : { owner, authRequired: false, lastError: null };
        return { ...base, ...patch };
      });
    },
    []
  );

  const clearTimer = useCallback(() => {
    if (timerRef.current !== null) {
      clearTimeout(timerRef.current);
      timerRef.current = null;
    }
  }, []);

  const runSync = useCallback(async () => {
    if (!userId || isRestoring) return;
    if (typeof navigator === "undefined" || !navigator.onLine) return;
    if (syncingRef.current) return;

    const activeUserId = userId;
    syncingRef.current = true;
    clearTimer();
    nextRetryAtRef.current = null;
    setSyncing(true);
    setUiFor(activeUserId, { authRequired: false });
    try {
      await ensurePendingMutationsLoaded();
      const summary = await flushPendingMutations({ userId: activeUserId });
      if (!mountedRef.current) return;
      if (summary.userId === activeUserId) {
        await applyFlushSummary(queryClient, summary);
        if (!mountedRef.current) return;
      }
      const hasError = summary.authRequired || summary.retryable || summary.failed > 0;
      setUiFor(activeUserId, {
        authRequired: summary.authRequired,
        lastError: hasError ? summary.lastError : null,
      });
      if (summary.authRequired) {
        toast.error("Sign in again to sync your offline changes.", { id: "offline-auth-required" });
      }
      if (summary.retryable && summary.retryAfterMs > 0) {
        nextRetryAtRef.current = Date.now() + summary.retryAfterMs;
        timerRef.current = setTimeout(() => {
          timerRef.current = null;
          void syncRef.current();
        }, summary.retryAfterMs);
      }
    } catch (error) {
      if (mountedRef.current) {
        setUiFor(activeUserId, {
          lastError: error instanceof Error ? error.message : "Could not sync offline changes.",
        });
      }
    } finally {
      syncingRef.current = false;
      if (mountedRef.current) setSyncing(false);
    }
  }, [userId, isRestoring, queryClient, clearTimer, setUiFor]);

  useEffect(() => {
    syncRef.current = runSync;
  }, [runSync]);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
      clearTimer();
    };
  }, [clearTimer]);

  // Switching accounts starts a fresh retry/scheduling state (visible state follows the owner).
  useEffect(() => {
    clearTimer();
    lastHandledRevisionRef.current = 0;
    nextRetryAtRef.current = null;
  }, [userId, clearTimer]);

  // A new local edit (or one queued by another tab) bumps its revision: try to sync it.
  useEffect(() => {
    if (!userId || isRestoring) return;
    if (mine.length === 0) {
      lastHandledRevisionRef.current = 0;
      return;
    }
    const maxRevision = mine.reduce((max, mutation) => Math.max(max, mutation.updatedAt), 0);
    if (maxRevision <= lastHandledRevisionRef.current) return;
    lastHandledRevisionRef.current = maxRevision;
    if (typeof navigator === "undefined" || !navigator.onLine || authRequiredRef.current) return;

    clearTimer();
    nextRetryAtRef.current = Date.now() + NEW_MUTATION_DEBOUNCE_MS;
    timerRef.current = setTimeout(() => {
      timerRef.current = null;
      void syncRef.current();
    }, NEW_MUTATION_DEBOUNCE_MS);
  }, [mine, userId, isRestoring, clearTimer]);

  // Connectivity changes and returning to the app retry pending work once backoff allows.
  useEffect(() => {
    if (typeof window === "undefined") return;

    const trySync = (ignoreAuth: boolean) => {
      if (!userId) return;
      if (!ignoreAuth && authRequiredRef.current) return;
      if (typeof navigator === "undefined" || !navigator.onLine) return;
      if (pendingMutationsForUser(pendingRef.current, userId).length === 0) return;
      const retryAt = nextRetryAtRef.current;
      if (retryAt !== null && Date.now() < retryAt) return;
      void syncRef.current();
    };
    const onOnline = () => {
      nextRetryAtRef.current = null;
      trySync(true);
    };
    const onFocus = () => trySync(false);
    const onVisibility = () => {
      if (document.visibilityState === "visible") trySync(false);
    };

    window.addEventListener("online", onOnline);
    window.addEventListener("focus", onFocus);
    document.addEventListener("visibilitychange", onVisibility);
    return () => {
      window.removeEventListener("online", onOnline);
      window.removeEventListener("focus", onFocus);
      document.removeEventListener("visibilitychange", onVisibility);
    };
  }, [userId]);

  // Queue changes made by other tabs or the service worker.
  useEffect(() => {
    return subscribeQueueBroadcast((kind) => {
      void refreshPendingMutations().then(() => {
        if (kind === "synced") void queryClient.invalidateQueries({ queryKey: [HIERARCHY_ROOT] });
      });
    });
  }, [queryClient]);

  // Background Sync completed by the service worker while this page was open.
  useEffect(() => {
    if (typeof navigator === "undefined" || !("serviceWorker" in navigator)) return;
    const onMessage = (event: MessageEvent) => {
      const data = event.data as { type?: string; summary?: FlushSummary } | null;
      if (!data || data.type !== SW_SYNCED_MESSAGE) return;
      void (async () => {
        await refreshPendingMutations();
        const summary = data.summary;
        if (!summary || !userId || summary.userId !== userId) return;
        await applyFlushSummary(queryClient, summary);
      })();
    };
    navigator.serviceWorker.addEventListener("message", onMessage);
    return () => navigator.serviceWorker.removeEventListener("message", onMessage);
  }, [queryClient, userId]);

  const syncNow = useCallback(async () => {
    if (typeof navigator !== "undefined" && !navigator.onLine) {
      if (userId) setUiFor(userId, { lastError: "You're offline." });
      return;
    }
    await syncRef.current();
  }, [userId, setUiFor]);

  const retryFailed = useCallback(async () => {
    if (!userId) return;
    try {
      await retryFailedPendingMutations(userId);
    } catch {
      // IndexedDB unavailable
    }
    await syncRef.current();
  }, [userId]);

  const value = useMemo<OfflineContextValue>(
    () => ({
      online,
      syncing,
      pendingCount,
      failedCount,
      authRequired,
      lastError,
      syncNow,
      retryFailed,
    }),
    [online, syncing, pendingCount, failedCount, authRequired, lastError, syncNow, retryFailed]
  );

  return <OfflineContext.Provider value={value}>{children}</OfflineContext.Provider>;
}
