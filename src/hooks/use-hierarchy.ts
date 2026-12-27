import { useCallback, useMemo } from "react";
import { useMutation, useQuery, useQueryClient, type QueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { apiClient, type ApiResponseEnvelope } from "@/lib/axios";
import { useAppUser } from "@/hooks/use-app-user";
import { usePendingMutations } from "@/hooks/use-pending-mutations";
import type {
  Course,
  Formula,
  FormulaScope,
  Lesson,
  LessonStatus,
  NodeLevel,
  NoteDoc,
  PathSegment,
  Resource,
  ResourceLinkInput,
  Semester,
  Subject,
  SubjectProgress,
  TopicResource,
  Unit,
  UploadedAsset,
  Year,
} from "@/lib/api-types";
import { HIERARCHY_ROOT, hierarchyKeys as keys } from "@/lib/hierarchy-keys";
import { registerBackgroundSync } from "@/lib/offline/background-sync";
import {
  adjustSubjectProgress,
  applyLessonStatusMap,
  isRetryableMutationError,
  lessonStatusMutationKey,
  noteMutationKey,
  optimisticNoteDoc,
  overlayNoteDoc,
  withLessonStatus,
  type NoteSaveInput,
} from "@/lib/offline/offline-core";
import {
  enqueueLessonStatus,
  enqueueNoteSave,
  ensurePendingMutationsLoaded,
  findPendingLessonStatus,
  findPendingNote,
  getMemoryPendingMutation,
  pendingLessonOverlays,
  pendingLessonStatusMap,
  removePendingMutationUpTo,
} from "@/lib/offline/queue";

async function get<T>(url: string): Promise<T> {
  const res = await apiClient.get<unknown, ApiResponseEnvelope<T>>(url);
  return res.data;
}

export const useCourses = () => useQuery({ queryKey: keys.courses, queryFn: () => get<Course[]>("/courses") });
export const useCourse = (id: string) =>
  useQuery({ queryKey: keys.item("course", id), queryFn: () => get<Course>(`/courses/${id}`), enabled: !!id });
export const useYear = (id: string) =>
  useQuery({ queryKey: keys.item("year", id), queryFn: () => get<Year>(`/years/${id}`), enabled: !!id });
export const useSemester = (id: string) =>
  useQuery({ queryKey: keys.item("semester", id), queryFn: () => get<Semester>(`/semesters/${id}`), enabled: !!id });
export const useSubject = (id: string) =>
  useQuery({ queryKey: keys.item("subject", id), queryFn: () => get<Subject>(`/subjects/${id}`), enabled: !!id });
export const useLesson = (id: string) => {
  const pending = usePendingMutations();
  const pendingStatus = findPendingLessonStatus(id, pending)?.payload.status;
  const select = useCallback(
    (lesson: Lesson) => (pendingStatus ? withLessonStatus(lesson, id, pendingStatus) : lesson),
    [pendingStatus, id]
  );
  return useQuery({
    queryKey: keys.item("lesson", id),
    queryFn: () => get<Lesson>(`/lessons/${id}`),
    enabled: !!id,
    select,
  });
};

export const useYears = (courseId: string) =>
  useQuery({ queryKey: keys.children("year", courseId), queryFn: () => get<Year[]>(`/courses/${courseId}/years`) });
export const useSemesters = (yearId: string) =>
  useQuery({
    queryKey: keys.children("semester", yearId),
    queryFn: () => get<Semester[]>(`/years/${yearId}/semesters`),
  });
export const useSubjects = (semesterId: string) =>
  useQuery({
    queryKey: keys.children("subject", semesterId),
    queryFn: () => get<Subject[]>(`/semesters/${semesterId}/subjects`),
  });
export const useUnits = (subjectId: string) =>
  useQuery({
    queryKey: keys.children("unit", subjectId),
    queryFn: () => get<Unit[]>(`/subjects/${subjectId}/units`),
  });
export const useLessons = (subjectId: string) => {
  const pending = usePendingMutations();
  const statusMap = useMemo(() => pendingLessonStatusMap(pending), [pending]);
  const select = useCallback(
    (lessons: Lesson[]) => applyLessonStatusMap(lessons, statusMap),
    [statusMap]
  );
  return useQuery({
    queryKey: keys.children("lesson", subjectId),
    queryFn: () => get<Lesson[]>(`/subjects/${subjectId}/lessons`),
    select,
  });
};
export const useResources = (subjectId: string) =>
  useQuery({
    queryKey: keys.children("resource", subjectId),
    queryFn: () => get<Resource[]>(`/subjects/${subjectId}/resources`),
  });
export const useSemesterResources = (semesterId: string) =>
  useQuery({
    queryKey: keys.children("semester-resource", semesterId),
    queryFn: () => get<Resource[]>(`/semesters/${semesterId}/resources`),
  });
// PDFs are replaced and linked on other pages, often in another tab, so returning to a lesson always rechecks
export const useLessonResources = (lessonId: string) =>
  useQuery({
    queryKey: keys.children("lesson-resource", lessonId),
    queryFn: () => get<TopicResource[]>(`/lessons/${lessonId}/resources`),
    enabled: !!lessonId,
    refetchOnMount: "always",
    refetchOnWindowFocus: "always",
  });

export const usePath = (level: NodeLevel, id: string) =>
  useQuery({
    queryKey: keys.path(level, id),
    queryFn: () => get<PathSegment[]>(`/path?level=${level}&id=${encodeURIComponent(id)}`),
    enabled: !!id,
  });

export const useProgress = () => {
  const pending = usePendingMutations();
  const overlays = useMemo(() => pendingLessonOverlays(pending), [pending]);
  const select = useCallback(
    (rows: SubjectProgress[]) => {
      let next = rows;
      for (const overlay of overlays) {
        if (!overlay.subjectId) continue;
        next = adjustSubjectProgress(next, overlay.subjectId, overlay.baseStatus, overlay.status);
      }
      return next;
    },
    [overlays]
  );
  return useQuery({
    queryKey: keys.progress,
    queryFn: () => get<SubjectProgress[]>("/stats"),
    select,
  });
};

export interface RevisionQueueItem {
  id: string;
  title: string;
  status: "revise" | "in_progress";
  updatedAt: string;
  subjectId: string;
  subjectName: string;
  courseId: string;
  courseTitle: string;
  exam: string;
  href: string;
}

// lessons marked revise or in progress, newest first; under ROOT so status changes refresh it
export const useRevisionQueue = () => {
  const pending = usePendingMutations();
  const overlayById = useMemo(
    () => new Map(pendingLessonOverlays(pending).map((overlay) => [overlay.id, overlay])),
    [pending]
  );
  const select = useCallback(
    (items: RevisionQueueItem[]) => {
      if (overlayById.size === 0) return items;
      let changed = false;
      const next = items.flatMap((item) => {
        const overlay = overlayById.get(item.id);
        if (!overlay) return [item];
        if (overlay.status !== "revise" && overlay.status !== "in_progress") {
          changed = true;
          return [];
        }
        if (item.status !== overlay.status) {
          changed = true;
          return [{ ...item, status: overlay.status }];
        }
        return [item];
      });
      return changed ? next : items;
    },
    [overlayById]
  );
  return useQuery({
    queryKey: keys.revisionQueue,
    queryFn: () => get<RevisionQueueItem[]>("/revision-queue"),
    select,
  });
};

export const useNote = (scope: NoteDoc["scope"], scopeId: string, kind: NoteDoc["kind"]) => {
  const pending = usePendingMutations();
  const pendingBody = findPendingNote(scope, scopeId, kind, pending)?.payload.bodyMarkdown;
  const select = useCallback(
    (doc: NoteDoc) => (pendingBody === undefined ? doc : overlayNoteDoc(doc, pendingBody)),
    [pendingBody]
  );
  const query = useQuery({
    queryKey: keys.note(scope, scopeId, kind),
    queryFn: () =>
      get<NoteDoc>(`/notes?scope=${scope}&scopeId=${encodeURIComponent(scopeId)}&kind=${kind}`),
    enabled: !!scopeId,
    select,
  });
  // A queued edit is still editable/readable even if the GET never cached the note on this device.
  if (pendingBody !== undefined && query.data === undefined) {
    const localDoc = optimisticNoteDoc({ scope, scopeId, kind, bodyMarkdown: pendingBody }, null);
    return { ...query, data: localDoc, error: null, isLoading: false };
  }
  return query;
};

export type CreatableLevel = NodeLevel | "unit" | "resource" | "semester-resource";

const createUrl = (level: CreatableLevel, parentId: string) =>
  ({
    course: "/courses",
    year: `/courses/${parentId}/years`,
    semester: `/years/${parentId}/semesters`,
    subject: `/semesters/${parentId}/subjects`,
    lesson: `/subjects/${parentId}/lessons`,
    unit: `/subjects/${parentId}/units`,
    resource: `/subjects/${parentId}/resources`,
    "semester-resource": `/semesters/${parentId}/resources`,
  })[level];

const itemUrl = (level: CreatableLevel, id: string) =>
  ({
    course: `/courses/${id}`,
    year: `/years/${id}`,
    semester: `/semesters/${id}`,
    subject: `/subjects/${id}`,
    lesson: `/lessons/${id}`,
    unit: `/units/${id}`,
    resource: `/resources/${id}`,
    "semester-resource": `/resources/${id}`,
  })[level];

const LEVEL_LABELS: Record<CreatableLevel, string> = {
  course: "Course",
  year: "Year",
  semester: "Semester",
  subject: "Subject",
  lesson: "Lesson",
  unit: "Unit",
  resource: "Resource",
  "semester-resource": "Resource",
};

function useInvalidateHierarchy() {
  const queryClient = useQueryClient();
  return () => {
    void queryClient.invalidateQueries({ queryKey: [HIERARCHY_ROOT] });
  };
}

export function useCreateNode<T>(level: CreatableLevel, parentId = "") {
  const invalidate = useInvalidateHierarchy();
  return useMutation({
    mutationFn: async (input: Record<string, unknown>) => {
      const res = await apiClient.post<unknown, ApiResponseEnvelope<T>>(createUrl(level, parentId), input);
      return res.data;
    },
    meta: { success: `${LEVEL_LABELS[level]} created` },
    onSuccess: invalidate,
  });
}

export function useUpdateNode<T>(level: CreatableLevel) {
  const invalidate = useInvalidateHierarchy();
  return useMutation({
    mutationFn: async ({ id, input }: { id: string; input: Record<string, unknown> }) => {
      const res = await apiClient.patch<unknown, ApiResponseEnvelope<T>>(itemUrl(level, id), input);
      return res.data;
    },
    meta: { success: `${LEVEL_LABELS[level]} updated` },
    onSuccess: invalidate,
  });
}

export function useDeleteNode(level: CreatableLevel) {
  const invalidate = useInvalidateHierarchy();
  return useMutation({
    mutationFn: async (id: string) => {
      await apiClient.delete(itemUrl(level, id));
    },
    meta: { success: `${LEVEL_LABELS[level]} deleted` },
    onSuccess: invalidate,
  });
}

export function useReorder(level: "subject" | "unit" | "lesson" | "formula") {
  const invalidate = useInvalidateHierarchy();
  return useMutation({
    mutationFn: async (ids: string[]) => {
      await apiClient.post("/reorder", { level, ids });
    },
    onSuccess: invalidate,
  });
}

export interface SaveNoteResult {
  doc: NoteDoc;
  queued: boolean;
}

export function useSaveNote() {
  const queryClient = useQueryClient();
  const { user } = useAppUser();

  return useMutation({
    // must run while offline so the edit reaches the queue instead of pausing in memory
    networkMode: "always",
    mutationFn: async (input: NoteSaveInput): Promise<SaveNoteResult> => {
      const userId = user?.id;
      await ensurePendingMutationsLoaded();
      const key = userId ? noteMutationKey(userId, input) : null;
      const existing = key ? getMemoryPendingMutation(key) : undefined;

      const enqueue = async (): Promise<SaveNoteResult> => {
        if (!userId) throw new Error("Sign in to save notes.");
        const cached = queryClient.getQueryData<NoteDoc>(keys.note(input.scope, input.scopeId, input.kind));
        await enqueueNoteSave(userId, input);
        void registerBackgroundSync();
        return { doc: optimisticNoteDoc(input, cached), queued: true };
      };

      const offline = typeof navigator !== "undefined" && !navigator.onLine;
      if (offline && userId) return enqueue();

      try {
        const res = await apiClient.put<unknown, ApiResponseEnvelope<NoteDoc>>("/notes", input, { timeout: 60_000 });
        if (key && existing) {
          // The direct save carries the latest text; drop the queued copy it supersedes.
          await removePendingMutationUpTo(key, existing.updatedAt);
        }
        return { doc: res.data, queued: false };
      } catch (error) {
        if (userId && isRetryableMutationError(error)) {
          try {
            return await enqueue();
          } catch {
            throw error;
          }
        }
        throw error;
      }
    },
    onSuccess: async ({ doc, queued }) => {
      const queryKey = keys.note(doc.scope, doc.scopeId, doc.kind);
      // a slow GET started before the save would otherwise put the old text back
      await queryClient.cancelQueries({ queryKey, exact: true });
      queryClient.setQueryData(queryKey, doc);
      if (queued) toast.info("Saved offline — it will sync automatically.", { id: "offline-saved" });
    },
  });
}

export interface UpdateLessonStatusInput {
  id: string;
  status: LessonStatus;
  subjectId?: string;
}

export interface UpdateLessonStatusResult {
  status: LessonStatus;
  queued: boolean;
}

function findLessonBase(
  queryClient: QueryClient,
  lessonId: string,
  subjectId?: string
): { status?: LessonStatus; subjectId?: string } {
  const item = queryClient.getQueryData<Lesson>(keys.item("lesson", lessonId));
  if (item?.id === lessonId) return { status: item.status, subjectId: item.subjectId };

  if (subjectId) {
    const list = queryClient.getQueryData<Lesson[]>(keys.children("lesson", subjectId));
    const found = list?.find((lesson) => lesson.id === lessonId);
    if (found) return { status: found.status, subjectId: found.subjectId };
  }

  const lists = queryClient.getQueriesData<Lesson[]>({ queryKey: [HIERARCHY_ROOT, "lesson", "children"] });
  for (const [, lessons] of lists) {
    const found = lessons?.find((lesson) => lesson.id === lessonId);
    if (found) return { status: found.status, subjectId: found.subjectId };
  }
  return { subjectId };
}

export function useUpdateLessonStatus() {
  const queryClient = useQueryClient();
  const { user } = useAppUser();

  return useMutation({
    // must run while offline so the change reaches the queue instead of pausing in memory
    networkMode: "always",
    mutationFn: async ({ id, status, subjectId }: UpdateLessonStatusInput): Promise<UpdateLessonStatusResult> => {
      const userId = user?.id;
      await ensurePendingMutationsLoaded();
      const key = userId ? lessonStatusMutationKey(userId, id) : null;
      const existing = key ? getMemoryPendingMutation(key) : undefined;
      const pending = existing?.type === "lesson.status" ? existing.payload : null;
      const base = pending ?? findLessonBase(queryClient, id, subjectId);
      const baseStatus = pending ? pending.baseStatus : base.status;
      const resolvedSubjectId = subjectId ?? base.subjectId;

      const enqueue = async (): Promise<UpdateLessonStatusResult> => {
        if (!userId) throw new Error("Sign in to change lesson status.");
        await enqueueLessonStatus(userId, id, status, resolvedSubjectId, baseStatus);
        void registerBackgroundSync();
        return { status, queued: true };
      };

      const offline = typeof navigator !== "undefined" && !navigator.onLine;
      if (offline && userId) return enqueue();

      try {
        const res = await apiClient.patch<unknown, ApiResponseEnvelope<Lesson>>(`/lessons/${id}`, { status });
        if (key && existing) {
          await removePendingMutationUpTo(key, existing.updatedAt);
        }
        return { status: res.data?.status ?? status, queued: false };
      } catch (error) {
        if (userId && isRetryableMutationError(error)) {
          try {
            return await enqueue();
          } catch {
            throw error;
          }
        }
        throw error;
      }
    },
    onSuccess: (result, { id, status, subjectId }) => {
      if (result.queued) {
        toast.info("Saved offline — it will sync automatically.", { id: "offline-saved" });
        return;
      }
      const savedStatus = result.status ?? status;
      queryClient.setQueryData<Lesson>(keys.item("lesson", id), (old) =>
        old ? { ...old, status: savedStatus } : old
      );
      const resolvedSubjectId = subjectId ?? queryClient.getQueryData<Lesson>(keys.item("lesson", id))?.subjectId;
      if (resolvedSubjectId) {
        queryClient.setQueryData<Lesson[]>(keys.children("lesson", resolvedSubjectId), (old) =>
          old ? old.map((lesson) => (lesson.id === id ? { ...lesson, status: savedStatus } : lesson)) : old
        );
      }
      void queryClient.invalidateQueries({ queryKey: [HIERARCHY_ROOT] });
      toast.success("Lesson updated");
    },
  });
}

export function useSetResourceLinks() {
  const invalidate = useInvalidateHierarchy();
  return useMutation({
    mutationFn: async ({ id, links }: { id: string; links: ResourceLinkInput[] }) => {
      const res = await apiClient.put<unknown, ApiResponseEnvelope<Resource>>(`/resources/${id}/links`, { links });
      return res.data;
    },
    meta: { success: "Links updated" },
    onSuccess: invalidate,
  });
}

export function useUploadResourcePdf() {
  const invalidate = useInvalidateHierarchy();
  return useMutation({
    mutationFn: async ({ id, file }: { id: string; file: File }) => {
      const form = new FormData();
      form.append("file", file, file.name);
      const res = await fetch(`/api/v1/resources/${encodeURIComponent(id)}/pdf`, { method: "PUT", body: form });
      if (!res.ok) {
        const body = await res.json().catch(() => null);
        throw new Error(typeof body?.message === "string" ? body.message : "Could not upload the PDF");
      }
    },
    meta: { success: "PDF uploaded" },
    onSuccess: invalidate,
  });
}

export const useFormulas = (scope: FormulaScope, scopeId: string) =>
  useQuery({
    queryKey: keys.formulas(scope, scopeId),
    queryFn: () => get<Formula[]>(`/formulas?scope=${scope}&scopeId=${encodeURIComponent(scopeId)}`),
    enabled: !!scopeId,
  });

type FormulaInput = { title: string; latex: string; description: string };

export function useCreateFormula(scope: FormulaScope, scopeId: string) {
  const invalidate = useInvalidateHierarchy();
  return useMutation({
    mutationFn: async (input: FormulaInput) => {
      const res = await apiClient.post<unknown, ApiResponseEnvelope<Formula>>("/formulas", { scope, scopeId, ...input });
      return res.data;
    },
    meta: { success: "Formula added" },
    onSuccess: invalidate,
  });
}

export function useUpdateFormula() {
  const invalidate = useInvalidateHierarchy();
  return useMutation({
    mutationFn: async ({ id, input }: { id: string; input: Partial<FormulaInput> }) => {
      const res = await apiClient.patch<unknown, ApiResponseEnvelope<Formula>>(`/formulas/${id}`, input);
      return res.data;
    },
    meta: { success: "Formula updated" },
    onSuccess: invalidate,
  });
}

export function useDeleteFormula() {
  const invalidate = useInvalidateHierarchy();
  return useMutation({
    mutationFn: async (id: string) => {
      await apiClient.delete(`/formulas/${id}`);
    },
    meta: { success: "Formula deleted" },
    onSuccess: invalidate,
  });
}

export interface AssetMeta {
  scope: NoteDoc["scope"];
  scopeId: string;
  kind?: NoteDoc["kind"];
  resourceId?: string;
  page?: number;
  rect?: { x: number; y: number; width: number; height: number };
}

export function useUploadAsset() {
  return useMutation({
    mutationFn: async ({ meta, image }: { meta: AssetMeta; image: Blob }) => {
      const form = new FormData();
      form.append("file", image, "image.png");
      form.append("meta", JSON.stringify(meta));
      const res = await fetch("/api/v1/assets", { method: "POST", body: form });
      const body = await res.json().catch(() => null);
      if (!res.ok) throw new Error(typeof body?.message === "string" ? body.message : "Could not upload the image");
      return body.data as UploadedAsset;
    },
  });
}

export const errorMessage = (error: unknown, fallback: string) =>
  (error as { message?: string } | null)?.message || fallback;

export function useCanEdit(ownerId: string | undefined): boolean {
  const { user } = useAppUser();
  return !!ownerId && user?.id === ownerId;
}
