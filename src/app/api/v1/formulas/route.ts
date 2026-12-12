import { NextRequest } from "next/server";
import { apiLimiter, rateLimitExceededResponse } from "@/lib/rate-limit";
import { apiResponse, apiError } from "@/lib/api-response";
import {
  validateJsonBody,
  validateQueryParams,
} from "@/lib/api-validator";
import {
  formulaQuerySchema,
  deleteFormulaQuerySchema,
  saveFormulaSchema,
} from "@/lib/validations/note";
import {
  getFormulasByPaperService,
  getFormulasBySubjectService,
  saveFormulaService,
  deleteFormulaService,
} from "@/services/notes.service";
import { withErrorHandling } from "@/lib/with-error-handling";
import {
  CREATED,
  NOT_FOUND,
  OK,
} from "@/constants/http-status";

export const GET = withErrorHandling(async (request: NextRequest) => {
  const ip = request.headers.get("x-forwarded-for") || "127.0.0.1";
  const rate = await apiLimiter.check(ip, 120);
  if (!rate.success) {
    return rateLimitExceededResponse(rate.reset);
  }

  // 13-layer Query Validation
  const queryResult = validateQueryParams(request, formulaQuerySchema);
  if (!queryResult.success) {
    return queryResult.errorResponse;
  }

  const { paperId, subjectId } = queryResult.data;
  const formulas = subjectId
    ? await getFormulasBySubjectService(subjectId)
    : await getFormulasByPaperService(paperId!);
  return apiResponse(formulas, {
    status: OK,
    message: "Formulas retrieved successfully",
  });
});

export const POST = withErrorHandling(async (request: NextRequest) => {
  const ip = request.headers.get("x-forwarded-for") || "127.0.0.1";
  const rate = await apiLimiter.check(ip, 60);
  if (!rate.success) {
    return rateLimitExceededResponse(rate.reset);
  }

  // 13-layer Body Validation (Transport, Size, Syntactic JSON, Strict Schema, Sanitization)
  const bodyResult = await validateJsonBody(request, saveFormulaSchema);
  if (!bodyResult.success) {
    return bodyResult.errorResponse;
  }

  const saved = await saveFormulaService(bodyResult.data);
  return apiResponse(saved, {
    status: CREATED,
    message: "Formula pinned successfully",
  });
});

export const DELETE = withErrorHandling(async (request: NextRequest) => {
  const ip = request.headers.get("x-forwarded-for") || "127.0.0.1";
  const rate = await apiLimiter.check(ip, 30);
  if (!rate.success) {
    return rateLimitExceededResponse(rate.reset);
  }

  // 13-layer Query Validation for Deletion Target
  const queryResult = validateQueryParams(request, deleteFormulaQuerySchema);
  if (!queryResult.success) {
    return queryResult.errorResponse;
  }

  const { id } = queryResult.data;
  const deleted = await deleteFormulaService(id);
  if (!deleted) {
    return apiError(`Formula with ID "${id}" was not found`, {
      status: NOT_FOUND,
    });
  }

  return apiResponse({ id }, { status: OK, message: "Formula deleted successfully" });
});
