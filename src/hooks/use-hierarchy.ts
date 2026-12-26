import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { apiClient, type ApiResponseEnvelope } from "@/lib/axios";
import { useSession } from "@/lib/auth-client";
import type {
  Course,
  Formula,
  FormulaScope,
  Lesson,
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

const ROOT = "hierarchy";

async function get<T>(url: string): Promise<T> {
  const res = await apiClient.get<unknown, ApiResponseEnvelope<T>>(url);
  return res.data;
}

const keys = {
  courses: [ROOT, "courses"],
  item: (level: string, id: string) => [ROOT, level, id],
  children: (level: string, parentId: string) => [ROOT, level, "children", parentId],
  path: (level: NodeLevel, id: string) => [ROOT, "path", level, id],
  progress: [ROOT, "progress"],
  revisionQueue: [ROOT, "revision-queue"],
  note: (scope: string, id: string, kind: string) => [ROOT, "note", scope, id, kind],
  formulas: (scope: string, id: string) => [ROOT, "formulas", scope, id],
};

export const useCourses = () => useQuery({ queryKey: keys.courses, queryFn: () => get<Course[]>("/courses") });
export const useCourse = (id: string) =>
  useQuery({ queryKey: keys.item("course", id), queryFn: () => get<Course>(`/courses/${id}`), enabled: !!id });
export const useYear = (id: string) =>
  useQuery({ queryKey: keys.item("year", id), queryFn: () => get<Year>(`/years/${id}`), enabled: !!id });
export const useSemester = (id: string) =>
  useQuery({ queryKey: keys.item("semester", id), queryFn: () => get<Semester>(`/semesters/${id}`), enabled: !!id });
export const useSubject = (id: string) =>
  useQuery({ queryKey: keys.item("subject", id), queryFn: () => get<Subject>(`/subjects/${id}`), enabled: !!id });
export const useLesson = (id: string) =>
  useQuery({ queryKey: keys.item("lesson", id), queryFn: () => get<Lesson>(`/lessons/${id}`), enabled: !!id });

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
export const useLessons = (subjectId: string) =>
  useQuery({
    queryKey: keys.children("lesson", subjectId),
    queryFn: () => get<Lesson[]>(`/subjects/${subjectId}/lessons`),
  });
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

export const useProgress = () =>
  useQuery({ queryKey: keys.progress, queryFn: () => get<SubjectProgress[]>("/stats") });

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
}

// lessons marked revise or in progress, newest first; under ROOT so status changes refresh it
export const useRevisionQueue = () =>
  useQuery({ queryKey: keys.revisionQueue, queryFn: () => get<RevisionQueueItem[]>("/revision-queue") });

export const useNote = (scope: NoteDoc["scope"], scopeId: string, kind: NoteDoc["kind"]) =>
  useQuery({
    queryKey: keys.note(scope, scopeId, kind),
    queryFn: () =>
      get<NoteDoc>(`/notes?scope=${scope}&scopeId=${encodeURIComponent(scopeId)}&kind=${kind}`),
    enabled: !!scopeId,
  });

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
    void queryClient.invalidateQueries({ queryKey: [ROOT] });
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

export function useSaveNote() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (input: Pick<NoteDoc, "scope" | "scopeId" | "kind" | "bodyMarkdown">) => {
      const res = await apiClient.put<unknown, ApiResponseEnvelope<NoteDoc>>("/notes", input, { timeout: 60_000 });
      return res.data;
    },
    onSuccess: async (doc) => {
      const queryKey = keys.note(doc.scope, doc.scopeId, doc.kind);
      // a slow GET started before the save would otherwise put the old text back
      await queryClient.cancelQueries({ queryKey, exact: true });
      queryClient.setQueryData(queryKey, doc);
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
  const { data: session } = useSession();
  return !!ownerId && session?.user?.id === ownerId;
}
