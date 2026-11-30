import { db } from "@/db";
import {
  papers as papersTable,
  questions as questionsTable,
  notes as notesTable,
  user as userTable,
} from "@/db/schema";
import { desc, eq, sql } from "drizzle-orm";

export interface PaperWithUserRow {
  paper: typeof papersTable.$inferSelect;
  userName: string | null;
  userEmail: string | null;
}

export interface InsertPaperData {
  id: string;
  userId?: string | null;
  title: string;
  examYear: string;
  subject: string;
  totalQuestions: number;
  pdfUrl?: string | null;
}

export interface StarterData {
  papers: (typeof papersTable.$inferInsert)[];
  questions: (typeof questionsTable.$inferInsert)[];
  notes: (typeof notesTable.$inferInsert)[];
}

export interface PaperQueryCriteria {
  userId?: string;
  studentId?: string;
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

  async findPapers(criteria?: PaperQueryCriteria): Promise<PaperWithUserRow[]> {
    let query = db
      .select({
        paper: papersTable,
        userName: userTable.name,
        userEmail: userTable.email,
      })
      .from(papersTable)
      .leftJoin(userTable, eq(papersTable.userId, userTable.id))
      .orderBy(desc(papersTable.createdAt));

    if (criteria?.studentId) {
      query = query.where(eq(papersTable.userId, criteria.studentId)) as any;
    } else if (criteria?.userId) {
      query = query.where(eq(papersTable.userId, criteria.userId)) as any;
    }

    return query;
  },

  async findById(paperId: string): Promise<PaperWithUserRow | null> {
    const rows = await db
      .select({
        paper: papersTable,
        userName: userTable.name,
        userEmail: userTable.email,
      })
      .from(papersTable)
      .leftJoin(userTable, eq(papersTable.userId, userTable.id))
      .where(eq(papersTable.id, paperId))
      .limit(1);

    return rows && rows.length > 0 ? rows[0] : null;
  },

  async create(data: InsertPaperData): Promise<void> {
    await db.insert(papersTable).values({
      id: data.id,
      userId: data.userId || null,
      title: data.title,
      examYear: data.examYear,
      subject: data.subject,
      totalQuestions: data.totalQuestions,
      pdfUrl: data.pdfUrl || null,
    });
  },

  async deleteById(paperId: string): Promise<boolean> {
    const result = await db
      .delete(papersTable)
      .where(eq(papersTable.id, paperId))
      .returning({ id: papersTable.id });

    return result.length > 0;
  },
};
