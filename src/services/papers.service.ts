import { CreatePaperInput } from "@/lib/validations/paper";
import { defaultPapers, defaultQuestions, defaultNotes, PaperRecord } from "@/lib/store";
import { AuthContext } from "@/lib/auth-session";
import { papersRepository, PaperQueryCriteria } from "@/repositories/papers.repository";
import { questionsRepository } from "@/repositories/questions.repository";
import { notesRepository } from "@/repositories/notes.repository";

// In-memory array fallback
let memoryPapers: PaperRecord[] = [...defaultPapers];

export interface PaperFilters {
  search?: string;
  subject?: string;
  subjectId?: string;
  studentId?: string;
  watcherAll?: boolean;
}

/**
 * Service: Retrieves papers with strict tenant isolation:
 * - Normal user: retrieves only papers owned by this user
 * - Admin (watcher): retrieves all papers across all students (or filtered by studentId / my workspace)
 */
export async function getPapersService(
  filters?: PaperFilters,
  authContext?: AuthContext | null
): Promise<PaperRecord[]> {
  const isAdmin = authContext?.role === "admin";
  const userId = authContext?.userId;

  let papers: PaperRecord[] = [];

  try {
    // 1. Build Repository Query Criteria with Tenant Isolation
    let criteria: PaperQueryCriteria | undefined;

    if (isAdmin) {
      if (filters?.studentId) {
        criteria = { studentId: filters.studentId, subjectId: filters.subjectId };
      } else if (filters?.watcherAll === false && userId) {
        // Admin viewing only their own papers
        criteria = { userId, subjectId: filters.subjectId };
      } else if (filters?.subjectId) {
        criteria = { subjectId: filters.subjectId };
      }
      // If watcherAll is true / default, criteria remains undefined (all papers)
    } else if (userId) {
      // Normal Student: Strictly isolate to their own records
      criteria = { userId, subjectId: filters?.subjectId };
    } else if (filters?.subjectId) {
      criteria = { subjectId: filters.subjectId };
    }

    let rows = await papersRepository.findPapers(criteria);

    // 2. Auto-seed starter exam papers only if the user truly has 0 papers
    if (rows.length === 0 && userId && !filters?.subjectId) {
      const count = await papersRepository.countByUserId(userId);
      if (count === 0) {
        for (const def of defaultPapers) {
          const personalId = `${def.id}-${userId.slice(-6)}`;
          await papersRepository.insertIfNotExist({
            id: personalId,
            userId: userId,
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
        rows = await papersRepository.findPapers(criteria);
      }
    }

    if (rows && rows.length > 0) {
      papers = rows.map(({ paper: p, userName, userEmail }) => ({
        id: p.id,
        userId: p.userId || undefined,
        subjectId: p.subjectId || undefined,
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
      }));
    } else if (!userId) {
      papers = [...memoryPapers];
    }
  } catch (err) {
    console.error("[PapersService] Repository Query error:", err);
    papers = [...memoryPapers];
  }

  // Client-side text/subject filtering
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
    papers = papers.filter(
      (p) => p.subject.toLowerCase() === filters.subject!.toLowerCase()
    );
  }

  return papers;
}

/**
 * Service: Retrieves a single paper by ID, enforcing tenant isolation
 */
export async function getPaperByIdService(
  paperId: string,
  authContext?: AuthContext | null
): Promise<PaperRecord | null> {
  const isAdmin = authContext?.role === "admin";
  const userId = authContext?.userId;

  try {
    const result = await papersRepository.findById(paperId);

    if (result) {
      const { paper: p, userName, userEmail } = result;

      // Tenant check: Normal student cannot access another student's paper
      if (!isAdmin && userId && p.userId && p.userId !== userId) {
        console.warn(`[PapersService] Access denied to paper ${paperId} for user ${userId}`);
        return null;
      }

      return {
        id: p.id,
        userId: p.userId || undefined,
        subjectId: p.subjectId || undefined,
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
  } catch (err) {
    console.error("[PapersService] Error fetching paper by ID:", err);
  }

  const paper = memoryPapers.find((p) => p.id === paperId);
  return paper || null;
}

/**
 * Service: Creates a paper tagged with the authenticated user's ID
 */
export async function createPaperService(
  input: CreatePaperInput,
  authContext?: AuthContext | null
): Promise<PaperRecord> {
  const userId = authContext?.userId || null;
  const newPaperId = `paper-${Date.now()}`;

  const newPaper: PaperRecord = {
    id: newPaperId,
    userId: userId || undefined,
    subjectId: input.subjectId || undefined,
    userEmail: authContext?.email,
    userName: authContext?.name,
    title: input.title,
    examYear: input.examYear,
    subject: input.subject,
    totalQuestions: input.totalQuestions,
    pdfUrl: input.pdfUrl,
    solvedCount: 0,
    doubtCount: 0,
    revisionCount: 0,
    createdAt: new Date().toISOString(),
  };

  memoryPapers = [newPaper, ...memoryPapers];

  try {
    await papersRepository.create({
      id: newPaper.id,
      userId: userId,
      subjectId: input.subjectId || null,
      title: newPaper.title,
      examYear: newPaper.examYear,
      subject: newPaper.subject,
      totalQuestions: newPaper.totalQuestions,
      pdfUrl: newPaper.pdfUrl,
    });
  } catch (err) {
    console.error("[PapersService] Error inserting paper into repository:", err);
  }

  return newPaper;
}

/**
 * Service: Updates the pdfUrl for a paper with tenant validation
 */
export async function updatePaperPdfUrlService(
  paperId: string,
  pdfUrl: string,
  authContext?: AuthContext | null
): Promise<boolean> {
  const isAdmin = authContext?.role === "admin";
  const userId = authContext?.userId;

  try {
    const existing = await papersRepository.findById(paperId);
    if (existing) {
      const p = existing.paper;
      // Normal user cannot update another user's paper
      if (!isAdmin && userId && p.userId && p.userId !== userId) {
        console.warn(
          `[PapersService] User ${userId} unauthorized to update paper ${paperId}`
        );
        return false;
      }

      await papersRepository.updatePdfUrl(paperId, pdfUrl);
      const memPaper = memoryPapers.find((m) => m.id === paperId);
      if (memPaper) {
        memPaper.pdfUrl = pdfUrl;
      }
      return true;
    }
  } catch (err) {
    console.error("[PapersService] Error updating paper PDF URL:", err);
  }

  const mem = memoryPapers.find((p) => p.id === paperId);
  if (mem) {
    mem.pdfUrl = pdfUrl;
    return true;
  }
  return false;
}

/**
 * Service: Deletes a paper only if owned by the user, or if caller is an Admin
 */
export async function deletePaperService(
  paperId: string,
  authContext?: AuthContext | null
): Promise<boolean> {
  const isAdmin = authContext?.role === "admin";
  const userId = authContext?.userId;

  try {
    const existing = await papersRepository.findById(paperId);

    if (existing) {
      const p = existing.paper;
      // Normal user cannot delete another user's paper
      if (!isAdmin && userId && p.userId && p.userId !== userId) {
        console.warn(`[PapersService] User ${userId} unauthorized to delete paper ${paperId}`);
        return false;
      }

      await papersRepository.deleteById(paperId);
      memoryPapers = memoryPapers.filter((p) => p.id !== paperId);
      return true;
    }
  } catch (err) {
    console.error("[PapersService] Error deleting paper via repository:", err);
  }

  const exists = memoryPapers.some((p) => p.id === paperId);
  memoryPapers = memoryPapers.filter((p) => p.id !== paperId);
  return exists;
}
