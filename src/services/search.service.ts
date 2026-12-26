import type { AuthContext } from "@/lib/auth-session";
import { searchRepository } from "@/repositories/search.repository";

export interface SearchResult {
  id: string;
  type: "course" | "subject" | "unit" | "lesson" | "note" | "formula" | "resource";
  title: string;
  subtitle: string;
  href: string;
}

export interface RevisionQueueItem {
  id: string;
  title: string;
  status: "revise" | "in_progress";
  updatedAt: Date;
  subjectId: string;
  subjectName: string;
  courseId: string;
  courseTitle: string;
  exam: string;
}

const SNIPPET_RADIUS = 50;

// a short piece of the note around the first match, so the result shows why it matched
function snippet(body: string, q: string): string {
  const at = body.toLowerCase().indexOf(q.toLowerCase());
  const start = Math.max(0, at - SNIPPET_RADIUS);
  const text = body.slice(start, at + q.length + SNIPPET_RADIUS).replace(/\s+/g, " ").trim();
  return `${start > 0 ? "…" : ""}${text}${at + q.length + SNIPPET_RADIUS < body.length ? "…" : ""}`;
}

const scopeHref = (row: { lessonId: string | null; subjectId?: string | null; semesterId: string | null; yearId: string | null }) =>
  row.lessonId
    ? `/lessons/${row.lessonId}`
    : row.subjectId
      ? `/subjects/${row.subjectId}`
      : row.semesterId
        ? `/semesters/${row.semesterId}`
        : `/years/${row.yearId}`;

const scopeId = (row: { lessonId: string | null; subjectId?: string | null; semesterId: string | null; yearId: string | null }) =>
  row.lessonId ?? row.subjectId ?? row.semesterId ?? row.yearId ?? "";

export async function search(q: string, auth: AuthContext): Promise<SearchResult[]> {
  const rows = await searchRepository.search(auth.userId, q);
  const scoped = [...rows.noteRows, ...rows.formulaRows];
  const titles = await searchRepository.scopeTitles({
    lessonIds: scoped.flatMap((r) => (r.lessonId ? [r.lessonId] : [])),
    semesterIds: scoped.flatMap((r) => (r.semesterId ? [r.semesterId] : [])),
    yearIds: scoped.flatMap((r) => (r.yearId ? [r.yearId] : [])),
    subjectIds: rows.noteRows.flatMap((r) => (r.subjectId ? [r.subjectId] : [])),
  });

  return [
    ...rows.courseRows.map((r) => ({ id: r.id, type: "course" as const, title: r.course, subtitle: r.exam, href: `/courses/${r.id}` })),
    ...rows.subjectRows.map((r) => ({
      id: r.id,
      type: "subject" as const,
      title: r.name,
      subtitle: [r.code, r.semester].filter(Boolean).join(" · "),
      href: `/subjects/${r.id}`,
    })),
    ...rows.unitRows.map((r) => ({ id: r.id, type: "unit" as const, title: r.title, subtitle: r.subject, href: `/subjects/${r.subjectId}` })),
    ...rows.lessonRows.map((r) => ({
      id: r.id,
      type: "lesson" as const,
      title: r.title,
      subtitle: [r.subject, r.unit].filter(Boolean).join(" · "),
      href: `/lessons/${r.id}`,
    })),
    ...rows.noteRows.map((r) => ({
      id: r.id,
      type: "note" as const,
      title: `${r.kind === "syllabus" ? "Syllabus" : "Notes"} · ${titles.get(scopeId(r)) ?? ""}`,
      subtitle: snippet(r.body, q),
      href: scopeHref(r),
    })),
    ...rows.formulaRows.map((r) => ({
      id: r.id,
      type: "formula" as const,
      title: r.title,
      subtitle: titles.get(scopeId(r)) ?? "",
      href: scopeHref(r),
    })),
    ...rows.resourceRows.map((r) => ({
      id: r.id,
      type: "resource" as const,
      title: r.title,
      subtitle: r.kind.toUpperCase(),
      href: r.subjectId ? `/subjects/${r.subjectId}` : `/semesters/${r.semesterId}`,
    })),
  ];
}

export async function revisionQueue(auth: AuthContext): Promise<RevisionQueueItem[]> {
  return (await searchRepository.revisionQueue(auth.userId)) as RevisionQueueItem[];
}
