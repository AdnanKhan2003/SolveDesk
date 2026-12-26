import { and, desc, eq, ilike, inArray, or } from "drizzle-orm";
import { db } from "@/db";
import { formulas, lessons, notes, programs, resources, semesters, subjects, units, years } from "@/db/schema";

const PER_TYPE = 8;

// % and _ typed by the user match literally
const containsPattern = (q: string) => `%${q.replace(/[\\%_]/g, (c) => `\\${c}`)}%`;

export const searchRepository = {
  async search(userId: string, q: string) {
    const p = containsPattern(q);
    const [courseRows, subjectRows, unitRows, lessonRows, noteRows, formulaRows, resourceRows] = await Promise.all([
      db
        .select({ id: programs.id, course: programs.course, exam: programs.exam })
        .from(programs)
        .where(and(eq(programs.userId, userId), or(ilike(programs.course, p), ilike(programs.exam, p))))
        .limit(PER_TYPE),
      db
        .select({ id: subjects.id, name: subjects.name, code: subjects.code, semester: semesters.label })
        .from(subjects)
        .innerJoin(semesters, eq(semesters.id, subjects.semesterId))
        .where(and(eq(subjects.userId, userId), or(ilike(subjects.name, p), ilike(subjects.code, p))))
        .limit(PER_TYPE),
      db
        .select({ id: units.id, title: units.title, subjectId: units.subjectId, subject: subjects.name })
        .from(units)
        .innerJoin(subjects, eq(subjects.id, units.subjectId))
        .where(and(eq(units.userId, userId), ilike(units.title, p)))
        .limit(PER_TYPE),
      db
        .select({ id: lessons.id, title: lessons.title, status: lessons.status, subject: subjects.name, unit: units.title })
        .from(lessons)
        .innerJoin(subjects, eq(subjects.id, lessons.subjectId))
        .leftJoin(units, eq(units.id, lessons.unitId))
        .where(and(eq(lessons.userId, userId), ilike(lessons.title, p)))
        .limit(PER_TYPE),
      db
        .select({
          id: notes.id,
          kind: notes.kind,
          lessonId: notes.lessonId,
          subjectId: notes.subjectId,
          semesterId: notes.semesterId,
          yearId: notes.yearId,
          body: notes.bodyMarkdown,
        })
        .from(notes)
        .where(and(eq(notes.userId, userId), ilike(notes.bodyMarkdown, p)))
        .orderBy(desc(notes.updatedAt))
        .limit(PER_TYPE),
      db
        .select({
          id: formulas.id,
          title: formulas.title,
          lessonId: formulas.lessonId,
          semesterId: formulas.semesterId,
          yearId: formulas.yearId,
        })
        .from(formulas)
        .where(
          and(eq(formulas.userId, userId), or(ilike(formulas.title, p), ilike(formulas.description, p), ilike(formulas.latex, p)))
        )
        .limit(PER_TYPE),
      db
        .select({
          id: resources.id,
          title: resources.title,
          kind: resources.kind,
          subjectId: resources.subjectId,
          semesterId: resources.semesterId,
        })
        .from(resources)
        .where(and(eq(resources.userId, userId), ilike(resources.title, p)))
        .limit(PER_TYPE),
    ]);
    return { courseRows, subjectRows, unitRows, lessonRows, noteRows, formulaRows, resourceRows };
  },

  // titles for the scopes notes and formulas hang off, so results can say where they are
  async scopeTitles(ids: { lessonIds: string[]; semesterIds: string[]; yearIds: string[]; subjectIds: string[] }) {
    const [l, sem, y, sub] = await Promise.all([
      ids.lessonIds.length ? db.select({ id: lessons.id, title: lessons.title }).from(lessons).where(inArray(lessons.id, ids.lessonIds)) : [],
      ids.semesterIds.length ? db.select({ id: semesters.id, title: semesters.label }).from(semesters).where(inArray(semesters.id, ids.semesterIds)) : [],
      ids.yearIds.length ? db.select({ id: years.id, title: years.label }).from(years).where(inArray(years.id, ids.yearIds)) : [],
      ids.subjectIds.length ? db.select({ id: subjects.id, title: subjects.name }).from(subjects).where(inArray(subjects.id, ids.subjectIds)) : [],
    ]);
    return new Map([...l, ...sem, ...y, ...sub].map((r) => [r.id, r.title]));
  },

  async revisionQueue(userId: string) {
    return db
      .select({
        id: lessons.id,
        title: lessons.title,
        status: lessons.status,
        updatedAt: lessons.updatedAt,
        subjectId: subjects.id,
        subjectName: subjects.name,
        courseId: programs.id,
        courseTitle: programs.course,
        exam: programs.exam,
      })
      .from(lessons)
      .innerJoin(subjects, eq(subjects.id, lessons.subjectId))
      .innerJoin(semesters, eq(semesters.id, subjects.semesterId))
      .innerJoin(years, eq(years.id, semesters.yearId))
      .innerJoin(programs, eq(programs.id, years.programId))
      .where(and(eq(lessons.userId, userId), inArray(lessons.status, ["revise", "in_progress"])))
      .orderBy(desc(lessons.updatedAt))
      .limit(100);
  },
};
