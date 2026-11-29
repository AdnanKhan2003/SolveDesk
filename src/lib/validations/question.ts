import { z } from "zod";

export const questionStatusEnum = z.enum([
  "unattempted",
  "solved",
  "doubt",
  "revision",
]);

export const updateQuestionStatusSchema = z
  .object({
    questionId: z
      .string()
      .trim()
      .min(1, "Question ID cannot be empty")
      .max(100, "Question ID is too long"),
    status: questionStatusEnum,
  })
  .strict();

export const questionsQuerySchema = z
  .object({
    paperId: z
      .string()
      .trim()
      .min(1, "paperId cannot be empty")
      .max(100, "paperId is too long")
      .regex(/^[a-zA-Z0-9_-]+$/, "paperId contains invalid characters"),
  })
  .strict();

export const createQuestionSchema = z
  .object({
    paperId: z.string().trim().min(1, "Paper ID is required").max(100),
    questionNumber: z
      .string()
      .trim()
      .min(1, "Question number is required (e.g. Q1)")
      .max(30),
    pageNumber: z
      .number()
      .int()
      .min(1, "Page number must be at least 1")
      .max(5000),
    status: questionStatusEnum.default("unattempted"),
    promptText: z.string().trim().optional(),
    snipCoords: z
      .object({
        x: z.number().min(0).max(1),
        y: z.number().min(0).max(1),
        width: z.number().min(0).max(1),
        height: z.number().min(0).max(1),
      })
      .strict()
      .optional(),
  })
  .strict();

export type QuestionStatus = z.infer<typeof questionStatusEnum>;
export type UpdateQuestionStatusInput = z.infer<typeof updateQuestionStatusSchema>;
export type QuestionsQueryParams = z.infer<typeof questionsQuerySchema>;
export type CreateQuestionInput = z.infer<typeof createQuestionSchema>;
