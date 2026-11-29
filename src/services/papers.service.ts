import { CreatePaperInput } from "@/lib/validations/paper";
import { defaultPapers, PaperRecord } from "@/lib/store";
import { db } from "@/db";
import { papers as papersTable } from "@/db/schema";
import { desc, eq } from "drizzle-orm";

// In-memory array for session continuity and offline fallback
let memoryPapers: PaperRecord[] = [...defaultPapers];

export async function getPapersService(filters?: {
  search?: string;
  subject?: string;
}): Promise<PaperRecord[]> {
  let papers: PaperRecord[] = [];

  try {
    const dbPapers = await db
      .select()
      .from(papersTable)
      .orderBy(desc(papersTable.createdAt));

    if (dbPapers && dbPapers.length > 0) {
      papers = dbPapers.map((p) => ({
        id: p.id,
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
    } else {
      papers = [...memoryPapers];
    }
  } catch {
    // Graceful fallback to memory store if DB is offline or connecting
    papers = [...memoryPapers];
  }

  if (filters?.search) {
    const s = filters.search.toLowerCase();
    papers = papers.filter(
      (p) =>
        p.title.toLowerCase().includes(s) ||
        p.examYear.toLowerCase().includes(s) ||
        p.subject.toLowerCase().includes(s)
    );
  }

  if (filters?.subject && filters.subject !== "All") {
    papers = papers.filter(
      (p) => p.subject.toLowerCase() === filters.subject!.toLowerCase()
    );
  }

  return papers;
}

export async function getPaperByIdService(
  paperId: string
): Promise<PaperRecord | null> {
  try {
    const dbResult = await db
      .select()
      .from(papersTable)
      .where(eq(papersTable.id, paperId))
      .limit(1);

    if (dbResult && dbResult.length > 0) {
      const p = dbResult[0];
      return {
        id: p.id,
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
  } catch {
    // Fallback to memory
  }

  const paper = memoryPapers.find((p) => p.id === paperId);
  return paper || null;
}

export async function createPaperService(
  input: CreatePaperInput
): Promise<PaperRecord> {
  const newPaper: PaperRecord = {
    id: `paper-${Date.now()}`,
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
    await db.insert(papersTable).values({
      id: newPaper.id,
      title: newPaper.title,
      examYear: newPaper.examYear,
      subject: newPaper.subject,
      totalQuestions: newPaper.totalQuestions,
      pdfUrl: newPaper.pdfUrl,
    });
  } catch {
    // Memory store already holds the record
  }

  return newPaper;
}

export async function deletePaperService(paperId: string): Promise<boolean> {
  const exists = memoryPapers.some((p) => p.id === paperId);
  memoryPapers = memoryPapers.filter((p) => p.id !== paperId);

  try {
    await db.delete(papersTable).where(eq(papersTable.id, paperId));
  } catch {
    // Memory store updated
  }

  return exists;
}
