import { asc, inArray, sql } from "drizzle-orm";
import { db } from "@/db";
import { lessons, programs, semesters, subjects, units, years } from "@/db/schema";
import type { AuthContext } from "@/lib/auth-session";
import { hierarchyHrefFromSlugs } from "@/lib/hierarchy-routes";
import type { CompiledScope } from "@/lib/validations/hierarchy";
import {
  coursesRepo,
  lessonsRepo,
  semestersRepo,
  subjectsRepo,
  yearsRepo,
} from "@/repositories/hierarchy.repository";
import { formulasRepo, notesRepo, type FormulaRow, type NoteRow } from "@/repositories/content.repository";
import { requireNode } from "@/services/access.service";

export interface CompiledNode {
  level: "course" | "year" | "semester" | "subject" | "unit" | "lesson";
  id: string;
  title: string;
  status?: string;
  notes: string;
  syllabus?: string;
  formulas: FormulaRow[];
  children: CompiledNode[];
}

const byParent = <T>(rows: T[], key: (row: T) => string) => {
  const map = new Map<string, T[]>();
  for (const row of rows) map.set(key(row), [...(map.get(key(row)) ?? []), row]);
  return map;
};

export async function getCompiled(scope: CompiledScope, scopeId: string, auth: AuthContext): Promise<CompiledNode> {
  await requireNode(scope, scopeId, auth, "read");

  const course = scope === "course" ? await coursesRepo.findById(scopeId) : null;
  const yearRows =
    scope === "course" ? await yearsRepo.listByParents([scopeId]) : scope === "year" ? [await yearsRepo.findById(scopeId)] : [];
  const semesterRows =
    scope === "semester"
      ? [await semestersRepo.findById(scopeId)]
      : await semestersRepo.listByParents(yearRows.flatMap((y) => (y ? [y.id] : [])));
  const subjectRows =
    scope === "subject"
      ? [await subjectsRepo.findById(scopeId)]
      : await subjectsRepo.listByParents(semesterRows.flatMap((s) => (s ? [s.id] : [])));
  const lessonRows = await lessonsRepo.listByParents(subjectRows.flatMap((s) => (s ? [s.id] : [])));

  const ids = {
    yearIds: yearRows.flatMap((r) => (r ? [r.id] : [])),
    semesterIds: semesterRows.flatMap((r) => (r ? [r.id] : [])),
    subjectIds: subjectRows.flatMap((r) => (r ? [r.id] : [])),
    lessonIds: lessonRows.map((r) => r.id),
  };
  const [unitRows, noteRows, formulaRows] = await Promise.all([
    ids.subjectIds.length
      ? db
          .select()
          .from(units)
          .where(inArray(units.subjectId, ids.subjectIds))
          .orderBy(asc(units.position), asc(units.createdAt))
      : [],
    notesRepo.findForScopes(ids),
    formulasRepo.listForScopes(ids),
  ]);

  const noteFor = (pick: (n: NoteRow) => string | null, id: string, kind: "notes" | "syllabus") =>
    noteRows.find((n) => pick(n) === id && n.kind === kind)?.bodyMarkdown ?? "";
  const formulasFor = (pick: (f: FormulaRow) => string | null, id: string) =>
    formulaRows.filter((f) => pick(f) === id);

  // a lesson whose unit is missing (deleted between the queries) or in another subject stays directly under its own subject
  const unitSubject = new Map(unitRows.map((u) => [u.id, u.subjectId]));
  const lessonsByParent = byParent(lessonRows, (l) => (l.unitId && unitSubject.get(l.unitId) === l.subjectId ? l.unitId : l.subjectId));
  const unitsBySubject = byParent(unitRows, (u) => u.subjectId);
  const subjectsBySemester = byParent(subjectRows.flatMap((s) => (s ? [s] : [])), (s) => s.semesterId);
  const semestersByYear = byParent(semesterRows.flatMap((s) => (s ? [s] : [])), (s) => s.yearId);

  const lessonNode = (l: (typeof lessonRows)[number]): CompiledNode => ({
    level: "lesson",
    id: l.id,
    title: l.title,
    status: l.status,
    notes: noteFor((n) => n.lessonId, l.id, "notes"),
    formulas: formulasFor((f) => f.lessonId, l.id),
    children: [],
  });
  const unitNode = (u: (typeof unitRows)[number]): CompiledNode => ({
    level: "unit",
    id: u.id,
    title: u.title,
    notes: "",
    formulas: [],
    children: (lessonsByParent.get(u.id) ?? []).map(lessonNode),
  });
  const subjectNode = (s: NonNullable<(typeof subjectRows)[number]>): CompiledNode => ({
    level: "subject",
    id: s.id,
    title: s.name,
    notes: "",
    syllabus: noteFor((n) => n.subjectId, s.id, "syllabus"),
    formulas: [],
    children: [
      ...(unitsBySubject.get(s.id) ?? []).map(unitNode),
      ...(lessonsByParent.get(s.id) ?? []).map(lessonNode),
    ],
  });
  const semesterNode = (s: NonNullable<(typeof semesterRows)[number]>): CompiledNode => ({
    level: "semester",
    id: s.id,
    title: s.label,
    notes: noteFor((n) => n.semesterId, s.id, "notes"),
    formulas: formulasFor((f) => f.semesterId, s.id),
    children: (subjectsBySemester.get(s.id) ?? []).map(subjectNode),
  });
  const yearNode = (y: NonNullable<(typeof yearRows)[number]>): CompiledNode => ({
    level: "year",
    id: y.id,
    title: y.label,
    notes: noteFor((n) => n.yearId, y.id, "notes"),
    formulas: formulasFor((f) => f.yearId, y.id),
    children: (semestersByYear.get(y.id) ?? []).map(semesterNode),
  });

  if (scope === "course" && course) {
    return {
      level: "course",
      id: course.id,
      title: `${course.course} · ${course.exam}`,
      notes: "",
      formulas: [],
      children: yearRows.flatMap((y) => (y ? [yearNode(y)] : [])),
    };
  }
  if (scope === "year" && yearRows[0]) return yearNode(yearRows[0]);
  if (scope === "semester" && semesterRows[0]) return semesterNode(semesterRows[0]);
  if (scope === "subject" && subjectRows[0]) return subjectNode(subjectRows[0]);
  throw new Error(`Compiled view for ${scope} ${scopeId} could not be built`);
}

export type SubjectProgress = {
  courseId: string;
  course: string;
  exam: string;
  courseSlug: string;
  yearId: string;
  yearLabel: string;
  yearSlug: string;
  semesterId: string;
  semesterLabel: string;
  semesterSlug: string;
  subjectId: string;
  subjectName: string;
  subjectSlug: string;
  href: string;
  total: number;
  notStarted: number;
  inProgress: number;
  done: number;
  revise: number;
};

export async function getProgress(auth: AuthContext): Promise<SubjectProgress[]> {
  const rows = await db.execute<Omit<SubjectProgress, "href">>(sql`
    select
      ${programs.id} as "courseId", ${programs.course} as "course", ${programs.exam} as "exam",
      ${programs.slug} as "courseSlug",
      ${years.id} as "yearId", ${years.label} as "yearLabel", ${years.slug} as "yearSlug",
      ${semesters.id} as "semesterId", ${semesters.label} as "semesterLabel", ${semesters.slug} as "semesterSlug",
      ${subjects.id} as "subjectId", ${subjects.name} as "subjectName", ${subjects.slug} as "subjectSlug",
      count(${lessons.id})::int as "total",
      count(${lessons.id}) filter (where ${lessons.status} = 'not_started')::int as "notStarted",
      count(${lessons.id}) filter (where ${lessons.status} = 'in_progress')::int as "inProgress",
      count(${lessons.id}) filter (where ${lessons.status} = 'done')::int as "done",
      count(${lessons.id}) filter (where ${lessons.status} = 'revise')::int as "revise"
    from ${subjects}
    join ${semesters} on ${semesters.id} = ${subjects.semesterId}
    join ${years} on ${years.id} = ${semesters.yearId}
    join ${programs} on ${programs.id} = ${years.programId}
    left join ${lessons} on ${lessons.subjectId} = ${subjects.id}
    where ${subjects.userId} = ${auth.userId}
    group by ${programs.id}, ${years.id}, ${semesters.id}, ${subjects.id}
    order by ${programs.course}, ${programs.exam}, ${years.number}, ${semesters.number}, ${subjects.position}
  `);
  return rows.map((row) => ({
    ...row,
    href: hierarchyHrefFromSlugs({
      course: row.courseSlug,
      year: row.yearSlug,
      semester: row.semesterSlug,
      subject: row.subjectSlug,
    }),
  }));
}
