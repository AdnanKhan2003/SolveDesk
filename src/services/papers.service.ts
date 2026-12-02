import { CreatePaperInput } from "@/lib/validations/paper";
import { PaperRecord } from "@/lib/store";
import type { AuthContext } from "@/lib/auth-session";
import {
  papersRepository,
  PaperWithUserRow,
  type PaperStats,
} from "@/repositories/papers.repository";
import { canAccessOwner, requirePaperAccess } from "@/services/access.service";
import { deletePaperFiles, hasUploadedPdf } from "@/services/files.service";

export interface PaperFilters {
  search?: string;
  subject?: string;
  studentId?: string;
  watcherAll?: boolean;
  limit: number;
  offset: number;
}

function toPaperRecord(row: PaperWithUserRow): PaperRecord {
  const { paper: p, userName, userEmail } = row;
  return {
    id: p.id,
    userId: p.userId || undefined,
    userName: userName || undefined,
    userEmail: userEmail || undefined,
    title: p.title,
    examYear: p.examYear,
    subject: p.subject,
    totalQuestions: p.totalQuestions,
    hasPdf: hasUploadedPdf(p),
    solvedCount: row.solvedCount,
    doubtCount: row.doubtCount,
    revisionCount: row.revisionCount,
    createdAt: p.createdAt.toISOString(),
  };
}

function ownerScope(
  filters: Pick<PaperFilters, "studentId" | "watcherAll">,
  auth: AuthContext
): string | undefined {
  if (auth.role !== "admin") return auth.userId;
  if (filters.studentId) return filters.studentId;
  return filters.watcherAll === false ? auth.userId : undefined;
}

export async function getPapersService(
  filters: PaperFilters,
  auth: AuthContext
): Promise<{ papers: PaperRecord[]; total: number }> {
  const { rows, total } = await papersRepository.findPapers({
    userId: ownerScope(filters, auth),
    search: filters.search || undefined,
    subject: filters.subject && filters.subject !== "All" ? filters.subject : undefined,
    limit: filters.limit,
    offset: filters.offset,
  });
  return { papers: rows.map(toPaperRecord), total };
}

export async function getPaperStatsService(auth: AuthContext): Promise<PaperStats> {
  return papersRepository.getStats(auth.userId);
}

export async function getPaperSubjectsService(
  filters: Pick<PaperFilters, "studentId" | "watcherAll">,
  auth: AuthContext
): Promise<string[]> {
  return papersRepository.findSubjects(ownerScope(filters, auth));
}

export async function getPaperByIdService(
  paperId: string,
  auth: AuthContext
): Promise<PaperRecord | null> {
  const row = await papersRepository.findById(paperId);
  if (!row || !canAccessOwner(row.paper.userId, auth)) return null;
  return toPaperRecord(row);
}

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
  });

  const created = await papersRepository.findById(id);
  if (!created) throw new Error(`Paper ${id} was not found after insert`);
  return toPaperRecord(created);
}

export async function deletePaperService(
  paperId: string,
  auth: AuthContext
): Promise<void> {
  await requirePaperAccess(paperId, auth);
  await papersRepository.deleteById(paperId);
  await deletePaperFiles(paperId);
}
