import { db } from "@/db";
import {
  notes as notesTable,
  formulas as formulasTable,
  papers as papersTable,
} from "@/db/schema";
import { eq } from "drizzle-orm";

export type NoteRow = typeof notesTable.$inferSelect;
export type FormulaRow = typeof formulasTable.$inferSelect;

export interface InsertNoteData {
  id: string;
  questionId: string;
  paperId: string;
  solutionMarkdown?: string | null;
  lmrMarkdown?: string | null;
}

export interface InsertFormulaData {
  id: string;
  paperId: string;
  questionId?: string | null;
  title: string;
  latexFormula: string;
  description?: string | null;
}

/**
 * Repository layer for notes and formulas database operations
 */
export const notesRepository = {
  /**
   * Retrieves a note by its question ID
   */
  async findNoteByQuestionId(questionId: string): Promise<NoteRow | null> {
    const rows = await db
      .select()
      .from(notesTable)
      .where(eq(notesTable.questionId, questionId))
      .limit(1);

    return rows && rows.length > 0 ? rows[0] : null;
  },

  /**
   * Retrieves all notes for a specific paper
   */
  async findNotesByPaperId(paperId: string): Promise<NoteRow[]> {
    return db
      .select()
      .from(notesTable)
      .where(eq(notesTable.paperId, paperId));
  },

  /**
   * Upserts a solution note on questionId conflict
   */
  async upsertSolution(
    id: string,
    questionId: string,
    paperId: string,
    solutionMarkdown: string,
    existingLmr: string = ""
  ): Promise<NoteRow> {
    const result = await db
      .insert(notesTable)
      .values({
        id,
        questionId,
        paperId,
        solutionMarkdown,
        lmrMarkdown: existingLmr,
      })
      .onConflictDoUpdate({
        target: notesTable.questionId,
        set: { solutionMarkdown, updatedAt: new Date() },
      })
      .returning();

    return result[0];
  },

  /**
   * Upserts an LMR note on questionId conflict
   */
  async upsertLmr(
    id: string,
    questionId: string,
    paperId: string,
    lmrMarkdown: string,
    existingSolution: string = ""
  ): Promise<NoteRow> {
    const result = await db
      .insert(notesTable)
      .values({
        id,
        questionId,
        paperId,
        solutionMarkdown: existingSolution,
        lmrMarkdown,
      })
      .onConflictDoUpdate({
        target: notesTable.questionId,
        set: { lmrMarkdown, updatedAt: new Date() },
      })
      .returning();

    return result[0];
  },

  /**
   * Inserts starter note if not already existing
   */
  async insertIfNotExist(data: InsertNoteData): Promise<void> {
    await db
      .insert(notesTable)
      .values({
        id: data.id,
        questionId: data.questionId,
        paperId: data.paperId,
        solutionMarkdown: data.solutionMarkdown || "",
        lmrMarkdown: data.lmrMarkdown || "",
      })
      .onConflictDoNothing();
  },

  /**
   * Retrieves all pinned formulas for a paper
   */
  async findFormulasByPaperId(paperId: string): Promise<FormulaRow[]> {
    return db
      .select()
      .from(formulasTable)
      .where(eq(formulasTable.paperId, paperId));
  },

  /**
   * Inserts a pinned formula
   */
  async createFormula(data: InsertFormulaData): Promise<FormulaRow> {
    const result = await db
      .insert(formulasTable)
      .values({
        id: data.id,
        paperId: data.paperId,
        questionId: data.questionId || null,
        title: data.title,
        latexFormula: data.latexFormula,
        description: data.description || null,
      })
      .returning();

    return result[0];
  },

  /**
   * Retrieves a formula together with the user ID that owns its paper
   */
  async findFormulaWithOwner(
    id: string
  ): Promise<{ formula: FormulaRow; ownerId: string | null } | null> {
    const rows = await db
      .select({ formula: formulasTable, ownerId: papersTable.userId })
      .from(formulasTable)
      .innerJoin(papersTable, eq(formulasTable.paperId, papersTable.id))
      .where(eq(formulasTable.id, id))
      .limit(1);

    return rows[0] ?? null;
  },

  /**
   * Deletes a formula by its ID
   */
  async deleteFormulaById(id: string): Promise<boolean> {
    const result = await db
      .delete(formulasTable)
      .where(eq(formulasTable.id, id))
      .returning({ id: formulasTable.id });

    return result.length > 0;
  },
};
