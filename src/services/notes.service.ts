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
import { db } from "@/db";
import { notes as notesTable, formulas as formulasTable } from "@/db/schema";
import { eq } from "drizzle-orm";

const memoryNotes: Record<string, NoteRecord> = { ...defaultNotes };
let memoryFormulas: FormulaRecord[] = [...defaultFormulas];

export async function getNoteByQuestionService(
  questionId: string,
  paperId: string = ""
): Promise<NoteRecord> {
  try {
    const dbNote = await db
      .select()
      .from(notesTable)
      .where(eq(notesTable.questionId, questionId))
      .limit(1);

    if (dbNote && dbNote.length > 0) {
      const n = dbNote[0];
      return {
        id: n.id,
        questionId: n.questionId,
        paperId: n.paperId,
        solutionMarkdown: n.solutionMarkdown || "",
        lmrMarkdown: n.lmrMarkdown || "",
        updatedAt: n.updatedAt.toISOString(),
      };
    }
  } catch {
    // Fallback to memory
  }

  let note = memoryNotes[questionId];
  if (!note) {
    note = {
      id: `note-${Date.now()}`,
      questionId,
      paperId,
      solutionMarkdown: "",
      lmrMarkdown: "",
      updatedAt: new Date().toISOString(),
    };
    memoryNotes[questionId] = note;
  }
  return note;
}

export async function getNotesByPaperService(
  paperId: string
): Promise<NoteRecord[]> {
  try {
    const dbNotes = await db
      .select()
      .from(notesTable)
      .where(eq(notesTable.paperId, paperId));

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
  } catch {
    // Fallback to memory
  }

  return Object.values(memoryNotes).filter((n) => n.paperId === paperId);
}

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
    await db
      .insert(notesTable)
      .values({
        id: updated.id,
        questionId,
        paperId,
        solutionMarkdown,
        lmrMarkdown: updated.lmrMarkdown,
      })
      .onConflictDoUpdate({
        target: notesTable.questionId,
        set: { solutionMarkdown, updatedAt: new Date() },
      });
  } catch {
    // Fallback updated in memory
  }

  return updated;
}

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
    await db
      .insert(notesTable)
      .values({
        id: updated.id,
        questionId,
        paperId,
        solutionMarkdown: updated.solutionMarkdown,
        lmrMarkdown,
      })
      .onConflictDoUpdate({
        target: notesTable.questionId,
        set: { lmrMarkdown, updatedAt: new Date() },
      });
  } catch {
    // Fallback in memory
  }

  return updated;
}

export async function getFormulasByPaperService(
  paperId: string
): Promise<FormulaRecord[]> {
  try {
    const dbFormulas = await db
      .select()
      .from(formulasTable)
      .where(eq(formulasTable.paperId, paperId));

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
  } catch {
    // Fallback to memory
  }

  return memoryFormulas.filter((f) => f.paperId === paperId);
}

export async function saveFormulaService(
  input: SaveFormulaInput
): Promise<FormulaRecord> {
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
    await db.insert(formulasTable).values({
      id: newFormula.id,
      paperId: newFormula.paperId,
      questionId: newFormula.questionId,
      title: newFormula.title,
      latexFormula: newFormula.latexFormula,
      description: newFormula.description,
    });
  } catch {
    // Fallback in memory
  }

  return newFormula;
}

export async function deleteFormulaService(id: string): Promise<boolean> {
  const exists = memoryFormulas.some((f) => f.id === id);
  memoryFormulas = memoryFormulas.filter((f) => f.id !== id);

  try {
    await db.delete(formulasTable).where(eq(formulasTable.id, id));
  } catch {
    // Fallback in memory
  }

  return exists;
}
