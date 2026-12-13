import { NextRequest } from "next/server";
import { eq, or } from "drizzle-orm";
import { db } from "@/db";
import {
  courses,
  formulas,
  notes,
  papers,
  questions,
  subjectNotes,
  subjects,
} from "@/db/schema";
import { apiLimiter, rateLimitExceededResponse } from "@/lib/rate-limit";
import { apiResponse } from "@/lib/api-response";
import { getAuthSession } from "@/lib/auth-session";
import { withErrorHandling } from "@/lib/with-error-handling";
import { OK } from "@/constants/http-status";

export interface DashboardStats {
  coursesCount: number;
  examsCount: number;
  subjectsCount: number;
  unitsCount: number;
  topicsCount: number;
  subjectNotesCount: number;
  subjectLmrCount: number;
  subjectFormulasCount: number;
  papersCount: number;
  questionsCount: number;
  questionsSolvedCount: number;
  questionsDoubtCount: number;
  questionsRevisionCount: number;
  paperNotesCount: number;
  paperLmrCount: number;
  paperFormulasCount: number;
}

const EMPTY_STATS: DashboardStats = {
  coursesCount: 0,
  examsCount: 0,
  subjectsCount: 0,
  unitsCount: 0,
  topicsCount: 0,
  subjectNotesCount: 0,
  subjectLmrCount: 0,
  subjectFormulasCount: 0,
  papersCount: 0,
  questionsCount: 0,
  questionsSolvedCount: 0,
  questionsDoubtCount: 0,
  questionsRevisionCount: 0,
  paperNotesCount: 0,
  paperLmrCount: 0,
  paperFormulasCount: 0,
};

export const GET = withErrorHandling(async (request: NextRequest) => {
  const ip = request.headers.get("x-forwarded-for") || "127.0.0.1";
  const rate = await apiLimiter.check(ip, 120);
  if (!rate.success) {
    return rateLimitExceededResponse(rate.reset);
  }

  const authContext = await getAuthSession(request);
  if (!authContext?.userId) {
    return apiResponse<DashboardStats>(EMPTY_STATS, {
      status: OK,
      message: "Dashboard stats retrieved",
    });
  }

  const userId = authContext.userId;

  const [
    courseRows,
    subjectRows,
    topicRows,
    paperRows,
    questionRows,
    paperNoteRows,
    formulaRows,
  ] = await Promise.all([
    db
      .select({ id: courses.id, category: courses.category })
      .from(courses)
      .where(eq(courses.userId, userId)),
    db
      .select({
        id: subjects.id,
        notesMarkdown: subjects.notesMarkdown,
        lmrMarkdown: subjects.lmrMarkdown,
      })
      .from(subjects)
      .where(eq(subjects.userId, userId)),
    db
      .select({
        id: subjectNotes.id,
        subjectId: subjectNotes.subjectId,
        unitName: subjectNotes.unitName,
        contentMarkdown: subjectNotes.contentMarkdown,
      })
      .from(subjectNotes)
      .where(eq(subjectNotes.userId, userId)),
    db
      .select({ id: papers.id })
      .from(papers)
      .where(eq(papers.userId, userId)),
    db
      .select({ status: questions.status })
      .from(questions)
      .innerJoin(papers, eq(questions.paperId, papers.id))
      .where(eq(papers.userId, userId)),
    db
      .select({
        solutionMarkdown: notes.solutionMarkdown,
        lmrMarkdown: notes.lmrMarkdown,
      })
      .from(notes)
      .innerJoin(papers, eq(notes.paperId, papers.id))
      .where(eq(papers.userId, userId)),
    db
      .select({
        id: formulas.id,
        subjectId: formulas.subjectId,
        paperId: formulas.paperId,
      })
      .from(formulas)
      .leftJoin(subjects, eq(formulas.subjectId, subjects.id))
      .leftJoin(papers, eq(formulas.paperId, papers.id))
      .where(or(eq(subjects.userId, userId), eq(papers.userId, userId))),
  ]);

  const coursesCount = courseRows.filter((c) => c.category === "course").length;
  const examsCount = courseRows.filter((c) => c.category !== "course").length;

  const unitKeys = new Set(
    topicRows.map((t) => `${t.subjectId}::${(t.unitName || "General").trim()}`)
  );

  const subjectGeneralNotesCount = subjectRows.filter(
    (s) => s.notesMarkdown.trim().length > 0
  ).length;
  const topicContentCount = topicRows.filter(
    (t) => t.contentMarkdown.trim().length > 0
  ).length;
  const subjectLmrCount = subjectRows.filter(
    (s) => s.lmrMarkdown.trim().length > 0
  ).length;

  const questionsSolvedCount = questionRows.filter(
    (q) => q.status === "solved"
  ).length;
  const questionsDoubtCount = questionRows.filter(
    (q) => q.status === "doubt"
  ).length;
  const questionsRevisionCount = questionRows.filter(
    (q) => q.status === "revision"
  ).length;

  const paperNotesCount = paperNoteRows.filter(
    (n) => n.solutionMarkdown.trim().length > 0
  ).length;
  const paperLmrCount = paperNoteRows.filter(
    (n) => n.lmrMarkdown.trim().length > 0
  ).length;

  const subjectFormulasCount = formulaRows.filter((f) => !!f.subjectId).length;
  const paperFormulasCount = formulaRows.filter((f) => !!f.paperId).length;

  const stats: DashboardStats = {
    coursesCount,
    examsCount,
    subjectsCount: subjectRows.length,
    unitsCount: unitKeys.size,
    topicsCount: topicRows.length,
    subjectNotesCount: subjectGeneralNotesCount + topicContentCount,
    subjectLmrCount,
    subjectFormulasCount,
    papersCount: paperRows.length,
    questionsCount: questionRows.length,
    questionsSolvedCount,
    questionsDoubtCount,
    questionsRevisionCount,
    paperNotesCount,
    paperLmrCount,
    paperFormulasCount,
  };

  return apiResponse(stats, {
    status: OK,
    message: "Dashboard stats retrieved",
  });
});
