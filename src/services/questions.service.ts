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
import { decodeSnip, snipPath, snipPublicId } from "@/services/files.service";
import { deletePrivateFiles, uploadPrivateFile } from "@/lib/cloudinary";
import logger from "@/lib/logger";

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
  const id = crypto.randomUUID();

  let uploadedSnip: string | null = null;
  if (input.snipImage) {
    uploadedSnip = snipPublicId(input.paperId, id);
    await uploadPrivateFile(decodeSnip(input.snipImage), uploadedSnip, "image");
  }

  const buildPromptText = (questionNumber: string) => {
    if (!uploadedSnip) return input.promptText;
    const altText = questionNumber.replace(/[[\]\\]/g, "");
    const image = `![Question ${altText}](${snipPath(id)})`;
    return input.promptText ? `${image}\n\n${input.promptText}` : image;
  };

  const data = {
    id,
    paperId: input.paperId,
    pageNumber: input.pageNumber,
    status: input.status,
    snipCoords: input.snipCoords,
  };

  try {
    const question = input.questionNumber
      ? await questionsRepository.create({
          ...data,
          questionNumber: input.questionNumber,
          promptText: buildPromptText(input.questionNumber),
        })
      : await questionsRepository.createWithNextNumber(data, buildPromptText);
    return toQuestionRecord(question);
  } catch (error) {
    if (uploadedSnip) {
      await deletePrivateFiles([uploadedSnip], "image").catch((cleanupError) =>
        logger.error(
          { questionId: id, error: cleanupError instanceof Error ? cleanupError.message : String(cleanupError) },
          "Failed to remove snip after question insert failed"
        )
      );
    }
    throw error;
  }
}
