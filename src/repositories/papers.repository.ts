import { db } from "@/db";
import {
  papers as papersTable,
  questions as questionsTable,
  notes as notesTable,
  user as userTable,
} from "@/db/schema";
import { and, desc, eq, ilike, or, sql, type SQL } from "drizzle-orm";

export interface PaperWithUserRow {
  paper: typeof papersTable.$inferSelect;
  userName: string | null;
  userEmail: string | null;
  solvedCount: number;
  doubtCount: number;
  revisionCount: number;
}

export interface InsertPaperData {
  id: string;
  userId?: string | null;
  title: string;
  examYear: string;
  subject: string;
  totalQuestions: number;
}

export interface StarterData {
  papers: (typeof papersTable.$inferInsert)[];
  questions: (typeof questionsTable.$inferInsert)[];
  notes: (typeof notesTable.$inferInsert)[];
}

export type PaperStats = {
  paperCount: number;
  totalQuestions: number;
  solved: number;
  doubt: number;
  revision: number;
};

export interface PaperQueryCriteria {
  userId?: string;
  search?: string;
  subject?: string;
  limit: number;
  offset: number;
}

function countByStatus(status: string) {
  return sql<number>`(select count(*)::int from ${questionsTable} where ${questionsTable.paperId} = ${papersTable.id} and ${questionsTable.status} = ${status})`;
}

const paperWithUserColumns = {
  paper: papersTable,
  userName: userTable.name,
  userEmail: userTable.email,
  solvedCount: countByStatus("solved"),
  doubtCount: countByStatus("doubt"),
  revisionCount: countByStatus("revision"),
};

function escapeLike(value: string): string {
  return value.replace(/[\\%_]/g, "\\$&");
}

export const papersRepository = {
  async seedIfEmpty(userId: string, buildData: () => StarterData): Promise<boolean> {
    const existing = await db
      .select({ id: papersTable.id })
      .from(papersTable)
      .where(eq(papersTable.userId, userId))
      .limit(1);
    if (existing.length > 0) return false;

    const data = buildData();
    return db.transaction(async (tx) => {
      // serializes concurrent first loads for the same user
      await tx.execute(sql`select pg_advisory_xact_lock(hashtext(${userId}))`);

      const [{ count }] = await tx
        .select({ count: sql<number>`count(*)::int` })
        .from(papersTable)
        .where(eq(papersTable.userId, userId));
      if (count > 0) return false;

      if (data.papers.length) await tx.insert(papersTable).values(data.papers);
      if (data.questions.length) await tx.insert(questionsTable).values(data.questions);
      if (data.notes.length) await tx.insert(notesTable).values(data.notes);
      return true;
    });
  },

  async findPapers(
    criteria: PaperQueryCriteria
  ): Promise<{ rows: PaperWithUserRow[]; total: number }> {
    const conditions: SQL[] = [];
    if (criteria.userId) conditions.push(eq(papersTable.userId, criteria.userId));
    if (criteria.subject) {
      conditions.push(sql`lower(${papersTable.subject}) = lower(${criteria.subject})`);
    }
    if (criteria.search) {
      const pattern = `%${escapeLike(criteria.search)}%`;
      conditions.push(
        or(
          ilike(papersTable.title, pattern),
          ilike(papersTable.examYear, pattern),
          ilike(papersTable.subject, pattern),
          ilike(userTable.email, pattern),
          ilike(userTable.name, pattern)
        )!
      );
    }
    const where = conditions.length ? and(...conditions) : undefined;

    const result = await db
      .select({ ...paperWithUserColumns, total: sql<number>`count(*) over()::int` })
      .from(papersTable)
      .leftJoin(userTable, eq(papersTable.userId, userTable.id))
      .where(where)
      .orderBy(desc(papersTable.createdAt), desc(papersTable.id))
      .limit(criteria.limit)
      .offset(criteria.offset);

    let total = result[0]?.total ?? 0;
    if (result.length === 0 && criteria.offset > 0) {
      const [row] = await db
        .select({ count: sql<number>`count(*)::int` })
        .from(papersTable)
        .leftJoin(userTable, eq(papersTable.userId, userTable.id))
        .where(where);
      total = row.count;
    }

    const rows = result.map((r) => ({
      paper: r.paper,
      userName: r.userName,
      userEmail: r.userEmail,
      solvedCount: r.solvedCount,
      doubtCount: r.doubtCount,
      revisionCount: r.revisionCount,
    }));
    return { rows, total };
  },

  async getStats(userId: string): Promise<PaperStats> {
    const [row] = await db.execute<PaperStats>(sql`
      select
        (select count(*)::int from ${papersTable} where ${papersTable.userId} = ${userId}) as "paperCount",
        (select coalesce(sum(${papersTable.totalQuestions}), 0)::int from ${papersTable} where ${papersTable.userId} = ${userId}) as "totalQuestions",
        count(*) filter (where ${questionsTable.status} = 'solved')::int as "solved",
        count(*) filter (where ${questionsTable.status} = 'doubt')::int as "doubt",
        count(*) filter (where ${questionsTable.status} = 'revision')::int as "revision"
      from ${questionsTable}
      join ${papersTable} on ${papersTable.id} = ${questionsTable.paperId}
      where ${papersTable.userId} = ${userId}
    `);
    return row;
  },

  async findSubjects(userId?: string): Promise<string[]> {
    const rows = await db
      .selectDistinct({ subject: papersTable.subject })
      .from(papersTable)
      .where(userId ? eq(papersTable.userId, userId) : undefined)
      .orderBy(papersTable.subject);
    return rows.map((r) => r.subject);
  },

  async findById(paperId: string): Promise<PaperWithUserRow | null> {
    const rows = await db
      .select(paperWithUserColumns)
      .from(papersTable)
      .leftJoin(userTable, eq(papersTable.userId, userTable.id))
      .where(eq(papersTable.id, paperId))
      .limit(1);

    return rows[0] ?? null;
  },

  async create(data: InsertPaperData): Promise<void> {
    await db.insert(papersTable).values({
      id: data.id,
      userId: data.userId || null,
      title: data.title,
      examYear: data.examYear,
      subject: data.subject,
      totalQuestions: data.totalQuestions,
    });
  },

  async setPdfPublicId(paperId: string, publicId: string): Promise<void> {
    await db
      .update(papersTable)
      .set({ pdfUrl: publicId, updatedAt: new Date() })
      .where(eq(papersTable.id, paperId));
  },

  async deleteById(paperId: string): Promise<boolean> {
    const result = await db
      .delete(papersTable)
      .where(eq(papersTable.id, paperId))
      .returning({ id: papersTable.id });

    return result.length > 0;
  },
};
