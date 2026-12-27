import { and, asc, eq, inArray, ne, or } from "drizzle-orm";
import { db } from "@/db";
import { hierarchyRouteAliases, lessons, programs, resources, semesters, subjects, units, years } from "@/db/schema";
import { ROOT_ROUTE_PARENT, type HierarchySlugLevel } from "@/lib/hierarchy-slugs";

type Transaction = Parameters<Parameters<typeof db.transaction>[0]>[0];
export type DbExecutor = typeof db | Transaction;

export type CourseRow = typeof programs.$inferSelect;
export type YearRow = typeof years.$inferSelect;
export type SemesterRow = typeof semesters.$inferSelect;
export type SubjectRow = typeof subjects.$inferSelect;
export type UnitRow = typeof units.$inferSelect;
export type LessonRow = typeof lessons.$inferSelect;

export const routeAliasesRepo = {
  async listForScope(
    userId: string,
    level: HierarchySlugLevel,
    parentId: string,
    exceptNodeId?: string,
    executor: DbExecutor = db
  ) {
    const conditions = [
      eq(hierarchyRouteAliases.userId, userId),
      eq(hierarchyRouteAliases.level, level),
      eq(hierarchyRouteAliases.parentId, parentId),
    ];
    if (exceptNodeId) conditions.push(ne(hierarchyRouteAliases.nodeId, exceptNodeId));
    return executor
      .select({ slug: hierarchyRouteAliases.slug, nodeId: hierarchyRouteAliases.nodeId })
      .from(hierarchyRouteAliases)
      .where(and(...conditions));
  },
  async find(userId: string, level: HierarchySlugLevel, parentId: string, slug: string, executor: DbExecutor = db) {
    const [row] = await executor
      .select({ nodeId: hierarchyRouteAliases.nodeId })
      .from(hierarchyRouteAliases)
      .where(
        and(
          eq(hierarchyRouteAliases.userId, userId),
          eq(hierarchyRouteAliases.level, level),
          eq(hierarchyRouteAliases.parentId, parentId),
          eq(hierarchyRouteAliases.slug, slug)
        )
      )
      .limit(1);
    return row?.nodeId ?? null;
  },
  async add(
    input: {
      userId: string;
      level: HierarchySlugLevel;
      nodeId: string;
      parentId: string;
      slug: string;
    },
    executor: DbExecutor = db
  ) {
    await executor
      .insert(hierarchyRouteAliases)
      .values({ id: crypto.randomUUID(), ...input })
      .onConflictDoNothing();
  },
  async deleteForNodes(userId: string, nodeIds: string[], executor: DbExecutor = db) {
    if (!nodeIds.length) return;
    await executor
      .delete(hierarchyRouteAliases)
      .where(and(eq(hierarchyRouteAliases.userId, userId), inArray(hierarchyRouteAliases.nodeId, nodeIds)));
  },
};

export const coursesRepo = {
  async findById(id: string, executor: DbExecutor = db) {
    const [row] = await executor.select().from(programs).where(eq(programs.id, id)).limit(1);
    return row ?? null;
  },
  async listByUser(userId: string, executor: DbExecutor = db) {
    return executor
      .select()
      .from(programs)
      .where(eq(programs.userId, userId))
      .orderBy(asc(programs.course), asc(programs.exam));
  },
  async listRouteCandidates(slug: string, executor: DbExecutor = db) {
    const aliasIds = executor
      .select({ nodeId: hierarchyRouteAliases.nodeId })
      .from(hierarchyRouteAliases)
      .where(
        and(
          eq(hierarchyRouteAliases.level, "course"),
          eq(hierarchyRouteAliases.parentId, ROOT_ROUTE_PARENT),
          eq(hierarchyRouteAliases.slug, slug)
        )
      );
    return executor
      .select()
      .from(programs)
      .where(or(eq(programs.slug, slug), inArray(programs.id, aliasIds)));
  },
  async insert(values: typeof programs.$inferInsert, executor: DbExecutor = db) {
    const [row] = await executor.insert(programs).values(values).returning();
    return row;
  },
  async update(id: string, values: Partial<typeof programs.$inferInsert>, executor: DbExecutor = db) {
    const [row] = await executor
      .update(programs)
      .set({ ...values, updatedAt: new Date() })
      .where(eq(programs.id, id))
      .returning();
    return row ?? null;
  },
  async delete(id: string, executor: DbExecutor = db) {
    await executor.delete(programs).where(eq(programs.id, id));
  },
};

export const yearsRepo = {
  async listByParents(programIds: string[], executor: DbExecutor = db) {
    if (!programIds.length) return [];
    return executor.select().from(years).where(inArray(years.programId, programIds)).orderBy(asc(years.number));
  },
  async findById(id: string, executor: DbExecutor = db) {
    const [row] = await executor.select().from(years).where(eq(years.id, id)).limit(1);
    return row ?? null;
  },
  async listByParent(programId: string, executor: DbExecutor = db) {
    return executor.select().from(years).where(eq(years.programId, programId)).orderBy(asc(years.number));
  },
  async insert(values: typeof years.$inferInsert, executor: DbExecutor = db) {
    const [row] = await executor.insert(years).values(values).returning();
    return row;
  },
  async update(id: string, values: Partial<typeof years.$inferInsert>, executor: DbExecutor = db) {
    const [row] = await executor
      .update(years)
      .set({ ...values, updatedAt: new Date() })
      .where(eq(years.id, id))
      .returning();
    return row ?? null;
  },
  async delete(id: string, executor: DbExecutor = db) {
    await executor.delete(years).where(eq(years.id, id));
  },
};

export const semestersRepo = {
  async listByParents(yearIds: string[], executor: DbExecutor = db) {
    if (!yearIds.length) return [];
    return executor
      .select()
      .from(semesters)
      .where(inArray(semesters.yearId, yearIds))
      .orderBy(asc(semesters.number));
  },
  async findById(id: string, executor: DbExecutor = db) {
    const [row] = await executor.select().from(semesters).where(eq(semesters.id, id)).limit(1);
    return row ?? null;
  },
  async listByParent(yearId: string, executor: DbExecutor = db) {
    return executor
      .select()
      .from(semesters)
      .where(eq(semesters.yearId, yearId))
      .orderBy(asc(semesters.number));
  },
  async insert(values: typeof semesters.$inferInsert, executor: DbExecutor = db) {
    const [row] = await executor.insert(semesters).values(values).returning();
    return row;
  },
  async update(id: string, values: Partial<typeof semesters.$inferInsert>, executor: DbExecutor = db) {
    const [row] = await executor
      .update(semesters)
      .set({ ...values, updatedAt: new Date() })
      .where(eq(semesters.id, id))
      .returning();
    return row ?? null;
  },
  async delete(id: string, executor: DbExecutor = db) {
    await executor.delete(semesters).where(eq(semesters.id, id));
  },
};

export const subjectsRepo = {
  async listByParents(semesterIds: string[], executor: DbExecutor = db) {
    if (!semesterIds.length) return [];
    return executor
      .select()
      .from(subjects)
      .where(inArray(subjects.semesterId, semesterIds))
      .orderBy(asc(subjects.position), asc(subjects.createdAt));
  },
  async findById(id: string, executor: DbExecutor = db) {
    const [row] = await executor.select().from(subjects).where(eq(subjects.id, id)).limit(1);
    return row ?? null;
  },
  async listByParent(semesterId: string, executor: DbExecutor = db) {
    return executor
      .select()
      .from(subjects)
      .where(eq(subjects.semesterId, semesterId))
      .orderBy(asc(subjects.position), asc(subjects.createdAt));
  },
  async nextPosition(semesterId: string, executor: DbExecutor = db) {
    const rows = await executor
      .select({ position: subjects.position })
      .from(subjects)
      .where(eq(subjects.semesterId, semesterId));
    return rows.reduce((max, r) => Math.max(max, r.position + 1), 0);
  },
  async insert(values: typeof subjects.$inferInsert, executor: DbExecutor = db) {
    const [row] = await executor.insert(subjects).values(values).returning();
    return row;
  },
  async update(id: string, values: Partial<typeof subjects.$inferInsert>, executor: DbExecutor = db) {
    const [row] = await executor
      .update(subjects)
      .set({ ...values, updatedAt: new Date() })
      .where(eq(subjects.id, id))
      .returning();
    return row ?? null;
  },
  async delete(id: string, executor: DbExecutor = db) {
    await executor.delete(subjects).where(eq(subjects.id, id));
  },
};

export const unitsRepo = {
  async findById(id: string, executor: DbExecutor = db) {
    const [row] = await executor.select().from(units).where(eq(units.id, id)).limit(1);
    return row ?? null;
  },
  async listByParent(subjectId: string, executor: DbExecutor = db) {
    return executor
      .select()
      .from(units)
      .where(eq(units.subjectId, subjectId))
      .orderBy(asc(units.position), asc(units.createdAt));
  },
  async nextPosition(subjectId: string, executor: DbExecutor = db) {
    const rows = await executor
      .select({ position: units.position })
      .from(units)
      .where(eq(units.subjectId, subjectId));
    return rows.reduce((max, r) => Math.max(max, r.position + 1), 0);
  },
  async insert(values: typeof units.$inferInsert, executor: DbExecutor = db) {
    const [row] = await executor.insert(units).values(values).returning();
    return row;
  },
  async update(id: string, values: Partial<typeof units.$inferInsert>, executor: DbExecutor = db) {
    const [row] = await executor
      .update(units)
      .set({ ...values, updatedAt: new Date() })
      .where(eq(units.id, id))
      .returning();
    return row ?? null;
  },
  async delete(id: string, executor: DbExecutor = db) {
    await executor.delete(units).where(eq(units.id, id));
  },
};

export const lessonsRepo = {
  async listByParents(subjectIds: string[], executor: DbExecutor = db) {
    if (!subjectIds.length) return [];
    return executor
      .select()
      .from(lessons)
      .where(inArray(lessons.subjectId, subjectIds))
      .orderBy(asc(lessons.position), asc(lessons.createdAt));
  },
  async findById(id: string, executor: DbExecutor = db) {
    const [row] = await executor.select().from(lessons).where(eq(lessons.id, id)).limit(1);
    return row ?? null;
  },
  async listByParent(subjectId: string, executor: DbExecutor = db) {
    return executor
      .select()
      .from(lessons)
      .where(eq(lessons.subjectId, subjectId))
      .orderBy(asc(lessons.position), asc(lessons.createdAt));
  },
  async nextPosition(subjectId: string, executor: DbExecutor = db) {
    const rows = await executor
      .select({ position: lessons.position })
      .from(lessons)
      .where(eq(lessons.subjectId, subjectId));
    return rows.reduce((max, r) => Math.max(max, r.position + 1), 0);
  },
  async insert(values: typeof lessons.$inferInsert, executor: DbExecutor = db) {
    const [row] = await executor.insert(lessons).values(values).returning();
    return row;
  },
  async update(id: string, values: Partial<typeof lessons.$inferInsert>, executor: DbExecutor = db) {
    const [row] = await executor
      .update(lessons)
      .set({ ...values, updatedAt: new Date() })
      .where(eq(lessons.id, id))
      .returning();
    return row ?? null;
  },
  async delete(id: string, executor: DbExecutor = db) {
    await executor.delete(lessons).where(eq(lessons.id, id));
  },
};

export async function subtreeIds(
  level: "course" | "year" | "semester" | "subject" | "lesson",
  id: string,
  executor: DbExecutor = db
): Promise<{ yearIds: string[]; semesterIds: string[]; subjectIds: string[]; unitIds: string[]; lessonIds: string[] }> {
  const pick = <T extends { id: string }>(rows: T[]) => rows.map((r) => r.id);

  const yearIds =
    level === "course"
      ? pick(await executor.select({ id: years.id }).from(years).where(eq(years.programId, id)))
      : level === "year"
        ? [id]
        : [];
  const semesterIds =
    level === "semester"
      ? [id]
      : yearIds.length
        ? pick(await executor.select({ id: semesters.id }).from(semesters).where(inArray(semesters.yearId, yearIds)))
        : [];
  const subjectIds =
    level === "subject"
      ? [id]
      : semesterIds.length
        ? pick(await executor.select({ id: subjects.id }).from(subjects).where(inArray(subjects.semesterId, semesterIds)))
        : [];
  const lessonIds =
    level === "lesson"
      ? [id]
      : subjectIds.length
        ? pick(await executor.select({ id: lessons.id }).from(lessons).where(inArray(lessons.subjectId, subjectIds)))
        : [];
  const unitIds = subjectIds.length
    ? pick(await executor.select({ id: units.id }).from(units).where(inArray(units.subjectId, subjectIds)))
    : [];

  return { yearIds, semesterIds, subjectIds, unitIds, lessonIds };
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

export interface PathRow {
  userId: string;
  courseId: string;
  course: string;
  exam: string;
  courseSlug: string;
  yearId?: string;
  yearLabel?: string;
  yearSlug?: string;
  semesterId?: string;
  semesterLabel?: string;
  semesterSlug?: string;
  subjectId?: string;
  subjectName?: string;
  subjectSlug?: string;
  unitId?: string | null;
  unitTitle?: string | null;
  unitSlug?: string | null;
  lessonId?: string;
  lessonTitle?: string;
  lessonSlug?: string;
}

export async function findPathRow(
  level: "course" | "year" | "semester" | "subject" | "lesson",
  id: string
): Promise<PathRow | null> {
  if (level === "course") {
    const [row] = await db
      .select({
        userId: programs.userId,
        courseId: programs.id,
        course: programs.course,
        exam: programs.exam,
        courseSlug: programs.slug,
      })
      .from(programs)
      .where(eq(programs.id, id))
      .limit(1);
    return row ?? null;
  }

  if (level === "year") {
    const [row] = await db
      .select({
        userId: years.userId,
        courseId: programs.id,
        course: programs.course,
        exam: programs.exam,
        courseSlug: programs.slug,
        yearId: years.id,
        yearLabel: years.label,
        yearSlug: years.slug,
      })
      .from(years)
      .innerJoin(programs, eq(programs.id, years.programId))
      .where(eq(years.id, id))
      .limit(1);
    return row ?? null;
  }

  if (level === "semester") {
    const [row] = await db
      .select({
        userId: semesters.userId,
        courseId: programs.id,
        course: programs.course,
        exam: programs.exam,
        courseSlug: programs.slug,
        yearId: years.id,
        yearLabel: years.label,
        yearSlug: years.slug,
        semesterId: semesters.id,
        semesterLabel: semesters.label,
        semesterSlug: semesters.slug,
      })
      .from(semesters)
      .innerJoin(years, eq(years.id, semesters.yearId))
      .innerJoin(programs, eq(programs.id, years.programId))
      .where(eq(semesters.id, id))
      .limit(1);
    return row ?? null;
  }

  if (level === "subject") {
    const [row] = await db
      .select({
        userId: subjects.userId,
        courseId: programs.id,
        course: programs.course,
        exam: programs.exam,
        courseSlug: programs.slug,
        yearId: years.id,
        yearLabel: years.label,
        yearSlug: years.slug,
        semesterId: semesters.id,
        semesterLabel: semesters.label,
        semesterSlug: semesters.slug,
        subjectId: subjects.id,
        subjectName: subjects.name,
        subjectSlug: subjects.slug,
      })
      .from(subjects)
      .innerJoin(semesters, eq(semesters.id, subjects.semesterId))
      .innerJoin(years, eq(years.id, semesters.yearId))
      .innerJoin(programs, eq(programs.id, years.programId))
      .where(eq(subjects.id, id))
      .limit(1);
    return row ?? null;
  }

  const [row] = await db
    .select({
      userId: lessons.userId,
      courseId: programs.id,
      course: programs.course,
      exam: programs.exam,
      courseSlug: programs.slug,
      yearId: years.id,
      yearLabel: years.label,
      yearSlug: years.slug,
      semesterId: semesters.id,
      semesterLabel: semesters.label,
      semesterSlug: semesters.slug,
      subjectId: subjects.id,
      subjectName: subjects.name,
      subjectSlug: subjects.slug,
      unitId: units.id,
      unitTitle: units.title,
      unitSlug: units.slug,
      lessonId: lessons.id,
      lessonTitle: lessons.title,
      lessonSlug: lessons.slug,
    })
    .from(lessons)
    .innerJoin(subjects, eq(subjects.id, lessons.subjectId))
    .innerJoin(semesters, eq(semesters.id, subjects.semesterId))
    .innerJoin(years, eq(years.id, semesters.yearId))
    .innerJoin(programs, eq(programs.id, years.programId))
    .leftJoin(units, eq(units.id, lessons.unitId))
    .where(eq(lessons.id, id))
    .limit(1);
  return row ?? null;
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
