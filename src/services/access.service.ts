import type { AuthContext } from "@/lib/auth-session";
import { NotFoundError } from "@/lib/errors";
import { papersRepository } from "@/repositories/papers.repository";
import { questionsRepository } from "@/repositories/questions.repository";
import { notesRepository } from "@/repositories/notes.repository";

/**
 * Single ownership rule for the whole app:
 * admins (watchers) may access everything; everyone else only rows on papers they own.
 * A paper with no owner is reachable by admins only.
 *
 * All checks hit the database and fail closed: a DB error propagates (500),
 * and "missing" and "not yours" both return 404 so IDs cannot be probed.
 */
export function canAccessOwner(ownerId: string | null, auth: AuthContext): boolean {
  if (auth.role === "admin") return true;
  return ownerId !== null && ownerId === auth.userId;
}

export async function requirePaperAccess(paperId: string, auth: AuthContext) {
  const row = await papersRepository.findById(paperId);
  if (!row || !canAccessOwner(row.paper.userId, auth)) {
    throw new NotFoundError("Question paper not found");
  }
  return row;
}

/**
 * @param expectedPaperId when the client also sent a paperId, the question must belong to it.
 * This stops "my paperId + your questionId" writes.
 */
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
