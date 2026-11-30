import type { AuthContext } from "@/lib/auth-session";
import { NotFoundError } from "@/lib/errors";
import { papersRepository } from "@/repositories/papers.repository";
import { questionsRepository } from "@/repositories/questions.repository";
import { notesRepository } from "@/repositories/notes.repository";

export function canAccessOwner(ownerId: string | null, auth: AuthContext): boolean {
  if (auth.role === "admin") return true;
  return ownerId !== null && ownerId === auth.userId;
}

// Missing and not-yours both 404, so IDs can't be probed.
export async function requirePaperAccess(paperId: string, auth: AuthContext) {
  const row = await papersRepository.findById(paperId);
  if (!row || !canAccessOwner(row.paper.userId, auth)) {
    throw new NotFoundError("Question paper not found");
  }
  return row;
}

// paperId comes from the client, so also check the question really belongs to it.
export async function requireQuestionAccess(
  questionId: string,
  auth: AuthContext,
  expectedPaperId?: string
) {
  const row = await questionsRepository.findWithOwner(questionId);
  if (
    !row ||
    !canAccessOwner(row.ownerId, auth) ||
    (expectedPaperId && row.question.paperId !== expectedPaperId)
  ) {
    throw new NotFoundError("Question not found");
  }
  return row.question;
}

export async function requireFormulaAccess(formulaId: string, auth: AuthContext) {
  const row = await notesRepository.findFormulaWithOwner(formulaId);
  if (!row || !canAccessOwner(row.ownerId, auth)) {
    throw new NotFoundError("Formula not found");
  }
  return row.formula;
}
