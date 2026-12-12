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
import { questionsRepository } from "@/repositories/questions.repository";

const memoryNotes: Record<string, NoteRecord> = { ...defaultNotes };
let memoryFormulas: FormulaRecord[] = [...defaultFormulas];

/**
 * Service: Retrieves a note by question ID with default note fallback
 */
export async function getNoteByQuestionService(
  questionId: string,
  paperId: string = ""
): Promise<NoteRecord> {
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
  paperId: string
): Promise<NoteRecord[]> {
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
  input: SaveNoteInput
): Promise<NoteRecord> {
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
    if (questionId === `q-${paperId}-general`) {
      await questionsRepository.insertIfNotExist({
        id: questionId,
        paperId,
        questionNumber: "General",
        pageNumber: 1,
        status: "unattempted",
        promptText: "",
      });
    }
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
  input: SaveLmrInput
): Promise<NoteRecord> {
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
    if (questionId === `q-${paperId}-general`) {
      await questionsRepository.insertIfNotExist({
        id: questionId,
        paperId,
        questionNumber: "General",
        pageNumber: 1,
        status: "unattempted",
        promptText: "",
      });
    }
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
  paperId: string
): Promise<FormulaRecord[]> {
  try {
    const dbFormulas = await notesRepository.findFormulasByPaperId(paperId);

    if (dbFormulas && dbFormulas.length > 0) {
      return dbFormulas.map((f) => ({
        id: f.id,
        paperId: f.paperId || undefined,
        subjectId: f.subjectId || undefined,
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
 * Service: Retrieves all formulas for a subject (including linked paper formulas)
 */
export async function getFormulasBySubjectService(
  subjectId: string
): Promise<FormulaRecord[]> {
  try {
    const dbFormulas = await notesRepository.findFormulasBySubjectId(subjectId);

    if (dbFormulas && dbFormulas.length > 0) {
      return dbFormulas.map((f) => ({
        id: f.id,
        paperId: f.paperId || undefined,
        subjectId: f.subjectId || undefined,
        questionId: f.questionId || undefined,
        title: f.title,
        latexFormula: f.latexFormula,
        description: f.description || "",
      }));
    }
  } catch (err) {
    console.error("[NotesService] Error fetching subject formulas from repository:", err);
  }

  return memoryFormulas.filter((f) => f.subjectId === subjectId);
}

/**
 * Service: Pins a new formula to a paper or subject
 */
export async function saveFormulaService(
  input: SaveFormulaInput
): Promise<FormulaRecord> {
  const newFormula: FormulaRecord = {
    id: `formula-${Date.now()}`,
    paperId: input.paperId,
    subjectId: input.subjectId,
    questionId: input.questionId,
    title: input.title,
    latexFormula: input.latexFormula,
    description: input.description || "",
  };

  memoryFormulas = [newFormula, ...memoryFormulas];

  try {
    await notesRepository.createFormula({
      id: newFormula.id,
      paperId: newFormula.paperId || null,
      subjectId: newFormula.subjectId || null,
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
export async function deleteFormulaService(id: string): Promise<boolean> {
  const exists = memoryFormulas.some((f) => f.id === id);
  memoryFormulas = memoryFormulas.filter((f) => f.id !== id);

  try {
    await notesRepository.deleteFormulaById(id);
  } catch (err) {
    console.error("[NotesService] Error deleting formula from repository:", err);
  }

  return exists;
}
