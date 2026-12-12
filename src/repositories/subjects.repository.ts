import { db } from "@/db";
import {
  subjects as subjectsTable,
  subjectNotes as subjectNotesTable,
  papers as papersTable,
  formulas as formulasTable,
} from "@/db/schema";
import { and, asc, desc, eq, sql } from "drizzle-orm";

export type SubjectRow = typeof subjectsTable.$inferSelect;
export type SubjectNoteRow = typeof subjectNotesTable.$inferSelect;

export interface InsertSubjectData {
  id: string;
  courseId: string;
  userId?: string | null;
  name: string;
  code?: string | null;
}

export interface SubjectWithCountsRow {
  subject: SubjectRow;
  paperCount: number;
  formulaCount: number;
}

/**
 * Repository layer for subject database operations
 */
export const subjectsRepository = {
  async findSubjects(criteria?: {
    courseId?: string;
    userId?: string;
  }): Promise<SubjectWithCountsRow[]> {
    const conditions = [];
    if (criteria?.courseId) {
      conditions.push(eq(subjectsTable.courseId, criteria.courseId));
    }
    if (criteria?.userId) {
      conditions.push(eq(subjectsTable.userId, criteria.userId));
    }

    const rows = await db
      .select({
        subject: subjectsTable,
        paperCount: sql<number>`count(distinct ${papersTable.id})`,
        formulaCount: sql<number>`count(distinct ${formulasTable.id})`,
      })
      .from(subjectsTable)
      .leftJoin(papersTable, eq(papersTable.subjectId, subjectsTable.id))
      .leftJoin(formulasTable, eq(formulasTable.subjectId, subjectsTable.id))
      .where(conditions.length > 0 ? and(...conditions) : undefined)
      .groupBy(subjectsTable.id)
      .orderBy(desc(subjectsTable.createdAt));

    return rows.map((r) => ({
      subject: r.subject,
      paperCount: Number(r.paperCount || 0),
      formulaCount: Number(r.formulaCount || 0),
    }));
  },

  async findById(subjectId: string): Promise<SubjectRow | null> {
    const rows = await db
      .select()
      .from(subjectsTable)
      .where(eq(subjectsTable.id, subjectId))
      .limit(1);

    return rows[0] ?? null;
  },

  async create(data: InsertSubjectData): Promise<SubjectRow> {
    const [row] = await db
      .insert(subjectsTable)
      .values({
        id: data.id,
        courseId: data.courseId,
        userId: data.userId || null,
        name: data.name,
        code: data.code || "",
      })
      .returning();

    return row;
  },

  async update(
    subjectId: string,
    data: Partial<{
      name: string;
      code: string;
      notesMarkdown: string;
      lmrMarkdown: string;
    }>
  ): Promise<SubjectRow | null> {
    const [row] = await db
      .update(subjectsTable)
      .set({ ...data, updatedAt: new Date() })
      .where(eq(subjectsTable.id, subjectId))
      .returning();

    return row ?? null;
  },

  async deleteById(subjectId: string): Promise<boolean> {
    const result = await db
      .delete(subjectsTable)
      .where(eq(subjectsTable.id, subjectId))
      .returning({ id: subjectsTable.id });

    return result.length > 0;
  },

  async findNotesBySubjectId(subjectId: string): Promise<SubjectNoteRow[]> {
    return db
      .select()
      .from(subjectNotesTable)
      .where(eq(subjectNotesTable.subjectId, subjectId))
      .orderBy(asc(subjectNotesTable.createdAt));
  },

  async findNoteById(noteId: string): Promise<SubjectNoteRow | null> {
    const rows = await db
      .select()
      .from(subjectNotesTable)
      .where(eq(subjectNotesTable.id, noteId))
      .limit(1);

    return rows[0] ?? null;
  },

  async createNote(data: {
    id: string;
    subjectId: string;
    userId?: string | null;
    unitName?: string;
    title: string;
    contentMarkdown?: string;
  }): Promise<SubjectNoteRow> {
    const [row] = await db
      .insert(subjectNotesTable)
      .values({
        id: data.id,
        subjectId: data.subjectId,
        userId: data.userId || null,
        unitName: data.unitName || "General",
        title: data.title,
        contentMarkdown: data.contentMarkdown || "",
      })
      .returning();

    return row;
  },

  async updateNote(
    noteId: string,
    data: Partial<{ unitName: string; title: string; contentMarkdown: string }>
  ): Promise<SubjectNoteRow | null> {
    const [row] = await db
      .update(subjectNotesTable)
      .set({ ...data, updatedAt: new Date() })
      .where(eq(subjectNotesTable.id, noteId))
      .returning();

    return row ?? null;
  },

  async deleteNoteById(noteId: string): Promise<boolean> {
    const result = await db
      .delete(subjectNotesTable)
      .where(eq(subjectNotesTable.id, noteId))
      .returning({ id: subjectNotesTable.id });

    return result.length > 0;
  },
};
