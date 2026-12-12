import { NextRequest } from "next/server";
import { z } from "zod";
import { and, eq, ilike, or } from "drizzle-orm";
import { db } from "@/db";
import {
  courses as coursesTable,
  subjects as subjectsTable,
  subjectNotes as subjectNotesTable,
  formulas as formulasTable,
  papers as papersTable,
} from "@/db/schema";
import { apiLimiter, rateLimitExceededResponse } from "@/lib/rate-limit";
import { apiResponse } from "@/lib/api-response";
import { validateQueryParams } from "@/lib/api-validator";
import { getAuthSession } from "@/lib/auth-session";
import { withErrorHandling } from "@/lib/with-error-handling";
import { OK } from "@/constants/http-status";

const searchQuerySchema = z.strictObject({
  q: z.string().trim().max(80).optional().default(""),
});

export interface GlobalSearchItem {
  id: string;
  type: "course" | "subject" | "topic" | "formula" | "paper";
  title: string;
  subtitle: string;
  href: string;
}

export const GET = withErrorHandling(async (request: NextRequest) => {
  const ip = request.headers.get("x-forwarded-for") || "127.0.0.1";
  const rate = await apiLimiter.check(ip, 120);
  if (!rate.success) {
    return rateLimitExceededResponse(rate.reset);
  }

  const queryResult = validateQueryParams(request, searchQuerySchema);
  if (!queryResult.success) {
    return queryResult.errorResponse;
  }

  const q = queryResult.data.q;
  if (!q) {
    return apiResponse<GlobalSearchItem[]>([], {
      status: OK,
      message: "Empty search query",
    });
  }

  const authContext = await getAuthSession(request);
  const isAdmin = authContext?.role === "admin";
  const userId = authContext?.userId;
  const scopeUser = !isAdmin && userId ? userId : undefined;
  const pattern = `%${q}%`;

  const [courseRows, subjectRows, topicRows, formulaRows, paperRows] =
    await Promise.all([
      db
        .select()
        .from(coursesTable)
        .where(
          scopeUser
            ? and(
                eq(coursesTable.userId, scopeUser),
                or(
                  ilike(coursesTable.title, pattern),
                  ilike(coursesTable.description, pattern)
                )
              )
            : or(
                ilike(coursesTable.title, pattern),
                ilike(coursesTable.description, pattern)
              )
        )
        .limit(5),
      db
        .select()
        .from(subjectsTable)
        .where(
          scopeUser
            ? and(
                eq(subjectsTable.userId, scopeUser),
                or(
                  ilike(subjectsTable.name, pattern),
                  ilike(subjectsTable.code, pattern)
                )
              )
            : or(
                ilike(subjectsTable.name, pattern),
                ilike(subjectsTable.code, pattern)
              )
        )
        .limit(5),
      db
        .select()
        .from(subjectNotesTable)
        .where(
          scopeUser
            ? and(
                eq(subjectNotesTable.userId, scopeUser),
                or(
                  ilike(subjectNotesTable.title, pattern),
                  ilike(subjectNotesTable.contentMarkdown, pattern)
                )
              )
            : or(
                ilike(subjectNotesTable.title, pattern),
                ilike(subjectNotesTable.contentMarkdown, pattern)
              )
        )
        .limit(5),
      db
        .select()
        .from(formulasTable)
        .where(
          or(
            ilike(formulasTable.title, pattern),
            ilike(formulasTable.latexFormula, pattern),
            ilike(formulasTable.description, pattern)
          )
        )
        .limit(5),
      db
        .select()
        .from(papersTable)
        .where(
          scopeUser
            ? and(
                eq(papersTable.userId, scopeUser),
                or(
                  ilike(papersTable.title, pattern),
                  ilike(papersTable.examYear, pattern),
                  ilike(papersTable.subject, pattern)
                )
              )
            : or(
                ilike(papersTable.title, pattern),
                ilike(papersTable.examYear, pattern),
                ilike(papersTable.subject, pattern)
              )
        )
        .limit(6),
    ]);

  const results: GlobalSearchItem[] = [
    ...courseRows.map((c) => ({
      id: c.id,
      type: "course" as const,
      title: c.title,
      subtitle: `${c.category.toUpperCase()}${
        c.description ? ` • ${c.description}` : ""
      }`,
      href: `/courses/${c.id}`,
    })),
    ...subjectRows.map((s) => ({
      id: s.id,
      type: "subject" as const,
      title: s.name,
      subtitle: s.code ? `Subject • ${s.code}` : "Subject",
      href: `/subjects/${s.id}`,
    })),
    ...topicRows.map((t) => ({
      id: t.id,
      type: "topic" as const,
      title: t.title,
      subtitle: "Topic Note",
      href: `/subjects/${t.subjectId}`,
    })),
    ...formulaRows
      .filter((f) => f.subjectId || f.paperId)
      .map((f) => ({
        id: f.id,
        type: "formula" as const,
        title: f.title,
        subtitle: f.latexFormula,
        href: f.subjectId ? `/subjects/${f.subjectId}` : `/papers/${f.paperId}`,
      })),
    ...paperRows.map((p) => ({
      id: p.id,
      type: "paper" as const,
      title: p.title,
      subtitle: `${p.examYear} • ${p.subject}`,
      href: `/papers/${p.id}`,
    })),
  ];

  return apiResponse(results, {
    status: OK,
    message: "Search results retrieved",
  });
});
