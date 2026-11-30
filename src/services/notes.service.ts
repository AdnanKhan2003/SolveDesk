import {
  SaveNoteInput,
  SaveLmrInput,
  SaveFormulaInput,
} from "@/lib/validations/note";
import { NoteRecord, FormulaRecord } from "@/lib/store";
import {
  notesRepository,
  NoteRow,
  FormulaRow,
} from "@/repositories/notes.repository";
import type { AuthContext } from "@/lib/auth-session";
import {
  requireFormulaAccess,
  requirePaperAccess,
  requireQuestionAccess,
} from "@/services/access.service";

function toNoteRecord(n: NoteRow): NoteRecord {
  return {
    id: n.id,
    questionId: n.questionId,
    paperId: n.paperId,
    solutionMarkdown: n.solutionMarkdown,
    lmrMarkdown: n.lmrMarkdown,
    updatedAt: n.updatedAt.toISOString(),
  };
}

function toFormulaRecord(f: FormulaRow): FormulaRecord {
  return {
    id: f.id,
    paperId: f.paperId,
    questionId: f.questionId || undefined,
    title: f.title,
    latexFormula: f.latexFormula,
    description: f.description || "",
  };
}

export async function getNoteByQuestionService(
  questionId: string,
  paperId: string,
  auth: AuthContext
): Promise<NoteRecord> {
  const question = await requireQuestionAccess(questionId, auth, paperId || undefined);

  const note = await notesRepository.findNoteByQuestionId(questionId);
  if (note) return toNoteRecord(note);

  return {
    id: "",
    questionId,
    paperId: question.paperId,
    solutionMarkdown: "",
    lmrMarkdown: "",
    updatedAt: question.updatedAt.toISOString(),
  };
}

export async function getNotesByPaperService(
  paperId: string,
  auth: AuthContext
): Promise<NoteRecord[]> {
  await requirePaperAccess(paperId, auth);
  const notes = await notesRepository.findNotesByPaperId(paperId);
  return notes.map(toNoteRecord);
}

export async function saveNoteService(
  input: SaveNoteInput,
  auth: AuthContext
): Promise<NoteRecord> {
  await requireQuestionAccess(input.questionId, auth, input.paperId);
  const note = await notesRepository.upsertSolution(
    crypto.randomUUID(),
    input.questionId,
    input.paperId,
    input.solutionMarkdown
  );
  return toNoteRecord(note);
}

export async function saveLmrService(
  input: SaveLmrInput,
  auth: AuthContext
): Promise<NoteRecord> {
  await requireQuestionAccess(input.questionId, auth, input.paperId);
  const note = await notesRepository.upsertLmr(
    crypto.randomUUID(),
    input.questionId,
    input.paperId,
    input.lmrMarkdown
  );
  return toNoteRecord(note);
}

export async function getFormulasByPaperService(
  paperId: string,
  auth: AuthContext
): Promise<FormulaRecord[]> {
  await requirePaperAccess(paperId, auth);
  const formulas = await notesRepository.findFormulasByPaperId(paperId);
  return formulas.map(toFormulaRecord);
}

export async function saveFormulaService(
  input: SaveFormulaInput,
  auth: AuthContext
): Promise<FormulaRecord> {
  await requirePaperAccess(input.paperId, auth);
  if (input.questionId) {
    await requireQuestionAccess(input.questionId, auth, input.paperId);
  }

  const formula = await notesRepository.createFormula({
    id: crypto.randomUUID(),
    paperId: input.paperId,
    questionId: input.questionId,
    title: input.title,
    latexFormula: input.latexFormula,
    description: input.description,
  });
  return toFormulaRecord(formula);
}

export async function deleteFormulaService(
  id: string,
  auth: AuthContext
): Promise<void> {
  await requireFormulaAccess(id, auth);
  await notesRepository.deleteFormulaById(id);
}
