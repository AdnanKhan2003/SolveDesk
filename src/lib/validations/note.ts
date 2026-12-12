import { z } from "zod";

export const saveNoteSchema = z.strictObject({
  questionId: z
    .string()
    .trim()
    .min(1, "Question ID cannot be empty")
    .max(100),
  paperId: z
    .string()
    .trim()
    .min(1, "Paper ID cannot be empty")
    .max(100),
  solutionMarkdown: z
    .string()
    .trim()
    .max(100000, "Solution notes exceed 100k character limit")
    .default(""),
});

export const saveLmrSchema = z.strictObject({
  questionId: z
    .string()
    .trim()
    .min(1, "Question ID cannot be empty")
    .max(100),
  paperId: z
    .string()
    .trim()
    .min(1, "Paper ID cannot be empty")
    .max(100),
  lmrMarkdown: z
    .string()
    .trim()
    .max(50000, "LMR notes exceed 50k character limit")
    .default(""),
});

export const saveFormulaSchema = z
  .strictObject({
    paperId: z.string().trim().max(100).optional(),
    subjectId: z.string().trim().max(100).optional(),
    questionId: z.string().trim().max(100).optional(),
    title: z
      .string()
      .trim()
      .min(2, "Formula title must be at least 2 characters")
      .max(120, "Title is too long (max 120 characters)"),
    latexFormula: z
      .string()
      .trim()
      .min(1, "LaTeX formula cannot be empty")
      .max(5000, "LaTeX formula is too long (max 5000 characters)"),
    description: z
      .string()
      .trim()
      .max(500, "Description cannot exceed 500 characters")
      .optional()
      .default(""),
  })
  .refine((d) => Boolean(d.paperId || d.subjectId), {
    message: "Either paperId or subjectId is required",
  });

export const noteQuerySchema = z.strictObject({
  questionId: z.string().trim().max(100).optional(),
  paperId: z.string().trim().max(100).optional(),
});

export const formulaQuerySchema = z
  .strictObject({
    paperId: z.string().trim().max(100).optional(),
    subjectId: z.string().trim().max(100).optional(),
  })
  .refine((d) => Boolean(d.paperId || d.subjectId), {
    message: "Either paperId or subjectId is required",
  });

export const deleteFormulaQuerySchema = z.strictObject({
  id: z
    .string()
    .trim()
    .min(1, "id cannot be empty")
    .max(100),
});

export type SaveNoteInput = z.infer<typeof saveNoteSchema>;
export type SaveLmrInput = z.infer<typeof saveLmrSchema>;
export type SaveFormulaInput = z.infer<typeof saveFormulaSchema>;
export type NoteQueryParams = z.infer<typeof noteQuerySchema>;
export type FormulaQueryParams = z.infer<typeof formulaQuerySchema>;
export type DeleteFormulaQueryParams = z.infer<typeof deleteFormulaQuerySchema>;
