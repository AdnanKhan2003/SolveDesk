import { z } from "zod";

export const createPaperSchema = z.strictObject({
  title: z
    .string()
    .trim()
    .min(2, "Title must be at least 2 characters")
    .max(150, "Title is too long (max 150 characters)"),
  examYear: z
    .string()
    .trim()
    .min(2, "Exam & Year is required (e.g. GATE 2024)")
    .max(50, "Exam & Year is too long (max 50 characters)"),
  subject: z
    .string()
    .trim()
    .min(2, "Subject is required (e.g. Computer Science)")
    .max(80, "Subject is too long (max 80 characters)"),
  totalQuestions: z
    .int("Total questions must be an integer")
    .min(1, "Total questions must be at least 1")
    .max(500, "Maximum 500 questions allowed")
    .optional(),
  subjectId: z.string().trim().max(100).optional(),
  pdfUrl: z.string().trim().optional(),
});

export const updatePaperSchema = z.strictObject({
  title: createPaperSchema.shape.title.optional(),
  examYear: createPaperSchema.shape.examYear.optional(),
  subject: createPaperSchema.shape.subject.optional(),
  totalQuestions: z
    .union([
      z
        .number()
        .int("Total questions must be an integer")
        .min(1, "Total questions must be at least 1")
        .max(500, "Maximum 500 questions allowed"),
      z.literal(0),
      z.null(),
    ])
    .optional(),
  subjectId: z.string().trim().max(100).nullable().optional(),
  pdfUrl: z.string().trim().nullable().optional(),
});

export const paperQuerySchema = z.strictObject({
  search: z.string().trim().max(100).optional(),
  subject: z.string().trim().max(80).optional(),
  subjectId: z.string().trim().max(100).optional(),
  studentId: z.string().trim().max(100).optional(),
  watcherAll: z
    .string()
    .optional()
    .transform((val) => (val === undefined ? undefined : val === "true" || val === "1")),
});

export const paperIdParamSchema = z.strictObject({
  id: z
    .string()
    .trim()
    .min(1, "Paper ID cannot be empty")
    .max(100, "Paper ID is too long")
    .regex(/^[a-zA-Z0-9_-]+$/, "Paper ID contains invalid characters"),
});

const normalizedPointSchema = z.strictObject({
  x: z.number().min(0).max(1),
  y: z.number().min(0).max(1),
});

const normalizedRectSchema = z.strictObject({
  x: z.number().min(0).max(1),
  y: z.number().min(0).max(1),
  width: z.number().min(0).max(1),
  height: z.number().min(0).max(1),
});

const penAnnotationSchema = z.strictObject({
  id: z.string().min(1).max(100),
  type: z.literal("pen"),
  pageNumber: z.number().int().min(1).max(5000),
  color: z.string().min(1).max(30),
  thickness: z.number().min(0.5).max(80),
  points: z.array(normalizedPointSchema).min(1).max(20000),
});

const highlightAnnotationSchema = z.strictObject({
  id: z.string().min(1).max(100),
  type: z.literal("highlight"),
  mode: z.enum(["freehand", "text"]),
  pageNumber: z.number().int().min(1).max(5000),
  color: z.string().min(1).max(30),
  thickness: z.number().min(1).max(100),
  points: z.array(normalizedPointSchema).max(20000).optional(),
  rects: z.array(normalizedRectSchema).max(1000).optional(),
});

const textAnnotationSchema = z.strictObject({
  id: z.string().min(1).max(100),
  type: z.literal("text"),
  pageNumber: z.number().int().min(1).max(5000),
  x: z.number().min(0).max(1),
  y: z.number().min(0).max(1),
  text: z.string().max(5000),
  color: z.string().min(1).max(30),
  fontSize: z.number().min(8).max(96),
});

export const pdfAnnotationsSchema = z.strictObject({
  version: z.literal(1),
  pageRotations: z.record(z.string(), z.number().int().min(0).max(270)).default({}),
  items: z
    .array(
      z.union([
        penAnnotationSchema,
        highlightAnnotationSchema,
        textAnnotationSchema,
      ])
    )
    .max(5000),
});

export type CreatePaperInput = z.infer<typeof createPaperSchema>;
export type UpdatePaperInput = z.infer<typeof updatePaperSchema>;
export type PaperQueryParams = z.infer<typeof paperQuerySchema>;
export type PaperIdParam = z.infer<typeof paperIdParamSchema>;
