import { NextRequest } from "next/server";
import { z } from "zod";
import { apiLimiter, rateLimitExceededResponse } from "@/lib/rate-limit";
import { apiResponse, apiError } from "@/lib/api-response";
import {
  validateJsonBody,
  validateQueryParams,
} from "@/lib/api-validator";
import {
  noteQuerySchema,
  saveNoteSchema,
  saveLmrSchema,
} from "@/lib/validations/note";
import {
  getNoteByQuestionService,
  getNotesByPaperService,
  saveNoteService,
  saveLmrService,
} from "@/services/notes.service";
import { withErrorHandling } from "@/lib/with-error-handling";
import { BAD_REQUEST, OK } from "@/constants/http-status";

export const GET = withErrorHandling(async (request: NextRequest) => {
  const ip = request.headers.get("x-forwarded-for") || "127.0.0.1";
  const rate = await apiLimiter.check(ip, 120);
  if (!rate.success) {
    return rateLimitExceededResponse(rate.reset);
  }

  // 13-layer Query Validation
  const queryResult = validateQueryParams(request, noteQuerySchema);
  if (!queryResult.success) {
    return queryResult.errorResponse;
  }

  const { questionId, paperId = "" } = queryResult.data;

  if (questionId) {
    const note = await getNoteByQuestionService(questionId, paperId);
    return apiResponse(note, { status: OK, message: "Note retrieved successfully" });
  }

  if (paperId) {
    const notes = await getNotesByPaperService(paperId);
    return apiResponse(notes, { status: OK, message: "Notes retrieved successfully" });
  }

  return apiError("Either questionId or paperId query parameter must be provided", {
    status: BAD_REQUEST,
  });
});

const noteOrLmrSchema = z.union([saveLmrSchema, saveNoteSchema]);

export const POST = withErrorHandling(async (request: NextRequest) => {
  const ip = request.headers.get("x-forwarded-for") || "127.0.0.1";
  const rate = await apiLimiter.check(ip, 60);
  if (!rate.success) {
    return rateLimitExceededResponse(rate.reset);
  }

  // 13-layer Body Validation (Transport, Size, Syntactic JSON, Strict Schema, Sanitization)
  const bodyResult = await validateJsonBody(request, noteOrLmrSchema);
  if (!bodyResult.success) {
    return bodyResult.errorResponse;
  }

  const payload = bodyResult.data;

  if ("lmrMarkdown" in payload) {
    const saved = await saveLmrService(payload);
    return apiResponse(saved, { status: OK, message: "LMR notes saved successfully" });
  }

  const saved = await saveNoteService(payload);
  return apiResponse(saved, {
    status: OK,
    message: "Solution notes saved successfully",
  });
});
