import { and, desc, eq, ilike, inArray, or } from "drizzle-orm";
import { db } from "@/db";
import { formulas, lessons, notes, programs, resources, semesters, subjects, units, years } from "@/db/schema";
import { hierarchyHrefFromSlugs } from "@/lib/hierarchy-routes";

const PER_TYPE = 8;

// % and _ typed by the user match literally
const containsPattern = (q: string) => `%${q.replace(/[\\%_]/g, (c) => `\\${c}`)}%`;

export const searchRepository = {
  async search(userId: string, q: string) {
    const p = containsPattern(q);
    const [courseRows, subjectRows, unitRows, lessonRows, noteRows, formulaRows, resourceRows] = await Promise.all([
      db
        .select({ id: programs.id, course: programs.course, exam: programs.exam, slug: programs.slug })
        .from(programs)
        .where(and(eq(programs.userId, userId), or(ilike(programs.course, p), ilike(programs.exam, p))))
        .limit(PER_TYPE),
      db
        .select({
          id: subjects.id,
          name: subjects.name,
          code: subjects.code,
          semester: semesters.label,
          subjectSlug: subjects.slug,
          semesterSlug: semesters.slug,
          yearSlug: years.slug,
          courseSlug: programs.slug,
        })
        .from(subjects)
        .innerJoin(semesters, eq(semesters.id, subjects.semesterId))
        .innerJoin(years, eq(years.id, semesters.yearId))
        .innerJoin(programs, eq(programs.id, years.programId))
        .where(and(eq(subjects.userId, userId), or(ilike(subjects.name, p), ilike(subjects.code, p))))
        .limit(PER_TYPE),
      db
        .select({
          id: units.id,
          title: units.title,
          subjectId: units.subjectId,
          subject: subjects.name,
          subjectSlug: subjects.slug,
          semesterSlug: semesters.slug,
          yearSlug: years.slug,
          courseSlug: programs.slug,
        })
        .from(units)
        .innerJoin(subjects, eq(subjects.id, units.subjectId))
        .innerJoin(semesters, eq(semesters.id, subjects.semesterId))
        .innerJoin(years, eq(years.id, semesters.yearId))
        .innerJoin(programs, eq(programs.id, years.programId))
        .where(and(eq(units.userId, userId), ilike(units.title, p)))
        .limit(PER_TYPE),
      db
        .select({
          id: lessons.id,
          title: lessons.title,
          status: lessons.status,
          subject: subjects.name,
          unit: units.title,
          lessonSlug: lessons.slug,
          unitSlug: units.slug,
          subjectSlug: subjects.slug,
          semesterSlug: semesters.slug,
          yearSlug: years.slug,
          courseSlug: programs.slug,
        })
        .from(lessons)
        .innerJoin(subjects, eq(subjects.id, lessons.subjectId))
        .innerJoin(semesters, eq(semesters.id, subjects.semesterId))
        .innerJoin(years, eq(years.id, semesters.yearId))
        .innerJoin(programs, eq(programs.id, years.programId))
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

  // canonical titles and hrefs for the scopes notes, formulas and resources hang off
  async scopeDestinations(ids: { lessonIds: string[]; semesterIds: string[]; yearIds: string[]; subjectIds: string[] }) {
    const unique = (values: string[]) => [...new Set(values)];
    const lessonIds = unique(ids.lessonIds);
    const semesterIds = unique(ids.semesterIds);
    const yearIds = unique(ids.yearIds);
    const subjectIds = unique(ids.subjectIds);

    const [lessonRows, semesterRows, yearRows, subjectRows] = await Promise.all([
      lessonIds.length
        ? db
            .select({
              id: lessons.id,
              title: lessons.title,
              lessonSlug: lessons.slug,
              unitSlug: units.slug,
              subjectSlug: subjects.slug,
              semesterSlug: semesters.slug,
              yearSlug: years.slug,
              courseSlug: programs.slug,
            })
            .from(lessons)
            .innerJoin(subjects, eq(subjects.id, lessons.subjectId))
            .innerJoin(semesters, eq(semesters.id, subjects.semesterId))
            .innerJoin(years, eq(years.id, semesters.yearId))
            .innerJoin(programs, eq(programs.id, years.programId))
            .leftJoin(units, eq(units.id, lessons.unitId))
            .where(inArray(lessons.id, lessonIds))
        : [],
      semesterIds.length
        ? db
            .select({
              id: semesters.id,
              title: semesters.label,
              semesterSlug: semesters.slug,
              yearSlug: years.slug,
              courseSlug: programs.slug,
            })
            .from(semesters)
            .innerJoin(years, eq(years.id, semesters.yearId))
            .innerJoin(programs, eq(programs.id, years.programId))
            .where(inArray(semesters.id, semesterIds))
        : [],
      yearIds.length
        ? db
            .select({
              id: years.id,
              title: years.label,
              yearSlug: years.slug,
              courseSlug: programs.slug,
            })
            .from(years)
            .innerJoin(programs, eq(programs.id, years.programId))
            .where(inArray(years.id, yearIds))
        : [],
      subjectIds.length
        ? db
            .select({
              id: subjects.id,
              title: subjects.name,
              subjectSlug: subjects.slug,
              semesterSlug: semesters.slug,
              yearSlug: years.slug,
              courseSlug: programs.slug,
            })
            .from(subjects)
            .innerJoin(semesters, eq(semesters.id, subjects.semesterId))
            .innerJoin(years, eq(years.id, semesters.yearId))
            .innerJoin(programs, eq(programs.id, years.programId))
            .where(inArray(subjects.id, subjectIds))
        : [],
    ]);

    const destinations = new Map<string, { title: string; href: string }>();
    for (const row of lessonRows) {
      destinations.set(row.id, {
        title: row.title,
        href: hierarchyHrefFromSlugs({
          course: row.courseSlug,
          year: row.yearSlug,
          semester: row.semesterSlug,
          subject: row.subjectSlug,
          unit: row.unitSlug,
          lesson: row.lessonSlug,
        }),
      });
    }
    for (const row of subjectRows) {
      destinations.set(row.id, {
        title: row.title,
        href: hierarchyHrefFromSlugs({
          course: row.courseSlug,
          year: row.yearSlug,
          semester: row.semesterSlug,
          subject: row.subjectSlug,
        }),
      });
    }
    for (const row of semesterRows) {
      destinations.set(row.id, {
        title: row.title,
        href: hierarchyHrefFromSlugs({
          course: row.courseSlug,
          year: row.yearSlug,
          semester: row.semesterSlug,
        }),
      });
    }
    for (const row of yearRows) {
      destinations.set(row.id, {
        title: row.title,
        href: hierarchyHrefFromSlugs({ course: row.courseSlug, year: row.yearSlug }),
      });
    }
    return destinations;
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
        lessonSlug: lessons.slug,
        unitSlug: units.slug,
        subjectSlug: subjects.slug,
        semesterSlug: semesters.slug,
        yearSlug: years.slug,
        courseSlug: programs.slug,
      })
      .from(lessons)
      .innerJoin(subjects, eq(subjects.id, lessons.subjectId))
      .innerJoin(semesters, eq(semesters.id, subjects.semesterId))
      .innerJoin(years, eq(years.id, semesters.yearId))
      .innerJoin(programs, eq(programs.id, years.programId))
      .leftJoin(units, eq(units.id, lessons.unitId))
      .where(and(eq(lessons.userId, userId), inArray(lessons.status, ["revise", "in_progress"])))
      .orderBy(desc(lessons.updatedAt))
      .limit(100);
  },
};
