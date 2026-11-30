import {
  SaveNoteInput,
  SaveLmrInput,
  SaveFormulaInput,
} from "@/lib/validations/note";
import {
  defaultNotes,
  defaultFormulas,
  NoteRecord,
  FormulaRecord,
} from "@/lib/store";
import { notesRepository } from "@/repositories/notes.repository";
import type { AuthContext } from "@/lib/auth-session";
import {
  requireFormulaAccess,
  requirePaperAccess,
  requireQuestionAccess,
} from "@/services/access.service";

const memoryNotes: Record<string, NoteRecord> = { ...defaultNotes };
let memoryFormulas: FormulaRecord[] = [...defaultFormulas];

/**
 * Service: Retrieves a note by question ID with default note fallback
 */
export async function getNoteByQuestionService(
  questionId: string,
  paperId: string,
  auth: AuthContext
): Promise<NoteRecord> {
  await requireQuestionAccess(questionId, auth, paperId || undefined);

  try {
    const dbNote = await notesRepository.findNoteByQuestionId(questionId);

    if (dbNote) {
      return {
        id: dbNote.id,
        questionId: dbNote.questionId,
        paperId: dbNote.paperId,
        solutionMarkdown: dbNote.solutionMarkdown || "",
        lmrMarkdown: dbNote.lmrMarkdown || "",
        updatedAt: dbNote.updatedAt.toISOString(),
      };
    }
  } catch (err) {
    console.error("[NotesService] Error fetching note from repository:", err);
  }

  let note = memoryNotes[questionId];
  if (!note) {
    const baseQId = questionId.split("-").slice(0, 2).join("-");
    const defNote = defaultNotes[baseQId];
    note = {
      id: `note-${Date.now()}`,
      questionId,
      paperId,
      solutionMarkdown: defNote ? defNote.solutionMarkdown : "",
      lmrMarkdown: defNote ? defNote.lmrMarkdown : "",
      updatedAt: new Date().toISOString(),
    };
    memoryNotes[questionId] = note;
  }
  return note;
}

/**
 * Service: Retrieves all notes for a specific paper
 */
export async function getNotesByPaperService(
  paperId: string,
  auth: AuthContext
): Promise<NoteRecord[]> {
  await requirePaperAccess(paperId, auth);

  try {
    const dbNotes = await notesRepository.findNotesByPaperId(paperId);

    if (dbNotes && dbNotes.length > 0) {
      return dbNotes.map((n) => ({
        id: n.id,
        questionId: n.questionId,
        paperId: n.paperId,
        solutionMarkdown: n.solutionMarkdown || "",
        lmrMarkdown: n.lmrMarkdown || "",
        updatedAt: n.updatedAt.toISOString(),
      }));
    }
  } catch (err) {
    console.error("[NotesService] Error fetching notes from repository:", err);
  }

  return Object.values(memoryNotes).filter((n) => n.paperId === paperId);
}

/**
 * Service: Saves solution notes for a question
 */
export async function saveNoteService(
  input: SaveNoteInput,
  auth: AuthContext
): Promise<NoteRecord> {
  await requireQuestionAccess(input.questionId, auth, input.paperId);

  const { questionId, paperId, solutionMarkdown } = input;
  const existing = memoryNotes[questionId] || {
    id: `note-${Date.now()}`,
    questionId,
    paperId,
    solutionMarkdown: "",
    lmrMarkdown: "",
    updatedAt: new Date().toISOString(),
  };

  const updated: NoteRecord = {
    ...existing,
    solutionMarkdown,
    updatedAt: new Date().toISOString(),
  };

  memoryNotes[questionId] = updated;

  try {
    await notesRepository.upsertSolution(
      updated.id,
      questionId,
      paperId,
      solutionMarkdown,
      existing.lmrMarkdown
    );
  } catch (err) {
    console.error("[NotesService] Error saving solution note to repository:", err);
  }

  return updated;
}

/**
 * Service: Saves Last-Minute Revision (LMR) notes for a question
 */
export async function saveLmrService(
  input: SaveLmrInput,
  auth: AuthContext
): Promise<NoteRecord> {
  await requireQuestionAccess(input.questionId, auth, input.paperId);

  const { questionId, paperId, lmrMarkdown } = input;
  const existing = memoryNotes[questionId] || {
    id: `note-${Date.now()}`,
    questionId,
    paperId,
    solutionMarkdown: "",
    lmrMarkdown: "",
    updatedAt: new Date().toISOString(),
  };

  const updated: NoteRecord = {
    ...existing,
    lmrMarkdown,
    updatedAt: new Date().toISOString(),
  };

  memoryNotes[questionId] = updated;

  try {
    await notesRepository.upsertLmr(
      updated.id,
      questionId,
      paperId,
      lmrMarkdown,
      existing.solutionMarkdown
    );
  } catch (err) {
    console.error("[NotesService] Error saving LMR note to repository:", err);
  }

  return updated;
}

/**
 * Service: Retrieves all pinned formulas for a paper
 */
export async function getFormulasByPaperService(
  paperId: string,
  auth: AuthContext
): Promise<FormulaRecord[]> {
  await requirePaperAccess(paperId, auth);

  try {
    const dbFormulas = await notesRepository.findFormulasByPaperId(paperId);

    if (dbFormulas && dbFormulas.length > 0) {
      return dbFormulas.map((f) => ({
        id: f.id,
        paperId: f.paperId,
        questionId: f.questionId || undefined,
        title: f.title,
        latexFormula: f.latexFormula,
        description: f.description || "",
      }));
    }
  } catch (err) {
    console.error("[NotesService] Error fetching formulas from repository:", err);
  }

  return memoryFormulas.filter((f) => f.paperId === paperId);
}

/**
 * Service: Pins a new formula to a paper
 */
export async function saveFormulaService(
  input: SaveFormulaInput,
  auth: AuthContext
): Promise<FormulaRecord> {
  await requirePaperAccess(input.paperId, auth);
  if (input.questionId) {
    await requireQuestionAccess(input.questionId, auth, input.paperId);
  }

  const newFormula: FormulaRecord = {
    id: `formula-${Date.now()}`,
    paperId: input.paperId,
    questionId: input.questionId,
    title: input.title,
    latexFormula: input.latexFormula,
    description: input.description || "",
  };

  memoryFormulas = [newFormula, ...memoryFormulas];

  try {
    await notesRepository.createFormula({
      id: newFormula.id,
      paperId: newFormula.paperId,
      questionId: newFormula.questionId,
      title: newFormula.title,
      latexFormula: newFormula.latexFormula,
      description: newFormula.description,
    });
  } catch (err) {
    console.error("[NotesService] Error saving formula to repository:", err);
  }

  return newFormula;
}

/**
 * Service: Deletes a pinned formula
 */
export async function deleteFormulaService(
  id: string,
  auth: AuthContext
): Promise<void> {
  await requireFormulaAccess(id, auth);
  await notesRepository.deleteFormulaById(id);
  memoryFormulas = memoryFormulas.filter((f) => f.id !== id);
}
