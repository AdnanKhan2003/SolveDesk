import { and, asc, eq, inArray, or } from "drizzle-orm";
import { db } from "@/db";
import { lessons, programs, resources, semesters, subjects, units, years } from "@/db/schema";

export type CourseRow = typeof programs.$inferSelect;
export type YearRow = typeof years.$inferSelect;
export type SemesterRow = typeof semesters.$inferSelect;
export type SubjectRow = typeof subjects.$inferSelect;
export type UnitRow = typeof units.$inferSelect;
export type LessonRow = typeof lessons.$inferSelect;

export const coursesRepo = {
  async findById(id: string) {
    const [row] = await db.select().from(programs).where(eq(programs.id, id)).limit(1);
    return row ?? null;
  },
  async listByUser(userId: string) {
    return db
      .select()
      .from(programs)
      .where(eq(programs.userId, userId))
      .orderBy(asc(programs.course), asc(programs.exam));
  },
  async insert(values: typeof programs.$inferInsert) {
    const [row] = await db.insert(programs).values(values).returning();
    return row;
  },
  async update(id: string, values: Partial<typeof programs.$inferInsert>) {
    const [row] = await db
      .update(programs)
      .set({ ...values, updatedAt: new Date() })
      .where(eq(programs.id, id))
      .returning();
    return row ?? null;
  },
  async delete(id: string) {
    await db.delete(programs).where(eq(programs.id, id));
  },
};

export const yearsRepo = {
  async listByParents(programIds: string[]) {
    if (!programIds.length) return [];
    return db.select().from(years).where(inArray(years.programId, programIds)).orderBy(asc(years.number));
  },
  async findById(id: string) {
    const [row] = await db.select().from(years).where(eq(years.id, id)).limit(1);
    return row ?? null;
  },
  async listByParent(programId: string) {
    return db.select().from(years).where(eq(years.programId, programId)).orderBy(asc(years.number));
  },
  async insert(values: typeof years.$inferInsert) {
    const [row] = await db.insert(years).values(values).returning();
    return row;
  },
  async update(id: string, values: Partial<typeof years.$inferInsert>) {
    const [row] = await db
      .update(years)
      .set({ ...values, updatedAt: new Date() })
      .where(eq(years.id, id))
      .returning();
    return row ?? null;
  },
  async delete(id: string) {
    await db.delete(years).where(eq(years.id, id));
  },
};

export const semestersRepo = {
  async listByParents(yearIds: string[]) {
    if (!yearIds.length) return [];
    return db
      .select()
      .from(semesters)
      .where(inArray(semesters.yearId, yearIds))
      .orderBy(asc(semesters.number));
  },
  async findById(id: string) {
    const [row] = await db.select().from(semesters).where(eq(semesters.id, id)).limit(1);
    return row ?? null;
  },
  async listByParent(yearId: string) {
    return db
      .select()
      .from(semesters)
      .where(eq(semesters.yearId, yearId))
      .orderBy(asc(semesters.number));
  },
  async insert(values: typeof semesters.$inferInsert) {
    const [row] = await db.insert(semesters).values(values).returning();
    return row;
  },
  async update(id: string, values: Partial<typeof semesters.$inferInsert>) {
    const [row] = await db
      .update(semesters)
      .set({ ...values, updatedAt: new Date() })
      .where(eq(semesters.id, id))
      .returning();
    return row ?? null;
  },
  async delete(id: string) {
    await db.delete(semesters).where(eq(semesters.id, id));
  },
};

export const subjectsRepo = {
  async listByParents(semesterIds: string[]) {
    if (!semesterIds.length) return [];
    return db
      .select()
      .from(subjects)
      .where(inArray(subjects.semesterId, semesterIds))
      .orderBy(asc(subjects.position), asc(subjects.createdAt));
  },
  async findById(id: string) {
    const [row] = await db.select().from(subjects).where(eq(subjects.id, id)).limit(1);
    return row ?? null;
  },
  async listByParent(semesterId: string) {
    return db
      .select()
      .from(subjects)
      .where(eq(subjects.semesterId, semesterId))
      .orderBy(asc(subjects.position), asc(subjects.createdAt));
  },
  async nextPosition(semesterId: string) {
    const rows = await db
      .select({ position: subjects.position })
      .from(subjects)
      .where(eq(subjects.semesterId, semesterId));
    return rows.reduce((max, r) => Math.max(max, r.position + 1), 0);
  },
  async insert(values: typeof subjects.$inferInsert) {
    const [row] = await db.insert(subjects).values(values).returning();
    return row;
  },
  async update(id: string, values: Partial<typeof subjects.$inferInsert>) {
    const [row] = await db
      .update(subjects)
      .set({ ...values, updatedAt: new Date() })
      .where(eq(subjects.id, id))
      .returning();
    return row ?? null;
  },
  async delete(id: string) {
    await db.delete(subjects).where(eq(subjects.id, id));
  },
};

export const unitsRepo = {
  async findById(id: string) {
    const [row] = await db.select().from(units).where(eq(units.id, id)).limit(1);
    return row ?? null;
  },
  async listByParent(subjectId: string) {
    return db
      .select()
      .from(units)
      .where(eq(units.subjectId, subjectId))
      .orderBy(asc(units.position), asc(units.createdAt));
  },
  async nextPosition(subjectId: string) {
    const rows = await db
      .select({ position: units.position })
      .from(units)
      .where(eq(units.subjectId, subjectId));
    return rows.reduce((max, r) => Math.max(max, r.position + 1), 0);
  },
  async insert(values: typeof units.$inferInsert) {
    const [row] = await db.insert(units).values(values).returning();
    return row;
  },
  async update(id: string, values: Partial<typeof units.$inferInsert>) {
    const [row] = await db
      .update(units)
      .set({ ...values, updatedAt: new Date() })
      .where(eq(units.id, id))
      .returning();
    return row ?? null;
  },
  async delete(id: string) {
    await db.delete(units).where(eq(units.id, id));
  },
};

export const lessonsRepo = {
  async listByParents(subjectIds: string[]) {
    if (!subjectIds.length) return [];
    return db
      .select()
      .from(lessons)
      .where(inArray(lessons.subjectId, subjectIds))
      .orderBy(asc(lessons.position), asc(lessons.createdAt));
  },
  async findById(id: string) {
    const [row] = await db.select().from(lessons).where(eq(lessons.id, id)).limit(1);
    return row ?? null;
  },
  async listByParent(subjectId: string) {
    return db
      .select()
      .from(lessons)
      .where(eq(lessons.subjectId, subjectId))
      .orderBy(asc(lessons.position), asc(lessons.createdAt));
  },
  async nextPosition(subjectId: string) {
    const rows = await db
      .select({ position: lessons.position })
      .from(lessons)
      .where(eq(lessons.subjectId, subjectId));
    return rows.reduce((max, r) => Math.max(max, r.position + 1), 0);
  },
  async insert(values: typeof lessons.$inferInsert) {
    const [row] = await db.insert(lessons).values(values).returning();
    return row;
  },
  async update(id: string, values: Partial<typeof lessons.$inferInsert>) {
    const [row] = await db
      .update(lessons)
      .set({ ...values, updatedAt: new Date() })
      .where(eq(lessons.id, id))
      .returning();
    return row ?? null;
  },
  async delete(id: string) {
    await db.delete(lessons).where(eq(lessons.id, id));
  },
};

export async function subtreeIds(
  level: "course" | "year" | "semester" | "subject" | "lesson",
  id: string
): Promise<{ yearIds: string[]; semesterIds: string[]; subjectIds: string[]; lessonIds: string[] }> {
  const pick = <T extends { id: string }>(rows: T[]) => rows.map((r) => r.id);

  const yearIds =
    level === "course"
      ? pick(await db.select({ id: years.id }).from(years).where(eq(years.programId, id)))
      : level === "year"
        ? [id]
        : [];
  const semesterIds =
    level === "semester"
      ? [id]
      : yearIds.length
        ? pick(await db.select({ id: semesters.id }).from(semesters).where(inArray(semesters.yearId, yearIds)))
        : [];
  const subjectIds =
    level === "subject"
      ? [id]
      : semesterIds.length
        ? pick(await db.select({ id: subjects.id }).from(subjects).where(inArray(subjects.semesterId, semesterIds)))
        : [];
  const lessonIds =
    level === "lesson"
      ? [id]
      : subjectIds.length
        ? pick(await db.select({ id: lessons.id }).from(lessons).where(inArray(lessons.subjectId, subjectIds)))
        : [];

  return { yearIds, semesterIds, subjectIds, lessonIds };
}

export async function reorderRows(
  table: typeof subjects | typeof units | typeof lessons,
  parentColumn: typeof subjects.semesterId | typeof units.subjectId | typeof lessons.subjectId,
  parentId: string,
  ids: string[]
): Promise<void> {
  await db.transaction(async (tx) => {
    for (const [position, rowId] of ids.entries()) {
      await tx
        .update(table)
        .set({ position })
        .where(and(eq(table.id, rowId), eq(parentColumn, parentId)));
    }
  });
}

export async function resourceIdsWithFiles(semesterIds: string[], subjectIds: string[]): Promise<string[]> {
  if (semesterIds.length === 0 && subjectIds.length === 0) return [];
  const rows = await db
    .select({ id: resources.id })
    .from(resources)
    .where(
      and(
        or(inArray(resources.semesterId, semesterIds), inArray(resources.subjectId, subjectIds)),
        eq(resources.hasFile, true)
      )
    );
  return rows.map((r) => r.id);
}
