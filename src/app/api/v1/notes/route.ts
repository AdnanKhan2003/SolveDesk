import { NextRequest } from "next/server";
import { z } from "zod";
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
import { withAuth } from "@/lib/auth-session";
import { BAD_REQUEST, OK } from "@/constants/http-status";

export const GET = withErrorHandling(
  withAuth(async (request: NextRequest, { auth }) => {
  // 13-layer Query Validation
  const queryResult = validateQueryParams(request, noteQuerySchema);
  if (!queryResult.success) {
    return queryResult.errorResponse;
  }

  const { questionId, paperId = "" } = queryResult.data;

  if (questionId) {
    const note = await getNoteByQuestionService(questionId, paperId, auth);
    return apiResponse(note, { status: OK, message: "Note retrieved successfully" });
  }

  if (paperId) {
    const notes = await getNotesByPaperService(paperId, auth);
    return apiResponse(notes, { status: OK, message: "Notes retrieved successfully" });
  }

  return apiError("Either questionId or paperId query parameter must be provided", {
    status: BAD_REQUEST,
  });
  }, { rateLimit: { bucket: "notes:GET", limit: 120 } })
);

const noteOrLmrSchema = z.union([saveLmrSchema, saveNoteSchema]);

export const POST = withErrorHandling(
  withAuth(async (request: NextRequest, { auth }) => {
  // 13-layer Body Validation (Transport, Size, Syntactic JSON, Strict Schema, Sanitization)
  const bodyResult = await validateJsonBody(request, noteOrLmrSchema);
  if (!bodyResult.success) {
    return bodyResult.errorResponse;
  }

  const payload = bodyResult.data;

  if ("lmrMarkdown" in payload) {
    const saved = await saveLmrService(payload, auth);
    return apiResponse(saved, { status: OK, message: "LMR notes saved successfully" });
  }

  const saved = await saveNoteService(payload, auth);
  return apiResponse(saved, {
    status: OK,
    message: "Solution notes saved successfully",
  });
  }, { rateLimit: { bucket: "notes:POST", limit: 60 } })
);
