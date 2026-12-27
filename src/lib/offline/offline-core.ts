import type { Lesson, LessonStatus, NoteDoc, SubjectProgress } from "../api-types";

export type NoteScope = NoteDoc["scope"];
export type NoteKind = NoteDoc["kind"];

export interface NoteSaveInput {
  scope: NoteScope;
  scopeId: string;
  kind: NoteKind;
  bodyMarkdown: string;
}

export const MAX_NOTE_LENGTH = 200_000;

/**
 * How the sync engine should react to a failed API response.
 * Network exceptions are retried separately from HTTP statuses.
 */
export type SyncFailureKind = "auth" | "retry" | "permanent";

export function classifySyncStatus(status: number): SyncFailureKind {
  if (status === 401) return "auth";
  if (status === 408 || status === 425 || status === 429 || status >= 500) return "retry";
  return "permanent";
}

interface ErrorShape {
  statusCode?: number;
  isNetworkError?: boolean;
}

/** Only errors that can succeed on a later attempt should enter the offline queue. */
export function isRetryableMutationError(error: unknown): boolean {
  const shape = error as ErrorShape | null;
  if (!shape) return false;
  if (shape.isNetworkError === true) return true;

  const status = shape.statusCode;
  if (typeof status !== "number") return false;
  return status === 408 || status === 425 || status === 429 || status >= 500;
}

export function isNetworkRequestError(error: unknown): boolean {
  return (error as ErrorShape | null)?.isNetworkError === true;
}

export function retryDelayMs(attempts: number, baseMs = 1_000, maxMs = 60_000): number {
  const exponent = Math.min(Math.max(0, Math.floor(attempts)), 6);
  return Math.min(baseMs * 2 ** exponent, maxMs);
}

export function noteMutationKey(userId: string, input: Pick<NoteSaveInput, "scope" | "scopeId" | "kind">): string {
  return `${userId}:note.save:${input.scope}:${input.scopeId}:${input.kind}`;
}

export function lessonStatusMutationKey(userId: string, lessonId: string): string {
  return `${userId}:lesson.status:${lessonId}`;
}

export function optimisticNoteDoc(
  input: NoteSaveInput,
  base?: Partial<NoteDoc> | null,
  now: number = Date.now()
): NoteDoc {
  return {
    id: base?.id ?? null,
    scope: input.scope,
    scopeId: input.scopeId,
    kind: input.kind,
    bodyMarkdown: input.bodyMarkdown,
    updatedAt: base?.updatedAt ?? new Date(now).toISOString(),
  };
}

export function overlayNoteDoc(doc: NoteDoc, pendingBodyMarkdown: string | undefined): NoteDoc {
  if (pendingBodyMarkdown === undefined || doc.bodyMarkdown === pendingBodyMarkdown) return doc;
  return { ...doc, bodyMarkdown: pendingBodyMarkdown };
}

export function isLessonLike(value: unknown): value is Lesson {
  if (typeof value !== "object" || value === null) return false;
  const candidate = value as Record<string, unknown>;
  return (
    typeof candidate.id === "string" &&
    typeof candidate.status === "string" &&
    typeof candidate.subjectId === "string" &&
    typeof candidate.title === "string"
  );
}

export function withLessonStatus<T extends Lesson>(lesson: T, lessonId: string, status: LessonStatus): T {
  if (lesson.id !== lessonId || lesson.status === status) return lesson;
  return { ...lesson, status };
}

export function applyLessonStatusMap<T extends Lesson>(
  lessons: T[],
  statuses: ReadonlyMap<string, LessonStatus>
): T[] {
  if (!statuses.size) return lessons;
  let changed = false;
  const next = lessons.map((lesson) => {
    const status = statuses.get(lesson.id);
    if (!status || lesson.status === status) return lesson;
    changed = true;
    return { ...lesson, status };
  });
  return changed ? next : lessons;
}

const PROGRESS_FIELD: Record<LessonStatus, "notStarted" | "inProgress" | "done" | "revise"> = {
  not_started: "notStarted",
  in_progress: "inProgress",
  done: "done",
  revise: "revise",
};

export function adjustSubjectProgress(
  rows: SubjectProgress[],
  subjectId: string,
  from: LessonStatus,
  to: LessonStatus
): SubjectProgress[] {
  if (from === to) return rows;
  const fromField = PROGRESS_FIELD[from];
  const toField = PROGRESS_FIELD[to];

  let changed = false;
  const next = rows.map((row) => {
    if (row.subjectId !== subjectId || row[fromField] <= 0) return row;
    changed = true;
    return {
      ...row,
      [fromField]: row[fromField] - 1,
      [toField]: row[toField] + 1,
    };
  });
  return changed ? next : rows;
}
