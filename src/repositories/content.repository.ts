import { and, asc, eq, inArray, or, sql, type SQL } from "drizzle-orm";
import { db } from "@/db";
import { assets, formulas, notes } from "@/db/schema";
import type { FormulaScope, NoteKind, NoteScope } from "@/lib/validations/hierarchy";

export type NoteRow = typeof notes.$inferSelect;
export type FormulaRow = typeof formulas.$inferSelect;
export type AssetRow = typeof assets.$inferSelect;

const noteScopeColumn = {
  lesson: notes.lessonId,
  subject: notes.subjectId,
  semester: notes.semesterId,
  year: notes.yearId,
} as const;

const noteScopeKey = {
  lesson: "lessonId",
  subject: "subjectId",
  semester: "semesterId",
  year: "yearId",
} as const;

const formulaScopeColumn = {
  lesson: formulas.lessonId,
  semester: formulas.semesterId,
  year: formulas.yearId,
} as const;

const formulaScopeKey = {
  lesson: "lessonId",
  semester: "semesterId",
  year: "yearId",
} as const;

export const notesRepo = {
  async find(scope: NoteScope, scopeId: string, kind: NoteKind): Promise<NoteRow | null> {
    const [row] = await db
      .select()
      .from(notes)
      .where(and(eq(noteScopeColumn[scope], scopeId), eq(notes.kind, kind)))
      .limit(1);
    return row ?? null;
  },

  async upsert(
    scope: NoteScope,
    scopeId: string,
    kind: NoteKind,
    userId: string,
    bodyMarkdown: string
  ): Promise<NoteRow> {
    const [row] = await db
      .insert(notes)
      .values({ id: crypto.randomUUID(), userId, kind, bodyMarkdown, [noteScopeKey[scope]]: scopeId })
      .onConflictDoUpdate({
        target: [noteScopeColumn[scope], notes.kind],
        set: { bodyMarkdown, updatedAt: new Date() },
      })
      .returning();
    return row;
  },

  async ensure(scope: NoteScope, scopeId: string, kind: NoteKind, userId: string): Promise<NoteRow> {
    await db
      .insert(notes)
      .values({ id: crypto.randomUUID(), userId, kind, bodyMarkdown: "", [noteScopeKey[scope]]: scopeId })
      .onConflictDoNothing();
    const row = await notesRepo.find(scope, scopeId, kind);
    if (!row) throw new Error("Notes document missing after insert");
    return row;
  },

  async findForScopes(ids: {
    lessonIds: string[];
    subjectIds: string[];
    semesterIds: string[];
    yearIds: string[];
  }): Promise<NoteRow[]> {
    const where = scopeFilter(ids);
    return where ? db.select().from(notes).where(where) : [];
  },
};

function scopeFilter(ids: {
  lessonIds: string[];
  subjectIds: string[];
  semesterIds: string[];
  yearIds: string[];
}): SQL | undefined {
  const parts: SQL[] = [];
  if (ids.lessonIds.length) parts.push(inArray(notes.lessonId, ids.lessonIds));
  if (ids.subjectIds.length) parts.push(inArray(notes.subjectId, ids.subjectIds));
  if (ids.semesterIds.length) parts.push(inArray(notes.semesterId, ids.semesterIds));
  if (ids.yearIds.length) parts.push(inArray(notes.yearId, ids.yearIds));
  return parts.length ? or(...parts) : undefined;
}

export const formulasRepo = {
  async findById(id: string): Promise<FormulaRow | null> {
    const [row] = await db.select().from(formulas).where(eq(formulas.id, id)).limit(1);
    return row ?? null;
  },

  async list(scope: FormulaScope, scopeId: string): Promise<FormulaRow[]> {
    return db
      .select()
      .from(formulas)
      .where(eq(formulaScopeColumn[scope], scopeId))
      .orderBy(asc(formulas.position), asc(formulas.createdAt));
  },

  async listForScopes(ids: { lessonIds: string[]; semesterIds: string[]; yearIds: string[] }): Promise<FormulaRow[]> {
    const parts: SQL[] = [];
    if (ids.lessonIds.length) parts.push(inArray(formulas.lessonId, ids.lessonIds));
    if (ids.semesterIds.length) parts.push(inArray(formulas.semesterId, ids.semesterIds));
    if (ids.yearIds.length) parts.push(inArray(formulas.yearId, ids.yearIds));
    if (!parts.length) return [];
    return db
      .select()
      .from(formulas)
      .where(or(...parts))
      .orderBy(asc(formulas.position), asc(formulas.createdAt));
  },

  async insert(
    scope: FormulaScope,
    scopeId: string,
    values: { userId: string; title: string; latex: string; description: string }
  ): Promise<FormulaRow> {
    const [{ next }] = await db
      .select({ next: sql<number>`coalesce(max(${formulas.position}) + 1, 0)::int` })
      .from(formulas)
      .where(eq(formulaScopeColumn[scope], scopeId));
    const [row] = await db
      .insert(formulas)
      .values({ id: crypto.randomUUID(), ...values, position: next, [formulaScopeKey[scope]]: scopeId })
      .returning();
    return row;
  },

  async update(
    id: string,
    values: Partial<Pick<FormulaRow, "title" | "latex" | "description">>
  ): Promise<FormulaRow | null> {
    const [row] = await db
      .update(formulas)
      .set({ ...values, updatedAt: new Date() })
      .where(eq(formulas.id, id))
      .returning();
    return row ?? null;
  },

  async delete(id: string): Promise<void> {
    await db.delete(formulas).where(eq(formulas.id, id));
  },

  async reorder(ids: string[], scopeColumn: FormulaScope, scopeId: string): Promise<void> {
    await db.transaction(async (tx) => {
      for (const [position, rowId] of ids.entries()) {
        await tx
          .update(formulas)
          .set({ position })
          .where(and(eq(formulas.id, rowId), eq(formulaScopeColumn[scopeColumn], scopeId)));
      }
    });
  },
};

export const assetsRepo = {
  async findById(id: string): Promise<AssetRow | null> {
    const [row] = await db.select().from(assets).where(eq(assets.id, id)).limit(1);
    return row ?? null;
  },

  async insert(values: typeof assets.$inferInsert): Promise<AssetRow> {
    const [row] = await db.insert(assets).values(values).returning();
    return row;
  },

  async delete(id: string): Promise<void> {
    await db.delete(assets).where(eq(assets.id, id));
  },

  async idsForNotes(noteIds: string[]): Promise<string[]> {
    if (!noteIds.length) return [];
    const rows = await db.select({ id: assets.id }).from(assets).where(inArray(assets.noteId, noteIds));
    return rows.map((r) => r.id);
  },

  async listForNote(noteId: string): Promise<Pick<AssetRow, "id" | "createdAt">[]> {
    return db.select({ id: assets.id, createdAt: assets.createdAt }).from(assets).where(eq(assets.noteId, noteId));
  },
};
