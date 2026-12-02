import { db } from "@/db";
import { questions as questionsTable, papers as papersTable } from "@/db/schema";
import { eq, sql } from "drizzle-orm";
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

export const questionsRepository = {
  async findByPaperId(paperId: string): Promise<QuestionRow[]> {
    return db
      .select()
      .from(questionsTable)
      .where(eq(questionsTable.paperId, paperId))
      .orderBy(
        sql`substring(${questionsTable.questionNumber} from '^Q([0-9]{1,9})$')::int nulls last`,
        questionsTable.questionNumber,
        questionsTable.createdAt
      );
  },

  async findById(questionId: string): Promise<QuestionRow | null> {
    const rows = await db
      .select()
      .from(questionsTable)
      .where(eq(questionsTable.id, questionId))
      .limit(1);

    return rows && rows.length > 0 ? rows[0] : null;
  },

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

  async createWithNextNumber(
    data: Omit<InsertQuestionData, "questionNumber">,
    buildPromptText: (questionNumber: string) => string | undefined
  ): Promise<QuestionRow> {
    return db.transaction(async (tx) => {
      // serializes numbering per paper so concurrent snips get distinct numbers
      await tx.execute(sql`select pg_advisory_xact_lock(hashtext(${data.paperId}))`);
      const [{ maxNumber }] = await tx
        .select({
          maxNumber: sql<number>`coalesce(max(substring(${questionsTable.questionNumber} from '^Q([0-9]{1,9})$')::int), 0)`,
        })
        .from(questionsTable)
        .where(eq(questionsTable.paperId, data.paperId));
      const questionNumber = `Q${maxNumber + 1}`;

      const [row] = await tx
        .insert(questionsTable)
        .values({
          id: data.id,
          paperId: data.paperId,
          questionNumber,
          pageNumber: data.pageNumber,
          promptText: buildPromptText(questionNumber) || null,
          status: data.status,
          snipCoords: data.snipCoords || null,
        })
        .returning();
      return row;
    });
  },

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
};
