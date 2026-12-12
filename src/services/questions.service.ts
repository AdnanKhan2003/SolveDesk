import {
  CreateQuestionInput,
  QuestionStatus,
} from "@/lib/validations/question";
import { defaultQuestions, QuestionRecord } from "@/lib/store";
import { questionsRepository } from "@/repositories/questions.repository";

let memoryQuestions: QuestionRecord[] = [...defaultQuestions];

/**
 * Service: Retrieves questions for a specific paper with fallback resolution
 */
export async function getQuestionsByPaperService(
  paperId: string
): Promise<QuestionRecord[]> {
  try {
    const dbQuestions = await questionsRepository.findByPaperId(paperId);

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
  } catch (err) {
    console.error("[QuestionsService] Error fetching questions from repository:", err);
  }

  // Fallback: check in-memory store
  const matched = memoryQuestions.filter((q) => q.paperId === paperId);
  if (matched.length > 0) return matched;

  // Starter paper fallback mapping
  if (paperId.startsWith("paper-gate-2024")) {
    return defaultQuestions.map((q) => ({
      ...q,
      id: `${q.id}-${paperId}`,
      paperId,
    }));
  }

  // Option 1: Auto-create a default paper-wide note context ("General")
  // so Solution Notes, LMR, and Formulas are immediately usable without Snip
  const generalQuestion: QuestionRecord = {
    id: `q-${paperId}-general`,
    paperId,
    questionNumber: "General",
    pageNumber: 1,
    promptText: "",
    status: "unattempted",
  };

  try {
    await questionsRepository.insertIfNotExist({
      id: generalQuestion.id,
      paperId,
      questionNumber: generalQuestion.questionNumber,
      pageNumber: generalQuestion.pageNumber,
      status: generalQuestion.status,
      promptText: "",
    });
  } catch (err) {
    console.error("[QuestionsService] Error creating default paper note context:", err);
  }

  memoryQuestions = [...memoryQuestions, generalQuestion];
  return [generalQuestion];
}

/**
 * Service: Updates question status and/or label
 */
export async function updateQuestionStatusService(
  questionId: string,
  updates: { status?: QuestionStatus; questionNumber?: string }
): Promise<QuestionRecord | null> {
  let updatedRecord: QuestionRecord | null = null;
  const questionIndex = memoryQuestions.findIndex((q) => q.id === questionId);

  if (questionIndex !== -1) {
    const updated: QuestionRecord = {
      ...memoryQuestions[questionIndex],
      ...(updates.status !== undefined ? { status: updates.status } : {}),
      ...(updates.questionNumber !== undefined
        ? { questionNumber: updates.questionNumber }
        : {}),
    };
    memoryQuestions[questionIndex] = updated;
    updatedRecord = updated;
  }

  try {
    const q = await questionsRepository.updateQuestion(questionId, updates);

    if (q) {
      return {
        id: q.id,
        paperId: q.paperId,
        questionNumber: q.questionNumber,
        pageNumber: q.pageNumber,
        promptText: q.promptText || "",
        status: (q.status as QuestionStatus) || "unattempted",
        snipCoords: (q.snipCoords as any) || undefined,
      };
    }
  } catch (err) {
    console.error("[QuestionsService] Error updating status in repository:", err);
  }

  return updatedRecord;
}

/**
 * Service: Creates a new question (e.g. from snipping)
 */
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
    await questionsRepository.create({
      id: newQuestion.id,
      paperId: newQuestion.paperId,
      questionNumber: newQuestion.questionNumber,
      pageNumber: newQuestion.pageNumber,
      promptText: newQuestion.promptText,
      status: newQuestion.status,
      snipCoords: newQuestion.snipCoords,
    });
  } catch (err) {
    console.error("[QuestionsService] Error creating question in repository:", err);
  }

  return newQuestion;
}
