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
    .max(500, "Maximum 500 questions allowed"),
  subjectId: z.string().trim().max(100).optional(),
  pdfUrl: z.string().trim().optional(),
});

export const updatePaperSchema = createPaperSchema.partial();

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

export type CreatePaperInput = z.infer<typeof createPaperSchema>;
export type UpdatePaperInput = z.infer<typeof updatePaperSchema>;
export type PaperQueryParams = z.infer<typeof paperQuerySchema>;
export type PaperIdParam = z.infer<typeof paperIdParamSchema>;
