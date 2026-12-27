import { openDB, type DBSchema, type IDBPDatabase } from "idb";
import type { LessonStatus } from "../api-types";
import {
  OFFLINE_DB_NAME,
  OFFLINE_DB_VERSION,
  QUEUE_CHANNEL,
} from "./constants";
import {
  lessonStatusMutationKey,
  noteMutationKey,
  type NoteSaveInput,
} from "./offline-core";

export interface PendingMutationBase {
  key: string;
  userId: string;
  /** Monotonic per-key revision used for compare-and-delete while syncing. */
  updatedAt: number;
  enqueuedAt: number;
  attempts: number;
  lastError: string | null;
  status: "pending" | "failed";
}

export interface PendingNoteSave extends PendingMutationBase {
  type: "note.save";
  payload: NoteSaveInput;
}

export interface PendingLessonStatus extends PendingMutationBase {
  type: "lesson.status";
  payload: {
    id: string;
    status: LessonStatus;
    baseStatus: LessonStatus;
    subjectId?: string;
  };
}

export type PendingMutation = PendingNoteSave | PendingLessonStatus;

interface OfflineDB extends DBSchema {
  mutations: {
    key: string;
    value: PendingMutation;
    indexes: { "by-user": string };
  };
  kv: {
    key: string;
    value: unknown;
  };
}

let dbPromise: Promise<IDBPDatabase<OfflineDB>> | null = null;

export function getOfflineDB(): Promise<IDBPDatabase<OfflineDB>> {
  if (typeof indexedDB === "undefined") {
    return Promise.reject(new Error("IndexedDB is not available"));
  }
  dbPromise ??= openDB<OfflineDB>(OFFLINE_DB_NAME, OFFLINE_DB_VERSION, {
    upgrade(db) {
      if (!db.objectStoreNames.contains("mutations")) {
        const mutations = db.createObjectStore("mutations", { keyPath: "key" });
        mutations.createIndex("by-user", "userId");
      }
      if (!db.objectStoreNames.contains("kv")) {
        db.createObjectStore("kv");
      }
    },
  });
  return dbPromise;
}

const EMPTY_PENDING: PendingMutation[] = [];
let pendingSnapshot: PendingMutation[] = EMPTY_PENDING;
const pendingMap = new Map<string, PendingMutation>();
const listeners = new Set<() => void>();
let loaded = false;
let loadPromise: Promise<void> | null = null;
let channel: BroadcastChannel | null = null;

function emitPendingChange() {
  pendingSnapshot = Array.from(pendingMap.values()).sort(
    (a, b) => a.enqueuedAt - b.enqueuedAt || a.updatedAt - b.updatedAt
  );
  for (const listener of listeners) listener();
}

const broadcastListeners = new Set<(kind: "changed" | "synced") => void>();

function getQueueChannel(): BroadcastChannel | null {
  if (typeof BroadcastChannel === "undefined") return null;
  if (!channel) {
    channel = new BroadcastChannel(QUEUE_CHANNEL);
    channel.onmessage = (event: MessageEvent) => {
      const data = event.data as { type?: string; kind?: string } | null;
      if (!data || data.type !== "queue-changed") return;
      const kind = data.kind === "synced" ? "synced" : "changed";
      for (const listener of broadcastListeners) listener(kind);
    };
  }
  return channel;
}

/** Listens for queue changes made by other tabs or the service worker (not this context). */
export function subscribeQueueBroadcast(listener: (kind: "changed" | "synced") => void): () => void {
  getQueueChannel();
  broadcastListeners.add(listener);
  return () => {
    broadcastListeners.delete(listener);
  };
}

export function broadcastQueueChange(kind: "changed" | "synced" = "changed") {
  try {
    getQueueChannel()?.postMessage({ type: "queue-changed", kind });
  } catch {
    // other tabs will still pick up the queue the next time they sync
  }
}

export function subscribePendingMutations(listener: () => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export function getPendingSnapshot(): PendingMutation[] {
  return pendingSnapshot;
}

export function pendingMutationsForUser(
  mutations: readonly PendingMutation[],
  userId: string | undefined
): PendingMutation[] {
  if (!userId) return [];
  return mutations.filter((mutation) => mutation.userId === userId);
}

function setMemoryMutation(mutation: PendingMutation) {
  pendingMap.set(mutation.key, mutation);
  emitPendingChange();
}

/** Loads the queue once so reads and optimistic overlays are synchronous afterwards. */
export function ensurePendingMutationsLoaded(): Promise<void> {
  if (loaded) return Promise.resolve();
  loadPromise ??= (async () => {
    try {
      if (typeof indexedDB === "undefined") return;
      const db = await getOfflineDB();
      const all = await db.getAll("mutations");
      pendingMap.clear();
      for (const mutation of all) pendingMap.set(mutation.key, mutation);
    } catch {
      // IndexedDB unavailable (private mode, quota): keep going without offline persistence
    } finally {
      loaded = true;
      emitPendingChange();
    }
  })();
  return loadPromise;
}

/** Re-reads IndexedDB after a flush or a change made by another tab/service worker. */
export async function refreshPendingMutations(): Promise<void> {
  try {
    if (typeof indexedDB === "undefined") return;
    const db = await getOfflineDB();
    const all = await db.getAll("mutations");
    pendingMap.clear();
    for (const mutation of all) pendingMap.set(mutation.key, mutation);
  } catch {
    // keep the in-memory snapshot if IndexedDB fails
  } finally {
    loaded = true;
    emitPendingChange();
  }
}

export function getMemoryPendingMutation(key: string): PendingMutation | undefined {
  return pendingMap.get(key);
}

export function findPendingNote(
  scope: NoteSaveInput["scope"],
  scopeId: string,
  kind: NoteSaveInput["kind"],
  mutations: readonly PendingMutation[] = pendingSnapshot
): PendingNoteSave | undefined {
  let found: PendingNoteSave | undefined;
  for (const mutation of mutations) {
    if (
      mutation.type === "note.save" &&
      mutation.payload.scope === scope &&
      mutation.payload.scopeId === scopeId &&
      mutation.payload.kind === kind &&
      (!found || mutation.updatedAt > found.updatedAt)
    ) {
      found = mutation;
    }
  }
  return found;
}

export function findPendingLessonStatus(
  lessonId: string,
  mutations: readonly PendingMutation[] = pendingSnapshot
): PendingLessonStatus | undefined {
  let found: PendingLessonStatus | undefined;
  for (const mutation of mutations) {
    if (
      mutation.type === "lesson.status" &&
      mutation.payload.id === lessonId &&
      (!found || mutation.updatedAt > found.updatedAt)
    ) {
      found = mutation;
    }
  }
  return found;
}

export function pendingLessonStatusMap(
  mutations: readonly PendingMutation[] = pendingSnapshot
): Map<string, LessonStatus> {
  const statuses = new Map<string, LessonStatus>();
  const revisions = new Map<string, number>();
  for (const mutation of mutations) {
    if (mutation.type !== "lesson.status") continue;
    const previousRevision = revisions.get(mutation.payload.id);
    if (previousRevision === undefined || mutation.updatedAt > previousRevision) {
      revisions.set(mutation.payload.id, mutation.updatedAt);
      statuses.set(mutation.payload.id, mutation.payload.status);
    }
  }
  return statuses;
}

export interface PendingLessonOverlay {
  id: string;
  status: LessonStatus;
  baseStatus: LessonStatus;
  subjectId?: string;
}

/** Latest queued status per lesson, with the last server status it changed from. */
export function pendingLessonOverlays(
  mutations: readonly PendingMutation[] = pendingSnapshot
): PendingLessonOverlay[] {
  const latest = new Map<string, { overlay: PendingLessonOverlay; updatedAt: number }>();
  for (const mutation of mutations) {
    if (mutation.type !== "lesson.status") continue;
    const current = latest.get(mutation.payload.id);
    if (!current || mutation.updatedAt > current.updatedAt) {
      latest.set(mutation.payload.id, {
        overlay: {
          id: mutation.payload.id,
          status: mutation.payload.status,
          baseStatus: mutation.payload.baseStatus,
          ...(mutation.payload.subjectId ? { subjectId: mutation.payload.subjectId } : {}),
        },
        updatedAt: mutation.updatedAt,
      });
    }
  }
  return Array.from(latest.values(), (entry) => entry.overlay);
}

function nextRevision(existing: PendingMutation | undefined, now: number): number {
  return existing ? Math.max(now, existing.updatedAt + 1) : now;
}

export async function enqueueNoteSave(
  userId: string,
  input: NoteSaveInput
): Promise<PendingNoteSave> {
  await ensurePendingMutationsLoaded();
  const key = noteMutationKey(userId, input);
  const db = await getOfflineDB();
  const tx = db.transaction("mutations", "readwrite");
  const store = tx.objectStore("mutations");
  const existing = await store.get(key);
  const now = Date.now();
  const mutation: PendingNoteSave = {
    key,
    userId,
    type: "note.save",
    payload: { ...input },
    updatedAt: nextRevision(existing, now),
    enqueuedAt: existing?.enqueuedAt ?? now,
    attempts: 0,
    lastError: null,
    status: "pending",
  };
  await store.put(mutation);
  await tx.done;

  setMemoryMutation(mutation);
  broadcastQueueChange("changed");
  return mutation;
}

export async function enqueueLessonStatus(
  userId: string,
  lessonId: string,
  status: LessonStatus,
  subjectId?: string,
  baseStatus?: LessonStatus
): Promise<PendingLessonStatus> {
  await ensurePendingMutationsLoaded();
  const key = lessonStatusMutationKey(userId, lessonId);
  const db = await getOfflineDB();
  const tx = db.transaction("mutations", "readwrite");
  const store = tx.objectStore("mutations");
  const existing = await store.get(key);
  const now = Date.now();
  const resolvedBaseStatus =
    existing?.type === "lesson.status" ? existing.payload.baseStatus : (baseStatus ?? status);
  const resolvedSubjectId =
    subjectId ?? (existing?.type === "lesson.status" ? existing.payload.subjectId : undefined);
  const mutation: PendingLessonStatus = {
    key,
    userId,
    type: "lesson.status",
    payload: {
      id: lessonId,
      status,
      baseStatus: resolvedBaseStatus,
      ...(resolvedSubjectId ? { subjectId: resolvedSubjectId } : {}),
    },
    updatedAt: nextRevision(existing, now),
    enqueuedAt: existing?.enqueuedAt ?? now,
    attempts: 0,
    lastError: null,
    status: "pending",
  };
  await store.put(mutation);
  await tx.done;

  setMemoryMutation(mutation);
  broadcastQueueChange("changed");
  return mutation;
}

/**
 * Removes an older queued edit after a direct online save succeeded.
 * A newer queued edit (updatedAt > cutoff) is kept so it can sync afterwards.
 */
export async function removePendingMutationUpTo(key: string, cutoffUpdatedAt: number): Promise<boolean> {
  if (typeof indexedDB === "undefined") return false;
  const db = await getOfflineDB();
  const tx = db.transaction("mutations", "readwrite");
  const store = tx.objectStore("mutations");
  const existing = await store.get(key);
  if (!existing || existing.updatedAt > cutoffUpdatedAt) {
    await tx.done;
    return false;
  }
  await store.delete(key);
  await tx.done;

  if (pendingMap.get(key)?.updatedAt === existing.updatedAt) {
    pendingMap.delete(key);
    emitPendingChange();
  }
  broadcastQueueChange("changed");
  return true;
}

/** Compare-and-delete used by the sync engine: never deletes a newer edit. */
export async function deletePendingMutationIfUnchanged(
  key: string,
  expectedUpdatedAt: number
): Promise<boolean> {
  if (typeof indexedDB === "undefined") return false;
  const db = await getOfflineDB();
  const tx = db.transaction("mutations", "readwrite");
  const store = tx.objectStore("mutations");
  const existing = await store.get(key);
  if (!existing || existing.updatedAt !== expectedUpdatedAt) {
    await tx.done;
    return false;
  }
  await store.delete(key);
  await tx.done;
  return true;
}

export async function recordPendingAttempt(
  key: string,
  expectedUpdatedAt: number,
  error: string
): Promise<void> {
  if (typeof indexedDB === "undefined") return;
  const db = await getOfflineDB();
  const tx = db.transaction("mutations", "readwrite");
  const store = tx.objectStore("mutations");
  const existing = await store.get(key);
  if (existing && existing.updatedAt === expectedUpdatedAt) {
    await store.put({
      ...existing,
      attempts: existing.attempts + 1,
      lastError: error,
      status: "pending",
    });
  }
  await tx.done;
}

export async function markPendingMutationFailed(
  key: string,
  expectedUpdatedAt: number,
  error: string
): Promise<void> {
  if (typeof indexedDB === "undefined") return;
  const db = await getOfflineDB();
  const tx = db.transaction("mutations", "readwrite");
  const store = tx.objectStore("mutations");
  const existing = await store.get(key);
  if (existing && existing.updatedAt === expectedUpdatedAt) {
    await store.put({
      ...existing,
      attempts: existing.attempts + 1,
      lastError: error,
      status: "failed",
    });
  }
  await tx.done;
}

export async function listPendingMutationsForUser(userId: string): Promise<PendingMutation[]> {
  const db = await getOfflineDB();
  const rows = await db.getAllFromIndex("mutations", "by-user", userId);
  return rows.sort((a, b) => a.updatedAt - b.updatedAt || a.enqueuedAt - b.enqueuedAt);
}

/** Puts permanently failed entries back in the retry rotation. */
export async function retryFailedPendingMutations(userId: string): Promise<number> {
  if (typeof indexedDB === "undefined") return 0;
  const db = await getOfflineDB();
  const tx = db.transaction("mutations", "readwrite");
  const store = tx.objectStore("mutations");
  const rows = await store.index("by-user").getAll(userId);
  let changed = 0;
  for (const mutation of rows) {
    if (mutation.status !== "failed") continue;
    await store.put({ ...mutation, status: "pending", attempts: 0, lastError: null });
    changed += 1;
  }
  await tx.done;
  if (changed > 0) {
    await refreshPendingMutations();
    broadcastQueueChange("changed");
  }
  return changed;
}

export async function getOfflineValue<T>(key: string): Promise<T | undefined> {
  const db = await getOfflineDB();
  return (await db.get("kv", key)) as T | undefined;
}

export async function setOfflineValue(key: string, value: unknown): Promise<void> {
  const db = await getOfflineDB();
  await db.put("kv", value, key);
}

export async function deleteOfflineValue(key: string): Promise<void> {
  const db = await getOfflineDB();
  await db.delete("kv", key);
}
