import { db } from "@/db";
import {
  courses as coursesTable,
  subjects as subjectsTable,
  subjectNotes as subjectNotesTable,
  papers as papersTable,
  user as userTable,
} from "@/db/schema";
import { desc, eq, inArray, sql } from "drizzle-orm";

export type CourseRow = typeof coursesTable.$inferSelect;

export interface InsertCourseData {
  id: string;
  userId?: string | null;
  title: string;
  category: string;
  description?: string | null;
}

export interface CourseNestedItemRow {
  type: "subject" | "topic" | "paper";
  title: string;
  href: string;
}

export interface CourseWithCountRow {
  course: CourseRow;
  subjectCount: number;
  userName: string | null;
  userEmail: string | null;
  nestedItems: CourseNestedItemRow[];
}

/**
 * Repository layer for course/exam database operations
 */
export const coursesRepository = {
  async findCourses(userId?: string): Promise<CourseWithCountRow[]> {
    const baseQuery = db
      .select({
        course: coursesTable,
        subjectCount: sql<number>`count(distinct ${subjectsTable.id})`,
        userName: userTable.name,
        userEmail: userTable.email,
      })
      .from(coursesTable)
      .leftJoin(subjectsTable, eq(subjectsTable.courseId, coursesTable.id))
      .leftJoin(userTable, eq(userTable.id, coursesTable.userId))
      .groupBy(coursesTable.id, userTable.id)
      .orderBy(desc(coursesTable.createdAt));

    const rows = userId
      ? await baseQuery.where(eq(coursesTable.userId, userId))
      : await baseQuery;

    const courseIds = rows.map((r) => r.course.id);
    const nestedByCourse = new Map<string, CourseNestedItemRow[]>();

    if (courseIds.length > 0) {
      const subjectRows = await db
        .select({
          id: subjectsTable.id,
          courseId: subjectsTable.courseId,
          name: subjectsTable.name,
          code: subjectsTable.code,
        })
        .from(subjectsTable)
        .where(inArray(subjectsTable.courseId, courseIds));

      const subjectIds = subjectRows.map((s) => s.id);
      const subjectToCourse = new Map(subjectRows.map((s) => [s.id, s.courseId]));

      for (const s of subjectRows) {
        const list = nestedByCourse.get(s.courseId) || [];
        list.push({
          type: "subject",
          title: s.code ? `${s.name} (${s.code})` : s.name,
          href: `/subjects/${s.id}`,
        });
        nestedByCourse.set(s.courseId, list);
      }

      if (subjectIds.length > 0) {
        const [topicRows, paperRows] = await Promise.all([
          db
            .select({
              id: subjectNotesTable.id,
              subjectId: subjectNotesTable.subjectId,
              title: subjectNotesTable.title,
            })
            .from(subjectNotesTable)
            .where(inArray(subjectNotesTable.subjectId, subjectIds)),
          db
            .select({
              id: papersTable.id,
              subjectId: papersTable.subjectId,
              title: papersTable.title,
              examYear: papersTable.examYear,
            })
            .from(papersTable)
            .where(inArray(papersTable.subjectId, subjectIds)),
        ]);

        for (const t of topicRows) {
          const courseId = subjectToCourse.get(t.subjectId);
          if (!courseId) continue;
          const list = nestedByCourse.get(courseId) || [];
          list.push({
            type: "topic",
            title: t.title,
            href: `/subjects/${t.subjectId}`,
          });
          nestedByCourse.set(courseId, list);
        }

        for (const p of paperRows) {
          if (!p.subjectId) continue;
          const courseId = subjectToCourse.get(p.subjectId);
          if (!courseId) continue;
          const list = nestedByCourse.get(courseId) || [];
          list.push({
            type: "paper",
            title: p.examYear ? `${p.title} · ${p.examYear}` : p.title,
            href: `/papers/${p.id}`,
          });
          nestedByCourse.set(courseId, list);
        }
      }
    }

    return rows.map((r) => ({
      course: r.course,
      subjectCount: Number(r.subjectCount || 0),
      userName: r.userName ?? null,
      userEmail: r.userEmail ?? null,
      nestedItems: nestedByCourse.get(r.course.id) || [],
    }));
  },

  async findByIdWithOwner(courseId: string): Promise<{
    course: CourseRow;
    userName: string | null;
    userEmail: string | null;
  } | null> {
    const rows = await db
      .select({
        course: coursesTable,
        userName: userTable.name,
        userEmail: userTable.email,
      })
      .from(coursesTable)
      .leftJoin(userTable, eq(userTable.id, coursesTable.userId))
      .where(eq(coursesTable.id, courseId))
      .limit(1);

    return rows[0] ?? null;
  },

  async findById(courseId: string): Promise<CourseRow | null> {
    const rows = await db
      .select()
      .from(coursesTable)
      .where(eq(coursesTable.id, courseId))
      .limit(1);

    return rows[0] ?? null;
  },

  async create(data: InsertCourseData): Promise<CourseRow> {
    const [row] = await db
      .insert(coursesTable)
      .values({
        id: data.id,
        userId: data.userId || null,
        title: data.title,
        category: data.category,
        description: data.description || "",
      })
      .returning();

    return row;
  },

  async update(
    courseId: string,
    data: Partial<{ title: string; category: string; description: string }>
  ): Promise<CourseRow | null> {
    const [row] = await db
      .update(coursesTable)
      .set({ ...data, updatedAt: new Date() })
      .where(eq(coursesTable.id, courseId))
      .returning();

    return row ?? null;
  },

  async deleteById(courseId: string): Promise<boolean> {
    const result = await db
      .delete(coursesTable)
      .where(eq(coursesTable.id, courseId))
      .returning({ id: coursesTable.id });

    return result.length > 0;
  },
};
