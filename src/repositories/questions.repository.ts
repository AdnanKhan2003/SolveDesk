import { db } from "@/db";
import { questions as questionsTable, papers as papersTable } from "@/db/schema";
import { eq } from "drizzle-orm";
import { QuestionStatus } from "@/lib/validations/question";

export type QuestionRow = typeof questionsTable.$inferSelect;

export interface InsertQuestionData {
  id: string;
  paperId: string;
  questionNumber: string;
  pageNumber: number;
  promptText?: string | null;
  status: QuestionStatus;
  snipCoords?: { x: number; y: number; width: number; height: number } | null;
}

/**
 * Repository layer for questions database operations
 */
export const questionsRepository = {
  /**
   * Retrieves all questions associated with a given paper ID
   */
  async findByPaperId(paperId: string): Promise<QuestionRow[]> {
    return db
      .select()
      .from(questionsTable)
      .where(eq(questionsTable.paperId, paperId));
  },

  /**
   * Retrieves a single question by its primary ID
   */
  async findById(questionId: string): Promise<QuestionRow | null> {
    const rows = await db
      .select()
      .from(questionsTable)
      .where(eq(questionsTable.id, questionId))
      .limit(1);

    return rows && rows.length > 0 ? rows[0] : null;
  },

  /**
   * Retrieves a question together with the user ID that owns its paper
   */
  async findWithOwner(
    questionId: string
  ): Promise<{ question: QuestionRow; ownerId: string | null } | null> {
    const rows = await db
      .select({ question: questionsTable, ownerId: papersTable.userId })
      .from(questionsTable)
      .innerJoin(papersTable, eq(questionsTable.paperId, papersTable.id))
      .where(eq(questionsTable.id, questionId))
      .limit(1);

    return rows[0] ?? null;
  },

  /**
   * Updates question status
   */
  async updateStatus(
    questionId: string,
    status: QuestionStatus
  ): Promise<QuestionRow | null> {
    const result = await db
      .update(questionsTable)
      .set({ status, updatedAt: new Date() })
      .where(eq(questionsTable.id, questionId))
      .returning();

    return result && result.length > 0 ? result[0] : null;
  },

  /**
   * Creates a new question
   */
  async create(data: InsertQuestionData): Promise<QuestionRow> {
    const result = await db
      .insert(questionsTable)
      .values({
        id: data.id,
        paperId: data.paperId,
        questionNumber: data.questionNumber,
        pageNumber: data.pageNumber,
        promptText: data.promptText || null,
        status: data.status,
        snipCoords: data.snipCoords || null,
      })
      .returning();

    return result[0];
  },

  /**
   * Inserts question if it doesn't already exist (id conflict ignored)
   */
  async insertIfNotExist(data: InsertQuestionData): Promise<void> {
    await db
      .insert(questionsTable)
      .values({
        id: data.id,
        paperId: data.paperId,
        questionNumber: data.questionNumber,
        pageNumber: data.pageNumber,
        promptText: data.promptText || null,
        status: data.status,
        snipCoords: data.snipCoords || null,
      })
      .onConflictDoNothing();
  },
};
