import { z } from "zod";

const id = z
  .string()
  .trim()
  .min(1)
  .max(100)
  .regex(/^[a-zA-Z0-9_-]+$/, "ID contains invalid characters");

const label = z.string().trim().min(1).max(80);

export const idParamSchema = z.strictObject({ id });

export const lessonStatusSchema = z.enum(["not_started", "in_progress", "done", "revise"]);
export const resourceKindSchema = z.enum(["pyq", "syllabus", "textbook", "other"]);

export const courseCreateSchema = z.strictObject({
  course: z.string().trim().min(1, "Course is required").max(120),
  exam: z.string().trim().min(1, "Exam is required").max(120),
});
export const courseUpdateSchema = courseCreateSchema.partial();

export const yearCreateSchema = z.strictObject({
  number: z.int().min(1).max(10),
  label: label.optional(),
});
export const yearUpdateSchema = yearCreateSchema.partial();

export const semesterCreateSchema = z.strictObject({
  number: z.int().min(1).max(20),
  label: label.optional(),
});
export const semesterUpdateSchema = semesterCreateSchema.partial();

export const subjectCreateSchema = z.strictObject({
  name: z.string().trim().min(1, "Subject name is required").max(160),
  code: z.string().trim().max(40).optional(),
});
export const subjectUpdateSchema = subjectCreateSchema.partial();

export const unitCreateSchema = z.strictObject({
  title: z.string().trim().min(1, "Unit title is required").max(160),
});
export const unitUpdateSchema = unitCreateSchema.partial();

export const lessonCreateSchema = z.strictObject({
  title: z.string().trim().min(1, "Lesson title is required").max(200),
  unitId: id.optional(),
});
export const lessonUpdateSchema = z.strictObject({
  title: z.string().trim().min(1).max(200).optional(),
  status: lessonStatusSchema.optional(),
  unitId: id.nullable().optional(),
});

export const linkScopeSchema = z.enum(["semester", "subject", "unit", "lesson"]);

const linkPage = z.int().min(1).max(10_000);

export const resourceLinkInputSchema = z
  .strictObject({
    scope: linkScopeSchema,
    scopeId: id,
    startPage: linkPage.optional(),
    endPage: linkPage.optional(),
  })
  .refine((v) => v.endPage === undefined || (v.startPage !== undefined && v.endPage >= v.startPage), {
    message: "End page needs a start page and cannot be before it",
    path: ["endPage"],
  });

const resourceLinkList = z
  .array(resourceLinkInputSchema)
  .max(100)
  .refine((links) => new Set(links.map((l) => `${l.scope}:${l.scopeId}`)).size === links.length, {
    message: "The same place is linked more than once",
  });

export const resourceLinksSchema = z.strictObject({ links: resourceLinkList });

export const resourceCreateSchema = z.strictObject({
  title: z.string().trim().min(1, "Title is required").max(200),
  kind: resourceKindSchema.default("other"),
  examYear: z.int().min(1950).max(2100).optional(),
  links: resourceLinkList.optional(),
});
export const resourceUpdateSchema = z.strictObject({
  title: z.string().trim().min(1).max(200).optional(),
  kind: resourceKindSchema.optional(),
  examYear: z.int().min(1950).max(2100).nullable().optional(),
  pageCount: z.int().min(1).max(10_000).optional(),
});

export const reorderSchema = z.strictObject({
  level: z.enum(["subject", "unit", "lesson", "formula"]),
  ids: z.array(id).min(1).max(500),
});

export const nodeLevelSchema = z.enum(["course", "year", "semester", "subject", "lesson"]);
export const pathQuerySchema = z.strictObject({ level: nodeLevelSchema, id });

export const noteScopeSchema = z.enum(["lesson", "subject", "semester", "year"]);
export const noteKindSchema = z.enum(["notes", "syllabus"]);

const syllabusOnlyOnSubject = (v: { scope: string; kind: string }) =>
  (v.kind === "syllabus") === (v.scope === "subject");
const syllabusMessage = { message: "Syllabus belongs to a subject; notes belong to a lesson, semester or year" };

export const noteQuerySchema = z
  .strictObject({ scope: noteScopeSchema, scopeId: id, kind: noteKindSchema.default("notes") })
  .refine(syllabusOnlyOnSubject, syllabusMessage);

export const noteUpsertSchema = z
  .strictObject({
    scope: noteScopeSchema,
    scopeId: id,
    kind: noteKindSchema.default("notes"),
    bodyMarkdown: z.string().max(200_000, "Notes exceed 200k characters"),
  })
  .refine(syllabusOnlyOnSubject, syllabusMessage);

export const formulaScopeSchema = z.enum(["lesson", "semester", "year"]);

export const formulaQuerySchema = z.strictObject({ scope: formulaScopeSchema, scopeId: id });

export const formulaCreateSchema = z.strictObject({
  scope: formulaScopeSchema,
  scopeId: id,
  title: z.string().trim().min(1, "Title is required").max(200),
  latex: z.string().trim().min(1, "Formula is required").max(5000),
  description: z.string().trim().max(1000).default(""),
});
export const formulaUpdateSchema = z.strictObject({
  title: z.string().trim().min(1).max(200).optional(),
  latex: z.string().trim().min(1).max(5000).optional(),
  description: z.string().trim().max(1000).optional(),
});

export const compiledQuerySchema = z.strictObject({
  scope: z.enum(["course", "year", "semester", "subject"]),
  scopeId: id,
});

export const assetMetaSchema = z
  .strictObject({
    scope: noteScopeSchema,
    scopeId: id,
    kind: noteKindSchema.default("notes"),
    resourceId: id.optional(),
    page: z.coerce.number().int().min(1).max(10_000).optional(),
    rect: z
      .strictObject({
        x: z.number().min(0).max(1),
        y: z.number().min(0).max(1),
        width: z.number().min(0).max(1),
        height: z.number().min(0).max(1),
      })
      .optional(),
  })
  .refine(syllabusOnlyOnSubject, syllabusMessage);

export type NodeLevel = z.infer<typeof nodeLevelSchema>;
export type LinkScope = z.infer<typeof linkScopeSchema>;
export type ResourceLinkInput = z.infer<typeof resourceLinkInputSchema>;
export type NoteScope = z.infer<typeof noteScopeSchema>;
export type NoteKind = z.infer<typeof noteKindSchema>;
export type FormulaScope = z.infer<typeof formulaScopeSchema>;
export type LessonStatus = z.infer<typeof lessonStatusSchema>;
export type CompiledScope = z.infer<typeof compiledQuerySchema>["scope"];
