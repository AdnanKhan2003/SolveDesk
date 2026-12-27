import assert from "node:assert/strict";
import { beforeEach, test } from "node:test";
import "fake-indexeddb/auto";
// @ts-expect-error -- node needs the .ts extension, tsc rejects it
import * as queue from "./queue.ts";
// @ts-expect-error -- node needs the .ts extension, tsc rejects it
import * as flush from "./flush.ts";

// Node's BroadcastChannel keeps the test process alive and isn't needed to verify queueing.
globalThis.BroadcastChannel = undefined as unknown as typeof BroadcastChannel;

const U1 = "user-1";
const U2 = "user-2";
const NOTE = {
  scope: "lesson" as const,
  scopeId: "lesson-1",
  kind: "notes" as const,
  bodyMarkdown: "first",
};

function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

function noteEnvelope(bodyMarkdown: string): Response {
  return jsonResponse({
    success: true,
    data: { id: "note-1", ...NOTE, bodyMarkdown, updatedAt: "2026-01-01T00:00:00.000Z" },
  });
}

function lessonEnvelope(status: string): Response {
  return jsonResponse({ success: true, data: { id: "lesson-1", status, subjectId: "subject-1" } });
}

beforeEach(async () => {
  await queue.ensurePendingMutationsLoaded();
  const db = await queue.getOfflineDB();
  await db.clear("mutations");
  await db.clear("kv");
  await queue.refreshPendingMutations();
});

test("repeated edits coalesce per entity and overlays expose the latest value", async () => {
  const first = await queue.enqueueNoteSave(U1, { ...NOTE, bodyMarkdown: "first" });
  const second = await queue.enqueueNoteSave(U1, { ...NOTE, bodyMarkdown: "second" });

  assert.equal(second.key, first.key);
  assert.equal(second.enqueuedAt, first.enqueuedAt);
  assert.ok(second.updatedAt > first.updatedAt);
  const notes = await queue.listPendingMutationsForUser(U1);
  assert.equal(notes.length, 1);
  assert.equal(notes[0].type === "note.save" ? notes[0].payload.bodyMarkdown : null, "second");
  assert.equal(queue.findPendingNote(NOTE.scope, NOTE.scopeId, NOTE.kind)?.payload.bodyMarkdown, "second");

  await queue.enqueueLessonStatus(U1, "lesson-1", "in_progress", "subject-1", "not_started");
  const latest = await queue.enqueueLessonStatus(U1, "lesson-1", "done");
  assert.deepEqual(latest.payload, {
    id: "lesson-1",
    status: "done",
    baseStatus: "not_started",
    subjectId: "subject-1",
  });
  assert.deepEqual(queue.pendingLessonOverlays(), [
    {
      id: "lesson-1",
      status: "done",
      baseStatus: "not_started",
      subjectId: "subject-1",
    },
  ]);

  assert.equal((await queue.listPendingMutationsForUser(U2)).length, 0);
  assert.equal(queue.getPendingSnapshot().length, 2);
});

test("flush syncs notes and lesson status for one user and leaves other queues untouched", async () => {
  await queue.enqueueNoteSave(U1, NOTE);
  await queue.enqueueLessonStatus(U1, "lesson-1", "done", "subject-1", "not_started");
  await queue.enqueueNoteSave(U2, { ...NOTE, scopeId: "lesson-2", bodyMarkdown: "other user" });

  const calls: Array<{ url: string; method: string; body: unknown }> = [];
  const fetchImpl: typeof fetch = async (input, init) => {
    const url = String(input);
    const method = init?.method ?? "GET";
    const body = init?.body ? JSON.parse(String(init.body)) : null;
    calls.push({ url, method, body });
    if (url === "/api/v1/notes") {
      return jsonResponse({
        success: true,
        data: {
          id: "note-1",
          scope: "lesson",
          scopeId: "lesson-1",
          kind: "notes",
          bodyMarkdown: "server-final",
          updatedAt: "2026-01-01T00:00:00.000Z",
        },
      });
    }
    return lessonEnvelope("done");
  };

  const summary = await flush.flushPendingMutations({ userId: U1, fetchImpl });

  assert.equal(summary.userId, U1);
  assert.equal(summary.synced, 2);
  assert.equal(summary.failed, 0);
  assert.equal(summary.remaining, 0);
  assert.equal(summary.retryable, false);
  assert.equal(summary.authRequired, false);
  assert.deepEqual(
    calls.map((call) => `${call.method} ${call.url}`).sort(),
    ["PATCH /api/v1/lessons/lesson-1", "PUT /api/v1/notes"]
  );
  assert.deepEqual(summary.noteDocs, [
    {
      id: "note-1",
      scope: "lesson",
      scopeId: "lesson-1",
      kind: "notes",
      bodyMarkdown: "server-final",
      updatedAt: "2026-01-01T00:00:00.000Z",
    },
  ]);
  assert.deepEqual(summary.syncedLessons, [
    {
      id: "lesson-1",
      status: "done",
      baseStatus: "not_started",
      subjectId: "subject-1",
    },
  ]);

  assert.equal((await queue.listPendingMutationsForUser(U1)).length, 0);
  assert.equal((await queue.listPendingMutationsForUser(U2)).length, 1);
  assert.deepEqual(
    queue.getPendingSnapshot().map((mutation) => mutation.userId),
    [U2]
  );
});

test("auth failures keep the queue pending and a later sign-in flush succeeds", async () => {
  await queue.enqueueNoteSave(U1, NOTE);

  const unauthorized = await flush.flushPendingMutations({
    userId: U1,
    fetchImpl: async () => jsonResponse({ success: false, message: "Unauthorized" }, 401),
  });
  assert.equal(unauthorized.authRequired, true);
  assert.equal(unauthorized.synced, 0);
  assert.equal(unauthorized.remaining, 1);
  assert.equal(unauthorized.retryable, false);
  assert.equal(unauthorized.retryAfterMs, 0);
  assert.equal(unauthorized.lastError, "Unauthorized");
  const [pending] = await queue.listPendingMutationsForUser(U1);
  assert.equal(pending.status, "pending");
  assert.equal(pending.attempts, 1);
  assert.equal(pending.lastError, "Unauthorized");

  const recovered = await flush.flushPendingMutations({
    userId: U1,
    fetchImpl: async () => noteEnvelope("signed-in"),
  });
  assert.equal(recovered.synced, 1);
  assert.equal(recovered.remaining, 0);
  assert.equal(recovered.authRequired, false);
  assert.equal(recovered.noteDocs[0]?.bodyMarkdown, "signed-in");
});

test("transient failures and network errors stay pending with growing retry delays", async () => {
  await queue.enqueueNoteSave(U1, NOTE);

  const unavailable = await flush.flushPendingMutations({
    userId: U1,
    fetchImpl: async () => jsonResponse({ success: false, message: "Unavailable" }, 503),
  });
  assert.equal(unavailable.retryable, true);
  assert.equal(unavailable.synced, 0);
  assert.equal(unavailable.remaining, 1);
  assert.equal(unavailable.retryAfterMs, 2_000);
  assert.equal(unavailable.lastError, "Unavailable");
  assert.equal((await queue.listPendingMutationsForUser(U1))[0].attempts, 1);

  const offline = await flush.flushPendingMutations({
    userId: U1,
    fetchImpl: async () => {
      throw new TypeError("fetch failed");
    },
  });
  assert.equal(offline.retryable, true);
  assert.equal(offline.authRequired, false);
  assert.equal(offline.remaining, 1);
  assert.equal(offline.retryAfterMs, 4_000);
  assert.equal(offline.lastError, "You're offline or the server can't be reached.");
  assert.equal((await queue.listPendingMutationsForUser(U1))[0].attempts, 2);
});

test("permanent rejections are marked failed and only retry when requested", async () => {
  await queue.enqueueNoteSave(U1, NOTE);

  const rejected = await flush.flushPendingMutations({
    userId: U1,
    fetchImpl: async () => jsonResponse({ success: false, message: "Bad note" }, 422),
  });
  assert.equal(rejected.failed, 1);
  assert.equal(rejected.synced, 0);
  assert.equal(rejected.remaining, 1);
  assert.equal(rejected.retryable, false);
  assert.equal(rejected.authRequired, false);
  assert.equal(rejected.lastError, "Bad note");
  let [failed] = await queue.listPendingMutationsForUser(U1);
  assert.equal(failed.status, "failed");
  assert.equal(failed.attempts, 1);

  let fetchCalls = 0;
  const skipped = await flush.flushPendingMutations({
    userId: U1,
    fetchImpl: async () => {
      fetchCalls += 1;
      return noteEnvelope("retried");
    },
  });
  assert.equal(fetchCalls, 0);
  assert.equal(skipped.synced, 0);
  assert.equal(skipped.remaining, 1);
  assert.equal(skipped.failed, 0);

  assert.equal(await queue.retryFailedPendingMutations(U1), 1);
  [failed] = await queue.listPendingMutationsForUser(U1);
  assert.equal(failed.status, "pending");
  assert.equal(failed.attempts, 0);
  const retried = await flush.flushPendingMutations({
    userId: U1,
    fetchImpl: async () => {
      fetchCalls += 1;
      return noteEnvelope("retried");
    },
  });
  assert.equal(fetchCalls, 1);
  assert.equal(retried.synced, 1);
  assert.equal(retried.remaining, 0);
  assert.equal(retried.noteDocs[0]?.bodyMarkdown, "retried");
});

test("a newer edit queued while an older request is in flight is sent next and kept", async () => {
  await queue.enqueueNoteSave(U1, { ...NOTE, bodyMarkdown: "v1" });

  const sent: string[] = [];
  let queuedNewer = false;
  const fetchImpl: typeof fetch = async (_input, init) => {
    const body = JSON.parse(String(init?.body)) as { bodyMarkdown: string };
    sent.push(body.bodyMarkdown);
    if (!queuedNewer) {
      queuedNewer = true;
      await queue.enqueueNoteSave(U1, { ...NOTE, bodyMarkdown: "v2" });
    }
    return noteEnvelope(body.bodyMarkdown);
  };

  const summary = await flush.flushPendingMutations({ userId: U1, fetchImpl });
  assert.deepEqual(sent, ["v1", "v2"]);
  assert.equal(summary.synced, 1);
  assert.equal(summary.remaining, 0);
  assert.equal(summary.noteDocs.length, 1);
  assert.equal(summary.noteDocs[0].bodyMarkdown, "v2");
  assert.equal((await queue.listPendingMutationsForUser(U1)).length, 0);
});

test("service-worker style flush resolves the signed-in user from the session endpoint", async () => {
  await queue.enqueueNoteSave(U1, NOTE);

  const calls: string[] = [];
  const summary = await flush.flushPendingMutations({
    fetchImpl: async (input, init) => {
      const url = String(input);
      calls.push(`${init?.method ?? "GET"} ${url}`);
      if (url === "/api/auth/get-session") {
        return jsonResponse({ user: { id: U1 } });
      }
      return noteEnvelope("from-sw");
    },
  });

  assert.deepEqual(calls, ["GET /api/auth/get-session", "PUT /api/v1/notes"]);
  assert.equal(summary.userId, U1);
  assert.equal(summary.synced, 1);
  assert.equal(summary.remaining, 0);
  assert.equal(summary.noteDocs[0]?.bodyMarkdown, "from-sw");
});

test("a failed session lookup reports noSession and keeps the queue", async () => {
  await queue.enqueueNoteSave(U1, NOTE);

  const signedOut = await flush.flushPendingMutations({
    fetchImpl: async () => jsonResponse(null),
  });
  assert.equal(signedOut.noSession, true);
  assert.equal(signedOut.userId, null);
  assert.equal(signedOut.synced, 0);
  assert.equal(signedOut.retryable, false);
  assert.equal((await queue.listPendingMutationsForUser(U1)).length, 1);

  const unreachable = await flush.flushPendingMutations({
    fetchImpl: async () => {
      throw new TypeError("fetch failed");
    },
  });
  assert.equal(unreachable.noSession, true);
  assert.equal(unreachable.retryable, true);
  assert.equal(unreachable.retryAfterMs, 2_000);
  assert.equal(unreachable.lastError, "Could not reach the server to check your session.");
  assert.equal((await queue.listPendingMutationsForUser(U1)).length, 1);
});
