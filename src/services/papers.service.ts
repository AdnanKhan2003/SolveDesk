import { CreatePaperInput } from "@/lib/validations/paper";
import { defaultPapers, defaultQuestions, defaultNotes, PaperRecord } from "@/lib/store";
import { AuthContext } from "@/lib/auth-session";
import {
  papersRepository,
  PaperQueryCriteria,
  PaperWithUserRow,
} from "@/repositories/papers.repository";
import { questionsRepository } from "@/repositories/questions.repository";
import { notesRepository } from "@/repositories/notes.repository";
import { canAccessOwner, requirePaperAccess } from "@/services/access.service";

export interface PaperFilters {
  search?: string;
  subject?: string;
  studentId?: string;
  watcherAll?: boolean;
}

function toPaperRecord({ paper: p, userName, userEmail }: PaperWithUserRow): PaperRecord {
  return {
    id: p.id,
    userId: p.userId || undefined,
    userName: userName || undefined,
    userEmail: userEmail || undefined,
    title: p.title,
    examYear: p.examYear,
    subject: p.subject,
    totalQuestions: p.totalQuestions,
    pdfUrl: p.pdfUrl || "",
    solvedCount: 0,
    doubtCount: 0,
    revisionCount: 0,
    createdAt: p.createdAt.toISOString(),
  };
}

/**
 * Seeds starter papers for a user who has none.
 */
async function seedStarterPapers(userId: string): Promise<void> {
  const count = await papersRepository.countByUserId(userId);
  if (count > 0) return;

  for (const def of defaultPapers) {
    const personalId = `${def.id}-${userId.slice(-6)}`;
    await papersRepository.insertIfNotExist({
      id: personalId,
      userId,
      title: def.title,
      examYear: def.examYear,
      subject: def.subject,
      totalQuestions: def.totalQuestions,
      pdfUrl: def.pdfUrl,
    });

    if (def.id === "paper-gate-2024") {
      for (const q of defaultQuestions) {
        const personalQId = `${q.id}-${userId.slice(-6)}`;
        await questionsRepository.insertIfNotExist({
          id: personalQId,
          paperId: personalId,
          questionNumber: q.questionNumber,
          pageNumber: q.pageNumber,
          promptText: q.promptText,
          status: q.status,
          snipCoords: q.snipCoords,
        });

        const note = defaultNotes[q.id];
        if (note) {
          await notesRepository.insertIfNotExist({
            id: `note-${personalQId}`,
            questionId: personalQId,
            paperId: personalId,
            solutionMarkdown: note.solutionMarkdown,
            lmrMarkdown: note.lmrMarkdown,
          });
        }
      }
    }
  }
}

/**
 * Lists papers with tenant isolation:
 * - user: only their own papers
 * - admin: all papers, or one student's (studentId), or their own (watcherAll=false)
 */
export async function getPapersService(
  filters: PaperFilters | undefined,
  auth: AuthContext
): Promise<PaperRecord[]> {
  await seedStarterPapers(auth.userId);

  let criteria: PaperQueryCriteria = { userId: auth.userId };
  if (auth.role === "admin") {
    if (filters?.studentId) {
      criteria = { studentId: filters.studentId };
    } else if (filters?.watcherAll !== false) {
      criteria = {}; // all papers
    }
  }

  const rows = await papersRepository.findPapers(criteria);
  let papers = rows.map(toPaperRecord);

  if (filters?.search) {
    const s = filters.search.toLowerCase();
    papers = papers.filter(
      (p) =>
        p.title.toLowerCase().includes(s) ||
        p.examYear.toLowerCase().includes(s) ||
        p.subject.toLowerCase().includes(s) ||
        (p.userEmail && p.userEmail.toLowerCase().includes(s)) ||
        (p.userName && p.userName.toLowerCase().includes(s))
    );
  }

  if (filters?.subject && filters.subject !== "All") {
    const subject = filters.subject.toLowerCase();
    papers = papers.filter((p) => p.subject.toLowerCase() === subject);
  }

  return papers;
}

/**
 * Retrieves one paper; returns null when missing or not accessible.
 */
export async function getPaperByIdService(
  paperId: string,
  auth: AuthContext
): Promise<PaperRecord | null> {
  const row = await papersRepository.findById(paperId);
  if (!row || !canAccessOwner(row.paper.userId, auth)) return null;
  return toPaperRecord(row);
}

/**
 * Creates a paper owned by the caller.
 */
export async function createPaperService(
  input: CreatePaperInput,
  auth: AuthContext
): Promise<PaperRecord> {
  const id = `paper-${crypto.randomUUID()}`;
  await papersRepository.create({
    id,
    userId: auth.userId,
    title: input.title,
    examYear: input.examYear,
    subject: input.subject,
    totalQuestions: input.totalQuestions,
    pdfUrl: input.pdfUrl,
  });

  const created = await papersRepository.findById(id);
  if (!created) throw new Error(`Paper ${id} was not found after insert`);
  return toPaperRecord(created);
}

/**
 * Deletes a paper the caller owns (or any paper, for admins).
 * Throws NotFoundError when missing or not accessible.
 */
export async function deletePaperService(
  paperId: string,
  auth: AuthContext
): Promise<void> {
  await requirePaperAccess(paperId, auth);
  await papersRepository.deleteById(paperId);
}
