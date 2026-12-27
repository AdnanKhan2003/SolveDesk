import type { AuthContext } from "@/lib/auth-session";
import { hierarchyHrefFromSlugs } from "@/lib/hierarchy-routes";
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
  href: string;
}

const SNIPPET_RADIUS = 50;

// a short piece of the note around the first match, so the result shows why it matched
function snippet(body: string, q: string): string {
  const at = body.toLowerCase().indexOf(q.toLowerCase());
  const start = Math.max(0, at - SNIPPET_RADIUS);
  const text = body.slice(start, at + q.length + SNIPPET_RADIUS).replace(/\s+/g, " ").trim();
  return `${start > 0 ? "…" : ""}${text}${at + q.length + SNIPPET_RADIUS < body.length ? "…" : ""}`;
}

const scopeId = (row: { lessonId: string | null; subjectId?: string | null; semesterId: string | null; yearId: string | null }) =>
  row.lessonId ?? row.subjectId ?? row.semesterId ?? row.yearId ?? "";

export async function search(q: string, auth: AuthContext): Promise<SearchResult[]> {
  const rows = await searchRepository.search(auth.userId, q);
  const scoped = [...rows.noteRows, ...rows.formulaRows];
  const destinations = await searchRepository.scopeDestinations({
    lessonIds: scoped.flatMap((r) => (r.lessonId ? [r.lessonId] : [])),
    semesterIds: [
      ...scoped.flatMap((r) => (r.semesterId ? [r.semesterId] : [])),
      ...rows.resourceRows.flatMap((r) => (r.semesterId ? [r.semesterId] : [])),
    ],
    yearIds: scoped.flatMap((r) => (r.yearId ? [r.yearId] : [])),
    subjectIds: [
      ...rows.noteRows.flatMap((r) => (r.subjectId ? [r.subjectId] : [])),
      ...rows.resourceRows.flatMap((r) => (r.subjectId ? [r.subjectId] : [])),
    ],
  });

  const destinationFor = (id: string | null | undefined) => (id ? destinations.get(id) : undefined);
  const hrefForScope = (row: { lessonId: string | null; subjectId?: string | null; semesterId: string | null; yearId: string | null }) =>
    destinationFor(scopeId(row))?.href ?? "/courses";
  const titleForScope = (row: { lessonId: string | null; subjectId?: string | null; semesterId: string | null; yearId: string | null }) =>
    destinationFor(scopeId(row))?.title ?? "";

  return [
    ...rows.courseRows.map((r) => ({
      id: r.id,
      type: "course" as const,
      title: r.course,
      subtitle: r.exam,
      href: hierarchyHrefFromSlugs({ course: r.slug }),
    })),
    ...rows.subjectRows.map((r) => ({
      id: r.id,
      type: "subject" as const,
      title: r.name,
      subtitle: [r.code, r.semester].filter(Boolean).join(" · "),
      href: hierarchyHrefFromSlugs({
        course: r.courseSlug,
        year: r.yearSlug,
        semester: r.semesterSlug,
        subject: r.subjectSlug,
      }),
    })),
    ...rows.unitRows.map((r) => ({
      id: r.id,
      type: "unit" as const,
      title: r.title,
      subtitle: r.subject,
      href: hierarchyHrefFromSlugs({
        course: r.courseSlug,
        year: r.yearSlug,
        semester: r.semesterSlug,
        subject: r.subjectSlug,
      }),
    })),
    ...rows.lessonRows.map((r) => ({
      id: r.id,
      type: "lesson" as const,
      title: r.title,
      subtitle: [r.subject, r.unit].filter(Boolean).join(" · "),
      href: hierarchyHrefFromSlugs({
        course: r.courseSlug,
        year: r.yearSlug,
        semester: r.semesterSlug,
        subject: r.subjectSlug,
        unit: r.unitSlug,
        lesson: r.lessonSlug,
      }),
    })),
    ...rows.noteRows.map((r) => ({
      id: r.id,
      type: "note" as const,
      title: `${r.kind === "syllabus" ? "Syllabus" : "Notes"} · ${titleForScope(r)}`,
      subtitle: snippet(r.body, q),
      href: hrefForScope(r),
    })),
    ...rows.formulaRows.map((r) => ({
      id: r.id,
      type: "formula" as const,
      title: r.title,
      subtitle: titleForScope(r),
      href: hrefForScope(r),
    })),
    ...rows.resourceRows.map((r) => ({
      id: r.id,
      type: "resource" as const,
      title: r.title,
      subtitle: r.kind.toUpperCase(),
      href: destinationFor(r.subjectId ?? r.semesterId)?.href ?? "/courses",
    })),
  ];
}

export async function revisionQueue(auth: AuthContext): Promise<RevisionQueueItem[]> {
  const rows = await searchRepository.revisionQueue(auth.userId);
  return rows.map((row) => ({
    id: row.id,
    title: row.title,
    status: row.status as RevisionQueueItem["status"],
    updatedAt: row.updatedAt,
    subjectId: row.subjectId,
    subjectName: row.subjectName,
    courseId: row.courseId,
    courseTitle: row.courseTitle,
    exam: row.exam,
    href: hierarchyHrefFromSlugs({
      course: row.courseSlug,
      year: row.yearSlug,
      semester: row.semesterSlug,
      subject: row.subjectSlug,
      unit: row.unitSlug,
      lesson: row.lessonSlug,
    }),
  }));
}
