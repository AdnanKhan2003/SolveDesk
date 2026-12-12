import { SubjectNoteRecord, SubjectRecord } from "@/lib/store";
import {
  CreateSubjectInput,
  CreateSubjectNoteInput,
  UpdateSubjectInput,
  UpdateSubjectNoteInput,
} from "@/lib/validations/subject";
import { AuthContext } from "@/lib/auth-session";
import { subjectsRepository, coursesRepository } from "@/repositories";

export async function getSubjectsService(
  courseId?: string,
  authContext?: AuthContext | null
): Promise<SubjectRecord[]> {
  const isAdmin = authContext?.role === "admin";
  const userId = authContext?.userId;

  const rows = await subjectsRepository.findSubjects({
    courseId,
    userId: !isAdmin && userId ? userId : undefined,
  });

  return rows.map(({ subject: s, paperCount, formulaCount }) => ({
    id: s.id,
    courseId: s.courseId,
    userId: s.userId || undefined,
    name: s.name,
    code: s.code || "",
    notesMarkdown: s.notesMarkdown,
    lmrMarkdown: s.lmrMarkdown,
    paperCount,
    formulaCount,
    createdAt: s.createdAt.toISOString(),
  }));
}

export async function getSubjectByIdService(
  subjectId: string,
  authContext?: AuthContext | null
): Promise<SubjectRecord | null> {
  const isAdmin = authContext?.role === "admin";
  const userId = authContext?.userId;

  const s = await subjectsRepository.findById(subjectId);
  if (!s) return null;

  if (!isAdmin && userId && s.userId && s.userId !== userId) {
    return null;
  }

  return {
    id: s.id,
    courseId: s.courseId,
    userId: s.userId || undefined,
    name: s.name,
    code: s.code || "",
    notesMarkdown: s.notesMarkdown,
    lmrMarkdown: s.lmrMarkdown,
    createdAt: s.createdAt.toISOString(),
  };
}

export async function createSubjectService(
  input: CreateSubjectInput,
  authContext?: AuthContext | null
): Promise<SubjectRecord | null> {
  const isAdmin = authContext?.role === "admin";
  const userId = authContext?.userId || null;

  const course = await coursesRepository.findById(input.courseId);
  if (!course) return null;
  if (!isAdmin && userId && course.userId && course.userId !== userId) {
    return null;
  }

  const id = `subject-${Date.now()}`;
  const row = await subjectsRepository.create({
    id,
    courseId: input.courseId,
    userId,
    name: input.name,
    code: input.code,
  });

  return {
    id: row.id,
    courseId: row.courseId,
    userId: row.userId || undefined,
    name: row.name,
    code: row.code || "",
    notesMarkdown: row.notesMarkdown,
    lmrMarkdown: row.lmrMarkdown,
    paperCount: 0,
    formulaCount: 0,
    createdAt: row.createdAt.toISOString(),
  };
}

export async function updateSubjectService(
  subjectId: string,
  input: UpdateSubjectInput,
  authContext?: AuthContext | null
): Promise<SubjectRecord | null> {
  const isAdmin = authContext?.role === "admin";
  const userId = authContext?.userId;

  const existing = await subjectsRepository.findById(subjectId);
  if (!existing) return null;
  if (!isAdmin && userId && existing.userId && existing.userId !== userId) {
    return null;
  }

  const updated = await subjectsRepository.update(subjectId, input);
  if (!updated) return null;

  return {
    id: updated.id,
    courseId: updated.courseId,
    userId: updated.userId || undefined,
    name: updated.name,
    code: updated.code || "",
    notesMarkdown: updated.notesMarkdown,
    lmrMarkdown: updated.lmrMarkdown,
    createdAt: updated.createdAt.toISOString(),
  };
}

export async function deleteSubjectService(
  subjectId: string,
  authContext?: AuthContext | null
): Promise<boolean> {
  const isAdmin = authContext?.role === "admin";
  const userId = authContext?.userId;

  const existing = await subjectsRepository.findById(subjectId);
  if (!existing) return false;
  if (!isAdmin && userId && existing.userId && existing.userId !== userId) {
    return false;
  }

  return subjectsRepository.deleteById(subjectId);
}

export async function getSubjectNotesService(
  subjectId: string,
  authContext?: AuthContext | null
): Promise<SubjectNoteRecord[]> {
  const subject = await getSubjectByIdService(subjectId, authContext);
  if (!subject) return [];

  const rows = await subjectsRepository.findNotesBySubjectId(subjectId);
  return rows.map((r) => ({
    id: r.id,
    subjectId: r.subjectId,
    userId: r.userId || undefined,
    unitName: r.unitName || "General",
    title: r.title,
    contentMarkdown: r.contentMarkdown,
    createdAt: r.createdAt.toISOString(),
    updatedAt: r.updatedAt.toISOString(),
  }));
}

export async function createSubjectNoteService(
  subjectId: string,
  input: CreateSubjectNoteInput,
  authContext?: AuthContext | null
): Promise<SubjectNoteRecord | null> {
  const subject = await getSubjectByIdService(subjectId, authContext);
  if (!subject) return null;

  const row = await subjectsRepository.createNote({
    id: `snote-${Date.now()}`,
    subjectId,
    userId: authContext?.userId || null,
    unitName: input.unitName || "General",
    title: input.title,
    contentMarkdown: input.contentMarkdown,
  });

  return {
    id: row.id,
    subjectId: row.subjectId,
    userId: row.userId || undefined,
    unitName: row.unitName || "General",
    title: row.title,
    contentMarkdown: row.contentMarkdown,
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
  };
}

export async function updateSubjectNoteService(
  subjectId: string,
  noteId: string,
  input: UpdateSubjectNoteInput,
  authContext?: AuthContext | null
): Promise<SubjectNoteRecord | null> {
  const isAdmin = authContext?.role === "admin";
  const userId = authContext?.userId;

  const existing = await subjectsRepository.findNoteById(noteId);
  if (!existing || existing.subjectId !== subjectId) return null;
  if (!isAdmin && userId && existing.userId && existing.userId !== userId) {
    return null;
  }

  const updated = await subjectsRepository.updateNote(noteId, input);
  if (!updated) return null;

  return {
    id: updated.id,
    subjectId: updated.subjectId,
    userId: updated.userId || undefined,
    unitName: updated.unitName || "General",
    title: updated.title,
    contentMarkdown: updated.contentMarkdown,
    createdAt: updated.createdAt.toISOString(),
    updatedAt: updated.updatedAt.toISOString(),
  };
}

export async function deleteSubjectNoteService(
  subjectId: string,
  noteId: string,
  authContext?: AuthContext | null
): Promise<boolean> {
  const isAdmin = authContext?.role === "admin";
  const userId = authContext?.userId;

  const existing = await subjectsRepository.findNoteById(noteId);
  if (!existing || existing.subjectId !== subjectId) return false;
  if (!isAdmin && userId && existing.userId && existing.userId !== userId) {
    return false;
  }

  return subjectsRepository.deleteNoteById(noteId);
}
