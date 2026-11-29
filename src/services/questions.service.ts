import {
  CreateQuestionInput,
  QuestionStatus,
} from "@/lib/validations/question";
import { defaultQuestions, QuestionRecord } from "@/lib/store";
import { db } from "@/db";
import { questions as questionsTable } from "@/db/schema";
import { eq } from "drizzle-orm";

let memoryQuestions: QuestionRecord[] = [...defaultQuestions];

export async function getQuestionsByPaperService(
  paperId: string
): Promise<QuestionRecord[]> {
  try {
    const dbQuestions = await db
      .select()
      .from(questionsTable)
      .where(eq(questionsTable.paperId, paperId));

    if (dbQuestions && dbQuestions.length > 0) {
      return dbQuestions.map((q) => ({
        id: q.id,
        paperId: q.paperId,
        questionNumber: q.questionNumber,
        pageNumber: q.pageNumber,
        promptText: q.promptText || "",
        status: (q.status as QuestionStatus) || "unattempted",
        snipCoords: (q.snipCoords as any) || undefined,
      }));
    }
  } catch {
    // Graceful fallback to memory store
  }

  return memoryQuestions.filter((q) => q.paperId === paperId);
}

export async function updateQuestionStatusService(
  questionId: string,
  status: QuestionStatus
): Promise<QuestionRecord | null> {
  const questionIndex = memoryQuestions.findIndex((q) => q.id === questionId);

  if (questionIndex === -1) {
    return null;
  }

  const updated: QuestionRecord = {
    ...memoryQuestions[questionIndex],
    status,
  };
  memoryQuestions[questionIndex] = updated;

  try {
    await db
      .update(questionsTable)
      .set({ status, updatedAt: new Date() })
      .where(eq(questionsTable.id, questionId));
  } catch {
    // Fallback updated in memory
  }

  return updated;
}

export async function createQuestionService(
  input: CreateQuestionInput
): Promise<QuestionRecord> {
  const newQuestion: QuestionRecord = {
    id: `q-${Date.now()}`,
    paperId: input.paperId,
    questionNumber: input.questionNumber,
    pageNumber: input.pageNumber,
    status: input.status,
    promptText: input.promptText || "",
    snipCoords: input.snipCoords,
  };

  memoryQuestions = [...memoryQuestions, newQuestion];

  try {
    await db.insert(questionsTable).values({
      id: newQuestion.id,
      paperId: newQuestion.paperId,
      questionNumber: newQuestion.questionNumber,
      pageNumber: newQuestion.pageNumber,
      promptText: newQuestion.promptText,
      status: newQuestion.status,
      snipCoords: newQuestion.snipCoords,
    });
  } catch {
    // Fallback updated in memory
  }

  return newQuestion;
}
