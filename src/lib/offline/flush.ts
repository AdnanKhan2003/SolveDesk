import type { LessonStatus, NoteDoc } from "../api-types";
import { SYNC_LOCK_NAME } from "./constants";
import {
  classifySyncStatus,
  optimisticNoteDoc,
  retryDelayMs,
} from "./offline-core";
import {
  broadcastQueueChange,
  deletePendingMutationIfUnchanged,
  listPendingMutationsForUser,
  markPendingMutationFailed,
  recordPendingAttempt,
  refreshPendingMutations,
  type PendingMutation,
} from "./queue";

export interface SyncedLesson {
  id: string;
  status: LessonStatus;
  baseStatus: LessonStatus;
  subjectId?: string;
}

export interface FlushSummary {
  /** User whose queue was drained, or null when the session could not be resolved. */
  userId: string | null;
  /** Queue entries removed after the server accepted them. */
  synced: number;
  /** Entries the server permanently rejected (kept locally so nothing is lost). */
  failed: number;
  /** Pending entries left for this user after the pass. */
  remaining: number;
  /** True when connectivity or a transient server error stopped the pass. */
  retryable: boolean;
  /** True when the API returned 401; the queue is kept until the user signs in. */
  authRequired: boolean;
  /** True when another tab or the service worker currently holds the sync lock. */
  locked: boolean;
  /** True when there is no signed-in user to sync. */
  noSession: boolean;
  retryAfterMs: number;
  lastError: string | null;
  noteDocs: NoteDoc[];
  syncedLessons: SyncedLesson[];
}

export interface FlushOptions {
  userId?: string;
  fetchImpl?: typeof fetch;
}

interface WebLockManager {
  request<T>(
    name: string,
    options: { ifAvailable: boolean },
    callback: (lock: unknown) => Promise<T>
  ): Promise<T>;
}

const emptySummary = (overrides: Partial<FlushSummary> = {}): FlushSummary => ({
  userId: null,
  synced: 0,
  failed: 0,
  remaining: 0,
  retryable: false,
  authRequired: false,
  locked: false,
  noSession: false,
  retryAfterMs: 0,
  lastError: null,
  noteDocs: [],
  syncedLessons: [],
  ...overrides,
});

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}

function readEnvelopeData(body: unknown): unknown {
  if (!isRecord(body)) return undefined;
  if ("data" in body) return body.data;
  return body;
}

function readEnvelopeMessage(body: unknown): string | null {
  if (!isRecord(body)) return null;
  return typeof body.message === "string" && body.message.trim() ? body.message : null;
}

function readNoteDoc(body: unknown): NoteDoc | null {
  const data = readEnvelopeData(body);
  if (!isRecord(data)) return null;
  if (
    typeof data.scope !== "string" ||
    typeof data.scopeId !== "string" ||
    typeof data.kind !== "string" ||
    typeof data.bodyMarkdown !== "string"
  ) {
    return null;
  }
  return {
    id: typeof data.id === "string" ? data.id : null,
    scope: data.scope as NoteDoc["scope"],
    scopeId: data.scopeId,
    kind: data.kind as NoteDoc["kind"],
    bodyMarkdown: data.bodyMarkdown,
    updatedAt: typeof data.updatedAt === "string" ? data.updatedAt : null,
  };
}

function readLessonStatus(body: unknown): { status?: LessonStatus; subjectId?: string } {
  const data = readEnvelopeData(body);
  if (!isRecord(data)) return {};
  return {
    status: typeof data.status === "string" ? (data.status as LessonStatus) : undefined,
    subjectId: typeof data.subjectId === "string" ? data.subjectId : undefined,
  };
}

async function resolveSessionUserId(
  fetchImpl: typeof fetch
): Promise<{ userId: string | null; networkError: boolean }> {
  try {
    const res = await fetchImpl("/api/auth/get-session", {
      method: "GET",
      headers: { Accept: "application/json" },
      credentials: "same-origin",
      cache: "no-store",
    });
    if (!res.ok) {
      return { userId: null, networkError: res.status >= 500 || res.status === 429 || res.status === 408 };
    }
    const body = (await res.json().catch(() => null)) as unknown;
    if (!isRecord(body)) return { userId: null, networkError: false };
    const user = isRecord(body.user)
      ? body.user
      : isRecord(body.data) && isRecord(body.data.user)
        ? body.data.user
        : null;
    return { userId: user && typeof user.id === "string" ? user.id : null, networkError: false };
  } catch {
    return { userId: null, networkError: true };
  }
}

function requestFor(mutation: PendingMutation): { url: string; method: "PUT" | "PATCH"; body: string } {
  if (mutation.type === "note.save") {
    return { url: "/api/v1/notes", method: "PUT", body: JSON.stringify(mutation.payload) };
  }
  return {
    url: `/api/v1/lessons/${encodeURIComponent(mutation.payload.id)}`,
    method: "PATCH",
    body: JSON.stringify({ status: mutation.payload.status }),
  };
}

async function runFlush(
  userId: string,
  fetchImpl: typeof fetch,
  summary: FlushSummary
): Promise<FlushSummary> {
  summary.userId = userId;
  let changed = false;
  let maxPasses = 10;

  while (maxPasses > 0) {
    maxPasses -= 1;
    const mutations = await listPendingMutationsForUser(userId);
    const eligible = mutations.filter((mutation) => mutation.status === "pending");
    if (eligible.length === 0) break;

    let progressed = false;
    let stop = false;

    for (const mutation of eligible) {
      const request = requestFor(mutation);
      let response: Response;
      try {
        response = await fetchImpl(request.url, {
          method: request.method,
          headers: { "Content-Type": "application/json", Accept: "application/json" },
          body: request.body,
          credentials: "same-origin",
          cache: "no-store",
        });
      } catch {
        await recordPendingAttempt(mutation.key, mutation.updatedAt, "You're offline or the server can't be reached.");
        changed = true;
        summary.retryable = true;
        summary.lastError = "You're offline or the server can't be reached.";
        stop = true;
        break;
      }

      const body = (await response.json().catch(() => null)) as unknown;

      if (response.ok) {
        const deleted = await deletePendingMutationIfUnchanged(mutation.key, mutation.updatedAt);
        changed = true;
        progressed = true;
        // A newer edit replaced this entry while the request was in flight; the next pass sends it.
        if (!deleted) continue;
        summary.synced += 1;

        if (mutation.type === "note.save") {
          const doc =
            readNoteDoc(body) ??
            optimisticNoteDoc(
              mutation.payload,
              { id: null, updatedAt: new Date().toISOString() }
            );
          summary.noteDocs.push(doc);
        } else {
          const parsed = readLessonStatus(body);
          summary.syncedLessons.push({
            id: mutation.payload.id,
            status: parsed.status ?? mutation.payload.status,
            baseStatus: mutation.payload.baseStatus,
            ...(parsed.subjectId ?? mutation.payload.subjectId
              ? { subjectId: parsed.subjectId ?? mutation.payload.subjectId }
              : {}),
          });
        }
        continue;
      }

      const message = readEnvelopeMessage(body) ?? `Request failed (${response.status})`;
      const kind = classifySyncStatus(response.status);

      if (kind === "auth") {
        await recordPendingAttempt(mutation.key, mutation.updatedAt, message);
        changed = true;
        summary.authRequired = true;
        summary.lastError = message;
        stop = true;
        break;
      }

      if (kind === "retry") {
        await recordPendingAttempt(mutation.key, mutation.updatedAt, message);
        changed = true;
        summary.retryable = true;
        summary.lastError = message;
        stop = true;
        break;
      }

      await markPendingMutationFailed(mutation.key, mutation.updatedAt, message);
      changed = true;
      progressed = true;
      summary.failed += 1;
      summary.lastError = message;
    }

    if (stop || !progressed) break;
  }

  if (changed) {
    await refreshPendingMutations();
    broadcastQueueChange(summary.synced > 0 ? "synced" : "changed");
  }

  const finalMutations = await listPendingMutationsForUser(userId);
  summary.remaining = finalMutations.length;
  if (summary.retryable) {
    const attempts = finalMutations.reduce((max, mutation) => Math.max(max, mutation.attempts), 0);
    summary.retryAfterMs = retryDelayMs(attempts);
  }
  return summary;
}

/**
 * Drains queued note saves and lesson status changes for one user.
 * Safe to call from the window and from the service worker's sync event.
 */
export async function flushPendingMutations(options: FlushOptions = {}): Promise<FlushSummary> {
  if (typeof indexedDB === "undefined") return emptySummary({ locked: false });
  const fetchImpl = options.fetchImpl ?? fetch;

  let userId = options.userId ?? null;
  if (!userId) {
    const session = await resolveSessionUserId(fetchImpl);
    if (!session.userId) {
      return emptySummary({
        noSession: true,
        retryable: session.networkError,
        lastError: session.networkError ? "Could not reach the server to check your session." : null,
        retryAfterMs: session.networkError ? retryDelayMs(1) : 0,
      });
    }
    userId = session.userId;
  }

  const run = async (): Promise<FlushSummary> => runFlush(userId, fetchImpl, emptySummary());
  const lockManager = (navigator as unknown as { locks?: WebLockManager }).locks;
  if (!lockManager) return run();

  return lockManager.request(SYNC_LOCK_NAME, { ifAvailable: true }, async (lock) => {
    if (!lock) return emptySummary({ locked: true });
    return run();
  });
}
