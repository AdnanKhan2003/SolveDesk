import {
  CreateQuestionInput,
  QuestionStatus,
} from "@/lib/validations/question";
import { QuestionRecord } from "@/lib/store";
import { questionsRepository, QuestionRow } from "@/repositories/questions.repository";
import type { AuthContext } from "@/lib/auth-session";
import {
  requirePaperAccess,
  requireQuestionAccess,
} from "@/services/access.service";

function toQuestionRecord(q: QuestionRow): QuestionRecord {
  return {
    id: q.id,
    paperId: q.paperId,
    questionNumber: q.questionNumber,
    pageNumber: q.pageNumber,
    promptText: q.promptText || "",
    status: q.status as QuestionStatus,
    snipCoords: q.snipCoords ?? undefined,
  };
}

export async function getQuestionsByPaperService(
  paperId: string,
  auth: AuthContext
): Promise<QuestionRecord[]> {
  await requirePaperAccess(paperId, auth);
  const questions = await questionsRepository.findByPaperId(paperId);
  return questions.map(toQuestionRecord);
}

export async function updateQuestionStatusService(
  questionId: string,
  status: QuestionStatus,
  auth: AuthContext
): Promise<QuestionRecord | null> {
  await requireQuestionAccess(questionId, auth);
  const question = await questionsRepository.updateStatus(questionId, status);
  return question ? toQuestionRecord(question) : null;
}

export async function createQuestionService(
  input: CreateQuestionInput,
  auth: AuthContext
): Promise<QuestionRecord> {
  await requirePaperAccess(input.paperId, auth);
  const question = await questionsRepository.create({
    id: crypto.randomUUID(),
    paperId: input.paperId,
    questionNumber: input.questionNumber,
    pageNumber: input.pageNumber,
    promptText: input.promptText,
    status: input.status,
    snipCoords: input.snipCoords,
  });
  return toQuestionRecord(question);
}
