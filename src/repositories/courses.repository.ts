import { db } from "@/db";
import { courses as coursesTable, subjects as subjectsTable } from "@/db/schema";
import { desc, eq, sql } from "drizzle-orm";

export type CourseRow = typeof coursesTable.$inferSelect;

export interface InsertCourseData {
  id: string;
  userId?: string | null;
  title: string;
  category: string;
  description?: string | null;
}

export interface CourseWithCountRow {
  course: CourseRow;
  subjectCount: number;
}

/**
 * Repository layer for course/exam database operations
 */
export const coursesRepository = {
  async findCourses(userId?: string): Promise<CourseWithCountRow[]> {
    const baseQuery = db
      .select({
        course: coursesTable,
        subjectCount: sql<number>`count(${subjectsTable.id})`,
      })
      .from(coursesTable)
      .leftJoin(subjectsTable, eq(subjectsTable.courseId, coursesTable.id))
      .groupBy(coursesTable.id)
      .orderBy(desc(coursesTable.createdAt));

    const rows = userId
      ? await baseQuery.where(eq(coursesTable.userId, userId))
      : await baseQuery;

    return rows.map((r) => ({
      course: r.course,
      subjectCount: Number(r.subjectCount || 0),
    }));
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
