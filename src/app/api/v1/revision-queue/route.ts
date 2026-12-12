import { NextRequest } from "next/server";
import { and, desc, eq, inArray } from "drizzle-orm";
import { db } from "@/db";
import { courses, papers, questions, subjects } from "@/db/schema";
import { apiLimiter, rateLimitExceededResponse } from "@/lib/rate-limit";
import { apiResponse } from "@/lib/api-response";
import { getAuthSession } from "@/lib/auth-session";
import { withErrorHandling } from "@/lib/with-error-handling";
import { OK } from "@/constants/http-status";

export interface RevisionQueueItem {
  id: string;
  paperId: string;
  questionNumber: string;
  pageNumber: number;
  status: "doubt" | "revision";
  updatedAt: string;
  paperTitle: string;
  examYear: string;
  subjectName: string;
  subjectId: string | null;
  courseId: string | null;
  courseTitle: string | null;
}

export const GET = withErrorHandling(async (request: NextRequest) => {
  const ip = request.headers.get("x-forwarded-for") || "127.0.0.1";
  const rate = await apiLimiter.check(ip, 120);
  if (!rate.success) {
    return rateLimitExceededResponse(rate.reset);
  }

  const authContext = await getAuthSession(request);
  if (!authContext?.userId) {
    return apiResponse<RevisionQueueItem[]>([], {
      status: OK,
      message: "Revision queue retrieved",
    });
  }

  const rows = await db
    .select({
      id: questions.id,
      paperId: questions.paperId,
      questionNumber: questions.questionNumber,
      pageNumber: questions.pageNumber,
      status: questions.status,
      updatedAt: questions.updatedAt,
      paperTitle: papers.title,
      examYear: papers.examYear,
      paperSubject: papers.subject,
      subjectId: papers.subjectId,
      subjectName: subjects.name,
      courseId: courses.id,
      courseTitle: courses.title,
    })
    .from(questions)
    .innerJoin(papers, eq(questions.paperId, papers.id))
    .leftJoin(subjects, eq(papers.subjectId, subjects.id))
    .leftJoin(courses, eq(subjects.courseId, courses.id))
    .where(
      and(
        eq(papers.userId, authContext.userId),
        inArray(questions.status, ["doubt", "revision"])
      )
    )
    .orderBy(desc(questions.updatedAt))
    .limit(50);

  const items: RevisionQueueItem[] = rows.map((row) => ({
    id: row.id,
    paperId: row.paperId,
    questionNumber: row.questionNumber,
    pageNumber: row.pageNumber,
    status: row.status === "doubt" ? "doubt" : "revision",
    updatedAt: row.updatedAt.toISOString(),
    paperTitle: row.paperTitle,
    examYear: row.examYear,
    subjectName: row.subjectName || row.paperSubject,
    subjectId: row.subjectId,
    courseId: row.courseId,
    courseTitle: row.courseTitle,
  }));

  return apiResponse(items, {
    status: OK,
    message: "Revision queue retrieved",
  });
});
